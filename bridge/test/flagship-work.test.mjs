// Apps for work and the desk, made and changed by talking: what a poor model writes must not leave the person with a
// name they cannot say, a screen that runs off the display, the wrong language, or a count that seems to be gone.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readReply } from '../builder/prompt.mjs';
import { checkApp } from '../builder/check.mjs';
import { makeMaker } from '../builder/maker.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { under } from '../glassapps/screen.mjs';
import { fitted } from '../glasses/paint.js';

const counter = (key, label = 'Focus blocks') => `app({
  start(g) { this.n = g.load('${key}', 0); this.draw(g); },
  draw(g) { g.draw({ shapes: [{ text: String(this.n), at: [288, 120], size: 120, align: 'center' }], words: '${label}: ' + this.n, bottom: 'Tap: one more' }); },
  tap(g) { this.n++; g.save('${key}', this.n); this.draw(g); },
});`;
const block = (code, head = '') => `${head}\`\`\`js\n${code}\n\`\`\``;

test('an app written without a NAME gets a short one that can be said, not the whole wish cut off', () => {
  for (const [wish, name] of [
    ['app that counts how many times someone says circle back', 'Circle Back'],
    ['app that tracks my billable time by client', 'Billable Client'],
    ['an app that parks decisions we put off in meetings', 'Parks Decisions'],
    ['给我做一个记录今天被打断几次的应用', '被打断几次'],
  ]) {
    const got = readReply(block(counter('n')), { wish }).about.name;
    assert.equal(got, name, wish);
  }
  assert.equal(readReply(block(counter('n')), { wish: 'an app that counts water' }).about.name, 'Counts water');
});

test('a name that is too long is cut between words, without dots', () => {
  const got = readReply(block(counter('n'), 'NAME: The Ultimate Deep Work And Focus Session Tracker For Busy People\n'), { wish: 'x' }).about.name;
  assert.equal(got, 'The Ultimate Deep Work And Focus Session');
});

test('the line of touches drops a whole part rather than cut one in the middle', () => {
  assert.equal(under('Tap: start a new focus block   Swipe down: finish it   Swipe up: history', 'Double tap: close'), 'Tap: start a new focus block   Swipe down: finish it');
});

test('a text with no room that would run off the display is given the room there is', () => {
  const long = 'Billable hours for Fairweather and Sons Consulting Limited';
  assert.equal(fitted({ text: long, at: [16, 40] }, 1150), 552);
  assert.equal(fitted({ text: long, at: [288, 40], align: 'center' }, 1150), 560);
  assert.equal(fitted({ text: long, at: [560, 40], align: 'right' }, 1150), 552);
  assert.equal(fitted({ text: long, at: [16, 40] }, 200), 0, 'it fits');
  assert.equal(fitted({ text: '>>>', at: [560, 40] }, 80), 0, 'a sign on its way out of the picture is left alone');
  assert.equal(fitted({ text: long, at: [700, 40] }, 1150), 0, 'one that starts outside is moving');
});

test('a screen in another language than the wearer reads is named to the model', async () => {
  const about = { kind: 'glasses', name: 'X', about: '', uses: [] };
  assert.match((await checkApp({ code: counter('n', 'Interruptions today'), about, lang: 'zh' })).problems.join(), /Chinese/);
  assert.deepEqual((await checkApp({ code: counter('n', '今天被打断').replace('Tap: one more', '轻点：加一'), about, lang: 'zh' })).problems, []);
  assert.match((await checkApp({ code: counter('n', '打断').replace('Tap: one more', '轻点：加一'), about, lang: 'en' })).problems.join(), /English/);
});

function workshop(replies) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-flagship-')), store = makeGlassStore(dir, { included: path.join(dir, 'none') });
  const asked = [], left = [...replies];
  const provider = { cloud: false, ask: async (q) => { asked.push(q.history.at(-1).content); return { model: 'made-up', usage: { in: 1, out: 1 }, message: { content: left.shift() ?? left.last } }; } };
  const runner = { open: async () => {}, close() {}, openNow: () => [], drop() {}, fault: () => null };
  let queue = Promise.resolve();
  const maker = makeMaker({ store, runner, builder: () => ({ provider, service: 'lmstudio' }), inTurn: (fn) => (queue = queue.then(fn)) });
  const make = async (wish, how = {}) => { const { id } = maker.begin(wish, { from: 'glasses', tapped: true, ...how }); for (;;) { const n = maker.news(id); if (n.state !== 'building') return n; await new Promise((r) => setTimeout(r, 25)); } };
  return { store, maker, asked, make };
}
const reply = (code) => `NAME: Focus Blocks\nABOUT: Counts focus blocks\n${block(code)}`;

test('a change that no longer shows what the app had saved is sent back, and if it stays so the person is told', async () => {
  const w = workshop([reply(counter('n')), reply(counter('total')), reply(counter('n', 'Done'))]);
  const made = await w.make('count my focus blocks');
  w.store.keep(made.id, { n: 3 });
  const changed = await w.make('say done instead', { id: made.id });
  assert.match(w.asked[2], /does not show what the old code saves/);
  assert.equal(changed.forgets, undefined);
  assert.match(w.store.code(made.id), /load\('n'/);

  const v = workshop([reply(counter('n')), ...Array(4).fill(reply(counter('total')))]);
  const first = await v.make('count my focus blocks');
  v.store.keep(first.id, { n: 3 });
  assert.equal((await v.make('make it green', { id: first.id })).forgets, true);
});
