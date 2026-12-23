// UNFINISHED, never run: it needs two new options of startBridge in rig.mjs, "onAnswer" (called with the base address as
// soon as the bridge listens) and "until" ('ok': health.ok, 'hears': health.stt.ok).
// A start that has everything already, as the person at the computer sees it: until Home shows the code for the
// phone, until it says how things are, and how long the bridge stood still (it answers nobody then).
//   MEASURE_MODELS=<folder> node test/measure/screen.mjs [standard|better] [times] [on|off|silent]
// The last word is LM Studio's server: running, not running, or an address that takes the call and never answers.
// The browser is open already here. On a computer where it is not, BROWSER_MS (300) stands for its own start.
import net from 'node:net';
import { createRequire } from 'node:module';
import { alone, standInModel, startBridge, median, table, sleep } from './rig.mjs';

const [which = 'standard', times = '5', lm = 'on'] = process.argv.slice(2), browserMs = Number(process.env.BROWSER_MS ?? 300);
await alone();
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch(), model = await standInModel(), rows = [], held = new Set();
const silent = net.createServer((s) => { held.add(s); s.on('error', () => {}); }); await new Promise((r) => silent.listen(0, '127.0.0.1', r));
const llm = { on: model.url, off: 'http://127.0.0.1:1/v1', silent: `http://127.0.0.1:${silent.address().port}/v1` }[lm];
try {
  for (let i = 0; i < Number(times); i++) {
    const began = performance.now(), row = {};
    let page;
    // the page is opened as soon as the bridge listens, as start.mjs does; startBridge goes on until all is ready
    const b = await startBridge({ llm, script: 'app/launch.mjs', env: { START_LM_STUDIO: '0', ...(which === 'better' ? { BETTER_HEARING: '1' } : {}) }, until: lm === 'on' ? 'ok' : 'hears', async onAnswer(base) {
      row.answers = performance.now() - began;
      await sleep(browserMs);
      page = await browser.newPage();
      let worst = 0, on = true;
      const looking = (async () => { while (on) { const at = performance.now(); await fetch(`${base}glasses/timer.js`).then((r) => r.arrayBuffer(), () => {}); worst = Math.max(worst, performance.now() - at); await sleep(10); } })();
      await page.goto(`${base}panel`, { waitUntil: 'commit' });
      await page.waitForFunction(() => !document.getElementById('no-net').hidden || document.getElementById('qr').naturalWidth > 0, null, { polling: 20 });
      row['Home, code'] = performance.now() - began;
      await page.waitForFunction(() => window.performance.getEntriesByType('resource').some((r) => r.name.endsWith('/health') && r.responseEnd > 0), null, { polling: 20 });
      row['Home, state'] = performance.now() - began; on = false; await looking; row['stood still'] = worst;
    } });
    row['can hear'] = b.readyMs;
    rows.push(Object.fromEntries(['answers', 'Home, code', 'Home, state', 'can hear', 'stood still'].map((k) => [k, Math.round(row[k])])));
    await page.close(); await b.stop();
  }
  table(rows); table([Object.fromEntries(Object.keys(rows[0]).map((k) => [k, median(rows.map((r) => r[k]))]))]);
} finally { await browser.close(); model.close(); for (const s of held) s.destroy(); silent.close(); }
