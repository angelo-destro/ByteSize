/* 01 · Evergreen Studio — dark pro three-pane workspace. */

import { mount } from "../shared/ui.js";

export const config = {
  id: "evergreen-studio",
  theme: "dark",

  template(h) {
    return `
      <header class="top">
        <div class="brand">
          ${h.logo(27)}
          <span class="brand-name">ByteSize</span>
          <span class="brand-tag">STUDIO</span>
        </div>

        <div class="top-stats" aria-label="Batch summary">
          <div class="ts">
            <span class="ts-k">Images</span>
            <span class="ts-v" data-count="items">0</span>
          </div>
          <div class="ts">
            <span class="ts-k">Before</span>
            <span class="ts-v" data-count="before">—</span>
          </div>
          <span class="ts-arrow" aria-hidden="true">${h.icon("arrow-right", 13)}</span>
          <div class="ts">
            <span class="ts-k">After</span>
            <span class="ts-v" data-count="after">—</span>
          </div>
          <div class="ts-saved" title="Total saved across resized images">
            ${h.icon("trending-up", 13)}
            <span><b data-count="saved">—</b> saved</span>
            <em data-count="savedPctSigned">—</em>
          </div>
        </div>

        <div class="top-acts">
          <button type="button" class="icon-btn top-help" data-action="help" title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts">${h.icon("keyboard", 17)}</button>
          <button type="button" class="btn btn-ghost" data-action="samples" title="Generate eight demo photos">${h.icon("sparkles", 15)}<span>Try samples</span></button>
          <button type="button" class="btn btn-ghost" data-action="add" title="Add images (Ctrl+O)">${h.icon("image-plus", 15)}<span>Add images</span></button>
          <button type="button" class="btn btn-primary top-resize" data-action="resize" title="Resize everything (Ctrl+Enter)">
            ${h.icon("zap", 15, "zap-on")}
            ${h.icon("loader", 15, "spin zap-busy")}
            <span data-count="actionLabel">Resize all</span>
          </button>
          <span class="top-sep" aria-hidden="true"></span>
          ${h.win()}
        </div>
        <div class="top-progress" aria-hidden="true"><span data-progress-bar></span></div>
      </header>

      <aside class="pane pane-left">
        <div class="panel-scroll">
          <section class="sect">
            <div class="sect-head"><span class="sect-n">01</span><h2>Canvas</h2></div>

            <div class="fld">
              <div class="fld-head"><span class="lbl">Preset</span></div>
              <div class="inp sel-inp">
                ${h.presetSelect()}
                <span class="cv">${h.icon("chev-down", 15)}</span>
              </div>
            </div>

            <div class="fld">
              <div class="fld-head"><span class="lbl">Target size</span><span class="lock-state" data-count="lockState">Unlocked</span></div>
              <div class="dims">
                <div class="inp"><span class="dimtag">W</span><input type="number" data-bind="width" min="1" max="10000" inputmode="numeric" aria-label="Width in pixels" /></div>
                <span class="dimx">×</span>
                <div class="inp"><span class="dimtag">H</span><input type="number" data-bind="height" min="1" max="10000" inputmode="numeric" aria-label="Height in pixels" /></div>
                <button type="button" class="lock-btn" data-action="lock" title="Lock aspect ratio">${h.icon("lock", 15)}</button>
              </div>
            </div>

            <div class="fld">
              <div class="fld-head"><span class="lbl">Resize mode</span></div>
              ${h.modeSeg({ icons: true, short: true })}
            </div>

            <label class="sw-row">
              <span class="sw-txt"><b>Never enlarge</b><span>Keep small images at their original size</span></span>
              <input class="sw" type="checkbox" data-bind="noUpscale" aria-label="Never enlarge" />
            </label>
          </section>

          <section class="sect">
            <div class="sect-head"><span class="sect-n">02</span><h2>Output</h2></div>

            <div class="fld">
              <div class="fld-head"><span class="lbl">Format</span></div>
              ${h.formatChips()}
            </div>

            <div class="fld" data-when="quality">
              <div class="fld-head"><span class="lbl">Quality</span><span class="qval" data-count="quality">85%</span></div>
              <input class="range" type="range" min="10" max="100" step="1" data-bind="quality" aria-label="Quality" />
              <div class="range-ends"><span>Smaller file</span><span>Sharper</span></div>
            </div>

            <div class="fld">
              <div class="sw-row">
                <span class="sw-txt"><b>Target file size</b><span>Auto-tune quality per image</span></span>
                <input class="sw" type="checkbox" data-bind="targetOn" aria-label="Target file size" />
              </div>
              <div class="inp kb-inp">
                <input type="number" data-bind="targetKb" min="5" max="100000" step="10" aria-label="Target size in kilobytes" />
                <span class="sfx">KB max</span>
              </div>
              <p class="note" data-when="target-note">PNG is lossless, so a target size only applies to JPEG and WebP.</p>
            </div>

            <div class="fld">
              <div class="fld-head"><span class="lbl">File naming</span></div>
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
            </div>
          </section>

          <section class="sect sect-last">
            <div class="tip-card">
              <span class="tip-ic">${h.icon("shield-check", 17)}</span>
              <div><b>100% local</b><span>Resizing, ZIP and folder export all run in this tab. Nothing is uploaded.</span></div>
            </div>
            <button type="button" class="reset-link" data-action="reset">${h.icon("rotate-ccw", 13)}<span>Reset defaults</span></button>
          </section>
        </div>
      </aside>

      <section class="pane pane-stage">
        <div class="stage-head">
          <div class="sh-name">
            <span class="sh-dot" aria-hidden="true"></span>
            <b data-count="selName">No image selected</b>
            <span class="sh-flow" data-count="selFlowShort">—</span>
          </div>
          <div class="sh-tools">
            <button type="button" class="tool-btn" data-action="compare" title="Before / after split (C)">${h.icon("columns-2", 15)}<span>Compare</span></button>
            <div class="zoom-seg" role="group" aria-label="Preview zoom">
              <button type="button" data-zoom="fit" class="is-active" title="Fit to window">Fit</button>
              <button type="button" data-zoom="100" title="Actual pixels">100%</button>
            </div>
          </div>
        </div>

        <div class="stage-slot" data-slot="stage"></div>

        <div class="stage-foot">
          <div class="sf-item"><span class="sf-k">Source</span><span class="sf-v" data-count="selSize">—</span></div>
          <div class="sf-item"><span class="sf-k">Result</span><span class="sf-v" data-count="selOutSize">—</span></div>
          <div class="sf-item"><span class="sf-k">Savings</span><span class="sf-v sf-good" data-count="selSavedShort">—</span></div>
          <div class="sf-item sf-file"><span class="sf-k">Output file</span><span class="sf-v" data-count="selOutName">—</span></div>
          <button type="button" class="btn btn-soft sf-dl" data-action="downloadSelected" title="Download the selected result">${h.icon("download", 15)}<span>Download</span></button>
        </div>
      </section>

      <aside class="pane pane-queue">
        <div class="q-head">
          <div class="q-titles">
            <h2>Queue</h2>
            <span class="q-sub"><span data-count="fresh">0</span> of <span data-count="fAll">0</span> resized</span>
          </div>
          <div class="q-head-acts">
            <button type="button" class="icon-btn" data-action="addFolder" title="Add a folder">${h.icon("folder-open", 17)}</button>
          </div>
        </div>

        <div class="q-tabs" role="group" aria-label="Filter queue">
          <button type="button" data-filter="all" class="is-active">All <span data-count="fAll">0</span></button>
          <button type="button" data-filter="queued">Queued <span data-count="fQueued">0</span></button>
          <button type="button" data-filter="done">Done <span data-count="fDone">0</span></button>
          <button type="button" data-filter="error">Failed <span data-count="fFailed">0</span></button>
          <select class="q-sort" data-bind="sort" aria-label="Sort queue">
            <option value="added">Order added</option>
            <option value="name">Name A–Z</option>
            <option value="largest">Largest first</option>
            <option value="smallest">Smallest first</option>
          </select>
        </div>

        <div class="q-scroll">
          <ul class="ql" data-slot="queue"></ul>
        </div>

        <div class="q-foot">
          <button type="button" class="btn btn-soft q-zip" data-action="zip" title="Download everything resized as a ZIP">
            ${h.icon("archive", 15)}<span data-count="zipLabel">Download ZIP</span>
          </button>
          <button type="button" class="icon-btn q-foot-btn" data-action="exportFolder" title="Save results to a folder" aria-label="Save results to a folder">${h.icon("folder-down", 16)}</button>
          <button type="button" class="icon-btn q-foot-btn" data-action="clearDone" title="Remove finished images" aria-label="Remove finished images">${h.icon("trash", 16)}</button>
          <button type="button" class="icon-btn q-foot-btn q-clear" data-action="clear" title="Clear the whole queue" aria-label="Clear the whole queue">${h.icon("x", 16)}</button>
        </div>
      </aside>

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
