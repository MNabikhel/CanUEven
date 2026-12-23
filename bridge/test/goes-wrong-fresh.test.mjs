// A touch meant for the screen before does nothing on the one that has just taken its place; an app's reminder
// waits for what the wearer is in the middle of; a phone clock set back does not stop the asking.
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { makeTools } from '../glasses/index.js';
import { featureFor, featureRoute } from '../features/index.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
import { cardStore } from '../features/cards.mjs';
import { glassApps } from '../features/glassapps.mjs';
import takeback, { noteOrder } from '../features/takeback.mjs';
import { looksRight } from '../features/interpreter.mjs';
import { homeState } from '../panel/setup.js';
import { watched } from './fixtures/watch.mjs';

const NOW = Date.parse('2026-12-23T14:00:00Z');
const page = (answers = {}) => {
  const sent = [], gets = [];
  const p = { time: NOW, text: '', sent, gets };
  p.tools = makeTools({
    now: () => p.time, draw: (text) => { p.text = text; }, home: () => { p.text = 'HOME'; },
    post: async (route, body) => { sent.push(route); return answers[route]?.(body) ?? { ok: true }; },
    get: async (route) => { gets.push(route); return answers[route]?.() ?? {}; },
  });
  p.wait = async (ms) => { p.time += ms; p.tools.tick(); await new Promise((r) => setImmediate(r)); };
  return p;
};
const ring = async (p) => { p.tools.behind({ kind: 'timer', do: 'start', seconds: 60, label: 'tea' }); };
const offers = [
  ['a message to send', { kind: 'connect', id: 'a', connector: 'Mail', title: 'Send a message', lines: ['To: Sam', 'Text: hi'] }, 'connect-yes'],
  ['a reminder to set', { kind: 'reminders', do: 'set', id: 'b', text: 'Friday 9:00\ncall Sam' }, 'reminders-yes'],
  ['an app to make, which costs time', { kind: 'builder', do: 'offer', ticket: 't', ask: 'a score counter' }, 'builder-start'],
];
for (const [what, tool, route] of offers) {
  test(`a timer rings over ${what}: the second of two quick taps does not say yes`, async () => {
    const p = page();
    await ring(p);
    assert.equal(p.tools.take(tool), true);
    await p.wait(61000);
    assert.equal(p.tools.rings, true, p.text);
    await p.wait(1000);
    p.tools.tap(); await p.wait(250); p.tools.tap(); await p.wait(10);
    assert.deepEqual(p.sent.filter((r) => r === route), [], p.text);
    await p.wait(1000);
    p.tools.tap(); await p.wait(10);
    assert.ok(p.sent.includes(route), `a tap meant for it still says yes: ${p.sent}`);
  });
}

test('a tap or a double tap made for the screen before does not stop a timer that has just started to ring', async () => {
  for (const touch of ['tap', 'close']) {
    const p = page();
    p.tools.take({ kind: 'timer', do: 'start', seconds: 60, label: 'tea' });
    await p.wait(61000);
    await p.wait(100);
    p.tools[touch]();
    assert.equal(p.tools.rings, true, `${touch}: ${p.text}`);
    await p.wait(700);
    p.tools[touch]();
    assert.equal(p.tools.rings, false, `${touch}: ${p.text}`);
  }
});

test('the next timer that is up is not stopped by the second of two quick taps', async () => {
  const p = page();
  p.tools.take({ kind: 'timer', do: 'start', seconds: 60, label: 'tea' });
  p.tools.take({ kind: 'timer', do: 'start', seconds: 60, label: 'eggs' });
  await p.wait(61000); await p.wait(1000);
  p.tools.tap(); await p.wait(250); p.tools.tap();
  assert.equal(p.tools.rings, true, p.text);
});

// ---- an app's reminder ----
const due = (extra = {}) => ({ 'app-reminders': () => ({ reminders: [{ id: 'r', in: 5000 }] }), 'app-due': () => ({ name: 'Tea', text: 'stand up', lang: 'en' }), ...extra });

test('an app\'s reminder does not throw away "Which one?" or "Delete it?"', async () => {
  for (const tool of [{ kind: 'app', do: 'list', apps: [{ id: 'a', name: 'Score', group: 'fun' }] }, { kind: 'app', do: 'delete', ticket: 't', name: 'Score' }]) {
    const p = page(due());
    await p.wait(1000);
    p.tools.take({ ...tool, lang: 'en' });
    const asked = p.text;
    await p.wait(6000); await p.wait(1000);
    assert.equal(p.text, asked, tool.do);
    p.tools.close(); await p.wait(2000); await p.wait(1000);
    assert.match(p.text, /stand up/, `${tool.do}: it comes afterwards`);
  }
});

test('an app\'s reminder does not cut off what is being said to an app', async () => {
  let off = 0;
  const q = page();
  q.tools = makeTools({
    now: () => q.time, draw: (text) => { q.text = text; }, home: () => {}, hear: async () => true, deaf: () => { off++; },
    post: async (route) => (route === 'app-due' ? { name: 'Tea', text: 'stand up', lang: 'en' } : { view: { id: 's', n: 1, lines: ['Say it'], hear: 'h1' } }),
    get: (route) => (route.startsWith('app-look') ? new Promise(() => {}) : Promise.resolve({ reminders: [{ id: 'r', in: 5000 }] })),
  });
  await q.wait(1000);
  q.tools.take({ kind: 'app', do: 'run', app: { id: 'a', name: 'Talker' }, lang: 'en' });
  await q.wait(100); await q.wait(100);
  off = 0;
  await q.wait(6000); await q.wait(1000);
  assert.doesNotMatch(q.text, /stand up/);
  assert.equal(off, 0, 'the microphone stayed on');
});

test('reminders are still asked for after the phone clock is set back', async () => {
  const p = page();
  await p.wait(1000); await p.wait(11000);
  const before = p.gets.filter((r) => r === 'reminders-due').length;
  p.time -= 3600000;
  await p.wait(11000); await p.wait(11000);
  assert.ok(p.gets.filter((r) => r === 'reminders-due').length > before, `${before} ${p.gets}`);
});

test('a touch that was ignored is not taken back by Even\'s menu as if it had done something', async () => {
  const p = page();
  p.tools.take({ kind: 'timer', do: 'start', seconds: 60, label: 'tea' });
  await p.wait(61000); await p.wait(100);
  p.tools.tap(); p.tools.untap();
  assert.equal(p.tools.rings, true, p.text);
});

test('taps are not lost after the phone clock is set back', async () => {
  const p = page();
  await ring(p); await p.wait(61000); await p.wait(1000); p.tools.tap();
  p.time -= 3600000; await p.wait(1000);
  p.tools.take(offers[1][1]); await p.wait(2000); p.tools.tap(); await p.wait(10);
  assert.ok(p.sent.includes('reminders-yes'), `${p.sent}`);
});

test('the second of two quick taps does not stop a timer on "Which one should stop?" when the ring ends', async () => {
  const p = page();
  p.tools.take({ kind: 'timer', do: 'start', seconds: 600, label: 'eggs' });
  p.tools.take({ kind: 'timer', do: 'start', seconds: 900, label: 'rice' });
  p.tools.take({ kind: 'timer', do: 'start', seconds: 60, label: 'tea' });
  p.tools.take({ kind: 'timer', do: 'stop' });
  await p.wait(61000); await p.wait(1000);
  p.tools.tap(); await p.wait(250); p.tools.tap(); await p.wait(10);
  assert.match(p.text, /Eggs/); assert.match(p.text, /Rice/);
});

// every screen, not a list of some: a new one cannot be forgotten
test('a reminder covers the question before a cloud service hears anybody: the second of two quick taps does not say yes', async () => {
  let due = false;
  const p = page({ 'reminders-due': () => ({ due: due ? [{ id: 'r', at: NOW, label: 'call Sam' }] : [] }) });
  p.tools.take({ kind: 'interpreter', do: 'start', them: 'es', mine: 'en', online: 'OpenAI', lang: 'en' });
  assert.match(p.text, /over the internet/);
  due = true;
  await p.wait(11000); await p.wait(1000); await p.wait(1000);
  assert.match(p.text, /call Sam/);
  p.tools.tap(); await p.wait(200); p.tools.tap(); await p.wait(10);
  assert.match(p.text, /over the internet/);
});

test('"Which one?" and "Delete it?" keep a reminder waiting for a short while only, and come back after it', async () => {
  for (const tool of [{ kind: 'app', do: 'list', apps: [{ id: 'a', name: 'Score', group: 'fun' }] }, { kind: 'app', do: 'delete', ticket: 't', name: 'Score' }]) {
    const p = page(due());
    await p.wait(1000);
    p.tools.take({ ...tool, lang: 'en' });
    const asked = p.text;
    await p.wait(10000);
    assert.equal(p.text, asked, `${tool.do}: not at once`);
    await p.wait(12000); await p.wait(1000);
    assert.match(p.text, /stand up/, `${tool.do}: then it comes`);
    await p.wait(1000); p.tools.tap(); await p.wait(10);
    assert.equal(p.text, asked, `${tool.do}: and the question is there again`);
  }
});

test('an app\'s reminder is never lost: over every screen, in every order with a timer and a question, it is there until its OK', async () => {
  const which = { kind: 'app', do: 'list', apps: [{ id: 'a', name: 'Score', group: 'fun' }], lang: 'en' };
  const screens = {
    'which one': (p) => p.tools.take(which), 'delete it': (p) => p.tools.take({ kind: 'app', do: 'delete', ticket: 't', name: 'Score', lang: 'en' }),
    'a list': (p) => p.tools.take({ kind: 'list', do: 'start', title: 'Shopping', items: ['milk'], lang: 'en' }), nothing: () => {},
  };
  const events = {
    reminder: async (p) => { await p.wait(6000); await p.wait(2000); },
    timer: async (p) => { p.tools.take({ kind: 'timer', do: 'start', seconds: 1, label: 'egg', lang: 'en' }); await p.wait(2000); await p.wait(1000); },
    question: async (p) => { p.tools.take(offers[1][1]); await p.wait(1000); },
  };
  const orders = (left) => (left.length ? left.flatMap((e) => orders(left.filter((x) => x !== e)).map((rest) => [e, ...rest])) : [[]]);
  const lost = [];
  for (const [name, screen] of Object.entries(screens)) {
    for (const order of orders(Object.keys(events))) {
      const p = page(due());
      await p.wait(1000);
      screen(p);
      for (const e of order) await events[e](p);
      let seen = false;
      for (let n = 0; n < 8 && !seen; n++) {
        await p.wait(1000); await p.wait(11000);
        if (/stand up/.test(p.text)) seen = true; else p.tools.close();
      }
      if (!seen) lost.push(`${name}: ${order.join(', ')}`);
    }
  }
  assert.deepEqual(lost, []);
});

// ---- only what was really shown can be confirmed ----
const LONG_NOTE = Array.from({ length: 14 }, (_, i) => `line ${i + 1} of the note about the boat`).join('. ');
const forget = (text = 'the car is on level 3') => ({ kind: 'kept', do: 'forget', id: 'n1', items: [{ id: 'n1', text, at: NOW }], lang: 'en' });
const touch = async (p, ms = 700) => { await p.wait(ms); p.tools.tap(); await p.wait(10); };

test('"Forget this?" of a long note: the yes counts only after the last page', async () => {
  const p = page();
  p.tools.take(forget(LONG_NOTE));
  assert.match(p.text, /1\/\d/);
  await touch(p);
  assert.ok(!p.sent.includes('kept-forget'), 'a tap on page 1 reads on');
  assert.match(p.text, /2\/\d/);
  for (let i = 0; i < 5 && !p.sent.includes('kept-forget'); i++) await touch(p);
  assert.ok(p.sent.includes('kept-forget'), p.text);
});

test('after a forget or a reminder that failed, "try again" shows the words before anything is done', async () => {
  for (const [tool, route, words] of [[forget(), 'kept-forget', /level 3/], [{ kind: 'reminders', do: 'cancel', id: 'r', text: 'Friday 9:00\ncall Sam', lang: 'en' }, 'reminders-yes', /call Sam/]]) {
    let down = true;
    const p = page({ [route]: () => { if (down) throw new Error('down'); return { ok: true }; } });
    p.tools.take(tool);
    await touch(p); await p.wait(10);
    assert.match(p.text, /try again/i);
    down = false;
    const before = p.sent.length;
    await touch(p);
    assert.equal(p.sent.length, before, `${route}: nothing is done without the words on the display`);
    assert.match(p.text, words);
    await touch(p);
    assert.ok(p.sent.includes(route) && p.sent.length > before, p.text);
  }
});

test('a tap does not say yes to a question that never reached the glasses', async () => {
  for (const [tool, route] of [[forget(), 'kept-forget'], [{ kind: 'app', do: 'delete', ticket: 't', name: 'Score', lang: 'en' }, 'app-delete'], ...offers.map((o) => [o[1], o[2]])]) {
    const sent = []; let time = NOW, drawn = [];
    const tools = makeTools({ now: () => time, confirms: true, draw: (...a) => { drawn = a; }, post: async (name) => { sent.push(name); return { ok: true }; }, get: async () => ({}) });
    tools.take(tool);
    time += 2000; tools.tap(); await new Promise((r) => setImmediate(r));
    assert.ok(!sent.includes(route), `${route}: ${sent}`);
    tools.shown(drawn[0], drawn[2] ?? drawn[4] ?? undefined);
    time += 2000; tools.tap(); await new Promise((r) => setImmediate(r));
    assert.ok(sent.includes(route), `${route}, once it is shown: ${sent}`);
  }
});

test('"forget that" after a question for the AI does not offer the note from before it', async () => {
  const passed = [];
  const fake = [{ name: 'kept', match: () => null, passed: () => passed.push(1) }];
  assert.equal(await featureFor('should I add milk and set a timer?', { features: fake, cfg: {}, zh: false }, fake), null);
  assert.ok(passed.length);
});

// ---- a full disk, a lost reply, junk from a model ----
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gw-'));

test('an app that came with CanUEven keeps what it kept when it cannot be put away', () => {
  const dir = temp(), store = makeGlassStore(dir), { id } = store.list().find((a) => a.included);
  store.keep(id, { score: 7 });
  fs.mkdirSync(path.join(dir, 'hidden.json'));                              // stands in for a disk that takes no more
  assert.throws(() => store.remove(id));
  assert.deepEqual(store.kept(id), { score: 7 });
  fs.rmSync(dir, { recursive: true, force: true });
});

test('"Keep these cards" sent twice keeps one set', async () => {
  const ctx = { cfg: {}, folder: temp() }, body = { title: 'Spanish', cards: [['apple', 'manzana'], ['bread', 'pan']] };
  const keep = featureRoute('phone', 'POST', 'cards-keep'), a = await keep(ctx, { body }), b = await keep(ctx, { body });
  assert.equal(a.id, b.id);
  assert.equal(cardStore(ctx.folder).all().length, 1);
  fs.rmSync(ctx.folder, { recursive: true, force: true });
});

test('a model\'s own marks and broken JSON are not a translation', () => {
  for (const junk of ['<|im_start|>assistant', '{"error": "context overflow", "code": 3', '}}}]] <|im_end|> ###']) assert.equal(looksRight(junk, 'Where is the station at 5?', 'en', 'es'), false, junk);
  assert.equal(looksRight('¿Dónde está la estación a las 5?', 'Where is the station at 5?', 'en', 'es'), true);
});

test('a glasses app whose change or undo cannot be written stays as it was, code and name', () => {
  const dir = temp(), store = makeGlassStore(dir), about = { name: 'Count', description: 'counts' };
  const code = (n) => `export default { start() { return ${n}; }, screen() { return ['${n}']; } };\n`;
  const id = store.save('', about, code(1));
  store.save(id, { ...about, name: 'Count two' }, code(2));
  fs.mkdirSync(path.join(dir, id, `about.json.${process.pid}.new`));       // stands in for a file another program holds
  for (const change of [() => store.undo(id), () => store.save(id, { ...about, name: 'Count three' }, code(3))]) {
    assert.throws(change);
    assert.match(store.code(id), /return 2/);
    assert.equal(store.get(id).name, 'Count two');
  }
  fs.rmSync(dir, { recursive: true, force: true });
});

test('Home says that the address changed when the phone still uses the old one', () => {
  const pc = { targets: [{ kind: 'wifi' }], phoneSeenAt: NOW - 600000, addressChanged: true };
  const home = homeState({ health: { llm: { ok: true }, stt: { ok: true } }, pc, setup: {}, now: NOW });
  assert.match(home.lead, /address has changed. Scan the code again on your phone/);
});

// ---- one app on two phones ----
test('what another phone ticks while this one is listening is not written over, and this one is told', async (t) => {
  const dir = temp(), store = makeGlassStore(dir);
  const id = store.save('', { name: 'Habits', uses: [], stays: false }, `app({
    start(g) { this.list = g.load('list', []); this.draw(g); },
    draw(g) { g.show({ body: 'has ' + this.list.join(' ') }); },
    tap(g) { this.list.push('tick'); g.save('list', this.list); this.draw(g); },
    async down(g) { const words = await g.listen(); if (words) { this.list.push(words); g.save('list', this.list); this.draw(g); } },
  });`);
  const runner = makeRunner({ store, limits: { saidMs: 20000 } }), ctx = { cfg: {}, script: async (x) => x, encrypted: true, mark: '' };
  t.after(() => { runner.end(); fs.rmSync(dir, { recursive: true, force: true }); });
  const phone = async () => {
    let { view } = await runner.open(id, { lang: 'en', ctx });
    const it = {
      text: () => view.lines.join('\n'),
      touch: async (what) => { view = await runner.touch(view.id, { what, n: view.n, seen: 5000 }, ctx); },
      say: async (words) => { view = await runner.sound(view.id, { hear: view.hear, words }, ctx); },
      shows: async (re) => { for (const end = Date.now() + 8000; !re.test(it.text()); view = await runner.look(view.id, -1, ctx)) { assert.ok(Date.now() < end, it.text()); await new Promise((r) => { setTimeout(r, 20); }); } },
    };
    return it;
  };
  const a = await phone(), b = await phone();
  await a.touch('down'); await a.shows(/Tap: talk/); await a.touch('tap'); await a.shows(/Listening/);
  await b.touch('tap'); await b.shows(/has tick/);
  await a.say('mine');
  await a.shows(/changed on another screen\. Say it again/);
  assert.deepEqual(runner.kept(id, 'list'), ['tick']);
  await a.touch('tap'); await a.shows(/has tick/);
  await a.touch('down'); await a.shows(/Tap: talk/); await a.touch('tap'); await a.shows(/Listening/); await a.say('mine'); await a.shows(/has tick mine/);
  assert.deepEqual(runner.kept(id, 'list'), ['tick', 'mine']);
});

// ---- two phones at one computer: what waits for a tap, and the last deed, belong to the phone it came from ----
const phone = async (t, items = []) => {
  const w = await watched(t, { answer: 'From the model.', before: (dir) => { fs.mkdirSync(path.join(dir, 'kept'), { recursive: true }); fs.writeFileSync(path.join(dir, 'kept', 'remembered.json'), JSON.stringify({ on: true, items })); } });
  const headers = (id) => ({ 'Content-Type': 'application/json', 'X-Tools': Buffer.from('{}').toString('base64'), 'X-Page': id });
  const as = (id) => ({ say: (text) => w.ask(text, { headers: headers(id) }), post: (route, body = {}) => w.post(route, body, { headers: headers(id) }).then((r) => r.json) });
  for (let i = 0; i < 200; i++) { try { if ((await w.get('health')).status === 200) break; } catch { /* not up yet */ } await new Promise((r) => { setTimeout(r, 100); }); }
  return { a: as('aaaaaaaa'), b: as('bbbbbbbb') };
};

test('a new conversation on one phone leaves what waits for a tap on another', async (t) => {
  const { a, b } = await phone(t);
  const note = await a.say('remember that I parked on level 3');
  const reminder = await a.say('remind me on Friday at 9 to call Sam');
  await b.post('reset');
  await b.say('new conversation');
  assert.deepEqual(await a.post('do/kept-yes', { id: note.tool.id }), { ok: true });
  assert.deepEqual(await a.post('do/reminders-yes', { id: reminder.tool.id }), { ok: true });
  const own = await a.say('remember that the key is under the pot');
  await a.post('reset');
  assert.equal((await a.post('do/kept-yes', { id: own.tool.id })).ok, false, 'its own new conversation still drops it');
});

test('"take that back" on one phone does not take back the order of another', async (t) => {
  const { a, b } = await phone(t);
  await a.say('remember that I parked on level 3');
  assert.notEqual((await b.say('take that back')).reply, 'Not kept.');
  assert.notEqual((await b.say('never mind')).reply, 'Not kept.');
  assert.equal((await a.say('take that back')).reply, 'Not kept.');
});

test('"forget that" does not say OK when nothing was removed', async (t) => {
  const { a, b } = await phone(t, [{ id: 'a1b2c3d4e5f60718', kind: 'said', text: 'The code is 4711', at: Date.now() }]);
  await a.say('what do you remember?');
  assert.notEqual((await b.say('forget that')).reply, 'OK.');
  const mine = await a.say('forget that');
  assert.notEqual(mine.reply, 'OK.');
  assert.equal(mine.tool?.do, 'forget', 'the note this phone was just shown, after a tap');
});

test('after something done at a service, "undo" says it cannot be taken back and leaves the older list alone', async () => {
  const ctx = { tools: true, about: { last: { kind: 'list', did: 'add', at: 1 } }, has: ['list'] };
  noteOrder({ feature: 'connect', tools: [{ kind: 'connect', id: 'a' }] }, ctx);
  for (const said of ['undo', 'take that back', 'put it back', '撤回']) {
    const asked = takeback.match(said, ctx);
    assert.equal(asked?.cannot, true, said);
    assert.match((await takeback.run(asked, ctx)).reply, /cannot be taken back/);
  }
});

const BACK = ['undo', 'take that back', 'put it back', '撤回'];
test('after a tap in an open app, every way of saying undo says a tap cannot be taken back, and what was said before the tap stays', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'tapback-')), ctx = { appsFolder: folder, tools: true, cfg: {}, script: async (t) => t, lastDeed: null };
  const { store, runner } = glassApps(ctx);
  const id = store.save('', { name: 'Count' }, "app({ start(g) { this.draw(g); }, draw(g) { g.show({ body: String(g.load('n', 0)) }); }, tap(g) { g.save('n', g.load('n', 0) + 1); this.draw(g); } });");
  const { view } = await runner.open(id, { ctx });
  assert.equal(runner.tappedAt(id), 0);
  await runner.touch(view.id, { what: 'tap', n: view.n, seen: 5000 }, ctx);
  for (let i = 0; i < 100 && !runner.tappedAt(id); i++) await new Promise((r) => { setTimeout(r, 20); });
  assert.ok(runner.tappedAt(id) > 0);
  for (const said of BACK) {
    const asked = takeback.match(said, { ...ctx, about: { kind: 'app', id }, has: ['app'] });
    assert.equal(asked?.cannot, 'tap', said);
  }
  runner.end(); fs.rmSync(folder, { recursive: true, force: true });
});
test('with a step on the display, every way of saying undo names the gesture that goes back', async () => {
  for (const said of BACK) {
    const ctx = { tools: true, page: 'on-a-step', about: { kind: 'steps' }, has: ['steps'], lastDeed: null };
    noteOrder({ feature: 'steps', tools: [{ kind: 'steps' }] }, ctx);
    const asked = takeback.match(said, ctx);
    assert.equal(asked?.cannot, 'step', said);
    assert.match((await takeback.run(asked, ctx)).reply, /swipe up/);
  }
});
test('a written list of fourteen long lines loses nothing: every line arrives, and the one you are on is shown in full', async () => {
  const { readList, enough } = await import('../features/basics.mjs'), { makeTools } = await import('../glasses/index.js');
  const en = (i) => `Ask finance to confirm the budget of $125,000 for item ${i} before the next meeting on Monday`;
  const zh = (i) => `请财务在周一下一次指导委员会会议之前确认第${i}项的十二万五千美元预算`;
  for (const [lang, line] of [['en', en], ['zh', zh]]) {
    const raw = `${Array.from({ length: 14 }, (_, i) => `- ${line(i + 1)}`).join('\n')}\n`, items = readList(raw);
    assert.equal(items.length, 14, lang); assert.equal(items[13], line(14));
    assert.equal(enough('list', raw), false, 'the model is not cut off at twelve');
    let shown = '';
    const tools = makeTools({ confirms: true, now: () => 1e6, say: () => {}, current: () => shown, draw: (text) => { shown = text; }, home: () => {}, get: async () => ({}), post: async () => ({}) });
    tools.take({ kind: 'list', do: 'start', title: 'Actions', items, lang });
    for (const n of [1, 14]) {
      for (let i = 1; i < n; i++) tools.down();
      assert.ok(shown.replace(/\s/g, '').includes(line(n).replace(/\s/g, '')), `${lang} line ${n}:\n${shown}`);
    }
  }
});
test('a list that does not take everything says so: more than twenty lines spoken, more than sixty written', async () => {
  const basics = (await import('../features/basics.mjs')), { makeTools } = await import('../glasses/index.js');
  const said = `add ${Array.from({ length: 23 }, (_, i) => `thing${i + 1}`).join(', ')} to my list`, tool = basics.listRequest ? basics.listRequest(said) : basics.default.match(said, { text: said, tools: true });
  assert.equal(tool.items.length, 20); assert.equal(tool.over, 3);
  assert.match(basics.toolText({ ...tool, do: 'start' }), /3 more lines were not taken/);
  let shown = '';
  const tools = makeTools({ confirms: true, now: () => 1e6, say: () => {}, current: () => shown, draw: (text) => { shown = text; }, home: () => {}, get: async () => ({}), post: async () => ({}) });
  tools.take({ ...tool, lang: 'en' });
  assert.match(shown, /Not taken: 3 more/, shown);
  tools.take({ kind: 'list', do: 'start', title: 'Long', items: ['a', 'b'], cut: true, lang: 'en' });
  assert.match(shown, /Only the first 2 lines/, shown);
});
test('"cancel all timers" leaves the reminders and says how many stay; they go when they are named, and come back on undo', async () => {
  const { timerRequest } = await import('../features/timers.mjs'), { makeTools } = await import('../glasses/index.js');
  for (const [lang, set, remind, timersOnly, both, stays] of [['en', 'set a timer for 10 minutes', 'remind me in 20 minutes to call home', 'cancel all timers', 'cancel all timers and reminders', /1 reminder stays/],
    ['zh', '十分钟计时', '二十分钟后提醒我给家里打电话', '取消所有计时器', '取消所有计时器和提醒', /1 个提醒还在/]]) {
    let shown = '';
    const tools = makeTools({ confirms: true, now: () => 1e12, say: () => {}, current: () => shown, draw: (text) => { shown = text; }, home: () => {}, get: async () => ({}), post: async () => ({}) });
    const say = (s) => { const tool = timerRequest(s); assert.ok(tool, s); tools.take({ ...tool, lang }); return tool; };
    say(set); say(remind);
    assert.equal(say(timersOnly).only, 'timers'); assert.match(shown, stays, `${lang}: ${shown}`);
    tools.take({ kind: 'timer', do: 'undo', lang }); tools.take({ kind: 'timer', do: 'show', lang });
    assert.match(shown, /10:00|9:5\d/, `the timer is back: ${shown}`);
    assert.equal(say(both).only, 'both'); assert.doesNotMatch(shown, stays);
  }
  assert.equal(timerRequest('cancel all reminders')?.only ?? 'reminders', 'reminders');
});
