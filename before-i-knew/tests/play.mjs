// Plays the story through, headless, and says what went wrong.
//
//   node tests/play.mjs            every Act One choice, and full runs to all five endings
//   node tests/play.mjs --smoke    each scene opened and walked for a while (about a minute)
//   node tests/play.mjs --build    the same, against the built single file
//   node tests/play.mjs --only e2  only the runs whose name contains this
import { launch, pool, ROOT } from './harness.mjs';
import path from 'node:path';
import fs from 'node:fs';

const ECHOES = new Set([...fs.readFileSync(path.join(ROOT, 'src/story/echoes.js'), 'utf8').matchAll(/'([^']+)', [\d.]+(?:, '\w+')?\],/g)].map((m) => m[1]));

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const only = args[args.indexOf('--only') + 1];
const t = await launch({ build: has('--build') });
let failed = 0;

async function start(opts) {
  const o = await t.open(opts);
  await o.page.addScriptTag({ path: path.join(ROOT, 'tests/bot.js') });
  return o;
}
async function go(page, limit) {
  // in slices, so the page's own promises (an act starting) get their turn
  for (let s = 0; s < limit; s += 20) {
    const r = await page.evaluate(() => window.bot.run(20));
    if (r.ended || r.stuck) return r;
  }
  return { slow: await page.evaluate(() => window.bot.where()) };
}
function report(name, bad, note) {
  if (bad.length) failed++;
  console.log(`${bad.length ? 'FAIL' : 'ok  '} ${name}  ${note}`);
  for (const b of bad) console.log(`       ${b}`);
}

// A run from the first step to an end card; then on into the next act.
const story = (name, picks, { acts = 9, ending = null, looks = true, skip = false, gestures = true } = {}) => ({
  name,
  run: async () => {
    const { page, errors, ctx } = await start();
    await page.evaluate(async ([picks, looks, skip, gestures]) => {
      window.game.start('walk');
      await new Promise((r) => setTimeout(r, 300));
      window.bot.begin({ picks, looks, skip, gestures });
    }, [picks, looks, skip, gestures]);
    const bad = [];
    let cards = 0;
    let got = null;
    while (cards < acts) {
      const r = await go(page, 2400);
      if (r.stuck) bad.push(`stuck: ${JSON.stringify(r.stuck)}`);
      if (r.slow) bad.push(`never ended: ${JSON.stringify(r.slow)}`);
      if (!r.ended) break;
      cards++;
      const c = await page.evaluate(async () => {
        const times = [...document.querySelectorAll('#end .timeline time')].map((e) => e.textContent);
        const e = window.game.game.state.ending;
        const next = document.getElementById('end-next');
        const kick = document.querySelector('#end .kicker-small').textContent;
        if (next) next.click();
        await new Promise((r) => setTimeout(r, 200));
        return { times, e, next: !!next, kick };
      });
      if (c.kick.startsWith('End of Act One')) {
        const m = c.times.map((x) => x.split(':').reduce((h, v) => h * 60 + +v, 0));
        if (m.some((v, i) => i && v < m[i - 1])) bad.push(`end card out of order: ${c.times.join(' ')}`);
      }
      got = c.e;
      if (!c.next) break;
    }
    const s = await page.evaluate(() => ({ cuts: window.bot.cuts, visited: window.bot.visited, helped: window.game.game.state.helped || [], met: window.game.game.state.met || [], drafts: window.game.text.log.filter((l) => l.draft).map((l) => l.line[1]) }));
    if (ending && got !== ending) bad.push(`ending ${got}, not ${ending}`);
    // (echoes.js's lines are drafts until they've been read over; no others are)
    const drafts = s.drafts.filter((l) => !ECHOES.has(l));
    if (drafts.length) bad.push(`${drafts.length} lines marked [draft] in the log: ${drafts[0]}`);
    bad.push(...errors.map((e) => `error: ${e}`), ...(skip ? [] : s.cuts.map((c) => `cut: ${c}`)));
    await ctx.close();
    report(name, bad, `${cards} card${cards === 1 ? '' : 's'}${got ? `, ending ${got}` : ''}; helped ${s.helped.length}, met ${s.met.length}; ${s.visited.length} checkpoints`);
  },
});

// Straight into a scene, and on for a while.
const scene = (fn, ...a) => ({
  name: `${fn} ${a.join(' ')}`,
  run: async () => {
    const { page, errors, ctx } = await start();
    await page.evaluate(async ([fn, a]) => {
      window.game[fn](...a);
      await new Promise((r) => setTimeout(r, 300));
      window.bot.begin();
    }, [fn, a]);
    const r = await go(page, 60);
    // and it draws
    const lum = await page.evaluate(() => {
      const g = window.game.game;
      g.render(g.time);
      const c = document.createElement('canvas');
      c.width = 80;
      c.height = 34;
      const x = c.getContext('2d');
      x.drawImage(g.R.canvas, 0, 0, 80, 34);
      const d = x.getImageData(0, 0, 80, 34).data;
      let s = 0;
      for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2];
      return s / (80 * 34 * 765);
    });
    const cuts = await page.evaluate(() => window.bot.cuts);
    await ctx.close();
    report(`${fn} ${a.join(' ')}`, [...errors.map((e) => `error: ${e}`), ...cuts.map((c) => `cut: ${c}`), ...(r.stuck ? [`stuck: ${JSON.stringify(r.stuck)}`] : [])], `light ${lum.toFixed(3)}`);
  },
});

const SMOKE = [
  scene('start', 'walk'), scene('start', 'hour'), scene('start', 'school'), scene('start', 'news'),
  scene('startAct2', 'south'), scene('startAct2', 'front'), scene('startWitness', 'quarterW'), scene('startWitness', 'wallW'),
  scene('startGrief', 'kerbG'), scene('startGrief', 'choiceG'), scene('startAct3', 'cloth'), scene('startAct3', 'cloth', 'table'),
  scene('startAct3', 'back'), scene('startAct3', 'back', 'descent'), scene('startWalk', 'moon'), scene('startWalk', 'garden'),
  scene('startSmall', 'classroom'), scene('startSmall', 'eid'), scene('startSmall', 'roof'),
  scene('startDawn', 'roof4'), scene('startDawn', 'street'), ...[1, 2, 3, 4, 5].map((n) => scene('startDawn', `e${n}`)),
];
const FULL = [
  story('e1 witness, camera', [0, 0, 1, 0], { ending: 1 }),
  story('e2 retrieval, dignity', [0, 0, 0, 0, 0], { ending: 2 }),
  story('e2 retrieval, anger', [1, 0, 0, 0, 1], { ending: 2, looks: false }),
  story('e2 retrieval, deal', [0, 1, 0, 0, 2], { ending: 2, looks: false }),
  story('e2 retrieval, building', [0, 0, 0, 1], { ending: 2 }),
  story('e3 grief, alone', [1, 1, 2, 1], { ending: 3 }),
  story('e4 grief, Um Ahmad', [0, 0, 2, 0], { ending: 4 }),
  story('e5 witness, people', [0, 1, 1, 1], { ending: 5 }),
  story('skipping every line', [0, 0, 1, 0], { ending: 1, skip: true }),
  story('leaving every gesture alone', [0, 0, 0, 0], { ending: 2, gestures: false }),
  ...[0, 1].flatMap((a) => [0, 1].flatMap((b) => [0, 1, 2].map((c) => story(`act one ${a}${b}${c}`, [a, b, c], { acts: 1 })))),
];
const jobs = (has('--smoke') ? SMOKE : FULL).filter((j) => !args.includes('--only') || j.name.includes(only));
const t0 = Date.now();
await pool(jobs.map((j) => j.run), 3);
await t.close();
console.log(`${jobs.length - failed}/${jobs.length} passed in ${Math.round((Date.now() - t0) / 1000)} s`);
process.exit(failed ? 1 : 0);
