/* ByteSize design showcase — gallery page (renders the cards from shared/registry.js). */

import { DESIGNS, REPO_URL } from "./shared/registry.js";
import { icon } from "./shared/icons.js";

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const pad = (n) => String(n).padStart(2, "0");

function cardHTML(d) {
  const view = `/view.html?d=${encodeURIComponent(d.id)}&samples=1`;
  const stand = `/${encodeURIComponent(d.slug)}/?samples=1`;
  return `
    <article class="card" id="${esc(d.id)}" data-theme="${esc(d.theme)}" style="--i:${d.no}">
      <a class="card-shot" href="${view}" aria-label="Review ${esc(d.name)} with sample photos">
        <img src="/shared/shots/${esc(d.id)}.jpg" width="1440" height="900" loading="lazy" decoding="async" alt="${esc(d.name)} concept screenshot after resizing eight sample photos" />
        <span class="card-no">${pad(d.no)}</span>
        <span class="card-theme">${esc(d.theme)}</span>
        <span class="card-open">Review with samples ${icon("arrow-right", 13)}</span>
      </a>
      <div class="card-body">
        <div class="card-kicker">
          <span>${esc(d.nickname)}</span>
          <span class="card-fonts">${esc(d.fonts.join(" · "))}</span>
        </div>
        <h3>${esc(d.name)}</h3>
        <p class="card-blurb">${esc(d.blurb)}</p>
        <ul class="card-hl">
          ${d.highlights.map((h) => `<li>${esc(h)}</li>`).join("")}
        </ul>
        <div class="card-foot">
          <div class="card-meta">
            <span class="palette" aria-label="Palette">${d.palette.map((c) => `<i style="--c:${esc(c)}"></i>`).join("")}</span>
            ${d.tags.map((t) => `<span class="card-tag">${esc(t)}</span>`).join("")}
          </div>
          <div class="card-links">
            <a class="mini" href="${stand}" title="Open this design on its own page">Standalone ${icon("external-link", 12)}</a>
            <a class="mini primary" href="${view}">Review ${icon("arrow-right", 12)}</a>
          </div>
        </div>
      </div>
    </article>`;
}

function renderGallery() {
  const grid = document.getElementById("grid");
  if (grid) grid.innerHTML = DESIGNS.map(cardHTML).join("");

  // reveal cards as they scroll into view (staggered slightly)
  const cards = [...document.querySelectorAll(".card")];
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    cards.forEach((c) => c.classList.add("is-in"));
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          const delay = Math.min(6, Number(el.style.getPropertyValue("--i") || 1)) * 45;
          setTimeout(() => el.classList.add("is-in"), delay);
          io.unobserve(el);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    cards.forEach((c) => io.observe(c));
  }

  const count = document.getElementById("count-concepts");
  if (count) count.textContent = String(DESIGNS.length);
  const year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());

  document.querySelectorAll("[data-repo]").forEach((a) => a.setAttribute("href", REPO_URL));
}

renderGallery();
