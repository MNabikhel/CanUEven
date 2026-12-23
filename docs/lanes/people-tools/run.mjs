// node docs/lanes/people-tools/run.mjs file.txt   — one sentence a line; lines: !tap !double !up !down, or @env KEY=VAL (first lines), # comment
import fs from 'node:fs';
import { startRig } from './rig.mjs';
const lines = fs.readFileSync(process.argv[2], 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
const r = await startRig({ name: 'me' });
const out = (s) => console.log(String(s).replace(/^/gm, '    ').replace(/\n    \[drawn picture.*$/m, ' [+picture]'));
let n = 0, pic = process.argv[3];
for (const l of lines) {
  if (l.startsWith('!api ')) { const [, route, ...b] = l.split(' '); console.log('API', route, JSON.stringify(await r.api(route, b.length ? JSON.parse(b.join(' ')) : undefined)).slice(0, 300)); continue; }
  if (l.startsWith('!')) { const f = { '!tap': 'tap', '!double': 'doubleTap', '!up': 'swipeUp', '!down': 'swipeDown' }[l]; console.log(l); out(await r[f]()); continue; }
  n++;
  const before = r.asked.length;
  let shown = await r.say(l), how = '';
  if (r.took === null) { shown = await r.say(l, { hold: true }); how = ' (by HOLD: tap did something else)'; if (r.took === null) how = ' (NEITHER tap nor hold starts the mic)'; }
  console.log(`\n${n}. "${l}"${how}  ${r.took ? (r.took - 0.9).toFixed(1) : '-'}s${r.asked.length > before ? ' ->MODEL' : ''}`);
  out(shown);
  if (pic) await r.png(`${pic}-${n}.png`);
}
if (r.errors.length) console.log('PAGE ERRORS', r.errors);
await r.close();
