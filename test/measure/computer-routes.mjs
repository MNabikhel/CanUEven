// What each address the computer's screens ask for costs, with much data: bytes, time in the bridge,
// and requests to LM Studio.   node test/measure/computer-routes.mjs [fast|slow|silent|absent]
import { start } from './computer.mjs';
import { alone, median, table, sleep } from './rig.mjs';

await alone();
const s = await start(process.argv[3] || 'fast'), rows = [];
await fetch(`${s.base}health`); await sleep(2000);
for (const route of ['health', 'lmstudio', 'settings', 'pc', 'pc/setup', 'apps', 'pc/own-apps', 'pc/own-apps-samples', 'pc/papers', 'pc/kept', 'pc/connect', 'pc/stage-talks', 'pc/cards', 'pc/words', 'pc/glassapps', 'pc/shortcut', 'update']) {
  const times = []; let bytes = 0, status = 0;
  const from = s.lm.seen.length;
  for (let i = 0; i < 5; i++) { const t = performance.now(), r = await fetch(s.base + route); bytes = (await r.arrayBuffer()).byteLength; status = r.status; times.push(performance.now() - t); }
  rows.push({ route, status, ms: Number(median(times).toFixed(1)), bytes, lmEach: (s.lm.seen.length - from) / 5 });
}
table(rows);
await s.stop();
