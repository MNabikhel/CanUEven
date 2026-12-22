import http from 'node:http';
import { alone, standInModel, startBridge, openGlasses, sleep, sum } from './rig.mjs';

await alone();
const llm = await standInModel({ firstMs: 350, wordMs: 33 });
const stt = http.createServer(async (req, res) => { for await (const c of req) void c; res.setHeader('Content-Type', 'application/json'); res.end('{"text":"What is the capital of France?"}'); });
await new Promise((r) => stt.listen(0, '127.0.0.1', r));
const bridge = await startBridge({ llm: llm.url, env: { STT_URL: `http://127.0.0.1:${stt.address().port}/v1`, ...JSON.parse(process.env.EXTRA || '{}') } });
const link = process.env.LINK ? JSON.parse(process.env.LINK) : undefined;
const t0 = performance.now();
const g = await openGlasses(bridge.base, { wait: false, ...(link ? { link } : {}) });
const only = (process.argv[2] || '').split(',').filter(Boolean), verbose = Boolean(process.env.V);
const dump = (calls, from, lines) => { if (!verbose) return; for (const c of calls) console.log('   ', Math.round(c.at - from), Math.round((c.end ?? 0) - from), c.method, c.name ?? '', c.raw, c.wire, process.env.V > 1 ? c.text?.slice(0, 160) : ''); for (const l of lines ?? []) console.log('    route', l.route.slice(0, 40), Math.round(l.at - from), Math.round(l.answered - from), l.parts.map((p) => Math.round(p.at - from)).slice(0, 6).join(',')); };
const rows = [];
const want = (n) => !only.length || only.includes(n);
const report = async (name, from, wordAt) => {
  const calls = (await g.calls()).filter((c) => c.method !== 'audioControl'), lines = await g.lines();
  const s = sum(calls, from);
  rows.push({ what: name, first: s.first, word: wordAt ? Math.round((calls.find((c) => c.end && c.text?.includes(wordAt))?.end ?? NaN) - from) : '', all: s.last, calls: s.calls, pages: s.pages, pics: s.pictures, bytes: s.wire, requests: lines.length });
  if (verbose) { console.log(name); dump(calls, from, lines); }
};
const now = () => g.page.evaluate(() => performance.now());
const run = async (name, fn, { quiet = 1000, word } = {}) => {
  await g.still(quiet); await g.clear();
  const from = await now(); await fn(); await sleep(120); await g.still(quiet);
  await report(name, from, word);
};
const askFn = (t) => async () => { try { await g.page.evaluate((x) => { window.askText(x); }, t); await g.page.waitForFunction(() => document.getElementById('s').disabled === false && document.getElementById('st').textContent !== 'Asking the model...', null, { timeout: 15000 }); } catch (e) { console.log('STUCK', t, await g.page.evaluate(() => [document.getElementById('st').textContent, document.getElementById('lens').textContent])); } };
// first screen
await g.page.waitForFunction(() => document.getElementById('st').textContent === 'Ready.', null, { timeout: 30000 });
await g.still(1500);
await report('start: page to first screen (from navigation)', 0);
if (verbose) console.log('  nav->ready ms', Math.round(performance.now() - t0), 'routes', (await g.lines()).map((l) => `${l.route.slice(0, 30)}@${Math.round(l.at)}-${Math.round(l.answered)}`).join(' '));
if (want('typed')) {
  const seen = llm.seen.length, n0 = await g.page.evaluate(() => performance.timeOrigin);
  await run('typed question', askFn('What is the capital of France?'), { word: 'Paris' });
  if (verbose) console.log('  model requests', llm.seen.slice(seen).map((s) => s.url));
  await run('typed follow-up', askFn('And how big is it?'), { word: 'Paris' });
}
if (want('spoken')) {
  await g.still(1000); await g.clear();
  await g.do('tap'); await g.page.waitForFunction(() => document.getElementById('st').textContent.startsWith('Listening'));
  await g.page.evaluate(async () => { const p = new Uint8Array(3200); for (let i = 0; i < p.length; i += 2) { p[i] = 0; p[i + 1] = (i % 64 < 32) ? 20 : 236; } for (let k = 0; k < 15; k++) { await new Promise((r) => setTimeout(r, 100)); window.rig.sound(k % 4 === 3 ? new Uint8Array(3200) : p); } });
  await report('tap to start talking', (await g.lines())[0]?.at ?? 0);
  await run('spoken: from the ending tap', async () => { await g.do('tap'); await g.page.waitForFunction(() => document.getElementById('st').textContent !== 'Sending your question...' && !document.getElementById('b').textContent.startsWith('Stop'), null, { timeout: 30000 }); await sleep(300); console.log('st after spoken:', await g.page.evaluate(() => document.getElementById('st').textContent)); }, { word: 'Paris' });
}
const home = async () => { await g.still(800); for (let i = 0; i < 3; i++) { if (await g.page.evaluate(() => /ready|Tap to talk/i.test(document.getElementById('lens').textContent))) break; await g.do('double'); await g.still(800); } };
if (want('timer')) { await home(); await run('order: timer', askFn('set a timer for five minutes')); await run('timer: tap (pause)', () => g.do('tap')); await run('timer: double tap', () => g.do('double')); }
if (want('apps')) {
  await home(); await run('order: show my apps', askFn('show my apps'));
  await run('apps list: swipe down', () => g.do('down'));
  await run('apps list: swipe down again', () => g.do('down'));
  await run('apps list: tap (open an app)', () => g.do('tap'));
  await run('double tap back', () => g.do('double'));
}
if (want('open')) {
  for (const name of (process.env.APPS || 'score,day board,next meeting,score').split(',')) {
    await home(); await run(`open ${name}`, askFn(`open ${name}`));
    await run(`  ${name}: tap`, () => g.do('tap'));
    await run(`  ${name}: swipe`, () => g.do('down'));
  }
}
if (want('list')) { await home(); await run('order: a list', askFn('make a list: milk, eggs, bread, apples, coffee, rice, tea, salt')); await run('list: swipe down', () => g.do('down')); await run('list: swipe down 2', () => g.do('down')); await run('list: tap', () => g.do('tap')); await run('list: double tap', () => g.do('double')); }
console.table(rows);
if (g.errors.length) console.log(g.errors);
if (process.env.LOG) console.log(bridge.log());
await g.close(); await bridge.stop(); llm.close(); stt.close();
