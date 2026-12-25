// Watches how people move while the bot plays, and writes down what an eye
// would catch: feet that slide or hang, bodies that jump from place to place,
// people standing in one another, walking backwards, turning on the spot.
// Run inside the page: audit.begin(); audit.step(dt) after every update.
window.audit = {
  begin() {
    this.m = new WeakMap();
    this.out = new Map();
    this.names = new WeakMap();
    this.t = 0;
  },
  note(kind, w, g, v, extra = '') {
    const who = w === g.player ? 'sami' : w.who || w.rig.o.name || this.outfit(w);
    const at = `${g.state.act}:${g.state.checkpoint}${g.a?.mem ? `/${g.a.mem}` : ''}`;
    const key = `${kind}|${who}|${at}|${Math.round(w.x / 120)}`;
    const e = this.out.get(key) || { kind, who, at, x: Math.round(w.x), n: 0, worst: 0, t: +g.time.toFixed(1), extra };
    e.n++;
    if (Math.abs(v) > Math.abs(e.worst)) (e.worst = +v.toFixed(1)), (e.extra = extra);
    this.out.set(key, e);
  },
  outfit(w) {
    return `${w.rig.o.top}${w.rig.o.headwear || ''}`;
  },
  step(dt) {
    const g = window.game.game;
    this.t += dt;
    const black = Math.max(g.fade || 0, g.a?.fade || 0, g.a?.endFade || 0) > 0.6 || g.blackout;
    const all = [g.player, ...g.npcs, ...(g.workers || []), ...(g.flashActors || []), ...(g.stairKids || [])].filter((w, i, a) => w?.rig && a.indexOf(w) === i);
    const half = (g.cam.view || 1300) / 2 + 40;
    const live = [];
    for (const w of all) {
      const on = w.visible !== false && !w.depthK && !black && Math.abs(w.x - g.cam.x) < half && w.rig.view !== undefined;
      const q = this.m.get(w);
      const r = w.rig;
      r.local = null;
      const j = r.solve();
      const [hx, hy] = r.hip();
      const sc = r.scale;
      const feet = ['footN', 'footF'].map((k) => [hx + j[k][0] * r.f * sc, hy + j[k][1] * sc]);
      const cur = { x: w.x, y: w.y, on, feet, f: w.f, t: this.t, flips: q?.flips || [], still: q && Math.abs(w.x - q.x) < 0.2 ? (q.still || 0) + dt : 0, scene: g.scene, mem: g.a?.mem, act: g.act };
      this.m.set(w, cur);
      if (!on) continue;
      live.push(w);
      if (!q || !q.on || q.scene !== cur.scene || q.mem !== cur.mem || q.act !== cur.act) continue;
      const dx = w.x - q.x;
      const v = dx / dt;
      if (w.down || w.mantle || w.scripted) continue;
      if (Math.abs(dx) > 14 || Math.abs(w.y - q.y) > 42) this.note('jump', w, g, Math.abs(dx) > 14 ? dx : w.y - q.y, `from ${Math.round(q.x)},${Math.round(q.y)} to ${Math.round(w.x)},${Math.round(w.y)}`);
      // the foot that carries him: does it stay where it's put?
      if (w.onGround && r.view === 'side' && w.stance !== 'prone' && Math.abs(dx) < 14) {
        const lo = feet[0][1] > feet[1][1] ? 0 : 1;
        const plo = q.feet[0][1] > q.feet[1][1] ? 0 : 1;
        const slide = (feet[lo][0] - q.feet[lo][0]) / dt;
        if (lo === plo && q.f === w.f && Math.abs(v) > 12) {
          cur.slide = (q.slide || 0) * 0.85 + slide * 0.15;
          if (Math.abs(cur.slide) > 45 && feet[lo][1] > w.y - 11 * sc) this.note(w.override ? 'glide in a held pose' : 'foot slides', w, g, cur.slide, `speed ${Math.round(v)} ${w.stance}`);
        }
        if (Math.abs(v) < 2 && Math.abs(slide) > 60 && feet[lo][1] > w.y - 10 * sc && w.rig.pose.seat == null && lo === plo && q.f === w.f && r.flipK >= 1) this.note('foot skates standing', w, g, slide, w.override ? 'override' : w.stance);
      }
      // walking one way, looking the other
      if (Math.abs(v) > 25 && Math.sign(v) !== r.f && !w.faceLock && r.view === 'side' && r.flipK >= 1) this.note('walks backwards', w, g, v);
      // turning back and forth
      if (q.f !== w.f) {
        cur.flips = [...cur.flips.filter((x) => this.t - x < 1.5), this.t];
        if (cur.flips.length >= 3) this.note('dithers', w, g, cur.flips.length);
      }
      // off the ground without jumping
      const ground = g.level.groundAt(w.x, w.y - 30);
      if (w.onGround && r.grounded && !w.override && Math.abs(w.y - ground) > 6 && ground < 9000) this.note('off the ground', w, g, w.y - ground);
      // the player out of frame
      if (w === g.player && !g.camOverride && Math.abs(w.x - g.cam.x) > g.cam.view * 0.47) this.note('out of frame', w, g, w.x - g.cam.x);
    }
    // standing in one another
    for (let i = 0; i < live.length; i++)
      for (let k = i + 1; k < live.length; k++) {
        const a = live[i];
        const b = live[k];
        const d = Math.abs(a.x - b.x);
        const w = 30 * Math.min(a.rig.scale, b.rig.scale) + 4;
        if (d < w && Math.abs(a.y - b.y) < 40 && this.m.get(a).still > 0.7 && this.m.get(b).still > 0.7 && !(a.depth > 0) !== (b.depth > 0)) this.note('stands inside', a, g, w - d, `${b === g.player ? 'sami' : b.who || this.outfit(b)} ${Math.round(d)} apart`);
      }
  },
  report() {
    return [...this.out.values()].sort((a, b) => a.kind.localeCompare(b.kind) || b.n - a.n);
  },
};
