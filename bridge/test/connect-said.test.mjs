// What is said to the one connected to-do list without naming it, and "make it shorter" after an answer that is not the
// model's (bug hunt, 22 December 2026). The made-up list and calendar, a stand-in model.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { connectorsFor } from '../connectors/index.mjs';
import { featureFor } from '../features/index.mjs';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

const folder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'said-'));
async function said(dir, text, zh = false) {
  const ctx = { folder: dir, cfg: { llmUrl: 'http://127.0.0.1:1/v1', provider: { cloud: false, name: 'LM Studio' } }, encrypted: true, zh, lang: zh ? 'zh' : 'en', script: (x) => x, model: async () => '', cancel: null, talk: () => [], async write() { return ''; } };
  const got = await featureFor(text, ctx);
  return got ? got.feature.run(got.asked, ctx) : null;
}

test('"add that to my to-do list" asks what to add, and offers no to-do called "That"', async () => {
  const dir = folder(); await connectorsFor(dir).addExample();
  for (const [text, zh] of [['add that to my to-do list'], ['add it to my to-do list'], ['add them to my tasks'], ['add that to my to-do list tomorrow'], ['add that to Sample'], ['把这个加到我的待办清单', true], ['把它加到我的待办清单', true]]) {
    const r = await said(dir, text, zh);
    assert.match(r.reply, zh ? /请说出要加什么/ : /Name what to add/, text); assert.equal(r.tool, undefined, text);
  }
});

test('ticking off or deleting on "my to-do list" is done or refused by CanUEven, never left to the chat', async () => {
  const dir = folder(); await connectorsFor(dir).addExample();
  for (const text of ['tick off oat milk on my to-do list', 'tick the oat milk off my to-do list', 'cross off oat milk on my to-do list']) assert.match((await said(dir, text)).reply, /Do this\?[^]*Buy oat milk/, text);
  assert.match((await said(dir, 'mark call the bank as done on my to-do list')).reply, /nothing was changed/);
  for (const text of ['delete the oat milk from my to-do list', '把牛奶从我的待办清单删掉']) assert.match((await said(dir, text, /牛/.test(text))).reply, /nothing was changed|没有做任何更改/, text);
  await said(dir, 'what is on my to-do list');
  assert.match((await said(dir, 'tick off the first one on my to-do list')).reply, /Do this\?[^]*Buy oat milk/);
});

test('"make it shorter" after the calendar does not shorten the answer before it', async (t) => {
  const asked = [];
  const model = http.createServer((req, res) => {
    let body = ''; req.on('data', (d) => { body += d; });
    req.on('end', () => {
      if (req.url.endsWith('/models')) return res.end(JSON.stringify({ data: [{ id: 'm' }] }));
      if (!req.url.endsWith('/chat/completions')) { res.writeHead(404); return res.end(); }
      asked.push(JSON.parse(body));
      res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'Paris is the capital of France, on the Seine.' } }] }));
    });
  });
  await new Promise((r) => model.listen(0, '127.0.0.1', r));
  const dir = folder(), port = await freePort(), key = 'made-up-key-made-up-key-made-up-key';
  const bridge = spawn(process.execPath, [path.join(import.meta.dirname, '..', 'server.mjs')], { env: cleanEnv({ PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: key, DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'settings.env'), LLM_URL: `http://127.0.0.1:${model.address().port}/v1`, STT_CMD: 'x', OPEN_BROWSER: '0', START_LM_STUDIO: '0' }), stdio: 'ignore' });
  t.after(async () => { await stopped(bridge); model.close(); });
  const call = (route, body) => fetch(`http://127.0.0.1:${port}/k/${key}/${route}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}).then((r) => r.json());
  for (let i = 0; ; i++) { try { await call('health'); break; } catch (e) { if (i > 100) throw e; await new Promise((r) => setTimeout(r, 100)); } }
  await call('pc/connect-example', { kind: 'calendar' });
  await call('ask-text', { text: 'what is the capital of France' });
  assert.match((await call('ask-text', { text: 'what is on my calendar tomorrow' })).reply, /Dentist/);
  const before = asked.length;
  assert.match((await call('ask-text', { text: 'make it shorter' })).reply, /Nothing was changed/);
  assert.equal(asked.length, before, 'the model was not asked to shorten an older answer');
});

test('"my to do list" without a hyphen is CanUEven\'s own list, and a connected one still comes first', async () => {
  const dir = folder();
  const own = await said(dir, 'add call mum to my to do list');
  assert.deepEqual([own.tool?.kind, own.tool?.do, own.tool?.name, own.tool?.items], ['list', 'add', 'todo', ['call mum']]);
  await connectorsFor(dir).addExample();
  assert.notEqual((await said(dir, 'add call mum to my to do list')).tool?.kind, 'list');
});
