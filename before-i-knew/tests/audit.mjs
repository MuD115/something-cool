// How people move and stand, all the way through: node tests/audit.mjs [--only <name>]
import { launch, pool, ROOT } from './harness.mjs';
import path from 'node:path';

const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : '';
const RUNS = [
  ['act1', 'start', ['walk'], [0, 0, 0], 430], ['act1b', 'start', ['hour'], [1, 1, 1], 330], ['act1c', 'start', ['news'], [2], 130],
  ['act2r', 'startAct2', ['south'], [0], 330], ['act2w', 'startWitness', ['quarterW'], [0], 330], ['act2wP', 'startWitness', ['wallW'], [1], 160], ['act2g', 'startGrief', ['kerbG'], [0], 330],
  ['act3r', 'startAct3', ['cloth'], [0], 260], ['act3b', 'startAct3', ['back'], [], 260], ['act3w', 'startWalk', ['moon'], [], 160], ['act3v', 'startSmall', ['classroom'], [], 330],
  ['act4', 'startDawn', ['roof4'], [], 160], ['e1', 'startDawn', ['e1'], [], 90], ['e2', 'startDawn', ['e2'], [], 190], ['e3', 'startDawn', ['e3'], [], 100], ['e4', 'startDawn', ['e4'], [], 130], ['e5', 'startDawn', ['e5'], [], 60],
];
const t = await launch();
const all = [];
await pool(
  RUNS.filter((r) => r[0].includes(only)).map(([name, fn, a, picks, secs]) => async () => {
    const { page, errors, ctx } = await t.open();
    await page.addScriptTag({ path: path.join(ROOT, 'tests/bot.js') });
    await page.addScriptTag({ path: path.join(ROOT, 'tests/audit.js') });
    await page.evaluate(async ([fn, a, picks]) => {
      window.game[fn](...a);
      await new Promise((r) => setTimeout(r, 300));
      window.audit.begin();
      window.bot.begin({ picks });
    }, [fn, a, picks]);
    for (let s = 0; s < secs; s += 20) if ((await page.evaluate(() => window.bot.run(20))).ended) break;
    all.push(...(await page.evaluate(() => window.audit.report())).map((e) => ({ run: name, ...e })));
    if (errors.length) console.log(name, errors);
    await ctx.close();
  }),
  3,
);
await t.close();
for (const e of all.filter((e) => e.n >= 3 || e.kind === 'jump' || e.kind === 'dithers').sort((a, b) => a.kind.localeCompare(b.kind) || a.run.localeCompare(b.run))) console.log(`${e.kind.padEnd(22)} ${e.run.padEnd(7)} ${String(e.who).padEnd(16)} ${e.at.padEnd(24)} x${String(e.x).padEnd(6)} t${String(e.t).padEnd(6)} n${String(e.n).padEnd(5)} worst ${String(e.worst).padEnd(7)} ${e.extra}`);
console.log(`${all.length} notes`);
