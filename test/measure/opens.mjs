// Unfinished (speed-glasses).
// each included app: how long app-open takes, and whether another screen follows at once (then the first one was drawn for nothing)
import { alone, standInModel, startBridge, sleep } from './rig.mjs';
import fs from 'node:fs';
await alone();
const llm = await standInModel();
const bridge = await startBridge({ llm: llm.url });
await sleep(1500);
const names = fs.readdirSync(new URL('../../bridge/glassapps/included', import.meta.url));
const H = { 'Content-Type': 'application/json' };
for (const name of (process.env.APPS?.split(',') || names)) {
  const list = await (await fetch(`${bridge.base}ask-text?stream=live`, { method: 'POST', headers: { ...H, 'X-Tools': Buffer.from('{}').toString('base64') }, body: JSON.stringify({ text: `open ${name.replace(/-/g, ' ')}` }) })).text();
  const done = JSON.parse(list.trim().split('\n').at(-1));
  const id = done.tool?.app?.id;
  if (!id) { console.log(name, 'not opened', done.reply?.slice(0, 80), done.tool?.kind); continue; }
  const view = done.tool.view;
  const t = performance.now();
  const look = await Promise.race([fetch(`${bridge.base}do/app-look?s=${view.id}&n=${view.n}&lang=en`).then((r) => r.json()), sleep(1200).then(() => null)]);
  console.log(name.padEnd(16), 'first:', JSON.stringify(view.picture?.words ?? view.lines?.body ?? view.lines).slice(0, 50), '| next in 1.2s:', look ? `${Math.round(performance.now() - t)}ms ${JSON.stringify(look.picture?.words ?? look.lines?.body).slice(0, 50)}` : 'none');
  await fetch(`${bridge.base}do/app-close`, { method: 'POST', headers: H, body: JSON.stringify({ s: view.id }) });
}
// time of one open, again and again
const times = [];
for (let i = 0; i < 6; i++) {
  const t = performance.now();
  const r = await (await fetch(`${bridge.base}do/app-open`, { method: 'POST', headers: H, body: JSON.stringify({ id: process.env.ONE || 'score', lang: 'en' }) })).json();
  times.push(Math.round(performance.now() - t));
  if (r.view) await fetch(`${bridge.base}do/app-close`, { method: 'POST', headers: H, body: JSON.stringify({ s: r.view.id }) }); else console.log(r);
}
console.log('open again and again, ms', times);
await bridge.stop(); llm.close();
