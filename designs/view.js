/* ByteSize design showcase — review shell.
   Loads one design in an iframe with a slim switchable strip: prev/next,
   samples toggle, standalone link and expand. Designs talk back via postMessage. */

import { DESIGNS, designIndex } from "./shared/registry.js";
import { icon } from "./shared/icons.js";

const $ = (sel) => document.querySelector(sel);
const pad = (n) => String(n).padStart(2, "0");

const frame = $("#rv-frame");
const loading = $("#rv-loading");
const samplesBtn = $("#rv-samples");
const standalone = $("#rv-standalone");
const expandBtn = $("#rv-expand");
const exitBtn = $("#rv-exit");

const params = new URLSearchParams(location.search);
let idx = designIndex(params.get("d") || DESIGNS[0].id);
let samples = params.get("samples") !== "0";
let readyTimer = 0;

function current() {
  return DESIGNS[idx];
}

function frameSrc() {
  return `/${current().slug}/${samples ? "?samples=1" : ""}`;
}

function syncUrl(push) {
  const url = `/view.html?d=${encodeURIComponent(current().id)}&samples=${samples ? "1" : "0"}`;
  if (push) history.pushState({ d: current().id, samples }, "", url);
  else history.replaceState({ d: current().id, samples }, "", url);
}

function paintStrip() {
  const d = current();
  $("#rv-no").textContent = pad(d.no);
  $("#rv-total").textContent = pad(DESIGNS.length);
  $("#rv-name").textContent = d.name;
  $("#rv-nick").textContent = d.nickname;
  document.title = `${pad(d.no)} · ${d.name} — ByteSize design review`;
  samplesBtn.classList.toggle("is-on", samples);
  samplesBtn.setAttribute("aria-pressed", String(samples));
  standalone.href = `/${d.slug}/${samples ? "?samples=1" : ""}`;
  standalone.title = `Open ${d.name} on its own page`;
}

function showLoading() {
  clearTimeout(readyTimer);
  loading.classList.remove("is-done");
  // never leave the veil up forever if a design somehow fails to report
  readyTimer = setTimeout(() => loading.classList.add("is-done"), 9000);
}

function hideLoading() {
  clearTimeout(readyTimer);
  loading.classList.add("is-done");
}

function loadFrame() {
  paintStrip();
  showLoading();
  frame.src = frameSrc();
}

function setExpanded(on) {
  document.body.classList.toggle("is-expanded", on);
  expandBtn.setAttribute("aria-expanded", String(on));
}

function go(nextIdx, { push = true } = {}) {
  const len = DESIGNS.length;
  idx = ((nextIdx % len) + len) % len;
  syncUrl(push);
  loadFrame();
}

function step(dir) {
  go(idx + dir);
}

/* ------------------------------------------------------------------ events --- */

$("#rv-prev").addEventListener("click", () => step(-1));
$("#rv-next").addEventListener("click", () => step(1));

samplesBtn.addEventListener("click", () => {
  samples = !samples;
  syncUrl(false);
  loadFrame();
});

expandBtn.addEventListener("click", () => setExpanded(true));
exitBtn.addEventListener("click", () => setExpanded(false));

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.body.classList.contains("is-expanded")) setExpanded(false);
});

window.addEventListener("message", (e) => {
  const d = e.data || {};
  if (d.type === "bs:ready") {
    hideLoading();
    return;
  }
  if (d.type !== "bs:nav") return;
  if (d.goto === "gallery") {
    location.href = "/";
    return;
  }
  if (typeof d.dir === "number" && d.dir !== 0) {
    step(d.dir);
    return;
  }
  if (typeof d.goto === "string") {
    const n = designIndex(d.goto);
    if (n !== idx) go(n);
  }
});

window.addEventListener("popstate", () => {
  const p = new URLSearchParams(location.search);
  idx = designIndex(p.get("d") || DESIGNS[0].id);
  samples = p.get("samples") !== "0";
  loadFrame();
});

/* ------------------------------------------------------------------ boot --- */

$("#rv-prev").insertAdjacentHTML("afterbegin", icon("chev-left", 16));
$("#rv-next").insertAdjacentHTML("afterbegin", icon("chev-right", 16));
standalone.insertAdjacentHTML("afterbegin", icon("external-link", 13));
expandBtn.insertAdjacentHTML("afterbegin", icon("maximize-2", 13));
exitBtn.insertAdjacentHTML("afterbegin", icon("minimize-2", 13));

syncUrl(false);
loadFrame();
