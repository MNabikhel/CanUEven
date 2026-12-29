// Practice, flash cards, decisions and the end of a quiz: what is asked for (features/practice.mjs,
// features/cards.mjs), what taps and swipes do (glasses/), and what is kept on the computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import practice, { practiceRequest, otherPerson, readLine, howItWent, hedges, isBetter, without, roleRules } from '../features/practice.mjs';
import { held, utf16 } from './helpers.mjs';
import cards, { cardsRequest, readCards, enoughCards, cardStore, whichSet, dayOf } from '../features/cards.mjs';
import basics, { toolRequest, readQuiz, enough } from '../features/basics.mjs';
import { featureFor } from '../features/index.mjs';
import { makeTools } from '../glasses/index.js';
import { reasons } from '../glasses/decide.js';
import { LINES, pixelsOf } from '../glasses/text.js';
import cardsPart from '../panel/cards.js';
import { fakePage } from './fixtures/dom.mjs';

const about = (s) => practiceRequest(s)?.about ?? null;
test('practice: a talk with somebody is recognised, as people say it', () => {
  for (const [said, want] of [['Let me practise asking for a raise.', 'Asking for a raise'], ['Let me practice asking for a raise', 'Asking for a raise'], ['Can I practice asking my boss for a raise?', 'Asking my boss for a raise'],
    ['Help me practice a job interview', 'A job interview'], ['I want to practice telling my landlord that I am moving out.', 'Telling my landlord that I am moving out'], ['practice a difficult conversation with my mother', 'A difficult conversation with my mother'],
    ["Let's role play a salary negotiation", 'A salary negotiation'], ['Practice small talk with me', 'Small talk'], ['Give me a mock interview for a nursing job', 'A job interview for a nursing job'], ['Interview me for a job as a teacher', 'A job interview for a job as a teacher'],
    ['I need to practice returning a pair of shoes', 'Returning a pair of shoes'], ['let me practise saying no to my boss', 'Saying no to my boss'], ['Let me practice how to apologize to my wife', 'How to apologize to my wife'],
    ['陪我练习跟老板谈加薪', '跟老板谈加薪'], ['我想练习面试。', '面试'], ['帮我练习一下怎么跟房东说要搬走', '跟房东说要搬走']]) assert.equal(about(said), want, said);
});
test('practice and decisions: an ordinary question stays one', () => {
  for (const said of ['How do I practise asking for a raise?', 'What is the best way to practice for a job interview?', 'practice makes perfect', 'Let me practise my Spanish', 'practise the piano', 'I want to practice swimming', 'I want to practice law',
    'Let me practice my speech for the wedding', 'rehearse my presentation', 'Help me practice breathing', 'how often should I practise', 'should I ask for a raise', 'What is a mock interview?', 'who should I interview',
    'help me decide what to cook tonight', 'Help me decide which laptop to buy', 'how do people decide', 'How do I decide between two jobs?', 'who decides about the budget', 'what did the court decide', 'help me', 'let me think',
    '怎么练习口语', '面试要注意什么', '帮我决定吃什么', '练习跑步', '', ' ']) assert.equal(practiceRequest(said), null, said);
});
test('practice, cards and quizzes: sentences that only look like a request stay questions', async () => {
  const folder = temp();
  cardStore(folder).save({ title: 'Biology exam', cards: [['cell', 'small']] });
  for (const said of ['Show me the best credit cards', 'Review the best graphics cards', 'Open the business cards', 'Show me the rules of cards', '看看我的银行卡片', 'quiz me on my credit cards',
    'Help me make a decision tree', 'Help me make a decision matrix in Excel', 'Help me think through this math problem', 'Help me decide if a number is prime', 'Help me decide on a name for my dog', 'I need to decide by Friday', "Let's decide later", 'Help me decide who should pay',
    'Let me practice speaking Spanish', 'Let me practice ordering food in French', 'Practice telling time', 'Let me practice telling jokes', 'practice calling functions in Python', 'Let me practice returning serves', 'Let me practice pitching a baseball', 'practice ordering fractions', 'practice saying the letter r', 'Practice interview questions for nurses',
    'Practice conversation starters for a party', '练习对数运算和借位减法', '模拟约会游戏推荐', '测试我的网速', 'Do a quiz in class tomorrow']) assert.equal(await featureFor(said, { folder }), null, said);
  for (const [said, name] of [['Quiz me on credit cards', 'basics'], ['Quiz me on the Pokemon cards', 'basics'], ['Test me on my class notes', 'basics'], ['测试我的历史知识', 'basics'], ['show me my biology cards', 'cards'], ['quiz me on my biology cards', 'cards'], ['review the biology cards', 'cards'], ['Can you do a mock interview with me?', 'practice'], ['Can you give me a mock interview', 'practice'], ["Let's do a mock job interview", 'practice'],
    ['Let me practice interview questions', 'practice'], ['Pretend to be my landlord', 'practice'], ['Can you play my boss while I ask for a raise?', 'practice'], ['Help me with a decision', 'practice'], ['Teach me some Spanish', 'cards'], ['Flash cards for biology please', 'cards']]) assert.equal((await featureFor(said, { folder }))?.feature.name, name, said);
  assert.equal(cardsRequest('Flash cards for biology please').topic, 'biology');
  assert.equal(otherPerson(practiceRequest('Can you play my boss while I ask for a raise?').about).who, 'Your boss');
  fs.rmSync(folder, { recursive: true });
});
test('numbers come through as they were written: in cards, in a quiz, and in the sentence to try', async () => {
  const given = '3.14 = pi\n12:30 = half past twelve\n7:15 = quarter past seven\n2**3 = 8\n1. gato = cat\n2.perro = dog\n3) pez = fish\n4、鱼 = fish';
  assert.deepEqual(readCards(given).map(([f]) => f), ['3.14', '12:30', '7:15', '2**3', 'gato', 'perro', 'pez', '鱼']);
  const [cold, sum, code] = readQuiz('Q1: Where do C and F meet?\nRIGHT: -40.\nWRONG: 40\nWRONG: 0\nQ2: What is 3 minus 8?\nRIGHT: -5\nWRONG: 5\nWRONG: .5\nQ3: Which is older?\nRIGHT: C\nWRONG: C++\nWRONG: C#', { random: () => 0 });
  assert.deepEqual([cold.choices, sum.choices, code.choices], [['-40', '40', '0'], ['-5', '5', '.5'], ['C', 'C++', 'C#']]);
  assert.equal(isBetter('I would like a 10% raise.', 'Sorry, I think maybe a 5% raise is fair'), false); assert.equal(isBetter('I want ten thousand more.', 'I think maybe a bit more'), false);
  assert.equal(isBetter('A 5% raise is fair.', 'Sorry, I think maybe a 5% raise is fair'), true); assert.equal(isBetter('我想加薪百分之十。', '我可能想加薪。'), false);
  const folder = temp(), saved = await cards.pc['POST cards-save'](context([], { folder }), { body: { title: 'x', text: 'Front: gato\nBack: cat\n\nFront: perro\nBack: dog\nnonsense' } });
  assert.deepEqual([saved.sets[0].cards.length, saved.left], [2, 1]); fs.rmSync(folder, { recursive: true });
});
test('ordinary words are not called hesitation', () => {
  assert.deepEqual(hedges(['What kind of contract is this?', 'I think about this job every day.', 'That sort of thing']), []);
  assert.deepEqual(hedges(['那个房间我想要。', '我们应该谈谈。']), []); assert.deepEqual(hedges(['那个，我想加薪。']), [['那个', 1]]);
  assert.deepEqual(hedges(['It is kind of loud, I think.']).map(([w]) => w).sort(), ['i think', 'kind of']);
});
test('decisions: about one thing, or between two', () => {
  const one = (topic) => ({ kind: 'decide', topic, options: [] }), two = (...options) => ({ kind: 'decide', topic: '', options });
  for (const [said, want] of [['Help me decide about the job offer.', one('The job offer')], ['help me decide whether to take the job', one('Take the job')], ['Can you help me decide if I should move to Berlin or not?', one('Move to Berlin')], ['Help me decide', one('')],
    ['Help me make a decision about the house', one('The house')], ["I can't decide whether to sell the car", one('Sell the car')], ['Help me decide between the red car and the blue car', two('The red car', 'The blue car')],
    ['help me decide whether to stay or to go', two('Stay', 'Go')], ['帮我决定要不要接受这份工作', one('要不要接受这份工作')], ['帮我决定坐火车还是开车', two('坐火车', '开车')]]) assert.deepEqual(practiceRequest(said), want, said);
});
test('practice: the other person is who it should be, with a first line of their own', () => {
  for (const [s, who] of [['Asking for a raise', 'Your boss'], ['Telling my landlord that I am moving out', 'Your landlord'], ['A job interview', 'The interviewer'], ['A job interview at my bank', 'The interviewer'], ['Returning a pair of shoes', 'The shop assistant'], ['Ordering in a restaurant', 'The waiter'],
    ['Asking the waiter for the bill', 'The waiter'], ['Asking my best friend for money', 'Your best friend'], ['Breaking up', 'The other person'], ['Asking my boss about the return policy', 'Your boss'], ['跟房东说要搬走', '房东'], ['面试', '面试官'], ['道歉', '对方']]) {
    const p = otherPerson(s);
    assert.equal(p.who, who, s); assert.ok(p.opener.length > 5 && p.role);
  }
});
test("practice: only the other person's words come out of the model's reply, and they fit", () => {
  assert.equal(readLine('**Boss:** "I see. (leans back) Why now?"\n\nUser: Because...'), 'I see. Why now?');
  assert.equal(readLine('*sighs* That is a lot of money.'), 'That is a lot of money.');
  assert.equal(readLine('老板：“为什么？”', true), '为什么？');
  assert.equal(readLine('\n \n'), '');
  const long = readLine(`${'This is a sentence that goes on. '.repeat(20)}`);
  assert.ok(long.length <= 200 && long.endsWith('.'));
  assert.ok(readLine('x'.repeat(900)).length <= 200);
});

test('how it went: it quotes what was really said, and names one thing to try', () => {
  const r = howItWent({ lines: ['I would like a raise.', 'I took over the support team and we cut waiting times by half.', 'When can we talk about it again?'] });
  assert.equal(r.good, 'You were concrete:'); assert.match(r.line, /by half/); assert.equal(r.weak, ''); assert.match(r.better, /solid/);
  const shy = howItWent({ lines: ['Sorry, I was wondering if maybe I could get a raise.', 'Maybe next month, because I need it.'] });
  assert.match(shy.better, /You said "maybe" twice/); assert.match(shy.weak, /wondering/); assert.equal(shy.good, 'You gave a reason:');
  assert.match(howItWent({ lines: ['Yes.', 'No.', 'I want it.'] }).better, /short/);
  assert.match(howItWent({ lines: ['I would like to have some more money this year please'] }).better, /reason or one number/);
  assert.match(howItWent({ lines: [Array(60).fill('word').join(' ')] }).better, /60 words/);
  assert.match(howItWent({ lines: ['不好意思，我可能想加薪。'], zh: true }).better, /直接说/);
  assert.deepEqual(hedges(['I am sorry, sorry.'], 'Apologizing to my wife'), [], 'sorry is the point of an apology');
  assert.deepEqual(hedges(['the adjustment is unjust']), [], 'only whole words');
});
test('how it went: a sentence of the model that is no better, or makes up a number, is not shown', () => {
  const was = 'Maybe I could possibly get more money, sorry.';
  assert.equal(isBetter('I would like more money.', was), true);
  for (const now of [was, 'Maybe I could get more money.', 'I would like 500 euros more.', '我想加薪。', '']) assert.equal(isBetter(now, was), false, now);
  assert.equal(without("Um, I think it's just too loud, sorry."), "It's too loud.");
  assert.equal(without('那个，我可能下个月想搬走。'), '我下个月想搬走。');
});

test('cards: what they are about and how many', () => {
  const make = (topic, words = false, count = 10) => ({ do: 'make', words, topic, count });
  for (const [said, want] of [['Make flash cards about the periodic table.', make('the periodic table')], ['make me 5 flashcards on French verbs', make('French verbs', true, 5)], ['Create a set of flash cards for biology', make('biology')], ['make twenty Spanish flashcards', make('Spanish words', true, 20)],
    ['make Spanish flash cards', make('Spanish words', true)], ['Flashcards about the bones of the hand', make('the bones of the hand')], ['Teach me ten Spanish words.', make('Spanish words', true)], ['Can you teach me five words in Dutch?', make('words in Dutch', true, 5)],
    ['teach me some basic Italian phrases', make('basic Italian phrases', true)], ['teach me ten Spanish words about food', make('Spanish words about food', true)], ['teach me ten new words', make('English words', true)], ['teach me 90 French words', make('French words', true, 20)],
    ['practise my cards', { do: 'open', name: '' }], ['Practice my Spanish cards.', { do: 'open', name: 'Spanish' }], ['quiz me on my flash cards', { do: 'open', name: '' }],
    ['教我十个西班牙语单词', make('西班牙语单词', true)], ['做一些关于化学元素的单词卡', make('化学元素')], ['复习我的卡片', { do: 'open', name: '' }]]) assert.deepEqual(cardsRequest(said), want, said);
  for (const said of ['What are flash cards?', 'teach me about the war', 'teach me how to swim', 'Teach me to say thank you in Spanish', 'teach me magic words', 'who invented flash cards', 'how do I make flash cards about biology', 'learn from my mistakes', 'show me the cards', 'make a birthday card',
    'make cards', 'play cards with me', 'show my cards on the table to him', 'how many Spanish words are there', '什么是单词卡', '教我做饭', '']) {
    const got = cardsRequest(said);
    assert.ok(got === null || (said === 'show me the cards' && got.do === 'open'), `${said}: ${JSON.stringify(got)}`);
  }
});
test('each sentence goes to one feature, and my cards are not a quiz', async () => {
  for (const [said, name] of [['quiz me on my Spanish cards', 'cards'], ['quiz me on birds', 'basics'], ['make a hard quiz about birds', 'basics'], ['let me practise asking for a raise', 'practice'], ['teach me ten Spanish words', 'cards'], ['what is the capital of France', undefined], ['set a timer for 5 minutes', 'basics']]) {
    assert.equal((await featureFor(said, {}))?.feature.name, name, said);
  }
  assert.equal(toolRequest('make a hard quiz about birds').level, 'hard');
});
test("cards come out of a model's reply however it marks them", () => {
  assert.deepEqual(readCards('Here are your cards:\n\n1. **hola** = hello\n2. adiós = goodbye\n- hola = hi\n\nHave fun!'), [['hola', 'hello'], ['adiós', 'goodbye']]);
  assert.deepEqual(readCards('hola - hello\nper favor - please'), [['hola', 'hello'], ['per favor', 'please']]);
  assert.deepEqual(readCards('**Front:** gold\n**Back:** Au\n\n1. Front: iron\n   Back: Fe'), [['gold', 'Au'], ['iron', 'Fe']]);
  assert.equal(enoughCards(Array.from({ length: 9 }, (_, i) => `Front: ${i}\nBack: b${i}\n`).join('\n'), 10), false);
  assert.deepEqual(readCards('Hydrogen: H\nHelium: He'), [['Hydrogen', 'H'], ['Helium', 'He']]);
  assert.deepEqual(readCards('Sorry, I cannot do that.'), []); assert.deepEqual(readCards(''), []);
  assert.deepEqual(readCards('a=b = c\nd=e'), [['a=b', 'c'], ['d', 'e']]);
  assert.deepEqual(readCards('What is 2 + 2 = 4'), [['What is 2 + 2', '4']]);
  assert.ok(readCards(`${'x'.repeat(300)} = ${'y'.repeat(300)}`)[0].every((s) => s.length <= 120));
  assert.equal(enoughCards('a = b\nc = d\n', 2), true); assert.equal(enoughCards('a = b\nc = d', 2), false, 'only whole lines count');
  assert.equal(enoughCards('a = b\n'.repeat(9), 10), true, 'a model that repeats itself is stopped');
});

const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-cards-'));
test('kept cards: they come back when they are due, sooner when they were missed, and are gone when deleted', () => {
  const folder = temp(); let now = new Date(2026, 0, 30, 23, 30).getTime();
  const store = cardStore(folder, () => now);
  assert.deepEqual(store.all(), []); assert.deepEqual(fs.readdirSync(folder), [], 'looking writes nothing');
  const id = store.save({ title: 'Spanish', cards: [['gato', 'cat'], ['perro', 'dog']] });
  assert.equal(store.due(store.read(id)).length, 2);
  store.mark(id, 'gato', true); store.mark(id, 'perro', false);
  assert.deepEqual(store.read(id).cards.map((c) => [c.box, c.due]), [[1, '2026-01-31'], [0, '2026-01-31']]);
  store.mark(id, 'gato', true); assert.equal(store.read(id).cards[0].box, 1, 'known again on the same day changes nothing');
  now += 24 * 3600e3; store.mark(id, 'gato', true); store.mark(id, 'perro', true);
  assert.deepEqual(store.read(id).cards.map((c) => [c.box, c.due]), [[2, '2026-02-03'], [1, '2026-02-01']]);
  store.save({ id, title: 'Spanish', cards: [['gato', 'the cat'], ['pez', 'fish']] });
  assert.deepEqual(store.read(id).cards.map((c) => [c.front, c.back, c.box]), [['gato', 'the cat', 2], ['pez', 'fish', 0]], 'a changed set keeps what was learned');
  for (const bad of ['../../etc/passwd', '', undefined, `${id}/..`]) { assert.throws(() => store.read(bad), /not here/); assert.throws(() => store.remove(bad), /not here/); }
  fs.writeFileSync(path.join(folder, 'cards', 'abcdefabcdef.json'), '{"cards":[{"front":1},null,{"front":"a","back":"b","box":99,"due":"soon"}]}');
  fs.writeFileSync(path.join(folder, 'cards', '000000000000.json'), 'not json');
  assert.deepEqual(store.read('abcdefabcdef').cards, [{ front: 'a', back: 'b', box: 6, due: dayOf(now) }], 'a file changed by hand is read as far as it can be');
  assert.equal(store.all().length, 2);
  store.remove(id); assert.equal(store.all().length, 1); store.removeAll();
  assert.deepEqual(fs.readdirSync(path.join(folder, 'cards')), []);
  fs.rmSync(folder, { recursive: true });
});
test('"my Spanish cards" finds that set; without a name, the one with the most due', () => {
  const sets = [{ title: 'Spanish words', n: 1 }, { title: 'The periodic table', n: 5 }], due = (s) => Array(s.n).fill(0);
  assert.equal(whichSet(sets, 'Spanish', due).title, 'Spanish words'); assert.equal(whichSet(sets, '', due).title, 'The periodic table'); assert.equal(whichSet(sets, 'French', due), null);
});

/** ctx as server.mjs makes it, with a model that gives these replies one after the other. */
function context(replies = [], more = {}) {
  const asked = [];
  return { asked, zh: false, lang: 'en', mark: '', cfg: { provider: { cloud: false }, workIq: null }, folder: '', script: async (s) => s, hear: async () => ({ text: 'hello', language: 'en', ahead: 1 }),
    write: async (q) => { asked.push(q); const r = replies.shift() ?? ''; if (r instanceof Error) throw r; return r; }, ...more };
}
test('the computer: the other person answers in their role, with an answer ready when the model gives none', async () => {
  const { tool } = await practice.run(practiceRequest('let me practise asking for a raise'), context());
  assert.deepEqual([tool.kind, tool.who, tool.turns, tool.cloud], ['practice', 'Your boss', 5, '']);
  const cloud = await practice.run({ kind: 'practice', about: 'A job interview' }, context([], { cfg: { provider: { cloud: true, name: 'OpenAI' } } }));
  assert.match(cloud.tool.cloud, /sent to OpenAI/);

  const reply = practice.phone['POST practice-reply'], ctx = context(['Boss: Why now?', '', 'Come in. You wanted to see me?', new Error('no model')]);
  const talk = [{ them: tool.opener, me: 'I want a raise.' }], body = { about: 'x', role: "the user's boss", talk, lang: 'en' };
  assert.deepEqual(await reply(ctx, { body }), { reply: 'Why now?' });
  assert.equal(ctx.asked[0].want, 'I want a raise.'); assert.equal(ctx.asked[0].history.at(-1).content, tool.opener);
  assert.match((await reply(ctx, { body })).reply, /\?$/, 'nothing came: a question of our own');
  assert.notEqual((await reply(ctx, { body })).reply, tool.opener, 'the same line twice: a question of our own');
  await assert.rejects(reply(ctx, { body }), /no model/);
  for (const bad of [null, {}, { talk: 'x' }, { talk: [{ them: 'a' }] }]) await assert.rejects(reply(ctx, { body: bad }), /Say something/);
  assert.match(roleRules({ about: 'a', role: 'b', last: true }), /last reply/); assert.match(roleRules({ about: 'a', role: 'b', hard: true }), /hard to convince/);
});
test('the computer: a thank-you or a goodbye is an answer; silence, and what is made up for it, is none', async () => {
  const loud = Buffer.alloc(32000); for (let i = 8000; i < 24000; i += 2) loud.writeInt16LE(Math.round(9000 * Math.sin(i / 5)), i);
  const heard = async (text, body = loud) => (await practice.phone['POST practice-hear'](context([], { hear: async () => ({ text, language: 'en', ahead: 1 }) }), { body })).heard;
  for (const text of ['Thank you.', 'Thank you very much.', 'Thanks.', 'Bye.', 'Bye-bye.', 'Bye, bye.', '谢谢。', 'I want a raise.']) { assert.equal(await heard(text), text); assert.equal(await heard(text, Buffer.alloc(32000)), '', 'nobody spoke'); }
  for (const text of ['you', 'You.', 'you you you', 'Thanks for watching!', '谢谢观看', '[BLANK_AUDIO]', 'Thank you. Thank you. Thank you.']) assert.equal(await heard(text), '', text);
});
test('the computer: how it went needs the model for one sentence only, and does without it', async () => {
  const end = practice.phone['POST practice-end'], lines = ['Maybe I could get a raise, sorry, maybe.', 'I did the work of two people because Tom left.'];
  assert.equal((await end(context(['I would like a raise.']), { body: { lines } })).say, 'I would like a raise.');
  assert.equal((await end(context([new Error('gone')]), { body: { lines } })).say, 'I could get a raise.');
  const ctx = context(); await end(ctx, { body: { lines: ['I did the work of two people because Tom left. Can we talk about it?'] } }); assert.equal(ctx.asked.length, 0);
});
test('the computer: cards are kept only when that is chosen, and never while Work IQ is on', async () => {
  const folder = temp(), ctx = context(['gato = cat\nperro = dog\npez = fish'], { folder });
  const { tool } = await cards.run(cardsRequest('teach me three Spanish words'), ctx);
  assert.deepEqual(tool.cards.map(([f]) => f), ['gato', 'perro', 'pez']); assert.equal(tool.keep, true); assert.deepEqual(fs.readdirSync(folder), []);
  const body = { title: tool.title, cards: tool.cards, missed: ['perro'], lang: 'en' }, workIq = context(['a = b\nc = d'], { folder, cfg: { provider: {}, workIq: {} } });
  await assert.rejects(cards.phone['POST cards-keep'](workIq, { body }), /Work IQ/); assert.deepEqual(fs.readdirSync(folder), []);
  assert.equal((await cards.run(cardsRequest('teach me three Spanish words'), workIq)).tool.keep, false);
  const { id } = await cards.phone['POST cards-keep'](ctx, { body });
  assert.deepEqual(cards.pc['GET cards'] && (await cards.pc['GET cards'](ctx)).sets.map((s) => [s.id, s.cards.length]), [[id, 3]]);
  const again = await cards.run({ do: 'open', name: 'Spanish' }, ctx);
  assert.equal(again.tool.id, id); assert.equal(again.tool.early, true, 'practised today: nothing is due');
  assert.match((await cards.run({ do: 'open', name: 'French' }, ctx)).reply, /You have: Spanish/);
  const saved = await cards.pc['POST cards-save'](ctx, { body: { title: 'Mine', text: 'a = b\nnonsense\nc = d' } }); assert.equal(saved.sets.length, 2); assert.equal(saved.left, 1);
  await assert.rejects(cards.pc['POST cards-save'](ctx, { body: { title: 'x', text: 'nothing here' } }), /at least one card/);
  assert.deepEqual((await cards.pc['POST cards-delete'](ctx, { body: { all: true } })).sets, []);
  assert.match((await cards.run({ do: 'open', name: '' }, ctx)).reply, /No cards are kept/);
  fs.rmSync(folder, { recursive: true });
});

test('kept cards: a file from a Windows editor is read, and one that cannot be read is shown, left alone and can be deleted', async (t) => {
  const folder = temp(), ctx = context([], { folder }), dir = path.join(folder, 'cards'), shown = async () => (await cards.pc['GET cards'](ctx)).sets;
  const id = cardStore(folder).save({ title: 'Spanish', cards: [['gato', 'cat'], ['perro', 'dog']] }), file = path.join(dir, `${id}.json`), good = fs.readFileSync(file, 'utf8');
  for (const as of [Buffer.from(`\ufeff${good}`), utf16(good)]) { fs.writeFileSync(file, as); assert.equal((await cards.run({ do: 'open', name: 'Spanish' }, ctx)).tool?.cards.length, 2); }
  for (const bad of ['', Buffer.alloc(40), good.slice(0, 60), 'null', '{"title":"Spanish"}']) {
    fs.writeFileSync(file, bad); const [set] = await shown();
    assert.deepEqual([set?.id, set?.damaged, set?.due, set?.cards], [id, true, 0, []], JSON.stringify(String(bad)));
    assert.match((await cards.run({ do: 'open', name: 'Spanish' }, ctx)).reply, /cannot be read.*My things/); assert.match(cards.held(ctx).en, /1 set /);
    assert.throws(() => cardStore(folder).save({ id, title: 'x', cards: [['a', 'b']] }), /damaged/); assert.throws(() => cardStore(folder).mark(id, 'gato', true), /damaged/);
    assert.deepEqual(fs.readFileSync(file), Buffer.from(bad), 'nothing is written over it');
  }
  assert.equal(await cards.match('Practise my French cards', ctx) === null, false); assert.equal(await cards.match('What is the capital of France?', ctx), null, 'other questions go on');
  assert.deepEqual((await cards.pc['POST cards-delete'](ctx, { body: { id } })).sets, []); assert.deepEqual(fs.readdirSync(dir), []);
  // one that another program holds is not called damaged
  fs.writeFileSync(file, good); const free = held(t, file); const [busy] = await shown(); assert.match(busy.title, /cannot be opened/);
  assert.throws(() => cardStore(folder).mark(id, 'gato', true), (e) => e.status === 500 && /cannot be opened/.test(e.message)); free();
  assert.equal((await shown())[0].cards.length, 2); assert.equal(fs.readFileSync(file, 'utf8'), good);
  // what a person wrote by hand and is no card stays in the file
  fs.writeFileSync(file, JSON.stringify({ title: 'Years', cards: [{ front: 'a', back: 'b' }, { front: 1912, back: 'Titanic' }] }));
  cardStore(folder).mark(id, 'a', true); assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')).cards.at(-1), { front: 1912, back: 'Titanic' });
  fs.rmSync(folder, { recursive: true });
});

const RIGHT_FIRST = 'Q1: Which planet is red?\nRIGHT: Mars\nWRONG: Venus\nWRONG: Saturn\n\nQ2: Which planet is red?\nRIGHT: Mars\nWRONG: Venus\nWRONG: Saturn\n\nQ3: How many moons has Earth?\nRIGHT: One\nWRONG: Two\nWRONG: one\n';
test('quiz: the right answer comes first from the model and lands anywhere, and no question comes twice', () => {
  for (const [random, right] of [[0, 0], [0.5, 1], [0.99, 2]]) {
    const [q, moons, ...rest] = readQuiz(RIGHT_FIRST, { random: () => random });
    assert.equal(q.right, right); assert.equal(q.choices[right], 'Mars'); assert.equal(q.choices.length, 3); assert.equal(q.ask, 'Which planet is red?');
    assert.deepEqual([...moons.choices].sort(), ['One', 'Two'], 'a wrong answer that is the right one is left out'); assert.equal(rest.length, 0);
  }
  assert.equal(readQuiz(RIGHT_FIRST, { not: ['which planet is red'] }).length, 1);
  const five = Array.from({ length: 7 }, (_, i) => `Q${i}: Number ${i}?\nRIGHT: ${i}\nWRONG: a\nWRONG: b\n`).join('\n');
  assert.equal(enough('quiz', five), true);
  assert.equal(enough('quiz', five.slice(0, five.indexOf('Q6')).trimEnd()), false, 'the last wrong answer is still being written');
});
test('quiz: a question the model answers differently the second time is left out, unless none is left', async () => {
  const run = async (...answers) => (await basics.run({ kind: 'quiz', do: 'make', topic: 'x' }, context([RIGHT_FIRST, ...answers]))).tool.questions.map((q) => q.choices[q.right]);
  assert.deepEqual(await run('Mars', '- Two.'), ['Mars']); assert.deepEqual(await run('I am not sure', new Error('gone')), ['Mars', 'One']);
  assert.deepEqual(await run('Venus', 'Two'), ['Mars', 'One']);
});
test('quiz: five new questions are not the old ones', async () => {
  const ctx = context([RIGHT_FIRST, 'nothing']), more = basics.phone['POST quiz-more'];
  const { questions } = await more(ctx, { body: { about: 'planets', not: ['How many moons has Earth?'], lang: 'en' } });
  assert.deepEqual(questions.map((q) => q.ask), ['Which planet is red?']); assert.match(ctx.asked[0].want, /planets[\s\S]*How many moons/);
  await assert.rejects(more(ctx, { body: null }), /new questions/);
});

// ---- on the glasses ------------------------------------------------------------------
const settle = () => new Promise((r) => setImmediate(r));
/** The tools, with a computer that answers from `replies` ({ name: value, function or Error }). */
function setUp(replies = {}, more = {}) {
  const got = { drawn: [], home: 0, posts: [], t: 1e6, mic: false, sound: null };
  got.tools = makeTools({ draw: (s) => got.drawn.push(s), home: () => { got.home++; }, now: () => got.t,
    hear: async (fn) => { got.mic = true; got.sound = fn; return true; }, deaf: () => { got.mic = false; got.sound = null; },
    post: async (name, body, signal) => { got.posts.push([name, body]); const r = replies[name]; const v = typeof r === 'function' ? await r(body, signal) : r; if (v instanceof Error) throw v; return v; }, ...more });
  got.say = async () => { got.tools.tap(); await settle(); got.sound?.(new Uint8Array(3200)); got.tools.tap(); await settle(); await settle(); };
  Object.defineProperty(got, 'screen', { get: () => got.drawn.at(-1) });
  return got;
}
const SCENE = { kind: 'practice', about: 'Asking for a raise', who: 'Your boss', role: "the user's boss", opener: 'You wanted to see me?', turns: 2, cloud: '', mark: '', lang: 'en' };
const END = { good: 'You gave a reason:', line: 'because I am good', better: 'You said "maybe" twice. Say it straight, like this:', say: 'I want a raise.' };

test('practice: speak, get an answer, and after the last turn how it went', async () => {
  let n = 0;
  const g = setUp({ 'practice-hear': () => ({ heard: `answer ${++n}` }), 'practice-reply': (b) => ({ reply: b.last ? 'All right, you get it.' : 'Why?' }), 'practice-end': END });
  g.tools.take(SCENE); assert.match(g.screen, /Your boss {3}1\/2[\s\S]*You wanted to see me\?[\s\S]*Tap: talk/); assert.equal(g.mic, false, 'the microphone waits for a tap');
  g.tools.tap(); await settle(); assert.equal(g.mic, true); assert.match(g.screen, /You wanted to see me\?[\s\S]*Listening/);
  g.sound(new Uint8Array(3200)); g.tools.tap(); assert.equal(g.mic, false); await settle(); await settle();
  assert.match(g.screen, /2\/2[\s\S]*Why\?/); assert.ok(g.drawn.some((s) => s.includes('You: answer 1') && s.includes('Your boss is thinking')));
  await g.say(); assert.match(g.screen, /you get it[\s\S]*how did it go/);
  g.tools.tap(); await settle(); assert.match(g.screen, /You gave a reason:\n\n"because I am good"/);
  assert.deepEqual(g.posts.at(-1)[1].lines, ['answer 1', 'answer 2']);
  g.tools.tap(); assert.match(g.screen, /"I want a raise\."/);
  g.tools.tap(); assert.match(g.screen, /> Once more\n/); g.tools.down(); g.tools.tap(); assert.match(g.screen, /1\/2[\s\S]*only have a minute/);
  await g.say(); assert.equal(g.posts.at(-1)[1].hard, true, 'tougher');
});
test('practice: an answer can be taken back, and a swipe down or "stop" ends it', async () => {
  const words = ['one', 'two', 'Stop.'];
  const g = setUp({ 'practice-hear': () => ({ heard: words.shift() }), 'practice-reply': (b) => ({ reply: `to ${b.talk.at(-1).me}` }), 'practice-end': END });
  g.tools.take({ ...SCENE, turns: 5 });
  g.tools.up(); g.tools.down(); assert.match(g.screen, /1\/5/, 'nothing to take back or to look at yet');
  await g.say(); g.tools.up(); assert.match(g.screen, /1\/5[\s\S]*You wanted to see me/);
  await g.say(); assert.deepEqual(g.posts.at(-1)[1].talk.map((t) => t.me), ['two']);
  await g.say(); assert.match(g.screen, /You gave a reason/); g.tools.tap(); g.tools.tap(); g.tools.down(); g.tools.down(); assert.match(g.screen, /> Go on/); g.tools.tap(); assert.match(g.screen, /2\/5[\s\S]*to two/);
  g.tools.down(); await settle(); assert.match(g.screen, /You gave a reason/);
});
test('speaking: silence, a computer that is gone, and a microphone that does not start are all said, and nothing is lost', async () => {
  const hears = [{ heard: '' }, new Error("Can't reach the computer."), { heard: 'I want a raise' }], replies = [new Error('LM Studio is not running.'), { reply: 'Why?' }];
  const g = setUp({ 'practice-hear': () => hears.shift(), 'practice-reply': () => replies.shift() });
  g.tools.take(SCENE);
  await g.say(); assert.match(g.screen, /I heard nothing\./);
  await g.say(); assert.match(g.screen, /Can't reach the computer[\s\S]*send again/); assert.equal(g.mic, false);
  g.tools.tap(); await settle(); await settle(); assert.match(g.screen, /LM Studio is not running[\s\S]*try again/);
  assert.equal(g.posts[1][1], g.posts[2][1], 'the same recording was sent again');
  g.tools.tap(); await settle(); assert.match(g.screen, /Why\?/); assert.deepEqual(g.posts.at(-1)[1].talk.length, 1);
  const deafOne = setUp({}, { hear: async () => false }); deafOne.tools.take(SCENE); deafOne.tools.tap(); await settle(); assert.match(deafOne.screen, /did not start/);
  const never = setUp({}, { hear: () => new Promise(() => {}) }); never.tools.take(SCENE); never.tools.tap(); never.t += 9000; never.tools.tick(); assert.match(never.screen, /did not start/);
});
test('speaking: the microphone goes off after 30 seconds, on a double tap, in the background and for a question, and the display says so', async () => {
  for (const [how, what] of [['time', (g) => { g.t += 30001; g.tools.tick(); }], ['double tap', (g) => g.tools.close()], ['background', (g) => g.tools.rest()], ['question', (g) => g.tools.away()]]) for (const tool of [SCENE, { kind: 'decide', topic: 'The job', options: [], lang: 'en' }]) {
    const g = setUp({ 'practice-hear': new Promise(() => {}) });
    g.tools.take(tool); g.tools.tap(); await settle(); g.sound(new Uint8Array(320)); assert.equal(g.mic, true);
    what(g); await settle();
    if (how === 'double tap') { assert.equal(g.tools.open, tool.kind, 'it ends what is being said, not the tool'); assert.equal(g.mic, false); g.tools.close(); assert.equal(g.tools.open, ''); }
    assert.equal(g.mic, false, how); if (how !== 'question') assert.doesNotMatch(g.home ? '' : g.screen, /Listening/, how);
    assert.equal(g.posts.length, how === 'time' ? 1 : 0, how);
    if (how === 'background') { assert.equal(g.tools.open, tool.kind); assert.match(g.screen, /Recording stopped/); }
  }
});
test('a late answer does not turn up in what was opened since', async () => {
  let answer; const g = setUp({ 'practice-hear': { heard: 'hi' }, 'practice-reply': () => new Promise((r) => { answer = r; }) });
  g.tools.take(SCENE); await g.say(); g.tools.close(); assert.equal(g.home, 1);
  g.tools.take({ ...SCENE, opener: 'New one' }); const n = g.drawn.length;
  answer({ reply: 'Old one' }); await settle(); assert.equal(g.drawn.length, n); assert.match(g.screen, /New one/);
});
test('leaving a practice while the computer works on it stops that work; a timer that rings over it does not', async () => {
  for (const leave of ['close', 'away', 'forgetAll']) for (const at of ['practice-reply', 'practice-end']) {
    const stops = {}, hang = (name) => (b, signal) => (name === at ? new Promise(() => { stops[name] = signal; }) : { reply: 'Why?' });
    const g = setUp({ 'practice-hear': { heard: 'hi' }, 'practice-reply': hang('practice-reply'), 'practice-end': hang('practice-end') });
    g.tools.take({ kind: 'timer', do: 'start', seconds: 60, label: '', lang: 'en' }); g.tools.take(SCENE); await g.say(); if (at === 'practice-end') { g.tools.down(); await settle(); }
    assert.equal(stops[at]?.aborted, false, `${at} is on its way, and can be stopped`);
    g.t += 61000; g.tools.tick(); assert.ok(g.tools.rings); g.t += 1000; g.tools.tap(); assert.equal(stops[at].aborted, false); g.t += 1000;
    g.tools[leave](); assert.equal(stops[at].aborted, true, `${leave} during ${at}`);
  }
});
test('what is typed on the phone goes to the open practice, and to nothing else', async () => {
  const g = setUp({ 'practice-reply': { reply: 'Why?' } });
  assert.equal(g.tools.typed('hello'), null);
  g.tools.take(SCENE); assert.equal(g.tools.typed('I want a raise'), true); await settle(); assert.match(g.screen, /Why\?/);
  g.tools.take({ kind: 'list', do: 'start', title: 'L', items: ['a'], lang: 'en' }); assert.equal(g.tools.typed('hello'), null);
});
test('what is typed during a decision never becomes a question to the model', async () => {
  const g = setUp({ 'practice-hear': new Promise(() => {}) }), job = { kind: 'decide', topic: 'The job', options: [], lang: 'en' };
  g.tools.take(job); await g.say(); assert.match(g.screen, /One moment/);
  assert.equal(g.tools.typed('My secret'), true); assert.match(g.screen, /2\/7[\s\S]*Noted: My secret/);
  g.tools.take({ kind: 'timer', do: 'start', seconds: 1, label: '', lang: 'en' }); g.tools.take(job); g.t += 5000; g.tools.tick(); assert.match(g.screen, /Time's up/);
  assert.equal(g.tools.typed('Another secret'), true, 'also while a timer rings over it'); assert.match(g.screen, /Time's up/); g.t += 700; g.tools.tap(); assert.match(g.screen, /Noted: Another secret/);
});
test('a typed line in a practice: it replaces an answer that did not arrive, and waits its turn otherwise', async () => {
  const replies = [new Error('gone'), new Promise(() => {})], g = setUp({ 'practice-reply': () => replies.shift() });
  g.tools.take(SCENE); g.tools.typed('one'); await settle(); assert.match(g.screen, /gone/);
  assert.equal(g.tools.typed('two'), true); await settle(); assert.deepEqual(g.posts.at(-1)[1].talk.map((t) => t.me), ['two']);
  assert.equal(g.tools.typed('three'), false); assert.equal(g.posts.length, 2);
});

test('decide: the wearer’s own words come back for and against, and what matters can be marked', async () => {
  assert.deepEqual(reasons('Um, the pay is 3.5 percent better. And I like the team!'), ['The pay is 3.5 percent better', 'I like the team!']); assert.deepEqual(reasons('Nothing.'), []); assert.deepEqual(reasons('工资更高。离家近。'), ['工资更高', '离家近']);
  const g = setUp(); g.tools.take({ kind: 'decide', topic: 'The job offer', options: [], lang: 'en' });
  assert.match(g.screen, /The job offer {3}1\/7[\s\S]*good about it/);
  for (const s of ['The pay is better. I like the team.', 'It is far away.', 'nothing']) g.tools.typed(s);
  g.tools.up(); assert.match(g.screen, /3\/7/); for (let i = 0; i < 5; i++) g.tools.down();
  assert.match(g.screen, /^For 2 {3}Against 1\n- For -\n> \+ The pay is better\n {3}\+ I like the team/);
  g.tools.tap(); assert.match(g.screen, /> \+\* The pay/, 'marked, and still for'); g.tools.down(); g.tools.down(); assert.match(g.screen, /- For -\n {3}\+\* The pay[\s\S]*- Against -\n> - It is far away[\s\S]*Down: sum up/, 'each heading stands above its own lines');
  g.tools.tap(); g.tools.down(); assert.match(g.screen, /^What matters most to you:\n- For -\n {3}\+ The pay is better\n- Against -\n {3}- It is far away/); g.tools.up(); assert.match(g.screen, /> -\* It/);
  assert.equal(g.posts.length, 0, 'typed: nothing is sent anywhere');
  g.tools.take({ kind: 'decide', topic: '', options: ['Stay', 'Go'], lang: 'en' }); assert.match(g.screen, /good about "Stay"/);
  g.tools.typed('Home'); assert.match(g.screen, /Noted: Home\n\nWhat/); g.tools.typed('Sun'); g.tools.down(); g.tools.down(); g.tools.typed('Everyone'); assert.match(g.screen, /Noted: Everyone[\s\S]*Up: say it again/, 'the last one can be checked too'); g.tools.up(); assert.match(g.screen, /5\/5/); g.tools.down(); assert.match(g.screen, /^Stay \+1 -0 {3}Go \+1 -0\n- Stay: For -/);
  g.tools.take({ kind: 'decide', topic: '', options: ['The red car', 'The blue car'], lang: 'en' }); for (const a of 'abcde') g.tools.typed(a); g.tools.tap();
  for (let i = 0; i < 5; i++) { const l = g.screen.split('\n').slice(1, -1).filter(Boolean); l.forEach((x, n) => assert.ok(!/^- .* -$/.test(x) || (l[n + 1] && !/^- .* -$/.test(l[n + 1])), `a heading without its lines:\n${g.screen}`)); g.tools.down(); }
  g.tools.take({ kind: 'decide', topic: 'x', options: [], lang: 'en' }); for (let i = 0; i < 7; i++) g.tools.down(); assert.match(g.screen, /nothing to weigh/); assert.equal(g.tools.open, '');
});

const DECK = { kind: 'cards', do: 'start', title: 'Spanish words', cards: [['gato', 'cat'], ['perro', 'dog'], ['pez', 'fish'], ['sol', 'sun'], ['pan', 'bread']], keep: true, lang: 'en' };
test('practice: the first screen names the scene, "tougher" is another start, and one can go on after the last turn', async () => {
  const g = setUp({ 'practice-reply': (b) => ({ reply: b.last ? 'Fine.' : 'Why?' }), 'practice-end': END });
  g.tools.take({ ...SCENE, turns: 1 }); assert.ok(g.screen.includes(`You practise: ${SCENE.about}`));
  g.tools.typed('More pay, please'); await settle(); g.tools.tap(); await settle(); g.tools.tap(); g.tools.tap(); g.tools.down(); g.tools.down(); assert.match(g.screen, /> Go on/);
  g.tools.tap(); assert.match(g.screen, /2\/2/); g.tools.down(); await settle(); g.tools.tap(); g.tools.tap(); g.tools.down(); g.tools.tap(); assert.match(g.screen, /\(tougher\)[\s\S]*only have a minute/);
  const ctx = context(['I can offer three percent. Is there anything else?', 'What else?']), ask = () => practice.phone['POST practice-reply'](ctx, { body: { about: 'x', role: 'y', last: true, talk: [{ them: 'a', me: 'b' }], lang: 'en' } });
  assert.equal((await ask()).reply, 'I can offer three percent.', 'no question that nobody can answer'); assert.match((await ask()).reply, /think about it/);
});
test('cards and quiz: missing cards are asked for once, and a question in other words is the same question', async () => {
  const ctx = context(['gato = cat\nperro = dog', 'gato = cat\npez = fish\nsol = sun']), asked = cardsRequest('teach me five Spanish words');
  const { tool } = await cards.run(asked, ctx); assert.deepEqual(tool.cards.map(([f]) => f), ['gato', 'perro', 'pez', 'sol']); assert.equal(ctx.asked.length, 2); assert.match(ctx.asked[1].want, /gato, perro/);
  const g = setUp(); g.tools.take({ ...tool, lang: 'en' }); assert.match(g.screen, /4 good ones out of 5/);
  const q = (n, ask) => `Q${n}: ${ask}\nRIGHT: Saturn\nWRONG: Mars\nWRONG: Venus\n`;
  assert.equal(readQuiz(q(1, 'Which planet is known for having the most moons?') + q(2, 'What planet has the most moons?') + q(3, 'Which planet has rings?')).length, 2);
});
test('cards in Chinese are asked for in Chinese, and the pattern written out as a title is no card', async () => {
  const ctx = context(['单词 = 意思\nhola = 你好\nagua = 水\nsol = 太阳'], { zh: true, lang: 'zh' }), { tool } = await cards.run(cardsRequest('教我三个西班牙语单词'), ctx);
  assert.deepEqual(tool.cards.map(([f]) => f), ['hola', 'agua', 'sol']); assert.match(ctx.asked[0].system, /单词 = 中文意思/); assert.match(ctx.asked[0].want, /西班牙语 = 中文/);
});
test('cards: turn over, know or miss, and what was missed comes back until it is known', async () => {
  const g = setUp({ 'cards-keep': { id: 'abc' }, 'cards-mark': { ok: true } });
  g.tools.take(DECK); assert.match(g.screen, /0\/5 known\n\ngato\n\nTap: turn over/); g.tools.up(); assert.match(g.screen, /gato/, 'a swipe before it is turned does nothing');
  g.tools.tap(); assert.match(g.screen, /gato\n\ncat/); g.tools.down();
  const seen = []; for (let i = 0; i < 5; i++) { seen.push(g.screen.split('\n')[2]); g.tools.tap(); g.tools.up(); }
  assert.deepEqual(seen, ['perro', 'pez', 'sol', 'gato', 'pan']);
  assert.match(g.screen, /Done! 4 of 5[\s\S]*> The missed ones again \(1\)[\s\S]*Keep these cards/); assert.equal(g.posts.length, 0, 'nothing is kept by itself');
  assert.doesNotMatch(g.screen, /All of them/, 'four lines at most'); for (let i = 0; i < 2; i++) g.tools.down(); g.tools.tap(); await settle();
  assert.deepEqual([g.posts[0][0], g.posts[0][1].missed], ['cards-keep', ['gato']]); assert.match(g.screen, /Kept on the computer/); assert.doesNotMatch(g.screen, /Keep these/);
  g.tools.tap(); assert.match(g.screen, /0\/1 known\n\ngato/);
  g.tools.tap(); g.tools.up(); g.tools.tap(); assert.match(g.screen, /\n\ncat\n/, 'the other way round');
});
test('cards: a question takes the display, and the round comes back where it was', () => {
  const g = setUp(); g.tools.take(DECK); g.tools.tap(); g.tools.up(); g.tools.tap(); assert.match(g.screen, /1\/5 known[^]*perro\n\ndog/);
  g.tools.away(); assert.equal(g.tools.goBack(), true); assert.match(g.screen, /1\/5 known[^]*perro\n\ndog/);
  g.tools.close(); g.tools.away(); assert.equal(g.tools.goBack(), false, 'a round that was closed stays closed');
});
test('cards: a kept set tells the computer about the first answer to each card, once', async () => {
  let calls = 0; const g = setUp({ 'cards-mark': () => (calls++ ? { ok: true } : new Error('gone')) }); g.tools.take({ ...DECK, cards: DECK.cards.slice(0, 2), id: 'x', keep: undefined });
  g.tools.tap(); g.tools.down(); await settle(); for (let i = 0; i < 2; i++) { g.tools.tap(); g.tools.up(); await settle(); }
  assert.deepEqual(g.posts.map(([, b]) => [b.front, b.knew]), [['gato', false], ['gato', false], ['perro', true]], 'what did not arrive is sent again with the next');
});
test('quiz: a question or closing it calls off the questions still being written, so nobody waits for them; they go on when the quiz is back', async () => {
  const signals = [], sent = [], q = (n) => ({ ask: `N${n}?`, choices: ['a', 'b'], right: 0 }), quiz = () => ({ kind: 'quiz', title: 'T', about: 'T', questions: [q(1)], of: 3, lang: 'en' });
  let text = '';
  const tools = makeTools({ draw: (t) => { text = t; }, post: (name, body, signal) => new Promise((done, lost) => { signals.push(signal); sent.push(done); signal?.addEventListener('abort', () => lost(new Error('Stopped.'))); }) });
  tools.take(quiz()); assert.equal(signals.length, 1); assert.equal(signals[0].aborted, false);
  tools.away(); await settle(); assert.equal(signals[0].aborted, true); assert.equal(tools.goBack(), true); assert.match(text, /Question 1\/3/, 'no question is lost');
  assert.equal(signals.length, 2, 'asked for again'); sent[1]({ questions: [q(2), q(3)] }); await settle(); tools.tap(); tools.tap(); assert.match(text, /Question 2\/3\nN2\?/);
  tools.take(quiz()); tools.close(); assert.equal(signals[2].aborted, true);
});
test('quiz: the first question is there as soon as it is written and checked, the others come while it is answered', async () => {
  const wants = [], ask = async (more) => { const ctx = { ...context([RIGHT_FIRST.slice(0, RIGHT_FIRST.indexOf('Q2')), 'Mars']), ...more }, write = ctx.write; ctx.write = (p) => { wants.push(p); return write(p); }; return (await basics.run({ kind: 'quiz', do: 'make', topic: 'planets' }, ctx)).tool; };
  const tool = await ask({ tools: true });
  assert.equal(tool.questions.length, 1); assert.equal(tool.of, 5);
  assert.equal(wants[0].enough(RIGHT_FIRST.slice(0, RIGHT_FIRST.indexOf('Q2'))), true, 'the model stops after one'); assert.equal((await ask({})).of, undefined, 'a screen without the tools gets all of it at once');
  let send; const q = (n) => ({ ask: `N${n}?`, choices: ['a', 'b'], right: 0 }), late = () => new Promise((r) => { send = r; }), g = setUp({ 'quiz-more': late });
  g.tools.take({ kind: 'quiz', title: 'T', about: 'T', questions: [q(1)], of: 5, lang: 'en' });
  assert.match(g.screen, /Question 1\/5\nN1\?/); assert.deepEqual([g.posts[0][1].most, g.posts[0][1].not], [4, ['N1?']]);
  g.tools.tap(); g.tools.tap(); assert.match(g.screen, /Writing question 2 of 5/); g.tools.tap(); assert.match(g.screen, /Writing question 2 of 5/);
  send({ questions: [q(2), q(3)] }); await settle(); assert.match(g.screen, /Question 2\/3\nN2\?/, 'as many as came');
  const lost = setUp({ 'quiz-more': new Error('gone') }); lost.tools.take({ kind: 'quiz', title: 'T', about: 'T', questions: [q(1)], of: 5, lang: 'en' });
  await settle(); lost.tools.tap(); lost.tools.tap(); assert.match(lost.screen, /Your score: 1\/1/, 'nothing more came: it ends with what there was');
});
test('quiz: the other questions are asked for with the mark the quiz came with; when the settings were changed it says so and is let go', async () => {
  const q = (n) => ({ ask: `N${n}?`, choices: ['a', 'b'], right: 0 }), tool = { kind: 'quiz', title: 'T', about: 'T', questions: [q(1)], of: 5, lang: 'en', since: 'mark-1' };
  const g = setUp({ 'quiz-more': { over: 'The settings were changed.' } }); g.tools.take(tool);
  assert.equal(g.posts[0][1].since, 'mark-1'); await settle();
  assert.match(g.screen, /The settings were changed\./); assert.ok(!g.tools.open, 'the quiz is gone'); g.tools.tick(); assert.equal(g.posts.length, 1, 'and nothing is asked for again');
  // the new ones at the end carry it as well
  const more = setUp({ 'quiz-more': { questions: [q(2)] } }); more.tools.take({ ...tool, of: undefined }); more.tools.tap(); more.tools.tap(); more.tools.tap(); await settle();
  assert.equal(more.posts[0][1].since, 'mark-1'); assert.match(more.screen, /N2\?/);
  // closed while they are being written: the request is called off
  let stopped = false; const held = setUp({ 'quiz-more': (body, signal) => new Promise((_, no) => { signal?.addEventListener('abort', () => { stopped = true; no(new Error('off')); }); }) });
  held.tools.take(tool); held.tools.close(); await settle(); assert.ok(stopped);
});
test('quiz: at the end the missed ones again, or five new ones', async () => {
  const q = (ask) => ({ ask, choices: ['a', 'b'], right: 0 }), g = setUp({ 'quiz-more': { questions: [q('New?')] } });
  g.tools.take({ kind: 'quiz', title: 'T', about: 'T', questions: [q('One?'), q('Two?')], lang: 'en' });
  g.tools.down(); g.tools.tap(); assert.match(g.screen, /You said: b/); g.tools.tap(); g.tools.tap(); g.tools.tap();
  assert.match(g.screen, /Your score: 1\/2[\s\S]*missed ones again \(1\)/); g.tools.tap(); assert.match(g.screen, /1\/1\nOne\?/);
  if (!/> [AB]\. a/.test(g.screen)) g.tools.down();                         // the answers are in a new order
  g.tools.tap(); g.tools.tap(); assert.match(g.screen, /well done/); g.tools.tap(); await settle();
  assert.deepEqual(g.posts[0][1].not, ['One?', 'Two?']); assert.match(g.screen, /New\?/);
});

test('every screen fits on the display, in each language, with the longest words the computer sends', async () => {
  const long = 'a very long line that goes on and on and on '.repeat(5).slice(0, 200), zh = '很长的一行字一直写下去写到电脑把它截断为止所以这里已经很长很长了'.repeat(3).slice(0, 90);
  for (const lang of ['en', 'zh', 'zh-Hant']) for (const text of [long, zh, 'x'.repeat(200)]) for (const fails of [false, true]) {
    const mark = '(not from Work IQ)', bad = new Error(text), g = setUp({ 'practice-hear': fails ? bad : { heard: text }, 'practice-reply': fails ? bad : { reply: text }, 'practice-end': fails ? bad : { good: text.slice(0, 60), line: text, better: text.slice(0, 120), say: text }, 'cards-keep': fails ? bad : { id: 'x' }, 'quiz-more': bad });
    const scene = { ...SCENE, who: text.slice(0, 40), opener: text, cloud: text.slice(0, 80), mark, lang };
    g.tools.take(scene); await g.say(); g.tools.typed(text); await settle(); await g.say(); for (let i = 0; i < 4; i++) { g.tools.tap(); await settle(); }
    g.tools.take({ ...scene, turns: 5 }); g.tools.typed(text); await settle(); g.tools.down(); await settle(); for (let i = 0; i < 2; i++) { g.tools.tap(); await settle(); }
    for (const options of [[], [text.slice(0, 60), text.slice(0, 60)]]) { g.tools.take({ kind: 'decide', topic: text.slice(0, 120), options, lang }); await g.say(); for (let i = 0; i < 8; i++) { g.tools.typed(`${text}. ${text}`); } for (let i = 0; i < 14; i++) g.tools.down(); }
    g.tools.take({ ...DECK, title: text.slice(0, 60), cards: [[text.slice(0, 80), text.slice(0, 120)], ['b', 'c']], mark, early: true, lang });
    for (const go of ['tap', 'down', 'tap', 'up', 'tap', 'up', 'down', 'down', 'down', 'tap']) { g.tools[go](); await settle(); }
    const q = { ask: text.slice(0, 140), choices: [1, 2, 3, 4].map((n) => n + text.slice(0, 39)), right: 1 };
    g.tools.take({ kind: 'quiz', title: text.slice(0, 200), about: 'x', mark, questions: [q], lang }); g.tools.tap(); g.tools.tap(); g.tools.down(); g.tools.tap(); await settle();
    for (const s of g.drawn) {
      const lines = s.split('\n');
      assert.ok(lines.length <= LINES, `${lines.length} lines:\n${s}`);
      for (const l of lines) assert.ok(pixelsOf(l) <= 560, `${pixelsOf(l)} wide: ${l}`);
      assert.ok(Buffer.byteLength(s) <= 999, s);
    }
  }
});

/** A window of the screen My things: the part's own file, on a page of stand-ins, with the feature itself as the computer. */
function thingsWindow(part, feature, ctx) {
  globalThis.addEventListener ??= () => {};                                // the part asks before the page is left
  const page = fakePage(), box = (globalThis.document = page).createElement('div');
  let open;
  const run = async (method, name, body) => { const [route, query] = name.split('?'); return structuredClone(await feature.pc[`${method} ${route}`](ctx, { body, query: new URLSearchParams(query) })); };
  part.mount(box, { get: (name) => run('GET', name), post: (name, body) => run('POST', name, body), say() {}, count() {}, call() {}, shown: (fn) => { open = fn; } });
  const settle = () => new Promise((r) => { setTimeout(r, 20); });
  return { box, open: async () => { globalThis.document = page; await open(); await settle(); }, press: async (words) => { globalThis.document = page; box.querySelectorAll('button').find((b) => b.textContent === words).press(); await settle(); } };
}

test('cards saved in one window are not written over by a window opened before', async (t) => {
  t.after(() => { delete globalThis.document; });
  const ctx = context([], { folder: temp() }), stored = async () => (await cards.pc['GET cards'](ctx)).sets[0].cards.map((c) => c.front);
  await cards.pc['POST cards-save'](ctx, { body: { title: 'Spanish', text: 'gato = cat' } });
  const a = thingsWindow(cardsPart, cards, ctx), b = thingsWindow(cardsPart, cards, ctx);
  await a.open(); await b.open();
  await b.press('Change'); b.box.querySelector('textarea').value = 'gato = cat\nperro = dog'; await b.press('Save cards'); assert.deepEqual(await stored(), ['gato', 'perro']);
  await a.press('Change'); await a.press('Save cards');
  assert.deepEqual(await stored(), ['gato', 'perro']); assert.match(a.box.textContent, /changed somewhere else/);
  await a.press('Save cards'); assert.deepEqual(await stored(), ['gato'], 'a second Save is meant');
  fs.rmSync(ctx.folder, { recursive: true });
});

test('a typed card is never cut short without a word, and may have the same word on both sides', async () => {
  const folder = temp(), ctx = context([], { folder }), save = (text) => cards.pc['POST cards-save'](ctx, { body: { title: 'Mine', text } });
  await assert.rejects(save(`gato = cat\nlong = ${'y'.repeat(121)}`), /Not saved\. The card "long" is too long/);
  await assert.rejects(save(`${'x'.repeat(81)} = short`), /Not saved/);
  assert.equal(cardStore(folder).all().length, 0);
  const got = await save(`taxi = taxi\nlong = ${'y'.repeat(120)}`);
  assert.equal(got.left, 0); assert.deepEqual(got.sets[0].cards.map((c) => c.front), ['taxi', 'long']);
});
