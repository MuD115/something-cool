// The trailer, from the game itself: node tools/trailer/make.mjs <folder>
// Records every shot (four browsers at once: ten minutes or so without a
// graphics card), plays the score, draws the cards and cuts trailer.mp4 there.
// Needs ffmpeg; set FONTS (see tests/harness.mjs) for the right typefaces.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { SHOTS } from './shots.mjs';

const out = path.resolve(process.argv[2] || 'trailer');
fs.mkdirSync(out, { recursive: true });
const run = (cmd, args) =>
  new Promise((ok, no) => spawn(cmd, args, { cwd: out, stdio: 'inherit' }).on('exit', (c) => (c ? no(new Error(`${cmd} ${args[0]}: ${c}`)) : ok())));
const here = (f) => new URL(f, import.meta.url).pathname;

const lanes = [[], [], [], []];
SHOTS.forEach((s, i) => lanes[i % 4].push(s[0]));
await Promise.all(lanes.map((l) => run('node', [here('record.mjs'), path.join(out, 'rec'), ...l])));
await Promise.all([run('node', [here('music.mjs'), path.join(out, 'music.raw')]), run('node', [here('cards.mjs')])]);
await run('ffmpeg', ['-v', 'error', '-y', '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', 'music.raw', 'music.wav']);
await run('node', [here('edit.mjs')]);
