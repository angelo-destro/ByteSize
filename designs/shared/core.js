/* ByteSize design showcase — shared browser engine.
   The desktop app hands resize work to Rust; these prototypes run a faithful
   in-browser version of the same pipeline (fit / crop / pad, format + quality,
   no-upscale, target file size, naming, ZIP export) so every design is a
   living, clickable prototype rather than a static mock-up. */

import { clamp, PRESETS } from "./icons.js";
import { SAMPLES, generateSample } from "./samples.js";

const SETTINGS_KEY = "bytesize.designs.settings.v1";
const LOCK_KEY = "bytesize.designs.aspectLock.v1";
const PRESETS_KEY = "bytesize.designs.customPresets.v1";
const MAX_CUSTOM_PRESETS = 24;
const MAX_PIXELS = 60_000_000;
const MAX_OUTPUT_PIXELS = 40_000_000;

export const DEFAULT_SETTINGS = {
  mode: "fit",
  width: 1200,
  height: 1200,
  format: "original",
  quality: 85,
  noUpscale: true,
  targetKb: 0,
  naming: "dims",
  suffix: "-web",
};

/* ------------------------------------------------------------ formats ----- */

export function extOf(name) {
  const m = /\.([a-z0-9]+)$/i.exec(name || "");
  return m ? m[1].toLowerCase() : "";
}

function isImageFile(file, ext) {
  if (file.type && file.type.startsWith("image/")) return true;
  return ["jpg", "jpeg", "png", "webp", "gif", "bmp", "avif"].includes(ext);
}

/** Format actually written for an item. GIF and BMP are re-encoded as PNG in the browser. */
export function outputFormatFor(item, s) {
  if (s.format !== "original") return s.format;
  const ext = item.ext || extOf(item.name);
  if (ext === "jpg" || ext === "jpeg") return "jpeg";
  if (ext === "webp") return "webp";
  return "png";
}

export function extForFormat(fmt) {
  return fmt === "jpeg" ? "jpg" : fmt;
}

export function mimeForFormat(fmt) {
  return fmt === "jpeg" ? "image/jpeg" : fmt === "webp" ? "image/webp" : "image/png";
}

export function formatName(fmt) {
  return fmt === "jpeg" ? "JPEG" : fmt === "png" ? "PNG" : fmt === "webp" ? "WebP" : String(fmt).toUpperCase();
}

/* ------------------------------------------------------- dimension math --- */

export function fitInside(ow, oh, bw, bh, noUpscale) {
  if (noUpscale && ow <= bw && oh <= bh) return { w: ow, h: oh };
  if (bw * oh <= bh * ow) return { w: bw, h: Math.max(1, Math.round((oh * bw) / ow)) };
  return { w: Math.max(1, Math.round((ow * bh) / oh)), h: bh };
}

export function estimateDims(item, s) {
  const bw = s.width;
  const bh = s.height;
  const ow = item.width;
  const oh = item.height;
  const inside = ow <= bw && oh <= bh;
  if (!ow || !oh) return { w: bw, h: bh };
  if (s.mode === "fill") return s.noUpscale && inside ? { w: ow, h: oh } : { w: bw, h: bh };
  if (s.mode === "pad") return { w: bw, h: bh };
  return fitInside(ow, oh, bw, bh, s.noUpscale);
}

function paintOutput(g, W, H, bmp, ow, oh, s, fmt) {
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  if (fmt === "jpeg") {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, W, H);
  } else {
    g.clearRect(0, 0, W, H);
  }
  const inside = ow <= s.width && oh <= s.height;
  if (s.mode === "fill") {
    if (s.noUpscale && inside) {
      g.drawImage(bmp, 0, 0, W, H);
      return;
    }
    const scale = Math.max(W / ow, H / oh);
    const sw = W / scale;
    const sh = H / scale;
    const sx = (ow - sw) / 2;
    const sy = (oh - sh) / 2;
    g.drawImage(bmp, sx, sy, sw, sh, 0, 0, W, H);
  } else if (s.mode === "pad") {
    const fit = fitInside(ow, oh, s.width, s.height, s.noUpscale);
    const k = W / s.width;
    const fw = Math.max(1, Math.round(fit.w * k));
    const fh = Math.max(1, Math.round(fit.h * k));
    const dx = Math.round((W - fw) / 2);
    const dy = Math.round((H - fh) / 2);
    g.drawImage(bmp, dx, dy, fw, fh);
  } else {
    g.drawImage(bmp, 0, 0, W, H);
  }
}

/* -------------------------------------------------------------- ZIP ------- */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(u8) {
  let c = 0xffffffff;
  for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Minimal store-only ZIP writer (JPEG/PNG/WebP are already compressed). */
export function buildZip(entries) {
  const enc = new TextEncoder();
  const parts = [];
  const central = [];
  let offset = 0;
  const now = new Date();
  const dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xffff;
  const dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xffff;
  for (const e of entries) {
    const name = enc.encode(e.name);
    const crc = crc32(e.data);
    const size = e.data.length;
    const local = new Uint8Array(30 + name.length);
    const dv = new DataView(local.buffer);
    dv.setUint32(0, 0x04034b50, true);
    dv.setUint16(4, 20, true);
    dv.setUint16(6, 0x0800, true);
    dv.setUint16(8, 0, true);
    dv.setUint16(10, dosTime, true);
    dv.setUint16(12, dosDate, true);
    dv.setUint32(14, crc, true);
    dv.setUint32(18, size, true);
    dv.setUint32(22, size, true);
    dv.setUint16(26, name.length, true);
    dv.setUint16(28, 0, true);
    local.set(name, 30);
    parts.push(local, e.data);

    const cd = new Uint8Array(46 + name.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, name.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cd.set(name, 46);
    central.push(cd);
    offset += local.length + size;
  }
  const centralSize = central.reduce((s, c) => s + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end], { type: "application/zip" });
}

/* ------------------------------------------------------------ settings ---- */

function loadSettings() {
  const s = { ...DEFAULT_SETTINGS };
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null");
    if (raw && typeof raw === "object") {
      if (["fit", "fill", "pad"].includes(raw.mode)) s.mode = raw.mode;
      if (Number.isFinite(raw.width)) s.width = clamp(Math.round(raw.width), 1, 10000);
      if (Number.isFinite(raw.height)) s.height = clamp(Math.round(raw.height), 1, 10000);
      if (["original", "jpeg", "png", "webp"].includes(raw.format)) s.format = raw.format;
      if (Number.isFinite(raw.quality)) s.quality = clamp(Math.round(raw.quality), 10, 100);
      if (typeof raw.noUpscale === "boolean") s.noUpscale = raw.noUpscale;
      if (Number.isFinite(raw.targetKb)) s.targetKb = clamp(Math.round(raw.targetKb), 0, 100000);
      if (["dims", "custom"].includes(raw.naming)) s.naming = raw.naming;
      if (typeof raw.suffix === "string") s.suffix = raw.suffix.slice(0, 40);
    }
  } catch (err) {}
  return s;
}

function persistSettings(s) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch (err) {}
}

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

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Encoding failed for " + type))), type, quality);
  });
}

function triggerDownload(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function nextFrame() {
  return new Promise((r) => requestAnimationFrame(() => r()));
}

/* -------------------------------------------------------------- engine ---- */

export function createEngine() {
  const listeners = new Set();
  const state = {
    items: [],
    settings: loadSettings(),
    customPresets: loadCustomPresets(),
    resizing: false,
    samplesBusy: false,
    progress: { index: 0, total: 0, activeId: null },
    status: { text: "", tone: "" },
    view: { selectedId: null, filter: "all", sort: "added", compare: false, zoom: "fit" },
    aspectLock: false,
    lockedRatio: 1,
  };
  let seq = 0;
  let engine = null;

  try {
    state.aspectLock = localStorage.getItem(LOCK_KEY) === "1";
  } catch (err) {}
  if (state.aspectLock) state.lockedRatio = state.settings.width / state.settings.height;

  const nextId = () => `i${++seq}`;
  const emit = (reason, detail) => {
    for (const fn of listeners) {
      try {
        fn(reason, detail || {});
      } catch (err) {
        console.error("[ByteSize] listener error", err);
      }
    }
  };

  function signature() {
    const s = state.settings;
    return [s.mode, s.width, s.height, s.format, s.quality, s.noUpscale ? 1 : 0, s.targetKb || 0, s.naming, s.suffix].join("|");
  }

  function notice(text, tone = "ok") {
    if (engine && typeof engine.onNotice === "function") engine.onNotice(text, tone);
  }

  function setStatus(text, tone = "") {
    state.status = { text: text || "", tone: tone || "" };
    emit("status");
  }

  /* ----- settings ----- */

  function setSetting(key, value) {
    const s = state.settings;
    switch (key) {
      case "width":
      case "height": {
        let v = Math.round(Number(value));
        if (!Number.isFinite(v) || v < 1) return;
        v = clamp(v, 1, 10000);
        if (state.aspectLock) {
          const other = key === "width" ? "height" : "width";
          const ratio = state.lockedRatio || 1;
          const ov = key === "width" ? Math.round(v / ratio) : Math.round(v * ratio);
          s[key] = v;
          s[other] = clamp(ov, 1, 10000);
        } else {
          s[key] = v;
        }
        break;
      }
      case "quality": {
        let v = Math.round(Number(value));
        if (!Number.isFinite(v)) return;
        s.quality = clamp(v, 10, 100);
        break;
      }
      case "mode":
        if (["fit", "fill", "pad"].includes(value)) s.mode = value;
        break;
      case "format":
        if (["original", "jpeg", "png", "webp"].includes(value)) s.format = value;
        break;
      case "noUpscale":
        s.noUpscale = !!value;
        break;
      case "targetKb": {
        let v = Math.round(Number(value));
        if (!Number.isFinite(v)) v = 0;
        s.targetKb = clamp(v, 0, 100000);
        break;
      }
      case "naming":
        if (value === "dims" || value === "custom") s.naming = value;
        break;
      case "suffix":
        s.suffix = String(value ?? "").replace(/[\\/:*?"<>|]/g, "").slice(0, 40);
        break;
      default:
        return;
    }
    persistSettings(s);
    emit("settings", { key });
  }

  function toggleLock() {
    state.aspectLock = !state.aspectLock;
    if (state.aspectLock) state.lockedRatio = state.settings.width / state.settings.height;
    try {
      localStorage.setItem(LOCK_KEY, state.aspectLock ? "1" : "0");
    } catch (err) {}
    emit("lock");
  }

  function resetSettings() {
    state.settings = { ...DEFAULT_SETTINGS };
    persistSettings(state.settings);
    emit("settings", { reset: true });
    emit("lock");
  }

  function applyPreset(preset) {
    const s = state.settings;
    const patch = { width: clamp(preset.w, 1, 10000), height: clamp(preset.h, 1, 10000) };
    Object.assign(s, patch);
    persistSettings(s);
    emit("settings", { preset: preset.id });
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
    const all = [...PRESETS, ...state.customPresets];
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
    emit("presets", { added: preset });
    return { ok: true, preset };
  }

  function removeCustomPreset(id) {
    const idx = state.customPresets.findIndex((p) => p.id === id);
    if (idx < 0) return false;
    const [preset] = state.customPresets.splice(idx, 1);
    persistCustomPresets(state.customPresets);
    emit("presets", { removed: preset });
    return true;
  }

  function setView(patch) {
    Object.assign(state.view, patch);
    emit("view", patch);
  }

  function isStale(item) {
    return item.status === "done" && !!item.outSig && item.outSig !== signature();
  }

  /* ----- preview / stage ----- */

  function previewURL(item) {
    if (!item || !item.pvBitmap) return null;
    const s = state.settings;
    const est = estimateDims(item, s);
    const fmt = outputFormatFor(item, s);
    const key = `${signature()}|${item.rev}|${est.w}x${est.h}|${fmt}`;
    if (item._pv && item._pv.key === key) return item._pv.url;
    const k = Math.min(1, 960 / Math.max(est.w, est.h));
    const W = Math.max(1, Math.round(est.w * k));
    const H = Math.max(1, Math.round(est.h * k));
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");
    paintOutput(g, W, H, item.pvBitmap, item.width, item.height, s, fmt);
    const alpha = fmt !== "jpeg" && s.mode === "pad";
    const url = c.toDataURL(alpha ? "image/png" : "image/jpeg", 0.9);
    c.width = c.height = 0;
    item._pv = { key, url };
    return url;
  }

  /* ----- adding items ----- */

  async function attachDerived(item, bmp) {
    try {
      const w = bmp.width;
      const h = bmp.height;
      const alphaCapable = ["png", "webp", "gif"].includes(item.ext);
      const maxDim = alphaCapable ? 640 : 960;
      const k = Math.min(1, maxDim / Math.max(w, h));
      const tw = Math.max(1, Math.round(w * k));
      const th = Math.max(1, Math.round(h * k));
      const c = document.createElement("canvas");
      c.width = tw;
      c.height = th;
      const g = c.getContext("2d");
      g.imageSmoothingQuality = "high";
      if (!alphaCapable) {
        g.fillStyle = "#ffffff";
        g.fillRect(0, 0, tw, th);
      }
      g.drawImage(bmp, 0, 0, tw, th);
      bmp.close();
      item.pvBitmap = await createImageBitmap(c);
      item.thumb = c.toDataURL(alphaCapable ? "image/png" : "image/jpeg", 0.86);
      c.width = c.height = 0;
      item.rev++;
    } catch (err) {
      try {
        bmp.close();
      } catch (e) {}
    }
  }

  async function ingestFile(file, keys, opts = {}) {
    const ext = extOf(file.name);
    if (!isImageFile(file, ext)) return { skip: true };
    const key = opts.key || `${file.name}|${file.size}|${file.lastModified}`;
    if (keys.has(key)) return { skip: true };
    keys.add(key);

    const item = {
      id: nextId(),
      key,
      name: opts.name || file.name || `pasted-image.${ext || "png"}`,
      file,
      width: 0,
      height: 0,
      bytes: file.size,
      ext: ext || "png",
      status: "queued",
      error: null,
      out: null,
      outSig: null,
      pvBitmap: null,
      thumb: "",
      rev: 0,
      _pv: null,
      sample: !!opts.sample,
      born: performance.now(),
    };

    let bmp;
    try {
      bmp = await createImageBitmap(file);
      if (bmp.width * bmp.height > MAX_PIXELS) {
        bmp.close();
        throw new Error("Image is over the 60 MP safety limit");
      }
      item.width = bmp.width;
      item.height = bmp.height;
    } catch (err) {
      item.error = err && err.name === "InvalidStateError" ? "Not a readable image" : String((err && err.message) || err);
      item.status = "error";
      state.items.push(item);
      emit("items", { id: item.id });
      return { failed: true, item };
    }

    state.items.push(item);
    if (!state.view.selectedId) state.view.selectedId = item.id;
    emit("items", { id: item.id });
    attachDerived(item, bmp)
      .catch(() => {})
      .finally(() => {
        if (state.items.includes(item)) emit("thumb", { id: item.id });
      });
    return { added: true, item };
  }

  async function addFiles(fileList, opts = {}) {
    const files = Array.from(fileList || []);
    if (!files.length) return { added: 0, skipped: 0, failed: 0 };
    const keys = new Set(state.items.map((it) => it.key));
    let added = 0;
    let skipped = 0;
    let failed = 0;
    if (!opts.quiet) setStatus(`Reading ${files.length} file${files.length === 1 ? "" : "s"}…`, "busy");
    for (const file of files) {
      const res = await ingestFile(file, keys, opts);
      if (res.skip) skipped++;
      else if (res.failed) failed++;
      else added++;
    }
    if (!opts.quiet) {
      if (added) {
        const bits = [`Added ${added} image${added === 1 ? "" : "s"}`];
        if (skipped) bits.push(`${skipped} duplicate${skipped === 1 ? "" : "s"} skipped`);
        if (failed) bits.push(`${failed} unreadable`);
        setStatus(bits.join(" · "), failed ? "err" : "ok");
        notice(bits.join(" · "), "ok");
      } else if (failed) {
        setStatus(`${failed} file${failed === 1 ? "" : "s"} could not be read as images`, "err");
        notice("Those files could not be read as images", "err");
      } else if (skipped) {
        setStatus("Those images are already in the queue", "info");
      } else {
        setStatus("Nothing image-shaped was found", "err");
      }
    }
    emit("items", { batch: true });
    return { added, skipped, failed };
  }

  async function addSamples() {
    if (state.samplesBusy) return;
    state.samplesBusy = true;
    emit("state");
    const keys = new Set(state.items.map((it) => it.key));
    let added = 0;
    for (let i = 0; i < SAMPLES.length; i++) {
      const spec = SAMPLES[i];
      const key = `sample:${spec.name}`;
      if (keys.has(key)) continue;
      setStatus(`Preparing sample photos… ${i + 1} of ${SAMPLES.length}`, "busy");
      await nextFrame();
      try {
        const file = await generateSample(spec, i);
        const res = await ingestFile(file, keys, { key, name: spec.name, sample: true, quiet: true });
        if (res.added) added++;
      } catch (err) {
        console.error("[ByteSize] sample failed", spec.name, err);
      }
    }
    state.samplesBusy = false;
    emit("state");
    emit("items", { batch: true });
    if (added) setStatus(`Added ${added} sample photo${added === 1 ? "" : "s"}`, "ok");
    else setStatus("Sample photos are already in the queue", "info");
  }

  function disposeItem(item) {
    if (item.out && item.out.url) {
      try {
        URL.revokeObjectURL(item.out.url);
      } catch (err) {}
    }
    if (item.pvBitmap) {
      try {
        item.pvBitmap.close();
      } catch (err) {}
    }
    item.pvBitmap = null;
  }

  function fixSelection() {
    const sel = state.view.selectedId;
    if (sel && state.items.some((it) => it.id === sel)) return;
    const next = state.items.find((it) => !it.error) || state.items[0] || null;
    state.view.selectedId = next ? next.id : null;
  }

  function remove(id) {
    const idx = state.items.findIndex((it) => it.id === id);
    if (idx < 0) return;
    const [item] = state.items.splice(idx, 1);
    disposeItem(item);
    fixSelection();
    emit("items", { removed: id });
  }

  function removeFinished() {
    let removed = 0;
    const keep = [];
    for (const it of state.items) {
      if (it.status === "done" || it.status === "error") {
        disposeItem(it);
        removed++;
      } else keep.push(it);
    }
    state.items = keep;
    fixSelection();
    if (removed) {
      emit("items", { batch: true });
      setStatus(`Removed ${removed} finished image${removed === 1 ? "" : "s"}`, "ok");
    }
  }

  function clear() {
    if (state.resizing) return;
    for (const it of state.items) disposeItem(it);
    state.items = [];
    state.view.selectedId = null;
    state.progress = { index: 0, total: 0, activeId: null };
    setStatus("Queue cleared", "info");
    emit("items", { batch: true });
  }

  /* ----- resizing ----- */

  function outputName(item, est, fmt, used) {
    const s = state.settings;
    const stem = item.name.replace(/\.[^.]+$/, "") || "image";
    const ext = extForFormat(fmt);
    const suffix = s.naming === "dims" ? `-${est.w}x${est.h}` : s.suffix || "";
    let name = `${stem}${suffix}.${ext}`;
    let n = 2;
    while (used.has(name.toLowerCase())) {
      name = `${stem}${suffix} (${n}).${ext}`;
      n++;
    }
    used.add(name.toLowerCase());
    return name;
  }

  async function resizeOne(item, s, used) {
    const est = estimateDims(item, s);
    const fmt = outputFormatFor(item, s);
    if (est.w * est.h > MAX_OUTPUT_PIXELS) {
      throw new Error(`Output ${est.w}×${est.h} is over the 40 MP browser limit`);
    }
    const bmp = await createImageBitmap(item.file);
    let canvas;
    try {
      canvas = document.createElement("canvas");
      canvas.width = est.w;
      canvas.height = est.h;
      const g = canvas.getContext("2d");
      paintOutput(g, est.w, est.h, bmp, item.width, item.height, s, fmt);
    } finally {
      bmp.close();
    }
    const mime = mimeForFormat(fmt);
    const prefQ = clamp(s.quality, 10, 100) / 100;
    let blob;
    let usedQuality = Math.round(prefQ * 100);
    try {
      if (s.targetKb > 0 && (fmt === "jpeg" || fmt === "webp")) {
        const limit = s.targetKb * 1024;
        const first = await canvasToBlob(canvas, mime, prefQ);
        if (first.size <= limit) {
          blob = first;
        } else {
          let lo = 0.05;
          let hi = prefQ;
          let best = null;
          let bestQ = lo;
          for (let i = 0; i < 7; i++) {
            const mid = (lo + hi) / 2;
            const test = await canvasToBlob(canvas, mime, mid);
            if (test.size <= limit) {
              best = test;
              bestQ = mid;
              lo = mid;
            } else {
              hi = mid;
            }
          }
          if (!best) {
            best = await canvasToBlob(canvas, mime, 0.05);
            bestQ = 0.05;
          }
          blob = best;
          usedQuality = Math.round(bestQ * 100);
        }
      } else {
        blob = await canvasToBlob(canvas, mime, prefQ);
      }
    } finally {
      canvas.width = canvas.height = 0;
    }
    if (!blob) throw new Error("The browser could not encode this image");
    const name = outputName(item, est, fmt, used);
    const url = URL.createObjectURL(blob);
    return { blob, url, name, width: est.w, height: est.h, bytes: blob.size, format: fmt, quality: usedQuality };
  }

  async function resizeAll() {
    if (state.resizing) return;
    const targets = state.items.filter((it) => !it.error);
    if (!targets.length) {
      notice("Add some images first", "info");
      return;
    }
    const s = { ...state.settings };
    const sig = signature();
    state.resizing = true;
    state.progress = { index: 0, total: targets.length, activeId: null };
    for (const it of targets) it.status = "working";
    setStatus(`Resizing 0 of ${targets.length}…`, "busy");
    emit("resizing");
    emit("item", { batch: true });

    const used = new Set();
    let ok = 0;
    let fail = 0;
    for (let i = 0; i < targets.length; i++) {
      const it = targets[i];
      if (!state.items.includes(it)) continue;
      state.progress.index = i;
      state.progress.activeId = it.id;
      setStatus(`Resizing ${i + 1} of ${targets.length} — ${it.name}`, "busy");
      emit("progress", { id: it.id });
      await nextFrame();
      try {
        const res = await resizeOne(it, s, used);
        if (!state.items.includes(it)) {
          URL.revokeObjectURL(res.url);
          continue;
        }
        if (it.out && it.out.url) {
          try {
            URL.revokeObjectURL(it.out.url);
          } catch (err) {}
        }
        it.out = res;
        it.outSig = sig;
        it.error = null;
        it.status = "done";
        ok++;
      } catch (err) {
        it.status = "error";
        it.error = String((err && err.message) || err);
        fail++;
      }
      state.progress.index = i + 1;
      emit("item", { id: it.id });
    }
    state.resizing = false;
    state.progress = { index: 0, total: 0, activeId: null };
    if (fail) setStatus(`Resized ${ok} image${ok === 1 ? "" : "s"}, ${fail} failed`, "err");
    else setStatus(`Resized ${ok} image${ok === 1 ? "" : "s"}`, "ok");
    emit("resizing");
    emit("done", { ok, fail });
    if (ok) notice(`Resized ${ok} image${ok === 1 ? "" : "s"}${fail ? ` · ${fail} failed` : ""}`, fail ? "err" : "ok");
  }

  /* ----- exporting ----- */

  function freshItems() {
    return state.items.filter((it) => it.status === "done" && it.out && !isStale(it));
  }

  function download(id) {
    const it = state.items.find((x) => x.id === id);
    if (!it || !it.out) return;
    triggerDownload(it.out.blob, it.out.name);
  }

  function downloadAllZip() {
    const list = freshItems();
    if (!list.length) {
      notice("Resize a few images first — then download them all as a ZIP", "info");
      return;
    }
    zipFrom(list, `bytesize-${state.settings.width}x${state.settings.height}.zip`);
  }

  async function zipFrom(list, filename) {
    try {
      const entries = [];
      for (const it of list) {
        entries.push({ name: it.out.name, data: new Uint8Array(await it.out.blob.arrayBuffer()) });
      }
      const zip = buildZip(entries);
      triggerDownload(zip, filename);
      notice(`Zipped ${entries.length} image${entries.length === 1 ? "" : "s"} → ${filename}`, "ok");
    } catch (err) {
      notice("Could not build the ZIP: " + ((err && err.message) || err), "err");
    }
  }

  async function exportToFolder() {
    const list = freshItems();
    if (!list.length) {
      notice("Resize a few images first — then save them to a folder", "info");
      return;
    }
    if (typeof window.showDirectoryPicker !== "function") {
      notice("Folder export needs Chrome or Edge — use Download ZIP instead", "info");
      return;
    }
    try {
      const dir = await window.showDirectoryPicker({ mode: "readwrite" });
      let n = 0;
      for (const it of list) {
        const handle = await dir.getFileHandle(it.out.name, { create: true });
        const w = await handle.createWritable();
        await w.write(it.out.blob);
        await w.close();
        n++;
      }
      notice(`Saved ${n} image${n === 1 ? "" : "s"} to “${dir.name}”`, "ok");
    } catch (err) {
      if (!err || err.name !== "AbortError") notice("Could not write to that folder", "err");
    }
  }

  function visibleItems() {
    const { filter, sort } = state.view;
    let list = state.items.slice();
    if (filter === "queued") list = list.filter((it) => it.status === "queued" || it.status === "working");
    else if (filter === "done") list = list.filter((it) => it.status === "done");
    else if (filter === "error") list = list.filter((it) => it.status === "error");
    if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === "largest") list.sort((a, b) => b.bytes - a.bytes);
    else if (sort === "smallest") list.sort((a, b) => a.bytes - b.bytes);
    return list;
  }

  function selectedItem() {
    return state.items.find((it) => it.id === state.view.selectedId) || null;
  }

  engine = {
    state,
    onNotice: null,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    signature,
    setSetting,
    toggleLock,
    resetSettings,
    applyPreset,
    addCustomPreset,
    removeCustomPreset,
    setView,
    isStale,
    previewURL,
    estimate: (item) => estimateDims(item, state.settings),
    formatFor: (item) => outputFormatFor(item, state.settings),
    selectedItem,
    visibleItems,
    addFiles,
    addSamples,
    remove,
    removeFinished,
    clear,
    resizeAll,
    download,
    downloadAllZip,
    exportToFolder,
    freshItems,
    selectedCounts() {
      let done = 0;
      let working = 0;
      let queued = 0;
      let failed = 0;
      for (const it of state.items) {
        if (it.status === "done") done++;
        else if (it.status === "working") working++;
        else if (it.status === "error") failed++;
        else queued++;
      }
      return { done, working, queued, failed };
    },
  };
  return engine;
}
