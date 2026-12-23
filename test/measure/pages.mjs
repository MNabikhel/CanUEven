// The page on the phone and the page on the computer: requests, bytes, and ms until they can be used.
//   node test/measure/pages.mjs [phone|computer] [times]
import { alone, standInModel, startBridge, openGlasses, median, table, KEY } from './rig.mjs';
import { createRequire } from 'node:module';

const which = process.argv[2] ?? 'phone', times = Number(process.argv[3] ?? 5);
const WIFI = { offline: false, latency: Number(process.env.MEASURE_LATENCY ?? 20), downloadThroughput: 2.5e6, uploadThroughput: 1.2e6 };   // 20 Mbit/s and 20 ms: ordinary Wi-Fi. MEASURE_LATENCY: a longer way, such as "From anywhere"
await alone();
const model = await standInModel(), bridge = await startBridge({ llm: model.url, env: { STT_CMD: 'true' } });
const { chromium } = createRequire(import.meta.url)('playwright'), rows = [];
try {
  for (const again of [false, true]) for (let i = 0; i < times; i++) {
    let g, page;
    if (which === 'phone') { g = await openGlasses('about:blank', { wait: false, throttle: 4 }); page = g.page; } else { const browser = await chromium.launch(); page = await browser.newPage(); g = { close: () => browser.close() }; }
    const cdp = await page.context().newCDPSession(page); await cdp.send('Network.enable');
    if (which === 'phone') await cdp.send('Network.emulateNetworkConditions', WIFI);
    const url = which === 'phone' ? bridge.base : `http://localhost:${bridge.port}/k/${KEY}/panel`;
    const usable = () => (which === 'phone' ? page.waitForFunction(() => document.getElementById('st')?.textContent === 'Ready.') : page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => !b.disabled && b.offsetParent && b.onclick) && document.readyState === 'complete'));
    if (again) { await page.goto(url); await usable(); }
    let bytes = 0, requests = 0, api = 0;
    cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; }); cdp.on('Network.requestWillBeSent', (e) => { requests++; if (!/\.js|panel$|\/$/.test(e.request.url)) api++; });
    const began = performance.now(); await page.goto(url, { waitUntil: 'commit' }); await usable();
    rows.push({ again, usable: Math.round(performance.now() - began), painted: Math.round(await page.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0)), requests, api, kB: Math.round(bytes / 1000) });
    await g.close();
  }
  for (const again of [false, true]) table([Object.fromEntries(Object.keys(rows[0]).map((k) => [k, k === 'again' ? again : median(rows.filter((r) => r.again === again).map((r) => r[k]))]))]);
} finally { await bridge.stop(); model.close(); }
