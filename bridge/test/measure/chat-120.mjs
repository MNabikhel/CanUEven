// How many of 120 made-up wishes reach the right control in the computer's chat. Not part of npm test.
//   node test/measure/chat-120.mjs                                      without an AI
//   MODEL_URL=http://127.0.0.1:1234 node test/measure/chat-120.mjs      with a real model server (OpenAI-style /v1)
// Good: an accepted place is opened, or is one of the offered buttons. A wish with no accepted place
// ("make it dark") is listed for a person to judge. Results: chat-120-out.jsonl in the temporary folder it names.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http';
import { spawn } from 'node:child_process';
import { cleanEnv } from '../helpers.mjs';
import { freePort } from '../fixtures/port.mjs';

const MODEL = process.env.MODEL_URL, WAIT = Number(process.env.WAIT_MS ?? 120000);
const wishes = JSON.parse(fs.readFileSync(new URL('chat-120.json', import.meta.url), 'utf8'));
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'chat-120-')), data = path.join(temp, 'data'), home = path.join(temp, 'home');
fs.mkdirSync(data); fs.mkdirSync(home);

// the app asks as it asks LM Studio: the list of models here, the answers passed on to the model server
const lm = http.createServer((req, res) => {
  const body = [];
  req.on('data', (c) => body.push(c));
  req.on('end', async () => {
    const out = (o, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    const id = 'google/gemma-3-4b';
    if (req.url.endsWith('/api/v1/models')) return out({ models: [{ type: 'llm', key: id, display_name: 'Small model', loaded_instances: MODEL ? [{ id, config: { context_length: 8192 } }] : [] }] });
    if (req.url.startsWith('/v1/models')) return out({ data: MODEL ? [{ id }] : [] });
    if (!MODEL) return out({ error: 'no model loaded' }, 404);
    try {
      const got = await fetch(MODEL + req.url, { method: req.method, headers: { 'Content-Type': 'application/json' }, body: Buffer.concat(body) });
      res.writeHead(got.status, { 'Content-Type': got.headers.get('content-type') ?? 'application/json' });
      for await (const piece of got.body) res.write(piece);
      res.end();
    } catch { res.destroy(); }
  });
});
await new Promise((r) => lm.listen(0, '127.0.0.1', r));

const port = await freePort(), key = 'made-up-walk-key-0123456789abcdef';
const env = cleanEnv({ PORT: String(port), HOST: '127.0.0.1', DATA_DIR: data, SETTINGS_FILE: path.join(data, '.env'), BRIDGE_TOKEN: key, OPEN_BROWSER: '0', OWN_WINDOW: '0',
  START_LM_STUDIO: '0', LLM_URL: `http://127.0.0.1:${lm.address().port}/v1`, HOME: home, USERPROFILE: home, APPDATA: path.join(home, 'A'), LOCALAPPDATA: path.join(home, 'L') });
const app = spawn(process.execPath, [new URL('../../start.mjs', import.meta.url).pathname], { env, stdio: 'ignore' });
const base = `http://localhost:${port}/k/${key}/`;
for (let i = 0; ; i++) {
  try { if ((await fetch(`${base}pc`)).ok) break; } catch { /* not up yet */ }
  if (i > 300) { app.kill(); lm.close(); throw new Error('the app did not start'); }
  await new Promise((r) => setTimeout(r, 100));
}
const post = (route, body) => fetch(base + route, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: `http://localhost:${port}` }, body: JSON.stringify(body), signal: AbortSignal.timeout(WAIT) });

const results = path.join(temp, 'chat-120-out.jsonl'), count = { 40: [0, 0], 80: [0, 0] }, byHand = [], late = [];
for (const [i, x] of wishes.entries()) {
  let line, error;
  const from = Date.now();
  try {
    await (await post('chat/forget', {})).text();
    const said = await (await post('chat/say', { text: x.w, language: /\p{Script=Han}/u.test(x.w) ? 'zh' : 'en', zone: 'UTC', at: { screen: 'home' } })).text();
    for (const row of said.trim().split('\n')) { const o = JSON.parse(row); if (o.t === 'line') line = o.line; }
  } catch (e) { error = e.message; }
  const opened = line?.show?.place ?? line?.press?.place;
  const offered = (line?.choose ?? []).map((c) => (c.do.action === 'map.show' ? c.do.values.id : c.do.action));
  const good = [opened, ...offered].some((p) => x.ok.includes(p));
  if (error) late.push(x.w);
  else if (!x.ok.length) byHand.push(`${x.w}  ->  ${line?.text?.replace(/\n/g, ' ').slice(0, 160)}`);
  else { count[x.set][0] += good ? 1 : 0; count[x.set][1] += 1; }
  fs.appendFileSync(results, `${JSON.stringify({ ...x, good, opened, offered, text: line?.text, error, ms: Date.now() - from })}\n`);
  if ((i + 1) % 10 === 0) console.log(`${i + 1} of ${wishes.length}`);
}
app.kill(); lm.close();
console.log(`${MODEL ? 'with the model' : 'without an AI'}: new 40: ${count[40].join(' of ')}; old 80: ${count[80].join(' of ')} (those with an accepted place)`);
console.log(`to judge by hand (${byHand.length}):\n  ${byHand.join('\n  ')}`);
if (late.length) console.log(`no reply within ${WAIT / 1000} s (${late.length}): ${late.join(' | ')}`);
console.log(`every result: ${results}`);
