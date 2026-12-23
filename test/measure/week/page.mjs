// A week on the phone's page, in Chromium with rig.mjs's stand-in for the Even app: apps opened and left, timers set and
// stopped, the computer away and back. Prints what the page holds after each tenth: heap, DOM nodes, listeners, timers that
// still run, requests under way. Needs Playwright.  APPS=300 TIMERS=200 node test/measure/week/page.mjs
import fs from 'node:fs';
import { standInModel, startBridge, openGlasses, sleep } from '../rig.mjs';

const APPS = Number(process.env.APPS || 300), TIMERS = Number(process.env.TIMERS || 200);
const lm = await standInModel({ firstMs: 5, wordMs: 1 });
const b = await startBridge({ llm: lm.url, env: { STT_CMD: 'x' } });
const g = await openGlasses(b.base, { link: { ms: 1, kBs: 100000 } });
const cdp = await g.page.context().newCDPSession(g.page);
await cdp.send('Performance.enable');
await g.page.evaluate(() => {
  const w = window.week = { timeouts: new Set(), intervals: new Set(), busy: 0 };
  const { setTimeout: st, clearTimeout: ct, setInterval: si, clearInterval: ci, fetch: f } = window;
  window.setTimeout = (fn, ms, ...a) => { const id = st.call(window, (...x) => { w.timeouts.delete(id); if (typeof fn === 'function') fn(...x); }, ms, ...a); w.timeouts.add(id); return id; };
  window.clearTimeout = (id) => { w.timeouts.delete(id); ct.call(window, id); };
  window.setInterval = (...a) => { const id = si.call(window, ...a); w.intervals.add(id); return id; };
  window.clearInterval = (id) => { w.intervals.delete(id); ci.call(window, id); };
  window.fetch = async (...a) => { w.busy++; try { return await f(...a); } finally { w.busy--; } };
});
// the memory of the tab's own process (Linux), found among this program's children
const tabMB = () => {
  const all = fs.readdirSync('/proc').filter((p) => /^\d+$/.test(p)).map((p) => { try { return [Number(p), Number(fs.readFileSync(`/proc/${p}/stat`, 'utf8').split(') ')[1].split(' ')[1]), fs.readFileSync(`/proc/${p}/cmdline`, 'utf8')]; } catch { return [0, 0, '']; } });
  const mine = new Set([process.pid]);
  for (let k = 0; k < 6; k++) for (const [pid, parent] of all) if (mine.has(parent)) mine.add(pid);
  return Math.round(Math.max(0, ...all.filter(([pid, , cmd]) => mine.has(pid) && cmd.includes('--type=renderer')).map(([pid]) => Number(fs.readFileSync(`/proc/${pid}/status`, 'utf8').match(/VmRSS:\s*(\d+)/)?.[1] ?? 0) / 1024)));
};
const look = async (label) => {
  await g.still(300);
  await cdp.send('HeapProfiler.collectGarbage');
  const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
  const w = await g.page.evaluate(() => ({ timeouts: window.week.timeouts.size, intervals: window.week.intervals.size, busy: window.week.busy, lens: document.getElementById('lens').textContent.slice(0, 60) }));
  console.log(JSON.stringify({ label, tabMB: tabMB(), heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(1), nodes: m.Nodes, listeners: m.JSEventListeners, documents: m.Documents, timeouts: w.timeouts, newIntervals: w.intervals, busy: w.busy, errors: g.errors.length, lens: w.lens }));
  await g.page.evaluate(() => { window.rig.calls.length = 0; window.rig.lines.length = 0; });
};
const ask = async (text) => {
  await g.page.evaluate((t) => window.askText(t), text);
  await g.page.waitForFunction(() => document.getElementById('st').textContent !== 'Asking the model...' && document.getElementById('s').disabled === false, null, { timeout: 30000 });
  await g.still(150);
};
const apps = ['Day Board', 'Three Cards', 'Focus Tree', 'Score', 'Meeting Pilot', 'Mind Reader', 'Draw This', 'Habits'];
await look('start');
for (let i = 1; i <= APPS; i++) {
  await ask(`open ${apps[i % apps.length]}`);
  if (i % 7 === 0) await g.do('tap');
  await sleep(100);
  await g.do('double'); await g.still(150);
  await g.page.evaluate(() => { window.rig.calls.length = 0; window.rig.lines.length = 0; });        // the rig's own notes, not the page's
  if (i % Number(process.env.EVERY || Math.ceil(APPS / 10)) === 0) await look(`apps ${i}`);
}
for (let i = 1; i <= TIMERS; i++) {
  await ask(`set a timer for ${1 + (i % 50)} minutes`);
  await ask('stop the timer');
  if (i % Math.ceil(TIMERS / 10) === 0) await look(`timers ${i}`);
}
for (let i = 1; i <= 20; i++) { await ask('why is the sea salty'); await g.do('double'); }
await look('20 questions');
console.log(g.errors.slice(0, 5));
await g.close(); await b.stop(); lm.close(); process.exit(0);
