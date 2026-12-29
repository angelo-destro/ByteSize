/* ByteSize frontend — Pine Darkroom UI.
   All resizing stays in the Rust backend; this file only renders state and
   forwards user actions through Tauri's invoke API. */

const tauri = window.__TAURI__ || null;
const invoke =
  tauri && tauri.core && typeof tauri.core.invoke === "function"
    ? tauri.core.invoke.bind(tauri.core)
    : async () => {
        throw new Error("the desktop runtime is not available");
      };

const $ = (id) => document.getElementById(id);

const els = {
  dropzone: $("dropzone"),
  pathsInput: $("pathsInput"),
  addPathsBtn: $("addPathsBtn"),
  targetWidth: $("targetWidth"),
  targetHeight: $("targetHeight"),
  outputFormat: $("outputFormat"),
  qualityRange: $("qualityRange"),
  qualityValue: $("qualityValue"),
  dontUpscale: $("dontUpscale"),
  outputDir: $("outputDir"),
  resizeBtn: $("resizeBtn"),
  clearBtn: $("clearBtn"),
  statusText: $("statusText"),
  statsBar: $("statsBar"),
  statOriginal: $("statOriginal"),
  statResized: $("statResized"),
  statSaved: $("statSaved"),
  statSavedLabel: $("statSavedLabel"),
  savedTile: $("savedTile"),
  queueCount: $("queueCount"),
  queueMeta: $("queueMeta"),
  itemList: $("itemList"),
  emptyState: $("emptyState"),
  sumState: $("sumState"),
  sumBarWrap: $("sumBarWrap"),
  sumBar: $("sumBar"),
  sumBefore: $("sumBefore"),
  sumAfter: $("sumAfter"),
  sumSaved: $("sumSaved"),
  themeToggle: $("themeToggle"),
  themeLabel: $("themeLabel"),
  versionBadge: $("versionBadge"),
  winMin: $("winMin"),
  winMax: $("winMax"),
  winClose: $("winClose")
};

const THEME_KEY = "bytesize.theme";

let items = [];
let resizing = false;
let appWindow = null;

/* ---------- settings helpers ---------- */

function clampTarget(el) {
  const v = parseInt(el.value, 10);
  if (!v || v < 1) return 600;
  return Math.min(10000, v);
}

// The target is a box: every image is scaled to fit inside it with its
// aspect ratio preserved, so neither output dimension exceeds the box.
function targetDims() {
  return { width: clampTarget(els.targetWidth), height: clampTarget(els.targetHeight) };
}

function fmtBytes(bytes) {
  if (bytes == null) return "—";
  if (bytes < 1024) return bytes + " B";
  const kb = bytes / 1024;
  if (kb < 1023.5) return Math.round(kb) + " KB";
  const mb = bytes / (1024 * 1024);
  if (mb < 1023.5) return mb.toFixed(1) + " MB";
  return (bytes / (1024 * 1024 * 1024)).toFixed(2) + " GB";
}

function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function previewDims(item) {
  if (!item.width || !item.height) return null;
  const box = targetDims();
  if (els.dontUpscale.checked && item.width <= box.width && item.height <= box.height) {
    return [item.width, item.height];
  }
  // Width limiting when box.width / item.width <= box.height / item.height.
  if (box.width * item.height <= box.height * item.width) {
    return [box.width, Math.max(1, Math.round((item.height * box.width) / item.width))];
  }
  return [Math.max(1, Math.round((item.width * box.height) / item.height)), box.height];
}

function extOf(name) {
  const m = /\.([a-z0-9]+)$/i.exec(name || "");
  return m ? m[1].toUpperCase().slice(0, 4) : "IMG";
}

function thumbClass(name) {
  const m = /\.([a-z0-9]+)$/i.exec(name || "");
  const ext = m ? m[1].toLowerCase() : "";
  if (ext === "jpg" || ext === "jpeg") return "t-jpg";
  if (ext === "png") return "t-png";
  if (ext === "webp") return "t-webp";
  if (ext === "gif") return "t-gif";
  return "t-other";
}

function setStatus(text, tone) {
  els.statusText.textContent = text || "";
  if (text) els.statusText.dataset.tone = tone || "ok";
  else delete els.statusText.dataset.tone;
}

function syncQuality() {
  const min = parseInt(els.qualityRange.min, 10) || 0;
  const max = parseInt(els.qualityRange.max, 10) || 100;
  const value = parseInt(els.qualityRange.value, 10) || 0;
  els.qualityValue.textContent = value + "%";
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  els.qualityRange.style.setProperty("--pct", pct.toFixed(2) + "%");
}

// The full example path fits the single-line paste bar only when the window is
// wide enough; narrower windows get the short prompt instead of a clipped wrap.
function syncPastePlaceholder() {
  els.pathsInput.placeholder = window.innerWidth < 1020
    ? "Or paste file paths, one per line"
    : "Or paste file paths, one per line — C:\\Photos\\IMG_0001.jpg";
}

/* ---------- rendering ---------- */

function renderStats() {
  const total = items.length;
  const valid = items.filter((it) => !it.error);
  const done = items.filter((it) => it.status === "done");
  const failed = items.filter((it) => it.status === "error");
  const working = items.filter((it) => it.status === "working");
  const queued = items.filter((it) => it.status === "queued");

  const totalOrig = valid.reduce((s, it) => s + (it.bytes || 0), 0);
  const totalNew = done.reduce((s, it) => s + (it.outputBytes || 0), 0);
  const hasDone = done.some((it) => it.outputBytes != null);
  const saved = totalOrig - totalNew;

  // Stat tiles
  els.statOriginal.textContent = fmtBytes(totalOrig);
  els.statResized.textContent = hasDone ? fmtBytes(totalNew) : "—";
  if (hasDone) {
    const grew = saved < 0;
    els.statSavedLabel.textContent = grew ? "Grew" : "Saved";
    els.statSaved.textContent = fmtBytes(Math.abs(saved));
    els.savedTile.classList.toggle("neg", grew);
    els.sumSaved.textContent = (grew ? "grew " : "saved ") + fmtBytes(Math.abs(saved));
  } else {
    els.statSavedLabel.textContent = "Saved";
    els.statSaved.textContent = "—";
    els.savedTile.classList.remove("neg");
    els.sumSaved.textContent = "";
  }

  // Sidebar "This batch" summary
  const pct = total ? Math.round((done.length / total) * 100) : 0;
  els.sumBar.style.width = pct + "%";
  els.sumBarWrap.setAttribute("aria-valuenow", String(pct));
  els.sumBefore.textContent = fmtBytes(totalOrig);
  els.sumAfter.textContent = hasDone ? fmtBytes(totalNew) : "—";
  els.sumState.textContent = total
    ? done.length + " of " + total + " resized"
    : "Nothing queued yet";

  // Queue header
  const parts = [];
  if (done.length) parts.push(done.length + " done");
  if (working.length) parts.push(working.length + " resizing");
  if (queued.length) parts.push(queued.length + " waiting");
  if (failed.length) parts.push(failed.length + " failed");
  els.queueMeta.textContent = total ? parts.join(" · ") : "Nothing queued yet";
  els.queueCount.textContent = total + (total === 1 ? " image" : " images");

  // Empty state + action buttons
  els.emptyState.hidden = total > 0;
  els.resizeBtn.disabled = resizing || !valid.length;
  els.clearBtn.disabled = resizing || !total;
}

function chipFor(item) {
  if (item.status === "done") return ["done", "Done"];
  if (item.status === "error") return ["err", "Error"];
  if (item.status === "working") return ["work", "Resizing…"];
  return ["queued", "Queued"];
}

function renderList() {
  const frag = document.createDocumentFragment();

  items.forEach((item) => {
    const li = document.createElement("li");
    li.className = "row" + (item.error ? " has-error" : "");

    const tile = document.createElement("div");
    tile.className = "th " + thumbClass(item.name);
    tile.textContent = extOf(item.name);
    tile.setAttribute("aria-hidden", "true");
    li.appendChild(tile);

    const main = document.createElement("div");
    main.className = "rmain";

    const name = document.createElement("div");
    name.className = "nm";
    name.textContent = item.name;
    name.title = item.path || item.name;
    main.appendChild(name);

    const meta = document.createElement("div");
    meta.className = "mt" + (item.error ? " err" : "");
    if (item.error) {
      meta.textContent = item.error;
      meta.title = item.error;
    } else if (item.status === "done" && item.newWidth) {
      meta.innerHTML =
        escapeHtml(item.width + "×" + item.height + " (" + fmtBytes(item.bytes) + ")") +
        ' <span class="ar">→</span> <span class="nw">' +
        escapeHtml(item.newWidth + "×" + item.newHeight + " (" + fmtBytes(item.outputBytes) + ")") +
        "</span>";
    } else {
      const p = previewDims(item);
      meta.innerHTML = p
        ? escapeHtml(item.width + "×" + item.height + " (" + fmtBytes(item.bytes) + ")") +
          ' <span class="ar">→</span> <span class="nw">' +
          escapeHtml(p[0] + "×" + p[1]) +
          "</span>"
        : "—";
    }
    main.appendChild(meta);

    if (item.status === "done" && item.output) {
      const out = document.createElement("div");
      out.className = "out";
      out.textContent = item.output;
      out.title = item.output;
      main.appendChild(out);
    }
    li.appendChild(main);

    const [cls, label] = chipFor(item);
    const chip = document.createElement("span");
    chip.className = "sc " + cls;
    chip.textContent = label;
    li.appendChild(chip);

    frag.appendChild(li);
  });

  els.itemList.replaceChildren(frag);
  renderStats();
}

/* ---------- backend actions ---------- */

async function addPaths(paths) {
  const clean = (paths || [])
    .map((p) => String(p || "").trim().replace(/^"|"$/g, ""))
    .filter(Boolean);
  if (!clean.length) return;

  setStatus("Reading images…", "busy");
  try {
    const inspected = await invoke("inspect_images", { paths: clean });
    const existing = new Set(items.map((it) => it.path));
    inspected.forEach((r) => {
      if (existing.has(r.path)) return;
      existing.add(r.path);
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
    if (inspected.length) {
      setStatus("Added " + inspected.length + " image(s). One target size applies to the whole queue.", "ok");
    } else {
      setStatus("Nothing readable was found at those paths.", "err");
    }
  } catch (err) {
    setStatus("Could not read those paths: " + err, "err");
  }
  renderList();
}

async function resizeAll() {
  const valid = items.filter((it) => !it.error);
  if (!valid.length || resizing) return;

  resizing = true;
  items.forEach((it) => { if (!it.error) it.status = "working"; });
  renderList();
  setStatus("Resizing " + valid.length + " image(s)…", "busy");

  try {
    const box = targetDims();
    const results = await invoke("resize_batch", {
      paths: valid.map((it) => it.path),
      targetWidth: box.width,
      targetHeight: box.height,
      outputFormat: els.outputFormat.value,
      quality: parseInt(els.qualityRange.value, 10) || 85,
      dontUpscale: els.dontUpscale.checked,
      outputDir: els.outputDir.value.trim() || null
    });
    const byInput = new Map(results.map((r) => [r.input, r]));
    let ok = 0;
    let failed = 0;
    items.forEach((it) => {
      const r = byInput.get(it.path);
      if (!r) return;
      if (r.error) {
        it.status = "error";
        it.error = r.error;
        failed++;
      } else {
        it.status = "done";
        it.error = null;
        it.output = r.output;
        it.newWidth = r.new_width;
        it.newHeight = r.new_height;
        it.outputBytes = r.output_bytes;
        ok++;
      }
    });
    const errors = items.filter((it) => it.status === "error").length;
    setStatus(
      "Done — " + ok + " resized" + (errors ? ", " + errors + " failed (see rows above)" : "") + ".",
      errors ? "err" : "ok"
    );
  } catch (err) {
    items.forEach((it) => { if (it.status === "working") it.status = "queued"; });
    setStatus("Resize failed: " + err, "err");
  } finally {
    resizing = false;
    items.forEach((it) => { if (it.status === "working") it.status = "queued"; });
    renderList();
  }
}

function submitPastedPaths() {
  const raw = els.pathsInput.value;
  if (!raw.trim()) return;
  els.pathsInput.value = "";
  addPaths(raw.split(/\r?\n/));
}

/* ---------- window chrome ---------- */

function getAppWindow() {
  try {
    const w = window.__TAURI__ && window.__TAURI__.window;
    return w && typeof w.getCurrentWindow === "function" ? w.getCurrentWindow() : null;
  } catch (err) {
    return null;
  }
}

function callWindow(method) {
  if (!appWindow || typeof appWindow[method] !== "function") return;
  try {
    const res = appWindow[method]();
    if (res && typeof res.catch === "function") res.catch(() => {});
  } catch (err) {}
}

function setupWindowControls() {
  if (!appWindow) return;

  els.winMin.addEventListener("click", () => callWindow("minimize"));
  els.winMax.addEventListener("click", () => callWindow("toggleMaximize"));
  els.winClose.addEventListener("click", () => callWindow("close"));

  const syncMaximized = async () => {
    if (typeof appWindow.isMaximized !== "function") return;
    try {
      const maximized = await appWindow.isMaximized();
      document.documentElement.classList.toggle("is-maximized", !!maximized);
      const label = maximized ? "Restore" : "Maximize";
      els.winMax.title = label;
      els.winMax.setAttribute("aria-label", label);
    } catch (err) {}
  };

  if (typeof appWindow.onResized === "function") {
    try {
      const pending = appWindow.onResized(syncMaximized);
      if (pending && typeof pending.catch === "function") pending.catch(() => {});
    } catch (err) {}
  }
  syncMaximized();
}

// Show the real app version next to the name when the Tauri app API is
// available; the static "v0.1.0" in the HTML is the fallback (plain browser).
async function syncAppVersion() {
  if (!els.versionBadge) return;
  try {
    const app = window.__TAURI__ && window.__TAURI__.app;
    if (app && typeof app.getVersion === "function") {
      const v = await app.getVersion();
      if (v) els.versionBadge.textContent = "v" + v;
    }
  } catch (err) {}
}

function setupTheme() {
  const root = document.documentElement;

  const apply = (theme, persist) => {
    const light = theme === "light";
    if (light) root.dataset.theme = "light";
    else delete root.dataset.theme;

    const label = light ? "Dark" : "Light";
    const tip = light ? "Switch to dark mode" : "Switch to light mode";
    els.themeLabel.textContent = label;
    els.themeToggle.title = tip;
    els.themeToggle.setAttribute("aria-label", tip);
    els.themeToggle.setAttribute("aria-pressed", String(light));

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", light ? "#f8fcfa" : "#08100e");

    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, light ? "light" : "dark");
      } catch (err) {}
    }
  };

  apply(root.dataset.theme === "light" ? "light" : "dark", false);
  els.themeToggle.addEventListener("click", () => {
    const next = root.dataset.theme === "light" ? "dark" : "light";
    apply(next, true);
  });
}

function setupDragDrop() {
  const unavailable = () =>
    setStatus("Drag-and-drop unavailable in this context — paste paths below instead.", "busy");

  if (!appWindow || typeof appWindow.onDragDropEvent !== "function") {
    unavailable();
    return;
  }

  try {
    const pending = appWindow.onDragDropEvent((event) => {
      const p = event.payload || {};
      if (p.type === "over" || p.type === "enter") {
        els.dropzone.classList.add("dragging");
      } else if (p.type === "leave") {
        els.dropzone.classList.remove("dragging");
      } else if (p.type === "drop") {
        els.dropzone.classList.remove("dragging");
        addPaths(p.paths || []);
      }
    });
    if (pending && typeof pending.catch === "function") pending.catch(unavailable);
  } catch (err) {
    unavailable();
  }
}

/* ---------- init ---------- */

function init() {
  appWindow = getAppWindow();

  setupTheme();
  syncAppVersion();
  setupWindowControls();
  setupDragDrop();

  [els.targetWidth, els.targetHeight, els.outputFormat, els.dontUpscale].forEach((el) => {
    el.addEventListener("input", renderList);
    el.addEventListener("change", renderList);
  });
  els.qualityRange.addEventListener("input", syncQuality);

  els.addPathsBtn.addEventListener("click", submitPastedPaths);
  els.pathsInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      submitPastedPaths();
    }
  });
  window.addEventListener("resize", syncPastePlaceholder);
  syncPastePlaceholder();

  els.resizeBtn.addEventListener("click", resizeAll);
  els.clearBtn.addEventListener("click", () => {
    if (resizing) return;
    items = [];
    setStatus("");
    renderList();
  });

  syncQuality();
  renderList();
}

if (document.readyState === "loading") {
  window.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
