// While no AI is chosen, the pages offer only sentences that work without one. Which those are is not believed: each
// sentence is asked of the real bridge with no AI. One that is offered has to be done, and one that is left out has to need one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';
import { SAYINGS, SIMPLE_IDEAS, TRY_FIRST, firstOf, sayingsFor, sayingsOff } from '../glasses/sayings.js';
import { recipeFor } from '../builder/recipes.mjs';
import { failure } from '../panel/builder.js';

const NONE = { env: { LLM_URL: 'http://127.0.0.1:1/v1' } }, LANGS = ['en', 'zh', 'zh-Hant'];
// These open without an AI, and need one for the next thing said to them.
const NEXT = { decide: 'decide', practice: 'practice', interpreter: 'interpreter' };
const says = (list, lang) => list.flatMap((s) => (s.words[lang] ?? s.words.en).say.map((text) => ({ id: s.id, text })));

test('every sentence offered while no AI is chosen is done, and every one left out needs an AI', async (t) => {
  const w = await watched(t, NONE), health = (await w.get('health', { from: 'computer' })).json;
  assert.ok(health.llm.none, 'no AI is chosen');
  const offered = sayingsFor(health), later = sayingsOff(health).map((s) => s.id);
  for (const lang of LANGS) {
    const yes = says(offered, lang), known = new Set(yes.map((s) => s.text));
    assert.ok(yes.length > 15, `${lang}: ${yes.length}`);
    const no = says(SAYINGS.filter((s) => !later.includes(s.id) && !/^(workiq|picture)$/.test(s.needs ?? '')), lang).filter((s) => !known.has(s.text));
    for (const { id, text } of [...yes, ...TRY_FIRST[lang].map((one) => ({ id: 'home', text: one })), ...no.map((s) => ({ ...s, out: true }))].map((s) => ({ out: false, ...s }))) {
      const out = no.some((s) => s.text === text), r = await w.post('ask-text', { text }, { from: 'computer', headers: { 'Content-Type': 'application/json' } }), { reply = '', tool, error = '' } = r.json ?? {};
      const needs = Boolean(error) || r.status !== 200 || (tool?.kind === 'builder' && tool.do === 'watch') || /No model is ready|没有可用的模型|沒有可用的模型/.test(reply) || (NEXT[id] && tool?.kind === NEXT[id]) || (['cards', 'desk'].includes(id) && !tool);
      assert.equal(needs, out, `${lang} ${id} "${text}" ${out ? 'is left out, and works without an AI' : 'is offered, and does not work without an AI'}: ${r.status} ${error || reply}`);
    }
  }
  assert.deepEqual(w.connections().filter((c) => c.outside), []);
});

test('with an AI, the examples are the same as ever; without one, no line is left empty and Try it still begins with six', () => {
  const some = { workIq: { on: false }, llm: { ok: true } }, none = { workIq: { on: false }, llm: { ok: false, none: { en: 'x' } } }, off = { workIq: { on: false }, llm: { ok: false } };
  assert.deepEqual(sayingsFor(off), sayingsFor(some), 'an AI that was chosen and is not answering changes nothing here');
  assert.equal(sayingsFor(some).find((s) => s.id === 'ask').id, 'ask');
  for (const s of sayingsFor(none)) for (const lang of LANGS) assert.ok((s.words[lang] ?? s.words.en).say.length, `${s.id} ${lang}`);
  assert.deepEqual(firstOf(sayingsFor({ ...some, off: ['calendar'] })).map((s) => s.id), ['sums', 'timer', 'open', 'steps', 'list', 'apps']);
  assert.deepEqual(firstOf(sayingsFor({ ...none, off: ['calendar'] })).map((s) => s.id), ['sums', 'timer', 'open', 'focus', 'list', 'apps']);
});

test('the three sentences of Home and the ideas on Apps are there in each language, and the ideas are made without a model', () => {
  for (const lang of LANGS) {
    assert.equal(TRY_FIRST[lang].length, 3);
    assert.ok(recipeFor(TRY_FIRST[lang][1].replace(/^Make me an? |^给我做一个|^給我做一個/, ''), lang, new Date()), lang);
    for (const idea of SIMPLE_IDEAS) assert.ok(recipeFor(idea[lang], lang, new Date()), `${lang} ${idea[lang]}`);
  }
  assert.deepEqual(failure({ kind: 'noModel' }).ways, ['again']);
});
