// While a model writes an app, its first screen draws itself (builder/sketch.mjs): what the model is told, how the
// lines are read as they come, what the glasses and the screen Apps show, and a change that is said meanwhile.
// The model is a stand-in that sends its answer in pieces.
import { lookAgain } from './helpers.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sketchReader, sketchFrom, SKETCH_RULE } from '../builder/sketch.mjs';
import { instructions, readReply, EXAMPLES } from '../builder/prompt.mjs';
import { drawingProblems } from '../builder/drawing.mjs';
import { makeMaker } from '../builder/maker.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { checkShapes } from '../glassapps/picture.mjs';
import { readChatStream } from '../lib.mjs';
import { makeTools } from '../glasses/index.js';
import { sketchPicture, readyPicture, dimmed } from '../glasses/builder.js';
import { LINES, LINE_WIDTH, widthOf } from '../glasses/text.js';
import builder from '../features/builder.mjs';

const CODE = "app({\n  start(g) { this.n = g.load('n', 0); this.draw(g); },\n  draw(g) { g.draw({ shapes: [{ text: String(this.n), at: [288, 120], size: 90, bold: true, align: 'center' }], bottom: 'Tap: one more', words: `Count ${this.n}` }); },\n  tap(g) { this.n++; g.save('n', this.n); this.draw(g); },\n});";
const LINE = ['{"text":"4:00","at":[170,130],"size":60,"bold":true,"align":"center"}', '{"circle":[170,130,100],"line":15,"width":12}', '{"text":"泡几分钟？","at":[302,160],"size":28}'];
const block = (lines = LINE, end = 'END\n') => `SKETCH:\n${lines.join('\n')}\n${end}`;
const HEAD = 'NAME: Tea Timer\nABOUT: Counts down\n', FENCED = `\`\`\`js\n${CODE}\n\`\`\``;
const whole = (b = block()) => `${HEAD}${b}${FENCED}`;
const until = async (fn, ms = 15000) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error('that did not happen in time'); await new Promise((r) => { setTimeout(r, 5); }); } };

test('the model is told in one place, every example shows it, and a model here gets at most 600 letters more', () => {
  for (const short of [true, false]) {
    const all = instructions({ short }), without = all.replace(`${SKETCH_RULE}\n\n`, '').replace(/^SKETCH:\n(?:\{.*\n)+END\n/gm, '');
    assert.equal(all.split(SKETCH_RULE).length, 2); assert.doesNotMatch(without, /SKETCH/);
    if (short) assert.ok(all.length - without.length <= 600, `${all.length - without.length} letters more`);
  }
  for (const one of EXAMPLES.split('The wish: ').slice(1)) {
    const shapes = sketchFrom(one), lines = one.match(/^SKETCH:\n((?:\{.*\n)+)END\n```js$/m)[1].trim().split('\n');
    assert.equal(shapes.length, lines.length, 'every line of an example is a good one'); assert.ok(lines.length >= 4 && lines.length <= 12);
    assert.deepEqual(drawingProblems(shapes), {});
  }
});

test('the app is read the same with a sketch, without one, with a broken one, and with one behind the code', () => {
  const plain = readReply(`${HEAD}USES: a | b | to see\n${FENCED}`);
  assert.equal(plain.code, CODE);
  const uses = `${HEAD}USES: a | b | to see\n`;
  for (const [what, text] of Object.entries({
    good: `${uses}${block()}${FENCED}`, 'no end': `${uses}${block(LINE, '')}${FENCED}`, 'broken lines': `${uses}${block(['{"text":"4:', 'nothing', '{', '}', '[1,2'])}${FENCED}`, 'only the word': `${uses}SKETCH:\n${FENCED}`,
    'behind the code': `${uses}${FENCED}\n${block()}`, 'before the name': `${block()}${uses}${FENCED}`, 'in marks of its own': `${uses}\`\`\`json\n${block()}\`\`\`\n${FENCED}`, 'marks without a language': `${uses}\`\`\`\n${block()}\`\`\`\n${FENCED}`,
    'marks inside, no end': `${uses}SKETCH:\n\`\`\`json\n${LINE.join('\n')}\n\`\`\`\n${FENCED}`, 'plain marks around the code, no end': `${uses}${block(LINE, '')}\`\`\`\n${CODE}\n\`\`\``, 'lines of Windows': `${uses}${block()}${FENCED}`.replace(/\n/g, '\r\n'),
    'no marks around the code': `${uses}${block()}${CODE}`, 'words that look like the form': `${uses}${block(['{"text":"NAME: Other","at":[20,60]}', '{"text":"USES: x | y | z","at":[20,120]}', '{"text":"app({ no })","at":[20,180]}'])}${FENCED}`,
    'spread over lines': `${uses}SKETCH:\n{\n  "text": "NAME: Other",\n  "at": [1, 2]\n}\nEND\n${FENCED}`, '500 lines': `${uses}${block(Array(500).fill(LINE[1]))}${FENCED}`,
  })) assert.deepEqual(readReply(text), plain, what);
  const nameless = readReply(`${block()}${FENCED}`, { wish: 'a tea timer' }); assert.equal(nameless.about.name, 'Tea timer'); assert.equal(nameless.code, CODE);
  assert.equal(readReply(`${block()}QUESTION: Which tea?`).question, 'Which tea?');
});

test('it is read as it comes, in pieces of any size, cut anywhere', async () => {
  const text = whole();
  for (const size of [1, 7, 200]) {
    // the answer in pieces, and the network cuts what carries them in pieces too, also inside a Chinese character
    const events = []; for (let i = 0; i < text.length; i += size) events.push(`data: ${JSON.stringify({ choices: [{ delta: { content: text.slice(i, i + size) } }] })}\n\n`);
    const raw = new TextEncoder().encode(`${events.join('')}data: [DONE]\n\n`), r = sketchReader(), seen = [];
    const body = (async function* () { for (let i = 0; i < raw.length; i += size) yield raw.subarray(i, i + size); })();
    await readChatStream(body, ({ answer }) => { r.feed(answer); if (r.now && r.now.n !== seen.at(-1)?.n) seen.push(r.now); });
    assert.deepEqual(seen.at(-1).shapes, LINE.map((l) => JSON.parse(l)), `in pieces of ${size}`); assert.equal(seen.at(-1).last, 2);
    for (let i = 1; i < seen.length; i++) assert.ok(seen[i].n > seen[i - 1].n && seen[i].shapes.length > seen[i - 1].shapes.length);
    if (size < 200) assert.equal(seen.length, 2, 'two shapes first, then three');
  }
  // only lines that have ended, and nothing before the second good one
  const r = sketchReader(); r.feed(`${HEAD}SKETCH:\n${LINE[0]}\n${LINE[1]}`); assert.equal(r.now, null); r.feed(`${HEAD}SKETCH:\n${LINE[0]}\n${LINE[1]}\n`); assert.equal(r.now.shapes.length, 2);
});

test('a line that is no good is left out: broken, unreadable, over another, far too much', () => {
  const good = LINE.slice(0, 2), n = (...more) => sketchFrom(whole(block([...good, ...more]))).length;
  for (const bad of ['{"text":"x","at":[1', "{text:'x',at:[20,20]}", 'null', '3', '"x"', '[{"circle":[9,9,9]}]', '{"star":1}', '{"text":"x"}', '{"text":" ","at":[400,60]}', '{"text":{"a":1},"at":[400,60]}', '{"icon":"rocket","at":[400,60]}', '{"circle":[1e999,5,5]}', '{"circle":["1",2,3]}', '{"group":[]}',
    '{"text":"tiny","at":[400,60],"size":9}', '{"text":"over it","at":[172,132],"size":50,"align":"center"}', '{"text":"far out","at":[560,60],"size":60}', '{"box":[0,0,576,250],"fill":15}', `{"path":[${Array(3000).fill(1)}],"line":3}`, `{"group":${JSON.stringify(Array(11).fill({ circle: [9, 9, 3] }))},"at":[1,1]}`])
    assert.equal(n(bad), 2, bad.slice(0, 60));
  assert.equal(n('{"icon":"cup","at":[330,86],"size":56}'), 3);
  // a card that comes after its text goes under it
  const card = sketchFrom(whole(block(['{"text":"Breathe","at":[288,130],"size":44,"align":"center"}', '{"box":[120,70,336,120],"fill":2}']))); assert.deepEqual(card.map((s) => (s.box ? 'box' : s.text)), ['box', 'Breathe']);
  // what is not known is not passed on, and words stay words
  const [odd] = sketchFrom(whole(block(['{"text":"<img src=x onerror=alert(1)>","at":[20,60],"size":20,"onclick":"x","html":"<b>"}', LINE[1]]))); assert.deepEqual(odd, { at: [20, 60], size: 20, text: '<img src=x onerror=alert(1)>' });
  assert.deepEqual(sketchFrom(whole(block([LINE[0]]))), []); assert.deepEqual(sketchFrom(whole('')), []); assert.deepEqual(sketchFrom(`${HEAD}${FENCED}\n${block()}`), [], 'behind the code');
  const many = Array.from({ length: 500 }, (_, i) => `{"circle":[${20 + i},60,5]}`); assert.equal(sketchFrom(whole(block(many))).length, 12);
  assert.equal(sketchFrom(whole(block(LINE, ''))).length, 3, 'END forgotten: it ends where the code begins');
  assert.equal(sketchFrom(`${HEAD}${block(LINE, '')}const A = 1;\n${CODE}\n`).length, 3);
});

test('a long answer in many small pieces costs nothing: what was looked at is not looked at again', () => {
  // counted, not timed: how many letters are taken out of the answer in all
  let letters = 0;
  const feed = (text) => { const r = sketchReader(), real = String.prototype.slice; letters = 0; String.prototype.slice = function (a, b) { const s = real.call(this, a, b); letters += s.length; return s; }; try { for (let i = 1; i <= 100000; i += 25) r.feed(text.substring(0, i)); } finally { String.prototype.slice = real; } return r; };
  const app = whole() + `\n// ${'x'.repeat(70)}`.repeat(1500);
  assert.equal(feed(app).now.shapes.length, 3); assert.ok(letters < 5000, `${letters} letters`);
  feed('x'.repeat(100000)); assert.ok(letters < 100, 'one endless line'); feed('no sketch here\n'.repeat(7000)); assert.ok(letters < 200000, `${letters} letters`);
});

test('an answer that begins anew is read anew, and the number goes on rising', () => {
  const r = sketchReader(); r.feed(whole()); const { n } = r.now; assert.equal(r.now.shapes.length, 3);
  r.feed('NAME: x\n'); assert.equal(r.now, null); r.feed(whole(block([LINE[1], LINE[0]]))); assert.equal(r.now.shapes.length, 2); assert.ok(r.now.n > n);
  // notes that turn out to be thinking
  const t = sketchReader(); t.feed(`I could write\n${block([LINE[0], LINE[1]], '')}`); assert.equal(t.now.shapes.length, 2); t.feed(`NAME: Tea\n${block()}`.padEnd(400)); assert.equal(t.now.shapes.length, 3);
  assert.ok(sketchReader(7).n === 7);
});

// ---- the maker ----
/** A model that writes each answer in steps: next() lets it write on. answers: [[so far, so far, ..., all]] */
function workshop(answers, { cloud = true, now = Date.now } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-sketch-')), store = makeGlassStore(dir, { included: path.join(dir, 'none') });
  const w = { asked: 0, logs: [], workIq: false }, left = [...answers]; let go = null;
  const provider = { cloud, ask: async ({ onProgress, cancel }) => {
    w.asked++;
    const steps = left.shift();
    for (const [i, text] of steps.entries()) {
      onProgress({ thinking: '', answer: text });
      if (i < steps.length - 1) await new Promise((r, no) => { go = r; cancel.addEventListener('abort', () => no(new Error('stopped')), { once: true }); });
    }
    return { model: 'made-up', message: { content: steps.at(-1) } };
  } };
  const runner = { open: async () => {}, close() {}, openNow: () => [], drop() {}, fault: () => null };
  let queue = Promise.resolve();
  const maker = makeMaker({ store, runner, now, log: (...x) => w.logs.push(x), builder: () => ({ provider, service: w.service ?? 'anthropic', workIq: w.workIq, local: w.local }), inTurn: (fn) => (queue = queue.then(fn)) });
  const next = async () => { await until(() => go); const f = go; go = null; f(); await new Promise((r) => { setTimeout(r, 5); }); };
  const writes = () => until(() => go);
  const begin = maker.begin; maker.begin = (request, how = {}) => begin(request, { tapped: true, ...how });      // these press for their builds
  return Object.assign(w, { dir, store, maker, next, writes, settled: (id) => until(() => { const n = maker.news(id); return n.state !== 'building' && n; }) });
}
const HALF = `${HEAD}SKETCH:\n${LINE[0]}\n${LINE[1]}\n`, FAULTY = whole().replace('this.n++;', 'nothing.there;');

test('the sketch comes with the news only when it has changed, stays through a correction, and goes with the job; the model is not asked more often', async () => {
  const w = workshop([[HEAD, HALF, whole().slice(0, -10), FAULTY], [HEAD, whole()]]), { id } = w.maker.begin('a tea timer');
  await w.writes(); assert.equal(w.maker.news(id).sketch, 0); assert.equal(w.maker.news(id).drawn, undefined); assert.equal(w.maker.sketch(id), null);
  await w.next(); await w.writes(); const two = w.maker.news(id); assert.equal(two.drawn.shapes.length, 2); assert.equal(two.sketch, two.drawn.n);
  assert.equal(w.maker.news(id, { sketch: two.sketch }).drawn, undefined, 'the page has these already'); assert.equal(w.maker.jobs()[0].drawn, undefined); assert.equal(w.maker.jobs()[0].sketch, two.sketch);
  await w.next(); await w.writes(); const three = w.maker.news(id, { sketch: two.sketch }); assert.equal(three.drawn.shapes.length, 3); assert.ok(three.sketch > two.sketch);
  await w.next(); await w.writes(); const fixing = w.maker.news(id); assert.equal(fixing.step, 'fixing'); assert.equal(fixing.sketch, three.sketch, 'the first one stays');
  await w.next(); const ready = await w.settled(id); assert.equal(ready.state, 'ready'); assert.equal(ready.sketch, undefined); assert.equal(w.maker.sketch(id), null); assert.equal(w.asked, 2);
  assert.doesNotMatch(lookAgain(() => fs.readdirSync(w.dir, { recursive: true }).map(String).filter((f) => fs.statSync(path.join(w.dir, f)).isFile()).map((f) => fs.readFileSync(path.join(w.dir, f), 'utf8'))).join('\n'), /SKETCH|泡几分钟/, 'nothing of it is saved');
});

test('no sketch: none was written, a change, a question, a refusal, a stop, "forget everything"', async () => {
  const none = workshop([[`${HEAD}${FENCED.slice(0, 40)}`, `${HEAD}${FENCED}`], [HALF, whole()]]), { id } = none.maker.begin('a tea timer');
  await none.writes(); assert.equal(none.maker.news(id).sketch, 0); await none.next(); assert.equal((await none.settled(id)).state, 'ready');
  none.maker.begin('bigger', { id }); await none.writes(); assert.equal(none.maker.news(id).sketch, 0, 'a change has none'); await none.next(); await none.settled(id); assert.equal(none.asked, 2);
  const asks = workshop([[HALF, `${HALF}QUESTION: Which tea?`], [HEAD, HALF, whole()]]), q = asks.maker.begin('a tea timer');
  await asks.writes(); const { sketch } = asks.maker.news(q.id); assert.ok(sketch); await asks.next(); assert.equal((await asks.settled(q.id)).state, 'asking'); assert.equal(asks.maker.news(q.id).sketch, 0);
  asks.maker.answer(q.id, 'green'); await asks.writes(); assert.equal(asks.maker.news(q.id).sketch, 0, 'not the one from before the question'); await asks.next(); await asks.writes(); assert.ok(asks.maker.news(q.id).sketch > sketch); await asks.next(); await asks.settled(q.id); assert.equal(asks.asked, 2);
  const cannot = workshop([[HALF, `${HALF}CANNOT: There is no scale.`]]), c = cannot.maker.begin('weigh my tea'); await cannot.next(); assert.equal((await cannot.settled(c.id)).state, 'failed'); assert.equal(cannot.maker.news(c.id).sketch, 0);
  for (const stop of [(m, x) => m.drop(x), (m) => m.forget('everything')]) {
    const s = workshop([[HALF, whole()]]), job = s.maker.begin('a tea timer'); await s.writes(); assert.ok(s.maker.sketch(job.id)); s.maker.later(job.id, 'make it blue', 'en');
    stop(s.maker, job.id); assert.deepEqual(s.maker.news(job.id), { id: job.id, state: 'stopped' }); assert.equal(s.maker.sketch(job.id), null); assert.equal(s.maker.waits(), 0); assert.throws(() => s.maker.goOn(job.id));
  }
});

// ---- on the glasses: the tool, the feature and the maker together ----
function glasses(w, clock) {
  const g = { drawn: [], pictures: [], posts: [] }, ctx = { maker: w.maker, cfg: { builder: { provider: { cloud: true }, service: 'anthropic' } }, lang: 'en', features: [] };
  const tools = makeTools({ draw: (t, _, p) => { g.drawn.push(t); if (p) { const { words, ...rest } = p, key = JSON.stringify(rest); if (key !== g.pictures.at(-1)?.key) g.pictures.push({ key, at: clock.now, words, ...rest }); } }, now: () => clock.now,
    get: async (route) => { const [name, q] = route.split('?'); return name === 'builder-news' ? JSON.parse(JSON.stringify(builder.phone['GET builder-news'](ctx, { query: new URLSearchParams(q) }))) : {}; },
    post: async (name, body) => { g.posts.push([name, body]); const f = builder.phone[`POST ${name}`]; if (!f) throw new Error('not in this check'); return f(ctx, { body }); }, hear: async () => false, deaf() {} });
  const pass = async (s) => { for (let i = 0; i < s; i++) { clock.now += 1000; tools.tick(); await new Promise((r) => { setTimeout(r, 3); }); } };
  const say = async (text) => { tools.away(); ctx.about = tools.about; const asked = await builder.match(text, ctx); if (!asked) return null; const { reply, tool } = await builder.run(asked, ctx); if (tool) tools.take(tool); await new Promise((r) => { setTimeout(r, 3); });
    if (tool?.do === 'offer') { clock.now += 2000; tools.tap(); await new Promise((r) => { setTimeout(r, 20); }); }      // a cloud service builds: the wearer presses
    return { asked, reply }; };
  return Object.assign(g, { tools, pass, say, ctx, on: () => g.drawn.at(-1), shows: () => g.pictures.at(-1) });
}
const wordsOf = (p) => p.shapes.flatMap((s) => (s.text !== undefined ? [s.text] : []));

test('the glasses: today\'s screen first, then the sketch, a change said meanwhile, then the app itself, and Down makes the change', async () => {
  const clock = { now: 1e6 }, w = workshop([[HEAD, HALF, whole().slice(0, -10), whole()], [HEAD, whole().replace('Tap: one more', 'Tap: go')]], { now: () => clock.now }), g = glasses(w, clock);
  await g.say('make me an app that times my tea'); await w.writes(); await g.pass(4);
  assert.ok(wordsOf(g.shows()).includes('Building your app'));
  await w.next(); await g.pass(6); assert.ok(wordsOf(g.shows()).includes('Sketch')); assert.ok(wordsOf(g.shows()).includes('Sent to Anthropic')); assert.ok(!wordsOf(g.shows()).includes('Building your app')); assert.equal(g.shows().bottom, 'Tap: stop   Double tap: hide');
  assert.match(g.shows().words, /Building your app[^]*The wish goes to Anthropic/, 'the words version');
  // an ordinary sentence is none; one about the app is kept
  assert.equal(await g.say('what time is it'), null);
  g.tools.take({ kind: 'builder', do: 'watch', id: w.maker.jobs()[0].id, lang: 'en' }); await g.pass(4);
  assert.match((await g.say('make it blue')).reply, /^Then: make it blue\./); const said = await g.say('make the number bigger'); assert.equal(said.asked.do, 'then'); assert.equal(w.asked, 1);
  assert.ok(wordsOf(g.shows()).includes('Then: make the number bigger')); assert.match(g.on(), /Then: make the number bigger/); await g.pass(5); assert.ok(!wordsOf(g.shows()).some((x) => /^Then/.test(x)), 'three seconds'); assert.doesNotMatch(g.on(), /Then/);
  await w.next(); await g.pass(4); assert.ok(wordsOf(g.shows()).includes('泡几分钟？'));
  await w.next(); const { id } = await w.settled(w.maker.jobs()[0]?.id ?? w.store.list()[0].id); await g.pass(4);
  const ready = g.shows(); assert.equal(ready.bottom, 'Tap: open   Down: make that change'); assert.deepEqual(wordsOf(ready), ['0', 'Then: make the number bigger', 'Ready']); assert.equal(ready.shapes[0].light, undefined, 'full brightness'); assert.match(ready.words, /"Tea Timer" is ready\./);
  await g.pass(30); assert.equal(w.asked, 1, 'never by itself');
  g.tools.down(); g.tools.down(); await w.writes(); await g.pass(4); assert.equal(w.asked, 2); assert.equal(g.posts.filter(([n]) => n === 'builder-then').length, 1); assert.ok(wordsOf(g.shows()).includes('Changing your app')); assert.equal(w.maker.job(id).request, 'make the number bigger'); assert.equal(w.maker.waits(), 0);
  await w.next(); await w.settled(id); await g.pass(4); assert.equal(g.shows().bottom, 'Tap: open   Double tap: later'); assert.match(g.shows().words, /is changed/);
});

test('at most one picture every two seconds, however quickly the shapes come', async () => {
  const clock = { now: 1e6 }, many = Array.from({ length: 12 }, (_, i) => `{"circle":[${40 + 40 * i},120,15]}`); let n = 0;
  const g = { pictures: [] }, tools = makeTools({ draw: (_, __, p) => { const key = JSON.stringify(p.shapes); if (key !== g.pictures.at(-1)?.key) g.pictures.push({ key, at: clock.now }); }, now: () => clock.now, get: async (route) => { if (!route.startsWith('builder-news')) return {}; const r = sketchReader(); r.feed(whole(block(many.slice(0, 2 + n)))); n = Math.min(10, n + 1); return { id: 'a', state: 'building', step: 'writing', sketch: r.now.n, drawn: r.now }; }, post: async () => ({}), deaf() {} });
  tools.take({ kind: 'builder', do: 'watch', id: 'a', lang: 'en' });
  for (let i = 0; i < 400; i++) { clock.now += 100; tools.tick(); if (i % 10 === 0) await new Promise((r) => { setTimeout(r, 1); }); }
  assert.ok(g.pictures.length > 10); for (let i = 1; i < g.pictures.length; i++) assert.ok(g.pictures[i].at - g.pictures[i - 1].at >= 2000);
});

test('a change is kept only for the app on the display; Tap and Double tap forget it; one that cannot start says why', async () => {
  const setUp = async () => { const clock = { now: 1e6 }, w = workshop([[HALF, whole()], [whole()]], { now: () => clock.now }), g = glasses(w, clock); await g.say('make me an app that times my tea'); await w.writes(); await g.pass(4); return { clock, w, g, id: w.maker.jobs()[0].id }; };
  const a = await setUp(); a.g.tools.close(); assert.equal(await a.g.say('make it blue'), null, 'closed: as today');
  const c = await setUp(); assert.equal(await c.g.say('undo that'), null); 
  for (const how of ['tap', 'close']) { const d = await setUp(); await d.g.say('make it blue'); await d.w.next(); await d.w.settled(d.id); assert.equal(d.w.maker.waits(), 1); assert.match(builder.held(d.g.ctx).en, /a change you asked for/); await d.g.pass(4); d.g.tools[how](); await d.g.pass(1); assert.equal(d.w.maker.waits(), 0); assert.equal(d.w.asked, 1); }
  const e = await setUp(); e.g.ctx.features = [{ name: 'list', match: async () => ({}) }]; assert.equal(await e.g.say('make it blue'), null, 'it belongs to something else');
  // said while Work IQ is on: the app is marked, and no cloud service gets the change later
  const f = await setUp(); f.w.workIq = true; assert.match((await f.g.say('make it blue')).reply, /Work IQ/, 'there is no model here: refused'); assert.equal(f.w.maker.job(f.id).then, '');
  f.w.local = { cloud: false, ask: async () => ({ model: 'here', message: { content: whole() } }) }; f.g.tools.take({ kind: 'builder', do: 'watch', id: f.id, lang: 'en' }); await f.g.pass(1); await f.g.say('make it blue'); f.w.workIq = false; await f.w.next(); await f.w.settled(f.id); assert.equal(f.w.store.stays(f.id), true);
  f.w.local = null; await f.g.pass(4); f.g.tools.down(); await f.g.pass(2); assert.match(f.g.on(), /could not be changed[^]*Work IQ/i); assert.equal(f.w.asked, 1); assert.doesNotMatch(JSON.stringify(f.w.logs), /blue/);
});

test('the pictures can be read: nothing over the sketch, no brighter than it may be, in every language, and as words', async () => {
  const sketches = [LINE, ['{"text":"Groceries","at":[16,24],"size":26,"bold":true}', '{"text":"3 left","at":[560,24],"size":22,"align":"right"}', '{"text":"Milk","at":[60,70],"size":28}', '{"text":"Bread","at":[60,230],"size":28}'], ['{"text":"37","at":[288,120],"size":150,"bold":true,"align":"center"}', '{"text":"俯卧撑","at":[288,220],"size":28,"align":"center"}'], ['{"text":"3","at":[30,52],"size":68}', '{"path":[24,229,552,229]}']];
  const light = (s) => (s.group ? Math.max(...s.group.map(light)) : Math.max(...['light', 'line', 'fill'].map((k) => s[k] ?? 0)));
  for (const lines of sketches) for (const [label, sent, then] of [['Sketch', 'Sent to Anthropic', 'Then: count down from 50'], ['草图', '已发送给 Anthropic', '然后：从50开始倒数'], ['草圖', '', '']]) for (const step of ['writing', 'trying', 'fixing']) for (const note of [then, '']) {
    const { now } = (() => { const r = sketchReader(); r.feed(whole(block(lines))); return r; })(), p = sketchPicture({ ...now, step, beat: 3, label, sent, then: note, bottom: 'x' }), own = p.shapes.slice(0, now.shapes.length);
    assert.deepEqual(checkShapes(p.shapes).odd, []); assert.deepEqual(own.map(({ light: _, line, fill, ...s }) => s), now.shapes.map(({ light: _, line, fill, ...s }) => s), 'true size and place');
    own.forEach((s, i) => assert.ok(light(s) <= (step === 'writing' && i === now.last ? 11 : 7) && light(s) > 0));
    const { over, hidden, off, small } = drawingProblems(p.shapes); assert.deepEqual([over, off, small, note ? undefined : hidden], [undefined, undefined, undefined, undefined], `${lines[0]} ${label} ${note}`);
    for (const x of [label, sent, note].filter(Boolean)) assert.ok(wordsOf(p).includes(x));
  }
  assert.deepEqual(dimmed({ circle: [1, 1, 1] }, 7), { circle: [1, 1, 1], line: 7 }); assert.deepEqual(dimmed({ area: [1, 1, 2, 2, 3, 3] }, 7).fill, 7); assert.deepEqual(dimmed({ box: [1, 1, 1, 1], fill: 0 }, 7).fill, 0); assert.equal(dimmed({ group: [{ text: 'x', at: [1, 1] }] }, 7).group[0].light, 7);
  const first = { shapes: [{ text: '0', at: [288, 120], size: 90 }], bottom: 'Tap: one more' }; assert.deepEqual(readyPicture({ first, bottom: 'b' }), { shapes: first.shapes, bottom: 'b' });
  const long = 'make the number in the middle of the ring a good deal bigger and the words under it smaller so that I can read it';
  for (const lang of ['en', 'zh', 'zh-Hant']) for (const news of [{ state: 'building', step: 'fixing', request: long, to: 'Anthropic', then: long }, { state: 'ready', name: 'A name that is really forty letters long', first, then: long }, { state: 'ready', name: 'Tea', first }]) {
    const drawn = [], tools = makeTools({ draw: (t) => drawn.push(t), get: async () => ({ id: 'a', ...news }), post: async () => ({}), deaf() {} }); tools.take({ kind: 'builder', do: 'watch', id: 'a', lang }); await new Promise((r) => { setTimeout(r, 5); }); tools.tick();
    const lines = drawn.at(-1).split('\n'); assert.ok(lines.length <= LINES && lines.every((l) => widthOf(l) <= LINE_WIDTH), drawn.at(-1)); if (lang !== 'en') assert.match(lines.at(-1), /[\u4e00-\u9fff]/);
  }
});

test('the screen Apps asks for the shapes only when their number has changed', async () => {
  const { makeOwnApps } = await import('../panel/builder.js'), els = {}, was = globalThis.document, asked = [], painted = [];
  const pen = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 1 }) : k === 'fillText' ? (t) => painted.push(t) : () => {}), set: () => true });
  const el = (tag = '') => { const kids = []; return { tag, value: '', textContent: '', dataset: {}, style: {}, kids, childNodes: kids, contains: () => false, append(...x) { kids.push(...x); }, replaceChildren(...x) { kids.splice(0, kids.length, ...x); }, setAttribute() {}, addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, focus() {}, add() {}, options: [], children: [], classList: { add() {}, remove() {}, toggle() {} }, getContext: () => pen }; };
  const $ = (id) => (els[id] ??= el()), all = (e) => [e, ...(e.kids ?? []).flatMap((k) => (typeof k === 'string' ? [] : all(k)))];
  globalThis.document = { createElement: el, getElementsByName: () => [], querySelector: () => null, activeElement: null, body: null }; const style = globalThis.getComputedStyle; globalThis.getComputedStyle = () => ({ color: '#0f0' });
  try {
    const { builderView, makeBuilder } = await import('../builder/model.mjs'); let jobs = [{ id: 'a', name: 'tea', request: 'tea', state: 'building', step: 'writing', sketch: 0 }];
    const get = async (name) => { asked.push(name); return name.startsWith('own-apps-sketch') ? { sketch: { n: jobs[0].sketch, shapes: [{ text: '<b>4:00</b>', at: [100, 100] }, { circle: [100, 100, 50] }], last: 1 } } : { apps: [], jobs: [...jobs], putAway: 0, builder: builderView({}, makeBuilder({}, { cloud: false })), ideas: [], connectors: [], has: [] }; };
    const own = makeOwnApps({ $, get, post: async () => ({}), call() {}, say() {}, buildPage() {}, tryIt() {}, typedEnter: () => false }), wait = () => new Promise((r) => { setTimeout(r, 2); });
    const fetched = () => asked.filter((x) => x.startsWith('own-apps-sketch')).length, box = () => all($('app-now')).find((e) => e.className === 'own-shots');
    await own.refresh(); await wait(); assert.equal(fetched(), 0); assert.equal(box().hidden, true);
    jobs = [{ ...jobs[0], sketch: 2 }]; await own.refresh(); await wait(); assert.equal(fetched(), 1); assert.equal(box().hidden, false); assert.ok(painted.includes('<b>4:00</b>'), 'painted as words'); assert.ok(all(box()).some((e) => e.textContent === 'Sketch'));
    await own.refresh(); await wait(); assert.equal(fetched(), 1); jobs = [{ ...jobs[0], sketch: 3 }]; await own.refresh(); await wait(); assert.equal(fetched(), 2);
    jobs = [{ ...jobs[0], sketch: 0, step: 'waiting' }]; await own.refresh(); await wait(); assert.equal(box().hidden, true);
  } finally { globalThis.document = was; globalThis.getComputedStyle = style; }
});

test('a sketch written inside the marks of the code is taken out, and words that start like code are not code', () => {
  const plain = readReply(`${HEAD}USES: a | b | to see\n${FENCED}`);
  assert.deepEqual(readReply(`${HEAD}USES: a | b | to see\n\`\`\`js\n${block()}${CODE}\n\`\`\``), plain);
  assert.equal(sketchFrom(`${HEAD}let me draw it first:\nclass of tea: green\n${block()}${FENCED}`).length, 3);
});

test('a change said while an app was made is gone after ten minutes and with a new conversation; "$&" in it stays as said', async () => {
  let t = 1e6; const make = async () => { const w = workshop([[HALF, whole()]], { now: () => t }), { id } = w.maker.begin('a tea timer'); await w.writes(); w.maker.later(id, 'make it $& blue', 'en'); await w.next(); await w.settled(id); return { w, id }; };
  const a = await make(); assert.equal(a.w.maker.news(a.id).then, 'make it $& blue'); t += 11 * 60000; assert.equal(a.w.maker.news(a.id).then, ''); assert.equal(a.w.maker.waits(), 0); assert.throws(() => a.w.maker.goOn(a.id));
  const b = await make(); b.w.maker.forget('idle'); assert.equal(b.w.maker.waits(), 1, 'only time ran out'); b.w.maker.forget('new'); assert.equal(b.w.maker.waits(), 0);
  const clock = { now: 1e6 }, c = workshop([[HALF, whole()]], { now: () => clock.now }), g = glasses(c, clock); await g.say('make me an app that times my tea'); await c.writes(); await g.pass(4);
  const cid = c.maker.jobs()[0].id; c.maker.later(cid, 'make it $& blue', 'en'); await c.next(); await c.settled(cid); await g.pass(6); assert.ok(wordsOf(g.shows()).includes('Then: make it $& blue'));
});

test('"what do you know about me?" names a waiting change also while another app is made', async () => {
  const w = workshop([[HALF, whole()], [HEAD, whole()]]), { id } = w.maker.begin('a tea timer'); await w.writes(); w.maker.later(id, 'make it blue', 'en'); await w.next(); await w.settled(id);
  w.maker.begin('a book list'); await w.writes(); assert.match(builder.held({ maker: w.maker }).en, /being built[^]*a change you asked for/);
});

test('an app that is ready says so over its first picture, which else looks as if it were open: new, changed, and with a change or an idea beside it', async () => {
  const first = { shapes: [{ text: '0', at: [288, 120], size: 90 }], words: 'It is 0' }, name = 'Bin Day';
  for (const [lang, news, want] of [
    ['en', {}, ['"Bin Day" is ready.']], ['en', { change: true }, ['"Bin Day" is changed.']], ['zh', {}, ['“Bin Day”做好了。']], ['zh-Hant', { change: true }, ['「Bin Day」改好了。']],
    ['en', { idea: 'show the week' }, ['Idea: show the week', 'Ready']], ['en', { change: true, then: 'make it bigger' }, ['Then: make it bigger', 'Changed']], ['zh', { idea: '显示一周' }, ['建议：显示一周', '做好了']],
    ['en', { name: 'A name that is so long that no line of the glasses has room for all of it' }, ['Ready']],
  ]) {
    let on = null; const tools = makeTools({ draw: (text, full, picture) => { on = picture; }, get: async () => ({ id: 'a', state: 'ready', name, first, ...news }), post: async () => ({}), deaf() {} });
    tools.take({ kind: 'builder', do: 'watch', id: 'a', lang }); await new Promise((r) => { setTimeout(r, 5); }); tools.tick();
    assert.deepEqual(on.shapes.filter((x) => x.text).map((x) => x.text), ['0', ...want]); const { over, off, small } = drawingProblems(on.shapes); assert.deepEqual([over, off, small], [undefined, undefined, undefined], want[0]);
  }
});

test('on the ready screen the change that waits stands where it covers nothing of the app', () => {
  const first = { shapes: [{ text: 'Tea', at: [30, 22], size: 36 }] }, bar = readyPicture({ first, then: 'Then: bigger', bottom: 'b' }).shapes.find((s) => s.box);
  assert.ok(bar.box[1] > 150, 'at the lower edge, under nothing'); assert.equal(readyPicture({ first: { shapes: [{ text: '0', at: [288, 120], size: 90 }] }, then: 't', bottom: 'b' }).shapes.find((s) => s.box).box[1], 0);
});

test('a change said while an app was made goes to the company of that moment or to none: the swipe after a change of service sends nothing', async () => {
  const w = workshop([[HALF, whole()], [whole()]]), { id } = w.maker.begin('a tea timer');
  await w.writes(); w.maker.later(id, 'make it blue', 'en'); await w.next(); await w.settled(id);
  w.service = 'openai'; assert.throws(() => w.maker.goOn(id), /settings were just changed/i); assert.equal(w.asked, 1);
});

test('a long wish is read to its end on the glasses before a tap sends it', async () => {
  const clock = { now: 1e6 }, posts = [], draws = [];
  const wish = Array.from({ length: 70 }, (_, i) => `word${i}`).join(' ');
  const tools = makeTools({ draw: (t) => draws.push(t), now: () => clock.now, get: async () => ({}), post: async (name) => { posts.push(name); return { late: true }; }, deaf() {} });
  tools.take({ kind: 'builder', do: 'offer', ticket: 't', wish, to: 'OpenAI', ask: wish, lang: 'en' });
  assert.match(draws.at(-1), /word0 [^]*more words\)[^]*the rest/);
  for (let i = 0; i < 9 && !draws.at(-1).includes('word69'); i++) { clock.now += 2000; tools.tap(); await new Promise((r) => { setTimeout(r, 3); }); }
  assert.match(draws.at(-1), /word69[^]*Tap: build it/); assert.deepEqual(posts, [], 'the taps on the way only turned the page');
  clock.now += 2000; tools.tap(); await new Promise((r) => { setTimeout(r, 10); }); assert.deepEqual(posts, ['builder-start']);
});
