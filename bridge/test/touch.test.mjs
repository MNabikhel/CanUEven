// Help, "what do you hold?", "forget everything", the first steps and tips, and the steps on Home.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import touch, { touchRequest, helpItems, helpGroups, heldLines, report, furthest } from '../features/touch.mjs';
import { FEATURES, featureFor } from '../features/index.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import { sayingsFor } from '../glasses/sayings.js';
import { appRequest } from '../apps.mjs';
import { makeTools, makeFirst } from '../glasses/index.js';
import { LINES, LINE_WIDTH, widthOf } from '../glasses/text.js';
import { setupSteps } from '../panel/setup.js';
import { cleanEnv } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

test('help, what is held and forgetting are recognised as people say them, in English and Chinese', () => {
  for (const [want, said] of Object.entries({
    help: ['Help.', 'help', 'Help me!', 'What can you do?', 'What can you help me with?', '你能帮我做什么', 'what else can you do', 'Can you show me the help?', 'Okay, what can you do for me?', '帮助', '幫助。', '你能做什么？', '你會什麼', '请问你有什么功能'.slice(2)],
    guide: ['show me the first steps', 'Start the tour.', 'show the tutorial again', '再看一遍教程'],
    hold: ['What do you hold?', 'what do you know about me', 'Do you save my questions?', 'Are you recording?', 'Are you listening to me now?', 'What have you stored about me?', 'Is the microphone on?', 'Do you save my conversations?', '你在听吗', '你有没有录音', 'Where do my questions go?', '你保存了什么？', '你知道我什么', '你在录音吗？', '你在錄音嗎', '你在录音吗'],
    forget: ['Forget everything.', 'Please forget everything', 'delete everything', 'erase it all', 'Forget everything you know about me', 'Forget everything about me', 'Delete everything you have on me', 'Delete my data', 'Clear your memory', 'Forget all', 'forget everything I said', '忘了一切', '把一切都删了', '忘掉所有的事', '忘掉一切', '全部删除', '把所有东西都忘掉', '忘掉所有'],
    new: ['New conversation.', 'Start a new conversation', 'forget this conversation', 'Forget what we talked about.', 'clear the chat', 'start over', 'New topic', 'change the subject', '换个话题', '換個話題', '新话题', '新对话', '開始新的對話', '忘掉刚才说的话', '清除对话', '清空对话', '忘掉所有对话', '忘掉剛才說的話'],
    model: ['Which model is this?', 'what model are you using', '你是什么模型', '你用的是什么模型？'],
    leave: ['How do I close this app?', 'how do I leave CanUEven', '怎么退出'],
  })) for (const s of said) assert.equal(touchRequest(s, true)?.do, want, s);
});

test('what speech-to-text makes of "help" counts when it was spoken, not when it was typed', () => {
  assert.equal(touchRequest('Hell.', true, true)?.do, 'help'); assert.equal(touchRequest('hell', true, false), null); assert.equal(touchRequest('What the hell is that?', true, true), null);
  assert.equal(touchRequest('What do you fold?', true, true)?.do, 'hold'); assert.equal(touchRequest('Show me the first step.')?.do, 'guide');
});

test('an ordinary question that only sounds like one of these stays a question', () => {
  for (const said of ['Help me with my homework', 'how can I help my neighbour', 'what can you do with old bread', 'What can I say to a friend who is sad?', 'what can I do in Paris', 'who can see Venus tonight',
    'forget it', 'forget that', 'Forget everything you know about physics', 'how do I forget everything', 'never mind', 'delete everything on a hard drive', 'what do you know about Mexico', 'what do you remember about Rome',
    'do you save money with solar panels', 'start over the counter medicine', 'what is a new conversation starter', 'is this private property', 'are you listening to music', 'how does a fridge work', 'how do I use this drill', 'what does help mean', 'delete all', 'which model is this car', 'how do I leave a job',
    '你能做什么菜', '帮助别人有什么好处', '忘掉一个人要多久', '你知道我国的首都吗', '怎么用筷子', '新对话怎么写', '忘掉一切烦恼的方法是什么？', '忘记所有密码怎么办', '删除所有空行的快捷键是什么', '删除全部照片以后还能恢复吗', '清除所有缓存会怎么样', '忘记一切是哪首歌', '刪除所有重複行的公式是什麼', '你能帮我做什么菜', '', '  ', 'help '.repeat(40)]) assert.equal(touchRequest(said, false), null, said);
});

test('"how does this work" is a call for help at the start, and about the subject later', () => {
  for (const [said, want = 'help'] of [['How does this work?'], ['how do I use these glasses'], ['what can I do here'], ['怎么用？'], ['这个怎么用'], ['What should I say?'], ['What can I say?'], ['我能说什么'], ['Is this private?', 'hold'], ['Who can see this?', 'hold'], ['这是保密的吗', 'hold']]) {
    assert.equal(touchRequest(said, false)?.do, want, said);
    assert.equal(touchRequest(said, true), null, said);
  }
});

const cfg = (more = {}) => ({ provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', languages: ['en', 'zh'], chinese: 'simplified', sttMode: 'built-in', forgetAfterMs: 600000, workIq: null, logText: false, ...more });
const context = (text = 'help', { talk = [], apps = 0, ...more } = {}) => {
  const zh = /[\u3400-\u9fff]/.test(text), said = { forgot: 0 };
  return Object.assign(said, { text, zh, appsFolder: path.join(os.tmpdir(), 'canueven-no-apps-here'), cfg: cfg(more), features: FEATURES, talk: () => talk, apps: () => apps, model: async () => 'small-model', forget() { said.forgot++; talk = []; }, script: async (t) => t });
};
const CLOUD = { provider: { cloud: true, name: 'OpenAI' } };
const SETTINGS = [{}, CLOUD, { workIq: { via: 'program' } }, { languages: ['en'] }, { languages: ['zh'] }, { languages: [] }, { chinese: 'traditional' }];

test('help fits the settings: what it lists can be asked, and it says who answers', async () => {
  for (const more of SETTINGS) for (const text of ['help', '帮助']) {
    const ctx = context(text, more), items = helpItems(ctx);
    for (const i of items) assert.ok(i.say && i.about, JSON.stringify(i));
    assert.equal(new Set(items.map((i) => i.say)).size, items.length, 'nothing twice');
    // every example is either understood by a feature, asks for an app, or is a plain question for the model
    const plainOnes = [];
    for (const i of items.filter((x) => !x.lines)) if (!await featureFor(i.say, { ...ctx, text: i.say })) plainOnes.push(i.say);
    for (const s of plainOnes) assert.match(s, /[?？]$/, `"${s}" is offered as a command but nothing recognises it`);
  }
  assert.ok(appRequest('create a ping pong game') && appRequest('做一个乒乓球游戏'), 'the app example is recognised');
  const about = (more) => helpItems(context('help', more)).map((i) => i.about).join('\n');
  assert.match(about(), /model on your computer/); assert.match(about({ llmUrl: 'http://192.168.1.9:1234/v1' }), /own network/); assert.match(about(CLOUD), /OpenAI answers, over the internet/);
  assert.doesNotMatch(about(CLOUD), /model on your/);
  assert.match(about(), /Mandarin/); assert.doesNotMatch(about({ languages: ['en'] }), /Mandarin/);
  assert.doesNotMatch(about(), /Microsoft/); assert.match(about({ workIq: {} }), /Microsoft/);
  assert.equal((await touch.run({ do: 'help' }, context('help', { languages: ['zh'], chinese: 'traditional' }))).tool.lang, 'zh-Hant', 'only Mandarin is spoken: help is in Chinese');
});

test('every feature that has examples on the phone is in help too, and those switched off are in neither', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-help-'));
  try {
    await connectorsFor(folder).addExample();
    for (const on of [true, false]) for (const text of ['help', '帮助']) {
      fs.writeFileSync(path.join(folder, 'remembered.json'), JSON.stringify({ on, items: [] }));
      const more = { folder }, ctx = Object.assign(context(text), more), listed = new Set();
      for (const { say } of helpItems(ctx)) { const got = await featureFor(say.replace(/\.\.\.$|……$/, ' good morning'), { ...ctx, text: say }); if (got) listed.add(got.feature.name); }
      const off = FEATURES.filter((f) => f.ready && !f.ready(ctx)).map((f) => f.name), shown = new Set(sayingsFor({ off }).map((x) => x.by).filter((by) => by && by !== 'apps'));
      assert.equal(shown.has('kept'), on); assert.ok(off.includes('papers') && !shown.has('papers'), 'there are none');
      for (const by of shown) assert.ok(listed.has(by), `${by} in ${text}`);
      for (const by of off) assert.ok(!listed.has(by), `${by} in ${text}`);
    }
  } finally { fs.rmSync(folder, { recursive: true, force: true }); }
});

test('help is short enough to swipe through: the best first, nothing called "More", and only what is there', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-help-'));
  try {
    for (const text of ['help', '帮助']) {
      const ctx = Object.assign(context(text), { folder }), ids = () => helpGroups(ctx).map((g) => g.id);
      fs.writeFileSync(path.join(folder, 'remembered.json'), JSON.stringify({ on: true, items: [] }));
      assert.deepEqual(ids(), ['apps', 'mine', 'ask', 'time', 'learn', 'people', 'about']);
      for (const g of helpGroups(ctx)) assert.ok(g.items.length <= 8, `${g.id}: ${g.items.length}`);
      // nothing is connected: how to do it, and no question that can not be answered yet
      const mine = () => helpGroups(ctx)[1].items, has = () => mine().filter((i) => /calendar|to-do|我明天|待办/.test(i.say));
      assert.equal(has().length, 0); assert.match(JSON.stringify(helpGroups(ctx).at(-1)), text === '帮助' ? /“连接”/ : /Connectors/);
      fs.writeFileSync(path.join(folder, 'remembered.json'), JSON.stringify({ on: false, items: [] })); assert.ok(!ids().includes('mine'), 'nothing of their own yet: no such group');
      const c = connectorsFor(folder), id = await c.addExample();
      assert.equal(ids()[1], 'mine', 'then it comes right after the apps'); assert.doesNotMatch(JSON.stringify(helpGroups(ctx)), /Connectors|“连接”/);
      const asks = has(); assert.equal(asks.length, 2);
      for (const i of asks) assert.equal((await featureFor(i.say, { ...ctx, text: i.say }))?.feature.name, 'connect', i.say);
      assert.ok(!helpGroups({ ...ctx, cfg: cfg({ workIq: {} }) }).flatMap((g) => g.items).some((i) => /my calendar|我明天/.test(i.say)), 'with Work IQ on, the calendar is a question for Work IQ');
      c.remove(id);
    }
  } finally { fs.rmSync(folder, { recursive: true, force: true }); }
});

test('a model server on the internet is named: nothing says that questions stay on the own network', async () => {
  const far = { llmUrl: 'https://models.example.com/v1' };
  for (const text of ['help', '帮助']) {
    const ctx = context(text, { ...far, talk: [{ role: 'user', content: 'a' }] });
    const all = [helpGroups(ctx).find((g) => g.id === 'ask').items[0].about, (await heldLines(ctx)).join('\n'), (await touch.run({ do: 'model' }, ctx)).reply, (await touch.run({ do: 'forget' }, ctx, [])).reply];
    for (const s of all) { assert.match(s, /models\.example\.com/); assert.doesNotMatch(s, /own network|自己的网络|你网络里/); }
    for (const s of all.slice(0, 3)) assert.match(s, /internet|互联网/);
  }
  const speech = (await heldLines(context('hold', { sttMode: 'server', sttUrl: 'https://speech.example.com/v1' }))).join('\n'); assert.match(speech, /only to the model on your computer/); assert.doesNotMatch(speech, /Questions go[^\n]*speech\.example/);
});

test('"what do you hold?" says what is true, and nothing that is not', async () => {
  const talk = [{ role: 'user', content: 'secret words' }, { role: 'assistant', content: 'a' }];
  const said = async (more) => (await heldLines(context('what do you hold', more))).join('\n');
  assert.match(await said({ talk }), /last question and its answer/); assert.match(await said(), /no questions/); assert.doesNotMatch(await said({ talk }), /secret/);
  assert.match(await said(), /only to the model on your computer/); assert.match(await said(CLOUD), /go to OpenAI over the internet/); assert.doesNotMatch(await said(CLOUD), /LM Studio|only to/);
  assert.match(await said(), /LM Studio writes log files/); assert.match(await said({ workIq: {} }), /Microsoft 365/); assert.match(await said({ logText: true }), /LOG_TEXT/);
  assert.match(await said({ apps: 2 }), /2 apps[\s\S]*words you asked/); assert.doesNotMatch(await said({ apps: 2 }), /nothing you said/);
  assert.match(await said({ sttMode: 'server', sttUrl: 'http://192.168.1.5:9000/v1' }), /speech server you set up/);
  for (const [ms, words] of [[0, 'less than a minute'], [12000, 'less than a minute'], [60000, '1 minute '], [90000, '1.5 minutes'], [600000, '10 minutes'], [36e5 * 5, '5 hours'], [6e9, '24 days']]) assert.ok((await said({ talk, forgetAfterMs: ms })).includes(`Forgotten after ${words}`), `${ms}: ${await said({ talk, forgetAfterMs: ms })}`);
  assert.match(await said({ sttMode: 'command' }), /by the command you set up/); assert.doesNotMatch(await said({ sttMode: 'command' }), /becomes text on your computer/);
  const from = async (more) => (await heldLines(Object.assign(context(), more))).join('\n');
  assert.match(await from({ encrypted: false }), /not encrypted/); assert.doesNotMatch(await from({ encrypted: true }), /not encrypted/); assert.doesNotMatch(await from({ encrypted: false, here: true }), /not encrypted/);
  const kept = { name: 'kept', held: async () => ({ en: 'On disk: 3 notes. Delete them on My things.', zh: '磁盘上：3 条笔记。' }) };
  assert.ok((await heldLines(context('你保存了什么'), [kept])).includes('磁盘上：3 条笔记。'));
  const page = await heldLines(context('x', { talk, apps: 1 }), [{ held: () => ({ en: 'On disk: 3 notes.', zh: '3 条笔记', few: { en: '3 notes', zh: '3 条笔记', at: 'My things' } }) }]);
  assert.equal(page[1], 'On the computer: 3 notes, 1 app.', 'what is kept comes first'); assert.equal((await heldLines(context(), []))[1], 'On disk: nothing you said, from CanUEven.');
  const lines = await heldLines(context(), [kept]);
  assert.ok(lines.includes('On disk: 3 notes. Delete them on My things.')); assert.ok(!lines.some((l) => /nothing you said/.test(l)));
});

test('every kind of file that is kept has its line in "what do you hold?", in both languages', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-kinds-')), id = 'a'.repeat(12), here = path.dirname(fileURLToPath(import.meta.url));
  const put = (name, text) => { fs.mkdirSync(path.dirname(path.join(folder, name)), { recursive: true }); fs.writeFileSync(path.join(folder, name), text); };
  const KINDS = [
    ['remembered.json', JSON.stringify({ on: true, items: [{ id: 'a1', text: 'ZORB', at: 1 }] }), /1 thing you asked it to keep/, /让它记住的 1 条/],
    [`cards/${id}.json`, JSON.stringify({ title: 'ZORB', cards: [{ front: 'ZORB', back: 'b', box: 0, due: '2026-12-22' }] }), /1 set of flash cards/, /1 组记忆卡片/],
    ['my-words.txt', 'ZORB\n', /1 name or word you added/, /1 个名字或词语/],
    [`talks/${id}.txt`, 'Title: ZORB\nKind: points\nMinutes: 1\n\nZORB\n', /1 talk on disk/, /1 份演讲/],
    [`papers/${id}.txt`, `${JSON.stringify({ name: 'ZORB', kind: 'text', pages: 1, note: '', added: 1, chars: 4 })}\nZORB`, /1 paper you added/, /1 份文件/],
    ['connectors.json', JSON.stringify({ list: [{ id: 'cal', kind: 'ics', name: 'ZORB', url: 'https://example.com/x.ics' }] }), /how to reach the service you connected/, /你连接的 1 个服务/],
  ];
  try {
    for (const [name, text, en, zh] of KINDS) {
      put(name, text);
      for (const [asks, want] of [['what do you hold', en], ['你保存了什么', zh]]) {
        const said = (await heldLines(Object.assign(context(asks), { folder }))).join('\n');
        assert.match(said, want, name); assert.doesNotMatch(said, /nothing you said|ZORB/, name);
      }
      fs.rmSync(path.join(folder, name));
    }
  } finally { fs.rmSync(folder, { recursive: true, force: true }); }
  // a new feature that keeps files needs a line, and an entry above
  const writes = fs.readdirSync(path.join(here, '../features')).filter((f) => f.endsWith('.mjs') && f !== 'index.mjs' && /writeFileSync/.test(fs.readFileSync(path.join(here, '../features', f), 'utf8')));
  assert.deepEqual(writes.sort(), ['cards.mjs', 'kept.mjs', 'papers.mjs', 'speech.mjs', 'stage.mjs']);
  for (const f of writes) assert.equal(typeof (await import(`../features/${f}`)).default.held, 'function', f);
});
test('"forget everything" forgets at once, says what went and what stays; a new conversation leaves the tools alone', async () => {
  const talk = [{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }, { role: 'user', content: 'c' }, { role: 'assistant', content: 'd' }];
  const ctx = context('forget everything', { talk, apps: 1 }), r = await touch.run({ do: 'forget' }, ctx, [{ held: () => ({ en: 'What 14 apps have kept.', zh: '', few: { en: 'what 14 apps have kept', zh: '', at: 'Apps' } }) }, { held: () => ({ en: 'On disk: 3 notes.', zh: '3 条笔记', few: { en: '3 notes', zh: '3 条笔记', at: 'My things' } }) }, { held: () => ({ en: 'A file is damaged.', zh: '文件已损坏。' }) }]);
  assert.equal(ctx.forgot, 1); assert.match(r.reply, /last 2 questions and the answers are gone[^]*Still on the computer: what 14 apps have kept, 3 notes, 1 app\. Delete them there: Apps and My things\.\nStill on the computer:\nA file is damaged\./);
  assert.doesNotMatch(r.reply, /you asked for it/, 'nobody asked an app to keep something');
  assert.equal(r.tool.do, 'forget');
  assert.match((await touch.run({ do: 'forget' }, context('x', CLOUD), [])).reply, /already sent to OpenAI can't/);
  assert.match((await touch.run({ do: 'forget' }, context('x', { logText: true, talk: [{ role: 'user', content: 'a' }] }), [])).reply, /window on the computer still shows/);
  const only = context('new conversation', { talk }), n = await touch.run({ do: 'new' }, only);
  assert.equal(only.forgot, 1); assert.equal(n.tool.do, 'new'); assert.doesNotMatch(n.reply, /log files/);
});

/** The tools with everything they draw; asked holds the questions a tap asked. */
function setUp(more = {}) {
  const g = { drawn: [], home: 0, asked: [], forgot: 0 };
  g.tools = makeTools({ draw: (s) => g.drawn.push(s), home: () => { g.home++; }, now: () => 1e6, ask: (t) => { g.asked.push(t); g.tools.away(); }, forgot: () => { g.forgot++; }, ...more });
  Object.defineProperty(g, 'screen', { get: () => g.drawn.at(-1) });
  return g;
}
const fits = (text) => {
  const lines = text.split('\n');
  assert.ok(lines.length <= LINES, `${lines.length} lines:\n${text}`);
  for (const l of lines) assert.ok(widthOf(l) <= LINE_WIDTH, `${widthOf(l)} wide: ${l}`);
  assert.ok(new TextEncoder().encode(text).length <= 999);
};

test('help on the glasses: swipes choose, a tap asks the example or explains it, and every screen fits', async () => {
  for (const more of SETTINGS) for (const text of ['help', '帮助']) {
    const { tool } = await touch.run({ do: 'help' }, context(text, more));
    const g = setUp();
    g.tools.take(tool); fits(g.screen);
    // the groups first, a tap opens one, and a double tap goes one step back
    const all = [], of = tool.groups.length; assert.ok(g.screen.includes(`1/${of}`), g.screen);
    for (const group of tool.groups) {
      assert.ok(g.screen.includes(`> ${group.title}`), g.screen); const list = g.screen;
      g.tools.tap(); assert.ok(g.screen.startsWith(group.title), g.screen); fits(g.screen);
      for (const item of group.items) {
        all.push(item);
        assert.ok(g.screen.includes(`> ${item.say}`), g.screen);
        if (item.lines) {
          g.tools.tap(); fits(g.screen); assert.deepEqual(g.asked, []); g.tools.down(); const inside = g.screen; g.tools.tap(); assert.ok(g.screen.includes(`> ${item.say}`), 'back where it was');
          g.tools.tap(); assert.equal(g.screen, inside); g.tools.close(); assert.ok(g.screen.includes(`> ${item.say}`), 'a double tap goes back to its group first'); assert.equal(g.home, 0);
        }
        g.tools.down(); fits(g.screen);
      }
      g.tools.close(); assert.equal(g.screen, list, 'a double tap goes back to the groups, at the same place'); assert.equal(g.home, 0); g.tools.down();
    }
    assert.equal(all.length, tool.groups.flatMap((x) => x.items).length, 'every sentence was there');
    g.tools.tap(); g.tools.untap(); assert.ok(g.screen.includes(`${of}/${of}`), 'the first half of a menu touch is taken back');
    g.tools.tap(); for (const _ of tool.groups.at(-1).items.slice(2)) g.tools.down(); g.tools.tap(); assert.equal(g.asked[0], tool.groups.at(-1).items.at(-2).say);
  }
  // every sentence of an explanation is there whole, and nothing in the list wipes anything by a tap
  for (const more of SETTINGS) for (const text of ['help', '帮助']) for (const i of helpItems(context(text, more))) {
    if (i.lines) { const g = setUp(); g.tools.take({ kind: 'touch', do: 'help', groups: [{ id: 'x', title: 'x', items: [i] }], lang: 'en' }); g.tools.tap(); g.tools.tap(); const flat = (t) => t.replace(/\s/g, ''); for (const l of i.lines) assert.ok(flat(g.screen).includes(flat(l)), `${l}\n${g.screen}`); }
    else assert.ok(!['forget', 'new'].includes(touchRequest(i.say)?.do), i.say);
  }
  const { tool } = await touch.run({ do: 'help' }, context()), g = setUp();
  const time = tool.groups.findIndex((x) => x.id === 'time');
  g.tools.take(tool); for (let i = 0; i < time; i++) g.tools.down();
  g.tools.tap(); g.tools.tap(); assert.deepEqual(g.asked, ['Set a timer for five minutes']);
  g.tools.take(tool); g.tools.close(); assert.equal(g.home, 1, 'a double tap closes it');
});

test("another feature's sentences are listed: a whole one is asked by a tap, one with a gap is explained", async () => {
  const other = { says: [{ en: 'Read my notes', zh: '读我的笔记', command: true, about: { en: 'What you kept.', zh: '你保存的。' } }, { en: 'Remember that ...', zh: '记住……' }] };
  const items = helpItems(context(), [other]), [a, b] = ['Read my notes', 'Remember that ...'].map((s) => items.find((i) => i.say === s));
  assert.ok(a && !a.lines && a.about === 'What you kept.'); assert.ok(b.lines.length && b.about); assert.ok(helpItems(context('帮助'), [other]).some((i) => i.say === '读我的笔记'));
});

test('what other features keep is named by number, and help leaves out what is switched off', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-held-')), kept = FEATURES.find((f) => f.name === 'kept'), file = path.join(folder, 'remembered.json');
  try {
    const ctx = Object.assign(context(), { folder }), offers = () => helpItems(ctx).map((i) => i.say).join();
    assert.doesNotMatch(offers(), /park/); assert.equal(kept.held(ctx), null);
    fs.writeFileSync(file, JSON.stringify({ on: true, items: [{ id: 'a1', text: 'my secret', at: 1 }] }));
    assert.match(offers(), /Where did I park/); const said = (await heldLines(ctx)).join('\n'); assert.match(said, /1 thing you asked it to keep/); assert.doesNotMatch(said, /secret|nothing you said/);
    assert.equal((await featureFor('What do you remember?', ctx)).feature.name, 'kept'); assert.equal((await featureFor('What do you hold?', ctx)).feature.name, 'touch');
    fs.rmSync(file); assert.equal((await featureFor('What do you remember?', ctx)).feature.name, 'touch', 'with keeping switched off');
    fs.writeFileSync(file, '{'); assert.match((await heldLines(ctx)).join('\n'), /damaged/);
  } finally { fs.rmSync(folder, { recursive: true, force: true }); }
  const cloud = helpItems(context('help', CLOUD)).map((i) => i.say).join(); assert.doesNotMatch(cloud, /picture/, 'pictures are not sent to a cloud service');
  assert.equal(touchRequest('forget what I just said', true), null, 'that is the last thing kept: another feature');
});

test('which model this is and how to leave are answered from facts', async () => {
  const said = async (what, more, text = 'x') => (await touch.run({ do: what }, context(text, more))).reply;
  assert.match(await said('model'), /small-model, on your own computer/); assert.match(await said('model', CLOUD), /small-model from OpenAI[\s\S]*over the internet/); assert.match(await said('model', { llmUrl: 'http://192.168.1.9:1/v1' }), /own network/);
  const none = Object.assign(context(), { model: async () => { throw new Error('gone'); } }); assert.match((await touch.run({ do: 'model' }, none)).reply, /No model is ready/);
  assert.match(await said('leave'), /Double tap/); assert.match(await said('leave', {}, '怎么退出'), /点两下/);
});

test('"what do you hold?" on the glasses adds what the glasses hold, over pages that fit; a tap there talks', async () => {
  for (const more of SETTINGS) for (const text of ['what do you hold', '你保存了什么']) {
    const { tool } = await touch.run({ do: 'hold' }, context(text, { ...more, logText: true, apps: 3 })), g = setUp();
    g.tools.take({ kind: 'list', do: 'start', title: 'Shopping list', items: ['a', 'b'], lang: 'en' });
    g.tools.take({ kind: 'timer', do: 'start', seconds: 300, label: 'pasta', lang: 'en' });
    g.tools.take(tool);
    let all = '', was;
    do { was = g.screen; fits(g.screen); all += g.screen; g.tools.down(); } while (g.screen !== was);
    for (const what of ['Shopping list (2)', 'pasta', 'Microsoft'].slice(0, more.workIq ? 3 : 2)) assert.ok(all.replace(/\n/g, ' ').includes(what), `${what} in ${all}`);
    assert.equal(g.tools.tap(), false, 'the page starts listening');
  }
});

test('"forget everything" lets go of the timer, the list and the typed question; "new conversation" does not', async () => {
  const start = () => { const g = setUp(); g.tools.take({ kind: 'list', do: 'start', title: 'Shopping list', items: ['a'], lang: 'en' }); g.tools.take({ kind: 'timer', do: 'start', seconds: 300, label: '', lang: 'en' }); g.tools.away(); return g; };
  const g = start();
  g.tools.take((await touch.run({ do: 'new' }, context())).tool); assert.match(g.tools.note, /timer: up at[\s\S]*Shopping list: 1 left/); assert.match(g.screen, /^New conversation\n/); assert.equal(g.forgot, 0);
  g.tools.take((await touch.run({ do: 'forget' }, context())).tool);
  assert.match(g.screen, /Also gone: Timer 5:00[\s\S]*Shopping list \(1\)/); fits(g.screen);
  assert.equal(g.tools.note, ''); assert.equal(g.forgot, 1); assert.match(g.screen, /^Forgotten/);
  g.tools.take({ kind: 'list', do: 'show', lang: 'en' }); assert.match(g.screen, /There is no list yet/);
  g.tools.tick();
});

const starter = async (saved, about = {}) => { const kept = []; const f = makeFirst({ load: async () => saved, save: (t) => { kept.push(t); }, about: () => ({ chinese: false, mandarin: true, traditional: false, ...about }) }); await f.start(); return Object.assign(f, { kept }); };
const A = 'Q: why\n\nBecause.';

test('the first question is guided, once', async () => {
  const f = await starter('');
  assert.match(f.ready('Local AI ready.'), /Your first question:[\s\S]*Why is the sky blue/); fits(f.ready('Local AI with Work IQ ready.'));
  assert.match(f.listening(false), /Why is the sky blue[\s\S]*tap once to send/); assert.match(f.listening(true), /Let go to send/);
  assert.equal(f.answered('nothing heard', { heard: '' }), 'nothing heard'); assert.match(f.ready('R'), /first question/, 'not over until something was answered');
  assert.match(f.answered(A, { heard: 'why' }), /That is all it takes: tap/); assert.match((await starter('')).answered(A, { heard: 'why', byHold: true }), /all it takes: hold, speak, let go/);
  assert.equal(f.ready('R'), 'R\nTap to talk.');
  const later = await starter(f.kept.at(-1)); assert.equal(later.ready('R'), 'R\nTap to talk.', 'not at the next start');
  assert.doesNotMatch(f.kept.join(), /why|Because/, 'nothing that was said is kept');
  later.again(); assert.match(later.ready('R'), /first question/, 'asked for again');
  for (const about of [{ chinese: true }, { chinese: true, traditional: true }]) { const z = await starter(null, about); assert.match(z.ready('Local AI ready.'), /天空/); fits(z.ready('Local AI ready.')); fits(z.listening(false)); }
});

test('without a way to remember, there is no guide and there are no tips', async () => {
  for (const saved of [true, 'unknown', '[]', '{"x":1}', 'null', 5]) { const f = await starter(saved); assert.equal(f.ready('R'), 'R\nTap to talk.', String(saved)); assert.equal(f.answered(A, { heard: 'why' }), A); f.used('hold'); f.opened({ kind: 'timer' }); assert.equal(f.again(), false); }
  const broken = makeFirst({ load: async () => { throw new Error('no'); } }); await broken.start(); assert.equal(broken.answered(A, { heard: 'x' }), A);
});

test('tips: one at a time, twice at most, gone when used, never where they do not fit', async () => {
  const f = await starter('{"asked":true,"tips":{}}'), tip = (more = {}) => f.answered(A, { heard: 'why', ...more }).split('Tip: ')[1] ?? '';
  assert.match(tip(), /hold the touchpad/); assert.match(tip(), /timer/, 'not the same one twice in a row'); assert.match(tip(), /what can you do/);
  const long = `Q: why\n\n${'word '.repeat(70)}`; assert.equal(f.answered(long, { heard: 'why' }), long);
  assert.match(tip(), /packing list/, 'the one that did not fit was not counted'); assert.match(tip(), /Mandarin/);
  assert.match(f.answered(A, { heard: '为什么', zh: true }), /提示：说“忘掉一切”/); f.opened({ kind: 'timer' });
  const rest = []; for (let i = 0; i < 12; i++) rest.push(tip()); assert.equal(rest.at(-1), '', 'then no more');
  const seen = rest.join('\n'); assert.match(seen, /double tap on an answer/); assert.equal(seen.match(/hold the touchpad/g).length, 1); assert.doesNotMatch(seen, /timer|Mandarin/, 'used: that tip is gone');
  const en = await starter('{"asked":true,"tips":{"hold":-1,"timer":-1,"help":-1,"list":-1}}', { mandarin: false }); assert.match(en.answered(A, { heard: 'why' }), /forget everything/, 'no Mandarin tip where it is not listened for');
});

test('an answer that says where it came from keeps that as its last line: no tip under it', async () => {
  for (const mark of ['(not from Work IQ)', '(from Work IQ)', '（来自 Work IQ）', '（未使用 Work IQ）']) for (const saved of ['', '{"asked":true,"tips":{}}']) { const f = await starter(saved), text = `${A}\n${mark}`; assert.equal(f.answered(text, { heard: 'why' }), text); }
});

test('hearing nothing twice in a row says what to do differently', async () => {
  const f = await starter(''); assert.equal(f.silent('S'), 'S'); assert.match(f.silent('S'), /Wait for "Listening/); f.answered(A, { heard: 'why' }); assert.equal(f.silent('S'), 'S');
});

test('Home: the steps tick themselves off, and the one that is stuck says why', () => {
  const now = 1e9, ok = { ok: true }, wifi = { targets: [{ kind: 'wifi' }], phoneSeenAt: 0 };
  const at = (facts) => { const s = setupSteps({ health: ok, pc: wifi, setup: { glasses: '', asked: '' }, now, ...facts }); const n = s.findIndex((x) => x.state !== 'ok'); assert.ok(s.slice(n + 1).every((x) => n < 0 || (!x.detail && !x.state)), 'only one step at a time'); return n < 0 ? 'done' : `${n + 1} ${s[n].state} ${s[n].detail}`; };
  const here = { ...wifi, phoneSeenAt: now - 5000 };
  assert.match(at({ health: null }), /^1 bad/); assert.match(at({ health: { ok: false, llm: { starting: true } } }), /^1 busy/);
  assert.match(at({}), /^2 +Scan the code/); assert.match(at({ openFor: 100000 }), /^2 bad .*firewall/);
  assert.match(at({ pc: { ...wifi, phoneOldCodeAt: now - 9000 } }), /^2 bad .*old code/); assert.match(at({ pc: { ...here, phoneOldCodeAt: now - 9000 } }), /^3/, 'the right code came after it');
  assert.match(at({ pc: { ...wifi, encryptedOnly: true, phoneRefusedAt: now - 9000 } }), /^2 bad .*Work IQ/); assert.match(at({ pc: { targets: [], localOnly: true } }), /^2 bad .*only to this computer/);
  assert.match(at({ pc: { ...wifi, phoneSeenAt: now - 200000 }, setup: { glasses: 'glasses', asked: 'answered' } }), /^2 +It was connected before/);
  assert.match(at({ pc: here }), /^3 +Put the glasses on/); for (const [g, why] of [['browser', /ordinary browser/], ['refused', /did not take it/], ['lost', /lost the glasses/]]) assert.match(at({ pc: here, setup: { glasses: g, asked: '' } }), why);
  const on = (asked) => at({ pc: here, setup: { glasses: 'glasses', asked } });
  assert.match(on(''), /^4 +Tap/); assert.match(on('microphone'), /^4 bad .*Allow the microphone/); assert.match(on('silent'), /heard nothing/); assert.match(on('failed'), /got no answer[\s\S]*Try it/); assert.equal(on('answered'), 'done');
});

test("Home: the phone's browser got through and no Even app followed", () => {
  const now = 1e9, min = 60000, wifi = { targets: [{ kind: 'wifi' }], phoneSeenAt: now - 5 * min };
  const second = (setup, pc = {}) => setupSteps({ health: { ok: true }, pc: { ...wifi, ...pc }, setup: { glasses: 'browser', asked: '', ...setup }, openFor: 1e6, now })[1];
  const through = /^Your phone's browser reached this computer/;
  assert.match(second({ browserAt: now - 5 * min }).detail, through); assert.equal(second({ browserAt: now - 5 * min }).state, 'bad');
  assert.doesNotMatch(second({ browserAt: now - 1.5 * min }).detail, through, 'not before two minutes'); assert.doesNotMatch(second({ browserAt: now - 31 * min }).detail, through, 'nor after half an hour');
  for (const kind of ['remote', 'vpn']) { const other = second({ browserAt: now - 5 * min }, { targets: [{ kind }, { kind: 'wifi' }] }); assert.match(other.detail, through); assert.doesNotMatch(other.detail, /Wi-Fi|firewall|Local Network/, 'the code on show is for another way in'); }
  assert.match(second({ browserAt: 0 }).detail, /^It was connected before/); assert.equal(second({ browserAt: now - 5 * min }, { phoneSeenAt: now - 1000 }).state, 'ok');
  assert.match(second({ browserAt: now - 5 * min }, { phoneOldCodeAt: now - 9000 }).detail, /old code/);
  assert.match(second({ browserAt: now - 5 * min }, { encryptedOnly: true, phoneRefusedAt: now - 9000 }).detail, /Work IQ/);
  assert.doesNotMatch(second({ browserAt: now - 5 * min }, { encryptedOnly: true, phoneRefusedAt: now - 4 * min }).detail, through, 'turned away since then');
});

test("when the phone's browser last got through is remembered until an Even app comes or the ways in change", () => {
  let now = 1e12; const seen = (glasses, page, ways = 'home') => report({ glasses, page }, now += 1000, ways), at = (ways = 'home') => furthest(now, ways).browserAt;
  assert.equal(furthest(now, 'home').met, false); assert.equal(at(), 0);
  seen('browser', 'b1'); assert.equal(at(), now); assert.equal(at('office'), 0, 'other ways in'); assert.equal(furthest(now, 'home').met, false);
  seen('refused', 'e1'); assert.equal(at(), 0); assert.equal(furthest(now, 'home').met, false, 'the glasses did not take it');
  seen('browser', 'b1'); assert.equal(at(), 0, 'the page that was open before the Even app came');
  seen('browser', 'b2'); assert.equal(at(), now, 'opened after it'); seen('glasses', 'e1'); assert.equal(at(), 0); assert.equal(furthest(now, 'home').met, true);
});

test("the page's report holds nothing but known words", () => {
  for (const bad of [null, {}, { glasses: 'x' }, { glasses: 'glasses', asked: 'what I said' }, { glasses: 'glasses', page: 'what I said' }]) assert.throws(() => report(bad), /not a report/);
});

// ---- the real bridge ----------------------------------------------------------------------
const here = path.dirname(fileURLToPath(import.meta.url)), KEY = 'test-key-0123456789abcdefghijklmn';
let bridge, port, lm, dir, log = '', asked = 0, gate = null;
/** The model waits with its answers until go(); asked is settled once it got a question. */
const slowly = () => { let go, got; gate = { shut: new Promise((r) => { go = r; }), got: () => got() }; return { asked: new Promise((r) => { got = r; }), go() { gate = null; go(); } }; };
const call = (method, route, { host = `localhost:${port}`, body, key = KEY } = {}) => new Promise((resolve, reject) => {
  const r = http.request({ host: '127.0.0.1', port, method, path: `/k/${key}/${route}`, headers: { Host: host, ...(body ? { 'Content-Type': 'application/json' } : {}) } }, (res) => {
    let t = ''; res.on('data', (d) => { t += d; }); res.on('end', () => { let json = null; try { json = JSON.parse(t); } catch { /* not JSON */ } resolve({ status: res.statusCode, json }); });
  });
  r.on('error', reject); r.end(body ? JSON.stringify(body) : undefined);
});
before(async () => {
  lm = http.createServer((req, res) => {
    req.resume(); req.on('end', async () => {
      const chat = req.url === '/v1/chat/completions'; if (chat) { asked++; const g = gate; g?.got(); await g?.shut; }
      res.writeHead(chat || /models/.test(req.url) ? 200 : 404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(chat ? { choices: [{ message: { role: 'assistant', content: 'Four.' } }] } : req.url === '/api/v1/models' ? { models: [{ type: 'llm', key: 'm', loaded_instances: [{ id: 'm' }] }] } : {}));
    });
  });
  await new Promise((r) => lm.listen(0, '127.0.0.1', r));
  port = await freePort(); dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-touch-'));
  bridge = spawn(process.execPath, ['--import', pathToFileURL(path.join(here, 'fixtures', 'no-internet.mjs')).href, path.join(here, '..', 'server.mjs')], {
    env: cleanEnv({ SETTINGS_FILE: path.join(dir, '.env'), DATA_DIR: dir, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: `http://127.0.0.1:${lm.address().port}/v1`, STT_CMD: `"${process.execPath}" "${path.join(here, 'fixtures', 'fake-stt.mjs')}"` }),
  });
  for (const s of [bridge.stdout, bridge.stderr]) s.on('data', (d) => { log += d; });
  for (let i = 0; i < 200 && !log.includes('Privacy:'); i++) await new Promise((r) => setTimeout(r, 50));
  assert.match(log, /Privacy:/, log);
});
after(() => { bridge?.kill(); lm?.close(); if (dir) fs.rmSync(dir, { recursive: true, force: true }); });
const phone = () => ({ host: `192.168.1.20:${port}` });
const say = async (text) => (await call('POST', 'ask-text', { ...phone(), body: { text } })).json;

test('bridge: help needs no model, and "forget everything" empties the conversation', async () => {
  const help = await say('What can you do?');
  assert.equal(help.tool.kind, 'touch'); assert.match(help.reply, /Set a timer/); assert.equal(asked, 0, 'the model was not asked');
  const { off } = (await call('GET', 'health', phone())).json; assert.ok(off.includes('kept') && off.includes('papers') && !off.includes('app'), 'the phone page leaves out what is switched off');
  await say('what comes after three'); assert.match((await say('what do you hold')).reply, /last question and its answer/);
  assert.match((await say('forget everything')).reply, /last question and its answer are gone/); assert.match((await say('what do you hold')).reply, /no questions/);
  assert.equal(asked, 1); assert.ok(!log.includes('what comes after three') && !/what do you hold/.test(log), 'the log has no words'); assert.match(log, /-> touch/);
  assert.deepEqual(fs.readdirSync(dir).filter((f) => f === 'kept'), [], 'nothing is written down');
});

test("bridge: the phone's report reaches Home, the simulator's does not, and the phone can't read it", async () => {
  const seen = (more) => call('POST', 'do/seen', { ...phone(), ...more });
  await seen({ host: undefined, body: { glasses: 'glasses', asked: 'answered' } }); assert.equal((await call('GET', 'pc/setup')).json.glasses, '');
  let home = (await call('GET', 'pc/setup')).json; assert.deepEqual([home.met, home.browserAt], [false, 0], 'nothing from this computer itself');
  await seen({ body: { glasses: 'browser' } }); home = (await call('GET', 'pc/setup')).json; assert.equal(home.glasses, 'browser'); assert.ok(home.browserAt > 0); assert.equal(home.met, false);
  await seen({ body: { glasses: 'glasses', asked: 'answered' } }); await seen({ body: { glasses: 'glasses', asked: 'silent' } }); assert.equal((await call('GET', 'pc/setup')).json.asked, 'answered');
  assert.equal((await seen({ body: { glasses: 'my secret' } })).status, 400);
  assert.equal((await call('GET', 'pc/setup', phone())).status, 404);
});

test('bridge: of two pages, Home shows the one that got furthest', async () => {
  const seen = (body) => call('POST', 'do/seen', { ...phone(), body }), home = async () => (await call('GET', 'pc/setup')).json.glasses;
  await seen({ glasses: 'browser', asked: '' }); await seen({ glasses: 'glasses', asked: '', page: 'aaaa' }); await seen({ glasses: 'browser', asked: '', page: 'bbbb' }); assert.equal(await home(), 'glasses');
  await seen({ glasses: 'lost', asked: '', page: 'aaaa' }); assert.equal(await home(), 'lost');
});

test('bridge: a question waiting its turn when "forget everything" is said is not remembered afterwards', async () => {
  const slow = slowly(); const a = say('first secret'), b = say('second secret'); await slow.asked;
  assert.match((await say('forget everything')).reply, /gone/); slow.go(); await a; assert.equal((await b).reply, 'Four.');
  assert.match((await say('what do you hold')).reply, /no questions/);
});

test('bridge: an app being built is named, and stays', async () => {
  const slow = slowly(); await say('create a ping pong game'); await slow.asked;
  assert.match((await say('what do you hold')).reply, /1 app\b/); assert.match((await say('forget everything')).reply, /1 app\b/); slow.go();
});

test('bridge: a phone that comes with an old code is noticed; this computer with a wrong key is not', async () => {
  assert.equal((await call('GET', '', { key: 'x'.repeat(32) })).status, 404); assert.equal((await call('GET', 'pc')).json.phoneOldCodeAt, 0);
  assert.equal((await call('GET', '', { ...phone(), key: 'x'.repeat(32) })).status, 404); assert.ok((await call('GET', 'pc')).json.phoneOldCodeAt > 0);
});
