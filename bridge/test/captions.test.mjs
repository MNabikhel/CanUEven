// Captions and listening along: what is asked for and what is not (features/captions.mjs), how sound
// is cut into phrases (glasses/phrases.js), what the display shows (glasses/captions.js), and that the
// microphone is on exactly while the display says so.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cleanEnv, stopped, lookAgain } from './helpers.mjs';
import captions, { captionsRequest, worthHolding, looped, lastAsked, readMissed, madeUpNumber, soundsLike } from '../features/captions.mjs';
import { interpreterRequest } from '../features/interpreter.mjs';
import { LANGUAGES } from '../features/languages.mjs';
import { makePhrases, BYTES_A_SECOND, MOST_WAITING } from '../glasses/phrases.js';
import { LONGEST_ON, QUIET_OFF } from '../glasses/captions.js';
import { makeTools } from '../glasses/index.js';
import { LINES, LINE_WIDTH, widthOf } from '../glasses/text.js';
import { freePort } from './fixtures/port.mjs';

// ---- what is asked for --------------------------------------------------------------------
test('captions and listening along are recognised, also as speech-to-text writes them', () => {
  for (const [want, ...said] of [
    ['captions', 'Start captions.', 'start captions', 'Start captions!', 'Can you start the captions, please?', 'Turn on captions', 'turn the captions on', 'Turn on the live captions.', 'Captions', 'Captions on.', 'Live captions, please.',
      'Show me subtitles', 'Start subtitles', 'Show me what they are saying.', "show me what they're saying", 'Show me what everyone is saying', 'Caption this conversation', 'Okay, start captions again.', 'Start caption.', 'Start real-time captions',
      '开始字幕', '打开字幕。', '请打开实时字幕', '帮我开字幕', '字幕', '顯示字幕', '显示他们说的话'],
    ['listen', 'Listen along', 'Listen along.', 'Listen along with me', 'Start listening along', 'Just listen along for me', 'Please listen along now', '旁听', '开始旁听', '陪我一起听', '跟著聽'],
    ['stop', 'Stop captions', 'Turn off the captions.', 'captions off', 'stop listening along', '关闭字幕', '停止旁听'],
  ]) for (const s of said) assert.equal(captionsRequest(s), want, s);
});
test('a question that only mentions captions or listening stays a question', () => {
  for (const s of ['How do I turn on captions on YouTube?', 'Turn on captions on Netflix', 'What are captions?', 'Write a caption for my photo', 'Write captions for my holiday photos', 'What is the best caption for a sunset', 'Start captions in Zoom',
    'Who invented subtitles?', 'Show me what they are selling', 'What are they saying?', 'Say it again', 'Say that again', 'Listen', 'Can you listen to this song', 'How do I listen along on Spotify?', 'Did I miss anything?', 'What did I miss?',
    'Stop', 'Stop listening', 'Start the car', 'Are captions accurate?', 'Turn on the lights', 'Open captions or closed captions?', 'Caption', 'the captain is starting', '字幕是什么', '怎么打开电视字幕', '如何给视频加字幕', '一起听歌吧', '听什么歌好', '', '  ']) assert.equal(captionsRequest(s), null, s);
});

test('numbers, times and dates are held; small talk is not', () => {
  for (const [said, ...want] of [
    ["Let's meet at 3:30 pm on Thursday in room 214.", '3:30 pm', 'Thursday', 'room 214'], ['Your flight leaves from gate B12 at quarter to six.', 'gate B12', 'quarter to six'],
    ['The meeting is on March 5th and costs $1,250.', 'March 5th', '$1,250'], ['It is twenty five euros, so fifty percent off.', 'twenty five euros', 'fifty percent'], ["We have 25 minutes, till three o'clock.", '25 minutes', "three o'clock"],
    ['Call 020 7946 0958 before the 5th of May.', '020 7946 0958', 'the 5th of May'], ['Next Tuesday morning, then.', 'Next Tuesday morning'], ['It grew 4.5% to $3.2 million.', '4.5%', '$3.2 million'], ['See you at 10 a.m.', '10 a.m.'],
    ['one of them said 2'], ['We need 2 copies', '2 copies'], ['I have one minute'], ['May I go? You may.'], ['Bring the 25 copies.', '25 copies'], ['There were 25 and the rest left.', '25'], ['We march on.'], [''],
    ['我们星期四下午三点半在214房间见', '星期四', '下午三点半', '214'], ['三月五号，一共二十五块', '三月五号', '二十五块'], ['大家都很好'],
    ['See you on Tuesday 14th at noon.', 'Tuesday 14th', 'noon'], ['Friday the 3rd works', 'Friday the 3rd'], ['It is Tuesday, 14th.', 'Tuesday, 14th'],      // the day of the month stays with its weekday
    ['On Tuesday the second speaker came', 'Tuesday'], ['Monday 9:30', 'Monday', '9:30'],
  ]) assert.deepEqual(worthHolding(said), want, said);
  assert.equal(worthHolding('10:01 10:02 10:03 10:04 10:05 10:06 10:07').length, 5, 'the newest five');
});
test('words said over and over by the speech model in noise are dropped, real speech is not', () => {
  assert.ok(looped('I love you I love you I love you I love you')); assert.ok(looped('okay okay okay okay okay okay okay okay okay okay')); assert.ok(looped('好的好的好的好的好的好的'));
  for (const s of ['very very very nice', 'No, no, no, that is not what I meant at all', 'we need to go to the shop and then we need to go to the bank', '我们明天去北京，后天去上海']) assert.ok(!looped(s), s);
  // joined by hyphens or dots, as Whisper wrote it when it was stuck
  for (const s of [`Ming-2-Diamond-94-Wu-3-1-3-Worm-N-5-${'4-'.repeat(200)}`, 'ha-'.repeat(50), 'So...so...'.repeat(20), 'No, no-no-no-no-no-no-no-no-no-no-no-no-no-no-no-no-no-no-no']) assert.ok(looped(s), s);
  for (const s of ['Ha-ha-ha-ha-ha-ha-ha-ha-ha, that is a good one', 'ha-ha-ha-ha-ha-ha-ha-ha-ha-ha', 'No, no, no.', '5-5-5-5-5-5-5-1-2-3', '0-8-0-0-0-0-0-0-0-0-0', '+1 800-888-8888', '4111-1111-1111-1111', '1,000,000,000,000,000', 'A well-known, up-to-date, state-of-the-art, easy-to-use, one-of-a-kind day-to-day work-in-progress',
    '我的电话是138-8888-8888', '不，不，不，我不是这个意思', '哈哈哈，太好笑了']) assert.ok(!looped(s), s);
});
test('the last thing asked is found in the words it was said in', () => {
  for (const [said, want] of [['So that went well. Can you send me the report by Friday? Thanks.', 'Can you send me the report by Friday?'], ['What do you think of it now? Right?', 'What do you think of it now?'], ['Please bring your laptop. See you.', 'Please bring your laptop.'],
    ['It costs $2.50 today. Do you want one?', 'It costs $2.50 today. Do you want one?'], ['We had lunch.', ''], ['', ''], ['今天很忙。你明天能来吗？好的。', '你明天能来吗？'], ['The report is due on Friday. Can you do that?', 'The report is due on Friday. Can you do that?'], ['Maria, could you book the room', 'Maria, could you book the room']]) assert.equal(lastAsked(said), want, said);
});
test("the model's lines are tidied, and a line with a number nobody said is left out", () => {
  const said = 'The review moved to Thursday at 3:30 pm. Maria brings twenty five copies, it costs 1,200 dollars.';
  assert.deepEqual(readMissed('Here are the main points:\n- **The review** moved to Thursday at 3:30 pm\n2. Maria brings 25 copies\n- The budget is 5000 dollars\n', said), ['The review moved to Thursday at 3:30 pm', 'Maria brings 25 copies']);
  assert.ok(!madeUpNumber('It costs 1200 dollars', said)); assert.ok(madeUpNumber('Meet at 4:30', said));
  assert.deepEqual(readMissed('', said), []);
  assert.equal(readMissed('a\nb\nc\nd\ne', said).length, 3);
});

test('requests are also recognised as people really put them, and near ones are left alone', () => {
  for (const [want, ...said] of [
    ['captions', 'Switch captions on.', 'Put the captions on please.', 'Okay. Start captions.', 'So start captions', 'Yes, start captions', 'Could you turn on captions for me please?', 'Lets start captions', 'Enable captions', 'Start captions for this meeting',
      '开始，字幕', '开始 字幕', '可以打开字幕吗？', '能不能打开字幕', '打开字幕好吗', '打开字幕，谢谢。', '现在开始字幕', '把字幕打开'],
    ['listen', 'Listen to me.', 'Listen alone.', 'Listen a long.', 'Listen-along', 'Turn on listen along', '打开旁听', '旁听模式', '旁听一下', '帮我听着', '帮我旁听'],
    ['stop', 'Turn off captions now', 'Turn the live captions off', '关字幕', '把字幕关掉'],
  ]) for (const s of said) assert.equal(captionsRequest(s), want, s);
  for (const s of ['Give me some captions', 'Show me my captions', 'Caption this', '我想旁听', '可以旁听吗', '能不能旁听']) assert.equal(captionsRequest(s), null, s);
  const from = Date.now(); captionsRequest(`${' \n.'.repeat(3000)}x`); worthHolding('一百'.repeat(3000)); assert.ok(Date.now() - from < 100, 'long text does not hold up the bridge');
});
test('an amount is held whole or not at all: never a part that reads like another amount', () => {
  for (const [said, ...want] of [
    ['It is two hundred and fifty dollars.', 'two hundred and fifty dollars'], ['one thousand two hundred dollars', 'one thousand two hundred dollars'], ['a hundred and twenty euros', 'a hundred and twenty euros'], ['three hundred fifty people', 'three hundred fifty people'],
    ['one point five million dollars', 'one point five million dollars'], ['一共1,250元', '1,250元'], ['百分之五点五', '百分之五点五'], ['三块五', '三块五'], ['三点一刻见', '三点一刻'], ['差五分三点', '差五分三点'],
    ['我们两点见', '两点'], ['我有一点累，差一点忘了'], ['明天下午三点', '明天下午三点'], ['两个小时后', '两个小时'], ['半小时后', '半小时'], ['有一天，一层意思'],
    ['Come at five thirty.', 'at five thirty'], ['tomorrow at 9.', 'at 9'], ['We looked at three options.'], ['at one point'], ['See you at noon.', 'noon'], ['It is ten past four', 'ten past four'], ['March fifth or Dec 21st', 'March fifth', 'Dec 21st'],
    ['room twelve, gate B 12, flight BA 284', 'room twelve', 'gate B 12', 'flight BA 284'], ['The room is 12 by 30.', '12', '30'], ['half an hour', 'half an hour'], ['number one'],
    ['We have 25 left.', '25'], ['give me 15 please', '15'], ['there are 40 here already', '40'], ['He turned 40 yesterday', '40'], ['at 45 High Street', '45 High Street'],
  ]) assert.deepEqual(worthHolding(said), want, said);
});
test('the question shown is whole, the newest request wins over older small talk, and a tag is no question', () => {
  for (const [said, want] of [
    ['Can you come at 3 p.m. on Friday? We will be in room 214.', 'Can you come at 3 pm on Friday?'], ['I need the report by 5 p.m. Can you do that?', 'I need the report by 5 pm. Can you do that?'], ['What do you say, 10 a.m. or 11 a.m.?', 'What do you say, 10 am or 11 am?'],
    ['Could you write to anna@example.com today?', 'Could you write to anna@example.com today?'],
    ['How was your weekend? Good. Anna, I need you to cover the late shift on Friday. It is only this week.', 'Anna, I need you to cover the late shift on Friday.'], ['How was lunch? Fine. Anna, please call the bank tomorrow. They close at four.', 'Anna, please call the bank tomorrow.'],
    ['午饭怎么样？不错。小李，帮我把合同打印出来。', '小李，帮我把合同打印出来。'], ['Can you book the room? For ten people? On Monday?', 'Can you book the room? For ten people? On Monday?'], ['Are you coming on Friday? Maria? Hello?', 'Are you coming on Friday? Maria? Hello?'],
    ['Which one do you want? The red one or the blue one?', 'Which one do you want? The red one or the blue one?'], ['你能帮我订个会议室吗？十个人。可以吗？', '你能帮我订个会议室吗？十个人。可以吗？'], ['Could you get those for me? You know how they are, right?', 'Could you get those for me?'],
    ['You are coming on Friday, right?', 'You are coming on Friday, right?'],
  ]) assert.equal(lastAsked(said), want, said);
});
test('numbers in the model\'s lines are checked in words and in Mandarin too, and another way to write the same number is no mistake', () => {
  for (const [said, line] of [['会议改到3点', '会议改到5点'], ['带二十五份', '带30份'], ['我们谈了钱', '花费5000元'], ['会议三点开始', '会议五点开始'], ['at three pm', 'Meet at five pm'], ['twenty five copies', 'Bring 5 copies'], ['twenty five copies', 'Bring 20 copies'], ['two hundred and fifty dollars', 'It costs 50 dollars']]) assert.ok(madeUpNumber(line, said), `${said} -> ${line}`);
  for (const [said, line] of [['half past three', '3:30'], ['a quarter past three', '3:15'], ['quarter to six', '5:45'], ['two hundred dollars', '200 dollars'], ['a hundred dollars', '100 dollars'], ['the fifth of March', 'March 5th'], ['twenty-first', '21st'], ['second floor', '2nd floor'], ['3 pm', '15:00'],
    ['555 1234', '5551234'], ['three million', '3 million'], ['one point five million', '1.5 million'], ['带二十五份', '带25份'], ['带25份', '带二十五份'], ['下午三点半', '15:30'], ['两百块', '200元'], ['二零二六年', '2026年'], ['我们见面', '十分重要，一起去'], ['Tom and Maria come', 'one of the two brings lunch']]) assert.ok(!madeUpNumber(line, said), `${said} -> ${line}`);
});
test('chatter around the summary is dropped and what stands behind it is kept', () => {
  for (const reply of ['Here is what you missed: the review moved to Thursday.', 'Okay, so the review moved to Thursday.']) assert.match(readMissed(reply, 'review thursday')[0], /^the review moved/i, reply);
  assert.deepEqual(readMissed('# Summary\n```\nNOTHING\n没有。\n好的，以下是总结。\nCertainly! The following was said.\nNote: some words may be wrong.\nLet me know if you need anything else!\nAsked: nothing\n问了什么：无', 'x'), []);
  assert.deepEqual(readMissed('Lunch is late.\nlunch is late\nLunch is late!', 'x'), ['Lunch is late.']);
});

// ---- the computer's side ----------------------------------------------------------------
const LOCAL = { provider: { cloud: false }, llmUrl: 'http://127.0.0.1:1234/v1', sttUrl: '', languages: ['en', 'zh'] };
const ctxWith = (more = {}) => ({ zh: false, lang: 'en', mark: '', cfg: LOCAL, asked: [], async write(o) { this.asked.push(o); return 'The meeting moved\n'; }, async hear(b, language) { this.heard = [b.length, language]; return { text: 'See you at 3:30 pm.', language: 'en' }; }, ...more });
const post = (name, ctx, body, query = '') => captions.phone[`POST ${name}`](ctx, { body, query: new URLSearchParams(query) });

test('sound becomes text with what to hold; silence phrases, loops and wrong bodies do not', async () => {
  const ctx = ctxWith();
  assert.deepEqual(await post('captions-hear', ctx, Buffer.alloc(3200), 'lang=en'), { text: 'See you at 3:30 pm.', lang: 'en', held: ['3:30 pm'] });
  assert.deepEqual(ctx.heard, [3200, ['en']]);
  await post('captions-hear', ctx, Buffer.alloc(3200), 'lang=../x'); assert.deepEqual(ctx.heard[1], ['en', 'zh'], 'the ones in Settings');
  for (const text of ['Thank you.', '[BLANK_AUDIO]', 'you you you you you you you you you you']) assert.equal((await post('captions-hear', ctxWith({ hear: async () => ({ text, language: 'en' }) }), Buffer.alloc(32))).text, '', text);
  for (const body of [{ text: 'x' }, null, Buffer.alloc(0), Buffer.alloc(BYTES_A_SECOND * 31)]) await assert.rejects(post('captions-hear', ctx, body), { status: 400 });
  await assert.rejects(post('captions-hear', ctxWith({ hear: async () => { throw new Error('no'); } }), Buffer.alloc(32)), { question: true });   // the log does not print it
});
test('a language nobody set is named only when it is clear, and only when it is asked for', async () => {
  const usual = ['en', 'zh'];
  assert.equal(soundsLike({ en: 10, zh: 4, es: 16, pt: 13 }, usual), 'es');
  assert.equal(soundsLike({ en: 14, zh: 4, es: 16, pt: 9 }, usual), '', 'English with an accent');
  assert.equal(soundsLike({ en: 5, zh: 4, ru: 16, uk: 15 }, usual), '', 'Russian or Ukrainian');
  assert.equal(soundsLike({ en: 5, zh: 4, yue: 16, ja: 9 }, usual), '', 'the interpreter cannot do Cantonese');
  assert.equal(soundsLike({ en: 5, zh: 16, es: 6 }, ['en']), 'zh'); assert.equal(soundsLike({ en: 5, zh: 16, es: 6 }, usual), '', 'one that is set');
  for (const [scores, set] of [[undefined, usual], [{}, usual], [{ es: 9 }, []], [{ en: 3 }, ['en']]]) assert.equal(soundsLike(scores, set), '');
  let how; const heard = (scores, text = 'Two years after the war.') => ({ script: (t) => t, hear: async (b, l, h) => { how = h; return { text, language: 'en', scores }; } }), es = { en: 5, zh: 4, es: 16, pt: 9 }, sound = Buffer.alloc(32);
  assert.deepEqual((await post('captions-hear', ctxWith(heard(es)), sound, 'look=1')).like, { code: 'es', en: 'Spanish', zh: '西班牙语' }); assert.equal(how.scores, true); assert.equal(how.others, true);
  assert.equal((await post('captions-hear', ctxWith(heard(es)), sound)).like, undefined); assert.equal(how.scores, undefined, 'no extra work when nobody asks');
  assert.equal((await post('captions-hear', ctxWith(heard(es, 'Thank you.')), sound, 'look=1')).like, undefined, 'nothing was heard');
  assert.equal((await post('captions-hear', ctxWith(heard(undefined)), sound, 'look=1')).like, undefined, '"Hears better" gives no scores');
  await post('captions-hear', ctxWith({ ...heard(es), cfg: { ...LOCAL, languages: [] } }), sound, 'look=1'); assert.equal(how.scores, undefined, 'any language is heard already');
});
test('what others say never goes to a service on the internet: not the sound, not the text', async () => {
  const cloud = { ...LOCAL, provider: { cloud: true } }, far = { ...LOCAL, llmUrl: 'https://llm.example.com/v1' }, farSpeech = { ...LOCAL, sttUrl: 'https://speech.example.com/v1' };
  for (const cfg of [cloud, far]) for (const name of ['captions-missed', 'captions-asked']) {
    const ctx = ctxWith({ cfg }), r = await post(name, ctx, { text: 'Can you come at five?' });
    assert.equal(ctx.asked.length, 0, 'the model is not asked');
    if (name === 'captions-asked') assert.equal(r.words, 'Can you come at five?'); else assert.deepEqual([r.lines, r.words, r.here], [[], 'Can you come at five?', false]);
  }
  const ctx = ctxWith({ cfg: farSpeech });
  await assert.rejects(post('captions-hear', ctx, Buffer.alloc(32)), { status: 403 }); assert.equal(ctx.heard, undefined);
  const r = await captions.run({ want: 'captions' }, ctx); assert.equal(r.tool, undefined); assert.match(r.reply, /service on the internet/);
  assert.deepEqual((await captions.run({ want: 'listen' }, ctxWith({ cfg: cloud }))).tool, { kind: 'captions', do: 'start', listen: true, several: true }, 'captions themselves work with a cloud model: they do not use it');
});
test('a question that was said plainly is shown in its own words, without the model', async () => {
  const plain = ctxWith(); assert.deepEqual(await post('captions-asked', plain, { text: 'Lunch was nice. Maria, could you bring the copies to room 214?' }), { words: 'Maria, could you bring the copies to room 214?', after: '' }); assert.equal(plain.asked.length, 0);
  const vague = ctxWith(); assert.equal((await post('captions-asked', vague, { text: 'I still need the report from you.' })).words, ''); assert.equal(vague.asked.length, 0, 'the model is not asked: a small one makes a question up');
  assert.deepEqual(await post('captions-asked', ctxWith(), { text: 'Maria, can you send me the budget? By Friday at 3. Then we are done. Bye.' }), { words: 'Maria, can you send me the budget?', after: 'By Friday at 3. Then we are done.' });
});
test('with no model, a failing one or one that finds nothing, the words themselves are left', async () => {
  const broken = ctxWith({ write: async () => { throw new Error('LM Studio is not running'); } });
  assert.deepEqual(await post('captions-missed', broken, { text: 'Hello there everyone' }), { lines: [], words: '', here: true, mark: '' });
  assert.deepEqual(await post('captions-asked', broken, { text: 'Are you coming?' }), { words: 'Are you coming?', after: '' });
  const ctx = ctxWith(); await post('captions-missed', ctx, { text: 'x'.repeat(20000) }); assert.ok(ctx.asked[0].want.length < 6100, 'only the newest part goes to the model');
});

// ---- sound into phrases -------------------------------------------------------------------
/** Made-up sound: a voice (syllables with a dip between them), or an even noise. */
function sound(ms, level) {
  const n = Math.round(ms * 16), out = new Int16Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.round((Math.sin(i / 7) + Math.sin(i / 3.1)) * 16384 * level * (level === VOICE && i % 4000 > 3300 ? 0.03 : 1));
  return new Uint8Array(out.buffer);
}
const VOICE = 0.1, ROOM = 0.001;
const seconds = (p) => p.sound.length / BYTES_A_SECOND;

test('a phrase ends at a pause, keeps a little before it, and quiet is never sent', () => {
  const p = makePhrases();
  p.add(sound(5000, ROOM)); assert.equal(p.next(0), null, 'nothing in a quiet room'); assert.equal(p.quietFor, 5000);
  p.add(sound(2000, VOICE)); assert.equal(p.next(), null, 'not finished yet');
  p.add(sound(1000, ROOM));
  const said = p.next(); assert.ok(said.done); assert.ok(seconds(said) > 2.8 && seconds(said) < 3.4, `${seconds(said)} s`);
  p.add(sound(60, VOICE)); p.add(sound(1500, ROOM)); assert.equal(p.next(0), null, 'a click is no phrase');
});
test('while somebody speaks, what was said so far comes early, under the same number, and only when something is new', () => {
  const p = makePhrases();
  p.add(sound(1000, ROOM)); p.add(sound(1000, VOICE)); assert.equal(p.next(1500), null);
  p.add(sound(800, VOICE)); const a = p.next(1500); assert.equal(a.done, false); assert.equal(p.next(1500), null);
  p.add(sound(600, VOICE)); assert.equal(p.next(1500), null); p.add(sound(240, ROOM));
  const b = p.next(1500); assert.ok(b && !b.done, 'sooner at a breath'); assert.equal(b.id, a.id); assert.ok(b.sound.length > a.sound.length);
  p.add(sound(300, ROOM)); assert.equal(p.next(0), null, 'only quiet since');
  p.add(sound(600, ROOM)); const c = p.next(); assert.ok(c.done); assert.equal(c.id, a.id);
});
test('somebody who never pauses is cut, and nothing is lost or said twice', () => {
  const p = makePhrases(); let got = 0, longest = 0;
  p.add(sound(1000, ROOM));
  for (let i = 0; i < 40; i++) { p.add(sound(1000, VOICE)); for (let x; (x = p.next());) { got += seconds(x); longest = Math.max(longest, seconds(x)); } }
  p.finish(); for (let x; (x = p.next());) got += seconds(x);
  assert.ok(longest <= 10.1, `${longest}`); assert.ok(Math.abs(got - 40.3) < 0.1, `${got} s of 40.3`);
});
test('a computer that is behind gets phrases together, and when it is far behind the oldest are given up and it is said', () => {
  const p = makePhrases(); p.add(sound(1000, ROOM));
  const say = (n) => { for (let i = 0; i < n; i++) { p.add(sound(3000, VOICE)); p.add(sound(1000, ROOM)); } };
  say(5); const all = p.next(); assert.ok(seconds(all) > 19 && seconds(all) <= 24.1, `${seconds(all)} s at once`); assert.equal(p.next(), null); assert.equal(p.lost, false);
  say(30); assert.equal(p.lost, true); assert.equal(p.lost, false, 'said once');
  let left = 0; for (let x; (x = p.next());) { assert.ok(seconds(x) <= 24.1); left += seconds(x); } assert.ok(left <= MOST_WAITING / 1000 && left > 50, `${left} s kept`);
});
test('with several languages in use, phrases with a pause between them never go out as one; what is given up is said', () => {
  const p = makePhrases({ apart: true }); p.add(sound(1000, ROOM));
  const say = (n) => { for (let i = 0; i < n; i++) { p.add(sound(3000, VOICE)); p.add(sound(1000, ROOM)); } };
  say(3); const ids = []; for (let x; (x = p.next());) { assert.ok(x.done && seconds(x) < 4.5, `${seconds(x)} s`); ids.push(x.id); } assert.equal(ids.length, 3); assert.equal(new Set(ids).size, 3); assert.equal(p.lost, false);
  // far behind, they go out together: one at a time would never catch up, and words would be given up
  say(6); assert.ok(seconds(p.next()) > 19, 'catches up'); for (let x; (x = p.next());) assert.ok(seconds(x) < 4.5, 'apart again'); assert.equal(p.lost, false);
  say(40); assert.equal(p.lost, true); let left = 0; for (let x; (x = p.next());) left += seconds(x); assert.ok(left <= MOST_WAITING / 1000 && left > 50, `${left} s kept`);
  // one person who talks on and on is cut where they do not pause: those parts belong together
  p.add(sound(20000, VOICE)); p.finish(); assert.ok(seconds(p.next()) > 15); assert.equal(p.next(), null);
});
test('sound in pieces of any length gives the same phrases', () => {
  const all = new Uint8Array([...sound(1000, ROOM), ...sound(1500, VOICE), ...sound(1200, ROOM)]), whole = makePhrases(), bits = makePhrases();
  whole.add(all); for (let i = 0; i < all.length; i += 333) bits.add(all.subarray(i, i + 333));
  assert.deepEqual(bits.next().sound, whole.next().sound);
});
test('a voice is told from a steady noise that is always there', () => {
  const p = makePhrases();
  for (let i = 0; i < 60; i++) { p.add(sound(1000, 0.02)); while (p.next()); }        // an air conditioner
  assert.ok(p.quietFor > 45000, 'the noise is not taken for a voice for long');
  p.add(sound(1500, VOICE)); assert.ok(p.quietFor < 100); p.add(sound(1200, 0.02)); assert.ok(p.next()?.done);
});

// ---- the tool on the glasses ---------------------------------------------------------------
const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
/** The tools with a clock, a microphone and a computer of their own. */
function setUp({ mic = true, answer = {} } = {}) {
  const g = { t: 1_000_000, drawn: [], aloud: [], signals: [], posts: [], gets: 0, micOn: false, starts: 0, home: 0, words: 'Hello everybody.', down: false, slow: 0, gate: null };
  let onSound = null;
  g.tools = makeTools({
    draw: (s) => g.drawn.push(s), say: (s) => g.aloud.push(s), home: () => { g.home++; g.drawn.push('HOME'); }, current: () => g.drawn.at(-1) ?? '', now: () => g.t, free: () => !onSound,   // as in app.html: nothing takes the display by itself while the microphone is on
    hear: async (fn) => { g.starts++; onSound = fn; if (g.gate) await g.gate; const on = typeof mic === 'function' ? mic() : mic; if (!on || onSound !== fn) return false; g.micOn = true; return true; },
    deaf: () => { onSound = null; g.micOn = false; },
    get: async (name) => { if (name === 'reminders-due') return { due: g.due ?? [] }; g.gets++; if (g.down) throw new Error(typeof g.down === 'string' ? g.down : "Can't reach the computer."); return { ok: true }; },
    post: async (name, body, signal) => {
      if (signal) g.signals.push(signal);
      g.posts.push({ name, body });
      if (g.hold) await g.hold;
      g.t += g.slow;
      if (g.down || g.fail > 0 || g.posts.length > (g.failFrom ?? Infinity)) { g.fail--; throw new Error(typeof g.down === 'string' ? g.down : "Can't reach the computer."); }
      if (name.startsWith('captions-hear')) { const text = g.answerHear ? await g.answerHear() : g.words; return { text, lang: 'en', held: worthHolding(text), ...(g.like && name.includes('look=1') ? { like: g.like } : {}) }; }
      const known = answer[name]; return (typeof known === 'function' ? await known(body) : known) ?? { lines: [], here: true, words: '', after: '' };
    },
  });
  Object.defineProperty(g, 'screen', { get: () => g.drawn.at(-1) });
  /** The lines between the top and the bottom one, as running text. */
  Object.defineProperty(g, 'text', { get: () => g.screen.split('\n').slice(1, -1).join(' ').trim() });
  Object.defineProperty(g, 'hears', { get: () => g.posts.filter((p) => p.name.startsWith('captions-hear')).length });
  /** So much sound, in tenths of a second as the glasses send it, with the clock and the page's own seconds. */
  g.hear = async (ms, level) => { for (let i = 0; i < ms; i += 100) { onSound?.(sound(100, level)); g.t += 100; if (i % 1000 === 900) g.tools.tick(); await settle(); } };
  g.pass = async (ms) => { for (let i = 0; i < ms; i += 1000) { g.t += 1000; g.tools.tick(); await settle(); } };
  g.say = async (words, ms = 2000) => { g.words = words; await g.hear(ms, VOICE); await g.hear(1200, ROOM); };
  g.begin = async (listen = false, lang = 'en') => { g.tools.take({ kind: 'captions', do: 'start', listen, lang }); g.tools.tap(); await settle(); await g.hear(500, ROOM); };
  return g;
}
const ON = /^● MIC ON/;

test('captions start with a word about asking the others, and the microphone only with a tap', async () => {
  const g = setUp();
  g.tools.take({ kind: 'captions', do: 'start', lang: 'en' });
  assert.match(g.screen, /Ask the people around you first[\s\S]*Tap: start/); await g.pass(60000); assert.equal(g.starts, 0);
  g.tools.tap(); await settle(); assert.ok(g.micOn); assert.match(g.screen, ON);
  g.tools.close(); assert.ok(!g.micOn); assert.equal(g.tools.open, '');
});
test('what is said appears phrase by phrase with the numbers on the top line, and quiet sends nothing', async () => {
  const g = setUp(); await g.begin();
  await g.hear(20000, ROOM); assert.equal(g.hears, 0);
  await g.say('The review is on Thursday at 3:30 pm.'); assert.match(g.screen, /^● MIC ON {3}heard: (?:3:30 pm \| Thursday|Thursday \| 3:30 pm)/); assert.match(g.screen, /The review is on Thursday at 3:30 pm\./);
  await g.say('In room 214.'); assert.match(g.screen.split('\n')[0], /room 214/); assert.match(g.text, /3:30 pm\. In room 214\./, 'the same line runs on');
  await g.hear(4000, ROOM); await g.say('Any questions?'); assert.match(g.screen, /\nAny questions\?/, 'a long pause starts a new line');
  assert.ok(g.posts.every((p) => !p.name.includes('missed')), 'the model is not asked by itself');
});
test('a reminder that falls due while captions run stays on the top line until it was seen, and comes as a whole after them', async () => {
  for (const [lang, ok] of [['en', /Down: OK/], ['zh', /下滑：知道了/], ['zh-Hant', /下滑：知道了/]]) {
    const g = setUp(), first = () => g.screen.split('\n')[0], due = (id, label) => ({ id, at: new Date(2026, 11, 29, 9, 5).getTime(), label, lang });
    await g.begin(false, lang); await g.say('We meet in room 214.'); assert.match(first(), /room 214/); assert.doesNotMatch(g.screen, ok);
    g.due = [due('a', 'Call Ann')]; await g.hear(12000, ROOM); assert.match(first(), /9:05.* Call Ann$/); assert.match(g.screen, /We meet in room 214/); assert.ok(g.micOn, 'the captions run on');
    await g.hear(120000, ROOM); assert.match(first(), /9:05.* Call Ann$/, 'it stays'); assert.match(g.screen.split('\n').at(-1), ok);
    g.due.push(due('b', 'Take the very long parcel down to the post office before it closes')); await g.hear(12000, ROOM); assert.match(first(), /9:05.* Take.*\.\.\. {3}(?:1 more|还有1个|還有1個)$/); assert.ok(widthOf(first()) <= LINE_WIDTH, first());
    g.tools.down(); assert.match(first(), /9:05.* Call Ann$/, 'the one before it'); g.tools.down(); assert.match(first(), /room 214/, 'the top line is free again'); assert.doesNotMatch(g.screen, ok); assert.ok(g.micOn);
    g.tools.close(); await g.pass(1000); assert.match(g.screen, /Call Ann[\s\S]*Take/);
  }
  // the last minute says when the microphone goes off, whatever is due
  const g = setUp(); await g.begin(); for (let i = 0; i < 7; i++) { await g.hear(240000, ROOM); await g.say('Yes.'); }
  while (!/ends in/.test(g.screen)) await g.hear(1000, ROOM); g.due = [{ id: 'a', at: 1, label: 'Call Ann', lang: 'en' }]; await g.hear(12000, ROOM); assert.match(g.screen, /^● MIC ON {3}ends in 0:\d\d {3}.*Call Ann\n/);
});
const LIKE = { code: 'es', en: 'Spanish', zh: '西班牙语' }, HINT = /This sounds like Spanish\. To translate it: end this, then say "Interpret Spanish"\./;
const flatly = (g) => g.text.replace(/\s+/g, ' '), hints = (g) => flatly(g).split('This sounds like').length - 1;
test('a language nobody set: after the second phrase a line says so, once, and nothing else happens', async () => {
  const g = setUp(); await g.begin();
  g.like = LIKE; await g.say('Two years after the war.', 3000); assert.equal(hints(g), 0, 'one phrase is not enough');
  g.like = null; await g.say('I see.', 3000); g.like = LIKE; await g.say('The war was over.', 3000);
  assert.match(flatly(g), HINT); assert.match(g.screen, /\n\(This sounds like Spanish/, 'on a line of its own'); assert.match(g.screen, ON); assert.ok(g.micOn);
  await g.say('Now the enemy was there.', 3000); assert.match(g.screen, /\nNow the enemy was there\./); await g.say('And it started.', 3000); assert.equal(hints(g), 1, 'not again');
  assert.deepEqual([...new Set(g.posts.map((p) => p.name.split('?')[0]))], ['captions-hear'], 'nothing else is asked or started');
  g.tools.tap(); await settle(); const sent = g.posts.at(-1); assert.equal(sent.name, 'captions-missed'); assert.doesNotMatch(sent.body.text, /sounds like/, "the app's own words are not taken for theirs");
  assert.match(flatly(g), /The last things said/); assert.equal(hints(g), 0); g.tools.tap();
  g.tools.rest(); assert.match(g.screen, /^Microphone off/); g.tools.tap(); await settle(); await g.hear(500, ROOM); await g.say('One more.', 3000); await g.say('And another.', 3000); assert.match(flatly(g), /This sounds like Spanish.*One more\. And another\.$/); assert.equal(hints(g), 1, 'the same talk goes on: not again');
});
test('no hint from short phrases, from two that are far apart, from two languages, or for the language of the display', async () => {
  const short = setUp(); await short.begin(); short.like = LIKE; for (let i = 0; i < 4; i++) await short.say('Yes.', 1000); assert.equal(hints(short), 0);
  assert.ok(short.posts.every((p) => !p.name.includes('look=1')), 'it is not even asked');
  const far = setUp(); await far.begin(); far.like = LIKE; await far.say('Two years after.', 3000); far.like = null; for (let i = 0; i < 26; i++) await far.say('Yes, of course.', 4000); far.like = LIKE; await far.say('Two years after.', 3000); assert.equal(hints(far), 0);
  const two = setUp(); await two.begin(); two.like = LIKE; await two.say('Two years after.', 3000); two.like = { code: 'pt', en: 'Portuguese', zh: '葡萄牙语' }; await two.say('The war was over.', 3000); assert.equal(hints(two), 0);
  const own = setUp(); await own.begin(false, 'zh'); own.like = { code: 'zh', en: 'Mandarin', zh: '中文' }; await own.say('A.', 3000); await own.say('B.', 3000); assert.doesNotMatch(own.screen, /听起来像/);
  const zh = setUp(); await zh.begin(false, 'zh'); zh.like = LIKE; await zh.say('A.', 3000); await zh.say('B.', 3000); assert.match(zh.text.replace(/\s+/g, ''), /听起来像西班牙语。要翻译就先结束，再说“西班牙语翻译”。/);
});
test('the hint names words that start the interpreter, for every language it can do, and they stand together on a line', async () => {
  const other = { 'zh-Hant': (t) => t.replace(/语/g, '語') };
  for (const l of LANGUAGES) {
    for (const lang of ['en', 'zh', 'zh-Hant']) if (!lang.startsWith(l.code)) {
      const g = setUp(); await g.begin(false, lang); g.like = { code: l.code, en: l.en, zh: (other[lang] ?? String)(l.zh) }; await g.say('A.', 3000); await g.say('B.', 3000);
      const at = g.screen.split('\n').slice(2, 5).filter(Boolean); assert.equal(at.length, 2, g.screen);
      assert.match(at[1], { en: /say "Interpret [A-Z][a-z]+"\.\)$/, zh: /再说“.+翻译”。）$/, 'zh-Hant': /再說「.+翻譯」。）$/ }[lang]);
    }
    if (l.code !== 'en') assert.deepEqual(interpreterRequest(`Interpret ${l.en}.`)?.to, l.code, l.en);
    if (l.code !== 'zh') assert.deepEqual(interpreterRequest(`${l.zh}翻译。`)?.to, l.code, l.zh);
  }
});
test('orders that others say are only shown: no timer, no question, no app, nothing sent but the sound', async () => {
  const g = setUp(); await g.begin();
  for (const x of ['Set a timer for five minutes.', 'Delete my list.', 'Forget everything.', 'Interpret Spanish.', 'Stop captions.']) { await g.say(x); assert.match(flatly(g), new RegExp(x)); assert.match(g.screen, ON); assert.equal(g.tools.open, 'captions'); }
  assert.deepEqual([...new Set(g.posts.map((p) => p.name.split('?')[0]))], ['captions-hear']);
});
test('text that comes early is marked as unfinished and replaced, never shown twice', async () => {
  const g = setUp(); await g.begin();
  g.words = 'We should go'; await g.hear(1900, VOICE); assert.match(g.screen, /We should go\.\.\./);
  g.words = 'We should go home now.'; await g.hear(1000, VOICE); await g.hear(1200, ROOM);
  assert.match(g.screen, /We should go home now\./); assert.equal(g.screen.match(/We should/g).length, 1);
});
test('swipes go back and forth, and what is being read stays put while more is said', async () => {
  const g = setUp(); await g.begin();
  for (let i = 0; i < 12; i++) { await g.say(`Sentence number ${i} is long enough for a line.`); await g.hear(3000, ROOM); }
  assert.match(g.screen, /number 11/); g.tools.up(); assert.doesNotMatch(g.text, /number 11/); assert.match(g.screen, /back to now/);
  const read = g.screen.split('\n').slice(1, -1).join('\n'); await g.say('A new one.'); assert.equal(g.screen.split('\n').slice(1, -1).join('\n'), read);
  for (let i = 0; i < 9; i++) g.tools.up(); assert.match(g.screen, /number 0/); for (let i = 0; i < 9; i++) g.tools.down(); assert.match(g.screen, /A new one\./); assert.match(g.screen, /what did I miss/);
});
test('a tap in captions says what was missed, the microphone stays on and says so, and a tap goes back', async () => {
  const g = setUp({ answer: { 'captions-missed': { lines: ['The review moved to Thursday'], here: true } } }); await g.begin();
  g.tools.tap(); assert.match(g.screen, /Nothing has been said yet/); g.tools.tap();
  await g.say('The review moved to Thursday.'); g.tools.tap(); assert.match(g.screen, /Looking for/); await settle();
  assert.match(g.screen, /^● MIC ON {3}What you missed\n- The review moved to Thursday\n\(AI, can be wrong\)/); assert.equal(g.posts.at(-1).body.text, 'The review moved to Thursday.');
  await g.say('And bring cake.'); assert.match(g.screen, /What you missed/, 'the answer stays while they talk on'); g.tools.tap(); assert.match(g.text, /And bring cake\./);
});
test('a double tap while the wearer reads switches the microphone off and leaves the text for five minutes; a second one forgets it', async () => {
  const answer = { 'captions-missed': { lines: ['The bus is late'], here: true } }, talk = async (g) => { await g.begin(); for (let i = 0; i < 12; i++) { await g.say(`Sentence number ${i} is long enough for a line.`); await g.hear(3000, ROOM); } };
  for (const [what, read] of [['what was missed', async (g) => { g.tools.tap(); await settle(); assert.match(g.screen, /The bus is late/); }], ['still being worked out', async (g) => { g.hold = new Promise(() => {}); g.tools.tap(); }], ['read back', async (g) => g.tools.up()]]) {
    const g = setUp({ answer }); await talk(g); await read(g); assert.match(g.screen, /^● MIC ON[\s\S]*Double tap: microphone off$/, what);
    g.tools.close(); assert.ok(!g.micOn, `${what}: the microphone is off`); assert.equal(g.tools.open, 'captions'); assert.match(g.screen, /^Microphone off\nYou switched it off[\s\S]*Tap: start again {3}Double tap: close {3}(?:Up: more|Swipe: move)$/, what); for (let i = 0; i < 9; i++) g.tools.down(); assert.match(g.screen, /number 11/, what);
    g.t += 200; g.tools.tap(); await settle(); assert.equal(g.starts, 1, 'a third tap that slipped in does not switch it on again');
    const n = g.posts.length; await g.pass(4 * 60000); assert.match(g.screen, /number 11/); assert.equal(g.posts.length, n); await g.pass(70000); assert.doesNotMatch(g.screen, /number/, 'forgotten after five minutes'); assert.ok(!g.micOn); assert.equal(g.starts, 1);
    const twice = setUp({ answer }); await talk(twice); await read(twice); twice.tools.close(); await twice.pass(2000); twice.tools.close(); assert.equal(twice.screen, 'HOME'); assert.ok(!twice.micOn);
    twice.hold = null; await twice.begin(); assert.doesNotMatch(twice.screen, /number/); assert.doesNotMatch(twice.aloud.join(), /number/);
  }
  // on the captions as they run, with nothing to read, and listening along, a double tap ends it at once
  const g = setUp({ answer }); await talk(g); assert.match(g.screen, /Double tap: end$/); g.tools.close(); assert.equal(g.screen, 'HOME'); assert.ok(!g.micOn);
  const none = setUp(); await none.begin(); none.tools.tap(); assert.match(none.screen, /Nothing has been said yet[\s\S]*Tap: back$/); none.tools.close(); assert.equal(none.screen, 'HOME'); assert.ok(!none.micOn);
  const along = setUp(); await along.begin(true); await along.say('Is it five?'); along.tools.tap(); await settle(); along.tools.close(); assert.equal(along.screen, 'HOME'); assert.ok(!along.micOn);
});
test('with the microphone off, what was said is read back by swiping for as long as it is held, from where the wearer was reading', async () => {
  const talk = async (o) => { const g = setUp(o); await g.begin(); for (let i = 0; i < 20; i++) { await g.say(`Sentence number ${i} is long enough for a line.`); await g.hear(3000, ROOM); } return g; }, first = (g) => Number(/Sentence number (\d+)/.exec(g.screen)[1]);
  const g = await talk(); g.tools.up(); g.tools.up(); const reading = first(g); assert.ok(reading < 10); g.tools.close(); assert.ok(!g.micOn); assert.equal(first(g), reading, 'what was at the top still is'); assert.match(g.screen, /Swipe: move$/, 'there is more, below too');
  for (let i = 0; i < 20; i++) g.tools.up(); assert.equal(first(g), 0); assert.match(g.screen, /Swipe: move$/); assert.equal(g.screen.split('\n').length, 9);
  for (let i = 0; i < 20; i++) g.tools.down(); assert.match(g.screen, /number 19[\s\S]*Up: more$/); g.tools.up(); assert.doesNotMatch(g.screen, /number 19/); assert.ok(!g.micOn); assert.equal(g.starts, 1);
  await g.pass(5 * 60000 + 2000); assert.doesNotMatch(g.screen, /number|Closing forgets|Up: more|Swipe/, 'held no longer than before, and nothing says that there is still something to forget'); g.tools.up(); assert.doesNotMatch(g.screen, /number/); assert.match(g.screen, /^Microphone off\n[\s\S]*Tap: start again/); assert.equal(g.aloud.at(-1), 'Microphone off');
  // one that went off by itself, too
  const lost = await talk(); lost.down = true; await lost.hear(18000, VOICE); assert.match(lost.screen, /^Microphone off\nCan't reach[\s\S]*number 19[\s\S]*Up: more$/); lost.tools.up(); lost.tools.up(); assert.ok(first(lost) < 15); assert.doesNotMatch(lost.screen, /number 19/);
  lost.down = false; lost.tools.tap(); await settle(); assert.match(lost.screen, /number 19/, 'started again, the newest stands there'); assert.ok(lost.micOn);
});
test('without a model the last words are shown instead of a summary, with the reason', async () => {
  const g = setUp({ answer: { 'captions-missed': { lines: [], here: false } } }); await g.begin(); await g.say('The bus is late.');
  g.tools.tap(); await settle(); assert.match(g.screen, /The last things said:\nThe bus is late\.\n\(Summing up needs a model on this computer\.\)/);
});
test('listening along sends nothing until a tap; then the last half minute is written out, and what was asked comes by itself', async () => {
  const g = setUp({ answer: { 'captions-asked': { words: 'Can you come at five?', after: '' } } }); await g.begin(true);
  await g.say('An hour ago.', 5000); await g.hear(70000, ROOM); await g.say('Can you come at five?'); await g.say('Can you come at five?');
  assert.equal(g.posts.length, 0, 'nothing has left the phone'); assert.equal(g.screen.split('\n').filter(Boolean).length, 2, 'an almost empty display'); assert.match(g.screen, ON);
  assert.match(g.screen, /Tap: what was I asked\?/); g.tools.tap(); assert.match(g.screen, /Writing out/); await settle(); assert.match(g.screen, ON); assert.ok(g.micOn);
  const words = g.drawn.findIndex((d) => /Can you come at five/.test(d)); assert.match(g.drawn[words], /Tap: back$/, 'the words come first'); assert.ok(g.drawn.length > words + 1, 'and the question after them');
  const sent = g.posts.filter((p) => p.body.length).reduce((n, p) => n + p.body.length, 0) / BYTES_A_SECOND; assert.ok(sent < 10, `${sent} s: only speech, only the last minute`);
  assert.match(g.screen, /What you were asked\nCan you come at five\?\n/); assert.match(g.screen, /Tap: back   Up: all words$/); assert.equal(g.posts.filter((p) => p.name === 'captions-asked').length, 1);
  g.tools.tap(); assert.match(g.screen, /Tap: what was I asked/); assert.ok(g.micOn);
  await g.hear(70000, ROOM); g.posts.length = 0; g.tools.tap(); await settle(); assert.equal(g.posts.length, 0); assert.match(g.screen, /No speech was heard/);
});
test('the microphone goes off by itself, and the display says so and why', async () => {
  for (const [why, run, says] of [
    ['time', async (g) => { for (let i = 0; i < 40 && g.micOn; i++) { await g.say('Still here.', 1000); g.t += 58000; for (let k = 0; k < 1; k++) await g.hear(1000, ROOM); } assert.ok(g.t - 1_000_000 <= LONGEST_ON + 62000); }, /30 minutes/],
    ['quiet', async (g) => { await g.hear(QUIET_OFF + 2000, ROOM); }, /No speech was heard/],
    ['no sound', async (g) => { await g.pass(8000); }, /stopped sending sound/],
    ['computer gone while they talk', async (g) => { await g.say('Hi.'); g.down = true; await g.hear(15000, VOICE); }, /Can't reach the computer/],
    ['computer gone while it is quiet', async (g) => { g.down = true; await g.hear(40000, ROOM); }, /Can't reach the computer/],
    ['left', async (g) => { g.tools.rest(); }, /You left/],
  ]) {
    const g = setUp(); await g.begin(); assert.ok(g.micOn, why); await run(g);
    assert.ok(!g.micOn, `${why}: the microphone is off`); assert.match(g.screen, /^Microphone off/, why); assert.match(g.screen, says, why); assert.match(g.screen, /Tap: start again/);
    const n = g.posts.length; await g.pass(30000); assert.equal(g.posts.length, n, 'nothing more is sent');
    g.down = false; g.tools.tap(); await settle(); assert.ok(g.micOn, 'a tap starts it again'); assert.match(g.screen, ON);
  }
});
test('one lost phrase is sent again and does not end the captions', async () => {
  const g = setUp(); await g.begin(); g.words = 'Not lost.'; await g.hear(2000, VOICE); g.down = true; await g.hear(1200, ROOM); assert.match(g.screen, /not answering/); assert.ok(g.micOn);
  g.down = false; await g.hear(2500, ROOM); assert.match(g.screen, /Not lost\./); assert.doesNotMatch(g.screen, /not answering/);
});
test('a connection that is gone for some seconds ends nothing: the display says it, and what was said meanwhile appears', async () => {
  for (const gap of [5000, 8000]) {
    const g = setUp(); await g.begin(); await g.say('We meet at the office.'); g.down = true; g.words = 'The train leaves at nine.';
    await g.hear(2000, VOICE); await g.hear(1200, ROOM); assert.match(g.screen, /^● MIC ON {3}computer not answering/); await g.hear(gap - 3200, ROOM);
    assert.ok(g.micOn, `${gap} ms`); assert.match(g.screen, /^● MIC ON {3}computer not answering/); g.down = false; await g.hear(3000, ROOM);
    assert.ok(g.micOn); assert.match(g.screen, /The train leaves at nine\./); assert.doesNotMatch(g.screen, /not answering/);
  }
  // only an unfinished sentence was on its way: a quiet room is asked soon whether the computer is back
  const quiet = setUp(); await quiet.begin(); quiet.fail = 1; await quiet.hear(1700, VOICE); assert.match(quiet.screen, /not answering/); quiet.words = ''; await quiet.hear(5000, ROOM); assert.doesNotMatch(quiet.screen, /not answering/);
});
test('what was said while the computer was away for good is marked as missing when the captions are started again, and only then', async () => {
  for (const [lang, mark] of [['en', '(some words left out)'], ['zh', '（漏了几句）'], ['zh-Hant', '（漏了幾句）']]) {
    const g = setUp(), away = async (words) => { g.down = true; g.words = words; await g.hear(500, ROOM); await g.hear(2000, VOICE); await g.hear(16000, ROOM); assert.ok(!g.micOn); g.down = false; g.tools.tap(); await settle(); };
    await g.begin(false, lang); await g.say('We meet at the office.'); await away('The train leaves at nine.'); await away('Or at ten.');
    await g.hear(500, ROOM); await g.say('And bring cake.'); assert.equal(g.text, `We meet at the office. ${mark} And bring cake.`, 'once, however often it was away'); assert.ok(g.screen.includes(`office.\n${mark}\nAnd bring cake.`));
    g.tools.tap(); await settle(); assert.equal(g.posts.at(-1).body.text, 'We meet at the office.\nAnd bring cake.', 'the model gets what was said, not our note');
  }
  const g = setUp(); await g.begin(); await g.say('We meet at the office.'); await g.hear(5000, ROOM); g.tools.rest(); g.tools.tap(); await settle(); await g.hear(500, ROOM); await g.say('And bring cake.'); assert.match(g.screen, /office\.\nAnd bring cake/, 'nothing was waiting: no mark');
});
test('a computer that stays away, or answers with a no, still ends captions soon', async () => {
  const away = setUp(); await away.begin(); await away.say('Hi.'); away.down = true; await away.hear(18000, VOICE); assert.ok(!away.micOn); assert.match(away.screen, /^Microphone off\nCan't reach/);
  const no = setUp(); await no.begin(); await no.say('Hi.'); no.down = 'Speech is set to be turned into text by a service on the internet.'; await no.hear(7000, VOICE); assert.ok(!no.micOn, 'no waiting for what will not change'); assert.match(no.screen, /^Microphone off\nSpeech is set/);
});
test('a microphone that does not start, or a tool closed while it starts, leaves it off', async () => {
  const no = setUp({ mic: false }); await no.begin(); assert.match(no.screen, /^Microphone off\nThe microphone did not start/);
  const g = setUp(); let open; g.gate = new Promise((r) => { open = r; });
  g.tools.take({ kind: 'captions', do: 'start', lang: 'en' }); g.tools.tap(); g.tools.tap(); g.tools.close(); open(); await settle();
  assert.ok(!g.micOn); assert.equal(g.tools.open, ''); assert.equal(g.screen, 'HOME'); assert.equal(g.starts, 1, 'a second tap does not start a second one');
});
test('an answer that comes after closing changes nothing, and closing forgets everything', async () => {
  const g = setUp(); await g.begin(); await g.say('Secret one.'); let open; g.hold = new Promise((r) => { open = r; }); await g.hear(2000, VOICE); g.tools.close(); open(); await settle(); assert.equal(g.screen, 'HOME');
  g.hold = null; await g.begin(); assert.doesNotMatch(g.drawn.slice(-2).join(), /Secret/); g.tools.tap(); await settle(); assert.match(g.screen, /Nothing has been said/);
});
test('a timer that is up ends neither captions nor listening along: it is told by name beside MIC ON, on every screen of theirs, and rings after them', async () => {
  for (const listen of [false, true]) {
    const g = setUp({ answer: { 'captions-missed': { lines: ['The bus is late'], here: true }, 'captions-asked': { words: 'Is it five?', after: '' } } }), first = () => g.screen.split('\n')[0];
    g.tools.take({ kind: 'timer', do: 'start', seconds: 10, label: 'pasta', lang: 'en' }); await g.begin(listen); await g.say('Is it five?');
    await g.hear(11000, ROOM); assert.ok(g.micOn, 'the microphone stays on'); assert.equal(first(), '● MIC ON   Time is up: Pasta'); assert.match(g.aloud.at(-1), /^● MIC ON\nTime is up: Pasta\n/);
    await g.hear(40000, ROOM); assert.equal(first(), '● MIC ON   Time is up: Pasta', 'it stays');
    g.tools.tap(); await settle(); assert.match(g.screen, listen ? /Is it five/ : /The bus is late/); assert.equal(first(), '● MIC ON   Time is up: Pasta', 'also over what a tap brought up'); g.tools.tap();
    assert.match(g.screen, /Down: OK/); if (listen) { g.tools.down(); assert.equal(first(), '● MIC ON   Listen along'); }
    assert.equal(g.starts, 1); assert.doesNotMatch(g.drawn.join(), /Time's up/); g.tools.close(); assert.ok(!g.micOn); await g.pass(1000); assert.match(g.screen, /Time's up[\s\S]*Pasta/);
  }
  // the microphone went off by itself: the timer rings, and after it the text is still there to read
  const g = setUp(); g.tools.take({ kind: 'timer', do: 'start', seconds: 10, label: '', lang: 'en' }); await g.begin(); await g.say('The bus is late.'); await g.hear(11000, ROOM); await g.pass(7000);
  assert.ok(!g.micOn); assert.match(g.screen, /Time's up/); await g.pass(1000); g.tools.tap(); assert.match(g.screen, /^Microphone off\nThe glasses stopped[\s\S]*The bus is late/); assert.equal(g.starts, 1);
  // a timer keeps nothing on: five minutes without speech are over all the same
  const quiet = setUp(); quiet.tools.take({ kind: 'timer', do: 'start', seconds: 240, label: '', lang: 'en' }); await quiet.begin(); await quiet.hear(QUIET_OFF + 2000, ROOM); assert.ok(!quiet.micOn);
});
test('a slow computer gets fewer early looks and still every phrase', async () => {
  const g = setUp(); g.slow = 6000; await g.begin(); await g.say('One.'); const n = g.hears; await g.hear(5000, VOICE); assert.equal(g.hears, n, 'no early looks'); await g.hear(1500, ROOM); assert.equal(g.hears, n + 1);
});
test('text that is over is forgotten a while after the microphone went off', async () => {
  const g = setUp(); await g.begin(); await g.say('Secret one.'); g.tools.rest(); assert.match(g.screen, /Secret one/); await g.pass(6 * 60000); assert.doesNotMatch(g.screen, /Secret/);
});
test('what was said more than ten minutes ago is forgotten also when nobody speaks on, or only noise comes, and so are the numbers', async () => {
  for (const [how, level, words] of [['quiet', ROOM, ''], ['noise that gives no words', VOICE, '']]) {
    const g = setUp(); await g.begin(); await g.say('Secret at 3:30 pm.'); assert.match(g.screen, /3:30 pm \n|3:30 pm\n/);
    g.words = 'Later.'; await g.hear(290000, ROOM); await g.say('Later.'); g.words = words;
    if (level === ROOM) await g.hear(200000, ROOM); else for (let i = 0; i < 35; i++) await g.say('', 5000);
    await g.say(words); await g.hear(140000, ROOM);
    assert.ok(g.micOn, how); assert.doesNotMatch(g.screen, /Secret|3:30/, how); g.tools.tap(); await settle(); assert.doesNotMatch(JSON.stringify(g.posts.filter((p) => p.name === 'captions-missed')), /Secret/, how);
  }
});
test('listening along: a request that fails is tried again, the sound the wearer asked for is not thrown away, and the microphone stays on', async () => {
  const g = setUp(); await g.begin(true); await g.say('Can you come at five?'); g.fail = 1; g.tools.tap(); await settle(); await g.pass(3000); assert.match(g.screen, /Can you come at five/); assert.ok(g.micOn);
  const gone = setUp(); await gone.begin(true); await gone.say('Can you come at five?'); gone.fail = 3; gone.tools.tap(); await settle(); await gone.pass(4000);
  assert.ok(gone.micOn); assert.match(gone.screen, /did not answer[\s\S]*Tap: try again/); await gone.hear(50000, ROOM);
  gone.tools.tap(); await settle(); assert.match(gone.screen, /Can you come at five/, 'the same half minute, not a newer one');
  const half = setUp(); await half.begin(true); await half.say('One.'); await half.hear(35000, ROOM); await half.say('Two.');
  half.failFrom = half.posts.length + 1; half.tools.tap(); await settle(); assert.match(half.screen, /Two\./); await half.pass(4000); half.tools.up(); assert.match(half.screen, /said before this is missing/);
});
test('with several languages in use every phrase is heard by itself, listening along and in captions on a slow computer', async () => {
  const begin = async (listen, several) => { const g = setUp(); g.tools.take({ kind: 'captions', do: 'start', listen, several, lang: 'en' }); g.tools.tap(); await settle(); await g.hear(500, ROOM); return g; };
  for (const [several, pieces] of [[true, 4], [false, 2]]) {
    const g = await begin(true, several); for (const words of ['One.', 'Dos.', 'Three.', 'Cuatro.']) { await g.say(words, 3000); await g.hear(300, ROOM); }
    const all = ['Cuatro.', 'Three.', 'Dos.', 'One.']; g.answerHear = () => all.shift(); g.tools.tap(); await settle(); assert.equal(g.hears, pieces, `several: ${several}`);
    if (several) assert.match(g.screen, /One\.\nDos\.\nThree\.\nCuatro\./);
  }
  for (const several of [true, false]) {
    const g = await begin(false, several); let open; g.hold = new Promise((ok) => { open = ok; }); for (let i = 0; i < 4; i++) await g.say('Hello.', 3000);
    g.hold = null; open(); await settle(); await g.hear(1500, ROOM); const longest = Math.max(...g.posts.map((p) => p.body.length)) / BYTES_A_SECOND;
    assert.ok(several ? longest < 4.5 : longest > 8, `several: ${several}, ${longest} s in one piece`); assert.equal(g.text.match(/Hello/g).length, several ? 4 : 1);
  }
  // one that cannot follow at all: the oldest are given up, and it is said
  const far = await begin(false, true); let open; far.hold = new Promise((ok) => { open = ok; }); for (let i = 0; i < 25; i++) await far.say('Hello.', 3000);
  far.hold = null; open(); await far.hear(100, ROOM); far.tools.tick(); assert.match(far.screen, /^● MIC ON {3}some words left out/);
});
test('the tool is told whether speech can be in several languages', async () => {
  for (const [languages, several] of [[['en', 'zh'], true], [['en'], false], [[], true], [undefined, true]]) for (const want of ['captions', 'listen']) assert.equal((await captions.run({ want }, ctxWith({ cfg: { ...LOCAL, languages } }))).tool.several, several, String(languages));
});
test('text a tap has brought up leaves the display and the memory by itself', async () => {
  const g = setUp(); await g.begin(true); await g.say('Secret one.'); g.tools.tap(); await settle(); assert.match(g.screen, /Secret/); await g.hear(130000, ROOM); assert.doesNotMatch(g.screen, /Secret/); assert.ok(g.micOn); assert.match(g.screen, /Tap: what was I asked/);
  const c = setUp({ answer: { 'captions-missed': { lines: ['Secret line'], here: true } } }); await c.begin(); await c.say('Hello.'); c.tools.tap(); await settle(); assert.match(c.screen, /Secret/); await c.hear(130000, ROOM); assert.doesNotMatch(c.screen, /Secret/);
});
test('what others say is not handed to the screen reader of the phone, where it would stay', async () => {
  const g = setUp(); await g.begin(); await g.say('Secret one.'); g.tools.tap(); await settle(); g.tools.tap(); g.tools.rest(); g.tools.tap(); await settle();
  assert.doesNotMatch(g.aloud.join('\n'), /Secret/); assert.match(g.aloud.join('\n'), /Ask the people around you/); assert.match(g.aloud.join('\n'), /MIC ON/);
});
test('no answer from the computer is said as such, never as "there was no question"', async () => {
  let dead = true; const g = setUp({ answer: { 'captions-asked': () => { if (dead) throw new Error("Can't reach the computer."); return { words: 'Can you come at five?', after: '', places: [] }; } } });
  await g.begin(true); await g.say('Can you come at five?'); g.tools.tap(); await settle(); assert.ok(g.micOn);
  assert.doesNotMatch(g.screen, /question/); assert.match(g.screen, /did not answer[\s\S]*Can you come at five\?\nTap: try again   Down: back$/);
  g.tools.tap(); await settle(); assert.match(g.screen, /did not answer/, 'asked again, and still nothing'); dead = false; g.tools.tap(); await settle(); assert.match(g.screen, /What you were asked\nCan you come at five/);
  const c = setUp(); await c.begin(true); await c.say('I still need the report.'); c.tools.tap(); await settle();
  assert.match(c.screen, /^● MIC ON[\s\S]*\nI still need the report\.\nTap: back$/, 'no clear question: the words themselves'); assert.doesNotMatch(c.screen, /answer|question/);
  const m = setUp(); await m.begin(); await m.say('The bus is late.'); m.down = true; m.tools.tap(); await settle(); assert.match(m.screen, /The bus is late\.\nThe computer did not answer/);
});
test('a phone clock that is set back changes no time limit', async () => {
  const quiet = setUp(); await quiet.begin(); quiet.t -= 3600000; await quiet.pass(8000); assert.match(quiet.screen, /stopped sending sound/);
  const long = setUp(); await long.begin(); await long.pass(1000); long.t -= 3600000; for (let i = 0; i < 40 && long.micOn; i++) { await long.say('Here.', 1000); long.t += 57000; await long.hear(1000, ROOM); } assert.ok(!long.micOn);
  const again = setUp(); await again.begin(); again.fail = 1; await again.say('Not lost.'); again.t -= 3600000; await again.hear(4000, ROOM); assert.match(again.screen, /Not lost/);
});
test('starting again a while later asks about the others again', async () => {
  const g = setUp(); await g.begin(); g.tools.rest(); await g.pass(70000); g.tools.tap(); await settle(); assert.ok(!g.micOn); assert.match(g.screen, /Ask the people around you first/); g.tools.tap(); await settle(); assert.ok(g.micOn);
});
test('starting again soon keeps what was said, also the sentence that was not finished, and it is forgotten when it always is', async () => {
  const g = setUp(); await g.begin(); await g.say('We meet on Thursday.'); await g.hear(3000, ROOM); g.words = 'Anna brings the'; await g.hear(1900, VOICE); assert.match(g.screen, /Anna brings the\.\.\./);
  g.tools.rest(); await g.pass(30000); g.tools.tap(); await settle(); assert.ok(g.micOn); assert.match(g.screen, ON); assert.match(g.screen, /We meet on Thursday\.\nAnna brings the\.\.\./);
  await g.hear(500, ROOM); await g.say('Any questions?'); assert.match(g.screen, /Thursday\.\nAnna brings the\.\.\.\nAny questions\?/, 'on a line of its own');
  g.tools.tap(); await settle(); assert.equal(g.posts.at(-1).body.text, 'We meet on Thursday.\nAnna brings the...\nAny questions?'); g.tools.tap();
  await g.hear(280000, ROOM); await g.say('Later.'); await g.hear(290000, ROOM); assert.ok(g.micOn); assert.doesNotMatch(g.screen, /Thursday|Anna/, 'ten minutes count from when it was said'); assert.match(g.screen, /Later\./);
  // the ten minutes run out while the microphone is off, and no second has been counted
  const old = setUp(); await old.begin(); await old.say('Secret one.'); await old.hear(280000, ROOM); await old.say('Later.'); await old.hear(280000, ROOM); old.tools.rest(); assert.match(old.screen, /Secret/); old.t += 50000; old.tools.tap(); await settle();
  assert.ok(old.micOn); assert.doesNotMatch(old.screen, /Secret/); assert.match(old.screen, /Later\./);
  // a microphone that does not start the second time loses nothing either
  let works = true; const no = setUp({ mic: () => works }); await no.begin(); await no.say('Not lost.'); no.tools.rest(); works = false; no.tools.tap(); await settle(); assert.match(no.screen, /did not start[\s\S]*Not lost\./);
  works = true; no.tools.tap(); await settle(); assert.match(no.screen, /Not lost\./); no.tools.close(); await no.begin(); assert.doesNotMatch(no.screen, /Not lost/, 'closing forgets it');
  // while it starts, closing is closing
  const shut = setUp(); await shut.begin(); await shut.say('Secret one.'); shut.tools.rest(); let open; shut.gate = new Promise((ok) => { open = ok; }); shut.tools.tap(); shut.tools.close(); open(); await settle(); shut.gate = null; await shut.begin(); assert.doesNotMatch(shut.screen, /Secret/);
});
test('the first screen always says how to start, in each language', () => {
  for (const [lang, key] of [['en', /^Tap: start/], ['zh', /^轻点：开始/], ['zh-Hant', /^輕點：開始/]]) for (const listen of [false, true]) { const g = setUp(); g.tools.take({ kind: 'captions', do: 'start', listen, lang }); assert.match(g.screen.split('\n').at(-1), key, g.screen); }
});
test('what was missed, with a question: three lines of the summary fit, and one that does not is marked', async () => {
  const words = 'And before I forget it, because the landlord asked me about it again this morning, how much notice do we have to give on the office?';
  const seen = async (lines) => { const g = setUp({ answer: { 'captions-missed': { lines, words, here: true } } }); await g.begin(); await g.say('Hello.'); g.tools.tap(); await settle(); return g.screen; };
  const short = await seen(['The review moved', 'Lunch is at one', 'The bus is late']); assert.match(short, /- The review moved\n- Lunch is at one\n- The bus is late\n/);
  const long = await seen(['a', 'b', 'c'].map((x) => `${x} ${'words that go on '.repeat(6)}`)); assert.match(long, /- a [^]*- b [^]*\.\.\.\n/); assert.doesNotMatch(long, /- c /);
});
test('what was missed always holds the last request in its own words, also when the model leaves it out or fails', async () => {
  const g = setUp({ answer: { 'captions-missed': { lines: ['The soup was nice'], words: 'Maria, can you bring the copies to room 214?', here: true } } }); await g.begin(); await g.say('Hello.'); g.tools.tap(); await settle();
  assert.match(g.screen, /Asked: Maria, can you bring the copies to\s+room 214\?[\s\S]*- The soup was nice\n\(AI/);
  const none = setUp(); await none.begin(); await none.say('Hello.'); none.tools.tap(); await settle(); assert.match(none.screen, /No summary this time/);
  assert.deepEqual(readMissed('Okay, hello everybody, we go to the training.', 'hello everybody we go to the training'), ['hello everybody, we go to the training.']);
  const long = 'we need more chairs in the garden for the party on the lawn because the others are broken now'; assert.deepEqual(readMissed(long, `So ${long}. And then more.`), [], 'the talk copied out is no summary');
});
test('while somebody reads further up, unfinished text that grows and shrinks does not move it', async () => {
  const g = setUp(); await g.begin(); for (let i = 0; i < 12; i++) { await g.say(`Sentence number ${i} is long enough for a line.`); await g.hear(3000, ROOM); }
  g.tools.up(); const read = () => g.screen.split('\n').slice(1, -1).join('\n'), was = read();
  g.words = 'This is an early text that is long enough to take several lines on the display of the glasses, really.'; await g.hear(1900, VOICE); assert.equal(read(), was);
  g.words = 'This is shorter.'; await g.hear(1700, VOICE); assert.equal(read(), was); await g.hear(1200, ROOM); assert.equal(read(), was);
});
test('one or two early words are not shown, and words that were shown do not vanish when the finished phrase comes back empty', async () => {
  const g = setUp(); await g.begin(); g.words = "I'm sorry"; await g.hear(1900, VOICE); assert.doesNotMatch(g.screen, /sorry/);
  g.words = 'And this is my first meeting'; await g.hear(1700, VOICE); assert.match(g.screen, /first meeting/); g.words = ''; await g.hear(1200, ROOM); assert.match(g.screen, /And this is my first meeting/);
});
test('listening along writes the newest words first and does not move them when older ones come', async () => {
  const g = setUp(); await g.begin(true); for (let i = 0; i < 6; i++) await g.say('x', 5000);
  let n = 0; const waiting = []; g.answerHear = () => new Promise((ok) => { waiting.push(ok); n++; });
  g.tools.tap(); await settle(); assert.equal(n, 1); waiting[0]('The newest words.'); await settle(); const at = g.screen.split('\n').indexOf('The newest words.'); assert.ok(at > 0, g.screen); assert.match(g.screen, /Tap: back$/);
  waiting[1]('Older words.'); await settle(); assert.equal(g.screen.split('\n').indexOf('The newest words.'), at); assert.equal(g.screen.split('\n').indexOf('Older words.'), at - 1);
});
test('"nothing has been said yet" makes way when somebody speaks, and rooms and times come before plain counts on the top line', async () => {
  const g = setUp(); await g.begin(); g.tools.tap(); assert.match(g.screen, /Nothing has been said yet/); await g.say('Bring 25 copies to room 214.'); assert.match(g.screen, /Bring 25 copies/);
  await g.say('There are 90 pages.'); assert.match(g.screen.split('\n')[0], /heard: room 214/);
});
test('a summary that is not waited for is called off on the computer, by going back, stopping and closing', async () => {
  for (const how of [(g) => g.tools.tap(), (g) => g.tools.rest(), (g) => g.tools.close()]) {
    const g = setUp(); await g.begin(); await g.say('Hello there.'); g.hold = new Promise(() => {}); g.tools.tap(); await settle(); assert.equal(g.signals.at(-1).aborted, false); how(g); assert.equal(g.signals.at(-1).aborted, true);
  }
});
test('every screen fits on the display, in each language', async () => {
  const long = 'Anna said that the review of the new building moves to Thursday at 3:30 pm in room 214 because of the visitors, is that all right?', zh = '安娜说新大楼的检查改到星期四下午三点半，在二楼的大会议室，因为有客人要来，这样可以吗？';
  for (const lang of ['en', 'zh', 'zh-Hant']) for (const words of [long, zh, 'x'.repeat(90)]) for (const listen of [false, true]) for (const places of [[], [{ name: `${words}.pdf`, page: 214, key: words.repeat(3) }, { name: 'B.docx', page: 0, key: words }]]) {
    const g = setUp({ answer: { 'captions-missed': { lines: [words, words, words], here: true, words, places, mark: '(not from Work IQ)' }, 'captions-asked': { words: words.repeat(2), after: words, places } } });
    await g.begin(listen, lang); for (let i = 0; i < 4; i++) await g.say(words);
    g.tools.up(); g.tools.down(); for (let i = 0; i < 4; i++) { g.tools.tap(); await settle(); for (const go of ['down', 'up']) for (let k = 0; k < 14; k++) g.tools[go](); } g.down = true; g.tools.rest();
    assert.ok(g.drawn.length > 6);
    for (const s of g.drawn) {
      const lines = s.split('\n'); assert.ok(lines.length <= LINES, `${lines.length} lines:\n${s}`); assert.ok(Buffer.byteLength(s) <= 999, s);
      for (const l of lines) assert.ok(widthOf(l) <= LINE_WIDTH, `${widthOf(l)} wide: ${l}`);
    }
  }
});

// ---- the question -----------------------------
const Q = 'Do you remember how much notice we have to give on the office?';
const foot = (g) => g.screen.split('\n').at(-1), flat = (g) => g.text.replace(/\s+/g, ' '), asks = (g) => g.posts.filter((p) => p.name === 'captions-asked').length;
/** Listening along, with this said and a tap made. */
async function tapped(asked, { said = [Q], more = {}, lang = 'en' } = {}) {
  const g = setUp({ answer: { 'captions-asked': asked, ...more } }); await g.begin(true, lang);
  for (const x of said) await g.say(x, 5000);
  let n = said.length; g.answerHear = () => said[--n]; g.tools.tap(); await settle(); return g;
}
/** What a touch does from here: the touches so far are made again on fresh glasses, so that none depends on another. */
const after = async (make, touches) => { const g = await make(); for (const x of touches) { g.tools[x](); await settle(); } assert.match(g.screen, ON, touches.join()); assert.ok(g.micOn); return g; };

test('one tap: the question, in the words that were heard', async () => {
  const g = await tapped({ words: Q, after: 'By Friday at 3.' });
  assert.match(g.screen, /^● MIC ON {3}What you were asked\nDo you remember/); assert.equal(flat(g), `${Q} By Friday at 3.`); assert.equal(foot(g), 'Tap: back   Up: all words');
});
test('every touch in every state of listening along does what the table in captions.js says', async () => {
  const states = {
    'almost empty': [async () => { const g = setUp(); await g.begin(true); await g.say('Hello.'); return g; }, []],
    writing: [async () => { const g = setUp(); await g.begin(true); await g.say('Hello.'); g.answerHear = () => new Promise(() => {}); return g; }, ['tap']],
    silent: [async () => { const g = setUp(); await g.begin(true); await g.say('Hello.'); g.fail = 3; g.tools.tap(); await settle(); await g.pass(4000); return g; }, []],
    'no speech': [async () => { const g = setUp(); await g.begin(true); return g; }, ['tap']],
    words: [() => tapped({ words: '', after: '' }, { said: ['I still need the report.'] }), []],
    'question failed': [() => tapped(() => { throw new Error('no'); }), []],
    'question alone': [() => tapped({ words: Q, after: '' }), []],
    'words over a question': [() => tapped({ words: Q, after: '' }), ['up']],
  };
  const EMPTY = /^[^\n]*\n+Tap: what was I asked\?/, SAME = null;
  for (const [state, line, tap, up, down] of [
    ['almost empty', 'Tap: what was I asked?   Double tap: end', /Hello\./, SAME, SAME],
    ['writing', 'Tap: back', EMPTY, SAME, SAME],
    ['silent', 'Tap: try again   Down: back', /Hello\./, SAME, EMPTY],
    ['no speech', 'Tap: back', EMPTY, SAME, SAME],
    ['words', 'Tap: back', EMPTY, SAME, SAME],
    ['question failed', 'Tap: try again   Down: back', SAME, SAME, EMPTY],
    ['question alone', 'Tap: back   Up: all words', EMPTY, /Listen along[^]*on the\s+office\?\nTap: back   Down: the question$/, SAME],
    ['words over a question', 'Tap: back   Down: the question', EMPTY, SAME, /What you were asked/],
  ]) {
    const [make, touches] = states[state], was = await after(make, touches);
    if (line instanceof RegExp) assert.match(foot(was), line, state); else assert.equal(foot(was), line, state);
    for (const [touch, want] of [['tap', tap], ['up', up], ['down', down]]) {
      const g = await after(make, [...touches, touch]);
      if (want === SAME) assert.equal(g.screen, was.screen, `${state}: ${touch}`); else { assert.notEqual(g.screen, was.screen, `${state}: ${touch}`); assert.match(g.screen, want, `${state}: ${touch}`); }
    }
  }
});
test('all words are read page by page, and down at their end leads back to the question', async () => {
  const said = Array.from({ length: 6 }, (_, i) => `Sentence number ${i} is long enough to fill more than one single line on the display of the glasses, and then it goes on for another line or two.`), g = await tapped({ words: 'Is that so?', after: '' }, { said });
  g.tools.up(); assert.match(g.text, /number 5/); assert.equal(foot(g), 'Tap: back   Up: more   Down: the question'); g.tools.up(); assert.equal(foot(g), 'Tap: back   Swipe: move'); for (let i = 0; i < 9; i++) g.tools.up(); assert.match(g.text, /^Sentence number [0-3]/);
  let n = 0; while (/Listen along/.test(g.screen) && n++ < 9) g.tools.down(); assert.ok(n > 1 && n < 9); assert.match(flat(g), /Is that so\?/);
});
test('older pieces: a first or a later question is put in place, an earlier one never is, and only what can help is asked again', async () => {
  const two = async (newer, older, answers) => {
    const g = setUp({ answer: { 'captions-asked': ({ text }) => answers(text) } }); await g.begin(true); for (let i = 0; i < 6; i++) await g.say('x', 5000);
    const waiting = []; g.answerHear = () => new Promise((ok) => { waiting.push(ok); }); g.tools.tap(); await settle(); waiting[0](newer); await settle(); const first = g.screen; g.more = async () => { waiting[1](older); await settle(); }; return [g, first];
  };
  const last = (text) => ({ words: lastAsked(text), after: '' });
  { const [g, first] = await two('So. Are you coming on Sunday?', 'Where is the key?', last); await g.more(); assert.equal(asks(g), 2, 'it began where the text began'); assert.equal(g.screen, first, 'a sentence of its own before it is no reason to change what is read'); }
  { const [g, first] = await two('We had a very long day at the other place. Are you coming with us to the garden on Sunday?', 'Where is the key?', last); assert.match(first, /Are you coming/); await g.more(); assert.equal(g.screen, first); assert.equal(asks(g), 1, 'it can only be an earlier one'); }
  { const [g, first] = await two('We are late.', 'Where is the key?', last); assert.match(first, /Listen along[^]*We are late/); await g.more(); assert.match(g.screen, /What you were asked\nWhere is the key\?/); assert.equal(asks(g), 2); }
  { const [g, first] = await two('on the old office?', 'Do you remember how much notice we give', (text) => ({ words: text, after: ''})); assert.match(first, /\non the old office\?/); await g.more(); assert.match(flat(g), /^Do you remember how much notice we give on the old office\?$/, 'the whole question, when its first words were in the piece before'); }
  { const [g, first] = await two('on the office? Yes.', 'Where is the key?', (text) => ({ words: /key/.test(text) ? 'Where is the key?' : 'on the office?', after: ''})); await g.more(); assert.equal(asks(g), 2); assert.equal(g.screen, first, 'an earlier one never takes its place'); }
  { const [g] = await two('Is it? Then go. Who?', 'Well.', (text) => ({ words: /Well/.test(text) ? 'Who?' : 'Is it?', after: ''})); assert.match(g.screen, /Is it\?/); await g.more(); assert.match(g.screen, /Who\?/, 'a later one does'); }
  { const [g] = await two('Is it? Then go. Who?', 'Well.', (text) => ({ words: /Well/.test(text) ? 'Who?' : 'Is it?', after: ''})); g.tools.up(); const at = g.screen.split('\n').findIndex((l) => /Then go/.test(l)); await g.more(); assert.equal(g.screen.split('\n').findIndex((l) => /Then go/.test(l)), at, 'somebody who reads all the words is left there'); g.tools.down(); assert.match(g.screen, /Who\?/); }
  { const [g, first] = await two(Array(9).fill('This is a line that is long enough to be one of its own.').join(' '), 'Where is the key?', last); g.tools.up(); assert.notEqual(g.screen, first); const read = g.text; await g.more(); assert.equal(g.text, read, 'also when the first question comes while somebody reads further up'); for (let i = 0; i < 9; i++) g.tools.down(); assert.match(g.screen, /Where is the key/); }
});
test('closing it calls off what is under way and asks for nothing more, and nothing of it is left', async () => {
  for (const how of [(g) => g.tools.tap(), (g) => g.tools.rest(), (g) => g.tools.close(), (g) => g.hear(125000, ROOM)]) {
    let open; const g = await tapped(() => new Promise((r) => { open = r; }));
    assert.equal(g.posts.at(-1).name, 'captions-asked'); const signal = g.signals.at(-1); assert.equal(signal.aborted, false); await how(g); assert.ok(signal.aborted); const n = g.posts.length;
    open({ words: Q, after: '' }); await settle(); assert.equal(g.posts.length, n, 'nothing more is asked for'); assert.doesNotMatch(g.screen, /notice/i);
  }
});
test('the question leaves the display after two minutes, and the screen reader never gets it', async () => {
  const g = await tapped({ words: Q, after: '' }); g.tools.up(); g.tools.down(); assert.match(flat(g), /how much notice/); assert.doesNotMatch(g.aloud.join('\n'), /notice/i); assert.match(g.aloud.at(-1), /^● MIC ON\nWhat you were asked\nTap: back/);
  await g.hear(125000, ROOM); assert.match(g.screen, /Tap: what was I asked/); assert.ok(g.micOn); g.tools.down(); g.tools.up(); assert.doesNotMatch(g.screen, /notice/i);
});
// ---- through the real bridge ----------------------------------------------------------------
const here = path.dirname(fileURLToPath(import.meta.url));
test('the bridge: "start captions" opens the tool, sound comes back as text, and neither is in the log or on disk', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-captions-')), key = 'test-key-0123456789abcdefghijklmn', asked = [];
  const model = http.createServer((req, res) => { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/api/v1/models') return res.end(JSON.stringify({ models: [{ type: 'llm', key: 'm', loaded_instances: [{ id: 'm' }] }] }));
    if (b) asked.push(b); res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'The banana is here' } }] }));
  }); });
  await new Promise((r) => model.listen(0, '127.0.0.1', r));
  const port = await freePort(), callLog = path.join(dir, 'calls.jsonl'); let log = '';
  const child = spawn(process.execPath, ['--import', pathToFileURL(path.join(here, 'fixtures', 'fake-transformers-hook.mjs')).href, path.join(here, '..', 'server.mjs')], {
    env: cleanEnv({ SETTINGS_FILE: path.join(dir, 'settings.env'), DATA_DIR: dir, HOST: '127.0.0.1', PORT: String(port), BRIDGE_TOKEN: key, LLM_URL: `http://127.0.0.1:${model.address().port}/v1`, FAKE_ASR_LOG: callLog }) });
  for (const from of [child.stdout, child.stderr]) from.on('data', (d) => { log += d; });
  t.after(async () => { await stopped(child); model.closeAllConnections(); model.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  for (let i = 0; i < 300 && !log.includes('Privacy:') && child.exitCode === null; i++) await new Promise((r) => setTimeout(r, 100));
  assert.match(log, /Privacy:/, `the bridge did not start:\n${log}`);
  const go = async (route, body, type = 'application/json') => { const r = await fetch(`http://127.0.0.1:${port}/k/${key}/${route}`, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': type }, body }); return { status: r.status, body: await r.json().catch(() => null) }; };

  const opened = await go('ask-text', JSON.stringify({ text: 'Start captions.' }));
  assert.deepEqual(opened.body.tool, { kind: 'captions', do: 'start', listen: false, several: true, lang: 'en' });
  assert.deepEqual((await go('do/captions')).body, { ok: true });
  const heard = await go('do/captions-hear', sound(1000, VOICE), 'application/octet-stream');
  assert.deepEqual(heard.body, { text: 'hello', lang: 'en', held: [] });
  const calls = () => fs.readFileSync(callLog, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((c) => c.call !== 'pipeline').slice(1);
  assert.deepEqual(calls().map((c) => c.call), ['read', 'model', 'asr'], 'the sound is read once, and the language is told first');
  await go('do/captions-hear?lang=en', sound(1000, VOICE), 'application/octet-stream');
  assert.deepEqual(calls().slice(3).map((c) => c.call), ['read', 'asr'], 'not again when it is known');
  assert.equal((await go('do/captions-hear?lang=en&look=1', sound(1000, VOICE), 'application/octet-stream')).body.like, undefined, 'it is English');
  assert.deepEqual(calls().slice(5).map((c) => c.call), ['read', 'model', 'asr'], 'the sound is still read once');
  assert.equal((await go('do/captions-hear', new Uint8Array(BYTES_A_SECOND * 31), 'application/octet-stream')).status, 400);
  const missed = await go('do/captions-missed', JSON.stringify({ text: 'Somebody said banana.' }));
  assert.deepEqual(missed.body.lines, ['The banana is here']); assert.equal(asked.length, 1);
  assert.doesNotMatch(log.slice(log.indexOf('Privacy:')), /banana|hello/, 'the log holds no words');
  const kept = lookAgain(() => fs.readdirSync(dir, { recursive: true }).map(String).filter((f) => fs.statSync(path.join(dir, f)).isFile() && f !== 'calls.jsonl').map((f) => [f, fs.readFileSync(path.join(dir, f), 'latin1')]));
  for (const [f, held] of kept) assert.doesNotMatch(held, /banana|hello/, f);
});

test('a long request is shortened before a point of the summary is left out, and what is left out shows as "..."', async () => {
  const request = 'Maria, could you send me the budget and the plan for next quarter before the end of the week so that I can read it on the train and tell the others about it when we meet on Friday morning?';
  const show = async (lines) => {
    const g = setUp({ answer: { 'captions-missed': { lines, here: true, words: request, mark: '(not from Work IQ)' } } }); await g.begin();
    await g.say('We have to talk.'); g.tools.tap(); await settle(); return g.screen;
  };
  const two = await show(['The meeting has moved to Thursday at 3:30 pm in room 214, and everybody should come early.', 'Bring 25 copies each.']);
  assert.match(two, /Asked: Maria[\s\S]*\.\.\.\n- The meeting[\s\S]*- Bring 25 copies each\.\n\(AI/);
  const many = await show(['One point.', 'Another point.', 'A third point.', 'A fourth point.', 'A fifth point.']);
  assert.match(many, /- One point\.\n- Another point\.\n- A third point\.\n- A fourth point\.\.\.\n\(AI/);
});

test('a screen reader on the phone is told that the microphone is on, and that it went off and why', async () => {
  for (const [end, why] of [[async (g) => g.tools.rest(), /You left this screen/], [async (g) => g.tools.rest('worn'), /taken off/], [async (g) => g.pass(8000), /stopped sending sound/]]) {
    const g = setUp(); await g.begin();
    assert.match(g.aloud.at(-1), /^● MIC ON\n/);
    await g.say('Secret one.'); await end(g);
    assert.match(g.aloud.at(-1), /^Microphone off\n/); assert.match(g.aloud.at(-1), why);
    assert.ok(!g.aloud.join(' ').includes('Secret'), 'what others said is not read out');
  }
});

test('a screen reader on the phone is told that what was missed has come onto the screen, without the lines themselves', async () => {
  const g = setUp({ answer: { 'captions-missed': { lines: ['The secret moved'], here: true, words: '' } } }); await g.begin(); await g.say('Secret one.');
  g.tools.tap(); await settle();
  assert.match(g.screen, /The secret moved/);
  assert.match(g.aloud.at(-1), /^● MIC ON\nWhat you missed\n/);
  assert.ok(!g.aloud.join(' ').includes('ecret'), 'what others said is not read out');
});

test('a screen reader is told that the computer is not answering', async () => {
  const g = setUp(); await g.begin(); await g.say('Secret one.'); g.down = true;
  await g.hear(2000, VOICE); await g.hear(1200, ROOM); assert.match(g.screen, /computer not answering/);
  assert.match(g.aloud.at(-1), /computer not answering/);
});

test('along: with all the words on the screen, a screen reader is not told it is what was missed', async () => {
  const g = setUp({ answer: { 'captions-missed': { lines: ['x'], here: true, words: '' } } }); await g.begin(true); await g.say('Secret one.');
  g.tools.tap(); await settle(); await g.pass(3000);
  assert.match(g.aloud.at(-1), /All words/); assert.doesNotMatch(g.aloud.at(-1), /missed|ecret/);
});
