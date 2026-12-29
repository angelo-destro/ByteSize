/* 02 · Daylight Workbench — light SaaS card workspace. */

import { mount } from "../shared/ui.js";

export const config = {
  id: "daylight-workbench",
  theme: "light",

  template(h) {
    return `
      <header class="top">
        <div class="brand">
          ${h.logo(28)}
          <span class="brand-name">ByteSize</span>
          <span class="brand-chip">Workbench</span>
        </div>

        <div class="top-note">
          ${h.icon("shield-check", 15)}
          <span>Files are processed on this device — nothing is uploaded</span>
        </div>

        <div class="top-acts">
          <button type="button" class="icon-btn top-help" data-action="help" title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts">${h.icon("keyboard", 17)}</button>
          <button type="button" class="btn btn-ghost" data-action="samples">${h.icon("sparkles", 15)}<span>Try samples</span></button>
          <button type="button" class="btn btn-ghost" data-action="add" title="Add images (Ctrl+O)">${h.icon("image-plus", 15)}<span>Add images</span></button>
          <button type="button" class="btn btn-primary" data-action="resize" title="Resize everything (Ctrl+Enter)">
            ${h.icon("zap", 15, "zap-on")}${h.icon("loader", 15, "spin zap-busy")}
            <span data-count="actionLabel">Resize all</span>
          </button>
          <span class="top-sep" aria-hidden="true"></span>
          ${h.win()}
        </div>
        <div class="top-progress" aria-hidden="true"><span data-progress-bar></span></div>
      </header>

      <main class="workspace">
        <aside class="card queue-card">
          <div class="card-head">
            <div class="card-titles">
              <h2>Queue</h2>
              <span class="sub"><span data-count="fresh">0</span> of <span data-count="fAll">0</span> resized</span>
            </div>
            <div class="head-acts">
              <div class="inp sort-inp">
                <select data-bind="sort" aria-label="Sort queue">
                  <option value="added">Order added</option>
                  <option value="name">Name A–Z</option>
                  <option value="largest">Largest first</option>
                  <option value="smallest">Smallest first</option>
                </select>
                <span class="cv">${h.icon("chev-down", 14)}</span>
              </div>
              <button type="button" class="icon-btn soft-btn" data-action="addFolder" title="Add a folder" aria-label="Add a folder">${h.icon("folder-open", 17)}</button>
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
            <button type="button" class="btn btn-soft q-zip" data-action="zip" title="Download all results as a ZIP">
              ${h.icon("archive", 15)}<span data-count="zipLabel">Download ZIP</span>
            </button>
            <button type="button" class="icon-btn foot-btn" data-action="exportFolder" title="Save results to a folder" aria-label="Save results to a folder">${h.icon("folder-down", 16)}</button>
            <button type="button" class="icon-btn foot-btn" data-action="clearDone" title="Remove finished images" aria-label="Remove finished images">${h.icon("trash", 16)}</button>
            <button type="button" class="icon-btn foot-btn danger-btn" data-action="clear" title="Clear the whole queue" aria-label="Clear the whole queue">${h.icon("x", 16)}</button>
          </div>
        </aside>

        <section class="center">
          <div class="stats-row" data-slot="stats"></div>

          <div class="card preview-card">
            <div class="stage-head">
              <div class="sh-name">
                <span class="sh-ico">${h.icon("image", 16)}</span>
                <div class="sh-txt">
                  <b data-count="selName">No image selected</b>
                  <span data-count="selFlowShort">—</span>
                </div>
              </div>
              <div class="sh-tools">
                <button type="button" class="tool-btn" data-action="compare" title="Before / after split (C)">${h.icon("columns-2", 15)}<span>Compare</span></button>
                <div class="zoom-seg" role="group" aria-label="Preview zoom">
                  <button type="button" data-zoom="fit" class="is-active">Fit</button>
                  <button type="button" data-zoom="100">100%</button>
                </div>
              </div>
            </div>

            <div class="stage-slot" data-slot="stage"></div>

            <div class="preview-foot">
              <div class="pf-item"><span class="pf-k">Source</span><span class="pf-v" data-count="selSize">—</span></div>
              <div class="pf-item"><span class="pf-k">Result</span><span class="pf-v" data-count="selOutSize">—</span></div>
              <div class="pf-item"><span class="pf-k">Savings</span><span class="pf-v good" data-count="selSavedShort">—</span></div>
              <div class="pf-item pf-file"><span class="pf-k">Output file</span><span class="pf-v" data-count="selOutName">—</span></div>
              <button type="button" class="btn btn-soft pf-dl" data-action="downloadSelected">${h.icon("download", 15)}<span>Download</span></button>
            </div>
          </div>
        </section>

        <aside class="card settings-card">
          <div class="card-head settings-head">
            <div class="card-titles">
              <h2>Resize settings</h2>
              <span class="sub">Changes apply to the preview instantly</span>
            </div>
            <button type="button" class="icon-btn soft-btn" data-action="reset" title="Reset to defaults" aria-label="Reset to defaults">${h.icon("rotate-ccw", 16)}</button>
          </div>

          <div class="settings-scroll">
            <section class="sect">
              <h3 class="sect-lbl">Presets</h3>
              ${h.presetChips({ ids: ["ig-post", "ig-story", "yt-thumb", "og", "fhd", "appicon"] })}
              <div class="inp sel-inp">
                ${h.presetSelect()}
                <span class="cv">${h.icon("chev-down", 15)}</span>
              </div>
            </section>

            <section class="sect">
              <h3 class="sect-lbl">Target size</h3>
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
              <h3 class="sect-lbl">Format &amp; quality</h3>
              ${h.formatChips()}
              <div class="quality-row" data-when="quality">
                <div class="fld-head"><span class="mini-lbl">Quality</span><span class="qval" data-count="quality">85%</span></div>
                <input class="range" type="range" min="10" max="100" step="1" data-bind="quality" aria-label="Quality" />
              </div>
              <div class="target-box">
                <div class="sw-row">
                  <span class="sw-txt"><b>Target file size</b><span>Auto-tune quality to fit a limit</span></span>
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
              <h3 class="sect-lbl">File naming</h3>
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
              <p class="naming-example">${h.icon("info", 13)}<span>Example: <b data-count="selOutName">—</b></span></p>
            </section>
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
