// The interpreter: what is asked for, how a model's reply is read, how things are said, what the
// computer answers and refuses, and what the glasses and the phone show (features/interpreter.mjs,
// features/languages.mjs, features/readings.mjs, glasses/interpreter.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import feature, { interpreterRequest, unlooped, readTranslation, looksRight, whoSpoke, numbersToCheck, sameWords, translationPrompt } from '../features/interpreter.mjs';
import { LANGUAGES, codeOf } from '../features/languages.mjs';
import { pieces } from '../features/readings.mjs';
import { toolRequest } from '../features/basics.mjs';
import { makeTools } from '../glasses/index.js';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';
import { rows, lost } from '../glasses/interpreter.js';
import { LINES, LINE_WIDTH, widthOf } from '../glasses/text.js';

const brief = (r) => r && [r.do, r.to, r.text].filter((x) => x !== undefined).join(' | ');
test('a clear request opens the interpreter, or shows one sentence', () => {
  for (const [said, want] of [
    ['Interpret Spanish.', 'start | es'], ['Interpreter Spanish', 'start | es'], ['Can you interpret French for me?', 'start | fr'], ['Start interpreting German', 'start | de'],
    ['Be my Italian interpreter', 'start | it'], ['interpret from Spanish to English', 'start | es'], ['interpret between English and Portuguese', 'start | pt'],
    ['Help me talk to someone who speaks Japanese', 'start | ja'], ['start the interpreter', 'choose'], ['Interpret Finish', 'choose'], ['Interprete French', 'start | fr'], ['Interpret Cantonese', 'start | '], ['interpret Farsi', 'start | fa'],
    ['How do I say in Mandarin: where is the station?', 'phrase | zh | where is the station?'], ['How do I say in Mandarin where is the station', 'phrase | zh | where is the station?'],
    ['How do you say where is the station in Mandarin?', 'phrase | zh | where is the station?'], ['How do I say, where is the station? In Mandarin.', 'phrase | zh | where is the station?'],
    ['How do you say thank you in Japanese?', 'phrase | ja | thank you'], ['Translate I am allergic to peanuts into Spanish', 'phrase | es | I am allergic to peanuts'],
    ["What's the Spanish word for bread?", 'phrase | es | bread'], ['say good morning in Korean', 'phrase | ko | good morning'],
    ['How do I say in Mandarin? Where is the station?', 'phrase | zh | Where is the station?'], ['How do I say in Spanish that I am allergic to nuts?', 'phrase | es | I am allergic to nuts'],
    ['翻译西班牙语', 'start | es'], ['西班牙語翻譯', 'start | es'], ['请当我的法语翻译', 'start | fr'], ['我要和说德语的人说话', 'start | de'], ['开始翻译', 'choose'], ['翻译粤语', 'start | '],
    ['谢谢用日语怎么说？', 'phrase | ja | 谢谢'], ['車站在哪裡用英文怎麼說？', 'phrase | en | 車站在哪裡'], ['用英语说：我要一杯水', 'phrase | en | 我要一杯水'], ['把我不吃猪肉翻译成法语', 'phrase | fr | 我不吃猪肉'],
  ]) assert.equal(brief(interpreterRequest(said)), want, said);
});

test('a question that only mentions a language stays a question', () => {
  for (const said of ['What does interpret Spanish mean?', 'How do I say no to my boss', 'How do people say hello in Japan', 'How many people speak Spanish', 'Translate this to Spanish',
    'How do you say it in French?', 'What is the most common surname in Spanish', 'How do I say hello in English', 'say hello', 'interpret this dream', 'How do I interpret a dream',
    'Who was the Spanish interpreter at the UN', 'Is Spanish hard to learn', 'how do you say cheese in French and Italian', 'What did he say in Spanish class', 'interpret the results',
    'how do I become a French interpreter', 'Interpret English', 'translate Spanish', 'What is Turkish delight', '西班牙语难学吗', '翻译是什么', '怎么学英语', '法语翻译工资多少', '他用英语怎么说的', '翻译中文', '', '  ',
    'Say something in Spanish', 'Say that again in Spanish', 'Translate the answer to Spanish', 'Translate your previous answer into French', 'Translate this sentence to Spanish', 'Translate everything you said to Spanish',
    'Say a poem in French', 'How do I say hello in Spanish and in French', '把上面的内容翻译成英语', '把刚才的答案翻译成英语', '把這段話翻譯成英文', '这个词用英语怎么说', '英语怎么说得更好', '日语怎么说才礼貌', '用英语怎么说', '那么法语怎么说',
    '用英语说一下', '用英语说一遍', '用英语说明牛顿定律', '用英语说说你的看法', '用英语说一个笑话',
  ]) assert.equal(interpreterRequest(said), null, said);
  for (const said of ['Interpret Spanish', 'How do I say five minutes in French', '翻译西班牙语']) assert.equal(toolRequest(said), null, said);
});

test('no sentence keeps the computer busy, also one that repeats itself as misheard speech does', () => {
  for (const said of ['interpret ' + 'english to '.repeat(50) + 'x', 'interpret ' + 'to english from '.repeat(30), `say${' '.repeat(590)}x`, 'how do i say in '.repeat(35), 'translate ' + 'in spanish '.repeat(50) + 'x',
    'say ' + ', '.repeat(290) + 'x', '用英语怎么说'.repeat(90), '翻译'.repeat(250), `把${'，'.repeat(500)}翻译`]) {
    const began = performance.now(); interpreterRequest(said); const took = performance.now() - began;
    assert.ok(took < 150, `${Math.round(took)} ms: ${said.slice(0, 40)}`);
  }
});

test('the languages: names in English and Chinese lead to the same one, and the fixed sentences are in its letters', () => {
  for (const l of LANGUAGES) {
    assert.equal(codeOf(l.en), l.code); assert.equal(codeOf(l.zh), l.code); assert.equal(codeOf(l.zh.replace(/语$/, '語')), l.code);
    for (const s of [l.intro, l.online, l.listening]) assert.match(s, l.script, l.en);
    assert.ok(l.intro.includes(l.listening) || l.intro.toLowerCase().includes(l.listening.toLowerCase()), `${l.en}: the introduction names the word that shows`);
    assert.equal(translationPrompt('x', l.code, l.code === 'en' ? 'es' : 'en').history.length, 4);
  }
});

test("the translation comes out of a model's reply however it is wrapped", () => {
  assert.equal(readTranslation('Hola.\n¿Dónde está la estación?\n(A question.)', 'es', 'Hello. Where is the station?'), 'Hola. ¿Dónde está la estación?');
  for (const [reply, to, want] of [['Sure! Hola', 'es', 'Hola'], ['Here is the translation: Hola', 'es', 'Hola'], ['¿Dónde está la estación?', 'es', '¿Dónde está la estación?'], ['"¿Dónde está?"', 'es', '¿Dónde está?'], ['Spanish: Hola', 'es', 'Hola'], ['Translation: Hola\n\n(This means hello.)', 'es', 'Hola'],
    ['Here is the translation:\n**Hola**', 'es', 'Hola'], ['中文：你好', 'zh', '你好'], ['The Spanish translation is: Hola', 'es', 'Hola'], ['“Hola” y “adiós”', 'es', '“Hola” y “adiós”'], ['', 'es', '']]) assert.equal(readTranslation(reply, to), want, reply);
});

test('nonsense is not taken for a translation', () => {
  assert.ok(looksRight('¿Dónde está la estación?', 'Where is the station?', 'en', 'es'));
  assert.ok(!looksRight('Where is the station?', 'Where is the station?', 'en', 'es'), 'the sentence itself');
  assert.ok(looksRight('Taxi', 'Taxi', 'en', 'fr'), 'one word can be the same');
  assert.ok(!looksRight('Where is the station', 'Где вокзал', 'ru', 'zh')); assert.ok(!looksRight('Chēzhàn zài nǎlǐ', 'Where is the station?', 'en', 'zh'), 'pinyin instead of characters');
  assert.ok(!looksRight('最近的药店在哪里，请你告诉我一下', 'Where is the nearest pharmacy?', 'en', 'ja'), 'Chinese instead of Japanese');
  assert.ok(!looksRight('Я allergic to peanuts.', 'I am allergic to peanuts.', 'en', 'ru')); assert.ok(looksRight('Меня зовут Anna.', 'My name is Anna.', 'en', 'ru'));
  assert.ok(!looksRight('식사来做시겠어요?', 'Shall we eat?', 'en', 'ko')); assert.ok(!looksRight('Mam na imię Anna. Jak masz na imię?', 'I lost my passport.', 'en', 'pl'), 'an example given back');
  for (const [text, source, from, to] of [['wifi密码是多少？', 'What is the wifi password?', 'en', 'zh'], ['我的邮箱是 anna@example.com', 'My email is anna@example.com', 'en', 'zh'], ['€15.', '15 euros.', 'en', 'es'], ['15.', 'Quince.', 'es', 'en'],
    ['¿Dónde está el baño?', "Where is the ladies' room?", 'en', 'es'], ['My name is Anna. What is your name?', 'Me llamo Ana. ¿Cómo se llama?', 'es', 'en'], ["I can't help you with that.", 'No puedo ayudarle con eso.', 'es', 'en']]) assert.ok(looksRight(text, source, from, to), text);
  for (const [text, source, from, to] of [['The station is down the street on the left.', 'Where is the station?', 'en', 'es'], ["I'm sorry, but I can't help with that.", 'Where can I buy a knife?', 'en', 'fr'], ['La estación está al lado de la plaza.', '¿Dónde está la estación?', 'es', 'en'],
    ['My name is Anna. What is your name?', 'Tengo hambre.', 'es', 'en']]) assert.ok(!looksRight(text, source, from, to), text);
  assert.ok(looksRight('15', '15', 'en', 'es')); assert.ok(!looksRight('', 'x', 'en', 'es'));
});

test('who spoke: the words count most, then what the glasses say, then whose turn it is', () => {
  const by = (language, ahead, role, turn = 'them') => whoSpoke({ language, ahead }, { mine: 'en', role, turn });
  assert.equal(by('en', 5, 'other'), 'me'); assert.equal(by('es', 5, 'self'), 'them'); assert.equal(by('es', 0.5, 'self'), 'me');
  assert.equal(by('es', 0.5, ''), 'them'); assert.equal(by(null, 0, '', 'me'), 'me'); assert.equal(by(null, 0, '', 'them'), 'them'); assert.equal(by(null, 0, 'self', 'them'), 'me');
});

test('numbers that are not in the translation are named, and words that were lost on the way back', () => {
  assert.deepEqual(numbersToCheck('El tren sale a las 9:15, vía 4', 'The train leaves at 9.15 from platform four'), ['4']);
  assert.deepEqual(sameWords('I am allergic to peanuts.', 'Estoy alérgico a la peanuts.', 'en'), ['peanuts']);
  assert.deepEqual(lost('I am allergic to peanuts.', 'I am allergic to almonds.'), ['peanuts']);
  for (const [said, back] of [['I am not allergic to peanuts', 'I am allergic to peanuts'], ["I can't eat this", 'I can eat this'], ['Do not cut it', 'Cut it']]) assert.equal(lost(said, back)[0], 'not', said);
  assert.deepEqual(lost("I can't eat meat", 'I cannot eat meat'), []); assert.deepEqual(lost('我不吃肉', '我吃肉', 'zh'), ['不']); assert.deepEqual(lost('这个好不好？', '这个好吗？', 'zh'), []);
  assert.deepEqual(lost('I lost my passport.', 'I lost my passports!'), []);
  assert.deepEqual(lost('The train leaves at 9:15.', 'The train leaves at 9:50.'), ['9:15']);
});

test('pinyin: words with an unusual reading, light syllables, and the tones of 不 and 一', () => {
  const say = (s) => pieces(s, 'zh').map((p) => p.say).join(' ');
  for (const [text, want] of [['车站在哪里？', 'chēzhàn zài nǎli'], ['車站在哪裡？', 'chēzhàn zài nǎli'], ['火车站在哪里？', 'huǒchēzhàn zài nǎli'], ['银行', 'yínháng'], ['我觉得不舒服', 'wǒ juéde bù shūfu'], ['不要', 'búyào'], ['我女儿十一岁', 'wǒ nǚér shíyī suì'], ['第一次', 'dìyīcì'],
    ['一月一号', 'yīyuè yīhào'], ['她长大了', 'tā zhǎngdà le'], ['这个多少钱', 'zhègè duōshaoqián'], ['谢谢', 'xièxie'], ['有空调吗？', 'yǒu kōngtiáo ma'], ['我没收到', 'wǒ méi shōudào'], ['我得到机场去', 'wǒ děi dào jīchǎng qù'], ['我得到了', 'wǒ dédào le'], ['我得走了', 'wǒ děi zǒu le'], ['我着凉了', 'wǒ zháoliáng le'], ['请系好安全带', 'qǐng jìhǎo ānquándài']]) assert.equal(say(text).replace(/ /g, '').replace(/’/g, ''), want.replace(/ /g, ''), text);
  assert.deepEqual(pieces('我要3个。', 'zh').map((p) => p.text).join(''), '我要3个。', 'nothing is lost');
});
test('other letters are written as they sound; what cannot be worked out is left out', () => {
  const say = (s, l) => pieces(s, l).map((p) => p.say).join(' ');
  assert.equal(say('안녕하세요. 감사합니다. 한국말 같이', 'ko'), 'annyeonghaseyo gamsahamnida hangungmal gachi');
  assert.equal(say('トイレはどこですか？', 'ja'), 'toire wa doko desu ka'); assert.equal(say('ありがとうございます', 'ja'), 'arigatō gozaimasu'); assert.equal(say('ちょっと待ってください', 'ja'), 'chotto matte kudasai');
  assert.equal(say('何ですか', 'ja'), 'nan desu ka'); assert.equal(say('日本人ではありません', 'ja').replace(/ /g, ''), 'nihonjindewaarimasen'); assert.equal(say('좋습니다', 'ko'), 'joseumnida');
  assert.equal(say('много дорого сегодня его', 'ru'), 'mnogo dorogo sevodnya yevo');
  assert.equal(say('Где аптека?', 'ru'), 'gde apteka'); assert.equal(say('Ευχαριστώ', 'el'), 'efcharistó'); assert.equal(say('Hola', 'es'), '');
  assert.ok(pieces('憂鬱', 'ja').every((p) => p.say === ''));
});

// ---- what the computer answers ----------------------------------------------------------
const answers = { es: '¿Dónde está la estación?', en: 'Where is the station?', zh: '车站在哪里？' };
function ctxFor({ cloud = false, zh = false, heard = [], reply, sttModel = 'Xenova/whisper-base', text = '', model = 'qwen2.5-1.5b-instruct' } = {}) {
  const got = { asked: [], heardAs: [], kept: [] };
  return Object.assign(got, {
    text, zh, lang: zh ? 'zh' : 'en', mark: '', cfg: { provider: { cloud, name: cloud ? 'OpenAI' : 'LM Studio', model: async () => ({ id: model }) }, sttMode: 'built-in', sttModel },
    script: async (t) => t, keepInTalk: (q, a) => got.kept.push([q, a]),
    hear: async (_pcm, languages) => { got.heardAs.push(languages); return heard.shift(); },
    write: async (p) => { got.asked.push(p); return reply ?? answers[Object.keys(answers).find((c) => p.want.startsWith(`Translate from ${{ en: 'Spanish', es: 'English', zh: 'English' }[c]} to ${{ en: 'English', es: 'Spanish', zh: 'Mandarin' }[c]}`))]; },
  });
}
const loud = Buffer.alloc(32000); for (let i = 8000; i < 24000; i += 2) loud.writeInt16LE(Math.round(9000 * Math.sin(i / 5)), i);
const hear = (ctx, more = {}) => feature.phone['POST interpret-hear'](ctx, { query: new URLSearchParams({ mine: 'en', them: 'es', turn: 'them', ...more }), body: loud });
const say = (ctx, body) => feature.phone['POST interpret-say'](ctx, { body });

test('a recording becomes the words of the one who spoke, in their language', async () => {
  let c = ctxFor({ heard: [{ text: ' ¿Dónde está?', language: 'es', ahead: 6 }] });
  assert.deepEqual(await hear(c), { heard: '¿Dónde está?', side: 'them' }); assert.deepEqual(c.heardAs, [['en', 'es']]);
  // unsure, and the glasses say it was the wearer: heard once more as English
  c = ctxFor({ heard: [{ text: 'Vera is de station', language: 'es', ahead: 0.3 }, { text: 'Where is the station', language: 'en', ahead: 0 }] });
  assert.deepEqual(await hear(c, { role: 'self' }), { heard: 'Where is the station', side: 'me' }); assert.deepEqual(c.heardAs[1], ['en']);
  c = ctxFor({ heard: [{ text: 'Hola', language: 'es', ahead: 0 }] });
  assert.equal((await hear(c, { side: 'them' })).side, 'them'); assert.deepEqual(c.heardAs, [['es']]);
  c = ctxFor({ heard: [{ text: 'Thank you.', language: 'en', ahead: 9 }] });
  assert.equal((await hear(c)).heard, 'Thank you.', 'between two people a thank-you counts');
  c = ctxFor({ heard: [{ text: '[Music]', language: 'en', ahead: 9 }] }); assert.equal((await hear(c)).heard, '');
  assert.deepEqual(await feature.phone['POST interpret-hear'](ctxFor(), { query: new URLSearchParams({ mine: 'en', them: 'es' }), body: Buffer.alloc(32000) }), { heard: '' });
  await assert.rejects(feature.phone['POST interpret-hear'](ctxFor(), { query: new URLSearchParams({ mine: 'en', them: 'xx' }), body: loud }), /two languages/);
  await assert.rejects(feature.phone['POST interpret-hear'](ctxFor(), { query: new URLSearchParams({ mine: 'en', them: 'es' }), body: Buffer.alloc(32000 * 32) }), /30 seconds/);
});
test('with a speech model that knows only English, speech is always the one who speaks English', async () => {
  const c = ctxFor({ sttModel: 'Xenova/whisper-base.en', heard: [{ text: 'Where is the station?', language: 'en', ahead: 0 }] });
  assert.deepEqual(await hear(c), { heard: 'Where is the station?', side: 'me' }); assert.deepEqual(c.heardAs, [['en']]);
});
test('a speech model that got stuck and repeats itself is cut short; numbers and ordinary repeats stay', async () => {
  const c = ctxFor({ heard: [{ text: `Hola. ${'y la otra '.repeat(60)}`, language: 'es', ahead: 9 }] });
  assert.equal((await hear(c)).heard.trim(), 'Hola. y la otra');
  for (const same of ['1000000000 yen', 'No, no, no.', 'ha ha ha', '好好好', 'Tel. 22222222']) assert.equal(unlooped(same), same);
  const began = performance.now(); unlooped('ab'.repeat(500) + 'x'.repeat(1000)); unlooped('a b c d e '.repeat(3) + 'q w e r t y u i o p '.repeat(190)); assert.ok(performance.now() - began < 200);
});
test('a sentence is translated; nonsense is asked for once more and then not shown', async () => {
  let c = ctxFor();
  assert.deepEqual(await say(c, { text: 'Where is the station?', from: 'en', to: 'es' }), { text: answers.es, parts: [], check: [], same: [], mark: '' });
  assert.equal(c.asked[0].asIs, true); assert.ok(c.asked[0].enough('Hola\n')); assert.ok(!c.asked[0].enough('Hola')); assert.ok(!c.asked[0].enough('Here it is:\n'));
  assert.equal((await say(ctxFor(), { text: 'Where is the station?', from: 'en', to: 'zh', parts: true })).parts[0].say, 'chēzhàn');
  c = ctxFor({ reply: 'Where is the station?' }); assert.equal((await say(c, { text: 'Where is the station?', from: 'en', to: 'es' })).text, ''); assert.equal(c.asked.length, 2);
  assert.equal(c.kept.length, 0, 'a conversation between two people is not kept');
});
test('with a cloud service nothing is sent before the wearer has said yes to that service', async () => {
  const c = ctxFor({ cloud: true }), body = { text: 'Hola', from: 'es', to: 'en' };
  assert.deepEqual(await say(c, body), { online: 'OpenAI' }); assert.deepEqual(await say(c, { ...body, yes: 'Anthropic' }), { online: 'OpenAI' });
  assert.equal(c.asked.length, 0); assert.equal((await say(c, { ...body, yes: 'OpenAI' })).text, answers.en); assert.equal(c.asked.length, 1);
});
test('a speech server or a model on the internet counts as a service too: the sound goes nowhere before the yes', async () => {
  const c = ctxFor({ heard: [{ text: 'Hola', language: 'es', ahead: 9 }] }); Object.assign(c.cfg, { sttMode: 'server', sttUrl: 'https://speech.example.com/v1', llmUrl: 'http://127.0.0.1:1234/v1' });
  assert.deepEqual(await hear(c), { online: 'speech.example.com' }); assert.equal(c.heardAs.length, 0);
  assert.equal((await feature.run(interpreterRequest('interpret Spanish'), c)).tool.online, 'speech.example.com');
  assert.equal((await hear(c, { yes: 'speech.example.com' })).heard, 'Hola');
  c.cfg.llmUrl = 'https://model.example.com/v1'; assert.deepEqual(await say(c, { text: 'Hola', from: 'es', to: 'en', yes: 'speech.example.com' }), { online: 'model.example.com + speech.example.com' });
  c.cfg.sttUrl = c.cfg.llmUrl = 'http://192.168.1.5:9000/v1'; assert.equal((await say(c, { text: 'Hola', from: 'es', to: 'en' })).text, answers.en);
  // chosen while the interpreter is open: the glasses ask, and the same sound goes on after the yes
  const g = setUp({ ...conversation, 'interpret-hear': (n, b) => (/yes=/.test(n) ? conversation['interpret-hear'](n) : { online: 'A + B' }) }); g.tools.take(start); g.tools.tap(); await g.speak(); await settle();
  assert.match(g.screen, /sent to\nA \+ B over/); assert.equal(g.posts.length, 1); g.tools.tap(); await settle(); await settle(); assert.match(g.posts[1][0], /yes=A%20%2B%20B/); assert.equal(g.posts[1][1], g.posts[0][1]);
});
test('it says plainly which languages it does badly or not at all', async () => {
  const start = async (said, more) => { const c = ctxFor(more); return feature.run(interpreterRequest(said), c); };
  assert.equal((await start('interpret Spanish')).tool.them.note, '');
  assert.match((await start('interpret Czech')).tool.them.note, /often misheard: about 66 .*small model translates it badly/); assert.match((await start('interpret Hindi')).tool.them.note, /hardly understood/);
  assert.match((await start('interpret Polish')).tool.them.note, /about 51 words in 100, and a small model translates it badly/); assert.equal((await start('interpret Polish', { model: 'gemma-3-27b' })).tool.them.note, 'Polish is often misheard: about 51 words in 100. Keep it short.');
  assert.match((await start('interpret Spanish', { sttModel: 'Xenova/whisper-base.en' })).tool.them.note, /only English/);
  const no = await start('interpret Cantonese'); assert.match(no.reply, /Cantonese is not one/); assert.equal(no.tool, undefined);
  const one = await start('how do I say in Mandarin: where is the station'); assert.match(one.reply, /车站在哪里？\nchēzhàn zài nǎli/); assert.equal(one.tool.do, 'phrase');
  assert.match((await start('how do I say in Mandarin: where is the station', { reply: 'I cannot' })).reply, /could not say that in Mandarin/);
});

// ---- on the glasses and the phone ---------------------------------------------------------
const spanish = { code: 'es', name: 'Spanish', own: 'Español', listening: 'Escuchando', intro: 'Esta aplicación...', type: 'O escriba aquí', online: 'En línea.', dark: false, note: '' };
const start = { kind: 'interpreter', do: 'start', mine: 'en', them: spanish, online: '', mark: '', lang: 'en' };
const settle = () => new Promise((r) => setTimeout(r, 0));
function setUp(replies = {}, more = {}) {
  const got = { drawn: [], home: 0, t: 1e6, mic: false, sheet: undefined, posts: [], onSound: null };
  got.tools = makeTools({
    draw: (s) => got.drawn.push(s), home: () => got.home++, now: () => got.t, voice: () => true, sheet: (s) => { got.sheet = s; },
    hear: async (fn) => { got.onSound = fn; got.mic = true; return true; }, deaf: () => { got.mic = false; },
    post: async (name, body) => { got.posts.push([name, body]); const r = replies[name.split('?')[0]]; const out = typeof r === 'function' ? r(name, body) : r; if (out instanceof Error) throw out; return out; }, ...more,
  });
  Object.defineProperty(got, 'screen', { get: () => got.drawn.at(-1) });
  got.pass = (s) => { for (let i = 0; i < s; i++) { got.t += 1000; got.tools.tick(); } };
  got.speak = async (role = 'unknown') => { got.tools.tap(); await settle(); got.onSound(new Uint8Array(3200), role); got.tools.tap(); await settle(); await settle(); };
  return got;
}
const conversation = {
  'interpret-hear': (name) => (/side=me/.test(name) ? { heard: 'Where is the station?', side: 'me' } : { heard: '¿Dónde está la estación?', side: 'them' }),
  'interpret-say': (_n, b) => ({ text: b.to === 'es' ? '¿Dónde está la estación?' : 'Where is the station?', parts: [], check: [] }),
};

test('tap, they speak, tap: their words are on the glasses, and the microphone is on only in between', async () => {
  const g = setUp(conversation);
  g.tools.take(start); assert.match(g.screen, /Spanish and English\nTap, then one of you speaks/); assert.equal(g.mic, false); assert.match(g.sheet.text, /^Esta/);
  g.tools.tap(); await settle(); assert.match(g.screen, /Listening/); assert.equal(g.mic, true); assert.equal(g.sheet.text, 'Escuchando'); assert.equal(g.sheet.on, true);
  g.onSound(new Uint8Array(3200), 'other'); g.tools.tap(); assert.equal(g.mic, false); await settle(); await settle();
  assert.match(g.posts[0][0], /turn=them&role=other/); assert.equal(g.posts[0][1].length, 3200);
  assert.match(g.screen, /Where is the station\?/); assert.equal(g.sheet.text, '¿Dónde está la estación?');
  g.tools.down(); assert.match(g.screen, /Heard:\n¿Dónde/); assert.match(g.screen, /Up: I spoke/);
  g.tools.up(); await settle(); await settle(); await settle();
  assert.match(g.posts[2][0], /side=me/); assert.match(g.screen, /English > Spanish[\s\S]*¿Dónde[\s\S]*Means: Where/, 'the same sound, as the other one');
});
test('what the wearer says is on the phone at once, and its meaning follows', async () => {
  let release; const g = setUp({ 'interpret-say': (_n, b) => (b.to === 'es' ? { text: 'Soy alérgico a las almendras.', parts: [], check: [] } : new Promise((r) => { release = () => r({ text: 'I am allergic to almonds.' }); })) });
  g.tools.take(start); assert.equal(g.tools.typed('I am allergic to peanuts.'), true); await settle(); await settle();
  assert.equal(g.sheet.text, 'Soy alérgico a las almendras.'); assert.match(g.screen, /Checking what it means/);
  release(); await settle(); assert.match(g.screen, /Means: I am allergic to almonds\.[\s\S]*CHECK: peanuts/);
});
test('what was heard of the wearer is next to the translation: turning it back cannot show a sentence that was misheard', async () => {
  const g = setUp({ 'interpret-hear': { heard: 'I am a mad headache', side: 'me' }, 'interpret-say': (_n, b) => ({ text: b.to === 'es' ? 'Soy un dolor de cabeza loco' : 'I am a mad headache', parts: [] }) });
  g.tools.take(start); g.tools.tap(); await g.speak(); await settle();
  assert.match(g.screen, /Soy un[\s\S]*Heard: I am a mad headache[\s\S]*Means: I am a mad headache/); assert.match(g.screen, /1\/2/); g.tools.down(); assert.match(g.screen, /Up: they spoke/);
  assert.equal(g.sheet.labels.type, 'O escriba aquí / Or type here');
});
test('with a cloud service the wearer is asked first, each time, and a no leaves', async () => {
  const g = setUp(conversation), cloud = { ...start, online: 'OpenAI' };
  g.tools.take(cloud); assert.match(g.screen, /sent to\nOpenAI over the internet/); assert.match(g.sheet.text, /En línea/);
  g.tools.typed('Hello'); assert.equal(g.posts.length, 0);
  g.tools.tap(); assert.match(g.screen, /Tap, then one/); await g.speak(); assert.equal(g.posts[1][1].yes, 'OpenAI');
  g.tools.take(cloud); assert.match(g.screen, /sent to/); g.tools.close(); assert.equal(g.tools.open, ''); assert.equal(g.sheet, null);
  // switched to a cloud service in Settings meanwhile: the computer asks, and the turn is not lost
  let on = false; const h = setUp({ ...conversation, 'interpret-say': (n, b) => (on && !b.yes ? { online: 'OpenAI' } : conversation['interpret-say'](n, b)) });
  h.tools.take(start); on = true; await h.speak(); assert.match(h.screen, /sent to\nOpenAI/); h.tools.tap(); await settle(); await settle(); assert.match(h.screen, /Where is the station/);
});
test('the microphone goes off with a double tap, a question, the background, a ringing timer, and by itself', async () => {
  const listening = async () => { const g = setUp(conversation); g.tools.take(start); g.tools.tap(); await settle(); assert.equal(g.mic, true); return g; };
  let g = await listening(); g.tools.close(); assert.equal(g.mic, false); assert.equal(g.sheet, null); assert.equal(g.home, 1);
  g = await listening(); g.tools.away(); assert.equal(g.mic, false); assert.equal(g.sheet, null);
  g = await listening(); assert.equal(g.tools.rest(), true); assert.equal(g.mic, false); g.tools.wake(); assert.match(g.screen, /microphone went off/); assert.equal(g.posts.length, 0); assert.equal(g.tools.open, 'interpreter');
  g = await listening(); g.pass(30); assert.equal(g.mic, false); await settle(); assert.equal(g.posts.length > 0, true, 'sent when the time is up');
  g = setUp(conversation); g.tools.take({ kind: 'timer', do: 'start', seconds: 5, lang: 'en' }); g.tools.take(start); g.tools.tap(); await settle(); g.pass(6);
  assert.match(g.screen, /Time's up/); assert.equal(g.mic, false); assert.ok(!g.sheet.on, 'the phone does not go on saying that it listens'); g.tools.tap(); assert.match(g.screen, /microphone went off/); assert.equal(g.posts.length, 0);
});
test('when the microphone, the computer or the model does not do it, the display says so and a tap tries again', async () => {
  let g = setUp({}, { hear: async () => false }); g.tools.take(start); g.tools.tap(); await settle(); assert.match(g.screen, /microphone didn't start/);
  g = setUp({}, { hear: () => new Promise(() => {}) }); g.tools.take(start); g.tools.tap(); g.pass(11); assert.match(g.screen, /microphone didn't start/); assert.equal(g.mic, false);
  g = setUp({}, { voice: () => false }); g.tools.take(start); g.tools.tap(); assert.match(g.screen, /Type on the phone/);
  g = setUp({ 'interpret-hear': new Error("Can't reach the computer.") }); g.tools.take(start); await g.speak(); assert.match(g.screen, /Can't reach the computer\.[\s\S]*Tap: talk/);
  g = setUp({ 'interpret-hear': { heard: '' } }); g.tools.take(start); await g.speak(); assert.match(g.screen, /No words were heard/);
  g = setUp({ ...conversation, 'interpret-say': { text: '' } }); g.tools.take(start); await g.speak(); assert.match(g.screen, /Could not translate[\s\S]*Heard: ¿Dónde[\s\S]*Up: I spoke/);
  g.tools.up(); await settle(); assert.match(g.posts.at(-1)[0] + g.posts.at(-2)[0], /side=me/);
});
test('a turn that did not get through waits for a swipe up: the same sound, the same speaker, once', async () => {
  const gone = () => new Error("Can't reach the computer."), hears = (g) => g.posts.filter(([n]) => n.startsWith('interpret-hear')), says = (g) => g.posts.filter(([n]) => n === 'interpret-say');
  /** An interpreter whose computer fails so many times at one of the two steps. */
  const failing = (step, times = 1, more = {}) => setUp({ ...conversation, ...more, [step]: (...a) => (times-- > 0 ? gone() : { ...conversation, ...more }[step](...a)) });
  let g = failing('interpret-hear', 2); g.tools.take(start); await g.speak('other');
  assert.match(g.screen, /Can't reach the computer\.[\s\S]*\nTap: talk {3}Up: send again$/); assert.equal(g.mic, false);
  g.tools.down(); await settle(); assert.equal(g.posts.length, 1, 'only a swipe up sends');
  g.tools.up(); assert.doesNotMatch(g.screen, /Can't reach/); g.tools.up(); await settle(); assert.equal(g.posts.length, 2, 'once, also when it is swiped twice'); assert.match(g.screen, /Up: send again/, 'and again when it fails again');
  g.tools.up(); await settle(); await settle(); assert.match(g.screen, /Spanish > English[\s\S]*Where is the station\?/); assert.equal(g.mic, false);
  assert.equal(new Set(hears(g).map(([n]) => n)).size, 1, 'the same speaker and languages'); assert.ok(hears(g).every(([, b]) => b === g.posts[0][1]), 'the same sound');
  assert.match(g.posts[0][0], /turn=them&role=other$/); assert.equal(hears(g).length, 3); assert.equal(says(g).length, 1);
  g.tools.down(); assert.match(g.screen, /Up: I spoke/, 'it can still have been the other one'); g.tools.up(); await settle(); assert.match(hears(g).at(-1)[0], /side=me/);
  // the words were heard, only the translation failed: they are shown, and not worked out once more
  g = failing('interpret-say', 1, { 'interpret-hear': { heard: 'Where is the station?', side: 'me' } }); g.tools.take(start); await g.speak('self');
  assert.match(g.screen, /Can't reach the computer\.\nHeard: Where is the station\?[\s\S]*Up: send again/); g.tools.up(); await settle(); await settle(); await settle();
  assert.equal(hears(g).length, 1); assert.deepEqual(says(g).slice(0, 2).map(([, b]) => [b.text, b.from, b.to]), Array(2).fill(['Where is the station?', 'en', 'es'])); assert.match(g.screen, /English > Spanish[\s\S]*Heard: Where[\s\S]*Means:/);
  // typed on the phone
  g = failing('interpret-say'); g.tools.take(start); g.tools.typed('Hello'); await settle(); assert.match(g.screen, /Up: send again/); g.tools.up(); await settle(); await settle(); assert.deepEqual([says(g)[1][1].text, says(g)[1][1].from], ['Hello', 'en']); assert.equal(hears(g).length, 0);
  // it goes when somebody talks anew, with a new sentence, when the interpreter closes, and after ten minutes
  for (const [how, what] of [
    ['talks anew', async (h) => { h.tools.tap(); await settle(); h.tools.rest(); h.tools.wake(); }], ['a hold too short', async (h) => { h.tools.hold(); await settle(); h.tools.letGo(); }],
    ['nothing heard', async (h) => { h.tools.tap(); await settle(); h.empty = true; h.tools.tap(); await settle(); }],
    ['closed', async (h) => { h.tools.close(); h.tools.take(start); }], ['a question', async (h) => { h.tools.away(); h.tools.take(start); }], ['ten minutes', async (h) => { h.pass(605); }],
  ]) {
    const h = setUp({ 'interpret-hear': () => (h.empty ? { heard: '' } : gone()) }); h.tools.take(start); await h.speak(); assert.match(h.screen, /Up: send again/, how);
    await what(h); assert.doesNotMatch(h.screen, /send again/, how); const n = h.posts.length; h.tools.up(); await settle(); assert.equal(h.posts.length, n, `${how}: nothing is sent`);
  }
  // sent again and no words in it: that sentence is over
  let first = true; g = setUp({ 'interpret-hear': () => (first ? (first = false, gone()) : { heard: '' }) }); g.tools.take(start); await g.speak(); g.tools.up(); await settle(); assert.match(g.screen, /No words were heard/); assert.doesNotMatch(g.screen, /send again/); g.tools.up(); await settle(); assert.equal(g.posts.length, 2);
});
test('a translation that arrives while a timer rings is on the phone, and the last turn is forgotten after ten minutes', async () => {
  let release; const g = setUp({ ...conversation, 'interpret-say': () => new Promise((r) => { release = () => r({ text: 'Hola', parts: [] }); }) });
  g.tools.take({ kind: 'timer', do: 'start', seconds: 3, lang: 'en' }); g.tools.take(start); g.tools.typed('Hello'); await settle(); g.pass(4); assert.match(g.screen, /Time's up/);
  release(); await settle(); assert.equal(g.sheet.text, 'Hola'); assert.match(g.screen, /Time's up/); g.tools.tap(); assert.match(g.screen, /Hola/); release(); await settle();
  g.pass(590); assert.match(g.screen, /Hola/); g.pass(15); assert.match(g.screen, /Tap, then one/); assert.match(g.sheet.text, /^Esta/);
});
test('an answer that comes after the interpreter was closed changes nothing', async () => {
  let release; const g = setUp({ ...conversation, 'interpret-hear': () => new Promise((r) => { release = () => r({ heard: 'x', side: 'them' }); }) });
  g.tools.take(start); g.tools.tap(); await settle(); g.tools.tap(); g.tools.close(); const n = g.drawn.length; release(); await settle(); await settle();
  assert.equal(g.drawn.length, n); assert.equal(g.posts.length, 1); assert.equal(g.sheet, null);
});
test('a language can be chosen on the glasses, and one sentence leads to hearing the answer', async () => {
  const g = setUp(conversation), french = { ...spanish, code: 'fr', name: 'French' };
  g.tools.take({ kind: 'interpreter', do: 'choose', mine: 'en', languages: [spanish, french], lang: 'en' }); g.tools.down(); assert.match(g.screen, /> French/); g.tools.tap(); assert.match(g.screen, /French and English/);
  g.tools.take({ ...start, do: 'phrase', asked: 'Where is the station?', text: '¿Dónde está la estación?', parts: [] }); await settle();
  assert.match(g.screen, /¿Dónde[\s\S]*Means: Where[\s\S]*Tap: talk {3}Double tap: end/); await g.speak(); assert.match(g.screen, /Spanish > English[\s\S]*Where is the station/);
});
test('every screen fits on the display, in each language, however long the sentence', async () => {
  const long = 'a very long sentence that goes on and on and on '.repeat(12), zh = '很长的一句话一直说下去没有停下来的意思'.repeat(12);
  for (const lang of ['en', 'zh', 'zh-Hant']) for (const text of [long, zh, 'x'.repeat(300), 'Привет как дела '.repeat(20)]) for (const dark of [false, true]) for (const side of ['me', 'them']) {
    const parts = side === 'me' && text === zh ? pieces(zh, 'zh') : [];
    const g = setUp({ 'interpret-hear': { heard: text, side }, 'interpret-say': { text, parts, check: ['15', '9:30'], same: ['peanuts', 'hospital'] } });
    const them = { ...spanish, dark, note: long.slice(0, 120) };
    g.tools.take({ ...start, lang, them, online: 'A cloud service with a long name', mark: '(not from Work IQ)' }); g.tools.tap(); await g.speak(); await settle();
    for (let i = 0; i < 40; i++) g.tools.down();
    const bad = new Error("Can't reach the computer. Is the app running there, is it awake, and is the phone on the same Wi-Fi?"), f = setUp({ 'interpret-hear': { heard: text, side }, 'interpret-say': bad }); f.tools.take({ ...start, lang, them }); await f.speak(); assert.match(f.screen.split('\n').at(-1), /^(?:Tap: talk {3}Up: send again|轻点：说话 {3}上滑：再发一次|輕點：說話 {3}上滑：再傳一次)$/); g.drawn.push(...f.drawn);
    g.tools.take({ kind: 'interpreter', do: 'choose', mine: 'en', languages: Array(29).fill(them), lang }); for (let i = 0; i < 29; i++) g.tools.down();
    for (const s of g.drawn) {
      const lines = s.split('\n');
      assert.ok(lines.length <= LINES, `${lines.length} lines:\n${s}`); assert.ok(Buffer.byteLength(s) <= 999, s);
      for (const l of lines) assert.ok(widthOf(l) <= LINE_WIDTH + 4, `${widthOf(l)} wide: ${l}`);
    }
  }
  assert.deepEqual(rows([{ text: '车站', say: 'chēzhàn' }, { text: '在', say: 'zài' }, { text: '哪里？', say: 'nǎli' }]), ['车站 在 哪里？', 'chēzhàn  zài  nǎli']);
});

test('a word that was lost is warned of on the first page, also when the meaning is on the next', async () => {
  const said = 'I am allergic to peanuts. The train leaves at 9:15 from platform 4, Anna.';
  const g = setUp({ 'interpret-hear': { heard: said, side: 'me' }, 'interpret-say': (_n, b) => ({ text: b.to === 'es' ? 'Soy alérgico a las almendras. El tren sale a las 9:15 de la vía 4, Anna.' : 'I am allergic to almonds. The train leaves at 9:50 from platform 4, Anna.', same: ['Anna'], parts: [] }) });
  g.tools.take({ ...start, mark: '(not from Work IQ)' }); await g.speak(); await settle(); await settle();
  assert.match(g.screen, /1\/\d\nSoy[\s\S]*\nCHECK: peanuts/); g.tools.down(); assert.match(g.screen, /Means:[\s\S]*CHECK: peanuts/);
});

test('no page holds only the marks under a text', async () => {
  const long = 'Good morning. I am looking for the nearest station, because my train leaves at 9:15 from platform 4 and I do not know this part of town at all. Somebody told me to go past the church and then turn left, but I cannot find the church either. Could you walk with me for a minute, or draw it on this map? I would be very grateful, and I am sorry to take up your time when you are clearly busy.';
  const g = setUp({ 'interpret-hear': { heard: '¿Dónde está la estación?', side: 'them' }, 'interpret-say': { text: long, check: ['9:15', '4'] } });
  g.tools.take({ ...start, mark: '(not from Work IQ)' }); await g.speak(); await settle();
  g.tools.down(); assert.match(g.screen, /2\/3\n[^\n]*[a-z][^\n]*\n[^\n]*busy\.\nNumbers: 9:15 {2}4\n\(not from Work IQ\)/);
});

// ---- after one sentence: what is said next ---------------------------------------------------------
const FOLLOW = ['What does bon appetit actually mean', 'What time is it', 'How tall is Mount Fuji', 'Set a timer for five minutes', 'Ask for Friday off', 'Why is the sky blue', 'Tell me a joke', 'Add milk to my list',
  'What is a pharmacy', 'Who wrote Hamlet', 'Spell necessary', 'What is twelve times eight', 'Give me a synonym for happy', 'Is it going to rain', 'Show my list', 'Remind me to call Sam at five', 'Make a note buy stamps', 'What did I just ask', 'Thank you', 'Stop',
  '这个词是什么意思', '现在几点了', '富士山有多高', '设一个五分钟的计时器', '帮我请周五的假', '天为什么是蓝的', '讲个笑话', '把牛奶加到清单', '药店是什么', '谁写了红楼梦', '十二乘八是多少', '给我一个开心的同义词', '明天会下雨吗', '打开清单', '五点提醒我给小明打电话', '记一下买邮票', '我刚才问了什么', '谢谢', '停', '怎么做番茄炒蛋'];

test('after one translated sentence, what the wearer says next is asked, not translated', async () => {
  assert.equal(FOLLOW.length, 40);
  for (const said of FOLLOW) {
    const zh = /\p{Script=Han}/u.test(said), asked = [];
    const g = setUp({ 'interpret-hear': { heard: said, side: 'me' }, 'interpret-say': { text: 'x' } }, { ask: (t) => asked.push(t) });
    g.tools.take({ kind: 'interpreter', do: 'phrase', mine: zh ? 'zh' : 'en', them: spanish, online: '', mark: '', lang: zh ? 'zh' : 'en', asked: 'pharmacy', text: 'farmacia', parts: [] });
    await settle();
    assert.match(g.screen, zh ? /轻点：说话 {3}点两下：结束/ : /Tap: talk {3}Double tap: end/, 'the screen says how to leave');
    g.tools.tap(); await settle(); assert.match(g.screen, zh ? /就当作新问题/ : /asked as a new question/);
    g.onSound(new Uint8Array(3200), 'self'); g.tools.tap(); await settle(); await settle();
    assert.match(g.posts.at(-1)[0], /turn=me&role=self$/, 'no side is forced: the language decides');
    assert.deepEqual(asked, [said]); assert.equal(g.tools.open, ''); assert.equal(g.mic, false); assert.equal(g.sheet, null);
    assert.equal(g.posts.filter(([n]) => n === 'interpret-say').length, 1, 'only the meaning of the first sentence');
  }
});
test('after the other person has answered it is a conversation, and a conversation that was asked for stays one', async () => {
  const asked = [], phrase = { kind: 'interpreter', do: 'phrase', mine: 'en', them: spanish, online: '', mark: '', lang: 'en', asked: 'Where is the station', text: '¿Dónde está la estación?', parts: [] };
  let side = 'them';
  const replies = { 'interpret-hear': () => ({ heard: side === 'them' ? 'Allí.' : 'Thank you', side }), 'interpret-say': (_n, b) => ({ text: b.to === 'en' ? 'There.' : 'Gracias', parts: [], check: [] }) };
  const g = setUp(replies, { ask: (t) => asked.push(t) });
  g.tools.take(phrase); await settle(); assert.equal(g.tools.typed('a new question'), null, 'typed in the box: a question');
  await g.speak(); assert.match(g.screen, /There\.[\s\S]*Double tap: end/);
  side = 'me'; await g.speak(); await settle(); assert.match(g.screen, /Gracias/);
  g.tools.take(start); await g.speak(); await settle(); assert.match(g.screen, /Gracias/); assert.deepEqual(asked, []);
});

test('"stop translating" and its like leave a conversation, said or typed', async () => {
  for (const said of ['Stop translating.', 'End the conversation', 'Please stop interpreting', '停止翻译', '结束对话。', '別再翻譯了']) {
    for (const typed of [false, true]) {
      const g = setUp({ 'interpret-hear': { heard: said, side: 'me' }, 'interpret-say': { text: 'x' } });
      g.tools.take(start); if (typed) assert.equal(g.tools.typed(said), true); else await g.speak();
      assert.equal(g.tools.open, '', said); assert.equal(g.sheet, null); assert.equal(g.mic, false); assert.deepEqual(g.posts.filter(([n]) => n === 'interpret-say'), []);
    }
  }
});

test('through the real server: a question about a word is answered, and none of 40 follow-ups opens the interpreter', async (t) => {
  const seen = [];                                                       // the last message of each request to the model
  // a stand-in for a small model: it translates when told to, and otherwise likes to call an interpreter
  const lm = http.createServer(async (req, res) => {
    let raw = ''; for await (const c of req) raw += c;
    if (req.url.endsWith('/models')) return res.end(JSON.stringify({ data: [{ id: 'made-up-1.5b' }] }));
    const q = JSON.parse(raw); seen.push(q.messages.at(-1).content);
    const translating = /You are an interpreter/.test(q.messages[0].content);
    const content = translating ? '薬局はどこですか' : 'It means enjoy your meal. {"kind":"interpreter","do":"start"}';
    const message = { role: 'assistant', content, ...(translating ? {} : { tool_calls: [{ id: '1', type: 'function', function: { name: 'interpreter', arguments: '{"do":"start","to":"ja"}' } }] }) };
    if (!q.stream) return res.end(JSON.stringify({ choices: [{ message }] }));
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    res.end(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\ndata: [DONE]\n\n`);
  });
  await new Promise((r) => lm.listen(0, '127.0.0.1', r));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-words-')), port = await freePort(), KEY = 'words-check-key-0123456789';
  const url = `http://127.0.0.1:${lm.address().port}/v1`;
  const bridge = spawn(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), '../server.mjs')], { env: cleanEnv({ DATA_DIR: dir, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: url, STT_URL: 'http://127.0.0.1:1/v1', OPEN_BROWSER: '0', START_LM_STUDIO: '0' }), stdio: 'ignore' });
  t.after(async () => { await stopped(bridge); lm.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  const call = (route, body) => fetch(`http://127.0.0.1:${port}/k/${KEY}/${route}`, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Tools': '1' }, body: JSON.stringify(body) }).then((r) => r.json());
  for (const end = Date.now() + 60000; !(await fetch(`http://127.0.0.1:${port}/k/${KEY}/pc`).then((r) => r.ok, () => false));) { assert.ok(Date.now() < end && bridge.exitCode === null, 'the bridge did not start'); await new Promise((r) => setTimeout(r, 50)); }
  const first = await call('ask-text', { text: 'How do you say pharmacy in Japanese' });
  assert.equal(first.tool?.do, 'phrase', first.reply);
  for (const said of FOLLOW) {
    const r = await call('ask-text', { text: said });
    assert.ok(r.tool?.kind !== 'interpreter', `${said} opened the interpreter: ${JSON.stringify(r)}`);
    if (said === FOLLOW[0]) assert.match(r.reply, /enjoy your meal/);
  }
  // after an answer, a sentence that brings its own text is asked as it is, not taken as "change the last answer"
  for (const said of ['Translate into English: je voudrais un café', '翻译成英文：我很想你', 'Make it shorter: we are pleased to announce that we are open']) {
    await call('ask-text', { text: 'Why is the sky blue' });
    seen.length = 0;
    await call('ask-text', { text: said });
    assert.ok(seen.at(-1).includes(said.split(/[:：]/)[1].trim()), `${said} -> ${seen.at(-1)}`);
  }
});

test('a translation with how it is said in brackets is taken, and what is no translation still is not', () => {
  for (const [reply, to] of [['薬局 (yakkyoku)', 'ja'], ['薬局 (やっきょく / yakkyoku)', 'ja'], ['おはようございます (ohayou gozaimasu)', 'ja'], ['药店 (yàodiàn)', 'zh'], ['약국 (yakguk)', 'ko'], ['صيدلية (saydaliyya)', 'ar']]) {
    assert.equal(looksRight(readTranslation(reply, to, 'pharmacy'), 'pharmacy', 'en', to), true, reply);
    assert.equal(readTranslation(reply, to, 'pharmacy'), reply, 'shown whole');
  }
  for (const [reply, to] of [['I cannot translate that (sorry)', 'ja'], ['Sure! The word is used a lot (very common)', 'ko'], ['As an AI, I can not (pharmacy)', 'zh'], ['(yakkyoku)', 'ja'], ['pharmacy (薬局)', 'ja']]) {
    assert.equal(looksRight(reply, 'pharmacy', 'en', to), false, reply);
  }
});

test('no sound of the interpreter ever goes to a speech program: every hearing asks for the built-in recogniser only', async () => {
  const sound = Buffer.alloc(32000); for (let i = 0; i < sound.length; i += 2) sound.writeInt16LE(Math.floor(i / 6400) % 2 ? Math.round(9000 * Math.sin(i / 9)) : 20, i);
  for (const sttMode of ['command', 'server', 'local']) for (const role of ['other', 'self', '']) for (const zh of [false, true]) {
    const hows = [], ctx = { cfg: { sttMode, sttModel: 'x', provider: {}, llmUrl: 'http://127.0.0.1:1234/v1' }, zh, hear: async (_b, _k, how) => { hows.push(how.others === true); throw new Error('not ready'); } };
    await assert.rejects(feature.phone['POST interpret-hear'](ctx, { query: new URLSearchParams(`mine=en&them=ja&turn=them&role=${role}&fallback=1&yes=`), body: sound }));
    assert.ok(hows.length && hows.every(Boolean), `${sttMode} ${role}`);
  }
});

test('not ready, then ready, then you and the other in turn: no tap leaves a conversation, and nothing the other one says is asked', async () => {
  for (const [lang, not] of [['en', 'The built-in one is not ready.'], ['zh', '内置的还没有准备好。']]) {
    let ready = false;
    const asked = [], g = setUp({ 'interpret-hear': (name) => (ready ? conversation['interpret-hear'](name.replace('role=self', 'side=me')) : new Error(not)), 'interpret-say': conversation['interpret-say'] }, { ask: (t) => asked.push(t) });
    g.tools.take({ ...start, lang });
    let ordinary = 0;
    // as the page does it: a tap the tool leaves to it starts the ordinary listening
    const tap = async () => { if (g.tools.tap() === false) ordinary++; await settle(); };
    for (const [role, isReady] of [['other', false], ['other', false], ['other', true], ['self', true], ['other', true], ['self', true], ['other', true]]) {
      ready = isReady; await tap(); assert.equal(g.mic, true, 'the interpreter listens'); g.onSound(new Uint8Array(3200), role); await tap(); await settle();
    }
    assert.equal(ordinary, 0); assert.deepEqual(asked, []);
    assert.ok(g.posts.every(([n]) => /^interpret-(hear|say)/.test(n)), 'only the interpreter\'s own addresses');
  }
});

test('after one translation, what the other person says is never asked, also when it is heard in your language', async () => {
  for (const [lang, mine, words] of [['en', 'en', 'Sorry, we are closed'], ['zh', 'zh', '对不起，我们关门了']]) {
    const asked = [], g = setUp({ 'interpret-hear': { heard: words, side: 'me' }, 'interpret-say': { text: 'x', parts: [], check: [] } }, { ask: (t) => asked.push(t) });
    g.tools.take({ kind: 'interpreter', do: 'phrase', mine, them: spanish, online: '', mark: '', lang, asked: 'pharmacy', text: 'farmacia', parts: [] }); await settle();
    const before = g.posts.length;
    await g.speak('other');
    assert.deepEqual(asked, []);
    assert.ok(g.screen.replace(/\s+/g, '').includes(words.replace(/\s+/g, '').slice(0, 6)), 'their words are shown');
    assert.deepEqual(g.posts.slice(before).map(([n]) => n.split('?')[0]), ['interpret-hear'], 'nothing is sent on');
    await g.speak('other'); assert.deepEqual(asked, [], 'and not the time after');
  }
});
