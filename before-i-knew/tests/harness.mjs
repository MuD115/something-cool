// Opens the real game in a headless browser, served from memory: no server to
// start, no port to clash. Needs Playwright (local or global) and a Chromium.
//
//   const t = await launch();            // or launch({ build: true }) for the single file
//   const { page, errors } = await t.open({ width, height, phone, storage, init });
//   await t.close();
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json' };

function playwright() {
  const req = createRequire(import.meta.url);
  const tries = [() => req('playwright'), () => req('playwright-core'), () => req(path.join(execSync('npm root -g').toString().trim(), 'playwright'))];
  for (const f of tries) {
    try {
      return f();
    } catch {
      /* the next place */
    }
  }
  throw new Error('Playwright is needed: npm i -g playwright');
}

// The game's typefaces come from Google Fonts, which a test can't reach. With
// FONTS=<folder> holding the unpacked @fontsource packages (npm pack
// @fontsource/aref-ruqaa …), pictures are taken in the right type.
const FONTS = process.env.FONTS;
const FACES = [['Aref Ruqaa', 'aref-ruqaa', [400, 700], ['arabic', 'latin']], ['IBM Plex Sans Arabic', 'ibm-plex-sans-arabic', [400, 500, 600, 700], ['arabic', 'latin']], ['IBM Plex Sans', 'ibm-plex-sans', [400, 500, 600], ['latin']], ['IBM Plex Mono', 'ibm-plex-mono', [400, 500], ['latin']], ['Source Serif 4', 'source-serif-4', [400, 600], ['latin']]];
const RANGE = { arabic: 'U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FEFC', latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02DC,U+2000-206F,U+20AC,U+2122,U+2190-2193,U+2212' };
let css = null;
function fontCss() {
  if (css !== null) return css;
  css = '';
  for (const [family, dir, weights, sets] of FACES)
    for (const w of weights)
      for (const set of sets)
        for (const style of family.startsWith('Source') ? ['normal', 'italic'] : ['normal']) {
          const f = path.join(FONTS, dir, 'files', `${dir}-${set}-${w}-${style}.woff2`);
          if (fs.existsSync(f)) css += `@font-face{font-family:'${family}';font-weight:${w};font-style:${style};src:url(data:font/woff2;base64,${fs.readFileSync(f).toString('base64')}) format('woff2');unicode-range:${RANGE[set]}}\n`;
        }
  return css;
}

export async function launch({ build = false } = {}) {
  const { chromium } = playwright();
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const index = build ? 'before-i-knew.html' : 'index.html';

  async function open({ width = 1280, height = 536, phone = false, storage = {}, init = null, manual = true } = {}) {
    const ctx = await browser.newContext({ viewport: { width, height }, ...(phone ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}) });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e.stack || e).split('\n').slice(0, 3).join(' | ')));
    page.on('console', (m) => m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text()) && errors.push(m.text().slice(0, 300)));
    // the game's own files, and nothing else (no fonts from the network)
    await page.route('**/*', (r) => {
      const u = new URL(r.request().url());
      if (FONTS && u.hostname === 'fonts.googleapis.com') return r.fulfill({ body: fontCss(), contentType: 'text/css', headers: { 'access-control-allow-origin': '*' } });
      if (u.hostname !== 'game.test') return r.abort();
      const f = path.join(ROOT, u.pathname === '/' ? index : u.pathname);
      if (!f.startsWith(ROOT) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      return r.fulfill({ body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'application/octet-stream' });
    });
    await page.addInitScript((st) => {
      for (const [k, v] of Object.entries(st)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
    }, storage);
    if (init) await page.addInitScript(init);
    await page.goto('http://game.test/');
    await page.waitForFunction(() => window.game, null, { timeout: 90000 });
    // the test steps the game itself, as fast as it will go
    if (manual) await page.evaluate(() => (window.game.manual = window.game.noRender = true));
    return { page, errors, ctx };
  }
  return { browser, open, close: () => browser.close() };
}

// Run jobs a few at a time.
export async function pool(jobs, n = 3) {
  const out = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, jobs.length) }, async () => {
      while (i < jobs.length) {
        const k = i++;
        out[k] = await jobs[k]();
      }
    }),
  );
  return out;
}
