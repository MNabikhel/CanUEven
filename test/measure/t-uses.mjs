import { open, row, standInModel, startBridge, chromium, fakeSpeech } from './traffic.mjs';
const which = process.argv.slice(2), want = (w) => !which.length || which.includes(w);
const llm = await standInModel({ firstMs: 50, wordMs: 5 });
const bridge = await startBridge({ llm: llm.url, node: fakeSpeech, env: {} });
const browser = await chromium.launch(), rows = [];
const dump = (calls) => { if (process.env.DUMP) for (const c of calls) console.log(c.t % 1000000, c.method.slice(0, 10), c.name ?? '', c.wire, c.hash, (c.text || '').replace(/\n/g, '\\n').slice(0, 90)); };
async function use(name, f) {
  const g = await open(bridge.base, browser);
  try { await f(g); } catch (e) { console.log(name, e.message); }
  if (g.errors.length) console.log(g.errors);
  await g.context.close();
}
const add = (name, calls, min) => { rows.push(row(name, calls, min)); console.log(JSON.stringify(rows.at(-1))); dump(calls); };
if (want('home')) await use('home', async (g) => { await g.take(); await g.run(3600000, 1000); add('first screen, 1 h', await g.take(), 60); });
if (want('timer')) await use('timer', async (g) => {
  await g.take(); await g.ask('set a timer for ten minutes', 2000); add('timer: start', await g.take());
  await g.run(600000 - 2000, 500); add('timer 10 min counting', await g.take(), 10);
  await g.run(40000, 500); add('timer ringing 40 s', await g.take(), 40 / 60);
  await g.run(600000, 1000); add('timer left ringing 10 more min', await g.take(), 10);
});
if (want('timerhome')) await use('th', async (g) => {
  await g.ask('set a timer for ten minutes', 2000); await g.do('double'); await g.run(2000, 250); await g.take();
  await g.run(480000, 1000); add('first screen with a timer running, 8 min', await g.take(), 8);
});
if (want('remind')) await use('remind', async (g) => {
  await g.take(); await g.ask('remind me in 30 minutes to call Sam', 2000); add('reminder (in 30 min): set', await g.take());
  await g.run(1800000 - 2000, 1000); add('reminder 30 min waiting', await g.take(), 30);
  await g.run(40000, 500); add('reminder ringing 40 s', await g.take(), 40 / 60);
});
if (want('focus')) await use('focus', async (g) => {
  await g.take(); await g.ask('start a focus session', 3000); add('focus: start', await g.take());
  await g.run(1500000 - 3000, 1000); add('focus work 25 min', await g.take(), 25);
  await g.run(310000, 500); add('focus rest 5 min', await g.take(), 5);
  await g.run(600000, 1000); add('focus waiting for tap 10 min', await g.take(), 10);
});
if (want('case')) await use('case', async (g) => {
  await g.do('sys', 5); await g.take(); await g.run(3600000, 1000); add('app in background, 1 h', await g.take(), 60);
  await g.do('sys', 4); await g.run(3000, 500); add('back to front', await g.take());
  const dev = (o) => g.do('device', { sn: 'x', connectType: 'connected', ...o });
  await dev({ isWearing: true }); await dev({ isInCase: true, isWearing: false }); await g.run(2000, 500); await g.take();
  await g.run(3600000, 1000); add('glasses in the case, 1 h', await g.take(), 60);
});
if (want('captions') || want('along')) for (const along of [false, true]) {
  if (!want(along ? 'along' : 'captions')) continue;
  await use('cap', async (g) => {
    await g.ask(along ? 'listen along' : 'start captions', 2000); await g.take(); await g.do('tap'); await g.run(3000, 500); add(`${along ? 'listen along' : 'captions'}: start`, await g.take());
    // 20 s of speech (tone bursts with short gaps), then 40 s of silence, again and again
    const minutes = Number(process.env.MINUTES || 29);
    for (let s = 0; s < minutes * 60; s++) {
      await g.page.evaluate((second) => {
        for (let k = 0; k < 5; k++) {
          const p = new Uint8Array(6400), v = new DataView(p.buffer), t = second % 60, on = t < 20 && !((t * 5 + k) % 20 >= 16);
          if (on) for (let i = 0; i < 6400; i += 2) v.setInt16(i, Math.round(6000 * Math.sin(i / 14) * (0.6 + 0.4 * Math.sin(i / 997 + k))), true);
          window.rig.sound(p);
        }
      }, s);
      await g.run(1000, 1000);
    }
    add(`${along ? 'listen along' : 'captions'} ${minutes} min (speech 20 s, silence 40 s)`, await g.take(), minutes);
    await g.run(1800000, 2000); add(`${along ? 'listen along' : 'captions'} after it went off, 30 min`, await g.take(), 30);
  });
}
console.table(rows);
await browser.close(); await bridge.stop(); llm.close();
