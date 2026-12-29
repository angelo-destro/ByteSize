/* 10 · Zen Minimal — white space, a centred preview, a quiet rail, one dock
   and a slide-over "More options" drawer for everything else. */

import { mount } from "../shared/ui.js";

export const config = {
  id: "zen-minimal",
  theme: "light",

  template(h) {
    return `
      <header class="top">
        <div class="brand">
          ${h.logo(26)}
          <span class="brand-name">ByteSize</span>
        </div>

        <button type="button" class="sum-pill" data-action="openDrawer" title="Open more options (M)">
          <span class="sum-ico">${h.icon("sliders-horizontal", 13)}</span>
          <span class="sum-txt">
            <b data-count="dimsInline">1200 × 1200</b>
            <i aria-hidden="true">·</i>
            <span data-count="modeLabel">Fit image</span>
            <i aria-hidden="true">·</i>
            <span data-count="formatLabel">Original format</span>
          </span>
          <span class="sum-cv">${h.icon("chev-down", 14)}</span>
        </button>

        <div class="top-acts">
          <button type="button" class="txt-btn" data-action="add" title="Add photos (Ctrl+O)">${h.icon("plus", 15)}<span>Add photos</span></button>
          <button type="button" class="txt-btn" data-action="samples" title="Try sample photos">${h.icon("sparkles", 14)}<span>Try samples</span></button>
          <button type="button" class="round-btn" data-action="help" title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts">${h.icon("keyboard", 16)}</button>
          <span class="top-div" aria-hidden="true"></span>
          <span class="top-win">${h.win()}</span>
        </div>
        <div class="top-progress" aria-hidden="true"><span data-progress-bar></span></div>
      </header>

      <main class="zen-main">
        <div class="stage-top">
          <div class="stage-file">
            <b data-count="selName">No photo yet</b>
            <span data-count="selFlowShort">Add a photo or try the samples</span>
          </div>
          <div class="stage-tools">
            <button type="button" class="tbtn" data-action="compare" title="Before / after split (C)">${h.icon("columns-2", 14)}<span>Compare</span></button>
            <div class="zoom-pill" role="group" aria-label="Preview zoom">
              <button type="button" data-zoom="fit" class="is-active">Fit</button>
              <button type="button" data-zoom="100">100%</button>
            </div>
            <button type="button" class="tbtn save" data-action="downloadSelected" title="Download this result">${h.icon("download", 14)}<span>Save</span></button>
          </div>
        </div>

        <div class="stage-slot" data-slot="stage"></div>

        <div class="rail-wrap">
          <div class="rail-meta">
            <span><b data-count="fresh">0</b> of <span data-count="fAll">0</span> resized</span>
            <span class="rail-dot" aria-hidden="true">·</span>
            <span class="rail-hint">Click a photo to preview</span>
          </div>
          <ul class="ql rail" data-slot="queue"></ul>
        </div>

        <div class="dock" role="toolbar" aria-label="Main actions">
          <button type="button" class="dock-opt" data-action="openDrawer" title="More options (M)">
            ${h.icon("sliders-horizontal", 15)}<span>Options</span>
          </button>
          <span class="dock-div" aria-hidden="true"></span>
          <button type="button" class="dock-ico" data-action="zip" title="Download all results as a ZIP" aria-label="Download ZIP">${h.icon("archive", 16)}</button>
          <button type="button" class="dock-ico" data-action="exportFolder" title="Save results to a folder" aria-label="Save results to a folder">${h.icon("folder-down", 16)}</button>
          <span class="dock-div" aria-hidden="true"></span>
          <button type="button" class="dock-cta" data-action="resize" title="Resize everything (Ctrl+Enter)">
            ${h.icon("zap", 16, "zap-on")}${h.icon("loader", 16, "spin zap-busy")}
            <span data-count="actionLabel">Resize all</span>
            ${h.kbd("Ctrl ↵")}
          </button>
        </div>

        <div class="dock-below" aria-hidden="true">Everything else lives in <button type="button" tabindex="-1" data-action="openDrawer">More options</button></div>
      </main>

      <div class="drawer-veil" data-action="closeDrawer" aria-hidden="true"></div>
      <aside class="drawer" aria-label="More options" aria-hidden="true">
        <div class="drawer-head">
          <div class="d-titles">
            <span class="d-kicker">The quiet panel</span>
            <h2>More options</h2>
          </div>
          <div class="d-head-acts">
            <button type="button" class="d-round" data-action="reset" title="Reset settings to defaults" aria-label="Reset settings to defaults">${h.icon("rotate-ccw", 15)}</button>
            <button type="button" class="d-round d-close" data-action="closeDrawer" title="Close (Esc)" aria-label="Close options">${h.icon("x", 16)}</button>
          </div>
        </div>

        <div class="drawer-scroll">
          <section class="dsec">
            <div class="dsec-head"><h3>Size &amp; frame</h3><span class="dsec-meta" data-count="lockState">Unlocked</span></div>
            <div class="dims">
              <div class="inp"><span class="dimtag">W</span><input type="number" data-bind="width" min="1" max="10000" inputmode="numeric" aria-label="Width in pixels" /></div>
              <span class="dimx">×</span>
              <div class="inp"><span class="dimtag">H</span><input type="number" data-bind="height" min="1" max="10000" inputmode="numeric" aria-label="Height in pixels" /></div>
              <button type="button" class="lock-btn" data-action="lock" title="Lock aspect ratio" aria-label="Lock aspect ratio">${h.icon("lock", 15)}</button>
            </div>
            ${h.modeSeg({ icons: true, short: true })}
            <label class="sw-row">
              <span class="sw-txt"><b>Never enlarge</b><span>Keep small photos at their original size</span></span>
              <input class="sw" type="checkbox" data-bind="noUpscale" aria-label="Never enlarge" />
            </label>
          </section>

          <section class="dsec">
            <div class="dsec-head"><h3>Presets</h3><span class="dsec-meta" data-count="presetLabel">Custom size</span></div>
            <div class="pgroup">
              <div class="pgroup-k">Social</div>
              ${h.presetChips({ ids: ["ig-post", "ig-story", "yt-thumb", "x-header", "li-banner", "pin"] })}
            </div>
            <div class="pgroup">
              <div class="pgroup-k">Web</div>
              ${h.presetChips({ ids: ["og", "hero", "fhd", "product"] })}
            </div>
            <div class="pgroup">
              <div class="pgroup-k">App</div>
              ${h.presetChips({ ids: ["appicon", "thumb"] })}
            </div>
          </section>

          <section class="dsec">
            <div class="dsec-head"><h3>Format &amp; quality</h3><span class="dsec-meta" data-count="formatLabel">Original format</span></div>
            ${h.formatChips()}
            <div class="fld" data-when="quality">
              <div class="fld-head"><span class="mini-lbl">Quality</span><span class="qval" data-count="quality">85%</span></div>
              <input class="range" type="range" min="10" max="100" step="1" data-bind="quality" aria-label="Quality" />
            </div>
            <div class="target-box">
              <label class="sw-row">
                <span class="sw-txt"><b>Target file size</b><span>Auto-tune quality to fit a limit</span></span>
                <input class="sw" type="checkbox" data-bind="targetOn" aria-label="Target file size" />
              </label>
              <div class="inp kb-inp">
                <input type="number" data-bind="targetKb" min="5" max="100000" step="10" aria-label="Target size in kilobytes" />
                <span class="sfx">KB max</span>
              </div>
              <p class="note" data-when="target-note">PNG is lossless — target size only applies to JPEG and WebP.</p>
            </div>
          </section>

          <section class="dsec">
            <div class="dsec-head"><h3>File naming</h3><span class="dsec-meta">Output</span></div>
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
            <p class="naming-example">${h.icon("file-image", 13)}<span data-count="selOutName">—</span></p>
          </section>

          <section class="dsec">
            <div class="dsec-head"><h3>This batch</h3><span class="dsec-meta"><span data-count="fresh">0</span>/<span data-count="fAll">0</span> resized</span></div>
            <div class="batch-stats">
              <div class="bstat"><span>Before</span><b data-count="before">—</b></div>
              <div class="bstat"><span>After</span><b data-count="after">—</b></div>
              <div class="bstat bstat-hi" data-saved-tile><span data-count="savedLabel">Saved</span><b data-count="savedPctSigned">—</b></div>
            </div>
            <div class="q-actions">
              <button type="button" data-action="addFolder">${h.icon("folder-open", 14)}<span>Add folder</span></button>
              <button type="button" data-action="clearDone">${h.icon("trash", 13)}<span>Clear finished</span></button>
              <button type="button" class="danger" data-action="clear">${h.icon("x", 13)}<span>Clear all</span></button>
            </div>
          </section>
        </div>

        <div class="drawer-foot">
          <button type="button" class="drawer-cta" data-action="resize" title="Resize everything (Ctrl+Enter)">
            ${h.icon("zap", 16, "zap-on")}${h.icon("loader", 16, "spin zap-busy")}
            <span data-count="actionLabel">Resize all</span>
            <span class="drawer-cta-key" data-count="formatDetail">Original</span>
          </button>
          <p class="drawer-note">Changes apply live · Esc closes the drawer</p>
        </div>
      </aside>

      ${h.hiddenInputs()}
    `;
  },

  hooks: {
    onAction(action, el, ctx) {
      if (action === "openDrawer") {
        ctx.root.classList.add("is-drawer");
        ctx.root.querySelector(".drawer")?.setAttribute("aria-hidden", "false");
      } else if (action === "closeDrawer") {
        ctx.root.classList.remove("is-drawer");
        ctx.root.querySelector(".drawer")?.setAttribute("aria-hidden", "true");
      }
    },

    onEscape(ctx) {
      if (ctx.root.classList.contains("is-drawer")) {
        ctx.root.classList.remove("is-drawer");
        ctx.root.querySelector(".drawer")?.setAttribute("aria-hidden", "true");
        return true;
      }
      return false;
    },

    onKey(e, ctx) {
      const k = e.key.toLowerCase();
      if (k === "m") {
        ctx.root.classList.toggle("is-drawer");
        const open = ctx.root.classList.contains("is-drawer");
        ctx.root.querySelector(".drawer")?.setAttribute("aria-hidden", String(!open));
        ctx.root.querySelector(".dock-opt")?.focus({ preventScroll: true });
        return true;
      }
      if (k === "c") {
        ctx.engine.setView({ compare: !ctx.state.view.compare });
        return true;
      }
      return false;
    },
  },
};

mount(document.getElementById("app"), config);
