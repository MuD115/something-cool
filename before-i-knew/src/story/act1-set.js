// Act 1's world: where everything stands, and how each place is drawn and lit.
// Left to right: Zeitoun Street → the junction → Well Street → the corner →
// the spotter's building → the open stretch → the school → the car-battery
// room → the corner with the dead olive tree.

import { lerp, clamp, rng, noise1, mixc, smooth } from '../engine/util.js';
import * as T from '../sets/town.js';
import { horizon, rgbOf } from '../sets/horizon.js';
import { alleyImage, blend, lot, blockWall, tinted, spall } from '../sets/architecture.js';
import { depthCast, deepScenery, figureBox } from '../engine/dof.js';
import { DEPTH, extrudePoly, extrudeRect } from '../sets/depth.js';
import { Person, POSES } from '../rigs/person.js';
import * as A from '../sets/ambient.js';
import { leaf, grapes } from '../sets/farewell.js';

export const X = {
  start: 150,
  vine: 620,
  pigeon: 980,
  curtain0: 1450,
  curtain1: 1800,
  sag0: 1565,
  sag1: 1695,
  wall0: 2110,
  wall1: 2250,
  shop: 2460,
  junction: 3110,
  oldMan: 3660,
  door: 4150,
  shard: 4470,
  corner: 4930,
  cross1: 5330,
  spotter: 5700,
  heli: 6250,
  coverWall: 6380,
  collapsed: 7250,
  layla: 7380,
  scrap: 7470,
  lowWall: 7590,
  stairs: 7740,
  school: 7650,
  catWall: 7960,
  classroom: 8050,
  battery: 8620,
  newsStart: 9250,
  kerb: 9520,
  olive: 9730,
  abu: 9640,
  south: 10020,
  end: 10250,
};

// Façades along the far side of the street (depth 1, so actors' shadows
// fall on them). Gaps leave room for side streets.
const BLOCKS = [
  { x: -420, w: 400, floors: 4, seed: 1, color: T.CONCRETE[2] },
  { x: -20, w: 430, floors: 5, seed: 2, color: T.CONCRETE[0], torn: 0.5, tornLeft: false, holes: [[0.3, 0.45, 26]], balcony: [3, 0.1, 0.22], laundry: true, dishes: [[0.8, 4]] },
  { x: 410, w: 320, floors: 3, seed: 3, color: T.CONCRETE[3], ac: [[0.2, 2]] },
  { x: 730, w: 390, floors: 4, seed: 4, color: T.CONCRETE[1], dishes: [[0.25, 3], [0.7, 3]], holes: [[0.75, 0.3, 18]] },
  { x: 1120, w: 330, floors: 5, seed: 5, color: T.CONCRETE[4], torn: 0.45, tornLeft: false },
  { x: 1800, w: 370, floors: 4, seed: 6, color: T.CONCRETE[5], graffiti: [['حرية', 0.5, -230, 44, 'rgba(120,40,34,0.75)']], holes: [[0.2, 0.2, 22]] },
  { x: 2170, w: 250, floors: 3, seed: 7, color: T.CONCRETE[2], torn: 0.8, tornLeft: true },
  { x: 2420, w: 470, floors: 4, seed: 8, color: T.CONCRETE[0], shopFront: true, balcony: [2, 0.7, -0.05], laundry: true },
  { x: 3320, w: 390, floors: 4, seed: 9, color: T.CONCRETE[1], dishes: [[0.5, 4]] },
  { x: 3710, w: 290, floors: 3, seed: 10, color: T.CONCRETE[3], holes: [[0.5, 0.3, 30]] },
  { x: 4000, w: 330, floors: 4, seed: 11, color: T.CONCRETE[5], ac: [[0.7, 1]] },
  { x: 4330, w: 600, floors: 4, seed: 12, color: T.CONCRETE[4], torn: 0.6, tornLeft: false, holes: [[0.25, 0.55, 34]], graffiti: [['الشعب يريد إسقاط النظام', 0.4, -60, 30, 'rgba(30,30,40,0.7)']] },
  { x: 5330, w: 620, floors: 4, seed: 13, color: T.CONCRETE[0], torn: 0.75, tornLeft: true, dishes: [[0.85, 3]] },
  { x: 5950, w: 300, floors: 1, seed: 14, color: T.CONCRETE[2], torn: 0.9, tornLeft: true },
  { x: 6560, w: 380, floors: 1, seed: 15, color: T.CONCRETE[1], torn: 0.8, tornLeft: false },
  { x: 6940, w: 310, floors: 2, seed: 16, color: T.CONCRETE[3], holes: [[0.4, 0.5, 24]] },
  { x: 8170, w: 260, floors: 4, seed: 17, color: T.CONCRETE[5] },
  { x: 8430, w: 470, floors: 4, seed: 18, color: T.CONCRETE[2], dishes: [[0.3, 4]], balcony: [2, 0.2, 0], laundry: true },
  { x: 8900, w: 380, floors: 5, seed: 19, color: T.CONCRETE[0], torn: 0.4, tornLeft: true, holes: [[0.6, 0.6, 28]] },
  { x: 9280, w: 320, floors: 3, seed: 20, color: T.CONCRETE[4] },
  { x: 9600, w: 280, floors: 2, seed: 21, color: T.CONCRETE[1] },
  { x: 10160, w: 420, floors: 4, seed: 22, color: T.CONCRETE[3] },
];

// ---------------------------------------------------------------- light --

export function sunLook(g) {
  const k = g.a.sunK;
  const drain = g.a.drain || 0;
  const fog = g.effects.fog;
  const sun = A.sunAt(A.DAY.one(k));
  const col = sun.color;
  const sunUv = [-0.28 - 0.1 * k, -0.95 + 0.85 * k];
  const lights = [
    { uv: sunUv, color: col, intensity: (1.25 - 0.2 * k) * (1 - fog * 0.45), radius: 0, rim: 0.55 + 0.6 * k },
    { uv: [0.5, -1.2], color: [0.55, 0.62, 0.78], intensity: 0.25 + fog * 0.3, radius: 0, rim: 0.2 },
  ];
  const torch = g.torchLight();
  if (torch) lights.push(torch);
  if (g.a.doorGlow) lights.push({ x: X.door + 30, y: -90, color: [1, 0.72, 0.45], intensity: g.a.doorGlow, radius: 0.15, rim: 0.6 });
  if (g.a.flashAt && g.time - g.a.flashAt < 0.4) {
    const f = 1 - (g.time - g.a.flashAt) / 0.4;
    lights.push({ x: g.a.flashX, y: -60, color: [1, 0.8, 0.55], intensity: 3 * f, radius: 0.5, rim: 1.2 });
  }
  return {
    ambient: mixc([0.3, 0.31, 0.38], [0.27, 0.23, 0.28], k).map((v) => v * (1 - drain * 0.35)),
    lights,
    groundShadow: 0.75 * (1 - fog * 0.6),
    god: fog > 0.15 ? { uv: sunUv, strength: 0.35 * fog } : null,
    bloom: 0.55,
    exposure: 0.86 - drain * 0.1,
    grain: 0.045,
    grade: { sat: lerp(0.9, 0.18, drain), contrast: lerp(1.07, 0.92, drain), lift: -0.01 * drain, tint: [1, 1 - 0.02 * drain, 1 - 0.04 * drain], shadows: mixc([0.96, 0.98, 1.05], [0.98, 0.98, 1], drain), highs: mixc([1.05, 1.01, 0.93], [1, 1, 1], drain) },
    // a thin summer haze of dust at street level
    fog: { density: 0.07 + 0.25 * fog, height: 160, color: mixc([0.92, 0.86, 0.74], [0.95, 0.75, 0.55], k) },
  };
}

export const shearFor = (g) => A.sunAt(A.DAY.one(g.a.sunK)).shear;
const squashFor = (g) => A.sunAt(A.DAY.one(g.a.sunK)).squash;

// ---------------------------------------------------------------- sky ----

function skyStops(k) {
  const a = [[0, '#6f8fb4'], [0.45, '#a9bccb'], [0.75, '#d9d3c4']];
  const b = [[0, '#56688e'], [0.45, '#b99b86'], [0.75, '#e8b27a']];
  return a.map(([p, ca], i) => {
    const A = [1, 3, 5].map((j) => parseInt(ca.slice(j, j + 2), 16));
    const B = [1, 3, 5].map((j) => parseInt(b[i][1].slice(j, j + 2), 16));
    return [p, `rgb(${A.map((v, j) => Math.round(lerp(v, B[j], k))).join(',')})`];
  });
}

// ------------------------------------------------------------ side street --

// A street running away from us, into the gap between two blocks.
function sideStreet(R, x0, x1, { seed = 1, minaret = false, t = 0, curtainWindow = false, mode = 'bokeh', warm = 0 } = {}) {
  const xc = (x0 + x1) / 2;
  const vy = -92;
  const w = Math.round(warm * 8) / 8;
  const fn = (c) => {
    if (minaret) T.minaret(c, xc + 6, vy + 4, 0.5, '#b3a48a');
    alleyImage(c, x0, x1, { seed, vy, lit: blend('#d3bf9c', '#e0b27e', w), shade: blend('#8f8576', '#857468', w), ground: blend('#a8987e', '#a88c6c', w), haze: blend('#e2d6bf', '#f0cfa0', w), end: curtainWindow ? 'house' : 'open', wash: !minaret });
    if (curtainWindow) {
      // a window at the far end, a curtain lifting in it
      const lift = 0.5 + 0.5 * Math.sin(t * 2.1);
      c.fillStyle = '#4a3f36';
      c.fillRect(xc - 7, vy - 26, 14, 13);
      c.fillStyle = '#efe6d4';
      c.beginPath();
      c.moveTo(xc - 7, vy - 26);
      c.lineTo(xc + 2, vy - 26);
      c.quadraticCurveTo(xc + 2 + lift * 4, vy - 18, xc - 1 + lift * 6, vy - 13);
      c.lineTo(xc - 7, vy - 13);
      c.fill();
    }
  };
  deepScenery(R, fn, [x0, -720, x1, 8], xc, vy, x1 - x0, mode);
}

// ------------------------------------------------------- shop and olive --

// Abu Rayyan's shopfront, at people's scale: a rolling shutter 235 tall, half
// down and dented, a sign above it, and a torn awning whose fringe stirs.
function shopFront(R, x, t, { w = 220, sign = 'دكّان أبو ريّان', open = 0.45 } = {}) {
  const H = 235;
  R.paint((c) => {
    c.fillStyle = '#1b1612';
    c.fillRect(x, -H, w, H);
    c.fillStyle = 'rgba(80,66,52,0.6)'; // empty shelves inside
    for (let i = 0; i < 5; i++) c.fillRect(x + 10, -200 + i * 40, w - 20, 5);
    c.fillStyle = '#8c8a86';
    c.fillRect(x - 5, -H - 12, w + 10, 14);
    c.fillStyle = '#2f4a5a'; // the sign
    c.fillRect(x + 8, -H - 54, w - 16, 44);
    c.fillStyle = '#e8dcc0';
    c.font = '28px "Aref Ruqaa", "Noto Naskh Arabic", serif';
    c.textAlign = 'center';
    c.direction = 'rtl';
    c.fillText(sign, x + w / 2, -H - 22);
  });
  R.cast((c) => {
    const sh = H * (1 - open);
    c.fillStyle = '#7d7c78';
    c.beginPath();
    c.moveTo(x, -H);
    c.lineTo(x + w, -H);
    c.lineTo(x + w, -H + sh);
    c.quadraticCurveTo(x + w * 0.55, -H + sh + 24, x + w * 0.4, -H + sh - 4);
    c.lineTo(x, -H + sh + 6);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.25)';
    c.lineWidth = 1.5;
    for (let y = -H + 4; y < -H + sh; y += 8) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + w, y);
      c.stroke();
    }
    // a strip of the awning that did not fall, fringe moving in the draught
    const n = 11;
    for (let i = 0; i < n; i++) {
      const fx = x - 4 + (i * (w + 8)) / n;
      const sw = A.windAt(t, fx, i * 0.7) * 3 + Math.sin(t * 2.4 + i * 1.9) * 1.5;
      c.fillStyle = i % 2 ? '#c9bfa6' : '#8a3a30';
      c.beginPath();
      c.moveTo(fx, -H - 12);
      c.lineTo(fx + (w + 8) / n, -H - 12);
      c.lineTo(fx + (w + 8) / n + sw, -H + 18 + (i % 3) * 5);
      c.lineTo(fx + sw * 1.1, -H + 14);
      c.closePath();
      c.fill();
    }
  });
}

// The dead olive, its twigs just stirring: the trunk is still, the fine
// branches give a little.
function deadOlive(R, x, t) {
  R.cast((c) => {
    c.strokeStyle = '#6a625a';
    c.lineCap = 'round';
    const w0 = A.windAt(t, x, x * 0.01);
    const branch = (bx, by, ang, len, w, d) => {
      const a2 = ang + (d > 1 ? w0 * 0.035 * (d - 1) + Math.sin(t * 1.9 + d * 1.3 + bx * 0.05) * 0.008 * d : 0);
      const ex = bx + Math.cos(a2) * len;
      const ey = by + Math.sin(a2) * len;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(bx, by);
      c.quadraticCurveTo(bx + Math.cos(a2 + 0.4) * len * 0.5, by + Math.sin(a2 + 0.4) * len * 0.5, ex, ey);
      c.stroke();
      if (d < 4) {
        branch(ex, ey, a2 - 0.45 - d * 0.05, len * 0.7, w * 0.62, d + 1);
        branch(ex, ey, a2 + 0.5, len * 0.62, w * 0.6, d + 1);
      }
    };
    branch(x, 0, -Math.PI / 2 - 0.1, 90, 22, 0);
  });
}

// What moves on the street on its own: curtains in empty windows, a washing
// line across a side street, smoke from stove pipes, pigeons, a bag on the
// draught, a dripping pipe.
function streetLife(R, g, t, near) {
  const a = g.a;
  const cx = R.cam.x;
  const warm = clamp(a.sunK || 0);
  // curtains blown out of first-floor windows (a few, spread along the street)
  const CUR = [[1, 1, 0], [3, 2, 1], [5, 1, 2], [8, 0, 3], [10, 2, 4], [12, 1, 5], [17, 2, 6], [18, 1, 7], [19, 1, 8], [21, 2, 9]];
  for (const [bi, k, ph] of CUR) {
    const b = BLOCKS[bi];
    if (!near(b.x, b.x + b.w)) continue;
    const [wx, wy, ww, wh] = T.windowRect(b, 1, Math.min(k, Math.max(2, Math.round(b.w / 110)) - 1));
    if (wy + wh > -30) continue;
    R.cast((c) => {
      const cols = ['#c9bfa6', '#8e6f5a', '#b9b4a6', '#7d8a8e'];
      // one drawn half back, one lifting out over the sill
      A.cloth(c, wx + 2, wy + 4, ww * 0.34, wh * 0.9, cols[ph % 4], t, ph, { amp: 2.4, sag: 2, folds: 0.08, period: 3.1 });
      A.cloth(c, wx + ww - 6, wy + 2, 12, wh * 0.45, cols[(ph + 1) % 4], t, ph + 2, { amp: 7, sag: 2, folds: 0, period: 2.6 });
    });
  }
  // a washing line across the junction's side street
  if (near(2890, 3320)) {
    R.cast((c) => {
      c.strokeStyle = '#2a2420';
      c.lineWidth = 1.2;
      A.wire(c, 2896, -318, 3316, -332, 34, t, 1.1);
      const items = [[0.18, 40, 70, '#d9d2c2'], [0.36, 28, 46, '#6f7e86'], [0.52, 30, 64, '#a25a46'], [0.7, 44, 74, '#b9ab8e']];
      for (const [u, w, h, col] of items) {
        const lx = 2896 + 420 * u;
        const ly = -318 - 14 * u + 34 * 4 * u * (1 - u) * 0.5 + A.windAt(t, lx, 1.1) * 0.8;
        A.cloth(c, lx - w / 2, ly, w, h, col, t, u * 9, { amp: 4, sag: 3 });
      }
    });
  }
  // thin smoke: a cook-fire pipe out of one ground-floor window, a stove pipe on two low roofs
  if (near(3710, 4000)) {
    const [wx, wy, ww] = T.windowRect(BLOCKS[9], 0, 1);
    R.cast((c) => {
      c.fillStyle = '#4a4540';
      c.fillRect(wx + ww * 0.6, wy - 70, 6, 80);
      c.fillRect(wx + ww * 0.6 - 3, wy - 74, 12, 5);
    });
    A.smoke(R, wx + ww * 0.6 + 3, wy - 76, t, { warm, h: 190, w: 20, alpha: 0.28, seed: 1 });
  }
  for (const [px, py, sd] of [[6130, -226, 2], [6640, -226, 3]]) {
    if (!near(px - 40, px + 40)) continue;
    R.cast((c) => {
      c.fillStyle = '#3f3a36';
      c.fillRect(px - 4, py - 46, 8, 48);
      c.fillRect(px - 8, py - 50, 16, 5);
    });
    A.smoke(R, px, py - 52, t, { warm, h: 170, w: 18, alpha: 0.26, seed: sd });
  }
  // pigeons: two on rooftops and walls, a flock across the sky now and then
  const sit = [[6160, -224, 1], [X.coverWall + 20, -108, 2], [X.catWall - 28, -151, 3], [X.kerb + 262, -41, 4]];
  for (const [px, py, sd] of sit) if (near(px - 30, px + 30)) A.perch(R, px, py, t, sd);
  A.flock(R, cx, t, { y: -360, n: 5, every: 47, dur: 11, seed: 1 });
  A.flock(R, cx, t, { y: -300, n: 3, every: 61, dur: 13, seed: 5, dir: -1 });
  // a plastic bag on the draught, a drip from a broken pipe by the wall
  A.bag(R, cx, t, { every: 43, dur: 16, seed: 2 });
  for (const [dx, dy, sd] of [[1262, -118, 1], [7128, -140, 2]]) {
    if (!near(dx - 30, dx + 30)) continue;
    R.cast((c) => {
      c.fillStyle = '#4a4d52';
      c.fillRect(dx - 16, dy - 4, 20, 6); // the pipe's broken mouth
      c.fillRect(dx - 18, dy - 40, 5, 38);
    });
    A.drip(R, dx, dy + 2, 0, t, sd);
  }
  // a sunbeam through the stairwell's doorway
  if (near(X.stairs - 80, X.stairs + 80)) A.sunMotes(R, X.stairs - 40, X.stairs + 40, -180, -20, t, { n: 8, seed: 3 });
}

// --------------------------------------------------------------- scenes --

// the daughter's door, at people's scale (it was 64 x 170)
const DOOR_H = 205;
const DOOR_W = 80;

// the spotter's window (world units)
const SPOT_WIN = { x0: X.spotter - 40, x1: X.spotter + 85, top: -470, sill: -372, floor: -330 };

export function drawStreet(R, g) {
  const t = g.time;
  const a = g.a;
  const cx = R.cam.x;
  const near = (x0, x1) => x1 > cx - 1400 && x0 < cx + 1400;
  const dof = g.settings.get('dof') || 'bokeh';

  {
    const sk = clamp(a.sunK || 0);
    T.sky(R, skyStops(a.sunK), { sun: [lerp(0.2, 0.12, sk), lerp(0.1, 0.4, sk * sk * (3 - 2 * sk))], warmth: sk });
  }
  const stops = skyStops(a.sunK);
  horizon(R, {
    haze: rgbOf(stops[stops.length - 1][1]),
    shade: mixc([128, 118, 106], [98, 86, 84], a.sunK || 0),
    cloud: mixc([255, 248, 236], [255, 214, 180], a.sunK || 0),
    span: 11000,
    seed: 4,
    t,
    lite: g.settings.get('quality') === 'low',
  });
  // smoke from elsewhere in Ghouta, always somewhere
  T.plume(R, 900, 60, t, { depth: 0.18, age: 1, height: 380, width: 60, alpha: 0.45, color: [90, 86, 84] });
  // the barrel bomb's dust, a district away: behind the nearer rooftops
  if (a.plumeAt) T.plume(R, a.plumeX, 60, t, { depth: 0.3, age: (g.time - a.plumeAt) / 9, height: 520, width: 150, alpha: 0.8, color: [140, 120, 98] });
  if (a.fil) T.plume(R, a.fil.x, 60, t, { depth: 0.3, age: (g.time - a.fil.t) / 9, height: 420, width: 110, alpha: 0.7 });
  T.skyline(R, { depth: 0.32, y: 40, color: '#8f8474', seed: 9, haze: ['#cfc4b2', 0.18], minarets: [1500], behind: { wall: '#9f8767', haze: '#bdbdb8', far: 0.34 } });

  // the jet: low, fast, gone before you find it. A thin vapour trail and a
  // shimmer of hot exhaust behind it.
  if (a.jetFly) {
    const k = (g.time - a.jetFly.t0) / a.jetFly.dur;
    if (k > -0.05 && k < 2.2) {
      R.layer(0.35);
      R.paint((c) => {
        const x = lerp(a.jetFly.x0, a.jetFly.x1, Math.min(Math.max(k, 0), 1.2));
        const y = -330 + k * 24;
        const fade = k > 1 ? Math.max(0, 1 - (k - 1) / 1.2) : 1;
        const tail = 900;
        const grad = c.createLinearGradient(x - tail, y, x - 60, y);
        grad.addColorStop(0, 'rgba(238,238,234,0)');
        grad.addColorStop(1, `rgba(238,238,234,${0.4 * fade})`);
        c.strokeStyle = grad;
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(x - tail, y + 10);
        c.lineTo(x - 60, y + 2);
        c.stroke();
        if (k < 1.2) T.jet(c, x, y, 1.5, t);
      });
      R.layer(1);
    }
  }

  // far side of the street
  for (const b of BLOCKS) if (near(b.x, b.x + b.w)) T.block(R, b, t);
  // Shadows of the blocks on our side of the street (off camera) fall
  // across the façades in slanted bands; they grow as the sun drops.
  R.shadow((c) => {
    const k = a.sunK;
    c.fillStyle = 'rgba(0,0,0,1)';
    for (let i = 0; i < BLOCKS.length; i++) {
      const b = BLOCKS[i];
      if (!near(b.x - 200, b.x + b.w + 200)) continue;
      const h = 120 + ((i * 97) % 5) * 55 + k * 180;
      const x0 = b.x + ((i * 53) % 3) * 60 - 80;
      const w = b.w * (0.45 + ((i * 31) % 4) * 0.12);
      c.beginPath();
      c.moveTo(x0, 10);
      c.lineTo(x0, -h);
      c.lineTo(x0 + w, -h + w * 0.55);
      c.lineTo(x0 + w + 40, 10);
      c.closePath();
      c.fill();
    }
  }, 0, 0, 0, 1);
  if (near(1450, 1800)) lot(R, 1450, 1800, { seed: 4 });
  if (near(2890, 3320)) sideStreet(R, 2890, 3320, { seed: 3, minaret: true, t, mode: dof, warm: a.sunK });
  if (near(4930, 5330)) sideStreet(R, 4930, 5330, { seed: 5, curtainWindow: true, t, mode: dof, warm: a.sunK });
  if (near(9880, 10160)) sideStreet(R, 9880, 10160, { seed: 8, t, mode: dof, warm: a.sunK });

  T.street(R, -500, 10800);
  T.cables(R, cx);
  streetLife(R, g, t, near);

  // --- props behind the actors ---
  if (near(X.vine - 100, X.vine + 100)) {
    T.vine(R, X.vine, t);
    // the crown of the vine moves as one in the draught, with a few extra leaves
    R.cast((c) => {
      const v = X.vine;
      A.leaves(c, v + 10, -70, [[-26, -50, 11], [-6, -88, 10], [14, -112, 11], [-34, -108, 9], [26, -66, 10], [-14, -140, 9], [10, -150, 10], [-44, -132, 8]], ['#5f7a3a', '#6d8a44', '#587236'], t, 0.7, 0.05);
    });
  }
  if (near(X.wall0 - 60, X.wall1 + 60)) T.rubble(R, X.wall0 - 20, X.wall1 - X.wall0 + 40, 100, { seed: 21 });
  if (near(X.shop, X.shop + 240)) shopFront(R, X.shop, t);
  if (near(X.oldMan - 200, X.door + 200)) {
    // the daughter's door at the end of the alley
    R.paint((c) => {
      // a door at people's scale: 205 tall, 92 wide, the frame 6 thick
      c.fillStyle = '#3a2c20';
      c.fillRect(X.door - 14, -DOOR_H, DOOR_W + 12, DOOR_H);
      c.fillStyle = '#1a130e';
      c.fillRect(X.door - 8, -DOOR_H + 6, (DOOR_W) * (1 - (a.doorOpen || 0)), DOOR_H - 6);
    });
    if (a.doorOpen) R.glow((c) => {
      c.fillStyle = `rgba(255,190,120,${0.25 * a.doorOpen})`;
      c.fillRect(X.door - 8 + DOOR_W * (1 - a.doorOpen), -DOOR_H + 6, DOOR_W * a.doorOpen, DOOR_H - 6);
    });
    if (a.cansOnGround) R.cast((c) => {
      T.jerryCan(c, X.oldMan + 30, 0);
      if (a.cansOnGround > 1) T.jerryCan(c, X.oldMan + 60, 0, 1, '#d4a82a');
    });
  }
  if (near(X.shard - 100, X.shard + 100)) {
    T.rubble(R, X.shard - 80, 170, 34, { seed: 30, rebar: false });
    if (!g.hasTool('mirror')) {
      R.cast((c) => {
        c.fillStyle = '#6b5a48';
        c.fillRect(X.shard + 20, -16, 12, 8); // a child's sandal
      });
      const tw = 0.5 + 0.5 * Math.sin(t * 5);
      R.glow((c) => {
        c.fillStyle = `rgba(255,255,240,${0.6 + tw * 0.4})`;
        c.beginPath();
        c.moveTo(X.shard - 6, -22);
        c.lineTo(X.shard + 8, -26);
        c.lineTo(X.shard + 4, -18);
        c.fill();
        c.fillStyle = `rgba(255,255,230,${0.35 * tw})`;
        c.fillRect(X.shard - 12, -23, 26, 1.5);
        c.fillRect(X.shard, -34, 1.5, 22);
      });
    }
  }
  // spotter's post: the dark room behind his window, and the rope
  if (near(X.spotter - 300, X.spotter + 300)) {
    R.paint((c) => {
      const g2 = c.createLinearGradient(0, SPOT_WIN.top, 0, SPOT_WIN.sill);
      g2.addColorStop(0, '#1d1a17');
      g2.addColorStop(1, '#2b2621');
      c.fillStyle = g2;
      c.fillRect(SPOT_WIN.x0, SPOT_WIN.top, SPOT_WIN.x1 - SPOT_WIN.x0, SPOT_WIN.sill - SPOT_WIN.top + 4);
    });
    if (a.rope !== undefined && a.rope < 1.2) {
      const ry = lerp(SPOT_WIN.sill, -150, clamp(a.rope));
      R.cast((c) => {
        c.strokeStyle = '#3a3026';
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(X.spotter - 10, SPOT_WIN.sill);
        c.lineTo(X.spotter - 10 + Math.sin(t * 2) * 3, ry);
        c.stroke();
        if (!g.hasTool('walkie')) {
          c.fillStyle = '#1c1c1e';
          c.fillRect(X.spotter - 16, ry, 12, 28);
          c.fillRect(X.spotter - 13, ry - 10, 2, 10);
        }
      });
    }
  }
  if (near(6200, 6700)) {
    T.rubble(R, 6150, 200, 60, { seed: 40 });
    T.lowWall(R, X.coverWall - 60, 170, 110, '#b1a48e');
  }
  // the school and the children's scrap
  if (near(X.collapsed - 100, X.school + 600)) {
    T.rubble(R, X.collapsed, 400, 230, { seed: 50, color: '#b9aa8a' });
    T.block(R, { x: X.school, w: 520, floors: 3, fh: 130, color: '#c8b999', seed: 44, pocks: 6, shopFront: true, graffiti: [['مدرسة', 0.62, -234, 34, 'rgba(60,70,90,0.8)', 0]] }, t);
    R.paint((c) => {
      // the basement stairwell: a doorway a man walks into without stooping
      c.fillStyle = '#0c0a08';
      c.fillRect(X.stairs - 50, -205, 100, 205);
      extrudeRect(c, X.stairs - 58, -216, 116, 11, 16, { color: '#8f846e' });
      c.fillStyle = '#8f846e';
      c.fillRect(X.stairs - 58, -216, 116, 11);
      c.fillStyle = 'rgba(160,148,120,0.55)'; // steps going down, seen through
      for (let i = 0; i < 4; i++) c.fillRect(X.stairs - 46, -22 + i * 5, 92 - i * 16, 3);
      // the classrooms, through three tall windows: a board, a row of desks,
      // the children's drawings stuck to the glass
      for (let i = 0; i < 3; i++) {
        const wx = X.school + 178 + i * 114;
        c.fillStyle = '#d8ccae';
        c.fillRect(wx - 7, -201, 90, 122);
        const wg = c.createLinearGradient(0, -194, 0, -86);
        wg.addColorStop(0, '#2b2723');
        wg.addColorStop(1, '#40382f');
        c.fillStyle = wg;
        c.fillRect(wx, -194, 76, 108);
        c.fillStyle = '#5a6a52';
        c.fillRect(wx, -128, 76, 42); // the dado inside
        if (i === 1) {
          c.fillStyle = '#6a5236';
          c.fillRect(wx + 8, -182, 60, 36);
          c.fillStyle = '#2e4238';
          c.fillRect(wx + 11, -179, 54, 30);
          c.strokeStyle = 'rgba(235,235,220,0.6)';
          c.lineWidth = 1.2;
          c.beginPath();
          for (let k = 0; k < 3; k++) {
            c.moveTo(wx + 60 - k * 3, -172 + k * 8);
            c.lineTo(wx + 26 + k * 5, -172 + k * 8);
          }
          c.stroke();
        } else {
          c.fillStyle = 'rgba(210,196,160,0.35)';
          c.fillRect(wx + 16, -176, 18, 24);
          c.fillRect(wx + 42, -172, 16, 20);
        }
        c.fillStyle = '#7a5c3a';
        c.fillRect(wx + 6, -104, 28, 4);
        c.fillRect(wx + 42, -104, 28, 4);
        c.fillStyle = '#4a3826';
        for (const lx of [9, 28, 45, 64]) c.fillRect(wx + lx, -100, 3, 14);
        // the frame, its bars, a pane or two gone and papered over
        c.fillStyle = '#5d7a72';
        c.fillRect(wx + 36, -194, 4, 108);
        c.fillRect(wx, -156, 76, 3);
        for (const ex of [0, 73]) c.fillRect(wx + ex, -194, 3, 108);
        c.strokeStyle = 'rgba(30,28,26,0.75)';
        c.lineWidth = 1.5;
        c.beginPath();
        for (let gx = wx + 12; gx < wx + 74; gx += 12) {
          c.moveTo(gx, -194);
          c.lineTo(gx, -86);
        }
        c.stroke();
        c.fillStyle = 'rgba(214,204,178,0.85)';
        if (i !== 1) c.fillRect(wx + (i ? 40 : 3), -153, 33, 40);
        c.strokeStyle = i ? '#b0493a' : '#3a6aa0';
        c.lineWidth = 1.6;
        if (i !== 1) {
          const dx = wx + (i ? 46 : 9);
          c.strokeRect(dx, -134, 12, 11);
          c.beginPath();
          c.moveTo(dx - 2, -134);
          c.lineTo(dx + 6, -143);
          c.lineTo(dx + 14, -134);
          c.stroke();
        }
        c.fillStyle = '#e6dcc2';
        c.fillRect(wx - 9, -86, 94, 6);
        c.fillStyle = 'rgba(40,30,22,0.28)';
        c.fillRect(wx - 7, -80, 90, 5);
      }
    });
    T.scrapPiles(R, X.scrap, a.crater ? 1 : 0);
    if (a.crater) T.crater(R, X.scrap + 30, 190);
  }
  if (near(X.catWall - 80, X.catWall + 80)) {
    R.cast((c) => {
      // a broken garden wall, 24 thick: its torn top and right-hand end show
      extrudePoly(c, [[X.catWall - 60, 2], [X.catWall - 55, -150], [X.catWall - 10, -140], [X.catWall + 20, -155], [X.catWall + 55, -120], [X.catWall + 60, 2]], 24, { color: '#a99c86' });
      c.fillStyle = '#a99c86';
      c.beginPath();
      c.moveTo(X.catWall - 60, 2);
      c.lineTo(X.catWall - 55, -150);
      c.lineTo(X.catWall - 10, -140);
      c.lineTo(X.catWall + 20, -155);
      c.lineTo(X.catWall + 55, -120);
      c.lineTo(X.catWall + 60, 2);
      c.fill();
      c.save();
      c.clip();
      blockWall(c, X.catWall - 62, 124, 158, '#a99c86');
      c.restore();
    });
  }
  if (near(X.battery - 100, X.battery + 200)) {
    T.roomDoor(R, X.battery, { w: 120, h: 205, light: 'rgba(160,190,220,0.12)' });
    R.paint((c) => {
      // the table, the battery, the tangle of cables
      extrudeRect(c, X.battery + 20, -70, 80, 6, 18, { color: '#4a3b2e', topK: 1.2, sideK: 0.55 });
      c.fillStyle = '#2c231b';
      c.fillRect(X.battery + 20, -70, 80, 6);
      c.fillRect(X.battery + 26, -64, 4, 64);
      c.fillRect(X.battery + 90, -64, 4, 64);
      c.fillStyle = '#16161a';
      c.fillRect(X.battery + 40, -92, 34, 22);
      c.strokeStyle = '#8a2a22';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(X.battery + 48, -92);
      c.bezierCurveTo(X.battery + 40, -110, X.battery + 20, -80, X.battery + 30, -72);
      c.stroke();
    });
    R.glow((c) => {
      for (let i = 0; i < 4; i++) {
        c.fillStyle = `rgba(170,210,255,${0.5 + 0.3 * Math.sin(t * 2 + i)})`;
        c.fillRect(X.battery + 26 + i * 16, -76, 8, 5);
      }
    });
  }
  if (near(X.kerb - 100, X.olive + 200)) {
    T.lowWall(R, X.kerb - 20, 110, 62, '#a79a84');
    // a fallen concrete beam propped on two blocks by the kerb: where people
    // sit to wait for news (and where Sami sits, if he says nothing)
    R.cast((c) => {
      const x0 = X.kerb + 170;
      const x1 = X.kerb + 296;
      extrudeRect(c, x0 + 6, -24, 22, 24, 12, { color: '#8e8676' });
      extrudeRect(c, x1 - 30, -24, 22, 24, 12, { color: '#8e8676' });
      c.fillStyle = '#8e8676';
      c.fillRect(x0 + 6, -24, 22, 24);
      c.fillRect(x1 - 30, -24, 22, 24);
      c.fillStyle = 'rgba(0,0,0,0.2)';
      c.fillRect(x0 + 6, -24, 22, 3);
      c.fillRect(x1 - 30, -24, 22, 3);
      extrudePoly(c, [[x0, -40], [x1, -41], [x1 + 3, -24], [x0 - 2, -23]], 22, { color: '#a39b8a' });
      c.fillStyle = '#a39b8a';
      c.beginPath();
      c.moveTo(x0, -40);
      c.lineTo(x1, -41);
      c.lineTo(x1 + 3, -24);
      c.lineTo(x0 - 2, -23);
      c.closePath();
      c.fill();
      c.fillStyle = 'rgba(255,250,235,0.18)';
      c.fillRect(x0, -40, x1 - x0, 2);
      c.strokeStyle = '#4a3b2e';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(x1, -34);
      c.quadraticCurveTo(x1 + 12, -38, x1 + 16, -30); // rebar out of the broken end
      c.moveTo(x1, -28);
      c.lineTo(x1 + 10, -22);
      c.stroke();
    });
    // the walkie-talkie man's upturned crate
    R.cast((c) => {
      extrudeRect(c, X.olive + 42, -30, 40, 30, 14, { color: '#6a5238' });
      c.fillStyle = '#6a5238';
      c.fillRect(X.olive + 42, -30, 40, 30);
      c.fillStyle = 'rgba(0,0,0,0.25)';
      for (let i = 0; i < 3; i++) c.fillRect(X.olive + 42, -26 + i * 9, 40, 2);
    });
    deadOlive(R, X.olive, t);
  }

  g.act?.drawProps?.(R, g);

  // --- the people ---
  const shear = shearFor(g);
  const squash = squashFor(g);
  // contact shadows: everyone stands on the ground, not above it
  R.paint((c) => {
    for (const w of [...g.npcs, ...(g.passers || []), g.player]) {
      if (!w.visible || w.depthK || w.depth > 0 || !near(w.x - 60, w.x + 60)) continue;
      const s2 = w.rig.scale || 1;
      const lift = Math.max(0, w.rig.pose?.seat ? 0 : 0);
      const gy = w.onGround === false ? w.y + 0 : w.y;
      const grd = c.createRadialGradient(w.x, gy + 2 + lift, 0, w.x, gy + 2, 26 * s2);
      grd.addColorStop(0, 'rgba(20,14,10,0.32)');
      grd.addColorStop(1, 'rgba(20,14,10,0)');
      c.fillStyle = grd;
      c.beginPath();
      c.ellipse(w.x, gy + 2, 26 * s2, 5 * s2, 0, 0, Math.PI * 2);
      c.fill();
    }
  });
  // passers-by far down the side streets, behind everyone
  for (const w of g.passers || []) {
    if (w.depth > 0 && near(w.x - 100, w.x + 100)) depthCast(R, (c) => w.draw(c), figureBox(w), w.depth, { mode: dof, alpha: 1 - smooth(0.8, 1, w.depth) });
  }
  // those walking away into depth, behind the street's people: softer as they go
  for (const w of g.npcs) {
    if (!w.visible || !w.depthK) continue;
    depthCast(R, (c) => w.draw(c), figureBox(w), w.depthK, { mode: dof, alpha: 1 - smooth(0.82, 1, w.depthK) });
  }
  for (const w of g.npcs) {
    if (!w.visible || !near(w.x - 100, w.x + 100)) continue;
    if (w.depthK) continue; // walking away down a side street: drawn below
    R.cast((c) => w.draw(c));
    R.shadow((c) => w.draw(c), w.x, w.y, shear, squash);
  }
  for (const w of g.passers || []) {
    if (w.depth > 0 || !near(w.x - 100, w.x + 100)) continue;
    R.cast((c) => w.draw(c));
    R.shadow((c) => w.draw(c), w.x, w.y, shear, squash);
  }
  if (g.cat && !g.cat.hidden && near(g.cat.x - 50, g.cat.x + 50)) {
    R.cast((c) => g.cat.draw(c));
    // its eyes catch the light
    if (g.cat.blink < 0.5) {
      const [ex, ey] = g.cat.eye();
      R.glow((c) => {
        const grd = c.createRadialGradient(ex, ey, 0, ex, ey, 5);
        grd.addColorStop(0, 'rgba(220,230,120,0.55)');
        grd.addColorStop(1, 'rgba(220,230,120,0)');
        c.fillStyle = grd;
        c.fillRect(ex - 5, ey - 5, 10, 10);
      });
    }
  }
  const p = g.player;
  if (p.visible && a.samiDepth) depthCast(R, (c) => p.draw(c), figureBox(p), a.samiDepth, { mode: dof, alpha: 1 - smooth(0.85, 1, a.samiDepth) });
  else if (p.visible) {
    R.cast((c) => p.draw(c));
    R.shadow((c) => p.draw(c), p.x, p.y, shear, squash);
  }
  // the wall around the spotter's window, over him: only his upper body shows
  if (near(X.spotter - 300, X.spotter + 300)) {
    R.cast((c) => {
      const W = SPOT_WIN;
      // his post is a closed-in balcony: a bay standing out from the wall on
      // its slab, blocked up to the sill, its render the building's own
      const m = 38;
      const col = tinted(T.CONCRETE[0], 13);
      const [bx, bw, by, bh] = [W.x0 - m, W.x1 - W.x0 + m * 2, W.top - 90, W.floor - W.top + 96];
      extrudeRect(c, bx, by, bw, bh, 20, { color: col });
      c.fillStyle = col;
      c.beginPath();
      c.rect(bx, by, bw, bh);
      c.rect(W.x1, W.top, W.x0 - W.x1, W.sill - W.top); // the opening (reverse winding)
      c.fill('evenodd');
      c.save();
      c.beginPath();
      c.rect(bx, W.sill + 7, bw, by + bh - W.sill - 7);
      c.clip();
      c.translate(0, by + bh);
      blockWall(c, bx, bw, 40, col);
      c.restore();
      const sh = c.createLinearGradient(bx, 0, bx + bw, 0);
      sh.addColorStop(0, 'rgba(255,246,226,0.12)');
      sh.addColorStop(1, 'rgba(26,18,12,0.2)');
      c.fillStyle = sh;
      c.beginPath();
      c.rect(bx, by, bw, bh);
      c.rect(W.x1, W.top, W.x0 - W.x1, W.sill - W.top);
      c.fill('evenodd');
      spall(c, W.x1 + 18, W.sill + 14, 7, 16, rng(3));
      // the brackets under the slab
      c.fillStyle = '#6f6656';
      for (const x of [bx + 14, bx + bw - 26]) {
        c.beginPath();
        c.moveTo(x, W.floor + 12);
        c.lineTo(x + 12, W.floor + 12);
        c.lineTo(x + 12, W.floor + 20);
        c.lineTo(x + 4, W.floor + 42);
        c.lineTo(x, W.floor + 42);
        c.fill();
      }
      c.save();
      c.beginPath();
      c.rect(W.x0, W.top, W.x1 - W.x0, W.sill - W.top);
      c.clip();
      c.fillStyle = '#7d725f';
      c.beginPath();
      c.moveTo(W.x0, W.top);
      c.lineTo(W.x0 + DEPTH.x * 26, W.top + DEPTH.y * 26);
      c.lineTo(W.x0 + DEPTH.x * 26, W.sill + DEPTH.y * 26);
      c.lineTo(W.x0, W.sill);
      c.fill();
      c.restore();
      // the sill and the slab edge
      c.fillStyle = '#cfc3ab';
      c.fillRect(W.x0 - 8, W.sill, W.x1 - W.x0 + 16, 7);
      c.fillStyle = '#8f846f';
      c.fillRect(bx - 5, W.floor + 5, bw + 10, 9);
      c.fillStyle = 'rgba(255,246,226,0.3)';
      c.fillRect(bx - 5, W.floor + 5, bw + 10, 1.5);
      // the frame, what's left of it
      c.strokeStyle = '#5a4a38';
      c.lineWidth = 3;
      c.strokeRect(W.x0, W.top, W.x1 - W.x0, W.sill - W.top);
    });
  }

  // --- in front ---
  if (near(X.curtain0, X.curtain1)) T.sniperCurtain(R, X.curtain0, X.curtain1, t, { sagFrom: X.sag0, sagTo: X.sag1, sagY: -162 });
  if (near(X.lowWall - 60, X.lowWall + 60)) T.lowWall(R, X.lowWall - 50, 100, 64, '#9e917b');
  R.layer(1.3);
  R.paint((c) => {
    const r = rng(5);
    c.fillStyle = '#2a231d';
    for (let i = 0; i < 26; i++) {
      const fx = -400 + i * 480 + r() * 200;
      const h = 20 + r() * 40;
      c.beginPath();
      c.moveTo(fx - 60, 260);
      c.lineTo(fx - 40, 112 - h);
      c.lineTo(fx + 10, 104 - h * 1.2);
      c.lineTo(fx + 50, 118 - h * 0.6);
      c.lineTo(fx + 70, 260);
      c.fill();
    }
  });
  R.layer(1);

  // gusts lift dust from the street; now and then a small dust devil
  A.streetDust(R, cx, t, { color: mixc([196, 172, 136], [200, 140, 96], clamp(a.sunK || 0)).map(Math.round), amount: 1 - g.effects.fog * 0.5 });
  g.effects.draw(R);
  // the jet's shadow: a swept-wing shape, smeared by its speed, across the
  // street and up the walls in half a second
  if (a.jetShadow) {
    const k = (g.time - a.jetShadow) / 0.55;
    if (k > 0 && k < 1)
      R.shadow(
        (c) => {
          const x = lerp(cx - 1500, cx + 1500, k);
          c.fillStyle = 'rgba(0,0,0,0.85)';
          for (let i = 0; i < 5; i++) {
            c.globalAlpha = i === 0 ? 1 : 0.16; // motion smear
            T.jetShadowShape(c, x - i * 80, -230, 2.4);
          }
          c.globalAlpha = 1;
        },
        cx,
        -230,
        0,
        0.62, // cast across the street and up the walls at a low angle
      );
  }
  g.effects.drawFog(R);
  // dust turning in the sun, and silhouettes close to the lens
  T.motes(R, cx, t, a.shelling ? 0.4 : 1);
  T.foreground(R, cx);
}

// ---------------------------------------------------------- the stairwell --

// The school's basement: a flight down from a doorway with the day in it, and
// a long low room where the children wait out the shelling. Their satchels
// hang on hooks with their names; a lesson got as far as three letters.
const STEP_N = 10;
export function drawStairwell(R, g) {
  const t = g.time;
  const x0 = -760; // the top of the flight, at the door
  const step = (i) => [x0 + 60 + i * 30, -330 + i * 33];
  R.paint((c) => {
    c.fillStyle = '#6a6152';
    c.fillRect(-1100, -760, 2400, 1000);
    // a band of green gloss paint to shoulder height, as in every school
    c.fillStyle = '#4b5f54';
    c.fillRect(-1100, -128, 2400, 128);
    c.fillStyle = '#39493f';
    c.fillRect(-1100, -131, 2400, 4);
  });
  R.surface((c) => c.rect(-1100, -760, 2400, 762), 'plaster', { scale: 1.1, seed: 12, alpha: 0.7 });
  R.paint((c) => {
    // where the paint has come away
    const r = rng(77);
    for (let i = 0; i < 26; i++) {
      const x = -700 + r() * 1500;
      const y = -20 - r() * 330;
      const w = 10 + r() * 34;
      c.fillStyle = `rgba(${r() < 0.5 ? '148,136,116' : '62,54,45'},${0.25 + r() * 0.25})`;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + w * 0.6, y - w * 0.4);
      c.lineTo(x + w, y + w * 0.2);
      c.lineTo(x + w * 0.4, y + w * 0.5);
      c.fill();
    }
    // a crack, down from the ceiling
    c.strokeStyle = 'rgba(24,19,15,0.7)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(38, -430);
    c.lineTo(66, -350);
    c.lineTo(48, -290);
    c.lineTo(72, -232);
    c.stroke();
    // chalk: a house, a sun, two people holding hands; and three letters
    c.strokeStyle = 'rgba(228,220,200,0.6)';
    c.lineWidth = 2.2;
    c.lineJoin = 'round';
    c.beginPath();
    c.rect(262, -196, 46, 40);
    c.moveTo(256, -196);
    c.lineTo(285, -224);
    c.lineTo(314, -196);
    c.moveTo(352, -232);
    c.arc(342, -232, 10, 0, Math.PI * 2);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      c.moveTo(342 + Math.cos(a) * 14, -232 + Math.sin(a) * 14);
      c.lineTo(342 + Math.cos(a) * 20, -232 + Math.sin(a) * 20);
    }
    for (const x of [336, 360]) {
      c.moveTo(x + 5, -196);
      c.arc(x, -196, 5, 0, Math.PI * 2);
      c.moveTo(x, -191);
      c.lineTo(x, -172);
      c.lineTo(x - 5, -158);
      c.moveTo(x, -172);
      c.lineTo(x + 5, -158);
    }
    c.moveTo(336, -184);
    c.lineTo(360, -184);
    c.stroke();
    c.fillStyle = 'rgba(228,220,200,0.62)';
    c.font = '34px "Aref Ruqaa", serif';
    c.textAlign = 'center';
    c.direction = 'rtl';
    c.fillText('ا  ب  ت', 170, -196);
    c.direction = 'ltr';
  });
  // the flight, solid underneath, and its rail
  R.paint((c) => {
    for (let i = 0; i < STEP_N; i++) {
      const [x, y] = step(i);
      c.fillStyle = '#4c463d';
      c.fillRect(x, y, 32, 400);
      c.fillStyle = '#8a7f6d';
      c.fillRect(x, y, 34, 4);
      c.fillStyle = 'rgba(0,0,0,0.3)';
      c.fillRect(x, y + 4, 32, 7);
    }
    c.fillStyle = '#4c463d';
    c.fillRect(x0 - 340, -330, 400, 600); // the landing at the door
    c.fillStyle = '#8a7f6d';
    c.fillRect(x0 - 340, -330, 400, 4);
  });
  R.cast((c) => {
    c.strokeStyle = '#2b2a28';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(step(0)[0], step(0)[1] - 84);
    c.lineTo(step(STEP_N - 1)[0] + 34, step(STEP_N - 1)[1] - 84);
    c.lineTo(step(STEP_N - 1)[0] + 34, 0);
    for (let i = 1; i < STEP_N; i += 2) {
      c.moveTo(step(i)[0] + 6, step(i)[1]);
      c.lineTo(step(i)[0] + 6, step(i)[1] - 82);
    }
    c.stroke();
  });
  // the doorway at the top: the afternoon, white after the dark
  R.glow((c) => {
    c.fillStyle = 'rgba(240,222,186,0.95)';
    c.fillRect(x0 - 60, -330 - 205, 92, 205);
    const g2 = c.createRadialGradient(x0 - 10, -420, 20, x0 - 10, -420, 460);
    g2.addColorStop(0, 'rgba(230,205,160,0.42)');
    g2.addColorStop(1, 'rgba(230,205,160,0)');
    c.fillStyle = g2;
    c.fillRect(x0 - 460, -880, 920, 920);
    // a slant of it falls down the stairs, thick with dust
    const s = c.createLinearGradient(x0, -500, -330, 0);
    s.addColorStop(0, 'rgba(230,205,160,0.2)');
    s.addColorStop(1, 'rgba(230,205,160,0)');
    c.fillStyle = s;
    c.beginPath();
    c.moveTo(x0 + 32, -535);
    c.lineTo(-250, 0);
    c.lineTo(-560, 0);
    c.lineTo(x0 + 32, -330);
    c.fill();
  });
  // what a school keeps under its stairs, and the days have added
  R.cast((c) => {
    // a rail of hooks: five satchels, five names
    c.fillStyle = '#3d2f22';
    c.fillRect(-250, -176, 250, 7);
    const cols = ['#8c3a30', '#2f5d86', '#6d6a34', '#7c4a7a', '#a87436'];
    for (let i = 0; i < 5; i++) {
      const x = -232 + i * 50;
      const sw = Math.sin(t * 1.2 + i * 1.7) * 1.2;
      c.strokeStyle = '#2a2018';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, -172);
      c.lineTo(x + sw, -150);
      c.stroke();
      c.fillStyle = cols[i];
      c.beginPath();
      c.roundRect(x - 13 + sw, -152, 26, 30, 4);
      c.fill();
      c.fillStyle = 'rgba(0,0,0,0.25)';
      c.fillRect(x - 13 + sw, -140, 26, 3);
    }
    // small desks, stacked against the wall to make room to sit
    c.fillStyle = '#6b4a2e';
    for (const [x, y] of [[396, 0], [474, 0], [432, -58]]) {
      c.fillRect(x, y - 58, 66, 6);
      c.fillRect(x + 4, y - 52, 5, 52);
      c.fillRect(x + 57, y - 52, 5, 52);
      c.fillRect(x + 6, y - 30, 54, 4);
    }
    // jerrycans, a folded blanket, a tin of biscuits
    c.fillStyle = '#b8932a';
    c.fillRect(300, -34, 26, 34);
    c.fillRect(306, -40, 10, 7);
    c.fillStyle = '#7a4a42';
    c.beginPath();
    c.roundRect(334, -18, 48, 18, 5);
    c.fill();
  });
  R.paint((c) => {
    c.fillStyle = 'rgba(236,228,208,0.55)';
    for (let i = 0; i < 5; i++) c.fillRect(-243 + i * 50, -190, 22, 8); // the name cards
    // the floor
    c.fillStyle = '#4a4238';
    c.fillRect(-1100, 0, 2400, 400);
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.fillRect(-1100, 0, 2400, 5);
    // a mat for the little ones
    c.fillStyle = '#7d3f34';
    c.fillRect(70, 0, 200, 7);
    c.fillStyle = '#c9a662';
    for (let i = 0; i < 9; i++) c.fillRect(80 + i * 21, 2, 9, 2.4);
  });
  R.surface((c) => c.rect(-1100, 0, 2400, 300), 'pavers', { scale: 0.9, seed: 4, alpha: 0.5 });
  for (const w of g.stairKids || []) R.cast((c) => w.draw(c));
  R.cast((c) => g.player.draw(c));
  g.effects.draw(R);
  // dust pouring through the ceiling seams
  R.paint((c) => {
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.7 + i * 0.3) % 1;
      c.fillStyle = `rgba(180,168,146,${0.3 * Math.sin(k * Math.PI)})`;
      c.fillRect(-200 + i * 170, -640, 2.4, 640 * k);
    }
  });
}

export function stairLook(g) {
  const torch = g.torchLight();
  // the day, a long way up, is the only light but his
  const lights = [{ x: -760, y: -400, color: [1, 0.86, 0.62], intensity: 1.0, radius: 0.42, rim: 0.7 }];
  if (torch) lights.push(torch);
  return {
    ambient: [0.115, 0.108, 0.11],
    fill: [0.1, 0.095, 0.095],
    lights,
    groundShadow: 0,
    bloom: 0.7,
    grain: 0.06,
    grade: { sat: 0.85, contrast: 1.05, lift: 0, tint: [1, 0.98, 0.95] },
  };
}

// ----------------------------------------------------------- the flashback --

// The courtyard behind the vine, as it was: a wall washed ochre over a blue
// dado, the green shutters, a bed of tins with basil and geraniums, jasmine
// up the corner, and the patterned tiles. Baked once.
let COURT = null;
function bakeCourt() {
  const K = 1.35;
  const cv = document.createElement('canvas');
  cv.width = 1520 * K;
  cv.height = 760 * K;
  const c = cv.getContext('2d');
  c.setTransform(K, 0, 0, K, 760 * K, 440 * K);
  const r = rng(210);
  const wall = c.createLinearGradient(0, -420, 0, 0);
  wall.addColorStop(0, '#dcb586');
  wall.addColorStop(1, '#c99f74');
  c.fillStyle = wall;
  c.fillRect(-760, -420, 1520, 422);
  for (let i = 0; i < 120; i++) {
    c.fillStyle = r() < 0.5 ? 'rgba(255,238,206,0.07)' : 'rgba(120,70,40,0.05)';
    c.beginPath();
    c.ellipse(-760 + r() * 1520, -420 + r() * 420, 20 + r() * 70, 14 + r() * 40, r() * 3, 0, Math.PI * 2);
    c.fill();
  }
  // the dado: blue wash to a man's waist, with a thin red line over it
  c.fillStyle = '#6f8fa0';
  c.fillRect(-760, -84, 1520, 84);
  c.fillStyle = 'rgba(240,235,215,0.16)';
  for (let i = 0; i < 40; i++) c.fillRect(-760 + r() * 1520, -82 + r() * 70, 20 + r() * 50, 6 + r() * 12);
  c.fillStyle = '#9c4a38';
  c.fillRect(-760, -89, 1520, 4);
  // the door: blue, two leaves, under a striped arch
  for (let i = 0; i < 9; i++) {
    const a0 = Math.PI + (i / 9) * Math.PI;
    c.fillStyle = i % 2 ? '#5a4a42' : '#e6d6b4';
    c.beginPath();
    c.moveTo(-593 + Math.cos(a0) * 52, -192 + Math.sin(a0) * 46);
    c.arc(-593, -192, 74, a0, a0 + Math.PI / 9);
    c.arc(-593, -192, 52, a0 + Math.PI / 9, a0, true);
    c.fill();
  }
  c.fillStyle = '#4a6f86';
  c.beginPath();
  c.arc(-593, -192, 52, Math.PI, 0);
  c.lineTo(-541, 0);
  c.lineTo(-645, 0);
  c.fill();
  c.strokeStyle = 'rgba(20,34,46,0.5)';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(-593, -242);
  c.lineTo(-593, 0);
  c.stroke();
  c.lineWidth = 2;
  for (const px of [-636, -583]) {
    c.strokeRect(px, -176, 33, 62);
    c.strokeRect(px, -100, 33, 78);
  }
  c.fillStyle = '#d8b45e';
  c.beginPath();
  c.arc(-586, -92, 4, 0, Math.PI * 2);
  c.arc(-600, -92, 4, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#3a3a3e';
  c.fillRect(-597, -276, 8, 12); // the lamp
  // the window: the sill 86 up, green shutters thrown back, a net curtain
  c.fillStyle = '#ead9b6';
  c.fillRect(250, -206, 110, 130);
  c.fillStyle = '#231d2a';
  c.fillRect(262, -194, 86, 106);
  c.fillStyle = 'rgba(240,232,214,0.32)';
  c.beginPath();
  c.moveTo(262, -194);
  c.lineTo(296, -194);
  c.quadraticCurveTo(288, -140, 266, -90);
  c.lineTo(262, -88);
  c.fill();
  for (const [sx, d] of [[206, 1], [360, 1]]) {
    c.fillStyle = '#4f7352';
    c.fillRect(sx, -204, 44, 124);
    c.fillStyle = 'rgba(16,34,18,0.35)';
    for (let y = -196; y < -90; y += 8) c.fillRect(sx + 5, y, 34, 3);
    void d;
  }
  c.fillStyle = '#f0e2c2';
  c.fillRect(244, -86, 122, 8);
  c.fillStyle = 'rgba(90,50,30,0.3)';
  c.fillRect(250, -78, 110, 6);
  // tins on the sill and along the foot of the wall: basil, geraniums, mint
  const tin = (x, y, col, h, kind) => {
    c.fillStyle = col;
    c.fillRect(x - 13, y - h, 26, h);
    c.fillStyle = 'rgba(255,255,255,0.22)';
    c.fillRect(x - 13, y - h + 6, 26, 5);
    c.fillStyle = 'rgba(0,0,0,0.18)';
    c.fillRect(x + 7, y - h, 6, h);
    for (let i = 0; i < 26; i++) {
      c.fillStyle = ['#4f7a35', '#639043', '#3f6a30'][(r() * 3) | 0];
      c.beginPath();
      c.ellipse(x + (r() - 0.5) * 34, y - h - 4 - r() * 28, 5.5, 3.6, r() * 3, 0, Math.PI * 2);
      c.fill();
    }
    if (kind) for (let i = 0; i < 8; i++) {
      c.fillStyle = kind;
      c.beginPath();
      c.arc(x + (r() - 0.5) * 28, y - h - 16 - r() * 18, 3.4, 0, Math.PI * 2);
      c.fill();
    }
  };
  tin(272, -86, '#b8483a', 20, null);
  tin(336, -86, '#d8b45e', 20, '#e2574c');
  for (const [x, col, k] of [[-516, '#d8b45e', '#e2574c'], [-484, '#8fa6ae', null], [-300, '#b8483a', '#f0a6b8'], [-266, '#d8b45e', null], [470, '#b8483a', null], [504, '#8fa6ae', '#e2574c'], [540, '#d8b45e', null]]) tin(x, 0, col, 30, k);
  // jasmine up the right-hand corner
  for (let i = 0; i < 260; i++) {
    const y = -r() * 330;
    const x = 652 + Math.sin(y * 0.02) * 26 + (r() - 0.5) * (70 - y * -0.02);
    c.fillStyle = ['#4a7038', '#5b8445', '#3c5f30'][(r() * 3) | 0];
    c.beginPath();
    c.ellipse(x, y, 8, 4.6, r() * 3, 0, Math.PI * 2);
    c.fill();
    if (r() < 0.24) {
      c.fillStyle = '#fbf6e6';
      c.beginPath();
      c.arc(x + 4, y - 3, 2.7, 0, Math.PI * 2);
      c.fill();
    }
  }
  // two painted plates and a hanging mirror on the wall
  for (const [x, y, s, a, b] of [[-196, -196, 19, '#3a6a9a', '#e9e0c6'], [-150, -214, 15, '#4f8a7a', '#efe6cc'], [168, -206, 18, '#b0493a', '#e9e0c6']]) {
    c.fillStyle = 'rgba(80,44,26,0.3)';
    c.beginPath();
    c.arc(x + 4, y + 5, s, 0, Math.PI * 2);
    c.fill();
    for (const [k, col] of [[1, b], [0.82, a], [0.56, b], [0.28, a]]) {
      c.fillStyle = col;
      c.beginPath();
      c.arc(x, y, s * k, 0, Math.PI * 2);
      c.fill();
    }
  }
  // the floor: a step's edge, then old cement tiles, foreshortened row by row
  c.fillStyle = '#b89a76';
  c.fillRect(-760, 0, 1520, 320);
  let y = 3;
  for (let row = 0; row < 9; row++) {
    const h = 11 + row * 4.4;
    const w = 46 + row * 6;
    for (let x = -Math.ceil(780 / w) * w, i = 0; x < 780; x += w, i++) {
      const dark = (i + row) % 2 === 0;
      c.fillStyle = dark ? '#8c4a38' : '#d9c39a';
      c.fillRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6);
      c.fillStyle = dark ? '#d9c39a' : '#54707c';
      c.beginPath();
      c.moveTo(x + w / 2, y + h * 0.16);
      c.lineTo(x + w * 0.8, y + h / 2);
      c.lineTo(x + w / 2, y + h * 0.84);
      c.lineTo(x + w * 0.2, y + h / 2);
      c.fill();
    }
    y += h;
  }
  const dk = c.createLinearGradient(0, 0, 0, 220);
  dk.addColorStop(0, 'rgba(60,30,20,0.05)');
  dk.addColorStop(1, 'rgba(50,24,18,0.72)');
  c.fillStyle = dk;
  c.fillRect(-760, 0, 1520, 320);
  return cv;
}

export function drawFlashback(R, g) {
  const t = g.time;
  T.sky(R, [[0, '#4a4f7a'], [0.4, '#c77d5c'], [0.72, '#f3b168']]);
  R.layer(0.3);
  R.paint((c) => {
    // the town, whole: rooftops, water tanks, satellite dishes, a minaret
    const r = rng(71);
    c.fillStyle = '#7c6056';
    for (let x = -1400; x < 1400; x += 90 + r() * 60) {
      const h = 80 + r() * 140;
      c.fillRect(x, -h, 80 + r() * 60, h + 300);
      if (r() < 0.5) c.fillRect(x + 20, -h - 20, 26, 20);
    }
    T.minaret(c, 300, -150, 0.9, '#7c6056', false);
  });
  R.glow((c) => {
    const r = rng(72);
    for (let i = 0; i < 40; i++) {
      c.fillStyle = `rgba(255,${190 + r() * 40},120,${0.5 + r() * 0.4})`;
      c.fillRect(-1300 + r() * 2600, -30 - r() * 160, 5, 6);
    }
  });
  R.layer(1);
  // the courtyard wall, the window with its television, the arbour
  COURT ||= bakeCourt();
  R.paint((c) => {
    c.drawImage(COURT, -760, -440, 1520, 760);
  });
  R.surface((c) => c.rect(-760, -420, 1520, 420), 'plaster', { scale: 1.4, seed: 5, alpha: 0.5 });
  R.glow((c) => {
    const f = 0.3 + 0.2 * Math.sin(t * 13) * Math.sin(t * 5.3);
    c.save();
    c.beginPath();
    c.rect(262, -194, 86, 106);
    c.clip();
    const tv = c.createRadialGradient(322, -120, 4, 322, -120, 90);
    tv.addColorStop(0, `rgba(150,185,255,${f + 0.25})`);
    tv.addColorStop(1, `rgba(90,120,220,${f * 0.35})`);
    c.fillStyle = tv;
    c.fillRect(262, -194, 86, 106);
    c.restore();
    // the lamp over the door, just lit
    const lg = c.createRadialGradient(-593, -262, 0, -593, -262, 90);
    lg.addColorStop(0, 'rgba(255,214,140,0.75)');
    lg.addColorStop(1, 'rgba(255,190,110,0)');
    c.fillStyle = lg;
    c.fillRect(-683, -352, 180, 180);
  });
  // the arbour: posts, beams, and the vine laid over them, its grapes ripe
  R.cast((c) => {
    const wood = '#6b4f38';
    for (const px of [-430, 402]) {
      extrudeRect(c, px, -334, 15, 334, 12, { color: wood });
      c.fillStyle = wood;
      c.fillRect(px, -334, 15, 334);
      c.fillStyle = 'rgba(0,0,0,0.22)';
      c.fillRect(px + 10, -334, 5, 334);
      c.fillStyle = '#9a8468';
      c.fillRect(px - 5, -12, 25, 12);
    }
    extrudeRect(c, -500, -346, 1000, 13, 26, { color: wood, topK: 1.2 });
    c.fillStyle = wood;
    c.fillRect(-500, -346, 1000, 13);
    for (let x = -480; x < 500; x += 62) {
      extrudeRect(c, x, -354, 9, 9, 22, { color: '#7a5c42' });
      c.fillStyle = '#7a5c42';
      c.fillRect(x, -354, 9, 9);
    }
    // the trunk, wound up the left post
    c.strokeStyle = '#4e3b2a';
    c.lineCap = 'round';
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(-446, 0);
    c.bezierCurveTo(-404, -70, -450, -130, -414, -190);
    c.bezierCurveTo(-396, -240, -440, -290, -410, -344);
    c.stroke();
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-412, -340);
    c.bezierCurveTo(-200, -372, 60, -338, 470, -362);
    c.stroke();
    const r = rng(73);
    const G = ['#4f6a2e', '#5f7c37', '#6f8e3d', '#7c9a45', '#456128', '#8a9a3e'];
    for (let i = 0; i < 230; i++) {
      const x = -510 + r() * 1020;
      c.fillStyle = G[(r() * G.length) | 0];
      leaf(c, x + Math.sin(t * 0.9 + i) * 1.4, -372 + Math.pow(r(), 1.5) * 74, 12 + r() * 9, (r() - 0.5) * 2.2);
    }
    // tendrils, and the clusters under them
    for (let b = 0; b < 10; b++) {
      const bx = -372 + b * 84 + r() * 34;
      const by = -312 + r() * 26;
      const sw = Math.sin(t * 0.8 + b) * 1.6;
      c.strokeStyle = '#4a5a2a';
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(bx, -336);
      c.quadraticCurveTo(bx + 5, (by - 336) / 2, bx + sw, by - 18);
      c.stroke();
      grapes(c, bx + sw, by, 1.05 + r() * 0.35, b * 7 + 3, ['#5a2a5c', '#6d3570', 'rgba(26,8,34,0.5)', 'rgba(232,196,240,0.6)']);
      c.fillStyle = G[(r() * G.length) | 0];
      leaf(c, bx - 15 + sw, by - 12, 13, 0.7);
      leaf(c, bx + 17 + sw, by - 8, 11, -0.8);
    }
    // floor cushions along the wall, striped as a kilim is
    for (const [cx, w] of [[-92, 128], [92, 128]]) {
      extrudePoly(c, [[cx - w / 2, 0], [cx - w / 2 + 4, -17], [cx + w / 2 - 4, -17], [cx + w / 2, 0]], 12, { color: '#8a3a2c' });
      c.save();
      c.beginPath();
      c.moveTo(cx - w / 2, 0);
      c.lineTo(cx - w / 2 + 4, -15);
      c.quadraticCurveTo(cx, -20, cx + w / 2 - 4, -15);
      c.lineTo(cx + w / 2, 0);
      c.closePath();
      c.clip();
      c.fillStyle = '#8a3a2c';
      c.fillRect(cx - w / 2, -22, w, 22);
      for (let k = -w / 2; k < w / 2; k += 22) {
        c.fillStyle = '#d3a95e';
        c.fillRect(cx + k + 4, -22, 3, 22);
        c.fillStyle = '#2f4a5a';
        c.fillRect(cx + k + 9, -22, 6, 22);
        c.fillStyle = '#efe0bd';
        c.fillRect(cx + k + 11, -22, 1.6, 22);
      }
      c.restore();
    }
    // the low table: a cloth, the pot, two glasses, a dish of seeds, the tawla box
    extrudeRect(c, -64, -46, 128, 7, 20, { color: '#7d5637', topK: 1.25 });
    c.fillStyle = '#7d5637';
    c.fillRect(-64, -46, 128, 7);
    for (const lx of [-54, 46]) c.fillRect(lx, -39, 8, 39);
    c.fillStyle = '#efe4c8';
    c.fillRect(-40, -47, 80, 10);
    c.fillStyle = '#b0493a';
    for (let k = -38; k < 38; k += 8) c.fillRect(k, -40, 4, 2);
    c.fillStyle = '#c9ccd0';
    c.beginPath();
    c.moveTo(-9, -47);
    c.quadraticCurveTo(-16, -62, -5, -68);
    c.lineTo(9, -68);
    c.quadraticCurveTo(19, -60, 12, -47);
    c.fill();
    c.fillRect(-2, -73, 7, 5);
    c.strokeStyle = '#c9ccd0';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(13, -58);
    c.quadraticCurveTo(22, -62, 25, -70);
    c.moveTo(-12, -64);
    c.quadraticCurveTo(-23, -60, -12, -52);
    c.stroke();
    c.fillStyle = '#6f97a0';
    c.beginPath();
    c.ellipse(46, -48, 13, 4, 0, 0, Math.PI * 2);
    c.fill();
    // a wire with a bird
    c.strokeStyle = '#2a2420';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(-760, -398);
    c.quadraticCurveTo(0, -378, 760, -402);
    c.stroke();
    if (!g.a.birdGone) {
      c.fillStyle = '#2a2420';
      c.beginPath();
      c.ellipse(180, -395, 9, 6, 0, 0, Math.PI * 2);
      c.fill();
      c.fillRect(186, -399, 6, 3);
    }
  });
  R.glow((c) => {
    // tea glasses, lit amber by the sun; steam off the pot
    for (const gx of [-38, 29]) {
      c.fillStyle = 'rgba(214,104,44,0.85)';
      c.fillRect(gx, -60, 9, 13);
      c.fillStyle = 'rgba(255,230,200,0.5)';
      c.fillRect(gx, -63, 9, 2);
    }
    for (let i = 0; i < 5; i++) {
      const u = (t * 0.22 + i / 5) % 1;
      c.fillStyle = `rgba(255,236,214,${0.1 * Math.sin(u * Math.PI)})`;
      c.beginPath();
      c.arc(25 + Math.sin(u * 5 + i) * 6, -72 - u * 46, 4 + u * 8, 0, Math.PI * 2);
      c.fill();
    }
    // the low sun through the leaves, in coins on the wall and the floor
    const r = rng(29);
    for (let i = 0; i < 46; i++) {
      const x = -520 + r() * 1040 + Math.sin(t * 0.4 + i) * 4;
      const onWall = r() < 0.6;
      const y = onWall ? -300 + r() * 250 : 12 + r() * 90;
      const s = 6 + r() * 15;
      c.fillStyle = `rgba(255,206,120,${(0.05 + r() * 0.08) * (0.7 + 0.3 * Math.sin(t * 0.8 + i * 2))})`;
      c.beginPath();
      c.ellipse(x, y, s, onWall ? s * 0.8 : s * 0.3, 0.3, 0, Math.PI * 2);
      c.fill();
    }
  });
  for (const w of g.flashActors || []) {
    R.cast((c) => w.draw(c));
    R.shadow((c) => w.draw(c), w.x, w.y, 1.6, 0.12);
  }
}

export function flashLook(g) {
  const k = g.a.flashFade || 0;
  return {
    ambient: [0.4, 0.3, 0.3],
    lights: [{ uv: [1.1, 0.35], color: [1.0, 0.66, 0.4], intensity: 1.4, radius: 0, project: 1.04, rim: 1.2 }],
    god: { uv: [1.1, 0.35], strength: 0.25 },
    groundShadow: 0.5,
    bloom: 0.9,
    grain: 0.08,
    grade: { sat: 1.12 - k * 0.9, contrast: 0.96, lift: 0.02 + k * 0.1, tint: [1.08, 0.98, 0.86] },
  };
}

export function surfaceAt(x) {
  if ((x > X.wall0 - 30 && x < X.wall1 + 30) || (x > X.shard - 80 && x < X.shard + 90)) return 'rubble';
  return 'grit';
}

export { Person, POSES };
