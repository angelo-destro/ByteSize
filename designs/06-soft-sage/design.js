/* 06 · Soft Sage — friendly, pillowy and tactile with a floating pill topbar. */

import { mount } from "../shared/ui.js";

export const config = {
  id: "soft-sage",
  theme: "light",

  template(h) {
    return `
      <header class="top">
        <div class="pill">
          <div class="brand">
            ${h.logo(30)}
            <span class="brand-name">ByteSize</span>
            <span class="brand-tag">Soft Sage</span>
          </div>

          <div class="top-stat" aria-label="Batch totals">
            <span class="ts-pair">
              <span class="ts-before" data-count="before">0 B</span>
              ${h.icon("arrow-right", 13)}
              <span class="ts-after" data-count="after">—</span>
            </span>
            <span class="ts-badge" data-saved-tile><span data-count="savedPctSigned">—</span></span>
          </div>

          <div class="top-acts">
            <button type="button" class="pill-btn" data-action="add" title="Add photos (Ctrl+O)">${h.icon("image-plus", 16)}<span>Add photos</span></button>
            <button type="button" class="round-btn" data-action="samples" title="Try sample photos" aria-label="Try sample photos">${h.icon("sparkles", 17)}</button>
            <button type="button" class="round-btn" data-action="help" title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts">${h.icon("keyboard", 17)}</button>
            <button type="button" class="cta" data-action="resize" title="Resize everything (Ctrl+Enter)">
              ${h.icon("zap", 16, "zap-on")}${h.icon("loader", 16, "spin zap-busy")}
              <span data-count="actionLabel">Resize all</span>
            </button>
            <span class="top-div" aria-hidden="true"></span>
            ${h.win()}
          </div>
          <div class="top-progress" aria-hidden="true"><span data-progress-bar></span></div>
        </div>
      </header>

      <main class="workspace">
        <aside class="card settings-card">
          <div class="card-head">
            <div class="card-titles">
              <h2>Resize</h2>
              <p>Friendly defaults, live preview</p>
            </div>
            <button type="button" class="round-btn soft" data-action="reset" title="Reset to defaults" aria-label="Reset to defaults">${h.icon("rotate-ccw", 16)}</button>
          </div>

          <div class="settings-scroll">
            <section class="sect">
              <div class="sect-head"><h3>Presets</h3><span class="sect-meta" data-count="presetLabel">Custom size</span></div>
              ${h.presetChips({ ids: ["ig-post", "ig-story", "yt-thumb", "og", "fhd", "appicon"] })}
              <div class="inp sel-inp">
                ${h.presetSelect()}
                <span class="cv">${h.icon("chev-down", 16)}</span>
              </div>
            </section>

            <section class="sect">
              <div class="sect-head"><h3>Dimensions</h3><span class="sect-meta" data-count="lockState">Unlocked</span></div>
              <div class="dims">
                <div class="inp"><span class="dimtag">W</span><input type="number" data-bind="width" min="1" max="10000" inputmode="numeric" aria-label="Width in pixels" /></div>
                <span class="dimx">×</span>
                <div class="inp"><span class="dimtag">H</span><input type="number" data-bind="height" min="1" max="10000" inputmode="numeric" aria-label="Height in pixels" /></div>
                <button type="button" class="lock-btn" data-action="lock" title="Lock aspect ratio" aria-label="Lock aspect ratio">${h.icon("lock", 15)}</button>
              </div>
              ${h.modeSeg({ icons: true, short: true })}
              <label class="sw-row">
                <span class="sw-txt"><b>Never enlarge</b><span>Keep small photos at their size</span></span>
                <input class="sw" type="checkbox" data-bind="noUpscale" aria-label="Never enlarge" />
              </label>
            </section>

            <section class="sect">
              <div class="sect-head"><h3>Format &amp; quality</h3><span class="sect-meta" data-count="formatLabel">Original format</span></div>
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

            <section class="sect">
              <div class="sect-head"><h3>File naming</h3><span class="sect-meta">Output</span></div>
              <div class="inp sel-inp">
                <select data-bind="naming" aria-label="File naming">
                  <option value="dims">Name + dimensions</option>
                  <option value="custom">Name + custom suffix</option>
                </select>
                <span class="cv">${h.icon("chev-down", 16)}</span>
              </div>
              <div class="inp suffix-inp" data-when="custom-suffix">
                <span class="sfx">Suffix</span>
                <input type="text" data-bind="suffix" maxlength="40" placeholder="-web" aria-label="Custom file suffix" />
              </div>
              <p class="naming-example">${h.icon("info", 13)}<span>Example: <b data-count="selOutName">—</b></span></p>
            </section>
          </div>
        </aside>

        <section class="card preview-card">
          <div class="stage-head">
            <div class="sh-name">
              <span class="sh-thumb">${h.icon("image", 18)}</span>
              <div class="sh-txt">
                <b data-count="selName">No photo selected</b>
                <span data-count="selFlowShort">—</span>
              </div>
            </div>
            <div class="sh-tools">
              <button type="button" class="pill-btn tool" data-action="compare" title="Before / after split (C)">${h.icon("columns-2", 15)}<span>Compare</span></button>
              <div class="zoom-pill" role="group" aria-label="Preview zoom">
                <button type="button" data-zoom="fit" class="is-active">Fit</button>
                <button type="button" data-zoom="100">100%</button>
              </div>
              <button type="button" class="pill-btn tool dl" data-action="downloadSelected" title="Download this result">${h.icon("download", 15)}<span>Save</span></button>
            </div>
          </div>

          <div class="stage-slot" data-slot="stage"></div>

          <div class="stats-row" data-slot="stats"></div>
        </section>

        <aside class="card queue-card">
          <div class="card-head q-head">
            <div class="card-titles">
              <h2>Photo queue</h2>
              <p><b data-count="fresh">0</b> of <span data-count="fAll">0</span> resized</p>
            </div>
            <div class="head-acts">
              <div class="inp sort-inp">
                <select data-bind="sort" aria-label="Sort queue">
                  <option value="added">Added</option>
                  <option value="name">Name</option>
                  <option value="largest">Largest</option>
                  <option value="smallest">Smallest</option>
                </select>
                <span class="cv">${h.icon("chev-down", 13)}</span>
              </div>
              <button type="button" class="round-btn soft" data-action="addFolder" title="Add a folder" aria-label="Add a folder">${h.icon("folder-open", 16)}</button>
            </div>
          </div>

          <div class="q-tabs" role="group" aria-label="Filter queue">
            <button type="button" data-filter="all" class="is-active">All <span data-count="fAll">0</span></button>
            <button type="button" data-filter="queued">Queued <span data-count="fQueued">0</span></button>
            <button type="button" data-filter="done">Done <span data-count="fDone">0</span></button>
            <button type="button" data-filter="error">Failed <span data-count="fFailed">0</span></button>
          </div>

          <div class="q-scroll">
            <ul class="ql" data-slot="queue"></ul>
          </div>

          <div class="q-foot">
            <button type="button" class="zip-btn" data-action="zip" title="Download all results as a ZIP">
              ${h.icon("archive", 15)}<span data-count="zipLabel">Download ZIP</span>
            </button>
            <button type="button" class="round-btn soft foot-btn" data-action="exportFolder" title="Save results to a folder" aria-label="Save results to a folder">${h.icon("folder-down", 16)}</button>
            <button type="button" class="round-btn soft foot-btn" data-action="clearDone" title="Remove finished photos" aria-label="Remove finished photos">${h.icon("trash", 16)}</button>
            <button type="button" class="round-btn soft foot-btn danger" data-action="clear" title="Clear the whole queue" aria-label="Clear the whole queue">${h.icon("x", 16)}</button>
          </div>
        </aside>
      </main>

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
