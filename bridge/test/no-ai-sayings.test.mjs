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

test('typed where the display is and no AI is chosen: only what needs an AI is told so; questions about CanUEven, a greeting and a refusal are not', async (t) => {
  const w = await watched(t, NONE);
  const said = async (text) => { const zh = /\p{Script=Han}/u.test(text), r = await w.post('chat/say', { text, language: zh ? 'zh' : 'en', zone: 'UTC', at: { screen: 'home', trying: true } }, { from: 'computer', headers: { 'Content-Type': 'application/json', Origin: `http://localhost:${w.port}` } }); return String(r.text).trim().split('\n').map((l) => JSON.parse(l)).findLast((l) => l.line).line; };
  for (const text of ['who won the world cup in 1998?', 'tell me a joke', 'how much does a tesla cost?', 'how do I change a tyre?', 'is Rome safe?', 'which version of the bible is best?', "don't you think it is late?", 'how do I learn a new language?', '讲个笑话', '特斯拉多少钱？', '罗马安全吗？', '怎么学德语？', '不要的衣服怎么处理？'])
    assert.equal((await said(text)).needsAi, true, text);
  for (const text of ['Is it free?', 'Which version is this?', 'What version is it?', 'Change the language', 'Can it speak German?', 'How long does the battery last?', 'Can it take pictures?', 'How do I ask a question?', '要钱吗？', '多少钱？', '安全吗？', '这是哪个版本？', '版本号是多少', '怎么切换语言？', '换成英文', '怎么做一个应用？', '电池能用多久？']) {
    const line = await said(text); assert.ok(!line.needsAi && (line.text.length > 12 || line.choose?.length || line.show), `${text}: ${line.text}`);
  }
  for (const [text, is] of [['hello', /^Hello\./], ['Thank you', /^You're welcome\.$/], ['no', /Nothing was done/], ["Don't set a timer", /Nothing was done/], ['No timer please', /Nothing was done/], ["Don't build anything", /Nothing was done/], ['你好', /^你好/], ['谢谢', /^不客气/], ['不要', /什么都没有做/], ['不要计时', /什么都没有做/]]) {
    const line = await said(text); assert.match(line.text, is, text); assert.ok(!line.needsAi && !line.tool, text);
  }
});

test('"What do you know about me?" with no AI chosen: no question goes to a model, and LM Studio keeps no log of one', async (t) => {
  const w = await watched(t, NONE), hold = async (text) => (await w.post('ask-text', { text }, { from: 'computer', headers: { 'Content-Type': 'application/json' } })).json.reply;
  for (const [text, says, not] of [['What do you know about me?', /No AI is chosen yet, so no question goes anywhere\./, /only to the model|LM Studio keeps/], ['你保存了什么', /还没有选择 AI，所以问题不会发到任何地方。/, /只交给|LM Studio 有自己的日志/]]) {
    const reply = await hold(text); assert.match(reply, says); assert.doesNotMatch(reply, not);
  }
});
