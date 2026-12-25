// Leaves: whole crowns of them, built clump by clump and lit from the upper
// left, and the lobed leaf of the vine. Crowns are drawn once and kept.

import { rng } from '../engine/util.js';

const TAU = Math.PI * 2;
const parse = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`;

export const GREENS = { dark: '#22401f', mid: '#4a7532', lit: '#9bb85a' };

// A crown centred on (cx, cy), rx by ry: a ragged dark mass, then clumps of
// leaves over it, each bright where it faces the sun and dark beneath.
export function canopy(c, cx, cy, rx, ry, { seed = 1, dark = GREENS.dark, mid = GREENS.mid, lit = GREENS.lit, leaf = 7, clumps = 13, thick = 1 } = {}) {
  const r = rng(seed * 379 + 11);
  const D = parse(dark);
  const M = parse(mid);
  const L = parse(lit);
  const cl = [];
  for (let i = 0; i < clumps; i++) {
    const a = (i / clumps) * TAU * 2.4 + r() * 0.6;
    const k = Math.sqrt((i + 0.5) / clumps) * 0.72;
    cl.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k, Math.min(rx, ry) * (0.36 + r() * 0.2)]);
  }
  const put = (x, y, s, rot, col) => {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, s, s * 0.52, rot, 0, TAU);
    c.fill();
  };
  // the mass, and the leaves that break its edge
  for (const [x, y, rad] of cl) {
    c.fillStyle = mix(D, M, 0.08);
    c.beginPath();
    c.arc(x + 2, y + 4, rad * 0.86, 0, TAU);
    c.fill();
    const n = Math.round(rad * 1.1 * thick);
    for (let i = 0; i < n; i++) {
      const a = r() * TAU;
      const d = rad * (0.78 + r() * 0.32);
      put(x + 2 + Math.cos(a) * d, y + 4 + Math.sin(a) * d, leaf * (0.7 + r() * 0.6), a + r() - 0.5, mix(D, M, r() * 0.3));
    }
  }
  // the clumps, lowest and furthest from the sun first
  cl.sort((p, q) => q[1] - p[1] + (q[0] - p[0]) * 0.3);
  for (const [x, y, rad] of cl) {
    const hi = 1 - Math.min(1, Math.max(0, (y - (cy - ry)) / (2 * ry))); // the crown's own top catches more
    const n = Math.round(rad * rad * 0.055 * thick * (49 / (leaf * leaf)));
    for (let i = 0; i < n; i++) {
      const a = r() * TAU;
      const d = rad * Math.sqrt(r()) * 1.02;
      const ox = Math.cos(a) * d;
      const oy = Math.sin(a) * d;
      const face = (-ox * 0.55 - oy * 0.85) / rad; // -1 under it, 1 on top
      const k = 0.42 + face * 0.42 + (hi - 0.4) * 0.35 + (r() - 0.5) * 0.24;
      const col = k < 0.5 ? mix(D, M, Math.max(0, k * 2)) : mix(M, L, Math.min(1, (k - 0.5) * 2));
      put(x + ox, y + oy, leaf * (0.65 + r() * 0.6), a + (r() - 0.5) * 1.6, col);
    }
  }
}

// A crown kept on its own canvas; `at` draws it, its middle at (x, y).
const KEPT = new Map();
export function crownImage(rx, ry, opts) {
  const key = `${rx}|${ry}|${JSON.stringify(opts)}`;
  let cv = KEPT.get(key);
  if (!cv) {
    const pad = 16;
    const k = 1.2;
    cv = document.createElement('canvas');
    cv.width = Math.ceil((rx + pad) * 2 * k);
    cv.height = Math.ceil((ry + pad) * 2 * k);
    const c = cv.getContext('2d');
    c.setTransform(k, 0, 0, k, (rx + pad) * k, (ry + pad) * k);
    canopy(c, 0, 0, rx, ry, opts);
    cv.pad = pad;
    if (KEPT.size > 60) KEPT.clear();
    KEPT.set(key, cv);
  }
  return cv;
}
export function drawCrown(c, x, y, rx, ry, opts, s = 1) {
  const cv = crownImage(rx, ry, opts);
  c.drawImage(cv, x - (rx + cv.pad) * s, y - (ry + cv.pad) * s, (rx + cv.pad) * 2 * s, (ry + cv.pad) * 2 * s);
}

// A vine leaf: five lobes, the stalk at the origin, pointing down its own
// length; `s` from stalk to tip.
export function vineLeaf(c, s) {
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(-s * 0.18, -s * 0.2, -s * 0.5, -s * 0.12, -s * 0.52, s * 0.14);
  c.lineTo(-s * 0.4, s * 0.24);
  c.bezierCurveTo(-s * 0.62, s * 0.3, -s * 0.6, s * 0.56, -s * 0.44, s * 0.66);
  c.lineTo(-s * 0.24, s * 0.6);
  c.bezierCurveTo(-s * 0.22, s * 0.84, -s * 0.08, s * 0.94, 0, s);
  c.bezierCurveTo(s * 0.08, s * 0.94, s * 0.22, s * 0.84, s * 0.24, s * 0.6);
  c.lineTo(s * 0.44, s * 0.66);
  c.bezierCurveTo(s * 0.6, s * 0.56, s * 0.62, s * 0.3, s * 0.4, s * 0.24);
  c.lineTo(s * 0.52, s * 0.14);
  c.bezierCurveTo(s * 0.5, -s * 0.12, s * 0.18, -s * 0.2, 0, 0);
  c.fill();
}
export function leafVeins(c, s, col = 'rgba(30,50,16,0.4)') {
  c.strokeStyle = col;
  c.lineWidth = Math.max(0.5, s * 0.035);
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(0, s * 0.86);
  for (const d of [-1, 1]) {
    c.moveTo(0, s * 0.04);
    c.lineTo(d * s * 0.4, s * 0.1);
    c.moveTo(0, s * 0.14);
    c.lineTo(d * s * 0.42, s * 0.5);
  }
  c.stroke();
}
