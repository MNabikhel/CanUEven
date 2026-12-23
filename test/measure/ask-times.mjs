// Unfinished (speed-glasses). When each line of an answer arrives and when it is drawn.
import { alone, standInModel, startBridge, openGlasses, sleep } from './rig.mjs';
await alone();
const llm = await standInModel();
const bridge = await startBridge({ llm: llm.url });
const g = await openGlasses(bridge.base);
for (const q of ['What is the capital of France?','And how big is it?','what is the biggest river']) {
  await sleep(1500); await g.clear(); llm.seen.length = 0;
  const t = await g.page.evaluate((x) => { const n = performance.now(); window.askText(x); return n; }, q);
  const pre = performance.now();
  await sleep(2500);
  const lines = await g.lines();
  console.log(q, 'llm', llm.seen.map((s)=>[s.url, Math.round(s.at-pre)]));
  for (const l of lines) { console.log('  ', l.route.slice(0,30), Math.round(l.at-t), Math.round(l.answered-t)); for (const p of l.parts) console.log('     ', Math.round(p.at-t), p.text.slice(0,110).trim()); }
  for (const c of await g.calls()) console.log('   call', Math.round(c.at-t), Math.round(c.end-t), c.method, c.text.slice(0,200).replace(/.*"content":"/,'').slice(0,60));
}
await g.close(); await bridge.stop(); llm.close();
