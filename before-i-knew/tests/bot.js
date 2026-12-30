// A player for the tests, run inside the page. It holds the same actions a
// person would (walk, crouch, jump, use, choose) and steps the game as fast as
// it will go. Nothing here knows the script: it follows prompts, uses what
// comes within reach, and turns round when it can't get any further.
window.bot = {
  begin({ picks = [], dt = 1 / 30, looks = true, skip = false, patience = 150, gestures = true } = {}) {
    const G = window.game;
    const g = G.game;
    Object.assign(this, { G, g, picks: [...picks], dt, looks, skip, patience, gestures, held: new Set(), hits: new Set(), dir: 1, used: {}, cuts: [], stuck: null, stall: 0, lastX: 0, idle: 0, sig: '', visited: [], stanceT: 0, wait: 0, t: 0, choices: [] });
    G.input.held = (a) => this.held.has(a);
    G.input.hit = (a) => this.hits.has(a);
    G.input.busy = () => this.held.size > 0;
    if (!this.wrapped) {
      this.wrapped = true;
      const T = g.text;
      const say = T.say.bind(T);
      const clear = T.clearLine.bind(T);
      let cur = null;
      T.clearLine = () => ((cur = null), clear());
      T.say = (who, line, dur, style) => {
        // a spoken line replaced while it was still being read
        if (cur && who && cur.who && T.clock < cur.end - 0.35) this.cuts.push(`${g.state.act}@${Math.round(g.player.x)}: “${cur.en}” lost ${(cur.end - T.clock).toFixed(1)}s to “${line[1].slice(0, 44)}”`);
        cur = { who, en: line[1].slice(0, 44), end: T.clock + dur };
        return say(who, line, dur, style);
      };
    }
  },

  where() {
    const g = this.g;
    return { act: g.state?.act, cp: g.state?.checkpoint, x: Math.round(g.player.x), y: Math.round(g.player.y), mem: g.a?.mem ?? null, locked: g.locked, stance: g.player.stance, prompt: g.promptInfo?.en, obj: g.text.current?.[1], line: g.text.sub.hidden ? null : g.text.sub.querySelector('.en')?.textContent.slice(0, 50) };
  },

  decide() {
    const { g, G, held, hits, dt } = this;
    held.clear();
    hits.clear();
    if (this.skip && g.text.lineUp() && !g.text.choiceOpen) held.add('skip');
    if (g.text.choiceOpen) {
      this.wait += dt;
      if (this.wait > 0.8 && g.picked === null) {
        const n = g.aside ? 0 : this.picks.length ? this.picks.shift() : 0;
        this.choices.push(n);
        g.pick(n);
      }
      return;
    }
    this.wait = 0;
    const p = g.player;
    const a = g.a || {};
    const L = g.level;
    const pr = g.promptInfo?.action;
    this.t += dt;
    if (a.camera) {
      if (Math.floor(this.t) !== Math.floor(this.t - dt)) hits.add('right');
      return;
    }
    // the torch: wind it, then a tap
    if (pr === 'use' || (g.scene === 'stairwell' && !g.torch.on)) {
      if (g.active === 'torch') {
        if (g.torch.charge < 0.5 || this.winding) {
          this.winding = g.torch.charge < 0.75;
          if (this.winding) held.add('use');
        } else if (!g.torch.on && this.t % 0.6 < 0.12) held.add('use');
      } else if (Math.floor(this.t * 2) !== Math.floor((this.t - dt) * 2)) hits.add('use');
    }
    if (a.writing) held.add('interact');
    // a scene's own gesture: done now and then, unless told to leave them alone
    if (this.gestures && g.gestures?.now && g.gestures.open && !g.gestures.doing && Math.floor(this.t / 2.5) !== Math.floor((this.t - dt) / 2.5)) hits.add('interact');
    if (g.gestures?.doing?.o.hold) held.add('interact');
    if (g.locked) return;
    // a conversation he can walk about in: to and fro, his own way forgotten
    if (g.roaming) {
      if (pr === 'right' || pr === 'left') held.add(pr);
      else if (this.t % 7 < 1.2) held.add(this.t % 14 < 7 ? 'left' : 'right');
      this.stall = 0;
      return;
    }

    // what's needed to fit under, or to stay out of a rifle's sight
    let want = 'stand';
    if (!g.stanceLock) {
      for (const dx of [-50, 0, 40, 80]) {
        const c = L.ceilingAt(p.x + dx * this.dir, p.y);
        if (c > p.y - 122) want = 'prone';
        else if (c > p.y - 170 && want === 'stand') want = 'crouch';
      }
      if (a.laneState || (a.watch2 !== undefined && [[1200, 1560], [2350, 2850], [3500, 3980]].some(([x0, x1]) => p.x > x0 - 60 && p.x < x1 + 20))) want = 'prone';
      if (a.part === 2 && a.viewed && !a.down) want = 'crouch';
      if (a.part === 2 && a.down && !a.dragged && p.x > 1290) want = 'prone';
      if (a.curtainPrompt) want = 'crouch';
      // (on top of the rubble, under the fourth floor's edge: up to jump)
      const mound = a.part === 2 && !a.viewed && p.x > 895 && p.y < -390 && p.y > -500;
      if (mound) want = 'stand';
      this.stanceT -= dt;
      if (p.stance !== want && this.stanceT <= 0 && !p.down) {
        this.stanceT = 0.7;
        if (want === 'stand') hits.add('jump');
        else hits.add(want);
      }
    }

    // reach for things: what's wanted of him first, then whatever is new
    const things = L.things.filter((t) => t.enabled() && Math.abs(t.y - p.y + 100) < 200 && (this.used[t.id] || 0) < (t.urgent ? 6 : 1) && (this.looks || !t.look || t.urgent) && t.x > L.bounds[0] - 60 && t.x < L.bounds[1] + 60);
    const near = L.nearest(p.x, p.y);
    if (near && things.includes(near) && !(near === g.floatAt && !g.text.floatEl.hidden)) {
      this.used[near.id] = (this.used[near.id] || 0) + 1;
      hits.add('interact');
      return;
    }
    const urgent = things.filter((t) => t.urgent).sort((u, v) => Math.abs(u.x - p.x) - Math.abs(v.x - p.x))[0];
    if (pr === 'left' || pr === 'right') this.dir = pr === 'left' ? -1 : 1;
    else if (urgent) this.dir = urgent.x > p.x ? 1 : -1;
    // up through the broken floor: from the top of the rubble, back over the edge
    if (a.part === 2 && !a.viewed && p.y < -390 && p.y > -500 && p.x > 890) {
      if (p.x > 1010 || p.y < -430) this.dir = -1;
      if (p.y < -430 && this.t % 0.5 < dt) hits.add('jump');
    }
    held.add(this.dir > 0 ? 'right' : 'left');
    if (pr === 'run') held.add('run');
    if (Math.abs(p.x - this.lastX) > 14) {
      this.lastX = p.x;
      this.stall = 0;
    } else this.stall += dt;
    if (this.stall > 0.5 && Math.floor(this.t * 2) !== Math.floor((this.t - dt) * 2) && p.stance === 'stand' && want === 'stand') hits.add('jump');
    if (this.stall > 6) {
      this.stall = 0;
      this.dir = -this.dir;
    }
  },

  // Step on for so many seconds of the game's time, or until something ends.
  run(seconds) {
    const { g, G, dt } = this;
    const n = Math.round(seconds / dt);
    for (let i = 0; i < n; i++) {
      if (G.mode !== 'play') return { ended: true };
      this.decide();
      const st = g.state;
      g.update(dt);
      window.audit?.step(dt);
      if (g.state !== st) {
        this.used = {};
        this.dir = 1;
      }
      const at = `${g.state.act}:${g.state.checkpoint}`;
      if (this.visited[this.visited.length - 1] !== at) this.visited.push(at);
      const sig = `${at}|${Math.round(g.player.x / 60)}|${g.text.count}|${g.text.current?.[1]}|${g.a?.mem}|${g.promptInfo?.en}`;
      this.idle = sig === this.sig ? this.idle + dt : 0;
      this.sig = sig;
      if (this.idle > this.patience) {
        this.stuck = this.where();
        return { stuck: this.stuck };
      }
    }
    return {};
  },
};
