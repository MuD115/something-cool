// Screenshots along a playthrough, HUD and all, for looking at.
//   node tests/shots.mjs <folder> [--every 12] [--phone] [--ar] [--only <name>]
import { launch, pool, ROOT } from './harness.mjs';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const val = (f, d) => (args.includes(f) ? args[args.indexOf(f) + 1] : d);
const out = path.resolve(args[0]);
const every = +val('--every', 12);
const phone = args.includes('--phone');
const settings = { version: 2, quality: 'high', ...(args.includes('--ar') ? { lang: 'ar', subtitles: 'ar' } : {}) };
fs.mkdirSync(out, { recursive: true });

// name, start, arguments, seconds, choices
const RUNS = [
  ['a1walk', 'start', ['walk'], 150], ['a1hour', 'start', ['hour'], 110], ['a1school', 'start', ['school'], 150], ['a1news', 'start', ['news'], 100],
  ['a2south', 'startAct2', ['south'], 160], ['a2front', 'startAct2', ['front'], 190], ['a2wit', 'startWitness', ['quarterW'], 170, [0]], ['a2witP', 'startWitness', ['wallW'], 130, [1]],
  ['a2grief', 'startGrief', ['kerbG'], 150], ['a2griefC', 'startGrief', ['choiceG'], 130, [0]],
  ['a3cloth', 'startAct3', ['cloth'], 80], ['a3table', 'startAct3', ['cloth', 'table'], 130, [0]], ['a3build', 'startAct3', ['back'], 120], ['a3desc', 'startAct3', ['back', 'descent'], 100],
  ['a3night', 'startWalk', ['moon'], 130], ['a3garden', 'startWalk', ['garden'], 60], ['a3vis', 'startSmall', ['classroom'], 150], ['a3eid', 'startSmall', ['eid'], 150], ['a3roof', 'startSmall', ['roof'], 100],
  ['a4roof', 'startDawn', ['roof4'], 90], ['a4street', 'startDawn', ['street'], 60], ['a4e1', 'startDawn', ['e1'], 80], ['a4e2', 'startDawn', ['e2'], 150], ['a4e3', 'startDawn', ['e3'], 70], ['a4e4', 'startDawn', ['e4'], 110], ['a4e5', 'startDawn', ['e5'], 110],
];
const only = val('--only', '');
const t = await launch();
await pool(
  RUNS.filter((r) => r[0].includes(only)).map(([name, fn, a, secs, picks = []]) => async () => {
    const { page, errors, ctx } = await t.open({ ...(phone ? { width: 844, height: 390, phone: true } : {}), storage: { 'before-i-knew:settings:v1': settings } });
    await page.addScriptTag({ path: path.join(ROOT, 'tests/bot.js') });
    await page.evaluate(async ([fn, a, picks]) => {
      window.game[fn](...a);
      await new Promise((r) => setTimeout(r, 300));
      window.bot.begin({ picks });
    }, [fn, a, picks]);
    for (let s = 0, k = 0; s < secs; s += every, k++) {
      const r = await page.evaluate((n) => window.bot.run(n), k ? every : 7);
      await page.evaluate(() => {
        const g = window.game.game;
        g.render(g.time);
      });
      const x = await page.evaluate(() => Math.round(window.game.game.player.x));
      await page.screenshot({ path: path.join(out, `${name}_${String(k).padStart(2, '0')}_${x}.png`), animations: 'disabled' });
      if (r.ended || r.stuck) break;
    }
    if (errors.length) console.log(name, errors);
    await ctx.close();
  }),
  3,
);
await t.close();
