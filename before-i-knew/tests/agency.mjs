// How much of the story is played and how much is watched:
//   node tests/agency.mjs [--only <name>] [--list]
// For each stretch: the share of time Sami can move, the share where he can't
// but there's something of the scene's own to do (a gesture, a choice), and
// the share with nothing to do. Turning his head doesn't count as doing.
// (An act's closing fade and black screens aren't counted.) --list prints every watched stretch over eight seconds, with where it is
// and the line it began on. (The bot hurries: a person is in control longer.)
import { launch, pool, ROOT } from './harness.mjs';
import path from 'node:path';

const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : '';
const list = args.includes('--list');
const RUNS = [
  ['act1', 'start', ['walk'], [0, 0, 0], 560], ['retrieval', 'startAct2', ['south'], [0], 360], ['witness', 'startWitness', ['quarterW'], [0], 360], ['witness, people', 'startWitness', ['wallW'], [1], 240],
  ['grief', 'startGrief', ['kerbG'], [0], 400], ['checkpoint', 'startAct3', ['cloth'], [0], 280, 'moon'], ['building', 'startAct3', ['back'], [], 300, 'moon'], ['night walk', 'startWalk', ['moon'], [], 240, 'classroom'],
  ['small hours', 'startSmall', ['classroom'], [], 560, 'roof4'], ['dawn', 'startDawn', ['roof4'], [], 140, 'e'], ...[1, 2, 3, 4, 5].map((n) => [`ending ${n}`, 'startDawn', [`e${n}`], [], 260]),
];
// what's scripted to be still, and stays so
const STILL = new Set(['kerbG/', 'e5/rubble']);

const t = await launch();
const rows = [];
await pool(
  RUNS.filter((r) => r[0].includes(only)).map(([name, fn, a, picks, secs, until]) => async () => {
    const { page, errors, ctx } = await t.open();
    await page.addScriptTag({ path: path.join(ROOT, 'tests/bot.js') });
    await page.evaluate(async ([fn, a, picks]) => {
      window.game[fn](...a);
      await new Promise((r) => setTimeout(r, 300));
      window.bot.begin({ picks, patience: 400 });
      const g = window.game.game;
      const m = (window.agency = { t: 0, move: 0, act: 0, none: 0, segs: [], cur: null });
      const update = g.update.bind(g);
      g.update = (dt) => {
        update(dt);
        const at = `${g.state.checkpoint}/${g.a?.mem || ''}`;
        if ((g.a?.endFade || 0) > 0 || g.fade > 0.98) return; // the end of an act, or black: not counted
        const kind = !g.locked ? 'move' : g.text.choiceOpen || g.gestures?.open ? 'act' : 'none';
        m.t += dt;
        m[kind] += dt;
        if (kind === 'none') {
          m.cur ||= { at, secs: 0, line: '' };
          m.cur.secs += dt;
          if (!m.cur.line) m.cur.line = g.text.sub.hidden ? '' : g.text.sub.querySelector('.en')?.textContent.slice(0, 46) || '';
        } else if (m.cur) {
          m.segs.push(m.cur);
          m.cur = null;
        }
      };
    }, [fn, a, picks]);
    let end = null;
    for (let s = 0; s < secs && !end; s += 10) {
      const r = await page.evaluate(() => ({ ...window.bot.run(10), cp: window.game.game.state.checkpoint }));
      if (r.ended || r.stuck || (until && s > 20 && r.cp.startsWith(until))) end = r;
    }
    const m = await page.evaluate(() => {
      const m = window.agency;
      if (m.cur) m.segs.push(m.cur);
      return m;
    });
    const segs = m.segs.filter((q) => !STILL.has(q.at));
    const long = segs.reduce((b, q) => (q.secs > (b?.secs || 0) ? q : b), null);
    rows.push({ name, m, segs: m.segs, long, errors, stuck: end?.stuck });
    await ctx.close();
  }),
  3,
);
await t.close();
rows.sort((p, q) => RUNS.findIndex((r) => r[0] === p.name) - RUNS.findIndex((r) => r[0] === q.name));
const pc = (v, m) => `${Math.round((100 * v) / m.t)}%`.padStart(4);
for (const { name, m, long, errors, stuck, segs } of rows) {
  console.log(`${name.padEnd(16)} ${(m.t / 60).toFixed(1).padStart(4)} min   moves ${pc(m.move, m)}   does ${pc(m.act, m)}   nothing ${pc(m.none, m)}   longest ${long ? `${Math.round(long.secs)} s at ${long.at}` : '-'}${stuck ? `   STUCK ${JSON.stringify(stuck)}` : ''}${errors.length ? `   ${errors}` : ''}`);
  if (list) for (const q of segs.filter((q) => q.secs > 8)) console.log(`      ${String(Math.round(q.secs)).padStart(4)} s  ${q.at.padEnd(20)} ${q.line}`);
}
