// Speaking without notes: what is asked for and kept (features/stage.mjs), how words are compared with
// a talk (glasses/stage-follow.js), how the sound is cut (glasses/stage-sound.js), and what the glasses
// show and do with taps, swipes and the microphone (glasses/stage.js). The sound is made up here, and
// the speech model is a stand-in; what real voices give is written down in docs/tested.md.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import stage, { stageRequest, readTalk, writeTalk, named } from '../features/stage.mjs';
import { wordsOf, alike, soundOf, pointLines, readPoint, pointSpotter, scriptFollower, notHeard } from '../glasses/stage-follow.js';
import { phraseCutter } from '../glasses/stage-sound.js';
import { linesOf } from '../glasses/stage.js';
import { makeTools } from '../glasses/index.js';
import { LINES, pixelsOf } from '../glasses/text.js';
import { talks } from '../panel/stage.js';
import { fakePage } from './fixtures/dom.mjs';
import { cleanEnv, stopped, held, fullDisk, utf16, endLongTimers } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

endLongTimers(after);

// ---- what is said ----------------------------------------------------------------------
test('a request for a talk is recognised, with its name', () => {
  const open = (name = '', rehearse = false, sure = true) => ({ do: 'open', rehearse, name, sure });
  for (const [said, want] of [
    ['Open my talk.', open()], ['start my speech', open()], ['Please open my presentation', open()], ['Rehearse my talk.', open('', true)], ['practice my speech', open('', true)],
    ['Open my talk about the Monday update.', open('the Monday update')], ['open the budget talk', open('budget', false, false)], ['rehearse my wedding speech', open('wedding', true, false)],
    ['go on with my talk', { do: 'goOn' }], ['continue my talk', { do: 'goOn' }], ['show my talks', { do: 'list', sure: true }], ['what talks do I have?', { do: 'list', sure: false }], ['show my speeches', { do: 'list', sure: true }],
    ['打开我的演讲。', open()], ['开始我的演讲', open()], ['排練我的演講', open('', true)], ['打开预算的演讲', open('预算', false, false)], ['继续我的演讲', { do: 'goOn' }], ['我有哪些演讲', { do: 'list', sure: true }],
  ]) assert.deepEqual(stageRequest(said), want, said);
});

test('an ordinary question about talks and speeches stays a question', () => {
  for (const said of ['How do I start my speech?', 'start my speech with a joke', 'give me a TED talk about sleep', 'who gave the best speech', 'what is a good talk', 'write my speech', 'help me with my presentation',
    'let me practise asking for a raise', 'open the door', 'show my notes', 'start a timer', 'talk to me', 'what did the president say in the speech', 'my talk went well', 'how long should my talk be', 'rehearse', 'open my talk radio app',
    'continue my speech', 'give my speech', 'run my script', 'get my presentation', 'give the best man speech', 'what presentations are there',
    '怎么开始我的演讲', '演讲怎么写', '什么是好的演讲', '帮我写演讲稿', '开始', '他的演讲很好', '']) assert.equal(stageRequest(said), null, said);
});

test('a talk is found by the words of its name', () => {
  const talks = [{ title: 'Monday update' }, { title: 'Budget 2027' }, { title: '季度预算' }, { title: 'Budget' }];
  assert.deepEqual(named(talks, 'the monday update'), [talks[0]]);
  assert.deepEqual(named(talks, 'budget'), [talks[3]], 'the exact name wins');
  assert.deepEqual(named(talks, '预算'), [talks[2]]);
  assert.deepEqual(named(talks, 'best man'), []); assert.deepEqual(named(talks, 'the'), []);
});

test('a talk is a plain file that can be read and written by hand', () => {
  const talk = { title: 'Monday: update', kind: 'script', minutes: 10, text: 'Hello.\n\nTitle: this line is part of the text' };
  assert.deepEqual(readTalk(writeTalk(talk)), talk);
  assert.deepEqual(readTalk('Title: By hand\r\n\r\n- one\r\n- two\r\n'), { title: 'By hand', kind: 'points', minutes: 0, text: '- one\n- two' });
  assert.equal(readTalk('Title: Empty\nKind: points\n\n'), null); assert.equal(readTalk('something else'), null);
});

// ---- comparing words -------------------------------------------------------------------
const w = (s) => wordsOf(s).map((t) => t.w);
test('words are compared the way they are heard: numbers, endings, short forms', () => {
  assert.deepEqual(w('Twenty-five percent'), w('25%')); assert.deepEqual(w('three thousand people'), w('3,000 people')); assert.deepEqual(w("we're planning"), w('We are planned'));
  assert.deepEqual(w('the third quarter'), w('the 3rd quarters')); assert.deepEqual(w('Café'), w('cafe'));
  assert.deepEqual(w('Hello [show slide 2] there'), w('Hello there'), 'a note to the speaker is not expected to be said');
  assert.ok(alike('brion', 'brian') > 0); assert.equal(alike('cost', 'most'), 0); assert.equal(alike('12', '13'), 0);
});
test('Chinese characters of the same sound count as the same, others do not', () => {
  assert.equal(soundOf('公'), soundOf('供')); assert.equal(soundOf('中'), soundOf('宗')); assert.equal(soundOf('乱'), soundOf('卵')); assert.notEqual(soundOf('土'), soundOf('地')); assert.equal(soundOf('a'), 'a');
  for (const [a, b] of ['是事', '做作', '她他', '进近', '清情', '量亮', '論輪']) assert.equal(soundOf(a), soundOf(b), a + b);
});

test('points are said in any order and in other words, and unrelated talk ticks nothing', () => {
  const points = ['Welcome everyone', 'Revenue up 12% in Q3', 'Costs | budget, price', 'New office in Leeds', 'Thank the team', 'Who we are', 'Body of work'];
  const s = pointSpotter(points);
  assert.deepEqual(s.heard('We are moving our office'), [], 'a third of a point is not enough'); assert.deepEqual(s.heard('to a new one in Leeds next spring'), [3]);
  assert.deepEqual(s.heard('and our revenue went up by twelve percent'), [1, 3]); assert.deepEqual(s.heard('but the budget is tight').sort(), [1, 2, 3]);
  const other = pointSpotter(points);
  for (const said of ['the weather was lovely and we all went out', 'only his heart and his body were fine', 'and then a lot of other things happened that have nothing to do with it', 'it was hard work for all of them', 'he asked who was there and we said we did not know']) assert.deepEqual(other.heard(said), [], said);
  assert.deepEqual(other.heard('let me tell you who we are'), [5]);
});
test('a word that comes back in two halves still counts', () => {
  assert.deepEqual(pointSpotter(['Welcome everyone']).heard('Well come everyone, it is good'), [0]); assert.deepEqual(pointSpotter(['New website']).heard('our new web site is live'), [0]);
  assert.deepEqual(pointSpotter(['Welcome everyone']).heard('well then come over everyone'), []);
});
test('a point ticked by mistake and taken back waits for new words', () => {
  const s = pointSpotter(['Thank the team']);
  assert.deepEqual(s.heard('I want to thank the team'), [0]); s.again(0);
  assert.deepEqual(s.heard('for everything'), []); assert.deepEqual(s.heard('so thanks to the whole team'), [0]);
});
test('Chinese points are found, also with characters misheard', () => {
  const s = pointSpotter(['第三季度收入增长', '感谢团队']);
  assert.deepEqual(s.heard('今天天气很好我们出去走走'), []); assert.deepEqual(s.heard('我们第三季度的收入曾长了很多'), [0]);
});
test('bullets are taken off points, and what stands behind | is for listening only', () => {
  assert.deepEqual(pointLines('- One\n\n2. Two\n[ ] Three\n  • Four\n2027 plans'), ['One', 'Two', 'Three', 'Four', '2027 plans']);
  assert.equal(readPoint('Costs | budget, price').show, 'Costs'); assert.equal(readPoint('Costs | budget, price').also.length, 2);
});

const SCRIPT = 'Good evening everyone. My name is Alex, and I have known the groom since we were six years old.\nHe once drove two hundred miles in the snow to bring me a spare key.\nThat tells you everything about him. Now, about the bride.\n'
  + 'She is the reason he bought a second plant. The first plant died of loneliness.\nPlease raise your glasses to the happy couple.';
test('a script is followed through mistakes, words left out and words added', () => {
  const f = scriptFollower(SCRIPT), next = () => f.words[f.at]?.w;
  assert.equal(f.heard('Good evening every one my name is Alec'), true); assert.equal(next(), 'and');
  assert.equal(f.heard('have known the broom since we were 6 years'), true); assert.equal(next(), 'old');
  const at = f.at; assert.equal(f.heard('by the way is this thing working can you hear me in the back'), false, 'something else was said'); assert.equal(f.at, at, 'and the script stays');
  assert.equal(f.heard('drove 200 miles in the snow'), true); assert.equal(next(), 'to');
  assert.equal(f.heard('please raise your glasses to the happy couple'), true, 'a jump is found when a whole phrase fits'); assert.equal(f.at, f.words.length);
  assert.deepEqual(notHeard(SCRIPT, f), ['That tells you everything about him.', 'Now, about the bride.', 'She is the reason he bought a second plant.', 'The first plant died of loneliness.']);
});
test('a few everyday words do not make the script jump', () => {
  const long = `${SCRIPT}\n${'We go on and on about nothing much. '.repeat(30)}\nIt is the end of the day.`, f = scriptFollower(long);
  f.heard('Good evening everyone my name is Alex'); const at = f.at;
  f.heard('it is the'); assert.ok(Math.abs(f.at - at) < 45, `at ${f.at}`);
});

// ---- cutting the sound -----------------------------------------------------------------
const RATE = 32000;                                                        // bytes a second
const loudness = (seconds, level) => { const pcm = new Int16Array(Math.round(seconds * 16000)); for (let i = 0; i < pcm.length; i++) pcm[i] = (i % 2 ? 1 : -1) * level; return new Uint8Array(pcm.buffer); };
const voice = (seconds) => loudness(seconds, 6000), quiet = (seconds) => loudness(seconds, 20);
test('sound is handed on at a pause, or after three seconds without one, one piece at a time', async () => {
  const got = []; let free;
  const cutter = phraseCutter((s) => { got.push(s.length / RATE); return new Promise((r) => { free = r; }); });
  const feed = (pcm) => { for (let i = 0; i < pcm.length; i += 3300) cutter.take(pcm.subarray(i, i + 3300)); };
  feed(quiet(20)); assert.deepEqual(got, [], 'silence never leaves the phone');
  feed(voice(1.5)); feed(quiet(0.4)); assert.equal(got.length, 1); assert.ok(got[0] > 1.5 && got[0] < 2.3, String(got[0]));
  feed(voice(8)); assert.equal(got.length, 1, 'the next one waits for the answer');
  free(); await new Promise((r) => setTimeout(r, 5)); assert.equal(got.length, 2); assert.ok(got[1] > 7, 'and then takes all there is');
  feed(voice(60)); free(); await new Promise((r) => setTimeout(r, 5)); assert.ok(got[2] <= 25, 'never more than the computer takes');
  feed(voice(0.5)); free(); cutter.stop(); await new Promise((r) => setTimeout(r, 5)); assert.equal(got.length, 3, 'switched off: the rest is forgotten');
});
test('the last words before the end are still handed on when that is asked for', async () => {
  const got = [], cutter = phraseCutter(async (s) => { got.push(s.length / RATE); });
  cutter.take(quiet(1)); cutter.take(voice(0.8)); assert.equal(got.length, 0);
  cutter.stop(true); await null; assert.equal(got.length, 1); cutter.take(voice(5)); await null; assert.equal(got.length, 1, 'and nothing after them');
});

// ---- on the glasses --------------------------------------------------------------------
const POINTS = { id: 'a'.repeat(12), title: 'Monday update', kind: 'points', minutes: 5, text: 'Welcome everyone\nRevenue up 12 percent\nCosts | budget\nThank the team' };
const settle = () => new Promise((r) => setTimeout(r, 3));
/** The tools with a clock, a microphone and a computer of their own. */
function setUp({ mic = true, answers = {}, ...more } = {}) {
  const g = { drawn: [], home: 0, t: 1_000_000, on: false, ons: 0, says: '', posts: [], answers };
  g.tools = makeTools({
    draw: (s) => g.drawn.push(s), home: () => { g.home++; }, now: () => g.t,
    get: async (name) => { if (typeof g.answers[name] === 'function') return g.answers[name](); if (g.answers[name]) return g.answers[name]; throw new Error('no'); },
    post: async (name, body) => { g.posts.push({ name, body }); if (name.startsWith('stage-hear')) { if (g.fails) throw new Error('gone'); return { text: g.says }; } return {}; },
    hear: async (fn) => { if (!mic) return false; g.on = true; g.ons++; g.sound = fn; return true; }, deaf: () => { g.on = false; }, ...more,
  });
  g.pass = async (s) => { for (let i = 0; i < s; i++) { g.t += 1000; g.tools.tick(); await null; } await settle(); };
  g.say = async (text, seconds = 1.5) => { g.says = text; g.sound(quiet(0.5)); g.sound(voice(seconds)); g.sound(quiet(0.4)); await settle(); };
  Object.defineProperty(g, 'screen', { get: () => g.drawn.at(-1) });
  return g;
}
const start = (talk = POINTS, more = {}) => ({ kind: 'stage', do: 'open', talk, lang: 'en', ...more });

test('points: nothing listens until the wearer starts it, points tick themselves off, and the end is a report', async () => {
  const g = setUp();
  g.tools.take(start()); assert.match(g.screen, /^Monday update\n4 points, 5 min/); assert.equal(g.ons, 0, 'opening a talk does not switch the microphone on');
  g.tools.tap(); assert.match(g.screen, /Mic starting/); await settle(); assert.match(g.screen, /5:00 left {3}Mic on +0\/4/); assert.equal(g.on, true);
  await g.say('and the budget is tight'); assert.match(g.screen, /1\/4\n> \[ {2}\] Welcome everyone[\s\S]*\[x\] Costs/, 'out of order, and the marker stays');
  await g.say('welcome everyone'); assert.match(g.screen, /2\/4[\s\S]*> \[ {2}\] Revenue/, 'the marker goes to the next open one');
  g.tools.tap(); assert.match(g.screen, /3\/4[\s\S]*> \[ {2}\] Thank/, 'a tap ticks too');
  await g.pass(60); assert.match(g.screen, /4:00 left/);
  g.sound(voice(1)); g.says = 'thank the team';                              // the last words, just before the double tap
  g.tools.close(); assert.equal(g.on, false); assert.match(g.screen, /^Paused/); assert.equal(g.tools.open, 'stage', 'a double tap does not lose the talk'); await settle();
  g.tools.down(); g.tools.tap(); assert.match(g.screen, /^Done: Monday update\nTime: 1:00 of 5:00[\s\S]*Ticked: 4 of 4\nNothing was left out/);
  g.tools.tap(); assert.equal(g.tools.open, 'stage', 'a tap does not throw the report away'); g.tools.close(); assert.equal(g.tools.open, ''); assert.equal(g.home, 1); assert.equal(g.tools.note, '');
});

test('what was heard after the end still gets into the report', async () => {
  let answer; const g = setUp({ post: () => new Promise((r) => { answer = r; }) });
  g.tools.take(start()); g.tools.tap(); await settle();
  g.sound(quiet(0.5)); g.sound(voice(1)); g.tools.close(); g.tools.down(); g.tools.tap(); assert.match(g.screen, /- Thank the team/);
  answer({ text: 'thank the team' }); await settle(); assert.match(g.screen, /Ticked: 1 of 4/); assert.doesNotMatch(g.screen, /- Thank the team/);
});

test('the talk goes on by hand when the microphone does not start or the computer goes away', async () => {
  const g = setUp({ mic: false });
  g.tools.take(start()); g.tools.tap(); await settle(); assert.match(g.screen, /Mic did not start/); g.tools.tap(); assert.match(g.screen, /1\/4/);
  const h = setUp(); h.fails = true;
  h.tools.take(start()); h.tools.tap(); await settle(); await h.say('welcome everyone'); assert.match(h.screen, /Mic on: no computer/); h.tools.tap(); assert.match(h.screen, /1\/4/);
  const s = setUp(); s.tools.take(start()); s.tools.tap(); await settle(); await s.pass(8); assert.match(s.screen, /Mic on: no sound comes/);
});

test('the microphone goes off by itself after a long silence, and says so', async () => {
  const g = setUp();
  g.tools.take(start()); g.tools.tap(); await settle();
  for (let i = 0; i < 299; i++) { g.sound(quiet(0.1)); await g.pass(1); } assert.equal(g.on, true);
  for (let i = 0; i < 3; i++) { g.sound(quiet(0.1)); await g.pass(1); }
  assert.equal(g.on, false); assert.match(g.screen, /Mic off: long silence/); assert.equal(g.tools.open, 'stage');
});

test('another screen, the background and a late yes from the microphone: it never stays on unseen', async () => {
  const g = setUp();
  g.tools.take(start()); g.tools.tap(); await settle(); g.tools.away(); assert.equal(g.on, false); assert.equal(g.tools.open, ''); assert.match(g.tools.note, /Talk paused/);
  g.tools.take({ kind: 'stage', do: 'goOn', lang: 'en' }); assert.match(g.screen, /^Paused/); assert.equal(g.on, false, 'going on is the wearer\'s tap');
  g.tools.tap(); await settle(); assert.equal(g.on, true); assert.match(g.screen, /Mic on/);
  g.tools.rest(); assert.equal(g.on, false); assert.match(g.screen, /^Paused/); const n = g.drawn.length; g.tools.wake(); assert.equal(g.drawn.length, n + 1, 'drawn again when the app is back');
  // paused while the microphone was still starting
  let yes; const late = setUp({ hear: () => new Promise((r) => { yes = r; }) });
  late.tools.take(start()); late.tools.tap(); late.tools.close(); yes(true); await settle(); assert.match(late.screen, /^Paused/);
});

test('the time runs on in a pause, and stops only in a rehearsal', async () => {
  const g = setUp();
  g.tools.take(start()); g.tools.down(); g.tools.tap(); await g.pass(60); assert.match(g.screen, /4:00 left[\s\S]*Mic off/); assert.equal(g.ons, 0);
  g.tools.close(); await g.pass(60); assert.match(g.screen, /^Paused +3:00 left/, 'the people in the room wait too');
  g.tools.tap(); await g.pass(183); assert.match(g.screen, /0:00 left/, 'three seconds are not yet "over"'); await g.pass(57); assert.match(g.screen, /1:00 over/);
  const r = setUp(); r.tools.take(start(POINTS, { rehearse: true })); r.tools.tap(); await settle(); await r.pass(60); r.tools.close(); await r.pass(600); assert.match(r.screen, /4:00 left/); r.tools.tap(); await settle(); assert.match(r.screen, /4:00 left/);
  r.tools.close(); await r.pass(600); r.tools.down(); r.tools.tap(); assert.match(r.screen, /Time: 1:00 of 5:00/, 'nor does the pause before the end count');
});

test('one double tap too many does not lose the talk; it can be left, and a swipe brings it back', async () => {
  const g = setUp(), leave = () => { for (let i = 0; i < 4; i++) g.tools.down(); g.tools.tap(); };
  g.tools.take(start()); g.tools.tap(); await settle(); await g.say('welcome everyone');
  g.tools.close(); g.tools.close(); g.tools.close(); assert.equal(g.tools.open, 'stage'); assert.match(g.screen, /^Paused/);
  leave(); assert.equal(g.tools.open, ''); assert.equal(g.on, false); assert.match(g.tools.note, /^Talk paused$/);
  assert.equal(g.tools.tap(), false, 'a tap still asks a question'); assert.equal(g.tools.down(), true); assert.match(g.screen, /^Paused/); assert.equal(g.on, false);
  assert.match(g.screen, /> Go on \(Mic on\)\n/); g.tools.tap(); await settle(); assert.match(g.screen, /Mic on +1\/4/, 'and what was ticked still is');
  await g.pass(5); g.tools.close(); await g.pass(1); g.tools.close(); assert.equal(g.tools.open, '', 'a second after the pause a double tap leaves'); assert.match(g.tools.note, /^Talk paused$/); assert.equal(g.on, false);
  assert.equal(g.tools.down(), true); g.tools.tap(); await settle();
  g.tools.close(); leave(); g.tools.take({ kind: 'stage', do: 'talks', talks: [{ id: POINTS.id, title: 'Monday update' }], lang: 'en' }); g.tools.close(); assert.match(g.tools.note, /Talk paused/, 'looking at the list keeps it too');
  const none = setUp(); assert.equal(none.tools.down(), false, 'without a paused talk a swipe is the page\'s own');
});

test('a paused talk offers what was on before it: a microphone that went off by itself is named as off', async () => {
  const why = { silence: async (g) => { for (let i = 0; i < 302; i++) { g.sound(quiet(0.1)); await g.pass(1); } g.tools.close(); }, 'the glasses came off': async (g) => { g.tools.rest(); } };
  for (const [note, off] of Object.entries(why)) {
    const g = setUp(); g.tools.take(start()); g.tools.tap(); await settle(); assert.equal(g.on, true); await off(g);
    assert.equal(g.on, false, note); assert.match(g.screen, /> Go on \(Mic off\)\n {3}Go on \(Mic on\)\n/, note); g.tools.tap(); await settle(); assert.equal(g.on, false, note); assert.match(g.screen, /Mic off/);
    g.tools.close(); g.tools.down(); g.tools.tap(); await settle(); assert.equal(g.on, true, 'the wearer can switch it on again'); assert.match(g.screen, /Mic on/);
  }
  const silent = setUp(); silent.tools.take(start()); silent.tools.down(); silent.tools.tap(); silent.tools.close(); assert.match(silent.screen, /> Go on \(Mic off\)\n {3}End/); assert.equal(silent.ons, 0);
});

test('"what do you hold?" names a paused talk, and "forget everything" lets go of it', () => {
  const g = setUp(), hold = { kind: 'touch', do: 'hold', lines: ['In memory: no questions.'], lang: 'en' };
  g.tools.take(start()); g.tools.down(); g.tools.tap(); g.tools.away(); g.tools.take(hold); assert.match(g.screen, /a paused talk \(Monday update\)/);
  g.tools.take({ ...hold, do: 'forget' }); assert.match(g.screen, /Also gone: a paused talk/); assert.equal(g.tools.note, ''); g.tools.close(); assert.equal(g.tools.down(), false);
});

test('a second tap right after the first takes the tick back; later it ticks the next point', async () => {
  const g = setUp(); g.tools.take(start()); g.tools.down(); g.tools.tap();
  g.tools.tap(); assert.match(g.screen, /1\/4/); g.tools.tap(); assert.match(g.screen, /0\/4\n> \[ {2}\] Welcome/);
  g.tools.tap(); await g.pass(3); g.tools.tap(); assert.match(g.screen, /2\/4/);
});

test('a long point is shown in full when it is chosen', () => {
  const g = setUp(), long = 'Explain why the second supplier was late twice this year and what we have agreed with them for the spring';
  g.tools.take(start({ ...POINTS, text: `${long}\nNext` })); g.tools.down(); g.tools.tap();
  assert.ok(g.screen.replace(/\s+/g, ' ').includes(long), g.screen); g.tools.down(); assert.match(g.screen, /\.\.\.\n> \[ {2}\] Next/);
});

test('a script moves with the voice, runs on a little between answers, and stands still when something else is said', async () => {
  const g = setUp(), marked = () => g.screen.split('\n').find((l) => l.startsWith('>'));
  g.tools.take(start({ ...POINTS, kind: 'script', minutes: 0, text: SCRIPT })); g.tools.tap(); await settle(); assert.match(marked(), /Good evening/);
  await g.say('Good evening everyone my name is Alex and I have known the groom since'); assert.match(marked(), /known the groom/);
  await g.say('we were six years old he once drove two hundred miles'); assert.match(marked(), /He once drove/);
  const line = marked(); await g.say('sorry can somebody close that door at the back please'); await g.say('thank you that is much better'); await g.pass(3); assert.equal(marked(), line);
  g.tools.down(); assert.notEqual(marked(), line); g.tools.up(); assert.equal(marked(), line, 'a swipe moves it by hand');
});

test('a rehearsal says the pace and what was not heard', async () => {
  const g = setUp();
  g.tools.take(start({ ...POINTS, kind: 'script', minutes: 1, text: SCRIPT }, { rehearse: true })); assert.match(g.screen, /> Rehearse/); g.tools.tap(); await settle();
  const said = SCRIPT.split('\n'); for (const s of [said[0], said[1], said[4]]) { await g.say(s); await g.pass(10); g.sound(voice(0.2)); await settle(); }
  g.tools.close(); g.tools.down(); g.tools.tap(); await settle();
  assert.doesNotMatch(g.screen, /Nothing was left out/); assert.match(g.screen, /^Rehearsal: Monday update\nTime: 0:30 of 1:00\n\d+ words a minute \((?:slow|good|fast)\)/); assert.match(g.screen, /Not heard:\n- That tells you/);
});

test('a timer or reminder that is up during a talk is a line at the edge of the notes, and comes in full at the pause', async () => {
  for (const [lang, line, up] of [['en', 'Time is up: Pasta', /Time's up[^!]/], ['zh', '时间到：Pasta', /时间到[^：]/], ['zh-Hant', '時間到：Pasta', /時間到[^：]/]]) for (const mic of [true, false]) {
    const g = setUp({ free: () => !g.on });                                // the page: nothing is drawn over the microphone
    g.tools.take({ kind: 'timer', do: 'start', seconds: 10, label: 'pasta', lang }); g.tools.close();
    g.tools.take(start(POINTS, { lang })); if (!mic) g.tools.down(); g.tools.tap(); await g.pass(12);
    assert.equal(g.tools.open, 'stage', 'the notes are not covered'); assert.match(g.screen, /Welcome everyone/); assert.ok(g.screen.split('\n').at(-1).endsWith(line), g.screen);
    g.tools.down(); assert.ok(!g.screen.includes(line), 'gone with the next page turn'); await g.pass(30); assert.ok(!g.screen.includes(line), 'and does not come back');
    g.tools.close(); await g.pass(2); assert.equal(g.tools.open, 'timer'); assert.match(g.screen, up, 'nothing is lost');
    g.tools.tap(); assert.equal(g.tools.open, 'stage');
  }
});

test('a focus session changes on time behind a talk, and says so in the same line', async () => {
  for (const [lang, line] of [['en', 'Time to rest'], ['zh', '休息一下']]) for (const mic of [true, false]) {
    const g = setUp({ free: () => !g.on });
    g.tools.take({ kind: 'focus', do: 'start', work: 1, rest: 1, lang }); g.tools.close();
    g.tools.take(start(POINTS, { lang })); if (!mic) g.tools.down(); g.tools.tap(); await g.pass(62);
    assert.equal(g.tools.open, 'stage', 'the notes are not covered'); assert.ok(g.screen.split('\n').at(-1).endsWith(line), g.screen);
    g.tools.close(); await g.pass(2); assert.equal(g.tools.open, 'focus'); assert.match(g.screen, lang === 'en' ? /Round 1 is done|rest/i : /休息/);
  }
});

test('reminders that are due during a talk are said in that line, each with its time, and are shown after it', async () => {
  const at = new Date(2026, 0, 5, 10, 0).getTime(), words = { sam: 'Call Sam', bo: 'Call Bo' };
  const g = setUp({ answers: { 'app-reminders': { reminders: [{ id: 'sam', at }, { id: 'bo', at }] } }, post: async (name, body) => (name === 'app-due' ? { name: 'Calls', text: words[body.id], lang: 'en' } : {}) });
  g.t = at - 5000; g.tools.take(start()); g.tools.down(); g.tools.tap(); await g.pass(10);
  assert.equal(g.tools.open, 'stage'); assert.match(g.screen, /10:00( AM)? Call Sam +10:00( AM)? Call Bo$/);
  g.tools.tap(); assert.match(g.screen, /1\/4[\s\S]*Call Sam/, 'a line that has only just come stays through a tap');
  g.tools.close(); g.tools.down(); g.tools.tap(); assert.match(g.screen, /^Done/);
  await g.pass(3); assert.equal(g.tools.open, 'app'); assert.match(g.screen, /Call Sam/); g.tools.tap(); await g.pass(3); assert.match(g.screen, /Call Bo/);
});

test('a saved reminder that is due during a talk is said in that line too, and is shown whole after it', async () => {
  const at = new Date(2026, 0, 5, 11, 0).getTime(), g = setUp({ answers: { 'reminders-due': () => ({ due: g.t < at ? [] : [{ id: 'k1', at, label: 'Call the\nclient', lang: 'en', missed: false }, { id: 'k2', at, label: '', hidden: true, lang: 'zh', missed: false }] }) } });
  g.t = at - 15000; g.tools.take(start()); g.tools.down(); g.tools.tap(); await g.pass(5);
  assert.match(g.screen, /Hold: talk|Tap: tick/, 'nothing yet');
  await g.pass(25); assert.equal(g.tools.open, 'stage', 'the notes are not covered');
  assert.match(g.screen.split('\n').at(-1), /^11:00( AM)? Call the client +(上午 ?)?11:00 提醒$/, 'one that may not be read over an open connection keeps its words back');
  g.tools.close(); g.tools.down(); g.tools.tap(); await g.pass(12);
  assert.equal(g.tools.open, 'reminders'); assert.match(g.screen, /^Reminder[^]*Call the/);
});

test('several talks: choose one; one that is gone says so', async () => {
  const g = setUp({ answers: { [`stage-talk?id=${POINTS.id}`]: { talk: POINTS } } });
  const list = { kind: 'stage', do: 'talks', talks: [{ id: 'b'.repeat(12), title: 'Other' }, { id: POINTS.id, title: 'Monday update' }], lang: 'en' };
  g.tools.take(list); g.tools.down(); g.tools.tap(); await settle(); assert.match(g.screen, /4 points/);
  g.tools.take(list); g.tools.tap(); await settle(); assert.match(g.screen, /not there any more/); assert.equal(g.tools.open, '');
});

test('text sent from the computer opens as pages, once, and never over a question or a talk', async () => {
  let free = false, item = { id: 'x1', tool: { kind: 'stage', do: 'text', title: 'Note', text: 'word '.repeat(200), lang: 'en' } };
  const g = setUp({ free: () => free, answers: { 'stage-wait': () => item ?? new Promise(() => {}) } });
  await g.pass(3); assert.equal(g.drawn.length, 0, 'not over the microphone or a question'); assert.equal(g.posts.length, 0, 'and the computer is not told that it is shown');
  free = true; await g.pass(6); assert.match(g.screen, /^Note {2}1\/\d/); assert.deepEqual(g.posts[0], { name: 'stage-got', body: { id: 'x1', glasses: true } });
  g.tools.down(); assert.match(g.screen, /^Note {2}2\//); await g.pass(3); assert.match(g.screen, /^Note {2}2\//, 'the same one does not open twice');
  item = null; g.tools.take(start()); g.tools.down(); g.tools.tap(); await g.pass(2);
  const h = setUp({ answers: { 'stage-wait': () => (h.go ? { id: 'x2', tool: { kind: 'stage', do: 'text', title: 'Late', text: 'hello', lang: 'en' } } : new Promise((r) => { h.release = () => r({ id: 'x2', tool: { kind: 'stage', do: 'text', title: 'Late', text: 'hello', lang: 'en' } }); })) } });
  h.tools.take(start()); h.tools.down(); h.tools.tap(); await h.pass(1); h.go = true; h.release(); await h.pass(5); assert.match(h.screen, /left/, 'the talk stays on the display');
  h.tools.close(); await h.pass(6); assert.match(h.screen, /^Paused/, 'nor over a pause'); h.tools.down(); h.tools.tap(); await h.pass(6); assert.match(h.screen, /^Done/, 'nor over the report');
  h.tools.close(); await h.pass(8); assert.match(h.screen, /^Late/, 'and the text comes after it');
});

test('text sent while a talk waits leaves the talk waiting; one taken back on the computer does not open', async () => {
  const note = { id: 'x3', tool: { kind: 'stage', do: 'text', title: 'Note', text: 'One.\n\n\nTwo.', lang: 'en' } }; let item = null, free = true;
  const g = setUp({ free: () => free, voice: () => false, answers: { 'stage-wait': () => item ?? {} } });
  g.tools.take(start()); g.tools.down(); g.tools.tap(); g.tools.tap(); g.tools.close(); for (let i = 0; i < 3; i++) g.tools.down(); g.tools.tap(); assert.equal(g.tools.open, '');
  item = note; await g.pass(2); assert.match(g.screen, /^Note[^\n]*\nOne\.\n\nTwo\./, 'with the empty line between the paragraphs');
  assert.deepEqual(g.posts[0].body, { id: 'x3', glasses: false }, 'a page without glasses says so');
  g.tools.close(); assert.match(g.screen, /^Note/, 'a double tap in the moment it came was meant for the screen before'); await g.pass(1);
  g.tools.close(); assert.match(g.tools.note, /Talk paused/); g.tools.up(); g.tools.tap(); assert.match(g.screen, /1\/4/);
  const h = setUp({ free: () => free, answers: { 'stage-wait': () => item ?? {} } });
  free = false; await h.pass(3); item = null; free = true; await h.pass(10); assert.equal(h.drawn.length, 0);
});

test('a long text loses nothing when it is broken into lines', () => {
  const plain = (s) => s.replace(/\s+/g, '');
  for (const text of [SCRIPT, 'https://example.com/' + 'x'.repeat(130) + ' and more', '第一季度的收入增长了，不过成本也高了。'.repeat(9), 'a  b\n\n   c', 'Mixed 中文 and English，好的。 '.repeat(8)]) {
    const lines = linesOf(text); assert.equal(plain(lines.map((l) => l.text).join('')), plain(text));
    for (const l of lines) assert.equal(text.slice(l.from, l.from + 3).trim(), l.text.slice(0, 3).trim());
  }
});

test('every screen fits on the display, in each language', async () => {
  const long = 'A very long line that goes on and on until it has to be cut off or broken somewhere', zh = '很长的一行字一直写下去写到屏幕放不下为止所以这里已经很长很长了还要再长一点点才行';
  for (const lang of ['en', 'zh', 'zh-Hant']) for (const line of [long, zh]) for (const kind of ['points', 'script']) {
    const g = setUp();
    g.tools.take({ kind: 'stage', do: 'talks', lang, talks: Array.from({ length: 20 }, (_, i) => ({ id: String(i), title: line })) }); for (let i = 0; i < 20; i++) g.tools.down();
    g.tools.take({ ...start({ ...POINTS, title: line.slice(0, 60), minutes: 600, kind, text: Array(12).fill(line).join('\n') }), lang }); g.tools.tap(); await settle();
    await g.pass(8); for (let i = 0; i < 6; i++) g.tools.down(); g.tools.up(); g.tools.tap(); g.tools.close(); g.tools.down(); g.tools.down(); g.tools.tap(); g.tools.down();
    g.tools.take({ kind: 'stage', do: 'text', title: line, text: Array(40).fill(line).join('\n'), lang }); g.tools.down();
    for (const s of g.drawn) {
      assert.ok(s.split('\n').length <= LINES, `${s.split('\n').length} lines:\n${s}`); assert.ok(Buffer.byteLength(s) <= 999, s);
      for (const l of s.split('\n')) assert.ok(pixelsOf(l) <= 560, `${pixelsOf(l)} wide: ${l}`);
    }
  }
});

// ---- the computer's side ---------------------------------------------------------------
const KEY = 'stage-test-key-0123456789abcdef', here = path.dirname(fileURLToPath(import.meta.url));
let speech, heardWith = [], child, port, dir, log = '';
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-stage-test-'));
  speech = http.createServer((req, res) => { const parts = []; req.on('data', (c) => parts.push(c)); req.on('end', () => { heardWith.push(Buffer.concat(parts).toString('latin1')); res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ text: 'the secret merger budget' })); }); });
  await new Promise((r) => speech.listen(0, '127.0.0.1', r));
  port = await freePort();
  child = spawn(process.execPath, [path.join(here, '..', 'server.mjs')], { env: cleanEnv({ PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'none.env'), START_LM_STUDIO: '0', LLM_URL: 'http://127.0.0.1:9/v1', STT_URL: `http://127.0.0.1:${speech.address().port}/v1`, OPEN_BROWSER: '0' }) });
  child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
  for (let i = 0; i < 200; i++) { try { await fetch(`http://127.0.0.1:${port}/`); return; } catch { await new Promise((r) => setTimeout(r, 50)); } }
  throw new Error(`the bridge did not start:\n${log}`);
});
after(async () => { await stopped(child); speech.close(); fs.rmSync(dir, { recursive: true, force: true }); });
// asked as the phone: a request that came through a proxy is not taken for this computer's own
const call = async (route, body, { phone = false } = {}) => {
  const r = await fetch(`http://127.0.0.1:${port}/k/${KEY}/${route}`, { headers: { ...(phone ? { 'X-Forwarded-For': '192.168.1.9' } : {}), ...(body ? { 'Content-Type': Buffer.isBuffer(body) ? 'application/octet-stream' : 'application/json' } : {}) }, ...(body ? { method: 'POST', body: Buffer.isBuffer(body) ? body : JSON.stringify(body) } : {}) });
  return { status: r.status, json: await r.json().catch(() => null) };
};

test('what was left out is found at once in the longest script, and only up to where the speaker stopped', () => {
  const text = '今天我们来谈谈公司明年的计划和预算。'.repeat(5000), f = scriptFollower(text), from = performance.now();
  f.move(f.words.length); notHeard(text, f); assert.ok(performance.now() - from < 2000, `${performance.now() - from} ms`);
  const g = scriptFollower(SCRIPT); g.heard(SCRIPT.split('\n')[0]); assert.deepEqual(notHeard(SCRIPT, g), []);
});

test('a file that cannot be read is listed and can be deleted, and half a file is cleared away', async () => {
  const folder = path.join(dir, 'kept', 'talks'), id = 'b'.repeat(12);
  fs.mkdirSync(folder, { recursive: true }); fs.writeFileSync(path.join(folder, `${id}.txt`), 'not a talk'); fs.writeFileSync(path.join(folder, `${'c'.repeat(12)}.txt.new`), 'Title: half'); fs.writeFileSync(path.join(folder, 'mine.txt'), 'the owner put this here');
  assert.deepEqual((await call('pc/stage-talks')).json.talks, [{ id, title: `${id}.txt`, bad: true, at: 0 }]); assert.deepEqual(fs.readdirSync(folder).sort(), [`${id}.txt`, 'mine.txt']);
  assert.match((await call('ask-text', { text: 'open my talk' }, { phone: true })).json.reply, /cannot be read.*My things/);
  await call('pc/stage-delete', { id }); assert.deepEqual(fs.readdirSync(folder), ['mine.txt']); fs.rmSync(path.join(folder, 'mine.txt'));
  assert.match((await call('pc/stage-save', { text: '#', kind: 'points' })).json.error, /at least one point/);
});

test('a talk that another program holds is not called gone, is never written over, and a full disk is said plainly', async (t) => {
  const ctx = { folder: fs.mkdtempSync(path.join(dir, 'held-')), zh: false, cfg: {}, script: async (s) => s }, folder = path.join(ctx.folder, 'talks'), { pc, phone } = stage;
  const { id } = await pc['POST stage-save'](ctx, { body: { title: 'Monday', text: 'one\ntwo', kind: 'points' } }), file = path.join(folder, `${id}.txt`), before = fs.readFileSync(file, 'utf8');
  const save = () => pc['POST stage-save'](ctx, { body: { id, title: 'Monday', text: 'other' } }), opened = async () => stage.run(await stage.match('Open my talk', ctx), ctx);
  const free = held(t, file), closed = (e) => e.status === 500 && /cannot be opened.*Close other programs/.test(e.message);
  await assert.rejects(phone['GET stage-talk'](ctx, { query: new URLSearchParams({ id }) }), closed); await assert.rejects(save(), closed);
  assert.match((await opened()).reply, /cannot be read/); assert.equal((await pc['GET stage-talks'](ctx)).talks[0].bad, true); free();
  assert.equal(fs.readFileSync(file, 'utf8'), before);
  fs.writeFileSync(file, utf16(before)); assert.equal((await opened()).tool.talk.title, 'Monday', 'saved by a Windows editor');
  const room = fullDisk(t); await assert.rejects(save(), { status: 500, message: 'The disk is full. Free some space, then try again.' }); room();
  assert.deepEqual(fs.readdirSync(folder), [`${id}.txt`]);
  // the folder itself cannot be looked into
  fs.rmSync(folder, { recursive: true }); fs.writeFileSync(folder, 'a file in its place');
  await assert.rejects(pc['GET stage-talks'](ctx), /talks cannot be opened/); await assert.rejects(opened(), /talks cannot be opened/); assert.match(stage.held(ctx).en, /cannot be opened/);
  assert.equal(await stage.match('open the budget talk', ctx), null, 'an ordinary question goes on');
});

test('talks are kept as files, opened by voice, changed and deleted, and only this computer may do that', async () => {
  assert.match((await call('ask-text', { text: 'open my talk' }, { phone: true })).json.reply, /no talks yet[\s\S]*My things/);
  const { json: { id } } = await call('pc/stage-save', { title: 'Merger  plan', kind: 'points', minutes: 7, text: '- One\r\n- Two\n' });
  assert.equal(fs.readFileSync(path.join(dir, 'kept', 'talks', `${id}.txt`), 'utf8'), 'Title: Merger plan\nKind: points\nMinutes: 7\n\n- One\n- Two\n');
  const asked = await call('ask-text', { text: 'rehearse my talk' }, { phone: true });
  assert.deepEqual(asked.json.tool, { kind: 'stage', do: 'open', rehearse: true, lang: 'en', talk: { id, title: 'Merger plan', kind: 'points', minutes: 7, text: '- One\n- Two' } });
  await call('pc/stage-save', { title: '合併計劃', kind: 'script', text: '大家好，歡迎你們。' });
  assert.equal((await call('ask-text', { text: 'open my talk' }, { phone: true })).json.tool.do, 'talks'); assert.equal((await call('ask-text', { text: 'open the merger talk' }, { phone: true })).json.tool.talk.id, id);
  assert.equal((await call('ask-text', { text: '打开合并计划的演讲' }, { phone: true })).json.tool.talk.heardAs, '大家好，欢迎你们。', 'the text as speech comes back');
  for (const [route, body] of [['pc/stage-talks'], ['pc/stage-save', { text: 'x' }], ['pc/stage-delete', { id }], ['pc/stage-send', { text: 'x' }]]) assert.equal((await call(route, body, { phone: true })).status, 404, `${route} from the phone`);
  assert.equal((await call(`do/stage-talk?id=${encodeURIComponent('../../x')}`, null, { phone: true })).status, 404); assert.equal((await call('pc/stage-delete', { id: '../../../x' })).status, 404);
  assert.match((await call('pc/stage-save', { text: '  \n ' })).json.error, /no text yet/); assert.match((await call('pc/stage-save', { text: 'x'.repeat(100_001) })).json.error, /too long/); assert.match((await call('pc/stage-save', { text: 'x', minutes: 'soon' })).json.error, /Minutes/);
  await call('pc/stage-save', { id, title: 'Changed', text: 'One' }); assert.equal((await call('pc/stage-talks')).json.talks.length, 2);
  assert.match(JSON.stringify((await call('ask-text', { text: 'what do you hold about me' }, { phone: true })).json), /2 talks on disk, to delete under My things/);
  for (const t of (await call('pc/stage-talks')).json.talks) await call('pc/stage-delete', { id: t.id });
  assert.deepEqual(fs.readdirSync(path.join(dir, 'kept', 'talks')), []); assert.equal((await call('pc/stage-save', { id, text: 'x' })).status, 404, 'a deleted talk does not come back');
});

test('the sound of a talk becomes words on this computer; neither is logged or kept', async () => {
  const sound = Buffer.from(voice(1.5).buffer), speaking = Buffer.concat([Buffer.from(quiet(1).buffer), sound]);
  assert.deepEqual((await call('do/stage-hear?lang=other', speaking, { phone: true })).json, { text: 'the secret merger budget' }); assert.doesNotMatch(heardWith.at(-1), /name="language"\r\n\r\nzh/);
  await call('do/stage-hear?lang=zh', speaking, { phone: true }); assert.match(heardWith.at(-1), /name="language"\r\n\r\nzh/);
  const n = heardWith.length; assert.deepEqual((await call('do/stage-hear', Buffer.from(quiet(2).buffer), { phone: true })).json, { text: '' }); assert.equal(heardWith.length, n, 'silence is not handed to the speech model');
  assert.equal((await call('do/stage-hear', Buffer.alloc(32000 * 40), { phone: true })).status, 413);
  assert.doesNotMatch(log, /secret merger/); assert.deepEqual(fs.readdirSync(dir, { recursive: true }).filter((f) => /wav|hear/.test(f)), []);
});

test('text sent to the glasses waits for them, is handed over at once, and is forgotten when it is shown', async () => {
  const waiting = call('do/stage-wait', null, { phone: true });
  await new Promise((r) => setTimeout(r, 100));
  const { json: { id } } = await call('pc/stage-send', { text: 'Read this secret merger note.' }), got = await waiting;
  assert.equal(got.json.id, id); assert.deepEqual(got.json.tool, { kind: 'stage', do: 'text', title: 'From the computer', text: 'Read this secret merger note.', lang: 'en' });
  assert.equal((await call(`pc/stage-sent?id=${id}`)).json.state, 'waiting'); assert.equal((await call('do/stage-wait', null, { phone: true })).json.id, id, 'until the page says it is shown, it can be fetched again');
  await call('do/stage-got', { id, glasses: false }, { phone: true }); assert.equal((await call(`pc/stage-sent?id=${id}`)).json.state, 'page'); assert.equal((await call('do/stage-wait', null, { phone: true })).json.id, id, 'a page without glasses does not use it up');
  await call('do/stage-got', { id, glasses: true }, { phone: true }); assert.equal((await call(`pc/stage-sent?id=${id}`)).json.state, 'shown');
  const second = (await call('pc/stage-send', { text: 'Two' })).json.id; assert.equal((await call(`pc/stage-sent?id=${id}`)).json.state, 'gone'); await call('pc/stage-unsend', { id: second }); assert.equal((await call(`pc/stage-sent?id=${second}`)).json.state, 'gone');
  assert.doesNotMatch(log, /secret merger/); assert.ok(!fs.existsSync(path.join(dir, 'kept', 'talks')) || !fs.readdirSync(path.join(dir, 'kept', 'talks')).length);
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

test('a talk saved in one window is not written over by a window opened before', async (t) => {
  t.after(() => { delete globalThis.document; });
  const ctx = { folder: fs.mkdtempSync(path.join(dir, 'windows-')) }, stored = async () => (await stage.pc['GET stage-talks'](ctx)).talks[0].text;
  await stage.pc['POST stage-save'](ctx, { body: { title: 'Monday', kind: 'points', text: 'one' } });
  const a = thingsWindow(talks, stage, ctx), b = thingsWindow(talks, stage, ctx);
  await a.open(); await b.open();
  await b.press('Change'); b.box.querySelector('textarea').value = 'one\nfrom B'; await b.press('Save'); assert.equal(await stored(), 'one\nfrom B');
  await a.press('Change'); await a.press('Save');
  assert.equal(await stored(), 'one\nfrom B'); assert.match(a.box.textContent, /changed somewhere else/); assert.equal(a.box.querySelector('textarea').value, 'one', 'what A has stays in the form');
  await a.press('Save'); assert.equal(await stored(), 'one', 'a second Save is meant');
});

test('timers that are due in a talk are each named, and under a script they are a dim line at the lower edge', async () => {
  const g = setUp();
  for (const [seconds, label] of [[30, 'take the roast out of the oven before it burns'], [60, 'pasta']]) g.tools.behind({ kind: 'timer', do: 'start', lang: 'en', seconds, label });
  g.tools.take(start({ ...POINTS, kind: 'script', text: SCRIPT })); g.tools.tap(); await settle(); await g.pass(61);
  assert.match(g.screen.split('\n').at(-1), /^Time is up: Take.*\.\.\. {3}Time is up: Pasta$/);
  const drawn = g.drawn.length; assert.ok(drawn);
});

test('a line does not end a paragraph with a scrap, and one note has no page count', async () => {
  const zh = linesOf('有一次他冒着大雪开了两百公里，只为给我送一把备用钥匙。', 500);
  assert.ok(pixelsOf(zh.at(-1).text) > 60, zh.at(-1).text);
  const g = setUp({ answers: { 'stage-wait': () => ({ id: 'n1', tool: { kind: 'stage', do: 'text', title: 'Note', text: 'Door code 4711.', lang: 'en' } }) } });
  await g.pass(3); assert.match(g.screen, /^Note\nDoor code/);
});
