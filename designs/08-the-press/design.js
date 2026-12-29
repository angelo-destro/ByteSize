/* 08 · The Press — warm paper, forest ink, numbered sections and a serif voice. */

import { mount } from "../shared/ui.js";

export const config = {
  id: "the-press",
  theme: "light",

  template(h) {
    return `
      <header class="mast">
        <div class="mast-side mast-left">
          <span class="mast-vol">Vol. 01 · No. 08</span>
          <span class="mast-dot" aria-hidden="true"></span>
          <span class="mast-tag">On-device edition</span>
        </div>

        <div class="mast-brand">
          ${h.logo(30)}
          <span class="mast-name">ByteSize</span>
          <span class="mast-sub">The Image Desk</span>
        </div>

        <div class="mast-side mast-right">
          <button type="button" class="mast-link" data-action="samples" title="Load sample photos">${h.icon("sparkles", 14)}<span>Try samples</span></button>
          <button type="button" class="mast-link" data-action="add" title="Add photos (Ctrl+O)">${h.icon("image-plus", 14)}<span>Add photos</span></button>
          <button type="button" class="mast-ico" data-action="help" title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts">${h.icon("keyboard", 15)}</button>
          <span class="mast-win">${h.win()}</span>
        </div>
        <div class="top-progress" aria-hidden="true"><span data-progress-bar></span></div>
      </header>

      <div class="ticker">
        <div class="tick-group">
          <span class="tick-k">Batch</span>
          <span class="tick-item"><i>Before</i> <b data-count="before">—</b></span>
          <span class="tick-arrow" aria-hidden="true">→</span>
          <span class="tick-item"><i>After</i> <b data-count="after">—</b></span>
          <span class="tick-sep" aria-hidden="true"></span>
          <span class="tick-saved" data-saved-tile><i data-count="savedLabel">Saved</i> <b data-count="savedPctSigned">—</b> <span data-count="saved">—</span></span>
        </div>
        <div class="tick-group tick-right">
          <span class="tick-item"><i>Preset</i> <b data-count="presetLabel">—</b></span>
          <span class="tick-sep" aria-hidden="true"></span>
          <span class="tick-item"><i>Format</i> <b data-count="formatLabel">—</b></span>
          <span class="tick-sep" aria-hidden="true"></span>
          <span class="tick-live"><span data-count="fresh">0</span>/<span data-count="fAll">0</span> developed</span>
        </div>
      </div>

      <main class="sheet">
        <aside class="index">
          <div class="col-head">
            <div class="col-title">
              <span class="col-kicker">Section A</span>
              <h2>The Index</h2>
            </div>
            <span class="col-count"><b data-count="fresh">0</b> of <span data-count="fAll">0</span></span>
          </div>

          <div class="index-filters" role="group" aria-label="Filter queue">
            <button type="button" data-filter="all" class="is-active">All</button>
            <button type="button" data-filter="queued">Queued</button>
            <button type="button" data-filter="done">Done</button>
            <button type="button" data-filter="error">Failed</button>
          </div>

          <div class="index-scroll">
            <ul class="ql" data-slot="queue"></ul>
          </div>

          <div class="index-foot">
            <div class="foot-btns">
              <button type="button" class="press-btn primary" data-action="zip" title="Download all results as a ZIP">${h.icon("archive", 14)}<span data-count="zipLabel">Download ZIP</span></button>
              <button type="button" class="press-btn square" data-action="exportFolder" title="Save results to a folder" aria-label="Save results to a folder">${h.icon("folder-down", 15)}</button>
            </div>
            <div class="foot-links">
              <button type="button" class="foot-link" data-action="addFolder">${h.icon("folder-open", 12)} Add folder</button>
              <span class="foot-dot" aria-hidden="true">·</span>
              <button type="button" class="foot-link" data-action="clearDone">Clear finished</button>
              <span class="foot-dot" aria-hidden="true">·</span>
              <button type="button" class="foot-link danger" data-action="clear">Clear all</button>
            </div>
          </div>
        </aside>

        <main class="plate">
          <div class="plate-bar">
            <div class="plate-id">
              <span class="plate-no">Plate I</span>
              <span class="plate-out" data-count="selOutName">—</span>
            </div>
            <div class="plate-tools">
              <button type="button" class="plate-tool" data-action="compare" title="Before / after split (C)">${h.icon("columns-2", 14)}<span>Compare</span></button>
              <span class="tool-rule" aria-hidden="true"></span>
              <button type="button" class="plate-tool mono" data-zoom="fit">Fit</button>
              <span class="tool-slash" aria-hidden="true">/</span>
              <button type="button" class="plate-tool mono" data-zoom="100">Actual</button>
              <span class="tool-rule" aria-hidden="true"></span>
              <button type="button" class="plate-tool dl" data-action="downloadSelected" title="Download this result">${h.icon("download", 14)}<span>Download</span></button>
            </div>
          </div>

          <div class="stage-slot" data-slot="stage"></div>

          <figure class="plate-caption">
            <figcaption class="cap-left">
              <span class="cap-no">Fig. 01</span>
              <div class="cap-txt">
                <b data-count="selName">No photograph selected</b>
                <span data-count="selFlowShort">—</span>
              </div>
            </figcaption>
            <div class="cap-stats">
              <div class="cap-stat"><span>Source</span><b data-count="selSize">—</b></div>
              <div class="cap-stat"><span>Result</span><b data-count="selOutSize">—</b></div>
              <div class="cap-stat"><span>Saved</span><b class="cap-good" data-count="selSavedShort">—</b></div>
              <div class="cap-stat cap-wide"><span>File</span><b data-count="selOutName">—</b></div>
            </div>
          </figure>
        </main>

        <aside class="desk">
          <div class="col-head">
            <div class="col-title">
              <span class="col-kicker">Section B</span>
              <h2>Settings</h2>
            </div>
            <button type="button" class="desk-reset" data-action="reset" title="Reset to defaults">${h.icon("rotate-ccw", 13)}<span>Reset</span></button>
          </div>

          <div class="desk-scroll">
            <section class="dsec">
              <div class="dsec-head"><span class="dsec-no">01</span><h3>Frame</h3><span class="dsec-meta" data-count="lockState">Unlocked</span></div>
              ${h.presetChips({ ids: ["ig-post", "yt-thumb", "og", "fhd"] })}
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
                <span class="sw-txt"><b>Never enlarge</b></span>
                <input class="sw" type="checkbox" data-bind="noUpscale" aria-label="Never enlarge" />
              </label>
            </section>

            <section class="dsec">
              <div class="dsec-head"><span class="dsec-no">02</span><h3>Finish</h3><span class="dsec-meta" data-count="formatLabel">Original format</span></div>
              ${h.formatChips()}
              <div class="fld" data-when="quality">
                <div class="fld-head"><span class="mini-lbl">Quality</span><span class="qval" data-count="quality">85%</span></div>
                <input class="range" type="range" min="10" max="100" step="1" data-bind="quality" aria-label="Quality" />
              </div>
              <div class="target-box">
                <label class="sw-row">
                  <span class="sw-txt"><b>Target file size</b><span>Auto-tune quality to a limit</span></span>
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
              <div class="dsec-head"><span class="dsec-no">03</span><h3>Imprint</h3><span class="dsec-meta">Output naming</span></div>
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
              <p class="naming-example"><span>Imprint:</span> <b data-count="selOutName">—</b></p>
            </section>
          </div>

          <div class="desk-foot">
            <button type="button" class="cta" data-action="resize" title="Resize everything (Ctrl+Enter)">
              ${h.icon("zap", 16, "zap-on")}${h.icon("loader", 16, "spin zap-busy")}
              <span data-count="actionLabel">Resize all</span>
              <span class="cta-key">Ctrl + ↵</span>
            </button>
            <p class="desk-note">${h.icon("shield-check", 12)} Photos never leave your desk.</p>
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
