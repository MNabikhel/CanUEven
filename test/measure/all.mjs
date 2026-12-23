// One table of what a person waits for, in under a minute, to compare two branches:
//   node test/measure/all.mjs                    this copy of CanUEven
//   node test/measure/all.mjs --save before.json     ... and keep the numbers
//   node test/measure/all.mjs --against before.json  ... and show them beside the kept ones
// Needs Playwright with Chromium. The spoken question also needs espeak-ng, ffmpeg and the standard speech model
// (bridge/models, or MEASURE_MODELS=<folder>); without them that part is left out, and the table says so.
// Compare only numbers from the same computer, with nothing else running on it.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { alone, standInModel, startBridge, openGlasses, spoken, speak, sleep, median, BRIDGE } from './rig.mjs';

const option = (name) => { const i = process.argv.indexOf(name); return i < 0 ? '' : process.argv[i + 1]; };
const models = process.env.MEASURE_MODELS || path.join(BRIDGE, 'models');
const has = (program, arg) => !spawnSync(program, [arg], { stdio: 'ignore' }).error;
const hears = fs.existsSync(path.join(models, 'Xenova', 'whisper-base')) && has('espeak-ng', '--version') && has('ffmpeg', '-version');
const FIRST_MS = 350, now = {}, put = (name, list, unit = 'ms') => { now[name] = { value: Math.round(median([list].flat())), unit }; };

await alone();
const model = await standInModel({ firstMs: FIRST_MS }), bridge = await startBridge({ llm: model.url, models: hears ? models : undefined, env: hears ? {} : { STT_CMD: 'true' } });
let g;
try {
  put('start: the page answers', bridge.answersMs); put(`start: all ready${hears ? '' : ' (without speech)'}`, bridge.readyMs);
  const opens = performance.now(); g = await openGlasses(bridge.base, { wait: false });
  await g.page.waitForFunction(() => document.getElementById('st').textContent === 'Ready.', null, { timeout: 30000 }); put('phone page: Ready', performance.now() - opens); await g.still();
  const asks = async (text) => {                                             // a typed question: the way to the model, and from its first word to the display
    await g.still(900); await g.clear(); const before = model.seen.length, s = await g.ask(text), line = (await g.lines()).find((l) => l.route.startsWith('ask-text')), first = line.parts.find((p) => p.text.includes('"answer"'));
    const shown = (await g.calls()).find((c) => c.text?.includes('"content":"Paris')), chat = model.seen.slice(before).filter((r) => r.url === '/v1/chat/completions');
    return { way: first.at - line.at - FIRST_MS * chat.length, display: shown.end - first.at, chats: chat.length, wire: s.wire };
  };
  const typed = []; for (const q of ['Tell me about Paris', 'What is the capital of France', 'Which river runs through Paris']) typed.push(await asks(q));
  put('question: way to the model and back, without its own time', typed.map((t) => t.way)); put('question: first word from the model until on the display', typed.map((t) => t.display));
  put('question: requests to the model', typed.map((t) => t.chats), ''); put('question: to the glasses', typed.map((t) => t.wire), 'bytes');
  if (hears) {
    const sound = spoken('What is the capital of France, and how many people live there?'), said = []; for (let i = 0; i < 3; i++) said.push(await speak(g, sound));
    put('spoken: hearing', said.map((s) => s.hearing)); put('spoken: last word until first word of the answer', said.map((s) => s.all));
  }
  const touch = async (name, s) => { put(`${name}: first change`, s.first); put(`${name}: all there`, s.last); put(`${name}: to the glasses`, s.wire, 'bytes'); await sleep(450); };
  await touch('back to the first screen', await g.touch('double', 600));
  await touch('timer asked for', await g.ask('Set a timer for ten minutes', 600)); await g.touch('double', 500); await sleep(450);
  await touch('app opened (Score)', await g.ask('Open Score', 600)); await touch('app: a tap', await g.touch('tap', 600)); await g.touch('double', 500); await sleep(450);
  await touch('list of apps asked for', await g.ask('Show my apps', 600)); await touch('list of apps: a swipe', await g.touch('down', 600));
  if (g.errors.length) console.log('errors on the page:', g.errors);
} finally { await g?.close(); await bridge.stop(); model.close(); }

const old = option('--against') ? JSON.parse(fs.readFileSync(option('--against'), 'utf8')) : null;
console.table(Object.fromEntries([...new Set([...Object.keys(old ?? {}), ...Object.keys(now)])].map((k) => [k, { ...(old ? { before: old[k]?.value ?? '-' } : {}), now: now[k]?.value ?? '-', unit: (now[k] ?? old[k]).unit }])));
if (!hears) console.log('The spoken question was left out: it needs espeak-ng, ffmpeg and the standard speech model (see the top of this file).');
if (option('--save')) fs.writeFileSync(option('--save'), JSON.stringify(now, null, 1));
