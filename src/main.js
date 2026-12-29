/* ByteSize frontend — Slate Darkroom UI.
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
  targetWidth: $("targetWidth"),
  targetHeight: $("targetHeight"),
  aspectLock: $("aspectLock"),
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
  themeToggle: $("themeToggle"),
  themeLabel: $("themeLabel"),
  versionBadge: $("versionBadge"),
  modeHint: $("modeHint"),
  previewPane: $("previewPane"),
  previewStage: $("previewStage"),
  previewCanvas: $("previewCanvas"),
  previewImg: $("previewImg"),
  previewCaption: $("previewCaption"),
  previewTitle: $("previewTitle"),
  previewEmpty: $("previewEmpty"),
  queueCollapse: $("queueCollapse"),
  queuePanel: $("queuePanel"),
  panelSplitter: $("panelSplitter"),
  mainCol: document.querySelector(".main"),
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

// The target is a box. How an image lands in it depends on the mode:
//   fit  — scaled to fit inside, aspect preserved, output size varies
//   fill — scaled to cover, then center-cropped to the exact box
//   pad  — scaled to fit, centered on an exact-size canvas (nothing cut)
function targetDims() {
  return { width: clampTarget(els.targetWidth), height: clampTarget(els.targetHeight) };
}

function modeValue() {
  const checked = document.querySelector('input[name="resizeMode"]:checked');
  return checked ? checked.value : "fit";
}

const MODE_LABELS = { fit: "Fit", fill: "Fill crop", pad: "Pad" };
const MODE_HINTS = {
  fit: "Images fit inside this box — aspect ratio preserved.",
  fill: "Scaled to fill the box, then center-cropped.",
  pad: "Centered on an exact-size canvas — nothing is cut off."
};

function syncModeHint() {
  if (els.modeHint) els.modeHint.textContent = MODE_HINTS[modeValue()] || MODE_HINTS.fit;
}

/* Aspect-ratio lock for the target box: while locked, editing width updates
   height (and vice versa) in proportion to the ratio captured at lock time. */
const ASPECT_LOCK_KEY = "bytesize.aspectLock";
let aspectLocked = false;
let lockedRatio = 1;

function syncAspectLock(sourceEl) {
  if (!aspectLocked) return;
  const v = parseInt(sourceEl.value, 10);
  if (!v || v < 1) return;
  const clampDim = (n) => String(Math.min(10000, Math.max(1, n)));
  if (sourceEl === els.targetWidth) {
    els.targetHeight.value = clampDim(Math.round(v / lockedRatio));
  } else if (sourceEl === els.targetHeight) {
    els.targetWidth.value = clampDim(Math.round(v * lockedRatio));
  }
}

function setupAspectLock() {
  try {
    aspectLocked = localStorage.getItem(ASPECT_LOCK_KEY) === "1";
  } catch (err) {}
  if (aspectLocked) lockedRatio = clampTarget(els.targetWidth) / clampTarget(els.targetHeight);

  const apply = () => {
    els.aspectLock.setAttribute("aria-pressed", String(aspectLocked));
    els.aspectLock.setAttribute("aria-label", aspectLocked ? "Unlock target aspect ratio" : "Lock target aspect ratio");
    els.aspectLock.title = aspectLocked
      ? "Aspect ratio locked — editing one size updates the other"
      : "Lock width and height together";
  };
  apply();

  els.aspectLock.addEventListener("click", () => {
    aspectLocked = !aspectLocked;
    if (aspectLocked) lockedRatio = clampTarget(els.targetWidth) / clampTarget(els.targetHeight);
    apply();
    try {
      localStorage.setItem(ASPECT_LOCK_KEY, aspectLocked ? "1" : "0");
    } catch (err) {}
  });
  [els.targetWidth, els.targetHeight].forEach((el) => {
    el.addEventListener("input", () => {
      syncAspectLock(el);
      renderList();
    });
  });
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
  const mode = modeValue();
  const ow = item.width;
  const oh = item.height;
  const inside = ow <= box.width && oh <= box.height;
  if (mode === "fill") {
    if (els.dontUpscale.checked && inside) return [ow, oh];
    return [box.width, box.height];
  }
  if (mode === "pad") return [box.width, box.height];
  if (els.dontUpscale.checked && inside) return [ow, oh];
  // Width limiting when box.width / ow <= box.height / oh.
  if (box.width * oh <= box.height * ow) {
    return [box.width, Math.max(1, Math.round((oh * box.width) / ow))];
  }
  return [Math.max(1, Math.round((ow * box.height) / oh)), box.height];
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

  // Stat tiles (moved into the sidebar)
  els.statOriginal.textContent = fmtBytes(totalOrig);
  els.statResized.textContent = hasDone ? fmtBytes(totalNew) : "—";
  if (hasDone) {
    const grew = saved < 0;
    els.statSavedLabel.textContent = grew ? "Grew" : "Saved";
    els.statSaved.textContent = fmtBytes(Math.abs(saved));
    els.savedTile.classList.toggle("neg", grew);
  } else {
    els.statSavedLabel.textContent = "Saved";
    els.statSaved.textContent = "—";
    els.savedTile.classList.remove("neg");
  }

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
  ensurePreviewSelection();
  const frag = document.createDocumentFragment();

  items.forEach((item) => {
    const li = document.createElement("li");
    li.className = "row" + (item.error ? " has-error" : "");
    if (item === previewItem) li.setAttribute("aria-current", "true");

    const tile = document.createElement("div");
    tile.className = "th " + thumbClass(item.name);
    if (!item.error && item.thumb) {
      const mode = modeValue();
      const img = document.createElement("img");
      img.className = "thumbimg";
      img.src = item.thumb;
      img.alt = "";
      img.style.objectFit = mode === "fill" ? "cover" : "contain";
      tile.appendChild(img);
      if (mode === "pad") {
        tile.style.background =
          "repeating-conic-gradient(var(--checker-a) 0% 25%, var(--checker-b) 0% 50%) 0 0 / 12px 12px";
      }
      tile.setAttribute("role", "button");
      tile.setAttribute("tabindex", "0");
      tile.setAttribute("aria-label", "Preview " + item.name);
      tile.title = "Show " + item.name + " in the preview";
      tile.addEventListener("click", () => selectPreview(item));
      tile.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectPreview(item);
        }
      });
    } else {
      tile.textContent = extOf(item.name);
      tile.setAttribute("aria-hidden", "true");
    }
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
  syncPreview();
}

/* ---------- preview pane + thumbnails ---------- */

let previewItem = null;
let thumbQueue = [];
let thumbActive = 0;

function ensurePreviewSelection() {
  if (previewItem && items.includes(previewItem) && !previewItem.error) return;
  previewItem = items.find((it) => !it.error) || null;
}

function selectPreview(item) {
  if (!item || item.error) return;
  previewItem = item;
  renderList();
}

function setEmptyText(title, sub) {
  const b = els.previewEmpty && els.previewEmpty.querySelector("b");
  const s = els.previewEmpty && els.previewEmpty.querySelector("span");
  if (b) b.textContent = title;
  if (s) s.textContent = sub;
}

function fitPreviewCanvas(dims, capAtActual) {
  const stage = els.previewStage;
  if (!stage || !els.previewCanvas) return;
  const cs = getComputedStyle(stage);
  const availW = stage.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
  const availH = stage.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0);
  if (availW <= 0 || availH <= 0) return;
  const w = dims && dims[0] > 0 ? dims[0] : 3;
  const h = dims && dims[1] > 0 ? dims[1] : 2;
  let scale = Math.min(availW / w, availH / h);
  if (capAtActual) {
    // Never display the image larger than its actual pixels: cap at the
    // output size (dims) and at the thumbnail's natural size when loaded.
    // Upscaling past either point only blurs.
    scale = Math.min(scale, 1);
    const nw = els.previewImg ? els.previewImg.naturalWidth : 0;
    const nh = els.previewImg ? els.previewImg.naturalHeight : 0;
    if (nw > 0 && nh > 0) scale = Math.min(scale, nw / w, nh / h);
  }
  els.previewCanvas.style.width = Math.max(1, Math.floor(w * scale)) + "px";
  els.previewCanvas.style.height = Math.max(1, Math.floor(h * scale)) + "px";
  els.previewCanvas.style.setProperty("--ar", String(w / h));
}

function refreshPreview() {
  const canvas = els.previewCanvas;
  if (!canvas) return;
  if (!previewItem) {
    els.previewTitle.textContent = "No image selected";
    els.previewCaption.textContent = "Add images to preview the result.";
    els.previewImg.removeAttribute("src");
    canvas.className = "pcanvas fit is-empty";
    setEmptyText("No preview yet", "Add images and click a thumbnail to see the result here.");
    fitPreviewCanvas([3, 2]);
    return;
  }
  const item = previewItem;
  const box = targetDims();
  const mode = modeValue();
  const p = previewDims(item);
  els.previewTitle.textContent = item.name;
  els.previewCaption.textContent = p
    ? item.width + "×" + item.height + " → " + p[0] + "×" + p[1] +
      " · " + (MODE_LABELS[mode] || mode) + " · box " + box.width + "×" + box.height
    : item.name;
  canvas.className = "pcanvas " + mode + (item.thumb ? " has-image" : " is-empty");
  if (item.thumb) els.previewImg.src = item.thumb;
  else {
    els.previewImg.removeAttribute("src");
    setEmptyText("Loading preview…", "Preparing a reduced-size copy of " + item.name + ".");
  }
  fitPreviewCanvas(p || [item.width || 3, item.height || 2], true);
}

function syncPreview() {
  ensurePreviewSelection();
  refreshPreview();
}

function queueThumbs() {
  items.forEach((it) => {
    if (it.error || it.thumb || it.thumbPending) return;
    it.thumbPending = true;
    thumbQueue.push(it);
  });
  pumpThumbs();
}

function pumpThumbs() {
  while (thumbActive < 3 && thumbQueue.length) {
    const it = thumbQueue.shift();
    thumbActive++;
    invoke("thumbnail", { path: it.path })
      .then((url) => {
        if (url && items.includes(it)) it.thumb = url;
      })
      .catch(() => {})
      .finally(() => {
        it.thumbPending = false;
        thumbActive--;
        if (items.includes(it)) renderList();
        pumpThumbs();
      });
  }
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
  queueThumbs();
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
      mode: modeValue(),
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
    if (meta) meta.setAttribute("content", light ? "#f8fcfa" : "#090b0d");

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
    setStatus("Drag-and-drop unavailable in this context.", "busy");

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

/* ---------- panel split (preview / queue) ---------- */

const LAYOUT_KEY = "bytesize.layout";
let layout = { queueW: null, queueCollapsed: false };

function clampQueueWidth(w) {
  const mainW = els.mainCol ? els.mainCol.clientWidth : 0;
  const max = Math.max(180, mainW - 260);
  return Math.round(Math.min(max, Math.max(180, w)));
}

function saveLayout() {
  try {
    localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout));
  } catch (err) {}
}

function applyLayout() {
  if (!els.mainCol || !els.queuePanel || !els.panelSplitter) return;

  if (layout.queueW == null) els.mainCol.style.removeProperty("--queue-w");
  else els.mainCol.style.setProperty("--queue-w", layout.queueW + "px");

  els.queuePanel.classList.toggle("rail", layout.queueCollapsed);
  els.panelSplitter.classList.toggle("split-hidden", layout.queueCollapsed);

  els.queueCollapse.textContent = layout.queueCollapsed ? "»" : "Collapse";
  els.queueCollapse.setAttribute("aria-expanded", String(!layout.queueCollapsed));
  els.queueCollapse.setAttribute("aria-label", layout.queueCollapsed ? "Expand queue panel" : "Collapse queue panel to thumbnails");
  els.queueCollapse.title = layout.queueCollapsed ? "Expand queue panel" : "Collapse queue to thumbnails";

  const w = layout.queueW != null && !layout.queueCollapsed
    ? layout.queueW
    : Math.round(els.queuePanel.getBoundingClientRect().width);
  els.panelSplitter.setAttribute("aria-valuenow", String(w));
  els.panelSplitter.setAttribute("aria-valuemax", String(clampQueueWidth(100000)));
  els.panelSplitter.setAttribute("aria-valuetext", "Queue panel " + w + " pixels wide");
  requestAnimationFrame(() => refreshPreview());
}

function setupPanelLayout() {
  try {
    const saved = JSON.parse(localStorage.getItem(LAYOUT_KEY) || "null");
    if (saved && typeof saved === "object") {
      layout.queueCollapsed = !!saved.queueCollapsed;
      if (typeof saved.queueW === "number" && saved.queueW > 0) layout.queueW = clampQueueWidth(saved.queueW);
    }
  } catch (err) {}

  applyLayout();

  els.queueCollapse.addEventListener("click", () => {
    layout.queueCollapsed = !layout.queueCollapsed;
    applyLayout();
    saveLayout();
    requestAnimationFrame(() => refreshPreview());
  });

  const splitter = els.panelSplitter;
  let dragStartX = 0;
  let dragStartW = 0;

  const onMove = (e) => {
    layout.queueW = clampQueueWidth(dragStartW + (e.clientX - dragStartX));
    applyLayout();
  };
  const onUp = (e) => {
    splitter.removeEventListener("pointermove", onMove);
    splitter.removeEventListener("pointerup", onUp);
    splitter.removeEventListener("pointercancel", onUp);
    saveLayout();
    // Mouse/touch drags should not leave the grip highlighted afterwards:
    // drop focus so green only shows while hovering or dragging. Keyboard
    // users tabbing to the splitter keep their focus indicator.
    if (e && e.pointerType !== "keyboard") splitter.blur();
  };

  splitter.addEventListener("pointerdown", (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    dragStartX = e.clientX;
    dragStartW = els.queuePanel.getBoundingClientRect().width;
    try {
      splitter.setPointerCapture(e.pointerId);
    } catch (err) {}
    splitter.addEventListener("pointermove", onMove);
    splitter.addEventListener("pointerup", onUp);
    splitter.addEventListener("pointercancel", onUp);
  });
  splitter.addEventListener("dblclick", () => {
    layout.queueW = null;
    applyLayout();
    saveLayout();
  });
  splitter.addEventListener("keydown", (e) => {
    const current = layout.queueW != null ? layout.queueW : els.queuePanel.getBoundingClientRect().width;
    const step = e.shiftKey ? 1 : 10;
    let next = null;
    if (e.key === "ArrowRight") next = current + step;
    else if (e.key === "ArrowLeft") next = current - step;
    else if (e.key === "PageUp") next = current + 40;
    else if (e.key === "PageDown") next = current - 40;
    else if (e.key === "Home") next = 180;
    else if (e.key === "End") next = 100000;
    if (next == null) return;
    e.preventDefault();
    layout.queueW = clampQueueWidth(next);
    applyLayout();
    saveLayout();
  });
  window.addEventListener("resize", () => {
    if (layout.queueW != null) layout.queueW = clampQueueWidth(layout.queueW);
    applyLayout();
  });
}

/* ---------- init ---------- */

function init() {
  appWindow = getAppWindow();

  setupTheme();
  syncAppVersion();
  setupWindowControls();
  setupDragDrop();

  setupAspectLock();
  [els.targetWidth, els.targetHeight, els.outputFormat, els.dontUpscale].forEach((el) => {
    el.addEventListener("input", renderList);
    el.addEventListener("change", renderList);
  });
  document.querySelectorAll('input[name="resizeMode"]').forEach((radio) => {
    radio.addEventListener("change", () => { syncModeHint(); renderList(); });
  });
  syncModeHint();
  // Refit once the thumbnail loads so its natural size can cap the display.
  els.previewImg.addEventListener("load", () => {
    if (!previewItem) return;
    fitPreviewCanvas(previewDims(previewItem) || [previewItem.width || 3, previewItem.height || 2], true);
  });
  setupPanelLayout();
  els.qualityRange.addEventListener("input", syncQuality);

  window.addEventListener("resize", () => {
    refreshPreview();
  });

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
