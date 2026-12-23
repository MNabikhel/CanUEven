// What an hour in which nothing happens costs: measured for a while, and given for an hour. Linux only.
//   node test/measure/idle.mjs [nobody|phone|panel|hour] [seconds]
// nobody: only the bridge runs. phone: the glasses show the first screen. panel: the page on the computer
// stays open (its screen as a third word: home, apps, settings ...). hour: a whole hour of the phone's page
// with a clock that runs faster, for what is counted: requests, and calls to the glasses.
import { alone, standInModel, startBridge, openGlasses, sleep, table } from './rig.mjs';
import { used, rssMb } from './inside.mjs';

const what = process.argv[2] ?? 'nobody', seconds = Number(process.argv[3]) || 45, screen = process.argv[4] ?? 'home';
await alone();
const model = await standInModel(), bridge = await startBridge({ llm: model.url });
const g = what === 'phone' || what === 'hour' ? await openGlasses(bridge.base, { wait: what === 'phone' }) : null;
let page = g?.page, browser = g?.browser;
const asked = {};
const count = (p) => p.on('request', (r) => { const route = new URL(r.url()).pathname.replace(/^\/k\/[^/]+\//, ''); asked[route] = (asked[route] ?? 0) + 1; });
try {
  if (what === 'hour') {
    // the clock is put in before the page's own script runs, so the page is loaded once more with it
    await page.clock.install(); count(page);
    await page.goto(bridge.base, { waitUntil: 'commit' });
    const ready = () => page.evaluate(() => document.getElementById('st').textContent === 'Ready.');
    for (let i = 0; i < 200 && !await ready(); i++) { await page.clock.runFor(100); await sleep(20); }
    await page.clock.runFor(5000); await sleep(200);
    await g.clear(); for (const k of Object.keys(asked)) delete asked[k];
    const before = model.seen.length;
    for (let i = 0; i < 720; i++) { await page.clock.runFor(5000); await sleep(15); }      // the answers of the bridge come in real time
    const calls = await g.calls(), by = {};
    for (const c of calls) { const b = by[c.method] ??= { calls: 0, wire: 0 }; b.calls++; b.wire += c.wire; }
    table(Object.entries(by).map(([call, b]) => ({ 'to the glasses in an hour': call, ...b })));
    table(Object.entries(asked).map(([route, n]) => ({ 'asked of the bridge in an hour': route, n })));
    table([{ 'asked of LM Studio in an hour': model.seen.length - before }]);
  } else {
    if (what === 'panel') {
      const { createRequire } = await import('node:module'), { chromium } = createRequire(import.meta.url)('playwright');
      browser = await chromium.launch(); page = await browser.newPage();
      await page.goto(`${bridge.base}panel#${screen}`);
    }
    await sleep(25000);                                                      // what the start left to do takes some 15 s, and would count twenty times over
    if (page) count(page);
    const cdp = page && await page.context().newCDPSession(page);
    await cdp?.send('Performance.enable'); await cdp?.send('HeapProfiler.collectGarbage');
    const metrics = async () => (cdp ? Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value])) : {});
    const a = used(bridge.child.pid), m = await metrics(), s = model.seen.length, began = performance.now();
    await sleep(seconds * 1000);
    const hour = 3600000 / (performance.now() - began), b = used(bridge.child.pid), n = await metrics(), per = (v) => Math.round(v * hour);
    table([{ what: what === 'panel' ? `panel, ${screen}` : what, 'bridge: processor s/h': Number(((b.ms - a.ms) * hour / 1000).toFixed(1)), 'wakes/h': per(b.wakes - a.wakes), threads: b.threads, 'memory MB': rssMb(bridge.child.pid), 'asked of LM Studio/h': per(model.seen.length - s),
      ...(page ? { 'page: processor s/h': Number(((n.TaskDuration - m.TaskDuration) * hour).toFixed(1)), 'its script s/h': Number(((n.ScriptDuration - m.ScriptDuration) * hour).toFixed(1)), 'layouts/h': per(n.LayoutCount - m.LayoutCount), 'styles/h': per(n.RecalcStyleCount - m.RecalcStyleCount), 'page heap MB': Number((n.JSHeapUsedSize / 2 ** 20).toFixed(1)) } : {}) }]);
    if (page) table(Object.entries(asked).map(([route, k]) => ({ route, 'an hour': per(k) })));
  }
} finally { await browser?.close(); await bridge.stop(); model.close(); }
