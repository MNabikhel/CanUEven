// Look at this: a picture from the phone (features/photo.mjs, glasses/photo.js). The real bridge runs
// against a stand-in for LM Studio that notes what it was sent; the picture is a made-up one.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanEnv, lookAgain } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';
import { FEATURES, featureFor } from '../features/index.mjs';
import { toolRequest } from '../features/basics.mjs';
import { openAiCompatible } from '../providers.mjs';
import photo, { photoRequest, readLook } from '../features/photo.mjs';
import { makeTools } from '../glasses/index.js';
import { asPages } from '../glasses/photo.js';
import { LINES, LINE_WIDTH, widthOf } from '../glasses/text.js';

// ---- what is asked for ------------------------------------------------------------------
test('taking, looking at and forgetting a picture are recognised as whole sentences', () => {
  for (const [said, want] of [
    ['Forget the picture.', 'done'], ["I'm done with this photo", 'done'], ['please close the picture', 'done'], ['delete that image now', 'done'],
    ['忘掉这张图片。', 'done'], ['把照片删掉吧', 'done'], ['關掉圖片', 'done'],
    ['Take a picture.', 'take'], ['Can you take a photo of this?', 'take'], ['take another picture please', 'take'], ['拍一张照片', 'take'], ['再拍一張照片', 'take'],
    ['What does this say?', 'look'], ['Look at this.', 'look'], ['what does this sign say', 'look'], ['Read this menu to me', 'look'], ['Translate this menu into English', 'look'],
    ['What am I looking at?', 'look'], ['看看这个', 'look'], ['把这张菜单翻译成英语', 'look'], ['把這個牌子上的字翻譯成英語', 'look'], ['这上面写了什么？', 'look'], ['這上面寫了什麼', 'look'],
  ]) assert.equal(photoRequest(said), want, said);
});
test('a question that only mentions a picture stays a question', () => {
  for (const said of ['Who took the first picture of the moon?', 'How do I delete a photo on my phone?', 'What is the picture of Dorian Gray about?', 'How do I take a picture of the stars?',
    'take a picture book to school', 'What does this mean?', 'Translate this', 'Explain that again', 'What is this?', 'What does it say about the weather?', 'Explain this recipe to me', 'Summarize this book', 'Read this to me', 'What does this book say?', 'Translate this letter into French', 'What does this say about our society?', 'Is it rude to take a photo of someone?',
    'forget it', 'close the door', 'Read me a poem', 'Look at this from another angle, is tax fair?', 'I want to forget the picture I saw yesterday, how?', '怎么删除手机里的照片？', '第一张照片是谁拍的？', '这是什么意思？', '不要忘记买牛奶', '拍照片用什么相机好？', '', '  ']) assert.equal(photoRequest(said), '', said);
});
test('the examples it offers for Help are sentences it understands', () => {
  for (const { en, zh } of photo.says) { assert.ok(photoRequest(en), en); assert.equal(photoRequest(zh), photoRequest(en), zh); }
});
test('without a picture an ordinary question passes this feature by, and it is asked last', async () => {
  assert.equal(photo.match('what is the capital of France'), null);
  const order = [], other = (name, more = {}) => ({ name, match: () => { order.push(name); return null; }, ...more });
  await featureFor('x', {}, [other('late', { last: true }), other('a'), other('b')]);
  assert.deepEqual(order, ['a', 'b', 'late'], 'wherever its line stands');
  assert.equal(FEATURES.filter((f) => f.last).length, 1);
});
test('the first look comes out as plain lines, without marks, repeats and chatter', () => {
  assert.deepEqual(readLook('Here is what I see:\n- **Water bill** from Brookvale\n- Pay £86.40\n- Pay £86.40\n\n'), ['Water bill from Brookvale', 'Pay £86.40']);
  assert.deepEqual(readLook('1. Menu\n2. Lunch 12 to 3'), ['Menu', 'Lunch 12 to 3']);
  assert.deepEqual(readLook('Water off\n12. May, 9 to 4'), ['Water off', '12. May, 9 to 4'], 'a date is not a numbered line');
  assert.deepEqual(readLook('First line: Parking ticket'), ['Parking ticket']);
  assert.equal(readLook(Array.from({ length: 40 }, (_, i) => `line number ${i}`).join('\n')).length, 12);
  assert.deepEqual(readLook(''), []);
});

// ---- with a picture held, as the features themselves see it -----------------------------------
/** What a feature gets; a picture is held for as long as fn runs, unless picture is false. */
async function withHeld(fn, { picture = true, ...more } = {}) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-held-')), talk = [], asked = [];
  const ctxOf = (text) => ({ text, zh: /[\u3400-\u9fff]/.test(text), lang: 'en', typed: true, mark: '', folder, features: FEATURES, talk: () => talk, keepInTalk: (q) => talk.push({ role: 'user', content: q }), stay() {}, forget() { photo.forget(); talk.length = 0; }, script: async (t) => t,
    cfg: { workIq: null, llmUrl: 'http://127.0.0.1:1/v1', sttMode: 'built-in', forgetAfterMs: 600000, provider: { cloud: false, name: 'LM Studio', sees: async () => ({ can: true }) }, ...more }, write: async (p) => { asked.push(p); return '- Flour\n- Eggs'; } });
  const h = { ctxOf, asked, talk, remember: (...texts) => fs.writeFileSync(path.join(folder, 'remembered.json'), JSON.stringify({ on: true, items: texts.map((text, n) => ({ id: `n${n}`, at: 1, kind: 'said', text })) })),
    take: () => photo.phone['POST photo'](ctxOf(''), { body: { picture: 'data:image/jpeg;base64,/9j/AAAA' } }),
    to: async (text) => { const w = await featureFor(text, ctxOf(text)); return w ? `${w.feature.name} ${w.asked.do}` : ''; },
    say: async (text) => { const ctx = ctxOf(text), w = await featureFor(text, ctx); return w.feature.run(w.asked, ctx); } };
  try { photo.forget(); if (picture) assert.ok((await h.take()).id); return await fn(h); } finally { photo.forget(); fs.rmSync(folder, { recursive: true, force: true }); }
}
test('with a picture held, "how do I use this?" and "which model is this?" are about what is in it', async () => {
  const about = ['How do I use this?', 'How does it work?', '这个怎么用', '這個怎麼用？', 'Which model is this?', 'what model is this', '这是什么型号', '这是哪个模型？'];
  for (const more of [{}, { workIq: {} }]) await withHeld(async (h) => {
    for (const said of about) assert.equal(await h.to(said), 'photo ask', said);
    for (const [said, want] of [['help', 'help'], ['What can you do?', 'help'], ['What do you hold?', 'hold'], ['Is this private?', 'hold'], ['Which model are you?', 'model'], ['What model do you use?', 'model'], ['Which model is this using?', 'model'], ['Which language model is this?', 'model'], ['你用的是什么模型', 'model'], ['How do I leave?', 'leave'], ['forget everything', 'forget']]) assert.equal(await h.to(said), `touch ${want}`, said);
  }, more);
  await withHeld(async (h) => { for (const said of ['How do I use this?', '这个怎么用']) assert.equal(await h.to(said), 'touch help', said); assert.equal(await h.to('Which model is this?'), 'touch model'); }, { picture: false });
});
test('"translate this menu" is about the menu, not the two words; other sentences are still said in that language', async () => {
  const THIS = ['Translate this menu into Spanish', 'Translate this sign to French.', 'Please translate this lunch menu into German', 'translate the first line of this letter into Spanish', "Translate what's on this label into Italian", 'Translate this bill into French', '把这张菜单翻译成英语', '把這張菜單翻譯成英語', '把这个牌子上的字翻译成英语', '把这封信的第一行翻译成法语'];
  const HELD = ['Translate the menu into Spanish', 'Translate the second dish into French', 'How do you say this menu in French?', 'How do you say the menu in French', '把第一行翻译成英语', '把菜单翻译成英语', '这张菜单用英语怎么说'];
  const WORDS = ['Translate that is my ticket into Spanish', 'Translate I am allergic to peanuts into Spanish', 'How do I say in Mandarin: where is the menu?', 'How do you say can I see the menu in Spanish?', 'How do I say in Spanish: the bill please', 'How do you say the bill in Spanish?', 'How do I say in Spanish: the menu please', '把我不吃猪肉翻译成法语', '谢谢用日语怎么说？', '用英语说：我要看菜单'];
  await withHeld(async (h) => {
    for (const said of [...THIS, ...HELD]) assert.equal(await h.to(said), 'photo ask', said);
    for (const said of WORDS) assert.equal(await h.to(said), 'interpreter phrase', said);
  });
  await withHeld(async (h) => {
    for (const said of THIS) assert.notEqual(await h.to(said), 'interpreter phrase', said);
    for (const said of [THIS[0], '把这张菜单翻译成英语']) assert.equal(await h.to(said), 'photo take', 'how to send a picture');
    for (const said of [...HELD, ...WORDS]) assert.equal(await h.to(said), 'interpreter phrase', said);
  }, { picture: false });
});
test('a list or a quiz about the picture is written from it, and says that it can be misread', async () => {
  await withHeld(async (h) => {
    for (const said of ['Make a shopping list for this recipe', 'make a checklist for this', '做一个这个菜谱的购物清单']) {
      const r = await h.say(said), sent = h.asked.at(-1);
      assert.match(sent.picture ?? '', /^data:image/, said); assert.ok(sent.unless instanceof AbortSignal); assert.match(sent.system, /from what it shows/);
      assert.deepEqual(r.tool.items, ['Flour', 'Eggs']); assert.match(r.reply + r.tool.mark, /misread[\s\S]*misread|可能看错[\s\S]*可能看错/);
    }
    for (const said of ['Quiz me on this page', 'quiz me on it', 'Test me on the first page', '考考我这张图片', '考考我這個']) { await h.say(said); assert.match(h.asked.at(-1).picture ?? '', /^data:image/, said); assert.match(h.asked.at(-1).system, /only about what the picture shows/); assert.doesNotMatch(h.asked.at(-1).system, /well-known/); }
    for (const said of ['Quiz me on the planets', 'Quiz me', 'Make a packing list for this weekend', 'Make a packing list for the beach', '考考我太阳系', '做一个周末行李清单']) { await h.say(said); assert.equal(h.asked.at(-1).picture, undefined, said); }
  });
  await withHeld(async (h) => { await h.say('Make a shopping list for this recipe'); assert.equal(h.asked.at(-1).picture, undefined); }, { picture: false });
  await withHeld(async (h) => { assert.match((await h.say('Make a checklist for this')).tool.mark, /misread\. Not from Work IQ/); }, { workIq: {} });
  // forgotten while it is written: said so, and no list comes of it
  await withHeld(async (h) => {
    const ctx = { ...h.ctxOf('quiz me on this'), write: async () => { photo.forget(); throw new Error('The question was cancelled.'); } }, w = await featureFor(ctx.text, ctx);
    assert.deepEqual(await w.feature.run(w.asked, ctx), { reply: 'The picture is forgotten.' });
  });
});
test('with a picture held, whatever "this" names is in it: a quiz, a list or a translation is made from the picture', async () => {
  await withHeld(async (h) => {
    const made = async (said) => { const n = h.asked.length, w = await featureFor(said, h.ctxOf(said)); await w?.feature.run(w.asked, h.ctxOf(said)); return [w?.feature.name, w?.asked.kind, h.asked[n]?.picture ? 'seen' : '']; };
    for (const said of ['Quiz me on this text', 'Quiz me on this article', 'Test me on that chapter', 'Quiz me on this document', 'quiz me on this painting', 'Quiz me on these words', 'Quiz me on these notes', 'Quiz me on what you see', 'Quiz me about this plant', 'Quiz me on this article about Rome', '考考我这篇文章', '考考我這篇文章', '考考我这幅画', '考考我这些词']) assert.deepEqual(await made(said), ['basics', 'quiz', 'seen'], said);
    for (const said of ['Make a shopping list for these ingredients', 'Make a shopping list for this meal', 'Make a checklist for this form', 'Make a checklist for these instructions', 'Make a shopping list for this recipe for the weekend', 'Make a checklist of this page', 'Make a shopping list with these ingredients', 'Make a checklist of these steps', '做一个这些材料的清单', '做一個這些材料的購物清單']) assert.deepEqual(await made(said), ['basics', 'list', 'seen'], said);
    for (const said of ['Make a packing list for this weekend', 'Make a packing list for this trip', 'Make a packing list for this camping trip', 'Make a to-do list for this week', 'Quiz me on this conversation', 'Quiz me on these words: cat, dog, bird', 'Quiz me on what you know', '做一个这次旅行的行李清单', '做一个这个周末的行李清单', '做一个这趟旅行的行李清单', '做一个这个月的待办清单']) assert.equal((await made(said))[2], '', said);
    assert.deepEqual(toolRequest('Make a checklist of milk and eggs').items, ['milk', 'eggs']); assert.equal(await h.to('Make a checklist of milk and eggs'), 'basics start');
    for (const said of ['Translate this warning into French', 'Translate this form into French', 'Translate this email into French', 'Translate this screen into Spanish', 'Translate the instructions on the box into Spanish', 'Translate this street name into English', 'Translate these ingredients to English', '把这个包装翻译成英语', '把这份说明书翻译成英语', '把這份說明書翻譯成英語', '把说明书上的字翻译成英语']) assert.equal(await h.to(said), 'photo ask', said);
    for (const said of ['Translate this hurts into Spanish', 'Translate this is not mine into French', 'Translate that man took my bag into French', 'Translate this evening into Spanish', 'Translate the bill into French', 'Translate this looks good into Italian', 'How do you say this hurts in French?', '把这个多少钱翻译成英语', '把这个太贵了翻译成英语', '把这是我的票翻译成英语']) assert.equal(await h.to(said), 'interpreter phrase', said);
  });
});
test('a line for a list has a name, also with a picture held', async () => {
  for (const picture of [true, false]) await withHeld(async (h) => {
    for (const said of ['add these ingredients to my shopping list', 'add all of this to my list', 'add it all to the list', 'add all these to the list', 'add this recipe to my list', '把这些材料加到购物清单', '把這些材料加到購物清單']) { assert.equal(await h.to(said), 'basics unnamed', said); assert.equal((await h.say(said)).tool, undefined); }
    for (const said of ['add milk to the list', 'add all the milk to the list', 'add this weekend plans to my list', '把牛奶加到清单里']) assert.equal(await h.to(said), 'basics add', said);
    if (!picture) assert.equal(await h.to('Make a checklist of this page'), 'basics unnamed');
  }, { picture });
});
test('with a picture held, how to use CanUEven or the glasses is still answered from facts', async () => {
  await withHeld(async (h) => {
    for (const said of ['How do I use this app?', 'How does this app work?', 'How do I use the glasses', 'How do the glasses work?', 'How do these glasses work', 'What can I ask?', 'instructions', '眼镜怎么用', '我能说什么']) assert.equal(await h.to(said), 'touch help', said);
    for (const said of ['Who can see this?', 'Is this private?', '谁能看到这个']) assert.equal(await h.to(said), 'touch hold', said);
    for (const said of ['How do I use this thing?', 'How do these work?', 'What can I do with this?', '怎么用', '这个怎么使用']) assert.equal(await h.to(said), 'photo ask', said);
    h.talk.push({ role: 'user', content: 'Why?' }, { role: 'assistant', content: 'So.' });
    for (const said of ['How do I leave?', 'How can I exit', 'how do I quit?', '怎么退出']) assert.equal(await h.to(said), 'touch leave', said);
    for (const said of ['Is this private?', 'How do I use this app?']) assert.equal(await h.to(said), 'photo ask', 'said in a conversation');
  });
});
test('with a picture held, a note that was found leaves a way on to the picture', async () => {
  await withHeld(async (h) => {
    h.remember('My appointment at the dentist is on Tuesday', 'I parked on level 3');
    for (const said of ['When is my appointment?', 'Where did I park?']) {
      assert.equal((await h.say(said)).tool.ask, said);
      FEATURES.find((f) => f.name === 'kept').phone['POST kept-ask'](h.ctxOf(''), { body: { text: said } }); assert.equal(await h.to(said), 'photo ask', said);
    }
    photo.forget(); assert.equal((await h.say('When is my appointment?')).tool.ask, undefined, 'as before without one');
  });
});
test('"forget it" and "forget the picture" are about the picture that came last, not about a note', async () => {
  await withHeld(async (h) => {
    h.remember("Grandma's picture is in the attic", 'I parked on level 3');
    assert.equal(await h.to('Forget the picture'), 'kept forget', 'without one in use it is the note');
    await h.say('Where did I park?'); await h.take(); assert.equal(await h.to('Forget it'), 'photo done');
    for (const said of ['Forget the picture', 'forget about that picture', 'Delete the picture', '忘掉这张图片', '把图片删掉']) assert.equal(await h.to(said), 'photo done', said);
    await h.say('Where did I park?'); assert.equal(await h.to('Forget it'), 'kept forgetLast', 'shown after the picture came');
    await h.say('Where did I park?'); await photo.phone['POST photo'](h.ctxOf(''), { body: { picture: 'no picture' } }); assert.equal(await h.to('Forget it'), 'kept forgetLast', 'a picture that was refused changes nothing');
  }, { picture: false });
});
test('"forget the timer" and other things with a name leave the picture alone', async () => {
  await withHeld(async (h) => {
    for (const said of ['Forget the timer', 'forget about the countdown', 'Forget my timer', 'Forget the countdown please', 'Forget the timers', 'forget the timer now', '忘掉计时器', '忘掉計時器']) assert.equal(await h.to(said), 'basics stop', said);
    for (const said of ['Forget the shopping list', 'Forget the locker code', 'forget my notes', 'please forget about the meeting', 'Forget the quiz', 'forget the test please', 'Forget the app', 'Forget the game', 'Forget the translation', 'Forget the interpreter', '忘掉购物清单', '忘掉密码', '忘掉测验', '忘掉測驗', '忘掉问答', '忘掉应用', '忘掉遊戲', '忘掉翻译']) {
      assert.equal(await h.to(said), 'photo other', said); assert.match((await h.say(said)).reply, /still in use|还在使用/); assert.equal(await h.to('and now?'), 'photo ask');
    }
    for (const said of ['Forget the big joke.', 'Forget it', 'forget this one', '忘掉它']) assert.equal(await h.to(said), 'photo done', said);
  });
});
test('what is held says how many questions about the picture there are, and forgetting names them', async () => {
  for (const workIq of [{}, null]) await withHeld(async (h) => {
    await h.say('What is it?'); await h.say('When is it due?');
    const held = (await h.say('What do you hold?')).reply;
    assert.match(held, /Your last 2 questions and answers are remembered/, 'counted once'); assert.match(held, /the picture you asked about/); assert.match(held, /Nothing you said is saved/);
    h.remember('My hat is green');
    const gone = (await h.say('forget everything')).reply;
    assert.match(gone, /last 2 questions and the answers are gone\.\nThe picture is gone too\.\nStill on the computer: 1 note\. Delete it there: My things\./); assert.doesNotMatch(gone, /In memory/);
  }, { workIq });
});
test('how to leave: with a picture in use, the first double tap forgets it', async () => {
  await withHeld(async (h) => {
    for (const said of ['How do I leave?', 'How do I close this app?']) assert.match((await h.say(said)).reply, /double tap forgets the picture first\. After that[^]*first screen leaves/, said);
    assert.match((await h.say('怎么退出')).reply, /先忘掉图片/); photo.forget(); assert.doesNotMatch((await h.say('How do I leave?')).reply, /picture/);
  });
});

// ---- on the glasses -----------------------------------------------------------------------
const later = () => { let go, fail; const p = new Promise((a, b) => { go = a; fail = b; }); return { p, go, fail }; };
const settled = () => new Promise((r) => setTimeout(r, 5));
/** The tools with the computer's answers held in answers[name]: a value, or a promise. */
function setUp({ answers = {}, free = () => true, shrink = async () => 'data:image/jpeg;base64,/9j/AAAA', ...more } = {}) {
  const g = { drawn: [], home: [], phone: [], sent: [], t: 1_000_000 };
  const reply = async (how, name, body) => {
    g.sent.push([how, name.split('?')[0], body]);
    const a = { 'photo-ready': { why: '', lang: 'en' }, photo: { id: 7 }, 'photo-read': { lines: [] }, 'photo-done': {}, ...answers }[name.split('?')[0]];
    if (a instanceof Error) throw a;
    return a;
  };
  g.tools = makeTools({ draw: (s) => g.drawn.push(s), home: (under) => g.home.push(under), now: () => g.t, free, current: () => 'before', shrink,
    get: (n) => reply('GET', n), post: (n, b) => reply('POST', n, b), photo: (p) => g.phone.push(p), ...more });
  g.send = async () => { g.tools.take({ kind: 'photo', do: 'send', file: {} }); await settled(); };
  Object.defineProperty(g, 'screen', { get: () => g.drawn.at(-1) });
  return g;
}
const did = (g, name) => g.sent.filter(([, n]) => n === name).length;

test('glasses: "Got it", then what it says and what matters, page by page; a tap asks', async () => {
  const read = later(), g = setUp({ answers: { 'photo-read': read.p } });
  await g.send();
  assert.match(g.drawn[0], /Sending/);
  assert.match(g.screen, /^Got it\. Tap and ask\./);
  assert.match(g.phone.at(-1).url, /^data:image\/jpeg/, 'the phone shows the picture');
  assert.equal(g.tools.tap(), false, 'a tap belongs to the page: it asks a question');
  read.go({ lines: Array.from({ length: 11 }, (_, i) => `Line ${i + 1} of the letter`), check: '(Check it.)' });
  await settled();
  assert.match(g.screen, /Line 1 of the letter[\s\S]*1\/2 {3}Tap: talk/);
  g.tools.down(); g.tools.down(); assert.match(g.screen, /Line 11 of the letter\n\(Check it\.\)\n\n2\/2/);
  g.tools.up(); assert.match(g.screen, /\(Check it\.\)\n(?:\n)?1\/2/, 'the reminder is on every page');
  g.tools.up(); assert.match(g.screen, /1\/2/);
});
test('glasses: a question asked meanwhile is not covered by what was read', async () => {
  const read = later(), g = setUp({ answers: { 'photo-read': read.p } });
  await g.send(); g.tools.away();
  const before = g.drawn.length;
  read.go({ lines: ['A letter'] }); await settled(); g.tools.tick();
  assert.equal(g.drawn.length, before);
});
test('glasses: a picture sent while the microphone is on draws nothing over it, now or after', async () => {
  const g = setUp({ free: () => false, answers: { 'photo-read': { lines: ['A letter'] } } });
  await g.send();
  assert.deepEqual(g.drawn, []);
  assert.match(g.phone.at(-1).note, /picture is ready/, 'the phone says it is there');
});
test('glasses: a double tap forgets the picture, also one still on its way', async () => {
  const g = setUp({ answers: { 'photo-read': { lines: ['A letter'] } } });
  await g.send(); g.tools.close(); await settled();
  assert.deepEqual(g.sent.at(-1), ['POST', 'photo-done', { id: 7 }]); assert.equal(g.phone.at(-1).url, undefined); assert.equal(g.home.length, 1);
  const up = later(), h = setUp({ answers: { photo: up.p } });
  await h.send(); assert.match(h.screen, /Sending/); assert.equal(h.tools.tap(), true, 'a tap while it is on its way waits');
  h.tools.close(); up.go({ id: 9 }); await settled();
  assert.deepEqual(h.sent.at(-1), ['POST', 'photo-done', { id: 9 }]); assert.equal(did(h, 'photo-read'), 0);
});
test('glasses: when no picture can be read, it says why and the picture does not leave the phone', async () => {
  let shrunk = 0;
  const g = setUp({ shrink: async () => { shrunk++; return 'x'; }, answers: { 'photo-ready': { why: 'This model cannot see.', lang: 'en' } } });
  await g.send();
  assert.match(g.screen, /This model cannot see\.\n\nTap: back/); assert.equal(did(g, 'photo'), 0); assert.equal(shrunk, 0);
  g.tools.tap(); assert.deepEqual(g.home, [''], 'the first screen, not an old answer');
  const bad = setUp({ shrink: async () => { throw new Error('EncodingError'); } });
  await bad.send(); assert.match(bad.screen, /could not be opened/); assert.equal(did(bad, 'photo'), 0);
  const off = setUp({ answers: { 'photo-ready': new Error("Can't reach the computer.") } });
  await off.send(); assert.match(off.screen, /Can't reach the computer/);
});
test('glasses: a first look that fails leaves the picture for questions, unless the model cannot see', async () => {
  const slow = setUp({ answers: { 'photo-read': { lines: [], why: 'The model took too long to answer.', gone: false } } });
  await slow.send(); assert.match(slow.screen, /took too long/); assert.ok(slow.phone.at(-1).url, 'still shown'); assert.equal(did(slow, 'photo-done'), 0);
  const blind = setUp({ answers: { 'photo-read': { lines: [], why: 'It cannot see.', gone: true } } });
  await blind.send(); assert.match(blind.screen, /cannot see/); assert.equal(blind.phone.at(-1).url, undefined);
});
test('glasses: when the computer has forgotten the picture, the phone stops showing it', async () => {
  const g = setUp();
  await g.send();
  g.t += 31_000; g.tools.tick(); await settled(); assert.ok(g.phone.at(-1).url, 'still held');
  const h = setUp({ answers: {} }); await h.send();
  h.sent.length = 0; const real = h.phone.length;
  h.tools.take({ kind: 'photo', do: 'gone', text: 'The picture is forgotten.' });
  assert.equal(h.screen, 'The picture is forgotten.'); assert.equal(h.phone.length, real + 1); assert.equal(h.phone.at(-1).url, undefined);
  let id = 7; const k = setUp({ answers: { get photo() { return { id }; } } }); await k.send();
  id = 0; k.t += 31_000; k.tools.tick(); await settled();
  assert.equal(k.phone.at(-1).url, undefined); assert.equal(k.tools.open, '');
});
test('glasses: a second picture that fails leaves the first one in use, and the button works again', async () => {
  let n = 0; const g = setUp({ shrink: async () => { if (n++) throw new Error('x'); return 'data:image/jpeg;base64,/9j/ONE'; } });
  await g.send(); await g.send();
  assert.match(g.screen, /could not be opened/); assert.match(g.phone.at(-1).url, /ONE/); assert.equal(g.phone.at(-1).busy, undefined);
});
test('glasses: a ringing timer is not covered; the picture shows once it is stopped', async () => {
  const g = setUp(); g.tools.take({ kind: 'timer', do: 'start', seconds: 5, lang: 'en' }); g.t += 6000; g.tools.tick(); assert.match(g.screen, /Time's up/);
  await g.send(); assert.match(g.screen, /Time's up/); g.t += 700; g.tools.tap(); g.tools.tick(); assert.match(g.screen, /Got it/);
});
test('glasses: the look whether a picture is still held does not call off a new one on its way', async () => {
  const slow = later(), answers = { photo: { id: 7 } }; let n = 0;
  const g = setUp({ answers, shrink: async () => { if (n++) await slow.p; return 'data:image/jpeg;base64,/9j/A'; } });
  g.tools.take({ kind: 'photo', do: 'send', file: {} }); await settled(); answers.photo = { id: 0 };   // the computer has forgotten the first one
  g.tools.take({ kind: 'photo', do: 'send', file: {} }); await settled();
  g.t += 31_000; g.tools.tick(); await settled(); assert.match(g.phone.at(-1).note, /Sending/); assert.match(g.screen, /Sending/); slow.go();
});
test('glasses: a page that is opened again says that a picture is in use, with the button to forget it', async () => {
  const g = setUp(); g.tools.take({ kind: 'photo', do: 'check' }); await settled();
  assert.match(g.phone.at(-1).note, /still in use/); assert.equal(g.phone.at(-1).held, true); assert.deepEqual(g.drawn, []);
  const none = setUp({ answers: { photo: { id: 0 } } }); none.tools.take({ kind: 'photo', do: 'check' }); await settled(); assert.deepEqual(none.phone, []);
});
test('phone: the note under the picture button follows the language of the page, also what the computer said', async (t) => {
  const kept = new Map(), before = globalThis.localStorage; t.after(() => { if (before === undefined) delete globalThis.localStorage; else globalThis.localStorage = before; });
  globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)) }; kept.set('canueven-language', 'zh');
  const why = { zh: '这个模型不能看图片。', en: 'This model cannot look at pictures.' }, answers = { photo: { id: 0 } };
  Object.defineProperty(answers, 'photo-ready', { enumerable: true, get: () => ({ why: why[kept.get('canueven-language')], lang: 'en' }) });
  const g = setUp({ answers }); g.tools.tick(); await settled(); await g.send(); assert.match(g.phone.at(-1).note, /不能看图片/);
  kept.set('canueven-language', 'en'); g.tools.take({ kind: 'photo', do: 'language' }); await settled(); assert.equal(g.phone.at(-1).note, why.en);
  kept.set('canueven-language', 'zh'); g.tools.take({ kind: 'photo', do: 'language' }); await settled(); assert.equal(g.phone.at(-1).note, why.zh);
});
test('phone: the note that the model in use cannot see goes, or names the new one, once another model is chosen', async () => {
  const ready = { why: 'The model in use (Blind) cannot see pictures.', lang: 'en' }, answers = { photo: { id: 0 }, 'photo-ready': ready };
  const g = setUp({ answers }), after = async (s) => { g.t += s * 1000; g.tools.tick(); await settled(); return g.phone.at(-1).note; };
  g.tools.take({ kind: 'photo', do: 'check' }); await settled(); assert.match(g.phone.at(-1).note, /\(Blind\)/);
  assert.match(await after(31), /\(Blind\)/); assert.equal(g.phone.length, 1, 'the same words are not written again');
  ready.why = 'The model in use (Also Blind) cannot see pictures.'; assert.match(await after(31), /\(Also Blind\)/);
  answers['photo-ready'] = new Error("Can't reach the computer."); assert.match(await after(31), /\(Also Blind\)/);
  answers['photo-ready'] = { why: '', lang: 'en' }; assert.match(await after(5), /\(Also Blind\)/, 'not asked every second'); assert.equal(await after(31), '');
  const n = did(g, 'photo-ready'); await after(31); assert.equal(did(g, 'photo-ready'), n, 'and with no note nothing is asked');
});
test('glasses: after an answer the first double tap forgets the picture, the next one is the app\'s; the first screen shows one is in use', async () => {
  let free = true; const g = setUp({ free: () => free }); assert.equal(g.tools.close(), false); assert.equal(g.tools.note, '');
  await g.send(); g.tools.away();                                          // a question was asked: its answer is on the display
  assert.match(g.tools.note, /A picture is in use/);
  free = false; assert.equal(g.tools.close(), false, 'not over the microphone'); free = true;
  assert.equal(g.tools.close(), true); assert.equal(g.screen, 'The picture is forgotten.'); assert.equal(did(g, 'photo-done'), 1); assert.equal(g.phone.at(-1).url, undefined);
  assert.equal(g.tools.note, ''); assert.equal(g.tools.close(), false);
});
test('glasses: every screen fits, in each language, with the longest lines the computer sends', async () => {
  const zh = '很长的一行字，一直写下去，写到电脑把它截断为止，所以这里已经很长很长了，还要再长一点点才行，这样才够长';
  for (const lang of ['en', 'zh', 'zh-Hant']) for (const text of ['x'.repeat(160), 'many words in a long line '.repeat(6).trim(), zh]) {
    const g = setUp({ answers: { 'photo-ready': { why: '', lang }, 'photo-read': { lines: Array.from({ length: 12 }, (_, i) => `${i} ${text}`), check: '(Check it.)', mark: '(not from Work IQ)' } } });
    await g.send(); for (let i = 0; i < 15; i++) g.tools.down();
    const no = setUp({ answers: { 'photo-ready': { why: text.repeat(3), lang } } }); await no.send();
    for (const s of [...g.drawn, ...no.drawn]) {
      const l = s.split('\n');
      assert.ok(l.length <= LINES && l.every((x) => widthOf(x) <= LINE_WIDTH), `${lang}: ${s}`); assert.ok(Buffer.byteLength(s) <= 999);
    }
  }
  assert.ok(asPages(['a', 'x '.repeat(150)]).every((p) => p.length <= LINES - 1));
});

// ---- the bridge ---------------------------------------------------------------------------
const KEY = 'photo-key-0123456789abcdefghijklm', SECRET = 'ZEBRA-4471';
const PICTURE = `data:image/jpeg;base64,/9j/${Buffer.from('a made-up picture '.repeat(20)).toString('base64').replace(/=+$/, '')}`;
const VISION = { type: 'llm', key: 'sees', display_name: 'Sees 4B', size_bytes: 1e9, capabilities: { vision: true }, loaded_instances: [{ id: 'sees' }] };
const lm = { requests: [], models: [VISION], pieces: [`Letter ${SECRET}\n`, 'Pay 86.40\n'], pause: 0, slow: 0, refuse: '' };
test("the phone's button to forget the picture also takes 'a picture is in use' off the glasses", async () => {
  const g = setUp();
  await g.send();
  g.tools.away(); g.drawn.push('Q: Can I park here?\n\n(A picture is in use. It can be misread.)');   // an answer is on the display
  g.tools.take({ kind: 'photo', do: 'forget' });
  assert.match(g.screen, /forgotten/i);
  assert.equal(did(g, 'photo-done'), 1);
  g.tools.tap();
  assert.equal(g.tools.open, '', 'one tap and it is gone');
});

const fake = http.createServer((req, res) => {
  const parts = []; req.on('data', (c) => parts.push(c)); req.on('end', async () => {
    const out = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.url === '/api/v1/models') return out(200, { models: lm.models });
    if (req.url !== '/v1/chat/completions') return out(404, {});
    const mine = JSON.parse(Buffer.concat(parts)); lm.requests.push(mine);
    await new Promise((r) => setTimeout(r, lm.slow)); await lm.held;
    if (lm.refuse) return out(400, { error: { message: lm.refuse } });
    if (!mine.stream) return out(200, { choices: [{ message: { role: 'assistant', content: lm.pieces.join('') } }] });
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    for (const p of lm.pieces) { if (res.destroyed) return; res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: p } }] })}\n\n`); await new Promise((r) => setTimeout(r, lm.pause)); }
    res.end(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: lm.finish ?? 'stop' }] })}\n\ndata: [DONE]\n\n`);
  });
});
let dir; const bridges = [];
const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s.address().port)));
async function startBridge(name, more = {}, node = '') {
  const port = await freePort();
  const home = path.join(dir, name); fs.mkdirSync(home);
  const child = spawn(process.execPath, [...(node ? ['--import', node] : []), fileURLToPath(new URL('../server.mjs', import.meta.url))], { env: cleanEnv({
    SETTINGS_FILE: path.join(home, 'none.env'), DATA_DIR: home, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: `http://127.0.0.1:${fake.address().port}/v1`, STT_CMD: 'no-such-program', ...more }) });
  const b = { child, home, log: '' };
  child.stdout.on('data', (d) => { b.log += d; }); child.stderr.on('data', (d) => { b.log += d; });
  bridges.push(b);
  b.call = async (method, route, body) => {
    const r = await fetch(`http://127.0.0.1:${port}/k/${KEY}/${route}`, { method, ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
    return { status: r.status, text: await r.clone().text(), json: await r.json().catch(() => null) };
  };
  b.url = (route) => `http://127.0.0.1:${port}/k/${KEY}/${route}`;
  b.ask = async (text) => (await b.call('POST', 'ask-text', { text })).json;
  b.send = async (lang = 'en') => (await b.call('POST', 'do/photo', { picture: PICTURE, lang })).json;
  // up to a minute: a busy computer takes its time. One that has ended will not come.
  for (const end = Date.now() + 60000; Date.now() < end && (child.exitCode ?? child.signalCode) === null && !b.log.includes('Privacy:');) await new Promise((r) => setTimeout(r, 100));
  assert.match(b.log, /Privacy:/, b.log);
  return b;
}
let b, cloud, brief, sleeper, short;
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-photo-'));
  await listen(fake);
  const clock = `import fs from 'node:fs'; const now = Date.now; Date.now = () => now() + (fs.existsSync(${JSON.stringify(path.join(dir, 'slept'))}) ? 3600000 : 0);`;
  // time passes when the check says so: the file holds how many ms have. The waits of a second and more go by it too
  const passing = `import fs from 'node:fs'; let last = 0; const now = Date.now, ran = performance.now.bind(performance), wait = setTimeout;
    const passed = () => { try { last = Math.max(last, Number(fs.readFileSync(${JSON.stringify(path.join(dir, 'passed'))}, 'utf8'))); } catch { /* none yet */ } return last; };
    Date.now = () => now() + passed(); performance.now = () => ran() + passed();
    globalThis.setTimeout = (f, ms, ...more) => { if (!(ms >= 1000)) return wait(f, ms, ...more); const end = Date.now() + ms, t = setInterval(() => { if (Date.now() >= end) { clearInterval(t); f(...more); } }, 10); return t; };`;
  const hears = path.join(dir, 'hears.mjs'); fs.writeFileSync(hears, "setTimeout(() => console.log('How do I say in Spanish: my clinic is closed'), 1500);");   // slow speech-to-text
  [b, cloud, brief, sleeper, short] = await Promise.all([startBridge('local', { STT_CMD: `"${process.execPath}" "${hears}"` }), startBridge('cloud', { PROVIDER: 'openai', OPENAI_API_KEY: 'made-up', OPENAI_BASE_URL: `http://127.0.0.1:${fake.address().port}/v1` }), startBridge('brief', { FORGET_AFTER_MIN: '0' }), startBridge('sleeper', {}, `data:text/javascript,${encodeURIComponent(clock)}`), startBridge('short', { FORGET_AFTER_MIN: '1' }, `data:text/javascript,${encodeURIComponent(passing)}`)]);
});
after(() => { for (const x of bridges) x.child.kill(); fake.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const pictures = (r) => r.messages.flatMap((m) => (Array.isArray(m.content) ? m.content.filter((p) => p.type === 'image_url').map((p) => [m.role, p.image_url.url]) : []));

test('bridge: the picture goes with every question until it is forgotten, and other tools still work', async () => {
  lm.requests.length = 0;
  const { id } = await b.send();
  assert.ok(id > 0);
  const look = (await b.call('GET', `do/photo-read?id=${id}&lang=en`)).json;
  assert.deepEqual(look.lines, [`Letter ${SECRET}`, 'Pay 86.40']); assert.match(look.check, /misread/);
  lm.pieces = ['By 28 March.'];
  assert.match((await b.ask('When must I pay?')).reply, /^By 28 March\./);
  assert.equal((await b.ask('set a timer for five minutes')).tool.kind, 'timer');
  await b.ask('And how much?');
  assert.equal(lm.requests.length, 3);
  for (const r of lm.requests) { assert.deepEqual(pictures(r), [['user', PICTURE]], 'once, with the first message'); assert.equal(r.messages[0].role, 'system'); }
  assert.deepEqual(lm.requests[2].messages.map((m) => m.role), ['system', 'user', 'assistant', 'user', 'assistant', 'user']);
  const gone = await b.ask('Forget the picture.');
  assert.match(gone.reply, /forgotten/); assert.equal(gone.tool.do, 'gone');
  await b.ask('what comes after three');
  assert.deepEqual(pictures(lm.requests.at(-1)), []);
  assert.equal((await b.call('GET', 'do/photo')).json.id, 0);
});
test('bridge: a question asked during the first look ends it and is answered', async () => {
  const { id } = await b.send();
  Object.assign(lm, { pieces: Array.from({ length: 200 }, (_, i) => `row ${i} `), pause: 25 });
  const look = b.call('GET', `do/photo-read?id=${id}`); await new Promise((r) => setTimeout(r, 200));
  lm.pieces = ['A letter.'];                                               // for the question; the look goes on with its own
  const t0 = Date.now(), asked = b.ask('What is it?');
  assert.match((await asked).reply, /^A letter\./); assert.ok(Date.now() - t0 < 3000); assert.deepEqual((await look).json.lines, []);
  lm.pause = 0;
});
test('bridge: Reset forgets the picture, also when an answer about it is on its way', async () => {
  await b.send();
  Object.assign(lm, { pieces: ['slow ', 'answer'], pause: 150 });
  const asked = b.ask('What is it?'); await new Promise((r) => setTimeout(r, 100));
  await b.call('POST', 'reset', {}); await asked; Object.assign(lm, { pieces: ['Four.'], pause: 0 });
  assert.equal((await b.call('GET', 'do/photo')).json.id, 0);
  await b.ask('what comes after three');
  assert.doesNotMatch(JSON.stringify(lm.requests.at(-1)), /What is it|slow answer|image_url/);
});
test('bridge: every answer says that it is from the picture and can be misread; one that is cut off shows it', async () => {
  await b.send(); lm.pieces = ['Every 6 hours.'];
  assert.equal((await b.ask('How often can I take this?')).reply, 'Every 6 hours.\n(A picture is in use. It can be misread.)\nDouble tap: forget the picture');
  for (const q of ['I am allergic to hurts. What can I eat?', 'How many tablets a day?', '我对花生过敏，能吃什么？']) assert.match((await b.ask(q)).reply, /Do not rely on this for allergies|过敏和用药不要只靠/);
  assert.doesNotMatch((await b.ask('When is it due?')).reply, /allergies/);
  assert.match((await b.ask('我能吃什么？')).reply, /可能看错/);
  lm.finish = 'length'; lm.pieces = ['Take one, but never more than'];
  assert.match((await b.ask('How many?')).reply, /never more than\.\.\.\n/); lm.finish = undefined;
  await b.ask('forget the picture');
});
test('bridge: with a picture held, "forget it" is enough, also misheard; without one it is an ordinary sentence', async () => {
  lm.pieces = ['An answer.'];
  for (const said of ['Forget the big joke.', 'Forget it', 'please forget about it', "I'm done with it", '忘掉它', '忘了吧。']) {
    await b.send(); assert.equal((await b.ask(said)).tool?.kind, 'photo', said); assert.equal((await b.call('GET', 'do/photo')).json.id, 0, said);
  }
  assert.match((await b.ask('Forget it')).reply, /^An answer/);
  await b.send();
  for (const said of ['Did I forget anything on this list?', 'Forget the soup, which main dishes have nuts?', 'What happens if I forget to pay?']) assert.match((await b.ask(said)).reply, /^An answer/, said);
  assert.match(JSON.stringify(lm.requests.at(-1)), /nothing to do with the picture, answer it from what you know/);
  await b.ask('forget the picture');
});
test('bridge: "forget the picture" does that with a step on the display, too', async () => {
  const onStep = async (text) => (await fetch(b.url('ask-text'), { method: 'POST', body: JSON.stringify({ text }), headers: { 'Content-Type': 'application/json',
    'X-Tools': Buffer.from(JSON.stringify({ about: { kind: 'steps', title: 'Tyre', steps: ['Park.', 'Lift.'], at: 1 } })).toString('base64') } })).json();
  lm.pieces = ['Okay, I have forgotten the picture.'];
  for (const text of ['Forget the picture', '忘掉这张图片', 'Forget it', 'forget about it', "I'm done with it", 'no more pictures', 'Forget the big joke.', '忘掉它', '忘了吧。']) {
    await b.send(); const got = await onStep(text);
    assert.deepEqual([got.tool.kind, got.tool.do, (await b.call('GET', 'do/photo')).json.id], ['photo', 'gone', 0], text);
  }
  assert.match((await onStep('Take a picture')).reply, /no camera/);
  await b.send(); assert.equal((await onStep('How do I lift it?')).tool.kind, 'steps', 'a question is about the step');
  assert.match((await onStep('Forget the password')).reply, /was not forgotten/); assert.notEqual((await b.call('GET', 'do/photo')).json.id, 0, 'something else was meant');
  assert.notEqual((await onStep('Forget the steps')).tool?.kind, 'photo'); assert.notEqual((await b.call('GET', 'do/photo')).json.id, 0, 'the steps were meant'); await b.ask('forget the picture');
});
test('bridge: "tell me more" about a picture looks at it again, and every version says that it can be misread', async () => {
  const again = async (how, turn) => (await b.call('POST', 'ask-again?stream=live', { how, turn })).text.trim().split('\n').map((l) => JSON.parse(l)).at(-1);
  await b.call('POST', 'reset', {}); await b.send();
  lm.pieces = ['A bill for 86.40.']; await b.ask('What is this?');
  lm.pieces = ['It is due on 28 March.']; const more = await b.ask('Tell me more');
  assert.deepEqual(pictures(lm.requests.at(-1)), [['user', PICTURE]]); assert.match(more.reply, /^It is due on 28 March\.\n\(A picture is in use\. It can be misread\.\)$/);
  assert.match(lm.requests.at(-1).messages[0].content, /Answer from the picture/); assert.equal(lm.requests.at(-1).messages.length, 4);
  lm.pieces = ['A bill.']; assert.match((await b.ask('Shorter')).reply, /^A bill\.\n\(A picture is in use/); assert.deepEqual(pictures(lm.requests.at(-1)), [], 'the words are enough for that');
  // from the menu, which names the answer by its turn; the first question about it goes along as it reads now
  lm.pieces = ['Yes.']; const live = (await b.call('POST', 'ask-text?stream=live', { text: 'Is it mine?' })).text.trim().split('\n').map((l) => JSON.parse(l)).at(-1);
  lm.pieces = ['The name on it is yours.']; await again('more', live.turn);
  assert.deepEqual(pictures(lm.requests.at(-1)), [['user', PICTURE]]); assert.deepEqual(lm.requests.at(-1).messages.slice(2, 5).map((m) => m.content), ['A bill.', 'Is it mine?', 'Yes.']);
  // the picture alone is gone: nothing is made up about it
  await b.ask('forget the picture'); const n = lm.requests.length;
  assert.match((await again('more', live.turn)).reply, /picture is forgotten/); assert.equal(lm.requests.length, n);
  await b.call('POST', 'reset', {});
});
test('bridge: a picture forgotten while more is being written ends that, in plain words', async () => {
  await b.send(); lm.pieces = ['A bill.']; await b.ask('What is this?');
  Object.assign(lm, { pieces: Array.from({ length: 60 }, (_, i) => `row ${i} `), pause: 50 });
  const more = b.ask('Tell me more'); await new Promise((r) => setTimeout(r, 300)); await b.call('POST', 'do/photo-done', {});
  assert.match((await more).reply, /picture is forgotten/); Object.assign(lm, { pieces: ['Four.'], pause: 0 }); await b.call('POST', 'reset', {});
});
test('bridge: what was forgotten while it waited for its turn is not sent any more', async () => {
  Object.assign(lm, { slow: 400, pieces: ['Four.'] }); lm.requests.length = 0;
  const first = b.ask('what comes after three'); await new Promise((r) => setTimeout(r, 100));
  const { id } = await b.send(), look = b.call('GET', `do/photo-read?id=${id}`), asked = b.ask('What is it?');
  await new Promise((r) => setTimeout(r, 100)); await b.call('POST', 'reset', {});
  await first; assert.deepEqual((await look).json.lines, []); assert.match((await asked).reply, /forgotten/); lm.slow = 0;
  assert.equal(lm.requests.length, 1, 'only the first question');
});
test('bridge: a picture that arrives while a turn is being translated is still forgotten in its time', async () => {
  Object.assign(lm, { slow: 300, pieces: ['Buenos.'] });
  const turn = sleeper.call('POST', 'do/interpret-say', { text: 'Good morning', from: 'en', to: 'es' }); await new Promise((r) => setTimeout(r, 100));
  assert.ok((await sleeper.send()).id); await turn; lm.slow = 0; assert.ok((await sleeper.call('GET', 'do/photo')).json.id, 'not before');
  fs.writeFileSync(path.join(dir, 'slept'), ''); await sleeper.ask('what comes after three'); fs.rmSync(path.join(dir, 'slept'));
  assert.doesNotMatch(JSON.stringify(lm.requests.at(-1)), /image_url/);
});
test('bridge: a picture does not outlive the idle time when the computer slept through it', async () => {
  lm.pieces = ['A letter.']; await sleeper.send(); await sleeper.ask('What is it?');
  fs.writeFileSync(path.join(dir, 'slept'), '');                            // the clock is an hour on, and no timer has run
  await sleeper.ask('what comes after three');
  assert.doesNotMatch(JSON.stringify(lm.requests.at(-1)), /image_url|What is it/); assert.equal((await sleeper.call('GET', 'do/photo')).json.id, 0);
});
test('bridge: interpreting for someone does not keep the earlier conversation in memory; a question does', async () => {
  const said = () => short.ask('what do you know about me'), turn = () => short.call('POST', 'do/interpret-say', { text: 'Good morning', from: 'en', to: 'es' });
  let passed = 0; const pass = async (s) => { fs.writeFileSync(path.join(dir, 'passed'), String(passed += s * 1000)); await new Promise((r) => setTimeout(r, 60)); };
  /** So many seconds pass while the model is at work on this. */
  const during = async (s, begin) => {
    let go; const before = lm.requests.length; lm.held = new Promise((r) => { go = r; });
    const going = begin(); for (let i = 0; lm.requests.length === before; i++) { assert.ok(i < 1500, 'the model is asked'); await new Promise((r) => setTimeout(r, 20)); }
    await pass(s); go(); lm.held = null; return going;
  };
  lm.pieces = ['Buenos.'];
  await short.ask('I have a migraine. What helps?'); assert.match((await said()).reply, /last question/);
  for (let i = 0; i < 9; i++) { await pass(7); assert.equal((await turn()).json.text, 'Buenos.'); }
  assert.match((await said()).reply, /No questions are remembered/, 'a minute without a question');
  // the time runs out while a turn is being translated
  await short.ask('I have a migraine. What helps?'); await pass(45); await during(20, turn); assert.match((await said()).reply, /No questions are remembered/);
  // and with nothing in between: an ordinary question is forgotten a minute later
  await short.call('POST', 'reset'); await short.ask('I have a migraine. What helps?'); await pass(61); assert.match((await said()).reply, /No questions are remembered/, 'after an ordinary question');
  // one sentence to translate is a question of the wearer's: it starts the time again, also when that ran out meanwhile
  await short.ask('I have a migraine. What helps?'); await pass(45); await during(50, () => short.ask('How do I say in Spanish: good morning'));
  assert.match((await said()).reply, /last 2 questions/); await pass(20); assert.match((await said()).reply, /last 2 questions/);
});
test('bridge: a sentence that was being translated when everything was forgotten stays forgotten', async () => {
  Object.assign(lm, { slow: 400, pieces: ['Buenos.'] });
  const phrase = b.ask('How do I say in Spanish: my clinic is closed'); await new Promise((r) => setTimeout(r, 150));
  await b.ask('forget everything'); assert.match((await phrase).reply, /Buenos/); lm.slow = 0;
  assert.match((await b.ask('what do you know about me')).reply, /No questions are remembered/);
  await b.ask('what comes after three'); assert.doesNotMatch(JSON.stringify(lm.requests.at(-1)), /clinic/);
});
test('bridge: a sentence still being turned into text when everything was forgotten is not remembered', async () => {
  const tone = Buffer.alloc(64000); for (let i = 0; i < 32000; i++) tone.writeInt16LE(Math.floor(i / 8000) % 2 ? 0 : Math.round(Math.sin(i / 5) * 8000), i * 2);
  lm.pieces = ['Buenos.'];
  const spoken = fetch(b.url('ask-audio'), { method: 'POST', body: tone }).then((r) => r.json()); await new Promise((r) => setTimeout(r, 400));
  await b.ask('forget everything'); const r = await spoken; assert.match(r.heard, /clinic/); assert.match(r.reply, /Buenos/);
  assert.match((await b.ask('what do you know about me')).reply, /No questions are remembered/);
});
test('bridge: once the first look was read, "how do I leave?" and "is this private?" are still answered from facts', async () => {
  for (const lang of ['en', 'zh']) {
    await b.call('POST', 'reset', {}); lm.pieces = ['A letter.\n'];
    const { id } = await b.send(); assert.deepEqual((await b.call('GET', `do/photo-read?id=${id}&lang=${lang}`)).json.lines, ['A letter.']);
    assert.match((await b.ask('Is this private?')).reply, /The microphone is on only/); assert.match((await b.ask('How do I use this app?')).reply, /You can say/); assert.match((await b.ask('How do I leave?')).reply, /forgets the picture first/);
    await b.ask('What is it?'); assert.match((await b.ask('How do I leave?')).reply, /forgets the picture first/); assert.match((await b.ask('Is this private?')).reply, /^A letter/);
  }
  await b.call('POST', 'reset', {});
});
test('bridge: "keep that" works once keeping is switched on, as the first answer to it says', async () => {
  await b.call('POST', 'reset', {}); lm.pieces = ['Paris.']; await b.ask('What is the capital of France?');
  for (let i = 0; i < 2; i++) assert.match((await b.ask('Keep that')).reply, /switched off/);
  await b.call('POST', 'pc/kept-switch', { on: true }); const { tool } = await b.ask('Keep that'); assert.equal(tool.text, 'Paris.');
  await b.call('POST', 'do/kept-yes', { id: tool.id }); assert.match((await b.ask('Keep that')).reply, /kept already/); assert.equal((await b.ask('Keep that')).tool.text, 'Paris.');
  await b.call('POST', 'pc/kept-delete-all', {}); await b.call('POST', 'pc/kept-switch', { on: false });
});
test('bridge: "keep that" after a question that got no answer, or an app, does not offer an older answer', async () => {
  await b.call('POST', 'pc/kept-switch', { on: true }); await b.call('POST', 'reset', {});
  const older = async (what) => { const r = await b.ask('Keep that'); assert.equal(r.tool, undefined, what); assert.match(r.reply, /only an answer from the AI/, what); };
  const answer = async () => { lm.pieces = ['Paris.']; await b.ask('What is the capital of France?'); assert.equal((await b.ask('Keep that')).tool.text, 'Paris.'); };
  await answer(); lm.refuse = 'broken'; assert.ok((await b.ask('Why is the sky blue?')).error); lm.refuse = ''; await older('an error');
  await answer(); lm.pieces = []; await b.ask('Why is the sky blue?'); await older('an empty answer');
  await answer(); await b.ask('Create a ping pong game'); await older('an app');
  for (let i = 0; i < 600 && (await b.call('GET', 'pc/apps')).text.includes('"building"'); i++) await new Promise((r) => setTimeout(r, 50));   // the app is asked for in the background
  await answer(); await b.call('POST', 'pc/kept-switch', { on: false });
});
test('bridge: "keep that" after a list does not offer an older answer', async () => {
  await b.call('POST', 'pc/kept-switch', { on: true }); await b.call('POST', 'reset', {});
  lm.pieces = ['Paris.']; await b.ask('What is the capital of France?');
  assert.equal((await b.ask('Keep that')).tool.text, 'Paris.'); assert.equal((await b.ask('Save this')).tool.text, 'Paris.', 'asked twice');
  lm.pieces = ['- Towel\n', '- Hat\n']; assert.equal((await b.ask('Make a packing list for a weekend')).tool.items.length, 2);
  for (const said of ['Save this', 'Keep that']) { const r = await b.ask(said); assert.equal(r.tool, undefined, said); assert.match(r.reply, /only an answer from the AI/); }
  lm.pieces = ['Buenos.']; await b.ask('How do I say in Spanish: good morning'); assert.match((await b.ask('Keep that')).tool.text, /^Buenos/);
  await b.send(); lm.pieces = ['Pay 86 pounds.']; await b.ask('How much is it?'); assert.equal((await b.ask('Keep that')).tool.text, 'Pay 86 pounds.');
  await b.ask('What is 15 plus 8?'); assert.match((await b.ask('Keep that')).tool.text, /23/); await b.ask('forget the picture'); await b.call('POST', 'pc/kept-switch', { on: false });
});
test('bridge: with Work IQ on, what was read in a picture stays out of the conversation', async () => {
  const kept = [], never = new AbortController().signal;
  const ctx = { text: 'What is it?', cfg: { workIq: {}, llmUrl: 'http://127.0.0.1:1/v1', provider: { cloud: false, sees: async () => ({ can: true }) } }, cancel: never, mark: '(not from Work IQ)',
    talk: () => [], stay() {}, script: async (t) => t, keepInTalk: (q) => kept.push(q), write: async () => `Letter ${SECRET}` };
  const { id } = await photo.phone['POST photo'](ctx, { body: { picture: PICTURE } });
  await photo.phone['GET photo-read'](ctx, { query: new URLSearchParams({ id }) });
  assert.match((await photo.run(photo.match(ctx.text), ctx)).reply, /misread\.\)\nDouble tap: forget the picture\n\(not from Work IQ\)$/);
  assert.deepEqual(kept, []); photo.forget();
});
test('bridge: a model that cannot see is named before anything is sent, with one that can', async () => {
  const blind = { type: 'llm', key: 'blind', display_name: 'Blind 1B', capabilities: { vision: false }, loaded_instances: [{ id: 'blind' }] };
  lm.models = [blind];
  assert.match((await b.call('GET', 'do/photo-ready?lang=en')).json.why, /Blind 1B\) cannot see pictures\. In LM Studio, get one marked Vision, for example Gemma/);
  assert.match((await b.send()).error, /cannot see/); assert.equal((await b.call('GET', 'do/photo')).json.id, 0);
  assert.match((await b.ask('What does this say?')).reply, /cannot see/);
  // whoever follows this gets every answer from that model: one that only reads text in pictures is not named, also when it is first or loaded
  const reader = { ...VISION, key: 'x/a-ocr', display_name: 'A OCR', loaded_instances: [] }, gemma = { ...reader, key: 'google/gemma-4-e2b', display_name: 'Gemma 4 E2B' };
  lm.models = [reader, blind];
  let { why } = (await b.call('GET', 'do/photo-ready?lang=en')).json; assert.match(why, /Blind 1B\) cannot see pictures\. In LM Studio, get one marked Vision, for example Gemma/); assert.doesNotMatch(why, /OCR/);
  lm.models = [reader, blind, gemma];
  ({ why } = (await b.call('GET', 'do/photo-ready?lang=en')).json); assert.match(why, /Gemma 4 E2B on this computer can: choose it in Settings/); assert.doesNotMatch(why, /OCR/);
  // a server that does not say: tried, and its refusal is put in plain words and does not stick
  lm.models = [{ ...blind, capabilities: undefined }]; lm.refuse = `Model does not support images ${SECRET}`;
  const { id } = await b.send(); const r = (await b.call('GET', `do/photo-read?id=${id}`)).json;
  assert.match(r.why, /marked Vision/); assert.equal(r.gone, true);
  // other trouble keeps its own words, and the picture stays
  lm.models = [VISION]; lm.refuse = 'the image and text need 5000 tokens, more than the context length of 4096, which is not enough';
  const kept = await b.send(); assert.match((await b.call('GET', `do/photo-read?id=${kept.id}`)).json.why, /longer context length/); assert.equal((await b.call('GET', 'do/photo')).json.id, kept.id);
  await b.call('POST', 'do/photo-done', {});
  Object.assign(lm, { models: [VISION], refuse: '', pieces: ['Four.'] });
  assert.equal((await b.ask('what comes after three')).reply, 'Four.');
  assert.match((await b.ask('What does this say?')).reply, /press "Picture"/);
});
test('the model named for pictures is the suggested one that suits the memory, and none that does not fit', async () => {
  const model = (key, gb, vision = true, loaded = false) => ({ type: 'llm', key, display_name: key.replace(/^.*\//, ''), size_bytes: gb * 1e9, capabilities: { vision }, loaded_instances: loaded ? [{ id: key }] : [] });
  const was = lm.models, small = model('google/gemma-4-e2b', 4.4), usual = model('google/gemma-4-e4b', 6.3), reader = model('x/a-ocr', 2, true, true);
  const named = async (gb, ...models) => {
    lm.models = [reader, model('x/chat', 5, false), ...models];
    const r = await openAiCompatible({ name: 'LM Studio', cloud: false, url: `http://127.0.0.1:${fake.address().port}/v1`, apiKey: '', wanted: 'x/chat', maxTokens: 100, memory: gb * 2 ** 30 }).sees();
    assert.deepEqual([r.can, r.model], [false, 'chat'], 'the chosen one is asked about, not the loaded one'); return r.other;
  };
  try {
    assert.equal(await named(16, small, usual), 'gemma-4-e4b'); assert.equal(await named(8, usual, small), 'gemma-4-e2b');
    assert.equal(await named(8, usual), '', 'too large for this computer'); assert.equal(await named(4, small), '', 'not even the small one fits');
    assert.equal(await named(16), '', 'the one that only reads text is not named');
  } finally { lm.models = was; }
});
test('bridge: with a cloud service chosen no picture is held or sent', async () => {
  lm.requests.length = 0;
  assert.match((await cloud.call('GET', 'do/photo-ready')).json.why, /no picture is sent/);
  assert.match((await cloud.send()).error, /cloud service/); assert.equal((await cloud.call('GET', 'do/photo')).json.id, 0);
  assert.equal(lm.requests.length, 0);
});
test('bridge: where conversations are not kept, a picture still waits for its questions', async () => {
  Object.assign(lm, { slow: 200, pieces: ['A letter.'] });
  const before = brief.ask('what comes after three'); await new Promise((r) => setTimeout(r, 80));
  await brief.send(); await before; lm.slow = 0; await new Promise((r) => setTimeout(r, 50));
  await brief.ask('What is it?'); await brief.ask('Who sent it?');
  assert.equal(pictures(lm.requests.at(-1)).length, 1);
});
test('bridge: only a JPEG is taken, and an old number ends nothing', async () => {
  const raw = await fetch(b.url('do/photo'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: SECRET }); assert.equal(raw.status, 400);   // and its words are not in the log, below
  for (const picture of ['', 'hello', 'data:text/html;base64,/9j/AAAA', 'data:image/svg+xml;base64,PHN2Zz4=', `${PICTURE}"><b>`, 5]) assert.match((await b.call('POST', 'do/photo', { picture })).json.error, /could not be used/);
  const one = await b.send(), two = await b.send(); assert.ok(two.id > one.id);
  await b.call('POST', 'do/photo-done', { id: one.id }); assert.equal((await b.call('GET', 'do/photo')).json.id, two.id);
});
test('bridge: nothing of a picture, or of what was read in it, is in the log or on disk', () => {
  const held = lookAgain(() => fs.readdirSync(b.home, { recursive: true }).map((f) => path.join(b.home, f)).filter((f) => fs.statSync(f).isFile()).map((f) => fs.readFileSync(f, 'utf8')));
  for (const text of [b.log, ...held]) assert.doesNotMatch(text, new RegExp(`${SECRET}|${SECRET.slice(0, 5)}|/9j/|made-up picture`));
});
