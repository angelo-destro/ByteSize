/* 03 · Command Deck — graphite keyboard-first console with custom presets and a ⌘K command palette. */

import { mount } from "../shared/ui.js";
import { icon, PRESETS, FORMATS, MODES } from "../shared/icons.js";

const MODE_ICON = { fit: "fit", fill: "crop", pad: "frame" };

const PALETTE_HTML = `
  <div class="deck-palette" id="deck-palette" hidden>
    <div class="dp-backdrop" data-pal-close></div>
    <div class="dp-card" role="dialog" aria-modal="true" aria-label="Command palette">
      <div class="dp-search">
        <span class="dp-search-ic">${icon("search", 17)}</span>
        <input id="dp-input" type="text" placeholder="Type a command, preset or format…" autocomplete="off" spellcheck="false" aria-label="Search commands" />
        <kbd class="kbd">esc</kbd>
      </div>
      <div class="dp-list" id="dp-list" role="listbox" aria-label="Commands"></div>
      <div class="dp-foot">
        <span><kbd class="kbd">↑</kbd><kbd class="kbd">↓</kbd> navigate</span>
        <span><kbd class="kbd">↵</kbd> run</span>
        <span><kbd class="kbd">esc</kbd> close</span>
        <span class="dp-brand">ByteSize / Command</span>
      </div>
    </div>
  </div>`;

const PRESET_MODAL_HTML = `
  <div class="deck-preset-modal" id="deck-preset-modal" hidden>
    <div class="pm-backdrop" data-pm-close></div>
    <div class="pm-card" role="dialog" aria-modal="true" aria-labelledby="pm-title">
      <div class="pm-head">
        <span class="pm-ic">${icon("hash", 18)}</span>
        <div class="pm-titles">
          <b id="pm-title">New preset</b>
          <span>Add a reusable canvas size to the dropdown.</span>
        </div>
        <button type="button" class="pm-x" data-pm-close aria-label="Close">${icon("x", 17)}</button>
      </div>
      <form class="pm-form" id="pm-form" novalidate>
        <label class="pm-field">
          <span class="pm-lbl">Preset name</span>
          <span class="pm-inp"><input id="pm-name" type="text" maxlength="32" placeholder="e.g. Blog cover" autocomplete="off" spellcheck="false" /></span>
        </label>
        <div class="pm-dims">
          <label class="pm-field">
            <span class="pm-lbl">Width</span>
            <span class="pm-inp"><span class="pm-tag">W</span><input id="pm-w" type="number" min="1" max="10000" inputmode="numeric" /></span>
          </label>
          <span class="pm-times" aria-hidden="true">×</span>
          <label class="pm-field">
            <span class="pm-lbl">Height</span>
            <span class="pm-inp"><span class="pm-tag">H</span><input id="pm-h" type="number" min="1" max="10000" inputmode="numeric" /></span>
          </label>
        </div>
        <p class="pm-error" id="pm-error" role="alert" hidden></p>
        <div class="pm-foot">
          <span class="pm-hint">Kept in this browser.</span>
          <div class="pm-actions">
            <button type="button" class="pm-cancel" data-pm-close>Cancel</button>
            <button type="submit" class="pm-save">${icon("check", 15)}<span>Save preset</span></button>
          </div>
        </div>
      </form>
    </div>
  </div>`;

function buildCommands(ctx) {
  const { engine, state } = ctx;
  const s = state.settings;
  const ready = state.items.filter((it) => it.width > 0).length;
  const list = [
    { group: "Actions", label: "Resize all images", hint: ready ? `${ready} ready` : "queue empty", icon: "zap", kbd: "Ctrl ↵", run: () => engine.resizeAll(), keys: "run start resize batch convert go" },
    { group: "Actions", label: "Add images…", hint: "from disk", icon: "image-plus", kbd: "Ctrl O", run: () => ctx.openPicker(), keys: "open pick browse file upload" },
    { group: "Actions", label: "Add a folder…", icon: "folder-open", run: () => ctx.openFolderPicker(), keys: "open import directory batch" },
    { group: "Actions", label: "Try sample photos", hint: "8 demo images", icon: "sparkles", run: () => engine.addSamples(), keys: "demo example sample load" },
    { group: "Actions", label: "New preset…", hint: "save a custom size", icon: "plus", run: () => ctx.openPresetModal?.(), keys: "preset size custom add new create dimensions" },
    { group: "Actions", label: "Download all as ZIP", hint: state.items.some((it) => it.status === "done") ? "batch archive" : "resize first", icon: "archive", run: () => engine.downloadAllZip(), keys: "save export archive zip" },
    { group: "Actions", label: "Save results to folder…", icon: "folder-down", run: () => engine.exportToFolder(), keys: "export directory write disk" },
    { group: "Actions", label: "Clear queue", icon: "trash", run: () => { if (!state.resizing) engine.clear(); }, keys: "remove reset empty delete all" },
    { group: "Actions", label: "Open keyboard shortcuts", icon: "keyboard", kbd: "?", run: () => ctx.openHelp(), keys: "help keys cheat sheet" },
    { group: "Preview", label: state.view.zoom === "100" ? "Zoom preview to fit" : "Zoom preview to 100%", icon: state.view.zoom === "100" ? "zoom-out" : "zoom-in", run: () => engine.setView({ zoom: state.view.zoom === "100" ? "fit" : "100" }), keys: "zoom actual pixels scale" },
  ];
  for (const m of MODES) {
    list.push({ group: "Mode", label: `Mode: ${m.label}`, hint: m.id === s.mode ? "current" : m.hint, icon: MODE_ICON[m.id], run: () => engine.setSetting("mode", m.id), keys: `mode ${m.id} crop fit pad ${m.short}` });
  }
  for (const f of FORMATS) {
    list.push({ group: "Format", label: `Format: ${f.label}`, hint: f.id === s.format ? "current" : f.hint, icon: "file-image", run: () => engine.setSetting("format", f.id), keys: `format ${f.id} output encode ${f.label}` });
  }
  for (const p of [...PRESETS, ...state.customPresets]) {
    list.push({ group: "Presets", label: `Preset: ${p.label}`, hint: `${p.w}×${p.h}${p.custom ? " · custom" : ""}`, icon: "hash", run: () => engine.applyPreset(p), keys: `preset size ${p.id} ${p.short} ${p.w} ${p.h} ${p.custom ? "custom mine" : p.group}` });
  }
  return list;
}

export const config = {
  id: "command-deck",
  theme: "dark",

  template(h) {
    return `
      <header class="top">
        <div class="brand">
          ${h.logo(23)}
          <span class="brand-name">ByteSize</span>
          <span class="brand-slash">/</span>
          <span class="brand-mod">command deck</span>
        </div>

        <div class="top-acts">
          <button type="button" class="icon-btn top-help" data-action="help" title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts">${h.icon("keyboard", 17)}</button>
          ${h.win()}
        </div>
        <div class="top-progress" aria-hidden="true"><span data-progress-bar></span></div>
      </header>

      <nav class="rail" aria-label="Quick actions">
        <button type="button" class="rail-btn rail-add" data-action="add" data-tip="Add images · Ctrl O" aria-label="Add images">${h.icon("image-plus", 19)}</button>
        <button type="button" class="rail-btn" data-action="addFolder" data-tip="Add a folder" aria-label="Add a folder">${h.icon("folder-open", 19)}</button>
        <button type="button" class="rail-btn" data-action="samples" data-tip="Try sample photos" aria-label="Try sample photos">${h.icon("sparkles", 19)}</button>
        <span class="rail-sep" aria-hidden="true"></span>
        <button type="button" class="rail-btn" data-action="zip" data-tip="Download ZIP" aria-label="Download ZIP">${h.icon("archive", 19)}</button>
        <button type="button" class="rail-btn" data-action="exportFolder" data-tip="Save results to folder" aria-label="Save results to folder">${h.icon("folder-down", 19)}</button>
        <span class="rail-grow" aria-hidden="true"></span>
        <button type="button" class="rail-btn" data-action="help" data-tip="Shortcuts · ?" aria-label="Keyboard shortcuts">${h.icon("help-circle", 19)}</button>
        <button type="button" class="rail-btn" data-action="reset" data-tip="Reset settings" aria-label="Reset settings">${h.icon("rotate-ccw", 19)}</button>
      </nav>

      <main class="main">
        <div class="canvas-head">
          <div class="ch-left">
            <b data-count="selName">No image selected</b>
            <span class="ch-meta"><span data-count="selFlowShort">—</span></span>
          </div>
          <div class="ch-tools">
            <div class="zoom-seg" role="group" aria-label="Preview zoom">
              <button type="button" data-zoom="fit" class="is-active">Fit</button>
              <button type="button" data-zoom="100">100%</button>
            </div>
          </div>
        </div>

        <div class="canvas-slot" data-slot="stage"></div>

        <section class="film" aria-label="Queue filmstrip">
          <div class="film-head">
            <span class="mono-lbl">Queue</span>
            <span class="film-count"><b data-count="fresh">0</b> of <span data-count="fAll">0</span> resized</span>
            <span class="film-hint">Click a frame to preview</span>
            <button type="button" class="film-clear" data-action="clear" title="Remove every image from the queue">${h.icon("trash", 11)}<span>Clear</span></button>
          </div>
          <ul class="ql" data-slot="queue"></ul>
        </section>
      </main>

      <aside class="side">
        <div class="telemetry">
          <div class="tele-head">
            <span class="mono-lbl">Batch telemetry</span>
            <span class="tele-live">live</span>
          </div>
          <div data-slot="stats"></div>
        </div>

        <div class="settings-scroll">
          <section class="sect">
            <div class="sect-head"><span class="mono-lbl">Preset</span><span class="sect-hint" data-count="lockState">Unlocked</span></div>
            <div class="inp sel-inp">
              ${h.presetSelect()}
              <span class="cv">${h.icon("chev-down", 15)}</span>
            </div>
            <div class="preset-acts">
              <button type="button" class="preset-new" data-action="newPreset" title="Create a preset and add it to the dropdown">${h.icon("plus", 13)}<span>New preset</span></button>
              <button type="button" class="preset-del" data-action="deletePreset" title="Delete this custom preset" aria-label="Delete this custom preset" hidden>${h.icon("trash", 13)}</button>
            </div>
            <div class="dims">
              <div class="inp"><span class="dimtag">W</span><input type="number" data-bind="width" min="1" max="10000" inputmode="numeric" aria-label="Width in pixels" /></div>
              <span class="dimx">×</span>
              <div class="inp"><span class="dimtag">H</span><input type="number" data-bind="height" min="1" max="10000" inputmode="numeric" aria-label="Height in pixels" /></div>
              <button type="button" class="lock-btn" data-action="lock" title="Lock aspect ratio" aria-label="Lock aspect ratio">${h.icon("lock", 15)}</button>
            </div>
            ${h.modeSeg({ icons: true, short: true })}
            <label class="sw-row">
              <span class="sw-txt"><b>Never enlarge</b><span>Keep small images at their original size</span></span>
              <input class="sw" type="checkbox" data-bind="noUpscale" aria-label="Never enlarge" />
            </label>
          </section>

          <section class="sect">
            <div class="sect-head"><span class="mono-lbl">Output</span><span class="sect-hint" data-count="formatLabel">Original</span></div>
            ${h.formatChips()}
            <div class="fld" data-when="quality">
              <div class="fld-head"><span class="mini-lbl">Quality</span><span class="qval" data-count="quality">85%</span></div>
              <input class="range" type="range" min="10" max="100" step="1" data-bind="quality" aria-label="Quality" />
            </div>
            <div class="target-box">
              <div class="sw-row">
                <span class="sw-txt"><b>Target file size</b><span>Auto-tune quality to a KB limit</span></span>
                <input class="sw" type="checkbox" data-bind="targetOn" aria-label="Target file size" />
              </div>
              <div class="inp kb-inp">
                <input type="number" data-bind="targetKb" min="5" max="100000" step="10" aria-label="Target size in kilobytes" />
                <span class="sfx">KB max</span>
              </div>
              <p class="note" data-when="target-note">PNG is lossless — target size only applies to JPEG and WebP.</p>
            </div>
          </section>

          <section class="sect">
            <div class="sect-head"><span class="mono-lbl">Naming</span><span class="sect-hint" data-count="selOutName">—</span></div>
            <div class="inp sel-inp">
              <select data-bind="naming" aria-label="File naming">
                <option value="dims">Name + dimensions</option>
                <option value="custom">Name + custom suffix</option>
              </select>
              <span class="cv">${h.icon("chev-down", 15)}</span>
            </div>
            <div class="inp suffix-inp" data-when="custom-suffix">
              <span class="sfx">Suffix</span>
              <input type="text" data-bind="suffix" maxlength="40" placeholder="-web" aria-label="Custom file suffix" />
            </div>
          </section>
        </div>

        <div class="deck-foot">
          <button type="button" class="btn btn-primary deck-resize" data-action="resize" title="Resize everything (Ctrl+Enter)">
            ${h.icon("zap", 16, "zap-on")}${h.icon("loader", 16, "spin zap-busy")}
            <span data-count="actionLabel">Resize all</span>
            <kbd class="kbd">Ctrl ↵</kbd>
          </button>
          <button type="button" class="deck-zip" data-action="zip" title="Download all results as ZIP" aria-label="Download all results as ZIP">${h.icon("archive", 16)}</button>
        </div>
      </aside>

      ${h.hiddenInputs()}
    `;
  },

  hooks: {
    onRender(ctx) {
      const btn = ctx.root.querySelector('[data-action="deletePreset"]');
      if (!btn) return;
      const s = ctx.state.settings;
      const cur = ctx.state.customPresets.find((p) => p.w === s.width && p.h === s.height);
      btn.hidden = !cur;
      if (cur) {
        btn.dataset.presetId = cur.id;
        btn.title = `Delete custom preset “${cur.label}”`;
        btn.setAttribute("aria-label", `Delete custom preset ${cur.label}`);
      } else {
        delete btn.dataset.presetId;
      }
    },

    onMount(ctx) {
      const wrap = document.createElement("div");
      wrap.innerHTML = PALETTE_HTML + PRESET_MODAL_HTML;
      const pal = wrap.querySelector("#deck-palette");
      const modal = wrap.querySelector("#deck-preset-modal");
      document.body.append(pal, modal);
      const input = pal.querySelector("#dp-input");
      const listEl = pal.querySelector("#dp-list");

      let open = false;
      let filtered = [];
      let active = 0;
      let flat = [];
      let closeTimer = 0;

      function renderList() {
        const q = input.value.trim().toLowerCase();
        const all = buildCommands(ctx);
        if (!q) filtered = all;
        else {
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
          filtered = scored.map((x) => x.cmd);
        }
        if (active >= filtered.length) active = Math.max(0, filtered.length - 1);
        if (!filtered.length) {
          listEl.innerHTML = `<div class="dp-empty">${icon("search", 20)}<b>No matches for “${String(input.value).replace(/[<>&"]/g, "")}”</b><span>Try “resize”, “webp”, “instagram” or “zip”.</span></div>`;
          return;
        }
        let html = "";
        let lastGroup = "";
        filtered.forEach((cmd, i) => {
          if (cmd.group !== lastGroup) {
            html += `<div class="dp-group">${cmd.group}</div>`;
            lastGroup = cmd.group;
          }
          html += `<button type="button" class="dp-item${i === active ? " is-active" : ""}" role="option" aria-selected="${i === active}" data-idx="${i}">
            ${icon(cmd.icon, 16)}
            <span class="dp-label">${cmd.label}</span>
            ${cmd.hint ? `<span class="dp-hint">${cmd.hint}</span>` : ""}
            ${cmd.kbd ? `<kbd class="kbd">${cmd.kbd}</kbd>` : ""}
          </button>`;
        });
        listEl.innerHTML = html;
        const act = listEl.querySelector(".dp-item.is-active");
        if (act) act.scrollIntoView({ block: "nearest" });
      }

      function runIndex(i) {
        const cmd = filtered[i];
        if (!cmd) return;
        closePalette();
        setTimeout(() => {
          try {
            cmd.run();
          } catch (err) {
            console.error(err);
          }
        }, 40);
      }

      function move(delta) {
        if (!filtered.length) return;
        active = (active + delta + filtered.length) % filtered.length;
        renderList();
      }

      function openPalette() {
        clearTimeout(closeTimer);
        open = true;
        input.value = "";
        active = 0;
        pal.hidden = false;
        renderList();
        requestAnimationFrame(() => pal.classList.add("in"));
        setTimeout(() => input.focus({ preventScroll: true }), 30);
      }

      function closePalette() {
        if (!open) return;
        open = false;
        pal.classList.remove("in");
        closeTimer = setTimeout(() => {
          pal.hidden = true;
        }, 170);
      }

      input.addEventListener("input", () => {
        active = 0;
        renderList();
      });
      input.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          move(1);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          move(-1);
        } else if (e.key === "Enter") {
          e.preventDefault();
          runIndex(active);
        } else if (e.key === "Escape") {
          e.preventDefault();
          closePalette();
        }
      });
      listEl.addEventListener("click", (e) => {
        const item = e.target instanceof Element ? e.target.closest(".dp-item") : null;
        if (item) runIndex(Number(item.dataset.idx));
      });
      listEl.addEventListener("mousemove", (e) => {
        const item = e.target instanceof Element ? e.target.closest(".dp-item") : null;
        if (!item) return;
        const idx = Number(item.dataset.idx);
        if (idx !== active) {
          active = idx;
          listEl.querySelectorAll(".dp-item").forEach((el) => {
            const on = Number(el.dataset.idx) === active;
            el.classList.toggle("is-active", on);
            el.setAttribute("aria-selected", String(on));
          });
        }
      });
      pal.addEventListener("click", (e) => {
        const t = e.target instanceof Element ? e.target : null;
        if (t && t.closest("[data-pal-close]")) closePalette();
      });
      window.addEventListener("keydown", (e) => {
        if (open && e.key === "Escape") {
          e.preventDefault();
          closePalette();
        }
      });

      ctx.openPalette = openPalette;
      ctx.closePalette = closePalette;

      /* ----- new preset modal ----- */

      const form = modal.querySelector("#pm-form");
      const nameInput = modal.querySelector("#pm-name");
      const wInput = modal.querySelector("#pm-w");
      const hInput = modal.querySelector("#pm-h");
      const errEl = modal.querySelector("#pm-error");
      let modalOpen = false;
      let modalCloseTimer = 0;
      let modalReturnFocus = null;

      function setPresetError(msg, field) {
        errEl.textContent = msg || "";
        errEl.hidden = !msg;
        nameInput.closest(".pm-inp").classList.toggle("is-invalid", !!msg && field === "label");
        wInput.closest(".pm-inp").classList.toggle("is-invalid", !!msg && field === "dims");
        hInput.closest(".pm-inp").classList.toggle("is-invalid", !!msg && field === "dims");
        if (!msg) return;
        if (field === "label") nameInput.focus({ preventScroll: true });
        else if (field === "dims") {
          const target = String(wInput.value).trim() === "" ? wInput : String(hInput.value).trim() === "" ? hInput : wInput;
          target.focus({ preventScroll: true });
        }
      }

      function openPresetModal() {
        clearTimeout(modalCloseTimer);
        modalOpen = true;
        modalReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const s = ctx.state.settings;
        nameInput.value = "";
        wInput.value = String(s.width);
        hInput.value = String(s.height);
        setPresetError("");
        modal.hidden = false;
        requestAnimationFrame(() => modal.classList.add("in"));
        setTimeout(() => {
          if (!modalOpen) return;
          nameInput.focus({ preventScroll: true });
          nameInput.select();
        }, 30);
      }

      function closePresetModal(restoreFocus = true) {
        if (!modalOpen) return;
        modalOpen = false;
        modal.classList.remove("in");
        modalCloseTimer = setTimeout(() => {
          modal.hidden = true;
        }, 180);
        if (restoreFocus) {
          const back = modalReturnFocus && modalReturnFocus.isConnected && modalReturnFocus.offsetParent !== null
            ? modalReturnFocus
            : ctx.root.querySelector('[data-action="newPreset"]');
          if (back) back.focus({ preventScroll: true });
        }
        modalReturnFocus = null;
      }

      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const res = ctx.engine.addCustomPreset({ label: nameInput.value, w: wInput.value, h: hInput.value });
        if (!res.ok) {
          setPresetError(res.error, res.field);
          return;
        }
        closePresetModal(false);
        ctx.engine.applyPreset(res.preset);
        ctx.toast(`Saved preset “${res.preset.label}”`, "ok");
        const sel = ctx.root.querySelector('select[data-bind="presetSelect"]');
        if (sel) sel.focus({ preventScroll: true });
      });

      for (const el of [nameInput, wInput, hInput]) {
        el.addEventListener("input", () => {
          if (!errEl.hidden) setPresetError("");
        });
      }
      modal.addEventListener("click", (e) => {
        const t = e.target instanceof Element ? e.target : null;
        if (t && t.closest("[data-pm-close]")) closePresetModal();
      });

      ctx.openPresetModal = openPresetModal;
      ctx.closePresetModal = closePresetModal;
      ctx.isPresetModalOpen = () => modalOpen;
    },

    onCtrlK(ctx) {
      if (ctx.isPresetModalOpen?.()) return true;
      if (ctx.openPalette) {
        ctx.openPalette();
        return true;
      }
      return false;
    },

    onEscape(ctx) {
      if (ctx.isPresetModalOpen?.()) {
        ctx.closePresetModal?.();
        return true;
      }
      const pal = document.getElementById("deck-palette");
      if (pal && !pal.hidden) {
        ctx.closePalette?.();
        return true;
      }
      return false;
    },

    onAction(action, el, ctx) {
      if (action === "newPreset") ctx.openPresetModal?.();
      else if (action === "deletePreset") {
        const cur = ctx.state.customPresets.find((p) => p.w === ctx.state.settings.width && p.h === ctx.state.settings.height);
        if (cur && ctx.engine.removeCustomPreset(cur.id)) ctx.toast(`Deleted preset “${cur.label}”`, "info");
      }
    },
  },
};

mount(document.getElementById("app"), config);
