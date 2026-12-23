// People talk, they do not say commands: what the rules in talk/ and the other sentence rules make of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { nextTime } from '../features/hours.mjs';
import { clockAnswer, timerRequest } from '../features/timers.mjs';
import { featureFor } from '../features/index.mjs';
import { meaning } from '../features/talk.mjs';
import { loosen } from '../talk/words.mjs';
import { wishFor, offerFor, needsInternet, answerKind } from '../builder/wish.mjs';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { makeTools } from '../glasses/index.js';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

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
  for (const [text, zh] of [['remind me at three to call home', false], ['三点提醒我打电话回家', true]]) {        // another day: which three is asked
    const got = say(text, zh);
    assert.equal(got.tool, undefined, text);
    assert.match(got.reply, zh ? /上午3还是下午3/ : /3 AM or 3 PM/);
  }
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

test('what a reviewer said as a wearer: a "don\'t", a refusal, a question in between', () => {
  const timer = { kind: 'timer', timers: [{ seconds: 600 }] }, list = { kind: 'list', items: [{ text: 'milk' }, { text: 'eggs' }] };
  const on = (about, more = {}) => ({ about, has: about ? [about.kind] : [], apps: [], ...more }), answered = { answered: true };
  const none = (text, there) => assert.equal(meaning(text, there), null, text);
  for (const t of ['别停计时器', '计时器不要关', '不要取消计时']) none(t, on(timer));
  for (const t of ['Set a pasta timer for ten minutes and a rice timer for twenty', 'cancel the timer and start a new one for five minutes', '取消计时，重新计时五分钟']) none(t, on(timer));
  for (const t of ['clear the list and add apples', '把清单清空，加苹果', 'no eggs for me thanks, I\'m vegan', 'got milk?']) none(t, on(list));
  for (const t of ['I don\'t want to do step three', '我不想做第三步', 'I don\'t need step two']) none(t, on({ kind: 'steps' }));
  // after an answer: "never mind" is about the answer, and "undo" takes no new list or timer away
  for (const t of ['never mind', 'cancel that', '算了']) assert.equal(meaning(t, on(timer, { last: answered }))?.leave, true, t);
  for (const kind of ['list', 'timer']) none('undo', on({ kind, last: { kind, did: 'start', label: '' } }, { last: answered }));
  assert.equal(meaning('stop the timer', on(timer, { last: answered }))?.say, 'Stop the timer');
  assert.equal(timerRequest('Set a timer for ten minutes and tell me a joke'), null);
});

test('a countdown nobody called an app is offered, and built only after the tap', () => {
  for (const t of ['make me a countdown to Christmas', 'create a Christmas countdown', '帮我做一个圣诞节倒计时']) {
    assert.ok(offerFor(t), t);
    assert.equal(wishFor(t), null, t);
  }
  for (const t of ['write me a poem', 'countdown to Christmas', 'how long is the countdown to Christmas']) assert.equal(offerFor(t), '', t);
});

test('a second look: the same guards still obey ordinary orders', () => {
  const timer = { kind: 'timer', timers: [{ seconds: 600 }] }, list = { kind: 'list', items: [{ text: 'milk' }, { text: 'eggs' }] };
  const on = (about, more = {}) => ({ about, has: about ? [about.kind] : [], apps: [], ...more });
  for (const t of ['stop', 'stop it', 'cancel it', 'turn it off', '取消吧', '停掉吧']) assert.equal(meaning(t, on(timer, { last: { answered: true } }))?.say?.length > 0, true, t);
  for (const t of ['I don\'t want to do step one, go to step three', 'I don\'t need that step, skip it', '不用第二步了，下一步']) assert.ok(meaning(t, on({ kind: 'steps' })), t);
  for (const t of ['不要停，加五分钟', '取消计时，别删清单', 'stop the timer and start cooking', '取消计时，重新定五分钟']) assert.ok(meaning(t, on(timer)), t);
  assert.ok(meaning('undo', on({ ...timer, last: { kind: 'timer', did: 'start', label: '' } }, { last: { answered: true, ordered: true } })));
  assert.deepEqual(meaning('no milk for me, take it off', on(list))?.tool?.off, ['milk']);
});

test('lengths and times of day that were read as something else', () => {
  const is = (t, seconds, label = '') => assert.deepEqual(timerRequest(t), { kind: 'timer', do: 'start', seconds, label }, t);
  is('set a timer for five minutes from now', 300);
  is('set a timer for 10 minutes on the pasta', 600, 'pasta');
  is('set a timer for one thousand seconds', 1000);
  is('定一个一小时二十的计时器', 4800);
  is('两分三十计时', 150);
  for (const t of ['set a timer for 1 day', 'set a timer for a day']) assert.equal(timerRequest(t)?.do, 'tooLong', t);
  for (const [t, h, m] of [['remind me at ten to midnight', 23, 50], ['remind me at five to noon', 11, 55], ['remind me at ten past noon', 12, 10], ['remind me at ten past midnight', 0, 10]]) {
    const got = timerRequest(t);
    assert.deepEqual([got?.h, got?.m, got?.half], [h, m, 'exact'], t);
  }
});

test('"别开…" opens nothing: the app named after "don\'t" is not opened', () => {
  const apps = [{ id: 'score', name: 'Score', zh: { name: '记分板' } }];
  const there = { about: null, has: [], apps };
  for (const t of ['别开记分板', '不要打开记分板', '先别打開記分板', '不用打开记分板']) assert.equal(meaning(t, there)?.say, undefined, t);
  assert.equal(meaning('打开记分板', there)?.say, '打开应用记分板');
});

test('forget, delete notes, a gate code, and a point that is not a minute', async () => {
  const { touchRequest } = await import('../features/touch.mjs'), { keptRequest } = await import('../features/kept.mjs'), { timerRequest } = await import('../features/timers.mjs');
  assert.equal(touchRequest('Forget everything I told you')?.do, 'forget');
  assert.equal(touchRequest('忘掉我告诉你的一切')?.do, 'forget');
  assert.equal((await import('../answers.mjs')).spokenAgain('Forget what I just said'), 'new');   // after "the last note", which comes first
  for (const t of ['Delete all my notes', 'delete my notes', '删除所有笔记', '把我的笔记全部删掉']) assert.equal(keptRequest(t)?.do, 'deleteAll', t);
  for (const t of ['Remember the gate code 4471', 'remember my locker number 112']) assert.equal(keptRequest(t)?.do, 'keep', t);
  for (const t of ['记住单词的方法有哪些', 'remember the day we met', 'remember the Alamo']) assert.notEqual(keptRequest(t)?.do, 'keep', t);
  assert.equal(timerRequest('给我加一分'), null);
  assert.equal(timerRequest('给红队加两分'), null);
  assert.equal(timerRequest('加一分钟')?.do, 'add');
  assert.equal(timerRequest('计时器加一分')?.do, 'add');
});

test('said as people say it: a correction, "um", half two, a remark after, the reason first', async () => {
  const { timerRequest } = await import('../features/timers.mjs'), { keptRequest } = await import('../features/kept.mjs'), { saidItems } = await import('../features/basics.mjs');
  const is = (said, want) => { const got = timerRequest(said); for (const [k, v] of Object.entries(want)) assert.equal(got?.[k], v, `${said}: ${k}`); };
  is('remind me at three, no, four, to ring Gary', { h: 4, label: 'ring Gary' });
  is('set a timer for ten, um, minutes', { do: 'start', seconds: 600 });
  is('remind me at twelve thirty I mean twelve fifteen about lunch duty', { h: 12, m: 15, label: 'lunch duty' });
  is('remind me at half two to ring the school', { h: 2, m: 30 });
  is('cancel the tablets reminder, he has already had them', { do: 'stop', name: 'tablets' });
  is('what reminders do I have', { do: 'show' });
  is('Make the eggs one two more minutes', { do: 'add', seconds: 120, name: 'eggs' });
  is('add two minutes to the eggs one', { do: 'add', seconds: 120, name: 'eggs' });
  is('Nut allergy on table four, remind me in ten minutes', { do: 'start', seconds: 600, label: 'Nut allergy on table four' });
  for (const t of ['note the isolator is off', 'write down his blood pressure was 140 over 90', 'note for the Acme invoice, it is overdue']) assert.equal(keptRequest(t)?.do, 'keep', t);
  assert.notEqual(keptRequest('note the difference between affect and effect is')?.do, 'keep');
  assert.deepEqual(saidItems('um, milk, eggs'), ['milk', 'eggs']);
});

test('timers and lists as a second wearer tried them', async () => {
  const { makeTools } = await import('../glasses/index.js');
  let at = 1e12, shown = '';
  const t = makeTools({ draw: (x) => { shown = x; }, home: (x) => { shown = x || 'home'; }, now: () => at });
  const start = (seconds, label) => t.take({ kind: 'timer', do: 'start', seconds, label, lang: 'en' }), say = (tool) => { t.away(); t.take({ kind: 'timer', lang: 'en', ...tool }); };
  const pass = (s) => { for (let i = 0; i < s; i++) { at += 1000; t.tick(); } };
  start(600, 'rice'); start(60, 'tea'); pass(62);
  say({ do: 'stop' });
  assert.match(shown, /Tea: stopped/, '"stop" stops the one that rings');
  say({ do: 'show' }); assert.match(shown, /^Rice/);
  say({ do: 'add', seconds: -900 }); pass(2); say({ do: 'undo' });
  assert.match(shown, /^Back: Rice/, 'taking off too much is taken back');
});

test('a correction of the reminder just set keeps it a time of day, and one of a countdown keeps it a countdown', () => {
  const after = (text, label = 'call Bob') => ({ about: null, has: ['timer'], apps: [], last: { text, timers: [{ seconds: 900, label }] } });
  const reminder = after('remind me at three to call Bob'), of = (said, there = reminder) => { const got = meaning(said, there); return got?.say ?? (got?.tool ? `${got.tool.do} ${got.tool.label ?? got.tool.seconds}` : null); };
  assert.equal(of('no wait, make that twelve', after('remind me at quarter past twelve to call Bob')), 'remind me at twelve to call Bob');
  for (const [said, want] of [['no, make it eight', 'at eight'], ['move it to four', 'at four'], ['not three, four', 'at four'], ['half past four instead', 'at half past four'], ['not Tuesday, Wednesday', 'on wednesday']]) assert.equal(of(said), `remind me ${want} to call Bob`, said);
  assert.equal(of('make it four', after('remind me at 3 pm to call Bob')), 'remind me at four pm to call Bob');
  assert.equal(of('no, to call Sam'), 'remind me at 3:00 to call Sam');
  const zh = after('三点提醒我打电话给小明', '打电话给小明');
  for (const [said, want] of [['不对，改成四点', '四点提醒我打电话给小明'], ['挪到四点', '四点提醒我打电话给小明'], ['改成八点吧', '八点提醒我打电话给小明'], ['不，是给小红打电话', '三点提醒我给小红打电话']]) assert.equal(of(said, zh), want, said);
  const countdown = after('set a timer for five minutes', '');
  assert.equal(of('actually ten minutes', countdown), 'Set a timer for 10 minutes');
  assert.equal(of('no, call it pasta', countdown), 'name pasta');
  for (const q of ['why is the sky blue?', 'four', 'no, to be honest how does that work', 'no, what is at four']) assert.equal(of(q), null, q);
  assert.equal(of('make that twelve', { about: null, has: [], apps: [], last: null }), null);
});

test('"a minute thirty" before a word for the timer is ninety seconds', () => {
  const is = (t, seconds, label) => assert.deepEqual(timerRequest(t), { kind: 'timer', do: 'start', seconds, label }, t);
  is('give me a minute thirty rest timer', 90, 'rest');
  is('an hour twenty nap timer', 4800, 'nap');
  is('set a ten minute one egg timer', 600, 'one egg');
});

test('a long dictated note stays whole, with its "not", commas and "and"', async () => {
  const { keptRequest } = await import('../features/kept.mjs');
  const there = { about: null, has: [], apps: [] };
  for (const [said, want] of [
    ['jot down that the meeting is on Friday, not Thursday, and bring milk, eggs and bread', 'The meeting is on Friday, not Thursday, and bring milk, eggs and bread'],
    ['Note for Henderson, the lease, the deed and the keys are with Ann.', 'For Henderson, the lease, the deed and the keys are with Ann'],
    ['Note for Henderson. Client says the lease was signed on the third of March, not the thirteenth.', 'For Henderson. Client says the lease was signed on the third of March, not the thirteenth'],
    ['Make a note for Henderson: client says the lease was signed on the third of March, not the thirteenth.', 'For Henderson: client says the lease was signed on the third of March, not the thirteenth'],
  ]) {
    assert.equal(meaning(said, there), null, said);
    assert.equal(keptRequest(said)?.text, want, said);
  }
  assert.equal(meaning('jot down milk, eggs and bread', there)?.tool?.kind, 'list', 'things alone are still a list');
});

test('every line of a list that is asked for is kept, and the list that made room is named', async () => {
  const there = { about: null, has: [], apps: [] };
  for (const said of ['make a new list for the car, tyres, wiper blades and, the rattle from the back', 'make a list for the car: tyres, wiper blades and the rattle from the back']) {
    const { tool } = meaning(said, there);
    assert.deepEqual([tool.title, tool.items], ['Car list', ['tyres', 'wiper blades', 'rattle from the back']], said);
  }
  const { makeTools } = await import('../glasses/index.js');
  let shown = '';
  const tools = makeTools({ draw: (x) => { shown = x; }, home: () => {} });
  tools.take({ kind: 'list', do: 'start', title: 'Shopping list', items: ['milk'], lang: 'en' });
  tools.take({ kind: 'list', do: 'start', title: 'Car list', items: ['tyres'], lang: 'en' });
  assert.match(shown, /Say "undo" for Shopping list/);
  tools.take({ kind: 'list', do: 'undo', lang: 'en' });
  assert.match(shown, /milk/);
});

test('"no, make it ..." puts right the note or the list line just made', async (t) => {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { corrected, readKept } = await import('../features/kept.mjs'), kept = (await import('../features/kept.mjs')).default;
  for (const [said, was, want] of [['no, make it oat milk', 'Buy milk', 'Buy oat milk'], ['not Tuesday, Wednesday', 'The dentist is on Tuesday', 'The dentist is on Wednesday'],
    ['no, it\'s 4417', 'The gate code is 4471', 'The gate code is 4417'], ['I mean Wednesday not Tuesday', 'The meeting is Tuesday', 'The meeting is Wednesday']]) assert.equal(corrected(said, was), want, said);
  for (const said of ['no, make it shorter', 'no, it\'s raining', 'what is the time', 'is it not raining, or is it', 'make a shopping list']) assert.equal(corrected(said, 'The meeting is Tuesday'), null, said);
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-fix-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  fs.writeFileSync(path.join(folder, 'remembered.json'), JSON.stringify({ on: true, items: [] }));
  const ctx = { folder, zh: false, lang: 'en', cfg: {}, talk: () => [] };
  const say = async (text) => { const got = await kept.run(await kept.match(text, ctx), ctx); kept.phone['POST kept-yes'](ctx, { body: { id: got.tool.id } }); };
  await say('take a note: the dentist is on Tuesday');
  assert.ok(kept.onDisplay('no, not Tuesday, Wednesday'));
  await say('no, not Tuesday, Wednesday');
  assert.deepEqual(readKept(folder).items.map((i) => i.text), ['The dentist is on Wednesday']);
  kept.forget('everything');
  const list = { kind: 'list', items: ['apples', 'bread'].map((text) => ({ text, done: false })) };
  assert.deepEqual(meaning('no, I meant brown bread', { about: list, has: ['list'], apps: [] })?.tool?.swap, [{ from: 'bread', to: 'brown bread' }]);
});

test('an "um" in a spelling question is not spelled', async () => {
  for (const [said, word] of [['how do you spell, um, Siobhan', 'Siobhan'], ['how is Siobhan, um, spelled', 'Siobhan'], ['how do you spell um', 'um']]) {
    const { asked } = await featureFor(said, { text: said, zh: false, lang: 'en', typed: true, cfg: {}, script: (x) => x, folder: 'none' });
    assert.deepEqual([asked.kind, asked.text], ['spell', word], said);
  }
});

test('a running timer is meant by its name, and only when one has that name', () => {
  const timers = [{ seconds: 600, label: 'Mrs Kelly' }, { seconds: 600, label: 'blood pressure' }, { seconds: 300, label: '血压' }];
  const of = (text, it = timers) => { const m = meaning(text, { about: null, has: ['timer'], timers: it, last: null, apps: [], calendar: false })?.tool; return m ? `${m.do} ${m.name} ${m.seconds ?? ''}`.trim() : null; };
  for (const [said, want] of [["how long's left on Mrs Kelly", 'show Mrs Kelly'], ['how long left on the blood pressure', 'show blood pressure'], ['add five minutes to Mrs Kelly', 'add Mrs Kelly 300'],
    ['take two minutes off the blood pressure', 'add blood pressure -120'], ['血压还有多久', 'show 血压'], ['还剩多久血压', 'show 血压'], ['给血压加五分钟', 'add 血压 300']]) assert.equal(of(said), want, said);
  for (const q of ['how is Mrs Kelly', 'how long is Mrs Kelly', 'what is normal blood pressure', 'how long left on the blood pressure tablets', '血压多少正常']) assert.equal(of(q), null, q);
  assert.equal(of('how long left on the blood pressure', []), null);
});

test('a paused timer behind the first screen goes on when it is told to', async () => {
  const { makeTools } = await import('../glasses/index.js');
  const t = makeTools({ draw: () => {}, home: () => {} });
  t.take({ kind: 'timer', do: 'start', seconds: 600, label: 'tea', lang: 'en' });
  t.away(); t.take({ kind: 'timer', do: 'pause', lang: 'en' });
  t.away(); t.away();                                                      // and home again: nothing of it is on the display
  assert.deepEqual(t.timers.map((x) => [x.label, x.paused]), [['tea', true]]);
  for (const said of ['resume', 'unpause', 'go on']) assert.equal(meaning(said, { about: { last: { kind: 'timer', did: 'pause' } }, has: t.has, timers: t.timers, last: null, apps: [], calendar: false })?.say, 'Resume the timer', said);
});

test('"close the app", "go back": to the first screen, and nothing is stopped or made', () => {
  const there = (about, has, answered) => ({ about, has, timers: [], last: answered ? { answered: true } : null, apps: [], calendar: false });
  for (const said of ['close the app', 'close the quiz', 'go back', '关闭测验', '返回']) assert.equal(meaning(said, there(null, ['quiz']))?.leave, true, said);
  assert.match(meaning('close the list', there({ kind: 'list', items: [] }, ['list'])).reply, /still there/);
  assert.equal(meaning('close the app', there(null, [])), null, 'with nothing there it is for the model');
  assert.equal(meaning('go back', there(null, ['list'], true)), null);
  assert.equal(meaning('how do I close the app on my phone', there(null, ['quiz'])), null);
});

test('what cannot be done is said: a reminder that repeats, or one counted back from a time said before', () => {
  for (const [said, what] of [['remind me every hour', 'repeat'], ['remind me every 20 minutes to stretch', 'repeat'], ['every hour remind me to stand up', 'repeat'], ['每小时提醒我喝水', 'repeat'], ['每隔一个小时提醒我喝水', 'repeat'],
    ['remind me twenty minutes before', 'before'], ['remind me 20 minutes before that', 'before']]) assert.equal(timerRequest(said)?.do, what, said);
  for (const said of ['remind me what I do every day', 'remind me to call every customer in ten minutes', 'how often should I drink water every hour', '每个小时提醒我喝水有用吗']) assert.ok(!['repeat', 'before'].includes(timerRequest(said)?.do), said);
  assert.match(clockAnswer(timerRequest('remind me every hour'), { zh: false }).reply, /cannot repeat/);
});

test('subtitles are switched off in Chinese with the word first', async () => {
  const { captionsRequest } = await import('../features/captions.mjs');
  assert.equal(captionsRequest('字幕关掉'), 'stop');
});

test('where it is not sure, a rule takes nothing: "another one, …", and a sum about a length', async () => {
  const { meaning } = await import('../features/talk.mjs');
  const about = { kind: 'timer', timers: [{ seconds: 600, label: 'pasta', left: 300 }] };
  for (const t of ['another one, eggs, six and a half minutes', "a litre over eight hours, what's that per hour"]) assert.equal(meaning(t, { about, has: ['timer'], apps: [] }), null, t);
  assert.equal(meaning('another minute', { about, has: ['timer'], apps: [] })?.tool?.do, 'add');
});

test('several reminders or timers in one sentence: all set and listed, or none and the part is named', async () => {
  const { featureFor } = await import('../features/index.mjs');
  const morning = Date.parse('2026-12-22T08:00:00Z');
  const say = (text, now = morning) => clockAnswer(timerRequest(text), { zone: 'UTC', zh: /[\u3400-\u9fff]/u.test(text), cfg: { workIq: true } }, now);
  const set = (text, ...want) => assert.deepEqual(say(text)?.tool?.timers?.map((t) => [t.clock ?? t.seconds, t.label]), want, text);
  set('remind me I\'ve got Henderson at nine fifteen, Kapoor at eleven and, er, the Blue Anchor at half one', [555, 'Henderson'], [660, 'Kapoor'], [810, 'the Blue Anchor']);
  set('remind me at two to call Sam and at four to lock up', [840, 'call Sam'], [960, 'lock up']);
  set('remind me to call Sam at two and lock up at four', [840, 'call Sam'], [960, 'lock up']);
  set('remind me in ten minutes to call Sam and in twenty to lock up', [600, 'call Sam'], [1200, 'lock up']);
  set('提醒我两点给小王打电话，四点锁门', [840, '给小王打电话'], [960, '锁门']);
  set('两点提醒我打电话，四点提醒我锁门', [840, '打电话'], [960, '锁门']);
  assert.match(say('remind me at two to call Sam and at four to lock up').reply, /14:00 Call Sam\n16:00 Lock up\n/);
  assert.match(say('remind me at two to call Sam and at four to lock up', Date.parse('2026-12-22T20:00:00Z')).reply, /^Nothing set[^]*2 AM or 2 PM/);

  for (const [text, part] of [['remind me at two to call Sam and after lunch to lock up', 'after lunch to lock up'], ['remind me to call Sam at two, lock up at four and feed the cat', 'feed the cat'],
    ['remind me tomorrow at two to call Sam and at four to lock up', 'tomorrow at two to call Sam'], ['timers for pasta nine minutes and eggs', 'eggs'], ['计时器：面九分钟，鸡蛋', '鸡蛋']]) {
    const got = say(text);
    assert.equal(got?.tool, undefined, text);
    assert.ok(got.reply.includes(part), `${text}: ${got.reply}`);
  }

  // passed already: none of them
  const late = say('remind me today at two to call Sam and at four to lock up', Date.parse('2026-12-22T15:00:00Z'));
  assert.deepEqual([late.tool, /today at two to call Sam/.test(late.reply)], [undefined, true], late.reply);

  for (const [text, label] of [['remind me at five to buy bread and milk', 'buy bread and milk'], ['remind me at five to meet at gate 4', 'meet at gate 4'],
    ['remind me at five to tell Tom and Jane the meeting is at six', ''], ['remind me to ring mum and dad at six', 'ring mum and dad'], ['提醒我五点买面包和牛奶', '买面包和牛奶']]) {
    const got = timerRequest(text);
    assert.equal(got.do, 'clock', text);
    if (label) assert.equal(got.label, label, text);
  }

  const zh = { kind: 'timer', do: 'start', timers: [{ seconds: 540, label: '面' }, { seconds: 360, label: '蛋' }] };
  assert.deepEqual(timerRequest('面九分钟，蛋六分钟计时'), zh);
  assert.deepEqual(timerRequest('计时器：面九分钟，蛋六分钟'), zh);

  // as the computer takes it: nothing before the timer rules gets there first
  const ctx = { text: '', zh: false, lang: 'en', typed: true, about: null, has: [], apps: [], cfg: { workIq: true }, zone: 'UTC', script: (t) => t, maker: { answering: () => '', current: () => ({ id: '', open: false }), names: () => [], look() {}, passed() {}, jobs: () => [], job: () => null, news: () => ({ state: 'gone' }) } };
  // in the morning, so that two and four are still to come today: late in the day they are tomorrow's
  const real = Date.now; Date.now = () => Date.parse('2026-12-22T08:00:00Z');
  try {
    for (const [text, n] of [['remind me at two to call Sam and at four to lock up', 2], ['timers for pasta nine minutes and eggs six', 2]]) {
      const got = await featureFor(text, { ...ctx, text }), done = await got.feature.run(got.asked, { ...ctx, text });
      assert.equal(done.tool.timers.length, n, text);
    }
  } finally { Date.now = real; }
});

test('a time taken back inside one sentence: one reminder at the time that is meant, or nothing', () => {
  const none = { about: null, has: [], apps: [], last: null };
  for (const [said, want] of [['remind me at three to call home, no, at four', 'remind me at four to call home'], ['remind me at three to call home, I mean four', 'remind me at four to call home'],
    ['remind me in ten minutes to stretch, no, twenty', 'remind me in twenty minutes to stretch'], ['remind me on Friday at nine, no, ten to call Sam', 'remind me on Friday at ten to call Sam'],
    ['remind me on Friday at nine to call Sam, no, make it Saturday', 'remind me on Friday at nine to call Sam'.replace('Friday', 'Saturday')],
    ['三点提醒我开会，不对，四点', '四点提醒我开会'], ['提醒我三点开会，不是，四点', '提醒我四点开会'], ['三点，不对，四点提醒我开会', '四点提醒我开会']]) assert.equal(meaning(said, none)?.say, want, said);
  for (const said of ['remind me at five to buy eggs, actually twelve', '提醒我三点去，不是四点']) {
    const got = meaning(said, none);
    assert.equal(got.say ?? got.tool, undefined, said); assert.match(got.reply, /^(?:Nothing set|一个也没设)/, said);
  }
  for (const said of ['remind me at five to call Jo, sorry, Joe', 'remind me at three to buy milk, no sugar']) assert.equal(meaning(said, none), null, said);
});

test('"move it to five" after several reminders in one sentence asks which one', () => {
  const there = { about: null, has: ['timer'], apps: [], last: { text: 'remind me at two to call Sam and at four to lock up', timers: [{ seconds: 900, label: 'call Sam' }, { seconds: 1800, label: 'lock up' }] } };
  const got = meaning('move it to five', there);
  assert.equal(got.say ?? got.tool, undefined);
  assert.match(got.reply, /^Which one\? Nothing was changed\. You set: call Sam, lock up\./);
});

// ---- "never mind" right after an order: whole conversations, the real bridge and the page's tools ----------
const here = path.dirname(fileURLToPath(import.meta.url)), KEY = 'test-key-0123456789abcdefghijklmn';

test('"undo", "撤销" take back the order just given and nothing older; "never mind", "算了" only what waits for its tap', async (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-takeback-'));
  const model = http.createServer((req, res) => {
    req.resume(); req.on('end', () => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(req.url.endsWith('/models') ? { models: [{ type: 'llm', key: 'test/model', loaded_instances: [{ id: 'test/model' }] }] } : { choices: [{ message: { role: 'assistant', content: 'Bananas are rich in potassium.' } }] })); });
  });
  await new Promise((r) => model.listen(0, '127.0.0.1', r));
  const port = await freePort();
  // a morning, on a clock the check sets: "at five" is then this afternoon, at whatever hour the checks run
  const MORNING = new Date(2026, 11, 22, 8, 0).getTime(), clockFile = path.join(dataDir, 'clock');
  fs.writeFileSync(clockFile, String(MORNING));
  const bridge = spawn(process.execPath, ['--import', pathToFileURL(path.join(here, 'fixtures', 'clock.mjs')).href, path.join(here, '..', 'server.mjs')], { env: cleanEnv({ FAKE_CLOCK_FILE: clockFile, SETTINGS_FILE: path.join(dataDir, 'none.env'), DATA_DIR: dataDir, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: `http://127.0.0.1:${model.address().port}/v1` }) });
  let log = '';
  for (const out of [bridge.stdout, bridge.stderr]) out.on('data', (d) => { log += d; });
  t.after(async () => { await stopped(bridge); model.close(); fs.rmSync(dataDir, { recursive: true, force: true }); });
  const request = (method, route, body, header, phone = true) => new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: `/k/${KEY}/${route}`, headers: { Host: phone ? `192.168.1.20:${port}` : `localhost:${port}`, ...(body ? { 'Content-Type': 'application/json' } : {}), ...(header ? { 'X-Tools': header } : {}) } }, (res) => {
      const parts = []; res.on('data', (c) => parts.push(c)); res.on('end', () => resolve({ status: res.statusCode, json: JSON.parse(Buffer.concat(parts).toString() || 'null') }));
    });
    r.on('error', reject); r.end(body && JSON.stringify(body));
  });
  for (let i = 0; ; i++) { try { if ((await request('GET', 'health')).status === 200) break; } catch { /* not up yet */ } assert.ok(i < 100, `bridge did not start:\n${log}`); await new Promise((r) => setTimeout(r, 100)); }
  assert.equal((await request('POST', 'pc/kept-switch', { on: true }, '', false)).status, 200);

  let clock = MORNING;
  const tools = makeTools({ draw() {}, home() {}, now: () => (clock += 7), post: async () => ({ ok: true }), get: async () => ({ due: [] }) });
  /** What the page on the phone does with a sentence. */
  const say = async (text) => {
    tools.away();
    const header = Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64');
    const r = (await request('POST', 'ask-text', { text }, header)).json;
    for (const { tool } of r.also ?? []) tools.behind(tool);
    if (r.tool) tools.take(r.tool);
    return r;
  };
  const timers = () => { tools.away(); return tools.timers.map((x) => x.label || String(x.seconds)).sort(); };
  const lines = () => { tools.take({ kind: 'list', do: 'show' }); tools.away(); return (tools.about?.items ?? []).map((i) => i.text); };
  const clear = async () => { await request('POST', 'reset', {}); tools.take({ kind: 'timer', do: 'stop', all: true }); };

  // nothing was ordered: a timer that runs stays, whatever is said
  await say('set a pasta timer for ten minutes'); await say('why are bananas good for you');
  for (const said of ['never mind', 'cancel that', 'forget that', 'scratch that', '不用了', '取消', '撤销', '算了']) { await say(said); assert.deepEqual(timers(), ['pasta'], `after an answer: ${said}`); }
  // never a bare "OK" to a wish to cancel: it would sound as if the older timer were gone
  for (const said of ['cancel that', 'scratch that', '取消']) assert.match((await say(said)).reply, /To stop the timer, say: stop the timer|停止计时器/, said);
  await clear();

  // "cancel that" as the very next words takes the one just set, and only that one
  await say('set a pasta timer for ten minutes'); await say('set a rice timer for twenty minutes');
  assert.match((await say('cancel that')).reply, /^Removed: rice\./);
  assert.deepEqual(timers(), ['pasta']);
  await clear();

  for (const said of ['never mind', 'scratch that', '取消', '不用了', '算了']) {
    await say('set a pasta timer for ten minutes'); await say('set a rice timer for twenty minutes');
    const r = await say(said);
    assert.deepEqual(timers(), ['pasta', 'rice'], `${said} stops no timer: ${JSON.stringify(r)}`);
    await clear();
  }
  for (const said of ['take that back', 'undo', '撤销', '撤回']) {
    await say('set a pasta timer for ten minutes'); await say('set a rice timer for twenty minutes');
    const r = await say(said);
    assert.deepEqual(timers(), ['pasta'], `${said}: ${JSON.stringify(r)}`);
    await say(said); assert.deepEqual(timers(), ['pasta'], `${said} twice: no older one, and the taken one stays away`);
    tools.take({ kind: 'timer', do: 'show' }); await say(said); assert.deepEqual(timers(), ['pasta'], `${said} with the older timer on the display`);
    await clear();
  }

  // several at once
  await say('set timers for five minutes and ten minutes');
  assert.equal(timers().length, 2); await say('undo'); assert.deepEqual(timers(), []);

  // a timer that was stopped comes back
  await say('set a pasta timer for ten minutes'); await say('stop the timer'); assert.deepEqual(timers(), []);
  await say('undo'); assert.deepEqual(timers(), ['pasta']);
  // an order that changed nothing takes nothing back
  await say('make a shopping list with milk and eggs'); await say('take bread off the list');
  assert.match((await say('undo')).reply, /cannot be taken back/i); assert.deepEqual(lines(), ['milk', 'eggs']);
  await clear();

  // a list just made, a line just added or ticked
  await say('make a shopping list with milk and eggs');
  await say('add butter to my list'); await say('undo'); assert.deepEqual(lines(), ['milk', 'eggs']);
  await say('make a packing list with a towel'); await say('undo'); assert.deepEqual(lines(), ['milk', 'eggs']);
  await say('tick off milk'); await say('undo'); tools.take({ kind: 'list', do: 'show' }); tools.away(); assert.ok(tools.about.items.every((i) => !i.done));
  await clear();

  // a note just offered, and a reminder for another day that waits for its tap
  for (const [order, route, said, reply] of [['remember that the key is under the pot', 'kept-yes', 'never mind', 'Not kept.'], ['remind me tomorrow to call Sam', 'reminders-yes', 'cancel that', 'Not set.'], ['remember that the key is blue', 'kept-yes', 'forget that', 'Not kept.']]) {
    await say('set a pasta timer for ten minutes');
    const offer = await say(order); assert.ok(offer.tool?.id, `${order}: ${offer.reply}`);
    assert.equal((await say(said)).reply, reply);
    assert.equal((await request('POST', `do/${route}`, { id: offer.tool.id })).json.ok, false, 'a late tap does nothing');
    assert.deepEqual(timers(), ['pasta']); await clear();
  }
  const kept = await say('remember that the car is on level three');
  await request('POST', 'do/kept-yes', { id: kept.tool.id });
  assert.match((await say('never mind')).reply, /already kept/);
  const again = await say('remember that the van is on level four'); await request('POST', 'do/kept-yes', { id: again.tool.id });
  assert.equal((await say('forget that')).tool?.do, 'forget', 'after the tap, "forget that" asks to forget it, as it did');

  // a stopwatch or a count just started
  await say('set a pasta timer for ten minutes');
  for (const [order, kind] of [['start a stopwatch', 'stopwatch'], ['count one', 'counter']]) {
    await say(order); assert.ok(tools.has.includes(kind), order);
    await say('undo'); assert.ok(!tools.has.includes(kind), `${kind} is gone`); assert.deepEqual(timers(), ['pasta']);
  }
  await say('count one'); await say('count one');
  assert.match((await say('undo')).reply, /cannot be taken back/i); assert.ok(tools.has.includes('counter'));
  // something that cannot be taken back: said so, and nothing else happens
  assert.match((await say('make the letters bigger')).reply, /./); assert.match((await say('撤销')).reply, /没法撤销|cannot be taken back/i); assert.deepEqual(timers(), ['pasta']);
  await clear();

  // after only a question there is nothing to take back: a list from before keeps its lines, and one of one line stays
  for (const [make, want] of [['make a shopping list with milk and eggs', ['milk', 'eggs']], ['make a shopping list with soap', ['soap']]]) {
    for (const said of ['take that back', 'undo', '撤销刚才的']) {
      await say(make); await say('why are bananas good for you');
      for (const again of [1, 2]) assert.doesNotMatch((await say(said)).reply, /^(?:OK\.|好的。)$/, `${said} ${again}`);
      assert.deepEqual(lines(), want, said); await clear(); tools.take({ kind: 'list', do: 'clear' });
    }
    await say(make); await say('why are bananas good for you');
    assert.match((await say('undo')).reply, /nothing to take back|Nothing was changed just now/i); assert.deepEqual(lines(), want); await clear();
  }

  // a reminder put right, then taken back: the one from before stands again
  await say('提醒我五点开会'); const five = (tools.away(), tools.timers.map((x) => x.seconds));
  await say('不对，是六点'); await say('撤回'); tools.away();
  assert.equal(tools.timers.length, 1, 'the five o\'clock one is back'); assert.ok(Math.abs(tools.timers[0].seconds - five[0]) < 5); await clear();

  // an app was given a sentence: these do what a swipe up on its picture does
  const keptByApp = async () => (await request('GET', 'pc/glassapps', undefined, '', false)).json.apps.find((a) => a.id === 'last-time').kept;
  // words that only call something off keep what the app has done, as they keep a timer
  for (const said of ['never mind', 'cancel that', '算了']) {
    await say('I just watered the plants'); const had = await keptByApp(); assert.ok(had, said);
    assert.doesNotMatch((await say(said)).reply, /Taken back|撤销了/, said); assert.equal(await keptByApp(), had, said);
    await say('take that back'); assert.equal(await keptByApp(), 0, `${said}, then take that back`);
  }
  for (const said of ['take that back', 'take it back', 'scrap that', 'undo', '撤回', '撤销', '撤销刚才的']) {
    const added = await say('I just watered the plants'); assert.equal(added.tool?.do, 'visit', added.reply); assert.ok(await keptByApp(), said);
    const r = await say(said);
    assert.match(r.reply, /Taken back|撤销了/, said); assert.equal(await keptByApp(), 0, said); assert.equal(r.tool?.do, 'visit');
    assert.doesNotMatch((await say(said)).reply, /^(?:OK\.|好的。)$/, `${said} twice`); assert.equal(await keptByApp(), 0);
  }
  // an add that could not be saved: "take it back" says that nothing was changed, not "OK"
  await say('I just watered the plants'); const had = await keptByApp();
  const block = path.join(dataDir, 'apps', 'last-time', `data.json.${bridge.pid}.new`); fs.mkdirSync(block); fs.writeFileSync(path.join(block, 'x'), 'x');
  assert.match((await say('I just watered the plants')).reply, /not saved/);
  fs.rmSync(block, { recursive: true });
  assert.match((await say('take it back')).reply, /Nothing was changed/); assert.equal(await keptByApp(), had);
  // undo said again and again after only a question never reaches the timer from before
  await clear(); await say('set a pasta timer for ten minutes');
  for (const said of ['撤回', 'undo', 'take that back']) {
    await say('why are bananas good for you');
    for (const again of [1, 2, 3]) { await say(said); assert.deepEqual(timers(), ['pasta'], `${said} ${again}`); }
  }
  await clear();
  // the chat on the computer cannot take back what its screen started: it never answers as if it had
  const typed = async (text) => {
    const r = await fetch(`http://localhost:${port}/k/${KEY}/chat/say`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: `http://localhost:${port}` }, body: JSON.stringify({ text, language: 'en', at: {} }) });
    const got = (await r.text()).trim().split('\n').map((l) => JSON.parse(l)).at(-1);
    assert.ok(got.line, JSON.stringify(got)); return got.line;
  };
  for (const [order, said] of [['set a pasta timer for ten minutes', 'take that back'], ['set a rice timer for twenty minutes', 'take it back'], ['set an egg timer for five minutes', 'undo']]) {
    assert.equal((await typed(order)).tool?.kind, 'timer');
    for (const again of [1, 2]) assert.match((await typed(said)).text, /^Not taken back\./, `${said} ${again}`);
  }
  // two times in one Chinese sentence are two reminders, no app takes the second half, and undo takes both
  for (const [said, back] of [['提醒我下午两点和四点喝水', '撤回'], ['下午两点和四点提醒我喝水', 'take that back']]) {
    await clear(); const r = await say(said); tools.away();
    assert.deepEqual(tools.timers.map((x) => x.label), ['喝水', '喝水'], `${said}: ${r.reply}`);
    assert.match(r.reply, /14:00[\s\S]*16:00/, said);
    assert.doesNotMatch(r.reply, /泡茶/, said);
    await say(back); tools.away(); assert.equal(tools.timers.length, 0, back);
  }
  await clear();
  // only looked at: nothing was changed, and that is said
  await say('when did I last water the plants'); assert.match((await say('take that back')).reply, /Nothing was changed/);
});

test('"stop" and "don\'t" end nothing that was not meant, and the last word holds', () => {
  const timers = [{ label: 'take my meds', seconds: 1500, left: 800 }, { label: 'call the dentist', seconds: 11000, left: 9000, at: true }];
  const there = { about: { kind: 'timer', timers, last: { kind: 'timer', did: 'start' } }, has: ['timer'], apps: [], last: { text: 'x', answered: true } };
  const of = (t) => meaning(t, there);
  for (const t of ["don't", "Don't save that", "stop, I'm serious", "stop it I'm talking to my boss", 'stop the music', 'stop talking', "don't stop the timer"]) assert.equal(of(t), null, t);
  for (const t of ["stop please I'm done cooking", "oh stop that, I don't want it any more", 'Stop the timer it is finish']) assert.ok(of(t), t);
  assert.equal(of('stop the timer, no wait, pause it, I\'m getting a coffee').say, 'Pause the timer');
  // the length said twice over is for something else: the timer that runs keeps its own
  assert.notEqual(meaning("Two minutes on the naughty step— no, I mean, time out, two minutes.", { ...there, about: { kind: 'timer', timers: [{ label: 'pasta', seconds: 540, left: 500 }], last: { kind: 'timer', did: 'start' } } })?.tool?.do, 'set');
});

test('timer sentences of made-up people: names, a timer called by its name, and a note beside the length', () => {
  const timers = [{ label: 'blood pressure recheck', seconds: 300 }, { label: 'antibiotic for Mrs Patel', seconds: 900 }, { label: 'The Blue Anchor', seconds: 9000, at: true }, { label: 'parking', seconds: 1200 }];
  const there = { about: null, has: ['timer'], apps: [], timers, last: null };
  const tool = (t) => { const got = meaning(t, there)?.tool; return got && `${got.do} ${got.name}`; };
  assert.equal(tool("cancel the blood pressure one, I've done it"), 'stop blood pressure recheck');
  assert.equal(tool("cancel the Blue Anchor, they've called off"), 'stop The Blue Anchor');
  assert.equal(tool('how long left on the antibiotic'), 'show antibiotic for Mrs Patel');
  assert.equal(tool('parking, how long'), 'show parking');
  assert.equal(tool('how long till the Blue Anchor'), 'show The Blue Anchor');
  // only part of a name, or a "but": nothing is called off
  for (const t of ['cancel the blood', 'cancel the other one', "cancel the parking one, but don't yet", 'cancel the gym', 'delete the boiler note']) assert.equal(tool(t) || null, null, t);
  const bare = { about: null, has: [], apps: [] };
  assert.equal(meaning('start a timer, I\'ve got twenty minutes parking', bare).say, 'Set a timer for 20 minutes for parking');
  assert.equal(meaning('Remind me after one hour for take the medicine of Mrs Brown', bare).say, 'Set a timer for 60 minutes for take the medicine of Mrs Brown');
  assert.equal(meaning('定个十分钟的闹钟，煮着茶叶蛋呢', bare).say, '10分钟后提醒我茶叶蛋');
  assert.equal(timerRequest("set a timer for fifteen minutes, it's my break").label, 'break');
  assert.equal(meaning('cancel everything, the timers I mean', there).say, 'Stop all timers');
});

test('a sentence only partly about what is on the display does nothing to it', () => {
  const on = (about) => ({ about, has: about ? [about.kind] : [], apps: [] });
  const timer = on({ kind: 'timer', timers: [{ seconds: 600 }] }), list = on({ kind: 'list', items: [{ text: 'milk' }, { text: 'eggs' }] }), none = on(null);
  const is = (there, said) => for_(said, (t) => assert.equal(meaning(t, there), null, t));
  const for_ = (all, check) => all.forEach(check);
  is(timer, ['好了，给我讲个笑话', '完了，我钱包丢了', '好了', '完了', 'I\'m good, thanks', 'that\'s fine', 'Never mind, tell me about Mars', 'Done, that was easy']);
  for (const t of ['好了，停吧', 'okay, stop it', 'stop the timer, the pasta is ready', 'never mind, I\'ll watch it']) assert.ok(meaning(t, timer), t);
  is(list, ['加油', '加班好累', '加薪了', '忘了带钥匙了', 'Remove the lid first, then what?', 'Add me on LinkedIn, how do I say that in French?']);
  assert.deepEqual(meaning('加牛奶', list)?.tool?.add, ['牛奶']);
  is(none, ['Captions or no captions when learning a language?', 'Subtitles help my kids learn to read', 'Give me a minute to think', 'Give me a minute, to think', 'give me a minute']);
});

test('half a minute is a length, and "remind us" in a quotation is no reminder', async () => {
  for (const t of ['定一个半分钟的计时器', '半分钟后提醒我关火']) assert.equal(timerRequest(t)?.seconds, 30, t);
  const ctx = { zh: true, lang: 'zh', typed: true, about: null, cfg: {}, script: (t) => t, maker: { answering: () => '', current: () => ({ id: '', open: false }), names: () => [], look() {}, passed() {}, jobs: () => [] } };
  assert.equal(await featureFor('提醒我们要珍惜时间的名言', { ...ctx, text: '提醒我们要珍惜时间的名言' }), null);
});

test('a new timer put right in one breath, a bare "no wait", and "bin bags" are not taken for something else', async () => {
  const { meaning } = await import('../features/talk.mjs');
  const { calledOffOrder } = await import('../features/calledoff.mjs');
  const about = { kind: 'timer', timers: [{ seconds: 3600, label: 'call Mrs Patel', left: 3000, at: 1, clock: 900 }], last: { kind: 'timer', did: 'start' } };
  const said = (t, a = about) => meaning(t, { about: a, has: [a.kind], timers: a.timers ?? [], apps: [] });
  assert.equal(said('set a timer for twenty minutes... no wait, ten')?.say, 'Set a timer for 10 minutes', 'the reminder is not turned into it');
  assert.equal(said('no wait')?.reply, 'Nothing was changed.', 'and the reminder is not paused');
  const list = said('add tea, coffee, bin bags, sugar', { kind: 'list', items: [{ text: 'bin bags' }], last: { kind: 'list', did: 'start' } });
  assert.deepEqual([list?.tool?.off, list?.tool?.add], [undefined, ['tea', 'coffee', 'bin bags', 'sugar']]);
  assert.equal(await calledOffOrder('add ladder wax, never mind, to the shopping list', {}), true);
});

test('what was not done is said, a remark starts nothing, and tonight is tonight', async () => {
  const running = { kind: 'timer', timers: [{ seconds: 600 }] };
  const on = async (said, { about = null, last = null } = {}) => {
    const ctx = { text: said, zh: /[\u3400-\u9fff]/u.test(said), lang: 'en', typed: true, zone: 'UTC', about, has: about ? ['timer'] : [], last, cfg: {}, folder: 'none', script: (t) => t };
    const got = await featureFor(said, ctx);
    return got && got.feature.run(got.asked, got.ctx ?? ctx);
  };
  for (const said of ['remind me before my next meeting', 'remind me after the call to email Sam', '开会前提醒我', '提醒我开会之前打印文件']) {
    const got = await on(said);
    assert.match(got.reply, /^(Nothing set\.|没有设置)/, said);
    assert.equal(got.tool, undefined, said);
  }
  for (const said of ['路上要四十分钟', '路上要四十分钟。', '开车过去大概要半个小时', '整个会议要两个小时']) assert.equal((await on(said))?.tool, undefined, said);
  for (const said of ['煮面要十分钟', '泡面，三分钟']) assert.equal((await on(said))?.tool?.do, 'start', said);
  assert.equal((await on('我有哪些提醒')).reply, '你没有提醒。');                  // none at all: said, never left to the model
  const late = clockAnswer(timerRequest('今天晚上十点提醒我锁门'), { zone: 'UTC', zh: true }, Date.parse('2026-12-23T04:00:00Z'));
  assert.equal(late.tool?.at, Date.parse('2026-12-23T22:00:00Z'), late.reply);
  const sum = { turn: 2, text: 'what is 15 plus 8', answered: true };
  assert.equal((await on('make it 20', { about: running, last: sum }))?.tool, undefined);
  assert.equal((await on('make it 20 minutes', { about: running, last: sum }))?.tool?.do, 'set');
});

test('a bare number about something else, later, changes no timer; "cancel them all" means every one', () => {
  const long = { kind: 'timer', timers: [{ label: '', seconds: 7200, left: 3000 }] };
  const at = (about, last = null) => ({ about, has: ['timer'], apps: [], last });
  for (const said of ['make that forty five', 'I need five more']) {
    assert.equal(meaning(said, at(long)), null, said);
    assert.equal(meaning(said, at({ ...long, last: { kind: 'timer', did: 'start' } }, { text: 'how many portions is that', answered: true })), null, said);
  }
  assert.equal(meaning('make that forty five', at({ ...long, last: { kind: 'timer', did: 'start' } }))?.tool?.do, 'set');
  assert.equal(meaning('make the timer forty five', at(long))?.tool?.do, 'set');
  const two = { kind: 'timer', timers: [{ label: 'a', seconds: 600, left: 590 }, { label: 'b', seconds: 900, left: 895 }], last: { kind: 'timer', did: 'start' } };
  for (const said of ['cancel them all', 'stop both timers']) assert.equal(meaning(said, at(two))?.say, 'Stop all timers', said);
  assert.equal(meaning('全部取消', at(two))?.say, '取消所有计时器');
});

test('with an app open, lengths are the app\'s own unless a timer is asked for', async () => {
  const about = { kind: 'app', app: 'home-by', id: 'home-by', name: 'Home By' };
  const of = (text) => featureFor(text, { text, zh: false, typed: true, about, has: ['app'], cfg: {}, script: (t) => t });
  for (const said of ['budget 45 minutes, email 20', 'slides 45 minutes, email 20 minutes']) {
    const got = await of(said), done = await got.feature.run(got.asked, { text: said, zh: false, typed: true, about, has: ['app'], cfg: {}, script: (t) => t });
    assert.deepEqual([done.tool, /^Nothing added/.test(done.reply)], [undefined, true], said);                 // no timer, and it says so
  }
  assert.equal((await of('set a timer for 5 minutes'))?.feature.name, 'basics');
});

test('words of waiting pause no reminder, "timer for …" changes none, and "bin sacks" are bought', async () => {
  const { meaning } = await import('../features/talk.mjs');
  const { calledOffOrder } = await import('../features/calledoff.mjs');
  const about = { kind: 'timer', timers: [{ seconds: 3600, label: 'call Mrs Patel', left: 3000, at: 1, clock: 900 }], last: { kind: 'timer', did: 'start' } };
  const said = (t, a = about) => meaning(t, { about: a, has: [a.kind], timers: a.timers ?? [], apps: [] });
  for (const t of ['wait', 'wait a second', 'wait a minute', 'hold on', 'sorry wait wait', 'no wait a second', 'no no wait a second', '等一下']) assert.equal(said(t)?.tool ?? said(t)?.say, undefined, t);
  for (const t of ['timer for twenty minutes... no wait, ten', 'set the timer for twenty minutes... no wait, ten']) assert.equal(said(t)?.tool, undefined, t);
  for (const t of ['add rope, ladder wax, never mind, to the shopping list', 'add ladder wax never mind', 'add rope ladder wax never mind to the shopping list']) assert.equal(await calledOffOrder(t, {}), true, t);
  const list = said('add soap, bin sacks, tea', { kind: 'list', items: [{ text: 'milk' }], last: { kind: 'list', did: 'start' } });
  assert.deepEqual(list?.tool?.add ?? list?.tool?.items, ['soap', 'bin sacks', 'tea']);
});

test('lengths beside several things start no timer unasked: it says what would', async () => {
  const { featureFor } = await import('../features/index.mjs');
  const ctx = { text: '', zh: false, lang: 'en', typed: true, about: null, has: [], apps: [], cfg: { workIq: true }, zone: 'UTC', script: (t) => t, maker: { answering: () => '', current: () => ({ id: '', open: false }), names: () => [], look() {}, passed() {}, jobs: () => [], job: () => null, news: () => ({ state: 'gone' }) } };
  for (const [text, zh, want] of [['budget 45 minutes, email 20', false, /^Nothing was started/], ['预算四十五分钟，邮件二十分钟', true, /^没有开始计时/]]) {
    const at = { ...ctx, zh, lang: zh ? 'zh' : 'en', text }, got = await featureFor(text, at), done = await got.feature.run(got.asked, at);
    assert.equal(done.tool, undefined, `${text}: ${JSON.stringify(done)}`);
    assert.match(done.reply, want);
  }
  assert.match(meaning('eggs, ten minutes', { about: null, has: [], apps: [] })?.say ?? '', /10 minutes/);
});

test('"bin milk" takes the milk off and "erm, wait" pauses no reminder', async () => {
  const list = meaning('bin milk', { about: { kind: 'list', items: [{ text: 'milk' }], last: { kind: 'list', did: 'start' } }, has: ['list'], apps: [] });
  assert.deepEqual(list?.tool?.off, ['milk'], JSON.stringify(list));
  const about = { kind: 'timer', timers: [{ seconds: 3600, label: 'call', left: 3000, at: 1, clock: 900 }], last: { kind: 'timer', did: 'start' } };
  assert.equal(meaning('erm, wait', { about, has: ['timer'], timers: about.timers, apps: [] })?.tool, undefined);
});

test('the correction inside a sentence is settled first, and only then: a new timer or a change', async () => {
  const { calledOffOrder } = await import('../features/calledoff.mjs');
  const about = { kind: 'timer', timers: [{ seconds: 600, label: 'rice', left: 500 }], last: { kind: 'timer', did: 'start', at: Date.now() } };
  const said = (t, a = about) => meaning(t, { about: a, has: ['timer'], timers: a.timers, apps: [] });
  assert.equal(said('please set a soup timer for nine minutes, i mean six')?.say, 'set a soup timer for six minutes');
  for (const t of ['could you make a timer for thirty minutes, no, fifteen', 'countdown for two hours, sorry, three']) assert.equal(said(t)?.tool, undefined, `${t}: the running one is not touched`);
  assert.equal(said('set the timer to four minutes instead')?.tool?.do, 'set');
  assert.deepEqual([said('the rice needs another five minutes')?.tool?.do, said('the rice needs another five minutes')?.tool?.name], ['add', 'rice']);
  assert.equal(said('the packet says simmer for twelve minutes'), null);
  assert.equal(said('undo', { kind: 'timer', timers: [], last: { kind: 'timer', did: 'rang', at: Date.now() } })?.tool, undefined);
  for (const t of ['okay, add soap, never mind, to the list', 'could you add jam, never mind']) assert.equal(await calledOffOrder(t, {}), true, t);
});

test('a name stays after a correction in Chinese, and Home By says it added nothing', () => {
  assert.equal(meaning('面条计时八分钟，不对，五分钟', { about: null, has: [], apps: [] })?.say, '面条计时五分钟');
  assert.equal(meaning('给米饭定个二十分钟的计时器，不是，十五分钟', { about: null, has: [], apps: [] })?.say, '定个十五分钟的米饭计时器');
  const home = { kind: 'app', id: 'home-by', name: 'Home By' };
  assert.match(meaning('report 30 minutes, calls 15', { about: home, has: ['app'], apps: [] })?.reply ?? '', /^Nothing added/);
});

test('sentences about something else start, change and stop no timer', () => {
  const run = { kind: 'timer', timers: [{ seconds: 900, label: 'soup', left: 700 }], last: { kind: 'timer', did: 'start', at: Date.now() } };
  for (const about of [null, run]) for (const said of ['do not start a timer for six minutes', '别开定时', '把电脑的定时关掉', 'stew for an hour, then add the beans', "call the plumber, it's been forty minutes",
    'we have seven minutes before the guests come', 'an hour should do it', 'Dad asked me to set an alarm for an hour', 'I started a countdown for three minutes before you came', '爸爸说面煮六分钟',
    '加十分钟的话费', '一会儿节目要延长十分钟', 'just a second', 'give me two minutes', 'never mind the neighbours', '停下车']) {
    const got = meaning(said, { about, has: about ? ['timer'] : [], timers: about?.timers ?? [], apps: [] });
    assert.deepEqual([got?.tool, got?.say], [undefined, undefined], `${said}: ${JSON.stringify(got)}`);
  }
  assert.equal(meaning('stop the timer', { about: run, has: ['timer'], timers: run.timers, apps: [] })?.say, 'Stop the timer');
});

test('"what are my reminders" is answered here, not by the model', async () => {
  const { timerRequest } = await import('../features/timers.mjs');
  for (const said of ['what are my reminders', 'What are my reminders?', 'do I have any reminders', 'my reminders']) assert.equal(timerRequest(said)?.do, 'show', said);
});

test('"at half six" is half past six, also on another day and after the task', async () => {
  const { reminderRequest } = await import('../features/reminders.mjs');
  for (const [said, h] of [['remind me tomorrow at half seven to water the basil', 7], ['remind me to water the basil on Friday at half nine', 9], ['remind me on monday at half 4 to collect the keys', 4]]) {
    const got = reminderRequest(said);
    assert.deepEqual([got.do, got.time?.h, got.time?.m], ['set', h, 30], `${said}: ${JSON.stringify(got)}`);
  }
});

test('a time that was said and not read asks "at what time", and is never 9:00', async () => {
  const { reminderRequest } = await import('../features/reminders.mjs');
  for (const said of ['remind me tomorrow at nineteen hundred to ring Jo', 'remind me on Friday at 1945 to lock the shed', 'remind me tomorrow after dinner to lock the shed']) assert.equal(reminderRequest(said)?.unread, true, said);
  for (const said of ['remind me tomorrow to buy half a dozen eggs', 'remind me on Friday to meet at gate 4', '明天提醒我买一点糖']) assert.equal(reminderRequest(said)?.unread, undefined, said);
});

test('a reminder time put right with "never mind", 算了 or 说错了 is the one that is set', () => {
  const none = { about: null, has: [], apps: [] };
  for (const [said, want] of [['七点提醒我浇花，算了，八点吧', '八点提醒我浇花'], ['两点提醒我取快递，说错了，三点', '三点提醒我取快递'], ["remind me at eight to feed Bo, actually never mind, nine o'clock", "remind me at nine o'clock to feed Bo"],
    ['an hour from now remind me to feed Bo', 'remind me in an hour to feed Bo']]) assert.equal(meaning(said, none)?.say, want, said);
});

test('"stop all the timers, but not the rice" stops none, and a take-back is not taken back', () => {
  const about = { kind: 'timer', timers: [{ seconds: 600, label: 'rice', left: 500 }, { seconds: 300, label: 'tea', left: 200 }], last: { kind: 'timer', did: 'start' } };
  const said = (t, a = about) => meaning(t, { about: a, has: ['timer'], timers: a.timers, apps: [] });
  for (const t of ['stop all the timers, no, leave the rice', 'cancel all timers, actually not the rice one', 'clear all the timers but keep the rice going', '除了米饭都停掉']) assert.deepEqual([said(t)?.tool, said(t)?.say], [undefined, undefined], t);
  assert.equal(meaning('take that back', { about: { ...about, last: { kind: 'timer', did: 'undo' } }, has: ['timer'], timers: about.timers, apps: [], last: { text: 'stop all the timers but not the rice' } })?.tool, undefined);
  assert.equal(said('stop all timers')?.say, 'Stop all timers');
});

test('round two: "leave it" stops nothing, "stop all" keeps the reminders, undo touches nothing older, a late bare hour is asked', async () => {
  const about = { kind: 'timer', timers: [{ seconds: 600, label: 'rice', left: 500 }, { seconds: 3600, label: 'ring Bo', left: 3000, at: 1, clock: 900 }], last: { kind: 'timer', did: 'start', at: Date.now() } };
  const said = (t, more = {}) => meaning(t, { about, has: ['timer'], timers: about.timers, apps: [], ...more });
  for (const t of ['leave it', 'no just leave it']) assert.equal(said(t)?.say, undefined, t);
  for (const t of ['stop all the timers', '停掉所有计时器']) assert.equal(timerRequest(said(t)?.say ?? t)?.only, 'timers', `${t}: the timers stop, the page keeps the reminders`);
  const after = said('put them back', { last: { text: 'add soap to the list', ordered: false } });
  assert.deepEqual([after?.tool, after?.say], [undefined, undefined], JSON.stringify(after));
  assert.equal(meaning('remind me at nine to water the basil, make it half nine', { about: null, has: [], apps: [] })?.say, 'remind me at half past nine to water the basil');
  const got = clockAnswer(timerRequest('remind me at five to lock the shed'), { zone: 'UTC', cfg: { workIq: true } }, Date.parse('2026-12-22T23:50:00Z'));
  assert.deepEqual([got.tool, /5 AM or 5 PM/.test(got.reply)], [undefined, true], got.reply);
});

test('a reminder of today is cancelled by what it is for, and "that timer" after a name is that one', () => {
  const timers = [{ seconds: 600, label: 'rice', left: 500 }, { seconds: 300, label: 'tea', left: 200 }, { seconds: 3600, label: 'water the basil', left: 3000, at: 1, clock: 900 }];
  const said = (t) => meaning(t, { about: { kind: 'timer', timers, last: { kind: 'timer', did: 'start', at: Date.now() } }, has: ['timer'], timers, apps: [] })?.tool?.name;
  assert.equal(said('delete the reminder to water the basil'), 'water the basil');
  assert.equal(said("the rice is done, get rid of that timer"), 'rice');
});

test('"before I leave" and its like ask for a time, and a reminder "for tomorrow" can be cancelled', async () => {
  const { reminderRequest } = await import('../features/reminders.mjs');
  for (const said of ['remind me tomorrow before I leave to lock the shed', 'remind me on Monday after lunch to post it', 'remind me tomorrow at the end of the day to file it', 'remind me tomorrow at twenty past to ring Bo']) assert.equal(reminderRequest(said)?.unread, true, said);
  assert.deepEqual(reminderRequest('cancel the gas reminder for tomorrow'), { do: 'cancel', name: 'gas' });
});

test('a reminder that is due over plain Wi-Fi is not deleted by the tap on a screen without its words', async () => {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const reminders = (await import('../features/reminders.mjs')).default, folder = fs.mkdtempSync(path.join(os.tmpdir(), 'due-'));
  (await import('../features/kept.mjs')).default.pc['POST kept-switch']({ folder }, { body: { on: true, encryptedOnly: true } });
  fs.writeFileSync(path.join(folder, 'reminders.json'), JSON.stringify({ items: [{ id: 'a', at: Date.now() - 1000, label: 'call Bo', lang: 'en' }], encryptedOnly: true }));
  const items = () => (fs.existsSync(path.join(folder, 'reminders.json')) ? JSON.parse(fs.readFileSync(path.join(folder, 'reminders.json'), 'utf8')).items.length : 0);
  reminders.phone['POST reminders-seen']({ folder, encrypted: false }, { body: { ids: ['a'] } });
  const got = reminders.phone['GET reminders-due']({ folder, encrypted: false }).due;
  assert.deepEqual([items(), got[0]?.hidden, got[0]?.label], [1, true, ''], JSON.stringify(got));
  reminders.phone['POST reminders-seen']({ folder, encrypted: true }, { body: { ids: ['a'] } });
  assert.equal(items(), 0);
});

test('"yes or no by ten" is no correction, "actually, remind me" keeps its words clean, "no, in the morning" moves the time', () => {
  const none = { about: null, has: [], apps: [] };
  assert.equal(meaning('remind me at nine to say yes or no by ten', none)?.say, undefined);
  assert.equal(timerRequest('actually, remind me at nine to ring Bo').label, 'ring Bo');
  assert.equal(meaning('remind me on Monday at seven to ring Bo, no, in the evening', none)?.say, 'remind me on Monday at seven in the evening to ring Bo');
});

test('retest: "stop all the timers" keeps today\'s reminder behind the screen, a near late hour is set, a vague time asks', async () => {
  const { reminderRequest } = await import('../features/reminders.mjs');
  const timers = [{ seconds: 600, label: 'rice', left: 500 }, { seconds: 3600, label: 'ring Bo', left: 3000, at: 1, clock: 900 }];
  assert.equal(timerRequest(meaning('stop all the timers', { about: null, has: ['timer'], timers, apps: [] })?.say ?? 'stop all the timers')?.only, 'timers');
  for (const said of ['remind me tomorrow mid morning to ring Bo', 'remind me on Monday first thing to ring Bo']) assert.equal(reminderRequest(said)?.unread, true, said);
  const got = clockAnswer(timerRequest('remind me at eleven to lock the shed'), { zone: 'UTC', cfg: { workIq: true } }, Date.parse('2026-12-22T21:50:00Z'));
  assert.equal(got.tool?.at, Date.parse('2026-12-22T23:00:00Z'), got.reply);
});

test('retest again: a word beside "put it back" takes nothing, the sentence the app tells stops everything, 下班前 is asked', async () => {
  const soap = { kind: 'timer', timers: [{ seconds: 600, label: 'soap', left: 500 }], last: { kind: 'timer', did: 'start' } };
  const now = { about: soap, has: ['timer'], timers: soap.timers, apps: [], last: { text: 'tell me about squid', answered: true } };
  for (const said of ['actually no, put it back', 'no, change it back', 'no, put it back']) assert.equal(meaning(said, now)?.tool, undefined, said);
  assert.deepEqual(timerRequest('stop all timers and reminders'), { kind: 'timer', do: 'stop', all: true, only: 'both' });
  const ctx = { text: '明天下班前提醒我锁门', zh: true, lang: 'zh', typed: true, about: null, has: [], apps: [], cfg: {}, folder: 'none', zone: 'UTC', script: (t) => t };
  assert.equal((await featureFor(ctx.text, ctx))?.asked?.unread, true);
});

test('"undo" takes back only what the sentence just before did, whoever answered in between', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const w = await watched(t, { answer: 'A squid is an animal.' });
  const about = { kind: 'timer', timers: [{ seconds: 600, label: 'soap', left: 500 }], last: { kind: 'timer', did: 'start', at: 1 } };
  const headers = { 'x-tools': Buffer.from(JSON.stringify({ about, has: ['timer'], timers: about.timers })).toString('base64') };
  for (const between of ['tell me about squid', 'what time is it', 'take the squid off the list']) {
    assert.equal((await w.ask('set a soap timer for ten minutes', { headers }))?.tool?.do, 'start');
    await w.ask(between, { headers });
    for (const said of ['no, put it back', 'undo', '撤回']) {
      const got = await w.ask(said, { headers });
      assert.equal(got.tool, undefined, `${between} / ${said}: ${got.reply}`);
    }
  }
  await w.ask('set a soap timer for ten minutes', { headers });
  // the page says that the start is now the last thing it did
  const started = { 'x-tools': Buffer.from(JSON.stringify({ about: { ...about, last: { kind: 'timer', did: 'start', at: 2 } }, has: ['timer'], timers: about.timers })).toString('base64') };
  const back = await w.ask('take that back', { headers: started });
  assert.equal(back.tool?.do, 'undo', JSON.stringify(back));
  assert.equal((await w.ask('put it back', { headers: started })).tool, undefined);          // the take-back itself is not taken back by it
});

test('round three: "whats my timers", the answer to "When?", and "delete the last one" on a list', async () => {
  for (const said of ['whats my timers', "what's my timers", 'any timers?']) assert.equal(timerRequest(said)?.do, 'show', said);
  const now = { about: null, has: ['timer'], apps: [], last: { text: 'remind me to water the fern' } };
  assert.equal(meaning('at 9', now)?.say, 'remind me to water the fern at 9');
  assert.equal(meaning('in 20', now)?.say, 'remind me to water the fern in 20 minutes');
  assert.equal(meaning('delete the last one', { about: { kind: 'list', title: 'Shopping', items: [{ text: 'milk' }, { text: 'eggs' }] }, has: ['list'], apps: [] })?.tool?.off?.[0], 'eggs');
});

test('round three: "all, no wait, just one" stops nothing, and the answer to "When?" keeps its words', () => {
  const now = { about: { kind: 'timer', timers: [{ seconds: 60, label: 'bath' }, { seconds: 90, label: 'teeth' }] }, has: ['timer'], apps: [] };
  for (const said of ['cancel all the timers, no wait, just the bath one', 'stop all the timers... no, not the teeth one', '取消所有计时器，不对，只取消刷牙的', 'cancel all the timers, no wait, just the ten minute one']) assert.equal(meaning(said, now)?.tool ?? meaning(said, now)?.say, undefined, said);
  assert.equal(meaning('都不要了', now), null);
  const after = (text) => ({ about: null, has: [], apps: [], last: { text } });
  assert.equal(meaning('in 20 minutes', after('remind me to check on the baby'))?.say, 'remind me to check on the baby in 20 minutes');
  assert.equal(meaning('明天早上八点', after('提醒我喂猫'))?.say, '明天早上八点提醒我喂猫');
});

test('round three: a half-said "stop the" and "forget it" after half a reminder stop no timer', () => {
  const two = { about: { kind: 'timer', timers: [{ seconds: 60, label: 'bath' }, { seconds: 90, label: 'teeth' }] }, has: ['timer'], apps: [] };
  for (const said of ['stop the', 'delete the', 'stop the um']) assert.equal(meaning(said, two)?.tool, undefined, said);
  assert.match(meaning('stop the', two).reply, /^Nothing was changed/);
  assert.equal(meaning('forget it', { ...two, last: { text: 'remind me to' } })?.reply, 'OK.');
});

test('round three: "can you stop all timers and reminders now" stops all; "actually quarter past" is asked, not kept as words', () => {
  assert.deepEqual(timerRequest('can you stop all timers and reminders now'), { kind: 'timer', do: 'stop', all: true, only: 'both' });
  for (const said of ['remind me at eight to ring Bo, actually quarter past', 'remind me at eight to ring Bo, sorry, ten past']) assert.match(meaning(said, { about: null, has: [], apps: [] })?.reply ?? '', /^Nothing was set/, said);
});

test('round three: a bare number answers "How long?", and "forget the bins" never goes to the model', async () => {
  const got = meaning('twenty', { about: null, has: ['timer'], apps: [], last: { text: 'set a pasta timer' } });
  assert.deepEqual([got?.tool?.seconds, got?.tool?.label, got?.reply], [1200, 'pasta', '20 minutes for pasta.']);
  const ctx = { text: 'cancel the bins', zh: false, lang: 'en', typed: true, tools: true, about: null, has: ['timer'], apps: [], timers: [], cfg: {}, folder: 'none', zone: 'UTC', script: (t) => t };
  const it = await featureFor(ctx.text, ctx);
  assert.equal((await it.feature.run(it.asked, it.ctx ?? ctx)).reply, 'No timer or reminder called bins.');
});

test('round three: a whole list goes only after a tap', async () => {
  const { default: listTool } = await import('../glasses/list.js');
  const tool = listTool.create({ open: () => {}, tell: () => {} });
  tool.take({ kind: 'list', do: 'start', title: 'Shopping list', items: ['milk', 'eggs'], lang: 'en' });
  const wipe = meaning('delete the list', { about: tool.about(), has: ['list'], apps: [] }).tool;
  assert.equal(wipe.ask, true);
  tool.take({ ...wipe, lang: 'en' });
  assert.match(tool.screen().join(' '), /Delete Shopping list\? 2 things\./);
  tool.down();
  assert.equal(tool.about().items.length, 2);
  tool.take({ ...wipe, lang: 'en' });
  tool.tap();
  assert.equal(tool.about().items.length, 0);
});

test('fresh readers: a name after "not" or "before" is not stopped, and an order with one length starts', () => {
  const two = { about: { kind: 'timer', timers: [{ seconds: 600, label: 'rice' }, { seconds: 900, label: 'eggs' }] }, has: ['timer'], apps: [] };
  for (const said of ['cancel that timer, not the rice', 'keep the rice one, stop the timer', 'stop the timer before the rice burns']) assert.equal(meaning(said, two)?.tool, undefined, said);
  const none = { about: null, has: ['timer'], apps: [] };
  for (const [said, seconds] of [['set a timer, we have ten minutes', 600], ['start a timer, 40 minutes should do', 2400], ['put the timer on, ten minutes should do it', 600], ['洗衣机定时三十分钟', 1800], ['给热水器定时二十分钟', 1200]]) assert.equal(meaning(said, none)?.tool?.seconds, seconds, said);
});

test('round four: "start another one … for tea" is a new timer, and a list spelt out after a colon keeps every line', () => {
  const washing = { about: { kind: 'timer', timers: [{ seconds: 1800, label: 'washing' }] }, has: ['timer', 'list'], apps: [] };
  assert.deepEqual(meaning('start another one, five minutes, for tea', washing)?.tool, { kind: 'timer', do: 'start', seconds: 300, label: 'tea' });
  assert.deepEqual(meaning('make a to do list: call dentist, pay rent', washing)?.tool?.items, ['call dentist', 'pay rent']);
});

test('through the bridge: "put it back" undoes a stopped timer, and after a note it takes nothing from a list', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const w = await watched(t, { answer: 'Fine.' });
  const timers = [{ seconds: 600, label: 'soap', left: 500 }];
  const headers = (about) => ({ 'x-tools': Buffer.from(JSON.stringify({ about, has: ['timer', 'list'], timers })).toString('base64') });
  const list = headers({ kind: 'list', title: 'Shopping', items: [{ text: 'bread' }, { text: 'milk' }], last: { kind: 'list', did: 'add', at: 1 } });
  for (const said of ['add milk', 'I just watered the plants']) await w.ask(said, { headers: list });
  assert.notEqual((await w.ask('put it back', { headers: list })).tool?.kind, 'list');             // the app's own note may come back off; the list is left alone
  const stopped = headers({ kind: 'timer', timers, last: { kind: 'timer', did: 'stop', at: 2 } });
  await w.ask('stop the timer', { headers: stopped });
  assert.equal((await w.ask('put it back', { headers: stopped })).tool?.do, 'undo');
});

test('a stopped timer comes back also with a list up, and "只要洗澡那个" stops nothing', async () => {
  const about = { kind: 'list', title: 'Shopping', items: [{ text: 'milk' }], last: { kind: 'list', did: 'add', at: 1 } };
  const ctx = { text: 'put it back', zh: false, lang: 'en', typed: true, tools: true, about, has: ['timer', 'list'], apps: [], timers: [], cfg: {}, folder: 'none', zone: 'UTC', script: (t) => t, lastDeed: { kinds: ['timer'] } };
  const got = await featureFor(ctx.text, ctx);
  assert.deepEqual((await got.feature.run(got.asked, got.ctx ?? ctx)).tool, { kind: 'timer', do: 'undo' });
  const two = { about: { kind: 'timer', timers: [{ seconds: 60, label: '洗澡' }, { seconds: 90, label: '刷牙' }] }, has: ['timer'], apps: [] };
  for (const said of ['取消全部计时器，等一下，只要洗澡那个', '把计时器都停掉，不，只停洗澡的']) assert.equal(meaning(said, two)?.tool ?? meaning(said, two)?.say, undefined, said);
});

test('"forget it" leaves a running timer alone; "make it twenty" answers "set a timer"; a Chinese time answers "When?"', () => {
  const bath = { about: { kind: 'timer', timers: [{ seconds: 600, label: 'bath', left: 500 }] }, has: ['timer'], apps: [] };
  assert.match(meaning('forget it', bath)?.reply ?? '', /^Nothing was changed/);
  assert.equal(meaning('make it twenty', { about: null, has: ['timer'], apps: [], last: { text: 'set a timer' } })?.tool?.seconds, 1200);
  assert.equal(meaning('明天早上八点', { about: null, has: ['timer'], apps: [], last: { text: 'remind me the bins' } })?.say, 'remind me the bins tomorrow at 8am');
});

test('"show my shopping list" finds the lines that were added with no list named', async () => {
  const { default: list } = await import('../glasses/list.js');
  const tool = list.create({ open: () => {}, tell: () => {} });
  tool.put('', ['milk'], 'en');
  tool.take({ kind: 'list', do: 'start', title: 'To do list', items: ['pay rent'], lang: 'en' });
  tool.take({ kind: 'list', do: 'show', name: 'shopping', lang: 'en' });
  assert.deepEqual(tool.about().items.map((i) => i.text), ['milk']);
});

test('"tomorrow morning at eight" answers "When?"', () => {
  assert.equal(meaning('tomorrow morning at eight', { about: null, has: ['timer'], apps: [], last: { text: 'remind me the bins' } })?.say, 'remind me the bins tomorrow morning at eight');
});

test('through the bridge: "put it back" undoes a timer stopped by a plain order', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const w = await watched(t, { answer: 'Fine.' });
  const timers = [{ seconds: 600, label: 'soap', left: 500 }];
  const headers = { 'x-tools': Buffer.from(JSON.stringify({ about: { kind: 'timer', timers, last: { kind: 'timer', did: 'stop', at: 2 } }, has: ['timer', 'list'], timers })).toString('base64') };
  await w.ask('stop the timer', { headers });
  assert.equal((await w.ask('put it back', { headers })).tool?.do, 'undo');
});

test('fresh readers: "eggs and bread" are two lines; "forget the tea" is not the steak timer', async () => {
  const c = (text, more) => ({ text, zh: false, lang: 'en', typed: true, tools: true, about: null, has: ['timer', 'list'], apps: [], timers: [], cfg: {}, folder: 'none', zone: 'UTC', script: (s) => s, ...more });
  const said = async (text, more) => { const ctx = c(text, more), got = await featureFor(text, ctx); return got && got.feature.run(got.asked, got.ctx ?? ctx); };
  assert.deepEqual((await said('make a shopping list: milk, eggs and bread'))?.tool?.items, ['milk', 'eggs', 'bread']);
  assert.equal((await said('forget the tea', { timers: [{ seconds: 60, label: 'steak', left: 50 }] }))?.tool, undefined);
  assert.equal((await said('forget the bin', { timers: [{ seconds: 60, label: 'bins', left: 50 }] }))?.tool?.do, 'stop');
});

test('a list that is not there, asked to be emptied: nothing is emptied and there is nothing to take back', async () => {
  const { default: list } = await import('../glasses/list.js');
  const tool = list.create({ open: () => {}, tell: () => {} });
  tool.take({ kind: 'list', do: 'start', title: 'Packing list', items: ['passport'], lang: 'en' });
  const got = meaning('delete my shopping list', { about: null, has: ['list'], apps: [] });
  assert.equal(got.reply, 'Look at the glasses.');
  tool.take({ ...got.tool, lang: 'en' });
  tool.take({ kind: 'list', do: 'undo', lang: 'en' });
  tool.take({ kind: 'list', do: 'show', name: 'packing', lang: 'en' });
  assert.deepEqual(tool.about().items.map((i) => i.text), ['passport']);
});

test('the table, with the glasses\' own tools: after an order that changed nothing, and after two things in one sentence', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const { makeTools } = await import('../glasses/index.js');
  const kinds = await Promise.all(['timer', 'list'].map(async (n) => (await import(`../glasses/${n}.js`)).default));
  const w = await watched(t, { answer: 'MODEL' });
  for (const word of ['undo', 'take that back', 'put it back', '撤回']) {
    const tools = makeTools({ draw() {}, kinds, post: async () => ({}) });
    const say = async (text) => {
      tools.away();
      const got = await w.ask(text, { headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: ['timer', 'list'], timers: tools.timers })).toString('base64') } });
      if (got.tool) tools.take(got.tool);
      return got;
    };
    const lines = () => tools.list?.items.map((i) => i.text) ?? [];
    await say('thanks');
    await say('set a timer for 10 minutes');
    await say('stop the timer');
    await say('make a shopping list: milk and eggs');
    await say('stop the timer');
    const nothing = await say(word);
    assert.deepEqual([tools.timers.length, lines()], [0, ['milk', 'eggs']], `nothing changed, then ${word}: ${nothing.reply}`);
    await say('tick milk and add bread');
    await say('what time is it');
    await say(word);
    const twice = await say(word);
    tools.tap();                                         // a yes to whatever was asked
    assert.ok(lines().includes('bread') && lines().includes('milk'), `two things, a question, ${word} twice: ${lines()} / ${twice.reply}`);
  }
});

test('"Fish is up, kill the fish timer" names the fish timer, so no other one is stopped', () => {
  const lamb = { about: { kind: 'timer', timers: [{ seconds: 1800, label: 'lamb', left: 1700 }] }, has: ['timer'], apps: [] };
  assert.equal(meaning('Fish is up, kill the fish timer', lamb)?.say, 'kill the fish timer');
});

test('round five, with the glasses\' own tools: "make that two" is not done unasked; "no, keep them" and "take that back" bring a cancelled timer back', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const { makeTools } = await import('../glasses/index.js');
  const kinds = await Promise.all(['timer', 'list'].map(async (n) => (await import(`../glasses/${n}.js`)).default));
  const w = await watched(t, { answer: 'MODEL' });
  for (const words of [['no, keep them'], ['no, keep it'], ["don't cancel"], ['what time is it', 'take that back'], ['what time is it', 'undo']]) {
    const tools = makeTools({ draw() {}, kinds, post: async () => ({}) });
    const say = async (text) => {
      tools.away();
      const got = await w.ask(text, { headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: ['timer', 'list'], timers: tools.timers })).toString('base64') } });
      if (got.tool) tools.take(got.tool);
      return got;
    };
    await say('thanks');
    await say('set a timer for 20 minutes');
    const two = await say('make that two instead');
    assert.equal(tools.timers[0]?.seconds, 1200, two.reply);
    await say('stop the timer');
    assert.equal(tools.timers.length, 0);
    let last;
    for (const text of words) last = await say(text);
    assert.equal(tools.timers.length, 1, `${words.join(' / ')}: ${last.reply}`);
  }
});

test('third readers, with the glasses\' own tools: "keep that" after a question, other names, "make it two" after a list, a fish timer', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const { makeTools } = await import('../glasses/index.js');
  const kinds = await Promise.all(['timer', 'list'].map(async (n) => (await import(`../glasses/${n}.js`)).default));
  const w = await watched(t, { answer: 'MODEL' });
  const after = async (...texts) => {
    const tools = makeTools({ draw() {}, kinds, post: async () => ({}) });
    let got;
    for (const text of ['thanks', ...texts]) {
      tools.away();
      got = await w.ask(text, { headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: ['timer', 'list'], timers: tools.timers })).toString('base64') } });
      if (got.tool) tools.take(got.tool);
    }
    return { got, timers: tools.timers.map((x) => x.label) };
  };
  assert.deepEqual((await after('set a timer for 20 minutes', 'stop the timer', 'what time is it', 'keep that')).timers, []);
  assert.equal((await after('十分钟后提醒我吃药', '今天有什么提醒')).got.tool?.do, 'show');
  for (const [set, said, name] of [['十分钟后提醒我吃药', '不用提醒我给猫吃药了', '吃药'], ['面十分钟', '把买面包的提醒取消掉', '面'], ['十分钟后提醒我开会', '取消和小王开会的提醒', '开会']]) assert.deepEqual((await after(set, said)).timers, [name], said);
  assert.doesNotMatch((await after('set a timer for 20 minutes for pasta', 'make a shopping list: milk, eggs', 'no, make it two')).got.reply, /make it 2 minutes/);
  assert.deepEqual((await after('set a fish timer for eight')).timers, ['fish']);
});

test('round six, with the glasses\' own tools: words at "Delete the list?" answer it, and "scratch that" says nothing about a timer', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const { makeTools } = await import('../glasses/index.js');
  const kinds = await Promise.all(['timer', 'list'].map(async (n) => (await import(`../glasses/${n}.js`)).default));
  const w = await watched(t, { answer: 'MODEL' });
  for (const [said, left] of [[['clear the list', 'put it back'], 'milk,rice,butter'], [['clear the list', 'no'], 'milk,rice,butter'], [['clear the list', 'yes'], ''], [['scratch that'], 'milk,rice,butter']]) {
    const tools = makeTools({ draw() {}, kinds, post: async () => ({}) });
    for (const text of ['thanks', 'set a timer for 10 minutes', 'make a shopping list: milk, rice', 'add butter to my list', ...said]) {
      tools.away();
      const got = await w.ask(text, { headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: ['timer', 'list'], timers: tools.timers })).toString('base64') } });
      if (got.tool) tools.take(got.tool);
      assert.ok(text !== 'scratch that' || !/timer/.test(got.reply), got.reply);
    }
    assert.equal((tools.list?.items ?? []).map((i) => i.text).join(), left, said.join(' / '));
  }
});

test('"undo" at "Delete the list?" says that nothing was deleted', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const w = await watched(t, { answer: 'MODEL' });
  const about = { kind: 'list', asking: 'change', title: 'Shopping list', items: [{ text: 'milk' }], last: { kind: 'list', did: 'add', at: 1 } };
  const headers = { 'x-tools': Buffer.from(JSON.stringify({ about, has: ['list'], timers: [] })).toString('base64') };
  for (const [said, reply] of [['undo', 'Nothing was deleted.'], ['undo that', 'Nothing was deleted.'], ['撤销', '什么都没有删。']]) {
    const got = await w.ask(said, { headers });
    assert.deepEqual([got.reply, got.tool?.do], [reply, 'no'], said);
  }
});

test('list talk in a long breath: nothing named is silently dropped, a name with "and" stays whole, and a list to come is not made', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const w = await watched(t, { answer: 'MODEL' });
  const about = { kind: 'list', title: 'Shopping list', items: [{ text: 'rice' }], last: { kind: 'list', did: 'add', at: 1 } };
  const headers = { 'x-tools': Buffer.from(JSON.stringify({ about, has: ['list'], timers: [] })).toString('base64') };
  const got = async (said) => { const g = await w.ask(said, { headers }); return { reply: g.reply, items: [...(g.tool?.items ?? []), ...(g.tool?.add ?? [])].join('|'), tool: g.tool }; };
  assert.equal((await got('add fish and chips')).items, 'fish and chips');
  assert.equal((await got('番茄、土豆、洋葱，对了还有胡萝卜')).items.split('|').sort().join(), '番茄,土豆,洋葱,胡萝卜'.split(',').sort().join());
  assert.equal((await got('加和牛，还有和面用的面粉')).items, '和牛|和面用的面粉');
  assert.equal((await got('put down chicken thighs, um, a bag of spinach, spinach, yeah, and yogurt')).items, 'chicken thighs|a bag of spinach|yogurt');
  assert.equal((await got('I want coffee beans and also, actually make that ground coffee, and filters')).items, 'ground coffee|filters');
  const kind = await got('we need butter and flour and, oh, sugar, the brown kind');
  assert.ok(kind.items === 'butter|flour|sugar' && /Not added: .*brown kind/.test(kind.reply), `${kind.items} / ${kind.reply}`);
  assert.equal((await got('加鸡蛋和牛奶')).items, '鸡蛋|牛奶');
  assert.equal((await got('加牛肉和面包')).items, '牛肉|面包');
  assert.equal((await got('加鸡蛋，谢谢')).items, '鸡蛋');
  assert.equal((await got('call mom, add apples')).items, 'apples');
  assert.ok(!/快一点|强锻炼/.test((await got('加快一点')).items + (await got('加强锻炼')).items));
  const two = { 'x-tools': Buffer.from(JSON.stringify({ about: { ...about, items: [{ text: 'fish' }, { text: 'chips' }] }, has: ['list'], timers: [] })).toString('base64') };
  assert.deepEqual((await w.ask('remove fish and chips', { headers: two })).tool?.off, ['fish', 'chips']);
  const camp = await got('start a new list called camping: tent, two sleeping bags, matches, and bug spray');
  assert.deepEqual([camp.items, camp.tool.title], ['tent|two sleeping bags|matches|bug spray', 'Camping list']);
  for (const said of ['晚点我要做个购物清单', 'I should make a shopping list later']) assert.equal((await got(said)).tool, undefined, said);
});

test('round six recheck, with the glasses\' own tools: a refusal between keeps "take that back", and a fish timer that is not there stops nothing', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const { makeTools } = await import('../glasses/index.js');
  const kinds = await Promise.all(['timer', 'list'].map(async (n) => (await import(`../glasses/${n}.js`)).default));
  const w = await watched(t, { answer: 'MODEL' });
  const after = async (...texts) => {
    const tools = makeTools({ draw() {}, kinds, post: async () => ({}) });
    let got;
    for (const text of ['thanks', ...texts]) {
      tools.away();
      got = await w.ask(text, { headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: ['timer', 'list'], timers: tools.timers })).toString('base64') } });
      if (got.tool) tools.take(got.tool);
    }
    return { got, timers: tools.timers };
  };
  for (const between of ['make that two instead', 'what time is it']) {
    const { got, timers } = await after('set a timer for 20 minutes', 'add five minutes', between, 'take that back');
    assert.equal(timers[0]?.seconds, 1200, `${between}: ${got.reply}`);
  }
  for (const said of ['the fish is ready so stop the fish timer', 'Fish is out so cancel the fish timer', 'Fish is up and kill the fish timer']) assert.equal((await after('set a timer for 20 minutes for lamb', said)).timers.length, 1, said);
});

test('round seven, with the glasses\' own tools: one thing with "and" is one line, a slip for "minutes" is minutes, and a timer is picked by name or place', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const { makeTools } = await import('../glasses/index.js');
  const kinds = await Promise.all(['timer', 'list'].map(async (n) => (await import(`../glasses/${n}.js`)).default));
  const w = await watched(t, { answer: 'MODEL' });
  const after = async (...texts) => {
    const tools = makeTools({ draw() {}, kinds, post: async () => ({}) });
    let got;
    for (const text of ['thanks', ...texts]) {
      tools.away();
      got = await w.ask(text, { headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: ['timer', 'list'], timers: tools.timers })).toString('base64') } });
      if (got.tool) tools.take(got.tool);
    }
    return got;
  };
  const two = ['set a timer for 10 minutes for pasta', 'set a timer for 20 minutes for eggs'];
  for (const [said, name] of [[['pause the pasta'], 'pasta'], [['pause the timer', 'pasta'], 'pasta'], [['pause the timer', 'the second one'], 'eggs']]) {
    const got = await after(...two, ...said);
    assert.deepEqual([got.tool?.do, got.tool?.name], ['pause', name], said.join(' / '));
  }
  for (const [said, item] of [['add half and half', 'half and half'], ['add mac and cheese to the list', 'mac and cheese'], ['add peanut butter and jelly', 'peanut butter and jelly']]) assert.deepEqual((await after(said)).tool?.items, [item], said);
  assert.deepEqual((await after('add eggs and bacon to the list')).tool?.items, ['eggs', 'bacon']);
  for (const said of ['set a timer for ten minuets', 'set a timer for ten minits']) assert.equal((await after(said)).tool?.seconds, 600, said);
  assert.equal((await after('set a timer for ten minoos')).tool, undefined);
  assert.equal((await after('set a timer for 10 minutes', 'another timer for five minutes')).tool?.seconds, 300);
  for (const said of ['Note the difference between affect and effect', 'note how the engine sounds']) assert.equal((await after(said)).tool, undefined, said);
});

test('round seven recheck, with the glasses\' own tools: "make that two" after adding minutes changes nothing, "undo" after "scratch that" works, and "right, the fish is up" stops the fish', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const { makeTools } = await import('../glasses/index.js');
  const kinds = await Promise.all(['timer', 'list'].map(async (n) => (await import(`../glasses/${n}.js`)).default));
  const w = await watched(t, { answer: 'MODEL' });
  const after = async (...texts) => {
    const tools = makeTools({ draw() {}, kinds, post: async () => ({}) });
    for (const text of ['thanks', ...texts]) {
      tools.away();
      const got = await w.ask(text, { headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: ['timer', 'list'], timers: tools.timers })).toString('base64') } });
      if (got.tool) tools.take(got.tool);
    }
    return tools;
  };
  assert.equal((await after('set a timer for 20 minutes', 'add five minutes', 'make that two')).timers[0].seconds > 1000, true);
  assert.equal((await after('set a timer for 20 minutes', 'add five minutes', 'make that two instead', 'take that back')).timers[0].seconds, 1200);
  assert.deepEqual((await after('make a shopping list: rice', 'add milk', 'scratch that', 'undo')).list.items.map((i) => i.text), ['rice']);
  assert.deepEqual((await after('set a timer for 10 minutes for fish', 'set a timer for 20 minutes for lamb', 'right, the fish is up, stop the fish timer')).timers.map((x) => x.label), ['lamb']);
});

test('questions about the list and the timers are answered from them, and never by the model', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const w = await watched(t, { answer: 'MODEL' });
  const ask = (said, about, more = {}) => w.ask(said, { headers: { 'x-tools': Buffer.from(JSON.stringify({ about, has: [], timers: [], ...more })).toString('base64') } });
  const list = { kind: 'list', title: 'Shopping list', items: [{ text: 'milk' }, { text: 'bread' }] };
  const has = { has: ['list'] };
  for (const [said, re] of [['is milk on my list', /^Yes: milk/], ['did I put eggs on the list', /^No, eggs is not/], ['did I add it', /milk, bread/], ['what did I put on there', /milk, bread/], ['清单上有鸡蛋吗', /没有/]]) assert.match((await ask(said, list, has)).reply, re, said);
  for (const said of ['is milk on my list', 'what did I put on there', '我加了牛奶没有']) assert.match((await ask(said, null)).reply, /There is no list yet|现在还没有清单/, said);
  const timers = { has: ['timer'], timers: [{ seconds: 600, label: 'pasta', left: 500 }] };
  for (const said of ['how long is left on the pasta', 'do I have any timers']) assert.match((await ask(said, null, timers)).reply, /pasta: 8:20 left/, said);
  for (const said of ['do I have any timers', '有没有计时器']) assert.match((await ask(said, null)).reply, /No timer is running|现在没有计时器/, said);
  assert.match((await ask('do I have a reminder for tomorrow', null)).reply, /no reminders/);
  for (const said of ['is there anything on my to-do list', 'how many things are on my list', 'what is left on the list', '我在清单上写了什么', '待办清单上还有几件事']) assert.match((await ask(said, list, has)).reply, /milk/, said);
  assert.match((await ask('is the timer still running', null, timers)).reply, /pasta: 8:20 left/);
});

test('a correction after "add five minutes", "take off five" or "stop" never lands on the wrong number', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const { makeTools } = await import('../glasses/index.js');
  const kinds = [(await import('../glasses/timer.js')).default];
  const w = await watched(t, { answer: 'MODEL' });
  const after = async (...texts) => {
    const tools = makeTools({ draw() {}, kinds, post: async () => ({}) });
    let got;
    for (const text of ['thanks', ...texts]) {
      tools.away();
      got = await w.ask(text, { headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: ['timer'], timers: tools.timers })).toString('base64') } });
      if (got.tool) tools.take(got.tool);
    }
    return { reply: got.reply, left: tools.timers.map((x) => Math.round(x.left / 60)).join() };
  };
  const start = 'set a timer for 20 minutes';
  for (const [change, kept] of [['add five minutes', '25'], ['take off five minutes', '15']]) {
    for (const said of ['make that two', 'no, ten', 'no, make that ten', 'i meant ten minutes', '改成十分钟']) assert.equal((await after(start, change, said)).left, kept, `${change}, ${said}`);
    for (const said of ['undo', 'take that back']) assert.equal((await after(start, change, said)).left, '20', `${change}, ${said}`);
    assert.equal((await after(start, change, 'no, ten', 'make it 10 minutes')).left, '10', 'the sentence that is advised works');
  }
  assert.match((await after(start, 'stop the timer', 'make that two')).reply, /^Nothing was changed/);
  assert.equal((await after(start, 'stop the timer', 'make that two', 'undo')).left, '20');
});

test('"cancel the reminder to call the client" stops it however it was set, and "snooze" gives the rung timer five more minutes', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const { makeTools } = await import('../glasses/index.js');
  const kinds = [(await import('../glasses/timer.js')).default];
  const w = await watched(t, { answer: 'MODEL' });
  let clock = 1798000000000;
  const tools = makeTools({ draw() {}, kinds, post: async () => ({}), now: () => clock });
  const say = async (text) => {
    tools.away();
    const got = await w.ask(text, { headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: ['timer'], timers: tools.timers })).toString('base64') } });
    if (got.tool) tools.take(got.tool);
    return got;
  };
  await say('remind me in 30 minutes to call the client');
  await say('cancel the reminder to call the client');
  assert.equal(tools.timers.length, 0);
  await say('set a timer for 10 minutes for pasta');
  assert.match((await say('snooze')).reply, /^Nothing is ringing/);
  clock += 11 * 60000; tools.tick?.();
  await say('snooze');
  assert.deepEqual(tools.timers.map((x) => Math.round(x.left / 60)), [5]);
});

test('questions about the list and the timers are answered from them, and never by the model', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const w = await watched(t, { answer: 'MODEL' });
  const ask = (said, about, more = {}) => w.ask(said, { headers: { 'x-tools': Buffer.from(JSON.stringify({ about, has: [], timers: [], ...more })).toString('base64') } });
  const list = { kind: 'list', title: 'Shopping list', items: [{ text: 'milk' }, { text: 'bread' }] };
  const has = { has: ['list'] };
  for (const [said, re] of [['is milk on my list', /^Yes: milk/], ['did I put eggs on the list', /^No, eggs is not/], ['did I add it', /milk, bread/], ['what did I put on there', /milk, bread/], ['清单上有鸡蛋吗', /没有/]]) assert.match((await ask(said, list, has)).reply, re, said);
  for (const said of ['is milk on my list', '清单上有鸡蛋吗']) assert.match((await ask(said, null)).reply, /There is no list yet|现在还没有清单/, said);
  const timers = { has: ['timer'], timers: [{ seconds: 600, label: 'pasta', left: 500 }] };
  for (const said of ['how long is left on the pasta', 'do I have any timers']) assert.match((await ask(said, null, timers)).reply, /pasta: 8:20 left/, said);
  for (const said of ['do I have any timers', '有没有计时器']) assert.match((await ask(said, null)).reply, /No timer is running|现在没有计时器/, said);
  assert.match((await ask('do I have a reminder for tomorrow', null)).reply, /no reminders/);
  for (const said of ['is there anything on my to-do list', 'how many things are on my list', 'what is left on the list', '我在清单上写了什么', '待办清单上还有几件事']) assert.match((await ask(said, list, has)).reply, /milk/, said);
  assert.match((await ask('is the timer still running', null, timers)).reply, /pasta: 8:20 left/);
});

test('round eight: "unpause it" unpauses, "actually two" after adding changes nothing, a reminder is found by "calling", a comparison is no list', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const { makeTools } = await import('../glasses/index.js');
  const kinds = await Promise.all(['timer', 'list'].map(async (n) => (await import(`../glasses/${n}.js`)).default));
  const w = await watched(t, { answer: 'MODEL' });
  const day = async (...said) => {
    const tools = makeTools({ draw() {}, kinds, post: async () => ({}) });
    let got;
    for (const text of said) {
      tools.away();
      got = await w.ask(text, { headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: ['timer'], timers: tools.timers })).toString('base64') } });
      if (got.tool) tools.take(got.tool);
    }
    return { got, timers: tools.timers };
  };
  assert.equal((await day('set a timer for 10 minutes for pasta', 'pause it', 'unpause it')).got.tool?.do, 'resume');
  assert.match((await day('set a timer for 20 minutes', 'add five minutes', 'actually two')).got.reply, /Nothing was changed/);
  assert.equal((await day('set a reminder to call the client at 5pm', 'delete the reminder about calling the client')).timers.length, 0);
  assert.equal((await day('note the differences between a crocodile and an alligator')).got.reply, 'MODEL');
});

test('round eight: a rung timer is snoozed, "unpause" only unpauses, a timer by the name of what cooks', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const { makeTools } = await import('../glasses/index.js');
  const kinds = [(await import('../glasses/timer.js')).default];
  const w = await watched(t, { answer: 'MODEL' });
  const day = async (...said) => {
    let clock = Date.now(), got;
    const tools = makeTools({ draw() {}, kinds, post: async () => ({}), now: () => clock });
    for (const text of said) {
      if (text === 'RING') { for (let i = 0; i < 62; i++) { clock += 1000; tools.tick(); } continue; }
      tools.away();
      got = await w.ask(text, { headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } });
      if (got.tool) tools.take(got.tool);
    }
    return { got, timers: tools.timers };
  };
  const rang = ['set a timer for 1 minute', 'RING'];
  assert.equal((await day(...rang, 'snooze')).got.reply, '5 minutes more.');
  assert.equal((await day(...rang, 'stop the beeping')).got.reply, 'It has stopped ringing.');
  assert.equal((await day('set a timer for 10 minutes for pasta', 'unpause')).got.reply, 'Nothing is paused.');
  assert.equal((await day('unpause it')).got.reply, 'Nothing is paused.');
  assert.equal((await day('set a timer for 10 minutes for pasta', 'hold the pasta')).got.tool?.do, 'pause');
  for (const [said, name] of [['put the pasta on for ten minutes', 'pasta'], ['start the rice for twelve minutes', 'rice']]) assert.equal((await day(said)).timers[0]?.label, name, said);
  assert.match((await day('set a potato timer')).got.reply, /^How long\?/);
  assert.equal((await day("don't let me forget in ten minutes to call mum")).timers[0]?.label, 'call mum');
  for (const said of ['I mean two', 'wait, two']) assert.match((await day('set a timer for 20 minutes', 'add five minutes', said)).got.reply, /Nothing was changed/, said);
});

test('"cancel that" takes back the reminder just set and names it, and nothing after an answer', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const { makeTools } = await import('../glasses/index.js');
  const kinds = [(await import('../glasses/timer.js')).default];
  const w = await watched(t, { answer: 'MODEL' });
  const day = async (...said) => {
    let got;
    const tools = makeTools({ draw() {}, kinds, post: async () => ({}) });
    for (const text of said) {
      tools.away();
      got = await w.ask(text, { headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } });
      if (got.tool) tools.take(got.tool);
    }
    return { reply: got.reply, left: tools.timers.length };
  };
  const set = 'set a reminder to call home at 3pm';
  assert.deepEqual(await day('set a timer for 9 minutes', set, 'cancel that'), { reply: 'Removed: 3:00 pm, call home. To bring it back, say: undo.', left: 1 });
  assert.deepEqual(await day(set, 'forget that'), { reply: 'Removed: 3:00 pm, call home. To bring it back, say: undo.', left: 0 });
  assert.deepEqual(await day('提醒我下午三点给家里打电话', '取消这个'), { reply: '已取消：15:00，给家里打电话。要恢复，请说：撤销。', left: 0 });
  assert.equal((await day(set, 'what is the capital of France', 'cancel that')).left, 1);
  assert.deepEqual(await day('set a timer for 10 minutes for pasta', 'cancel that'), { reply: 'Removed: pasta. To bring it back, say: undo.', left: 0 });
  assert.equal((await day('set a timer for 10 minutes for pasta', 'cancel that', 'undo')).left, 1);
  assert.equal((await day('set a timer for 10 minutes for pasta', 'pause it', 'cancel that')).left, 1);
  assert.equal((await day('set a timer for 10 minutes for pasta', 'forget that', 'undo')).left, 1);
});

test('a bare "Stop." just after a second timer says which one went and which run on', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const { makeTools } = await import('../glasses/index.js');
  const kinds = [(await import('../glasses/timer.js')).default];
  const w = await watched(t, { answer: 'MODEL' });
  for (const [one, two, reply] of [['set a timer for 2 minutes', 'set a timer for 5 minutes', 'Removed: 5:00. Still running: 2:00.'], ['set a timer for 10 minutes for pasta', 'set a timer for 3 minutes for tea', 'Removed: tea. Still running: pasta.']]) {
    const tools = makeTools({ draw() {}, kinds, post: async () => ({}) });
    let got;
    for (const text of [one, two, 'Stop.']) {
      tools.away();
      got = await w.ask(text, { headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: ['timer'], timers: tools.timers })).toString('base64') } });
      if (got.tool) tools.take(got.tool);
    }
    assert.equal(got.reply, reply);
    assert.equal(tools.timers.length, 1);
  }
});

test('"cancel the first one" just after a second timer stops the first, not the new one', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const { makeTools } = await import('../glasses/index.js');
  const kinds = [(await import('../glasses/timer.js')).default];
  const w = await watched(t, { answer: 'MODEL' });
  for (const [said, left] of [['Cancel the first one.', [300]], ['cancel the second one', [120]]]) {
    const tools = makeTools({ draw() {}, kinds, post: async () => ({}) });
    for (const text of ['set a timer for 2 minutes', 'set a timer for 5 minutes', said]) {
      tools.away();
      const got = await w.ask(text, { headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: ['timer'], timers: tools.timers })).toString('base64') } });
      if (got.tool) tools.take(got.tool);
    }
    assert.deepEqual(tools.timers.map((x) => x.seconds), left, said);
  }
});

test('round nine: "the potato timer" is the Potatoes, "we are out of bin bags" adds them, and taking off what is not there is no order', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const { makeTools } = await import('../glasses/index.js');
  const kinds = await Promise.all(['timer', 'list'].map(async (n) => (await import(`../glasses/${n}.js`)).default));
  const w = await watched(t, { answer: 'MODEL' });
  const day = async (...said) => {
    let got;
    const tools = makeTools({ draw() {}, kinds, post: async () => ({}) });
    for (const text of said) {
      tools.away();
      got = await w.ask(text, { headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } });
      if (got.tool) tools.take(got.tool);
    }
    return { got, tools };
  };
  assert.equal((await day('set a timer for ten minutes for potatoes', 'pause the potato timer')).tools.timers[0].paused, true);
  const list = 'make a shopping list: eggs, milk';
  assert.deepEqual((await day(list, 'we are out of bin bags')).got.tool?.add, ['bin bags']);
  const twice = await day(list, 'take the eggs off', 'take the eggs off');
  assert.match(twice.got.reply, /no eggs on this list/);
  assert.deepEqual((await day(list, 'take the eggs off', 'remove eggs', 'undo')).tools.list?.items.map((i) => i.text), ['eggs', 'milk']);
});

test('a reminder is named by whole words, a question that names no list goes to the model, and the time said is the time shown', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const { makeTools } = await import('../glasses/index.js');
  const { typedHere } = await import('../features/reminders.mjs');
  const kinds = [(await import('../glasses/timer.js')).default];
  const w = await watched(t, { answer: 'MODEL' });
  const day = async (...said) => {
    let got;
    const tools = makeTools({ draw() {}, kinds, post: async () => ({}) });
    for (const text of said) {
      tools.away();
      got = await w.ask(text, { headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } });
      if (got.tool) tools.take(got.tool);
    }
    return { reply: got.reply, left: tools.timers.length };
  };
  const set = 'set a reminder for 9pm to take the rubbish out';
  for (const said of ['cancel the reminder about the ring', 'cancel the reminder to sing']) assert.equal((await day(set, said)).left, 1, said);
  for (const said of ['cancel the reminder about taking the rubbish out', 'cancel the reminder about the rubbish']) assert.equal((await day(set, said)).left, 0, said);
  for (const said of ['did I add salt to the dough', 'did I add enough water?', 'have I got the job already']) assert.equal((await day(said)).reply, 'MODEL', said);
  const at = Date.UTC(2030, 0, 1, 9), got = await typedHere({ reply: 'x', tool: { kind: 'timer', do: 'start', seconds: 3599, at } }, { kind: 'timer' }, { typed: true, here: true, folder: 'none-there', zone: 'UTC' }, at - 3599_700);
  if (got.tool) assert.equal(got.tool.until, at);
});

test('"is it on the list" does not look for a line called "it"', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const w = await watched(t, { answer: 'MODEL' });
  const about = { kind: 'list', title: 'Shopping list', items: [{ text: 'milk' }] };
  assert.equal((await w.ask('is it on the list', { headers: { 'x-tools': Buffer.from(JSON.stringify({ about, has: ['list'], timers: [] })).toString('base64') } })).reply, 'MODEL');
});
