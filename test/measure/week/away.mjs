// The model put away and LM Studio away, many times over: each time it is loaded once, and questions answer again.
import os from 'node:os';
import path from 'node:path';
import { standIns, bridge, sleep } from './load.mjs';
const tree = new URL('../../../bridge', import.meta.url).pathname;
const stand = await standIns(tree);
const b = await bridge(tree, stand, { dir: path.join(process.env.OUT || os.tmpdir(), 'data-away') });
const bad = [], counts = { putAway: 0, gone: 0 };
const health = async () => (await b.call('GET', 'health')).json;
const first = await b.sample();
for (let i = 0; i < Number(process.env.N || 30); i++) {
  const before = stand.lm.loads;
  if (i % 2) { stand.lm.down = true; const h = await health(); if (h.llm.ok) bad.push(`${i} gone but ok`); await b.call('POST', 'ask-text', { text: 'why is the sea salty' }); stand.lm.down = false; counts.gone++; }
  stand.lm.loaded = false; counts.putAway++;
  for (let k = 0; k < 3; k++) await health();                        // three signs of life: one load
  for (let k = 0; k < 100 && !stand.lm.loaded; k++) await sleep(50);
  const x = await b.call('POST', 'ask-text', { text: 'why is the sea salty' });
  if (x.status !== 200) bad.push(`${i} ${x.status} ${x.text.slice(0, 100)}`);
  if (stand.lm.loads - before !== 1) bad.push(`${i} loads ${stand.lm.loads - before} ${JSON.stringify((await health()).llm)}`);
}
const last = await b.sample();
console.log(JSON.stringify({ ...counts, loads: stand.lm.loads, fds: [first.fds, last.fds], heapMB: [first.heap, last.heap].map((n) => +(n / 1048576).toFixed(1)), problems: bad.length }));
console.log(bad.slice(0, 5).join('\n'));
await b.stop(); stand.close(); process.exit(0);
