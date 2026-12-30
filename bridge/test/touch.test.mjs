// Help, "what do you hold?", "forget everything", the first steps and tips, and the steps on Home.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import touch, { touchRequest, helpItems, helpGroups, heldLines, heldPages, report, furthest } from '../features/touch.mjs';
import { FEATURES, featureFor } from '../features/index.mjs';
import { sent } from '../providers.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import { sayingsFor } from '../glasses/sayings.js';
import { appRequest } from '../apps.mjs';
import { makeTools, makeFirst, finished } from '../glasses/index.js';
import { LINES, LINE_WIDTH, widthOf } from '../glasses/text.js';
import { setupSteps } from '../panel/setup.js';
import { cleanEnv } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

test('help, what is held and forgetting are recognised as people say them, in English and Chinese', () => {
  for (const [want, said] of Object.entries({
    help: ['Help.', 'help', 'Help me!', 'What can you do?', 'What can you help me with?', '你能帮我做什么', 'what else can you do', 'Can you show me the help?', 'Okay, what can you do for me?', '帮助', '幫助。', '你能做什么？', '你會什麼', '请问你有什么功能'.slice(2)],
    guide: ['show me the first steps', 'Start the tour.', 'show the tutorial again', '再看一遍教程'],
    hold: ['What do you hold?', 'Where are my notes kept?', 'Do you save my notes?', 'who can read my notes', '我的笔记保存在哪里？', '我的筆記存在哪裡', '誰能看到我的筆記？', '你会保存我的笔记吗', 'what do you know about me', 'Do you save my questions?', 'Are you recording?', 'Are you listening to me now?', 'What have you stored about me?', 'Is the microphone on?', 'Do you save my conversations?', '你在听吗', '你有没有录音', 'Where do my questions go?', 'What do you send to Anthropic?', 'what data do you send to Open AI', 'Do you send my questions to ChatGPT?', 'Are my questions sent to GitHub Copilot?', 'Does anything leave this computer?', 'Please, what leaves my computer?', 'does anything leave my laptop', 'What are you sending to Anthropic?', 'Are you sending my questions to OpenAI?', 'Can Claude see my questions?', 'do you send my data to Google', 'Could you tell me what you send to Anthropic?',
      '你会把什么发给 Anthropic？', '你發什麼給 OpenAI', '请问你会把什么发给 Anthropic？', '你给 Anthropic 发什么', '我的数据会离开这台电脑吗', '我的資料會離開這台電腦嗎', '我的资料会发给 OpenAI 吗', 'OpenAI 能看到我的问题吗', '我的问题会发给 OpenAI 吗？', '你會把我的問題發送給微軟嗎', '有内容会离开这台电脑吗？', '有內容會離開這台電腦嗎', '你保存了什么？', '你知道我什么', '你在录音吗？', '你在錄音嗎', '你在录音吗'],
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

test('what is sent to Microsoft or the cloud, with no word of who sends it, may be about another program once something was asked before', () => {
  for (const said of ['What is sent to Microsoft?', 'does anything go to the cloud', 'is my data sent to microsoft', 'What gets sent to the cloud?', 'does anything go to the internet', '什么数据会发给微软', '我的数据会发到云端吗']) { assert.equal(touchRequest(said, false)?.do, 'hold', said); assert.equal(touchRequest(said, true), null, said); }
  for (const said of ['What do you send to Microsoft?', 'What is sent to Anthropic?', 'Are my questions sent to the cloud?', '什么会发给 Anthropic', '你会把什么发给微软']) assert.equal(touchRequest(said, true)?.do, 'hold', said);
  for (const said of ['what does the app send to github', 'Does Microsoft see my data', 'can google read my recordings', 'What is sent to Microsoft by Windows?', '微软能看到我的数据吗']) assert.equal(touchRequest(said, false), null, said);
});

test('an ordinary question that only sounds like one of these stays a question', () => {
  for (const said of ['Help me with my homework', 'how can I help my neighbour', 'what can you do with old bread', 'What can I say to a friend who is sad?', 'what can I do in Paris', 'who can see Venus tonight',
    'forget it', 'forget that', 'Forget everything you know about physics', 'where are my notes from the meeting', 'show my notes', '我的笔记放在桌上', 'how do I forget everything', 'never mind', 'delete everything on a hard drive', 'what do you know about Mexico', 'what do you remember about Rome',
    'do you save money with solar panels', 'start over the counter medicine', 'what is a new conversation starter', 'is this private property', 'are you listening to music', 'What does Anthropic do?', 'who runs OpenAI', 'send an email to Anna', 'send my questions to OpenAI', 'what do you send to a new mother', 'what do I send to Anthropic to apply for a job', 'does anything leave a black hole', 'does light go to the cloud', 'how do I send a file to Microsoft', '发邮件给 Anna', 'Anthropic 是做什么的', '把我的问题发给 OpenAI', '什么动物会离开巢穴', 'how does a fridge work', 'how do I use this drill', 'what does help mean', 'delete all', 'which model is this car', 'how do I leave a job',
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
  return Object.assign(said, { text, zh, appsFolder: path.join(os.tmpdir(), 'canueven-no-apps-here'), cfg: cfg(more), features: FEATURES, talk: () => talk, apps: () => apps, model: async () => 'small-model', forget() { said.forgot++; talk = []; }, script: async (t) => t, later() { return this; } });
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
    for (const i of items.filter((x) => !x.lines && x.start === undefined)) if (!await featureFor(i.say, { ...ctx, text: i.say })) plainOnes.push(i.say);
    // a sentence with a gap is understood once its example stands in it, said with or without the start of the sentence
    for (const i of items.filter((x) => x.start)) {
      assert.ok(i.like, i.say); const whole = finished(i.start, i.like); assert.equal(finished(i.start, whole), whole);
      assert.ok(appRequest(whole) || await featureFor(whole, { ...ctx, text: whole }), whole);
    }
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
      fs.writeFileSync(path.join(folder, 'remembered.json'), JSON.stringify({ on: false, items: [] })); assert.ok(mine().every((i) => /computer|Priya|电脑|小李/.test(i.say)), 'nothing of their own yet: only the texts for the computer (desk)');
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
  const speech = (await heldLines(context('hold', { sttMode: 'server', sttUrl: 'https://speech.example.com/v1' }))).join('\n'); assert.match(speech, /to the model on your computer/); assert.doesNotMatch(speech, /only to|Questions go[^\n]*speech\.example/);
  // the voice that goes elsewhere stands with where the questions go, not a screen later
  for (const [more, en, zh] of [[{ sttMode: 'server', sttUrl: 'https://speech.example.com/v1' }, /voice goes over the internet to the speech server you set up, speech\.example\.com/, /互联网发到你设置的语音服务器 speech\.example\.com/], [{ sttMode: 'server', sttUrl: 'http://192.168.1.5:9000/v1' }, /on the speech server you set up/, /你设置的语音服务器/], [{ sttMode: 'command' }, /by the command you set up\. CanUEven does not keep it, and cannot know where the command sends it/, /你设置的命令.*无法知道/]])
    for (const [text, is] of [['x', en], ['你保存了什么', zh]]) { const { lines } = await heldPages(context(text, more), []); assert.match(lines.join('\n'), is); assert.doesNotMatch(lines.join('\n'), /only to|只交给/); }
});

test('"what do you hold?" says what is true, and nothing that is not', async () => {
  const talk = [{ role: 'user', content: 'secret words' }, { role: 'assistant', content: 'a' }];
  const said = async (more) => (await heldLines(context('what do you hold', more))).join('\n');
  assert.match(await said({ talk }), /last question and its answer are remembered/); assert.match(await said(), /No questions are remembered/); assert.doesNotMatch(await said({ talk }), /secret/);
  assert.match(await said(), /only to the model on your computer/); assert.match(await said(CLOUD), /go to OpenAI over the internet/); assert.doesNotMatch(await said(CLOUD), /LM Studio|only to/);
  assert.match(await said(), /LM Studio keeps its own log\. It can hold your questions/); assert.match(await said({ workIq: {} }), /Microsoft 365/); assert.match(await said({ logText: true }), /LOG_TEXT/);
  assert.match(await said({ apps: 2 }), /2 apps[\s\S]*words you asked/); assert.doesNotMatch(await said({ apps: 2 }), /Nothing you said/);
  assert.match(await said({ sttMode: 'server', sttUrl: 'http://192.168.1.5:9000/v1' }), /speech server you set up/);
  for (const [ms, words] of [[0, 'less than a minute'], [12000, 'less than a minute'], [60000, '1 minute.'], [90000, '1.5 minutes'], [600000, '10 minutes'], [36e5 * 5, '5 hours'], [6e9, '24 days']]) assert.ok((await said({ talk, forgetAfterMs: ms })).includes(`remembered for ${words}`), `${ms}: ${await said({ talk, forgetAfterMs: ms })}`);
  assert.match(await said({ sttMode: 'command' }), /by the command you set up/); assert.doesNotMatch(await said({ sttMode: 'command' }), /becomes text on your computer/);
  const from = async (more) => (await heldLines(Object.assign(context(), more))).join('\n');
  assert.match(await from({ encrypted: false }), /not encrypted/); assert.doesNotMatch(await from({ encrypted: true }), /not encrypted/); assert.doesNotMatch(await from({ encrypted: false, here: true }), /not encrypted/);
  const kept = { name: 'kept', held: async () => ({ en: 'On disk: 3 notes. Delete them on My things.', zh: '磁盘上：3 条笔记。' }) };
  assert.ok((await heldLines(context('你保存了什么'), [kept])).includes('磁盘上：3 条笔记。'));
  const page = await heldLines(context('x', { talk, apps: 1 }), [{ held: () => ({ en: 'On disk: 3 notes.', zh: '3 条笔记', few: { en: '3 notes', zh: '3 条笔记', at: 'My things' } }) }]);
  assert.equal(page[0], 'Saved on your computer: 3 notes, 1 app.', 'what is kept comes first'); assert.equal((await heldLines(context(), []))[0], 'Nothing you said is saved by CanUEven.');
  const lines = await heldLines(context(), [kept]);
  assert.ok(lines.includes('On disk: 3 notes. Delete them on My things.')); assert.ok(!lines.some((l) => /Nothing you said/.test(l)));
});

test('"what do you know about me?" keeps every fact in every setting, and what is saved, remembered and sent comes first', async () => {
  const talk = [{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }], SPEECH = { sttMode: 'server', sttUrl: 'https://speech.example.com/v1' };
  // [setting, words in English, words in Chinese]; each of them alone and all that can be together
  const FACTS = [
    [CLOUD, /OpenAI over the internet\. Its terms say what it keeps/, /互联网发给 OpenAI，由它的条款决定保存什么/], [{ llmUrl: 'https://models.example.com/v1' }, /over the internet to the model server you set up, models\.example\.com/, /互联网发给你设置的模型服务器 models\.example\.com/],
    [{ llmUrl: 'http://192.168.1.9:1234/v1' }, /only to the model on your own network/, /只交给你局域网里的模型/], [{ workIq: {} }, /looked up in Microsoft 365, through Work IQ/, /Work IQ 在 Microsoft 365/],
    [{ logText: true }, /window on the computer \(LOG_TEXT is on\)/, /窗口里（LOG_TEXT 已打开）/], [SPEECH, /speech server you set up/, /你设置的语音服务器/], [{ sttMode: 'command' }, /by the command you set up/, /你设置的命令/],
  ];
  for (const zh of [false, true]) for (const [n, [more]] of [...FACTS, [{ ...FACTS[1][0], ...SPEECH, workIq: {}, logText: true }]].entries()) for (const encrypted of [true, false]) {
    const ctx = Object.assign(context(zh ? '你保存了什么' : 'x', { talk, apps: 2, ...more }), { encrypted }), { lines, more: rest } = await heldPages(ctx, []), all = [...lines, ...rest].join('\n');
    for (const f of n < FACTS.length ? [FACTS[n]] : [1, 3, 4, 5].map((i) => FACTS[i])) assert.match(all, f[zh ? 2 : 1]);
    assert.equal((zh ? /没有加密/ : /not encrypted/).test(all), !encrypted); assert.equal(/LM Studio/.test(all), more !== CLOUD);
    assert.match(lines[0], zh ? /^保存在电脑上：2 个应用。$/ : /^Saved on your computer: 2 apps\.$/); assert.match(lines[1], zh ? /保留/ : /remembered for/);
    assert.match(rest[0], zh ? /^麦克风只在屏幕上有提示时才开着。$/ : /^The microphone is on only while the display says so\.$/); assert.match(all, zh ? /不保存声音/ : /does not keep it/); assert.match(all, zh ? /你要求时说的话/ : /with the words you asked for them in/);
  }
  // on the glasses the microphone begins a new screen
  const g = setUp(); g.tools.take((await touch.run({ do: 'hold' }, context('x', { talk }), [])).tool); assert.match(g.screen, /1\/2\nNothing you said[^]*remembered for[^]*Tap: talk {3}Swipe: move {3}Double tap: close$/); assert.doesNotMatch(g.screen, /microphone/);
  g.tools.down(); assert.match(g.screen, /2\/2\nThe microphone is on only/); fits(g.screen);
});

test('where questions go names all that goes elsewhere: services, app wishes, and what a company may be told', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-goes-')), put = (list, more = {}) => fs.writeFileSync(path.join(folder, 'connectors.json'), JSON.stringify({ list, ...more }));
  const todoist = { id: 'todoist', name: 'Todoist', kind: 'web', made: 1, secret: { address: 'https://todoist.example/mcp' } }, wishes = { builder: { service: 'anthropic', provider: { cloud: true, name: 'Anthropic' } } };
  const lines = async (more, zh = false) => (await heldPages(Object.assign(context(zh ? '你保存了什么' : 'x', more), { folder }), [])).lines.join('\n');
  try {
    put([]); assert.match(await lines(), /Questions go only to the model on your computer\./); assert.doesNotMatch(await lines(), /can go|App wishes/);
    assert.match(await lines(wishes), /only to the model on your computer\.\nApp wishes go to Anthropic\./); assert.match(await lines(wishes, true), /你对应用的要求会发送给 Anthropic。/);
    assert.doesNotMatch(await lines({ ...wishes, provider: { cloud: true, name: 'Anthropic' } }), /App wishes/, 'it gets the questions already');
    put([todoist]);
    for (const more of [{}, { llmUrl: 'http://192.168.1.9:1234/v1' }, CLOUD]) { assert.match(await lines(more), /words from your question can go to Todoist\./); assert.doesNotMatch(await lines(more), /only to|allowed it/); }
    assert.match(await lines({ chinese: 'traditional' }, true), /Todoist/); assert.doesNotMatch(await lines({}, true), /只交给/);
    assert.match(await lines({ workIq: {} }), /can go to Todoist\.\n.*Microsoft 365/, 'a service that is named is asked with Work IQ on too'); assert.doesNotMatch(await lines({ workIq: {} }), /only to/);
    put([todoist], { cloudOk: 'OpenAI' }); assert.match(await lines(CLOUD), /can go there too: you allowed it/);
    fs.writeFileSync(path.join(folder, 'connectors.json'), '{'); assert.match(await lines(), /to the model on your computer/);
  } finally { fs.rmSync(folder, { recursive: true, force: true }); }
});

test('every kind of file that is kept has its line in "what do you hold?", in both languages', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-kinds-')), id = 'a'.repeat(12), here = path.dirname(fileURLToPath(import.meta.url));
  const put = (name, text) => { fs.mkdirSync(path.dirname(path.join(folder, name)), { recursive: true }); fs.writeFileSync(path.join(folder, name), text); };
  const KINDS = [
    ['remembered.json', JSON.stringify({ on: true, items: [{ id: 'a1', text: 'ZORB', at: 1 }] }), /1 thing you asked it to keep/, /让它记住的 1 条/],
    [`cards/${id}.json`, JSON.stringify({ title: 'ZORB', cards: [{ front: 'ZORB', back: 'b', box: 0, due: '2026-12-22' }] }), /1 set of flash cards/, /1 组卡片/],
    ['my-words.txt', 'ZORB\n', /1 name or word you added/, /1 个名字或词语/],
    [`talks/${id}.txt`, 'Title: ZORB\nKind: points\nMinutes: 1\n\nZORB\n', /1 talk on disk/, /1 个演讲/],
    [`papers/${id}.txt`, `${JSON.stringify({ name: 'ZORB', kind: 'text', pages: 1, note: '', added: 1, chars: 4 })}\nZORB`, /1 paper you added/, /1 份文件/],
    ['connectors.json', JSON.stringify({ list: [{ id: 'cal', kind: 'ics', name: 'ZORB', url: 'https://example.com/x.ics' }] }), /how to reach the service you connected/, /1 个服务的设置/],
    ['reminders.json', JSON.stringify({ items: [{ id: 'r1', at: 1, label: 'ZORB' }] }), /1 reminder for other days/, /1 个其他日子的提醒/],
  ];
  try {
    for (const [name, text, en, zh] of KINDS) {
      put(name, text);
      for (const [asks, want] of [['what do you hold', en], ['你保存了什么', zh]]) {
        const said = (await heldLines(Object.assign(context(asks), { folder }))).join('\n');
        assert.match(said, want, name); assert.doesNotMatch(said, /Nothing you said|ZORB/, name);
      }
      fs.rmSync(path.join(folder, name));
    }
  } finally { fs.rmSync(folder, { recursive: true, force: true }); }
  // a new feature that keeps files needs a line, and an entry above
  const writes = fs.readdirSync(path.join(here, '../features')).filter((f) => f.endsWith('.mjs') && f !== 'index.mjs' && /writeFileSync|writeText\(/.test(fs.readFileSync(path.join(here, '../features', f), 'utf8')));
  assert.deepEqual(writes.sort(), ['cards.mjs', 'kept.mjs', 'papers.mjs', 'reminders.mjs', 'speech.mjs', 'stage.mjs']);
  for (const f of writes) assert.equal(typeof (await import(`../features/${f}`)).default.held, 'function', f);
});
test('"forget everything" forgets at once, says what went and what stays; a new conversation leaves the tools alone', async () => {
  const talk = [{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }, { role: 'user', content: 'c' }, { role: 'assistant', content: 'd' }];
  const ctx = context('forget everything', { talk, apps: 1 }), r = await touch.run({ do: 'forget' }, ctx, [{ held: () => ({ en: 'What 14 apps have kept.', zh: '', few: { en: 'what 14 apps have kept', zh: '', at: 'Apps' } }) }, { held: () => ({ en: 'On disk: 3 notes.', zh: '3 条笔记', few: { en: '3 notes', zh: '3 条笔记', at: 'My things' } }) }, { held: () => ({ en: 'A file is damaged.', zh: '文件已损坏。' }) }]);
  assert.equal(ctx.forgot, 1); assert.match(r.reply, /last 2 questions and the answers are gone[^]*Still on the computer: what 14 apps have kept, 3 notes, 1 app\. Delete them there: Apps and My things\.\nStill on the computer:\nA file is damaged\./);
  assert.doesNotMatch(r.reply, /you asked for it/, 'nobody asked an app to keep something');
  // flash cards and own words stand in the same line as notes, and Chinese names the screens as they are called there
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-stays-'));
  try {
    fs.mkdirSync(path.join(folder, 'cards'));
    fs.writeFileSync(path.join(folder, 'cards', '0123456789ab.json'), JSON.stringify({ title: 'Birds', cards: [{ front: 'a', back: 'b' }] }));
    fs.writeFileSync(path.join(folder, 'my-words.txt'), 'Nachtigallo\n');
    const own = FEATURES.filter((f) => ['cards', 'speech'].includes(f.name)), gone = async (text) => (await touch.run({ do: 'forget' }, Object.assign(context(text), { folder }), own)).reply;
    assert.match(await gone('x'), /Still on the computer: 1 set of flash cards, 1 name or word\. Delete them there: My things\./);
    assert.match(await gone('忘掉所有'), /还留在电脑上：1 组卡片、1 个名字或词语。在电脑上删除：“我的内容”。/);
    fs.rmSync(path.join(folder, 'my-words.txt'));
    assert.match(await gone('x'), /1 set of flash cards\. Delete it there: My things\./);
  } finally { fs.rmSync(folder, { recursive: true, force: true }); }
  assert.equal(r.tool.do, 'forget');
  // said only when something did go to the company, and never beside "there were no questions"
  const asked = { ...CLOUD, talk }, told = async (c) => (await touch.run({ do: 'forget' }, context('x', c), [])).reply, was = sent.toCompany;
  sent.toCompany = false; assert.doesNotMatch(await told(asked), /already sent/);
  sent.toCompany = true; assert.match(await told(asked), /already sent to OpenAI can't/); assert.doesNotMatch(await told(CLOUD), /already sent/);
  sent.toCompany = was;
  assert.match((await touch.run({ do: 'forget' }, context('x', { logText: true, talk: [{ role: 'user', content: 'a' }] }), [])).reply, /window on the computer still shows/);
  const only = context('new conversation', { talk }), n = await touch.run({ do: 'new' }, only);
  assert.equal(only.forgot, 1); assert.equal(n.tool.do, 'new'); assert.doesNotMatch(n.reply, /log files/);
});

/** The tools with everything they draw; asked holds the questions a tap asked. */
function setUp(more = {}) {
  const g = { drawn: [], home: 0, asked: [], begun: [], forgot: 0 };
  g.tools = makeTools({ draw: (s) => g.drawn.push(s), home: () => { g.home++; }, now: () => 1e6, ask: (t) => { g.asked.push(t); g.tools.away(); }, finish: (what) => { if (what) g.begun.push(what); }, forgot: () => { g.forgot++; }, ...more });
  Object.defineProperty(g, 'screen', { get: () => g.drawn.at(-1) });
  return g;
}
const fits = (text) => {
  const lines = text.split('\n');
  assert.ok(lines.length <= LINES, `${lines.length} lines:\n${text}`);
  for (const l of lines) assert.ok(widthOf(l) <= LINE_WIDTH, `${widthOf(l)} wide: ${l}`);
  assert.ok(new TextEncoder().encode(text).length <= 999);
};

test('help on the glasses: swipes choose, a tap asks the example or lets its end be said, and every screen fits', async () => {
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
        if (item.start !== undefined) { assert.match(g.screen, /Tap: say it|轻点：说出来|輕點：說出來/); g.tools.tap(); assert.equal(g.begun.at(-1).say, item.say); assert.deepEqual(g.asked, []); }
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
    else if (['forget', 'new'].includes(touchRequest(i.say)?.do)) assert.equal(i.start, '', i.say);
    if (i.lines) assert.match(i.say, /touchpad|触控板/, 'the only page of text');
  }
  const { tool } = await touch.run({ do: 'help' }, context()), g = setUp();
  const time = tool.groups.findIndex((x) => x.id === 'time');
  g.tools.take(tool); for (let i = 0; i < time; i++) g.tools.down();
  g.tools.tap(); g.tools.tap(); assert.deepEqual(g.asked, ['Set a timer for five minutes']);
  g.tools.take(tool); g.tools.close(); assert.equal(g.home, 1, 'a double tap closes it');
});

test("another feature's sentences are listed: a whole one is asked by a tap, one with a gap is ended by the person", async () => {
  const other = { says: [{ en: 'Read my notes', zh: '读我的笔记', command: true, about: { en: 'What you kept.', zh: '你保存的。' } }, { en: 'Remember that ...', zh: '记住……' }] };
  const items = helpItems(context(), [other]), [a, b] = ['Read my notes', 'Remember that ...'].map((s) => items.find((i) => i.say === s));
  assert.ok(a && !a.lines && a.about === 'What you kept.'); assert.equal(b.start, 'Remember that ...'); assert.ok(b.about && !b.lines); assert.ok(helpItems(context('帮助'), [other]).some((i) => i.say === '读我的笔记'));
});

test('what other features keep is named by number, and help leaves out what is switched off', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-held-')), kept = FEATURES.find((f) => f.name === 'kept'), file = path.join(folder, 'remembered.json');
  try {
    const ctx = Object.assign(context(), { folder }), offers = () => helpItems(ctx).map((i) => i.say).join();
    assert.doesNotMatch(offers(), /park/); assert.equal(kept.held(ctx), null);
    fs.writeFileSync(file, JSON.stringify({ on: true, items: [{ id: 'a1', text: 'my secret', at: 1 }] }));
    assert.match(offers(), /Where did I park/); const said = (await heldLines(ctx)).join('\n'); assert.match(said, /1 thing you asked it to keep/); assert.doesNotMatch(said, /secret|Nothing you said/);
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

const starter = async (saved) => { const kept = []; const f = makeFirst({ load: async () => saved, save: (t) => { kept.push(t); } }); await f.start(); return Object.assign(f, { kept }); };
const A = 'Because.', HOLD = 'Tip: hold to speak, let go to send.';

test('the first question is guided, once', async () => {
  const f = await starter('');
  assert.match(f.ready('Local AI ready.'), /Your first question:[\s\S]*Why is the sky blue/); fits(f.ready('Local AI with Work IQ ready.'));
  assert.match(f.listening(false), /Why is the sky blue[\s\S]*tap to send/); assert.match(f.listening(true), /Let go to send/);
  f.silent(); assert.match(f.ready('R'), /first question/, 'not over until something was answered');
  assert.equal(f.answered(A), HOLD); assert.equal((await starter('')).answered(A, { byHold: true }), 'Tip: ask "What can you do?"', 'who holds already need not be told');
  assert.equal(f.ready('R'), 'R\nTap to talk.');
  const later = await starter(f.kept.at(-1)); assert.equal(later.ready('R'), 'R\nTap to talk.', 'not at the next start');
  assert.doesNotMatch(f.kept.join(), /why|Because/, 'nothing that was said is kept');
  later.again(); assert.match(later.ready('R'), /first question/, 'asked for again');
  for (const lang of ['zh', 'zh-Hant']) { const z = await starter(null); assert.match(z.ready('Local AI ready.', lang), /天空/); fits(z.ready('Local AI ready.', lang)); fits(z.listening(false, lang)); }
});

test('without a way to remember, there is no guide and there are no tips', async () => {
  for (const saved of [true, 'unknown', '[]', '{"x":1}', 'null', 5]) { const f = await starter(saved); assert.equal(f.ready('R'), 'R\nTap to talk.', String(saved)); assert.equal(f.answered(A), ''); f.used('hold'); f.opened({ kind: 'timer' }); assert.equal(f.again(), false); }
  const broken = makeFirst({ load: async () => { throw new Error('no'); } }); await broken.start(); assert.equal(broken.answered(A), '');
});

test('three tips, once each; none where there is no room, under a question, or for what is known; an old saved state loads', async () => {
  const f = await starter('{"asked":true,"tips":{}}');
  assert.equal(f.answered(A, { fits: false }), ''); assert.equal(f.answered('Which one do you mean?'), ''); assert.equal(f.answered('你说的是哪一个？'), '');
  assert.deepEqual([1, 2, 3, 4].map(() => f.answered(A)), [HOLD, 'Tip: ask "What can you do?"', 'Tip: double tap closes an answer.', '']);
  assert.equal((await starter(f.kept.at(-1))).answered(A), '', 'nor after the next start');
  for (const lang of ['en', 'zh', 'zh-Hant']) { const g = await starter('{"asked":true,"tips":{}}'); for (let i = 0; i < 3; i++) { const tip = g.answered(A, { lang }); assert.ok(tip && widthOf(tip) <= LINE_WIDTH, tip); } }
  const known = await starter('{"asked":true,"tips":{}}'); known.used('hold'); known.opened({ kind: 'touch', do: 'help' }); assert.equal(known.answered(A), 'Tip: double tap closes an answer.');
  // as CanUEven 1 kept it: seven tips, -1 for used, 1 or 2 for how often it was shown
  const old = await starter('{"asked":true,"tips":{"hold":2,"timer":-1,"help":1,"list":2,"mandarin":-1,"forget":1},"closed":2}');
  assert.equal(old.ready('R'), 'R\nTap to talk.'); assert.equal(old.closes(), true); assert.equal(old.answered(A), 'Tip: double tap closes an answer.'); assert.equal(old.answered(A), '');
});

test('hearing nothing twice in a row says what to do differently', async () => {
  const f = await starter(''); assert.equal(f.silent(), ''); assert.match(f.silent(), /Wait for "Listening/); f.answered(A); assert.equal(f.silent(), ''); assert.match(f.silent('zh'), /正在听/);
});

test('a sentence that Help begins is put together with its end, however much of it was said', () => {
  const en = 'Make me an app that ...', zh = '给我做一个……的应用';
  for (const said of ['Counts my push-ups', 'counts my push-ups', 'app that counts my push-ups', 'Make me an app that counts my push-ups']) assert.equal(finished(en, said), 'Make me an app that counts my push-ups');
  for (const said of ['数俯卧撑', '数俯卧撑。', '数俯卧撑的应用', '给我做一个数俯卧撑的应用']) assert.equal(finished(zh, said), '给我做一个数俯卧撑的应用');
  assert.equal(finished('How do I say in Mandarin: ...', 'Where is the station?'), 'How do I say in Mandarin: Where is the station?'); assert.equal(finished('', 'forget everything'), 'forget everything');
});

test('Home: the steps tick themselves off, and the one that is stuck says why', () => {
  const now = 1e9, ok = { ok: true }, wifi = { targets: [{ kind: 'wifi' }], phoneSeenAt: 0 };
  const at = (facts) => { const s = setupSteps({ health: ok, pc: wifi, setup: { glasses: '', asked: '' }, now, ...facts }); const n = s.findIndex((x) => x.state !== 'ok'); assert.ok(s.slice(n + 1).every((x) => n < 0 || (!x.detail && !x.state)), 'only one step at a time'); return n < 0 ? 'done' : `${n + 1} ${s[n].state} ${s[n].detail}`; };
  const here = { ...wifi, phoneSeenAt: now - 5000 };
  assert.match(at({ health: null }), /^1 bad/); assert.match(at({ health: { ok: false, llm: { starting: true } } }), /^1 busy/);
  assert.match(at({}), /^2 +Scan the code/); assert.match(at({ codeFor: 235000 }), /^2 +Scan the code/, 'signing in at Even takes minutes'); assert.match(at({ codeFor: 245000 }), /^2 bad .*firewall/);
  assert.match(at({ pc: { ...wifi, phoneOldCodeAt: now - 9000 } }), /^2 bad .*old code/); assert.match(at({ pc: { ...here, phoneOldCodeAt: now - 9000 } }), /^3/, 'the right code came after it');
  assert.match(at({ pc: { ...wifi, encryptedOnly: true, phoneRefusedAt: now - 9000 } }), /^2 bad .*Work IQ/); assert.match(at({ pc: { targets: [], localOnly: true } }), /^2 bad .*only to this computer/);
  assert.match(at({ pc: { ...wifi, phoneSeenAt: now - 200000 }, setup: { glasses: 'glasses', asked: 'answered' } }), /^2 +It was connected before/);
  assert.match(at({ pc: here }), /^3 +Put the glasses on/); for (const [g, why] of [['browser', /ordinary browser/], ['refused', /did not take it/], ['lost', /lost the glasses/]]) assert.match(at({ pc: here, setup: { glasses: g, asked: '' } }), why);
  const on = (asked) => at({ pc: here, setup: { glasses: 'glasses', asked } });
  assert.match(on(''), /^4 +Tap/); assert.match(on('microphone'), /^4 bad .*Allow the microphone/); assert.match(on('silent'), /heard nothing/); assert.match(on('failed'), /got no answer[\s\S]*Try it/); assert.equal(on('answered'), 'done');
});

test("Home: the phone's browser got through and no Even app followed", () => {
  const now = 1e9, min = 60000, wifi = { targets: [{ kind: 'wifi' }], phoneSeenAt: now - 5 * min };
  const second = (setup, pc = {}) => setupSteps({ health: { ok: true }, pc: { ...wifi, ...pc }, setup: { glasses: 'browser', asked: '', ...setup }, codeFor: 1e6, now })[1];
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
  assert.match((await say('forget everything')).reply, /last question and its answer are gone/); assert.match((await say('what do you hold')).reply, /No questions are remembered/);
  assert.equal(asked, 1); assert.ok(!log.includes('what comes after three') && !/what do you hold/.test(log), 'the log has no words'); assert.match(log, /-> touch/);
  assert.deepEqual(fs.existsSync(path.join(dir, 'kept')) ? fs.readdirSync(path.join(dir, 'kept')) : [], ['forgot-at'], 'nothing you said is written down, only when you said "forget everything"');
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
  assert.match((await say('what do you hold')).reply, /No questions are remembered/);
});

test('bridge: an app being built is named, and stays', async () => {
  const slow = slowly(); await say('create a ping pong game'); await slow.asked;
  assert.match((await say('what do you hold')).reply, /1 app\b/); assert.match((await say('forget everything')).reply, /1 app\b/); slow.go();
});

test('bridge: a phone that comes with an old code is noticed; this computer with a wrong key is not', async () => {
  assert.equal((await call('GET', '', { key: 'x'.repeat(32) })).status, 404); assert.equal((await call('GET', 'pc')).json.phoneOldCodeAt, 0);
  assert.equal((await call('GET', '', { ...phone(), key: 'x'.repeat(32) })).status, 404); assert.ok((await call('GET', 'pc')).json.phoneOldCodeAt > 0);
});
test('"forget everything" counts the apps that are there after it, with where to delete them: none, one and three', async () => {
  for (const [apps, stays] of [[0, null], [1, /Still on the computer: 1 app\. Delete it there: Apps\./], [3, /Still on the computer: 3 apps\. Delete them there: Apps\./]]) {
    const r = await touch.run({ do: 'forget' }, context('forget everything', { apps }), []);
    if (stays) assert.match(r.reply, stays); else assert.doesNotMatch(r.reply, /\bapps?\b/);
    assert.doesNotMatch(r.reply, /gone: the app/);
  }
});
