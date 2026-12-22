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

const here = path.dirname(fileURLToPath(import.meta.url));
const KEY = 'speed-key-0123456789abcdefghijkl';

test('the first question after a start does not wait for the converter and the rules to be made ready', async (t) => {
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
    env: cleanEnv({ DATA_DIR: dir, SETTINGS_FILE: path.join(dir, '.env'), PORT: String(port), BRIDGE_TOKEN: KEY, OPEN_BROWSER: '0', STT_CMD: 'no-such-program {file}', LLM_URL: `http://127.0.0.1:${model.address().port}/v1`, WARM_LOG: log }),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { out += d; });
  t.after(async () => { await stopped(child); model.close(); model.closeAllConnections(); fs.rmSync(dir, { recursive: true, force: true }); });
  const done = () => ['converter', 'rules'].every((what) => fs.readFileSync(log, 'utf8').split('\n').includes(what));
  for (let i = 0; i < 600 && !done() && child.exitCode === null; i++) await new Promise((r) => { setTimeout(r, 100); });
  assert.ok(done(), `nobody has asked, so this was not made ready: ${fs.readFileSync(log, 'utf8')}\n${out}`);
  assert.deepEqual(asked.filter((url) => url.includes('chat')), [], 'the model is not asked anything');
  assert.equal(fs.existsSync(path.join(dir, 'kept')), false, 'nothing is written');
});

test('an app that has what it asks for at once opens on that screen, not on a waiting screen that is replaced', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-speed-apps-'));
  const runner = makeRunner({ store: makeGlassStore(dir), connectors: () => null, soon: 30000 });   // as long as it takes on a slow computer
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
