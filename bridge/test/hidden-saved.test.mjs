// A change to an app hid what it had saved. That is said again after every further change for as long as it stays
// hidden, and "undo that" goes back to the version that showed it, however many changes came after. All made up.
import './fixtures/trials-once.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeGlassStore } from '../glassapps/store.mjs';
import { changeFor } from '../builder/wish.mjs';
import { tryApp } from '../glassapps/trial.mjs';
import { together, reply as said } from './fixtures/together.mjs';
const { makeMaker } = await import('../builder/maker.mjs');        // with each app really tried once: fixtures/trials-once.mjs
const feature = (await import('../features/builder.mjs')).default;

const counter = (key, label = 'Count') => `app({
  start(g) { this.n = g.load('${key}', 0); this.draw(g); },
  draw(g) { g.draw({ shapes: [{ text: String(this.n), at: [288, 120], size: 120, align: 'center' }], words: '${label}: ' + this.n, bottom: 'Tap: one more' }); },
  tap(g) { this.n++; g.save('${key}', this.n); this.draw(g); },
});`;
const reply = (code) => `NAME: Count\nABOUT: Counts\n\`\`\`js\n${code}\n\`\`\``;

function workshop({ cloud = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-hidden-')), store = makeGlassStore(dir, { included: path.join(dir, 'none') });
  const asked = [], left = [];
  const provider = { cloud, ask: async (q) => { asked.push(q); return { model: 'made-up', usage: { in: 1, out: 1 }, message: { content: left.shift() } }; } };
  const runner = { open: async () => {}, close() {}, openNow: () => [], drop() {}, fault: () => null };
  let queue = Promise.resolve();
  const start = () => makeMaker({ store, runner, builder: () => ({ provider, service: cloud ? 'openai' : 'lmstudio' }), inTurn: (fn) => (queue = queue.then(fn)) }), maker = start();
  /** replies: what the model answers, in turn. id: '' for a new app. */
  const change = async (id, wish, ...replies) => {
    left.splice(0, left.length, ...replies);
    const mine = maker.begin(wish, { id, from: 'glasses', tapped: true }).id;
    for (;;) { const n = maker.news(mine); if (n.state !== 'building') return { ...n, id: mine }; await new Promise((r) => setTimeout(r, 25)); }
  };
  /** The first number on its first screen, with what it has kept. */
  const shows = async (id) => (await tryApp({ code: store.code(id), about: store.get(id), steps: [], kept: structuredClone(store.kept(id)) })).screens[0].shapes.map((s) => s.text).join(' ');
  return { store, maker, asked, change, shows, start };
}

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** An app made without a model, with 7 counted. */
async function counted(w, wish) {
  const { id } = await w.maker.atOnce(wish);
  w.store.keep(id, { kept: { v: 1, day: today(), n: 7, past: {} } });
  return id;
}
/** A change that saves under another key: the model is asked again (once or more) and stays with it. */
const hide = (w, id, key = 'total') => w.change(id, 'make it green', ...Array(4).fill(reply(counter(key))));

for (const wish of ['count my push-ups', 'count my glasses of water', 'count my laps']) {
  test(`${wish}: hidden numbers are said after every further change, and put back from any distance`, async () => {
    const w = workshop(), id = await counted(w, wish), first = w.store.code(id);
    assert.equal((await hide(w, id)).forgets, true); assert.equal(w.maker.list().find((a) => a.id === id).forgets, true, 'the computer is told too');
    for (const label of ['Done', 'Total']) {
      const before = w.asked.length, got = await w.change(id, `say ${label} instead`, reply(counter('total', label)));
      assert.equal(got.forgets, true, `after "say ${label} instead"`);
      assert.equal(got.first, null, 'no picture with a made-up 0');
      assert.equal(w.asked.length - before, 1, 'no correction is asked for what an earlier change hid');
    }
    w.maker.putBack(id);
    assert.equal(w.store.code(id), first);
    assert.match(await w.shows(id), /7/);
    assert.equal(w.store.kept(id).kept.n, 7);
    // and every change that was undone can be put back, all of them at once
    w.maker.redo(id);
    assert.match(w.store.code(id), /'Total: '/);
    w.maker.putBack(id);
    assert.equal(w.store.code(id), first);
    // the button on the computer goes back as far
    w.maker.redo(id); feature.pc['POST own-apps-undo']({ maker: w.maker }, { body: { id, all: true } });
    assert.equal(w.store.code(id), first);
  });
}

test('a change that shows them again is not warned about, and then "undo" is one step again', async () => {
  const w = workshop(), id = await counted(w, 'count my push-ups');
  await hide(w, id);
  const back = `app({
  start(g) { this.n = g.load('kept', {}).n || 0; this.draw(g); },
  draw(g) { g.draw({ shapes: [{ text: String(this.n), at: [288, 120], size: 120, align: 'center' }], words: 'Count: ' + this.n, bottom: 'Tap: one more' }); },
  tap(g) { this.n++; g.save('kept', { n: this.n }); this.draw(g); },
});`;
  const before = w.asked.length;
  assert.equal((await w.change(id, 'show my count again', reply(back))).forgets, undefined);
  assert.equal(w.asked.length - before, 1, 'going back to the first key is not a fault');
  assert.equal(w.store.get(id).hides, undefined);
  w.maker.putBack(id);
  assert.match(w.store.code(id), /'total'/);
});

test('once what it kept is deleted, nothing says any more that Undo brings it back', async () => {
  const w = workshop(), id = await counted(w, 'count my push-ups'), listed = () => w.maker.list().find((a) => a.id === id);
  await hide(w, id); assert.equal(listed().forgets, true);
  w.store.forgetKept(id); assert.equal(listed().kept, 0); assert.equal(listed().forgets, undefined);
  // used again and changed again: what is counted now is shown, and "undo that" is one step, not back past it
  w.store.keep(id, { total: 3 }); assert.equal(listed().forgets, undefined);
  const hidden = w.store.code(id); assert.equal((await w.change(id, 'say Done instead', reply(counter('total', 'Done')))).forgets, undefined); assert.equal(listed().forgets, undefined);
  w.maker.putBack(id); assert.equal(w.store.code(id), hidden); assert.match(await w.shows(id), /3/);
});

test('CanUEven is started again: the computer still says that they are hidden, and its Undo still goes all the way back', async () => {
  const w = workshop(), id = await counted(w, 'count my push-ups'), first = w.store.code(id);
  await hide(w, id); await w.change(id, 'say Done instead', reply(counter('total', 'Done')));
  const maker = w.start(), listed = () => maker.list().find((a) => a.id === id); assert.equal(listed().forgets, true);
  feature.pc['POST own-apps-undo']({ maker }, { body: { id, ...(listed().forgets ? { all: true } : {}) } });      // as the page sends it
  assert.equal(w.store.code(id), first); assert.match(await w.shows(id), /7/); assert.equal(listed().forgets, undefined);
});

test('the version that showed them outlives many further changes', async () => {
  // an app a model wrote: it does not ask for the time, so each version is really tried once and not at every change
  const w = workshop(), { id } = await w.change('', 'count the birds I see', reply(counter('birds'))), first = w.store.code(id);
  w.store.keep(id, { birds: 7 }); assert.equal((await hide(w, id)).forgets, true);
  for (let i = 0; i < 12; i++) assert.equal((await w.change(id, `say number ${i}`, reply(counter('total', i % 2 ? 'Done' : 'Total')))).forgets, true);      // each another version; two apps in turn, so that only two are tried
  w.maker.putBack(id);
  assert.equal(w.store.code(id), first);
  assert.match(await w.shows(id), /7/);
});

test('a cloud builder gets at most one correction for a change, and nothing that was saved', async () => {
  const w = workshop({ cloud: true }), id = await counted(w, 'count my push-ups');
  w.store.keep(id, { kept: { v: 1, day: today(), n: 4321, past: {} } });
  await hide(w, id);
  assert.equal(w.asked.length, 2);
  await w.change(id, 'say done', reply(counter('total', 'Done')));
  assert.equal(w.asked.length, 3);
  assert.doesNotMatch(JSON.stringify(w.asked.map((q) => [q.system, q.history])), /4321|hides/);
});

test('the words for it, in all three languages', () => {
  for (const words of ['undo that', 'put it back', 'No, put it back how it was', '撤销', '改回去', '撤銷', '改回原來的樣子']) assert.deepEqual(changeFor(words, { current: 'a', open: true }), { id: 'a', undo: true }, words);
});

test('by talking: the warning stays, and "No, put it back how it was" brings the number back', { timeout: 180000 }, async () => {
  const g = await together();
  try {
    assert.equal((await g.say('Make me an app that counts push-ups.')).tool?.kind, 'app');
    await g.pass(2); await g.tap(); await g.tap(); await g.tap();
    assert.match(g.screen(), /\b3\b/);
    g.answers.push(...Array(4).fill(said('Push-Ups', 'one')));
    await g.say('make the text bigger');
    assert.ok(await g.shows(/saved is not shown/), g.screen());
    g.answers.push(said('Push-Ups', 'two'));
    await g.say('make the number bigger');
    assert.ok(await g.shows(/saved is not shown/), g.screen());
    const r = await g.say('No, put it back how it was');
    assert.equal(r.tool?.kind, 'app', JSON.stringify(r));
    await g.pass(3);
    assert.match(g.screen(), /\b3\b/, g.screen());
  } finally { await g.close(); }
});

test('a model that answers "no fault" keeps its app, and the hidden numbers are still said', async () => {
  const w = workshop(), id = await counted(w, 'count my push-ups');
  const got = await w.change(id, 'make it green', reply(counter('total')), 'NO FAULT: the new key is on purpose.');
  assert.equal(got.state, 'ready'); assert.match(w.store.code(id), /total/);
  assert.equal(got.forgets, true); assert.equal(got.first, null);
  w.maker.putBack(id);
  assert.match(await w.shows(id), /7/);
});
