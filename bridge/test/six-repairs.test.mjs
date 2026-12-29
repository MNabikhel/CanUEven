// Six repairs, each said on the phone and typed into the computer's chat.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { shared } from './fixtures/watch.mjs';
import { makeTools } from '../glasses/index.js';
import { FEATURES, featureFor } from '../features/index.mjs';
import { reminderRequest } from '../features/reminders.mjs';
import { timerRequest, withColon } from '../features/timers.mjs';

const kinds = [(await import('../glasses/timer.js')).default, (await import('../glasses/list.js')).default];
const theBridge = shared({ answer: 'MODEL' });                          // one for all of these checks; the timers and lists are on the phone
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'six-repairs-'));
after(() => fs.rmSync(folder, { recursive: true, force: true }));
const WAYS = ['ask', 'chat'];

// lines: what is on the list on the display; timers: the names of those that run
async function say(text, { lines = null, timers = null, way = 'ask' } = {}) {
  const zh = /[\u3400-\u9fff]/u.test(text);
  const about = lines ? { kind: 'list', title: zh ? '清单' : 'List', at: 0, items: lines.map((t) => ({ text: t, done: false })) }
    : timers ? { kind: 'timer', timers: timers.map((label) => ({ seconds: 600, label, left: 500, paused: false })) } : null;
  const ctx = { text, zh, lang: zh ? 'zh' : 'en', cfg: { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', builder: {} }, script: async (t) => t, encrypted: true, here: true, tools: true, typed: way === 'chat',
    about, has: about ? [about.kind] : [], timers: timers ? about.timers : [], mark: '', zone: 'UTC', folder, appsFolder: path.join(folder, 'apps'), talk: () => [], keepInTalk() {}, stay() {}, features: FEATURES, apps: () => 0, maker: { names: () => [], answering: () => false, passed() {}, jobs: () => [], current: () => ({}) }, write: async () => 'NONE', last: null };
  ctx.later = (extra) => ({ ...ctx, ...extra });
  const hit = await featureFor(text, ctx);
  return hit ? hit.feature.run(hit.asked, ctx) : null;
}

test('"remind me to call mum at 1530" is for half past three, and a number of the thing stays', async () => {
  for (const [s, want] of [['remind me to call mum at 1530', 'remind me to call mum at 15:30'], ['remind me to call mum at 0930.', 'remind me to call mum at 09:30.'], ['remind me to call at 1530 please', 'remind me to call at 15:30 please'],
    ['remind me tomorrow to ring the vet at 1700', 'remind me tomorrow to ring the vet at 17:00'], ['remind me to lock the shed at 2245 tonight', 'remind me to lock the shed at 22:45 tonight']]) assert.equal(withColon(s), want, s);
  for (const s of ['remind me to set the oven to 200', 'remind me to set the oven at 2000', 'remind me to read page 930', 'remind me to call 1530', 'remind me to run the microwave at 1000', 'remind me to sell the shares at 1500', 'remind me to read about the fire at 1666',
    'remind me to read about the flood at 1953', 'remind me to call Sam at 930', 'remind me to call the flat at 1200', 'remind me to leave at 1530 sharp at 5 pm', 'remind me to knock at 2400', 'remind me to meet Jo at 1530 Baker Street']) assert.equal(withColon(s), s, s);
  assert.deepEqual(timerRequest('remind me to call mum at 1530'), { kind: 'timer', do: 'clock', h: 15, m: 30, half: 'exact', day: '', label: 'call mum' });
  assert.deepEqual(reminderRequest('remind me to call mum at 1530 tomorrow').time, { h: 15, m: 30, half: 'exact' });
  for (const way of WAYS) assert.equal((await say('remind me to call mum at 1530', { way }))?.reply.startsWith('When?'), false, way);
});

test('"we are out of milk, add bread" adds both to the list', async () => {
  for (const way of WAYS) {
    for (const s of ['we are out of milk, add bread', "we're out of milk and add bread", 'we are out of milk, please get some bread too']) {
      const got = await say(s, { lines: ['eggs'], way });
      assert.deepEqual(got?.tool, { kind: 'list', do: 'change', add: ['milk', 'bread'] }, `${way} ${s}`);
    }
    for (const s of ['we are out of milk, call a plumber', 'we are out of milk, sadly', 'we are out of milk, clear the list', 'we are out of milk, add it up', 'we are out of milk, get the car', 'we are out of milk, add bread and call a plumber', 'we are out of milk, do not add bread']) {
      assert.equal((await say(s, { lines: ['eggs'], way }))?.tool, undefined, `${way} ${s}`);
    }
  }
});

test('帮我加一个任务预算30分钟 is left to the AI, and a clear thing to do still goes on the list', async () => {
  for (const way of WAYS) {
    for (const s of ['帮我加一个任务预算30分钟', '幫我加一個任務預算30分鐘', '加一个任务时长两小时', '新建一个任务优先级高', '加一个任务，预计半小时', '添加一个任务预算']) assert.equal((await say(s, { way }))?.tool, undefined, `${way} ${s}`);
    for (const [s, task] of [['加一个任务给老板回邮件', '给老板回邮件'], ['帮我加一个任务做预算', '做预算'], ['加一个任务预算会议纪要发给老板', '预算会议纪要发给老板'], ['加一个任务时间表发给老板', '时间表发给老板'], ['加一个任务跑步30分钟', '跑步30分钟']]) {
      assert.deepEqual((await say(s, { way }))?.tool?.items, [task], `${way} ${s}`);
    }
  }
});

/** The bridge and a page whose clock is turned by hand. 'WAIT 4' lets four minutes pass, 'TAP' is a tap on the glasses. */
async function phone() {
  const w = await theBridge();
  return () => {
    let time = Date.now();
    const tools = makeTools({ draw() {}, kinds, now: () => time, post: async () => ({}) });
    return { tools, async say(text) {
      const wait = text.match(/^WAIT (\d+)$/);
      time += wait ? wait[1] * 60000 : 1000;
      if (wait) { tools.tick(); tools.tick(); return null; }
      if (text === 'TAP') { tools.tap(); return null; }
      tools.away();
      const got = await w.ask(text, { query: 'zone=UTC', headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } });
      if (got.tool) tools.take(got.tool);
      got.about = tools.about;
      return got;
    } };
  };
}
const last = async (page, said) => { const a = page(); let got; for (const s of said) got = (await a.say(s)) ?? got; return { got, a }; };

test('a list cleared by its yes-question can be brought back for ten minutes, and its words go along for three only', async () => {
  const page = await phone();
  for (const [clear, yes, undo] of [['clear the list', 'TAP', 'undo'], ['clear the list', 'yes', 'undo'], ['清空清单', 'TAP', '撤销']]) {
    for (const wait of [1, 4, 9]) {
      const { got, a } = await last(page, ['add milk and eggs to my list', clear, yes, `WAIT ${wait}`, undo]);
      assert.deepEqual([got.tool?.kind, got.tool?.do], ['list', 'undo'], `${clear} ${yes} ${wait}: ${got.reply}`);
      if (got.tool.ask) await a.say('TAP');
      a.tools.away();
      assert.equal(a.tools.about.items.length, 2, `${clear} ${yes} ${wait}`);
    }
  }
  const { a } = await last(page, ['add milk and eggs to my list', 'clear the list', 'TAP', 'WAIT 4']);
  a.tools.away();
  assert.deepEqual([a.tools.about.last.did, a.tools.about.last.label], ['off', '']);
  const { got } = await last(page, ['add milk and eggs to my list', 'clear the list', 'TAP', 'WAIT 11', 'undo']);
  assert.equal(got.tool, undefined, got.reply);
});

test('"undo" after a snooze says what happens now, and the timer runs on', async () => {
  const page = await phone();
  for (const [undo, reply] of [['undo', /snooze cannot be taken back.*say: stop the timer/i], ['take that back', /snooze cannot be taken back/i], ['撤销', /小睡.*停止计时器/]]) {
    const { got, a } = await last(page, ['set a timer for 10 minutes', 'WAIT 11', 'snooze', undo]);
    assert.match(got.reply, reply, undo);
    assert.equal(got.tool, undefined, undo);
    assert.equal(a.tools.timers.length, 1, undo);
  }
});

test('one thing, one app, one point and one word are not said in the plural', async () => {
  for (const [items, want] of [[['milk'], 'Delete List? 1 thing.'], [['milk', 'eggs'], 'Delete List? 2 things.']]) {
    const drawn = [], tools = makeTools({ draw: (x) => drawn.push(x), kinds, post: async () => ({}) });
    tools.take({ kind: 'list', do: 'add', items, lang: 'en' });
    tools.take({ kind: 'list', do: 'change', clear: true, ask: true, lang: 'en' });
    assert.equal(String(drawn.at(-1)).split('\n')[0], want);
  }
  // the folder of apps and the start of a talk need a whole page to be opened: their words are looked up in the file
  for (const [file, words] of [['app.js', ["oneApp: '1 app'", 't.oneApp']], ['stage.js', ["onePoint: '1 point'", "oneWord: '1 word'", 'w.onePoint', 'w.oneWord']]]) {
    const source = fs.readFileSync(new URL(`../glasses/${file}`, import.meta.url), 'utf8');
    for (const each of words) assert.ok(source.includes(each), `${file}: ${each}`);
  }
});

test('"cancel the potato timer" stops "potato salad" only when it is the one timer; otherwise it asks', async () => {
  const page = await phone();
  const set = (name, n) => `set a timer for ${n} minutes for ${name}`;
  const run = async (names, said) => { const { got, a } = await last(page, [...names.map((n, i) => set(n, 10 + i)), said]); return { got, left: a.tools.timers.map((x) => x.label).sort(), a }; };
  for (const said of ['cancel the potato timer', 'stop the potato timer', 'turn off the potato timer please']) assert.deepEqual((await run(['potato salad'], said)).left, [], said);
  for (const [names, said] of [[['rice', 'potato salad'], 'cancel the potato timer'], [['rice', 'potato salad'], 'stop the potato timer'], [['sweet potato'], 'cancel the potato timer'], [['boiled eggs'], 'cancel the egg timer'], [['rice', 'boiled eggs'], 'stop the egg timer please']]) {
    const { got, left, a } = await run(names, said);
    assert.deepEqual(left, [...names].sort(), `${said} with ${names}`);
    assert.doesNotMatch(got.reply, /: stopped/i, said);
    a.tools.tap();
    assert.equal(a.tools.timers.length, names.length - 1, `a tap stops the one asked about: ${said} with ${names}`);
  }
  assert.deepEqual((await run(['steak'], 'cancel the tea timer')).left, ['steak']);
  for (const [names, said] of [[['rice', 'potato salad'], 'cancel the potato salad timer'], [['rice', 'eggs'], 'cancel the egg timer'], [['rice', 'potatoes'], 'cancel the potato timer']]) assert.deepEqual((await run(names, said)).left, ['rice'], said);
});
