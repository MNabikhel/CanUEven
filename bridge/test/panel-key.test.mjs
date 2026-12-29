// "Remove this key" asks once more: a key that is gone from this computer cannot be brought back (panel.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

test('one press on "Remove this key" removes nothing, the second one does', async () => {
  const js = fs.readFileSync(new URL('../panel.js', import.meta.url), 'utf8'), from = js.indexOf('for (const r of form.elements.provider)'), to = js.indexOf("$('workiq').addEventListener", from);
  const els = {}, $ = (id) => (els[id] ??= { textContent: 'Remove this key', disabled: false, addEventListener(type, run) { this[type] = run; }, focus() {} });
  const posts = [], timers = [], drawn = [];
  let provider = 'openai';
  vm.runInContext(js.slice(from, to), vm.createContext({ $, chosen: () => provider, SERVICES: { openai: { keysAt: 'https://a.example' }, anthropic: { keysAt: 'https://b.example' } },
    form: { elements: { provider: [$('radio')] } }, post: async (...sent) => { posts.push(sent); return { keys: {} }; }, settings: {}, cloudLists: {}, autoChecked: new Set(),
    drawProviderPart() { drawn.push('part'); }, drawLm() {}, drawUnsaved() { drawn.push('bar'); }, note() {}, setTimeout: (run) => timers.push(run), clearTimeout() {} }));
  const press = () => $('key-remove').click();
  await press(); assert.equal(posts.length, 0); assert.equal($('key-remove').textContent, 'Really remove it?');
  timers.at(-1)(); assert.equal($('key-remove').textContent, 'Remove this key', 'left alone, the question goes away');
  await press(); provider = 'anthropic'; $('radio').change(); await press(); assert.equal(posts.length, 0, 'a yes for one company is none for the other');
  assert.deepEqual(drawn, ['part', 'bar'], 'the bar says what is missing only after the part of the service just chosen is drawn');
  await press(); assert.equal(posts.length, 1); assert.equal(posts[0][1].removeKey, 'anthropic'); assert.equal($('key-remove').textContent, 'Remove this key');
});
