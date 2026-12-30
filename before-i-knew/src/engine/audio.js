// Procedural sound for a besieged town. Nothing is sampled.
//
// Buses: ambience + effects → world (lowpass "muffle" for shock and grief)
//        music (ney and oud) → master, beside the world bus
// Settings drive master / music / effects volumes.

import { ZONES, ZONE_LEVELS, ZONE_MULS, blendZones } from '../story/zones.js';

const clamp01 = (x) => Math.min(1, Math.max(0, x));

const SURFACE_ALIAS = { pavers: 'tile', stairs: 'hollow', stairwell: 'hollow', tunnel: 'tile', rust: 'metal', puddle: 'water', floor: 'wood', crouch: 'grit' };

const LIFE = ['dogFar', 'dogFar', 'childrenFar', 'tinCreak', 'rubbleSettle', 'doorFar', 'motorbikeFar'];

export const BAYATI = {
  // D Bayati with its half-flat second (E↓), in Hz.
  D3: 146.83, Eb3: 151.1, F3: 174.61, G3: 196.0, A3: 220.0, Bb3: 233.08, C4: 261.63, D4: 293.66, Ed4: 318.0, F4: 349.23, G4: 392.0,
};

export class Sound {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.loops = {};
  }

  start() {
    if (this.ctx) return this.ctx.resume();
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.ctx = ctx;

    this.master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3;
    comp.attack.value = 0.01;
    comp.release.value = 0.25;
    // a limiter after it, so big blasts stay full without clipping
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -2;
    lim.knee.value = 0;
    lim.ratio.value = 20;
    lim.attack.value = 0.002;
    lim.release.value = 0.12;
    this.master.connect(comp).connect(lim).connect(ctx.destination);

    this.muffle = ctx.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = 18000;
    this.muffle.Q.value = 0.4;
    this.world = ctx.createGain();
    this.world.connect(this.muffle).connect(this.master);

    this.fx = ctx.createGain();
    this.amb = ctx.createGain();
    this.fx.connect(this.world);
    this.amb.connect(this.world);

    // A street between concrete walls: hard early slaps off the facing
    // buildings (different on each side), then a tail that darkens as it
    // dies away.
    this.verb = ctx.createConvolver();
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * 2.4);
    const ir = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const k = i / len;
        const n = Math.random() * 2 - 1;
        const cut = 0.55 - 0.45 * k; // one-pole lowpass closing over the tail
        lp += cut * (n - lp);
        d[i] = lp * Math.pow(1 - k, 3.2) * (i < 600 ? i / 600 : 1) * 0.8;
      }
      const slaps = ch ? [0.043, 0.071, 0.118, 0.19] : [0.052, 0.088, 0.131, 0.21];
      slaps.forEach((tt, j) => {
        const at = Math.floor(tt * sr);
        for (let i = 0; i < 90; i++) d[at + i] += (Math.random() * 2 - 1) * 0.55 * Math.pow(0.72, j) * (1 - i / 90);
      });
    }
    this.verb.buffer = ir;
    this.verbIn = ctx.createGain();
    this.verbIn.gain.value = 0.35;
    this.verbIn.connect(this.verb).connect(this.world);
    this.fx.connect(this.verbIn);

    this.music = ctx.createGain();
    this.music.connect(this.master);
    const mverb = ctx.createGain();
    mverb.gain.value = 0.5;
    this.music.connect(mverb).connect(this.verb);

    // Tinnitus, for after the blasts and the news.
    this.ring = ctx.createOscillator();
    this.ring.frequency.value = 4100;
    this.ringGain = ctx.createGain();
    this.ringGain.gain.value = 0;
    this.ring.connect(this.ringGain).connect(this.master);
    this.ring.start();

    const nb = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
    // brown noise for rumbles
    const bb = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const bd = bb.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bd.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      bd[i] = last * 3.5;
    }
    this.brownBuf = bb;

    this.buildBeds();
    this.applyVolumes();
    this.score?.start();
    this.settings.onChange(() => this.applyVolumes());
    return Promise.resolve();
  }

  get t() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  applyVolumes() {
    if (!this.ctx) return;
    const s = this.settings;
    this.master.gain.setTargetAtTime(s.get('master'), this.t, 0.05);
    this.music.gain.setTargetAtTime(s.get('music') * 0.6, this.t, 0.05);
    this.fx.gain.setTargetAtTime(s.get('effects'), this.t, 0.05);
    this.amb.gain.setTargetAtTime(s.get('effects') * 0.9, this.t, 0.05);
  }

  suspend() {
    this.ctx?.suspend();
  }

  resume() {
    this.ctx?.resume();
  }

  // ---------------------------------------------------------------- beds --

  noiseSrc(buf = this.noiseBuf) {
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    s.start(0, Math.random() * 3);
    return s;
  }

  buildBeds() {
    const ctx = this.ctx;
    // source → filter → mod (anything that wobbles, around 1) → level g.
    // Modulators only ever touch `mod`, never the level, so a bed at level 0
    // is truly silent. (A modulator wired into the level gain adds to it and
    // leaks: that was the pulsing "helicopter" under everything.)
    const bed = (src, type, freq, q) => {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const mod = ctx.createGain();
      mod.gain.value = 1;
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(f).connect(mod).connect(g).connect(this.amb);
      return { g, f, mod };
    };
    this.beds = {
      wind: bed(this.noiseSrc(), 'bandpass', 500, 0.5),
      air: bed(this.noiseSrc(this.brownBuf), 'lowpass', 180, 0.5),
      traffic: bed(this.noiseSrc(this.brownBuf), 'lowpass', 420, 0.7),
      crowd: bed(this.noiseSrc(), 'bandpass', 700, 1.4),
    };
    // Gusts through broken windows.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lg = ctx.createGain();
    lg.gain.value = 260;
    lfo.connect(lg).connect(this.beds.wind.f.frequency);
    lfo.start();
    // Gusts: the wind swells and falls on a slow, uneven cycle, and on the
    // strong ones a thin whistle comes through the broken windows.
    const gust = ctx.createOscillator();
    gust.frequency.value = 0.11;
    const gust2 = ctx.createOscillator();
    gust2.frequency.value = 0.043;
    const gg = ctx.createGain();
    gg.gain.value = 0.35;
    gust.connect(gg);
    gust2.connect(gg);
    gg.connect(this.beds.wind.mod.gain);
    gust.start();
    gust2.start();
    const whistle = ctx.createBiquadFilter();
    whistle.type = 'bandpass';
    whistle.frequency.value = 1750;
    whistle.Q.value = 14;
    const wg = ctx.createGain();
    wg.gain.value = 0;
    const wlfo = ctx.createGain();
    wlfo.gain.value = 0.22;
    const rect = ctx.createWaveShaper(); // only the peaks of the gusts
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) curve[i] = Math.max(0, (i / 255) * 2 - 1.3) * 3;
    rect.curve = curve;
    gust.connect(rect).connect(wlfo).connect(wg.gain);
    this.noiseSrc().connect(whistle).connect(wg).connect(this.beds.wind.mod);
    // Murmuring voices: syllable-rate amplitude flutter.
    const syl = ctx.createOscillator();
    syl.frequency.value = 3.3;
    const sg = ctx.createGain();
    sg.gain.value = 0.4;
    syl.connect(sg).connect(this.beds.crowd.mod.gain);
    syl.start();

    // A generator in a basement: a steady low hum through walls, sagging
    // slowly under load. (No fast modulation: that reads as rotor blades.)
    const gen = ctx.createGain();
    gen.gain.value = 0;
    const gf = ctx.createBiquadFilter();
    gf.type = 'lowpass';
    gf.frequency.value = 180;
    gf.Q.value = 0.3;
    const gv = ctx.createGain();
    gv.gain.value = 1;
    gv.connect(gf).connect(gen).connect(this.amb);
    for (const [f, type, v] of [[50, 'triangle', 0.14], [100, 'sine', 0.06], [150, 'sine', 0.025]]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = v;
      o.connect(og).connect(gv);
      o.start();
    }
    for (const [rate, depth] of [[0.23, 0.12], [0.071, 0.1]]) {
      const sag = ctx.createOscillator();
      sag.frequency.value = rate;
      const sg2 = ctx.createGain();
      sg2.gain.value = depth;
      sag.connect(sg2).connect(gv.gain);
      sag.start();
    }
    this.beds.generator = { g: gen };
    this.buildZoneBeds();
  }

  // ------------------------------------------------------- place ambience --

  // Beds that belong to a place rather than the act: a radio through a
  // window, far children, a chorus of generators, pigeons, wind whistling in
  // broken glass, a drip. All built once; nothing is created per frame.
  buildZoneBeds() {
    const ctx = this.ctx;
    // the act's own beds get a multiplier stage after their level
    this.zmul = {};
    for (const [k, b] of Object.entries(this.beds)) {
      const zm = ctx.createGain();
      zm.gain.value = 1;
      b.g.disconnect();
      b.g.connect(zm).connect(this.amb);
      this.zmul[k] = zm;
    }
    const pan = (v, dest) => {
      const p = ctx.createStereoPanner();
      p.pan.value = v;
      p.connect(dest);
      return p;
    };
    const level = () => {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(this.amb);
      return g;
    };
    const Z = (this.zb = {});

    // radio: a saw "voice" wandering through a Bayati-ish scale, band-limited
    // and muffled by a wall, over a hush of station noise
    {
      const g = level();
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2300;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 380;
      lp.connect(hp).connect(pan(-0.45, g));
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 330;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1250;
      bp.Q.value = 0.9;
      const gate = ctx.createGain();
      gate.gain.value = 0;
      osc.connect(bp).connect(gate).connect(lp);
      osc.start();
      const hiss = ctx.createBiquadFilter();
      hiss.type = 'bandpass';
      hiss.frequency.value = 2100;
      hiss.Q.value = 0.7;
      const hg = ctx.createGain();
      hg.gain.value = 0.22;
      this.noiseSrc().connect(hiss).connect(hg).connect(lp);
      Z.radio = { g, osc, gate, next: 0, i: 3 };
    }

    // children: three small voices (formant-filtered saws) that shout and
    // laugh in short bursts, far off
    {
      const g = level();
      Z.children = { g, voices: [] };
      for (const [p, f1] of [[-0.6, 1050], [0.5, 1250], [0.05, 900]]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = 700;
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = f1;
        f.Q.value = 4;
        const f2 = ctx.createBiquadFilter();
        f2.type = 'lowpass';
        f2.frequency.value = 3200;
        const gate = ctx.createGain();
        gate.gain.value = 0;
        o.connect(f).connect(f2).connect(gate).connect(pan(p, g));
        o.start();
        Z.children.voices.push({ o, gate, busy: 0 });
      }
    }

    // generators: a chorus a few hertz apart, beating slowly
    {
      const g = level();
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 260;
      lp.connect(g);
      for (const [f, p, v] of [[47.6, -0.7, 0.1], [50.3, 0.15, 0.12], [52.9, 0.8, 0.08], [99.2, -0.3, 0.03], [101.4, 0.5, 0.03]]) {
        const o = ctx.createOscillator();
        o.type = f < 80 ? 'triangle' : 'sawtooth';
        o.frequency.value = f;
        const og = ctx.createGain();
        og.gain.value = v;
        o.connect(og).connect(pan(p, lp));
        // each one sags a little, on its own slow cycle
        const sag = ctx.createOscillator();
        sag.frequency.value = 0.05 + Math.random() * 0.12;
        const sg = ctx.createGain();
        sg.gain.value = f * 0.012;
        sag.connect(sg).connect(o.frequency);
        o.start();
        sag.start();
      }
      Z.generator = { g };
    }

    // pigeons: soft sine coos with a falling bend
    {
      const g = level();
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 900;
      lp.connect(g);
      Z.pigeons = { g, voices: [], next: 0 };
      for (const p of [-0.5, 0.45]) {
        const o = ctx.createOscillator();
        o.frequency.value = 380;
        const h = ctx.createOscillator();
        h.type = 'triangle';
        h.frequency.value = 760;
        const hg = ctx.createGain();
        hg.gain.value = 0.25;
        const gate = ctx.createGain();
        gate.gain.value = 0;
        o.connect(gate);
        h.connect(hg).connect(gate);
        gate.connect(pan(p, lp));
        o.start();
        h.start();
        Z.pigeons.voices.push({ o, h, gate });
      }
    }

    // wind in broken glass: three very narrow resonances, each leaning and
    // fading on its own slow cycle
    {
      const g = level();
      Z.windGlass = { g };
      for (const [f, q, rate, p] of [[1180, 28, 0.09, -0.4], [1820, 34, 0.063, 0.35], [820, 22, 0.121, 0.0]]) {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = f;
        bp.Q.value = q;
        const mod = ctx.createGain();
        mod.gain.value = 0.55;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = rate;
        const lg = ctx.createGain();
        lg.gain.value = 0.45;
        lfo.connect(lg).connect(mod.gain);
        const lf = ctx.createGain();
        lf.gain.value = f * 0.05;
        lfo.connect(lf).connect(bp.frequency);
        const amp = ctx.createGain();
        amp.gain.value = 9;
        this.noiseSrc().connect(bp).connect(amp).connect(mod).connect(pan(p, g));
        lfo.start();
      }
    }

    Z.drip = { g: level() };
    this.zlvl = {};
    this.zmix = {};
    this.zapplied = 0;
    this.zoneTimer = setInterval(() => this.zoneTick(), 250);
  }

  // Called by an act every frame: `table` is ZONES.act1 etc. (or its name),
  // `x` the player's x. Cheap: it blends a dozen numbers and only touches
  // the audio params at ~8 Hz, and only when something moved.
  zone(table, x) {
    if (!this.ctx || !this.zb) return;
    if (typeof table === 'string') table = ZONES[table];
    const now = this.t;
    if (now - this.zapplied < 0.12) return;
    this.zapplied = now;
    const m = blendZones(table, x, 200, this.zmix);
    const tc = 0.7; // ≈2 s to settle
    const scale = { radio: 0.11, children: 0.25, generator: 0.3, pigeons: 0.25, windGlass: 0.06, drip: 1 };
    for (const k of ZONE_LEVELS) {
      const v = m[k];
      if (Math.abs(v - (this.zlvl[k] ?? -1)) < 0.004) continue;
      this.zlvl[k] = v;
      this.zb[k].g.gain.setTargetAtTime(v * scale[k], now, tc);
    }
    for (const k of ZONE_MULS) {
      const v = m[k];
      if (Math.abs(v - (this.zlvl[k] ?? -1)) < 0.004) continue;
      this.zlvl[k] = v;
      this.zmul[k.slice(1).toLowerCase()]?.gain.setTargetAtTime(v, now, tc);
    }
  }

  // Schedules the small events inside the zone beds (notes, shouts, coos,
  // drips). Only runs for beds that are audible.
  zoneTick() {
    if (!this.ctx || this.ctx.state !== 'running' || !this.zb) return;
    const L = this.zlvl;
    const now = this.t;
    const ahead = now + 0.35;
    const r = (a, b) => a + Math.random() * (b - a);
    const B = BAYATI;
    const Z = this.zb;
    // radio: notes of a tune that never resolves
    if (L.radio > 0.01) {
      const R = Z.radio;
      const scale = [B.D4, B.Ed4, B.F4, B.G4, B.A3 * 2, B.Bb3 * 2, B.C4 * 2, B.D4 * 2];
      if (R.next < now) R.next = now + 0.05;
      while (R.next < ahead) {
        const t0 = R.next;
        R.i = Math.max(0, Math.min(scale.length - 1, R.i + (Math.random() < 0.5 ? -1 : 1) * (Math.random() < 0.25 ? 2 : 1)));
        const dur = r(0.22, 0.8);
        if (Math.random() < 0.15) {
          R.gate.gain.setTargetAtTime(0.0, t0, 0.04); // a breath between phrases
          R.next += r(0.2, 0.7);
          continue;
        }
        R.osc.frequency.setTargetAtTime(scale[R.i], t0, 0.03);
        R.gate.gain.setTargetAtTime(0.5, t0, 0.02);
        R.gate.gain.setTargetAtTime(0.18, t0 + dur * 0.7, 0.05);
        R.next += dur;
      }
    }
    // children: shouts that start apart
    if (L.children > 0.01) {
      for (const v of Z.children.voices) {
        if (v.busy > now || Math.random() > 0.2 + L.children * 0.4) continue;
        const dur = r(0.15, 0.5);
        const f = r(520, 900);
        v.o.frequency.cancelScheduledValues(now);
        v.o.frequency.setValueAtTime(f, now);
        v.o.frequency.linearRampToValueAtTime(f * r(0.8, 1.35), now + dur);
        v.gate.gain.cancelScheduledValues(now);
        v.gate.gain.setValueAtTime(0.0001, now);
        v.gate.gain.linearRampToValueAtTime(r(0.3, 0.6), now + 0.03);
        v.gate.gain.linearRampToValueAtTime(0.0001, now + dur);
        v.busy = now + dur + r(0.5, 2.5);
      }
    }
    // pigeons: "ru-kuu-kooo"
    if (L.pigeons > 0.01 && Z.pigeons.next < now && Math.random() < 0.3 + L.pigeons * 0.3) {
      const v = Z.pigeons.voices[Math.random() < 0.5 ? 0 : 1];
      const base = r(330, 440);
      let t0 = now + 0.02;
      for (const [d, k, a] of [[0.1, 1, 0.5], [0.1, 1.08, 0.6], [0.4, 0.92, 0.8]]) {
        v.o.frequency.setValueAtTime(base * k, t0);
        v.o.frequency.linearRampToValueAtTime(base * k * 0.88, t0 + d);
        v.h.frequency.setValueAtTime(base * k * 2, t0);
        v.h.frequency.linearRampToValueAtTime(base * k * 1.76, t0 + d);
        v.gate.gain.setValueAtTime(0.0001, t0);
        v.gate.gain.linearRampToValueAtTime(a, t0 + d * 0.3);
        v.gate.gain.linearRampToValueAtTime(0.0001, t0 + d);
        t0 += d + 0.04;
      }
      Z.pigeons.next = t0 + r(1.5, 5);
    }
    // drips
    if (L.drip > 0.01 && Math.random() < 0.08 + L.drip * 0.45) this.drip(L.drip);
  }

  // One drop of water falling into a puddle somewhere in the dark.
  drip(level = 0.4, pan = (Math.random() * 2 - 1) * 0.7) {
    if (!this.ctx) return;
    const f = 900 + Math.random() * 900;
    const v = 0.04 + level * 0.07;
    const w = this.t + 0.01;
    this.tone(f, 0.07, { when: w, vol: v, to: f * 1.5, dest: this.fx, pan });
    this.tone(f * 0.5, 0.05, { when: w, vol: v * 0.3, dest: this.fx, pan });
    this.tone(f * 1.02, 0.07, { when: w + 0.19, vol: v * 0.3, to: f * 1.5, dest: this.fx, pan });
  }

  // Murmured, never intelligible: a few syllables of a low voice, as workers
  // chat at a distance. x is the speaker's world x (panned by it). Returns
  // the duration.
  murmur(x, { vol = 0.18, pitch = 115 + Math.random() * 40, syllables = 3 + Math.floor(Math.random() * 4) } = {}) {
    if (!this.ctx) return 0;
    const ctx = this.ctx;
    const pan = x == null ? 0 : this.panFor(x);
    const out = ctx.createGain();
    out.gain.value = vol;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    out.connect(lp).connect(this.out(this.fx, pan));
    // vowels as [F1, F2]
    const V = [[700, 1100], [500, 1500], [330, 2200], [450, 800], [600, 1700]];
    const src = ctx.createOscillator();
    src.type = 'sawtooth';
    const f1 = ctx.createBiquadFilter();
    const f2 = ctx.createBiquadFilter();
    f1.type = f2.type = 'bandpass';
    f1.Q.value = 6;
    f2.Q.value = 8;
    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    g2.gain.value = 0.5;
    const gate = ctx.createGain();
    gate.gain.value = 0;
    src.connect(f1).connect(g1).connect(gate);
    src.connect(f2).connect(g2).connect(gate);
    gate.connect(out);
    let t = this.t + 0.05;
    const start = t;
    let p = pitch;
    for (let i = 0; i < syllables; i++) {
      const [a, b] = V[Math.floor(Math.random() * V.length)];
      const d = 0.09 + Math.random() * 0.1;
      f1.frequency.setValueAtTime(a, t);
      f2.frequency.setValueAtTime(b, t);
      p *= 0.93 + Math.random() * 0.16;
      src.frequency.setValueAtTime(p, t);
      src.frequency.linearRampToValueAtTime(p * 0.95, t + d);
      gate.gain.setValueAtTime(0.0001, t);
      gate.gain.linearRampToValueAtTime(0.8 - i * 0.04, t + 0.025);
      gate.gain.linearRampToValueAtTime(0.0001, t + d);
      t += d + 0.03 + (Math.random() < 0.25 ? 0.15 : 0);
    }
    src.start(start);
    src.stop(t + 0.05);
    return t - start;
  }

  // Distant life: now and then, something far off in the town. level 0…1
  // sets how often; the game's lifeGate says when it's allowed (the street,
  // not paused, not in a memory).
  life(level) {
    this.lifeLevel = level;
    if (this.lifeTimer || !this.ctx) return;
    this.lifeTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || !(this.lifeLevel > 0)) return;
      if (this.lifeGate && !this.lifeGate()) return;
      if (Math.random() > this.lifeLevel * 0.16) return;
      const pick = LIFE[Math.floor(Math.random() * LIFE.length)];
      this[pick]((Math.random() * 2 - 1) * 0.85);
    }, 1000);
  }

  dogFar(pan) {
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const w = this.t + i * (0.32 + Math.random() * 0.15);
      this.noise({ when: w, dur: 0.14, freq: 700 + Math.random() * 120, q: 3, vol: 0.05, dest: this.amb, pan, sweep: 520 });
      this.tone(420 + Math.random() * 60, 0.12, { when: w, type: 'sawtooth', vol: 0.006, to: 300, dest: this.amb, pan });
    }
  }

  childrenFar(pan) {
    // voices too far to make out: syllables of filtered breath
    let w = this.t;
    const n = 6 + Math.floor(Math.random() * 8);
    for (let i = 0; i < n; i++) {
      const f = 1100 + Math.random() * 900;
      this.noise({ when: w, dur: 0.08 + Math.random() * 0.12, freq: f, q: 5, vol: 0.012 + Math.random() * 0.01, dest: this.amb, pan, sweep: f * (0.8 + Math.random() * 0.4) });
      w += 0.1 + Math.random() * 0.18;
    }
  }

  tinCreak(pan) {
    this.tone(170 + Math.random() * 40, 0.9, { type: 'sawtooth', vol: 0.006, to: 240, attack: 0.2, dest: this.amb, pan });
    this.noise({ dur: 0.9, freq: 2400, q: 6, vol: 0.012, attack: 0.3, dest: this.amb, pan, sweep: 2900 });
  }

  rubbleSettle(pan) {
    this.noise({ dur: 0.6, freq: 260, type: 'lowpass', vol: 0.05, attack: 0.05, buf: this.brownBuf, dest: this.amb, pan });
    for (let i = 0; i < 5; i++) this.noise({ when: this.t + 0.1 + Math.random() * 0.8, dur: 0.04, freq: 1500 + Math.random() * 2000, q: 3, vol: 0.025, dest: this.amb, pan });
  }

  doorFar(pan) {
    this.noise({ dur: 0.25, freq: 420, type: 'lowpass', vol: 0.07, dest: this.amb, pan });
    this.tone(95, 0.2, { vol: 0.05, to: 60, dest: this.amb, pan });
  }

  motorbikeFar(pan) {
    // a two-stroke somewhere across town, passing: its pitch rises and falls
    const ctx = this.ctx;
    const w = this.t;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(62, w);
    o.frequency.linearRampToValueAtTime(96, w + 2.2);
    o.frequency.linearRampToValueAtTime(70, w + 4.5);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 520;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, w);
    g.gain.exponentialRampToValueAtTime(0.018, w + 2);
    g.gain.exponentialRampToValueAtTime(0.0001, w + 4.6);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    o.connect(f).connect(g);
    if (p) {
      p.pan.setValueAtTime(pan, w);
      p.pan.linearRampToValueAtTime(-pan, w + 4.5);
      g.connect(p).connect(this.amb);
    } else g.connect(this.amb);
    o.start(w);
    o.stop(w + 4.7);
  }

  ambience(levels, time = 1.2) {
    if (!this.ctx) return;
    const scale = { wind: 0.3, air: 0.35, traffic: 0.5, crowd: 0.12, generator: 0.12 };
    for (const k in levels) this.beds[k]?.g.gain.setTargetAtTime((levels[k] || 0) * scale[k], this.t, time / 3);
  }

  // Grief and shock close the world in: 0 = clear, 1 = underwater.
  setMuffle(amount, time = 1.2) {
    if (!this.ctx) return;
    const f = 18000 * Math.pow(350 / 18000, amount);
    this.muffle.frequency.setTargetAtTime(f, this.t, time / 3);
  }

  ringing(level, time = 0.3) {
    if (!this.ctx) return;
    this.ringGain.gain.setTargetAtTime(level * 0.03, this.t, time);
  }

  // ------------------------------------------------------------- one-shots --

  // A stereo position for a world x, relative to where the camera looks.
  panFor(x) {
    return Math.max(-1, Math.min(1, (x - (this.listenerX ?? x)) / 900));
  }

  // Route through a panner when a position is given.
  out(dest, pan) {
    if (pan == null || !this.ctx.createStereoPanner) return dest;
    const p = this.ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(dest);
    return p;
  }

  noise({ when = this.t, dur = 0.2, freq = 800, q = 1, type = 'bandpass', vol = 0.5, attack = 0.005, buf, dest = this.fx, sweep, pan }) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = buf || this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, when);
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, when + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(vol, when + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(f).connect(g).connect(this.out(dest, pan));
    src.start(when, Math.random() * 3);
    src.stop(when + dur + 0.05);
  }

  tone(freq, dur, { when = this.t, type = 'sine', vol = 0.3, to, dest = this.fx, attack = 0.005, pan } = {}) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, when);
    if (to) o.frequency.exponentialRampToValueAtTime(to, when + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(vol, when + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g).connect(this.out(dest, pan));
    o.start(when);
    o.stop(when + dur + 0.05);
  }

  // Footsteps. Each is a heel, then the toe a few milliseconds later, both
  // coloured by what's underfoot, with a little random variation so no two
  // are alike. Crouching is softer, slower and rolled. Known surfaces: grit,
  // tile, rubble, glass, wood, water, metal, hollow; anything else is grit.
  // How fast he's going closes the heel up on the toe and brings the foot
  // down harder; a boot is heavier than a shoe, a sandal slaps after itself.
  step(surface = 'grit', vol = 0.18, { pan, crouch = false, pace = 120, shoe = 'shoe' } = {}) {
    if (!this.ctx) return;
    surface = SURFACE_ALIAS[surface] || surface;
    const r = (a, b) => a + Math.random() * (b - a);
    const run = clamp01((pace - 170) / 190);
    const [low, hard] = { boot: [0.84, 1.18], sandal: [1.12, 0.8], small: [1.4, 0.62] }[shoe] || [1, 1];
    const v = vol * r(0.75, 1.2) * hard * (1 + run * 0.45) * (pace < 70 && !crouch ? 0.72 : 1);
    const w = this.t;
    const o = { pan };
    const soft = crouch ? 0.55 : 1;
    const gap = (crouch ? r(0.075, 0.1) : r(0.04, 0.07)) * (1 - run * 0.6); // heel to toe
    const h = (f, dur, k, to) => this.tone(f * low * r(0.93, 1.08), dur, { when: w, vol: v * k * soft, to, ...o });
    const n = (when, dur, freq, q, k, extra = {}) =>
      this.noise({ when, dur, freq: freq * r(0.88, 1.15), q, vol: v * k * soft, ...extra, ...o });
    switch (surface) {
      case 'tile': // hard and bright: a tap and a click, a hint of room
        h(210, 0.05, 0.4, 120);
        n(w, 0.03, 2400, 1.4, 0.45);
        n(w + gap, 0.025, 4200, 1.2, 0.5);
        n(w + gap + 0.012, 0.05, 1500, 3, 0.12);
        break;
      case 'rubble': // loose, heavy, stones knocking
        h(90, 0.08, 0.6, 50);
        n(w, 0.06, 800, 0.7, 0.5);
        n(w + gap, 0.1, 1400, 0.6, 0.8);
        for (let i = 0, m = 1 + Math.floor(Math.random() * 3); i < m; i++)
          n(w + gap + r(0.01, 0.14), 0.03, r(2000, 4200), 4, 0.4);
        if (Math.random() < 0.3) h(55, 0.12, 0.3, 40); // a slab shifts
        break;
      case 'glass': // fine crunch: a scatter of tiny high ticks
        h(100, 0.06, 0.3, 60);
        n(w, 0.04, 1000, 0.8, 0.3);
        for (let i = 0, m = 4 + Math.floor(Math.random() * 4); i < m; i++)
          n(w + gap * r(0.2, 1.8) + i * 0.012, r(0.01, 0.03), r(4500, 8500), 6, r(0.2, 0.45));
        break;
      case 'wood': // a knock and the boards' body; sometimes a creak
        h(145, 0.09, 0.8, 78);
        n(w, 0.1, 380, 4, 0.35);
        n(w + gap, 0.05, 1800, 1, 0.3);
        if (Math.random() < 0.1) n(w + gap, 0.25, r(500, 700), 14, 0.2, { sweep: r(800, 1100), attack: 0.08 });
        break;
      case 'water': // a splash, a slosh and a drip
        n(w, 0.18, 700, 0.8, 0.55, { sweep: 1800, attack: 0.03 });
        n(w + gap, 0.12, 2400, 0.6, 0.3);
        n(w, 0.25, 260, 1.5, 0.35, { attack: 0.02 });
        this.tone(r(900, 1400), 0.07, { when: w + gap + r(0.05, 0.18), vol: v * 0.2 * soft, to: r(1600, 2200), ...o });
        break;
      case 'metal': // a clank with a short ring
        h(230, 0.06, 0.5, 140);
        n(w, 0.03, 3000, 1.5, 0.4);
        n(w + gap, 0.03, 4800, 2, 0.3);
        this.tone(r(520, 640), 0.22, { when: w, vol: v * 0.2 * soft, ...o });
        this.tone(r(1250, 1500), 0.14, { when: w, vol: v * 0.1 * soft, ...o });
        break;
      case 'hollow': // a boom under the floor
        h(120, 0.12, 0.9, 60);
        n(w, 0.14, 260, 6, 0.4);
        n(w + gap, 0.05, 900, 1, 0.3);
        break;
      default: // grit: thump, then the crunch
        h(95, 0.07, 0.55, 55);
        n(w, 0.05, 900, 0.8, 0.5);
        n(w + gap, crouch ? 0.11 : 0.07, 2800, 0.9, 0.8);
        if (Math.random() < 0.35) n(w + gap + r(0.02, 0.07), 0.015, r(4000, 6000), 3, 0.3);
    }
    if (shoe === 'sandal' && !crouch) n(w + gap + r(0.09, 0.13), 0.025, 1700, 1.6, 0.28); // the sole, back against the heel
    if (run > 0.4) n(w + gap, 0.09, 1900, 0.5, 0.25 * run); // the push off
    if (crouch) this.noise({ when: w + 0.02, dur: 0.22, freq: 2200, q: 0.5, vol: v * 0.12, attack: 0.06, ...o });
  }

  // A plastic jug taken up or set down: the knock of it, and the water after.
  jug(vol = 0.2) {
    if (!this.ctx) return;
    this.tone(148, 0.09, { vol: vol * 0.8, to: 92 });
    this.noise({ dur: 0.05, freq: 640, q: 3, vol: vol * 0.7 });
    this.noise({ when: this.t + 0.07, dur: 0.24, freq: 420, q: 1.4, vol: vol * 0.5, attack: 0.05, sweep: 700 });
    this.noise({ when: this.t + 0.24, dur: 0.2, freq: 560, q: 1.6, vol: vol * 0.28, attack: 0.05, sweep: 380 });
  }

  // A tool taken in the hand: wood, then the iron end of it.
  tool(vol = 0.16) {
    if (!this.ctx) return;
    this.tone(260, 0.05, { vol: vol * 0.7, to: 170 });
    this.noise({ dur: 0.03, freq: 1300, q: 2, vol: vol * 0.7 });
    this.tone(1480, 0.13, { when: this.t + 0.05, vol: vol * 0.16 });
    this.noise({ when: this.t + 0.05, dur: 0.03, freq: 3600, q: 3, vol: vol * 0.35 });
  }

  // A door: the latch, the hinge, and wood against its frame.
  door(vol = 0.2, { shut = false } = {}) {
    if (!this.ctx) return;
    const w = this.t;
    this.noise({ when: w, dur: 0.025, freq: 2600, q: 3, vol: vol * 0.8 });
    this.noise({ when: w + 0.05, dur: 0.02, freq: 1900, q: 3, vol: vol * 0.5 });
    if (!shut) this.noise({ when: w + 0.12, dur: 0.6, freq: 520, q: 16, vol: vol * 0.4, attack: 0.16, sweep: 760 });
    else {
      this.tone(96, 0.14, { when: w + 0.08, vol, to: 58 });
      this.noise({ when: w + 0.08, dur: 0.07, freq: 420, q: 1, vol: vol * 0.8 });
    }
  }

  // The drag of a foot coming to a stop: a short scuff, then a settle.
  scuff(surface = 'grit', vol = 0.1, { pan } = {}) {
    if (!this.ctx) return;
    surface = SURFACE_ALIAS[surface] || surface;
    const w = this.t;
    const o = { pan };
    const [f, q, dur] = {
      grit: [3000, 0.8, 0.14], rubble: [1700, 0.6, 0.17], tile: [4000, 1.2, 0.09], glass: [6500, 3, 0.12],
      wood: [1500, 1, 0.1], water: [900, 0.7, 0.2], metal: [3400, 1.5, 0.1], hollow: [800, 1, 0.1],
    }[surface] || [3000, 0.8, 0.14];
    this.noise({ when: w, dur, freq: f, q, vol: vol * 0.7, attack: 0.04, sweep: f * 0.6, ...o });
    this.tone(surface === 'wood' || surface === 'hollow' ? 130 : 90, 0.05, { when: w + dur * 0.8, vol: vol * 0.35, to: 60, ...o });
  }

  // A cat's purr: a low rumble pulsing about 25 times a second, swelling on
  // each breath in and out.
  purr(dur = 3, pan) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const w = this.t;
    const src = this.noiseSrc(this.brownBuf);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 320;
    f.Q.value = 0.7;
    const am = ctx.createGain();
    am.gain.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 25;
    const depth = ctx.createGain();
    depth.gain.value = 0.5;
    lfo.connect(depth).connect(am.gain);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, w);
    // breathing: in (higher, softer), out (lower, fuller), about 1.4 s a cycle
    for (let t = 0; t < dur; t += 1.4) {
      g.gain.linearRampToValueAtTime(0.16, w + t + 0.5);
      g.gain.linearRampToValueAtTime(0.1, w + t + 0.75);
      g.gain.linearRampToValueAtTime(0.28, w + t + 1.25);
      lfo.frequency.setValueAtTime(27, w + t);
      lfo.frequency.setValueAtTime(23, w + t + 0.7);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, w + dur + 0.4);
    src.connect(f).connect(am).connect(g).connect(this.out(this.fx, pan));
    lfo.start(w);
    lfo.stop(w + dur + 0.5);
    src.stop(w + dur + 0.5);
  }

  land(vol = 0.35) {
    this.tone(110, 0.15, { vol, to: 50 });
    this.noise({ dur: 0.2, freq: 1200, q: 0.7, vol: vol * 0.6 });
  }

  cloth() {
    this.noise({ dur: 0.35, freq: 1800, q: 0.5, vol: 0.08, attack: 0.08 });
  }

  // A page turned: a dry lift, then the leaf coming down.
  paper() {
    this.noise({ dur: 0.13, freq: 3600, q: 0.8, vol: 0.06, attack: 0.03 });
    this.noise({ when: (this.t || 0) + 0.17, dur: 0.2, freq: 2300, q: 0.6, vol: 0.05, attack: 0.05 });
  }

  pigeons() {
    for (let i = 0; i < 9; i++) this.noise({ when: this.t + i * 0.06 + Math.random() * 0.03, dur: 0.06, freq: 900 + Math.random() * 500, q: 1.5, vol: 0.12 });
  }

  // Gunfire somewhere off: a single shot or a short burst, each report
  // followed by its slap echo off the buildings. Further away is duller.
  distantShot() {
    if (!this.ctx) return;
    const dist = 0.5 + Math.random() * 0.5; // 0.5 near … 1 far
    const pan = (Math.random() * 2 - 1) * 0.8;
    const burst = Math.random() < 0.35 ? 3 + Math.floor(Math.random() * 5) : 1;
    const gap = 0.09 + Math.random() * 0.05;
    const echo = 0.3 + Math.random() * 0.6;
    const bright = 3600 - dist * 2400;
    for (let i = 0; i < burst; i++) {
      const w = this.t + i * gap * (0.85 + Math.random() * 0.3);
      const v = (0.16 - dist * 0.07) * (0.8 + Math.random() * 0.3);
      this.noise({ when: w, dur: 0.07, freq: bright, q: 0.6, vol: v, pan });
      this.noise({ when: w + 0.01, dur: 0.9, freq: 260, type: 'lowpass', vol: v * 0.7, buf: this.brownBuf, pan });
      this.noise({ when: w + echo, dur: 0.12, freq: bright * 0.6, q: 0.8, vol: v * 0.35, pan: -pan * 0.6 });
    }
  }

  slosh() {
    this.noise({ dur: 0.4, freq: 600, q: 2, vol: 0.08, attack: 0.1, sweep: 300 });
  }

  squelch() {
    this.noise({ dur: 0.12, freq: 2200, q: 0.8, vol: 0.12 });
  }

  // Walkie-talkie static under a message of the given length.
  radio(dur = 2) {
    if (!this.ctx) return;
    this.squelch();
    const n = Math.floor(dur * 5);
    for (let i = 0; i < n; i++) this.noise({ when: this.t + 0.1 + i * 0.2, dur: 0.18, freq: 1600 + Math.random() * 900, q: 3, vol: 0.05 + Math.random() * 0.05 });
    this.noise({ when: this.t + dur, dur: 0.1, freq: 2400, q: 0.8, vol: 0.1 });
  }

  // A fighter jet passing low: a thin whine arrives first, then the tearing
  // roar with a Doppler drop as it goes over, a rumble that lingers, and the
  // air itself thumping as it passes. Pans across the stereo field.
  jetPass(dur = 9, over = 0.42) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const w = this.t;
    const tO = w + dur * over; // overhead
    const out = ctx.createGain();
    out.gain.value = 1;
    let dest = this.fx;
    if (ctx.createStereoPanner) {
      const pan = ctx.createStereoPanner();
      pan.pan.setValueAtTime(-0.9, w);
      pan.pan.linearRampToValueAtTime(0, tO);
      pan.pan.linearRampToValueAtTime(0.9, w + dur);
      pan.connect(this.fx);
      dest = pan;
    }
    out.connect(dest);
    this.duck(0.9, dur);
    // turbine whine: loud on approach, gone when it has passed
    const whine = ctx.createOscillator();
    whine.type = 'sawtooth';
    whine.frequency.setValueAtTime(2300, w);
    whine.frequency.exponentialRampToValueAtTime(2700, tO - 0.2);
    whine.frequency.exponentialRampToValueAtTime(900, tO + 0.8);
    const wf = ctx.createBiquadFilter();
    wf.type = 'bandpass';
    wf.Q.value = 14;
    wf.frequency.setValueAtTime(2300, w);
    wf.frequency.exponentialRampToValueAtTime(2700, tO - 0.2);
    wf.frequency.exponentialRampToValueAtTime(900, tO + 0.8);
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.0001, w);
    wg.gain.exponentialRampToValueAtTime(0.05, tO - 0.3);
    wg.gain.exponentialRampToValueAtTime(0.0001, tO + 1.4);
    whine.connect(wf).connect(wg).connect(out);
    whine.start(w);
    whine.stop(w + dur);
    // the roar: broadband noise swept down through the pass
    const roar = this.noiseSrc();
    const rf = ctx.createBiquadFilter();
    rf.type = 'bandpass';
    rf.Q.value = 0.6;
    rf.frequency.setValueAtTime(2600, w);
    rf.frequency.exponentialRampToValueAtTime(1500, tO);
    rf.frequency.exponentialRampToValueAtTime(380, w + dur);
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.0001, w);
    rg.gain.exponentialRampToValueAtTime(0.12, tO - 1.2);
    rg.gain.exponentialRampToValueAtTime(0.75, tO + 0.15);
    rg.gain.exponentialRampToValueAtTime(0.25, tO + 2.2);
    rg.gain.exponentialRampToValueAtTime(0.0001, w + dur);
    roar.connect(rf).connect(rg).connect(out);
    roar.stop(w + dur);
    // the rumble that stays behind it
    const rum = this.noiseSrc(this.brownBuf);
    const uf = ctx.createBiquadFilter();
    uf.type = 'lowpass';
    uf.frequency.value = 140;
    const ug = ctx.createGain();
    ug.gain.setValueAtTime(0.0001, w);
    ug.gain.exponentialRampToValueAtTime(0.9, tO + 0.4);
    ug.gain.exponentialRampToValueAtTime(0.0001, w + dur);
    rum.connect(uf).connect(ug).connect(out);
    rum.stop(w + dur);
    // the thump of air as it goes over
    this.tone(48, 1.6, { when: tO, vol: 0.7, to: 28, attack: 0.05 });
  }

  // A missile strike beyond the rooftops: sharper than a barrel, shorter tail.
  strikeFar(delay = 0) {
    const w = this.t + delay;
    this.onImpact?.(1, 1.6, delay);
    const brown = this.brownBuf;
    this.duck(1, 6);
    // the crack of it, off the buildings
    this.noise({ when: w, dur: 0.3, freq: 2400, type: 'lowpass', vol: 0.8, q: 0.3 });
    this.noise({ when: w, dur: 0.16, freq: 520, q: 0.5, vol: 0.7 });
    // the blast body, and a sub-bass punch felt in the chest
    this.noise({ when: w + 0.02, dur: 3.4, freq: 150, type: 'lowpass', vol: 1.5, q: 0.6, buf: brown, attack: 0.006 });
    this.tone(64, 1.7, { when: w, vol: 1.0, to: 26, attack: 0.008 });
    this.tone(40, 3.4, { when: w + 0.04, vol: 0.95, to: 22, attack: 0.02 });
    this.tone(30, 5, { when: w + 0.12, vol: 0.6, to: 19, attack: 0.25 }); // the ground shaking
    // its echo off the far blocks, then the long rolling rumble
    this.noise({ when: w + 0.42, dur: 2.4, freq: 240, type: 'lowpass', vol: 0.7, q: 0.5, buf: brown, attack: 0.02 });
    this.tone(48, 2, { when: w + 0.42, vol: 0.45, to: 28, attack: 0.02 });
    this.noise({ when: w + 0.5, dur: 7, freq: 85, type: 'lowpass', vol: 1.1, q: 0.5, buf: brown, attack: 0.4 });
    // debris and glass coming down for a long time after
    for (let i = 0; i < 16; i++) this.noise({ when: w + 0.5 + Math.random() * 3.5, dur: 0.05 + Math.random() * 0.05, freq: 1400 + Math.random() * 2400, q: 2, vol: 0.05 + Math.random() * 0.04 });
  }

  // Music steps back for blasts and speech: amount 0…1 of the music gain.
  duck(amount = 0.6, time = 2.5) {
    this.onDuck?.(amount, time);
  }

  // A barrel bomb somewhere else: the ground feels it before the ears do.
  barrelFar(delay = 0) {
    const w = this.t + delay;
    this.duck(0.95, 5);
    this.noise({ when: w, dur: 3.5, freq: 90, type: 'lowpass', vol: 1.0, q: 0.5, attack: 0.03, buf: this.brownBuf });
    this.noise({ when: w + 0.08, dur: 2.5, freq: 400, type: 'lowpass', vol: 0.35, q: 0.4, attack: 0.1 });
    this.tone(48, 1.8, { when: w, vol: 0.5, to: 28 });
  }

  // An incoming mortar: a thin falling whistle with air in it, dropping in
  // pitch as it comes down (Doppler), louder at the end.
  mortarWhistle(dur = 1.3, pan) {
    if (!this.ctx) return;
    const w = this.t;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(1350, w);
    o.frequency.exponentialRampToValueAtTime(480, w + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, w);
    g.gain.exponentialRampToValueAtTime(0.03, w + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.11, w + dur * 0.95);
    g.gain.exponentialRampToValueAtTime(0.0001, w + dur + 0.02);
    o.connect(g).connect(this.out(this.fx, pan));
    o.start(w);
    o.stop(w + dur + 0.05);
    this.noise({ when: w, dur, freq: 1350, q: 9, vol: 0.05, attack: dur * 0.8, sweep: 500, pan });
  }

  mortarImpact(dist = 1, pan) {
    const v = 1 / Math.max(dist, 0.6);
    this.onImpact?.(Math.min(1, 0.55 * v), 0.5);
    const o = { pan };
    this.duck(0.85, 3);
    this.noise({ dur: 0.2, freq: 2600, type: 'highpass', vol: 0.45 * v, q: 0.4, ...o });
    this.noise({ dur: 2.2, freq: 170, type: 'lowpass', vol: 1.0 * v, q: 0.5, buf: this.brownBuf, attack: 0.008, ...o });
    this.tone(72, 0.7, { vol: 0.6 * v, to: 32, ...o });
    this.tone(44, 1.4, { vol: 0.35 * v, to: 24, attack: 0.02 });
    // the slap off the buildings across the street, from the other side
    this.noise({ when: this.t + 0.18, dur: 0.5, freq: 900, q: 0.6, vol: 0.18 * v, pan: pan == null ? null : -pan * 0.7 });
    // a shower of grit, then pieces coming down for a while
    this.noise({ when: this.t + 0.15, dur: 1.4, freq: 3200, q: 0.5, vol: 0.05 * v, attack: 0.2, ...o });
    for (let i = 0; i < 14; i++) this.noise({ when: this.t + 0.3 + Math.random() * 1.8, dur: 0.05, freq: 1600 + Math.random() * 2400, q: 2, vol: 0.07 * v * Math.random(), ...o });
  }

  carAlarm(dur = 9) {
    if (!this.ctx) return;
    const w = this.t;
    for (let i = 0; i < dur * 2; i++) {
      this.tone(i % 2 ? 900 : 1150, 0.45, { when: w + i * 0.5, type: 'square', vol: 0.02 * (1 - i / (dur * 2)) });
    }
  }

  // The ney: breath, a wandering pitch and slow vibrato.
  ney(freq, dur, vol = 0.22, { when = this.t, dest = this.music } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const w = when;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, w);
    g.gain.linearRampToValueAtTime(vol, w + Math.min(2.5, dur * 0.3));
    g.gain.setValueAtTime(vol, w + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, w + dur);
    g.connect(dest);
    const o = ctx.createOscillator();
    o.frequency.value = freq;
    const vib = ctx.createOscillator();
    vib.frequency.value = 4.6;
    const vg = ctx.createGain();
    vg.gain.setValueAtTime(0, w);
    vg.gain.linearRampToValueAtTime(freq * 0.008, w + dur * 0.5);
    vib.connect(vg).connect(o.frequency);
    const h = ctx.createOscillator();
    h.frequency.value = freq * 2;
    const hg = ctx.createGain();
    hg.gain.value = 0.18;
    h.connect(hg).connect(g);
    o.connect(g);
    // breath
    const b = this.noiseSrc();
    const bf = ctx.createBiquadFilter();
    bf.type = 'bandpass';
    bf.frequency.value = freq * 2;
    bf.Q.value = 3;
    const bg = ctx.createGain();
    bg.gain.value = 0.35;
    b.connect(bf).connect(bg).connect(g);
    for (const n of [o, vib, h]) {
      n.start(w);
      n.stop(w + dur);
    }
    b.stop(w + dur);
  }

  // A phrase note on the ney: a quick breathy attack, a late vibrato and a
  // soft release, so a tune can be played in time (unlike ney(), which swells).
  neyNote(freq, dur, vol = 0.1, { when = this.t, dest = this.music, bright = 1 } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const w = when;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, w);
    g.gain.linearRampToValueAtTime(vol, w + 0.09);
    g.gain.setValueAtTime(vol * 0.85, w + Math.max(0.1, dur - 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, w + dur + 0.25);
    g.connect(dest);
    const o = ctx.createOscillator();
    o.frequency.value = freq;
    const vib = ctx.createOscillator();
    vib.frequency.value = 4.8;
    const vg = ctx.createGain();
    vg.gain.setValueAtTime(0, w);
    vg.gain.linearRampToValueAtTime(freq * 0.006, w + dur * 0.8);
    vib.connect(vg).connect(o.frequency);
    const h = ctx.createOscillator();
    h.frequency.value = freq * 2;
    const hg = ctx.createGain();
    hg.gain.value = 0.16 * bright;
    h.connect(hg).connect(g);
    o.connect(g);
    const b = this.noiseSrc();
    const bf = ctx.createBiquadFilter();
    bf.type = 'bandpass';
    bf.frequency.value = freq * 2.2;
    bf.Q.value = 3;
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.5, w);
    bg.gain.linearRampToValueAtTime(0.28, w + 0.25);
    b.connect(bf).connect(bg).connect(g);
    for (const n of [o, vib, h]) {
      n.start(w);
      n.stop(w + dur + 0.3);
    }
    b.stop(w + dur + 0.3); // (already running; the envelope keeps it quiet until w)
  }

  // Karplus–Strong oud pluck, cached per pitch.
  pluck(freq, when = this.t, vol = 0.35, dest = this.music, bright = 1900) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    this.plucks ||= new Map();
    let buf = this.plucks.get(freq);
    if (!buf) {
      const sr = ctx.sampleRate;
      const len = Math.floor(sr * 2.2);
      buf = ctx.createBuffer(1, len, sr);
      const d = buf.getChannelData(0);
      const N = Math.round(sr / freq);
      for (let i = 0; i < N; i++) d[i] = Math.random() * 2 - 1;
      for (let i = N; i < len; i++) d[i] = (d[i - N] + d[i - N + 1]) * 0.4975;
      this.plucks.set(freq, buf);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = vol;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = bright;
    src.connect(tone).connect(g).connect(dest);
    src.start(when);
  }

  // A slow phrase in maqam Bayati for the flashback. Returns a stop function.
  oudPhrase() {
    const N = BAYATI;
    const seq = [
      [N.D4, 0.5], [N.Ed4, 0.5], [N.F4, 1], [N.Ed4, 0.5], [N.D4, 1.5], [N.C4, 0.5], [N.Bb3, 0.5], [N.A3, 1], [N.G3, 1],
      [N.A3, 0.5], [N.Bb3, 0.5], [N.C4, 1], [N.Bb3, 0.5], [N.A3, 0.5], [N.G3, 1], [N.Eb3 * 1.94, 0.5], [N.D4, 2],
    ];
    let t = this.t + 0.3;
    const beat = 0.62;
    for (let rep = 0; rep < 3; rep++) {
      for (const [f, b] of seq) {
        this.pluck(f, t, 0.3);
        if (b >= 1) this.pluck(f, t + beat * 0.5, 0.12); // the oud's tremolo on long notes
        t += b * beat;
      }
    }
  }

  // Cut the music bus sharply (the flashback ends).
  cutMusic() {
    if (!this.ctx) return;
    const w = this.t;
    this.music.gain.cancelScheduledValues(w);
    this.music.gain.setValueAtTime(0, w);
    this.music.gain.setTargetAtTime(this.settings.get('music') * 0.6, w + 1.5, 0.3);
  }

  birds() {
    for (let i = 0; i < 5; i++) {
      const w = this.t + i * 0.13;
      this.tone(3200 + Math.random() * 600, 0.08, { when: w, vol: 0.03, to: 4200 });
    }
  }

  horn() {
    this.tone(420, 0.35, { type: 'square', vol: 0.015 });
    this.tone(530, 0.35, { type: 'square', vol: 0.012 });
  }

  // A sniper's shot, close by: the supersonic crack arrives before the
  // report from the hill, then the round slaps into the wall ahead.
  sniperCrack() {
    if (!this.ctx) return;
    this.onImpact?.(0.35, 0.12);
    this.noise({ dur: 0.035, freq: 5200, q: 0.5, type: 'highpass', vol: 0.55 });
    this.noise({ when: this.t + 0.012, dur: 0.06, freq: 1400, q: 0.8, vol: 0.35 });
    // the chip of stone and the grit that follows it
    this.noise({ when: this.t + 0.03, dur: 0.12, freq: 900, q: 1.2, vol: 0.3 });
    for (let i = 0; i < 6; i++) this.noise({ when: this.t + 0.08 + i * 0.05 + Math.random() * 0.03, dur: 0.05, freq: 2600 + Math.random() * 1500, q: 2, vol: 0.05 });
    // the report, a beat later, rolling off the buildings
    this.noise({ when: this.t + 0.45, dur: 1.6, freq: 260, type: 'lowpass', vol: 0.22, buf: this.brownBuf });
    this.noise({ when: this.t + 0.45, dur: 0.12, freq: 1100, q: 0.7, vol: 0.1 });
    this.duck(0.5, 1.5);
  }

  // Swifts at dusk: thin screaming calls, a small party of them wheeling past.
  swifts() {
    if (!this.ctx) return;
    const n = 3 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const w = this.t + i * (0.09 + Math.random() * 0.12);
      const f = 5200 + Math.random() * 1400;
      this.tone(f, 0.16 + Math.random() * 0.1, { when: w, type: 'sawtooth', vol: 0.006, to: f * 0.82 });
      this.tone(f * 1.01, 0.14, { when: w + 0.01, vol: 0.012, to: f * 0.8 });
    }
  }

  // Someone pulls the starter cord on a generator, twice; the second catches.
  generatorStart(level = 0.5) {
    if (!this.ctx) return;
    for (const d of [0, 1.3]) {
      this.noise({ when: this.t + d, dur: 0.5, freq: 160, q: 1, vol: 0.12, attack: 0.02, sweep: 420 });
      this.tone(38, 0.5, { when: this.t + d, type: 'triangle', vol: 0.06, to: 62 });
    }
    setTimeout(() => this.ambience({ generator: level }, 2.5), 1500);
  }

  // The call to the sunset prayer from a minaret across town: a single voice,
  // long melismatic lines in Bayati, softened by distance and walls.
  adhanFar(vol = 0.1) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const out = ctx.createGain();
    out.gain.value = vol;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1300;
    const dl = ctx.createDelay(1);
    dl.delayTime.value = 0.23;
    const fb = ctx.createGain();
    fb.gain.value = 0.35;
    out.connect(lp).connect(this.amb);
    lp.connect(dl).connect(fb).connect(dl);
    dl.connect(this.amb);
    const N = BAYATI;
    // phrase: (notes, each [freq, beats])
    const phrases = [
      [[N.A3, 3], [N.Bb3, 0.6], [N.A3, 0.6], [N.G3, 0.8], [N.A3, 4]],
      [[N.A3, 1], [N.C4, 2.5], [N.Bb3, 0.6], [N.A3, 0.6], [N.G3, 0.6], [N.F3, 1], [N.G3, 3.5]],
      [[N.D4, 2.5], [N.C4, 0.7], [N.Bb3, 0.7], [N.A3, 0.7], [N.G3, 1], [N.A3, 4.5]],
    ];
    let w = this.t + 0.5;
    for (const ph of phrases) {
      for (const [f, b] of ph) {
        const d = b * 0.42;
        this.ney(f, d + 0.25, 0.9, { when: w, dest: out });
        w += d;
      }
      w += 2.2; // breath
    }
    setTimeout(() => out.disconnect(), (w - this.t + 4) * 1000);
    return w - this.t;
  }

  // The dawn call to prayer from a rooftop with no loudspeaker: one man's
  // voice, unaccompanied, carried on the wind. A sawtooth through three vowel
  // formants (an open "a", shading to "o"), with a singer's slow vibrato,
  // long melismas on D Bayati, a breath between phrases, and a slight crack
  // on the highest note. Echoes off the town. Returns its length in seconds.
  azan(vol = 0.2) {
    if (!this.ctx) return 0;
    const ctx = this.ctx;
    const N = BAYATI;
    const out = ctx.createGain();
    out.gain.value = vol;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    const dl = ctx.createDelay(1.5);
    dl.delayTime.value = 0.41;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    out.connect(lp).connect(this.amb);
    lp.connect(dl).connect(fb).connect(dl);
    dl.connect(wet).connect(this.amb);
    // the phrases: notes as [freq, beats]; "Allahu akbar" twice, rising, then the shahada's opening
    const phrases = [
      [[N.D3, 1.2], [N.F3, 0.5], [N.G3, 2.6], [N.F3, 0.5], [N.Eb3, 0.5], [N.D3, 2.4]],
      [[N.D3, 0.8], [N.G3, 0.8], [N.A3, 2.8], [N.Bb3, 0.5], [N.A3, 0.5], [N.G3, 0.6], [N.F3, 0.6], [N.G3, 2.6]],
      [[N.A3, 1], [N.C4, 1], [N.D4, 3.2, true], [N.C4, 0.6], [N.Bb3, 0.6], [N.A3, 0.7], [N.G3, 0.8], [N.A3, 3]],
      [[N.G3, 1], [N.A3, 1.2], [N.Bb3, 2], [N.A3, 0.6], [N.G3, 0.6], [N.F3, 0.8], [N.Eb3, 0.8], [N.D3, 3.4]],
    ];
    const beat = 0.48;
    let w = this.t + 0.6;
    for (const ph of phrases) {
      const src = ctx.createOscillator();
      src.type = 'sawtooth';
      const vib = ctx.createOscillator();
      vib.frequency.value = 5.2;
      const vibAmt = ctx.createGain();
      vibAmt.gain.value = 0;
      vib.connect(vibAmt).connect(src.frequency);
      // three formants, in parallel
      const env = ctx.createGain();
      env.gain.value = 0;
      for (const [f, q, g] of [[720, 6, 1], [1150, 8, 0.55], [2650, 10, 0.25]]) {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = f;
        bp.Q.value = q;
        const gg = ctx.createGain();
        gg.gain.value = g;
        src.connect(bp).connect(gg).connect(env);
      }
      env.connect(out);
      // breath noise under the voice
      const br = this.noiseSrc();
      const bf = ctx.createBiquadFilter();
      bf.type = 'bandpass';
      bf.frequency.value = 1600;
      bf.Q.value = 0.7;
      const bg = ctx.createGain();
      bg.gain.value = 0;
      br.connect(bf).connect(bg).connect(out);
      const t0 = w;
      src.frequency.setValueAtTime(ph[0][0], t0);
      env.gain.setValueAtTime(0, t0);
      env.gain.linearRampToValueAtTime(0.9, t0 + 0.35);
      bg.gain.setValueAtTime(0.0, t0);
      bg.gain.linearRampToValueAtTime(0.05, t0 + 0.3);
      for (const [f, b, crack] of ph) {
        const d = b * beat;
        // glide into each note, as a voice does
        src.frequency.setTargetAtTime(f, w, 0.05);
        // vibrato blooms on the long notes only
        vibAmt.gain.setValueAtTime(0, w);
        if (d > 0.8) vibAmt.gain.linearRampToValueAtTime(f * 0.016, w + Math.min(0.9, d * 0.6));
        if (crack) {
          // the voice breaks a little on the high note, and recovers
          const c = w + d * 0.45;
          src.frequency.setValueAtTime(f, c);
          src.frequency.linearRampToValueAtTime(f * 0.94, c + 0.07);
          src.frequency.linearRampToValueAtTime(f, c + 0.2);
          env.gain.setValueAtTime(0.9, c);
          env.gain.linearRampToValueAtTime(0.45, c + 0.06);
          env.gain.linearRampToValueAtTime(0.9, c + 0.22);
        }
        w += d;
      }
      env.gain.setValueAtTime(0.9, w - 0.4);
      env.gain.linearRampToValueAtTime(0, w + 0.25);
      bg.gain.linearRampToValueAtTime(0, w + 0.2);
      src.start(t0);
      vib.start(t0);
      src.stop(w + 0.4);
      vib.stop(w + 0.4);
      br.stop(w + 0.4);
      w += 2.4; // a breath
    }
    setTimeout(() => out.disconnect(), (w - this.t + 5) * 1000);
    return w - this.t;
  }

  // A building settling: a deep groan of stressed concrete, then grit falling.
  groan() {
    if (!this.ctx) return;
    this.tone(46, 3.2, { type: 'sawtooth', vol: 0.05, to: 38, attack: 0.8 });
    this.noise({ dur: 3.2, freq: 120, type: 'lowpass', vol: 0.25, attack: 0.9, buf: this.brownBuf });
    this.noise({ when: this.t + 1.6, dur: 2.2, freq: 3000, q: 0.6, vol: 0.05, attack: 0.3 });
    for (let i = 0; i < 5; i++) this.noise({ when: this.t + 2 + i * 0.22, dur: 0.06, freq: 1200 + Math.random() * 800, q: 1.5, vol: 0.08 });
  }

  // One dog, far off: a single bark and the ghost of it coming back off the
  // buildings. (dogFar is a run of two to four.)
  dogBarkFar(pan) {
    if (!this.ctx) return;
    const w = this.t;
    const f = 380 + Math.random() * 90;
    this.noise({ when: w, dur: 0.15, freq: 640 + Math.random() * 120, q: 3, vol: 0.05, dest: this.amb, pan, sweep: 480 });
    this.tone(f, 0.13, { when: w, type: 'sawtooth', vol: 0.007, to: f * 0.7, dest: this.amb, pan });
    this.noise({ when: w + 0.28, dur: 0.14, freq: 480, q: 2, vol: 0.012, dest: this.amb, pan: pan == null ? null : -pan * 0.6, sweep: 360 });
  }

  // A building settling at night: old timber easing in stages, a low
  // shifting underneath it, and a few small ticks as it comes to rest. Quiet.
  buildingCreak(pan) {
    if (!this.ctx) return;
    const w = this.t;
    const base = 105 + Math.random() * 45;
    const n = 3 + Math.floor(Math.random() * 3);
    let at = w;
    for (let i = 0; i < n; i++) {
      // each give of the beam: a slow, wavering slide in pitch
      const d = 0.28 + Math.random() * 0.3;
      const f = base * (1 + Math.random() * 0.35);
      this.tone(f, d, { when: at, type: 'sawtooth', vol: 0.005, to: f * (Math.random() < 0.5 ? 0.85 : 1.2), attack: d * 0.5, dest: this.amb, pan });
      this.noise({ when: at, dur: d, freq: 700 + Math.random() * 500, q: 8, vol: 0.006, attack: d * 0.5, dest: this.amb, pan, sweep: 500 + Math.random() * 600 });
      at += d * (0.7 + Math.random() * 0.5);
    }
    this.noise({ when: w, dur: at - w + 0.8, freq: 190, type: 'lowpass', vol: 0.035, attack: 0.5, buf: this.brownBuf, dest: this.amb, pan });
    for (let i = 0; i < 3; i++) this.noise({ when: at + 0.1 + Math.random() * 0.9, dur: 0.03, freq: 1100 + Math.random() * 900, q: 5, vol: 0.012, dest: this.amb, pan });
  }

  // A wedding in a hall below: darbuka in maqsum, an oud over maqam Hijaz,
  // hand-claps on the off-beats and the odd zaghrouta. Plays until stopped.
  // set(level, muffle): level 0…1 is loudness; muffle 0…1 closes the door
  // (bright and open → heard through a steel door and a floor).
  // Notes are scheduled a bar at a time, just ahead of the audio clock.
  wedding() {
    if (!this.ctx) return null;
    if (this.weddingCtl) return this.weddingCtl;
    const ctx = this.ctx;
    const bus = ctx.createGain();
    bus.gain.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 350;
    lp.Q.value = 0.5;
    bus.connect(lp).connect(this.music); // the music bus, so the music slider applies

    // D Hijaz, D3 to G4: the augmented second (Eb to F#) is what makes it
    const H = [146.83, 155.56, 185.0, 196.0, 220.0, 233.08, 261.63, 293.66, 311.13, 369.99, 392.0];
    const TONIC = 7;
    const eighth = 60 / 106 / 2;
    // maqsum over eight eighths: doum, tak, tak, doum, doum, tak
    const pattern = ['D', 0, 'T', 't', 'D', 0, 'T', 0];

    const doum = (w, v) => {
      this.tone(150, 0.2, { when: w, vol: 0.34 * v, to: 78, dest: bus });
      this.noise({ when: w, dur: 0.04, freq: 400, q: 0.8, vol: 0.06 * v, dest: bus });
    };
    const tak = (w, v) => {
      this.noise({ when: w, dur: 0.05, freq: 3200 + Math.random() * 500, q: 2.5, vol: 0.16 * v, dest: bus });
      this.tone(980, 0.04, { when: w, vol: 0.04 * v, to: 760, dest: bus });
    };
    const clap = (w, v) => {
      // several people, none quite together
      const people = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < people; i++) {
        this.noise({ when: w + Math.random() * 0.03, dur: 0.04 + Math.random() * 0.04, freq: 1500 + Math.random() * 1400, q: 1.2, vol: (0.04 + Math.random() * 0.03) * v, dest: bus, pan: (Math.random() * 2 - 1) * 0.5 });
      }
    };
    const zaghrouta = (w) => {
      // a high voice trilling on one vowel, climbing a little, then falling away
      const dur = 1 + Math.random() * 0.5;
      const f = 880 + Math.random() * 120;
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, w);
      o.frequency.linearRampToValueAtTime(f * 1.3, w + dur * 0.4);
      o.frequency.linearRampToValueAtTime(f * 1.1, w + dur);
      const trill = ctx.createOscillator();
      trill.frequency.value = 7 + Math.random() * 1.5;
      const td = ctx.createGain();
      td.gain.value = f * 0.07;
      trill.connect(td).connect(o.frequency);
      const vowel = ctx.createBiquadFilter();
      vowel.type = 'bandpass';
      vowel.frequency.value = 1500;
      vowel.Q.value = 2.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, w);
      g.gain.linearRampToValueAtTime(0.05, w + 0.18);
      g.gain.setValueAtTime(0.05, w + dur * 0.7);
      g.gain.exponentialRampToValueAtTime(0.0001, w + dur);
      o.connect(vowel).connect(g).connect(this.out(bus, (Math.random() * 2 - 1) * 0.5));
      for (const n of [o, trill]) {
        n.start(w);
        n.stop(w + dur + 0.05);
      }
    };

    let bar = 0;
    let idx = TONIC;
    let next = this.t + 0.1;
    let sinceZ = 4; // bars since the last zaghrouta
    const schedule = () => {
      if (ctx.state !== 'running') return;
      next = Math.max(next, this.t + 0.05);
      while (next < this.t + 1.2) {
        const last = bar % 4 === 3; // every fourth bar closes on the fill and the tonic
        const fill = last && Math.random() < 0.5;
        for (let s = 0; s < 8; s++) {
          const w = next + s * eighth + (Math.random() - 0.5) * 0.014;
          const k = pattern[s];
          if (fill && s >= 6) continue;
          if (k === 'D') doum(w, 0.9 + Math.random() * 0.2);
          else if (k === 'T') tak(w, 0.85 + Math.random() * 0.3);
          else if (k === 't') tak(w, 0.45);
          else if (Math.random() < 0.25) tak(w, 0.25); // ghost note
          if (s === 2 || s === 6) clap(w + 0.006, 0.9 + Math.random() * 0.2);
          // the oud: lands on the strong steps, ornaments between
          const strong = s === 0 || s === 2 || s === 3 || s === 4 || s === 6;
          if (strong ? Math.random() < 0.72 : Math.random() < 0.22) {
            idx += Math.floor(Math.random() * 5) - 2 + (idx > 9 ? -1 : idx < 3 ? 1 : 0);
            idx = Math.max(0, Math.min(H.length - 1, idx));
            if (last && s === 6) idx = TONIC;
            const f = H[idx];
            this.pluck(f, w, 0.1 + Math.random() * 0.05, bus, 2200);
            if (s === 0 && Math.random() < 0.5) this.pluck(H[0], w, 0.07, bus, 900); // a low D under it
          }
        }
        if (fill) {
          // a roll of sixteenths up to the next bar
          for (let j = 0; j < 4; j++) {
            const w = next + 6 * eighth + j * eighth * 0.5;
            if (j % 2) tak(w, 0.7 + Math.random() * 0.3);
            else doum(w, 0.6);
          }
        }
        sinceZ++;
        if (sinceZ > 5 && Math.random() < 0.18) {
          zaghrouta(next + eighth * (1 + Math.random() * 3));
          sinceZ = 0;
        }
        next += 8 * eighth;
        bar++;
      }
    };
    schedule();
    const timer = setInterval(schedule, 400);

    const ctl = {
      set: (level = 0, muffle = 0) => {
        const w = this.t;
        const l = Math.max(0, Math.min(1, level));
        const m = Math.max(0, Math.min(1, muffle));
        bus.gain.cancelScheduledValues(w);
        bus.gain.setTargetAtTime(l * 0.9, w, 0.1);
        lp.frequency.cancelScheduledValues(w);
        lp.frequency.setTargetAtTime(6000 * Math.pow(350 / 6000, m), w, 0.1);
      },
      stop: () => {
        if (this.weddingCtl !== ctl) return;
        this.weddingCtl = null;
        clearInterval(timer);
        const w = this.t;
        bus.gain.cancelScheduledValues(w);
        bus.gain.setTargetAtTime(0, w, 0.25); // about a second to nothing
        // notes already queued are silent by now; let them finish, then unhook
        setTimeout(() => {
          bus.disconnect();
          lp.disconnect();
        }, 5000);
      },
    };
    this.weddingCtl = ctl;
    return ctl;
  }

  // A soft, woody tick.
  click() {
    this.noise({ dur: 0.025, freq: 2200, q: 3, vol: 0.12 });
    this.tone(620, 0.04, { vol: 0.04, to: 420 });
  }

  // A soft two-note cue when a choice appears.
  sting() {
    this.pluck(BAYATI.D3 * 2, this.t, 0.13, this.music, 1500);
    this.pluck(BAYATI.A3, this.t + 0.12, 0.1, this.music, 1400);
  }

  crank() {
    this.noise({ dur: 0.06, freq: 2600, q: 6, vol: 0.05 });
  }
}
