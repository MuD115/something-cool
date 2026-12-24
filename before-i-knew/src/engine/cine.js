// The few moments that are filmed: a shot is where the camera goes, how long
// it takes to get there, and whether it cuts. It only moves the camera and
// closes the frame a little; the scene goes on being a scene, its lines can
// be skipped like any others, and a hold ends early on Skip.
//
//   const film = new Film(g);
//   film.shot({ x, y, view }, { secs: 8 });              // drift there
//   film.shot({ x, y, view }, { from, secs, cut: true }); // cut, then drift
//   yield* film.hold(4);
//   film.end();

import { clamp, lerp, smooth } from './util.js';

export class Film {
  constructor(g) {
    this.g = g;
    bars(true);
  }

  // `to` (and `from`) are { x, y, view }; secs: how long the move takes.
  shot(to, { from = null, secs = 6, cut = false } = {}) {
    const g = this.g;
    const a = { ...(from || (cut ? to : g.cam)) };
    const t0 = g.time;
    g.camOverride = () => {
      const k = smooth(0, 1, clamp((g.time - t0) / secs));
      return { x: lerp(a.x, to.x, k), y: lerp(a.y, to.y, k), view: lerp(a.view, to.view, k) };
    };
    if (cut) g.snapCamera();
  }

  // Wait, or don't: Skip moves on.
  *hold(secs) {
    const g = this.g;
    const t0 = g.time;
    yield () => g.time - t0 >= secs || (g.time - t0 > 0.3 && g.input.hit('skip'));
  }

  // The frame opens; the camera goes back to following (or to `next`).
  end(next = null) {
    bars(false);
    this.g.camOverride = next;
  }
}

export function bars(on) {
  document.getElementById('stage')?.classList.toggle('cine', on);
}
