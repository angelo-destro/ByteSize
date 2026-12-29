/* 09 · Aurora Glass — slow aurora ribbons behind floating frosted panels. */

import { mount } from "../shared/ui.js";

export const config = {
  id: "aurora-glass",
  theme: "dark",

  template(h) {
    return `
      <div class="aurora" aria-hidden="true">
        <span class="au au-1"></span>
        <span class="au au-2"></span>
        <span class="au au-3"></span>
        <span class="au au-4"></span>
        <span class="au au-5"></span>
        <i class="au-stars"></i>
      </div>

      <header class="top">
        <div class="bar glass">
          <div class="brand">
            ${h.logo(28)}
            <span class="brand-name">ByteSize</span>
            <span class="brand-chip">Aurora</span>
          </div>

          <div class="bar-stats" aria-label="Batch totals">
            <span class="bs-pair">
              <em>Before</em>
              <b data-count="before">—</b>
              ${h.icon("arrow-right", 12)}
              <b class="bs-after" data-count="after">—</b>
            </span>
            <span class="bs-save" data-saved-tile><span data-count="savedPctSigned">—</span></span>
          </div>

          <div class="bar-acts">
            <button type="button" class="bar-btn" data-action="add" title="Add photos (Ctrl+O)">${h.icon("image-plus", 15)}<span>Add photos</span></button>
            <button type="button" class="bar-round" data-action="samples" title="Try sample photos" aria-label="Try sample photos">${h.icon("sparkles", 16)}</button>
            <button type="button" class="bar-round" data-action="help" title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts">${h.icon("keyboard", 16)}</button>
            <button type="button" class="bar-cta" data-action="resize" title="Resize everything (Ctrl+Enter)">
              ${h.icon("zap", 15, "zap-on")}${h.icon("loader", 15, "spin zap-busy")}
              <span data-count="actionLabel">Resize all</span>
            </button>
            <span class="bar-div" aria-hidden="true"></span>
            <span class="bar-win">${h.win()}</span>
          </div>
          <div class="top-progress" aria-hidden="true"><span data-progress-bar></span></div>
        </div>
      </header>

      <main class="workspace">
        <aside class="glass side">
          <div class="side-head">
            <div class="side-titles">
              <span class="eyebrow">Resize settings</span>
              <h2>Fine-tune</h2>
            </div>
            <button type="button" class="side-reset" data-action="reset" title="Reset to defaults">${h.icon("rotate-ccw", 14)}</button>
          </div>

          <div class="side-scroll">
            <section class="gsec">
              <div class="gsec-head"><h3>Size</h3><span class="gsec-meta" data-count="lockState">Unlocked</span></div>
              <div class="gchips">${h.presetChips({ ids: ["ig-post", "yt-thumb", "og", "fhd"] })}</div>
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
                <span class="sw-txt"><b>Never enlarge</b><span>Keep small images untouched</span></span>
                <input class="sw" type="checkbox" data-bind="noUpscale" aria-label="Never enlarge" />
              </label>
            </section>

            <section class="gsec">
              <div class="gsec-head"><h3>Output</h3><span class="gsec-meta" data-count="formatLabel">Original format</span></div>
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

            <section class="gsec">
              <div class="gsec-head"><h3>Naming</h3><span class="gsec-meta">Output files</span></div>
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
          </div>

          <div class="side-foot">
            <button type="button" class="zip-btn" data-action="zip" title="Download all results as a ZIP">
              ${h.icon("archive", 15)}<span data-count="zipLabel">Download ZIP</span>
            </button>
            <button type="button" class="sq-btn" data-action="exportFolder" title="Save results to a folder" aria-label="Save results to a folder">${h.icon("folder-down", 16)}</button>
          </div>
        </aside>

        <section class="stage-col">
          <div class="glass preview">
            <div class="pv-bar">
              <div class="pv-name">
                <span class="pv-dot" aria-hidden="true"></span>
                <div class="pv-txt">
                  <b data-count="selName">No photo selected</b>
                  <span data-count="selFlowShort">—</span>
                </div>
              </div>
              <div class="pv-tools">
                <button type="button" class="glass-btn" data-action="compare" title="Before / after split (C)">${h.icon("columns-2", 14)}<span>Compare</span></button>
                <div class="glass-seg" role="group" aria-label="Preview zoom">
                  <button type="button" data-zoom="fit" class="is-active">Fit</button>
                  <button type="button" data-zoom="100">100%</button>
                </div>
                <button type="button" class="glass-btn dl" data-action="downloadSelected" title="Download this result">${h.icon("download", 14)}<span>Download</span></button>
              </div>
            </div>
            <div class="stage-slot" data-slot="stage"></div>
          </div>

          <div class="glass tray">
            <div class="tray-head">
              <div class="tray-title">
                <b>Queue</b>
                <span class="tray-count"><span data-count="fresh">0</span>/<span data-count="fAll">0</span> resized</span>
              </div>
              <div class="tray-tabs" role="group" aria-label="Filter queue">
                <button type="button" data-filter="all" class="is-active">All</button>
                <button type="button" data-filter="queued">Queued</button>
                <button type="button" data-filter="done">Done</button>
                <button type="button" data-filter="error">Failed</button>
              </div>
              <div class="tray-acts">
                <button type="button" class="tray-ico" data-action="addFolder" title="Add a folder" aria-label="Add a folder">${h.icon("folder-open", 15)}</button>
                <button type="button" class="tray-ico" data-action="clearDone" title="Remove finished photos" aria-label="Remove finished photos">${h.icon("trash", 15)}</button>
                <button type="button" class="tray-ico danger" data-action="clear" title="Clear the whole queue" aria-label="Clear the whole queue">${h.icon("x", 15)}</button>
              </div>
            </div>
            <ul class="ql" data-slot="queue"></ul>
          </div>
        </section>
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
