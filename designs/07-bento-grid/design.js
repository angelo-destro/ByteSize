/* 07 · Bento Grid — dark modular dashboard with lime-accented tiles. */

import { mount } from "../shared/ui.js";

export const config = {
  id: "bento-grid",
  theme: "dark",

  template(h) {
    return `
      <header class="top">
        <div class="brand">
          ${h.logo(26)}
          <span class="brand-name">ByteSize</span>
          <span class="brand-chip">Bento</span>
        </div>

        <div class="top-mid">
          <button type="button" class="ghost-pill" data-action="add" title="Add images (Ctrl+O)">${h.icon("image-plus", 15)}<span>Add images</span></button>
          <button type="button" class="ghost-pill" data-action="samples" title="Load sample photos">${h.icon("sparkles", 15)}<span>Try samples</span></button>
        </div>

        <div class="top-acts">
          <button type="button" class="icon-btn top-help" data-action="help" title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts">${h.icon("keyboard", 17)}</button>
          <span class="top-sep" aria-hidden="true"></span>
          ${h.win()}
        </div>
        <div class="top-progress" aria-hidden="true"><span data-progress-bar></span></div>
      </header>

      <main class="bento">
        <div class="col col-left">
          <section class="tile t-size">
            <div class="t-head">
              <span class="t-title">Size</span>
              <span class="t-meta" data-count="lockState">Unlocked</span>
            </div>
            <div class="dims">
              <div class="inp"><span class="dimtag">W</span><input type="number" data-bind="width" min="1" max="10000" inputmode="numeric" aria-label="Width in pixels" /></div>
              <span class="dimx">×</span>
              <div class="inp"><span class="dimtag">H</span><input type="number" data-bind="height" min="1" max="10000" inputmode="numeric" aria-label="Height in pixels" /></div>
              <button type="button" class="lock-btn" data-action="lock" title="Lock aspect ratio" aria-label="Lock aspect ratio">${h.icon("lock", 15)}</button>
            </div>
            ${h.modeSeg({ icons: true, short: true })}
            <label class="sw-row">
              <span class="sw-txt"><b>Never enlarge</b><span>Keep small images as they are</span></span>
              <input class="sw" type="checkbox" data-bind="noUpscale" aria-label="Never enlarge" />
            </label>
          </section>

          <section class="tile t-output">
            <div class="t-head">
              <span class="t-title">Output</span>
              <span class="t-meta" data-count="formatLabel">Original format</span>
            </div>
            ${h.formatChips()}
            <div class="fld" data-when="quality">
              <div class="fld-head"><span class="mini-lbl">Quality</span><span class="qval" data-count="quality">85%</span></div>
              <input class="range" type="range" min="10" max="100" step="1" data-bind="quality" aria-label="Quality" />
            </div>
            <div class="target-box">
              <label class="sw-row">
                <span class="sw-txt"><b>Target file size</b><span>Auto-tune quality to a KB limit</span></span>
                <input class="sw" type="checkbox" data-bind="targetOn" aria-label="Target file size" />
              </label>
              <div class="inp kb-inp">
                <input type="number" data-bind="targetKb" min="5" max="100000" step="10" aria-label="Target size in kilobytes" />
                <span class="sfx">KB max</span>
              </div>
              <p class="note" data-when="target-note">PNG is lossless — target size only applies to JPEG and WebP.</p>
            </div>
          </section>

          <section class="tile t-naming">
            <div class="t-head">
              <span class="t-title">Naming</span>
              <span class="t-meta" data-count="selOutName">—</span>
            </div>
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

          <section class="tile t-trust">
            <div class="trust-rings" aria-hidden="true"></div>
            <span class="trust-ico">${h.icon("shield-check", 24)}</span>
            <div class="trust-txt">
              <b>Private by design</b>
              <span>Resizing happens right here in this window. No uploads, no accounts.</span>
            </div>
          </section>
        </div>

        <div class="col col-mid">
          <section class="tile t-preview">
            <div class="sh-row">
              <div class="sh-name">
                <span class="sh-ic">${h.icon("image", 16)}</span>
                <div class="sh-txt">
                  <b data-count="selName">No image selected</b>
                  <span data-count="selFlowShort">—</span>
                </div>
              </div>
              <div class="sh-tools">
                <button type="button" class="tool-pill" data-action="compare" title="Before / after split (C)">${h.icon("columns-2", 14)}<span>Compare</span></button>
                <div class="zoom-seg" role="group" aria-label="Preview zoom">
                  <button type="button" data-zoom="fit" class="is-active">Fit</button>
                  <button type="button" data-zoom="100">100%</button>
                </div>
                <button type="button" class="tool-ico" data-action="downloadSelected" title="Download this result" aria-label="Download this result">${h.icon("download", 16)}</button>
              </div>
            </div>
            <div class="stage-slot" data-slot="stage"></div>
          </section>

          <section class="tile t-queue">
            <div class="q-head">
              <div class="q-title-wrap">
                <span class="t-title">Queue</span>
                <span class="q-count"><b data-count="fresh">0</b>/<span data-count="fAll">0</span></span>
              </div>
              <div class="q-right">
                <div class="q-tabs" role="group" aria-label="Filter queue">
                  <button type="button" data-filter="all" class="is-active">All</button>
                  <button type="button" data-filter="queued">Queued</button>
                  <button type="button" data-filter="done">Done</button>
                  <button type="button" data-filter="error">Failed</button>
                </div>
                <button type="button" class="q-ico" data-action="addFolder" title="Add a folder" aria-label="Add a folder">${h.icon("folder-open", 15)}</button>
              </div>
            </div>
            <ul class="ql" data-slot="queue"></ul>
          </section>
        </div>

        <div class="col col-right">
          <section class="tile t-save">
            <div class="t-head">
              <span class="t-title">Batch savings</span>
              <span class="live-pill"><i aria-hidden="true"></i>live</span>
            </div>
            <div class="save-big" data-saved-tile><span data-count="savedPctSigned">—</span></div>
            <div class="save-sub"><b data-count="saved">—</b> <span data-count="savedLabel">Saved</span> <em>·</em> <span data-count="savedSub">Resize to see savings</span></div>
            <div class="save-bars">
              <div class="bar-row">
                <span class="bar-lbl">Before</span>
                <div class="bar-track"><span class="bar-fill bar-before"></span></div>
                <b data-count="before">—</b>
              </div>
              <div class="bar-row">
                <span class="bar-lbl">After</span>
                <div class="bar-track"><span class="bar-fill bar-after"></span></div>
                <b data-count="after">—</b>
              </div>
            </div>
          </section>

          <section class="tile t-presets">
            <div class="t-head">
              <span class="t-title">Presets</span>
              <span class="t-meta" data-count="presetLabel">Custom size</span>
            </div>
            <div class="pgrid">${h.presetChips({ ids: ["ig-post", "ig-story", "yt-thumb", "og", "fhd", "appicon"], showDims: true })}</div>
            <div class="inp sel-inp p-select">
              ${h.presetSelect()}
              <span class="cv">${h.icon("chev-down", 15)}</span>
            </div>
          </section>

          <section class="tile t-shortcuts">
            <div class="t-head">
              <span class="t-title">Shortcuts</span>
              <span class="t-meta">keys</span>
            </div>
            <div class="sc-list">
              <button type="button" class="sc-row" data-action="add"><span>Add photos</span><kbd class="kbd">Ctrl O</kbd></button>
              <button type="button" class="sc-row" data-action="resize"><span>Resize all</span><kbd class="kbd">Ctrl ↵</kbd></button>
              <button type="button" class="sc-row" data-action="compare"><span>Toggle compare</span><kbd class="kbd">C</kbd></button>
              <button type="button" class="sc-row" data-action="help"><span>All shortcuts</span><kbd class="kbd">?</kbd></button>
            </div>
          </section>

          <section class="tile t-run">
            <div class="t-head">
              <span class="t-title">Run batch</span>
              <span class="t-meta">on-device</span>
            </div>
            <button type="button" class="run-cta" data-action="resize" title="Resize everything (Ctrl+Enter)">
              <span class="run-ico">${h.icon("zap", 20, "zap-on")}${h.icon("loader", 20, "spin zap-busy")}</span>
              <span class="run-txt">
                <b data-count="actionLabel">Resize all</b>
                <small>Ctrl + Enter</small>
              </span>
              <span class="run-arr">${h.icon("arrow-right", 18)}</span>
            </button>
            <div class="run-row">
              <button type="button" class="run-zip" data-action="zip" title="Download all results as a ZIP">
                ${h.icon("archive", 15)}<span data-count="zipLabel">Download ZIP</span>
              </button>
              <button type="button" class="run-sq" data-action="exportFolder" title="Save results to a folder" aria-label="Save results to a folder">${h.icon("folder-down", 16)}</button>
            </div>
            <div class="run-foot">
              <button type="button" class="ghost-link" data-action="clearDone">${h.icon("trash", 13)} Clear finished</button>
              <button type="button" class="ghost-link danger" data-action="clear">${h.icon("x", 13)} Clear all</button>
            </div>
          </section>
        </div>
      </main>

      ${h.hiddenInputs()}
    `;
  },

  hooks: {
    onRender(ctx) {
      const fresh = ctx.engine.freshItems();
      const orig = fresh.reduce((a, it) => a + (it.bytes || 0), 0);
      const out = fresh.reduce((a, it) => a + (it.out ? it.out.bytes : 0), 0);
      const bar = ctx.q(".bar-after");
      if (bar) {
        const pct = orig > 0 ? Math.max(5, Math.min(100, Math.round((out / orig) * 100))) : 0;
        bar.style.width = pct + "%";
        bar.classList.toggle("is-empty", !fresh.length);
      }
    },

    onKey(e, ctx) {
      if (e.key.toLowerCase() === "c") {
        ctx.engine.setView({ compare: !ctx.state.view.compare });
        return true;
      }
      return false;
    },
  },
};

mount(document.getElementById("app"), config);
