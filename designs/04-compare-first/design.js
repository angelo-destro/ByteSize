/* 04 · Compare First — photo-first darkroom with the before/after split on by default. */

import { mount } from "../shared/ui.js";

export const config = {
  id: "compare-first",
  theme: "dark",
  compareDefault: true,

  template(h) {
    return `
      <header class="top">
        <div class="brand">
          ${h.logo(24)}
          <span class="brand-name">ByteSize</span>
          <span class="brand-tag"><i>Photo</i></span>
        </div>

        <div class="top-file">
          <span class="tf-dot" aria-hidden="true"></span>
          <b data-count="selName">No photo selected</b>
          <span class="tf-flow" data-count="selFlowShort">—</span>
        </div>

        <div class="top-acts">
          <button type="button" class="btn btn-ghost" data-action="samples">${h.icon("sparkles", 15)}<span>Try samples</span></button>
          <button type="button" class="icon-btn" data-action="help" title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts">${h.icon("keyboard", 17)}</button>
          <span class="top-sep" aria-hidden="true"></span>
          <button type="button" class="btn btn-ghost" data-action="add" title="Add photos (Ctrl+O)">${h.icon("image-plus", 15)}<span>Add photos</span></button>
          ${h.win()}
        </div>
        <div class="top-progress" aria-hidden="true"><span data-progress-bar></span></div>
      </header>

      <main class="workspace">
        <section class="viewer">
          <div class="viewer-bar">
            <div class="vb-left">
              <span class="vb-kicker">Viewer</span>
              <span class="vb-out" data-count="selOutName">—</span>
            </div>
            <div class="vb-right">
              <button type="button" class="cmp-toggle" data-action="compare" title="Toggle before / after split (C)">
                ${h.icon("columns-2", 15)}<span>Before / After</span>
              </button>
              <div class="zoom-seg" role="group" aria-label="Preview zoom">
                <button type="button" data-zoom="fit" class="is-active">Fit</button>
                <button type="button" data-zoom="100">100%</button>
              </div>
              <button type="button" class="vb-dl" data-action="downloadSelected" title="Download this result">${h.icon("download", 15)}<span>Download</span></button>
            </div>
          </div>

          <div class="stage-slot" data-slot="stage"></div>

          <div class="plate-caption">
            <div class="cap-left">
              <span class="cap-k">Plate</span>
              <i class="cap-name" data-count="selName">—</i>
            </div>
            <div class="cap-stats">
              <span><i>Source</i><b data-count="selSize">—</b></span>
              <span><i>Result</i><b data-count="selOutSize">—</b></span>
              <span><i>Saved</i><b class="good" data-count="selSavedShort">—</b></span>
              <span class="cap-file"><i>File</i><b data-count="selOutName">—</b></span>
            </div>
          </div>
        </section>

        <aside class="develop">
          <div class="dev-head">
            <div class="dev-titles">
              <h2>Develop</h2>
              <span>Settings apply to the plate instantly</span>
            </div>
            <button type="button" class="icon-btn dev-reset" data-action="reset" title="Reset to defaults" aria-label="Reset to defaults">${h.icon("rotate-ccw", 16)}</button>
          </div>

          <div class="dev-scroll">
            <section class="dsec">
              <div class="dsec-head">
                <span class="dsec-no">01</span>
                <h3>Frame</h3>
                <span class="dsec-meta" data-count="lockState">Unlocked</span>
              </div>
              <div class="inp sel-inp">
                ${h.presetSelect()}
                <span class="cv">${h.icon("chev-down", 15)}</span>
              </div>
              <div class="dims">
                <div class="inp"><span class="dimtag">W</span><input type="number" data-bind="width" min="1" max="10000" inputmode="numeric" aria-label="Width in pixels" /></div>
                <span class="dimx">×</span>
                <div class="inp"><span class="dimtag">H</span><input type="number" data-bind="height" min="1" max="10000" inputmode="numeric" aria-label="Height in pixels" /></div>
                <button type="button" class="lock-btn" data-action="lock" title="Lock aspect ratio" aria-label="Lock aspect ratio">${h.icon("lock", 15)}</button>
              </div>
              ${h.modeSeg({ icons: true, short: true })}
              <label class="sw-row">
                <span class="sw-txt"><b>Never enlarge</b><span>Keep small photos at original size</span></span>
                <input class="sw" type="checkbox" data-bind="noUpscale" aria-label="Never enlarge" />
              </label>
            </section>

            <section class="dsec">
              <div class="dsec-head">
                <span class="dsec-no">02</span>
                <h3>Output</h3>
                <span class="dsec-meta" data-count="formatLabel">Original format</span>
              </div>
              ${h.formatChips()}
              <div class="fld" data-when="quality">
                <div class="fld-head"><span class="mini-lbl">Quality</span><span class="qval" data-count="quality">85%</span></div>
                <input class="range" type="range" min="10" max="100" step="1" data-bind="quality" aria-label="Quality" />
              </div>
              <div class="target-box">
                <div class="sw-row">
                  <span class="sw-txt"><b>Target file size</b><span>Auto-tune quality to fit a KB limit</span></span>
                  <input class="sw" type="checkbox" data-bind="targetOn" aria-label="Target file size" />
                </div>
                <div class="inp kb-inp">
                  <input type="number" data-bind="targetKb" min="5" max="100000" step="10" aria-label="Target size in kilobytes" />
                  <span class="sfx">KB max</span>
                </div>
                <p class="note" data-when="target-note">PNG is lossless — target size only applies to JPEG and WebP.</p>
              </div>
            </section>

            <section class="dsec">
              <div class="dsec-head">
                <span class="dsec-no">03</span>
                <h3>Caption</h3>
                <span class="dsec-meta" data-count="selOutName">—</span>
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
          </div>

          <div class="dev-foot">
            <button type="button" class="btn btn-primary dev-go" data-action="resize" title="Resize everything (Ctrl+Enter)">
              ${h.icon("zap", 16, "zap-on")}${h.icon("loader", 16, "spin zap-busy")}
              <span data-count="actionLabel">Resize all</span>
              <kbd class="kbd">Ctrl ↵</kbd>
            </button>
            <button type="button" class="dev-zip" data-action="zip" title="Download all results as ZIP" aria-label="Download all results as ZIP">
              ${h.icon("archive", 17)}<span>ZIP</span>
            </button>
          </div>
        </aside>
      </main>

      <section class="reel" aria-label="Contact sheet">
        <div class="reel-head">
          <span class="reel-title">Contact sheet</span>
          <span class="reel-count"><b data-count="fresh">0</b> of <span data-count="fAll">0</span> resized</span>
          <div class="reel-filters" role="group" aria-label="Filter contact sheet">
            <button type="button" data-filter="all" class="is-active">All</button>
            <button type="button" data-filter="queued">Queued</button>
            <button type="button" data-filter="done">Done</button>
            <button type="button" data-filter="error">Failed</button>
          </div>
          <span class="reel-hint">Drag the photo to compare · C toggles split</span>
          <button type="button" class="reel-clear" data-action="clearDone" title="Remove finished photos" aria-label="Remove finished photos">${h.icon("trash", 15)}</button>
        </div>
        <ul class="ql" data-slot="queue"></ul>
      </section>

      ${h.hiddenInputs()}
    `;
  },

  hooks: {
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
