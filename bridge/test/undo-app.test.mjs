// "Undo that" is about the last deed only. After an app was made, changed or offered it is that app's, and an older list or
// timer stays; after a sentence with several orders it is that sentence's. The real program and the real glasses code.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { wantsBack } from '../features/takeback.mjs';
import { together, reply } from './fixtures/together.mjs';

const MAKE = 'Make me an app that counts my push-ups, goal twenty.', MAKE_ZH = '给我做一个记录俯卧撑的应用，目标二十';
let first = null;                                                         // the one computer of these checks
after(() => first?.close());
/** Somebody who has said nothing yet, with new glasses. own: with a computer of its own, for a build that is never done. */
async function wearer(own) {
  const g = own ? await together() : first ? await first.anew() : (first = await together()); own?.after(() => g.close());
  const holds = () => [(g.tools.list?.items ?? []).map((i) => i.text), g.tools.timers.map((x) => x.label || x.seconds)];
  return { ...g, holds, async says(...all) { let r; for (const text of all) r = await g.say(text); return r; } };
}

test('after a change to an app it is that change, and an older list stays: English and Chinese', async () => {
  for (const [said, back, milk] of [
    [[MAKE, 'add milk to my shopping list', 'open push-ups', 'make the goal 30'], 'undo that', 'milk'],
    [[MAKE_ZH, '把牛奶加到购物清单', '打开俯卧撑', '目标改成30'], '撤销', '牛奶'],
    [[MAKE_ZH, '把牛奶加到购物清单', '打开俯卧撑', '目标改成30'], '撤回刚才的', '牛奶'],
  ]) {
    const w = await wearer(); await w.says(...said); assert.match(w.screen(), /30/);
    await w.says(back); assert.match(w.screen(), /of 20|目标20/, back); assert.deepEqual(w.holds(), [[milk], []], back);
    await w.says(back); assert.match(w.screen(), /of 20|目标20/); assert.deepEqual(w.holds(), [[milk], []], 'said twice');
  }
});

test('"I don\'t like it" and the tap on "Put it back as it was" put the app back, and the timer runs on', async () => {
  const w = await wearer(); await w.says(MAKE, 'set a rice timer for ten minutes', 'open push-ups', 'make the goal 80', "I don't like it");
  await w.tap(); assert.equal(w.asked.at(-1), 'undo that', 'what the tap says'); await w.says('undo that');
  assert.match(w.screen(), /of 20/); assert.deepEqual(w.holds(), [[], ['rice']]);
});

test('over a card that waits it closes that card; while an app is being built, and after one was only opened, nothing is taken back and it is said', async (t) => {
  for (const [offer, undo, says] of [['make me a push-up counter with a goal of 20', 'undo that', /nothing was sent/], ['给我做一个俯卧撑计数器，目标20', '撤销', /什么都没有发送/]]) {
    const w = await wearer(), zh = /[一-龥]/.test(offer); await w.says(zh ? '五分钟计时' : 'set a timer for five minutes', offer); assert.match(w.screen(), /Build this as an app|要做成应用吗/);
    const r = await w.says(undo); assert.match(r.reply, says); assert.equal(w.holds()[1].length, 1); await w.says(zh ? '好' : 'yes'); assert.equal(w.builds(), 0, 'the card is closed: a yes finds nothing');
  }
  const b = await wearer(t); b.answers.push(new Promise(() => {})); await b.says('set a tea timer for ten minutes', 'build me an app that shows a wave');
  assert.match((await b.says('undo that')).reply, /^Not taken back\..*stop building the app/); assert.deepEqual(b.holds(), [[], ['tea']]);
  const o = await wearer(); await o.says(MAKE, 'make the goal 30', 'add milk to my shopping list', 'open push-ups');
  assert.match((await o.says('undo that')).reply, /changed nothing.*undo the change to Push-Ups/); assert.deepEqual(o.holds(), [['milk'], []]);
  await o.says('make the goal 30'); await o.says('undo that'); assert.deepEqual(o.holds(), [['milk'], []]); assert.match((await o.says('open push-ups')).screen, /of 30/, 'it was 30 already: that sentence changed nothing');
});

test('a change by the model: undone once it is there, also after a tap on its card; one that failed takes nothing older', async () => {
  const w = await wearer(); await w.says(MAKE, 'add milk to my shopping list', 'open push-ups', 'make the goal 30');
  w.answers.push(reply('Push-Ups', 'bigger digits')); await w.says('make the numbers bigger'); assert.ok(await w.shows(/is changed|is ready/), w.screen()); await w.pass(1); await w.tap(); assert.match(w.screen(), /bigger digits/);   // a tap in the first 0.6 s was meant for the screen before
  await w.says('undo that'); assert.match((await w.says('open push-ups')).screen, /of 30/); assert.deepEqual(w.holds(), [['milk'], []]);
  for (let i = 0; i < 4; i++) w.answers.push('I cannot.');
  await w.says('make the numbers bigger'); assert.ok(await w.shows(/could not be changed/), w.screen());
  assert.match((await w.says('undo that')).reply, /changed nothing|Nothing was changed/); assert.match((await w.says('open push-ups')).screen, /of 30/); assert.deepEqual(w.holds(), [['milk'], []]);
});

test('the opposite: what a list or a timer did last is still its own, also with an app changed before', async () => {
  const w = await wearer(); await w.says(MAKE, 'make the goal 30', 'add milk to my shopping list', 'add eggs to my shopping list');
  await w.says('undo that'); assert.deepEqual(w.holds(), [['milk'], []]); await w.says('undo that'); assert.deepEqual(w.holds(), [['milk'], []]);
  await w.says('set a rice timer for ten minutes', 'undo that'); assert.deepEqual(w.holds(), [['milk'], []]);
  assert.match((await w.says('open push-ups')).screen, /of 30/);
  // a timer stopped by a touch after the app was changed: that is the last thing done
  await w.says('set a tea timer for ten minutes', 'open push-ups', 'make the goal 40', 'pause the tea timer', 'undo that'); assert.equal(w.tools.timers[0].paused ?? false, false); assert.match((await w.says('open push-ups')).screen, /of 40/);
});

test('after one sentence with two orders it takes back what that sentence did, with a list changed before', async () => {
  for (const [before, two, undo] of [
    ['put milk on my shopping list', 'add two beans to bean jar and set a timer for ten minutes', 'undo that'],
    ['put milk on my shopping list', 'set a timer for ten minutes and add eggs to my list', 'undo that'],
    ['put milk on my shopping list', 'I just watered the plants and set a timer for ten minutes', 'undo that'],
    ['把牛奶加到购物清单', '十分钟计时，再把鸡蛋加到清单', '撤销'],
  ]) {
    const w = await wearer(); await w.says(before); const [had] = w.holds(); await w.says(two); assert.equal(w.holds()[1].length, 1, two);
    await w.says(undo); assert.deepEqual(w.holds(), [had, []], two); await w.says(undo); assert.deepEqual(w.holds(), [had, []], `${two}: said twice`);
  }
});

test('a sentence that names what it takes back is about that, and not about the last thing done', () => {
  for (const t of ['撤销', '撤回刚才的', '撤销刚才的修改', '撤銷剛才的', '撤销上一步', '撤回吧。', 'undo that', 'put it back', 'take that back please']) assert.ok(wantsBack(t), t);
  for (const t of ['撤销三点的提醒', '撤销计时器', '撤回发给小王的消息', '撤銷三點的提醒', '撤销牛奶', 'undo the reminder', 'put the milk back', 'cancel the reminder']) assert.ok(!wantsBack(t), t);
});

test('after an app was deleted, or captions or help were opened, nothing older of a list or a timer is taken for it', async () => {
  for (const [first, back] of [[MAKE, 'undo that'], [MAKE, 'undo'], [MAKE, 'that was a mistake'], [MAKE_ZH, '撤销']]) for (const tap of [true, false]) {
    const w = await wearer(), zh = /[一-龥]/.test(first); await w.says(zh ? '把牛奶加到购物清单' : 'add milk to my shopping list', zh ? '十分钟泡茶计时' : 'set a tea timer for ten minutes', first, zh ? '删除俯卧撑' : 'delete push-ups'); const had = w.holds(); assert.equal(had[0].length + had[1].length, 2);
    if (tap) await w.tap();
    const r = await w.says(back); assert.deepEqual(w.holds(), had, `${back}, ${tap ? 'tapped' : 'not tapped'}: ${r.reply}`);
  }
  for (const other of ['what can you do', 'show my apps', 'start captions', 'start the interpreter', 'help me decide between tea and coffee', 'show my day']) {
    const w = await wearer(); await w.says('add milk to my shopping list', other); const r = await w.says('undo that'); assert.deepEqual(w.holds()[0], ['milk'], `${other}: ${r.reply}`);
  }
});

test('"that was a mistake", "I didn\'t mean that": about the last thing done, and never an older list', async () => {
  const q = await wearer(); assert.equal((await q.says('what is the capital of peru', 'that was wrong')).reply, 'An ordinary answer.', 'about the answer: it goes to the AI');
  for (const said of ['that was a mistake', "I didn't mean that", 'that was wrong']) {
    const w = await wearer(); await w.says('add milk to my shopping list', MAKE, 'make the goal 30', said); assert.deepEqual(w.holds()[0], ['milk'], said);
    await w.says('what is the capital of peru', said); assert.deepEqual(w.holds()[0], ['milk'], `${said}, after a question`);
    await w.says('add eggs to my shopping list', said); assert.deepEqual(w.holds()[0], ['milk'], `${said}: the line that was just added goes`);
  }
});

test('the opposite: a list that was emptied and a timer that was stopped still come back after help or another screen', async () => {
  const w = await wearer(); await w.says('add milk to my shopping list', 'clear my list'); if (w.holds()[0].length) await w.tap(); assert.deepEqual(w.holds()[0], []);
  await w.says('what can you do', 'undo that'); assert.deepEqual(w.holds()[0], ['milk']);
  const v = await wearer(); await v.says('set a tea timer for ten minutes', 'cancel the tea timer'); assert.deepEqual(v.holds()[1], []);
  await v.says('show my apps', 'undo that'); assert.deepEqual(v.holds()[1], ['tea']);
});
