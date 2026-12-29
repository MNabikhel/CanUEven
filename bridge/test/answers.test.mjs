// Every answer: broken into pages for the glasses, changed afterwards ("shorter", "in Mandarin"),
// and a misheard question put right. The page itself is checked in app.test.mjs.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanEnv } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';
import { pages as pagesForAll } from '../glasses/pages.js';
import { spokenAgain, correction, straight, askAgain, nothingNew, onlyNew, rightLanguage , summarizesOwn as bringsNewWords } from '../answers.mjs';
import { TOUCH } from '../glasses/menu.js';
import { pagesOf, linesOf, widthOf, oneLine, PAGE_WIDTH, PAGE_LINES, WORDS, menuFor, menuDoes, newCard, cardScreen, splitMark } from '../glasses/card.js';

// ---- pages --------------------------------------------------------------------------------
const EN = Array.from({ length: 60 }, (_, i) => `Fact ${i} is that whales sing, dive and sleep upright.`).join(' ');
test('pages hold the whole text, each fits, and full pages do not change while more arrives', () => {
  for (const text of [EN, '鲸鱼会唱歌，也会潜水。'.repeat(60), 'x'.repeat(900), 'Привет, как дела? '.repeat(60), '👩‍👩‍👧 '.repeat(200), 'One\n\nTwo\n- three\n'.repeat(12), '「あ」。'.repeat(200)]) {
    const pages = pagesOf(text), bare = (s) => s.replace(/\s+/g, '');
    assert.equal(bare(pages.join('')), bare(text));
    for (const page of pages) {
      assert.ok(linesOf(page).length <= PAGE_LINES, page);
      assert.ok(Buffer.byteLength(page) <= 990 && page.trim() === page.trimEnd(), page);
      for (const line of linesOf(page)) assert.ok(widthOf(line.trimEnd()) <= PAGE_WIDTH + 20, line);
    }
    // as it arrives: every page but the last is what it will be in the end
    for (let n = 50; n < text.length; n += 97) { const now = pagesOf(text.slice(0, n)); assert.deepEqual(now.slice(0, -1).map(bare), pages.slice(0, now.length - 1).map(bare)); }
  }
  assert.deepEqual(pagesOf(''), ['']);
  assert.deepEqual(pagesForAll(EN), pagesOf(EN), 'what other tools for the glasses use');
});
test('the question is one line, whatever its length or language', () => {
  assert.equal(oneLine('what is\n the moon'), 'what is the moon');
  for (const q of [EN, '鲸鱼会唱歌'.repeat(20)]) { assert.ok(oneLine(q).endsWith('...')); assert.equal(linesOf(oneLine(q)).length, 1); }
});
test('the bottom line says where you are and what a touch does, and always fits', () => {
  const card = newCard('q', { parts: [EN], writing: false, turn: 't' });
  const count = pagesOf(EN).length;
  assert.equal(cardScreen(card).bottom, `1/${count}   Tap: talk   Swipe: move`);
  assert.equal(cardScreen({ ...card, at: 1 }).bottom, `2/${count}   Tap: talk   Swipe: move`);
  assert.equal(cardScreen({ ...card, at: 99 }).bottom, `${count}/${count}   Tap: talk   Down: tell me more`);
  assert.equal(cardScreen({ ...card, at: 99, turn: '' }).bottom, `${count}/${count}   Tap: talk`, 'an answer that cannot go on does not offer it');
  assert.equal(cardScreen({ ...card, at: 99, ended: true }).bottom, `${count}/${count}   Tap: talk`, 'nor one that has said all');
  for (const [lang, w] of Object.entries(WORDS)) for (const mark of ['', '(not from Work IQ)', w.source]) for (const note of [w.stopped, w.cut, w.thinking]) {
    const { bottom } = cardScreen({ ...card, lang, mark, note, at: 99 });
    assert.ok(!bottom.includes('...   ...') && bottom.endsWith(TOUCH[lang].more), bottom);
  }
});
test('a long wait is said beside the way to stop it, until the first words are there', () => {
  const card = { ...newCard('why', 'en'), writing: true }, wait = 'still working, 8 s';
  assert.match(cardScreen(card, { wait }).bottom, /^still working, 8 s {3}Tap: stop$/);
  assert.doesNotMatch(cardScreen({ ...card, parts: ['Because.'] }, { wait }).bottom, /still/);
});
test("the glasses' menu follows what is open: an answer, an app, a tool, or nothing", () => {
  const does = (over, asked = false) => menuFor('en', false, over, asked).menuItems.map((i) => menuDoes(i.itemID)), names = (over) => menuFor('en', false, over, false).menuItems.map((i) => i.itemName);
  assert.ok(does('answer').includes('shorter')); assert.match(names('app')[0], /app/i); assert.deepEqual(does('app').slice(1), ['apps', 'help']); assert.deepEqual(does('tool').slice(1), ['apps', 'help']);
  assert.deepEqual(does(''), ['apps', 'new', 'help']); assert.ok(does('app', true).includes('wrong'));
  assert.equal(new Set(['answer', 'app', 'tool', ''].map((o) => menuFor('en', false, o).key)).size, 4, 'another menu is another page');
});
test("the glasses' menu keeps to what Even allows, in each language, and each item does something", () => {
  for (const lang of Object.keys(WORDS)) for (const chinese of [true, false]) {
    const { menuItems } = menuFor(lang, chinese);
    assert.ok(menuItems.length <= 10); assert.equal(new Set(menuItems.map((i) => i.itemID)).size, menuItems.length);
    for (const i of menuItems) { assert.ok(i.itemName && Buffer.byteLength(i.itemName) <= 32); assert.ok(menuDoes(i.itemID)); }
    assert.equal(menuItems.some((i) => menuDoes(i.itemID) === 'english'), chinese);
  }
  assert.equal(menuDoes(99), ''); assert.equal(menuDoes(undefined), '');
  assert.deepEqual(splitMark('At three.\n(from Work IQ)'), { body: 'At three.', mark: '(from Work IQ)' });
});

// ---- what the wearer says -----------------------------------------------------------------
test('a few words about the last answer are understood', () => {
  for (const [what, said] of Object.entries({
    shorter: ['Shorter.', 'Short.', 'Make it shorter, please.', 'Can you say that in one sentence?', 'Too long.', '短一点。', '说短一点', '一句话说'],
    simply: ['Explain that simply.', 'Simpler.', 'Explain it in simple words', "Explain that like I'm five.", '简单一点说', '说简单点', '能简单一点说吗？', '简单一点说，好吗？', 'Explain that like I’m five.'],
    mandarin: ['In Mandarin.', "Say that's in Mandarin.", 'Say that in Chinese.', 'Translate it into Mandarin', '用中文说。'],
    english: ['In English, please.', 'Say it again in English.', '用英文再说一遍', '翻译成英文'],
    more: ['Tell me more.', 'More.', 'Go on.', 'Continue', '继续', '再多说一点', '说详细一点'],
    new: ['New conversation.', 'Start over.', '新的对话', '重新开始'],
    wrong: ["That's not what I said.", 'No, that is not what I asked.', '你听错了', '我没这么说', 'That’s not what I said.', 'I didn’t say that.'],
  })) for (const s of said) assert.equal(spokenAgain(s), what, s);
});
test('questions that only sound like it stay questions', () => {
  for (const s of ['How do I say that in English?', 'What is the shorter route?', 'Explain quantum physics simply.', 'Continue the story of Moby Dick.', 'Tell me more about whales.',
    'Is it more than ten?', 'What is a new conversation starter?', 'Translate good morning into Mandarin.', 'How do you count in Chinese?', 'Too long a flight for a child?', 'Start over the counter painkillers?',
    '中文怎么说谢谢？', '继续教育是什么？', '为什么冬天白天短一点？', '用英文怎么说谢谢？', '简单吗？', '太长了吗？', '用中文吗？', '', '?']) assert.equal(spokenAgain(s), null, s);
});
const AUSTRIA = 'What is the capital of Austria?';
test('"No, I said Australia" puts the misheard question right', () => {
  for (const [said, last, meant] of [
    ['No, I said Australia.', AUSTRIA, 'What is the capital of Australia?'],
    ['No. I said Australia.', AUSTRIA, 'What is the capital of Australia?'],
    ['I said Australia.', AUSTRIA, 'What is the capital of Australia?'],
    ['I meant Australia, not Austria.', AUSTRIA, 'What is the capital of Australia?'],
    ['Not Austria, Australia.', AUSTRIA, 'What is the capital of Australia?'],
    ['No, I said what is the capital of Australia?', AUSTRIA, 'What is the capital of Australia?'],
    ['No, I said fifteen.', 'Set a timer for fifty minutes.', 'Set a timer for fifteen minutes.'],
    ['No, I said Bordeaux.', 'Tell me about board oh wine.', 'Tell me about Bordeaux wine.'],
    ['I said Priya.', "When is Freya's birthday?", "When is Priya's birthday?"],
    ['No, I said banana.', AUSTRIA, 'What is the capital of Austria (I said: banana)'],
    ['No, Australia.', AUSTRIA, 'What is the capital of Australia?'],
    ['No, 30.', 'Set a timer for 13 minutes.', 'Set a timer for 30 minutes.'],
    ['No, I said 30.', 'Set a timer for 13 minutes.', 'Set a timer for 30 minutes.'],
    ['No, I said 30 minutes.', 'Set a timer for 13 minutes.', 'Set a timer for 30 minutes.'],
    ['No, I said thirty minutes.', 'Set a timer for 13 minutes.', 'Set a timer for thirty minutes.'],
    ['No, I said 30 seconds.', 'Set a timer for 13 minutes, please.', 'Set a timer for 30 seconds, please.'],
    ['No, I said 15.', 'Set a timer for 50 minutes.', 'Set a timer for 15 minutes.'],
    ['No, I said $50.', 'What is 20% of $15?', 'What is 20% of $50?'],
    ['No, I said 50.', 'What is 20% of $15?', 'What is 20% of $50?'],
    ['No, I said twenty five.', 'What is twenty nine times four?', 'What is twenty five times four?'],
    ['Not May, June.', 'Is it cold in Oslo in May?', 'Is it cold in Oslo in June?'],
    ['不，我说的是明天。', '今天天气怎么样？', '明天天气怎么样？'],
    ['不，我说的是十五。', '设一个五十分钟的计时器', '设一个十五分钟的计时器'],
    ['不，我说的是十五分钟。', '设一个五十分钟的计时器', '设一个十五分钟的计时器'],
    ['不，我说的是澳大利亚。', '奥地利的首都是哪里？', '澳大利亚的首都是哪里？'],
    ['不是奥地利，是澳大利亚。', '奥地利的首都是哪里？', '澳大利亚的首都是哪里？'],
  ]) assert.equal(correction(said, last), meant, said);
});
test('sentences that are not a correction are left alone', () => {
  for (const s of ['No, thank you.', 'No, thanks.', 'No, never mind.', 'No, why?', 'No, the capital.', 'No, banana.', 'No.', 'I said yes to the job offer. Is that wise?', 'I said hello to my boss.', 'What did I say?', 'Not now, later.', 'I meant to ask about dinner recipes for tonight with my family.', '我说的是不是对的？', '不是吧，真的吗？'])
    assert.equal(correction(s, AUSTRIA), null, s);
  for (const [s, last] of [['Not May, what about June?', 'Is it cold in Oslo in May?'], ['Not Oslo, how about Bergen?', 'Is it cold in Oslo in May?'], ['Not the moon, tell me about the sun.', 'How far away is the moon?'], ['I said a lot.', 'Is a lute old?']]) assert.equal(correction(s, last), null, s);
  assert.equal(correction('No, I said Australia.', ''), null, 'there is nothing to put right');
});
test('an answer starts with the answer', () => {
  assert.equal(straight("That's a great question! Paris."), 'Paris.');
  assert.equal(straight("Okay, here’s the explanation:\n\nIt is hot."), 'It is hot.');
  assert.equal(straight('好问题！因为光。'), '因为光。');
  for (const s of ['Here is the next train to Oslo at 10:30 from platform 4.', 'Here’s your meeting with Priya at 14:15 in room 2.', 'Here is the score 3:2 for Spain.', 'Here is the link https://example.com/a', 'Here is what I know: it depends.', 'Here is the answer at 10:30 sharp.']) assert.equal(straight(s), s);
  for (const s of ['Absolutely! Both are fine.', 'Sure, that is safe.', 'Good questions start with why.', 'Here is Paris on the map.', 'Certainly not.', '好的问题是开始。']) assert.equal(straight(s), s);
});
test('the model is asked in the language the reply has to come in, and the reply is checked', () => {
  assert.match(askAgain('mandarin', { question: 'q', answer: 'It is the moon.' }).want, /翻译成中文/);
  assert.match(askAgain('shorter', { question: '月亮是什么', answer: '月亮是一块石头。' }).want, /一句话/);
  assert.match(askAgain('english', { question: 'q', answer: '月亮是一块石头。' }).want, /into English/);
  assert.match(askAgain('shorter', { question: 'Was ist der Mond?', answer: 'Der Mond ist ein Felsen.' }).system, /same language as the answer/);
  assert.ok(!rightLanguage('mandarin', 'The moon.') && rightLanguage('mandarin', '月亮') && !rightLanguage('english', '月亮'));
  assert.ok(nothingNew('more', 'It is a rock. It is grey.', 'It is a rock!') && !nothingNew('more', 'It is a rock.', 'It has craters.'));
  assert.ok(nothingNew('shorter', 'A rock.', 'It is a big rock.'));
});

// ---- the bridge ---------------------------------------------------------------------------
const KEY = 'test-key-0123456789abcdefghijklmn';
const lm = { requests: [], reply: 'Four.', stream: null, aborted: 0 };
const fake = http.createServer((req, res) => {
  let body = ''; req.on('data', (d) => { body += d; }); req.on('end', async () => {
    const out = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.url === '/api/v1/models') return out(200, { models: [{ type: 'llm', key: 'm', loaded_instances: [{ id: 'm' }] }] });
    if (req.url !== '/v1/chat/completions') return out(404, {});
    const asked = JSON.parse(body); lm.requests.push(asked);
    const pieces = lm.stream ?? [[Array.isArray(lm.reply) ? lm.reply.shift() : lm.reply, 0]];
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    res.on('close', () => { if (!res.writableEnded) lm.aborted++; });
    for (const [content, pause] of pieces) { if (res.destroyed) return; res.write(`data: ${JSON.stringify({ choices: [{ delta: typeof content === 'string' ? { content } : content }] })}\n\n`); await new Promise((r) => setTimeout(r, pause)); }
    res.end('data: [DONE]\n\n');
  });
});
let bridge, port, log = '', dir;
const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s.address().port)));
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-answers-'));
  const lmPort = await listen(fake); port = await freePort();
  bridge = spawn(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'server.mjs')], { env: cleanEnv({
    SETTINGS_FILE: path.join(dir, 'none.env'), DATA_DIR: dir, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: `http://127.0.0.1:${lmPort}/v1`,
    STT_CMD: `"${process.execPath}" -e 0`, START_LM_STUDIO: '0', OPEN_BROWSER: '0' }) });
  for (const s of [bridge.stdout, bridge.stderr]) s.on('data', (d) => { log += d; });
  for (let i = 0; i < 100; i++) { try { if ((await fetch(url('health'))).ok) return; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 100)); }
  throw new Error(`bridge did not start:\n${log}`);
});
after(() => { bridge?.kill(); fake.close(); fake.closeAllConnections(); fs.rmSync(dir, { recursive: true, force: true }); });
const url = (route) => `http://127.0.0.1:${port}/k/${KEY}/${route}`;
const post = (route, body, more = {}) => fetch(url(route), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), ...more });
const events = async (route, body) => (await (await post(route, body)).text()).trim().split('\n').map((l) => JSON.parse(l));
const ask = async (text, more = '') => (await events(`ask-text?stream=live${more}`, { text })).at(-1);
const again = async (how, turn) => (await events('ask-again?stream=live', { how, turn })).at(-1);
const talk = () => lm.requests.at(-1).messages.slice(1).map((m) => m.content);
const fresh = async () => { await post('reset', {}); lm.stream = null; lm.reply = 'Four.'; lm.requests.length = 0; };

test('the page gets the question at once and the answer as it is written; the thinking only if it is shown', async () => {
  await fresh();
  lm.stream = [[{ reasoning_content: 'Secret thoughts.' }, 350], ['Great question! Par', 350], ['is.', 0]];
  const all = await events('ask-text?stream=live', { text: 'capital of France?' });
  assert.equal(all[0].heard, 'capital of France?'); assert.match(all[0].turn, /^[0-9a-f]{12}$/); assert.equal(all[0].lang, 'en');
  assert.deepEqual(all.slice(1, 3), [{ question: true }, { answer: 'Par' }]);
  assert.equal(all.at(-1).reply, 'Paris.'); assert.equal(all.at(-1).turn, all[0].turn);
  assert.doesNotMatch(JSON.stringify(all), /Secret/);
});

test('shorter, simpler and other languages take the place of the answer; more is added to it', async () => {
  await fresh();
  lm.reply = 'The moon is a big rock that goes around the Earth.';
  const { turn } = await ask('what is the moon');
  lm.reply = 'It has craters.';
  assert.equal((await again('more', turn)).reply, 'It has craters.');
  assert.equal(talk().length, 3, 'the conversation, then the request for more');
  lm.reply = 'A rock.';
  assert.equal((await again('shorter', turn)).reply, 'A rock.');
  assert.match(talk()[0], /goes around the Earth\.\n\nIt has craters\./, 'the whole answer is shortened');
  lm.reply = 'A rock.';
  const none = await again('shorter', turn);
  assert.ok(none.nothing); assert.equal(none.reply, 'It is already short.');
  lm.reply = ['A rock.', '一块石头。'];                                       // the first try kept to English
  assert.equal((await again('mandarin', turn)).reply, '一块石头。');
  lm.reply = 'ok'; await ask('why');
  assert.deepEqual(talk(), ['what is the moon', '一块石头。', 'why'], 'the conversation goes on from what the wearer read');
  assert.ok(lm.requests.every((r) => r.messages.every((m) => Object.keys(m).sort().join() === 'content,role')), "CanUEven's own notes do not go to the model");
});

test('the same, said out loud', async () => {
  await fresh();
  lm.reply = 'The moon is a big rock far away.'; const { turn } = await ask('what is the moon');
  lm.reply = 'A rock.';
  const all = await events('ask-text?stream=live', { text: 'Make it shorter.' });
  assert.deepEqual([all[0].heard, all[0].again, all[0].turn], ['what is the moon', 'shorter', turn]);
  assert.equal(all.at(-1).reply, 'A rock.');
});

test('"No, I said ..." and a question asked in place of a misheard one leave nothing of it', async () => {
  await fresh();
  await ask(AUSTRIA); lm.reply = 'Canberra.';
  const all = await events('ask-text?stream=live', { text: 'No, I said Australia.' });
  assert.equal(all[0].heard, 'What is the capital of Australia?');
  assert.deepEqual(talk(), ['What is the capital of Australia?']);
  await ask('what is a balloon', `&instead=${all[0].turn}`);
  assert.deepEqual(talk(), ['what is a balloon']);
  // also after something that never went to the model
  assert.equal((await ask('Set a timer for fifty minutes.')).tool.seconds, 3000);
  assert.equal((await ask('No, I said fifteen.')).tool.seconds, 900);
});

test('once the conversation is forgotten, nothing of the answer goes to the model any more', async () => {
  await fresh();
  const { turn } = await ask('what is the moon'); const before = lm.requests.length;
  assert.equal((await ask('New conversation.')).tool.do, 'new');   // touch.mjs answers this one
  const r = await again('shorter', turn);
  assert.ok(r.gone); assert.match(r.reply, /forgotten/); assert.equal(lm.requests.length, before);
  assert.equal((await post('ask-again?stream=live', { how: 'delete everything', turn })).status, 400);
  // nor is the last question there to be put right
  await ask(AUSTRIA); await post('reset', {});
  await ask('No, I said Australia.'); assert.deepEqual(talk(), ['No, I said Australia.']);
});

test('a model that writes nothing is not taken for "that is all", and "Great question!" is never shown on its way', async () => {
  await fresh(); lm.reply = 'The moon is a big rock.'; const { turn } = await ask('what is the moon');
  for (const how of ['more', 'shorter']) { lm.reply = ''; const r = await again(how, turn); assert.match(r.error, /wrote no answer/); assert.ok(!r.nothing); }
  lm.stream = [['Great', 350], [' question', 350], ['! Paris is', 350], [' it.', 0]];
  const all = await events('ask-text?stream=live', { text: 'capital of France?' });
  assert.deepEqual(all.slice(1, 3), [{ question: true }, { answer: 'Paris is' }]); assert.equal(all.at(-1).reply, 'Paris is it.');
});

test('a stopped answer: the model stops, and what was read stays in the conversation', async () => {
  await fresh();
  lm.stream = [['The moon is a rock', 400], [' that', 5000], ['never', 0]];
  const stop = new AbortController(), was = lm.aborted;
  const r = await post('ask-text?stream=live', { text: 'what is the moon' }, { signal: stop.signal });
  const reader = r.body.getReader(); let got = '';
  while (!got.includes('"answer"')) got += new TextDecoder().decode((await reader.read()).value);
  stop.abort(); await reader.read().catch(() => {});
  for (let i = 0; i < 50 && lm.aborted === was; i++) await new Promise((x) => setTimeout(x, 40));
  assert.equal(lm.aborted, was + 1);
  lm.stream = null; await ask('why');
  assert.equal(talk().length, 3); assert.match(talk()[1], /^The moon is a rock.*\.\.\.$/);
});

test('none of the words are in the log', () => { assert.doesNotMatch(log, /moon|Australia|Austria|rock/); assert.match(log, /menu -> shorter/); });

test('"more" leaves out what was said already, also on its way, and goes on where a stopped answer broke off', async () => {
  await fresh(); lm.reply = 'The moon is a big rock. It goes around the Earth.'; const { turn } = await ask('what is the moon');
  lm.stream = [['The moon is a ', 350], ['big rock. It', 350], [' has craters', 350], [' and 27.3 dusty days.', 0]];
  const all = await events('ask-again?stream=live', { how: 'more', turn });
  assert.equal(all.find((e) => e.answer).answer, 'It has craters', 'nothing of the first answer is shown again');
  assert.equal(all.at(-1).reply, 'It has craters and 27.3 dusty days.');
  assert.equal(onlyNew('It takes 27.3 days.', 'It takes 27.5 days.'), 'It takes 27.5 days.', 'a number is not a sentence of its own');
  assert.match(askAgain('more', { question: 'q', answer: 'It is a rock th...' }).want, /broken off/);
  assert.match(askAgain('more', { question: 'q', answer: '月亮是一块...' }).want, /中断/);
});

test('with nothing said yet, "shorter" and "that is not what I said" are answered without the model', async () => {
  await fresh();
  for (const text of ['Shorter.', 'Tell me more.']) assert.match((await ask(text)).reply, /no answer yet/);
  assert.match((await ask("That's not what I said.")).reply, /say it again/);
  assert.equal(lm.requests.length, 0);
});

test("what is said after \"That's not what I said\" tells the page at once which timers the misheard sentence started", async () => {
  await fresh(); const has = { headers: { 'Content-Type': 'application/json', 'X-Tools': Buffer.from('{}').toString('base64') } };
  const live = async (text, more = '') => (await (await post(`ask-text?stream=live${more}`, { text }, has)).text()).trim().split('\n').map((l) => JSON.parse(l));
  for (const right of ['what is a balloon', '月亮是什么', 'set a timer for fifty minutes']) {
    const { turn } = (await live('set a timer for fifteen minutes for the pasta'))[0], next = await live(right, `&instead=${turn}`);
    assert.deepEqual(next[0].wrong, [{ seconds: 900, label: 'pasta' }], right); assert.equal((await live('what is the moon'))[0].wrong, undefined, 'only once');
  }
});
test('an answer that was stopped is not noted as a fault', () => { assert.match(log, /stopped before the answer was finished/); assert.doesNotMatch(log, /code 500\).*cancelled/); });

test('new words after "Summarize this:" or "Translate into English," are worked on, not the answer before; without them nothing changes', async () => {
  const { again } = await import('../talk/answers.mjs');
  const own = ['Summarize this: the meeting moved to Friday at noon', 'Summarise "rain tomorrow"', 'Translate into English: merci beaucoup', 'Please translate "bonjour" into English', 'Translate into English "bonjour"',
    '翻译成英文：我很想你', '把这句翻译成日文：车站在哪里', '翻譯成英文：我很想你', '总结一下：会议改到周五中午', '翻译成英文“我很想你”',
    'Summarize this, the meeting with the new supplier has moved to Friday at noon', 'Translate into English, je voudrais un café et deux croissants pour mon ami qui arrive',
    '总结一下，下周的会议改到星期五中午十二点在三楼的大会议室举行', '翻译成英文，我很想你，希望你这个周末能回家和我们一起吃顿饭'];
  const reasons = ['Summarize this, it is way too long', 'Summarize that, I only caught half of it', 'Summarize this, one sentence is enough', 'Translate that into Chinese, my mum cannot read English',
    'Summarize this, it is way too long for me to read before the next meeting', 'Summarize that, I only caught half of it because the train was very loud', 'Summarize this, one sentence is enough for what I need to tell my boss today',
    'Translate that into Chinese, my mum cannot read English and she wants to know', 'Summarize this, the short version is all I have time for this morning please', "Translate it into French, my friend can't read any of the English you wrote",
    '总结一下，太长了看不完', '翻译成中文，我看不懂英文', '总结一下，太长了我实在没有时间从头到尾全部看完它', '翻译成中文，我看不懂英文，我妈妈也看不懂所以需要中文版本', '总结一下，一句话就够了我只想知道最后到底决定了什么事情'];
  const before = ['Summarize this', 'Summarize that, thanks', 'Summarize it: shorter', 'Summarize this, please', 'Summarize this, but keep the dates', 'Translate that', 'Translate that into French', 'Translate it into French, please', 'Translate that into English, for my boss',
    'Translate into English, but make it formal', 'Translate into Chinese', 'In English please', 'Say "that" again', '翻译成英文', '翻译成英文，谢谢', '翻译一下', '把它翻译成日文', '总结一下，再短一点', '总结一下', '翻译成英文，不要太正式'];
  for (const t of own) assert.deepEqual([spokenAgain(t), again({ raw: t }, {})], [null, null], t);
  for (const t of [...before, ...reasons]) assert.equal(bringsNewWords(t), false, t);
});
