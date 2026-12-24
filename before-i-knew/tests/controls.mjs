// Things a playthrough doesn't touch: a gamepad on its own, the arrow keys on a
// choice, Skip on a caption, a script that throws, the sheets before a save is
// replaced, and the tool icons.   node tests/controls.mjs
import { launch } from './harness.mjs';

const t = await launch();
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  ${JSON.stringify(note)}`}`);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------- a gamepad on its own --
{
  const { page, errors, ctx } = await t.open({
    manual: false,
    init: () => {
      window.pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
      navigator.getGamepads = () => [window.pad];
    },
  });
  await page.evaluate(() => (window.game.noRender = true));
  const press = async (i) => {
    await page.evaluate((i) => (window.pad.buttons[i].pressed = true), i);
    await wait(130);
    await page.evaluate((i) => (window.pad.buttons[i].pressed = false), i);
    await wait(130);
  };
  const focus = () => page.evaluate(() => document.activeElement?.textContent?.trim().slice(0, 40));
  const st = (f) => page.evaluate(f);
  await wait(300);
  // the main menu: down to New game, in, and Begin
  await press(13);
  await press(12);
  check('pad: the main menu has a focus', /New game/.test(await focus()), await focus());
  await press(0);
  check('pad: A opens the content note', await st(() => !document.getElementById('note').hidden));
  await press(1);
  check('pad: B closes it', await st(() => document.getElementById('note').hidden));
  await press(0);
  await press(0);
  await wait(500);
  check('pad: A begins the game', await st(() => window.game.mode === 'play'), await st(() => window.game.mode));
  await press(9);
  check('pad: Start pauses', await st(() => window.game.menu.open));
  await press(13);
  await press(13);
  await press(0);
  check('pad: down, down, A opens a page', await st(() => document.getElementById('menu').dataset.page !== 'pause'), await st(() => document.getElementById('menu').dataset.page));
  await press(1);
  await press(1);
  check('pad: B goes back, and out', await st(() => !window.game.menu.open));
  await st(() => {
    const g = window.game.game;
    g.runner.clear();
    g.runner.run((function* () { window.got = yield* g.choose(null, [{ ar: 'ا', en: 'one' }, { ar: 'ب', en: 'two' }, { ar: 'ج', en: 'three' }]); })());
  });
  await wait(200);
  const y0 = await st(() => window.game.game.player.y);
  await press(15);
  await press(15);
  await press(0);
  check('pad: right, right, A takes the second choice', (await st(() => window.got)) === 1, await st(() => window.got));
  check('pad: and Sami doesn’t jump', (await st(() => window.game.game.player.y)) === y0);
  // settings: a slider moved with the stick
  await press(9);
  await st(() => window.game.menu.push('settings'));
  await wait(150);
  await st(() => document.getElementById('set-music').focus());
  const v0 = await st(() => window.game.settings.get('music'));
  await press(14);
  check('pad: left turns a slider down', (await st(() => window.game.settings.get('music'))) < v0);
  check('pad: no errors', !errors.length, errors);
  await ctx.close();
}

// ------------------------------------------------------- keys, and lines --
{
  const { page, errors, ctx } = await t.open({ manual: false });
  await page.evaluate(() => {
    window.game.noRender = true;
    window.game.start('walk');
  });
  await wait(400);
  await page.evaluate(() => {
    const g = window.game.game;
    g.runner.clear();
    g.runner.run((function* () {
      window.got = yield* g.choose(null, [{ ar: 'ا', en: 'one' }, { ar: 'ب', en: 'two' }]);
      window.t0 = g.time;
      yield* g.say(null, ['ا', 'a caption over a thing'], 30, 'examine');
      window.t1 = g.time;
      window.second = yield* g.choose(null, [{ ar: 'ا', en: 'x' }, { ar: 'ب', en: 'y' }]);
    })());
  });
  await wait(200);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await wait(1000);
  check('keys: arrows and Enter take a choice', (await page.evaluate(() => window.got)) === 1);
  await page.keyboard.press('KeyX');
  await wait(300);
  check('keys: Skip moves on from a caption', await page.evaluate(() => window.t1 - window.t0 < 3), await page.evaluate(() => [window.t0, window.t1]));
  await wait(700);
  check('a second choice stays up', await page.evaluate(() => window.game.text.choiceOpen && !document.getElementById('choice').hidden));
  check('keys: no errors', !errors.length, errors);

  // a script that throws: said once, and the game goes on
  const r = await page.evaluate(async () => {
    const G = window.game;
    const g = G.game;
    G.start('walk');
    await new Promise((r) => setTimeout(r, 300));
    g.lock();
    g.runner.run((function* () { yield 0.05; throw new Error('on purpose'); })());
    await new Promise((r) => setTimeout(r, 400));
    const a = g.time;
    await new Promise((r) => setTimeout(r, 400));
    return { on: g.time > a, free: !g.locked, told: document.getElementById('saved').textContent.includes('went wrong') };
  });
  check('a failing script doesn’t stop the game', r.on && r.free && r.told, r);
  const d = await page.evaluate(async () => {
    const G = window.game;
    const g = G.game;
    const draw = g.act.draw;
    G.noRender = false;
    g.act = { ...g.act, draw: () => { throw new Error('drawing, on purpose'); } };
    await new Promise((r) => setTimeout(r, 300));
    const a = g.time;
    await new Promise((r) => setTimeout(r, 400));
    g.act.draw = draw;
    G.noRender = true;
    return g.time > a;
  });
  check('nor does a failing drawing', d);
  check('every tool has its icon', await page.evaluate(() => {
    const g = window.game.game;
    return ['torch', 'mirror', 'walkie', 'whitecloth', 'lighter', 'journal', 'camera'].every((id) => {
      g.text.tools([{ id, ar: id, en: id }], id, 0.5, false);
      return document.querySelector('#tools .tool-icon').innerHTML.length > 20;
    });
  }));
  // a timed choice, untimed
  check('choices under fire can wait', await page.evaluate(async () => {
    const G = window.game;
    const g = G.game;
    G.settings.set('timedChoices', false);
    g.runner.run(g.choose(null, [{ ar: 'ا', en: 'x' }], { timed: 0.2 }));
    await new Promise((r) => setTimeout(r, 600));
    return g.picked === null && g.text.choiceOpen;
  }));
  await ctx.close();
}

// ------------------------------------------------- a save, before it goes --
{
  const save = { act: 'act2r', checkpoint: 'lanes', tools: ['torch'], choices: [] };
  const { page, ctx } = await t.open({ manual: false, storage: { 'before-i-knew:save:v1': save, 'before-i-knew:progress:v1': { unlocked: ['act1', 'act2r'], scenes: { act1: { school: { ...save, act: 'act1', checkpoint: 'school' } } } } } });
  await page.evaluate(() => (window.game.noRender = true));
  const click = (txt) => page.evaluate((txt) => [...document.querySelectorAll('button')].find((b) => b.offsetParent && b.textContent.includes(txt)).click(), txt);
  await click('New game');
  check('New game says what it replaces', await page.evaluate(() => document.getElementById('note').textContent.includes('The Lanes')));
  await click('Cancel');
  await click('Chapters');
  await click('The School');
  check('Chapters asks first', await page.evaluate(() => !document.getElementById('note').hidden && window.game.mode === 'title'));
  check('and nothing is lost yet', await page.evaluate(() => JSON.parse(localStorage.getItem('before-i-knew:save:v1')).checkpoint === 'lanes'));
  await click('Start here');
  await wait(400);
  check('then goes', await page.evaluate(() => window.game.mode === 'play' && window.game.game.state.checkpoint === 'school'));
  await ctx.close();
}
await t.close();
console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
