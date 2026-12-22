// People talk, they do not say commands: what the rules in talk/ and the other sentence rules make of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { nextTime } from '../features/hours.mjs';
import { clockAnswer, timerRequest } from '../features/timers.mjs';
import { featureFor } from '../features/index.mjs';
import { loosen } from '../talk/words.mjs';
import { wishFor, needsInternet, answerKind } from '../builder/wish.mjs';

test('"at three", said in the evening, is the next three that is not at night, and the answer says which', () => {
  const now = (iso) => Date.parse(iso), next = (h, iso, half = '') => nextTime({ h, m: 0, half }, { zone: 'UTC', now: now(iso) });
  const iso = (got) => new Date(got.at).toISOString().slice(0, 16);
  assert.equal(iso(next(3, '2026-12-22T20:00:00Z')), '2026-12-23T15:00');
  assert.equal(iso(next(5, '2026-12-22T18:30:00Z')), '2026-12-23T17:00');
  assert.equal(new Date(next(3, '2026-12-22T20:00:00Z', 'am').at).toISOString().slice(11, 16), '03:00', 'said, it is the night');
  assert.equal(new Date(next(3, '2026-12-22T01:00:00Z').at).toISOString().slice(11, 16), '03:00', 'at one at night it is the night');
  assert.equal(new Date(next(3, '2026-12-22T11:00:00Z').at).toISOString().slice(11, 16), '15:00');
  assert.equal(new Date(next(7, '2026-12-22T22:00:00Z').at).toISOString().slice(11, 16), '07:00', 'seven, said at ten, is the morning');
  const say = (text, zh, hour12 = !zh) => clockAnswer(timerRequest(text), { zone: 'UTC', zh, hour12, cfg: { workIq: true } }, now('2026-12-22T20:00:00Z'));
  assert.equal(say('remind me at three to call home').tool.seconds, 19 * 3600);
  assert.match(say('remind me at three to call home').reply, /^3:00 PM tomorrow\nCall home\n.*CanUEven closes.*3:00 AM/);
  assert.match(say('三点提醒我打电话回家', true).reply, /^明天15:00\n.*\n.*凌晨3点/);
  assert.match(say('remind me at 3 am to call home').reply, /3:00 AM/);
  assert.equal(say('remind me at 3 am to call home').tool.do, 'start');
});

test('asking what an app costs or takes is no wish for one', () => {
  for (const q of ['开发一个手机应用大概要花多少钱', '做一个应用需要多久', '制作一个小程序难吗', '写一个应用要学什么', '做一個應用要多少錢']) assert.equal(wishFor(q), null, q);
  for (const w of ['做一个应用，告诉我还剩多少天', '做一个应用显示我接下来的两个会议', '帮我做一个小程序，记我喝了多少水']) assert.ok(wishFor(w), w);
});

test('a wish that needs no internet is built, one for live weather, scores or prices is not', () => {
  for (const w of ['a packing list for cold weather', 'a checklist for bad weather', 'sales forecast for my team, I add the deals', 'cash forecast by month', 'a sprint burndown forecast', 'converts euros to dollars at the exchange rate I set',
    'splits the ticket price between four people', 'works out the fuel price per person on a trip', 'practice my stock market pitch', '汇率换算，汇率我自己设']) assert.equal(needsInternet(w), '', w);
  for (const [w, what] of [['shows the weather', 'weather'], ['the weather forecast for tomorrow', 'weather'], ['tells me if it will rain', 'weather'], ['live football scores', 'scores'], ['shows the bitcoin price', 'prices'], ['the exchange rate of the euro', 'prices'], ['显示今天的天气', 'weather'], ['显示汇率', 'prices']]) assert.equal(needsInternet(w), what, w);
});

test('what answers an app\'s question is not taken for a new question', () => {
  for (const a of ['How many glasses I drink', 'What I spend on food', 'What I ate today', 'Where I parked', 'How long I slept', 'how much we spent', 'Push-ups']) assert.equal(answerKind(a), 'answer', a);
  for (const q of ['how many glasses did I drink', 'how much water should I drink', 'how long have we got', 'what if I miss the train', 'what happens when I press it', 'What I spend on food?', 'where am I', 'what time is it', 'how are you']) assert.equal(answerKind(q), 'other', q);
});

test('several timers of one length, a thousands comma, and names without "an"', () => {
  const of = (text) => { const t = timerRequest(text); return t && (t.timers ?? [t]).map((x) => [x.seconds, x.label]); };
  assert.deepEqual(of('set two timers for 5 minutes'), [[300, ''], [300, '']]);
  assert.deepEqual(of('Set 3 timers of ten minutes each'), [[600, ''], [600, ''], [600, '']]);
  assert.deepEqual(of('set a two eggs timer for 5 minutes'), [[300, 'two eggs']]);
  assert.deepEqual(of('Set a timer for 1,200 seconds'), [[1200, '']]); assert.deepEqual(of('Set a timer for 1,440 minutes.'), [[86400, '']]); assert.deepEqual(of('set a timer for 2,5 minutes'), [[150, '']]);
  assert.deepEqual(of('set a pasta timer for 8 minutes and an egg timer for 6 minutes'), [[480, 'pasta'], [360, 'egg']]);
});

test('what is taken off the front of a sentence never turns it into its opposite', () => {
  for (const t of ['能不能简单一点', '你能不能讲简单点']) assert.doesNotMatch(loosen(t).s, /^不能/, t);
});

test('"stop" with nothing to stop is a short OK, and does not sound as if an app had stopped being built', async () => {
  const of = async (text, state) => { const ctx = { text, zh: /[\u3400-\u9fff]/u.test(text), lang: 'en', typed: true, about: null, cfg: {}, script: (t) => t, maker: { answering: () => '', current: () => ({ id: '', open: false }), names: () => [], look() {}, passed() {}, jobs: () => (state ? [{ id: 'j', name: 'Water', state }] : []), job: () => null, news: () => ({ state: 'gone' }) } }; const got = await featureFor(text, ctx); return got.feature.run(got.asked, ctx); };
  assert.equal((await of('stop')).reply, 'OK.');
  assert.match((await of('stop', 'building')).reply, /still being built.*stop building the app/); assert.match((await of('算了', 'building')).reply, /还在制作/);
});
