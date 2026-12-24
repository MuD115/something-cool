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
