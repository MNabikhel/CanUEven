// What goes to the glasses in ordinary uses: the real page in Chromium, a stand-in for the Even app that
// notes every call. This file is what t-uses.mjs shares. Calls, pictures and bytes do not depend on the
// machine. Bytes: "raw" is what the page hands over; "lz4" is pictures after LZ4 (Even's SDK says it
// compresses them), text as it is.
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { standInModel, startBridge, lz4Size, BRIDGE } from './rig.mjs';

const require = createRequire(path.join(BRIDGE, 'package.json'));
const { chromium } = require('playwright');

function evenApp({ lz4 }) {
  const lz4Size = new Function(`return ${lz4}`)(), text = new TextEncoder();
  const rig = window.rig = { calls: [], busy: 0 };
  const send = (data) => window._listenEvenAppMessage({ type: 'listen_even_app_data', method: 'evenHubEvent', data });
  rig.event = (type, jsonData = {}) => send({ type, jsonData });
  rig.tap = () => rig.event('sysEvent'); rig.double = () => rig.event('sysEvent', { eventType: 3 });
  rig.up = () => rig.event('textEvent', { containerID: 1, containerName: 'main', eventType: 1 });
  rig.down = () => rig.event('textEvent', { containerID: 1, containerName: 'main', eventType: 2 });
  rig.sys = (eventType) => rig.event('sysEvent', { eventType });
  rig.sound = (bytes) => send({ type: 'audioEvent', jsonData: { audioPcm: bytes } });
  rig.device = (status) => window._listenEvenAppMessage({ type: 'listen_even_app_data', method: 'deviceStatusChanged', data: status });
  window.flutter_inappwebview = { async callHandler(name, raw) {
    const { method, data } = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (method === 'getLocalStorage') return '{"asked":true,"tips":{"timer":-1,"list":-1,"more":-1,"hold":-1,"leave":-1,"menu":-1,"help":-1,"forget":-1,"mandarin":-1},"closed":2}';
    if (method === 'getGlassesInfo' || method === 'getDeviceInfo') return { model: 'g2', sn: 'x' };
    if (!/Container|Image/.test(method)) { if (method === 'audioControl') rig.calls.push({ method, raw: 0, wire: 0, t: Date.now() }); return true; }
    const pic = method === 'updateImageRawData', bytes = pic ? Uint8Array.from(typeof data.imageData === 'string' ? atob(data.imageData) : data.imageData, (c) => (typeof c === 'string' ? c.charCodeAt(0) : c)) : text.encode(JSON.stringify(data));
    let h = 0; for (const b of bytes) h = (h * 31 + b) >>> 0;
    rig.calls.push({ method, raw: bytes.length, wire: pic ? lz4Size(bytes) : bytes.length, name: data.containerName, hash: h, t: Date.now(), text: pic ? '' : (data.content ?? (data.textObject || []).map((o) => o.content).join(' | ')),
      boxes: data.textObject && Object.fromEntries(data.textObject.map((o) => [o.containerName, o.content])), whole: data.textObject && JSON.stringify(data) });
    return method === 'createStartUpPageContainer' ? 0 : pic ? 'success' : true;
  } };
  const get = window.fetch;
  window.fetch = async (route, init) => {
    const long = /app-look|stage-wait/.test(String(route));                 // long polls: not waited for
    (rig.open ??= new Map()); const id = (rig.n = (rig.n || 0) + 1); rig.open.set(id, String(route));
    if (!long) rig.busy++;
    try {
      const r = await get(route, init);
      if (!(r.headers.get('content-type') || '').includes('ndjson')) { const body = await r.arrayBuffer(); return new Response(r.status === 204 ? null : body, { status: r.status, headers: r.headers }); }
      rig.busy++;
      const [mine, theirs] = r.body.tee();
      (async () => { const reader = mine.getReader(); for (;;) { if ((await reader.read().catch(() => ({ done: true }))).done) break; } rig.busy--; })();
      return new Response(theirs, { status: r.status, headers: r.headers });
    } finally { rig.open.delete(id); if (!long) rig.busy--; }
  };
}

export async function open(base, browser, { fake = true } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  if (fake) await page.clock.install({ time: new Date('2026-12-22T10:00:07') });
  await page.addInitScript(evenApp, { lz4: lz4Size.toString() });
  await page.goto(base, { waitUntil: 'commit' });
  const g = {
    page, errors, context,
    async settle() { for (let i = 0; i < 2000; i++) { if (!await page.evaluate(() => window.rig.busy)) return; await new Promise((r) => setTimeout(r, 3)); } },
    async run(ms, step = 1000) { for (let done = 0; done < ms; done += step) { if (fake) { await page.clock.runFor(Math.min(step, ms - done)); } else await new Promise((r) => setTimeout(r, step)); await g.settle(); } },
    do: (what, arg) => page.evaluate(([w, a]) => window.rig[w](a), [what, arg]),
    ask: async (t, ms = 4000) => { await page.evaluate((x) => { window.askText(x); }, t); await g.settle(); await g.run(ms, 250); },
    take: () => page.evaluate(() => window.rig.calls.splice(0)),
    lens: () => page.evaluate(() => document.getElementById('lens').textContent),
  };
  if (fake) { for (let i = 0; i < 100 && !await page.evaluate(() => document.getElementById('st')?.textContent === 'Ready.').catch(() => false); i++) await g.run(200, 200); }
  else await page.waitForFunction(() => document.getElementById('st').textContent === 'Ready.');
  await g.run(1500, 250);
  return g;
}
/** same: sent although the glasses hold exactly that already (a text, a picture, or a whole page). */
export function row(use, calls, minutes) {
  const d = calls.filter((c) => c.method !== 'audioControl');
  const on = new Map(); let same = 0, sameBytes = 0, page = '';
  for (const c of d) {
    if (c.boxes) {
      if (c.whole === page && [...Object.entries(c.boxes)].every(([n, v]) => on.get(n) === v) && ![...on.keys()].some((n) => n.startsWith('#'))) { same++; sameBytes += c.wire; }
      page = c.whole; on.clear();
      for (const [n, v] of Object.entries(c.boxes)) on.set(n, v);
      continue;
    }
    const picture = c.method === 'updateImageRawData', key = picture ? `#${c.name}` : c.name, value = picture ? c.hash : c.text;
    if (on.get(key) === value) { same++; sameBytes += c.wire; }
    on.set(key, value);
  }
  return { use, calls: d.length, pages: d.filter((c) => /PageContainer/.test(c.method)).length, pictures: d.filter((c) => c.method === 'updateImageRawData').length, texts: d.filter((c) => c.method === 'textContainerUpgrade').length,
    raw: d.reduce((n, c) => n + c.raw, 0), lz4: d.reduce((n, c) => n + c.wire, 0), same, 'same B': sameBytes, mic: calls.length - d.length,
    ...(minutes ? { 'calls/min': +(d.length / minutes).toFixed(1), 'lz4/min': Math.round(d.reduce((n, c) => n + c.wire, 0) / minutes) } : {}) };
}
export const fakeSpeech = ['--import', pathToFileURL(path.join(BRIDGE, 'test', 'fixtures', 'fake-transformers-hook.mjs')).href];
export { standInModel, startBridge, chromium };
