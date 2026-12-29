/* 05 · ByteTerminal — phosphor-green terminal rendered as a real GUI. */

import { mount } from "../shared/ui.js";

export const config = {
  id: "byteterminal",
  theme: "dark",

  template(h) {
    return `
      <header class="top">
        <div class="brand">
          ${h.logo(20)}
          <span class="brand-name">bytesize</span>
          <span class="brand-ver">v0.1</span>
        </div>

        <div class="top-cmd" aria-hidden="true">
          <span class="tc-user">visitor</span><span class="tc-colon">:</span><span class="tc-path">~/pictures</span>
          <span class="tc-dollar">$</span>
          <span class="tc-cmd">bytesize --tty</span>
          <span class="tc-cursor"></span>
        </div>

        <div class="top-acts">
          <button type="button" class="top-btn" data-action="add" title="Add images (Ctrl+O)">${h.icon("image-plus", 14)}<span>add</span></button>
          <button type="button" class="top-btn" data-action="samples" title="Load sample photos">${h.icon("sparkles", 14)}<span>samples</span></button>
          <button type="button" class="top-key" data-action="help" title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts">?</button>
          <span class="top-sep" aria-hidden="true"></span>
          ${h.win()}
        </div>
        <div class="top-progress" aria-hidden="true"><span data-progress-bar></span></div>
      </header>

      <main class="workspace">
        <div class="left">
          <div class="summary" aria-label="Batch totals">
            <span class="sum-prompt">$</span>
            <span class="sum-tag">stat --batch</span>
            <span class="sum-item"><i>in</i><b data-count="before">—</b></span>
            <span class="sum-arrow">→</span>
            <span class="sum-item"><i>out</i><b data-count="after">—</b></span>
            <span class="sum-sep" aria-hidden="true"></span>
            <span class="sum-item"><i data-count="savedLabel">saved</i><b class="sum-good" data-count="saved">—</b></span>
            <span class="sum-pct" data-count="savedPctSigned">—</span>
            <span class="sum-right"><b data-count="fresh">0</b>/<span data-count="fAll">0</span> ok</span>
          </div>

          <section class="panel preview-panel">
            <span class="legend">viewport</span>
            <span class="legend-r" data-count="selOutName">stdout</span>
            <div class="stage-head">
              <div class="sh-left">
                <span class="sh-prompt">&gt;</span>
                <b data-count="selName">no input</b>
                <span class="sh-flow" data-count="selFlowShort">—</span>
              </div>
              <div class="sh-tools">
                <button type="button" class="tty-tok tty-toggle" data-action="compare" title="Before / after split (C)">compare</button>
                <span class="tok-sep" aria-hidden="true">/</span>
                <button type="button" class="tty-tok" data-zoom="fit" title="Fit to window">fit</button>
                <button type="button" class="tty-tok" data-zoom="100" title="View at 100%">100%</button>
                <span class="tok-sep" aria-hidden="true">/</span>
                <button type="button" class="tty-tok tty-dl" data-action="downloadSelected" title="Download this result">${h.icon("download", 13)}<span>get</span></button>
              </div>
            </div>
            <div class="stage-slot" data-slot="stage"></div>
          </section>

          <section class="panel log-panel">
            <span class="legend">stdout — queue</span>
            <div class="log-head">
              <span class="log-count"><b data-count="fresh">0</b>/<span data-count="fAll">0</span> done · <span data-count="fQueued">0</span> queued</span>
              <div class="log-filters" role="group" aria-label="Filter queue">
                <button type="button" data-filter="all" class="is-active">all</button>
                <button type="button" data-filter="queued">queued</button>
                <button type="button" data-filter="done">done</button>
                <button type="button" data-filter="error">failed</button>
              </div>
              <div class="log-acts">
                <button type="button" class="log-act log-act-accent" data-action="zip" title="Download all results as ZIP">${h.icon("archive", 13)}<span>zip</span></button>
                <button type="button" class="log-act" data-action="exportFolder" title="Save results to a folder">${h.icon("folder-down", 13)}<span>export</span></button>
                <button type="button" class="log-act log-act-icon" data-action="clearDone" title="Remove finished images" aria-label="Remove finished images">${h.icon("trash", 13)}</button>
                <button type="button" class="log-act log-act-icon log-act-danger" data-action="clear" title="Clear the whole queue" aria-label="Clear the whole queue">${h.icon("x", 13)}</button>
              </div>
            </div>
            <div class="log-scroll">
              <ul class="ql" data-slot="queue"></ul>
            </div>
          </section>
        </div>

        <aside class="right">
          <div class="conf-head">
            <span class="legend">flags — resize.conf</span>
            <button type="button" class="conf-reset" data-action="reset" title="Reset flags to defaults">${h.icon("rotate-ccw", 13)}<span>reset</span></button>
          </div>

          <div class="conf-scroll">
            <div class="fgroup">
              <div class="fgroup-head"># geometry</div>
              <div class="flag-row">
                <span class="flag">--preset</span>
                <div class="inp sel-inp">
                  ${h.presetSelect()}
                  <span class="cv">${h.icon("chev-down", 14)}</span>
                </div>
              </div>
              <div class="flag-row">
                <span class="flag">--size</span>
                <div class="dims">
                  <div class="inp"><span class="dimtag">W</span><input type="number" data-bind="width" min="1" max="10000" inputmode="numeric" aria-label="Width in pixels" /></div>
                  <span class="dimx">×</span>
                  <div class="inp"><span class="dimtag">H</span><input type="number" data-bind="height" min="1" max="10000" inputmode="numeric" aria-label="Height in pixels" /></div>
                  <button type="button" class="lock-btn" data-action="lock" title="Lock aspect ratio" aria-label="Lock aspect ratio">${h.icon("lock", 14)}</button>
                </div>
              </div>
              <div class="flag-row">
                <span class="flag">--mode</span>
                ${h.modeSeg({ icons: true, short: true })}
              </div>
              <div class="flag-row">
                <span class="flag">--no-upscale</span>
                <label class="sw-row">
                  <input class="sw" type="checkbox" data-bind="noUpscale" aria-label="Never enlarge" />
                  <span class="sw-cap">never enlarge</span>
                </label>
              </div>
            </div>

            <div class="fgroup">
              <div class="fgroup-head"># encoding</div>
              <div class="flag-row">
                <span class="flag">--format</span>
                ${h.formatChips()}
              </div>
              <div class="flag-row" data-when="quality">
                <span class="flag">--quality</span>
                <div class="quality-wrap">
                  <input class="range" type="range" min="10" max="100" step="1" data-bind="quality" aria-label="Quality" />
                  <span class="qval" data-count="quality">85%</span>
                </div>
              </div>
              <div class="flag-row top-align">
                <span class="flag">--max-kb</span>
                <div class="target-stack">
                  <label class="sw-row">
                    <input class="sw" type="checkbox" data-bind="targetOn" aria-label="Target file size" />
                    <span class="sw-cap">fit file size</span>
                  </label>
                  <div class="inp kb-inp">
                    <input type="number" data-bind="targetKb" min="5" max="100000" step="10" aria-label="Target size in kilobytes" />
                    <span class="sfx">KB</span>
                  </div>
                  <p class="note" data-when="target-note"># png is lossless — ignored</p>
                </div>
              </div>
            </div>

            <div class="fgroup">
              <div class="fgroup-head"># output</div>
              <div class="flag-row">
                <span class="flag">--naming</span>
                <div class="inp sel-inp">
                  <select data-bind="naming" aria-label="File naming">
                    <option value="dims">name-{w}x{h}</option>
                    <option value="custom">name + suffix</option>
                  </select>
                  <span class="cv">${h.icon("chev-down", 14)}</span>
                </div>
              </div>
              <div class="flag-row" data-when="custom-suffix">
                <span class="flag">--suffix</span>
                <div class="inp suffix-inp">
                  <input type="text" data-bind="suffix" maxlength="40" placeholder="-web" aria-label="Custom file suffix" />
                </div>
              </div>
            </div>

            <div class="fgroup keys-group">
              <div class="fgroup-head"># keys</div>
              <div class="key-row"><span class="keys"><kbd>Ctrl</kbd><kbd>O</kbd></span><span>add images</span></div>
              <div class="key-row"><span class="keys"><kbd>Ctrl</kbd><kbd>↵</kbd></span><span>resize everything</span></div>
              <div class="key-row"><span class="keys"><kbd>C</kbd></span><span>before / after split</span></div>
              <div class="key-row"><span class="keys"><kbd>?</kbd></span><span>all shortcuts</span></div>
            </div>
          </div>

          <div class="conf-foot">
            <button type="button" class="run-btn" data-action="resize" title="Execute resize (Ctrl+Enter)">
              <span class="run-line">
                <span class="run-prompt">$</span>
                <span class="run-cmd">bytesize resize <span class="run-idle">--all</span><span class="run-busy">--working</span></span>
                <span class="run-cursor" aria-hidden="true"></span>
              </span>
              <span class="run-key"><kbd class="kbd">Ctrl</kbd><kbd class="kbd">↵</kbd></span>
            </button>
            <p class="conf-hint"><span class="hint-ok">●</span> runs locally · nothing leaves this machine</p>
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
