// With "Remember what I say" on, an ordinary order about the list on the display must still be done to the list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';

const pc = { from: 'computer', headers: { 'content-type': 'application/json' } };
const onDisplay = (about) => ({ headers: { 'x-tools': Buffer.from(JSON.stringify({ about, has: ['list', 'timer', 'kept'] })).toString('base64') } });

for (const [memory, add, order, items, lang] of [
  [false, 'add milk and eggs to my shopping list', 'forget about the eggs', ['milk', 'eggs'], 'en'],
  [true, 'add milk and eggs to my shopping list', 'forget about the eggs', ['milk', 'eggs'], 'en'],
  [false, '把牛奶和鸡蛋加到购物清单', '删掉牛奶', ['牛奶', '鸡蛋'], 'zh'],
  [true, '把牛奶和鸡蛋加到购物清单', '删掉牛奶', ['牛奶', '鸡蛋'], 'zh'],
  [false, '把牛奶和鸡蛋加到购物清单', '删除鸡蛋', ['牛奶', '鸡蛋'], 'zh'],
  [true, '把牛奶和鸡蛋加到购物清单', '删除鸡蛋', ['牛奶', '鸡蛋'], 'zh'],
]) {
  test(`memory ${memory ? 'on' : 'off'}: "${order}" takes it off the list on the display`, async (t) => {
    const w = await watched(t);
    if (memory) {
      await w.post('pc/memory-switch', { on: true }, pc);
      assert.equal((await w.get('pc/memory', pc)).json.on, true);
    }
    await w.ask(add);
    const got = await w.ask(order, onDisplay({ kind: 'list', title: '', lang, items: items.map((text) => ({ text, done: false })) }));
    assert.equal(got.tool?.kind, 'list', `answered instead: ${got.reply}`);
  });
}
