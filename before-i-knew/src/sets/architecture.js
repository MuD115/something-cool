// The town's fabric, up close: windows with their frames, glass and
// shutters; what years of weather, wiring and shelling have left on a wall;
// the street in front, from the doorsteps to the middle of the road; alleys
// running away from us; and the town behind, one layer paler than the next.
//
// Almost everything here is drawn once into a canvas and reused, so it can
// afford to be careful. Light comes from the upper left, as the sun does.

import { rng, lerp, clamp } from '../engine/util.js';

const TAU = Math.PI * 2;
const rgbOf = (h) => {
  if (h[0] === '#') return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  return h.match(/[\d.]+/g).slice(0, 3).map(Number);
};
const css = ([r, g, b], a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
export const blend = (a, b, k) => {
  const A = rgbOf(a);
  const B = rgbOf(b);
  return css(A.map((v, i) => lerp(v, B[i], k)));
};
const tone = (h, k) => css(rgbOf(h).map((v) => clamp(v * k, 0, 255)));

// ------------------------------------------------------------- a wall's --
// How each building was finished, and by whom: its render's own warmth, the
// colour of its joinery, whether its ground floor was painted.
const RENDER = [
  [1.04, 0.99, 0.9], // sand
  [1.08, 0.95, 0.84], // a faded peach
  [0.94, 0.98, 0.96], // grey-green distemper
  [1.05, 1.03, 0.97], // old whitewash
  [1.06, 0.98, 0.82], // ochre
  [0.95, 0.97, 1.02], // a blue nearly gone
  [1.0, 0.94, 0.9], // brick dust
];
const JOINERY = ['#d8d2c4', '#5b4433', '#40584f', '#48647a', '#8a7a62', '#6b6d6a'];
const SHUTTER = ['#8f7f66', '#5f7468', '#5c7488', '#a59880', '#7b5d47', '#86897f'];
export function finish(seed) {
  const r = rng(seed * 211 + 17);
  return {
    render: RENDER[Math.floor(r() * RENDER.length)],
    joinery: JOINERY[Math.floor(r() * JOINERY.length)],
    shutter: SHUTTER[Math.floor(r() * SHUTTER.length)],
    leaves: r() < 0.34, // louvred leaves either side, or a roller in a box
    surround: Math.floor(r() * 3), // a stone architrave, a concrete lintel, or none
    dado: r() < 0.5 ? ['#7d6a55', '#6f7b78', '#8a6656', '#756f60', '#66727c'][Math.floor(r() * 5)] : null,
  };
}
// the render's own colour, over a wall's (whatever hour it's painted for)
export function tinted(color, seed) {
  const t = finish(seed).render;
  const c = rgbOf(color);
  return `#${c.map((v, i) => Math.round(clamp(v * t[i], 0, 255)).toString(16).padStart(2, '0')).join('')}`;
}

// The joinery of a window: an outer frame, two casements and a light over.
export function windowFrame(c, [x, y, w, h], color, { transom = 0.26 } = {}) {
  c.fillStyle = color;
  const ty = y + h * transom;
  c.fillRect(x, y, 3.5, h);
  c.fillRect(x + w - 3.5, y, 3.5, h);
  c.fillRect(x, y, w, 3.5);
  c.fillRect(x, y + h - 4, w, 4);
  c.fillRect(x + w / 2 - 2.2, ty, 4.4, h * (1 - transom));
  c.fillRect(x, ty - 1.8, w, 3.6);
  // each member's lit edge and its shadow
  c.fillStyle = 'rgba(255,250,235,0.22)';
  c.fillRect(x + w / 2 - 2.2, ty, 1, h * (1 - transom));
  c.fillRect(x + 3.5, ty - 1.8, w - 7, 1);
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.fillRect(x + w / 2 + 2.2, ty + 2, 1.2, h * (1 - transom) - 6);
  c.fillRect(x + 3.5, ty + 1.8, w - 7, 1.4);
}

// Glass, where there still is some: the sky in it, a crack, the tape people
// put across to hold it together when it goes.
function glazing(c, [x, y, w, h], q) {
  const ty = y + h * 0.26;
  const panes = [
    [x + 3.5, y + 3.5, w - 7, h * 0.26 - 5],
    [x + 3.5, ty + 2, w / 2 - 5.7, h * 0.74 - 6],
    [x + w / 2 + 2.2, ty + 2, w / 2 - 5.7, h * 0.74 - 6],
  ];
  const taped = q() < 0.3;
  for (const [px, py, pw, ph] of panes) {
    const k = q();
    if (k < 0.32) continue; // gone
    c.save();
    c.beginPath();
    if (k < 0.55) {
      // what's left in the frame, in points
      c.moveTo(px, py);
      c.lineTo(px + pw * 0.7, py);
      c.lineTo(px + pw * 0.38, py + ph * 0.22);
      c.lineTo(px + pw * 0.3, py + ph * 0.55);
      c.lineTo(px + pw * 0.12, py + ph * 0.62);
      c.lineTo(px, py + ph);
    } else c.rect(px, py, pw, ph);
    c.clip();
    const g = c.createLinearGradient(px, py, px + pw * 0.8, py + ph);
    g.addColorStop(0, 'rgba(186,204,216,0.5)');
    g.addColorStop(0.42, 'rgba(150,170,184,0.26)');
    g.addColorStop(0.43, 'rgba(120,138,150,0.12)');
    g.addColorStop(1, 'rgba(120,130,138,0.2)');
    c.fillStyle = g;
    c.fillRect(px, py, pw, ph);
    if (k > 0.86) {
      // starred by a splinter
      c.strokeStyle = 'rgba(235,240,244,0.5)';
      c.lineWidth = 0.7;
      const sx = px + pw * (0.3 + q() * 0.4);
      const sy = py + ph * (0.3 + q() * 0.4);
      for (let i = 0; i < 7; i++) {
        const a = q() * TAU;
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(sx + Math.cos(a) * pw, sy + Math.sin(a) * pw);
        c.stroke();
      }
    }
    if (taped && k > 0.55) {
      c.strokeStyle = 'rgba(196,176,138,0.75)';
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(px + pw, py + ph);
      c.moveTo(px + pw, py);
      c.lineTo(px, py + ph);
      c.stroke();
    }
    c.restore();
  }
}

// The slats of a shutter: each one a lit lip over a dark gap.
function slats(c, x, y, w, h, color, pitch = 5) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
  for (let s = y + 1; s < y + h - 1; s += pitch) {
    c.fillStyle = 'rgba(255,250,235,0.16)';
    c.fillRect(x, s, w, 1.2);
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.fillRect(x, s + pitch - 1.6, w, 1.6);
  }
}

// A whole window in its opening. `room(c)` paints what's behind it.
// kinds: 'glass', 'shutter', 'sheet', 'blocks', 'grille'
export function windowIn(c, rect, kind, style, seed, room) {
  const [x, y, w, h] = rect;
  const q = rng(seed * 57 + 11);
  // the surround, standing a little proud of the wall
  if (style.surround === 0) {
    c.fillStyle = 'rgba(0,0,0,0.2)';
    c.fillRect(x - 5, y - 6, w + 14, h + 11);
    c.fillStyle = 'rgba(232,220,196,0.62)';
    c.fillRect(x - 8, y - 9, w + 16, h + 12);
    c.strokeStyle = 'rgba(70,56,42,0.25)';
    c.lineWidth = 1;
    c.strokeRect(x - 4, y - 5, w + 8, h + 8);
    c.fillStyle = 'rgba(255,250,235,0.35)';
    c.fillRect(x - 8, y - 9, w + 16, 1.4);
  } else if (style.surround === 1) {
    c.fillStyle = 'rgba(30,22,16,0.3)';
    c.fillRect(x - 9, y - 2, w + 20, 5);
    c.fillStyle = 'rgba(198,188,168,0.75)';
    c.fillRect(x - 11, y - 14, w + 22, 13);
    c.fillStyle = 'rgba(255,250,235,0.3)';
    c.fillRect(x - 11, y - 14, w + 22, 1.4);
  } else {
    c.strokeStyle = 'rgba(235,226,206,0.35)';
    c.lineWidth = 2.5;
    c.strokeRect(x - 1.2, y - 1.2, w + 2.4, h + 2.4);
  }
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.fillStyle = '#1d1814';
  c.fillRect(x, y, w, h);
  if (kind === 'glass' || kind === 'grille') {
    room?.(c);
    // someone's curtain
    if (q() < 0.42) {
      const cc = ['#a08468', '#74858a', '#b3a27c', '#8a6574', '#c4b8a0'][Math.floor(q() * 5)];
      const cw = w * (0.24 + q() * 0.26);
      const lft = q() < 0.5;
      c.fillStyle = cc;
      const cx = lft ? x + 2 : x + w - cw - 2;
      c.beginPath();
      c.moveTo(cx, y);
      c.lineTo(cx + cw, y);
      c.quadraticCurveTo(cx + cw * (lft ? 0.7 : 1), y + h * 0.6, cx + cw * (lft ? 0.82 : 1), y + h);
      c.lineTo(cx + (lft ? 0 : cw * 0.18), y + h);
      c.quadraticCurveTo(cx + (lft ? 0 : cw * 0.3), y + h * 0.6, cx, y);
      c.fill();
      for (let i = 1; i < 5; i++) {
        c.fillStyle = i % 2 ? 'rgba(0,0,0,0.16)' : 'rgba(255,250,235,0.1)';
        c.fillRect(cx + (cw * i) / 5, y, 2, h);
      }
    }
    windowFrame(c, rect, style.joinery);
    glazing(c, rect, q);
  } else if (kind === 'blocks') {
    // bricked up, in a hurry
    c.fillStyle = '#8b857a';
    c.fillRect(x, y, w, h);
    for (let row = 0, yy = y + h - 20; yy > y - 20; yy -= 20, row++) {
      for (let xx = x - (row % 2 ? 19 : 0); xx < x + w; xx += 38) {
        const k = 0.88 + q() * 0.2;
        c.fillStyle = css([141 * k, 135 * k, 124 * k]);
        c.fillRect(xx + 1.2, yy + 1.2, 36, 18);
        c.fillStyle = 'rgba(255,250,235,0.12)';
        c.fillRect(xx + 1.2, yy + 1.2, 36, 1.4);
        c.fillStyle = 'rgba(0,0,0,0.18)';
        c.fillRect(xx + 1.2, yy + 17.5, 36, 1.7);
      }
    }
  } else if (kind === 'sheet') {
    // plastic sheeting, nailed on battens, bellied by the draught
    room?.(c);
    const g = c.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, 'rgba(206,212,214,0.78)');
    g.addColorStop(0.5, 'rgba(158,168,174,0.68)');
    g.addColorStop(1, 'rgba(184,190,192,0.76)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + w, y);
    c.lineTo(x + w, y + h * 0.98);
    c.quadraticCurveTo(x + w * 0.55, y + h * 0.9, x, y + h);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.3)';
    c.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      const sx = x + w * q();
      c.beginPath();
      c.moveTo(sx, y);
      c.quadraticCurveTo(sx + (q() - 0.5) * 30, y + h * 0.5, sx + (q() - 0.5) * 44, y + h);
      c.stroke();
    }
    c.fillStyle = '#6a5540';
    c.fillRect(x, y, w, 4);
    c.fillRect(x + w * 0.48, y, 3.5, h);
  }
  // the wall's own shade in the opening: under the lintel, and down the
  // side the sun can't get round
  const top = c.createLinearGradient(0, y, 0, y + 26);
  top.addColorStop(0, 'rgba(8,6,5,0.72)');
  top.addColorStop(0.35, 'rgba(8,6,5,0.4)');
  top.addColorStop(1, 'rgba(8,6,5,0)');
  c.fillStyle = top;
  c.fillRect(x, y, w, 26);
  const sd = c.createLinearGradient(x, 0, x + 17, 0);
  sd.addColorStop(0, 'rgba(8,6,5,0.6)');
  sd.addColorStop(1, 'rgba(8,6,5,0)');
  c.fillStyle = sd;
  c.fillRect(x, y, 17, h);
  c.fillStyle = 'rgba(226,212,184,0.5)'; // the far reveal, lit
  c.fillRect(x + w - 3, y + 5, 3, h - 5);
  c.restore();

  if (kind === 'shutter') {
    const down = h * (0.45 + q() * 0.55);
    // (a roller, let down as far as it'll go; the box it lives in)
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    const lean = q() < 0.25 ? (q() - 0.5) * 0.09 : 0;
    c.translate(x + w / 2, y);
    c.rotate(lean);
    slats(c, -w / 2 - 3, 0, w + 6, down, style.shutter);
    c.fillStyle = tone(style.shutter, 0.7);
    c.fillRect(-w / 2 - 3, down - 5, w + 6, 5);
    c.fillStyle = 'rgba(0,0,0,0.4)';
    c.fillRect(-w / 2 - 3, down, w + 6, 6);
    if (q() < 0.5) {
      // a dent, or a slat or two gone
      c.fillStyle = 'rgba(20,15,12,0.85)';
      c.fillRect(-w * 0.3, down * (0.3 + q() * 0.4), w * (0.3 + q() * 0.3), 4.5);
    }
    c.restore();
    const sh = c.createLinearGradient(0, y, 0, y + 14);
    sh.addColorStop(0, 'rgba(8,6,5,0.5)');
    sh.addColorStop(1, 'rgba(8,6,5,0)');
    c.fillStyle = sh;
    c.fillRect(x, y, w, 14);
  }
  // louvred leaves folded back on the wall
  if (style.leaves && kind !== 'blocks' && kind !== 'shutter') {
    const lw = Math.min(w * 0.4, 26);
    for (const s of [-1, 1]) {
      if (q() < 0.18) continue; // blown off
      const hang = q() < 0.2 ? (q() - 0.3) * 0.16 * s : 0;
      c.save();
      c.translate(s < 0 ? x - 3 : x + w + 3, y);
      c.rotate(hang);
      const lx = s < 0 ? -lw : 0;
      c.fillStyle = 'rgba(20,14,10,0.3)';
      c.fillRect(lx + 4, 3, lw, h);
      c.fillStyle = tone(style.shutter, 0.92);
      c.fillRect(lx, -1, lw, h + 1);
      slats(c, lx + 3, 4, lw - 6, h * 0.46, style.shutter, 4);
      slats(c, lx + 3, h * 0.54, lw - 6, h * 0.42, style.shutter, 4);
      c.restore();
    }
  }
  // the sill: a slab of stone, its shadow, and where the rain runs off it
  c.fillStyle = 'rgba(28,20,14,0.34)';
  c.fillRect(x - 6, y + h + 5, w + 16, 5);
  c.fillStyle = '#b9ad97';
  c.fillRect(x - 8, y + h - 1, w + 16, 6.5);
  c.fillStyle = 'rgba(255,250,235,0.5)';
  c.fillRect(x - 8, y + h - 1, w + 16, 1.4);
  c.fillStyle = 'rgba(0,0,0,0.22)';
  c.fillRect(x - 8, y + h + 4, w + 16, 1.5);
  for (const s of [0.02, 0.9]) stain(c, x + w * s, y + h + 7, 7 + q() * 6, 40 + q() * 50, 0.2, q);
  // things people keep on a sill
  const on = q();
  if (kind !== 'blocks' && on < 0.16) {
    const px = x + w * (0.2 + q() * 0.5);
    c.fillStyle = '#94583a';
    c.beginPath();
    c.moveTo(px - 8, y + h - 14);
    c.lineTo(px + 8, y + h - 14);
    c.lineTo(px + 6, y + h - 1);
    c.lineTo(px - 6, y + h - 1);
    c.fill();
    c.fillStyle = 'rgba(255,240,220,0.25)';
    c.fillRect(px - 8, y + h - 14, 16, 2);
    for (let i = 0; i < 9; i++) {
      c.fillStyle = ['#5d7440', '#718a4c', '#4c6236'][i % 3];
      c.beginPath();
      c.ellipse(px + (q() - 0.5) * 20, y + h - 18 - q() * 16, 4.6, 2.6, q() * 3, 0, TAU);
      c.fill();
    }
  } else if (kind === 'glass' && on < 0.28) {
    // a rug hung out to air
    const rw = w * 0.5;
    const rx = x + w * 0.24;
    const rc = ['#8e3f34', '#3f5872', '#7c6a3c'][Math.floor(q() * 3)];
    c.fillStyle = 'rgba(20,14,10,0.3)';
    c.fillRect(rx + 4, y + h, rw, 52);
    c.fillStyle = rc;
    c.fillRect(rx, y + h - 3, rw, 50);
    c.fillStyle = 'rgba(240,226,196,0.55)';
    c.fillRect(rx + 3, y + h + 3, rw - 6, 2);
    c.fillRect(rx + 3, y + h + 40, rw - 6, 2);
    for (let i = 0; i < 3; i++) {
      c.save();
      c.translate(rx + rw * (0.2 + i * 0.3), y + h + 22);
      c.rotate(Math.PI / 4);
      c.fillRect(-4, -4, 8, 8);
      c.restore();
    }
  }
}

// Water that has run down the same way for years: a soft-edged, tapering
// streak, darkest where it starts.
function stain(c, x, y, w, len, a, q, col = '58,46,36') {
  const g = c.createLinearGradient(0, y, 0, y + len);
  g.addColorStop(0, `rgba(${col},${a})`);
  g.addColorStop(0.4, `rgba(${col},${a * 0.55})`);
  g.addColorStop(1, `rgba(${col},0)`);
  c.fillStyle = g;
  for (const k of [1, 0.55]) {
    c.beginPath();
    c.moveTo(x - (w * k) / 2, y);
    c.quadraticCurveTo(x - w * k * 0.4, y + len * 0.5, x - w * k * 0.1 + (q() - 0.5) * 3, y + len);
    c.quadraticCurveTo(x + w * k * 0.4, y + len * 0.5, x + (w * k) / 2, y);
    c.fill();
  }
}

// Render fallen from the wall, the blocks bare behind it.
function bare(c, cx, cy, rw, rh, q) {
  const pts = [];
  const n = 13;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const k = 0.66 + q() * 0.5;
    pts.push([cx + Math.cos(a) * rw * k, cy + Math.sin(a) * rh * k]);
  }
  const path = () => {
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
    c.closePath();
  };
  c.save();
  path();
  c.clip();
  c.fillStyle = 'rgba(112,102,90,0.95)';
  c.fillRect(cx - rw * 1.3, cy - rh * 1.3, rw * 2.6, rh * 2.6);
  const y0 = Math.floor((cy - rh * 1.3) / 20) * 20;
  for (let yy = y0, row = 0; yy < cy + rh * 1.3; yy += 20, row++) {
    for (let xx = Math.floor((cx - rw * 1.3) / 40) * 40 - (row % 2 ? 20 : 0); xx < cx + rw * 1.3; xx += 40) {
      const k = 0.85 + q() * 0.25;
      c.fillStyle = css([150 * k, 139 * k, 122 * k]);
      c.fillRect(xx + 1.4, yy + 1.4, 37, 17.4);
      c.fillStyle = 'rgba(0,0,0,0.14)';
      c.fillRect(xx + 1.4, yy + 16.4, 37, 2.4);
    }
  }
  // the thickness of the render, shading the top and left of the hollow
  c.shadowColor = 'rgba(20,14,10,0.9)';
  c.shadowBlur = 5;
  c.shadowOffsetX = 4;
  c.shadowOffsetY = 5;
  c.strokeStyle = 'rgba(20,14,10,0.65)';
  c.lineWidth = 2;
  path();
  c.stroke();
  c.restore();
  c.strokeStyle = 'rgba(250,240,220,0.4)';
  c.lineWidth = 1.6;
  path();
  c.stroke();
}

// Where splinters struck: a chip of pale render, the hole in the middle.
export function spall(c, cx, cy, n, spread, q) {
  for (let i = 0; i < n; i++) {
    const a = q() * TAU;
    const d = Math.sqrt(q()) * spread;
    const px = cx + Math.cos(a) * d * 1.3;
    const py = cy + Math.sin(a) * d;
    const s = 1 + q() * q() * 3.6;
    // (the chip is ragged, and never quite round)
    c.fillStyle = 'rgba(226,214,190,0.34)';
    c.beginPath();
    const a0 = q() * TAU;
    for (let k = 0; k < 7; k++) {
      const rr = s * (1.2 + q() * 1.1);
      c.lineTo(px + Math.cos(a0 + (k / 7) * TAU) * rr, py + Math.sin(a0 + (k / 7) * TAU) * rr * 0.85);
    }
    c.fill();
    c.fillStyle = 'rgba(58,46,36,0.72)';
    c.beginPath();
    c.ellipse(px, py - s * 0.1, s * 0.72, s * 0.6, a0, 0, TAU);
    c.fill();
  }
}

// Everything that has happened to a wall since it was built. Drawn after its
// colour and material, before its windows.
export function ageWall(c, x, top, w, H, fh, floors, seed, style, { dado = true } = {}) {
  const q = rng(seed * 131 + 7);
  // broad, soft variation: damp low down, bleaching high up, a flat or two
  // redone in what paint there was
  for (let i = 0; i < 5; i++) {
    const gx = x + q() * w;
    const gy = top + q() * H;
    const gr = 90 + q() * 170;
    const g = c.createRadialGradient(gx, gy, 0, gx, gy, gr);
    const warm = q() < 0.5;
    g.addColorStop(0, warm ? 'rgba(255,240,212,0.16)' : 'rgba(70,56,46,0.15)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = warm ? g : g;
    c.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  }
  // the parapet's run-off
  for (let i = 0; i < w / 46; i++) stain(c, x + q() * w, top, 8 + q() * 26, 90 + q() * 240, 0.16, q);
  // a course of render at each floor: a lip, and its shadow
  for (let f = 1; f <= floors; f++) {
    const sy = -f * fh;
    const g = c.createLinearGradient(0, sy, 0, sy + 26);
    g.addColorStop(0, 'rgba(30,22,16,0.34)');
    g.addColorStop(1, 'rgba(30,22,16,0)');
    c.fillStyle = g;
    c.fillRect(x, sy, w, 26);
    c.fillStyle = 'rgba(214,202,178,0.5)';
    c.fillRect(x, sy - 9, w, 9);
    c.fillStyle = 'rgba(255,250,235,0.4)';
    c.fillRect(x, sy - 9, w, 1.6);
    c.fillStyle = 'rgba(40,30,22,0.35)';
    c.fillRect(x, sy - 1.2, w, 1.6);
    for (let i = 0; i < w / 120; i++) stain(c, x + q() * w, sy + 1, 5 + q() * 12, 30 + q() * 60, 0.18, q);
  }
  // the ground floor painted to shoulder height once, and worn since
  if (dado && style.dado) {
    const dh = 96 + q() * 26;
    c.save();
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, -dh);
    for (let i = 0; i <= 30; i++) c.lineTo(x + (w * i) / 30, -dh + (q() - 0.5) * 2.4);
    c.lineTo(x + w, 0);
    c.clip();
    c.globalAlpha = 0.42;
    c.fillStyle = style.dado;
    c.fillRect(x, -dh - 4, w, dh + 4);
    c.globalAlpha = 1;
    // rubbed through where people pass and lean
    for (let i = 0; i < w / 34; i++) {
      c.fillStyle = `rgba(222,208,182,${0.05 + q() * 0.12})`;
      c.beginPath();
      c.ellipse(x + q() * w, -10 - q() * dh, 6 + q() * 34, 3 + q() * 12, 0, 0, TAU);
      c.fill();
    }
    c.restore();
    c.fillStyle = 'rgba(40,30,24,0.25)';
    c.fillRect(x, -dh - 0.8, w, 1.6);
  }
  // where the render has come away
  const n = Math.round(w / 210 + q() * 1.6);
  for (let i = 0; i < n; i++) bare(c, x + q() * w, -q() * Math.min(H, fh * 2.2), 16 + q() * 36, 12 + q() * 26, q);
  // cracks: fine, branching, following the block-work
  c.lineJoin = 'round';
  for (let i = 0; i < Math.max(2, w / 150); i++) {
    let px = x + q() * w;
    let py = -q() * Math.min(H, fh * 2.4);
    const pts = [[px, py]];
    for (let k = 0; k < 7 + q() * 8; k++) {
      px += (q() - 0.42) * 17;
      py += 5 + q() * 15;
      pts.push([px, py]);
    }
    const line = (dx) => {
      c.beginPath();
      pts.forEach((p, k) => (k ? c.lineTo(p[0] + dx, p[1]) : c.moveTo(p[0] + dx, p[1])));
      c.stroke();
    };
    c.strokeStyle = 'rgba(255,248,230,0.22)';
    c.lineWidth = 1;
    line(1.1);
    c.strokeStyle = 'rgba(38,28,22,0.55)';
    c.lineWidth = 0.9;
    line(0);
  }
}

// The services that grew over a wall: a downpipe, the wiring stapled along
// it, a meter box. After the windows. `free` are the bays without a door.
export function services(c, x, w, fh, floors, cols, seed, doorCols) {
  const q = rng(seed * 71 + 3);
  // wiring, under the first floor, slack between its staples
  if (q() < 0.8) {
    const wy = -fh + 18;
    for (let n = 0; n < 2 + Math.floor(q() * 2); n++) {
      c.strokeStyle = ['#1d1916', '#2b2622', '#4b443c'][n];
      c.lineWidth = 1.4;
      c.beginPath();
      let px = x;
      c.moveTo(px, wy + n * 2.5);
      while (px < x + w) {
        const nx = Math.min(x + w, px + 34 + q() * 40);
        c.quadraticCurveTo((px + nx) / 2, wy + n * 2.5 + 3 + q() * 7, nx, wy + n * 2.5);
        px = nx;
      }
      c.stroke();
    }
  }
  // a downpipe between two bays
  if (cols > 2 && q() < 0.7) {
    const px = x + (w * (1 + Math.floor(q() * (cols - 1)))) / cols;
    const top = -floors * fh;
    c.fillStyle = 'rgba(24,16,12,0.28)';
    c.fillRect(px + 4, top, 6, -top);
    const g = c.createLinearGradient(px - 4, 0, px + 4, 0);
    g.addColorStop(0, '#b0a690');
    g.addColorStop(0.35, '#cfc5ae');
    g.addColorStop(1, '#7a705f');
    c.fillStyle = g;
    c.fillRect(px - 3.6, top, 7.2, -top - (q() < 0.4 ? 40 + q() * 60 : 6));
    c.fillStyle = 'rgba(50,40,32,0.6)';
    for (let yy = -40; yy > top; yy -= 92) c.fillRect(px - 5.5, yy, 11, 3);
  }
  // the meter boxes by a door, and a wire down to them
  for (const k of doorCols.keys()) {
    const mx = x + ((k + 0.5) * w) / cols + 58;
    if (mx > x + w - 20 || q() < 0.35) continue;
    c.strokeStyle = '#1d1916';
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(mx + 7, -fh + 20);
    c.quadraticCurveTo(mx + 3, -190, mx + 7, -158);
    c.stroke();
    c.fillStyle = 'rgba(20,14,10,0.3)';
    c.fillRect(mx + 3, -154, 15, 24);
    c.fillStyle = '#8f8f86';
    c.fillRect(mx, -158, 15, 24);
    c.fillStyle = 'rgba(255,255,255,0.25)';
    c.fillRect(mx, -158, 15, 1.5);
    c.fillStyle = '#2a2c2c';
    c.fillRect(mx + 3, -153, 9, 7);
    // a scrap of an old notice under it
    if (q() < 0.6) {
      c.save();
      c.translate(mx + 4, -118);
      c.rotate((q() - 0.5) * 0.14);
      c.fillStyle = 'rgba(226,216,192,0.75)';
      c.beginPath();
      c.moveTo(-9, -12);
      c.lineTo(11, -12);
      c.lineTo(10, 9);
      c.lineTo(2, 5);
      c.lineTo(-9, 13);
      c.fill();
      c.fillStyle = 'rgba(60,50,44,0.5)';
      for (let i = 0; i < 4; i++) c.fillRect(-6, -8 + i * 4, 10 - (i % 2) * 4, 1.2);
      c.restore();
    }
  }
}

// ---------------------------------------------------------- the street --
// One tile of street, 1800 long, seen a little from above: the pavement in
// front of the doors, its kerb, and the road coming towards us, bigger and
// darker as it comes.
const STREETS = new Map();
const TILE = 1800;
const DEEP = 210;
const PAVE = 19; // how far the pavement comes forward
const KERB = 9;
function streetTile(color, pave) {
  const q8 = (h) => rgbOf(h).map((v) => Math.round(v / 6) * 6);
  const key = `${q8(color)}|${q8(pave)}`;
  let cv = STREETS.get(key);
  if (cv) return cv;
  const k = 1.3;
  cv = document.createElement('canvas');
  cv.width = Math.ceil(TILE * k);
  cv.height = Math.ceil((DEEP + 6) * k);
  const c = cv.getContext('2d');
  c.setTransform(k, 0, 0, k, 0, 6 * k);
  const base = `rgb(${q8(color)})`;
  const slab = `rgb(${q8(pave)})`;
  const r = rng(4711);
  // (drawn three times across, so what crosses the seam meets itself)
  const wrap = (x, half, fn) => {
    for (const o of [0, -TILE, TILE]) if (x + o + half > 0 && x + o - half < TILE) {
      c.save();
      c.translate(x + o, 0);
      fn();
      c.restore();
    }
  };
  const road0 = PAVE + KERB;
  // --- the road: packed dust over old asphalt
  c.fillStyle = base;
  c.fillRect(0, 0, TILE, DEEP);
  const deep = c.createLinearGradient(0, road0, 0, DEEP);
  deep.addColorStop(0, 'rgba(255,240,212,0.17)');
  deep.addColorStop(0.16, 'rgba(255,240,212,0.06)');
  deep.addColorStop(0.45, 'rgba(20,15,14,0.1)');
  deep.addColorStop(1, 'rgba(16,12,12,0.55)');
  c.fillStyle = deep;
  c.fillRect(0, road0, TILE, DEEP);
  const P = (y) => 0.35 + (y - road0) / 95; // how big a thing is at y
  // where dust lies and where it's been driven off
  for (let i = 0; i < 90; i++) {
    const y = road0 + 4 + r() * r() * 130;
    const s = P(y);
    const light = r() < 0.5;
    const rw = (50 + r() * 150) * s;
    const rh = (3 + r() * 7) * s;
    const x = r() * TILE;
    const a = 0.05 + r() * 0.07;
    wrap(x, rw, () => {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, light ? `rgba(232,214,182,${a * 1.6})` : `rgba(28,22,20,${a * 1.8})`);
      g.addColorStop(0.6, light ? `rgba(232,214,182,${a * 0.8})` : `rgba(28,22,20,${a})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.translate(0, y);
      c.scale(rw, rh);
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, 1, 0, TAU);
      c.fill();
    });
  }
  // wheel tracks, long and very slightly wandering
  for (const [y0, a] of [[road0 + 22, 0.1], [road0 + 31, 0.09], [road0 + 58, 0.13], [road0 + 73, 0.12]]) {
    const th = 3.4 * P(y0);
    c.fillStyle = `rgba(30,23,20,${a})`;
    c.beginPath();
    for (let i = 0; i <= 60; i++) c.lineTo((TILE * i) / 60, y0 + Math.sin((i / 60) * TAU * 2 + y0) * 2.2);
    for (let i = 60; i >= 0; i--) c.lineTo((TILE * i) / 60, y0 + th + Math.sin((i / 60) * TAU * 2 + y0) * 2.2);
    c.fill();
    c.fillStyle = `rgba(240,224,194,${a * 0.6})`;
    c.fillRect(0, y0 + th + 1.5, TILE, 1.4);
  }
  // a trench dug and filled in: darker, its edges proud
  for (let i = 0; i < 4; i++) {
    const x = r() * TILE;
    const y = road0 + 10 + r() * 48;
    const s = P(y);
    const pw = (70 + r() * 110) * s;
    const ph = (9 + r() * 12) * s;
    const sk = 14 * s;
    wrap(x, pw + sk, () => {
      c.beginPath();
      c.moveTo(-pw / 2 + sk, y);
      c.lineTo(pw / 2 + sk, y + 0.8);
      c.lineTo(pw / 2 - sk, y + ph);
      c.lineTo(-pw / 2 - sk, y + ph - 0.8);
      c.closePath();
      c.fillStyle = 'rgba(34,29,28,0.24)';
      c.fill();
      c.strokeStyle = 'rgba(20,16,14,0.28)';
      c.lineWidth = 1.2;
      c.stroke();
      c.strokeStyle = 'rgba(245,232,205,0.16)';
      c.beginPath();
      c.moveTo(-pw / 2 - sk, y + ph + 1);
      c.lineTo(pw / 2 - sk, y + ph + 1.8);
      c.stroke();
    });
  }
  // potholes, dust settled in the bottom of them
  for (let i = 0; i < 6; i++) {
    const x = r() * TILE;
    const y = road0 + 14 + r() * 70;
    const s = P(y);
    const rw = (16 + r() * 26) * s;
    const rh = rw * 0.24;
    wrap(x, rw * 1.3, () => {
      const blob = (k, dy) => {
        c.beginPath();
        for (let j = 0; j <= 40; j++) {
          const a = (j / 40) * TAU;
          const kk = k * (0.9 + 0.09 * Math.sin(a * 3 + i * 3) + 0.05 * Math.sin(a * 7 + i));
          c.lineTo(Math.cos(a) * rw * kk, y + dy + Math.sin(a) * rh * kk);
        }
        c.closePath();
        c.fill();
      };
      c.fillStyle = 'rgba(245,230,200,0.12)';
      blob(1.1, 1.1);
      c.fillStyle = 'rgba(26,20,18,0.34)';
      blob(1, 0);
      c.fillStyle = 'rgba(150,134,112,0.42)';
      blob(0.84, rh * 0.2);
    });
  }
  // cracks lie along the road, foreshortened
  for (let i = 0; i < 22; i++) {
    const x = r() * TILE;
    let y = road0 + 6 + r() * r() * 100;
    const s = P(y);
    const pts = [[0, y]];
    let px = 0;
    for (let j = 0; j < 5 + r() * 6; j++) {
      px += (7 + r() * 17) * s;
      y += (r() - 0.5) * 7 * s;
      pts.push([px, y]);
    }
    const arm = [Math.floor(pts.length / 2), 10 * s, 7 * s];
    wrap(x, px, () => {
      for (const [dy, st] of [[0.9, 'rgba(250,236,208,0.16)'], [0, 'rgba(24,18,16,0.5)']]) {
        c.strokeStyle = st;
        c.lineWidth = 0.7 + 0.5 * s;
        c.beginPath();
        pts.forEach((p, j) => (j ? c.lineTo(p[0], p[1] + dy) : c.moveTo(p[0], p[1] + dy)));
        c.moveTo(pts[arm[0]][0], pts[arm[0]][1] + dy);
        c.lineTo(pts[arm[0]][0] + arm[1], pts[arm[0]][1] + arm[2] + dy);
        c.stroke();
      }
    });
  }
  // grit: fine flecks lying flat, never a pattern
  for (let i = 0; i < 2600; i++) {
    const y = road0 + r() * r() * 140;
    const s = P(y);
    c.fillStyle = r() < 0.55 ? `rgba(240,226,198,${0.06 + r() * 0.12})` : `rgba(20,16,14,${0.08 + r() * 0.14})`;
    c.fillRect(r() * TILE, y, (1 + r() * 2.4) * s, 0.9 * s);
  }
  // the drift of dust and rubble along the kerb
  const drift = c.createLinearGradient(0, road0, 0, road0 + 13);
  drift.addColorStop(0, 'rgba(228,208,174,0.5)');
  drift.addColorStop(1, 'rgba(228,208,174,0)');
  c.fillStyle = drift;
  c.beginPath();
  c.moveTo(0, road0);
  for (let i = 0; i <= 90; i++) c.lineTo((TILE * i) / 90, road0 + 5 + 3.5 * Math.sin((i / 90) * TAU * 7) + 2.6 * Math.sin((i / 90) * TAU * 17 + 1));
  c.lineTo(TILE, road0);
  c.fill();
  // stones: a lit top, a dark foot, bigger nearer
  for (let i = 0; i < 150; i++) {
    const near = r() < 0.55;
    const y = near ? road0 + 1 + r() * 9 : road0 + 6 + r() * r() * 120;
    const s = P(y) * (0.7 + r() * r() * 2);
    const sw = 2.2 * s;
    const x = r() * TILE;
    const t = 0.8 + r() * 0.35;
    wrap(x, sw * 2, () => {
      c.fillStyle = 'rgba(16,12,10,0.35)';
      c.beginPath();
      c.ellipse(sw * 0.5, y + sw * 0.35, sw * 1.3, sw * 0.4, 0, 0, TAU);
      c.fill();
      c.fillStyle = css([158 * t, 146 * t, 126 * t]);
      c.beginPath();
      c.moveTo(-sw, y + sw * 0.3);
      c.lineTo(-sw * 0.6, y - sw * 0.6);
      c.lineTo(sw * 0.3, y - sw * 0.75);
      c.lineTo(sw, y - sw * 0.1);
      c.lineTo(sw * 0.8, y + sw * 0.35);
      c.fill();
      c.fillStyle = 'rgba(255,246,224,0.35)';
      c.beginPath();
      c.moveTo(-sw * 0.6, y - sw * 0.6);
      c.lineTo(sw * 0.3, y - sw * 0.75);
      c.lineTo(sw * 0.1, y - sw * 0.25);
      c.fill();
    });
  }
  // a few things dropped: paper, a leaf, a flattened tin
  for (let i = 0; i < 16; i++) {
    const x = r() * TILE;
    const y = road0 + 3 + r() * 50;
    const s = P(y);
    const col = ['rgba(222,214,196,0.8)', 'rgba(150,120,70,0.8)', 'rgba(120,132,136,0.8)', 'rgba(130,70,54,0.7)'][Math.floor(r() * 4)];
    const rot = (r() - 0.5) * 0.5;
    wrap(x, 14, () => {
      c.translate(0, y);
      c.transform(1, 0, rot, 0.45, 0, 0);
      c.fillStyle = 'rgba(16,12,10,0.3)';
      c.fillRect(-4 * s + 1.5, -3 * s + 2, 9 * s, 7 * s);
      c.fillStyle = col;
      c.fillRect(-4 * s, -3 * s, 9 * s, 7 * s);
    });
  }
  // --- the pavement: slabs laid by different councils
  c.fillStyle = slab;
  c.fillRect(0, -6, TILE, PAVE + 6);
  const sk = 13; // the joints run back obliquely, as every depth here does
  let x = 0;
  const cuts = [];
  while (x < TILE - 40) {
    cuts.push(x);
    x += 50 + r() * 14;
  }
  cuts.push(TILE);
  for (let i = 0; i < cuts.length - 1; i++) {
    const [a, b] = [cuts[i], cuts[i + 1]];
    const t = r();
    wrap(a, b - a + sk, () => {
      const ww = b - a;
      c.beginPath();
      c.moveTo(sk, -5);
      c.lineTo(ww + sk, -5);
      c.lineTo(ww, PAVE);
      c.lineTo(0, PAVE);
      c.closePath();
      c.fillStyle = t < 0.5 ? `rgba(40,30,22,${0.12 - t * 0.2})` : `rgba(255,244,220,${(t - 0.5) * 0.28})`;
      c.fill();
      c.strokeStyle = 'rgba(38,28,22,0.5)';
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(sk, -5);
      c.lineTo(0, PAVE);
      c.moveTo(sk * 0.46, 7.5);
      c.lineTo(ww + sk * 0.46, 7.5);
      c.stroke();
      c.strokeStyle = 'rgba(255,246,224,0.2)';
      c.beginPath();
      c.moveTo(sk + 1.2, -5);
      c.lineTo(1.2, PAVE);
      c.moveTo(sk * 0.46, 8.7);
      c.lineTo(ww + sk * 0.46, 8.7);
      c.stroke();
    });
    // broken corners, a slab gone and the sand showing, weeds in the joints
    const u = r();
    if (u < 0.13) wrap(a, 60, () => {
      c.fillStyle = 'rgba(152,128,96,0.75)';
      c.beginPath();
      c.moveTo(sk + 6, -2);
      c.lineTo(sk + 40, -1);
      c.lineTo(34, 7);
      c.lineTo(20, 5.5);
      c.lineTo(6, 8);
      c.fill();
      c.fillStyle = 'rgba(30,22,16,0.4)';
      c.fillRect(sk + 6, -2, 34, 1.4);
    });
    else if (u < 0.32) wrap(a, 20, () => {
      c.strokeStyle = '#6c7a44';
      c.lineWidth = 1.2;
      for (let j = 0; j < 6; j++) {
        c.beginPath();
        c.moveTo(3, 13);
        c.quadraticCurveTo(3 + (j - 3) * 1.6, 7, 3 + (j - 2.6) * 3.4, 3 + (j % 3) * 2);
        c.stroke();
      }
    });
  }
  // the dark where the wall comes down to it
  const ao = c.createLinearGradient(0, -6, 0, 8);
  ao.addColorStop(0, 'rgba(20,14,10,0.55)');
  ao.addColorStop(1, 'rgba(20,14,10,0)');
  c.fillStyle = ao;
  c.fillRect(0, -6, TILE, 14);
  // the kerb: stones with a lit arris, black and white once
  const kb = [];
  for (let kx = 0; kx < TILE; kx += 60) kb.push(kx);
  kb.forEach((kx, i) => {
    const old = r();
    c.fillStyle = slab;
    c.fillRect(kx, PAVE, 60, KERB);
    c.fillStyle = i % 2 ? `rgba(240,234,218,${0.16 + old * 0.24})` : `rgba(24,22,22,${0.1 + old * 0.22})`;
    c.fillRect(kx, PAVE, 60, KERB);
    c.fillStyle = 'rgba(255,248,228,0.5)';
    c.fillRect(kx + 0.8, PAVE, 58.4, 1.4);
    c.fillStyle = 'rgba(20,14,10,0.5)';
    c.fillRect(kx, PAVE, 1.2, KERB);
    if (old < 0.2) {
      // knocked about by a wheel
      c.fillStyle = 'rgba(120,106,88,0.9)';
      c.beginPath();
      c.moveTo(kx + 12, PAVE);
      c.lineTo(kx + 34, PAVE);
      c.lineTo(kx + 27, PAVE + 5);
      c.lineTo(kx + 17, PAVE + 4);
      c.fill();
    }
  });
  const foot = c.createLinearGradient(0, PAVE + 3, 0, PAVE + KERB + 5);
  foot.addColorStop(0, 'rgba(16,11,8,0)');
  foot.addColorStop(0.62, 'rgba(16,11,8,0.5)');
  foot.addColorStop(1, 'rgba(16,11,8,0)');
  c.fillStyle = foot;
  c.fillRect(0, PAVE + 3, TILE, KERB + 2);
  if (STREETS.size > 10) STREETS.delete(STREETS.keys().next().value);
  STREETS.set(key, cv);
  return cv;
}

export function drawStreet(R, x0, x1, { color = '#6e6559', pave = '#8a8072' } = {}) {
  const half = (R.cam.view || 1300) / 2 + 200;
  const a = Math.max(x0, R.cam.x - half);
  const b = Math.min(x1, R.cam.x + half);
  if (b <= a) return;
  const cv = streetTile(color, pave);
  R.paint((c) => {
    c.save();
    c.beginPath();
    c.rect(a, -6, b - a, DEEP + 400);
    c.clip();
    for (let x = Math.floor(a / TILE) * TILE; x < b; x += TILE) c.drawImage(cv, x, -6, TILE + 0.6, DEEP + 6);
    c.fillStyle = tone(color, 0.42);
    c.fillRect(a, DEEP - 0.5, b - a, 400);
    c.restore();
  });
}

// ------------------------------------------------------------- an alley --
// A street running away from us between two blocks: façades going back on
// either side with their own windows, doors, balconies and washing, one side
// in the sun and one out of it, paler and paler to the end.
export function alley(c, x0, x1, { seed = 1, lit = '#c9b89a', shade: shd = '#8b8072', ground = '#a3947c', haze = '#d9cbb0', sky = null, vy = -92, height = 640, hole = '#2b241f', end = 'open', wash = true, sunSide = 1 } = {}) {
  const xc = (x0 + x1) / 2;
  const W = x1 - x0;
  const q = rng(seed * 91 + 5);
  const F = 0.13; // how small it is at the far end
  const pz = (u) => u / (u + (1 - u) * F); // depth 0..1 to where it falls on screen
  const S = (u) => lerp(1, F, pz(u));
  // a point on a side wall: depth u, height h above the street
  const wallAt = (s, u, h) => {
    const k = S(u);
    return [xc + s * (W / 2) * k, vy + (4 - vy) * k - h * k];
  };
  const quad = (a, b, d, e) => {
    c.beginPath();
    c.moveTo(...a);
    c.lineTo(...b);
    c.lineTo(...d);
    c.lineTo(...e);
    c.closePath();
  };
  c.save();
  c.beginPath();
  c.rect(x0, -height - 80, W, height + 90);
  c.clip();
  if (sky) {
    c.fillStyle = sky;
    c.fillRect(x0, -height - 80, W, height + 84);
  }
  // the ground, brighter with distance, a band of sun across it
  const gg = c.createLinearGradient(0, 4, 0, vy);
  gg.addColorStop(0, ground);
  gg.addColorStop(1, haze);
  c.fillStyle = gg;
  quad([x0, 6], [x1, 6], [xc + (W / 2) * F, vy + (4 - vy) * F], [xc - (W / 2) * F, vy + (4 - vy) * F]);
  c.fill();
  for (let i = 0; i < 26; i++) {
    const u = q() * 0.8;
    const k = S(u);
    const gx = xc + (q() - 0.5) * W * 0.8 * k;
    const gy = vy + (4 - vy) * k;
    c.fillStyle = q() < 0.5 ? 'rgba(60,46,34,0.16)' : 'rgba(255,240,208,0.16)';
    c.beginPath();
    c.ellipse(gx, gy, 30 * k * (0.5 + q()), 3.4 * k, 0, 0, TAU);
    c.fill();
  }
  // the end of it
  const ek = F;
  const ew = (W / 2) * ek;
  const ey = vy + (4 - vy) * ek;
  if (end === 'house') {
    c.fillStyle = blend(shd, haze, 0.55);
    c.fillRect(xc - ew - 1, ey - 300 * ek, ew * 2 + 2, 300 * ek);
    c.fillStyle = blend(hole, haze, 0.4);
    for (let i = 0; i < 3; i++) for (let f = 0; f < 2; f++) c.fillRect(xc - ew * 0.75 + i * ew * 0.56, ey - 250 * ek + f * 110 * ek, ew * 0.3, 62 * ek);
  }
  // the buildings, farthest first
  const rows = [0, 0.2, 0.42, 0.66, 0.86, 1];
  for (let i = rows.length - 2; i >= 0; i--) {
    for (const s of [-1, 1]) {
      const u0 = rows[i] + (i ? 0.004 : 0);
      const u1 = rows[i + 1];
      const h = height * (i === 0 ? 1.15 : 0.5 + q() * 0.55);
      const sunny = s === sunSide;
      const far = Math.pow((i + 0.5) / (rows.length - 1), 1.3) * 0.74;
      const tint = 0.92 + q() * 0.16;
      const wall = blend(tone(sunny ? lit : shd, tint), haze, far);
      const A = wallAt(s, u0, 0);
      const B = wallAt(s, u1, 0);
      const Cc = wallAt(s, u1, h);
      const D = wallAt(s, u0, h);
      const g = c.createLinearGradient(0, D[1], 0, A[1]);
      g.addColorStop(0, blend(wall, sunny ? '#fff2d4' : haze, sunny ? 0.16 : 0.2));
      g.addColorStop(0.6, wall);
      g.addColorStop(1, blend(wall, '#2a201a', 0.28 * (1 - far)));
      c.fillStyle = g;
      quad(A, B, Cc, D);
      c.fill();
      // the end wall we'd see above its neighbour, and the parapet's edge
      c.strokeStyle = `rgba(255,244,218,${0.35 * (1 - far)})`;
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(...D);
      c.lineTo(...Cc);
      c.stroke();
      c.strokeStyle = `rgba(30,22,16,${0.35 * (1 - far)})`;
      c.beginPath();
      c.moveTo(...A);
      c.lineTo(...D);
      c.stroke();
      // the slabs, and windows between them
      const dark = blend(hole, haze, far * 0.85);
      const cols = i === 0 ? 3 : 2;
      for (let f = 0; f * 224 + 224 < h + 90; f++) {
        const l0 = wallAt(s, u0, f * 224 + 224);
        const l1 = wallAt(s, u1, f * 224 + 224);
        c.strokeStyle = `rgba(40,30,22,${0.3 * (1 - far)})`;
        c.lineWidth = 2.4 * S(u0);
        c.beginPath();
        c.moveTo(...l0);
        c.lineTo(...l1);
        c.stroke();
        for (let j = 0; j < cols; j++) {
          const m = (j + 0.5) / cols;
          // (evenly spaced along the wall, so closing up with distance)
          const du = (u1 - u0) / cols;
          const a = u0 + du * (m * cols - 0.5) + du * 0.27;
          const b = a + du * 0.46;
          const door = f === 0 && q() < 0.45;
          const lo = f * 224 + (door ? 0 : 86);
          const hi = f * 224 + (door ? 205 : 198);
          if (hi > h - 14) continue;
          const wq = [wallAt(s, a, lo), wallAt(s, b, lo), wallAt(s, b, hi), wallAt(s, a, hi)];
          c.fillStyle = dark;
          quad(...wq);
          c.fill();
          const kd = q();
          if (kd < 0.45) {
            // a shutter part down, or a painted door
            const mid = door ? lo : lerp(hi, lo, 0.35 + q() * 0.5);
            c.fillStyle = blend(['#8f7f66', '#6d7f78', '#66798a', '#9a6a52'][Math.floor(q() * 4)], haze, 0.1 + far * 0.8);
            quad(wallAt(s, a, mid), wallAt(s, b, mid), wq[2], wq[3]);
            c.fill();
          }
          // the reveal that catches the light, and the sill
          c.strokeStyle = `rgba(255,244,218,${(sunny ? 0.45 : 0.2) * (1 - far)})`;
          c.lineWidth = Math.max(0.6, 2.4 * S(a));
          c.beginPath();
          c.moveTo(...wq[1]);
          c.lineTo(...wq[2]);
          c.moveTo(...wq[0]);
          c.lineTo(...wq[1]);
          c.stroke();
          // a balcony: a slab standing out over the street, and its rail
          if (f > 0 && q() < 0.34 && i < 3) {
            const out = 46;
            const a2 = a - du * 0.1;
            const b2 = b + du * 0.1;
            const shift = (p, u) => [p[0] - s * out * S(u), p[1]];
            const n0 = wallAt(s, a2, lo - 74);
            const n1 = wallAt(s, b2, lo - 74);
            const m0 = shift(n0, a2);
            const m1 = shift(n1, b2);
            c.fillStyle = blend(shd, haze, far);
            quad(n0, n1, m1, m0);
            c.fill();
            c.fillStyle = blend('#3a3029', haze, far * 0.9);
            quad(m0, m1, [m1[0], m1[1] + 9 * S(b2)], [m0[0], m0[1] + 9 * S(a2)]);
            c.fill();
            quad(m0, n0, [n0[0], n0[1] + 9 * S(a2)], [m0[0], m0[1] + 9 * S(a2)]);
            c.fill();
            c.strokeStyle = blend('#2f2824', haze, far * 0.9);
            c.lineWidth = Math.max(0.6, 1.8 * S(a2));
            const rail = 88;
            c.beginPath();
            c.moveTo(n0[0], n0[1] - rail * S(a2));
            c.lineTo(m0[0], m0[1] - rail * S(a2));
            c.lineTo(m1[0], m1[1] - rail * S(b2));
            for (let z = 0; z <= 5; z++) {
              const p = [lerp(m0[0], n0[0], z / 5), m0[1]];
              c.moveTo(p[0], p[1]);
              c.lineTo(p[0], p[1] - rail * S(a2));
              const uu = lerp(a2, b2, z / 5);
              const pp = shift(wallAt(s, uu, lo - 74), uu);
              c.moveTo(...pp);
              c.lineTo(pp[0], pp[1] - rail * S(uu));
            }
            c.stroke();
          }
        }
      }
      // the dark along its foot
      c.strokeStyle = `rgba(24,16,12,${0.4 * (1 - far)})`;
      c.lineWidth = 7 * S(u0);
      c.beginPath();
      c.moveTo(...A);
      c.lineTo(...B);
      c.stroke();
    }
    // washing across, between this pair and the next
    if (wash && i > 0 && i < 4) {
      const u = rows[i];
      const h = 300 + q() * 90;
      const a = wallAt(-1, u, h);
      const b = wallAt(1, u, h - 20);
      const k = S(u);
      const sag = 26 * k;
      const far = (i / 5) * 0.75;
      c.strokeStyle = blend('#2a2420', haze, far);
      c.lineWidth = Math.max(0.5, 1.4 * k);
      c.beginPath();
      c.moveTo(...a);
      c.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag * 2, ...b);
      c.stroke();
      for (let z = 1; z < 8; z++) {
        if (q() < 0.3) continue;
        const m = z / 8;
        const px = lerp(a[0], b[0], m);
        const py = lerp(a[1], b[1], m) + sag * 4 * m * (1 - m);
        c.fillStyle = blend(['#e2dac8', '#a3563f', '#6b8294', '#c8b68f', '#7d8a68'][Math.floor(q() * 5)], haze, far);
        c.fillRect(px - 13 * k, py, 26 * k, (34 + q() * 32) * k);
      }
    }
  }
  // the air between: dust hanging where the sun comes down the street
  const air = c.createRadialGradient(xc, ey - 30, 0, xc, ey - 30, W * 0.42);
  air.addColorStop(0, blend(haze, '#fff6e0', 0.35).replace(',1)', ',0.3)'));
  air.addColorStop(1, blend(haze, haze, 0).replace(',1)', ',0)'));
  c.fillStyle = air;
  c.fillRect(x0, -height - 80, W, height + 90);
  // and the two near corners holding it all in
  for (const s of [-1, 1]) {
    const cx = s < 0 ? x0 : x1;
    const g = c.createLinearGradient(cx, 0, cx - s * 46, 0);
    g.addColorStop(0, 'rgba(24,16,12,0.4)');
    g.addColorStop(1, 'rgba(24,16,12,0)');
    c.fillStyle = g;
    c.fillRect(Math.min(cx, cx - s * 46), -height - 80, 46, height + 90);
  }
  c.restore();
}

// ------------------------------------------------------- the town behind --
// Blocks a street or two back, seen over low roofs and through gaps: one
// lit side, one shaded, windows, tanks and dishes on the roofs, all of it
// sunk in the day's haze by `far` (0 near, 1 gone).
export function townBehind(R, { depth = 0.6, y = 0, wall = '#9c907d', haze = '#d0c4ae', far = 0.45, seed = 3, x0 = -3000, x1 = 14000, lo = 170, hi = 400 } = {}) {
  R.layer(depth);
  const half = (R.cam.view || 1300) / 2 + 260;
  const cx = R.cam.x * depth;
  R.paint((c) => {
    const face = blend(wall, haze, far);
    const side = blend(tone(wall, 0.66), haze, far);
    const dark = blend(tone(wall, 0.3), haze, far);
    const sill = blend(tone(wall, 1.18), haze, far * 0.8);
    let x = x0;
    let i = 0;
    while (x < x1) {
      const q = rng(seed * 401 + i * 29 + 3);
      const w = 150 + q() * 190;
      const h = lo + q() * (hi - lo);
      const gap = q() < 0.25 ? 20 + q() * 90 : 0;
      i++;
      if (x + w + 60 < cx - half || x > cx + half) {
        x += w + gap;
        continue;
      }
      const sw = 34 + q() * 30;
      c.fillStyle = side;
      c.beginPath();
      c.moveTo(x + w, y + 60);
      c.lineTo(x + w, y - h);
      c.lineTo(x + w + sw, y - h - 14);
      c.lineTo(x + w + sw, y + 60);
      c.fill();
      c.fillStyle = face;
      const tear = q() < 0.22;
      c.beginPath();
      c.moveTo(x, y + 60);
      c.lineTo(x, y - h);
      if (tear) {
        c.lineTo(x + w * 0.45, y - h);
        c.lineTo(x + w * 0.55, y - h + 46);
        c.lineTo(x + w * 0.7, y - h + 38);
        c.lineTo(x + w * 0.8, y - h + 104);
        c.lineTo(x + w, y - h + 96);
      } else c.lineTo(x + w, y - h);
      c.lineTo(x + w, y + 60);
      c.fill();
      c.fillStyle = sill;
      if (!tear) c.fillRect(x - 3, y - h - 7, w + 6, 7);
      // windows
      const cols = Math.max(2, Math.round(w / 74));
      for (let f = 0; f < Math.floor(h / 128); f++) {
        for (let k = 0; k < cols; k++) {
          const wx = x + ((k + 0.5) * w) / cols - 17;
          const wy = y - h + 34 + f * 128 + (tear ? 90 : 0);
          const z = q();
          if (wy > y + 20) continue;
          c.fillStyle = dark;
          c.fillRect(wx, wy, 34, 54);
          if (z < 0.4) {
            c.fillStyle = side;
            c.fillRect(wx, wy, 34, 54 * (0.35 + z));
          }
          c.fillStyle = sill;
          c.fillRect(wx - 3, wy + 54, 40, 3);
          c.fillRect(wx + 32, wy, 2, 54);
        }
      }
      // on the roof
      if (!tear) {
        for (let k = 0; k < 2 + q() * 2; k++) {
          const tx = x + 14 + q() * (w - 50);
          const z = q();
          c.fillStyle = dark;
          if (z < 0.5) {
            c.fillRect(tx + 3, y - h - 16, 3, 10);
            c.fillRect(tx + 22, y - h - 16, 3, 10);
            c.beginPath();
            c.moveTo(tx, y - h - 14);
            c.lineTo(tx, y - h - 40);
            c.quadraticCurveTo(tx + 14, y - h - 47, tx + 28, y - h - 40);
            c.lineTo(tx + 28, y - h - 14);
            c.fill();
          } else if (z < 0.8) {
            c.beginPath();
            c.ellipse(tx + 10, y - h - 24, 11, 12, -0.5, 0, TAU);
            c.fill();
            c.fillRect(tx + 9, y - h - 16, 3, 12);
          } else {
            c.fillRect(tx, y - h - 66, 2, 62);
            c.fillRect(tx - 9, y - h - 60, 20, 1.6);
            c.fillRect(tx - 6, y - h - 50, 14, 1.6);
          }
        }
      }
      x += w + gap;
    }
  });
  R.layer(1);
}

// The same alley, kept: drawn once for its place and light, and laid in.
const ALLEYS = new Map();
export function alleyImage(c, x0, x1, opts = {}) {
  const key = `${x0}|${x1}|${JSON.stringify(opts)}`;
  const H = (opts.height || 640) + 80;
  let cv = ALLEYS.get(key);
  if (!cv) {
    const k = 1.2;
    cv = document.createElement('canvas');
    cv.width = Math.ceil((x1 - x0) * k);
    cv.height = Math.ceil((H + 8) * k);
    const cc = cv.getContext('2d');
    cc.setTransform(k, 0, 0, k, -x0 * k, H * k);
    alley(cc, x0, x1, opts);
    if (ALLEYS.size > 14) ALLEYS.delete(ALLEYS.keys().next().value);
    ALLEYS.set(key, cv);
  }
  c.drawImage(cv, x0, -H, x1 - x0, H + 8);
}

// An open lot where a building was: beaten earth going back to a low wall,
// what's left of the floors, thistles.
export function lot(R, x0, x1, { color = '#a5967e', haze = '#d9cbb0', wall = '#94866f', seed = 1, back = -58 } = {}) {
  R.paint((c) => {
    const q = rng(seed * 61 + 9);
    const w = x1 - x0;
    // the wall at the back of it, broken down in places
    c.fillStyle = blend(wall, haze, 0.28);
    c.beginPath();
    c.moveTo(x0, back + 6);
    let x = x0;
    while (x < x1) {
      const h = 60 + q() * 46;
      c.lineTo(x, back - h);
      x += 24 + q() * 60;
      c.lineTo(Math.min(x, x1), back - h + (q() - 0.5) * 8);
    }
    c.lineTo(x1, back + 6);
    c.fill();
    const g = c.createLinearGradient(0, back, 0, 4);
    g.addColorStop(0, blend(color, haze, 0.4));
    g.addColorStop(0.5, color);
    g.addColorStop(1, tone(color, 0.8));
    c.fillStyle = g;
    c.fillRect(x0, back, w, -back + 6);
    c.fillStyle = 'rgba(40,28,20,0.22)';
    c.fillRect(x0, back, w, 4);
    // rubble, the small far off and the large near
    for (let i = 0; i < w / 4.5; i++) {
      const u = q();
      const y = lerp(back + 4, 2, u);
      const s = (1.5 + q() * 6) * (0.35 + u);
      const px = x0 + q() * w;
      const t = 0.85 + q() * 0.4;
      c.fillStyle = 'rgba(30,20,14,0.28)';
      c.beginPath();
      c.ellipse(px + s * 0.6, y + s * 0.3, s * 1.5, s * 0.4, 0, 0, TAU);
      c.fill();
      c.fillStyle = tone(color, t);
      c.beginPath();
      c.moveTo(px - s, y + s * 0.3);
      c.lineTo(px - s * 0.7, y - s * 0.7);
      c.lineTo(px + s * 0.4, y - s * 0.9);
      c.lineTo(px + s * 1.1, y + s * 0.3);
      c.fill();
    }
    c.lineWidth = 1.2;
    for (let i = 0; i < w / 26; i++) {
      const u = q();
      const y = lerp(back + 6, 0, u);
      const px = x0 + q() * w;
      c.strokeStyle = blend('#7d8350', haze, 0.4 * (1 - u));
      for (let j = 0; j < 5; j++) {
        c.beginPath();
        c.moveTo(px, y);
        c.quadraticCurveTo(px + (j - 2) * 2, y - 8 * (0.5 + u), px + (j - 2) * 5 * (0.5 + u), y - (12 + q() * 12) * (0.4 + u));
        c.stroke();
      }
    }
  });
}

// A low wall of cement blocks, unrendered: each course a little out of true,
// a cap of mortar along the top, the odd corner knocked off.
const WALLS = new Map();
export function blockWall(c, x, w, h, color = '#a3967f') {
  const key = `${Math.round(x)}|${w}|${h}|${color}`;
  let cv = WALLS.get(key);
  if (!cv) {
    const k = 1.4;
    cv = document.createElement('canvas');
    cv.width = Math.ceil(w * k);
    cv.height = Math.ceil((h + 8) * k);
    const cc = cv.getContext('2d');
    cc.setTransform(k, 0, 0, k, 0, (h + 6) * k);
    const q = rng(Math.round(x) * 7 + 3);
    // its top edge, uneven
    cc.beginPath();
    cc.moveTo(0, 0);
    let px = 0;
    while (px < w) {
      const dy = q() < 0.16 ? 8 + q() * 9 : q() * 2.5;
      cc.lineTo(px, -h + dy);
      px = Math.min(w, px + 20 + q() * 44);
      cc.lineTo(px, -h + dy);
    }
    cc.lineTo(w, 0);
    cc.closePath();
    cc.clip();
    cc.fillStyle = tone(color, 0.62);
    cc.fillRect(0, -h - 6, w, h + 8);
    for (let yy = -20, row = 0; yy > -h - 22; yy -= 20, row++) {
      for (let xx = row % 2 ? -20 : 0; xx < w; xx += 40) {
        const t = 0.9 + q() * 0.2;
        const d = (q() - 0.5) * 1.2;
        cc.fillStyle = tone(color, t);
        cc.fillRect(xx + 1, yy + 1 + d, 38, 18);
        cc.fillStyle = 'rgba(255,248,228,0.2)';
        cc.fillRect(xx + 1, yy + 1 + d, 38, 1.5);
        cc.fillStyle = 'rgba(30,20,14,0.2)';
        cc.fillRect(xx + 1, yy + 17 + d, 38, 2);
        for (let i = 0; i < 5; i++) {
          cc.fillStyle = q() < 0.5 ? 'rgba(40,28,20,0.12)' : 'rgba(255,246,226,0.12)';
          cc.fillRect(xx + 2 + q() * 34, yy + 3 + q() * 13, 1 + q() * 4, 1 + q() * 2);
        }
        // mortar squeezed out and left
        cc.fillStyle = tone(color, 1.08);
        if (q() < 0.4) cc.fillRect(xx + q() * 26, yy + 19 + d, 6 + q() * 10, 2);
      }
    }
    for (let i = 0; i < w / 60; i++) stain(cc, q() * w, -h, 8 + q() * 16, h * (0.4 + q() * 0.5), 0.2, q);
    const g = cc.createLinearGradient(0, -h, 0, 0);
    g.addColorStop(0, 'rgba(255,246,222,0.16)');
    g.addColorStop(0.4, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(26,18,12,0.42)');
    cc.fillStyle = g;
    cc.fillRect(0, -h - 6, w, h + 8);
    if (WALLS.size > 30) WALLS.clear();
    WALLS.set(key, cv);
  }
  c.drawImage(cv, x, -h - 6, w, h + 8);
}

// Anything else worth drawing once: `draw(c)` in world units, within the box
// [x, y, w, h], kept under `key`.
const ONCE = new Map();
export function onceImage(c, key, [x, y, w, h], draw) {
  let cv = ONCE.get(key);
  if (!cv) {
    const k = Math.min(1.3, 2000 / w, 2000 / h);
    cv = document.createElement('canvas');
    cv.width = Math.ceil(w * k);
    cv.height = Math.ceil(h * k);
    const cc = cv.getContext('2d');
    cc.setTransform(k, 0, 0, k, -x * k, -y * k);
    draw(cc);
    if (ONCE.size > 40) ONCE.clear();
    ONCE.set(key, cv);
  }
  c.drawImage(cv, x, y, w, h);
}
