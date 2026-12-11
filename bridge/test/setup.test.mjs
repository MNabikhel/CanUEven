// The settings tool: answers are piped in as a person would type them, against stand-in
// services, and the saved file is checked. The real settings file is never touched.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const setupFile = path.join(here, '..', 'setup.mjs');
const serverFile = path.join(here, '..', 'server.mjs');
const GOOD_KEY = 'sk-test-GOODKEY-SECRETSECRET-wxyz';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-setup-'));
after(() => fs.rmSync(dir, { recursive: true, force: true }));

// one stand-in that answers the "does this key and model work" question for both services
const seen = [];
const service = http.createServer((req, res) => {
  const key = req.headers['x-api-key'] ?? String(req.headers.authorization ?? '').replace(/^Bearer /, '');
  seen.push(req.url);
  const out = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
  if (key !== GOOD_KEY) return out(401, { error: { type: 'authentication_error', message: 'bad key' } });
  const id = req.url.split('/models/')[1]?.split('?')[0] ?? '';
  return /^(gpt|claude)-/.test(id) ? out(200, { id, type: 'model' }) : out(404, { error: { type: 'not_found_error', message: 'no such model' } });
});
await new Promise((r) => service.listen(0, '127.0.0.1', r));
after(() => service.close());
const base = `http://127.0.0.1:${service.address().port}`;

let n = 0;
function run(answers, { file = path.join(dir, `settings-${++n}.env`) } = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [setupFile], {
      env: { ...process.env, SETTINGS_FILE: file, OPENAI_BASE_URL: `${base}/v1`, ANTHROPIC_BASE_URL: base, PROVIDER: '', OPENAI_API_KEY: '', ANTHROPIC_API_KEY: '', ANTHROPIC_AUTH_TOKEN: '', LLM_MODEL: '', HOME: dir, USERPROFILE: dir },
    });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('close', (status) => {
      let text = null;
      try { text = fs.readFileSync(file, 'utf8'); } catch { /* nothing saved */ }
      resolve({ status, file, text, out });
    });
    child.stdin.end(answers.join('\n') + '\n');
  });
}

test('choosing ChatGPT: warns first, takes the key without showing it, checks it, and saves it privately', async () => {
  //            service, confirm, key,   model, thinking, away-from-Wi-Fi
  const r = await run(['2', 'yes', GOOD_KEY, '', 'y', '']);
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /every question asked on the glasses, and every answer, is sent to OpenAI over the internet/);
  assert.match(r.out, /do NOT use it for company or confidential information/);
  assert.match(r.out, /It works\. Model: gpt-6\.3-astra/);
  assert.match(r.out, /API key: +ends in \.\.\.wxyz/);
  assert.equal(r.out.includes(GOOD_KEY), false);                           // never printed
  assert.deepEqual(r.text.trim().split('\n').sort(), [`OPENAI_API_KEY=${GOOD_KEY}`, 'PROVIDER=openai', 'SHOW_THINKING=1']);
  if (process.platform !== 'win32') assert.equal(fs.statSync(r.file).mode & 0o777, 0o600);
});

test('saying anything but yes to the cloud warning changes nothing', async () => {
  const r = await run(['3', 'no']);
  assert.equal(r.status, 0);
  assert.match(r.out, /Nothing was changed/);
  assert.equal(r.text, null);
  assert.equal(seen.length > 0 && seen.some((u) => u.includes('claude')), false);   // and nothing was sent anywhere
});

test('a key that the service refuses is reported, and is not saved unless asked', async () => {
  const r = await run(['2', 'yes', 'sk-wrong-key-1234', '', '', '', 'n']);
  assert.equal(r.status, 1);
  assert.match(r.out, /That did not work: OpenAI did not accept the API key/);
  assert.equal(r.text, null);
});

test('choosing Claude, then a different model, then back to LM Studio; other lines in the file are kept', async () => {
  const file = path.join(dir, 'kept.env');
  fs.writeFileSync(file, '# my notes\nPORT=8799\nLLM_MODEL=google/gemma-3-1b\n');
  const a = await run(['3', 'yes', GOOD_KEY, '', '', ''], { file });
  assert.equal(a.status, 0, a.out);
  assert.match(a.out, /It works\. Model: claude-opus-5-5/);
  assert.deepEqual(a.text.trim().split('\n'), ['# my notes', 'PORT=8799', `ANTHROPIC_API_KEY=${GOOD_KEY}`, 'PROVIDER=anthropic']);   // the LM Studio model name is dropped

  const b = await run(['', '', 'claude-haiku-5-5', '', 'https://glasses.tail1234.ts.net'], { file });   // keep service and key, change model, add address
  assert.equal(b.status, 0, b.out);
  assert.match(b.out, /It works\. Model: claude-haiku-5-5/);
  assert.match(b.text, /^LLM_MODEL=claude-haiku-5-5$/m);
  assert.match(b.text, /^REMOTE_URL=https:\/\/glasses\.tail1234\.ts\.net$/m);

  const c = await run(['1', '', '', '-'], { file });
  assert.equal(c.status, 0, c.out);
  assert.match(c.out, /Answers come from: +LM Studio on this PC \(private\)/);
  assert.match(c.out, /Your Anthropic API key is still saved on this PC/);
  assert.equal(/^(PROVIDER|LLM_MODEL|REMOTE_URL)=/m.test(c.text), false);
  assert.match(c.text, /^# my notes\nPORT=8799$/m);
  for (const r of [a, b, c]) assert.equal(r.out.includes(GOOD_KEY), false);
});

test('mistakes are refused: a choice that is not on the list, an address without https', async () => {
  const bad = await run(['7']);
  assert.equal(bad.status, 1);
  assert.match(bad.out, /is not 1, 2 or 3/);
  const plain = await run(['', '', '', 'http://example.com']);
  assert.equal(plain.status, 1);
  assert.match(plain.out, /does not start with https/);
  assert.equal(bad.text ?? plain.text, null);
});

test('the bridge uses what the settings tool saved', async () => {
  const saved = await run(['2', 'yes', GOOD_KEY, 'gpt-6-luna', '', '']);
  assert.equal(saved.status, 0, saved.out);
  const port = await new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
  const bridge = spawn(process.execPath, [serverFile], { env: { ...process.env, SETTINGS_FILE: saved.file, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: 'test-key-0123456789abcdefghijklmn', OPENAI_BASE_URL: `${base}/v1`, STT_CMD: 'x', STT_URL: '' } });
  try {
    let health = null;
    for (let i = 0; i < 100 && !health; i++) {
      try { health = await (await fetch(`http://127.0.0.1:${port}/k/test-key-0123456789abcdefghijklmn/health`)).json(); } catch { await new Promise((r) => setTimeout(r, 100)); }
    }
    assert.deepEqual([health.llm.ok, health.llm.provider, health.llm.cloud, health.llm.model], [true, 'OpenAI', true, 'gpt-6-luna']);
  } finally { bridge.kill(); }
});
