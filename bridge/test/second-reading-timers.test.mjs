// A second reading of the timer and sentence rules: more time for a running timer is said back with its amount, and no
// rule that reads a sentence takes long, however long the sentence is.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FEATURES, featureFor } from '../features/index.mjs';
import { glassApps } from '../features/glassapps.mjs';
import { onlyTold, askedToAdd, wished, unjoined } from '../features/told.mjs';
import { asks, onlyReads, orderFirst, remarked, timesSomething, toldOfEarlier } from '../features/chinese-question.mjs';
import { inPlainChinese } from '../features/chinese.mjs';
import { againIn, putRightIn } from '../features/talk.mjs';
import { cleaned, onlyAsks } from '../assistant/whole.mjs';
import { offPart } from '../features/assistant.mjs';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'second-reading-'));
const ctxFor = (text, about = null, extra = {}) => {
  const zh = /\p{Script=Han}/u.test(text), timers = about?.timers ?? [];
  const ctx = { text, zh, lang: zh ? 'zh' : 'en', typed: false, tools: true, about, has: about ? [about.kind] : [], timers, zone: 'Europe/Berlin', since: 'x', aside: false, mark: '', encrypted: true, here: false, cancel: null, folder, appsFolder: path.join(folder, 'apps'), features: FEATURES,
    cfg: { provider: { cloud: false }, workIq: null, chinese: 'simplified' }, script: async (t) => t, talk: () => [], kept: () => false, keepInTalk() {}, stay() {}, forget() {}, apps: () => 0, builderView: () => ({}), model: async () => 'x', write: async () => { throw new Error('No model is asked here.'); }, ...extra };
  ctx.later = () => ctx;
  return ctx;
};
const { runner } = glassApps(ctxFor(''));
after(() => { runner.end(); fs.rmSync(folder, { recursive: true, force: true }); });

const running = (label) => ({ kind: 'timer', timers: [{ label, seconds: 1200, left: 600 }] });
async function say(text, about) {
  const ctx = ctxFor(text, about), got = await featureFor(text, ctx, FEATURES);
  return got ? got.feature.run(got.asked, ctx) : null;
}

test('more time for a timer by its name is said back with the amount', async () => {
  for (const [said, label, seconds, reply] of [
    ['give the stew another 10 minutes', 'stew', 600, '10 more minutes for stew.'],
    ['the stew could do with another quarter of an hour', 'stew', 900, '15 more minutes for stew.'],
    ['another one minute on the stew', 'stew', 60, '1 more minute for stew.'],
    ['再给炖菜两分钟', '炖菜', 120, '给炖菜加2分钟。'],
  ]) {
    const got = await say(said, running(label));
    assert.deepEqual([got.tool.do, got.tool.name, got.tool.seconds, got.reply], ['add', label, seconds, reply], said);
  }
});

test('"two more minutes on the stew" adds to the stew that runs, and starts no second one', async () => {
  for (const said of ['two more minutes on the stew please', 'two more minutes on the stew', 'two more minutes for the stew', 'another two minutes on the stew please']) {
    const got = await say(said, running('stew'));
    assert.deepEqual([got?.tool?.do, got?.tool?.name, got?.tool?.seconds], ['add', 'stew', 120], said);
  }
  for (const said of ['two more minutes on the stew?', 'two more minutes on the rice']) assert.notEqual((await say(said, running('stew')))?.tool?.do, 'add', said);
});

// ---- how long a rule takes -------------------------------------------------------------
const MOST = 200;                                         // ms for one rule, on LONG characters: far above a slow shared computer, far below a rule that hangs
const LONG = 5000;
const fill = (part, head = '') => (head + part.repeat(Math.ceil(LONG / part.length))).slice(0, LONG);
// many short clauses (each with a start that some rule looks for), and one long clause
const SENTENCES = [
  ...['a, ', 'ok, ', 'and then, ', 'so but ', 'I set, ', 'he said, ', 'the box says, ', 'no need, ', 'add milk, ', 'set a timer, ', 'ten minutes. ', 'never mind, ', 'remind me, '].map((p) => fill(p)),
  fill('a, ', 'I set a timer yesterday, '), fill('and then, ', 'my mum said, '), fill('blue, ', 'no need to set a timer, '), fill('the eggs, ', 'make a list: '),
  ...['word ', 'the ', 'a', 'and ', 'the stew ', 'one ', '1 ', 'another ', 'set a timer for ', 'remind me to ', 'add milk to my list ', 'what is ', 'please ', 'I put the ', 'he wants me to ', 'can we ', 'cancel the '].map((p) => fill(p)),
  fill('very ', 'the stew takes '), fill('word ', 'the stew could do with another '), fill('word ', 'I always '),
  ...['好，', '然后，', '我说，', '妈妈说，', '不用，', '把牛奶，', '定时，', '十分钟。', '算了，', '提醒我，', '还有，'].map((p) => fill(p)),
  fill('好，', '昨天我定了计时器，'), fill('然后，', '妈妈说，'), fill('蓝，', '不用定闹钟，'),
  ...['我', '的', '一', '两', '再', '给', '把', '分钟', '一小时', '炖排骨要', '提醒我', '加到清单', '我可以', '小王让我'].map((p) => fill(p)),
  fill('很', '汤再'), fill('啊', '再给汤'),
  ...['add ', 'put ', 'timer for ', 'no, ', 'in ', 'for the ', 'add milk to my list and ', 'more ', 'lah ', 'thanks '].map((p) => fill(p)),
  ...['添加', '把', '计时', '分钟计时', '设', '加到清单和', '啦', '谢谢'].map((p) => fill(p)),
];
const SCREENS = [null, running('stew'), { kind: 'list', items: [{ text: 'milk' }], timers: [] }];
const RULES = [
  ...FEATURES.flatMap((f) => ['match', 'onDisplay', 'keeps'].filter((k) => f[k]).map((k) => [`${f.name}.${k}`, (text, ctx) => f[k](text, ctx)])),
  ['told.onlyTold', (text) => onlyTold(text, async () => false)],
  ['told.askedToAdd', askedToAdd], ['told.wished', wished], ['told.unjoined', unjoined],
  ...Object.entries({ asks, orderFirst, remarked, toldOfEarlier, onlyReads: (t) => onlyReads({ feature: {}, asked: { say: t } }), timesSomething: (t) => timesSomething({ feature: {}, asked: { say: t } }) }).map(([n, f]) => [`chinese-question.${n}`, f]),
  ['chinese.inPlainChinese', inPlainChinese], ['talk.againIn', (text, ctx) => againIn(text, { ...ctx, last: { answered: true, text: 'what is rain' } })],
  ['talk.putRightIn', (text) => putRightIn(text, 'what is rain')], ['whole.cleaned', cleaned], ['whole.onlyAsks', onlyAsks], ['assistant.offPart', offPart],
];
async function took(rule, text, about) {
  const ctx = ctxFor(text, about);
  const from = performance.now();
  await rule(text, ctx);
  return performance.now() - from;
}

test(`no rule that reads a sentence takes more than ${MOST} ms on ${LONG} characters`, async () => {
  const slow = new Map();                                 // rule -> [ms, the sentence's start], the worst one
  for (const [name, rule] of RULES) {
    for (const text of SENTENCES) for (const about of SCREENS) {
      let ms = await took(rule, text, about);
      // a slow or busy machine: the best of a few runs counts, under the same bound
      for (let again = 0; ms > MOST && again < 4; again++) ms = Math.min(ms, await took(rule, text, about));
      if (ms > MOST && ms > (slow.get(name)?.[0] ?? 0)) slow.set(name, [Math.round(ms), `${text.slice(0, 40)}|${about?.kind ?? '-'}`]);
      if (ms > 20 * MOST) break;
    }
  }
  assert.deepEqual(Object.fromEntries(slow), {});
});

test('a long sentence of many clauses holds the server only a moment', async () => {
  // and long runs of spaces, which no rule gets to see (features/index.mjs)
  for (const sentence of [fill('I set a timer yesterday, ').slice(0, 1000), fill('I set a timer yesterday, ').slice(0, 4000), fill('昨天我定了计时器，好，'),
    ' '.repeat(LONG), `a${' '.repeat(LONG - 2)}b`, `I set a timer${' '.repeat(LONG)}yesterday`]) {
    const size = sentence.length;
    let ms = Infinity;
    for (let again = 0; ms > 500 && again < 3 || ms === Infinity; again++) { const from = performance.now(); await featureFor(sentence, ctxFor(sentence), FEATURES); ms = Math.min(ms, performance.now() - from); }
    assert.ok(ms <= 500, `${size} characters took ${Math.round(ms)} ms`);
  }
});
