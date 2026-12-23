// What the encoder's memory arena is worth. Switching it off on computers with 12 GB or less was tried (commit
// "the speech model keeps about 0.6 GB less memory") and taken back: about 0.7 GB less memory, but about 0.3 s more
// for a short question (16% of the hearing, 4 cores). This compares the two only on a tree with that commit
// (loadSparingly in bridge/speech.mjs): the real bridge with the real
// standard speech model, told that the computer has 8 GB (arena off) or 64 GB (arena on), one after the other.
// Each recording is timed until the model is asked (hearing done) and until the answer is back; the bridge's
// memory is read after the questions and 10 s later. One run is one pair; alternate with "off-first". Linux only.
//   MEASURE_MODELS=<folder that holds Xenova/whisper-base> node test/measure/speech-arena.mjs <folder with short.f32 and long.f32> [off-first]
// The recordings are 16 kHz mono f32le, for example made with espeak-ng and ffmpeg.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { alone, standInModel, startBridge, median, sleep } from './rig.mjs';

const from = path.resolve(process.argv[2]);
const pcm = (name) => {
  const b = fs.readFileSync(path.join(from, `${name}.f32`)), f = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  const out = Buffer.alloc(f.length * 2);
  f.forEach((x, i) => out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x * 32767))), i * 2));
  return out;
};
const sounds = { short: pcm('short'), long: pcm('long') };
const hook = (gb) => `data:text/javascript,${encodeURIComponent(`import os from 'node:os'; import { syncBuiltinESMExports } from 'node:module'; os.totalmem = () => ${gb} * 2 ** 30; syncBuiltinESMExports();`)}`;
const mb = (pid) => Math.round(Number(fs.readFileSync(`/proc/${pid}/status`, 'utf8').match(/VmRSS:\s+(\d+)/)[1]) / 1024);

// processor time (user and system, ms) and page faults of the bridge so far: these move less than the clock when the computer is busy
const used = (pid) => { const f = fs.readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' '); return { faults: Number(f[7]), cpu: (Number(f[11]) + Number(f[12])) * 10 }; };

await alone();
const order = process.argv[3] === 'off-first' ? [8, 64] : [64, 8];
for (const gb of order) {
  const llm = await standInModel({ firstMs: 0, wordMs: 0 });
  const bridge = await startBridge({ llm: llm.url, env: { BETTER_HEARING: '0' }, node: ['--import', hook(gb)] });
  const ask = async (name) => {
    llm.seen.length = 0;
    const before = used(bridge.child.pid), t = performance.now();
    const r = await (await fetch(`${bridge.base}ask-audio`, { method: 'POST', body: sounds[name] })).json();
    const asked = llm.seen.find((s) => s.url === '/v1/chat/completions');
    if (!r.heard || !asked) throw new Error(`${name}: ${JSON.stringify(r)}`);
    const all = performance.now() - t, now = used(bridge.child.pid);
    return { heard: asked.at - t, all, cpu: now.cpu - before.cpu, faults: now.faults - before.faults };
  };
  await ask('short');                                                      // the first one after a start is not counted
  const got = { short: [], long: [] };
  for (let i = 0; i < 4; i++) for (const name of ['short', 'long']) got[name].push(await ask(name));
  const after = mb(bridge.child.pid);
  await sleep(10000);
  const row = { arena: gb > 12 ? 'on' : 'off', load: +os.loadavg()[0].toFixed(1), after, rest: mb(bridge.child.pid) };
  for (const [name, list] of Object.entries(got)) row[name] = Math.round(median(list.map((x) => x.heard)));
  for (const [name, list] of Object.entries(got)) row[`${name}All`] = Math.round(median(list.map((x) => x.all)));
  for (const [name, list] of Object.entries(got)) { row[`${name}Cpu`] = median(list.map((x) => x.cpu)); row[`${name}Faults`] = median(list.map((x) => x.faults)); }
  console.log(JSON.stringify(row));
  await bridge.stop();
  llm.close();
}
process.exit(0);
