// A day of use in about a minute, and what of it stays in the memory of the bridge. Linux only.
//   node test/measure/day.mjs [neither|phone|panel] [rounds] [grown]
// Each round: questions with and without tools, answers made shorter, every app opened, touched and closed,
// recordings called off, captions, and the settings read. After each one the garbage is collected and what is
// left is written down. The first rounds fill what is meant to be kept; after them nothing may grow. grown: which
// maps, sets and lists were larger after every round, in place of the memory.
import { alone, standInModel, startBridge, openGlasses, spoken, sleep, table } from './rig.mjs';
import { WITH_INSPECTOR, inside, rssMb, used } from './inside.mjs';

const open = process.argv[2] ?? 'neither', rounds = Number(process.argv[3]) || 6;
const QUESTIONS = ['Tell me about Paris', 'What is 15 percent of 80', 'Set a timer for ten minutes', 'Shopping list with milk, eggs and bread', 'What time is it', 'How do you write 你好', '法国的首都是哪里', 'What can you do?', 'Walk me through making tea', 'Show my apps', 'Remember that my desk is number five', 'Help me breathe'];
await alone();
const model = await standInModel({ firstMs: 0, wordMs: 0 }), bridge = await startBridge({ llm: model.url, node: WITH_INSPECTOR });
const g = open === 'phone' ? await openGlasses(bridge.base, { link: { ms: 0, kBs: 1e6 } }) : null;
let browser = g?.browser, page = g?.page;
if (open === 'panel') { const { createRequire } = await import('node:module'); browser = await createRequire(import.meta.url)('playwright').chromium.launch(); page = await browser.newPage(); await page.goto(`${bridge.base}panel#home`); }
const at = await inside(), sound = spoken('What is the capital of France, and how many people live there?');
const slow = [];                                                            // what took over 2 s: a stand-in answers at once
const timed = (route, asks) => { const t = performance.now(); return asks.finally(() => { const ms = performance.now() - t; if (ms > 2000) { slow.push({ route, ms: Math.round(ms) }); if (process.env.MEASURE_SLOW) console.log(route, Math.round(ms)); } }); };
const get = (route) => timed(route, fetch(bridge.base + route).then((r) => r.text()));
const post = (route, body) => timed(`${route} ${body?.text ?? body?.id ?? ''}`, fetch(bridge.base + route, { method: 'POST', headers: { 'Content-Type': Buffer.isBuffer(body) ? 'application/octet-stream' : 'application/json', 'X-Tools': Buffer.from('{"about":null}').toString('base64') }, body: Buffer.isBuffer(body) ? body : JSON.stringify(body ?? {}) }).then((r) => r.text()));
const last = (text) => { try { return JSON.parse(text.trim().split('\n').at(-1)); } catch { return {}; } };
const apps = JSON.parse(await get('pc/glassapps')).apps.map((a) => a.id);
let asked = 0, opened = 0, recordings = 0, id = 0;
async function round(n) {
  for (let i = 0; i < 48; i++) {
    const text = i % 2 ? `${QUESTIONS[i % QUESTIONS.length]}` : `Tell me about town number ${n * 48 + i}`, r = last(await post('ask-text?stream=live', { text })); asked++;
    if (i % 8 === 0 && r.turn) await post('ask-again?stream=live', { how: 'shorter', turn: r.turn });
  }
  for (const app of apps) {
    const { view } = last(await post('do/app-open', { id: app, lang: n % 2 ? 'zh' : 'en' })); opened++;
    if (!view?.id) continue;
    await post('do/app-touch', { s: view.id, what: 'tap', n: view.n, seen: 2000 });
    const away = new AbortController(), look = fetch(`${bridge.base}do/app-look?s=${view.id}&n=9999`, { signal: away.signal }).catch(() => {}); await sleep(5); away.abort(); await look;
    if (opened % 5) await post('do/app-close', { s: view.id });              // one in five is left open: the phone was switched off
  }
  for (let i = 0; i < 6; i++) {
    const rec = (++id).toString(16).padStart(24, '0'); recordings++;
    for (let from = 0; from < 64000; from += 32000) await post(`hear?id=${rec}&from=${from}`, sound.subarray(from, from + 32000));
    if (i % 3) await post(`hear/forget?id=${rec}`);                          // one in three is just never heard of again
  }
  await post('do/captions-hear', sound); await post('ask-audio?stream=live', sound); asked++;
  for (let i = 0; i < 20; i++) { await get('settings'); await get('health'); await get('pc'); const away = new AbortController(), wait = fetch(`${bridge.base}do/stage-wait`, { signal: away.signal }).catch(() => {}); await sleep(2); away.abort(); await wait; }
  if (g) for (const text of ['Tell me about Paris', 'Open Score', 'Set a timer for ten minutes']) { await page.evaluate((t) => window.askText(t), text); await page.waitForFunction(() => !document.getElementById('s').disabled, null, { timeout: 10000 }); await sleep(100); await g.do('double'); await sleep(100); }
}
const rows = [];
async function look(when) {
  await sleep(300);
  if (process.argv[4]) return at.grown();
  const { heapMb, buffersMb, open: busy } = await at.look(), cdp = page && await page.context().newCDPSession(page);
  if (cdp) { if (g) await g.clear(); await cdp.send('HeapProfiler.collectGarbage'); }
  const { workers = 0 } = { workers: busy.MessagePort ?? busy.Worker ?? 0 };
  rows.push({ when, asked, 'apps opened': opened, recordings, 'heap MB': Number(heapMb.toFixed(2)), 'buffers MB': Number(buffersMb.toFixed(2)), 'whole process MB': rssMb(bridge.child.pid), threads: used(bridge.child.pid).threads, timers: busy.Timeout ?? 0, 'message ports': workers, connections: busy.TCPSocketWrap ?? 0,
    ...(cdp ? { 'page heap MB': Number(((await cdp.send('Runtime.getHeapUsage')).usedSize / 2 ** 20).toFixed(2)) } : {}) });
  await cdp?.detach();
  return [];
}
let grew = [];
try {
  await look('at the start');
  for (let n = 1; n <= rounds; n++) { await round(n); grew = await look(`round ${n}`); }
  if (process.argv[4]) table(grew.length ? grew.slice(0, 40) : [{ grew: 'nothing' }]); else { await sleep(20000); await look('20 s later'); table(rows); }
  if (slow.length) table(slow.slice(0, 20));
  if (g?.errors.length) console.log('errors on the page', g.errors);
} finally { at.close(); await browser?.close(); await bridge.stop(); model.close(); }
