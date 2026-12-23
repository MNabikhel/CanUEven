// How somebody finds out that an app of their own is changed by talking (the main chat's task after build-with-me):
// a quiet line when the app is opened, the first three times and until it was changed, and one item in help.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { howTo, changedByVoice, forgetHowTo } from '../builder/howto.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeTools } from '../glasses/index.js';
import { LINES, LINE_WIDTH, widthOf } from '../glasses/text.js';
import { helpGroups } from '../features/touch.mjs';

const CODE = `app({ start(g) { g.show({ top: 'Water', body: ['0'], bottom: 'Tap: one more' }); } });`;
function shop() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-findable-')), store = makeGlassStore(dir, { included: path.join(dir, 'none') });
  const add = (name) => store.save('', { name, about: 'Counts', request: name, asked: name, model: '', cost: '', preview: [], lang: 'en', stays: false }, CODE);
  return { dir, store, add };
}

test('an own app says how it is changed, the first three times, in the wearer\'s language', () => {
  forgetHowTo();
  const { store, add } = shop(), a = add('Water Count'), b = add('Tea Notes');
  assert.deepEqual([1, 2, 3, 4].map(() => howTo(store, a, 'en')), ['Hold and say what to change', 'Hold and say what to change', 'Hold and say what to change', '']);
  assert.deepEqual([howTo(store, b, 'zh'), howTo(store, b, 'zh-Hant')], ['按住说话，就能修改', '按住說話，就能修改']);
  assert.equal(howTo(store, 'no-such-app', 'en'), '');
});

test('it stops once the app was changed: by saying it, or by anything that left an earlier version', () => {
  forgetHowTo();
  const { store, add } = shop(), a = add('Water Count'), b = add('Tea Notes');
  changedByVoice(a); assert.equal(howTo(store, a, 'en'), '');
  store.save(b, { ...store.get(b) }, `${CODE}\n// another version`); assert.equal(howTo(store, b, 'en'), '');
});

function glasses() {
  const drawn = [], pictures = []; let clock = 1e6;
  const tools = makeTools({ draw: (t, full, picture) => { drawn.push(t); pictures.push(picture ?? null); }, now: () => clock, get: () => new Promise(() => {}), post: () => new Promise(() => {}), ask() {}, hear: async () => false, deaf() {} });
  return { tools, drawn, pictures, on: () => drawn.at(-1), later: (ms) => { clock += ms; tools.tick(); } };
}
const run = (view, more) => ({ kind: 'app', do: 'run', lang: 'en', app: { id: 'a', name: 'Water Count' }, view: { id: 's', n: 1, title: 'Water Count', ...view }, ...more });
const HINT = 'Hold and say what to change';

test('on a drawn app the line stands only where nothing is drawn, and goes away by itself', () => {
  const shapes = [{ text: 'Water Count', at: [16, 30], size: 30 }, { text: '0', at: [288, 140], size: 90, align: 'center' }];
  const g = glasses();
  g.tools.take(run({ lines: ['Water', '', '0', 'Tap: one more'], picture: { shapes, bottom: 'Tap: one more', words: '0' }, hint: HINT }));
  const line = g.pictures.at(-1).shapes.find((s) => s.text === HINT);
  assert.ok(line, 'drawn'); assert.ok(line.at[1] > 160 && line.at[1] < 260, `under the number, over the key line: ${line.at}`);
  assert.match(g.pictures.at(-1).bottom, /Tap: one more/);
  g.later(9000); assert.ok(!g.pictures.at(-1).shapes.some((s) => s.text === HINT), 'gone after a while');
  const full = glasses();
  full.tools.take(run({ lines: ['x'], picture: { shapes: [{ box: [0, 0, 576, 254], fill: 5 }], bottom: 'Tap', words: 'x' }, hint: HINT }));
  assert.ok(!full.pictures.at(-1).shapes.some((s) => s.text === HINT), 'no room, no line: nothing is covered');
});

test('on a text app the line is above the key line, only when there is a free line', () => {
  const g = glasses();
  g.tools.take(run({ lines: ['Water Count', '', '0', '', 'Tap: one more'], hint: HINT }));
  assert.match(g.on(), /0\n\nHold and say what to change\nTap: one more/);
  assert.ok(g.on().split('\n').length <= LINES && g.on().split('\n').every((l) => widthOf(l) <= LINE_WIDTH));
  const full = glasses();
  full.tools.take(run({ lines: Array.from({ length: LINES }, (_, i) => `line ${i}`), hint: HINT }));
  assert.ok(!full.on().includes(HINT));
});

test('the line gives way to the wearer\'s words first, and to a tested idea for good', () => {
  const view = { lines: ['Water Count', '', '0', '', 'Tap: one more'], picture: { shapes: [{ text: '0', at: [288, 100], size: 60, align: 'center' }], bottom: 'Tap', words: '0' }, hint: HINT };
  const g = glasses();
  g.tools.take(run(view, { said: 'count my water' }));
  const texts = () => g.pictures.at(-1).shapes.map((s) => s.text);
  assert.ok(texts().includes('count my water') && !texts().includes(HINT));
  g.later(2500); assert.ok(texts().includes(HINT));
  const i = glasses();
  i.tools.take(run(view, { said: 'count my water', idea: 'Try saying: goal 40' }));
  i.later(2500); assert.ok(i.pictures.at(-1).shapes.some((s) => s.text === 'Try saying: goal 40'));
  i.later(2500); assert.ok(!i.pictures.at(-1).shapes.some((s) => s.text === HINT));
});

test('help names a change that can be said, once there is an app of one\'s own; with one open it comes first', () => {
  const ctx = (own, more) => ({ cfg: { languages: ['en', 'zh'], llmUrl: 'http://127.0.0.1:1234/v1', provider: { cloud: false } }, features: [], maker: { names: () => own }, ...more });
  const items = (c) => helpGroups(c).flatMap((g) => g.items);
  assert.ok(!items(ctx([])).some((i) => i.say === 'make the numbers bigger'));
  const got = items(ctx([{ id: 'a', name: 'Water Count' }])).find((i) => i.say === 'make the numbers bigger');
  assert.match(got?.about ?? '', /Change your app/);
  assert.equal(items(ctx([{ id: 'a', name: 'x' }], { lang: 'zh', zh: true })).some((i) => i.say === '把数字改大一点'), true);
  const open = helpGroups(ctx([{ id: 'a', name: 'x' }], { about: { kind: 'app', id: 'a' } }));
  assert.equal(open[0].id, 'apps'); assert.equal(open[0].items[0].say, 'make the numbers bigger');
});

test('"what can I say?" with an own app open is help, also after something was asked', async () => {
  const { default: touch } = await import('../features/touch.mjs');
  const ctx = (about) => ({ about, talk: () => [{ role: 'user', content: 'how tall is Everest' }, { role: 'assistant', content: '8849 m.' }], features: [], maker: { names: () => [{ id: 'a', name: 'Squats' }] } });
  for (const text of ['What can I say?', '我能说什么']) assert.equal(touch.match(text, ctx({ kind: 'app', id: 'a' }))?.do, 'help', text);
  assert.equal(touch.match('What can I say?', ctx(null)), null, 'in a talk it is a question of that talk');
});
