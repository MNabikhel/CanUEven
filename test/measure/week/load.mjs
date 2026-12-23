import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const HERE = path.dirname(new URL(import.meta.url).pathname);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const TOKEN = 'load-key-0123456789abcdefghijklmn';
export const PHONE = process.env.PHONE_IP || '192.0.2.2';
const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s.address().port)));

export async function standIns(tree) {
  const lm = { loaded: true, requests: 0, byTag: new Map(), loads: 0, down: false, picks: 0 };
  const server = http.createServer(async (req, res) => {
    let raw = ''; for await (const c of req) raw += c;
    const out = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (lm.down) return req.socket.destroy();
    if (req.url === '/api/v1/models') return out(200, { models: [{ type: 'llm', key: 'google/gemma-3-1b', loaded_instances: lm.loaded ? [{ id: 'google/gemma-3-1b', config: { context_length: 16384 } }] : [] }] });
    if (req.url === '/api/v1/chat') { lm.loads++; lm.loaded = true; return out(200, { status: 'loaded' }); }        // how the bridge loads a model
    if (req.url.startsWith('/v1/models')) return out(200, { data: [{ id: 'gpt-test', created: 1 }], id: 'gpt-test' });
    if (!req.url.endsWith('/chat/completions')) return out(404, {});
    const b = JSON.parse(raw), last = b.messages.at(-1).content, text = typeof last === 'string' ? last : last.at(-1).text, sys = b.messages[0].content;
    lm.requests++;
    const tag = text.match(/#q(\d+)/)?.[1];
    if (tag && !/err500/.test(text)) { const k = `${sys.slice(0, 40)}|${text.slice(0, 200)}`; lm.byTag.set(k, (lm.byTag.get(k) || 0) + 1); }
    if (/#reset/.test(text)) return req.socket.destroy();
    if (/#err500/.test(text)) return out(500, { error: 'boom' });
    if (/#err400/.test(text)) return out(400, { error: 'bad' });
    if (/#html/.test(text)) { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<html>nope</html>'); }
    let answer = `Answer ${tag ? `to q${tag}` : 'here'}. The sea is salty because rivers carry salt into it.`;
    if (/#empty/.test(text)) answer = '';
    if (/one tool call/.test(sys)) { lm.picks++; answer = /\nRequest: .*(add|buy)/i.test(text) ? 'add-task\ncontent: milk' : 'find-tasks\nquery: milk'; }
    const slow = /#slow|#cut/.test(text);
    if (b.stream) {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      const words = answer.split(' ');
      for (const [i, w] of words.entries()) {
        if (res.destroyed) return;
        res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: (i ? ' ' : '') + w } }] })}\n\n`);
        if (slow) await sleep(30);
        if (/#breaks/.test(text) && i === 3) return req.socket.destroy();
      }
      return res.end('data: [DONE]\n\n');
    }
    if (slow) await sleep(120);
    if (res.destroyed) return;
    out(200, { choices: [{ message: { role: 'assistant', content: answer }, finish_reason: /#length/.test(text) ? 'length' : 'stop' }] });
  });
  const lmPort = await listen(server);
  const { FILES } = await import(pathToFileURL(path.join(tree, 'test/fixtures/fake-model.mjs')));
  const files = http.createServer((q, s) => { const f = FILES.find((x) => q.url.endsWith(x.name)); s.end(f?.text ?? ''); });
  const filesPort = await listen(files);
  const { fakeService } = await import(pathToFileURL(path.join(tree, 'test/fixtures/connect-servers.mjs')));
  return { lm, lmPort, filesPort, fakeService, close() { server.close(); server.closeAllConnections(); files.close(); files.closeAllConnections(); } };
}

export async function bridge(tree, stand, { dir, env = {} } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  const port = 18000 + Math.floor(Math.random() * 900), sample = port + 1000;
  const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(ORT_|ANTHROPIC|OPENAI|CLAUDE)/.test(k)));
  const hook = (f) => ['--import', pathToFileURL(f).href];
  const child = spawn(process.execPath, ['--expose-gc', ...hook(path.join(HERE, 'sampler.mjs')), ...hook(path.join(tree, 'test/fixtures/fake-speech-hook.mjs')), ...hook(path.join(tree, 'test/fixtures/fake-transformers-hook.mjs')), path.join(tree, 'server.mjs')], {
    env: { ...clean, SETTINGS_FILE: path.join(dir, '.env'), DATA_DIR: dir, PORT: String(port), BRIDGE_TOKEN: TOKEN, LLM_URL: `http://127.0.0.1:${stand.lmPort}/v1`, SAMPLE_PORT: String(sample),
      BETTER_HEARING: '1', FAKE_SPEECH_FROM: `http://127.0.0.1:${stand.filesPort}/`, FAKE_SPEECH: 'what is the secret', ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const b = { child, port, dir, logBytes: 0, tail: '' };
  for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { b.logBytes += d.length; b.tail = (b.tail + d).slice(-4000); });
  b.agent = new http.Agent({ keepAlive: true });
  /** from: 'phone' | 'pc'. abort: ms after which the phone leaves; or 'first' = at the first piece of the answer */
  b.call = (method, route, body, { from = 'phone', headers = {}, abort = null } = {}) => new Promise((resolve) => {
    const host = from === 'phone' ? PHONE : '127.0.0.1';
    const data = body === undefined ? null : Buffer.isBuffer(body) ? body : JSON.stringify(body);
    const r = http.request({ host, port, method, path: `/k/${TOKEN}/${route}`, agent: abort === null ? b.agent : false, headers: { ...(data && !Buffer.isBuffer(body) ? { 'Content-Type': 'application/json' } : {}), ...headers } }, (res) => {
      const parts = [];
      res.on('data', (c) => { parts.push(c); if (abort === 'first' && /"answer"/.test(String(c))) { r.destroy(); resolve({ aborted: true }); } });
      res.on('end', () => { const text = Buffer.concat(parts).toString(); let json = null; try { json = JSON.parse(text.trim().split('\n').at(-1)); } catch {} resolve({ status: res.statusCode, json, text }); });
      res.on('error', () => resolve({ aborted: true }));
    });
    r.on('error', (e) => resolve({ aborted: true, error: e.code }));
    if (typeof abort === 'number') setTimeout(() => { r.destroy(); resolve({ aborted: true }); }, abort);
    r.end(data);
  });
  b.sample = () => new Promise((resolve, reject) => http.get(`http://127.0.0.1:${sample}/s`, (res) => { let t = ''; res.on('data', (c) => { t += c; }); res.on('end', () => resolve(JSON.parse(t))); }).on('error', reject));
  b.heap = (f) => new Promise((resolve) => http.get(`http://127.0.0.1:${sample}/heap?f=${encodeURIComponent(f)}`, (res) => { res.resume(); res.on('end', resolve); }));
  b.files = () => { const out = {}; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else out[path.relative(dir, f)] = fs.statSync(f).size; } }; walk(dir); return out; };
  b.stop = async () => { b.agent.destroy(); if (child.exitCode === null) { const gone = new Promise((r) => child.once('exit', r)); child.kill(); await gone; } };
  for (let i = 0; i < 200; i++) { const r = await b.call('GET', 'health', undefined, { from: 'pc' }); if (r.json?.stt?.ok !== undefined) return b; await sleep(100); }
  throw new Error(`did not start: ${b.tail}`);
}
export const sound = (seconds, quiet = 0) => {
  const b = Buffer.alloc(Math.round((seconds + quiet) * 16000) * 2);
  for (let i = 0; i < seconds * 16000; i++) b.writeInt16LE(Math.floor(i / 800) % 4 ? Math.round(8000 * Math.sin(i / 7)) : 30, i * 2);
  return b;
};
