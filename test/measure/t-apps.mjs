// What goes to the glasses with each included app open for ten minutes, in real time (the apps' clocks
// are the computer's): five minutes as it opens, then one tap, then five more. Several pages at once.
// node test/measure/t-apps.mjs [app-folder ...]     MINUTES=5 (each half)   BATCH=10
import fs from 'node:fs';
import path from 'node:path';
import { open, row, standInModel, startBridge, chromium, fakeSpeech } from './traffic.mjs';
import { BRIDGE, sleep } from './rig.mjs';

const dir = path.join(BRIDGE, 'glassapps', 'included'), half = Number(process.env.MINUTES || 5), size = Number(process.env.BATCH || 10);
const apps = (process.argv.length > 2 ? process.argv.slice(2) : fs.readdirSync(dir)).map((id) => ({ id, name: JSON.parse(fs.readFileSync(path.join(dir, id, 'about.json'))).name }));
const llm = await standInModel({ firstMs: 50, wordMs: 5 }), rows = [];
for (let from = 0; from < apps.length; from += size) {
  const batch = apps.slice(from, from + size);
  for (let tries = 0; tries < 4; tries++) {
    const bridge = await startBridge({ llm: llm.url, node: fakeSpeech }), browser = await chromium.launch();
    try {
      const done = await Promise.all(batch.map(async (app) => {
        const g = await open(bridge.base, browser, { fake: false });
        await g.take(); await g.page.evaluate((t) => { window.askText(t); }, `open ${app.name}`);
        await sleep(half * 60000);
        const first = await g.take(), lens = (await g.lens()).replace(/\s+/g, ' ').slice(0, 60);
        await g.do('tap'); await sleep(half * 60000);
        const second = await g.take(), after = (await g.lens()).replace(/\s+/g, ' ').slice(0, 60);
        if (process.env.DUMP) for (const [n, calls] of [['open', first], ['tapped', second]]) { console.log(`--- ${app.id} ${n}`); for (const c of calls) console.log(c.t % 10000000, c.method.slice(0, 9), c.name ?? '', c.wire, c.hash, (c.text || '').replace(/\n/g, '\\n').slice(0, 100)); }
        return [{ ...row(`${app.id}: as opened`, first, half), lens }, { ...row(`${app.id}: after a tap`, second, half), lens: after }];
      }));
      rows.push(...done.flat()); for (const r of done.flat()) console.log(`ROW ${JSON.stringify(r)}`);
      break;
    } catch (e) { console.log(batch.map((a) => a.id).join(), e.message.split('\n')[0]); } finally { await browser.close().catch(() => {}); await bridge.stop(); }
  }
}
console.table(rows);
llm.close(); process.exit(0);
