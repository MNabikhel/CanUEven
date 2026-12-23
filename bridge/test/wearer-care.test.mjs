// What a wearer lost or saw changed: "close" stopped a timer, a spoken correction garbled a note, a Chinese
// note became a list, a second list took the first for good.
import test from 'node:test';
import assert from 'node:assert/strict';
import { featureFor } from '../features/index.mjs';
import kept, { corrected } from '../features/kept.mjs';
import { meaning } from '../features/talk.mjs';
import { toolRequest } from '../features/basics.mjs';
import { makeTools } from '../glasses/index.js';

const answered = { text: 'why is the sky blue', answered: true };
const after = (more = {}) => ({ about: { last: { kind: 'timer', did: 'start', label: '' } }, has: ['timer'], timers: [{ seconds: 540, label: '' }], last: answered, apps: [], ...more });

test('"close" closes what is on the display and never cancels a timer', () => {
  for (const said of ['close', 'close it', '关闭']) for (const there of [after(), after({ last: null }), after({ about: { kind: 'timer', timers: [{ seconds: 540, label: '' }] } })]) {
    const got = meaning(said, there);
    assert.equal(got?.leave, true, said);
    assert.equal(got.tool ?? got.say, undefined, said);
  }
  assert.equal(meaning('stop it', after()).say, 'Stop the timer');
});

test('asking whether a timer still runs, or about one by name, is answered without the model', () => {
  for (const said of ['is the timer still running', '鸡蛋计时器停了吗']) assert.equal(meaning(said, after()).tool.do, 'show', said);
  assert.deepEqual(meaning('how much time on my tea timer', after()).tool, { kind: 'timer', do: 'show', name: 'tea' });
});

test('a correction of a note replaces the words meant, or nothing', () => {
  for (const [said, was, want] of [['i meant south gate', 'Meet at the north gate', 'Meet at the south gate'],
    ['i meant lunch with Bob at noon', 'Lunch with Ann at noon', 'Lunch with Bob at noon'],
    ['no, make it oat milk', 'Buy milk', 'Buy oat milk'],
    ['i meant the fourth level', 'Park on level 3', null], ['i meant Victoria station', 'Meet at Kings Cross', null],
    ['i meant oat milk', 'Buy whole milk', null]]) assert.equal(corrected(said, was), want, said);
});

test('记一下，…… is offered as a note, whole, whatever it speaks of', async () => {
  for (const said of ['记一下，把牛奶加到购物清单', '记一下，设置一个五分钟的计时器']) {
    const got = await featureFor(said, { folder: '/nonexistent', cfg: {}, zh: true, about: null, has: [], timers: [], lang: 'zh' });
    assert.equal(got.feature, kept, said);
    assert.equal(got.asked.text, said.slice(4), said);
  }
});

test('a list that made room comes back by its name, and nothing is added to or deleted from another by mistake', () => {
  let screen = '';
  const tools = makeTools({ draw: (s) => { screen = s; }, current: () => screen });
  const say = (tool) => tools.take({ lang: 'en', ...tool });
  say({ kind: 'list', do: 'start', title: 'Shopping list', items: ['milk'] });
  say({ kind: 'list', do: 'start', title: 'Packing list', items: ['socks'] });
  tools.tap();
  say({ kind: 'list', ...toolRequest('add bananas to my shopping list') });
  assert.match(screen, /^Added to Shopping list/);
  assert.match(screen, /milk[\s\S]*bananas/);
  say({ kind: 'list', ...toolRequest('show my packing list') });
  assert.match(screen, /^Packing list[\s\S]*socks/);
  const there = { about: tools.about ?? { kind: 'list', title: 'Packing list', items: [{ text: 'socks' }] }, has: ['list'], timers: [], last: null, apps: [] };
  const got = meaning('delete the shopping list', there);
  // the list that was named, not the one shown, and only after a tap
  assert.deepEqual(got.tool, { kind: 'list', do: 'change', clear: true, ask: true, name: 'shopping' });
  say(got.tool);
  assert.match(screen, /Shopping list[\s\S]*Tap/);
  assert.doesNotMatch(screen, /Packing/);
  tools.down();                                                        // not a tap: it is left as it was
  say({ kind: 'list', ...toolRequest('show my shopping list') });
  assert.match(screen, /milk[\s\S]*bananas/, 'nothing was deleted');
  say({ kind: 'list', ...toolRequest('show my packing list') });
  assert.match(screen, /^Packing list[\s\S]*socks/);
  say({ kind: 'list', do: 'start', title: 'Shopping list', items: ['apples'] });
  say({ kind: 'list', do: 'undo' });
  assert.match(screen, /^Back as it was: Packing list[\s\S]*socks/);
  say({ kind: 'list', do: 'undo' });
  assert.match(screen, /^Back as it was: Shopping list[\s\S]*apples/);
});
