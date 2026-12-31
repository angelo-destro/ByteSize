/* ByteSize frontend — Command Deck UI.
   All resizing stays in the Rust backend; this file only renders state and
   forwards user actions through Tauri's invoke API. */

const tauri = window.__TAURI__ || null;
const invoke =
  tauri && tauri.core && typeof tauri.core.invoke === "function"
    ? tauri.core.invoke.bind(tauri.core)
    : async () => {
        throw new Error("The desktop runtime is not available");
      };

const $ = (id) => document.getElementById(id);

/* ------------------------------------------------------------- constants --- */

const MODES = [
  { id: "fit", label: "Fit image", short: "Fit", hint: "Scale inside the box, nothing cropped" },
  { id: "fill", label: "Crop canvas", short: "Crop", hint: "Crop to the box shape, trimming overflow" },
  { id: "pad", label: "Pad canvas", short: "Pad", hint: "Center on an exact-size canvas" },
];
const MODE_ICON = { fit: "fit", fill: "crop", pad: "frame" };

const FORMATS = [
  { id: "original", label: "Original", hint: "Keep each file’s format" },
  { id: "jpeg", label: "JPEG", hint: "Smallest · no transparency" },
  { id: "png", label: "PNG", hint: "Lossless · keeps transparency" },
  { id: "webp", label: "WebP", hint: "Modern · small & sharp" },
];
const FORMAT_LABEL = { original: "Original format", jpeg: "JPEG", png: "PNG", webp: "WebP" };

const PRESETS = [
  { id: "ig-post", group: "Social", label: "Instagram Post", short: "IG Post", w: 1080, h: 1080 },
  { id: "ig-story", group: "Social", label: "Instagram Story", short: "IG Story", w: 1080, h: 1920 },
  { id: "yt-thumb", group: "Social", label: "YouTube Thumbnail", short: "YouTube", w: 1280, h: 720 },
  { id: "x-header", group: "Social", label: "X Header", short: "X Header", w: 1500, h: 500 },
  { id: "li-banner", group: "Social", label: "LinkedIn Banner", short: "LinkedIn", w: 1584, h: 396 },
  { id: "pin", group: "Social", label: "Pinterest Pin", short: "Pinterest", w: 1000, h: 1500 },
  { id: "og", group: "Web", label: "Open Graph Card", short: "OG Card", w: 1200, h: 630 },
  { id: "hero", group: "Web", label: "Blog Hero", short: "Blog Hero", w: 1600, h: 900 },
  { id: "fhd", group: "Web", label: "Full HD", short: "Full HD", w: 1920, h: 1080 },
  { id: "product", group: "Web", label: "Product Square", short: "Product", w: 1600, h: 1600 },
  { id: "appicon", group: "App", label: "App Icon", short: "App Icon", w: 512, h: 512 },
  { id: "thumb", group: "App", label: "Thumbnail", short: "Thumbnail", w: 320, h: 320 },
];

const DEFAULT_SETTINGS = {
  mode: "fit",
  width: 1200,
  height: 1200,
  format: "original",
  quality: 85,
  noUpscale: true,
};

const PRESETS_KEY = "bytesize.designs.customPresets.v1";
const THEME_KEY = "bytesize.theme";
const MAX_CUSTOM_PRESETS = 24;
const DEFAULT_CROP = Object.freeze({ x: 0.5, y: 0.5 });

/* --------------------------------------------------------------- helpers --- */

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function icon(name, size = 16, cls = "") {
  return `<svg class="ic${cls ? " " + cls : ""}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#i-${name}" /></svg>`;
}

function fmtBytes(bytes) {
  if (bytes == null || Number.isNaN(bytes)) return "—";
  if (bytes < 1024) return Math.round(bytes) + " B";
  const kb = bytes / 1024;
  if (kb < 1023.5) return Math.round(kb) + " KB";
  const mb = bytes / (1024 * 1024);
  if (mb < 1023.5) return mb.toFixed(mb >= 100 ? 0 : 1) + " MB";
  return (bytes / (1024 * 1024 * 1024)).toFixed(2) + " GB";
}

function extOf(name) {
  const m = /\.([a-z0-9]+)$/i.exec(name || "");
  return m ? m[1].toLowerCase() : "";
}

function baseName(path) {
  return String(path || "").split(/[\\/]/).pop() || String(path || "");
}

function fmtDetail(fmt, s) {
  if (fmt === "png") return "PNG · lossless";
  if (fmt === "webp") return `WebP · ${s.quality}%`;
  if (fmt === "gif" || fmt === "bmp") return fmt.toUpperCase();
  return `${fmt.toUpperCase()} · ${s.quality}%`;
}

/* ------------------------------------------------------------ DOM cache --- */

const els = {
  app: $("app"),
  versionBadge: $("versionBadge"),
  updateBadge: $("updateBadge"),
  winMin: $("winMin"),
  winMax: $("winMax"),
  winClose: $("winClose"),
  selName: $("selName"),
  selMeta: $("selMeta"),
  selLimit: $("selLimit"),
  selLimitText: $("selLimitText"),
  stageSlot: $("stageSlot"),
  stageEmpty: $("stageEmpty"),
  pvWrap: $("pvWrap"),
  pvFrame: $("pvFrame"),
  pvImg: $("pvImg"),
  pvBusy: $("pvBusy"),
  pvStale: $("pvStale"),
  pvPanHint: $("pvPanHint"),
  centerCrop: $("centerCrop"),
  pvLoading: $("pvLoading"),
  pvError: $("pvError"),
  pvErrorText: $("pvErrorText"),
  filmList: $("filmList"),
  filmClear: $("filmClear"),
  freshCount: $("freshCount"),
  totalCount: $("totalCount"),
  statCount: $("statCount"),
  statBefore: $("statBefore"),
  statAfter: $("statAfter"),
  savedPill: $("savedPill"),
  savingsBar: $("savingsBar"),
  presetSelect: $("presetSelect"),
  deletePreset: $("deletePreset"),
  themeBtn: $("themeBtn"),
  targetWidth: $("targetWidth"),
  targetHeight: $("targetHeight"),
  noUpscale: $("noUpscale"),
  limitNote: $("limitNote"),
  limitNoteText: $("limitNoteText"),
  qualityField: $("qualityField"),
  qualityRange: $("qualityRange"),
  qualityValue: $("qualityValue"),
  outputDir: $("outputDir"),
  resizeBtn: $("resizeBtn"),
  actionLabel: $("actionLabel"),
  toasts: $("toasts"),
  deckPalette: $("deckPalette"),
  dpInput: $("dpInput"),
  dpList: $("dpList"),
  presetModal: $("presetModal"),
  pmForm: $("pmForm"),
  pmName: $("pmName"),
  pmW: $("pmW"),
  pmH: $("pmH"),
  pmError: $("pmError"),
  helpModal: $("helpModal"),
  updateModal: $("updateModal"),
  updateCurrent: $("updateCurrent"),
  updateLatest: $("updateLatest"),
  updateDate: $("updateDate"),
  updateStatus: $("updateStatus"),
  updateStatusText: $("updateStatusText"),
  updateSpin: $("updateSpin"),
  updateInstallBtn: $("updateInstallBtn"),
};

/* --------------------------------------------------------------- state ---- */

let seq = 0;
let presetSig = null;
const seenIds = new Set();

const state = {
  items: [],
  settings: { ...DEFAULT_SETTINGS },
  customPresets: [],
  resizing: false,
  progress: { index: 0, total: 0 },
  status: { text: "", tone: "" },
  view: { selectedId: null, zoom: "fit" },
};

/* ------------------------------------------------------- custom presets --- */

function cleanPresetName(v) {
  return String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 32);
}

function loadCustomPresets() {
  const out = [];
  try {
    const raw = JSON.parse(localStorage.getItem(PRESETS_KEY) || "[]");
    if (!Array.isArray(raw)) return out;
    for (const p of raw) {
      if (!p || typeof p !== "object") continue;
      const label = cleanPresetName(p.label);
      const w = Math.round(Number(p.w));
      const h = Math.round(Number(p.h));
      if (!label || !Number.isFinite(w) || !Number.isFinite(h)) continue;
      if (w < 1 || w > 10000 || h < 1 || h > 10000) continue;
      if (typeof p.id !== "string" || !/^cp-[a-z0-9-]+$/.test(p.id)) continue;
      if (PRESETS.some((bp) => bp.label.toLowerCase() === label.toLowerCase() || (bp.w === w && bp.h === h))) continue;
      if (out.some((o) => o.id === p.id || o.label.toLowerCase() === label.toLowerCase() || (o.w === w && o.h === h))) continue;
      out.push({ id: p.id, group: "My presets", label, short: label, w, h, custom: true });
      if (out.length >= MAX_CUSTOM_PRESETS) break;
    }
  } catch (err) {}
  return out;
}

function persistCustomPresets(list) {
  try {
    localStorage.setItem(PRESETS_KEY, JSON.stringify(list.map(({ id, label, w, h }) => ({ id, label, w, h }))));
  } catch (err) {}
}

state.customPresets = loadCustomPresets();

/* ------------------------------------------------------------- settings --- */

function signature(item, s = state.settings, crop = null) {
  const c = crop || cropOf(item);
  return [
    s.mode,
    s.width,
    s.height,
    s.format,
    s.quality,
    s.noUpscale ? 1 : 0,
    Math.round(clamp(c.x, 0, 1) * 10000),
    Math.round(clamp(c.y, 0, 1) * 10000),
  ].join("|");
}

function setSetting(key, value) {
  const s = state.settings;
  switch (key) {
    case "width":
    case "height": {
      // Target boxes always edit the shared batch target, independent of the
      // selected image. Per-image results are shown separately.
      let v = Math.round(Number(value));
      if (!Number.isFinite(v) || v < 1) return;
      s[key] = clamp(v, 1, 10000);
      break;
    }
    case "quality": {
      const v = Math.round(Number(value));
      if (!Number.isFinite(v)) return;
      s.quality = clamp(v, 10, 100);
      break;
    }
    case "mode":
      if (MODES.some((m) => m.id === value)) s.mode = value;
      break;
    case "format":
      if (FORMATS.some((f) => f.id === value)) s.format = value;
      break;
    case "noUpscale":
      s.noUpscale = !!value;
      break;
    default:
      return;
  }
}

function applyPreset(preset) {
  if (!preset) return;
  const s = state.settings;
  s.width = clamp(preset.w, 1, 10000);
  s.height = clamp(preset.h, 1, 10000);
}

function allPresets() {
  return [...PRESETS, ...state.customPresets];
}

function presetById(id) {
  return allPresets().find((p) => p.id === id) || null;
}

function addCustomPreset(input) {
  const name = cleanPresetName(input && input.label);
  if (!name) return { ok: false, field: "label", error: "Give the preset a name." };
  const parseDim = (v) => (v === "" || v == null || String(v).trim() === "" ? NaN : Math.round(Number(v)));
  const w = parseDim(input && input.w);
  const h = parseDim(input && input.h);
  if (!Number.isFinite(w) || !Number.isFinite(h)) {
    return { ok: false, field: "dims", error: "Enter a width and a height in pixels." };
  }
  if (w < 1 || h < 1 || w > 10000 || h > 10000) {
    return { ok: false, field: "dims", error: "Width and height must be between 1 and 10,000 px." };
  }
  const all = allPresets();
  const sameName = all.find((p) => p.label.toLowerCase() === name.toLowerCase());
  if (sameName) return { ok: false, field: "label", error: `A preset named “${sameName.label}” already exists.` };
  const sameDims = all.find((p) => p.w === w && p.h === h);
  if (sameDims) return { ok: false, field: "dims", error: `Those dimensions already match “${sameDims.label}”.` };
  if (state.customPresets.length >= MAX_CUSTOM_PRESETS) {
    return { ok: false, field: "label", error: `You can keep up to ${MAX_CUSTOM_PRESETS} custom presets. Remove one first.` };
  }
  let id;
  do {
    id = `cp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  } while (all.some((p) => p.id === id));
  const preset = { id, group: "My presets", label: name, short: name, w, h, custom: true };
  state.customPresets.push(preset);
  persistCustomPresets(state.customPresets);
  return { ok: true, preset };
}

function removeCustomPreset(id) {
  const idx = state.customPresets.findIndex((p) => p.id === id);
  if (idx < 0) return false;
  state.customPresets.splice(idx, 1);
  persistCustomPresets(state.customPresets);
  return true;
}

/* ----------------------------------------------------- dimension / format --- */

function fitInside(ow, oh, bw, bh, noUpscale) {
  if (noUpscale && ow <= bw && oh <= bh) return { w: ow, h: oh };
  if (bw * oh <= bh * ow) {
    const nh = Math.max(1, Math.floor((oh * bw + Math.floor(ow / 2)) / ow));
    return { w: bw, h: nh };
  }
  const nw = Math.max(1, Math.floor((ow * bh + Math.floor(oh / 2)) / oh));
  return { w: nw, h: bh };
}

function cropOf(item) {
  const c = item && item.crop;
  return {
    x: c && Number.isFinite(c.x) ? clamp(c.x, 0, 1) : DEFAULT_CROP.x,
    y: c && Number.isFinite(c.y) ? clamp(c.y, 0, 1) : DEFAULT_CROP.y,
  };
}

function cropIsCentered(item) {
  const c = cropOf(item);
  return Math.abs(c.x - 0.5) < 0.0005 && Math.abs(c.y - 0.5) < 0.0005;
}

// Largest centered source crop matching the target box's aspect ratio.
function aspectCropDims(ow, oh, bw, bh) {
  if (ow * bh >= oh * bw) {
    const cw = Math.min(ow, Math.max(1, Math.floor((oh * bw + Math.floor(bh / 2)) / bh)));
    return { w: cw, h: oh };
  }
  const ch = Math.min(oh, Math.max(1, Math.floor((ow * bh + Math.floor(bw / 2)) / bw)));
  return { w: ow, h: ch };
}

// Crop output: exact box when upscaling is allowed; otherwise the largest
// target-aspect crop that fits without enlarging pixels.
function cropDims(ow, oh, bw, bh, noUpscale) {
  if (!noUpscale) return { w: bw, h: bh };
  const crop = aspectCropDims(ow, oh, bw, bh);
  return { w: Math.min(bw, crop.w), h: Math.min(bh, crop.h) };
}

// True when the source has pixels outside the target-aspect crop window.
function cropHasOverflow(item, s) {
  if (!item || !item.width || !item.height) return false;
  const crop = aspectCropDims(item.width, item.height, s.width, s.height);
  return crop.w < item.width || crop.h < item.height;
}

function estimateDims(item, s) {
  const bw = s.width;
  const bh = s.height;
  const ow = item.width;
  const oh = item.height;
  if (!ow || !oh) return { w: bw, h: bh };
  if (s.mode === "fill") return cropDims(ow, oh, bw, bh, s.noUpscale);
  if (s.mode === "pad") return { w: bw, h: bh };
  return fitInside(ow, oh, bw, bh, s.noUpscale);
}

// True when Never enlarge prevents this image from reaching the target size.
function limitInfo(item, s) {
  if (!item || !item.width || !item.height || !s.noUpscale) return null;
  const bw = s.width;
  const bh = s.height;
  const ow = item.width;
  const oh = item.height;
  if (s.mode === "fit") {
    if (ow > bw || oh > bh) return null;
    const free = fitInside(ow, oh, bw, bh, false);
    if (free.w <= ow && free.h <= oh) return null;
    return {
      w: ow,
      h: oh,
      targetW: bw,
      targetH: bh,
      message: `Not enlarged — kept at ${ow}×${oh}, below the ${bw}×${bh} target`,
    };
  }
  if (s.mode === "pad") {
    if (ow > bw || oh > bh) return null;
    const free = fitInside(ow, oh, bw, bh, false);
    if (free.w <= ow && free.h <= oh) return null;
    return {
      w: ow,
      h: oh,
      targetW: bw,
      targetH: bh,
      message: `Image not enlarged — kept at ${ow}×${oh} on the ${bw}×${bh} canvas`,
    };
  }
  if (s.mode === "fill") {
    const out = cropDims(ow, oh, bw, bh, true);
    if (out.w >= bw && out.h >= bh) return null;
    return {
      w: out.w,
      h: out.h,
      targetW: bw,
      targetH: bh,
      message: `Not enlarged — cropped to ${out.w}×${out.h}, below the ${bw}×${bh} target`,
    };
  }
  return null;
}

/* The Rust backend preserves WebP/GIF/BMP for "original"; mirror that here. */
function outputFormatFor(item, s) {
  if (s.format !== "original") return s.format;
  const ext = (item.ext || extOf(item.name)).toLowerCase();
  if (ext === "jpg" || ext === "jpeg") return "jpeg";
  if (ext === "png") return "png";
  if (ext === "webp") return "webp";
  if (ext === "gif") return "gif";
  if (ext === "bmp") return "bmp";
  return "png";
}

function extForFormat(fmt) {
  return fmt === "jpeg" ? "jpg" : fmt;
}

function outputName(item, est, fmt) {
  const stem = String(item.name || "image").replace(/\.[^.]+$/, "") || "image";
  return `${stem}-${est.w}x${est.h}.${extForFormat(fmt)}`;
}

function isStale(item) {
  return item.status === "done" && !!item.outSig && item.outSig !== signature(item);
}

function freshItems() {
  return state.items.filter((it) => it.status === "done" && it.out && !isStale(it));
}

function selectedItem() {
  return state.items.find((it) => it.id === state.view.selectedId) || null;
}

function fixSelection() {
  const sel = state.view.selectedId;
  if (sel && state.items.some((it) => it.id === sel)) return;
  const next = state.items.find((it) => it.width > 0) || state.items[0] || null;
  state.view.selectedId = next ? next.id : null;
}

/* ------------------------------------------------------------- rendering --- */

function presetOptionsHTML(custom = []) {
  const groups = [...new Set(PRESETS.map((p) => p.group))];
  const customGroup = custom.length
    ? `<optgroup label="My presets">${custom.map((p) => `<option value="${esc(p.id)}">${esc(p.label)} - ${p.w}x${p.h}</option>`).join("")}</optgroup>`
    : "";
  return `<option value="">Custom size</option>${customGroup}${groups
    .map((g) => `<optgroup label="${esc(g)}">${PRESETS.filter((p) => p.group === g).map((p) => `<option value="${esc(p.id)}">${esc(p.label)} - ${p.w}x${p.h}</option>`).join("")}</optgroup>`)
    .join("")}`;
}

/* Pixel Pop + Comet Glide, shared by the output chips and the mode switch:
   a pill glides to the new selection (timing scales with distance). The mode
   switch adds a slight stretch, soft pop, and pulse ring on landing; the
   output chips keep the glide only. */
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const PX_EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
const pixelMoveMs = (dist) => Math.min(560, 300 + 110 * Math.max(0, dist - 1));

function cancelBtnFx(btn) {
  if (!btn) return;
  btn.getAnimations?.().forEach((a) => a.cancel());
  btn.querySelectorAll?.(".pop-ring").forEach((el) => el.getAnimations?.().forEach((a) => a.cancel()));
}

function landingBurst(btn, delayMs) {
  if (reduceMotion.matches || typeof btn.animate !== "function") return;
  btn.querySelector(".pop-ring")?.animate(
    [
      { opacity: 0.75, transform: "scale(0.85)" },
      { opacity: 0, transform: "scale(1.5)" },
    ],
    { duration: 420, delay: delayMs, easing: "cubic-bezier(0.22, 0.8, 0.28, 1)" }
  );
}

function pillBodyPop(body, dist, moveMs, forward) {
  if (!body || reduceMotion.matches || typeof body.animate !== "function") return;
  body.style.transformOrigin = forward ? "0% 50%" : "100% 50%";
  body.getAnimations?.().forEach((a) => a.cancel());
  const stretch = 1 + 0.025 * dist;
  body.animate(
    [
      { transform: "scale(1, 1)" },
      { transform: `scale(${stretch}, 0.97)`, offset: 0.3 },
      { transform: `scale(${1 + (stretch - 1) * 0.45}, 0.99)`, offset: 0.55 },
      { transform: "scale(1.03, 1.05)", offset: 0.8 },
      { transform: "scale(1.008, 1.01)", offset: 0.92 },
      { transform: "scale(1, 1)" },
    ],
    { duration: moveMs, easing: PX_EASE }
  );
}

function shrinkBtn(btn) {
  if (!btn || reduceMotion.matches || typeof btn.animate !== "function") return;
  cancelBtnFx(btn);
  btn.animate(
    [{ transform: "scale(1)" }, { transform: "scale(0.97)" }, { transform: "scale(1)" }],
    { duration: 240, easing: "cubic-bezier(0.22, 0.9, 0.28, 1)" }
  );
}

function decoratePixelFx() {
  // No landing-burst rings on the mode switch.
}

/* Output chips: the pill carries duplicated labels, counter-translated so
   each word stays pinned to its chip while the pill travels. */
const formatTrack = () => els.app.querySelector(".side .fchips");

function layoutFormatPill(snap) {
  const track = formatTrack();
  if (!track) return;
  const pill = track.querySelector(".fpill");
  const labels = track.querySelector(".pill-labels");
  const body = track.querySelector(".pill-body");
  const btns = Array.from(track.querySelectorAll(".fchip"));
  const idx = btns.findIndex((b) => b.dataset.format === state.settings.format);
  if (!pill || idx < 0) return;

  if (snap) {
    track.classList.add("no-anim");
    pill.getAnimations?.().forEach((a) => a.cancel());
    labels?.getAnimations?.().forEach((a) => a.cancel());
    body?.getAnimations?.().forEach((a) => a.cancel());
  }

  const tRect = track.getBoundingClientRect();
  const r = btns[idx].getBoundingClientRect();
  const x = r.left - tRect.left - track.clientLeft;
  const y = r.top - tRect.top - track.clientTop;
  pill.style.width = `${r.width}px`;
  pill.style.height = `${r.height}px`;
  pill.style.transform = `translate(${x}px, ${y}px)`;

  if (labels) {
    btns.forEach((b, i) => {
      const label = labels.children[i];
      if (!label) return;
      const lr = b.getBoundingClientRect();
      label.style.width = `${lr.width}px`;
      label.style.height = `${lr.height}px`;
      label.style.transform = `translate(${lr.left - tRect.left - track.clientLeft}px, ${
        lr.top - tRect.top - track.clientTop
      }px)`;
    });
    labels.style.transform = `translate(${-x}px, ${-y}px)`;
  }

  if (snap) {
    void track.offsetWidth;
    track.classList.remove("no-anim");
  }
}

function animateFormatPixelComet(prevBtn, nextBtn) {
  const track = formatTrack();
  if (!track) return;
  const btns = Array.from(track.querySelectorAll(".fchip"));
  const prevIdx = btns.indexOf(prevBtn);
  const nextIdx = btns.indexOf(nextBtn);
  if (prevIdx < 0 || nextIdx < 0) return;
  const dist = Math.abs(nextIdx - prevIdx);
  const moveMs = pixelMoveMs(dist);
  track.style.setProperty("--move", `${moveMs}ms`);
  // Output chips keep the glide only — no pop, ring, or shrink on landing.
  layoutFormatPill(false);
}

/* Mode switch: the existing sliding indicator gets the same treatment. */
function animateModePixelComet(prevBtn, nextBtn, prevIdx, nextIdx, seg) {
  const dist = Math.abs(nextIdx - prevIdx);
  const moveMs = pixelMoveMs(dist);
  seg.style.setProperty("--move", `${moveMs}ms`);
  if (reduceMotion.matches) return;
  // Flip the label colour only as the pill arrives underneath it.
  nextBtn.style.transitionDelay = `${moveMs * 0.5}ms`;
  setTimeout(() => {
    nextBtn.style.transitionDelay = "";
  }, moveMs + 300);
  pillBodyPop(seg.querySelector(".seg-ind-body"), dist, moveMs, nextIdx > prevIdx);
  shrinkBtn(prevBtn);
  cancelBtnFx(nextBtn);
  landingBurst(nextBtn, moveMs * 0.8);
}

function setupFormatPillTracking() {
  layoutFormatPill(true);
  const track = formatTrack();
  if (!track) return;
  let lastW = track.clientWidth;
  const snap = () => {
    const w = track.clientWidth;
    if (!w || w === lastW) return;
    lastW = w;
    layoutFormatPill(true);
  };
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(snap).observe(track);
  } else {
    window.addEventListener("resize", snap);
  }
  if (document.fonts?.ready) document.fonts.ready.then(() => layoutFormatPill(true));
  window.addEventListener("load", () => layoutFormatPill(true));
}

function syncControls() {
  const s = state.settings;
  const resizable = state.items.filter((it) => it.width > 0);
  const fresh = freshItems();

  const syncDim = (el, v) => {
    if (document.activeElement === el) {
      const raw = String(el.value).trim();
      if (raw === "") return;
      const n = Number(raw);
      if (Number.isFinite(n) && Math.round(n) === v) return;
    }
    el.value = String(v);
  };
  // W/H boxes are the shared batch target and never change with selection.
  syncDim(els.targetWidth, s.width);
  syncDim(els.targetHeight, s.height);
  els.noUpscale.checked = s.noUpscale;

  const limitedCount = resizable.filter((it) => limitInfo(it, s)).length;
  els.limitNote.hidden = limitedCount === 0;
  if (limitedCount) {
    const n = `${limitedCount} image${limitedCount === 1 ? "" : "s"}`;
    els.limitNoteText.textContent = s.mode === "pad"
      ? `Never enlarge: ${n} kept at original size on the ${s.width}×${s.height} canvas`
      : `Never enlarge: ${n} kept below the ${s.width}×${s.height} target`;
  }

  if (document.activeElement !== els.qualityRange) els.qualityRange.value = String(s.quality);
  els.qualityRange.disabled = s.format === "png";
  els.qualityRange.style.setProperty("--pct", (((s.quality - 10) / 90) * 100).toFixed(1) + "%");
  els.qualityValue.textContent = `${s.quality}%`;
  els.qualityField.classList.toggle("is-dimmed", s.format === "png");

  const sig = state.customPresets.map((p) => `${p.id}:${p.label}:${p.w}:${p.h}`).join("|");
  if (sig !== presetSig) {
    els.presetSelect.innerHTML = presetOptionsHTML(state.customPresets);
    presetSig = sig;
  }
  const match = allPresets().find((p) => p.w === s.width && p.h === s.height);
  els.presetSelect.value = match ? match.id : "";

  const curCustom = state.customPresets.find((p) => p.w === s.width && p.h === s.height);
  els.deletePreset.hidden = !curCustom;
  if (curCustom) {
    els.deletePreset.dataset.presetId = curCustom.id;
    els.deletePreset.title = `Delete custom preset “${curCustom.label}”`;
    els.deletePreset.setAttribute("aria-label", `Delete custom preset ${curCustom.label}`);
  } else {
    delete els.deletePreset.dataset.presetId;
    els.deletePreset.title = "Delete this custom preset";
    els.deletePreset.setAttribute("aria-label", "Delete this custom preset");
  }

  const modeBtns = Array.from(els.app.querySelectorAll("#modeSeg button[data-mode]"));
  let prevModeBtn = null;
  let nextModeBtn = null;
  let prevModeIdx = -1;
  modeBtns.forEach((btn, i) => {
    const active = btn.dataset.mode === s.mode;
    if (active && !btn.classList.contains("is-active")) nextModeBtn = btn;
    if (!active && btn.classList.contains("is-active")) {
      prevModeBtn = btn;
      prevModeIdx = i;
    }
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-checked", active ? "true" : "false");
  });
  const modeSeg = els.app.querySelector("#modeSeg");
  if (modeSeg) {
    const idx = modeBtns.findIndex((b) => b.dataset.mode === s.mode);
    if (idx >= 0) {
      if (prevModeBtn && nextModeBtn) {
        animateModePixelComet(prevModeBtn, nextModeBtn, prevModeIdx, idx, modeSeg);
      }
      modeSeg.style.setProperty("--i", String(idx));
      modeSeg.style.setProperty("--n", String(modeBtns.length));
    }
  }

  let prevFormatBtn = null;
  let nextFormatBtn = null;
  els.app.querySelectorAll("button[data-format]").forEach((btn) => {
    const active = btn.dataset.format === s.format;
    if (active && !btn.classList.contains("is-active")) nextFormatBtn = btn;
    if (!active && btn.classList.contains("is-active")) prevFormatBtn = btn;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  });
  if (prevFormatBtn && nextFormatBtn) animateFormatPixelComet(prevFormatBtn, nextFormatBtn);

  els.app.querySelectorAll(".zoom-seg [data-zoom]").forEach((btn) => {
    const active = btn.dataset.zoom === state.view.zoom;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });

  els.app.classList.toggle("is-resizing", state.resizing);
  els.app.classList.toggle("has-items", state.items.length > 0);
  els.app.classList.toggle("has-outputs", fresh.length > 0);
  els.app.dataset.mode = s.mode;
  els.app.dataset.format = s.format;

  els.resizeBtn.disabled = state.resizing || !resizable.length;
  els.actionLabel.textContent = state.resizing
    ? "Resizing…"
    : resizable.length
      ? `Resize ${resizable.length} image${resizable.length === 1 ? "" : "s"}`
      : "Resize all";
  const clearDisabled = state.resizing || !state.items.length;
  els.app.querySelectorAll('[data-action="clear"]').forEach((b) => {
    b.disabled = clearDisabled;
  });
}

function renderCounts() {
  const valid = state.items.filter((it) => it.width > 0);
  const totalOrig = valid.reduce((a, it) => a + (it.bytes || 0), 0);
  const fresh = freshItems();
  const freshOrig = fresh.reduce((a, it) => a + (it.bytes || 0), 0);
  const totalNew = fresh.reduce((a, it) => a + (it.out ? it.out.bytes || 0 : 0), 0);
  const saved = freshOrig - totalNew;
  const savedPct = freshOrig ? Math.round((Math.abs(saved) / freshOrig) * 100) : 0;
  const grew = saved < 0;

  let progressPct = 0;
  if (state.resizing && state.progress.total) {
    progressPct = Math.round((state.progress.index / state.progress.total) * 100);
  } else if (state.items.length && fresh.length && fresh.length === valid.length) {
    progressPct = 100;
  }

  els.freshCount.textContent = String(fresh.length);
  els.totalCount.textContent = String(state.items.length);

  const itemCount = state.items.length;
  const hasFresh = fresh.length > 0;
  els.statCount.textContent = `${itemCount} image${itemCount === 1 ? "" : "s"}`;
  els.statBefore.textContent = itemCount ? fmtBytes(totalOrig) : "—";
  els.statBefore.classList.toggle("empty-val", !itemCount);
  els.statAfter.textContent = hasFresh ? fmtBytes(totalNew) : "—";
  els.statAfter.classList.toggle("empty-val", !hasFresh);
  els.statAfter.classList.toggle("accent", hasFresh && !grew);
  els.statAfter.classList.toggle("neg", hasFresh && grew);
  els.savedPill.classList.toggle("muted", !hasFresh);
  els.savedPill.classList.toggle("neg", hasFresh && grew);
  els.savedPill.textContent = hasFresh
    ? `${grew ? "Grew" : "Saved"} ${savedPct}%`
    : "Saved —";
  els.savingsBar.style.width = hasFresh ? `${Math.max(0, Math.min(100, savedPct))}%` : "0%";
  els.savingsBar.classList.toggle("neg", hasFresh && grew);

  const bar = els.app.querySelector(".top-progress span");
  if (bar) bar.style.width = progressPct + "%";
}

function queueItemHTML(item, i, current) {
  const s = state.settings;
  const stale = isStale(item);
  const st = item.status;
  const fmt = outputFormatFor(item, s);
  const est = estimateDims(item, s);
  const resizable = item.width > 0;
  const limit = resizable ? limitInfo(item, s) : null;
  const chipKey = st === "done" ? (stale ? "stale" : "done") : st;
  const chipText = { done: "Done", stale: "Outdated", queued: "Queued", working: "Resizing", error: "Error" }[chipKey] || "Queued";
  const chipIcon = { done: "check", stale: "refresh", queued: "clock", working: "loader", error: "alert" }[chipKey] || "clock";
  const isNew = !seenIds.has(item.id);
  if (isNew) seenIds.add(item.id);

  const ext = (item.ext || extOf(item.name) || "img").toUpperCase().slice(0, 4);
  const gifNote = item.animated ? " · first frame only" : "";
  const thumbState = item.thumbState || "idle";
  const thumb = item.thumb
    ? `<img src="${esc(item.thumb)}" alt="" loading="lazy" draggable="false" />`
    : resizable && (thumbState === "idle" || thumbState === "loading")
      ? `<span class="qi-ph"></span>`
      : `<span class="qi-ext">${esc(ext || "IMG")}</span>`;

  let origText = "";
  let newText = "";
  let subText = "";
  let subTone = "";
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
      const delta = (item.bytes || 0) - (item.out.bytes || 0);
      const p = item.bytes ? Math.round((Math.abs(delta) / item.bytes) * 100) : 0;
      newText = `${item.out.width}×${item.out.height} · ${fmtBytes(item.out.bytes)}`;
      if (stale) {
        subText = "Settings changed — resize again to refresh";
        subTone = "warn";
      } else {
        subText = `${item.out.name} · ${delta >= 0 ? `saved ${p}%` : `grew ${p}%`}${gifNote}`;
        subTone = delta >= 0 ? "good" : "warn";
      }
    } else if (st === "working") {
      newText = `${est.w}×${est.h}`;
      subText = state.resizing ? "Resizing now…" : "Waiting in line";
      subTone = "busy";
    } else {
      newText = `${est.w}×${est.h}`;
      subText = `Ready · ${fmtDetail(fmt, s)}${gifNote}`;
    }
  }

  return `<li class="qi${isNew ? " is-new" : ""}" data-id="${esc(item.id)}" data-status="${esc(st)}"${stale ? ' data-stale="1"' : ""}${current ? ' data-current="1" aria-current="true"' : ""}${!resizable ? ' data-failed="1"' : ""}${limit ? ' data-limit="1"' : ""} style="--i:${i}">
    ${limit ? `<span class="qi-limit" title="${esc(limit.message)}" aria-label="${esc(limit.message)}">${icon("alert", 10)}</span>` : ""}
    <button class="qi-pick" type="button" data-action="select" data-id="${esc(item.id)}" aria-label="${esc(limit ? `${limit.message} — preview ${item.name}` : `Preview ${item.name}`)}" title="${esc(limit ? `${limit.message} — preview ${item.name}` : `Preview ${item.name}`)}">
      <span class="qi-thumb">${thumb}<span class="qi-spin" aria-hidden="true">${icon("loader", 18, "spin")}</span></span>
    </button>
    <div class="qi-body">
      <div class="qi-top">
        <span class="qi-name" title="${esc(item.name)}">${esc(item.name)}</span>
        <span class="qi-chip" data-chip="${esc(chipKey)}">${icon(chipIcon, 11, chipKey === "working" ? "spin" : "")}<span>${esc(chipText)}</span></span>
      </div>
      <div class="qi-dims">
        <span class="qi-orig">${esc(origText)}</span>
        ${newText ? `<span class="qi-arrow" aria-hidden="true">${icon("arrow-right", 12)}</span><span class="qi-new">${esc(newText)}</span>` : ""}
      </div>
      ${subText ? `<div class="qi-sub" data-tone="${esc(subTone)}">${esc(subText)}</div>` : ""}
    </div>
    <div class="qi-acts">
      <button class="qi-act qi-remove" type="button" data-action="remove" data-id="${esc(item.id)}" title="Remove ${esc(item.name)}" aria-label="Remove ${esc(item.name)}">${icon("x", 16)}</button>
    </div>
  </li>`;
}

function renderQueue() {
  let html;
  if (!state.items.length) {
    html = `<li class="qempty"><span class="qe-ic">${icon("images", 18)}</span><span class="qe-txt"><b>Nothing queued yet</b><span>Added images appear here with before → after sizes.</span></span></li>`;
  } else {
    html = state.items.map((it, i) => queueItemHTML(it, i, it.id === state.view.selectedId)).join("");
  }
  const scrollTop = els.filmList.scrollTop;
  els.filmList.innerHTML = html;
  els.filmList.scrollTop = scrollTop;
}

let lastStageId = null;

function renderStage() {
  const item = selectedItem();
  if (!item) {
    els.stageEmpty.hidden = false;
    els.pvWrap.hidden = true;
    els.pvLoading.hidden = true;
    els.pvError.hidden = true;
    els.selName.textContent = "No image selected";
    els.selMeta.textContent = "—";
    els.selLimit.hidden = true;
    els.centerCrop.hidden = true;
    els.centerCrop.disabled = true;
    els.pvPanHint.hidden = true;
    lastStageId = null;
    return;
  }
  if (!item.width || !item.height) {
    els.stageEmpty.hidden = true;
    els.pvWrap.hidden = true;
    els.pvLoading.hidden = true;
    els.pvError.hidden = false;
    els.pvErrorText.textContent = item.error || "Not a readable image";
    els.selName.textContent = item.name;
    els.selMeta.textContent = "Unreadable image";
    els.selLimit.hidden = true;
    els.centerCrop.hidden = true;
    els.centerCrop.disabled = true;
    els.pvPanHint.hidden = true;
    lastStageId = null;
    return;
  }

  const s = state.settings;
  const est = estimateDims(item, s);
  const fmt = outputFormatFor(item, s);
  const limit = limitInfo(item, s);
  const flow = `${item.width}×${item.height} → ${est.w}×${est.h}`;
  els.selName.textContent = item.name;
  els.selMeta.textContent = flow;
  els.selLimit.hidden = !limit;
  els.selLimitText.textContent = limit ? limit.message : "";

  const thumbState = item.thumbState || "idle";
  if (!item.thumb) {
    els.stageEmpty.hidden = true;
    els.pvWrap.hidden = true;
    els.centerCrop.hidden = true;
    els.centerCrop.disabled = true;
    els.pvPanHint.hidden = true;
    if (thumbState === "failed" || thumbState === "done") {
      els.pvLoading.hidden = true;
      els.pvError.hidden = false;
      els.pvErrorText.textContent = "Preview unavailable for this file";
    } else {
      els.pvError.hidden = true;
      els.pvLoading.hidden = false;
    }
    lastStageId = null;
    return;
  }

  els.stageEmpty.hidden = true;
  els.pvError.hidden = true;
  els.pvLoading.hidden = true;
  els.pvWrap.hidden = false;

  const cs = getComputedStyle(els.stageSlot);
  let availW = els.stageSlot.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0) - 16;
  let availH = els.stageSlot.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0) - 16;
  if (!(availW > 60)) availW = 620;
  if (!(availH > 60)) availH = 400;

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

  els.pvWrap.dataset.zoom = zoom;
  els.pvFrame.dataset.mode = s.mode;
  els.pvFrame.dataset.format = fmt;
  els.pvFrame.style.width = `${fw}px`;
  els.pvFrame.style.height = `${fh}px`;
  if (els.pvImg.getAttribute("src") !== item.thumb) {
    els.pvImg.src = item.thumb;
  }
  els.pvImg.alt = `Output preview of ${item.name}`;
  const imgStyle = els.pvImg.style;
  imgStyle.width = "";
  imgStyle.height = "";
  imgStyle.objectPosition = "";
  if (s.mode === "pad") {
    // Draw the image at the same relative size it will occupy on the output
    // canvas, so Never enlarge's original-size placement is shown accurately.
    const content = fitInside(item.width, item.height, s.width, s.height, s.noUpscale);
    imgStyle.width = `${(content.w / s.width) * 100}%`;
    imgStyle.height = `${(content.h / s.height) * 100}%`;
  }
  const canPan = s.mode === "fill" && cropHasOverflow(item, s);
  const centered = cropIsCentered(item);
  if (s.mode === "fill") {
    const c = cropOf(item);
    imgStyle.objectPosition = `${(c.x * 100).toFixed(3)}% ${(c.y * 100).toFixed(3)}%`;
  }
  els.pvFrame.dataset.pan = canPan ? "1" : "0";
  els.pvFrame.title = canPan ? "Drag to reposition the crop · double-click to center" : "";
  els.centerCrop.hidden = !canPan;
  els.centerCrop.disabled = s.mode !== "fill" || state.resizing;
  els.centerCrop.title =
    s.mode !== "fill" ? "Center crop is available in Crop mode" : "Re-center crop (or double-click the preview)";
  els.centerCrop.setAttribute("aria-label", s.mode !== "fill" ? "Center crop (Crop mode only)" : "Re-center crop");
  els.pvPanHint.hidden = !(canPan && centered && !state.resizing);

  const busy = item.status === "working" || (state.resizing && item.status === "queued");
  const stale = isStale(item);
  els.pvBusy.hidden = !busy;
  els.pvStale.hidden = !(stale && !busy);

  if (lastStageId !== item.id) {
    els.pvFrame.classList.remove("pv-enter");
    void els.pvFrame.offsetWidth;
    els.pvFrame.classList.add("pv-enter");
    lastStageId = item.id;
  }
}

function renderAll() {
  syncControls();
  renderCounts();
  renderQueue();
  renderStage();
}

let renderQueued = false;
function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    renderAll();
  });
}

let stageQueued = false;
function scheduleStageRender() {
  if (stageQueued) return;
  stageQueued = true;
  requestAnimationFrame(() => {
    stageQueued = false;
    renderStage();
  });
}

/* -------------------------------------------------------------- pickers --- */

function normalizeDialogResult(res) {
  const out = [];
  const push = (v) => {
    if (typeof v === "string" && v) out.push(v);
    else if (v && typeof v === "object" && typeof v.path === "string" && v.path) out.push(v.path);
  };
  if (Array.isArray(res)) res.forEach(push);
  else push(res);
  return out;
}

async function openNativeDialog(options) {
  const res = await invoke("plugin:dialog|open", { options });
  return normalizeDialogResult(res);
}

async function pickImages() {
  try {
    const paths = await openNativeDialog({
      title: "Add images",
      multiple: true,
      directory: false,
      filters: [{ name: "Images", extensions: ["jpg", "jpeg", "png", "webp", "gif", "bmp"] }],
    });
    if (paths.length) await addPaths(paths);
  } catch (err) {
    toast("Could not open the file picker", "err");
  }
}

async function pickFolder() {
  try {
    const paths = await openNativeDialog({
      title: "Add a folder",
      multiple: true,
      directory: true,
    });
    if (paths.length) await addPaths(paths);
  } catch (err) {
    toast("Could not open the folder picker", "err");
  }
}

async function pickOutputDir() {
  try {
    const paths = await openNativeDialog({
      title: "Choose output folder",
      multiple: false,
      directory: true,
    });
    if (paths.length) els.outputDir.value = paths[0];
  } catch (err) {
    toast("Could not open the folder picker", "err");
  }
}

/* --------------------------------------------------------------- adding --- */

let thumbQueue = [];
let thumbActive = 0;

function pumpThumbs() {
  while (thumbActive < 3 && thumbQueue.length) {
    const item = thumbQueue.shift();
    if (!state.items.includes(item)) continue;
    thumbActive++;
    Promise.resolve()
      .then(() => invoke("thumbnail", { path: item.path }))
      .then((url) => {
        if (!state.items.includes(item)) return;
        if (typeof url === "string" && url) {
          item.thumb = url;
          item.thumbState = "done";
        } else {
          item.thumbState = "failed";
        }
        scheduleRender();
      })
      .catch(() => {
        if (!state.items.includes(item)) return;
        item.thumbState = "failed";
        scheduleRender();
      })
      .finally(() => {
        thumbActive--;
        pumpThumbs();
      });
  }
}

function enqueueThumb(item) {
  if (!item || item.width <= 0) return;
  if (item.thumb || item.thumbState === "loading" || item.thumbState === "done" || item.thumbState === "failed") return;
  item.thumbState = "loading";
  thumbQueue.push(item);
  pumpThumbs();
}

// Hard cap on queued items: thumbnails are retained per item and the queue
// re-renders as they arrive, so an unbounded folder could exhaust memory.
const MAX_QUEUE_ITEMS = 5000;

async function addPaths(paths) {
  const raw = Array.isArray(paths) ? paths : [paths];
  const clean = [];
  for (const p of raw) {
    if (typeof p === "string" && p.trim()) clean.push(p);
  }
  if (!clean.length) return;

  const existingPaths = new Set(state.items.map((it) => it.path));
  const seenReq = new Set();
  const request = [];
  let skipped = 0;
  for (const p of clean) {
    if (existingPaths.has(p) || seenReq.has(p)) {
      skipped++;
      continue;
    }
    seenReq.add(p);
    request.push(p);
  }
  if (!request.length) {
    state.status = { text: "Those images are already in the queue", tone: "info" };
    toast("Those images are already in the queue", "info");
    return;
  }

  state.status = { text: "Reading images…", tone: "busy" };
  let inspected;
  try {
    inspected = await invoke("inspect_images", { paths: request });
  } catch (err) {
    state.status = { text: "Could not read those files", tone: "err" };
    toast("Could not read those files", "err");
    return;
  }
  if (!Array.isArray(inspected)) inspected = [];
  let overCap = 0;
  if (state.items.length + inspected.length > MAX_QUEUE_ITEMS) {
    const room = Math.max(0, MAX_QUEUE_ITEMS - state.items.length);
    overCap = inspected.length - room;
    inspected = inspected.slice(0, room);
  }

  const seen = new Set(state.items.map((it) => it.path));
  let added = 0;
  let failed = 0;
  const addedValid = [];
  for (const r of inspected) {
    if (!r || typeof r.path !== "string") continue;
    if (seen.has(r.path)) {
      skipped++;
      continue;
    }
    seen.add(r.path);
    const name = r.name || baseName(r.path);
    const width = Number(r.width) || 0;
    const height = Number(r.height) || 0;
    const readable = width > 0 && height > 0 && !r.error;
    const item = {
      id: `i${++seq}`,
      path: r.path,
      name,
      ext: extOf(name),
      bytes: r.bytes != null ? Number(r.bytes) : null,
      width: readable ? width : 0,
      height: readable ? height : 0,
      status: readable ? "queued" : "error",
      error: readable ? null : (r.error || "Not a readable image"),
      animated: !!r.animated,
      out: null,
      outSig: null,
      thumb: null,
      thumbState: "idle",
      crop: { ...DEFAULT_CROP },
    };
    state.items.push(item);
    if (readable) {
      added++;
      addedValid.push(item);
    } else {
      failed++;
    }
  }

  fixSelection();
  renderAll();
  for (const it of addedValid) enqueueThumb(it);

  let message = "";
  let tone = "ok";
  if (added) {
    const bits = [`Added ${added} image${added === 1 ? "" : "s"}`];
    if (skipped) bits.push(`${skipped} duplicate${skipped === 1 ? "" : "s"} skipped`);
    if (overCap) bits.push(`${overCap} over the ${MAX_QUEUE_ITEMS} image limit skipped`);
    if (failed) bits.push(`${failed} unreadable`);
    message = bits.join(" · ");
    tone = failed ? "err" : "ok";
  } else if (failed) {
    message = `${failed} file${failed === 1 ? "" : "s"} could not be read as images`;
    tone = "err";
  } else if (overCap) {
    message = `Queue is full (${MAX_QUEUE_ITEMS} images max); ${overCap} skipped`;
    tone = "info";
  } else if (skipped) {
    message = "Those images are already in the queue";
    tone = "info";
  } else {
    message = "Nothing image-shaped was found";
    tone = "err";
  }
  state.status = { text: message, tone: tone === "ok" ? "ok" : tone };
  if (message) toast(message, tone);
}

function removeItem(id) {
  const idx = state.items.findIndex((it) => it.id === id);
  if (idx < 0) return null;
  const [item] = state.items.splice(idx, 1);
  fixSelection();
  renderAll();
  return item;
}

function clearQueue() {
  if (state.resizing) return;
  state.items = [];
  state.view.selectedId = null;
  state.progress = { index: 0, total: 0 };
  state.status = { text: "Queue cleared", tone: "info" };
  thumbQueue = [];
  renderAll();
  toast("Queue cleared", "info");
}

/* -------------------------------------------------------------- resizing --- */

async function resizeAll() {
  if (state.resizing) return;
  const targets = state.items.filter((it) => it.width > 0);
  if (!targets.length) {
    toast("Add some images first", "info");
    return;
  }
  const s = { ...state.settings };
  const cropSnapshot = new Map(targets.map((it) => [it.id, cropOf(it)]));
  const sigById = new Map(targets.map((it) => [it.id, signature(it, s, cropSnapshot.get(it.id))]));
  const cropPositions = {};
  for (const it of targets) {
    const c = cropSnapshot.get(it.id);
    cropPositions[it.path] = { x: c.x, y: c.y };
  }
  state.resizing = true;
  state.progress = { index: 0, total: targets.length };
  state.status = { text: `Resizing 0 of ${targets.length}…`, tone: "busy" };
  for (const it of targets) it.status = "working";
  renderAll();

  let results;
  try {
    results = await invoke("resize_batch", {
      paths: targets.map((it) => it.path),
      targetWidth: s.width,
      targetHeight: s.height,
      mode: s.mode,
      outputFormat: s.format,
      quality: s.quality,
      dontUpscale: s.noUpscale,
      outputDir: (els.outputDir.value || "").trim() || null,
      cropPositions,
    });
  } catch (err) {
    for (const it of targets) {
      if (state.items.includes(it) && it.status === "working") it.status = "queued";
    }
    state.resizing = false;
    state.progress = { index: 0, total: 0 };
    state.status = { text: "Resize failed", tone: "err" };
    renderAll();
    toast(`Resize failed: ${(err && err.message) || err}`, "err");
    return;
  }

  const list = Array.isArray(results) ? results : [];
  const byInput = new Map();
  for (const r of list) {
    if (r && typeof r.input === "string") byInput.set(r.input, r);
  }
  let ok = 0;
  let fail = 0;
  targets.forEach((it, idx) => {
    if (!state.items.includes(it)) return;
    let r = byInput.get(it.path);
    if (!r && list[idx] && (!list[idx].input || list[idx].input === it.path)) r = list[idx];
    if (!r) r = list.find((x) => x && (x.input === it.path || (!x.input && x.name === it.name)));
    if (r && r.output && !r.error) {
      const est = estimateDims(it, s);
      it.out = {
        path: r.output,
        name: baseName(r.output),
        width: r.new_width ?? est.w,
        height: r.new_height ?? est.h,
        bytes: r.output_bytes ?? 0,
      };
      it.outSig = sigById.get(it.id) || signature(it, s, cropSnapshot.get(it.id));
      it.error = null;
      it.status = "done";
      ok++;
    } else {
      it.status = "error";
      it.error = (r && r.error) || "Resize failed";
      fail++;
    }
  });

  state.resizing = false;
  state.progress = { index: 0, total: 0 };
  const message = fail
    ? `Resized ${ok} image${ok === 1 ? "" : "s"} · ${fail} failed`
    : `Resized ${ok} image${ok === 1 ? "" : "s"}`;
  state.status = { text: message, tone: fail ? "err" : "ok" };
  renderAll();
  toast(message, fail ? "err" : "ok");
}

/* --------------------------------------------------------------- theme --- */

function currentTheme() {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function applyTheme(theme) {
  const t = theme === "light" ? "light" : "dark";
  document.documentElement.dataset.theme = t;
  const light = t === "light";
  if (els.themeBtn) {
    const label = light ? "Switch to dark mode" : "Switch to light mode";
    els.themeBtn.title = label;
    els.themeBtn.setAttribute("aria-label", label);
    els.themeBtn.dataset.tip = light ? "Dark mode" : "Light mode";
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", light ? "#edf0ef" : "#0b0f11");
}

function toggleTheme() {
  const next = currentTheme() === "light" ? "dark" : "light";
  applyTheme(next);
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch (err) {}
}

function initTheme() {
  let saved = "light";
  try {
    const v = localStorage.getItem(THEME_KEY);
    if (v === "light" || v === "dark") saved = v;
  } catch (err) {}
  applyTheme(saved);
}

let updateOpen = false;
let updateCloseTimer = 0;
let updateReturnFocus = null;
let updateBusy = false;

function setUpdateStatus(text, tone) {
  els.updateStatusText.textContent = text;
  els.updateStatus.className = "update-status" + (tone ? ` is-${tone}` : "");
  els.updateSpin.style.display = tone === "busy" ? "" : "none";
}

function syncUpdateBadge(info) {
  const badge = els.updateBadge;
  if (!badge) return;
  const current = (info && info.current_version) || "";
  const latest = ((info && info.latest_version) || "").replace(/^v/, "");
  if (latest && latest !== current.replace(/^v/, "")) {
    badge.textContent = `v${latest} available`;
    badge.title = `Update v${latest} is available — click to view`;
    badge.setAttribute("aria-label", `Update v${latest} is available. Open updates`);
    badge.hidden = false;
  } else {
    badge.textContent = "";
    badge.hidden = true;
  }
}

async function checkUpdateSilently() {
  try {
    const info = await invoke("check_update");
    if (info) syncUpdateBadge(info);
  } catch (err) {}
}

function openUpdateDialog() {
  if (updateOpen) return;
  clearTimeout(updateCloseTimer);
  updateOpen = true;
  updateReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  els.updateCurrent.textContent = els.versionBadge.textContent.trim() || "—";
  els.updateLatest.textContent = "Checking…";
  els.updateDate.textContent = "—";
  els.updateInstallBtn.hidden = true;
  els.updateInstallBtn.disabled = true;
  setUpdateStatus("Checking for updates…", "busy");
  els.updateModal.hidden = false;
  requestAnimationFrame(() => els.updateModal.classList.add("in"));
  setTimeout(() => {
    if (!updateOpen) return;
    const x = els.updateModal.querySelector(".pm-x");
    if (x) x.focus({ preventScroll: true });
  }, 30);
  runUpdateCheck();
}

function closeUpdateDialog(restoreFocus = true) {
  if (!updateOpen) return;
  updateOpen = false;
  els.updateModal.classList.remove("in");
  updateCloseTimer = setTimeout(() => {
    els.updateModal.hidden = true;
  }, 180);
  if (restoreFocus) {
    const back =
      updateReturnFocus && updateReturnFocus.isConnected && updateReturnFocus !== document.body
        ? updateReturnFocus
        : els.versionBadge;
    if (back) back.focus({ preventScroll: true });
  }
  updateReturnFocus = null;
}

async function runUpdateCheck() {
  if (updateBusy) return;
  updateBusy = true;
  try {
    const info = await invoke("check_update");
    syncUpdateBadge(info);
    if (!updateOpen) return;
    els.updateLatest.textContent = "v" + (info?.latest_version || els.updateCurrent.textContent.replace(/^v/, ""));
    els.updateDate.textContent = info?.date || "—";
    const isNewer = !!info && info.latest_version !== info.current_version;
    if (!isNewer) {
      setUpdateStatus("You're on the latest version — no updates available.", "ok");
    } else {
      setUpdateStatus(
        state.resizing
          ? "Update ready — finish the current batch first, then reopen this dialog to install."
          : "A newer version is ready to install.",
        ""
      );
      els.updateInstallBtn.hidden = false;
      els.updateInstallBtn.disabled = state.resizing;
    }
  } catch (err) {
    if (updateOpen) setUpdateStatus(`Couldn't check for updates: ${(err && err.message) || err}`, "error");
  } finally {
    updateBusy = false;
  }
}

async function installPendingUpdate() {
  if (updateBusy) return;
  if (state.resizing) {
    setUpdateStatus("Finish the current batch before installing an update.", "error");
    return;
  }
  updateBusy = true;
  els.updateInstallBtn.disabled = true;
  setUpdateStatus("Installing will close ByteSize — downloading update…", "busy");
  try {
    const version = await invoke("install_update");
    if (!updateOpen) return;
    els.updateInstallBtn.hidden = true;
    els.updateLatest.textContent = "v" + version;
    setUpdateStatus(`Updated to v${version} — ByteSize is closing to finish the update.`, "ok");
  } catch (err) {
    if (!updateOpen) return;
    els.updateInstallBtn.disabled = false;
    setUpdateStatus(`Install failed: ${(err && err.message) || err}`, "error");
  } finally {
    updateBusy = false;
  }
}

/* -------------------------------------------------------------- zooming --- */

function setZoom(zoom) {
  state.view.zoom = zoom === "100" ? "100" : "fit";
  renderAll();
}

function toggleZoom() {
  setZoom(state.view.zoom === "100" ? "fit" : "100");
}

/* ---------------------------------------------------------- crop dragging --- */

let cropPan = null;

function applyCropPosition(item) {
  if (!item || state.settings.mode !== "fill") return;
  const c = cropOf(item);
  els.pvImg.style.objectPosition = `${(c.x * 100).toFixed(3)}% ${(c.y * 100).toFixed(3)}%`;
}

function onCropPointerDown(e) {
  if (cropPan || state.resizing) return;
  if (typeof e.button === "number" && e.button !== 0) return;
  const item = selectedItem();
  const s = state.settings;
  if (!item || s.mode !== "fill" || !item.thumb || !cropHasOverflow(item, s)) return;
  const fw = els.pvFrame.clientWidth;
  const fh = els.pvFrame.clientHeight;
  if (!fw || !fh || !item.width || !item.height) return;
  const scaled = Math.max(fw / item.width, fh / item.height);
  const overflowX = Math.max(0, item.width * scaled - fw);
  const overflowY = Math.max(0, item.height * scaled - fh);
  if (overflowX < 0.5 && overflowY < 0.5) return;
  e.preventDefault();
  const c = cropOf(item);
  cropPan = {
    pointerId: e.pointerId,
    item,
    startX: e.clientX,
    startY: e.clientY,
    startCropX: c.x,
    startCropY: c.y,
    overflowX,
    overflowY,
    moved: false,
  };
  try {
    els.pvFrame.setPointerCapture(e.pointerId);
  } catch (err) {}
  els.pvWrap.classList.add("is-panning");
  els.pvFrame.classList.add("is-panning");
}

function onCropPointerMove(e) {
  if (!cropPan) return;
  if (
    e.pointerId !== undefined &&
    cropPan.pointerId !== undefined &&
    e.pointerId !== cropPan.pointerId
  ) {
    return;
  }
  const dx = e.clientX - cropPan.startX;
  const dy = e.clientY - cropPan.startY;
  if (!cropPan.moved && Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
  e.preventDefault();
  cropPan.moved = true;
  const item = cropPan.item;
  if (!state.items.includes(item)) return;
  const nx = cropPan.overflowX > 0.5
    ? clamp(cropPan.startCropX - dx / cropPan.overflowX, 0, 1)
    : cropPan.startCropX;
  const ny = cropPan.overflowY > 0.5
    ? clamp(cropPan.startCropY - dy / cropPan.overflowY, 0, 1)
    : cropPan.startCropY;
  item.crop = { x: nx, y: ny };
  applyCropPosition(item);
  if (Math.abs(nx - 0.5) > 0.0005 || Math.abs(ny - 0.5) > 0.0005) {
    els.pvPanHint.hidden = true;
  }
}

function endCropPan(e) {
  if (!cropPan) return;
  if (
    e &&
    e.pointerId !== undefined &&
    cropPan.pointerId !== undefined &&
    e.pointerId !== cropPan.pointerId
  ) {
    return;
  }
  const { pointerId, moved } = cropPan;
  cropPan = null;
  try {
    els.pvFrame.releasePointerCapture(pointerId);
  } catch (err) {}
  els.pvWrap.classList.remove("is-panning");
  els.pvFrame.classList.remove("is-panning");
  if (moved) scheduleRender();
}

function onCropDoubleClick(e) {
  if (state.resizing) return;
  const item = selectedItem();
  const s = state.settings;
  if (!item || s.mode !== "fill" || !cropHasOverflow(item, s) || cropIsCentered(item)) return;
  e.preventDefault();
  item.crop = { ...DEFAULT_CROP };
  renderAll();
}

function setupCropDragging() {
  els.pvFrame.addEventListener("pointerdown", onCropPointerDown);
  els.pvFrame.addEventListener("dblclick", onCropDoubleClick);
  els.pvFrame.addEventListener("lostpointercapture", endCropPan);
  window.addEventListener("pointermove", onCropPointerMove);
  window.addEventListener("pointerup", endCropPan);
  window.addEventListener("pointercancel", endCropPan);
}

function selectedValidList() {
  return state.items.filter((it) => it.width > 0);
}

function navigateSelection(delta) {
  const list = selectedValidList();
  if (!list.length) return;
  const idx = list.findIndex((it) => it.id === state.view.selectedId);
  const nextIdx = idx < 0 ? (delta > 0 ? 0 : list.length - 1) : (idx + delta + list.length) % list.length;
  state.view.selectedId = list[nextIdx].id;
  renderAll();
  const current = els.filmList.querySelector('[data-current="1"]');
  if (current && typeof current.scrollIntoView === "function") {
    current.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
}

/* --------------------------------------------------------------- toasts --- */

const TOAST_ICONS = { ok: "check-circle", info: "info", err: "alert", warn: "alert" };

function toast(text, tone = "ok") {
  while (els.toasts.children.length >= 3) els.toasts.firstElementChild.remove();
  const el = document.createElement("div");
  el.className = "bs-toast";
  el.dataset.tone = tone;
  el.innerHTML = `<span class="bs-toast-ic">${icon(TOAST_ICONS[tone] || "info", 16)}</span><span class="bs-toast-tx">${esc(text)}</span>`;
  els.toasts.appendChild(el);
  requestAnimationFrame(() => el.classList.add("in"));
  setTimeout(() => {
    el.classList.remove("in");
    el.classList.add("out");
    setTimeout(() => el.remove(), 320);
  }, 3400);
}

/* -------------------------------------------------------------- palette --- */

let paletteOpen = false;
let paletteFiltered = [];
let paletteActive = 0;
let paletteCloseTimer = 0;

function buildCommands() {
  const s = state.settings;
  const ready = state.items.filter((it) => it.width > 0).length;
  const list = [
    {
      group: "Actions",
      label: "Resize all images",
      hint: state.resizing ? "already running" : ready ? `${ready} ready` : "queue empty",
      icon: "zap",
      kbd: "Ctrl ↵",
      run: () => resizeAll(),
      keys: "run start resize batch convert go",
    },
    {
      group: "Actions",
      label: "Add images…",
      hint: "from disk",
      icon: "image-plus",
      kbd: "Ctrl O",
      run: () => pickImages(),
      keys: "open pick browse file upload",
    },
    {
      group: "Actions",
      label: "Add a folder…",
      icon: "folder-open",
      run: () => pickFolder(),
      keys: "open import directory batch",
    },
    {
      group: "Actions",
      label: "New preset…",
      hint: "save a custom size",
      icon: "plus",
      run: () => openPresetModal(),
      keys: "preset size custom add new create dimensions",
    },
    {
      group: "Actions",
      label: "Clear queue",
      icon: "trash",
      run: () => {
        if (!state.resizing && state.items.length) clearQueue();
      },
      keys: "remove reset empty delete all",
    },
    {
      group: "Actions",
      label: "Open keyboard shortcuts",
      icon: "keyboard",
      kbd: "?",
      run: () => openHelp(),
      keys: "help keys cheat sheet",
    },
    {
      group: "Preview",
      label: state.view.zoom === "100" ? "Zoom preview to fit" : "Zoom preview to 100%",
      icon: state.view.zoom === "100" ? "zoom-out" : "zoom-in",
      run: () => toggleZoom(),
      keys: "zoom actual pixels scale",
    },
  ];
  for (const m of MODES) {
    list.push({
      group: "Mode",
      label: `Mode: ${m.label}`,
      hint: m.id === s.mode ? "current" : m.hint,
      icon: MODE_ICON[m.id],
      run: () => {
        setSetting("mode", m.id);
        renderAll();
      },
      keys: `mode ${m.id} crop fit pad ${m.short}`,
    });
  }
  for (const f of FORMATS) {
    list.push({
      group: "Format",
      label: `Format: ${f.label}`,
      hint: f.id === s.format ? "current" : f.hint,
      icon: "file-image",
      run: () => {
        setSetting("format", f.id);
        renderAll();
      },
      keys: `format ${f.id} output encode ${f.label}`,
    });
  }
  for (const p of allPresets()) {
    list.push({
      group: "Presets",
      label: `Preset: ${p.label}`,
      hint: `${p.w}×${p.h}${p.custom ? " · custom" : ""}`,
      icon: "hash",
      run: () => {
        applyPreset(p);
        renderAll();
      },
      keys: `preset size ${p.id} ${p.short} ${p.w} ${p.h} ${p.custom ? "custom mine" : p.group}`,
    });
  }
  return list;
}

function renderPaletteList() {
  const q = els.dpInput.value.trim().toLowerCase();
  const all = buildCommands();
  if (!q) {
    paletteFiltered = all;
  } else {
    const scored = [];
    all.forEach((cmd, order) => {
      const hay = `${cmd.label} ${cmd.hint || ""} ${cmd.group} ${cmd.keys || ""}`.toLowerCase();
      const at = hay.indexOf(q);
      if (at < 0) return;
      const label = cmd.label.toLowerCase();
      const score = label.startsWith(q) ? 0 : label.includes(q) ? 1 : at + 2;
      scored.push({ cmd, score, order });
    });
    scored.sort((a, b) => a.score - b.score || a.order - b.order);
    paletteFiltered = scored.map((x) => x.cmd);
  }
  if (paletteActive >= paletteFiltered.length) {
    paletteActive = Math.max(0, paletteFiltered.length - 1);
  }
  if (!paletteFiltered.length) {
    els.dpList.innerHTML = `<div class="dp-empty">${icon("search", 20)}<b>No matches for “${esc(els.dpInput.value)}”</b><span>Try “resize”, “webp”, “instagram” or “preset”.</span></div>`;
    return;
  }
  let html = "";
  let lastGroup = "";
  paletteFiltered.forEach((cmd, i) => {
    if (cmd.group !== lastGroup) {
      html += `<div class="dp-group">${esc(cmd.group)}</div>`;
      lastGroup = cmd.group;
    }
    html += `<button type="button" class="dp-item${i === paletteActive ? " is-active" : ""}" role="option" aria-selected="${i === paletteActive}" data-idx="${i}">
      ${icon(cmd.icon, 16)}
      <span class="dp-label">${esc(cmd.label)}</span>
      ${cmd.hint ? `<span class="dp-hint">${esc(cmd.hint)}</span>` : ""}
      ${cmd.kbd ? `<kbd class="kbd">${esc(cmd.kbd)}</kbd>` : ""}
    </button>`;
  });
  els.dpList.innerHTML = html;
  const act = els.dpList.querySelector(".dp-item.is-active");
  if (act && typeof act.scrollIntoView === "function") {
    act.scrollIntoView({ block: "nearest" });
  }
}

function runPaletteIndex(i) {
  const cmd = paletteFiltered[i];
  if (!cmd) return;
  closePalette();
  setTimeout(() => {
    try {
      const ret = cmd.run();
      if (ret && typeof ret.catch === "function") ret.catch((err) => console.error("[ByteSize]", err));
    } catch (err) {
      console.error("[ByteSize]", err);
    }
  }, 40);
}

function movePalette(delta) {
  if (!paletteFiltered.length) return;
  paletteActive = (paletteActive + delta + paletteFiltered.length) % paletteFiltered.length;
  renderPaletteList();
}

function openPalette() {
  clearTimeout(paletteCloseTimer);
  if (helpOpen) closeHelp();
  paletteOpen = true;
  els.dpInput.value = "";
  paletteActive = 0;
  els.deckPalette.hidden = false;
  renderPaletteList();
  requestAnimationFrame(() => els.deckPalette.classList.add("in"));
  setTimeout(() => {
    if (paletteOpen) els.dpInput.focus({ preventScroll: true });
  }, 30);
}

function closePalette() {
  if (!paletteOpen) return;
  paletteOpen = false;
  els.deckPalette.classList.remove("in");
  if (document.activeElement === els.dpInput) els.dpInput.blur();
  paletteCloseTimer = setTimeout(() => {
    els.deckPalette.hidden = true;
  }, 170);
}

/* ------------------------------------------------------- preset modal ----- */

let modalOpen = false;
let modalCloseTimer = 0;
let modalReturnFocus = null;

function setPresetError(msg, field) {
  els.pmError.textContent = msg || "";
  els.pmError.hidden = !msg;
  els.pmName.closest(".pm-inp").classList.toggle("is-invalid", !!msg && field === "label");
  els.pmW.closest(".pm-inp").classList.toggle("is-invalid", !!msg && field === "dims");
  els.pmH.closest(".pm-inp").classList.toggle("is-invalid", !!msg && field === "dims");
  if (!msg) return;
  if (field === "label") els.pmName.focus({ preventScroll: true });
  else if (field === "dims") {
    const target = String(els.pmW.value).trim() === "" ? els.pmW : String(els.pmH.value).trim() === "" ? els.pmH : els.pmW;
    target.focus({ preventScroll: true });
  }
}

function openPresetModal() {
  clearTimeout(modalCloseTimer);
  modalOpen = true;
  modalReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  els.pmName.value = "";
  els.pmW.value = String(state.settings.width);
  els.pmH.value = String(state.settings.height);
  setPresetError("");
  els.presetModal.hidden = false;
  requestAnimationFrame(() => els.presetModal.classList.add("in"));
  setTimeout(() => {
    if (!modalOpen) return;
    els.pmName.focus({ preventScroll: true });
    els.pmName.select();
  }, 30);
}

function closePresetModal(restoreFocus = true) {
  if (!modalOpen) return;
  modalOpen = false;
  els.presetModal.classList.remove("in");
  modalCloseTimer = setTimeout(() => {
    els.presetModal.hidden = true;
  }, 180);
  if (restoreFocus) {
    const back = modalReturnFocus && modalReturnFocus.isConnected && modalReturnFocus.offsetParent !== null
      ? modalReturnFocus
      : els.app.querySelector('[data-action="newPreset"]');
    if (back) back.focus({ preventScroll: true });
  }
  modalReturnFocus = null;
}

/* ----------------------------------------------------------------- help --- */

let helpOpen = false;
let helpCloseTimer = 0;

function openHelp() {
  clearTimeout(helpCloseTimer);
  helpOpen = true;
  els.helpModal.hidden = false;
  requestAnimationFrame(() => els.helpModal.classList.add("in"));
  setTimeout(() => {
    if (!helpOpen) return;
    const x = els.helpModal.querySelector(".bs-modal-x");
    if (x) x.focus({ preventScroll: true });
  }, 30);
}

function closeHelp() {
  if (!helpOpen) return;
  helpOpen = false;
  els.helpModal.classList.remove("in");
  helpCloseTimer = setTimeout(() => {
    els.helpModal.hidden = true;
  }, 180);
}

/* --------------------------------------------------------------- actions --- */

function handleAppClick(e) {
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return;

  if (target.closest("[data-pm-close]")) {
    closePresetModal();
    return;
  }
  if (target.closest("[data-pal-close]")) {
    closePalette();
    return;
  }
  if (target.closest("[data-help-close]")) {
    closeHelp();
    return;
  }
  if (target.closest("[data-update-close]")) {
    closeUpdateDialog();
    return;
  }

  const zoomBtn = target.closest(".zoom-seg [data-zoom]");
  if (zoomBtn) {
    setZoom(zoomBtn.dataset.zoom);
    return;
  }
  const modeBtn = target.closest("button[data-mode]");
  if (modeBtn) {
    setSetting("mode", modeBtn.dataset.mode);
    renderAll();
    return;
  }
  const fmtBtn = target.closest("button[data-format]");
  if (fmtBtn) {
    setSetting("format", fmtBtn.dataset.format);
    renderAll();
    return;
  }

  const actionEl = target.closest("[data-action]");
  if (!actionEl) return;
  if (actionEl.disabled) return;
  const action = actionEl.dataset.action;
  const id = actionEl.dataset.id;

  switch (action) {
    case "add":
      pickImages();
      return;
    case "addFolder":
      pickFolder();
      return;
    case "pickOutputDir":
      pickOutputDir();
      return;
    case "resize":
      resizeAll();
      return;
    case "clear":
      if (state.items.length && !state.resizing) clearQueue();
      return;
    case "select": {
      if (id && state.items.some((it) => it.id === id)) {
        state.view.selectedId = id;
        renderAll();
      }
      return;
    }
    case "centerCrop": {
      if (state.resizing) return;
      const item = selectedItem();
      if (!item || state.settings.mode !== "fill" || cropIsCentered(item)) return;
      item.crop = { ...DEFAULT_CROP };
      renderAll();
      return;
    }
    case "remove": {
      const it = removeItem(id);
      if (it) toast(`Removed ${it.name}`, "info");
      return;
    }
    case "help":
      openHelp();
      return;
    case "theme":
      toggleTheme();
      return;
    case "checkUpdates":
      openUpdateDialog();
      return;
    case "newPreset":
      openPresetModal();
      return;
    case "deletePreset": {
      const cur = state.customPresets.find((p) => p.w === state.settings.width && p.h === state.settings.height);
      if (cur && removeCustomPreset(cur.id)) {
        renderAll();
        toast(`Deleted preset “${cur.label}”`, "info");
      }
      return;
    }
    default:
      return;
  }
}

function onDimInput(key, el) {
  if (el.value === "") return;
  const n = parseInt(el.value, 10);
  if (!Number.isFinite(n)) return;
  setSetting(key, n);
  renderAll();
}

/* ------------------------------------------------------------ window etc --- */

function getAppWindow() {
  try {
    const w = window.__TAURI__ && window.__TAURI__.window;
    return w && typeof w.getCurrentWindow === "function" ? w.getCurrentWindow() : null;
  } catch (err) {
    return null;
  }
}

let appWindow = null;

function callWindow(method) {
  if (!appWindow || typeof appWindow[method] !== "function") return;
  try {
    const res = appWindow[method]();
    if (res && typeof res.catch === "function") res.catch(() => {});
  } catch (err) {}
}

async function syncMaximized() {
  if (!appWindow || typeof appWindow.isMaximized !== "function") return;
  try {
    const maximized = await appWindow.isMaximized();
    document.documentElement.classList.toggle("is-maximized", !!maximized);
    const label = maximized ? "Restore" : "Maximize";
    els.winMax.title = label;
    els.winMax.setAttribute("aria-label", label);
  } catch (err) {}
}

function setupWindowControls() {
  appWindow = getAppWindow();
  if (!appWindow) return;
  els.winMin.addEventListener("click", () => callWindow("minimize"));
  els.winMax.addEventListener("click", () => {
    if (typeof appWindow.toggleMaximize !== "function") return;
    try {
      const res = appWindow.toggleMaximize();
      if (res && typeof res.then === "function") res.then(syncMaximized).catch(() => {});
      else setTimeout(syncMaximized, 0);
    } catch (err) {}
  });
  els.winClose.addEventListener("click", () => callWindow("close"));
  if (typeof appWindow.onResized === "function") {
    try {
      const pending = appWindow.onResized(syncMaximized);
      if (pending && typeof pending.catch === "function") pending.catch(() => {});
    } catch (err) {}
  }
  syncMaximized();
}

async function syncAppVersion() {
  try {
    const app = window.__TAURI__ && window.__TAURI__.app;
    if (app && typeof app.getVersion === "function") {
      const v = await app.getVersion();
      if (v) els.versionBadge.textContent = "v" + v;
    }
  } catch (err) {}
}

/* ----------------------------------------------------------- drag & drop --- */

let dragDepth = 0;

function setDragging(on) {
  document.documentElement.classList.toggle("bs-dragging", !!on);
}

function setupHtmlDragDrop() {
  window.addEventListener("dragenter", (e) => {
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes("Files")) return;
    e.preventDefault();
    dragDepth++;
    setDragging(true);
  });
  window.addEventListener("dragover", (e) => {
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes("Files")) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  });
  window.addEventListener("dragleave", () => {
    if (!dragDepth) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) setDragging(false);
  });
  window.addEventListener("drop", (e) => {
    if (!e.dataTransfer) return;
    e.preventDefault();
    dragDepth = 0;
    setDragging(false);
  });
}

function setupNativeDragDrop() {
  if (!appWindow || typeof appWindow.onDragDropEvent !== "function") return;
  try {
    const pending = appWindow.onDragDropEvent((event) => {
      const payload = event && event.payload ? event.payload : event;
      const p = payload || {};
      const type = p.type || "";
      if (type === "over" || type === "enter") {
        setDragging(true);
      } else if (type === "leave") {
        setDragging(false);
      } else if (type === "drop") {
        setDragging(false);
        if (Array.isArray(p.paths) && p.paths.length) addPaths(p.paths);
      }
    });
    if (pending && typeof pending.catch === "function") pending.catch(() => {});
  } catch (err) {}
}

/* -------------------------------------------------------------- keyboard --- */

function isTypingTarget(el) {
  return !!el && (
    el.tagName === "INPUT" ||
    el.tagName === "TEXTAREA" ||
    el.tagName === "SELECT" ||
    el.isContentEditable
  );
}

function onGlobalKeydown(e) {
  const ae = document.activeElement;
  const typing = isTypingTarget(ae);
  const mod = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();

  if (mod && key === "o") {
    e.preventDefault();
    if (!modalOpen && !updateOpen) {
      if (paletteOpen) closePalette();
      pickImages();
    }
    return;
  }
  if (mod && e.key === "Enter") {
    e.preventDefault();
    if (!modalOpen && !paletteOpen && !updateOpen) resizeAll();
    return;
  }
  if (mod && key === "k") {
    e.preventDefault();
    if (modalOpen || updateOpen) return;
    openPalette();
    return;
  }
  if (e.key === "Escape") {
    if (modalOpen) {
      e.preventDefault();
      closePresetModal();
      return;
    }
    if (paletteOpen) {
      e.preventDefault();
      closePalette();
      return;
    }
    if (updateOpen) {
      e.preventDefault();
      closeUpdateDialog();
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
    if (!paletteOpen && !updateOpen) openHelp();
    return;
  }
  if (key === "z") {
    e.preventDefault();
    toggleZoom();
    return;
  }
  if (e.key === "ArrowLeft") {
    e.preventDefault();
    navigateSelection(-1);
    return;
  }
  if (e.key === "ArrowRight") {
    e.preventDefault();
    navigateSelection(1);
  }
}

/* ------------------------------------------------------------------ init --- */

function observeStage() {
  if (typeof ResizeObserver === "undefined" || !els.stageSlot) return;
  try {
    const ro = new ResizeObserver(() => scheduleStageRender());
    ro.observe(els.stageSlot);
  } catch (err) {}
  window.addEventListener("resize", scheduleStageRender);
}

function setupOverlays() {
  els.dpInput.addEventListener("input", () => {
    if (!paletteOpen) return;
    paletteActive = 0;
    renderPaletteList();
  });
  els.dpInput.addEventListener("keydown", (e) => {
    if (!paletteOpen) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      movePalette(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      movePalette(-1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      runPaletteIndex(paletteActive);
    } else if (e.key === "Escape") {
      e.preventDefault();
      closePalette();
    }
  });
  els.dpList.addEventListener("click", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    const item = target ? target.closest(".dp-item") : null;
    if (item) runPaletteIndex(Number(item.dataset.idx));
  });
  els.dpList.addEventListener("mousemove", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    const item = target ? target.closest(".dp-item") : null;
    if (!item || !paletteOpen) return;
    const idx = Number(item.dataset.idx);
    if (idx !== paletteActive) {
      paletteActive = idx;
      els.dpList.querySelectorAll(".dp-item").forEach((el) => {
        const on = Number(el.dataset.idx) === paletteActive;
        el.classList.toggle("is-active", on);
        el.setAttribute("aria-selected", String(on));
      });
    }
  });

  els.pmForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const res = addCustomPreset({ label: els.pmName.value, w: els.pmW.value, h: els.pmH.value });
    if (!res.ok) {
      setPresetError(res.error, res.field);
      return;
    }
    closePresetModal(false);
    applyPreset(res.preset);
    renderAll();
    toast(`Saved preset “${res.preset.label}”`, "ok");
    els.presetSelect.focus({ preventScroll: true });
  });
  for (const el of [els.pmName, els.pmW, els.pmH]) {
    el.addEventListener("input", () => {
      if (!els.pmError.hidden) setPresetError("");
    });
  }
}

function init() {
  initTheme();
  setupWindowControls();
  syncAppVersion();
  checkUpdateSilently();
  setupNativeDragDrop();
  setupHtmlDragDrop();
  setupCropDragging();
  setupOverlays();
  observeStage();

  els.app.addEventListener("click", handleAppClick);
  for (const el of [els.versionBadge, els.updateBadge]) {
    if (!el) continue;
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openUpdateDialog();
      }
    });
  }
  els.updateInstallBtn.addEventListener("click", installPendingUpdate);
  els.presetSelect.addEventListener("change", () => {
    const p = presetById(els.presetSelect.value);
    if (p) {
      applyPreset(p);
      renderAll();
    }
  });
  els.targetWidth.addEventListener("input", () => onDimInput("width", els.targetWidth));
  els.targetHeight.addEventListener("input", () => onDimInput("height", els.targetHeight));
  els.qualityRange.addEventListener("input", () => {
    setSetting("quality", parseInt(els.qualityRange.value, 10));
    renderAll();
  });
  els.noUpscale.addEventListener("change", () => {
    setSetting("noUpscale", els.noUpscale.checked);
    renderAll();
  });
  els.qualityRange.addEventListener("focusout", () => setTimeout(syncControls, 0));

  decoratePixelFx();
  window.addEventListener("keydown", onGlobalKeydown);
  renderAll();
  setupFormatPillTracking();
}

if (document.readyState === "loading") {
  window.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
