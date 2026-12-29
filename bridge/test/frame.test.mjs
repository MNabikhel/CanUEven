// A freely worded order: the model on this computer fills in a short form (which deed, of what, how long or when), our code
// checks every field against the sentence and builds the line that is offered. The stand-in here fills in the form.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { watched, shared, cloud, fakeModel } from './fixtures/watch.mjs';
import { framed, worthAsking, nowOf, schemaFor, linesOf, wantFor, saidWho, whoFor, chatty } from '../assistant/frame.mjs';
import { toolRequest } from '../features/basics.mjs';

// a time zone in which it is now about ten in the morning
let k = new Date().getUTCHours() - 10; if (k > 12) k -= 24;
const TZ = k === 0 ? 'UTC' : `Etc/GMT${k > 0 ? '+' : ''}${k}`;
const NOTES = (dir) => { mkdirSync(join(dir, 'kept'), { recursive: true }); writeFileSync(join(dir, 'kept', 'remembered.json'), JSON.stringify({ on: true, items: [] })); };
const one = (label, more = {}) => ({ label, seconds: 2400, left: 2000, ...more });
const page = (timers = [], how = {}) => ({ ...how, headers: { 'x-tools': Buffer.from(JSON.stringify({ has: [...(timers.length ? ['timer'] : []), 'list'], timers, ...(timers.length ? { about: { kind: 'timer', timers } } : {}) })).toString('base64') } });
const isWho = (asked) => /Answer yes or no|只回答yes或no/u.test(asked.messages?.[0].content ?? '');      // with Work IQ on, a question has no messages
const talking = (say) => ({ before: NOTES, forms: () => say.form, answer: (q, asked) => (isWho(asked) ? say.who : say.answer) });
const SAYS = () => ({ form: { deed: 'nothing' }, who: 'yes', answer: '[question] Fine words.' });
const withSend = (w, say) => Object.assign(w, { say, send: async (text, form, timers = [], who = 'yes', how = {}) => { Object.assign(say, { form, who }); w.model.asked.length = 0; return (await w.post('ask-text', { text }, page(timers, how))).json; } });
/** The bridge with a model that fills in `form` and answers `who` when asked whether the sentence was for the glasses. */
async function bridge(t, more = {}) {
  const say = SAYS();
  return withSend(await watched(t, { ...talking(say), ...more, env: { TZ, ...more.env } }), say);
}
/** The same one for all the checks that need no other. A model that filled in no form twice is not asked for one again, and
 *  "nothing is offered" would then be true of anything: so each check begins by seeing that the form is still asked for. */
const ourSay = SAYS(), theOne = shared({ ...talking(ourSay), env: { TZ } });
async function ours() {
  const w = withSend(await theOne(), Object.assign(ourSay, SAYS()));
  await w.send('My uncle spent forty minutes looking for his hat', { deed: 'nothing' }); assert.ok(w.model.asked[0]?.response_format, 'the form is still asked for');
  await w.post('reset'); w.model.asked.length = 0;
  return w;
}
const offersOf = (got) => got.tool?.offers?.map((o) => o.say) ?? [];

test('an order in anybody\'s words is offered in ours, nothing is done before the tap, and the tap does it', async () => {
  const w = await ours(), OVEN = [one('oven')], DENTIST = [one('call the dentist', { at: true, remind: true, clock: 900 })];
  for (const [text, form, timers, say, deed] of [
    ['The varnish stays wet for an hour and a quarter, so say something after that', { deed: 'start_timer', thing: 'varnish', words: 'an hour and a quarter' }, [], 'set a timer for 75 minutes for varnish', { do: 'start', seconds: 4500 }],
    ["Hm, that's raw in the middle. I'd say eight extra for the oven", { deed: 'more_time', name: 'oven', words: 'eight' }, OVEN, 'add 8 minutes to the oven timer', { do: 'add', seconds: 480 }],
    ['the dentist rang, half past four suits them better', { deed: 'move_reminder', name: 'dentist', words: 'half past four' }, DENTIST, 'move the call the dentist reminder to 4:30', { do: 'move' }],
    ['这肉腌俩钟头才入味呢，到时候你可得吱一声', { deed: 'start_timer', thing: '肉', words: '俩钟头' }, [], '设一个120分钟的肉计时器', { do: 'start', seconds: 7200 }],
  ]) {
    const got = await w.send(text, form, timers);
    assert.deepEqual(offersOf(got), [say], `${text}: ${got.reply}`);
    assert.equal(got.tool.kind, 'meant', 'nothing is done without the tap');
    assert.equal(w.model.asked.length, 2, 'the form, and one word more');
    assert.ok(w.model.asked[0].response_format && !w.model.asked[1].response_format);
    const tapped = (await w.post('ask-text', { text: say }, page(timers))).json;
    for (const [key, value] of Object.entries(deed)) assert.equal(tapped.tool?.[key], value, `${say}: ${JSON.stringify(tapped)}`);
  }
});

test('what is not for the glasses is answered as ever: a form that says nothing, or a no to the second question', async () => {
  const w = await ours();
  let got = await w.send('My aunt spent forty minutes looking for her keys', { deed: 'nothing' });
  assert.equal(got.reply, 'Fine words.'); assert.equal(got.tool, undefined); assert.equal(w.model.asked.length, 2, 'the form, and the answer');
  got = await w.send('My aunt spent forty minutes looking for her keys', { deed: 'start_timer', thing: 'keys', words: 'forty minutes' }, [], 'no');
  assert.equal(got.reply, 'Fine words.'); assert.equal(got.tool, undefined); assert.equal(w.model.asked.length, 3);
  assert.doesNotMatch(JSON.stringify(w.model.asked.at(-1).messages), /start_timer|Answer yes or no/, 'nothing of it is in the question that is answered');
});

test('a sentence the form found nothing in gets no timer under its answer, whatever tag the model puts', async () => {
  const w = await ours(); w.say.answer = '[order] Buses are often late.';
  const got = await w.send('The bus is ten minutes late again, typical', { deed: 'nothing' });
  assert.equal(got.tool, undefined, got.reply); assert.doesNotMatch(got.reply, /timer/);
});
test('a plain question does not wait for a form', async () => {
  const w = await ours();
  for (const text of ['How long do I boil an egg?', '鸡蛋要煮几分钟？']) { await w.send(text, { deed: 'start_timer', thing: 'egg', words: 'an egg' }); assert.equal(w.model.asked.length, 1, text); assert.equal(w.model.asked[0].response_format, undefined); }
});

test('nothing the model makes up is offered', async () => {
  const w = await ours();
  for (const [text, form, timers] of [
    ['Ooh, the varnish is still wet', { deed: 'start_timer', thing: 'varnish', words: 'ten minutes' }],                     // a length nobody said
    ["We're down to the last candle", { deed: 'buy', things: ['matches'] }],                                              // a thing nobody said
    ['The goalie rang, he is early', { deed: 'cancel_reminder', name: 'dentist' }],                                       // a reminder there is not
    ['蜡烛只剩一根了', { deed: 'buy', things: ['火柴'] }],
    ['the parcel comes at three, shout', { deed: 'start_timer', thing: 'parcel', words: 'three' }, []],                   // a time of day is no length
  ]) assert.deepEqual(offersOf(await w.send(text, form, timers)).filter((s) => /varnish|matches|dentist|火柴|3 minutes/.test(s)), [], text);
});

test('a server that takes no forms: the way it was before, and after two refusals it is not asked for one again', async (t) => {
  const w = await bridge(t, { forms: undefined, answer: '[order] set a timer for 45 minutes for dough' });
  for (let i = 0; i < 4; i++) assert.deepEqual(offersOf(await w.send('the dough has to prove for 45 minutes', null)), ['set a timer for 45 minutes for dough']);
  assert.equal(w.model.refused.length, 2);
});

test('after two replies that were no form the model is left alone for half an hour, not for the rest of the day', async (t) => {
  let at = Date.now(), asked = 0; t.mock.method(Date, 'now', () => at);
  const go = () => framed('The varnish stays wet for an hour, so say something after that', { model: 'rests', offerTo: { ctx: {} }, carried: async () => [], ask: async () => { asked++; return { message: { content: 'rubbish' } }; } });
  for (let i = 0; i < 4; i++) await go(); assert.equal(asked, 2);
  at += 29 * 60000; await go(); assert.equal(asked, 2);
  at += 2 * 60000; await go(); assert.equal(asked, 3, 'one more try'); await go(); assert.equal(asked, 3, 'and no form again: left alone again');
});

test('a cloud service is asked for no form and no second question', async (t) => {
  const service = await fakeModel('[question] Fine words.', { forms: () => ({ deed: 'nothing' }) }); t.after(() => service.close());
  const w = await watched(t, { env: cloud(service) });
  await w.post('ask-text', { text: "The varnish wants an hour and a quarter, don't let me touch it before" }, page());
  await w.post('ask-text', { text: 'Sit down, love, play five more minutes and then Mummy tidies up' }, page());
  assert.ok(service.asked.length >= 1 && service.asked.length <= 2);
  assert.ok(service.asked.every((a) => !a.response_format && !isWho(a)));
});

// ---- a timer that a rule reads out of talk ---------------------------------------------------
const CHILD = '宝贝你自己看钟哦，再玩五分钟妈妈就来收玩具了。';
test('a timer read out of talk is a card to be tapped when the model says it was not for the glasses; else it starts at once', async () => {
  const w = await ours();
  let got = await w.send(CHILD, null, [], 'no');
  assert.equal(got.tool.kind, 'meant', got.reply); assert.equal(got.tool.timer, true); assert.match(got.reply, /还没有开始计时/);
  assert.equal(w.model.asked.length, 1, 'one word, and no answer to wait for');
  assert.equal((await w.post('ask-text', { text: offersOf(got)[0] }, page())).json.tool.do, 'start');
  got = await w.send(CHILD, null, [], 'yes');
  assert.equal(got.tool.do, 'start'); assert.equal(got.tool.seconds, 300);
  // with a timer that runs: one of its own beside the homework, and more time only when the homework is what it is about
  const homework = [one('作业')], MORE = '宝贝，作业还没写完，再给你五分钟，妈妈就来看哦。';
  for (const [said, does] of [[CHILD, 'start'], [MORE, 'add']]) {
    got = await w.send(said, null, homework, 'no');
    assert.equal(got.tool.kind, 'meant', got.reply);
    const tapped = (await w.post('ask-text', { text: offersOf(got)[0] }, page(homework))).json;
    assert.equal(tapped.tool.do, does, offersOf(got)[0]); assert.equal(tapped.tool.seconds, 300);
    assert.equal((await w.send(said, null, homework, 'yes')).tool.do, does);
  }
  got = await w.send('ten minutes for the pasta', null, [], 'no');
  assert.equal(got.tool.do, 'start', 'a plain order'); assert.equal(w.model.asked.length, 0, 'asks no model');
});
test('a model that says neither, fails, or takes too long does not keep a timer from starting', async (t) => {
  const w = await bridge(t);
  assert.equal((await w.send(CHILD, null, [], 'Hm.')).tool.do, 'start');
  w.model.answer = () => new Promise((done) => { setTimeout(done, 20000, 'no').unref(); });
  const began = Date.now(), got = await w.send(CHILD, null, [], 'no');
  assert.equal(got.tool.do, 'start'); assert.ok(Date.now() - began < 9000, `${Date.now() - began} ms`);
  // a computer that is always too slow is not waited for every time
  await w.send(CHILD, null, [], 'no');
  const third = Date.now(); assert.equal((await w.send(CHILD, null, [], 'no')).tool.do, 'start'); assert.ok(Date.now() - third < 2500, `${Date.now() - third} ms`);
});

// ---- the parts, without a bridge -------------------------------------------------------------
const nowWith = (text, { timers = [], items = null, kept = [] } = {}) => nowOf(text, { ctx: { timers, about: items && { kind: 'list', items: items.map((x) => ({ text: x })) } }, listed: Boolean(items), kept });
const deeds = (now) => schemaFor(now).anyOf.map((o) => o.properties.deed.const);
test('only the deeds that are possible can be filled in', async () => {
  assert.deepEqual(deeds(await nowWith('we need candles')), ['nothing', 'buy', 'to_do']);
  assert.ok(deeds(await nowWith('forty minutes for the glue')).includes('start_timer'));
  const unnamed = await nowWith('浇着水呢，十点一刻要去关', { timers: [one('烧水')] });
  assert.ok(!deeds(unnamed).includes('stop_timer') && deeds(unnamed).includes('set_reminder'), 'a time of day does not stop a timer that nobody named');
  assert.ok(deeds(await nowWith('stop that thing', { timers: [one('tea')] })).includes('stop_timer'));
  const moved = await nowWith('push the dentist back to 2:15', { timers: [one('dentist', { at: true, clock: 780 })] });
  assert.ok(deeds(moved).includes('move_reminder') && !deeds(moved).includes('cancel_reminder'), 'another time moves a reminder');
  assert.ok(deeds(await nowWith('forget the dentist at 1', { timers: [one('dentist', { at: true, clock: 780 })] })).includes('cancel_reminder'), 'its own time does not');
});
test('the model sees of the list and the reminders only what the sentence names', async () => {
  const text = 'got the candles', want = wantFor(text, await nowWith(text, { items: ['candles', 'secret present'], kept: [{ label: 'see the lawyer' }] }));
  assert.match(want, /candles/); assert.doesNotMatch(want, /secret|lawyer/);
});
// docs/security.md: the words of a reminder go to no model. Nor does what is switched off there
const KEEP = (items, more = {}) => (dir) => { mkdirSync(join(dir, 'kept'), { recursive: true }); writeFileSync(join(dir, 'kept', 'remembered.json'), JSON.stringify({ on: true, items: [], ...more })); writeFileSync(join(dir, 'kept', 'reminders.json'), JSON.stringify({ items })); };
const inDays = (n) => Date.now() + n * 86400000;
test('of a reminder the model gets only the words the person said, and the offer still names it whole', async (t) => {
  const items = [{ id: 'a1', at: inDays(2), label: 'Dentist about biopsy at Quastelhof', lang: 'en' }, { id: 'a2', at: inDays(3), label: '跟王医生谈化验结果', lang: 'zh' }];
  const w = await bridge(t, { before: KEEP(items) });
  let got = await w.send('the dentist thing is not happening any more', { deed: 'cancel_reminder', name: 'dentist' });
  assert.deepEqual(offersOf(got), ['cancel the Dentist about biopsy at Quastelhof reminder'], got.reply); assert.match(JSON.stringify(w.model.asked[0]), /Reminders: dentist/);
  const all = [...w.model.asked];
  got = await w.send('王医生那边不用去了', { deed: 'cancel_reminder', name: '王医生' }); assert.deepEqual(offersOf(got), ['取消跟王医生谈化验结果的提醒'], got.reply); all.push(...w.model.asked);
  // and one that runs on the glasses; and the ordinary question behind it all
  await w.send('the plumber can come later I guess', { deed: 'nothing' }, [one('plumber at Zimtweg', { at: true, remind: true, clock: 900 })]); all.push(...w.model.asked);
  await w.send('how are you', { deed: 'nothing' }); all.push(...w.model.asked);
  assert.ok(all.length > 5); assert.doesNotMatch(JSON.stringify(all), /biopsy|Quastelhof|化验|结果|Zimtweg/);
});
test('a reminder that may be shown only over an encrypted connection is in no offer over another one, and none is with notes off', async (t) => {
  const items = [{ id: 'a1', at: inDays(2), label: 'Dentist at Quastelhof', lang: 'en' }], text = 'the dentist thing is not happening any more', form = { deed: 'cancel_reminder', name: 'dentist' };
  for (const more of [{ encryptedOnly: true }, { on: false }]) {
    const got = await (await bridge(t, { before: KEEP(items, more) })).send(text, form);
    assert.doesNotMatch(JSON.stringify(got), /Quastelhof/, JSON.stringify(more)); assert.equal(got.tool, undefined, got.reply);
  }
});
test('timers and lists that are switched off are named to no model', async () => {
  const now = await nowOf('Paul already brought the medicine for the soak', { ctx: { timers: [one('soak')], about: { kind: 'list', items: [{ text: 'medicine' }] } }, listed: true, kept: [], may: (id) => !['own:timers', 'own:lists'].includes(id) });
  assert.equal(wantFor('x', now), '"x"'); assert.deepEqual(deeds(now), ['nothing', 'buy', 'to_do']);
});
test('a day that was said is in the line, or nothing is offered', async (t) => {
  const gran = 'I have to phone gran on Monday, eight in the evening is best', now = await nowWith(gran), form = { deed: 'set_reminder', thing: 'phone gran', words: 'eight in the evening' };
  assert.deepEqual(linesOf({ ...form, day: '' }, now), []); assert.match(linesOf({ ...form, day: 'monday' }, now)[0].line, /^remind me on monday at 8 pm to phone gran$/);
  const w = await bridge(t, { before: KEEP([{ id: 'a1', at: inDays(1), label: 'Call the dentist', lang: 'en' }, { id: 'a2', at: inDays(1), label: '看牙医', lang: 'zh' }]) });
  for (const [text, given, line] of [['the dentist has moved to Friday at ten', { deed: 'move_reminder', name: 'dentist', words: 'ten' }, 'move the Call the dentist reminder to friday at 10'], ['牙医说周一十点才行', { deed: 'move_reminder', name: '牙医', words: '十点' }, '把看牙医的提醒改到周一10点']]) {
    assert.deepEqual(offersOf(await w.send(text, given)), [line], text);
    const tapped = (await w.post('ask-text', { text: line }, page())).json; assert.match(tapped.tool?.text ?? tapped.reply, /Friday|星期一|周一/, JSON.stringify(tapped));
  }
  // one that runs on the glasses cannot go to another day: it is not offered
  assert.deepEqual(offersOf(await w.send('the plumber has moved to Friday at ten', { deed: 'move_reminder', name: 'plumber', words: 'ten' }, [one('plumber', { at: true, remind: true, clock: 900 })])), []);
});
test('of two reminders with the same word both are offered', async () => {
  const now = await nowWith('the dentist is off', { kept: [{ label: 'call the dentist' }, { label: 'pay the dentist' }] });
  assert.deepEqual(linesOf({ deed: 'cancel_reminder', name: 'dentist' }, now).map((l) => l.line), ['cancel the call the dentist reminder', 'cancel the pay the dentist reminder']);
});
test('another model is asked for the form again after one that could not fill it in', async (t) => {
  const w = await bridge(t, { names: ['made-up/model', 'another/model'] }), text = 'The varnish stays wet for an hour and a quarter, so say something after that', form = { deed: 'start_timer', thing: 'varnish', words: 'an hour and a quarter' };
  for (let i = 0; i < 3; i++) await w.send(text, 'rubbish');
  assert.ok(!w.model.asked.some((a) => a.response_format), 'given up on');
  const saved = await w.post('settings', { provider: 'lmstudio', model: 'another/model' }, { from: 'computer', headers: { 'Content-Type': 'application/json' } }); assert.equal(saved.status, 200, JSON.stringify(saved.json));
  assert.deepEqual(offersOf(await w.send(text, form)), ['set a timer for 75 minutes for varnish']);
});
test('two that may be meant are both offered, the likelier one first', async () => {
  const text = 'ten minutes on top for the bread', now = await nowWith(text, { timers: [one('bread')] });
  assert.deepEqual(linesOf({ deed: 'start_timer', thing: 'bread', words: 'ten minutes' }, now).map((l) => l.line), ['add 10 minutes to the bread timer', 'set a timer for 10 minutes for bread']);
  const later = 'the dentist one can wait till four', then = await nowWith(later, { timers: [one('call the dentist', { at: true, clock: 780 })] });
  assert.match(linesOf({ deed: 'set_reminder', thing: 'dentist', words: 'four' }, then)[0].line, /^move the call the dentist reminder to 4/);
});
test('what is finished on the to-do list is not said to be on the shopping list, and the tap ticks it', async () => {
  const w = await ours();
  const seen = (title) => ({ headers: { 'x-tools': Buffer.from(JSON.stringify({ has: ['list'], timers: [], about: { kind: 'list', title, at: Date.now(), items: [{ text: 'trim the hedge', done: false }, { text: 'call the bank', done: false }] } })).toString('base64') } });
  Object.assign(w.say, { form: { deed: 'tick_off', things: ['trim the hedge'] }, who: 'yes' });
  for (const [title, line] of [['To-do list', 'tick off trim the hedge on my list'], ['', 'tick off trim the hedge on my list'], ['Shopping list', 'tick off trim the hedge on my shopping list']]) {
    const got = (await w.post('ask-text', { text: 'The hedge looks lovely now, that was a job and a half to trim' }, seen(title))).json;
    assert.deepEqual(offersOf(got), [line], got.reply);
    const tapped = (await w.post('ask-text', { text: line }, seen(title))).json;
    assert.deepEqual(tapped.tool?.tick, ['trim the hedge'], tapped.reply);
  }
});
test('when the second question fails, the question itself is still asked, and nothing is offered', async () => {
  const w = await ours(); w.say.answer = '[question] Varnish dries slowly.';
  const got = await w.send('The varnish stays wet for an hour and a quarter, so say something after that', { deed: 'start_timer', thing: 'varnish', words: 'an hour and a quarter' }, [], { status: 500 });
  assert.match(got.reply ?? JSON.stringify(got), /Varnish dries slowly/); assert.equal(got.tool, undefined);
});
test('with Work IQ on, no form is asked for, and who a sentence is for is asked only of the model on this computer', async (t) => {
  const w = await bridge(t, { env: { WORK_IQ: '1' } });
  await w.send('The varnish stays wet for an hour and a quarter, so say something after that', { deed: 'start_timer', thing: 'varnish', words: 'an hour and a quarter' }, [], 'yes', { from: 'computer' });
  assert.ok(w.model.asked.length > 0 && !w.model.asked.some((a) => a.response_format)); assert.equal(w.model.refused.length, 0);
  const got = await w.send(CHILD, null, [], 'no', { from: 'computer' });
  assert.equal(got.tool?.kind, 'meant', got.reply);
  assert.ok(w.model.asked.length > 0 && w.model.asked.every(isWho), 'one short request, to the model on this computer');
});
test('where the model says stop, holding the timer is offered as well', async () => {
  const text = "Wait, not while I'm out of the room", now = await nowWith(text, { timers: [one('chess')] });
  assert.deepEqual(linesOf({ deed: 'stop_timer', name: 'chess' }, now).map((l) => l.line), ['cancel the chess timer', 'pause the chess timer']);
});
test('the timer that was named is the one that stops, also when a rule says the order again without its name', async () => {
  const w = await ours();
  for (const [text, name] of [['Scrap the rice countdown', 'rice'], ['kill the bath countdown', 'bath']]) {
    assert.equal((await w.send(text, null, [one('rice'), one('bath')])).tool?.name, name, text);
    // also right after another one was started: that one is not taken back
    const timers = [one('rice'), one('bath')], about = { kind: 'timer', timers, last: { kind: 'timer', did: 'start', at: Date.now() } };
    const got = (await w.post('ask-text', { text }, { headers: { 'x-tools': Buffer.from(JSON.stringify({ has: ['timer'], timers, about })).toString('base64') } })).json;
    assert.deepEqual([got.tool?.do, got.tool?.name], ['stop', name], `${text}: ${got.reply}`);
  }
  for (const text of ['the rice smells great, hold on a sec', 'not the rice countdown, hold it']) assert.ok(!(await w.send(text, null, [one('rice'), one('bath')])).tool?.name, text);
});
test('a timer is held at once, whatever else is in the sentence, and "leave it, let it run" does not hold it', async () => {
  const w = await ours(); let got;
  got = await w.send("Hang on, hold the clock a sec, someone's at the door", null, [one('rice')], 'no');
  assert.equal(got.tool?.do, 'pause', got.reply); assert.equal(w.model.asked.length, 0, 'no model is asked');
  for (const text of ['别动它，让它走完', 'Leave it, let it run']) { got = await w.send(text, { deed: 'nothing' }, [one('米饭')], 'no'); assert.equal(got.tool, undefined, `${text}: ${got.reply}`); }
});
test('which sentences are worth it, and what counts as a yes', () => {
  for (const s of ['Could we have eight more on that?', 'the glue needs an hour', '牛奶没了，记一下']) assert.equal(worthAsking(s), true, s);
  for (const s of ['How long is a marathon?', '为什么天是蓝的', 'ok', 'x'.repeat(300)]) assert.equal(worthAsking(s), false, s);
  assert.deepEqual(['yes', ' "Yes."', '是', 'no', 'No, that is talk', '不是', 'Paris is'].map(saidWho), [true, true, true, false, false, false, null]);
  assert.equal(whoFor('x').history.at(-1).content, '“x”');
});
test('only a timer that starts, out of a sentence with more than one part, is asked about', () => {
  const starts = { feature: { name: 'talk' }, asked: { asked: { kind: 'timer', do: 'start', seconds: 300 } } };
  assert.deepEqual(chatty('Love, five minutes', starts), { do: 'start', seconds: 300, label: '' });
  assert.equal(chatty('five minutes please', starts), null);
  assert.equal(chatty('Love, five minutes', { ...starts, feature: { name: 'basics' } }), null);
  for (const what of ['stop', 'resume', 'pause']) assert.equal(chatty("okay, that's done, stop", { feature: { name: 'talk' }, asked: { tool: { kind: 'timer', do: what } } }), null, what);
  assert.equal(chatty('Okay, five minutes, please.', starts), null);
  assert.equal(chatty('well, how long is left', { feature: { name: 'talk' }, asked: { tool: { kind: 'timer', do: 'when' } } }), null);
});
test('"写进采购的单子" puts something on the list there is: the model does not make one up', () => {
  assert.equal(toolRequest('猫砂只剩一点点了啦，写进采购的清单')?.do === 'make', false);
  assert.equal(toolRequest('列一个去北京出差的行李清单')?.do, 'make');
});
test('"an hour and ten" is seventy minutes, and "an hour and two people" is an hour', async () => {
  const minutes = async (text, words) => linesOf({ deed: 'start_timer', thing: '', words }, await nowWith(text)).map((l) => l.seconds / 60);
  for (const [text, words, n] of [
    ["I've put the wash on, it's an hour and ten", 'an hour and ten', 70], ["it's an hour and twenty, the wash", 'an hour and twenty', 80], ['one hour and forty-five it says on the tin', 'one hour and forty-five', 105],
    ['two hours and five for the stew, shout then', 'two hours and five', 125], ['one hour forty-five and I want to hear about it', 'one hour forty-five', 105], ['an hour and ten before I look at it', 'an hour and ten', 70],
    ['an hour and ten minutes for the stew', 'an hour and ten minutes', 70], ['an hour and a half for the stew', 'an hour and a half', 90], ['两个小时一刻钟以后叫我看锅', '两个小时一刻钟', 135], ['一个小时二十，锅里的', '一个小时二十', 80],
    // the opposite: the number counts something else
    ['the stew needs an hour and two people are coming', 'an hour', 60], ['the stew needs an hour and ten people are coming', 'an hour and ten', 60], ['give it an hour and 20 guests will be here', 'an hour', 60],
  ]) assert.deepEqual(await minutes(text, words), [n], text);
});
test('where 7 may be the morning or the evening, both can be tapped, and each tap sets a reminder', async (t) => {
  // about nine in the evening
  let e = new Date().getUTCHours() - 21; if (e < -14) e += 24; if (e > 12) e -= 24;
  const zone = e === 0 ? 'UTC' : `Etc/GMT${e > 0 ? '+' : ''}${e}`, w = await bridge(t, { env: { TZ: zone } });
  for (const [text, form, lines] of [
    ["The bus goes at seven, don't let me miss it", { deed: 'set_reminder', thing: 'bus', words: 'seven' }, ['remind me at 7 am about bus', 'remind me tomorrow at 7 pm about bus']],
    ["The bus goes at three, don't let me miss it", { deed: 'set_reminder', thing: 'bus', words: 'three' }, ['remind me tomorrow at 3 pm about bus', 'remind me at 3 am about bus']],
    ["The bus goes at seven in the morning, don't let me miss it", { deed: 'set_reminder', thing: 'bus', words: 'seven in the morning' }, ['remind me at 7 am about bus']],
    ['七点一刻的车，别让我错过', { deed: 'set_reminder', thing: '车', words: '七点一刻' }, null],
  ]) {
    const got = await w.send(text, form), offered = offersOf(got);
    if (lines) assert.deepEqual(offered, lines, got.reply); else assert.equal(offered.length, 2, got.reply);
    for (const line of offered) { const tapped = await w.send(line, { deed: 'nothing' }); assert.doesNotMatch(tapped.reply, /Nothing set|没有设|还是/, line); assert.ok(tapped.tool || /remind|提醒/i.test(tapped.reply), `${line}: ${tapped.reply}`); assert.equal(w.model.asked.length, 0, line); }
  }
});

test('a reminder kept in traditional Chinese is found for a sentence in either script, and only with words that were said', async () => {
  for (const [label, said, name] of [['繳電費', '電費我老公已經去繳好了', /^(?:電費|繳)$/u], ['會議', '會議他們說不開了', /^會議$/u], ['看牙醫', '牙醫那邊不用去了', /^牙醫$/u], ['交电费', '电费我老公已经去交好了', /^(?:电费|交)$/u]]) {
    const now = await nowWith(said, { kept: [{ label }] }); assert.equal(now.reminders.length, 1, said); assert.match(now.reminders[0].name, name, said); assert.ok(said.includes(now.reminders[0].name), 'only what was said');
  }
  assert.deepEqual((await nowWith('天氣真好', { kept: [{ label: '繳電費' }] })).reminders, []);
});
