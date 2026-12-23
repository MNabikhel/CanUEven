// Every call to the glasses after each touch: node calls.mjs "question" tap down double. W=<folder> measures another copy.
const { alone, standInModel, startBridge, openGlasses, sleep } = await import(process.env.W ? process.env.W + '/test/measure/rig.mjs' : './rig.mjs');
await alone();
const model = await standInModel(), bridge = await startBridge({ llm: model.url, env: { STT_CMD: 'true' } });
const g = await openGlasses(bridge.base);
const show = (n, calls) => { console.log('--', n); for (const c of calls) if (c.end) console.log(String(Math.round(c.end - calls[0].at)).padStart(5), c.method.slice(0, 16).padEnd(17), (c.name ?? '').padEnd(8), c.raw, c.wire, c.method.includes('text') ? c.text.slice(0, 110) : ''); };
try { for (const say of process.argv[2].split('|')) {
  await g.ask(say, 600); show(say, await g.calls());
  for (const s of process.argv.slice(3)) { await sleep(450); await g.touch(s, 400); show(s, await g.calls()); } }
} finally { await g.close(); await bridge.stop(); model.close(); }
