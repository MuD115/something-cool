// What the remembered rooms share: plaster somebody trowelled, an oil-paint
// dado, glazed tiles, skirting and cornice, floors that run back to the wall
// with the window's light lying on them; and the dressed stone of the
// Damascus fronts. All of it is drawn once and kept as a picture.
//
// Exports
//   roomWall(R, key, o)    a wall from cornice to skirting
//   roomFloor(R, key, o)   a floor, from the wall towards us
//   stoneFace(c, x, top, w, h, o)   a front in courses of pale stone
//   airCon(c, x, y)        a box on two brackets, and what it's dripped
//   doorCase(c, x, w, h, o)   the moulding round a door

import { rng, clamp } from '../engine/util.js';
import { onceImage } from './architecture.js';
import { rgbOf } from './horizon.js';

const TAU = Math.PI * 2;

// a colour lightened or darkened: k above 1 or below it
export const tone = (col, k, a = 1) => {
  const c = rgbOf(col).map((v) => Math.round(clamp(k > 1 ? v + (255 - v) * (k - 1) : v * k, 0, 255)));
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
};

// a hairline that wanders down the plaster, and forks
function crack(c, x, y, len, q, a = 0.3) {
  c.strokeStyle = `rgba(66,46,28,${a})`;
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(x, y);
  let ang = Math.PI / 2 + (q() - 0.5) * 0.9;
  for (let d = 0; d < len; ) {
    const s = 7 + q() * 14;
    ang += (q() - 0.5) * 0.9;
    ang = Math.PI / 2 + (ang - Math.PI / 2) * 0.86;
    x += Math.cos(ang) * s;
    y += Math.sin(ang) * s;
    d += s;
    c.lineTo(x, y);
    if (q() < 0.12) {
      c.lineTo(x + (q() - 0.5) * 34, y + 8 + q() * 18);
      c.moveTo(x, y);
    }
  }
  c.stroke();
}

// Plaster: the sweep of the float, patches made good, a little grime.
function plaster(c, x0, y0, w, h, q, wear) {
  c.save();
  c.beginPath();
  c.rect(x0, y0, w, h);
  c.clip();
  c.lineCap = 'round';
  for (let i = 0; i < (w * h) / 2600; i++) {
    const x = x0 + q() * w;
    const y = y0 + q() * h;
    const r = 30 + q() * 80;
    const a0 = q() * TAU;
    c.strokeStyle = q() < 0.5 ? `rgba(255,250,232,${0.02 + q() * 0.035})` : `rgba(90,62,34,${0.014 + q() * 0.026})`;
    c.lineWidth = 6 + q() * 20;
    c.beginPath();
    c.arc(x, y, r, a0, a0 + 0.6 + q() * 0.9);
    c.stroke();
  }
  // made good, once or twice, in a plaster that never quite matched
  for (let i = 0; i < (w / 420) * wear; i++) {
    const x = x0 + 40 + q() * (w - 80);
    const y = y0 + 30 + q() * (h - 60);
    c.fillStyle = q() < 0.6 ? 'rgba(255,248,226,0.13)' : 'rgba(120,88,54,0.08)';
    c.beginPath();
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU;
      const r = 20 + q() * 22;
      c.lineTo(x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r);
    }
    c.fill();
  }
  for (let i = 0; i < (w / 300) * wear; i++) crack(c, x0 + q() * w, y0 + (q() < 0.7 ? 14 : q() * h * 0.5), 40 + q() * 90, q, 0.16 + q() * 0.16);
  // nail holes, and the pale ghosts of what hung from them
  for (let i = 0; i < w / 260; i++) {
    c.fillStyle = 'rgba(50,34,20,0.5)';
    c.fillRect(x0 + q() * w, y0 + 40 + q() * h * 0.5, 1.6, 1.6);
  }
  c.restore();
}

// Eight-pointed star, as a path round (x, y).
const star = (c, x, y, r) => {
  c.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU - Math.PI / 2;
    const k = i % 2 ? r * 0.7 : r;
    c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  c.closePath();
};

function dadoOf(c, x0, w, d, q, wear) {
  const { h, kind = 'oil', color, line = '#ece0c2' } = d;
  if (kind === 'tile') {
    // glazed squares, none quite the colour of the next, and a border
    const s = d.size || 20;
    c.fillStyle = tone(color, 0.7);
    c.fillRect(x0, -h, w, h);
    for (let y = -h + (d.border || 0), row = 0; y < 0; y += s, row++) {
      for (let x = Math.floor(x0 / s) * s, i = 0; x < x0 + w; x += s, i++) {
        const k = 0.94 + q() * 0.13;
        c.fillStyle = tone(color, k);
        c.fillRect(x + 0.6, y + 0.6, s - 1.2, s - 1.2);
        // the glaze: a light along the top and left, a pooled edge below
        c.fillStyle = 'rgba(255,255,250,0.34)';
        c.fillRect(x + 1.2, y + 1.2, s - 3, 1.2);
        c.fillRect(x + 1.2, y + 1.2, 1, s - 3);
        c.fillStyle = 'rgba(80,60,34,0.12)';
        c.fillRect(x + 1, y + s - 2.4, s - 2, 1.6);
        if (q() < 0.02 * wear) {
          c.strokeStyle = 'rgba(70,50,30,0.45)';
          c.lineWidth = 0.8;
          c.beginPath();
          c.moveTo(x + q() * s, y + 1);
          c.lineTo(x + q() * s, y + s - 1);
          c.stroke();
        }
        if (d.motif && row === 1 && i % 2 === 0) {
          c.fillStyle = d.motif;
          star(c, x + s / 2, y + s / 2, s * 0.36);
          c.fill();
          c.fillStyle = tone(color, 1.2);
          c.beginPath();
          c.arc(x + s / 2, y + s / 2, s * 0.1, 0, TAU);
          c.fill();
        }
      }
    }
    if (d.border) {
      const b = d.border;
      c.fillStyle = d.band;
      c.fillRect(x0, -h, w, b);
      for (let x = x0 + 9; x < x0 + w; x += 18) {
        c.fillStyle = tone(d.band, 1.55);
        star(c, x, -h + b / 2, b * 0.36);
        c.fill();
      }
      c.fillStyle = 'rgba(255,255,255,0.3)';
      c.fillRect(x0, -h, w, 1.2);
      c.fillStyle = 'rgba(30,20,12,0.28)';
      c.fillRect(x0, -h + b, w, 2);
    }
    return;
  }
  const g = c.createLinearGradient(0, -h, 0, 0);
  g.addColorStop(0, tone(color, 1.06));
  g.addColorStop(0.5, color);
  g.addColorStop(1, tone(color, 0.78));
  c.fillStyle = g;
  c.fillRect(x0, -h, w, h);
  // the brush, up and down
  for (let x = x0; x < x0 + w; x += 2.5 + q() * 6) {
    c.fillStyle = q() < 0.5 ? `rgba(255,250,235,${q() * 0.05})` : `rgba(30,20,12,${q() * 0.05})`;
    c.fillRect(x, -h, 1 + q() * 4, h);
  }
  if (kind === 'panel') {
    // sunk panels, each moulded: a lit edge below and right, a dark one above
    const n = Math.max(1, Math.round(w / 118));
    const pw = w / n;
    for (let i = 0; i < n; i++) {
      const x = x0 + i * pw + 12;
      const y = -h + 15;
      const pH = h - 36;
      c.fillStyle = 'rgba(30,18,8,0.13)';
      c.fillRect(x, y, pw - 24, pH);
      c.fillStyle = 'rgba(40,22,10,0.38)';
      c.fillRect(x, y, pw - 24, 2.2);
      c.fillRect(x, y, 2, pH);
      c.fillStyle = 'rgba(255,238,206,0.36)';
      c.fillRect(x, y + pH - 1.8, pw - 24, 1.8);
      c.fillRect(x + pw - 26, y, 2, pH);
      c.strokeStyle = 'rgba(255,238,206,0.16)';
      c.lineWidth = 1;
      c.strokeRect(x + 7, y + 7, pw - 38, pH - 14);
    }
  }
  // scuffs, at the height of chair backs and of shoes; the paint chipped through
  c.lineCap = 'round';
  for (let i = 0; i < (w / 42) * wear; i++) {
    const low = q() < 0.6;
    const x = x0 + q() * w;
    const y = low ? -10 - q() * 26 : -h * (0.6 + q() * 0.3);
    c.strokeStyle = `rgba(36,24,16,${0.06 + q() * 0.13})`;
    c.lineWidth = 1 + q() * 2;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + 8 + q() * 12, y - 3 + q() * 6, x + 16 + q() * 26, y + (q() - 0.5) * 7);
    c.stroke();
    if (q() < 0.35) {
      c.fillStyle = 'rgba(238,224,194,0.5)';
      c.beginPath();
      for (let k = 0; k < 6; k++) c.lineTo(x + Math.cos((k / 6) * TAU) * (1.5 + q() * 3.4), y - 5 + Math.sin((k / 6) * TAU) * (1 + q() * 2.4));
      c.fill();
    }
  }
  // the rail (or, in a classroom, only the ruled line)
  if (kind === 'panel') {
    c.fillStyle = 'rgba(40,24,12,0.3)';
    c.fillRect(x0, -h + 3, w, 5);
    c.fillStyle = tone(line, 0.86);
    c.fillRect(x0, -h - 5, w, 9);
    c.fillStyle = tone(line, 1.4);
    c.fillRect(x0, -h - 5, w, 1.8);
    c.fillStyle = 'rgba(40,24,12,0.22)';
    c.fillRect(x0, -h, w, 1);
  } else {
    c.fillStyle = line;
    for (let x = x0; x < x0 + w; x += 26) c.fillRect(x, -h - 2 + (q() - 0.5) * 0.7, 26.4, 3 + q() * 0.9);
  }
}

// o: { x0, x1, top, seed, wall, dado: {h, kind, color, …}, wear, cornice,
//      frieze, skirt, lights: [{x, y, r, rgb, a}], sockets: [x], switches: [x] }
export function roomWall(R, key, o) {
  const { x0, x1, top, seed = 1, wall, dado, wear = 1, cornice = '#ead9b4', frieze = null, skirt = '#5c4330', skirtH = 12, lights = [], sockets = [], switches = [], ends = 0.34 } = o;
  const w = x1 - x0;
  R.paint((c) =>
    onceImage(c, `wall-${key}`, [x0, top - 4, w, 4 - top], (cc) => {
      const q = rng(seed * 97 + 13);
      const g = cc.createLinearGradient(0, top, 0, 0);
      g.addColorStop(0, tone(wall, 0.86));
      g.addColorStop(0.3, wall);
      g.addColorStop(1, tone(wall, 1.05));
      cc.fillStyle = g;
      cc.fillRect(x0, top - 4, w, 4 - top);
      plaster(cc, x0, top, w, -top, q, wear);
      if (dado) {
        dadoOf(cc, x0, w, dado, q, wear);
        // (its thickness: the plaster above casts nothing, the rail does)
      }
      // light off the windows and lamps, over the wall round them
      for (const l of lights) {
        const lg = cc.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
        lg.addColorStop(0, `rgba(${l.rgb},${l.a})`);
        lg.addColorStop(1, `rgba(${l.rgb},0)`);
        cc.fillStyle = lg;
        cc.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
      }
      // conduit down to a socket, a switch by the door: surface-run, painted over
      const box = (x, y, bw, bh) => {
        cc.fillStyle = 'rgba(40,26,14,0.3)';
        cc.fillRect(x + 1.5, y + 2, bw, bh);
        cc.fillStyle = '#e9e1cb';
        cc.fillRect(x, y, bw, bh);
        cc.fillStyle = 'rgba(255,255,255,0.6)';
        cc.fillRect(x, y, bw, 1);
      };
      for (const x of [...sockets, ...switches]) {
        const low = sockets.includes(x);
        const y = low ? -34 : -124;
        cc.fillStyle = 'rgba(40,26,14,0.22)';
        cc.fillRect(x + 6.4, top + 10, 2, y - top - 10);
        cc.fillStyle = tone(wall, 1.16);
        cc.fillRect(x + 4, top + 10, 2.6, y - top - 10);
        box(x, y, 11, low ? 9 : 13);
        cc.fillStyle = '#4a4238';
        if (low) {
          cc.fillRect(x + 3, y + 4, 1.5, 1.5);
          cc.fillRect(x + 6.5, y + 4, 1.5, 1.5);
        } else {
          cc.fillStyle = '#c9bea2';
          cc.fillRect(x + 3.4, y + 3.4, 4, 6);
        }
      }
      // under the ceiling: a cove, a bead, dentils, and what they shade
      if (frieze) {
        for (let x = x0 + 14; x < x1; x += 28) {
          cc.fillStyle = frieze;
          star(cc, x, top + 33, 7);
          cc.fill();
          cc.beginPath();
          cc.moveTo(x + 14, top + 28);
          cc.lineTo(x + 18, top + 33);
          cc.lineTo(x + 14, top + 38);
          cc.lineTo(x + 10, top + 33);
          cc.fill();
        }
        cc.fillRect(x0, top + 23, w, 1);
        cc.fillRect(x0, top + 43, w, 1);
      }
      if (cornice) {
        const sh = cc.createLinearGradient(0, top + 12, 0, top + 46);
        sh.addColorStop(0, 'rgba(48,30,16,0.38)');
        sh.addColorStop(1, 'rgba(48,30,16,0)');
        cc.fillStyle = sh;
        cc.fillRect(x0, top + 12, w, 34);
        const cg = cc.createLinearGradient(0, top - 4, 0, top + 14);
        cg.addColorStop(0, tone(cornice, 0.72));
        cg.addColorStop(0.35, tone(cornice, 1.12));
        cg.addColorStop(0.36, tone(cornice, 0.8));
        cg.addColorStop(0.75, tone(cornice, 1.06));
        cg.addColorStop(1, tone(cornice, 0.76));
        cc.fillStyle = cg;
        cc.fillRect(x0, top - 4, w, 18);
        if (o.dentils) {
          for (let x = x0; x < x1; x += 11) {
            cc.fillStyle = tone(cornice, 1.12);
            cc.fillRect(x, top + 13, 6.4, 5);
            cc.fillStyle = 'rgba(48,30,16,0.35)';
            cc.fillRect(x, top + 18, 6.4, 1.4);
          }
        }
      }
      // the skirting, kicked, dusty along its top
      if (skirt) {
        const sg = cc.createLinearGradient(0, -skirtH, 0, 0);
        sg.addColorStop(0, tone(skirt, 1.22));
        sg.addColorStop(0.18, skirt);
        sg.addColorStop(1, tone(skirt, 0.66));
        cc.fillStyle = 'rgba(30,18,8,0.26)';
        cc.fillRect(x0, -skirtH - 4, w, 4);
        cc.fillStyle = sg;
        cc.fillRect(x0, -skirtH, w, skirtH);
        for (let i = 0; i < w / 50; i++) {
          cc.fillStyle = `rgba(${q() < 0.5 ? '255,240,214' : '20,12,6'},${0.06 + q() * 0.12})`;
          cc.fillRect(x0 + q() * w, -skirtH + 2 + q() * (skirtH - 4), 6 + q() * 26, 1);
        }
      }
      // the room falls off towards its ends
      for (const [a, b] of [[x0, x0 + w * 0.24], [x1, x1 - w * 0.24]]) {
        const eg = cc.createLinearGradient(a, 0, b, 0);
        eg.addColorStop(0, `rgba(44,26,14,${ends})`);
        eg.addColorStop(1, 'rgba(44,26,14,0)');
        cc.fillStyle = eg;
        cc.fillRect(Math.min(a, b), top - 4, Math.abs(b - a), 4 - top);
      }
    }),
  );
}

// o: { x0, x1, depth, cx, kind: 'cement'|'check'|'terrazzo'|'flags', size, pal,
//      seed, lights: [{x, w, rgb, a, lean}], wear }
export function roomFloor(R, key, o) {
  const { x0, x1, depth = 300, cx = (x0 + x1) / 2, kind = 'cement', size = 44, pal, seed = 1, lights = [], wear = 1, shine = 0.16 } = o;
  const w = x1 - x0;
  R.paint((c) =>
    onceImage(c, `floor-${key}`, [x0, 0, w, depth], (cc) => {
      const q = rng(seed * 61 + 5);
      cc.fillStyle = tone(pal[0], 0.7);
      cc.fillRect(x0, 0, w, depth);
      // rows deepen towards us; the joints fan out from the middle of the room
      const ys = [0];
      for (let h = size * 0.24; ys[ys.length - 1] < depth; h *= 1.24) ys.push(ys[ys.length - 1] + h);
      const fan = (x, y) => cx + (x - cx) * (1 + y * 0.0034);
      const n0 = Math.floor((x0 - cx) / size) - 1;
      const n1 = Math.ceil((x1 - cx) / size) + 1;
      for (let r = 0; r + 1 < ys.length; r++) {
        const ya = ys[r];
        const yb = ys[r + 1];
        for (let n = n0; n < n1; n++) {
          const X = cx + n * size;
          const P = (u, v) => {
            const y = ya + (yb - ya) * v;
            return [fan(X + u * size, y), y];
          };
          if (P(1, 1)[0] < x0 && P(1, 0)[0] < x0) continue;
          if (P(0, 0)[0] > x1 && P(0, 1)[0] > x1) continue;
          const shape = (pts, col) => {
            cc.fillStyle = col;
            cc.beginPath();
            for (const [u, v] of pts) cc.lineTo(...P(u, v));
            cc.fill();
          };
          const e = 0.018;
          const quad = [[e, e * 2], [1 - e, e * 2], [1 - e, 1 - e * 2], [e, 1 - e * 2]];
          const k = 0.95 + q() * 0.1;
          const odd = (n + r) & 1;
          if (kind === 'check') shape(quad, tone(odd ? pal[1] : pal[0], k));
          else if (kind === 'cement') {
            // the old cement tile: a star at each middle, its points meeting
            // in darker diamonds at the corners
            shape(quad, tone(pal[0], k));
            const s = [];
            for (let i = 0; i < 16; i++) {
              const a = (i / 16) * TAU;
              const rr = i % 2 ? 0.25 : 0.4;
              s.push([0.5 + Math.cos(a) * rr, 0.5 + Math.sin(a) * rr]);
            }
            shape(s, tone(pal[1], k));
            const d = [];
            for (let i = 0; i < 8; i++) d.push([0.5 + Math.cos((i / 8) * TAU) * 0.15, 0.5 + Math.sin((i / 8) * TAU) * 0.15]);
            shape(d, tone(pal[2], k * 1.05));
            for (const [a, b, sa, sb] of [[0, 0, 1, 1], [1, 0, -1, 1], [1, 1, -1, -1], [0, 1, 1, -1]]) shape([[a, b], [a + sa * 0.27, b], [a + sa * 0.14, b + sb * 0.14], [a, b + sb * 0.27]], tone(pal[2], k));
          } else {
            shape(quad, tone(pal[(n * 7 + r * 3) % 5 === 0 ? 1 : 0], k));
            if (kind === 'terrazzo') {
              for (let i = 0; i < 16; i++) {
                const [px, py] = P(q(), q());
                cc.fillStyle = [tone(pal[0], 1.5, 0.5), 'rgba(60,46,34,0.32)', tone(pal[2] || pal[1], 1, 0.5)][i % 3];
                cc.fillRect(px, py, 1 + q() * 2.2, 0.8 + q() * 1.2);
              }
            }
          }
          if (q() < 0.05 * wear) shape(quad, q() < 0.5 ? 'rgba(255,246,222,0.12)' : 'rgba(40,24,12,0.14)');
        }
      }
      // worn paler where people walk
      const wg = cc.createLinearGradient(0, 8, 0, 74);
      wg.addColorStop(0, 'rgba(255,244,218,0)');
      wg.addColorStop(0.4, `rgba(255,244,218,${0.09 * wear})`);
      wg.addColorStop(1, 'rgba(255,244,218,0)');
      cc.fillStyle = wg;
      cc.fillRect(x0, 8, w, 66);
      // windows lying on it, and running down into the polish
      for (const l of lights) {
        const lean = l.lean ?? 0.6;
        const lg = cc.createLinearGradient(0, 0, 0, 120);
        lg.addColorStop(0, `rgba(${l.rgb},${l.a})`);
        lg.addColorStop(1, `rgba(${l.rgb},0)`);
        cc.fillStyle = lg;
        const half = l.w / 2;
        for (const side of [-1, 1]) {
          cc.beginPath();
          const a = l.x + (side < 0 ? -half : 3);
          const b = l.x + (side < 0 ? -3 : half);
          cc.moveTo(a + 12 * lean, 10);
          cc.lineTo(b + 12 * lean, 10);
          cc.lineTo(b + (b - l.x) * 0.25 + 120 * lean, 120);
          cc.lineTo(a + (a - l.x) * 0.25 + 120 * lean, 120);
          cc.fill();
        }
        const pg = cc.createLinearGradient(l.x - half * 1.3, 0, l.x + half * 1.3, 0);
        pg.addColorStop(0, `rgba(${l.rgb},0)`);
        pg.addColorStop(0.5, `rgba(${l.rgb},${shine})`);
        pg.addColorStop(1, `rgba(${l.rgb},0)`);
        cc.fillStyle = pg;
        cc.fillRect(l.x - half * 1.3, 0, half * 2.6, 90);
      }
      // the wall's shadow at its foot; dark towards us
      const sh = cc.createLinearGradient(0, 0, 0, 30);
      sh.addColorStop(0, 'rgba(28,16,8,0.5)');
      sh.addColorStop(0.35, 'rgba(28,16,8,0.2)');
      sh.addColorStop(1, 'rgba(28,16,8,0)');
      cc.fillStyle = sh;
      cc.fillRect(x0, 0, w, 30);
      const fg = cc.createLinearGradient(0, 70, 0, Math.min(depth, 220));
      fg.addColorStop(0, 'rgba(28,16,8,0)');
      fg.addColorStop(1, 'rgba(28,16,8,0.42)');
      cc.fillStyle = fg;
      cc.fillRect(x0, 70, w, depth - 70);
    }),
  );
}

// A front in dressed stone: courses, no two blocks alike, a darker band
// where the mason wanted one, rain down from the cornice, dust at the foot.
export function stoneFace(c, x, top, w, h, { seed = 1, course = 22, block = 46, band = 0, bandCol = '120,84,58', wear = 1, ink = 1 } = {}) {
  const q = rng(seed * 43 + 9);
  c.save();
  c.beginPath();
  c.rect(x, top, w, h);
  c.clip();
  for (let y = -course, r = 0; y > top - course; y -= course, r++) {
    if (band && r % band === band - 1) {
      c.fillStyle = `rgba(${bandCol},${0.2 * ink})`;
      c.fillRect(x, y, w, course);
    }
    let bx = x - (r % 2) * block * 0.5;
    while (bx < x + w) {
      const bw = block * (0.78 + q() * 0.44);
      const v = q();
      c.fillStyle = v < 0.4 ? `rgba(255,249,230,${0.05 + q() * 0.14})` : v < 0.85 ? `rgba(120,86,54,${(0.03 + q() * 0.12) * ink})` : 'rgba(0,0,0,0)';
      c.fillRect(bx, y, bw, course);
      // each block's lit arris, and the joint in shadow
      c.fillStyle = 'rgba(255,250,235,0.26)';
      c.fillRect(bx + 1, y + 1, bw - 2, 1);
      c.fillStyle = `rgba(76,54,34,${0.26 * ink})`;
      c.fillRect(bx, y, 1.1, course);
      c.fillRect(bx, y + course - 1.1, bw, 1.1);
      if (q() < 0.1 * wear) {
        c.fillStyle = 'rgba(70,48,30,0.22)';
        c.beginPath();
        c.ellipse(bx + q() * bw, y + q() * course, 2 + q() * 5, 1 + q() * 2.6, 0, 0, TAU);
        c.fill();
      }
      bx += bw;
    }
  }
  for (let i = 0; i < (w / 52) * wear; i++) {
    const sx = x + q() * w;
    const sw = 5 + q() * 20;
    const sl = 60 + q() * h * 0.45;
    const g = c.createLinearGradient(0, top, 0, top + sl);
    g.addColorStop(0, `rgba(70,50,34,${(0.1 + q() * 0.14) * ink})`);
    g.addColorStop(1, 'rgba(70,50,34,0)');
    c.fillStyle = g;
    c.fillRect(sx, top, sw, sl);
  }
  const g = c.createLinearGradient(0, -90, 0, 0);
  g.addColorStop(0, 'rgba(96,70,44,0)');
  g.addColorStop(1, 'rgba(96,70,44,0.3)');
  c.fillStyle = g;
  c.fillRect(x, -90, w, 90);
  c.restore();
}

// An air conditioner's outside half.
export function airCon(c, x, y) {
  const g = c.createLinearGradient(0, y + 24, 0, y + 90);
  g.addColorStop(0, 'rgba(60,44,30,0.3)');
  g.addColorStop(1, 'rgba(60,44,30,0)');
  c.fillStyle = g;
  c.fillRect(x + 30, y + 24, 5, 66);
  c.fillStyle = 'rgba(30,20,12,0.35)';
  c.fillRect(x + 4, y + 4, 42, 26);
  c.fillStyle = '#4a463f';
  c.fillRect(x + 5, y + 24, 3, 9);
  c.fillRect(x + 34, y + 24, 3, 9);
  c.fillStyle = '#d8d3c4';
  c.fillRect(x, y, 42, 25);
  c.fillStyle = '#b9b3a2';
  c.fillRect(x, y + 21, 42, 4);
  c.fillStyle = 'rgba(255,255,255,0.6)';
  c.fillRect(x, y, 42, 1.4);
  c.fillStyle = '#6e6a60';
  c.beginPath();
  c.arc(x + 14, y + 12, 9, 0, TAU);
  c.fill();
  c.strokeStyle = '#a9a493';
  c.lineWidth = 0.9;
  for (const r of [3, 6, 8.6]) {
    c.beginPath();
    c.arc(x + 14, y + 12, r, 0, TAU);
    c.stroke();
  }
  c.fillStyle = 'rgba(70,64,54,0.5)';
  for (let i = 0; i < 6; i++) c.fillRect(x + 28, y + 4 + i * 2.8, 11, 1.1);
}

// A date palm: the trunk ringed with old frond stumps, a skirt of dry ones,
// and a crown that bends (`bend`, radians) with the wind.
export function palm(c, x, h, seed, bend = 0, key = 'palm') {
  const s = h / 250;
  onceImage(c, `${key}-trunk-${seed}-${h}`, [x - 34 * s, -h - 4, 80 * s, h + 6], (cc) => {
    const q = rng(seed * 19 + 3);
    for (let y = 0; y < h; y += 7 * s) {
      const u = y / h;
      const cx = x + Math.sin(u * 1.5) * 7 * s;
      const hw = (9.5 - 3.6 * u + (u < 0.06 ? 3 : 0)) * s;
      const g = cc.createLinearGradient(cx - hw, 0, cx + hw, 0);
      g.addColorStop(0, '#5a4630');
      g.addColorStop(0.35, '#a08660');
      g.addColorStop(1, '#4a3826');
      cc.fillStyle = g;
      cc.beginPath();
      cc.moveTo(cx - hw, -y);
      cc.lineTo(cx + hw, -y);
      cc.lineTo(cx + hw * 1.22, -y - 7.6 * s);
      cc.lineTo(cx + hw * 0.3, -y - (5 + q() * 2) * s);
      cc.lineTo(cx - hw * 0.4, -y - 7.8 * s);
      cc.lineTo(cx - hw * 1.2, -y - (6 + q() * 2) * s);
      cc.fill();
      cc.fillStyle = 'rgba(30,20,12,0.3)';
      cc.fillRect(cx - hw, -y - 1, hw * 2, 1.2);
    }
  });
  const tx = x + Math.sin(1.5) * 7 * s;
  c.save();
  c.translate(tx, -h);
  c.rotate(bend);
  c.translate(-tx, h);
  onceImage(c, `${key}-crown-${seed}-${h}`, [tx - 100 * s, -h - 80 * s, 200 * s, 170 * s], (cc) => {
    const q = rng(seed * 29 + 1);
    const frond = (a, len, col, droop) => {
      const pts = [];
      for (let i = 0; i <= 14; i++) {
        const u = i / 14;
        pts.push([tx + Math.cos(a) * len * u, -h + Math.sin(a) * len * u + droop * u * u * len]);
      }
      cc.strokeStyle = tone(col, 0.7);
      cc.lineWidth = 2 * s;
      cc.beginPath();
      for (const p of pts) cc.lineTo(...p);
      cc.stroke();
      for (let i = 1; i < 14; i++) {
        const [px, py] = pts[i];
        const dir = Math.atan2(pts[i + 1][1] - py, pts[i + 1][0] - px);
        const l = (22 * Math.sin((i / 14) * Math.PI * 0.86 + 0.35) + 3) * s;
        for (const side of [-1, 1]) {
          const b = dir + side * (0.75 - i * 0.02);
          cc.fillStyle = tone(col, side < 0 ? 1.12 + q() * 0.12 : 0.72 + q() * 0.16);
          cc.beginPath();
          cc.moveTo(px, py);
          cc.lineTo(px + Math.cos(b - 0.12) * l * 0.6, py + Math.sin(b - 0.12) * l * 0.6);
          cc.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l + 3 * s);
          cc.lineTo(px + Math.cos(b + 0.12) * l * 0.6, py + Math.sin(b + 0.12) * l * 0.6);
          cc.fill();
        }
      }
    };
    for (const a of [0.2, 0.5, 2.6, 2.95]) frond(a, 48 * s, '#a08a52', 0.75);
    for (let i = 0; i < 13; i++) frond(-Math.PI - 0.25 + (i / 12) * (Math.PI + 0.5) + (q() - 0.5) * 0.12, (66 + q() * 18) * s, ['#4f7a34', '#5f8a3c', '#426b2e'][i % 3], 0.42 + q() * 0.22);
    for (const [dx, dy] of [[-7, 8], [6, 10], [0, 12]]) {
      cc.fillStyle = '#b5702c';
      for (let i = 0; i < 12; i++) cc.fillRect(tx + (dx + (q() - 0.5) * 8) * s, -h + (dy + q() * 12) * s, 2.4 * s, 3 * s);
    }
  });
  c.restore();
}

// The case round a door or window: two steps of moulding and a corner block.
export function doorCase(c, x, w, h, { color = '#e6d3ae', t = 13 } = {}) {
  const x0 = x - w / 2;
  c.fillStyle = 'rgba(40,24,12,0.26)';
  c.fillRect(x0 - t + 4, -h - t + 5, w + t * 2, h + t);
  for (const [i, k] of [[0, 0.9], [t * 0.36, 1.12], [t * 0.7, 0.8]]) {
    c.fillStyle = tone(color, k);
    c.fillRect(x0 - t + i, -h - t + i, t - i, h + t - i);
    c.fillRect(x0 + w, -h - t + i, t - i, h + t - i);
    c.fillRect(x0 - t + i, -h - t + i, w + (t - i) * 2, t - i);
  }
  c.fillStyle = tone(color, 1.3);
  c.fillRect(x0 - t, -h - t, w + t * 2, 1.4);
  c.fillRect(x0 - t, -h - t, 1.2, h + t);
}
