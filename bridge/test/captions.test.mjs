// Captions and listening along: what is asked for and what is not (features/captions.mjs), how sound
// is cut into phrases (glasses/phrases.js), what the display shows (glasses/captions.js), and that the
// microphone is on exactly while the display says so.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cleanEnv } from './helpers.mjs';
import captions, { captionsRequest, worthHolding, looped, lastAsked, readMissed, madeUpNumber } from '../features/captions.mjs';
import { makePhrases, BYTES_A_SECOND, MOST_WAITING } from '../glasses/phrases.js';
import { LONGEST_ON, QUIET_OFF } from '../glasses/captions.js';
import { makeTools } from '../glasses/index.js';
import { LINES, LINE_WIDTH, widthOf } from '../glasses/text.js';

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
    'Who invented subtitles?', 'Show me what they are selling', 'What are they saying?', 'Say it again', 'Say that again', 'Listen to me', 'Listen', 'Can you listen to this song', 'How do I listen along on Spotify?', 'Did I miss anything?', 'What did I miss?',
    'Stop', 'Stop listening', 'Start the car', 'Are captions accurate?', 'Turn on the lights', 'Open captions or closed captions?', 'Caption', 'the captain is starting', '字幕是什么', '怎么打开电视字幕', '如何给视频加字幕', '一起听歌吧', '听什么歌好', '', '  ']) assert.equal(captionsRequest(s), null, s);
});

test('numbers, times and dates are held; small talk is not', () => {
  for (const [said, ...want] of [
    ["Let's meet at 3:30 pm on Thursday in room 214.", '3:30 pm', 'Thursday', 'room 214'], ['Your flight leaves from gate B12 at quarter to six.', 'gate B12', 'quarter to six'],
    ['The meeting is on March 5th and costs $1,250.', 'March 5th', '$1,250'], ['It is twenty five euros, so fifty percent off.', 'twenty five euros', 'fifty percent'], ["We have 25 minutes, till three o'clock.", '25 minutes', "three o'clock"],
    ['Call 020 7946 0958 before the 5th of May.', '020 7946 0958', 'the 5th of May'], ['Next Tuesday morning, then.', 'Next Tuesday morning'], ['It grew 4.5% to $3.2 million.', '4.5%', '$3.2 million'], ['See you at 10 a.m.', '10 a.m.'],
    ['one of them said 2'], ['We need 2 copies', '2 copies'], ['I have one minute'], ['May I go? You may.'], ['Bring the 25 copies.', '25 copies'], ['There were 25 and the rest left.', '25'], ['We march on.'], [''],
    ['我们星期四下午三点半在214房间见', '星期四', '下午三点半', '214'], ['三月五号，一共二十五块', '三月五号', '二十五块'], ['大家都很好'],
  ]) assert.deepEqual(worthHolding(said), want, said);
  assert.equal(worthHolding('10:01 10:02 10:03 10:04 10:05 10:06 10:07').length, 5, 'the newest five');
});
test('words said over and over by the speech model in noise are dropped, real speech is not', () => {
  assert.ok(looped('I love you I love you I love you I love you')); assert.ok(looped('okay okay okay okay okay okay okay okay okay okay')); assert.ok(looped('好的好的好的好的好的好的'));
  for (const s of ['very very very nice', 'No, no, no, that is not what I meant at all', 'we need to go to the shop and then we need to go to the bank', '我们明天去北京，后天去上海']) assert.ok(!looped(s), s);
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

// ---- the computer's side ----------------------------------------------------------------
const LOCAL = { provider: { cloud: false }, llmUrl: 'http://127.0.0.1:1234/v1', sttUrl: '' };
const ctxWith = (more = {}) => ({ zh: false, lang: 'en', mark: '', cfg: LOCAL, asked: [], async write(o) { this.asked.push(o); return 'The meeting moved\n'; }, async hear(b, language) { this.heard = [b.length, language]; return { text: 'See you at 3:30 pm.', language: 'en' }; }, ...more });
const post = (name, ctx, body, query = '') => captions.phone[`POST ${name}`](ctx, { body, query: new URLSearchParams(query) });

test('sound becomes text with what to hold; silence phrases, loops and wrong bodies do not', async () => {
  const ctx = ctxWith();
  assert.deepEqual(await post('captions-hear', ctx, Buffer.alloc(3200), 'lang=en'), { text: 'See you at 3:30 pm.', lang: 'en', held: ['3:30 pm'] });
  assert.deepEqual(ctx.heard, [3200, 'en']);
  await post('captions-hear', ctx, Buffer.alloc(3200), 'lang=../x'); assert.equal(ctx.heard[1], '');
  for (const text of ['Thank you.', '[BLANK_AUDIO]', 'you you you you you you you you you you']) assert.equal((await post('captions-hear', ctxWith({ hear: async () => ({ text, language: 'en' }) }), Buffer.alloc(32))).text, '', text);
  for (const body of [{ text: 'x' }, null, Buffer.alloc(0), Buffer.alloc(BYTES_A_SECOND * 31)]) await assert.rejects(post('captions-hear', ctx, body), { status: 400 });
  await assert.rejects(post('captions-hear', ctxWith({ hear: async () => { throw new Error('no'); } }), Buffer.alloc(32)), { question: true });   // the log does not print it
});
test('what others say never goes to a service on the internet: not the sound, not the text', async () => {
  const cloud = { ...LOCAL, provider: { cloud: true } }, far = { ...LOCAL, llmUrl: 'https://llm.example.com/v1' }, farSpeech = { ...LOCAL, sttUrl: 'https://speech.example.com/v1' };
  for (const cfg of [cloud, far]) for (const name of ['captions-missed', 'captions-asked']) {
    const ctx = ctxWith({ cfg }), r = await post(name, ctx, { text: 'Can you come at five?' });
    assert.equal(ctx.asked.length, 0, 'the model is not asked');
    if (name === 'captions-asked') assert.deepEqual([r.words, r.line], ['Can you come at five?', '']); else assert.deepEqual([r.lines, r.here], [[], false]);
  }
  const ctx = ctxWith({ cfg: farSpeech });
  await assert.rejects(post('captions-hear', ctx, Buffer.alloc(32)), { status: 403 }); assert.equal(ctx.heard, undefined);
  const r = await captions.run({ want: 'captions' }, ctx); assert.equal(r.tool, undefined); assert.match(r.reply, /service on the internet/);
  assert.deepEqual((await captions.run({ want: 'listen' }, ctxWith({ cfg: cloud }))).tool, { kind: 'captions', do: 'start', listen: true }, 'captions themselves work with a cloud model: they do not use it');
});
test('a question that was said plainly is shown in its own words, without the model; one that was not is asked of the model', async () => {
  const plain = ctxWith(); assert.deepEqual(await post('captions-asked', plain, { text: 'Lunch was nice. Maria, could you bring the copies to room 214?' }), { words: 'Maria, could you bring the copies to room 214?', line: '' }); assert.equal(plain.asked.length, 0);
  const vague = ctxWith({ write: async () => 'They ask you to bring the report\n' }); assert.equal((await post('captions-asked', vague, { text: 'I still need the report from you.' })).line, 'They ask you to bring the report');
});
test('with no model, a failing one or one that finds nothing, the words themselves are left', async () => {
  const broken = ctxWith({ write: async () => { throw new Error('LM Studio is not running'); } });
  assert.deepEqual(await post('captions-missed', broken, { text: 'Hello there everyone' }), { lines: [], here: true, mark: '' });
  assert.deepEqual(await post('captions-asked', broken, { text: 'Are you coming?' }), { words: 'Are you coming?', line: '' });
  for (const says of ['NOTHING', 'They ask for nothing.', 'They are not asking anything', '没有。', '他们没有问什么']) assert.equal((await post('captions-asked', ctxWith({ write: async () => says }), { text: 'We had lunch.' })).line, '', says);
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
function setUp({ mic = true, answer = {}, free = () => true } = {}) {
  const g = { t: 1_000_000, drawn: [], posts: [], gets: 0, micOn: false, starts: 0, home: 0, words: 'Hello everybody.', down: false, slow: 0, gate: null };
  let onSound = null;
  g.tools = makeTools({
    draw: (s) => g.drawn.push(s), home: () => { g.home++; g.drawn.push('HOME'); }, current: () => g.drawn.at(-1) ?? '', now: () => g.t, free,
    hear: async (fn) => { g.starts++; onSound = fn; if (g.gate) await g.gate; const on = typeof mic === 'function' ? mic() : mic; if (!on || onSound !== fn) return false; g.micOn = true; return true; },
    deaf: () => { onSound = null; g.micOn = false; },
    get: async () => { g.gets++; if (g.down) throw new Error("Can't reach the computer."); return { ok: true }; },
    post: async (name, body) => {
      g.posts.push({ name, body });
      if (g.hold) await g.hold;
      g.t += g.slow;
      if (g.down) throw new Error("Can't reach the computer.");
      if (name.startsWith('captions-hear')) return { text: g.words, lang: 'en', held: worthHolding(g.words) };
      return answer[name] ?? { lines: [], here: true, words: '', line: '' };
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
  await g.say('The review is on Thursday at 3:30 pm.'); assert.match(g.screen, /^● MIC ON {3}3:30 pm \| Thursday|^● MIC ON {3}Thursday \| 3:30 pm/); assert.match(g.screen, /The review is on Thursday at 3:30 pm\./);
  await g.say('In room 214.'); assert.match(g.screen.split('\n')[0], /room 214/); assert.match(g.text, /3:30 pm\. In room 214\./, 'the same line runs on');
  await g.hear(4000, ROOM); await g.say('Any questions?'); assert.match(g.screen, /\nAny questions\?/, 'a long pause starts a new line');
  assert.ok(g.posts.every((p) => !p.name.includes('missed')), 'the model is not asked by itself');
});
test('text that comes early is marked as unfinished and replaced, never shown twice', async () => {
  const g = setUp(); await g.begin();
  g.words = 'We should'; await g.hear(1900, VOICE); assert.match(g.screen, /We should\.\.\./);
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
test('without a model the last words are shown instead of a summary, with the reason', async () => {
  const g = setUp({ answer: { 'captions-missed': { lines: [], here: false } } }); await g.begin(); await g.say('The bus is late.');
  g.tools.tap(); await settle(); assert.match(g.screen, /The last things said:\nThe bus is late\.\n\(Summing up needs a model on this computer\.\)/);
});
test('listening along sends nothing until a tap; then the last half minute, then what was asked', async () => {
  const g = setUp({ answer: { 'captions-asked': { words: 'Can you come at five?', line: '' } } }); await g.begin(true);
  await g.say('An hour ago.', 5000); await g.hear(70000, ROOM); await g.say('Can you come at five?'); await g.say('Can you come at five?');
  assert.equal(g.posts.length, 0, 'nothing has left the phone'); assert.equal(g.screen.split('\n').filter(Boolean).length, 2, 'an almost empty display'); assert.match(g.screen, ON);
  g.tools.tap(); await settle(); assert.match(g.screen, /Can you come at five\?/); assert.match(g.screen, ON); assert.ok(g.micOn);
  const sent = g.posts.reduce((n, p) => n + p.body.length, 0) / BYTES_A_SECOND; assert.ok(sent < 10, `${sent} s: only speech, only the last minute`);
  g.tools.tap(); await settle(); assert.match(g.screen, /What you were asked\n\nTheir words:\nCan you come at five\?/);
  g.tools.tap(); assert.match(g.screen, /Tap: last 30 seconds/); assert.ok(g.micOn);
  await g.hear(70000, ROOM); g.posts.length = 0; g.tools.tap(); await settle(); assert.equal(g.posts.length, 0); assert.match(g.screen, /Nobody spoke/);
});
test('the microphone goes off by itself, and the display says so and why', async () => {
  for (const [why, run, says] of [
    ['time', async (g) => { for (let i = 0; i < 40 && g.micOn; i++) { await g.say('Still here.', 1000); g.t += 58000; for (let k = 0; k < 1; k++) await g.hear(1000, ROOM); } assert.ok(g.t - 1_000_000 <= LONGEST_ON + 62000); }, /30 minutes/],
    ['quiet', async (g) => { await g.hear(QUIET_OFF + 2000, ROOM); }, /Nobody spoke/],
    ['no sound', async (g) => { await g.pass(8000); }, /stopped sending sound/],
    ['computer gone while they talk', async (g) => { await g.say('Hi.'); g.down = true; await g.hear(15000, VOICE); }, /Can't reach the computer/],
    ['computer gone while it is quiet', async (g) => { g.down = true; await g.hear(40000, ROOM); }, /Can't reach the computer/],
    ['left', async (g) => { g.tools.hush(); }, /You left/],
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
test('a timer that rings takes the display: the microphone goes off, and captions say so when they come back', async () => {
  const g = setUp(); g.tools.take({ kind: 'timer', do: 'start', seconds: 10, label: '', lang: 'en' }); await g.begin();
  await g.hear(11000, ROOM); assert.match(g.screen, /Time's up!/); assert.ok(!g.micOn);
  g.tools.tap(); assert.match(g.screen, /^Microphone off\nSomething else needed the display/); g.tools.tap(); await settle(); assert.ok(g.micOn); assert.match(g.screen, ON);
});
test('a slow computer gets fewer early looks and still every phrase', async () => {
  const g = setUp(); g.slow = 6000; await g.begin(); await g.say('One.'); const n = g.hears; await g.hear(5000, VOICE); assert.equal(g.hears, n, 'no early looks'); await g.hear(1500, ROOM); assert.equal(g.hears, n + 1);
});
test('text that is over is forgotten a while after the microphone went off', async () => {
  const g = setUp(); await g.begin(); await g.say('Secret one.'); g.tools.hush(); assert.match(g.screen, /Secret one/); await g.pass(6 * 60000); assert.doesNotMatch(g.screen, /Secret/);
});
test('every screen fits on the display, in each language', async () => {
  const long = 'Anna said that the review of the new building moves to Thursday at 3:30 pm in room 214 because of the visitors, is that all right?', zh = '安娜说新大楼的检查改到星期四下午三点半，在二楼的大会议室，因为有客人要来，这样可以吗？';
  for (const lang of ['en', 'zh', 'zh-Hant']) for (const words of [long, zh, 'x'.repeat(90)]) for (const listen of [false, true]) {
    const g = setUp({ answer: { 'captions-missed': { lines: [words, words, words], here: true, mark: '(not from Work IQ)' }, 'captions-asked': { words: words.repeat(3), line: words, mark: '(not from Work IQ)' } } });
    await g.begin(listen, lang); for (let i = 0; i < 4; i++) await g.say(words);
    g.tools.up(); g.tools.down(); for (let i = 0; i < 4; i++) { g.tools.tap(); await settle(); } g.down = true; g.tools.hush();
    assert.ok(g.drawn.length > 6);
    for (const s of g.drawn) {
      const lines = s.split('\n'); assert.ok(lines.length <= LINES, `${lines.length} lines:\n${s}`); assert.ok(Buffer.byteLength(s) <= 999, s);
      for (const l of lines) assert.ok(widthOf(l) <= LINE_WIDTH, `${widthOf(l)} wide: ${l}`);
    }
  }
});

// ---- through the real bridge ----------------------------------------------------------------
const here = path.dirname(fileURLToPath(import.meta.url));
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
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
  t.after(async () => { const gone = new Promise((r) => child.on('exit', r)); child.kill(); await gone; model.closeAllConnections(); model.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  for (let i = 0; i < 300 && !log.includes('Privacy:'); i++) await new Promise((r) => setTimeout(r, 100));
  const go = async (route, body, type = 'application/json') => { const r = await fetch(`http://127.0.0.1:${port}/k/${key}/${route}`, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': type }, body }); return { status: r.status, body: await r.json().catch(() => null) }; };

  const opened = await go('ask-text', JSON.stringify({ text: 'Start captions.' }));
  assert.deepEqual(opened.body.tool, { kind: 'captions', do: 'start', listen: false, lang: 'en' });
  assert.deepEqual((await go('do/captions')).body, { ok: true });
  const heard = await go('do/captions-hear', sound(1000, VOICE), 'application/octet-stream');
  assert.deepEqual(heard.body, { text: 'hello', lang: 'en', held: [] });
  const calls = () => fs.readFileSync(callLog, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((c) => c.call !== 'pipeline').slice(1);
  assert.deepEqual(calls().map((c) => c.call), ['model', 'asr'], 'the language is told first');
  await go('do/captions-hear?lang=en', sound(1000, VOICE), 'application/octet-stream');
  assert.deepEqual(calls().slice(2).map((c) => c.call), ['asr'], 'not again when it is known');
  assert.equal((await go('do/captions-hear', new Uint8Array(BYTES_A_SECOND * 31), 'application/octet-stream')).status, 400);
  const missed = await go('do/captions-missed', JSON.stringify({ text: 'Somebody said banana.' }));
  assert.deepEqual(missed.body.lines, ['The banana is here']); assert.equal(asked.length, 1);
  assert.doesNotMatch(log.slice(log.indexOf('Privacy:')), /banana|hello/, 'the log holds no words');
  const kept = fs.readdirSync(dir, { recursive: true }).map(String).filter((f) => fs.statSync(path.join(dir, f)).isFile() && f !== 'calls.jsonl');
  for (const f of kept) assert.doesNotMatch(fs.readFileSync(path.join(dir, f), 'latin1'), /banana|hello/, f);
});
