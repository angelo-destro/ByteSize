const { invoke } = window.__TAURI__.core;

const els = {
  dropzone: document.getElementById("dropzone"),
  pathsInput: document.getElementById("pathsInput"),
  addPathsBtn: document.getElementById("addPathsBtn"),
  targetSize: document.getElementById("targetSize"),
  outputFormat: document.getElementById("outputFormat"),
  qualityRange: document.getElementById("qualityRange"),
  qualityValue: document.getElementById("qualityValue"),
  dontUpscale: document.getElementById("dontUpscale"),
  outputDir: document.getElementById("outputDir"),
  resizeBtn: document.getElementById("resizeBtn"),
  clearBtn: document.getElementById("clearBtn"),
  statusText: document.getElementById("statusText"),
  statsBar: document.getElementById("statsBar"),
  statOriginal: document.getElementById("statOriginal"),
  statResized: document.getElementById("statResized"),
  statSaved: document.getElementById("statSaved"),
  queueCount: document.getElementById("queueCount"),
  itemList: document.getElementById("itemList"),
  emptyState: document.getElementById("emptyState")
};

let items = [];
let resizing = false;

function dimensionMode() {
  const checked = document.querySelector('input[name="dimension"]:checked');
  return checked ? checked.value : "width";
}

function targetValue() {
  const v = parseInt(els.targetSize.value, 10);
  if (!v || v < 1) return 600;
  return Math.min(10000, v);
}

function fmtBytes(bytes) {
  if (bytes == null) return "—";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function previewDims(item) {
  if (!item.width || !item.height) return null;
  const target = targetValue();
  if (dimensionMode() === "height") {
    if (els.dontUpscale.checked && target >= item.height) return [item.width, item.height];
    return [Math.max(1, Math.round(item.width * (target / item.height))), target];
  }
  if (els.dontUpscale.checked && target >= item.width) return [item.width, item.height];
  return [target, Math.max(1, Math.round(item.height * (target / item.width)))];
}

function extOf(name) {
  const m = /\.([a-z0-9]+)$/i.exec(name || "");
  return m ? m[1].toUpperCase().slice(0, 4) : "IMG";
}

function renderStats() {
  const valid = items.filter((it) => !it.error);
  const done = items.filter((it) => it.status === "done" && it.outputBytes != null);
  const totalOrig = valid.reduce((s, it) => s + (it.bytes || 0), 0);
  const totalNew = done.reduce((s, it) => s + (it.outputBytes || 0), 0);
  els.statsBar.hidden = !items.length;
  els.statOriginal.textContent = fmtBytes(totalOrig);
  els.statResized.textContent = done.length ? fmtBytes(totalNew) : "—";
  const saved = totalOrig - totalNew;
  els.statSaved.textContent = done.length
    ? "(" + (saved >= 0 ? "saved " : "grew ") + fmtBytes(Math.abs(saved)) + ")"
    : "";
  els.queueCount.textContent = items.length + (items.length === 1 ? " image" : " images");
  els.emptyState.style.display = items.length ? "none" : "block";
  els.resizeBtn.disabled = resizing || !valid.length;
  els.clearBtn.disabled = resizing || !items.length;
}

function renderList() {
  els.itemList.innerHTML = "";
  items.forEach((item) => {
    const li = document.createElement("li");
    li.className = "item";

    const tile = document.createElement("div");
    tile.className = "tile";
    tile.textContent = extOf(item.name);
    li.appendChild(tile);

    const main = document.createElement("div");
    const name = document.createElement("div");
    name.className = "item-name";
    name.textContent = item.name;
    main.appendChild(name);

    const meta = document.createElement("div");
    meta.className = "item-meta";
    if (item.error) {
      meta.textContent = item.error;
    } else if (item.status === "done" && item.newWidth) {
      meta.innerHTML =
        escapeHtml(item.width + "×" + item.height + " (" + fmtBytes(item.bytes) + ")") +
        ' <span class="arrow">→</span> <span class="new-size">' +
        escapeHtml(item.newWidth + "×" + item.newHeight + " (" + fmtBytes(item.outputBytes) + ")") +
        "</span>";
    } else {
      const p = previewDims(item);
      meta.innerHTML = p
        ? escapeHtml(item.width + "×" + item.height + " (" + fmtBytes(item.bytes) + ")") +
          ' <span class="arrow">→</span> <span class="new-size">' +
          escapeHtml(p[0] + "×" + p[1]) +
          "</span>"
        : "—";
    }
    main.appendChild(meta);

    if (item.status === "done" && item.output) {
      const out = document.createElement("div");
      out.className = "item-out";
      out.textContent = item.output;
      main.appendChild(out);
    }
    li.appendChild(main);

    const chip = document.createElement("span");
    chip.className = "status-chip" + (item.status === "done" ? " done" : item.status === "error" ? " error" : item.status === "working" ? " working" : "");
    chip.textContent = item.status === "done" ? "Done" : item.status === "error" ? "Error" : item.status === "working" ? "Resizing…" : "Queued";
    li.appendChild(chip);

    els.itemList.appendChild(li);
  });
  renderStats();
}

async function addPaths(paths) {
  const clean = (paths || []).map((p) => String(p || "").trim().replace(/^"|"$/g, "")).filter(Boolean);
  if (!clean.length) return;
  els.statusText.textContent = "Reading images…";
  try {
    const inspected = await invoke("inspect_images", { paths: clean });
    const existing = new Set(items.map((it) => it.path));
    inspected.forEach((r) => {
      if (existing.has(r.path)) return;
      items.push({
        path: r.path,
        name: r.name,
        width: r.width,
        height: r.height,
        bytes: r.bytes,
        error: r.error,
        status: r.error ? "error" : "queued",
        output: null,
        newWidth: null,
        newHeight: null,
        outputBytes: null
      });
    });
    els.statusText.textContent = inspected.length
      ? "Added " + inspected.length + " image(s). One target size applies to the whole queue."
      : "Nothing readable was found at those paths.";
  } catch (err) {
    els.statusText.textContent = "Could not read those paths: " + err;
  }
  renderList();
}

async function resizeAll() {
  const valid = items.filter((it) => !it.error);
  if (!valid.length || resizing) return;
  resizing = true;
  items.forEach((it) => { if (!it.error) it.status = "working"; });
  renderList();
  els.statusText.textContent = "Resizing " + valid.length + " image(s)…";
  try {
    const results = await invoke("resize_batch", {
      paths: valid.map((it) => it.path),
      target: targetValue(),
      dimension: dimensionMode(),
      outputFormat: els.outputFormat.value,
      quality: parseInt(els.qualityRange.value, 10) || 85,
      dontUpscale: els.dontUpscale.checked,
      outputDir: els.outputDir.value.trim() || null
    });
    const byInput = new Map(results.map((r) => [r.input, r]));
    let ok = 0, failed = 0;
    items.forEach((it) => {
      const r = byInput.get(it.path);
      if (!r) return;
      if (r.error) {
        it.status = "error";
        it.error = r.error;
        failed++;
      } else {
        it.status = "done";
        it.output = r.output;
        it.newWidth = r.new_width;
        it.newHeight = r.new_height;
        it.outputBytes = r.output_bytes;
        ok++;
      }
    });
    els.statusText.textContent = "Done — " + ok + " resized" + (failed ? ", " + failed + " failed (see rows above)" : "") + ".";
  } catch (err) {
    items.forEach((it) => { if (it.status === "working") it.status = "queued"; });
    els.statusText.textContent = "Resize failed: " + err;
  } finally {
    resizing = false;
    renderList();
  }
}

function setupDragDrop() {
  try {
    const appWindow = window.__TAURI__.window.getCurrentWindow();
    appWindow.onDragDropEvent((event) => {
      const p = event.payload;
      if (p.type === "over" || p.type === "enter") {
        els.dropzone.classList.add("dragging");
      } else if (p.type === "leave") {
        els.dropzone.classList.remove("dragging");
      } else if (p.type === "drop") {
        els.dropzone.classList.remove("dragging");
        addPaths(p.paths || []);
      }
    });
  } catch (err) {
    els.statusText.textContent = "Drag-and-drop unavailable in this context — paste paths below instead.";
  }
}

window.addEventListener("DOMContentLoaded", () => {
  setupDragDrop();

  [els.targetSize, els.outputFormat, els.dontUpscale].forEach((el) => {
    el.addEventListener("input", renderList);
    el.addEventListener("change", renderList);
  });
  document.querySelectorAll('input[name="dimension"]').forEach((radio) => {
    radio.addEventListener("change", renderList);
  });
  els.qualityRange.addEventListener("input", () => {
    els.qualityValue.textContent = els.qualityRange.value + "%";
  });

  els.addPathsBtn.addEventListener("click", () => {
    addPaths(els.pathsInput.value.split(/\r?\n/));
    els.pathsInput.value = "";
  });

  els.resizeBtn.addEventListener("click", resizeAll);
  els.clearBtn.addEventListener("click", () => {
    if (resizing) return;
    items = [];
    els.statusText.textContent = "";
    renderList();
  });

  renderList();
});
