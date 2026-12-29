/* ByteSize design showcase — procedurally drawn demo photographs.
   Everything is painted on a canvas at capture time, so the showcase ships
   with no binary image assets and still gives every design real files,
   realistic byte sizes and interesting aspect ratios to work with. */

const TAU = Math.PI * 2;

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lin(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  return gr;
}

function rgrad(g, cx, cy, r0, r1, stops) {
  const gr = g.createRadialGradient(cx, cy, r0, cx, cy, r1);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  return gr;
}

function rr(g, x, y, w, h, r, fill, stroke, lw) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lw || 1;
    g.stroke();
  }
}

function circle(g, x, y, r, fill, stroke, lw) {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lw || 1;
    g.stroke();
  }
}

function poly(g, pts, fill) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = fill;
  g.fill();
}

let noiseTile = null;
function noisePattern(g) {
  if (!noiseTile) {
    noiseTile = document.createElement("canvas");
    noiseTile.width = noiseTile.height = 192;
    const ng = noiseTile.getContext("2d");
    const id = ng.createImageData(192, 192);
    const r = mulberry(7);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = 72 + r() * 112;
      id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
      id.data[i + 3] = 255;
    }
    ng.putImageData(id, 0, 0);
  }
  return g.createPattern(noiseTile, "repeat");
}

function grain(g, w, h, alpha = 0.1) {
  g.save();
  g.globalAlpha = alpha;
  g.globalCompositeOperation = "overlay";
  g.fillStyle = noisePattern(g);
  g.fillRect(0, 0, w, h);
  g.restore();
}

function vignette(g, w, h, alpha = 0.28) {
  const cx = w / 2;
  const cy = h / 2;
  const inner = Math.min(w, h) * 0.34;
  const outer = Math.hypot(cx, cy);
  g.fillStyle = rgrad(g, cx, cy, inner, outer, [
    [0, "rgba(0,0,0,0)"],
    [0.72, `rgba(0,0,0,${alpha * 0.45})`],
    [1, `rgba(0,0,0,${alpha})`],
  ]);
  g.fillRect(0, 0, w, h);
}

/* ---------------------------------------------------------------- hero ---- */

function drawHero(g, w, h) {
  const rand = mulberry(42);
  // dawn sky
  g.fillStyle = lin(g, 0, 0, 0, h * 0.68, [
    [0, "#05162b"],
    [0.38, "#0c3247"],
    [0.66, "#14555c"],
    [0.85, "#d9835c"],
    [1, "#ffcf94"],
  ]);
  g.fillRect(0, 0, w, h * 0.68);

  // stars
  for (let i = 0; i < 150; i++) {
    const x = rand() * w;
    const y = rand() * h * 0.42;
    const a = (1 - y / (h * 0.42)) * 0.75 * rand();
    circle(g, x, y, 1 + rand() * 2.2, `rgba(235,248,255,${a.toFixed(3)})`);
  }

  // sun + glow
  const sx = w * 0.655;
  const sy = h * 0.6;
  const sr = h * 0.105;
  g.fillStyle = rgrad(g, sx, sy, sr * 0.4, h * 0.72, [
    [0, "rgba(255,214,150,0.72)"],
    [0.28, "rgba(255,160,96,0.34)"],
    [0.62, "rgba(255,120,90,0.1)"],
    [1, "rgba(255,120,90,0)"],
  ]);
  g.fillRect(0, 0, w, h);
  circle(g, sx, sy, sr, lin(g, 0, sy - sr, 0, sy + sr, [[0, "#fff6dc"], [1, "#ffc078"]]));

  // distant ridges
  g.beginPath();
  g.moveTo(0, h * 0.66);
  const far = [[0.06, 0.56], [0.13, 0.5], [0.2, 0.55], [0.28, 0.44], [0.35, 0.52], [0.44, 0.47], [0.52, 0.54], [0.62, 0.5], [0.72, 0.56], [0.82, 0.49], [0.92, 0.55], [1, 0.51]];
  far.forEach(([x, y]) => g.lineTo(x * w, y * h));
  g.lineTo(w, h * 0.68);
  g.lineTo(0, h * 0.68);
  g.closePath();
  g.fillStyle = "rgba(47,104,116,0.62)";
  g.fill();

  // mid ridges
  g.beginPath();
  g.moveTo(0, h * 0.69);
  const mid = [[0.04, 0.6], [0.12, 0.54], [0.19, 0.6], [0.26, 0.52], [0.33, 0.6], [0.4, 0.57], [0.47, 0.62], [0.56, 0.58], [0.65, 0.64], [0.76, 0.58], [0.87, 0.62], [0.95, 0.57], [1, 0.61]];
  mid.forEach(([x, y]) => g.lineTo(x * w, y * h));
  g.lineTo(w, h * 0.69);
  g.lineTo(0, h * 0.69);
  g.closePath();
  g.fillStyle = "#123640";
  g.fill();

  // lake
  g.fillStyle = lin(g, 0, h * 0.655, 0, h, [
    [0, "#164a55"],
    [0.35, "#0c2c38"],
    [1, "#04131d"],
  ]);
  g.fillRect(0, h * 0.655, w, h * 0.345);
  // horizon haze
  g.fillStyle = lin(g, 0, h * 0.63, 0, h * 0.7, [
    [0, "rgba(255,190,130,0)"],
    [0.55, "rgba(255,196,140,0.38)"],
    [1, "rgba(255,196,140,0)"],
  ]);
  g.fillRect(0, h * 0.62, w, h * 0.09);
  // sun reflection
  for (let i = 0; i < 60; i++) {
    const t = i / 60;
    const y = h * 0.668 + t * h * 0.30;
    const spread = w * (0.02 + t * 0.13) * (0.4 + rand() * 0.6);
    const x = sx + (rand() - 0.5) * spread * 2;
    const len = w * (0.02 + rand() * 0.07) * (1 - t * 0.35);
    g.fillStyle = `rgba(255,${Math.round(196 - t * 70)},${Math.round(140 - t * 80)},${(0.36 * (1 - t * 0.7)).toFixed(3)})`;
    g.beginPath();
    g.roundRect(x - len / 2, y, len, Math.max(2, h * 0.0045 * (1 + rand())), 99);
    g.fill();
  }

  // foreground cliffs, left and right
  poly(g, [[0, h * 0.42], [w * 0.05, h * 0.47], [w * 0.1, h * 0.56], [w * 0.17, h * 0.62], [w * 0.23, h * 0.7], [w * 0.2, h], [0, h]], lin(g, 0, 0, w * 0.2, 0, [[0, "#06181f"], [1, "#0b2730"]]));
  poly(g, [[w, h * 0.5], [w * 0.93, h * 0.55], [w * 0.87, h * 0.63], [w * 0.82, h * 0.72], [w * 0.85, h], [w, h]], lin(g, w, 0, w * 0.82, 0, [[0, "#06181f"], [1, "#0b2730"]]));
  // pine silhouettes on cliffs
  const pine = (x, y, s) => {
    g.fillStyle = "#041218";
    for (let k = 0; k < 3; k++) {
      const sw = s * (1 - k * 0.22);
      g.beginPath();
      g.moveTo(x, y - s * (1.25 + k * 0.55));
      g.lineTo(x + sw * 0.55, y - s * (0.35 + k * 0.5));
      g.lineTo(x - sw * 0.55, y - s * (0.35 + k * 0.5));
      g.closePath();
      g.fill();
    }
    g.fillRect(x - s * 0.05, y - s * 0.3, s * 0.1, s * 0.4);
  };
  [[0.035, 0.5, 34], [0.075, 0.58, 40], [0.115, 0.64, 30], [0.155, 0.69, 24], [0.915, 0.7, 26], [0.95, 0.62, 36], [0.975, 0.54, 30]].forEach(([x, y, s]) => pine(x * w, y * h, s * (w / 1600)));

  // birds
  g.strokeStyle = "rgba(8,24,32,0.8)";
  g.lineWidth = Math.max(2, w * 0.0016);
  g.lineCap = "round";
  [[0.42, 0.26, 1], [0.46, 0.3, 0.75], [0.5, 0.24, 0.85], [0.38, 0.32, 0.65], [0.55, 0.31, 0.6]].forEach(([x, y, s]) => {
    const px = x * w;
    const py = y * h;
    const k = 22 * s * (w / 1600);
    g.beginPath();
    g.moveTo(px - k, py);
    g.quadraticCurveTo(px - k * 0.45, py - k * 0.6, px, py);
    g.quadraticCurveTo(px + k * 0.45, py - k * 0.6, px + k, py);
    g.stroke();
  });

  vignette(g, w, h, 0.34);
  grain(g, w, h, 0.22);
}

/* ------------------------------------------------------------- product ---- */

function leaf(g, x, y, len, ang, fill) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(len * 0.5, -len * 0.42, len, 0);
  g.quadraticCurveTo(len * 0.5, len * 0.42, 0, 0);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = "rgba(255,255,255,0.28)";
  g.lineWidth = Math.max(1.5, len * 0.03);
  g.beginPath();
  g.moveTo(len * 0.06, 0);
  g.lineTo(len * 0.92, 0);
  g.stroke();
  g.restore();
}

function drawProduct(g, w, h) {
  const rand = mulberry(5);
  g.fillStyle = lin(g, 0, 0, w, h, [[0, "#eef5ef"], [0.55, "#dcebe3"], [1, "#c6ddd2"]]);
  g.fillRect(0, 0, w, h);

  // arch backdrop
  g.fillStyle = lin(g, 0, h * 0.12, 0, h * 0.86, [[0, "#d7ebe1"], [1, "#b9d8c9"]]);
  g.beginPath();
  g.arc(w * 0.5, h * 0.5, w * 0.335, Math.PI, 0);
  g.lineTo(w * 0.835, h * 0.84);
  g.lineTo(w * 0.165, h * 0.84);
  g.closePath();
  g.fill();
  circle(g, w * 0.5, h * 0.49, w * 0.27, "rgba(255,255,255,0.3)");

  // table
  g.fillStyle = lin(g, 0, h * 0.74, 0, h, [[0, "#cfe2d8"], [1, "#aecbbd"]]);
  g.fillRect(0, h * 0.74, w, h * 0.26);

  // floating leaves
  leaf(g, w * 0.16, h * 0.34, w * 0.14, -0.7, "#2f9d7c");
  leaf(g, w * 0.2, h * 0.44, w * 0.1, 0.55, "#6cc7a7");
  leaf(g, w * 0.81, h * 0.27, w * 0.13, 2.55, "#1f8a6e");
  leaf(g, w * 0.86, h * 0.4, w * 0.085, 2.0, "#79d0b0");
  leaf(g, w * 0.74, h * 0.16, w * 0.07, 1.1, "#a4e0c9");

  // podium
  const pcx = w * 0.5;
  const pcy = h * 0.795;
  const prx = w * 0.3;
  const pry = h * 0.07;
  g.fillStyle = "rgba(20,60,48,0.16)";
  g.beginPath();
  g.ellipse(pcx + w * 0.015, pcy + h * 0.085, prx * 1.02, pry * 1.1, 0, 0, TAU);
  g.fill();
  g.fillStyle = lin(g, 0, pcy, 0, pcy + h * 0.085, [[0, "#8fb3a4"], [1, "#6f9788"]]);
  g.beginPath();
  g.ellipse(pcx, pcy + h * 0.04, prx, pry, 0, 0, Math.PI);
  g.lineTo(pcx - prx, pcy);
  g.ellipse(pcx, pcy, prx, pry, 0, Math.PI, 0, true);
  g.closePath();
  g.fill();
  g.fillStyle = lin(g, pcx - prx, 0, pcx + prx, 0, [[0, "#f2f8f5"], [0.5, "#ffffff"], [1, "#d9e9e1"]]);
  g.beginPath();
  g.ellipse(pcx, pcy, prx, pry, 0, 0, TAU);
  g.fill();
  g.strokeStyle = "rgba(20,80,64,0.14)";
  g.lineWidth = 4;
  g.beginPath();
  g.ellipse(pcx, pcy, prx * 0.86, pry * 0.8, 0, 0, TAU);
  g.stroke();

  // bottle shadow
  g.fillStyle = "rgba(15,55,45,0.24)";
  g.beginPath();
  g.ellipse(pcx + 18, pcy + 6, w * 0.135, h * 0.028, 0, 0, TAU);
  g.fill();

  const bx = w * 0.408;
  const bw = w * 0.184;
  const bTop = h * 0.3;
  const bBot = h * 0.765;
  const bh = bBot - bTop;

  // bottle shoulder + neck
  g.fillStyle = lin(g, bx, 0, bx + bw, 0, [[0, "#0b5a4c"], [0.3, "#2cc39a"], [0.55, "#139779"], [1, "#084a40"]]);
  g.beginPath();
  g.moveTo(bx + 8, bTop + 50);
  g.bezierCurveTo(bx + 10, bTop - 36, bx + bw * 0.3, bTop - 70, bx + bw * 0.32, bTop - 150);
  g.lineTo(bx + bw * 0.68, bTop - 150);
  g.bezierCurveTo(bx + bw * 0.7, bTop - 70, bx + bw - 10, bTop - 36, bx + bw - 8, bTop + 50);
  g.closePath();
  g.fill();

  // body glass
  rr(g, bx, bTop, bw, bh, 62, lin(g, bx, 0, bx + bw, 0, [
    [0, "#0a5449"],
    [0.16, "#1cae88"],
    [0.32, "#7cf0cd"],
    [0.45, "#1fa583"],
    [0.72, "#0e7663"],
    [1, "#073f38"],
  ]));
  // inner gloss
  rr(g, bx + bw * 0.1, bTop + 26, bw * 0.1, bh - 70, 30, "rgba(255,255,255,0.34)");
  rr(g, bx + bw * 0.79, bTop + 30, bw * 0.05, bh - 80, 20, "rgba(255,255,255,0.12)");

  // cap
  rr(g, bx + bw * 0.3, bTop - 148, bw * 0.4, 98, 22, lin(g, bx + bw * 0.3, 0, bx + bw * 0.7, 0, [[0, "#0d2622"], [0.4, "#2a4a42"], [1, "#0a1d1a"]]));
  rr(g, bx + bw * 0.29, bTop - 62, bw * 0.42, 26, 8, lin(g, bx, 0, bx + bw, 0, [[0, "#b98e3f"], [0.5, "#ffe3a1"], [1, "#9a7430"]]));

  // label
  const lx = bx + bw * 0.13;
  const ly = h * 0.455;
  const lw = bw * 0.74;
  const lh = h * 0.225;
  rr(g, lx, ly, lw, lh, 18, "rgba(252,255,253,0.95)");
  // leaf mark
  g.save();
  g.translate(lx + lw / 2, ly + lh * 0.25);
  g.fillStyle = "#128a6b";
  g.beginPath();
  g.moveTo(0, -26);
  g.quadraticCurveTo(30, -8, 0, 28);
  g.quadraticCurveTo(-30, -8, 0, -26);
  g.fill();
  g.strokeStyle = "#eafff7";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(0, -16);
  g.lineTo(0, 20);
  g.stroke();
  g.restore();
  g.fillStyle = "#103c32";
  g.textAlign = "center";
  g.font = `700 ${Math.round(w * 0.026)}px "Space Grotesk", "Segoe UI", sans-serif`;
  g.fillText("VERDANT", lx + lw / 2, ly + lh * 0.59);
  g.fillStyle = "#5e8178";
  g.font = `600 ${Math.round(w * 0.0105)}px Inter, "Segoe UI", sans-serif`;
  g.fillText("B O T A N I C A L   S E R U M", lx + lw / 2, ly + lh * 0.72);
  g.fillStyle = "#2f9d7c";
  g.fillRect(lx + lw * 0.3, ly + lh * 0.81, lw * 0.4, 3);

  // sparkle dots
  for (let i = 0; i < 12; i++) {
    circle(g, w * (0.2 + rand() * 0.6), h * (0.12 + rand() * 0.5), 2 + rand() * 3, "rgba(255,255,255,0.5)");
  }

  g.fillStyle = rgrad(g, w * 0.28, h * 0.2, 20, w * 0.6, [[0, "rgba(255,255,255,0.35)"], [1, "rgba(255,255,255,0)"]]);
  g.fillRect(0, 0, w, h);
  vignette(g, w, h, 0.2);
  grain(g, w, h, 0.1);
}

/* ------------------------------------------------------- team retreat ----- */

function frond(g, cx, cy, len, ang, droop, fill) {
  g.save();
  g.translate(cx, cy);
  g.rotate(ang);
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(len * 0.5, -len * 0.34, len, droop * len);
  g.quadraticCurveTo(len * 0.5, len * 0.04, 0, len * 0.06);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.restore();
}

function palm(g, x, yBase, height, lean, color, scale) {
  const topX = x + lean;
  const topY = yBase - height;
  g.strokeStyle = color;
  g.lineCap = "round";
  g.lineWidth = Math.max(8, 26 * scale);
  g.beginPath();
  g.moveTo(x, yBase);
  g.quadraticCurveTo(x - lean * 0.25, yBase - height * 0.55, topX, topY);
  g.stroke();
  const lens = [0.34, 0.42, 0.36, 0.44, 0.38, 0.3, 0.36];
  const angs = [-2.85, -2.25, -1.7, -1.15, -0.55, 0.05, 0.62];
  const droops = [0.42, 0.5, 0.32, 0.42, 0.55, 0.62, 0.7];
  for (let i = 0; i < lens.length; i++) {
    frond(g, topX, topY, lens[i] * height * 1.05, angs[i], droops[i], color);
  }
  circle(g, topX, topY, 12 * scale, color);
  circle(g, topX - 14 * scale, topY + 16 * scale, 9 * scale, color);
  circle(g, topX + 16 * scale, topY + 13 * scale, 8 * scale, color);
}

function drawBeach(g, w, h) {
  const rand = mulberry(21);
  // sunset sky
  g.fillStyle = lin(g, 0, 0, 0, h * 0.62, [
    [0, "#33245c"],
    [0.32, "#8a3f74"],
    [0.62, "#f0706b"],
    [0.84, "#ffb374"],
    [1, "#ffe0a3"],
  ]);
  g.fillRect(0, 0, w, h * 0.62);

  // sun
  const sx = w * 0.56;
  const sy = h * 0.565;
  g.fillStyle = rgrad(g, sx, sy, 20, h * 0.62, [[0, "rgba(255,224,160,0.65)"], [0.4, "rgba(255,150,110,0.25)"], [1, "rgba(255,150,110,0)"]]);
  g.fillRect(0, 0, w, h);
  circle(g, sx, sy, h * 0.115, lin(g, 0, sy - h * 0.115, 0, sy + h * 0.115, [[0, "#fff7dc"], [1, "#ffd08f"]]));

  // clouds
  for (let i = 0; i < 8; i++) {
    const cy = h * (0.16 + rand() * 0.3);
    const cx = rand() * w;
    const cw = w * (0.12 + rand() * 0.22);
    const chh = h * (0.008 + rand() * 0.014);
    g.fillStyle = `rgba(${255},${Math.round(180 + rand() * 50)},${Math.round(150 + rand() * 40)},${(0.16 + rand() * 0.16).toFixed(2)})`;
    g.beginPath();
    g.roundRect(cx, cy, cw, chh * 2, chh);
    g.fill();
  }

  // sea
  g.fillStyle = lin(g, 0, h * 0.6, 0, h, [
    [0, "#e0706e"],
    [0.12, "#a14c7e"],
    [0.42, "#433c80"],
    [0.8, "#152a5a"],
    [1, "#0d1e45"],
  ]);
  g.fillRect(0, h * 0.6, w, h * 0.4);
  // sun glitter
  for (let i = 0; i < 130; i++) {
    const t = rand();
    const y = h * 0.605 + t * h * 0.36;
    const spread = w * (0.03 + t * 0.2);
    const x = sx + (rand() - 0.5) * spread * 2;
    const len = w * (0.01 + rand() * 0.06) * (1 - t * 0.4);
    g.fillStyle = `rgba(255,${Math.round(226 - t * 70)},${Math.round(170 - t * 70)},${(0.6 * (1 - t * 0.72)).toFixed(3)})`;
    g.beginPath();
    g.roundRect(x - len / 2, y, len, h * (0.004 + rand() * 0.004), 50);
    g.fill();
  }
  // wave strokes
  g.lineWidth = Math.max(2, h * 0.0028);
  for (let i = 0; i < 26; i++) {
    const y = h * (0.64 + rand() * 0.34);
    const x = rand() * w;
    const len = w * (0.06 + rand() * 0.16);
    g.strokeStyle = `rgba(180,210,255,${(0.05 + rand() * 0.12).toFixed(3)})`;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + len / 2, y - h * 0.012, x + len, y);
    g.stroke();
  }

  // sand foreground
  g.fillStyle = lin(g, 0, h * 0.82, 0, h, [[0, "#3a2550"], [0.45, "#27193c"], [1, "#160f28"]]);
  g.beginPath();
  g.moveTo(0, h * 0.875);
  g.bezierCurveTo(w * 0.25, h * 0.845, w * 0.55, h * 0.9, w, h * 0.85);
  g.lineTo(w, h);
  g.lineTo(0, h);
  g.closePath();
  g.fill();

  // palms silhouette
  const dark = "#100b22";
  palm(g, w * 0.11, h * 0.99, h * 0.58, w * 0.045, dark, w / 2400);
  palm(g, w * 0.19, h * 0.985, h * 0.42, -w * 0.022, dark, w / 2900);
  palm(g, w * 0.92, h * 1.0, h * 0.5, -w * 0.035, dark, w / 2600);

  // birds
  g.strokeStyle = "rgba(28,14,44,0.85)";
  g.lineWidth = 4;
  g.lineCap = "round";
  [[0.36, 0.3, 1], [0.4, 0.34, 0.7], [0.44, 0.28, 0.8]].forEach(([x, y, s]) => {
    const px = x * w;
    const py = y * h;
    const k = 28 * s;
    g.beginPath();
    g.moveTo(px - k, py);
    g.quadraticCurveTo(px - k * 0.45, py - k * 0.6, px, py);
    g.quadraticCurveTo(px + k * 0.45, py - k * 0.6, px + k, py);
    g.stroke();
  });

  vignette(g, w, h, 0.3);
  grain(g, w, h, 0.16);
}

/* -------------------------------------------------------- coffee pour ----- */

function drawCoffee(g, w, h) {
  const rand = mulberry(9);
  g.fillStyle = lin(g, 0, 0, w, h, [[0, "#f6ecdc"], [0.55, "#f0e2cf"], [1, "#e4d0b8"]]);
  g.fillRect(0, 0, w, h);
  // light beams
  g.save();
  g.globalAlpha = 0.5;
  poly(g, [[0, 0], [w * 0.42, 0], [w * 0.12, h], [0, h]], lin(g, 0, 0, w * 0.3, h, [[0, "rgba(255,250,238,0.9)"], [1, "rgba(255,250,238,0)"]]));
  poly(g, [[w * 0.58, 0], [w * 0.78, 0], [w * 0.54, h], [w * 0.38, h]], lin(g, w * 0.6, 0, w * 0.45, h, [[0, "rgba(255,250,238,0.7)"], [1, "rgba(255,250,238,0)"]]));
  g.restore();

  // napkin
  g.save();
  g.translate(w * 0.2, h * 0.2);
  g.rotate(-0.16);
  rr(g, -w * 0.2, -h * 0.11, w * 0.4, h * 0.24, 14, "rgba(224,208,186,0.9)");
  g.strokeStyle = "rgba(180,150,116,0.55)";
  g.lineWidth = 5;
  rr(g, -w * 0.18, -h * 0.095, w * 0.36, h * 0.21, 8, null, "rgba(180,150,116,0.5)", 5);
  g.restore();

  const cx = w * 0.5;
  const cy = h * 0.54;
  const R = w * 0.37;

  // saucer shadow
  g.save();
  g.shadowColor = "rgba(84,52,24,0.35)";
  g.shadowBlur = 60;
  g.shadowOffsetX = 26;
  g.shadowOffsetY = 34;
  circle(g, cx, cy, R, "#fbf6ed");
  g.restore();
  circle(g, cx, cy, R, lin(g, cx - R, cy - R, cx + R, cy + R, [[0, "#fffdf8"], [1, "#eadfce"]]));
  circle(g, cx, cy, R * 0.82, lin(g, cx - R, cy - R, cx + R, cy + R, [[0, "#efe3d0"], [1, "#fbf4e8"]]));
  g.strokeStyle = "rgba(170,138,100,0.4)";
  g.lineWidth = 5;
  g.beginPath();
  g.arc(cx, cy, R * 0.91, 0, TAU);
  g.stroke();

  // spoon (left)
  g.save();
  g.translate(cx - R * 1.24, cy + R * 0.5);
  g.rotate(-1.05);
  g.shadowColor = "rgba(70,44,20,0.3)";
  g.shadowBlur = 22;
  g.shadowOffsetX = 10;
  g.shadowOffsetY = 12;
  rr(g, -16, 70, 32, R * 1.15, 16, lin(g, -16, 0, 16, 0, [[0, "#b9a48a"], [0.5, "#f4ead9"], [1, "#a58d70"]]));
  g.beginPath();
  g.ellipse(0, 10, 58, 84, 0, 0, TAU);
  g.fillStyle = lin(g, -58, 0, 58, 0, [[0, "#a89073"], [0.45, "#f7eee0"], [0.7, "#d9c6ab"], [1, "#9c8365"]]);
  g.fill();
  g.restore();

  // cup handle
  g.save();
  g.translate(cx + R * 0.7, cy - R * 0.08);
  g.rotate(0.18);
  g.shadowColor = "rgba(70,44,20,0.28)";
  g.shadowBlur = 26;
  g.shadowOffsetX = 14;
  g.shadowOffsetY = 18;
  g.strokeStyle = "#fdf8f0";
  g.lineWidth = w * 0.058;
  g.lineCap = "round";
  g.beginPath();
  g.ellipse(w * 0.03, 0, w * 0.085, w * 0.12, 0, -Math.PI * 0.46, Math.PI * 0.46);
  g.stroke();
  g.restore();

  // cup shadow
  g.save();
  g.shadowColor = "rgba(60,36,14,0.38)";
  g.shadowBlur = 50;
  g.shadowOffsetX = 22;
  g.shadowOffsetY = 30;
  const cr = w * 0.275;
  circle(g, cx, cy, cr, "#fffdf9");
  g.restore();

  // cup rim
  circle(g, cx, cy, cr, lin(g, cx - cr, cy - cr, cx + cr, cy + cr, [[0, "#ffffff"], [0.65, "#fbf5ea"], [1, "#e6d9c6"]]));
  circle(g, cx, cy, cr * 0.94, "rgba(160,124,86,0.18)");
  // coffee
  const coffeeR = cr * 0.86;
  g.fillStyle = rgrad(g, cx - coffeeR * 0.14, cy - coffeeR * 0.14, coffeeR * 0.05, coffeeR * 1.18, [
    [0, "#9a5a2d"],
    [0.42, "#6e3b1c"],
    [0.8, "#4a2410"],
    [1, "#2e1408"],
  ]);
  g.beginPath();
  g.arc(cx, cy, coffeeR, 0, TAU);
  g.fill();
  // crema ring
  g.strokeStyle = "rgba(214,158,98,0.6)";
  g.lineWidth = 14;
  g.beginPath();
  g.arc(cx, cy, coffeeR - 12, 0, TAU);
  g.stroke();
  g.strokeStyle = "rgba(40,18,8,0.35)";
  g.lineWidth = 6;
  g.beginPath();
  g.arc(cx, cy, coffeeR - 24, 0, TAU);
  g.stroke();

  // latte art fern
  g.save();
  g.translate(cx, cy);
  g.strokeStyle = "rgba(248,232,208,0.9)";
  g.fillStyle = "rgba(248,232,208,0.9)";
  g.lineCap = "round";
  g.lineWidth = coffeeR * 0.055;
  g.beginPath();
  g.moveTo(0, coffeeR * 0.56);
  g.quadraticCurveTo(-coffeeR * 0.04, 0, 0, -coffeeR * 0.56);
  g.stroke();
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const y = coffeeR * (0.3 - t * 0.72);
    const span = coffeeR * (0.42 - t * 0.25);
    const lift = coffeeR * 0.24;
    g.lineWidth = coffeeR * (0.085 - t * 0.03);
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(0, y + lift * 0.45);
      g.quadraticCurveTo(s * span * 0.6, y - lift * 0.15, s * span, y - lift);
      g.stroke();
    }
  }
  g.beginPath();
  g.moveTo(0, -coffeeR * 0.58);
  g.quadraticCurveTo(coffeeR * 0.1, -coffeeR * 0.66, coffeeR * 0.08, -coffeeR * 0.6);
  g.stroke();
  g.restore();

  // scattered beans
  for (let i = 0; i < 6; i++) {
    const bx = w * (i < 3 ? 0.74 + rand() * 0.16 : 0.08 + rand() * 0.15);
    const by = h * (i < 3 ? 0.7 + rand() * 0.2 : 0.7 + rand() * 0.16);
    g.save();
    g.translate(bx, by);
    g.rotate(rand() * TAU);
    g.shadowColor = "rgba(60,34,12,0.35)";
    g.shadowBlur = 16;
    g.shadowOffsetX = 6;
    g.shadowOffsetY = 8;
    g.beginPath();
    g.ellipse(0, 0, 34, 23, 0, 0, TAU);
    g.fillStyle = lin(g, -34, -23, 34, 23, [[0, "#6b4022"], [0.5, "#3d2110"], [1, "#24110a"]]);
    g.fill();
    g.shadowColor = "transparent";
    g.strokeStyle = "rgba(214,165,110,0.6)";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(-24, 0);
    g.quadraticCurveTo(0, -10, 24, 0);
    g.stroke();
    g.restore();
  }

  vignette(g, w, h, 0.24);
  grain(g, w, h, 0.14);
}

/* ---------------------------------------------------- storefront sign ----- */

function drawStorefront(g, w, h) {
  const rand = mulberry(33);
  g.fillStyle = lin(g, 0, 0, 0, h, [[0, "#0d2a23"], [0.55, "#0a1f1a"], [1, "#06130f"]]);
  g.fillRect(0, 0, w, h);
  // planks
  for (let i = 0; i < 16; i++) {
    const x = (i / 16) * w;
    g.fillStyle = i % 2 ? "rgba(255,255,255,0.018)" : "rgba(0,0,0,0.12)";
    g.fillRect(x, 0, w / 16, h);
    g.fillStyle = "rgba(0,0,0,0.25)";
    g.fillRect(x, 0, 4, h);
  }
  // wall light pool
  g.fillStyle = rgrad(g, w * 0.5, h * 0.5, 60, w * 0.6, [[0, "rgba(40,180,140,0.2)"], [0.6, "rgba(20,90,72,0.08)"], [1, "rgba(0,0,0,0)"]]);
  g.fillRect(0, 0, w, h);

  // hanging chain links
  const sx = w * 0.2;
  const sy = h * 0.22;
  const sw = w * 0.6;
  const sh = h * 0.56;
  g.strokeStyle = "#25453d";
  g.lineWidth = 10;
  [sx + 120, sx + sw - 120].forEach((x) => {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, sy + 10);
    g.stroke();
    circle(g, x, sy + 22, 26, "#16302a", "#25453d", 8);
  });

  // sign board
  g.save();
  g.shadowColor = "rgba(0,0,0,0.55)";
  g.shadowBlur = 70;
  g.shadowOffsetY = 34;
  rr(g, sx, sy, sw, sh, 46, "#081511");
  g.restore();
  // neon frame glow
  g.save();
  g.shadowColor = "#2ee6a4";
  g.shadowBlur = 56;
  rr(g, sx + 26, sy + 26, sw - 52, sh - 52, 34, null, "#35e2a4", 12);
  g.restore();
  rr(g, sx + 26, sy + 26, sw - 52, sh - 52, 34, null, "#7cf3c8", 4);
  g.globalAlpha = 0.5;
  rr(g, sx + 58, sy + 58, sw - 116, sh - 116, 22, null, "#2fd49a", 3);
  g.globalAlpha = 1;

  // logo mark + wordmark
  const cx = w * 0.5;
  const markY = sy + sh * 0.3;
  g.save();
  g.shadowColor = "rgba(53,226,164,0.85)";
  g.shadowBlur = 42;
  circle(g, cx, markY, 62, null, "#c9ffe9", 13);
  g.beginPath();
  g.moveTo(cx - 78, markY + 96);
  g.lineTo(cx - 30, markY + 36);
  g.lineTo(cx, markY + 72);
  g.lineTo(cx + 34, markY + 30);
  g.lineTo(cx + 84, markY + 96);
  g.strokeStyle = "#c9ffe9";
  g.lineWidth = 15;
  g.lineJoin = "round";
  g.lineCap = "round";
  g.stroke();
  g.restore();

  g.save();
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#eafff6";
  g.shadowColor = "rgba(62,230,176,0.75)";
  g.shadowBlur = 34;
  g.font = `700 ${Math.round(w * 0.078)}px "Space Grotesk", "Segoe UI", sans-serif`;
  g.letterSpacing = "18px";
  g.fillText("EVERGREEN", cx + 9, sy + sh * 0.58);
  g.shadowBlur = 14;
  g.fillStyle = "#7ff0cb";
  g.font = `600 ${Math.round(w * 0.019)}px Inter, "Segoe UI", sans-serif`;
  g.letterSpacing = "12px";
  g.fillText("IMAGE STUDIO  ·  EST. 2026", cx + 6, sy + sh * 0.72);
  g.restore();

  // plants at the bottom
  const leafCol = ["#0f3b2f", "#155040", "#0b2d24"];
  for (let side = 0; side < 2; side++) {
    const baseX = side ? w * 0.93 : w * 0.07;
    for (let i = 0; i < 7; i++) {
      const ang = (side ? Math.PI : 0) + (i - 3) * 0.32 + (rand() - 0.5) * 0.1;
      const len = h * (0.24 + rand() * 0.2);
      g.save();
      g.translate(baseX, h * 1.02);
      g.rotate(ang);
      g.fillStyle = leafCol[i % 3];
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(len * 0.45, -len * 0.34, len, 0);
      g.quadraticCurveTo(len * 0.45, len * 0.34, 0, 0);
      g.fill();
      g.strokeStyle = "rgba(120,220,180,0.16)";
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(len * 0.05, 0);
      g.lineTo(len * 0.9, 0);
      g.stroke();
      g.restore();
    }
  }

  vignette(g, w, h, 0.42);
  grain(g, w, h, 0.16);
}

/* ------------------------------------------------------ dashboard ui ------ */

function sparkline(g, pts, x, y, w, h) {
  g.beginPath();
  pts.forEach((p, i) => {
    const px = x + (i / (pts.length - 1)) * w;
    const py = y + h - p * h;
    i ? g.lineTo(px, py) : g.moveTo(px, py);
  });
  g.strokeStyle = "#12a879";
  g.lineWidth = 7;
  g.lineJoin = "round";
  g.lineCap = "round";
  g.stroke();
}

function drawDashboard(g, w, h) {
  const s = w / 2800;
  g.fillStyle = "#f2f6f4";
  g.fillRect(0, 0, w, h);

  // sidebar
  const sbW = w * 0.17;
  g.fillStyle = lin(g, 0, 0, sbW, h, [[0, "#0e211c"], [1, "#0a1714"]]);
  g.fillRect(0, 0, sbW, h);
  rr(g, 70 * s, 74 * s, 62 * s, 62 * s, 18 * s, lin(g, 0, 0, 0, 0, [[0, "#12a879"], [1, "#0b7b84"]]));
  circle(g, 92 * s, 96 * s, 12 * s, null, "#eafff6", 6 * s);
  g.beginPath();
  g.moveTo(82 * s, 120 * s);
  g.lineTo(100 * s, 102 * s);
  g.lineTo(114 * s, 116 * s);
  g.lineTo(124 * s, 106 * s);
  g.strokeStyle = "#eafff6";
  g.lineWidth = 6 * s;
  g.lineJoin = "round";
  g.stroke();
  g.fillStyle = "#effff8";
  g.font = `700 ${Math.round(40 * s)}px "Space Grotesk", Segoe UI, sans-serif`;
  g.textBaseline = "middle";
  g.fillText("bytesize", 152 * s, 106 * s);

  const nav = ["Overview", "Queue", "Presets", "History", "Settings"];
  nav.forEach((label, i) => {
    const y = 250 * s + i * 86 * s;
    if (i === 0) rr(g, 44 * s, y - 30 * s, sbW - 88 * s, 64 * s, 18 * s, "rgba(61,220,151,0.16)");
    circle(g, 82 * s, y + 2 * s, 9 * s, i === 0 ? "#3ddc97" : "rgba(190,220,208,0.35)");
    g.fillStyle = i === 0 ? "#d9fff0" : "rgba(190,220,208,0.55)";
    g.font = `${i === 0 ? 700 : 500} ${Math.round(28 * s)}px Inter, Segoe UI, sans-serif`;
    g.fillText(label, 112 * s, y + 2 * s);
  });
  // profile at bottom
  circle(g, 92 * s, h - 94 * s, 30 * s, "#1c8f72");
  circle(g, 92 * s, h - 102 * s, 12 * s, "#d7fff0");
  g.beginPath();
  g.arc(92 * s, h - 70 * s, 20 * s, Math.PI, 0);
  g.fillStyle = "#d7fff0";
  g.fill();
  rr(g, 140 * s, h - 112 * s, 170 * s, 18 * s, 9 * s, "rgba(220,245,235,0.6)");
  rr(g, 140 * s, h - 82 * s, 110 * s, 14 * s, 7 * s, "rgba(220,245,235,0.28)");

  // main header
  const mx = sbW + 90 * s;
  const mw = w - mx - 90 * s;
  g.fillStyle = "#10231d";
  g.font = `700 ${Math.round(60 * s)}px Inter, Segoe UI, sans-serif`;
  g.textBaseline = "alphabetic";
  g.fillText("Overview", mx, 150 * s);
  g.fillStyle = "#6e857d";
  g.font = `500 ${Math.round(27 * s)}px Inter, Segoe UI, sans-serif`;
  g.fillText("Your batch resize activity at a glance", mx, 198 * s);
  rr(g, mx, 236 * s, mw, 68 * s, 22 * s, "#e9efec");
  circle(g, mx + 44 * s, 270 * s, 12 * s, null, "#7f978f", 4 * s);
  g.beginPath();
  g.moveTo(mx + 53 * s, 279 * s);
  g.lineTo(mx + 62 * s, 288 * s);
  g.strokeStyle = "#7f978f";
  g.lineWidth = 4 * s;
  g.stroke();
  rr(g, mx + 84 * s, 264 * s, 250 * s, 14 * s, 7 * s, "#cfdad5");

  // KPI cards
  const ky = 352 * s;
  const kh = 230 * s;
  const gap = 30 * s;
  const kw = (mw - gap * 2) / 3;
  const kpis = [
    { k: "Images resized", v: "12,480", d: "+18.2%", pts: [0.2, 0.32, 0.28, 0.46, 0.42, 0.6, 0.72, 0.68, 0.86] },
    { k: "Storage saved", v: "4.8 GB", d: "+22.6%", pts: [0.3, 0.24, 0.38, 0.34, 0.5, 0.46, 0.58, 0.74, 0.8] },
    { k: "Average shrink", v: "86%", d: "+2.1%", pts: [0.5, 0.56, 0.52, 0.62, 0.58, 0.7, 0.66, 0.78, 0.84] },
  ];
  kpis.forEach((c, i) => {
    const x = mx + i * (kw + gap);
    g.save();
    g.shadowColor = "rgba(20,60,48,0.08)";
    g.shadowBlur = 40 * s;
    g.shadowOffsetY = 14 * s;
    rr(g, x, ky, kw, kh, 28 * s, "#ffffff");
    g.restore();
    g.fillStyle = "#6e857d";
    g.font = `600 ${Math.round(25 * s)}px Inter, Segoe UI, sans-serif`;
    g.fillText(c.k, x + 40 * s, ky + 62 * s);
    g.fillStyle = "#10231d";
    g.font = `700 ${Math.round(62 * s)}px Inter, Segoe UI, sans-serif`;
    g.fillText(c.v, x + 40 * s, ky + 136 * s);
    rr(g, x + 40 * s, ky + 164 * s, 104 * s, 40 * s, 20 * s, "rgba(18,168,121,0.13)");
    g.fillStyle = "#0d8a66";
    g.font = `700 ${Math.round(22 * s)}px Inter, Segoe UI, sans-serif`;
    g.fillText(c.d, x + 58 * s, ky + 192 * s);
    sparkline(g, c.pts, x + kw - 250 * s, ky + 70 * s, 200 * s, 110 * s);
    g.lineTo(x + kw - 50 * s, ky + 180 * s);
    g.lineTo(x + kw - 250 * s, ky + 180 * s);
    g.closePath();
    g.fillStyle = "rgba(18,168,121,0.1)";
    g.fill();
  });

  // big chart card
  const cy = ky + kh + 34 * s;
  const cw = mw * 0.63;
  const ch = h - cy - 90 * s;
  g.save();
  g.shadowColor = "rgba(20,60,48,0.08)";
  g.shadowBlur = 44 * s;
  g.shadowOffsetY = 16 * s;
  rr(g, mx, cy, cw, ch, 30 * s, "#ffffff");
  g.restore();
  g.fillStyle = "#10231d";
  g.font = `700 ${Math.round(32 * s)}px Inter, Segoe UI, sans-serif`;
  g.fillText("Images resized", mx + 42 * s, cy + 64 * s);
  g.fillStyle = "#6e857d";
  g.font = `500 ${Math.round(22 * s)}px Inter, Segoe UI, sans-serif`;
  g.fillText("Last 8 weeks", mx + 42 * s, cy + 100 * s);
  // legend pills
  rr(g, mx + cw - 300 * s, cy + 38 * s, 120 * s, 40 * s, 20 * s, "#0e211c");
  g.fillStyle = "#eafff6";
  g.font = `600 ${Math.round(20 * s)}px Inter, Segoe UI, sans-serif`;
  g.fillText("Weekly", mx + cw - 272 * s, cy + 65 * s);
  rr(g, mx + cw - 166 * s, cy + 38 * s, 124 * s, 40 * s, 20 * s, "#eef3f0");
  g.fillStyle = "#6e857d";
  g.fillText("Monthly", mx + cw - 138 * s, cy + 65 * s);

  const gx = mx + 92 * s;
  const gy = cy + 150 * s;
  const gw = cw - 150 * s;
  const gh = ch - 240 * s;
  // grid
  for (let i = 0; i <= 4; i++) {
    const y = gy + (gh / 4) * i;
    g.strokeStyle = "rgba(16,35,29,0.07)";
    g.lineWidth = 2 * s;
    g.beginPath();
    g.moveTo(gx, y);
    g.lineTo(gx + gw, y);
    g.stroke();
    g.fillStyle = "#8ea39c";
    g.font = `500 ${Math.round(19 * s)}px Inter, Segoe UI, sans-serif`;
    g.textAlign = "right";
    g.fillText(String(4000 - i * 1000), gx - 18 * s, y + 7 * s);
  }
  g.textAlign = "left";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"];
  months.forEach((m, i) => {
    g.fillStyle = "#8ea39c";
    g.font = `500 ${Math.round(19 * s)}px Inter, Segoe UI, sans-serif`;
    g.fillText(m, gx + (gw / 7) * i - 14 * s, gy + gh + 44 * s);
  });
  const line = [0.22, 0.36, 0.31, 0.52, 0.47, 0.68, 0.62, 0.86];
  const pts = line.map((v, i) => [gx + (i / 7) * gw, gy + gh - v * gh]);
  // smooth-ish path
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const [px, py] = pts[i - 1];
    const [x, y] = pts[i];
    g.bezierCurveTo(px + (x - px) / 2, py, px + (x - px) / 2, y, x, y);
  }
  const linePath = new Path2D();
  // reuse via manual path
  g.lineTo(gx + gw, gy + gh);
  g.lineTo(gx, gy + gh);
  g.closePath();
  g.fillStyle = lin(g, 0, gy, 0, gy + gh, [[0, "rgba(18,168,121,0.3)"], [1, "rgba(18,168,121,0)"]]);
  g.fill();
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const [px, py] = pts[i - 1];
    const [x, y] = pts[i];
    g.bezierCurveTo(px + (x - px) / 2, py, px + (x - px) / 2, y, x, y);
  }
  g.strokeStyle = "#12a879";
  g.lineWidth = 7 * s;
  g.lineJoin = "round";
  g.lineCap = "round";
  g.stroke();
  pts.forEach(([x, y], i) => {
    circle(g, x, y, 11 * s, "#ffffff", "#12a879", 6 * s);
    if (i === pts.length - 1) {
      circle(g, x, y, 20 * s, "rgba(18,168,121,0.18)");
      circle(g, x, y, 12 * s, "#12a879", "#ffffff", 5 * s);
    }
  });

  // side donut card
  const dx = mx + cw + 30 * s;
  const dw = mw - cw - 30 * s;
  g.save();
  g.shadowColor = "rgba(20,60,48,0.08)";
  g.shadowBlur = 44 * s;
  g.shadowOffsetY = 16 * s;
  rr(g, dx, cy, dw, ch, 30 * s, "#ffffff");
  g.restore();
  g.fillStyle = "#10231d";
  g.font = `700 ${Math.round(32 * s)}px Inter, Segoe UI, sans-serif`;
  g.fillText("Output formats", dx + 40 * s, cy + 64 * s);
  const dcx = dx + dw / 2;
  const dcy = cy + ch * 0.46;
  const dr = Math.min(dw * 0.29, ch * 0.24);
  const segs = [[0.52, "#12a879"], [0.28, "#2dd4bf"], [0.12, "#84e3c4"], [0.08, "#d9e9e2"]];
  let a = -Math.PI / 2;
  segs.forEach(([v, col]) => {
    g.beginPath();
    g.arc(dcx, dcy, dr, a + 0.03, a + v * TAU - 0.03);
    g.strokeStyle = col;
    g.lineWidth = dr * 0.32;
    g.lineCap = "butt";
    g.stroke();
    a += v * TAU;
  });
  g.fillStyle = "#10231d";
  g.textAlign = "center";
  g.font = `700 ${Math.round(56 * s)}px Inter, Segoe UI, sans-serif`;
  g.fillText("86%", dcx, dcy + 8 * s);
  g.fillStyle = "#6e857d";
  g.font = `500 ${Math.round(21 * s)}px Inter, Segoe UI, sans-serif`;
  g.fillText("JPEG export", dcx, dcy + 46 * s);
  g.textAlign = "left";
  const legend = [["JPEG", "52%", "#12a879"], ["WebP", "28%", "#2dd4bf"], ["PNG", "12%", "#84e3c4"], ["Original", "8%", "#cfe0d9"]];
  legend.forEach(([name, val, col], i) => {
    const ly = cy + ch - 190 * s + i * 40 * s;
    circle(g, dx + 52 * s, ly, 9 * s, col);
    g.fillStyle = "#33473f";
    g.font = `600 ${Math.round(21 * s)}px Inter, Segoe UI, sans-serif`;
    g.fillText(name, dx + 76 * s, ly + 7 * s);
    g.fillStyle = "#6e857d";
    g.textAlign = "right";
    g.fillText(val, dx + dw - 44 * s, ly + 7 * s);
    g.textAlign = "left";
  });

  // top-right floating toast
  g.save();
  g.shadowColor = "rgba(10,40,32,0.22)";
  g.shadowBlur = 40 * s;
  g.shadowOffsetY = 16 * s;
  rr(g, w - 520 * s, 52 * s, 440 * s, 88 * s, 24 * s, "#0e211c");
  g.restore();
  circle(g, w - 474 * s, 96 * s, 18 * s, "#2bd3a1");
  g.strokeStyle = "#04231a";
  g.lineWidth = 5 * s;
  g.beginPath();
  g.moveTo(w - 483 * s, 96 * s);
  g.lineTo(w - 476 * s, 103 * s);
  g.lineTo(w - 464 * s, 89 * s);
  g.stroke();
  g.fillStyle = "#eafff6";
  g.font = `600 ${Math.round(23 * s)}px Inter, Segoe UI, sans-serif`;
  g.fillText("Batch complete — 8 images saved", w - 440 * s, 96 * s);
  g.fillStyle = "#7fa99b";
  g.font = `500 ${Math.round(19 * s)}px Inter, Segoe UI, sans-serif`;
  g.fillText("4.8 GB saved this month", w - 440 * s, 122 * s);

  grain(g, w, h, 0.05);
}

/* --------------------------------------------------------- avatar --------- */

function drawAvatar(g, w, h) {
  g.fillStyle = lin(g, 0, 0, w, h, [[0, "#1ea283"], [0.55, "#0f7667"], [1, "#0a4a4c"]]);
  g.fillRect(0, 0, w, h);
  g.fillStyle = rgrad(g, w * 0.28, h * 0.22, 10, w * 0.62, [[0, "rgba(140,255,214,0.5)"], [1, "rgba(140,255,214,0)"]]);
  g.fillRect(0, 0, w, h);
  // decorative circles
  circle(g, w * 0.86, h * 0.16, w * 0.2, "rgba(255,255,255,0.06)");
  circle(g, w * 0.9, h * 0.2, w * 0.1, "rgba(255,255,255,0.08)");
  leaf(g, w * 0.06, h * 0.78, w * 0.2, -0.55, "rgba(9,50,44,0.55)");
  leaf(g, w * 0.94, h * 0.82, w * 0.2, Math.PI + 0.55, "rgba(9,50,44,0.55)");

  // shoulders
  g.fillStyle = "#efe4d2";
  g.beginPath();
  g.moveTo(w * 0.1, h);
  g.bezierCurveTo(w * 0.12, h * 0.78, w * 0.3, h * 0.7, w * 0.4, h * 0.67);
  g.lineTo(w * 0.6, h * 0.67);
  g.bezierCurveTo(w * 0.7, h * 0.7, w * 0.88, h * 0.78, w * 0.9, h);
  g.closePath();
  g.fill();
  g.fillStyle = "rgba(180,160,130,0.35)";
  poly(g, [[w * 0.4, h * 0.67], [w * 0.5, h * 0.8], [w * 0.6, h * 0.67], [w * 0.54, h * 0.66], [w * 0.5, h * 0.72], [w * 0.46, h * 0.66]], "rgba(190,168,136,0.55)");

  // neck
  rr(g, w * 0.435, h * 0.56, w * 0.13, h * 0.16, 30, lin(g, 0, h * 0.56, 0, h * 0.72, [[0, "#c98f6c"], [0.45, "#e6b28c"], [1, "#d59f79"]]));

  // head
  g.fillStyle = lin(g, w * 0.32, h * 0.2, w * 0.7, h * 0.62, [[0, "#f2c6a2"], [0.6, "#e8b58d"], [1, "#d49b73"]]);
  g.beginPath();
  g.ellipse(w * 0.5, h * 0.41, w * 0.165, h * 0.195, 0, 0, TAU);
  g.fill();

  // hair
  g.fillStyle = "#241711";
  g.beginPath();
  g.ellipse(w * 0.5, h * 0.325, w * 0.185, h * 0.17, 0, Math.PI * 0.98, Math.PI * 2.02);
  g.bezierCurveTo(w * 0.66, h * 0.29, w * 0.64, h * 0.4, w * 0.655, h * 0.45);
  g.bezierCurveTo(w * 0.66, h * 0.36, w * 0.6, h * 0.29, w * 0.5, h * 0.3);
  g.bezierCurveTo(w * 0.4, h * 0.29, w * 0.34, h * 0.36, w * 0.345, h * 0.45);
  g.bezierCurveTo(w * 0.36, h * 0.4, w * 0.34, h * 0.29, w * 0.315, h * 0.325);
  g.closePath();
  g.fill();
  // soft fringe
  g.beginPath();
  g.ellipse(w * 0.47, h * 0.292, w * 0.16, h * 0.055, -0.16, 0, TAU);
  g.fill();

  // face
  g.strokeStyle = "#3a261c";
  g.lineCap = "round";
  g.lineWidth = 8;
  // brows
  g.beginPath();
  g.moveTo(w * 0.44, h * 0.385);
  g.quadraticCurveTo(w * 0.46, h * 0.375, w * 0.48, h * 0.385);
  g.moveTo(w * 0.52, h * 0.385);
  g.quadraticCurveTo(w * 0.54, h * 0.375, w * 0.56, h * 0.385);
  g.stroke();
  // closed smiling eyes
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(w * 0.438, h * 0.425);
  g.quadraticCurveTo(w * 0.46, h * 0.41, w * 0.482, h * 0.425);
  g.moveTo(w * 0.518, h * 0.425);
  g.quadraticCurveTo(w * 0.54, h * 0.41, w * 0.562, h * 0.425);
  g.stroke();
  // nose
  g.lineWidth = 6;
  g.strokeStyle = "rgba(150,92,62,0.75)";
  g.beginPath();
  g.moveTo(w * 0.5, h * 0.435);
  g.quadraticCurveTo(w * 0.49, h * 0.47, w * 0.505, h * 0.475);
  g.stroke();
  // smile
  g.strokeStyle = "#8c3f34";
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(w * 0.462, h * 0.505);
  g.quadraticCurveTo(w * 0.5, h * 0.548, w * 0.538, h * 0.505);
  g.stroke();
  // blush
  circle(g, w * 0.42, h * 0.47, w * 0.032, "rgba(232,120,100,0.28)");
  circle(g, w * 0.58, h * 0.47, w * 0.032, "rgba(232,120,100,0.28)");

  // earring
  circle(g, w * 0.665, h * 0.475, 13, "#ffd98a");

  vignette(g, w, h, 0.3);
  grain(g, w, h, 0.1);
}

/* -------------------------------------------------------- panorama -------- */

function drawPanorama(g, w, h) {
  const rand = mulberry(77);
  g.fillStyle = lin(g, 0, 0, 0, h, [
    [0, "#a9cde8"],
    [0.34, "#d3e6f4"],
    [0.6, "#ffe8d2"],
    [1, "#ffd6b0"],
  ]);
  g.fillRect(0, 0, w, h);

  // sun
  const sx = w * 0.71;
  const sy = h * 0.42;
  g.fillStyle = rgrad(g, sx, sy, 10, h * 0.75, [[0, "rgba(255,244,214,0.9)"], [0.35, "rgba(255,214,160,0.35)"], [1, "rgba(255,214,160,0)"]]);
  g.fillRect(0, 0, w, h);
  circle(g, sx, sy, h * 0.075, "#fff8e6");

  // clouds
  for (let i = 0; i < 9; i++) {
    const cx = rand() * w;
    const cy = h * (0.08 + rand() * 0.3);
    const cw = w * (0.05 + rand() * 0.09);
    const chh = h * (0.022 + rand() * 0.03);
    g.fillStyle = `rgba(255,255,255,${(0.25 + rand() * 0.3).toFixed(2)})`;
    g.beginPath();
    g.ellipse(cx, cy, cw, chh, 0, 0, TAU);
    g.ellipse(cx + cw * 0.6, cy + chh * 0.4, cw * 0.7, chh * 0.8, 0, 0, TAU);
    g.fill();
  }

  // mountain layers
  const layers = [
    { base: 0.78, col: "#b3c9da", pts: [[0, 0.42], [0.08, 0.34], [0.14, 0.4], [0.22, 0.26], [0.3, 0.39], [0.37, 0.33], [0.45, 0.44], [0.53, 0.36], [0.6, 0.42], [0.68, 0.3], [0.76, 0.4], [0.84, 0.33], [0.92, 0.41], [1, 0.36]] },
    { base: 0.86, col: "#86a7bd", pts: [[0, 0.5], [0.07, 0.44], [0.15, 0.52], [0.23, 0.42], [0.31, 0.54], [0.4, 0.46], [0.48, 0.56], [0.57, 0.47], [0.65, 0.55], [0.73, 0.45], [0.81, 0.55], [0.9, 0.47], [1, 0.52]] },
    { base: 0.95, col: "#4d7f8d", pts: [[0, 0.62], [0.1, 0.56], [0.17, 0.64], [0.26, 0.5], [0.34, 0.62], [0.43, 0.55], [0.5, 0.66], [0.6, 0.56], [0.68, 0.65], [0.78, 0.54], [0.86, 0.64], [0.94, 0.58], [1, 0.63]] },
  ];
  layers.forEach((layer, li) => {
    g.beginPath();
    g.moveTo(0, h);
    layer.pts.forEach(([x, y]) => g.lineTo(x * w, y * h));
    g.lineTo(w, h);
    g.closePath();
    g.fillStyle = lin(g, 0, h * 0.25, 0, h, li === 2 ? [[0, layer.col], [1, "#285863"]] : [[0, layer.col], [1, li === 0 ? "#c2d5e2" : "#9bb8c8"]]);
    g.fill();
    // snow caps on tallest peaks
    layer.pts.forEach(([x, y], i) => {
      if (y > 0.52) return;
      const px = x * w;
      const py = y * h;
      const sw = w * (0.018 + (0.5 - y) * 0.06);
      g.fillStyle = "rgba(255,255,255,0.78)";
      poly(g, [[px, py], [px + sw * 0.55, py + h * 0.05], [px + sw * 0.14, py + h * 0.038], [px + sw * 0.02, py + h * 0.062], [px - sw * 0.16, py + h * 0.04], [px - sw * 0.5, py + h * 0.052]], "rgba(255,255,255,0.8)");
    });
    // mist
    g.fillStyle = lin(g, 0, layer.base * h - 40, 0, layer.base * h + 80, [[0, "rgba(255,255,255,0)"], [0.5, "rgba(255,255,255,0.28)"], [1, "rgba(255,255,255,0)"]]);
    g.fillRect(0, layer.base * h - 40, w, 120);
  });

  // foreground lake
  g.fillStyle = lin(g, 0, h * 0.86, 0, h, [[0, "#1d4c58"], [1, "#0d2e3a"]]);
  g.fillRect(0, h * 0.87, w, h * 0.13);
  // reflection streaks
  for (let i = 0; i < 60; i++) {
    const y = h * (0.88 + rand() * 0.11);
    const x = rand() * w;
    const len = w * (0.015 + rand() * 0.05);
    g.fillStyle = `rgba(255,236,208,${(0.06 + rand() * 0.16).toFixed(3)})`;
    g.beginPath();
    g.roundRect(x, y, len, 4, 4);
    g.fill();
  }
  // pine tree line
  for (let i = 0; i < 70; i++) {
    const x = rand() * w;
    const baseY = h * 0.885;
    const size = h * (0.03 + rand() * 0.045);
    const col = i % 3 === 0 ? "#0d2f36" : i % 3 === 1 ? "#113a42" : "#17464d";
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x, baseY - size * 2.2);
    g.lineTo(x + size * 0.62, baseY);
    g.lineTo(x - size * 0.62, baseY);
    g.closePath();
    g.fill();
  }

  // birds
  g.strokeStyle = "rgba(30,50,66,0.75)";
  g.lineWidth = 4;
  g.lineCap = "round";
  [[0.3, 0.24, 1], [0.34, 0.28, 0.7], [0.38, 0.2, 0.8], [0.42, 0.26, 0.6]].forEach(([x, y, s]) => {
    const px = x * w;
    const py = y * h;
    const k = 16 * s;
    g.beginPath();
    g.moveTo(px - k, py);
    g.quadraticCurveTo(px - k * 0.45, py - k * 0.6, px, py);
    g.quadraticCurveTo(px + k * 0.45, py - k * 0.6, px + k, py);
    g.stroke();
  });

  vignette(g, w, h, 0.2);
  grain(g, w, h, 0.2);
}

/* -------------------------------------------------------------- catalog --- */

export const SAMPLES = [
  { name: "hero-banner.jpg", type: "image/jpeg", quality: 0.93, width: 3200, height: 1800, draw: drawHero, note: "Dawn ridge landscape" },
  { name: "product-shot-02.png", type: "image/png", quality: 1, width: 1600, height: 1600, draw: drawProduct, note: "Serum bottle on podium" },
  { name: "team-retreat.webp", type: "image/webp", quality: 0.94, width: 2400, height: 1600, draw: drawBeach, note: "Sunset palms" },
  { name: "coffee-pour.jpg", type: "image/jpeg", quality: 0.93, width: 1200, height: 1800, draw: drawCoffee, note: "Flat-lay latte" },
  { name: "storefront-sign.png", type: "image/png", quality: 1, width: 2400, height: 1600, draw: drawStorefront, note: "Neon studio sign" },
  { name: "screenshot-dashboard.png", type: "image/png", quality: 1, width: 2800, height: 1800, draw: drawDashboard, note: "Analytics UI" },
  { name: "profile-avatar.jpg", type: "image/jpeg", quality: 0.92, width: 800, height: 800, draw: drawAvatar, note: "Portrait illustration" },
  { name: "alpine-panorama.jpg", type: "image/jpeg", quality: 0.93, width: 3600, height: 1200, draw: drawPanorama, note: "Wide mountain range" },
];

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not encode " + type))), type, quality);
  });
}

/** Paint one sample at full resolution and return it as a File. */
export async function generateSample(spec, index = 0) {
  const canvas = document.createElement("canvas");
  canvas.width = spec.width;
  canvas.height = spec.height;
  const g = canvas.getContext("2d");
  spec.draw(g, spec.width, spec.height);
  const blob = await canvasToBlob(canvas, spec.type, spec.quality);
  canvas.width = canvas.height = 0;
  const ext = spec.name.split(".").pop();
  const mime = ext === "jpg" ? "image/jpeg" : ext === "png" ? "image/png" : "image/" + ext;
  const file = new File([blob], spec.name, { type: mime, lastModified: 1767000000000 + index * 60000 });
  return file;
}
