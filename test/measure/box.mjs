// Unfinished (speed-glasses). How long a locked box takes to open and to show the first screen.
import { openBox } from '../../bridge/glassapps/box.mjs';
import fs from 'node:fs';
const code = fs.readFileSync(new URL('../../bridge/glassapps/included/score/app.js', import.meta.url), 'utf8');
for (let i = 0; i < 6; i++) {
  const t = performance.now(); let shown = 0;
  const box = openBox({ code, on: { show: () => { shown ||= performance.now() - t; } } });
  await box.ready; const ready = performance.now() - t;
  await box.event('start');
  console.log('ready', ready.toFixed(0), 'start', (performance.now() - t).toFixed(0), 'shown', shown.toFixed(0));
  box.end(); await new Promise((r) => setTimeout(r, 100));
}
