// What goes to the glasses in ordinary uses: one table. node test/measure/t-uses.mjs [use ...]
// Each use runs in a process of its own, with a bridge and a browser of its own, and is tried again when
// the browser is killed (a computer short of memory). DUMP=1 prints every call. Apps are in t-apps.mjs.
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { open, row, standInModel, startBridge, chromium, fakeSpeech } from './traffic.mjs';

const SHORT = 'Paris is the capital of France.';
const LONG = Array.from({ length: 24 }, (_, i) => `Point ${i + 1}: the river runs past the old town and under many stone bridges on its way to the sea.`).join(' ');
const sound = async (g, second) => g.page.evaluate((s) => {
  for (let k = 0; k < 5; k++) {
    const p = new Uint8Array(6400), v = new DataView(p.buffer), t = s % 60, on = t < 20 && !((t * 5 + k) % 20 >= 16);
    if (on) for (let i = 0; i < 6400; i += 2) v.setInt16(i, Math.round(6000 * Math.sin(i / 14) * (0.6 + 0.4 * Math.sin(i / 997 + k))), true);
    window.rig.sound(p);
  }
}, second);
async function talk(g, seconds) { for (let s = 0; s < seconds; s++) { await sound(g, s); await g.run(1000, 1000); } }
async function listen(g, add, words) {
  const name = words === 'listen along' ? 'listen along' : 'captions';
  await g.ask(words, 2000); await g.take(); await g.do('tap'); await g.run(3000, 500); add(`${name}: start`, await g.take());
  await talk(g, 1800); add(`${name}, first 30 min (speech 20 s, silence 40 s)`, await g.take(), 30);
  await g.do('tap'); await g.run(2000, 500); await g.do('tap'); await g.run(2000, 500); await g.take();
  await talk(g, 1790); add(`${name}, next 30 min`, await g.take(), 30);
}
async function answer(g, add, name, swipes) {
  await g.take(); await g.page.evaluate(() => window.askText('Where is the river?'));
  await g.page.waitForFunction(() => document.getElementById('st').textContent === 'Answered.', null, { timeout: 90000 });
  await g.run(2000, 500); add(name, await g.take());
  if (!swipes) return;
  for (let i = 0; i < swipes; i++) { await g.do('down'); await g.run(600, 200); }
  add(`${name}: ${swipes} swipes down`, await g.take());
  for (let i = 0; i < swipes; i++) { await g.do('up'); await g.run(600, 200); }
  add(`${name}: ${swipes} swipes up`, await g.take());
}
const USES = {
  short: { real: true, model: { reply: SHORT }, run: (g, add) => answer(g, add, 'short answer', 0) },
  long: { real: true, model: { reply: LONG, wordMs: 33 }, run: (g, add) => answer(g, add, 'long answer (streamed)', 5) },
  left: { model: { reply: SHORT }, async run(g, add) { await g.ask('Where is the river?', 4000); await g.take(); await g.run(3600000, 2000); add('an answer left on the display, 1 h', await g.take(), 60); } },
  home: { async run(g, add) { await g.take(); await g.run(3600000, 2000); add('first screen, 1 h', await g.take(), 60); } },
  timer: { async run(g, add) {
    await g.take(); await g.ask('set a timer for ten minutes', 2000); add('timer: start', await g.take());
    await g.run(600000 - 2000, 500); add('timer, 10 min counting', await g.take(), 10);
    await g.run(40000, 500); add('timer ringing, 40 s', await g.take(), 40 / 60);
    await g.run(600000, 1000); add('timer left ringing, 10 more min', await g.take(), 10);
  } },
  timerhome: { async run(g, add) { await g.ask('set a timer for ten minutes', 2000); await g.do('double'); await g.run(2000, 250); await g.take(); await g.run(480000, 1000); add('first screen with a timer running, 8 min', await g.take(), 8); } },
  remind: { async run(g, add) { await g.take(); await g.ask('remind me in 30 minutes to call Sam', 2000); add('reminder: set', await g.take()); await g.run(1798000, 1000); add('reminder, 30 min waiting', await g.take(), 30); } },
  focus: { async run(g, add) {
    await g.take(); await g.ask('start a focus session', 3000); add('focus: start', await g.take());
    await g.run(1497000, 1000); add('focus work, 25 min', await g.take(), 25);
    await g.run(310000, 500); add('focus rest, 5 min', await g.take(), 5);
    await g.run(600000, 1000); add('focus waiting for a tap, 10 min', await g.take(), 10);
  } },
  background: { async run(g, add) {
    await g.do('sys', 5); await g.run(2000, 500); await g.take(); await g.run(3600000, 2000); add('app in the background, 1 h', await g.take(), 60);
    await g.do('sys', 4); await g.run(3000, 500); add('back to the front', await g.take());
  } },
  case: { async run(g, add) {
    const dev = (o) => g.do('device', { sn: 'x', connectType: 'connected', ...o });
    await dev({ isWearing: true }); await dev({ isInCase: true, isWearing: false }); await g.run(2000, 500); await g.take();
    await g.run(3600000, 2000); add('glasses in the case, 1 h', await g.take(), 60);
    await dev({ isInCase: false, isWearing: true }); await g.run(3000, 500); add('out of the case', await g.take());
  } },
  captions: { run: (g, add) => listen(g, add, 'start captions') },
  along: { run: (g, add) => listen(g, add, 'listen along') },
};

const one = process.env.ONE_USE;
if (one) {
  const use = USES[one], rows = [];
  const llm = await standInModel({ firstMs: 50, wordMs: 5, ...use.model }), bridge = await startBridge({ llm: llm.url, node: fakeSpeech }), browser = await chromium.launch();
  try {
    const g = await open(bridge.base, browser, { fake: !use.real });
    await use.run(g, (name, calls, min) => {
      rows.push(row(name, calls, min));
      if (process.env.DUMP) { console.log(`--- ${name}`); for (const c of calls) console.log(c.t % 10000000, c.method.slice(0, 9), c.name ?? '', c.wire, c.hash, (c.text || '').replace(/\n/g, '\\n').slice(0, 100)); }
    });
    if (g.errors.length) console.log(g.errors);
    console.log(`ROWS ${JSON.stringify(rows)}`);
  } finally { await browser.close(); await bridge.stop(); llm.close(); }
  process.exit(0);
}
const all = [];
for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(USES)) {
  for (let tries = 0; ; tries++) {
    for (let i = 0; os.freemem() < Number(process.env.MEASURE_FREE || 2e9) && i < 200; i++) await new Promise((r) => setTimeout(r, 3000));
    const out = await new Promise((done) => {
      const child = spawn(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, ONE_USE: name } });
      let text = ''; child.stdout.on('data', (d) => { text += d; }); child.stderr.on('data', (d) => { text += d; });
      child.on('exit', () => done(text));
    });
    const rows = /^ROWS (.*)$/m.exec(out);
    if (rows) { if (process.env.DUMP) console.log(out); all.push(...JSON.parse(rows[1])); console.log(rows[1]); break; }
    if (tries > 30) { console.log(name, 'failed', out.slice(-2000)); break; }
    await new Promise((r) => setTimeout(r, 5000));
  }
}
console.table(all);
