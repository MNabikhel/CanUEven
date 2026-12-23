// Home's one question about remembering (panel/memory-ask.js), on stand-ins for the page and the computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mountMemoryAsk, ASK, LATER } from '../panel/memory-ask.js';
import { ZH } from '../panel/screens.js';

const el = (tag, props = {}) => ({ tag, kids: [], hidden: true, append(...k) { this.kids.push(...k); }, replaceChildren(...k) { this.kids = k; }, ...props });
function page(reply) {
  const box = el('div'), sent = [], said = [];
  const ready = mountMemoryAsk({ box, make: el, say: (t) => said.push(t), get: async (name) => { sent.push(name); return reply(); }, post: async (name, body) => { sent.push([name, body]); return reply(); } });
  return { box, sent, said, ready, buttons: () => box.kids[2].kids };
}

test('the question comes only once something answers, is asked of the computer once, and takes one tap', async () => {
  for (const [at, yes] of [[0, true], [1, false]]) {
    const p = page(() => ({ ask: true }));
    await p.ready(false); assert.deepEqual(p.sent, [], 'not before a first answer can come');
    await p.ready(true); await p.ready(true); assert.deepEqual(p.sent, ['memory-ask']);
    assert.equal(p.box.hidden, false); assert.equal(p.box.kids[0].textContent, ASK); assert.equal(p.box.kids[1].textContent, LATER);
    await p.buttons()[at].onclick();
    assert.deepEqual(p.sent.at(-1), ['memory-answer', { yes }]); assert.equal(p.box.hidden, true);
  }
});

test('answered before, or a computer without the memory: no card at all', async () => {
  for (const reply of [() => ({ ask: false }), () => { throw new Error('not found'); }]) { const p = page(reply); await p.ready(true); assert.equal(p.box.hidden, true); assert.deepEqual(p.said, []); }
});

test('an answer that did not arrive says why and leaves the question; its words have Chinese', async () => {
  let fail = false;
  const p = page(() => { if (fail) throw new Error('CanUEven has stopped.'); return { ask: true }; });
  await p.ready(true); fail = true; await p.buttons()[0].onclick();
  assert.equal(p.box.hidden, false); assert.deepEqual(p.said, ['CanUEven has stopped.']);
  for (const words of [ASK, LATER, ...p.buttons().map((b) => b.textContent)]) assert.match(ZH[words] ?? '', /[\u3400-\u9fff]/, words);
  assert.match(fs.readFileSync(new URL('../panel.html', import.meta.url), 'utf8'), /id="memory-ask"[^>]* hidden>/);
});
