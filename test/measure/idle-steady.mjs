// What CanUEven uses while nobody asks anything, and per request and per question. Unfinished measuring tool of
// lane "steady". node test/measure/idle-steady.mjs [alone,panel,glasses,full,requests,questions]   DUR=<seconds, 120>
// MEASURE_MODELS=<folder with the speech model>. Counts come from idle-preload.mjs inside the bridge.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { startBridge, standInModel, openGlasses, freePort, sleep } from './rig.mjs';

const DUR = Number(process.env.DUR || 120), SETTLE = Number(process.env.SETTLE || 20);
const preload = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), 'idle-preload.mjs')).href;
const want = (process.argv[2] || 'alone,panel,glasses,full,requests,questions').split(',');

/** Papers, kept things and two connections, all made up, in the data folder of a bridge. */
function setUp(dir) {
  const kept = path.join(dir, 'kept'); fs.mkdirSync(path.join(kept, 'papers'), { recursive: true });
  for (let i = 0; i < 50; i++) fs.writeFileSync(path.join(kept, 'papers', `${i.toString(16).padStart(12, '0')}.txt`), `${JSON.stringify({ name: `Paper ${i}`, kind: 'text', pages: 1, note: '', added: i, chars: 4000 })}\n${'word '.repeat(800)}`);
  fs.writeFileSync(path.join(kept, 'kept.json'), JSON.stringify({ on: true, items: Array.from({ length: 200 }, (_, i) => ({ id: `k${i}`, at: i, kind: 'said', text: `thing number ${i} to remember about something` })) }));
  fs.writeFileSync(path.join(kept, 'connectors.json'), JSON.stringify({ list: [{ id: 'example', name: 'Sample', kind: 'example', made: 1 }, { id: 'cal', name: 'Calendar', kind: 'calendar', made: 2, secret: { address: 'http://127.0.0.1:9/cal.ics' } }] }));
}

async function bridge({ setup = false } = {}) {
  const model = await standInModel({ firstMs: 20, wordMs: 1 }), sample = await freePort();
  const b = await startBridge({ llm: model.url, node: ['--import', preload], env: { SAMPLE_PORT: String(sample) } });
  if (setup) setUp(b.dir);
  return { ...b, model, take: (reset) => fetch(`http://127.0.0.1:${sample}/${reset ? 'reset' : ''}`).then((r) => r.json()), end: async () => { await b.stop(); model.close(); } };
}
const total = (map) => Object.values(map).reduce((a, b) => a + b, 0);
const top = (map, n = 12) => Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, n);

async function idle(name, { setup = false, open = null } = {}) {
  const b = await bridge({ setup });
  const page = open ? await open(b) : null;
  await sleep(SETTLE * 1000);
  const a = await b.take(true), asked = b.model.seen.length;
  await sleep(DUR * 1000);
  const z = await b.take(), hour = (n) => Math.round(n * 3600 / DUR);
  const row = { scenario: name, 'cpu s/h': +(hour(z.cpuMs - a.cpuMs) / 1000).toFixed(1), 'wakeups/h': hour(z.switches - a.switches), 'timers/h': hour(total(z.timers)), 'fs calls/h': hour(total(z.fs)),
    'to LM Studio/h': hour(b.model.seen.length - asked), 'other out/h': hour(total(z.out) - (b.model.seen.length - asked)), 'requests in/h': hour(total(z.in)), 'disk read KB/h': hour((z.io.read_bytes - a.io.read_bytes) / 1024),
    'disk write KB/h': hour((z.io.write_bytes - a.io.write_bytes) / 1024), 'read KB/h': hour((z.io.rchar - a.io.rchar) / 1024), 'written KB/h': hour((z.io.wchar - a.io.wchar) / 1024), 'rss MB': Math.round(z.rss / 1048576), threads: z.threads };
  console.log(JSON.stringify(row));
  for (const k of ['timers', 'fs', 'out', 'spawn', 'in']) console.log(`  ${k} (in ${DUR}s):`, JSON.stringify(top(z[k])));
  await page?.close(); await b.end();
}
const panel = async (b) => {
  const { chromium } = createRequire(import.meta.url)('playwright'), browser = await chromium.launch(), page = await browser.newPage();
  await page.goto(`${b.base}panel`);
  return { close: () => browser.close() };
};
const both = async (b) => { const p = await panel(b), g = await openGlasses(b.base); return { close: async () => { await p.close(); await g.close(); } }; };
const scenes = { both: () => idle('both pages, nothing set up', { open: both }), alone: () => idle('alone'), panel: () => idle('panel', { open: panel }), glasses: () => idle('glasses', { open: (b) => openGlasses(b.base) }),
  full: () => idle('full: set up, both pages', { setup: true, open: async (b) => { const p = await panel(b), g = await openGlasses(b.base); return { close: async () => { await p.close(); await g.close(); } }; } }),
  async requests() {
    for (const setup of [false, true]) {
      const b = await bridge({ setup }); await sleep(3000);
      for (const route of ['health', 'pc', 'pc/setup', 'apps', 'lmstudio', 'update', 'panel', '']) {
        await (await fetch(b.base + route)).arrayBuffer();
        await b.take(true); const asked = b.model.seen.length;
        for (let i = 0; i < 20; i++) await (await fetch(b.base + route)).arrayBuffer();
        const z = await b.take();
        console.log(JSON.stringify({ setup, route: route || '(glasses page)', 'fs/request': total(z.fs) / 20, 'LM Studio/request': (b.model.seen.length - asked) / 20, 'cpu ms/request': +((z.cpuMs) / 1).toFixed(0) }));
        if (total(z.fs)) console.log('   ', JSON.stringify(top(z.fs, 20).map(([k, n]) => [k, n / 20])));
      }
      await b.end();
    }
  },
  async questions() {
    for (const setup of [false, true]) {
      const b = await bridge({ setup }); await sleep(3000);
      const ask = async (i) => (await fetch(`${b.base}ask-text`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: `What is the capital of country number ${i}?` }) })).text();
      await ask(0); await b.take(true); const asked = b.model.seen.length, before = await b.take();
      for (let i = 1; i <= 10; i++) await ask(i);
      const z = await b.take();
      console.log(JSON.stringify({ setup, 'fs/question': total(z.fs) / 10, 'LM Studio/question': (b.model.seen.length - asked) / 10, 'written B/question': (z.io.wchar - before.io.wchar) / 10, 'disk write B/question': (z.io.write_bytes - before.io.write_bytes) / 10 }));
      console.log('   ', JSON.stringify(top(z.fs, 40).map(([k, n]) => [k, n / 10])));
      await b.end();
    }
  },
};
for (const s of want) await scenes[s]();
