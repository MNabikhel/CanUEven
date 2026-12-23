// Unfinished (speed-glasses). How long from a question to the model being asked, and with PROF=<folder> a CPU profile of the bridge.
// time from a question sent to the bridge until the model is asked
import { alone, standInModel, startBridge, sleep } from './rig.mjs';
await alone();
const llm = await standInModel({ firstMs: 0, wordMs: 0 });
const bridge = await startBridge({ llm: llm.url, node: process.env.PROF ? ['--cpu-prof', `--cpu-prof-dir=${process.env.PROF}`, '--cpu-prof-interval=200', "--import=data:text/javascript,process.on('SIGINT',()=>process.exit(0))"] : [], env: process.env.TRACE ? {} : {} });
await sleep(Number(process.env.WAIT || 1500));
for (const q of ['What is the capital of France?', 'And how big is it?', 'what is the biggest river', 'why is the sky blue', 'set a timer for five minutes','show my apps']) {
  llm.seen.length = 0; const t = performance.now();
  const r = await fetch(`${bridge.base}ask-text?stream=live&zone=UTC`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Tools': Buffer.from('{}').toString('base64') }, body: JSON.stringify({ text: q }) });
  const head = performance.now() - t; await r.text();
  console.log(q.padEnd(32), 'headers', head.toFixed(0), 'end', (performance.now() - t).toFixed(0), llm.seen.map((s) => `${s.url}@${(s.at - t).toFixed(0)}`).join(' '));
  await sleep(300);
}
await sleep(100);
if (process.env.PROF) { const { pid } = bridge.child; process.kill(pid, 'SIGINT'); await sleep(800); }
await bridge.stop(); llm.close();
