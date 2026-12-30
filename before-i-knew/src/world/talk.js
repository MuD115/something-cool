// What bodies do while people talk: whoever is speaking moves their hands
// with it, a stroke every second or so, and their head; whoever it's said to
// looks up, and nods now and then. It lies over whatever they're doing, and
// only over arms that are hanging free: a pose a scene has set, or a thing
// in the hand, is left alone.

import { clamp, lerp, smooth } from '../engine/util.js';
import { PEOPLE } from '../story/notebook.js';

// Who speaks (their English name) to the figures that may be them: whoever
// of those is nearest. People in the street with a name of their own carry it
// (`who`, life.js); a voice with nobody to be isn't given a body.
const FIGURE = {
  Ahmad: ['khaled'],
  'Abu Yazan': ['abuyazan'],
  'Officer Maher': ['officer'],
  Layla: ['layla'],
  'The old man': ['oldman'],
  'The medic': ['medic'],
  'The man with the tyre': ['man'],
  'Um Said': ['woman2'],
  'Um Ahmad': ['woman'],
  'Um Karim': ['woman2'],
  'A woman': ['woman2'],
  'Abu Firas': ['man3'],
  'Abu Nidal': ['man2'],
  'The teacher': ['man2'],
  'Abu Hisham': ['man3'],
  'Sami’s father': ['abuyazan'],
  'The man with the chalk': ['man2'],
  'The jasmine seller': ['man2', 'man3', 'man'],
  'The boy': ['boy', 'kid2', 'fadi'],
};

// [near arm, near forearm, far arm, far forearm]; null where an arm stays put.
// Angles as in the rig: 0 hangs down, π/2 points ahead.
const STROKES = [
  [0.5, 1.35, null, null], // the hand turned out, low
  [0.62, 1.6, null, null], // and higher
  [0.42, 1.25, 0.55, 1.4], // both, open
  [null, null, 0.55, 1.5], // the far one
  [0.4, 2.3, null, null], // to the chest
  [0.75, 1.42, null, null], // reaching the word across
];

export class Talk {
  constructor(g) {
    this.g = g;
    this.on = null; // { w, to, t, until, size, next, stroke, st }
    this.n = 0;
  }

  find(who) {
    const g = this.g;
    if (!Array.isArray(who)) return null;
    if (who[1] === 'Sami') return g.player;
    const cast = [...g.npcs, ...(g.flashActors || [])].filter((w) => w.rig && w.visible !== false && !w.depthK && w.rig.alpha !== 0);
    const own = FIGURE[who[1]] || [];
    let best = null;
    for (const w of cast) {
      if (w.who ? PEOPLE.find((p) => p.id === w.who)?.name[1] !== who[1] : g.workers?.includes(w) || !own.includes(w.outfit)) continue;
      const d = Math.abs(w.x - g.player.x);
      if (d < 700 && (!best || d < best.d)) best = { w, d };
    }
    return best?.w || null;
  }

  say(who, dur, style) {
    const g = this.g;
    if (style === 'radio' || style === 'examine' || style === 'item' || g.still) return;
    const w = this.find(who);
    if (!w) return;
    if (w !== g.player) this.partner = w;
    const to = w === g.player ? (this.partner && g.npcs.includes(this.partner) && Math.abs(this.partner.x - w.x) < 420 ? this.partner : null) : g.player;
    this.on = { w, to, t: 0, until: g.time + dur * 0.92, size: style === 'whisper' ? 0.5 : style === 'shout' ? 1.25 : 0.85, next: 0.12, stroke: null, st: 0, nod: 0.7 + ((this.n * 7) % 5) * 0.3 };
  }

  update(dt) {
    const g = this.g;
    const o = this.on;
    const all = this.eased || (this.eased = new Set());
    if (o && (g.time > o.until || g.still || !(o.w === g.player || o.w.visible !== false))) this.on = null;
    const live = this.on;
    if (live) {
      live.t += dt;
      all.add(live.w);
      if (live.to) all.add(live.to);
      if (live.t > live.next) {
        // the next stroke: a different one, held a moment, let fall
        this.n++;
        live.stroke = STROKES[(this.n * 5 + (this.n >> 2)) % STROKES.length];
        live.st = 0;
        live.len = 0.75 + ((this.n * 13) % 7) * 0.09;
        live.next = live.t + live.len + 0.15 + ((this.n * 11) % 5) * 0.16;
      }
      live.st += dt;
    }
    for (const w of all) {
      const s = w.speech || (w.speech = { k: 0, arms: [null, null, null, null], a: 0, head: 0 });
      const speaking = live?.w === w;
      const hearing = live?.to === w;
      const u = speaking && live.stroke ? live.st / live.len : 2;
      const env = u < 1 ? smooth(0, 0.3, u) * (1 - smooth(0.62, 1, u)) : 0;
      // (hands with work in them stay at it)
      s.busy = !!w.who || typeof w.override === 'function';
      if (env > 0) s.arms = live.stroke;
      s.a = lerp(s.a, env * (live?.size || 0), 1 - Math.exp(-dt * 11));
      let head = 0;
      if (speaking) head = (Math.sin(live.t * 4.3) * 0.02 + Math.sin(live.t * 2.1 + 1) * 0.03 + env * 0.05) * Math.min(1, live.size);
      else if (hearing) {
        const q = (live.t - live.nod) % 3.1;
        head = q > 0 && q < 0.62 ? Math.sin((q / 0.62) * Math.PI) ** 2 * 0.13 : 0;
      }
      s.head = lerp(s.head, head, 1 - Math.exp(-dt * 12));
      if (!speaking && !hearing && s.a < 0.004 && Math.abs(s.head) < 0.002) {
        w.speech = null;
        all.delete(w);
      }
    }
  }
}

// The overlay itself, on a finished pose (walker.js). `busy`: his hands have
// something else to do.
export function speak(pose, s, speed, busy) {
  const out = { ...pose, head: pose.head + s.head };
  const a = s.a * (1 - smooth(40, 130, speed));
  if (a < 0.004 || busy || s.busy) return out;
  const free = (arm, fore) => clamp(1 - Math.max(0, Math.abs(arm) - 0.2) * 4 - Math.max(0, Math.abs(fore) - 0.45) * 3);
  const [an, fn, af, ff] = s.arms;
  if (an != null) {
    const k = a * free(pose.armN, pose.foreN);
    out.armN = lerp(pose.armN, an, k);
    out.foreN = lerp(pose.foreN, fn, k);
  }
  if (af != null) {
    const k = a * free(pose.armF, pose.foreF);
    out.armF = lerp(pose.armF, af, k);
    out.foreF = lerp(pose.foreF, ff, k);
  }
  return out;
}
