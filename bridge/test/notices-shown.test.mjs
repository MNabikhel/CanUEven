// What the display gets (picture(), else the text) must carry the notice of a finished build or change. And only a
// wish for the app's own name is a new name: "add a button called Clear" is not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTools } from '../glasses/index.js';
import { renames } from '../builder/together.mjs';

const settle = async () => { for (let i = 0; i < 30; i++) await null; };
/** What the display gets for a ready app: the words of the picture, or the text. */
async function shown(news, lang = 'en') {
  const drawn = [], pictures = [];
  const tools = makeTools({ draw: (t, full, picture) => { drawn.push(t); pictures.push(picture ?? null); }, now: () => 1e6, post: () => new Promise(() => {}), ask() {}, hear: async () => false, deaf() {},
    get: async (p) => (p.startsWith('builder-news') ? { id: 'a', state: 'ready', name: 'Tally', ...news } : new Promise(() => {})) });
  tools.take({ kind: 'builder', do: 'watch', id: 'a', lang }); await settle(); tools.tick(); await settle();
  const picture = pictures.at(-1);
  return (picture ? picture.shapes.map((s) => s.text ?? '').join(' ') + ' ' + (picture.bottom ?? '') : drawn.at(-1)).replace(/\n/g, lang === 'en' ? ' ' : '');
}
const FIRST = { shapes: [{ text: '7', at: [288, 120], size: 90 }], bottom: 'Tap', words: '7' };

test('what a change hid, and a name that stayed, reach the display, with and without a picture of the app', async () => {
  for (const first of [undefined, FIRST]) {
    for (const [lang, hid, kept] of [['en', /What it had saved is not shown/, /kept its old name/], ['zh', /没有显示/, /还是原来的名字/], ['zh-Hant', /沒有顯示/, /還是原來的名字/]]) {
      const extra = first ? { first } : {};
      assert.match(await shown({ change: true, forgets: true, ...extra }, lang), hid, `${lang} forgets`);
      assert.match(await shown({ change: true, sameName: true, ...extra }, lang), kept, `${lang} name`);
    }
  }
});

test('"it was already finished" reaches the display, with how to take it away', async () => {
  const drawn = [], pictures = [];
  const tools = makeTools({ draw: (t, full, picture) => { drawn.push(t); pictures.push(picture ?? null); }, now: (() => { let n = 1e6; return () => (n += 2000); })(), ask() {}, hear: async () => false, deaf() {},
    get: () => new Promise(() => {}), post: async (p) => (p === 'builder-stop' ? { finished: true, name: 'Tally', change: false } : {}) });
  tools.take({ kind: 'builder', do: 'watch', id: 'a', lang: 'en' }); await settle();
  tools.tap(); await settle(); tools.tap(); await settle();
  const picture = pictures.at(-1), got = (picture ? picture.shapes.map((s) => s.text ?? '').join(' ') : drawn.at(-1)).replace(/\n/g, ' ');
  assert.match(got, /already finished/, got); assert.match(got, /delete the app|To drop it|say/i, got);
});

test('only the app\'s own name, asked for, is a new name', () => {
  for (const t of ['call it Morning Reps', 'call the app Morning Reps', 'it should be called Morning Reps', 'rename it to Morning Reps', 'rename the app Morning Reps', 'change the name to Morning Reps',
    'give it a new name', 'the name is Morning Reps', '把它改叫晨练', '名字改成晨练', '改名为晨练', '把它叫做晨练', '应用的名字改成晨练', '90 seconds each; call it Morning Reps']) assert.ok(renames(t), t);
  for (const t of ['add a button called Clear', 'add a list called Groceries', 'show a line called total', 'change the name of the button to Clear', 'rename the button to Clear', 'add a new name to the list',
    '加一个叫做清除的按钮', '添加一个叫做合计的行', '把按钮的名字改成清除', '把按钮改名为清除', 'also show the total']) assert.ok(!renames(t), t);
});
