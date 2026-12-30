// What a player can do while a scene is holding Sami still.
//
//   Glancing. Left and right turn his head that way, up and down lift or
//   lower his eyes, and the camera leans a little after them. Always there,
//   never prompted (a scene that asks for complete stillness sets g.still).
//
//   A gesture. A scene can offer one small thing of its own:
//     g.offer({ label: ['اشرب', 'Drink'], at: [x, y], pose: {...}, secs: 1.6 });
//     g.offer(null);
//   Interact does it: the hint sits by the thing, his arms go through the
//   pose on top of whatever he's doing, and the scene goes on regardless.
//   Nothing ever waits for one, so leaving it alone is an answer too.
//
//   label  [ar, en]
//   at     [x, y], or a function returning it: where the hint sits
//   pose   the arms (and head) at its height: an object, or (k, t) => object
//   secs   how long one takes; hold: true keeps it up while the key is down
//   times  how often it can be done (1 unless said; Infinity for as often)
//   on, mid, end   (n) => …: as it starts, at its height, when it's over
//   look   [x, y]: he looks there, and the camera leans and closes in on it
//   quiet  the hint fades after a few seconds
//   who    whose hands (Sami in the street, unless a memory has its own)

import { clamp, lerp, smooth } from './util.js';

export class Gestures {
  constructor(g) {
    this.g = g;
    this.now = null;
    this.doing = null;
    this.count = 0;
    this.body = null; // whose hands and head: g.player, or his younger self
    this.look = { x: 0, y: 0 }; // where the camera has leant to
    this.turn = 0;
    this.gaze = 0;
  }

  offer(o) {
    if (o === null) {
      this.now = null;
      return;
    }
    if (o.who) this.body = o.who;
    this.now = { secs: 1.6, times: 1, n: 0, since: this.g.time, ...o };
  }

  // Is there something of the scene's own to do at this moment?
  get open() {
    const g = this.g;
    if (g.text.choiceOpen || !(g.locked || g.roaming)) return false;
    return !!this.doing || (!!this.now && this.now.n < this.now.times);
  }

  // Before the player moves. dt in game time.
  update(dt) {
    const g = this.g;
    const { input } = g;
    const p = this.body || g.player;
    const held = g.locked && !g.autoWalk && !g.text.choiceOpen && (g.scene !== 'flashback' || !!this.body);
    // --- glancing
    const free = held && !g.still && !p.down;
    const d = free ? (input.held('right') ? 1 : 0) - (input.held('left') ? 1 : 0) : 0;
    const v = free ? (input.held('crouch') ? 1 : 0) - (input.held('jump') ? 1 : 0) : 0;
    const back = d !== 0 && d !== p.f;
    this.turn = lerp(this.turn, back ? 1 : 0, 1 - Math.exp(-dt * 7));
    p.rig.headTurn = this.turn > 0.01 ? this.turn : 0;
    this.gaze = lerp(this.gaze, v * 0.34 - (d && !v ? 0.08 : 0), 1 - Math.exp(-dt * 5));
    p.glance = Math.abs(this.gaze) > 0.005 ? this.gaze : 0;
    const k = (g.cam.view || 1300) / 1300;
    const ease = 1 - Math.exp(-dt * 2.2);
    // (or at whatever a gesture is about)
    const L = this.doing?.o.look;
    const near = L ? smooth(0, 1, this.doing.k) : 0;
    const cam = g.cam;
    this.look.x = lerp(this.look.x, L ? clamp((L[0] - cam.x + this.look.x) * 0.7, -420, 420) * near : d * 120 * k, ease);
    this.look.y = lerp(this.look.y, L ? clamp((L[1] - cam.y + this.look.y) * 0.5, -120, 120) * near : v * 55 * k, ease);
    this.zoom = lerp(this.zoom || 0, near, ease);

    // --- the scene's own gesture
    const o = this.now;
    const can = o && o.n < o.times && !this.doing && (held || g.roaming) && !g.text.choiceOpen;
    if (can && input.hit('interact')) {
      o.n++;
      this.doing = { o, t: 0, k: 0, mid: false, n: o.n };
      g.sound.tone(1650, 0.035, { vol: 0.02 });
      o.on?.(o.n);
    }
    const q = this.doing;
    if (q) {
      q.t += dt;
      const { o: w } = q;
      const secs = w.secs;
      const up = w.hold ? input.held('interact') && q.t < 12 : q.t < secs * 0.72;
      q.k = clamp(q.k + (up ? dt / Math.min(0.5, secs * 0.3) : -dt / Math.min(0.6, secs * 0.28)));
      if (!q.mid && q.t >= (w.hold ? 0.4 : secs * 0.5)) {
        q.mid = true;
        w.mid?.(q.n);
      }
      if (w.pose) p.hands = { pose: typeof w.pose === 'function' ? w.pose(clamp(q.t / secs), q.t) : w.pose, k: smooth(0, 1, q.k) };
      if (!up && q.k <= 0) {
        p.hands = null;
        this.doing = null;
        w.end?.(q.n);
      }
    }
  }

  // The hint beside the thing; true if one is up.
  hint() {
    const g = this.g;
    const o = this.now;
    if (!o || this.doing || !this.open || g.autoWalk || (g.fade || 0) > 0.3) return false;
    if (o.quiet && g.time - o.since > 6) return false;
    const p = this.body || g.player;
    const at = typeof o.at === 'function' ? o.at() : o.at || [p.x + p.f * 46, p.y - 150];
    const [u, v] = g.R.cam.toUv(at[0], at[1], g.R.W, g.R.H);
    if (u < 0.02 || u > 0.98 || v < 0.05 || v > 0.95) return false;
    g.text.hint(u, v, g.input.label('interact'), o.label);
    return true;
  }
}
