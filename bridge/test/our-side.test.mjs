// Our side of an order: what the rules make of a sentence, and what they accept of a model's plain form of it. A right
// reading must not be thrown out, and nothing may be offered with a time, a number or a thing that was not said.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { watched, shared, cloud, fakeModel } from './fixtures/watch.mjs';

// a time zone in which it is now about ten in the morning, so that "at 2" and "at 3pm" are later today
let k = new Date().getUTCHours() - 10; if (k > 12) k -= 24;
const TZ = k === 0 ? 'UTC' : `Etc/GMT${k > 0 ? '+' : ''}${k}`;

const one = (label, more = {}) => ({ label, seconds: 2400, left: 2000, ...more });
const reminder = (label, clock) => one(label, { at: true, remind: true, clock });
const page = (timers = []) => ({ headers: { 'x-tools': Buffer.from(JSON.stringify({ has: ['timer', 'list'], timers, ...(timers.length ? { about: { kind: 'timer', timers } } : {}) })).toString('base64') } });
const NOT_DONE = /^(?:I did not do that\.|这件事我没有做。|這件事我沒有做。)/u;

const NOTES = (dir) => { mkdirSync(join(dir, 'kept'), { recursive: true }); writeFileSync(join(dir, 'kept', 'remembered.json'), JSON.stringify({ on: true, items: [] })); };
let line = '';                                                           // what the model writes next
const HOW = { answer: () => line, before: NOTES, env: { TZ } }, theBridge = shared(HOW);
const may = (w, id, on) => w.post('pc/assistant-may', { id, on }, { from: 'computer', headers: { Origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' } });
const sends = (w) => Object.assign(w, { send: async (text, wrote = '', timers = []) => { line = wrote; return (await w.post('ask-text', { text }, page(timers))).json; } });
/** The one bridge of these checks, with the timers on; with settings of its own, one of its own. */
async function bridge(t, env) {
  if (env) return sends(await watched(t, { ...HOW, env: { TZ, ...env } }));
  const w = await theBridge();
  assert.equal((await may(w, 'own:timers', true)).status, 200);
  return sends(w);
}
/** Each row: [sentence, what the model writes, the timers, what the tap on the offer does]. */
async function offered(t, rows) {
  const w = await bridge(t);
  for (const [text, wrote, timers, deed] of rows) {
    const before = w.model.asked.length, say = wrote.replace(/^\[order\] /, '');
    const got = await w.send(text, wrote, timers);
    assert.equal(w.model.asked.length, before + 1, `one request: ${text}`);
    assert.match(got.reply, NOT_DONE, `${text}: ${got.reply}`);
    const offers = got.tool?.offers?.map((o) => o.say) ?? [];
    assert.equal(offers.length, 1, `${text} <- ${wrote}: ${got.reply}`);
    const tool = (await w.send(offers[0], '', timers)).tool;
    for (const [key, value] of Object.entries(deed)) assert.deepEqual(tool?.[key], value, `${say}: ${key} of ${JSON.stringify(tool)}`);
  }
}
/** Each row: [sentence, what the model writes, the timers]: nothing is offered and nothing is done. */
async function refused(t, rows) {
  const w = await bridge(t);
  for (const [text, wrote, timers] of rows) {
    const got = await w.send(text, wrote, timers);
    assert.ok(!got.tool || (got.tool.kind === 'meant' && !got.tool.offers?.some((o) => wrote.includes(o.say))), `${text} <- ${wrote}: ${JSON.stringify(got.tool)}`);
  }
}

/** Each row: [sentence, what the model writes]: a note is offered, with the words as they were said. */
async function noted(t, rows) {
  const w = await bridge(t);
  for (const [text, wrote] of rows) {
    const got = await w.send(text, wrote);
    assert.equal(got.tool?.kind, 'kept', `${text} <- ${wrote}: ${got.reply}`);
    assert.ok(text.startsWith(got.tool.text.replace(/[。！]$/u, '')), `${text}: ${got.tool.text}`);
    assert.doesNotMatch(got.reply, /我会|我记下了|\[/u);
  }
}

const LAUNDRY = [one('laundry')], MUM = [reminder('给妈妈打电话', '20:00')];
test('a right reading is offered: "-ish", "quit timing it", a light verb, 撤了, words that stand apart', async (t) => {
  await offered(t, [
    ['the porridge wants eight-ish minutes, give me a shout for me', '[order] set a timer for 8 minutes for porridge', [], { kind: 'timer', do: 'start', seconds: 480 }],
    ['the washing is hung up, you can quit timing the laundry', '[order] cancel the laundry timer', LAUNDRY, { do: 'stop', name: 'laundry' }],
    ['the yeast goes in the bowl at 2, buzz me then', '[order] remind me at 2 pm to put the yeast in the bowl', [], { kind: 'timer', label: 'put the yeast in the bowl' }],
    ['妈妈已经回电话了，那个提醒撤了吧', '[order] 取消妈妈的提醒', MUM, { do: 'stop', name: '妈妈' }],
    ['周末得把窗帘拆一拆，给我记成一件要做的事', '[order] 把周末拆窗帘加到待办清单', [], { kind: 'list', do: 'add', items: ['周末拆窗帘'] }],
    ['地毯要吸一吸，帮我算成一件要做的事', '[order] 把吸地毯加到待办清单', [], { kind: 'list', do: 'add', items: ['吸地毯'] }],
  ]);
});

test('and still nothing with a time, a number, a thing or a deletion that was not said', async (t) => {
  await refused(t, [
    ['the porridge wants eight-ish minutes, give me a shout for me', '[order] set a timer for 10 minutes for porridge'],
    ['the porridge wants a few-ish minutes, give me a shout for me', '[order] set a timer for 5 minutes for porridge'],
    ["don't quit timing the laundry, I need it", '[order] cancel the laundry timer', LAUNDRY],
    ["please don't cancel the laundry timer for me", '[order] cancel the laundry timer', LAUNDRY],
    ['the yeast goes in the bowl at 2, buzz me then', '[order] remind me at 3 to put the yeast in the bowl'],
    ['the yeast goes in the bowl at 2, buzz me then', '[order] remind me at 2 to put the salt in the bowl'],
    ['the yeast goes in the bowl at 2, buzz me then', '[order] remind me at 2 to throw the yeast away'],
    ['先别撤那个提醒，妈妈还没回电话', '[order] 取消妈妈的提醒', MUM],
    ['不要把妈妈的提醒删了，帮我留着', '[order] 取消妈妈的提醒', MUM],
    ['周末得把窗帘拆一拆，给我记成一件要做的事', '[order] 把周末洗窗帘加到待办清单'],
    ['周末得把窗帘拆一拆，给我记成一件要做的事', '[order] 把周末拆地毯加到待办清单'],
    ['周末得把窗帘拆一拆，给我记成一件要做的事', '[order] 把明天拆窗帘加到待办清单'],
    ['周末得把窗帘拆一拆，给我记成一件要做的事', '[order] 把拆窗帘加到待办清单'],          // the day would be lost
    ['我朋友在洗车，帮我算成一件要做的事', '[order] 把洗朋友加到待办清单'],
  ]);
});

const POTS = [one('soup'), one('rice', { seconds: 1200 })], POTS_ZH = [one('汤'), one('米饭', { seconds: 1200 })];
test('a timer pointed at in one part of a sentence is the one the order in the other part means', async (t) => {
  const w = await bridge(t);
  for (const [text, timers, what, name] of [
    ['whatever is counting down for the soup, hold it a moment', POTS, 'pause', 'soup'],
    ['the one for the rice, pause it there', POTS, 'pause', 'rice'],
    ['that clock on the rice, hold it for a sec', POTS, 'pause', 'rice'],
    ['the soup one, freeze it', POTS, 'pause', 'soup'],
    ['汤那个计时，先停一下', POTS_ZH, 'pause', '汤'],
    ['米饭那个计时，先暂停一下', POTS_ZH, 'pause', '米饭'],
  ]) {
    const got = await w.send(text, '', timers);
    assert.deepEqual([got.tool?.do, got.tool?.name], [what, name], `${text}: ${got.reply}`);
  }
  // no one timer is pointed at: none is picked
  for (const [text, timers] of [
    ['the soup smells great, hold on a sec', POTS],
    ['the one for the soup and the one for the rice, hold them', POTS],
    ['not the one for the soup, hold it', POTS],
    ['whatever is counting down, hold it', POTS],
    ['whatever is counting down for the bread, hold it', POTS],
    ['汤好香啊，等一下', POTS_ZH],
    ['不是汤那个计时，先停一下', POTS_ZH],
  ]) {
    const got = await w.send(text, '', timers);
    assert.ok(!got.tool?.name, `${text}: ${JSON.stringify(got.tool)}`);
  }
});

const KEEPS = /记下|記下/u;
test('a time, something to be done and 帮我记着 ask for a reminder, not for a note', async (t) => {
  await offered(t, [
    ['下午三点该给花浇水了，帮我记着', '[order] 下午三点提醒我给花浇水', [], { kind: 'timer', label: '给花浇水' }],
    ['中午十二点半该给鱼缸换水了，你帮我记着', '[order] 中午十二点半提醒我给鱼缸换水', [], { kind: 'timer', label: '给鱼缸换水' }],
  ]);
  // no line that may be offered: the note is, as for any other words that are to be kept in mind, and never what the model said
  await noted(t, [
    ['下午三点该给花浇水了，帮我记着', '好的，我会记住的。'],
    ['下午三点该给花浇水了，帮我记着', '[question] 好的，我会记住的。'],
    ['下午三点该给花浇水了，帮我记着', '[order] none'],
    ['下午三点该给花浇水了，帮我记着', ''],
    ['下午三点要开会，记着', '[order] 好的，我记下了。'],
    ['8点要吃药，帮我记着', '[order] 我会提醒你的'],
    ['三点我得去接孩子，记着', '[question] 好的。'],
    ['下午三点该给花浇水了，帮我记着', '[order] 下午四点提醒我给花浇水'],
    ['下午三点该给花浇水了，帮我记着', '[order] 下午三点提醒我给草浇水'],
    ['中午十二点半该给鱼缸换水了，你帮我记着', '[order] 晚上十二点半提醒我给鱼缸换水'],
  ]);
});

test('"two points", "a bit later" and "the fifth point" are no time of day: a note at once, and no model is asked', async (t) => {
  const w = await bridge(t);
  for (const text of ['有两点要跟老板说，帮我记着', '有一点要注意，帮我记着', '合同第五点要改，帮我记着', '晚一点要给老张回电话，帮我记着', '两点要注意，帮我记着', '有兩點要跟老闆說，幫我記著', '差一点要迟到，帮我记着']) {
    const before = w.model.asked.length, got = await w.send(text, '[order] 下午两点提醒我跟老板说');
    assert.equal(got.tool?.kind, 'kept', `${text}: ${got.reply}`);
    assert.equal(w.model.asked.length, before, text);
  }
});

test('with the model not running, or on another computer, what is to be kept in mind is a note', async (t) => {
  const texts = ['下午三点要开会，记着', '8点要吃药，帮我记着', '三点我得去接孩子，记着'];
  const gone = await bridge(t, {}); gone.model.close();
  for (const text of texts) { const got = await gone.send(text); assert.equal(got.tool?.kind, 'kept', `${text}: ${got.reply}`); }
  if (process.platform === 'win32') return;                                // no address there stands for another computer
  const other = await fakeModel('[order] 下午三点提醒我开会'); t.after(() => other.close());
  const far = await bridge(t, { LLM_URL: other.url.replace('127.0.0.1', '0.0.0.0'), ALLOW_REMOTE: '1' });
  for (const text of texts) { const got = await far.send(text); assert.equal(got.tool?.kind, 'kept', `${text}: ${got.reply}`); }
  assert.equal(other.asked.length, 0);
});

test('what only asks to be kept is still kept, and with a cloud service or the timers off it is not sent', async (t) => {
  const w = await bridge(t);
  for (const text of ['中午吃的那家面馆真好，帮我记着', '门禁密码是三五七九，帮我记着', '超市下午三点关门，帮我记着', '下午三点要给花浇水，帮我记下来']) {
    const before = w.model.asked.length, got = await w.send(text);
    assert.equal(got.tool?.kind, 'kept', `${text}: ${got.reply}`);
    assert.match(got.reply, KEEPS, text);
    assert.equal(w.model.asked.length, before, text);
  }
  const sentence = '下午三点该给花浇水了，帮我记着';
  assert.equal((await may(w, 'own:timers', false)).status, 200);
  assert.equal((await w.send(sentence)).tool?.kind, 'kept');
  const service = await fakeModel('[order] 下午三点提醒我给花浇水'); t.after(() => service.close());
  const c = await bridge(t, cloud(service));
  assert.equal((await c.send(sentence)).tool?.kind, 'kept');
  assert.equal(service.asked.length, 0);
});

const DENTIST = [reminder('ring the dentist', '14:00')], TWO = [reminder('ring the dentist', '14:00'), reminder('pay the dentist', '17:00')];
const YA = [reminder('给牙医打电话', '14:00')];
test('two more plain forms: a reminder moved to another time, and one line of a list for another', async (t) => {
  await offered(t, [
    ["the dentist can't see me till half four, push that one back", '[order] move the dentist reminder to 4:30', DENTIST, { do: 'move', label: 'ring the dentist', clock: 990 }],
    ['the dentist is running late, shift that one from 2 to 5 pm for me', '[order] move the dentist reminder to 5 pm', DENTIST, { do: 'move', label: 'ring the dentist', clock: 1020 }],
    ['牙医下午四点半才有空，那事儿往后挪一挪', '[order] 把牙医的提醒改到下午四点半', YA, { do: 'move', clock: 990 }],
    ['牙醫下午四點半才有空，那件事往後挪一挪', '[order] 把牙醫的提醒改到下午四點半', [reminder('給牙醫打電話', '14:00')], { do: 'move', clock: 990 }],
    ['make it oat milk rather than plain milk', '[order] replace milk with oat milk on my shopping list', [], { kind: 'list', do: 'change', swap: [{ from: 'milk', to: 'oat milk' }] }],
    ['make it brown rice rather than any old rice', '[order] replace rice with brown rice on my shopping list', [], { kind: 'list', do: 'change', swap: [{ from: 'rice', to: 'brown rice' }] }],
    ['actually swap the butter for some olive spread for me', '[order] replace butter with olive spread on my shopping list', [], { kind: 'list', do: 'change', swap: [{ from: 'butter', to: 'olive spread' }] }],
    ['酱油那一项，还是换成生抽吧', '[order] 把购物清单里的酱油换成生抽', [], { kind: 'list', do: 'change', swap: [{ from: '酱油', to: '生抽' }] }],
    ['醬油那一項，還是換成生抽吧', '[order] 把購物清單裡的醬油換成生抽', [], { kind: 'list', do: 'change' }],
  ]);
});

test('no move and no swap with a time, a name or a thing that was not said, or the wrong way round', async (t) => {
  const till = "the dentist can't see me till half four, push that one back";
  await refused(t, [
    [till, '[order] move the dentist reminder to 5:30', DENTIST],
    [till, '[order] move the vet reminder to 4:30', DENTIST],
    [till, '[order] move the dentist reminder to 4:30', TWO],                    // which of two is not guessed
    [till, '[order] move the dentist reminder to tomorrow at 4:30', DENTIST],
    [till, '[order] cancel the dentist reminder', DENTIST],
    ["don't move that one, the dentist can't see me till half four", '[order] move the dentist reminder to 4:30', DENTIST],
    ['the dentist is not free till half four, what a shame', '[order] move the dentist reminder to 4:30', DENTIST],
    ['牙医下午四点半才有空，那事儿往后挪一挪', '[order] 把牙医的提醒改到下午五点半', YA],
    ['牙医下午四点半才有空，先别挪', '[order] 把牙医的提醒改到下午四点半', YA],
    ['make it oat milk rather than plain milk', '[order] replace oat milk with milk on my shopping list'],
    ['make it oat milk rather than plain milk', '[order] replace milk with soy milk on my shopping list'],
    ['make it oat milk rather than plain milk', '[order] replace bread with oat milk on my shopping list'],
    ['make it oat milk rather than plain milk', '[order] replace milk with oat milk on my to-do list'],
    ['make it oat milk for me please', '[order] replace milk with oat milk on my shopping list'],
    ['I had oat milk instead of plain milk yesterday', '[order] replace milk with oat milk on my shopping list'],
    ['酱油那一项，还是换成生抽吧', '[order] 把购物清单里的生抽换成酱油'],
    ['酱油那一项，还是换成生抽吧', '[order] 把购物清单里的酱油换成老抽'],
  ]);
});

test('off means off: no move is offered with the timers off', async (t) => {
  const w = await bridge(t);
  assert.equal((await may(w, 'own:timers', false)).status, 200);
  const text = "the dentist can't see me till half four, push that one back", got = await w.send(text, '[order] move the dentist reminder to 4:30', DENTIST);
  assert.doesNotMatch(w.model.asked.at(-1).messages.at(-1).content, /\[order\]|reminder/, 'no forms for what is switched off');
  assert.ok(!got.tool?.offers?.length, JSON.stringify(got.tool));
});

test('暫停米飯計時器, in traditional characters, pauses it and does not stop it', async (t) => {
  const w = await bridge(t), timers = [one('米饭'), one('雞蛋')];
  for (const [said, what] of [['暫停米飯計時器', 'pause'], ['暫停雞蛋計時器', 'pause'], ['繼續米飯計時器', 'resume'], ['停止米飯計時器', 'stop'], ['刪除雞蛋計時器', 'stop']]) {
    const got = await w.send(said, '', timers);
    assert.equal(got.tool?.do, what, `${said}: ${JSON.stringify(got.tool)}`);
  }
});
