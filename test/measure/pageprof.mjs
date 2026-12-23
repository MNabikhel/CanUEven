// Unfinished (speed-glasses). A CPU profile of the glasses page for each sentence given: node pageprof.mjs "set a timer for five minutes"
import { alone, standInModel, startBridge, openGlasses, sleep } from './rig.mjs';
await alone();
const llm = await standInModel();
const bridge = await startBridge({ llm: llm.url });
const g = await openGlasses(bridge.base);
await g.ask('hello there');
const cdp = await g.page.context().newCDPSession(g.page);
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
for (const q of process.argv.slice(2)) {
  for (let i = 0; i < 2; i++) await g.do('double'), await g.still(900);
  await g.clear();
  await g.page.evaluate(() => { window.rig.long.length = 0; });
  await cdp.send('Profiler.start');
  const t = await g.page.evaluate((x) => { const n = performance.now(); window.askText(x); return n; }, q);
  await sleep(1200);
  const { profile: p } = await cdp.send('Profiler.stop');
  const nodes = new Map(p.nodes.map((n) => [n.id, n])); let at = p.startTime; const bursts = [];
  p.samples.forEach((s, i) => { at += p.timeDeltas[i]; const f = nodes.get(s).callFrame; if (['(idle)', '(program)'].includes(f.functionName)) return; let b = bursts.at(-1); if (!b || at - b.end > 6000) bursts.push(b = { start: at, end: at, fn: new Map() }); b.end = at; const k = `${f.functionName} ${f.url.split('/').pop().slice(0, 30)}:${f.lineNumber + 1}`; b.fn.set(k, (b.fn.get(k) || 0) + p.timeDeltas[i]); });
  console.log(q);
  for (const b of bursts) if (b.end - b.start > 4000) console.log('  burst at', Math.round((b.start - p.startTime) / 1000), 'for', Math.round((b.end - b.start) / 1000), [...b.fn].sort((a, z) => z[1] - a[1]).slice(0, 5).map(([k, v]) => `${k} ${Math.round(v / 1000)}`).join(' | '));
  for (const c of await g.calls()) console.log('   call', Math.round(c.at - t), Math.round(c.end - t), c.method, c.name ?? '', c.wire);
  for (const l of await g.lines()) console.log('   route', l.route.slice(0, 30), Math.round(l.at - t), Math.round(l.answered - t), l.parts.map((x) => Math.round(x.at - t)).join(','));
}
await g.close(); await bridge.stop(); llm.close();
