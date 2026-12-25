// What is behind the windows. Every open window has a room in it, baked into
// the façade with the wall: the far wall, its corner and ceiling, a thing or
// two. On top, per frame, the few rooms with someone home, as the hour has
// it: a figure passing by day, a lamp at dusk, a candle set low at night
// (light draws fire), and at dawn almost nothing.

import { rng, clamp } from '../engine/util.js';
import { windowFrame } from './architecture.js';

const TAU = Math.PI * 2;

// 'day' | 'dusk' | 'night' | 'dawn' | 'none', set when an act starts.
let hour = 'day';
export function setHour(h) {
  hour = h || 'none';
}
export const HOUR_OF = { act1: 'day', act2: 'dusk', act2r: 'dusk', act2w: 'dusk', act2g: 'dusk', act3: 'none', act3r: 'none', act3w: 'night', act3v: 'night', act4: 'dawn' };

// ------------------------------------------------- the room, baked once --

// Drawn into the façade's canvas over the dark opening. Low contrast: a room
// seen from a bright street, from below.
export function paintRoom(c, x, y, w, h, seed) {
  const r = rng(seed);
  const wall = ['#4a3d32', '#3c4442', '#4b4334', '#443842', '#3f4633'][Math.floor(r() * 5)];
  const left = r() < 0.5;
  const cx = left ? x + w * (0.2 + r() * 0.12) : x + w * (0.7 + r() * 0.12); // the room's far corner
  const cy = y + h * 0.2;
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  // the two walls either side of the corner, and the ceiling over them
  c.globalAlpha = 0.85;
  c.fillStyle = wall;
  c.fillRect(x, y, w, h);
  c.fillStyle = 'rgba(8,6,5,0.42)';
  c.beginPath();
  if (left) c.moveTo(x, y - 6), c.lineTo(cx, cy), c.lineTo(cx, y + h), c.lineTo(x, y + h);
  else c.moveTo(x + w, y - 6), c.lineTo(cx, cy), c.lineTo(cx, y + h), c.lineTo(x + w, y + h);
  c.fill();
  c.fillStyle = 'rgba(5,4,3,0.5)';
  c.beginPath();
  c.moveTo(x, y);
  if (left) c.lineTo(x, y - 6), c.lineTo(cx, cy), c.lineTo(x + w, cy);
  else c.lineTo(x, cy), c.lineTo(cx, cy), c.lineTo(x + w, y - 6);
  c.lineTo(x + w, y);
  c.fill();
  // one or two things on the far wall
  const fx = left ? cx + 6 : x + 5;
  const fw = left ? x + w - cx - 10 : cx - x - 10;
  const kind = Math.floor(r() * 6);
  c.globalAlpha = 0.7;
  if (kind === 0) {
    // a framed photograph
    c.fillStyle = '#6a5a42';
    c.fillRect(fx + fw * 0.3, y + h * 0.36, 15, 19);
    c.fillStyle = '#1c1815';
    c.fillRect(fx + fw * 0.3 + 2, y + h * 0.36 + 2, 11, 15);
  } else if (kind === 1) {
    // a shelf, a few jars
    c.fillStyle = '#5a4630';
    c.fillRect(fx, y + h * 0.55, fw * 0.8, 3);
    for (let i = 0; i < 4; i++) {
      c.fillStyle = ['#6e6a5a', '#5a6a5e', '#7a5a42', '#66604e'][i];
      const jh = 7 + r() * 7;
      c.fillRect(fx + 3 + i * (fw * 0.19), y + h * 0.55 - jh, 6, jh);
    }
  } else if (kind === 2) {
    // a wardrobe, its door open
    c.fillStyle = '#4a3826';
    c.fillRect(fx + fw * 0.35, y + h * 0.34, fw * 0.6, h);
    c.fillStyle = '#1a1310';
    c.fillRect(fx + fw * 0.4, y + h * 0.38, fw * 0.22, h);
  } else if (kind === 3) {
    // the doorway to the next room, a little lighter
    c.fillStyle = '#5c5344';
    c.fillRect(fx + fw * 0.3, y + h * 0.32, 24, h);
    c.fillStyle = '#26201b';
    c.fillRect(fx + fw * 0.3 + 3, y + h * 0.32 + 4, 18, h);
  } else if (kind === 4) {
    // a calendar, and the crack beside it
    c.fillStyle = '#8a8270';
    c.fillRect(fx + fw * 0.45, y + h * 0.4, 13, 17);
    c.fillStyle = '#7a3a2e';
    c.fillRect(fx + fw * 0.45, y + h * 0.4, 13, 5);
    c.strokeStyle = 'rgba(10,8,6,0.8)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(fx + 4, cy + 2);
    c.lineTo(fx + 11, cy + 22);
    c.lineTo(fx + 7, cy + 40);
    c.stroke();
  }
  // a bulb on its wire (there is no power for it)
  if (r() < 0.45) {
    const bx = x + w * (0.35 + r() * 0.3);
    c.strokeStyle = '#17120f';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(bx, y);
    c.lineTo(bx, y + h * 0.24);
    c.stroke();
    c.fillStyle = '#7d7768';
    c.beginPath();
    c.arc(bx, y + h * 0.27, 3.4, 0, TAU);
    c.fill();
  }
  c.restore();
}

// ------------------------------------------------ the rooms with someone --

const HOMES = new Map(); // which windows, per building and hour
function homes(open, seed) {
  const key = `${hour}|${seed}|${open.length ? open[0].rect[0] : 0}`;
  let H = HOMES.get(key);
  if (H) return H;
  const r = rng(seed * 97 + 13);
  const want = { day: 0.32, dusk: 0.45, night: 0.24, dawn: 0.08, none: 0 }[hour] ?? 0;
  H = open
    .filter((o) => o.f > 0 || hour !== 'day') // (by day the ground floor is busy enough outside)
    .map((o) => ({ ...o, roll: r(), at: r() * 40, tone: Math.floor(r() * 4), dir: r() < 0.5 ? -1 : 1 }))
    .filter((o) => o.roll < want)
    .slice(0, hour === 'dusk' ? 4 : 2);
  HOMES.set(key, H);
  if (HOMES.size > 200) HOMES.delete(HOMES.keys().next().value);
  return H;
}

// A warm pool of light, drawn once and laid in wherever it's wanted.
let POOL = null;
function pool() {
  if (POOL) return POOL;
  POOL = document.createElement('canvas');
  POOL.width = POOL.height = 64;
  const c = POOL.getContext('2d');
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,206,132,1)');
  g.addColorStop(0.35, 'rgba(255,164,84,0.45)');
  g.addColorStop(1, 'rgba(255,140,60,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  return POOL;
}

const CLOTH = ['#4a4f58', '#5a4a3c', '#54463f', '#3f4a42'];

// Head and shoulders at a window: someone standing in the room (their floor
// is `sill` below the opening).
function person(c, x, floorY, tone, lean, dark) {
  c.save();
  c.translate(x, floorY);
  c.fillStyle = dark ? '#15100c' : CLOTH[tone];
  c.beginPath();
  c.moveTo(-21, 0);
  c.lineTo(-21, -118);
  c.quadraticCurveTo(-19, -138, -5 + lean, -139);
  c.lineTo(5 + lean, -139);
  c.quadraticCurveTo(19, -138, 21, -118);
  c.lineTo(21, 0);
  c.fill();
  c.fillStyle = dark ? '#1a130e' : '#8a6a52';
  c.fillRect(-4.5 + lean, -146, 9, 10);
  c.beginPath();
  c.ellipse(lean * 1.4, -154, 9, 11, 0, 0, TAU);
  c.fill();
  c.fillStyle = tone === 1 && !dark ? '#7d7466' : '#15110e'; // hair, or a scarf
  c.beginPath();
  c.ellipse(lean * 1.4 - 0.5, -158, 10, 9, 0, Math.PI, 0);
  c.fill();
  c.restore();
}

export function interiors(R, open, seed, t) {
  if (hour === 'none' || !open?.length) return;
  for (const o of homes(open, seed)) {
    const [x, y, w, h] = o.rect;
    const floorY = y + h + 86; // (the sill is 86 above the floor)
    if (hour === 'day') {
      // someone crosses the room now and then, stops at the window, goes on
      const T = 26;
      const k = ((t + o.at) % T) / T;
      if (k > 0.36) continue;
      const u = k / 0.36;
      const go = u < 0.35 ? u / 0.35 / 2 : u < 0.65 ? 0.5 : 0.5 + ((u - 0.65) / 0.35) / 2;
      const px = x + w / 2 + o.dir * (go - 0.5) * (w + 60);
      R.paint((c) => {
        c.save();
        c.beginPath();
        c.rect(x, y, w, h);
        c.clip();
        c.globalAlpha = 0.8;
        person(c, px, floorY, o.tone, Math.sin(t * 1.3 + o.at) * 1.2, false);
        c.fillStyle = 'rgba(20,14,10,0.34)'; // (indoors, out of the sun)
        c.fillRect(x, y, w, h);
        c.globalAlpha = 1;
        if (o.joinery) windowFrame(c, o.rect, o.joinery);
        c.restore();
      });
      continue;
    }
    const lamp = hour === 'dusk';
    const fl = lamp ? 0.95 + Math.sin(t * 13 + o.at) * 0.025 : 0.8 + Math.sin(t * 7.3 + o.at) * Math.sin(t * 2.9 + o.at * 2) * 0.2;
    const lx = x + w * (o.dir > 0 ? 0.68 : 0.32);
    const ly = lamp ? y + h * 0.42 : y + h - 6;
    const amp = lamp ? 0.85 : 0.5;
    const reach = lamp ? h * 1.9 : h * 1.3;
    // the lit room, and whoever is sitting up in it, against the light
    R.glow((c) => {
      c.save();
      c.beginPath();
      c.rect(x + 2, y + 2, w - 4, h - 3);
      c.clip();
      c.globalAlpha = amp * fl;
      c.drawImage(pool(), lx - reach / 2, ly - reach / 2, reach, reach);
      if (!lamp) {
        c.globalAlpha = clamp(fl);
        c.fillStyle = '#ffe9bd';
        c.fillRect(lx - 0.9, ly - 4, 1.8, 4);
      }
      if (o.roll % 0.1 < 0.055) {
        const sway = Math.sin(t * 0.5 + o.at) * 3;
        c.globalCompositeOperation = 'destination-out'; // (their shape, cut out of the light)
        c.globalAlpha = 0.9;
        person(c, x + w * (o.dir > 0 ? 0.3 : 0.7) + sway, floorY + (lamp ? 0 : 34), o.tone, sway * 0.4, true);
      }
      if (o.joinery) {
        // the window's own bars, black against it
        c.globalCompositeOperation = 'destination-out';
        c.globalAlpha = 0.8;
        c.fillRect(x + w / 2 - 2.2, y + h * 0.26, 4.4, h);
        c.fillRect(x, y + h * 0.26 - 1.8, w, 3.6);
      }
      c.restore();
    });
    // and a little of it on the sill
    R.glow((c) => {
      c.globalAlpha = 0.16 * fl;
      c.drawImage(pool(), lx - 40, y + h - 12, 80, 22);
    });
  }
}
