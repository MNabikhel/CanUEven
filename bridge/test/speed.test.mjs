// What a person waits for. Nothing here depends on how fast this computer is: it counts what is done, and when.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
import { makePicture } from '../glasses/raster.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const KEY = 'speed-key-0123456789abcdefghijkl';

/** A bridge that nobody asks anything, once what is in `ready` has been made: what the model was asked, the folder, and what was made, line by line. */
async function untouched(t, ready, env = {}) {
  const asked = [];
  const model = http.createServer((req, res) => {
    asked.push(req.url);
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(req.url === '/api/v1/models' ? { models: [{ type: 'llm', key: 'stand-in', loaded_instances: [{ id: 'stand-in' }] }] } : {}));
  });
  await new Promise((r) => model.listen(0, '127.0.0.1', r));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-speed-')), log = path.join(dir, 'warm.txt'), port = await freePort();
  fs.writeFileSync(log, '');
  const child = spawn(process.execPath, ['--import', pathToFileURL(path.join(here, 'fixtures', 'warm-watch.mjs')).href, path.join(here, '..', 'server.mjs')], {
    env: cleanEnv({ DATA_DIR: dir, SETTINGS_FILE: path.join(dir, '.env'), PORT: String(port), BRIDGE_TOKEN: KEY, OPEN_BROWSER: '0', STT_CMD: 'no-such-program {file}', LLM_URL: `http://127.0.0.1:${model.address().port}/v1`, WARM_LOG: log, ...env }),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { out += d; });
  t.after(async () => { await stopped(child); model.close(); model.closeAllConnections(); fs.rmSync(dir, { recursive: true, force: true }); });
  const lines = () => fs.readFileSync(log, 'utf8').split('\n').filter(Boolean), done = () => ready.every((what) => lines().includes(what));
  for (let i = 0; i < 600 && !done() && child.exitCode === null; i++) await new Promise((r) => { setTimeout(r, 100); });
  assert.ok(done(), `nobody has asked, so this was not made ready: ${fs.readFileSync(log, 'utf8')}\n${out}`);
  return { asked, dir, lines: lines() };
}

test('the first question after a start does not wait for the converter and the rules to be made ready', async (t) => {
  const { asked, dir, lines } = await untouched(t, ['converter', 'made tw cn', 'rules']);
  assert.deepEqual(asked.filter((url) => url.includes('chat')), [], 'the model is not asked anything');
  assert.equal(fs.existsSync(path.join(dir, 'kept')), false, 'nothing is written');
  // the one for Traditional characters takes a quarter of a second to make: not for somebody who does not read them
  assert.ok(!lines.includes('made cn tw'), `made for nobody: ${lines}`);
});

test('for who reads Traditional characters, their converter is ready before the first question, and made once', async (t) => {
  const { lines } = await untouched(t, ['made cn tw', 'rules'], { STT_CHINESE: 'traditional' });
  assert.equal(lines.filter((l) => l === 'made cn tw').length, 1, `${lines}`);
});

test('an app that has what it asks for at once opens on that screen, not on a waiting screen that is replaced', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-speed-apps-'));
  const runner = makeRunner({ store: makeGlassStore(dir), connectors: () => null, soon: 30000, limits: { saidMs: 20000 } });   // as long as it takes on a slow computer
  t.after(() => { runner.end(); fs.rmSync(dir, { recursive: true, force: true }); });
  const ctx = { cfg: {}, script: async (x) => x, encrypted: true, mark: '' };
  for (const [app, waiting] of [['next-meeting', /Looking at your calendar/], ['my-week', /Looking in your calendar/], ['day-board', /Getting your cards/]]) {
    const { view } = await runner.open(app, { lang: 'en', ctx });
    const words = `${view.picture?.words ?? ''} ${(view.lines ?? []).join(' ')}`;
    assert.doesNotMatch(words, waiting, app);
    assert.ok(words.trim(), app);
    runner.touch(view.id, { what: 'no', n: -1 }, ctx).catch(() => {});
  }
});

test('a ring is drawn without looking at every pixel once for every piece of the line', () => {
  const real = Math.max;
  let looked = 0;
  // every pixel that is measured against a piece of a line asks Math.max for where on the piece it is nearest
  Math.max = (...a) => { looked++; return real(...a); };
  try {
    makePicture(288, 144).ring(144, 72, 60, 8);
    assert.ok(looked < 100000, `a ring of 72 pieces: ${looked} looks for ${130 * 130} pixels`);
  } finally { Math.max = real; }
  // and the picture is the one that looking everywhere makes
  const points = [[3.5, 2], [30, 25], [12, 38.5], [55, 7]], thick = 5, got = makePicture(64, 44).line(points, thick);
  for (let y = 0; y < 44; y++) {
    for (let x = 0; x < 64; x++) {
      const near = Math.min(...points.slice(1).map(([bx, by], i) => {
        const [ax, ay] = points[i], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / (dx * dx + dy * dy)));
        return Math.hypot(x + 0.5 - ax - t * dx, y + 0.5 - ay - t * dy);
      }));
      assert.equal(got.light[y * 64 + x], Math.round(15 * Math.max(0, Math.min(1, thick / 2 + 0.5 - near))), `${x},${y}`);
    }
  }
});
