// What a person waits for, in milliseconds, with a stand-in for the AI that answers at once. By hand, not part of npm test:
//   node test/speed.mjs OUT          the times (OUT/times.json)
//   node test/speed.mjs OUT prof     and two CPU profiles: OUT/start.cpuprofile and OUT/use.cpuprofile (the browser's own tools draw them)
//   node test/speed-top.mjs OUT/use.cpuprofile      which functions the time went to
// Compare two versions on the same computer with nothing else running, each at least twice.
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import net from 'node:net';
import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), [outDir, prof] = process.argv.slice(2);
if (!outDir) { console.error('Name a folder for the results: node test/speed.mjs OUT [prof]'); process.exit(1); } fs.mkdirSync(outDir, { recursive: true });
const { cleanEnv } = await import('./helpers.mjs');
const KEY = 'k'.repeat(32), k = (p) => `/k/${KEY}/${p}`, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const lm = http.createServer((q, r) => { const b = []; q.on('data', (c) => b.push(c)); q.on('end', () => {
  const send = (o) => { r.writeHead(200, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(o)); };
  if (q.method === 'GET') return send(q.url.startsWith('/v1') ? { data: [{ id: 'test-model' }] } : { data: [{ id: 'test-model', type: 'llm', state: 'loaded', loaded_context_length: 8192, max_context_length: 8192 }] });
  const body = JSON.parse(Buffer.concat(b).toString() || '{}');
  if (!body.stream) return send({ choices: [{ message: { role: 'assistant', content: 'A short answer.' }, finish_reason: 'stop' }], usage: { completion_tokens: 4 } });
  r.writeHead(200, { 'Content-Type': 'text/event-stream' }); for (const c of ['A short', ' answer.']) r.write(`data: ${JSON.stringify({ choices: [{ delta: { content: c } }] })}\n\n`);
  r.write(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`); r.end(); }); });
await new Promise((r) => lm.listen(0, '127.0.0.1', r));
const agent = new http.Agent({ keepAlive: true });
const req = (port, method, p, body) => new Promise((ok, no) => { const r = http.request({ host: '127.0.0.1', port, method, path: p, agent, headers: { Host: `localhost:${port}`, ...(body ? { 'Content-Type': 'application/json' } : {}) } }, (res) => { let n = ''; res.on('data', (c) => { n += c; }); res.on('end', () => ok({ status: res.statusCode, text: n })); }); r.on('error', no); r.end(body && JSON.stringify(body)); });
const mid = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)], p95 = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length * .95)], r1 = (x) => Math.round(x * 10) / 10;
async function start(data, name, cache) {
  const port = await freePort(), t = performance.now();
  const env = cleanEnv({ PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, DATA_DIR: data, HOME: data, USERPROFILE: data, LLM_URL: `http://127.0.0.1:${lm.address().port}/v1`, STT_CMD: 'x', STT_URL: '', OPEN_BROWSER: '0', START_LM_STUDIO: '0', ...(cache ? { NODE_COMPILE_CACHE: cache } : {}) });
  const c = spawn(process.execPath, [...(name ? ['--cpu-prof', '--cpu-prof-interval', '200', '--cpu-prof-dir', path.resolve(outDir), '--cpu-prof-name', `${name}.cpuprofile`] : []), path.join(dir, 'server.mjs')], { env }); let log = ''; for (const s of [c.stdout, c.stderr]) s.on('data', (d) => { log += d; });
  for (;;) { try { if ((await req(port, 'GET', k('health'))).status === 200) break; } catch { /* not yet */ } if (c.exitCode !== null || performance.now() - t > 30000) throw new Error(log); await sleep(4); }
  return { port, ms: performance.now() - t, end: () => new Promise((r) => { c.on('close', r); c.kill('SIGINT'); }), c };
}
const out = {}, data = fs.mkdtempSync(path.join(os.tmpdir(), 'perf-')), cache = path.join(data, 'cache');
const cold = []; for (let i = 0; i < 5; i++) { const b = await start(data); cold.push(b.ms); await b.end(); } out['start until it answers'] = { mid: r1(mid(cold)) };
const warm = []; for (let i = 0; i < 6; i++) { const b = await start(data, '', cache); warm.push(b.ms); await b.end(); } out['the same with a compile cache'] = { mid: r1(mid(warm.slice(1))) };
if (prof) { const b = await start(data, 'start'); await b.end(); }
const b = await start(data, prof ? 'use' : ''); await sleep(500);
const T = async (what, n, f) => { const a = []; for (let i = 0; i < n; i++) { const t = performance.now(); await f(i); a.push(performance.now() - t); } out[what] = { first: r1(a[0]), mid: r1(mid(a)), p95: r1(p95(a)) }; };
const N = prof ? 40 : 25;
for (const p of ['panel', '', 'health', 'apps']) await T(`GET ${p || 'app page'}`, N, async () => { const r = await req(b.port, 'GET', k(p)); out[`size ${p || 'app page'}`] = `${r.status} ${r.text.length}`; });
const S1 = ['set a timer for ten minutes', 'add milk to my list', 'what do I have tomorrow', 'remind me at five to call Priya', 'cancel all timers', '十分钟计时', 'open the score app', 'what can you do', 'undo'], S2 = ['How do I boil an egg?', 'What is the capital of France?', 'Why is the sky blue?', '如何煮鸡蛋？', 'could you jot down that I fed the cat'];
await T('order, no AI', S1.length * 5, async (i) => { await req(b.port, 'POST', k('ask-text?stream=1'), { text: S1[i % S1.length] }); });
await T('question to an AI that answers at once', S2.length * 8, async (i) => { await req(b.port, 'POST', k('ask-text?stream=1'), { text: S2[i % S2.length] }); });
if (process.platform === 'linux') out.memoryMB = Math.round(Number(fs.readFileSync(`/proc/${b.c.pid}/status`, 'utf8').match(/VmRSS:\s+(\d+)/)[1]) / 1024);
await b.end(); lm.close(); agent.destroy(); fs.rmSync(data, { recursive: true, force: true });
console.log(JSON.stringify(out, null, 1)); fs.writeFileSync(path.join(outDir, 'times.json'), JSON.stringify(out, null, 1)); process.exit(0);
