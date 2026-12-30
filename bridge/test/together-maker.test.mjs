// Making an app by talking with the maker: it can answer in words (SAY) without changing anything, offers one next idea
// (NEXT), and hears the earlier sentences about this app. Everything that leaves for the model is looked at.
import './fixtures/trials-once.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readReply } from '../builder/prompt.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeTogether } from '../builder/together.mjs';
const { makeMaker } = await import('../builder/maker.mjs');        // with each app really tried once: fixtures/trials-once.mjs

const COUNTER = `app({
  start(g) { this.n = g.load('n') || 0; this.draw(g); },
  draw(g) { g.draw({ shapes: [{ text: String(this.n), at: [288, 120], size: 120, align: 'center' }], words: 'Glasses: ' + this.n, bottom: 'Tap: one more' }); },
  tap(g) { this.n++; g.save('n', this.n); this.draw(g); },
});`;
const reply = (before = '', after = '') => `${before}NAME: Water Count\nABOUT: Counts glasses of water\n\`\`\`js\n${COUNTER}\n\`\`\`${after}`;
const until = async (fn) => { const end = Date.now() + 120000; for (;;) { const v = fn(); if (v) return v; if (Date.now() > end) throw new Error('that did not happen in time'); await new Promise((r) => setTimeout(r, 25)); } };

function workshop(replies, cloud) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-together-')), store = makeGlassStore(dir, { included: path.join(dir, 'none') });
  const sent = [], dropped = [], left = [...replies];
  const provider = { cloud, ask: async (q) => { sent.push(JSON.stringify([q.system, q.history])); return { model: 'made-up', usage: { in: 1, out: 1 }, message: { content: left.shift() } }; } };
  const runner = { open: async () => {}, close() {}, openNow: () => [], drop: (id) => dropped.push(id), fault: () => null };
  let queue = Promise.resolve();
  const maker = makeMaker({ store, runner, builder: () => ({ provider, service: cloud ? 'openai' : 'lmstudio' }), inTurn: (fn) => (queue = queue.then(fn)) });
  const settled = (id) => until(() => { const n = maker.news(id); return n.state !== 'building' && n; });
  const make = async (wish, how = {}) => { const { id } = maker.begin(wish, { from: 'glasses', tapped: true, ...how }); return settled(id); };
  return { store, maker, sent, dropped, make };
}

for (const cloud of [true, false]) {
  const who = cloud ? 'a cloud builder' : 'a model on this computer';
  test(`${who}: a SAY answer changes nothing and comes back as words`, async () => {
    const w = workshop([reply(), 'SAY: It could show a goal.\nIt could count cups too.\nNEXT: add a goal of 8'], cloud);
    const made = await w.make('count my water'), code = w.store.code(made.id), was = w.store.get(made.id).updated;
    w.dropped.length = 0;
    const said = await w.make('what else could it do?', { id: made.id });
    assert.equal(said.state, 'ready'); assert.equal(said.say, 'It could show a goal. It could count cups too.'); assert.equal(said.idea, 'add a goal of 8');
    assert.equal(w.store.code(made.id), code); assert.equal(w.store.get(made.id).updated, was); assert.deepEqual(w.dropped, [], 'the app is not closed');
  });
}

test('the next idea: once only, and never a long one or one that needs the internet; a reply without one is as before', async () => {
  const w = workshop([reply('NEXT: add a goal\n'), reply('', '\nNEXT: add a goal'), reply('NEXT: show the weather for tomorrow\n'), reply('NEXT: add a very long row of everything you drank each day\n'), reply()], false);
  const made = await w.make('count my water'); assert.equal(made.idea, 'add a goal');
  for (const wish of ['bigger numbers', 'smaller numbers', 'bigger again', 'as before']) { const n = await w.make(wish, { id: made.id }); assert.equal(n.state, 'ready'); assert.equal('idea' in n, false, `${wish}: ${n.idea}`); assert.equal('say' in n, false); }
});

test('while one app is shaped: an idea that was shown is known as shown, and after two that were not taken no more are', () => {
  const s = makeTogether(); s.start('a');
  s.showed('a', 'add a goal'); assert.deepEqual(s.ideasFor('a'), ['add a goal']);
  s.showed('a', 'add a goal'); assert.deepEqual(s.ideasFor('a'), ['add a goal'], 'the same again is not another one left');
  s.showed('a', 'call it My Day'); assert.deepEqual(s.ideasFor('a'), ['add a goal', 'call it My Day']);
  s.showed('a', 'set rest to 30 seconds'); assert.equal(s.ideasFor('a'), null); assert.equal(s.ideasFor('b'), null, 'nor for an app that is not the subject');
});

test('earlier sentences about the app go along: all of them to a model here, to a cloud service never a private one; its ideas not at all', async () => {
  const earlier = ['count the cups too', 'my password is Zulu9', 'and the second one'];
  for (const cloud of [true, false]) {
    const w = workshop([reply('NEXT: add a goal\n'), reply()], cloud);
    const made = await w.make('count my water'); w.sent.length = 0;
    await w.make('do those two', { id: made.id, earlier });
    assert.match(w.sent[0], /count the cups too.*and the second one/); assert.equal(w.sent[0].includes('Zulu9'), !cloud);
    assert.equal(w.sent[0].includes('add a goal'), !cloud, 'ideas already offered are told to a model here only');
  }
});

test('nothing is asked for on the computer screen, and SAY is not taken for a new app or from the computer', async () => {
  const w = workshop([reply(), reply()], true);
  const made = await w.make('count my water', { from: 'computer' });
  assert.doesNotMatch(w.sent[0], /SAY:|NEXT:/);
  await w.make('bigger', { id: made.id, from: 'computer' }); assert.doesNotMatch(w.sent[1], /SAY:|NEXT:/);
  assert.equal(readReply('SAY: hello').say, undefined);
  assert.equal(readReply('SAY: hello', { talk: true }).say, 'hello');
});

const appWith = (start) => `NAME: Water Count\nABOUT: Counts glasses of water\n\`\`\`js\n${COUNTER.replace("this.n = g.load('n') || 0;", start)}\n\`\`\``;
test('the picture of a changed app shows what it has kept; drawing it alters nothing and none of it leaves', async () => {
  for (const cloud of [true, false]) {
    const w = workshop([reply(), appWith("this.n = g.load('n') || 0; g.save('seen', 1);")], cloud);
    const made = await w.make('count my water');
    assert.match(made.first.words, /Glasses: 0/, 'a new app: as it will look');
    w.store.keep(made.id, { n: 4711 }); w.sent.length = 0;
    const changed = await w.make('bigger numbers', { id: made.id });
    assert.match(changed.first.words, /Glasses: 4711/);
    assert.deepEqual(w.store.kept(made.id), { n: 4711 }, 'what it kept is as it was');
    assert.ok(!w.sent.join().includes('4711'), 'nothing of it goes to the builder');
    assert.ok(!JSON.stringify(w.store.get(made.id).preview).includes('4711'), 'nor into the picture that is saved with the app');
  }
});

test('a new version that does not show what was kept, or breaks on it, gets no picture instead of a made-up 0', async () => {
  for (const start of ["this.n = g.load('m') || 0;", "this.n = g.load('n') || 0; if (this.n > 100) null.x();"]) {
    const w = workshop([reply(), appWith(start)], false);
    const made = await w.make('count my water');
    w.store.keep(made.id, { n: 4711 });
    const changed = await w.make('rewrite it', { id: made.id });
    assert.deepEqual([changed.state, changed.first], ['ready', null], start);
    assert.deepEqual(w.store.kept(made.id), { n: 4711 });
  }
});

test('a new version that reads only some of what was kept, and shows 0 for the rest, gets no picture either', async () => {
  const half = appWith("this.n = g.load('m') || 0; this.t = g.load('n') || 0;").replaceAll("'Glasses: ' + this.n", "'Glasses: ' + this.n + ' of ' + this.t");
  const w = workshop([reply(), half], false);
  const made = await w.make('count my water');
  w.store.keep(made.id, { n: 4711 });
  const changed = await w.make('show today and the total', { id: made.id });
  assert.deepEqual([changed.state, changed.first], ['ready', null]);
  assert.deepEqual(w.store.kept(made.id), { n: 4711 });
});

test('a new version that looks the same with what was kept and without it gets no picture, also when the one before was like that', async () => {
  const blind = "this.n = g.load('m') || 1;", w = workshop([appWith(blind), appWith(`${blind} g.save('seen', 1);`)], false);      // no 0 on it, and nothing it showed before is hidden now
  const made = await w.make('count my water');
  w.store.keep(made.id, { n: 4711 });
  const changed = await w.make('rewrite it', { id: made.id });
  assert.deepEqual([changed.state, changed.forgets, changed.first], ['ready', undefined, null]);
});

test('a change goes to a cloud builder once, and at most once more to correct it; a model here may try longer', async () => {
  const bad = 'NAME: Water Count\nABOUT: Counts glasses of water\n```js\napp({ start(g) { nothing.here(); } });\n```';
  for (const [cloud, most] of [[true, 2], [false, 4]]) {
    const w = workshop([reply(), bad, bad, bad, bad], cloud), made = await w.make('keeps a diary of the birds in my garden');
    assert.equal(w.sent.length, 1); w.sent.length = 0;
    const n = await w.make('also write which bird was the last one', { id: made.id });
    assert.equal(n.state, 'failed');
    assert.equal(w.sent.length, most, cloud ? 'cloud' : 'here');
    assert.equal(w.store.get(made.id).canUndo, false, 'the app is as it was');
  }
});
