// "Write a reply to Priya: yes", "Put that on my computer" and what is said about a draft: what is
// taken, in exactly which words, and what has to stay an ordinary question.
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { deskRequest, draftChange } from '../features/desk-said.mjs';
import { FEATURES, featureFor } from '../features/index.mjs';
import { SAYINGS } from '../glasses/sayings.js';
import { EN, ZH } from './fixtures/desk-questions.mjs';

const write = (form, to, say = '', { tone = '', in: language = '' } = {}) => ({ do: 'write', form, to, say, tone, in: language });
const takes = (list) => { for (const [said, want] of list) assert.deepEqual(deskRequest(said), want, said); };
const YES = 'yes, but only from March';

test('a reply, message, text, email or note to somebody, in English', () => takes([
  // who, and what it should say after a colon, a comma, a full stop, a dash or nothing at all
  ['Write a reply to Priya: yes, but only from March', write('reply', 'Priya', YES)],
  ['Write a reply to Priya: yes, but only from March.', write('reply', 'Priya', `${YES}.`)],
  ['Write a reply to Priya, yes, but only from March', write('reply', 'Priya', YES)],
  ['Write a reply to Priya. Yes, but only from March', write('reply', 'Priya', 'Yes, but only from March')],
  ['Write a reply to Priya — no thanks', write('reply', 'Priya', 'no thanks')],
  ['Write a reply to Priya - no thanks', write('reply', 'Priya', 'no thanks')],
  ['write a reply to priya yes but only from March', write('reply', 'priya', 'yes but only from March')],
  ['Write a reply to Priya I am running late', write('reply', 'Priya', 'I am running late')],
  ['Write a message to my sister happy birthday', write('message', 'my sister', 'happy birthday')],
  ['Write a message to him: "See you at 8"', write('message', 'him', 'See you at 8')],
  ['Write a message to Tom: are you coming?', write('message', 'Tom', 'are you coming?')],
  // nothing said yet: the glasses ask
  ['Write a reply to Priya', write('reply', 'Priya')], ['write a reply to priya', write('reply', 'priya')], ['Write a reply to Priya:', write('reply', 'Priya')],
  ['Please write a reply to Priya.', write('reply', 'Priya')], ['Can you write a reply to Priya, please?', write('reply', 'Priya')], ['Write a reply', write('reply', '')], ['Write an email', write('email', '')],
  ['Write a message to Priya and send it', write('message', 'Priya')],
  ['Help me write a reply to my boss', write('reply', 'my boss')], ['Write a text to Mom', write('text', 'Mom')], ['Compose an email to the landlord', write('email', 'the landlord')],
  // "saying", "that says", "telling her", "to say", "about"
  ['Write a message to Priya saying dinner is at eight', write('message', 'Priya', 'dinner is at eight')], ['Write a message to Priya that says dinner is at eight', write('message', 'Priya', 'dinner is at eight')],
  ["Write a text to Mom telling her that I'm on my way", write('text', 'Mom', "I'm on my way")], ['Write a text to Mom telling her I’m on my way', write('text', 'Mom', 'I’m on my way')],
  ["Draft an answer to Tom to say I can't come", write('reply', 'Tom', "I can't come")], ['Write a message to Tom that the meeting moved to Friday', write('message', 'Tom', 'the meeting moved to Friday')],
  ['Write an email to my boss to ask for a day off', write('email', 'my boss', 'ask for a day off')], ['Write a message to Priya asking her if she can come', write('message', 'Priya', 'asking her if she can come')],
  ['Write a note to my landlord about the boiler', write('note', 'my landlord', 'about the boiler')], ['Write a message to Priya and say yes', write('message', 'Priya', 'yes')],
  ["Write a reply saying I can't come", write('reply', '', "I can't come")], ["Write an email telling my boss I'm sick", write('email', 'my boss', "I'm sick")], ["Write a message: I'm late", write('message', '', "I'm late")],
  ['Can you write a message to my landlord saying the boiler is broken?', write('message', 'my landlord', 'the boiler is broken')], ['Can you write a message to Tom: are you coming?', write('message', 'Tom', 'are you coming?')],
  // who it can be
  ['Write a polite email to Dr. Smith, saying I am late', write('email', 'Dr. Smith', 'I am late', { tone: 'formal' })], ['Write a message to Priya and Tom: hi', write('message', 'Priya and Tom', 'hi')], ['Write a message to Tom, Priya and Ann: hi', write('message', 'Tom, Priya and Ann', 'hi')],
  ['Write a message to the team: we start at nine', write('message', 'the team', 'we start at nine')], ["Write a reply to Priya's message: yes", write('reply', 'Priya', 'yes')], ['Write a reply to Tom from work: yes', write('reply', 'Tom from work', 'yes')], ["Write a message to Sam's mother: thank you", write('message', "Sam's mother", 'thank you')],
  ['Write an email to Anna van der Berg: yes', write('email', 'Anna van der Berg', 'yes')], ['Write a reply to 小李: yes', write('reply', '小李', 'yes')],
  // other ways to begin
  ['Reply to Priya: yes', write('reply', 'Priya', 'yes')], ['Reply to Priya yes, but only from March', write('reply', 'Priya', YES)], ['Answer Priya: yes', write('reply', 'Priya', 'yes')], ['Reply to my landlord, I will pay on Friday', write('reply', 'my landlord', 'I will pay on Friday')],
  ['Write Priya a message saying hello', write('message', 'Priya', 'hello')], ["Write my boss an email: I'm sick", write('email', 'my boss', "I'm sick")], ['Write back to Priya: yes', write('reply', 'Priya', 'yes')], ["Write to Priya that I'm late", write('message', 'Priya', "I'm late")],
  ['Write a reply to Priya colon yes', write('reply', 'Priya', 'yes')], ['Draft an email to Tom about the budget and put it on my computer', write('email', 'Tom', 'about the budget')],
  ['Write a reply to Priya: thanks', write('reply', 'Priya', 'thanks')], ['回复小李：谢谢', write('reply', '小李', '谢谢')],
  // how it should sound, and in which language
  ['Can you write me a short friendly reply to Priya: yes', write('reply', 'Priya', 'yes', { tone: 'friendly' })], ['Write a quick response to Priya: yes', write('reply', 'Priya', 'yes', { tone: 'short' })], ['Write a formal text message to Tom: yes', write('text', 'Tom', 'yes', { tone: 'formal' })], ['Write a message to Priya. Make it short.', write('message', 'Priya', '', { tone: 'short' })],
  ['Write a thank-you note to Priya for the flowers', write('note', 'Priya', 'thank you for the flowers')], ['Write a thank you note to Priya', write('note', 'Priya', 'thank you')],
  ['Write a message to the team in Chinese: the meeting moved', write('message', 'the team', 'the meeting moved', { in: 'zh' })], ['Write a reply in English to 小李: yes', write('reply', '小李', 'yes', { in: 'en' })], ['Write a reply to Priya in Mandarin', write('reply', 'Priya', '', { in: 'zh' })],
  ['Write a Chinese reply to Priya: yes', write('reply', 'Priya', 'yes', { in: 'zh' })], ['Write a reply to Priya: yes, in Chinese', write('reply', 'Priya', 'yes', { in: 'zh' })],
]));

const send = (form, to, say = '', more) => ({ ...write(form, to, say, more), send: true });

test('an order that sounds like sending is taken and marked, so that it is written and never sent', () => takes([
  ['Send Priya a message saying yes, but only from March', send('message', 'Priya', YES)], ['send a text to Mum: I\'m late', send('text', 'Mum', "I'm late")], ["Text Tom that I'll be ten minutes late", send('text', 'Tom', "I'll be ten minutes late")],
  ['email my landlord about the boiler', send('email', 'my landlord', 'about the boiler')], ['message Sam saying thanks', send('message', 'Sam', 'thanks')], ['tell Priya that the meeting moved', send('message', 'Priya', 'the meeting moved')],
  ['Can you send Priya a message?', send('message', 'Priya')], ['Send Priya a message', send('message', 'Priya')], ['send priya a message', send('message', 'priya')], ['Send a message to Priya: yes', send('message', 'Priya', 'yes')], ['Send a text to Mom saying I\'m on my way', send('text', 'Mom', "I'm on my way")],
  ['Send an email to my boss', send('email', 'my boss')], ['Please send him a text.', send('text', 'him')], ['Send my boss an email: I\'m sick', send('email', 'my boss', "I'm sick")], ['Send a quick message to Priya: yes', send('message', 'Priya', 'yes', { tone: 'short' })],
  ['Send a reply to Priya: yes', send('reply', 'Priya', 'yes')], ['Send a message to Priya in Chinese: yes', send('message', 'Priya', 'yes', { in: 'zh' })], ['Send an email to Tom about the budget', send('email', 'Tom', 'about the budget')], ['Send a WhatsApp message to Mom: hi', send('message', 'Mom', 'hi')],
  ["Text Priya that I'm late", send('text', 'Priya', "I'm late")], ["Text Mum I'm on my way", send('text', 'Mum', "I'm on my way")], ['Message Priya: yes', send('message', 'Priya', 'yes')], ['Email Tom', send('email', 'Tom')], ['Text my sister happy birthday', send('text', 'my sister', 'happy birthday')],
  ["Tell Priya I'm late", send('message', 'Priya', "I'm late")], ['Tell Priya: yes, but only from March', send('message', 'Priya', YES)], ['Tell my landlord that the boiler is broken', send('message', 'my landlord', 'the boiler is broken')], ["Can you tell Tom I'm late?", send('message', 'Tom', "I'm late")],
  // the service is not part of the name
  ['Send a message to Priya on WhatsApp: hi', send('message', 'Priya', 'hi')], ['Send Priya a message in Slack saying hi', send('message', 'Priya', 'hi')], ['message Sam on Teams saying thanks', send('message', 'Sam', 'thanks')], ['tell Priya on Slack that the meeting moved', send('message', 'Priya', 'the meeting moved')], ['Send Tom Smith a message on Microsoft Teams', send('message', 'Tom Smith')],
  // Chinese
  ['给小李发消息说我晚点到', send('message', '小李', '我晚点到')], ['发短信给妈妈：我到了', send('text', '妈妈', '我到了')], ['告诉小李会议改到三点', send('message', '小李', '会议改到三点')], ['告诉小明明天见', send('message', '小明', '明天见')], ['告诉小李我晚点到', send('message', '小李', '我晚点到')], ['发消息给小李', send('message', '小李')], ['给小李发个消息', send('message', '小李')],
  ['给妈妈发个短信说我晚点到', send('text', '妈妈', '我晚点到')], ['傳訊息給小李', send('message', '小李')], ['帮我给王老师发一封邮件，说我明天请假', send('email', '王老师', '我明天请假')], ['能不能给小李发消息？', send('message', '小李')], ['请告诉我的房东：暖气坏了', send('message', '我的房东', '暖气坏了')], ['给小李发微信说到了', send('message', '小李', '到了')], ['在Slack上给小李发消息说好的', send('message', '小李', '好的')],
]));

test('the same in Chinese, simplified and traditional, in the characters as they were said', () => takes([
  ['给小李写个回复：可以，但要从三月开始', write('reply', '小李', '可以，但要从三月开始')], ['給小李寫個回覆：可以，但要從三月開始', write('reply', '小李', '可以，但要從三月開始')], ['给小李写个回复，可以，但要从三月开始', write('reply', '小李', '可以，但要从三月开始')],
  ['给小李写个回复', write('reply', '小李')], ['給小李寫個回覆。', write('reply', '小李')], ['帮我给房东写封邮件', write('email', '房东')], ['回复小李：可以', write('reply', '小李', '可以')], ['回覆小李：可以', write('reply', '小李', '可以')],
  ['帮我回复小李说可以', write('reply', '小李', '可以')], ['请回复一下小李', write('reply', '小李')], ['回复小李可以但要从三月开始', write('reply', '小李', '可以但要从三月开始')], ['回复 Tom Smith：好的', write('reply', 'Tom Smith', '好的')],
  ['写封邮件给王老师，说我明天请假', write('email', '王老师', '我明天请假')], ['寫封郵件給王老師說我明天請假', write('email', '王老師', '我明天請假')], ['写条短信给妈妈：我晚点到', write('text', '妈妈', '我晚点到')],
  ['请帮我用英文给王老师写一封正式的邮件，说我明天请假', write('email', '王老师', '我明天请假', { tone: 'formal', in: 'en' })], ['给Tom写个英文回复：可以', write('reply', 'Tom', '可以', { in: 'en' })], ['用中文回复小李：可以', write('reply', '小李', '可以', { in: 'zh' })],
  ['给我的房东写个便条，关于暖气', write('note', '我的房东', '关于暖气')], ['给小李和小王写条消息，告诉他们晚上八点吃饭', write('message', '小李和小王', '晚上八点吃饭')], ['回复小李的消息：可以', write('reply', '小李', '可以')], ['写个回复：可以', write('reply', '', '可以')], ['帮我写一封给房东的邮件，说暖气坏了', write('email', '房东', '暖气坏了')], ['我想回复小李：可以', write('reply', '小李', '可以')],
  ['给小李写个友好的回复：可以', write('reply', '小李', '可以', { tone: 'friendly' })],
]));

test('"put that on my computer", as people say it', () => {
  for (const said of ['Put that on my computer', 'Put that on my computer.', 'put it on the computer', 'Can you put this on my computer, please?', 'Send the answer to my laptop', 'Send your last answer to the computer.', 'Copy that to my PC', 'Move it over to my desktop', 'Save that on my computer', 'Leave that on my computer for me', 'Place that on my computer now',
    'Put on my computer what you just said', 'Put that on my computer, thanks', 'Put that on my computer so I can copy it',
    '把这个放到电脑上', '把这个放到我的电脑上', '放到我的电脑上', '放到我的电脑上。', '把刚才的回答放到电脑上', '發到我的電腦', '把這個放到我的電腦上', '請把剛才的回答傳到電腦上', '把你的回答保存到电脑里', '能不能把这个放到我的电脑上？', '把答案复制到电脑上，谢谢'])
    assert.deepEqual(deskRequest(said), { do: 'that' }, said);
});

test("the person's own words for the computer", () => takes([
  ['Put on my computer: call the plumber at nine.', 'call the plumber at nine.'], ['put on my computer call the plumber at nine', 'call the plumber at nine'], ['Put on my computer, call the plumber at nine', 'call the plumber at nine'], ['Put on my computer. Call the plumber.', 'Call the plumber.'],
  ['Put this on my computer: milk, eggs', 'milk, eggs'], ['Put this on my computer. Call the plumber.', 'Call the plumber.'], ['Put on my computer that the plumber comes at nine', 'the plumber comes at nine'], ['Put on my computer: how do I bake bread?', 'how do I bake bread?'], ['Leave a note on my computer: buy milk', 'buy milk'], ['Write on my laptop: Buy Milk', 'Buy Milk'],
  ['Put on my computer: write a reply to Priya', 'write a reply to Priya'], ['Put on my computer: “see you”', 'see you'], ['Put on my computer: one\ntwo', 'one\ntwo'],
  ['Put on my computer', ''], ['Put on my computer:', ''], ['Put this on my computer:', ''],
  ['放到我的电脑上：明天九点打电话', '明天九点打电话'], ['放到我的電腦上：買牛奶', '買牛奶'], ['把這個放到電腦上：買牛奶', '買牛奶'], ['放到我的电脑上，明天九点打电话', '明天九点打电话'], ['放到我的电脑上明天九点给水管工打电话', '明天九点给水管工打电话'], ['在我的电脑上写：买牛奶', '买牛奶'], ['放到我的电脑上：', ''],
].map(([said, text]) => [said, { do: 'own', text }])));

const ctx = (text, about = null) => ({ text, zh: /\p{Script=Han}/u.test(text), lang: 'en', typed: true, about, tools: true, folder: path.join(os.tmpdir(), 'canueven-no-folder-here'), appsFolder: path.join(os.tmpdir(), 'canueven-no-apps-here'), script: (t) => t, talk: () => [], features: FEATURES, cfg: { workIq: null }, later: (more = {}) => ctx(more.text ?? '') });

test('what only sounds like it stays an ordinary question', async () => {
  assert.ok(EN.length >= 60 && ZH.length >= 30 && EN.length + ZH.length >= 100);
  assert.equal(new Set([...EN, ...ZH]).size, EN.length + ZH.length, 'no sentence twice');
  const caught = [...EN, ...ZH].flatMap((s) => [s, `${s}.`, s.toLowerCase(), `Can you ${s}`]).filter((s) => !/^Can you .*[?？]$/u.test(s)).filter((s) => deskRequest(s));
  assert.deepEqual(caught, []);
  for (const said of [...EN, ...ZH]) assert.notEqual((await featureFor(said, ctx(said)))?.feature.name, 'desk', said);
  for (const said of [undefined, null, '', '  ', '.', '，', '😀', 42]) { assert.equal(deskRequest(said), null); assert.equal(draftChange(said), null); }
});

test('the examples of every other feature are not taken', () => {
  const says = FEATURES.filter((f) => f.name !== 'desk').flatMap((f) => (typeof f.says === 'function' ? f.says(ctx('help')) : f.says ?? []));
  assert.ok(says.length > 10);
  for (const s of says) for (const said of [s.en, s.zh]) assert.equal(deskRequest(said), null, said);
  for (const s of SAYINGS) for (const { say } of Object.values(s.words)) for (const said of say) assert.equal(Boolean(deskRequest(said)), s.by === 'desk', said);
});

test('what is said about a draft', () => {
  for (const [how, list] of Object.entries({
    shorter: ['Shorter', 'shorter please', 'Make it shorter.', 'Can you make it a bit shorter?', 'too long', "It's too long", 'more concise', 'Shorten it', '短一点', '再短一點', '太长了', '写短一点'],
    friendlier: ['friendlier', 'Make it friendlier', 'warmer', 'Make the message nicer', 'less formal', 'That sounds too cold', '亲切一点', '親切一點', '友好一点', '更热情一点'],
    formal: ['more formal', 'Make it formal', 'more polite', 'too casual', '正式一点', '禮貌一點'],
    english: ['in English', 'English please', 'Say it in English', 'translate it into English', '用英文', '用英文写', '翻译成英文'],
    mandarin: ['in Mandarin', 'in Chinese', 'Write it in Chinese, please', '用中文', '用中文寫', '改成中文'],
  })) for (const said of list) assert.deepEqual(draftChange(said), { how }, said);
  for (const [said, words = said] of [['add that I am away on Monday'], ['Can you add that I’m away on Monday?', 'add that I’m away on Monday'], ['Add that the appointment is on Friday.', 'Add that the appointment is on Friday'], ['add my phone number'], ['Add a thank you at the end'], ['leave out the first sentence'], ['Remove the last sentence, please.', 'Remove the last sentence'],
    ['change March to April'], ['replace Monday with Tuesday'], ['say it is only for two weeks'], ["say I'm sorry"], ['say sorry'], ['without the thanks'], ['tell her that I miss her'], ["don't mention the money"], ['make it Tuesday'], ['April, not March'], ['use her first name'], ['start with a greeting'], ['translate it into Spanish'], ['try again'], ['shorter and friendlier'], ['Actually, make it April', 'make it April'], ['end it with thanks'],
    ['加上我星期一不在'], ['加上我星期一不在。', '加上我星期一不在'], ['去掉第一句'], ['把三月改成四月'], ['請把三月改成四月', '把三月改成四月'], ['说我只能待两个星期'], ['不要提钱'], ['告诉他我很抱歉'], ['不是三月，是四月'], ['加一句谢谢'], ['重写']])
    assert.deepEqual(draftChange(said), { how: 'words', words }, said);
});

test('a question about something else is not a change to the draft', () => {
  for (const said of ['What is the capital of France?', 'what time is it', 'add milk to my shopping list', 'Add butter to the list', 'add that to my shopping list', 'add that to my calendar', 'Add an appointment on Friday', 'add 5 and 3', 'add milk', 'set a timer', 'Set a timer for ten minutes', 'delete the timer', 'remove milk from the list', 'delete everything', 'delete that', 'forget that', 'forget everything', 'keep that',
    'change 50 dollars to euros', 'change the subject', 'say hello in French', 'How do you say it in Spanish?', 'say that again', 'say cheese', 'tell me a joke', 'tell me more', 'make it stop', 'make it louder', 'make me an app', 'Make a packing list', 'take out the trash', 'how do I make it shorter', 'why is it too long', 'Who is shorter, Tom or Ann?', 'What is Chinese New Year?', 'without a doubt, who won?',
    'Remind me in an hour to call home', 'Remember that I parked on level 3', 'translate', 'help', 'yes', 'no', 'thanks', 'why not', 'maybe, not sure', 'Write a reply to Priya: yes', 'Put that on my computer', 'cut the grass', 'where did I park',
    '法国的首都是哪里', '现在几点', '把牛奶加到清单里', '把一百美元换成人民币', '说个笑话', '十分钟计时', '删除所有对话', '忘掉一切', '加上五是多少', '换个话题', '为什么这么短', '怎么改成英文', '放到我的电脑上', '谢谢'])
    assert.equal(draftChange(said), null, said);
});

test('near misses that were once taken or missed', () => {
  takes([
    ['Write a reply to Mrs Chen from accounting: approved', write('reply', 'Mrs Chen from accounting', 'approved')], ['Write a reply to Tom Smith at Acme: yes', write('reply', 'Tom Smith at Acme', 'yes')],
    ['写给小李：可以', write('message', '小李', '可以')], ['寫給王老師：我明天請假', write('message', '王老師', '我明天請假')], ['写给妈妈，我晚点到', write('message', '妈妈', '我晚点到')],
    ['Write a reply to Priya: yes and remind me at five', write('reply', 'Priya', 'yes and remind me at five')], ['Write a message to Tom: I am on Slack', write('message', 'Tom', 'I am on Slack')],
    ['Put on my computer buy milk and eggs', { do: 'own', text: 'buy milk and eggs' }], ['Put on my computer I need new tyres', { do: 'own', text: 'I need new tyres' }],
  ]);
  for (const said of ['Stick that on my computer', 'Pop this on my laptop', '放我电脑上', '放我的电脑里', '发我电脑上', '放到笔记本电脑里', '放到电脑桌面上']) assert.deepEqual(deskRequest(said), { do: 'that' }, said);
  for (const said of ['no, April', 'No, April.', 'no, April not March', 'not March, April', 'I said April', 'I meant April', 'no, I meant Tuesday', 'no, 5pm', 'no, april', 'I said Priya, not Tom'])
    assert.equal(draftChange(said)?.how, 'words', said);
  for (const said of ['no, thanks', 'no, stop', 'no, Thanks', 'no, never mind', 'not now, later', 'I said hello', 'I meant it', 'I said I would', 'I said April?', 'no, what is April', 'not really, no', 'no, Google it', 'did I say April', 'no way', 'not yet, sorry'])
    assert.equal(draftChange(said), null, said);
});

test('a long text costs no time', () => {
  const pieces = ['send a message to ', 'tell ', 'on Slack ', '告诉', '发消息给', ' ', 'a ', 'please ', 'can you ', 'write a reply to ', 'Priya ', 'Priya, ', 'short ', ', ', '.', '"', ':', '- ', 'add that ', 'to the ', 'Put on my computer ', '把', '放到电脑上', '给', '回复', '，', '的', '加上', '\n'];
  const starts = ['Send Priya a message ', 'Text Tom ', '告诉小李', '给小李发消息', '', 'Write a reply to Priya: ', 'Write a reply to Priya ', 'Write a ', 'Put on my computer ', 'Put this on my computer: ', 'make it ', '给小李写个回复：', '给小李写个回复', '回复', '放到我的电脑上', '把'];
  deskRequest('warm'); draftChange('up');
  for (const start of starts) for (const piece of pieces) for (const end of ['', 'x', '?']) {
    const text = (start + piece.repeat(Math.ceil(20000 / piece.length))).slice(0, 20000) + end, short = text.slice(0, 599) + end, from = performance.now();
    deskRequest(text); draftChange(text); draftChange(short);
    const took = performance.now() - from;
    assert.ok(took < 100, `${JSON.stringify(start + piece)}: ${Math.round(took)} ms`);
  }
  const words = 'and then we meet '.repeat(1200).trim();
  assert.equal(deskRequest(`Put on my computer: ${words}`).text, words); assert.equal(deskRequest(`Write a reply to Priya: ${words}`).say, words); assert.equal(deskRequest(`放到我的电脑上：${'买牛奶'.repeat(3000)}`).text.length, 9000);
});
