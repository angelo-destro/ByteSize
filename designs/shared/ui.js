/* ByteSize design showcase — shared UI runtime.
   mount(root, design) wires a design's HTML template to the browser engine:
   settings controls, live preview stage (with before/after compare + zoom),
   queue list, stats, drag & drop, clipboard paste, shortcuts, toasts. */

import { icon, PRESETS, FORMATS, MODES, fmtBytes } from "./icons.js";
import { createEngine, DEFAULT_SETTINGS, extForFormat } from "./core.js";

const MODE_ICON = { fit: "fit", fill: "crop", pad: "frame" };
const MODE_LABEL = { fit: "Fit image", fill: "Crop canvas", pad: "Pad canvas" };
const MODE_SHORT = { fit: "Fit", fill: "Crop", pad: "Pad" };
const FORMAT_LABEL = { original: "Original format", jpeg: "JPEG", png: "PNG", webp: "WebP" };

function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function fmtDetail(fmt, s) {
  if (fmt === "png") return "PNG · lossless";
  return `${fmt.toUpperCase()} · ${s.quality}%`;
}

function presetById(id, custom = []) {
  return PRESETS.find((p) => p.id === id) || custom.find((p) => p.id === id);
}

/* --------------------------------------------------------------- helpers -- */

function statsHTML() {
  return `
    <div class="stat">
      <span class="stat-k">Before</span>
      <strong class="stat-v" data-count="before">—</strong>
      <span class="stat-s" data-count="beforeSub">—</span>
    </div>
    <div class="stat">
      <span class="stat-k">After</span>
      <strong class="stat-v" data-count="after">—</strong>
      <span class="stat-s" data-count="afterSub">—</span>
    </div>
    <div class="stat stat-hi" data-saved-tile>
      <span class="stat-k"><span data-count="savedLabel">Saved</span><span class="stat-ic">${icon("trending-up", 14)}</span></span>
      <strong class="stat-v" data-count="saved">—</strong>
      <span class="stat-s" data-count="savedSub">—</span>
    </div>`;
}

function presetChipsHTML({ ids, cls = "", showDims = false, group = false } = {}) {
  const list = ids ? PRESETS.filter((p) => ids.includes(p.id)) : PRESETS;
  const one = (p) =>
    `<button type="button" class="pchip" data-preset="${p.id}" title="${esc(p.label)} · ${p.w}×${p.h}"><span>${esc(p.short || p.label)}</span>${showDims ? `<small>${p.w}×${p.h}</small>` : ""}</button>`;
  if (!group) return `<div class="pchips${cls ? " " + cls : ""}">${list.map(one).join("")}</div>`;
  const groups = [...new Set(list.map((p) => p.group))];
  return groups
    .map((g) => `<div class="pgroup"><span class="pgroup-k">${g}</span><div class="pchips">${list.filter((p) => p.group === g).map(one).join("")}</div></div>`)
    .join("");
}

function presetOptionsHTML(custom = []) {
  const groups = [...new Set(PRESETS.map((p) => p.group))];
  const customGroup = custom.length
    ? `<optgroup label="My presets">${custom.map((p) => `<option value="${esc(p.id)}">${esc(p.label)} — ${p.w}×${p.h}</option>`).join("")}</optgroup>`
    : "";
  return `<option value="">Custom size</option>${customGroup}${groups
    .map((g) => `<optgroup label="${g}">${PRESETS.filter((p) => p.group === g).map((p) => `<option value="${p.id}">${esc(p.label)} — ${p.w}×${p.h}</option>`).join("")}</optgroup>`)
    .join("")}`;
}

function presetSelectHTML(cls = "", custom = []) {
  return `<select class="${cls}" data-bind="presetSelect" aria-label="Size preset">${presetOptionsHTML(custom)}</select>`;
}

function modeSegHTML({ icons = false, short = false, cls = "" } = {}) {
  return `<div class="seg${cls ? " " + cls : ""}" role="radiogroup" aria-label="Resize mode">
    <span class="seg-ind" aria-hidden="true"></span>
    ${MODES.map((m) => `<button type="button" role="radio" aria-checked="false" data-mode="${m.id}" title="${esc(m.hint)}">${icons ? icon(MODE_ICON[m.id], 15) : ""}<span>${short ? m.short : m.label}</span></button>`).join("")}
  </div>`;
}

function formatChipsHTML(cls = "") {
  return `<div class="fchips${cls ? " " + cls : ""}" role="group" aria-label="Output format">${FORMATS.map((f) => `<button type="button" class="fchip" data-format="${f.id}" title="${esc(f.hint)}">${f.label}</button>`).join("")}</div>`;
}

function formatSelectHTML(cls = "") {
  return `<select class="${cls}" data-bind="format" aria-label="Output format">${FORMATS.map((f) => `<option value="${f.id}">${FORMAT_LABEL[f.id]}</option>`).join("")}</select>`;
}

function winCtrlsHTML() {
  const b = (win, name, label) =>
    `<button type="button" class="win-btn win-${win}" data-action="win" data-win="${win}" title="${label}" aria-label="${label}">${icon(name, 15)}</button>`;
  return `<div class="win-ctrls" role="group" aria-label="Window controls">${b("min", "window-min", "Minimize")}${b("max", "window-max", "Maximize")}${b("close", "window-close", "Close")}</div>`;
}

function hiddenInputsHTML() {
  return `<input type="file" id="bs-file-input" class="bs-file-input" accept="image/*" multiple hidden />
  <input type="file" id="bs-folder-input" class="bs-file-input" webkitdirectory multiple hidden />`;
}

function defaultStageEmpty() {
  return `<div class="stage-empty">
    <div class="se-art">${icon("upload-cloud", 30)}</div>
    <b class="se-title">Drop images to get started</b>
    <p class="se-sub">Drag files or a folder anywhere, paste from the clipboard, or pick them from disk. Resizing runs right here in your browser.</p>
    <div class="se-cta">
      <button type="button" class="btn btn-primary" data-action="add">${icon("image-plus", 16)}<span>Choose images</span></button>
      <button type="button" class="btn btn-ghost" data-action="samples">${icon("sparkles", 16)}<span>Try sample photos</span></button>
    </div>
    <span class="se-hint">or press <kbd>Ctrl</kbd> + <kbd>V</kbd> to paste</span>
  </div>`;
}

function defaultQueueEmpty() {
  return `<li class="qempty"><span class="qe-ic">${icon("images", 18)}</span><span class="qe-txt"><b>Nothing queued yet</b><span>Added images appear here with before → after sizes.</span></span></li>`;
}

/* ------------------------------------------------------------------ mount -- */

export function mount(root, design) {
  const engine = createEngine();
  const state = engine.state;
  const config = design;
  if (config.compareDefault) state.view.compare = true;
  if (config.initialZoom) state.view.zoom = config.initialZoom;
  const body = document.body;
  const htmlEl = document.documentElement;
  const themeKey = `bytesize.designs.theme.${config.id}`;
  const dual = config.theme === "dual";

  /* ----- theme ----- */

  function currentTheme() {
    if (!dual) return config.theme === "light" ? "light" : "dark";
    return root.dataset.theme === "light" ? "light" : "dark";
  }

  function applyTheme(theme, persist) {
    if (!dual) {
      root.dataset.theme = theme;
    } else {
      root.dataset.theme = theme;
      if (persist) {
        try {
          localStorage.setItem(themeKey, theme);
        } catch (err) {}
      }
    }
    config.hooks?.onTheme?.(theme, ctx);
  }

  if (dual) {
    let saved = null;
    try {
      saved = localStorage.getItem(themeKey);
    } catch (err) {}
    root.dataset.theme = saved === "light" || saved === "dark" ? saved : config.defaultTheme || "dark";
  } else {
    root.dataset.theme = config.theme === "light" ? "light" : "dark";
  }

  /* ----- context + helpers ----- */

  const h = {
    icon,
    logo: (size = 24, cls = "") => `<img class="bs-logo${cls ? " " + cls : ""}" src="/shared/logo.svg" width="${size}" height="${size}" alt="" draggable="false" />`,
    kbd: (t) => `<kbd class="kbd">${esc(t)}</kbd>`,
    win: winCtrlsHTML,
    hiddenInputs: hiddenInputsHTML,
    modeSeg: modeSegHTML,
    formatChips: formatChipsHTML,
    formatSelect: formatSelectHTML,
    presetChips: presetChipsHTML,
    presetSelect: (cls = "") => presetSelectHTML(cls, state.customPresets),
    stats: statsHTML,
    modeIcon: (m) => icon(MODE_ICON[m] || "fit", 16),
  };

  const ctx = {
    root,
    engine,
    state,
    config,
    icon,
    h,
    presets: PRESETS,
    formats: FORMATS,
    modes: MODES,
    theme: currentTheme(),
  };

  /* ----- template ----- */

  root.innerHTML = config.template(ctx.h, ctx);

  /* ----- shared overlays in body ----- */

  const overlays = document.createElement("div");
  overlays.className = "bs-overlays";
  overlays.innerHTML = `
    <div class="bs-veil" aria-hidden="true">
      <div class="bs-veil-card">${icon("image-plus", 30)}<b>Drop to add images</b><span>Files and folders both work</span></div>
    </div>
    <div class="bs-toasts" aria-live="polite" aria-atomic="false"></div>
    <div class="bs-modal" id="bs-help" hidden>
      <div class="bs-modal-backdrop" data-close-modal></div>
      <div class="bs-modal-card" role="dialog" aria-modal="true" aria-labelledby="bs-help-title">
        <div class="bs-modal-head">
          <span class="bs-modal-ic">${icon("keyboard", 20)}</span>
          <div class="bs-modal-titles"><b id="bs-help-title">Keyboard shortcuts</b><span>Small moves that save real time</span></div>
          <button type="button" class="bs-modal-x" data-close-modal aria-label="Close shortcuts">${icon("x", 18)}</button>
        </div>
        <div class="bs-help-grid">
          <div class="bs-help-row"><span>Add images</span><span><kbd>Ctrl</kbd><kbd>O</kbd></span></div>
          <div class="bs-help-row"><span>Resize everything</span><span><kbd>Ctrl</kbd><kbd>Enter</kbd></span></div>
          <div class="bs-help-row"><span>Paste images from clipboard</span><span><kbd>Ctrl</kbd><kbd>V</kbd></span></div>
          <div class="bs-help-row"><span>Drop files or whole folders</span><span>Drag &amp; drop</span></div>
          ${config.id === "command-deck" ? `<div class="bs-help-row"><span>Open the command palette</span><span><kbd>Ctrl</kbd><kbd>K</kbd></span></div>` : ""}
          <div class="bs-help-row"><span>Next / previous design</span><span><kbd>←</kbd><kbd>→</kbd></span></div>
          <div class="bs-help-row"><span>Back to all designs</span><span><kbd>G</kbd></span></div>
          <div class="bs-help-row"><span>This cheat sheet</span><span><kbd>?</kbd></span></div>
        </div>
        <p class="bs-modal-foot">${icon("shield", 14)}<span>Prototype note: resizing, ZIP export and folder export run locally in this browser tab. Nothing is uploaded.</span></p>
      </div>
    </div>`;
  body.appendChild(overlays);

  const veil = overlays.querySelector(".bs-veil");
  const toastsEl = overlays.querySelector(".bs-toasts");
  const helpModal = overlays.querySelector("#bs-help");

  /* ----- toasts ----- */

  const toastIcons = { ok: "check-circle", info: "info", err: "alert", warn: "alert" };
  function toast(text, tone = "ok") {
    if (!text) return;
    while (toastsEl.children.length >= 3) toastsEl.firstElementChild.remove();
    const el = document.createElement("div");
    el.className = "bs-toast";
    el.dataset.tone = tone;
    el.innerHTML = `<span class="bs-toast-ic">${icon(toastIcons[tone] || "info", 16)}</span><span class="bs-toast-tx">${esc(text)}</span>`;
    toastsEl.appendChild(el);
    requestAnimationFrame(() => el.classList.add("in"));
    setTimeout(() => {
      el.classList.remove("in");
      el.classList.add("out");
      setTimeout(() => el.remove(), 320);
    }, 3400);
  }
  ctx.toast = toast;
  engine.onNotice = (text, tone) => toast(text, tone);

  // overlays live outside #app, so wire their own close buttons here
  overlays.addEventListener("click", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (t && t.closest("[data-close-modal]")) closeHelp();
  });

  /* ----- help modal ----- */

  let helpOpen = false;
  function openHelp() {
    helpOpen = true;
    helpModal.hidden = false;
    requestAnimationFrame(() => helpModal.classList.add("in"));
    const x = helpModal.querySelector(".bs-modal-x");
    if (x) x.focus({ preventScroll: true });
  }
  function closeHelp() {
    if (!helpOpen) return;
    helpOpen = false;
    helpModal.classList.remove("in");
    setTimeout(() => {
      helpModal.hidden = true;
    }, 180);
  }
  ctx.openHelp = openHelp;
  ctx.closeHelp = closeHelp;

  /* ----- DOM query helpers ----- */

  const qa = (sel) => Array.from(root.querySelectorAll(sel));
  ctx.qa = qa;
  ctx.q = (sel) => root.querySelector(sel);
  // The hidden inputs live inside the template; wire them through the document.
  const docFileInput = document.getElementById("bs-file-input");
  const docFolderInput = document.getElementById("bs-folder-input");

  const seenIds = new Set();
  let resizeObs = null;

  /* ----- sync: controls ----- */

  function syncControls() {
    const s = state.settings;
    const v = state.view;
    root.dataset.mode = s.mode;
    root.dataset.format = s.format;
    root.dataset.resizing = state.resizing ? "1" : "0";
    root.dataset.empty = state.items.length ? "0" : "1";
    root.dataset.outputs = engine.freshItems().length ? "1" : "0";

    qa("[data-bind]").forEach((el) => {
      const key = el.dataset.bind;
      const focused = document.activeElement === el;
      if (key === "width" || key === "height") {
        if (!focused) el.value = s[key];
      } else if (key === "quality") {
        if (!focused) el.value = s.quality;
        const p = ((s.quality - 10) / 90) * 100;
        el.style.setProperty("--pct", p.toFixed(1) + "%");
        el.disabled = s.format === "png";
      } else if (key === "noUpscale") {
        el.checked = s.noUpscale;
      } else if (key === "targetOn") {
        el.checked = s.targetKb > 0;
      } else if (key === "targetKb") {
        if (!focused) el.value = s.targetKb > 0 ? s.targetKb : 500;
        el.disabled = !(s.targetKb > 0);
      } else if (key === "format") {
        el.value = s.format;
      } else if (key === "naming") {
        el.value = s.naming;
      } else if (key === "suffix") {
        if (!focused) el.value = s.suffix;
        el.disabled = s.naming !== "custom";
      } else if (key === "sort") {
        el.value = v.sort;
      }
    });

    const presetSig = state.customPresets.map((p) => `${p.id}:${p.label}:${p.w}:${p.h}`).join("|");
    qa("select[data-bind='presetSelect']").forEach((sel) => {
      if (sel.dataset.presetSig !== presetSig) {
        sel.innerHTML = presetOptionsHTML(state.customPresets);
        sel.dataset.presetSig = presetSig;
      }
      const match = [...PRESETS, ...state.customPresets].find((p) => p.w === s.width && p.h === s.height);
      sel.value = match ? match.id : "";
    });

    qa("[data-mode]").forEach((btn) => {
      const active = btn.dataset.mode === s.mode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-checked", active ? "true" : "false");
    });
    qa(".seg").forEach((seg) => {
      const btns = Array.from(seg.querySelectorAll("[data-mode]"));
      const idx = btns.findIndex((b) => b.dataset.mode === s.mode);
      if (idx >= 0) {
        seg.style.setProperty("--i", String(idx));
        seg.style.setProperty("--n", String(btns.length));
      }
    });

    qa("button[data-format], [role='radio'][data-format]").forEach((btn) => {
      const active = btn.dataset.format === s.format;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    qa("button[data-preset]").forEach((btn) => {
      const p = presetById(btn.dataset.preset, state.customPresets);
      if (!p) return;
      const active = s.width === p.w && s.height === p.h;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    qa("[data-action='lock']").forEach((b) => {
      b.classList.toggle("is-on", state.aspectLock);
      b.setAttribute("aria-pressed", String(state.aspectLock));
      b.setAttribute("aria-label", state.aspectLock ? "Unlock aspect ratio" : "Lock aspect ratio");
    });

    qa("[data-action='compare']").forEach((b) => {
      b.classList.toggle("is-active", v.compare);
      b.setAttribute("aria-pressed", String(v.compare));
    });

    qa("[data-zoom]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.zoom === v.zoom);
      b.setAttribute("aria-pressed", String(b.dataset.zoom === v.zoom));
    });

    qa("[data-filter]").forEach((b) => {
      const active = b.dataset.filter === v.filter;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    });

    qa("[data-when='custom-suffix']").forEach((el) => {
      el.hidden = s.naming !== "custom";
    });
    qa("[data-when='quality']").forEach((el) => {
      el.classList.toggle("is-off", s.format === "png");
    });
    qa("[data-when='target-note']").forEach((el) => {
      el.classList.toggle("is-off", !(s.targetKb > 0 && (s.format === "png")));
    });

    const resizable = state.items.filter((it) => it.width > 0);
    const counts = engine.selectedCounts();
    const hasFinished = counts.done > 0 || counts.failed > 0;
    const fresh = engine.freshItems();
    const disable = (sel, flag) => qa(sel).forEach((b) => (b.disabled = flag));
    disable("[data-action='resize']", state.resizing || !resizable.length);
    disable("[data-action='clear']", state.resizing || !state.items.length);
    disable("[data-action='clearDone']", state.resizing || !hasFinished);
    disable("[data-action='zip']", !fresh.length);
    disable("[data-action='exportFolder']", !fresh.length);
    disable("[data-action='samples']", state.samplesBusy);
  }

  /* ----- sync: counts / labels ----- */

  function selectionValues(vals) {
    const s = state.settings;
    const item = engine.selectedItem();
    const none = {
      selName: "No image selected",
      selFlow: "—",
      selFlowShort: "—",
      selFlowLong: "Add images to preview the result",
      selOrigDims: "—",
      selOutDims: "—",
      selMode: MODE_LABEL[s.mode],
      selFormat: fmtDetail(s.format === "original" ? "jpeg" : s.format, s),
      selBox: `${s.width} × ${s.height}`,
      selSaved: "—",
      selSavedShort: "—",
      selOutName: "—",
      selSize: "—",
      selOutSize: "—",
      selExt: "—",
      selPct: "—",
      selChip: "No selection",
      selAspect: "—",
    };
    if (!item) return Object.assign(vals, none);
    const ext = (item.ext || "").toUpperCase();
    if (!item.width) {
      Object.assign(vals, none, { selName: item.name, selFlow: "Unreadable image", selFlowLong: item.error || "Could not read this file", selExt: ext || "—", selChip: "Error" });
      return vals;
    }
    const est = engine.estimate(item);
    const fmt = engine.formatFor(item);
    const done = item.status === "done" && item.out;
    const stale = engine.isStale(item);
    const freshDone = done && !stale;
    const stem = item.name.replace(/\.[^.]+$/, "");
    const suffix = s.naming === "dims" ? `-${est.w}x${est.h}` : s.suffix;
    const outName = done && !stale ? item.out.name : `${stem}${suffix}.${extForFormat(fmt)}`;
    let savedText = "Resize to calculate savings";
    let savedShort = "—";
    let pctLabel = "—";
    if (done) {
      const delta = item.bytes - item.out.bytes;
      const p = item.bytes ? Math.round((Math.abs(delta) / item.bytes) * 100) : 0;
      savedText = (delta >= 0 ? `Saved ${fmtBytes(delta)} (${p}%)` : `Grew ${fmtBytes(-delta)} (${p}%)`) + (stale ? " · outdated" : "");
      savedShort = delta >= 0 ? `−${p}%` : `+${p}%`;
      pctLabel = savedShort;
    }
    Object.assign(vals, {
      selName: item.name,
      selFlow: `${item.width}×${item.height} → ${est.w}×${est.h}`,
      selFlowShort: `${item.width}×${item.height} → ${est.w}×${est.h}`,
      selFlowLong: done && freshDone
        ? `${item.width}×${item.height} (${fmtBytes(item.bytes)}) → ${item.out.width}×${item.out.height} (${fmtBytes(item.out.bytes)})`
        : `${item.width}×${item.height} (${fmtBytes(item.bytes)}) → ${est.w}×${est.h} (${fmtDetail(fmt, s)})`,
      selOrigDims: `${item.width} × ${item.height}`,
      selOutDims: done ? `${item.out.width} × ${item.out.height}` : `${est.w} × ${est.h}`,
      selMode: MODE_LABEL[s.mode],
      selFormat: fmtDetail(fmt, s),
      selBox: `${s.width} × ${s.height}`,
      selSaved: savedText,
      selSavedShort: savedShort,
      selOutName: outName,
      selSize: fmtBytes(item.bytes),
      selOutSize: done ? fmtBytes(item.out.bytes) : "—",
      selExt: ext || "IMG",
      selPct: pctLabel,
      selChip: { done: stale ? "Outdated" : "Done", working: "Resizing", error: "Error", queued: "Queued" }[item.status] || "Queued",
      selAspect: `${s.width} : ${s.height}`,
    });
    return vals;
  }

  function syncCounts() {
    const s = state.settings;
    const counts = engine.selectedCounts();
    const valid = state.items.filter((it) => it.width > 0);
    const resizable = valid;
    const totalOrig = valid.reduce((a, it) => a + (it.bytes || 0), 0);
    const fresh = engine.freshItems();
    const freshOrig = fresh.reduce((a, it) => a + (it.bytes || 0), 0);
    const totalNew = fresh.reduce((a, it) => a + (it.out ? it.out.bytes : 0), 0);
    const saved = freshOrig - totalNew;
    const savedPct = freshOrig ? Math.round((Math.abs(saved) / freshOrig) * 100) : 0;
    const grew = saved < 0;
    const staleCount = state.items.filter((it) => engine.isStale(it)).length;

    let progressPct = 0;
    if (state.resizing && state.progress.total) progressPct = Math.round((state.progress.index / state.progress.total) * 100);
    else if (state.items.length && fresh.length && fresh.length === resizable.length) progressPct = 100;

    const vals = {
      items: String(state.items.length),
      valid: String(resizable.length),
      queued: String(counts.queued),
      working: String(counts.working),
      done: String(counts.done),
      fresh: String(fresh.length),
      failed: String(counts.failed),
      stale: String(staleCount),
      fAll: String(state.items.length),
      fQueued: String(counts.queued + counts.working),
      fDone: String(counts.done),
      fFailed: String(counts.failed),
      before: fmtBytes(totalOrig),
      after: fresh.length ? fmtBytes(totalNew) : "—",
      saved: fresh.length ? fmtBytes(Math.abs(saved)) : "—",
      savedLabel: fresh.length && grew ? "Grew" : "Saved",
      savedPct: fresh.length && freshOrig ? `${savedPct}%` : "—",
      savedPctSigned: fresh.length && freshOrig ? `${grew ? "+" : "−"}${savedPct}%` : "—",
      beforeSub: `${state.items.length} image${state.items.length === 1 ? "" : "s"}`,
      afterSub: fresh.length ? `${fresh.length} resized` : "Awaiting resize",
      savedSub: fresh.length ? `${savedPct}% ${grew ? "larger" : "smaller"}` : "Resize to see savings",
      progressPct: String(progressPct),
      progressNow: String(state.progress.index),
      progressTotal: String(state.progress.total || resizable.length),
      actionLabel: state.resizing ? "Resizing…" : resizable.length ? `Resize ${resizable.length} image${resizable.length === 1 ? "" : "s"}` : "Resize all",
      actionLabelShort: state.resizing ? "Resizing…" : resizable.length ? `Resize ${resizable.length}` : "Resize all",
      status: state.status.text,
      quality: `${s.quality}%`,
      targetBox: `${s.width} × ${s.height} px`,
      targetInline: `${s.width} × ${s.height}`,
      dimsInline: `${s.width}×${s.height}`,
      modeLabel: MODE_LABEL[s.mode],
      modeShort: MODE_SHORT[s.mode],
      formatLabel: FORMAT_LABEL[s.format],
      formatDetail: s.format === "original" ? "Original format" : fmtDetail(s.format, s),
      presetLabel: (() => {
        const m = [...PRESETS, ...state.customPresets].find((p) => p.w === s.width && p.h === s.height);
        return m ? m.label : "Custom size";
      })(),
      lockState: state.aspectLock ? "Locked" : "Unlocked",
      samplesLabel: state.samplesBusy ? "Preparing samples…" : "Try sample photos",
      filesLabel: `${state.items.length} file${state.items.length === 1 ? "" : "s"}`,
      zipLabel: fresh.length ? `Download ZIP (${fresh.length})` : "Download ZIP",
    };
    selectionValues(vals);

    qa("[data-count]").forEach((el) => {
      const key = el.dataset.count;
      if (key in vals) {
        const text = vals[key];
        if (el.textContent !== text) el.textContent = text;
        if (key === "status") el.dataset.tone = state.status.tone || "";
      }
    });
    qa("[data-saved-tile]").forEach((el) => el.classList.toggle("neg", grew && fresh.length > 0));
    qa("[data-progress-bar]").forEach((el) => {
      el.style.width = progressPct + "%";
    });
    qa("[data-progress-ring]").forEach((el) => {
      el.style.setProperty("--p", progressPct);
    });
    root.classList.toggle("is-resizing", state.resizing);
    root.classList.toggle("has-items", state.items.length > 0);
    root.classList.toggle("has-outputs", fresh.length > 0);
  }

  /* ----- queue ----- */

  function queueItemHTML(item, i, current) {
    const s = state.settings;
    const stale = engine.isStale(item);
    const st = item.status;
    const fmt = engine.formatFor(item);
    const est = engine.estimate(item);
    const resizable = item.width > 0;
    const chipKey = st === "done" ? (stale ? "stale" : "done") : st;
    const chipText = { done: "Done", stale: "Outdated", queued: "Queued", working: "Resizing", error: "Error" }[chipKey];
    const chipIcon = { done: "check", stale: "refresh", queued: "clock", working: "loader", error: "alert" }[chipKey];
    const f = !seenIds.has(item.id);
    if (f) seenIds.add(item.id);

    let origText = "";
    let newText = "";
    let subText = "";
    let subTone = "";
    const ext = (item.ext || "img").toUpperCase().slice(0, 4);
    const thumb = item.thumb
      ? `<img src="${item.thumb}" alt="" loading="lazy" draggable="false" />`
      : resizable
        ? `<span class="qi-ph"></span>`
        : `<span class="qi-ext">${esc(ext)}</span>`;

    if (!resizable) {
      origText = "Unreadable file";
      subText = item.error || "Not a readable image";
      subTone = "err";
    } else {
      origText = `${item.width}×${item.height} · ${fmtBytes(item.bytes)}`;
      if (st === "error") {
        subText = item.error || "Resize failed";
        subTone = "err";
      } else if (st === "done" && item.out) {
        const delta = item.bytes - item.out.bytes;
        const p = item.bytes ? Math.round((Math.abs(delta) / item.bytes) * 100) : 0;
        newText = `${item.out.width}×${item.out.height} · ${fmtBytes(item.out.bytes)}`;
        if (stale) {
          subText = "Settings changed — resize again to refresh";
          subTone = "warn";
        } else {
          subText = `${item.out.name} · ${delta >= 0 ? `saved ${p}%` : `grew ${p}%`}`;
          subTone = delta >= 0 ? "good" : "warn";
        }
      } else if (st === "working") {
        newText = `${est.w}×${est.h}`;
        subText = state.resizing ? "Resizing now…" : "Waiting in line";
        subTone = "busy";
      } else {
        newText = `${est.w}×${est.h}`;
        subText = `Ready · ${fmtDetail(fmt, s)}`;
      }
    }

    return `<li class="qi${f ? " is-new" : ""}" data-id="${item.id}" data-status="${st}"${stale ? ' data-stale="1"' : ""}${current ? ' data-current="1" aria-current="true"' : ""}${!resizable ? ' data-failed="1"' : ""} style="--i:${i}">
      <button class="qi-pick" type="button" data-action="select" data-id="${item.id}" aria-label="Preview ${esc(item.name)}" title="Preview ${esc(item.name)}">
        <span class="qi-thumb">${thumb}<span class="qi-spin" aria-hidden="true">${icon("loader", 18, "spin")}</span></span>
      </button>
      <div class="qi-body">
        <div class="qi-top">
          <span class="qi-name" title="${esc(item.name)}">${esc(item.name)}</span>
          <span class="qi-chip" data-chip="${chipKey}">${icon(chipIcon, 11, chipKey === "working" ? "spin" : "")}<span>${chipText}</span></span>
        </div>
        <div class="qi-dims">
          <span class="qi-orig">${esc(origText)}</span>
          ${newText ? `<span class="qi-arrow" aria-hidden="true">${icon("arrow-right", 12)}</span><span class="qi-new">${esc(newText)}</span>` : ""}
        </div>
        ${subText ? `<div class="qi-sub" data-tone="${subTone}">${esc(subText)}</div>` : ""}
      </div>
      <div class="qi-acts">
        ${st === "done" && item.out ? `<button class="qi-act" type="button" data-action="download" data-id="${item.id}" title="Download ${esc(item.out.name)}" aria-label="Download ${esc(item.out.name)}">${icon("download", 16)}</button>` : ""}
        <button class="qi-act qi-remove" type="button" data-action="remove" data-id="${item.id}" title="Remove ${esc(item.name)}" aria-label="Remove ${esc(item.name)}">${icon("x", 16)}</button>
      </div>
    </li>`;
  }

  function queueHTML() {
    if (!state.items.length) return config.queueEmpty || defaultQueueEmpty();
    const visible = engine.visibleItems();
    if (!visible.length) {
      return `<li class="qempty qempty-filter"><span class="qe-ic">${icon("filter", 18)}</span><span class="qe-txt"><b>No ${esc(state.view.filter === "error" ? "failed" : state.view.filter)} images here</b><span>Switch the filter to see the rest of the queue.</span></span></li>`;
    }
    return visible.map((it, i) => queueItemHTML(it, i, it.id === state.view.selectedId)).join("");
  }

  function renderQueue() {
    const html = queueHTML();
    qa("[data-slot='queue']").forEach((el) => {
      el.innerHTML = html;
    });
  }

  /* ----- stage ----- */

  function stageHTML() {
    const item = engine.selectedItem();
    if (!item) return config.emptyStage || defaultStageEmpty();
    if (!item.width) {
      return `<div class="pv-error">${icon("alert", 28)}<b>Can’t preview this file</b><span>${esc(item.error || "Not a readable image")}</span></div>`;
    }
    if (!item.pvBitmap) {
      return `<div class="pv-loading">${icon("loader", 22, "spin")}<span>Preparing preview…</span></div>`;
    }
    const slot = root.querySelector("[data-slot='stage']");
    if (!slot) return "";
    const cs = getComputedStyle(slot);
    let availW = slot.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0) - 16;
    let availH = slot.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0) - 16;
    if (!(availW > 60)) availW = 620;
    if (!(availH > 60)) availH = 400;

    const s = state.settings;
    const est = engine.estimate(item);
    const fmt = engine.formatFor(item);
    const url = engine.previewURL(item);
    const zoom = state.view.zoom;
    let fw;
    let fh;
    if (zoom === "100") {
      fw = est.w;
      fh = est.h;
    } else {
      const k = Math.min(availW / est.w, availH / est.h);
      fw = est.w * k;
      fh = est.h * k;
    }
    fw = Math.max(20, Math.floor(fw));
    fh = Math.max(20, Math.floor(fh));
    const compare = state.view.compare && !!item.thumb;
    const stale = engine.isStale(item);
    const busy = item.status === "working" || (state.resizing && item.status === "queued");
    const pos = state.view.comparePos == null ? 50 : state.view.comparePos;

    return `<div class="pv-wrap" data-compare="${compare ? "1" : "0"}" data-zoom="${zoom}" style="--pos:${pos}%">
      <div class="pv-frame" style="width:${fw}px;height:${fh}px">
        <img class="pv-after" src="${url}" alt="Output preview of ${esc(item.name)}" draggable="false" />
        ${compare ? `<img class="pv-before" src="${item.thumb}" alt="" draggable="false" />
        <span class="pv-tag pv-tag-b">Before</span>
        <span class="pv-tag pv-tag-a">After</span>
        <span class="pv-divider" aria-hidden="true"></span>
        <button class="pv-handle" type="button" data-drag="compare" aria-label="Drag to compare before and after" title="Drag to compare">${icon("move-horizontal", 15)}</button>` : ""}
        ${busy ? `<div class="pv-busy">${icon("loader", 16, "spin")}<span>Resizing…</span></div>` : ""}
        ${stale && !busy ? `<div class="pv-busy pv-busy-stale">${icon("refresh", 14)}<span>Settings changed — resize again</span></div>` : ""}
      </div>
    </div>`;
  }

  function renderStage() {
    const html = stageHTML();
    qa("[data-slot='stage']").forEach((el) => {
      el.innerHTML = html;
    });
    config.hooks?.onStage?.(ctx);
  }

  /* ----- render loop ----- */

  let pending = new Set();
  let rafId = 0;

  function flush() {
    rafId = 0;
    const reasons = pending;
    pending = new Set();
    const has = (...names) => names.some((n) => reasons.has(n));
    const queueDirty = has("items", "thumb", "item", "settings", "view", "done", "resizing", "state");
    const stageDirty = reasons.size > 0 && has("items", "thumb", "item", "settings", "view", "done", "resizing", "lock");
    const controlsDirty = has("items", "settings", "view", "done", "resizing", "lock", "state", "item", "status", "presets");

    if (controlsDirty) syncControls();
    if (queueDirty) renderQueue();
    syncCounts();
    if (stageDirty) renderStage();
    config.hooks?.onRender?.(ctx, reasons);
  }

  function requestRender(reason) {
    pending.add(reason || "state");
    if (!rafId) rafId = requestAnimationFrame(flush);
  }
  ctx.requestRender = requestRender;
  ctx.flush = flush;

  engine.subscribe((reason) => requestRender(reason));

  /* ----- input handlers ----- */

  function findItem(id) {
    return state.items.find((it) => it.id === id);
  }

  function openPicker() {
    if (docFileInput) {
      docFileInput.value = "";
      docFileInput.click();
    }
  }
  function openFolderPicker() {
    if (docFolderInput) {
      docFolderInput.value = "";
      docFolderInput.click();
    }
  }
  ctx.openPicker = openPicker;
  ctx.openFolderPicker = openFolderPicker;

  function bindFileInputs() {
    if (docFileInput) {
      docFileInput.addEventListener("change", () => {
        if (docFileInput.files && docFileInput.files.length) engine.addFiles(docFileInput.files);
        docFileInput.value = "";
      });
    }
    if (docFolderInput) {
      docFolderInput.addEventListener("change", () => {
        if (docFolderInput.files && docFolderInput.files.length) engine.addFiles(docFolderInput.files);
        docFolderInput.value = "";
      });
    }
  }

  function onClick(e) {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;

    if (target.closest("[data-close-modal]")) {
      closeHelp();
      return;
    }

    const modeBtn = target.closest("button[data-mode]");
    if (modeBtn) {
      engine.setSetting("mode", modeBtn.dataset.mode);
      return;
    }
    const fmtBtn = target.closest("button[data-format]");
    if (fmtBtn) {
      engine.setSetting("format", fmtBtn.dataset.format);
      return;
    }
    const presetBtn = target.closest("button[data-preset]");
    if (presetBtn) {
      const p = presetById(presetBtn.dataset.preset, state.customPresets);
      if (p) engine.applyPreset(p);
      return;
    }
    const filterBtn = target.closest("[data-filter]");
    if (filterBtn) {
      engine.setView({ filter: filterBtn.dataset.filter });
      return;
    }
    const zoomBtn = target.closest("[data-zoom]");
    if (zoomBtn) {
      engine.setView({ zoom: zoomBtn.dataset.zoom === "100" ? "100" : "fit" });
      return;
    }

    const actionEl = target.closest("[data-action]");
    if (!actionEl) return;
    const action = actionEl.dataset.action;
    const id = actionEl.dataset.id;

    switch (action) {
      case "add":
        openPicker();
        return;
      case "addFolder":
        openFolderPicker();
        return;
      case "samples":
        engine.addSamples();
        return;
      case "resize":
        engine.resizeAll();
        return;
      case "clear":
        if (state.items.length && !state.resizing) {
          engine.clear();
          toast("Queue cleared", "info");
        }
        return;
      case "clearDone":
        engine.removeFinished();
        return;
      case "zip":
        engine.downloadAllZip();
        return;
      case "exportFolder":
        engine.exportToFolder();
        return;
      case "download":
        engine.download(id);
        return;
      case "remove": {
        const it = findItem(id);
        engine.remove(id);
        if (it) toast(`Removed ${it.name}`, "info");
        return;
      }
      case "select":
        if (id) engine.setView({ selectedId: id });
        return;
      case "lock":
        engine.toggleLock();
        return;
      case "compare":
        engine.setView({ compare: !state.view.compare });
        return;
      case "theme": {
        if (!dual) return;
        const next = root.dataset.theme === "light" ? "dark" : "light";
        root.dataset.theme = next;
        applyTheme(next, true);
        return;
      }
      case "help":
        openHelp();
        return;
      case "win":
        toast("Window controls are handled by the desktop shell", "info");
        return;
      case "reset":
        engine.resetSettings();
        toast("Settings reset to defaults", "info");
        return;
      case "step": {
        const key = actionEl.dataset.target;
        const delta = Number(actionEl.dataset.delta || 0);
        if (key === "width" || key === "height") engine.setSetting(key, state.settings[key] + delta);
        return;
      }
      case "downloadSelected": {
        const it = engine.selectedItem();
        if (it && it.out) engine.download(it.id);
        else toast("Resize first to download this image", "info");
        return;
      }
      default:
        break;
    }
    if (config.hooks?.onAction) config.hooks.onAction(action, actionEl, ctx, e);
  }

  function onInput(e) {
    const t = e.target;
    if (!(t instanceof HTMLElement)) return;
    const key = t.dataset ? t.dataset.bind : null;
    if (!key) return;
    if (key === "width" || key === "height") {
      if (t.value === "") return;
      const n = parseInt(t.value, 10);
      if (Number.isFinite(n)) engine.setSetting(key, n);
    } else if (key === "quality") {
      engine.setSetting("quality", parseInt(t.value, 10));
    } else if (key === "targetKb") {
      if (t.value === "") return;
      const n = parseInt(t.value, 10);
      if (Number.isFinite(n)) engine.setSetting("targetKb", Math.max(1, n));
    } else if (key === "suffix") {
      engine.setSetting("suffix", t.value);
    }
  }

  function onChange(e) {
    const t = e.target;
    if (!(t instanceof HTMLElement)) return;
    const key = t.dataset ? t.dataset.bind : null;
    if (!key) return;
    if (key === "noUpscale") {
      engine.setSetting("noUpscale", t.checked);
    } else if (key === "targetOn") {
      if (t.checked) {
        const input = root.querySelector("[data-bind='targetKb']");
        const v = parseInt(input?.value || "500", 10) || 500;
        engine.setSetting("targetKb", v);
      } else {
        engine.setSetting("targetKb", 0);
      }
    } else if (key === "format") {
      engine.setSetting("format", t.value);
    } else if (key === "presetSelect") {
      const p = presetById(t.value, state.customPresets);
      if (p) engine.applyPreset(p);
    } else if (key === "naming") {
      engine.setSetting("naming", t.value);
    } else if (key === "sort") {
      engine.setView({ sort: t.value });
    }
  }

  function onFocusOut(e) {
    const t = e.target;
    if (t instanceof HTMLElement && t.dataset && t.dataset.bind) {
      setTimeout(() => syncControls(), 0);
    }
  }

  /* ----- compare drag ----- */

  let dragScope = null;
  let dragFrame = null;

  function updateCompare(e) {
    if (!dragFrame || !dragScope) return;
    const r = dragFrame.getBoundingClientRect();
    if (!r.width) return;
    const p = Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100));
    dragScope.style.setProperty("--pos", p.toFixed(2) + "%");
    state.view.comparePos = p;
  }

  root.addEventListener("pointerdown", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    const scope = t.closest(".pv-wrap[data-compare='1']");
    if (!scope) return;
    if (e.button !== undefined && e.button !== 0) return;
    dragScope = scope;
    dragFrame = scope.querySelector(".pv-frame");
    scope.classList.add("is-dragging");
    try {
      scope.setPointerCapture(e.pointerId);
    } catch (err) {}
    updateCompare(e);
    e.preventDefault();
  });
  window.addEventListener("pointermove", (e) => {
    if (dragScope) updateCompare(e);
  });
  window.addEventListener("pointerup", () => {
    if (dragScope) {
      dragScope.classList.remove("is-dragging");
      dragScope = null;
      dragFrame = null;
    }
  });
  window.addEventListener("pointercancel", () => {
    if (dragScope) {
      dragScope.classList.remove("is-dragging");
      dragScope = null;
      dragFrame = null;
    }
  });

  /* ----- drag & drop + paste ----- */

  function readEntries(reader) {
    return new Promise((resolve) => {
      const all = [];
      const step = () => {
        reader.readEntries(
          (batch) => {
            if (!batch.length) resolve(all);
            else {
              all.push(...batch);
              step();
            }
          },
          () => resolve(all)
        );
      };
      step();
    });
  }

  async function filesFromDataTransfer(dt) {
    const items = dt.items ? Array.from(dt.items) : [];
    const entries = items.map((it) => (typeof it.webkitGetAsEntry === "function" ? it.webkitGetAsEntry() : null)).filter(Boolean);
    if (!entries.length) return Array.from(dt.files || []);
    const out = [];
    const walk = async (entry) => {
      if (entry.isFile) {
        const file = await new Promise((res, rej) => entry.file(res, rej));
        out.push(file);
      } else if (entry.isDirectory) {
        const batch = await readEntries(entry.createReader());
        for (const child of batch) await walk(child);
      }
    };
    for (const entry of entries) {
      try {
        await walk(entry);
      } catch (err) {}
    }
    return out.length ? out : Array.from(dt.files || []);
  }

  let dragDepth = 0;
  window.addEventListener("dragenter", (e) => {
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes("Files")) return;
    e.preventDefault();
    dragDepth++;
    htmlEl.classList.add("bs-dragging");
  });
  window.addEventListener("dragover", (e) => {
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes("Files")) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  });
  window.addEventListener("dragleave", (e) => {
    if (!e.dataTransfer) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) htmlEl.classList.remove("bs-dragging");
  });
  window.addEventListener("drop", async (e) => {
    if (!e.dataTransfer) return;
    e.preventDefault();
    dragDepth = 0;
    htmlEl.classList.remove("bs-dragging");
    const files = await filesFromDataTransfer(e.dataTransfer);
    if (files.length) engine.addFiles(files);
  });

  document.addEventListener("paste", (e) => {
    const cd = e.clipboardData;
    if (!cd || !cd.files || !cd.files.length) return;
    const files = Array.from(cd.files).filter((f) => f.type.startsWith("image/"));
    if (!files.length) return;
    e.preventDefault();
    engine.addFiles(files);
  });

  /* ----- keyboard ----- */

  function postNav(payload) {
    if (window.parent !== window) window.parent.postMessage(Object.assign({ type: "bs:nav" }, payload), "*");
  }
  ctx.postNav = postNav;

  window.addEventListener("keydown", (e) => {
    const ae = document.activeElement;
    const typing = ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.tagName === "SELECT" || ae.isContentEditable);
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === "o") {
      e.preventDefault();
      openPicker();
      return;
    }
    if (mod && e.key === "Enter") {
      e.preventDefault();
      engine.resizeAll();
      return;
    }
    if (mod && e.key.toLowerCase() === "k") {
      if (config.hooks?.onCtrlK && config.hooks.onCtrlK(ctx)) {
        e.preventDefault();
        return;
      }
    }
    if (e.key === "Escape") {
      if (config.hooks?.onEscape && config.hooks.onEscape(ctx)) {
        e.preventDefault();
        return;
      }
      if (helpOpen) {
        e.preventDefault();
        closeHelp();
      }
      return;
    }
    if (typing || mod || e.altKey) return;
    if (e.key === "?") {
      e.preventDefault();
      openHelp();
      return;
    }
    if (config.hooks?.onKey && config.hooks.onKey(e, ctx)) return;
    if (e.key === "ArrowLeft") postNav({ dir: -1 });
    else if (e.key === "ArrowRight") postNav({ dir: 1 });
    else if (e.key.toLowerCase() === "g") postNav({ goto: "gallery" });
  });

  window.addEventListener("message", (e) => {
    const d = e.data || {};
    if (d.type === "bs:cmd") {
      if (d.cmd === "samples") engine.addSamples().then(() => engine.resizeAll());
      else if (d.cmd === "samplesLoad") engine.addSamples();
      else if (d.cmd === "resize") engine.resizeAll();
      else if (d.cmd === "clear" && !state.resizing) engine.clear();
      else if (d.cmd === "theme" && dual) {
        const next = root.dataset.theme === "light" ? "dark" : "light";
        root.dataset.theme = next;
        applyTheme(next, true);
      } else config.hooks?.onMessage?.(d, ctx);
    }
  });

  /* ----- wire root events ----- */

  root.addEventListener("click", onClick);
  root.addEventListener("input", onInput);
  root.addEventListener("change", onChange);
  root.addEventListener("focusout", onFocusOut);
  bindFileInputs();

  /* ----- stage resize observer ----- */

  function observeStages() {
    if (typeof ResizeObserver === "undefined") return;
    if (resizeObs) resizeObs.disconnect();
    resizeObs = new ResizeObserver(() => {
      if (!rafId) {
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          if (pending.size) {
            flush();
          } else {
            renderStage();
          }
        });
      }
    });
    qa("[data-slot='stage']").forEach((el) => resizeObs.observe(el));
  }

  /* ----- first paint ----- */

  // fill stats slots once; data-count inside them stays live through syncCounts
  qa("[data-slot='stats']").forEach((el) => {
    el.innerHTML = statsHTML();
  });
  observeStages();
  syncControls();
  syncCounts();
  renderQueue();
  renderStage();
  config.hooks?.onRender?.(ctx, new Set(["init"]));
  config.hooks?.onMount?.(ctx);

  // tell the review shell we're ready
  if (window.parent !== window) {
    window.parent.postMessage({ type: "bs:ready", id: config.id }, "*");
  }

  /* ----- auto-load samples from the URL ----- */

  const params = new URLSearchParams(location.search);
  const sampleParam = params.get("samples");
  if (sampleParam) {
    setTimeout(() => {
      engine.addSamples().then(() => {
        if (sampleParam === "1") engine.resizeAll();
      });
    }, 60);
  }

  return ctx;
}
