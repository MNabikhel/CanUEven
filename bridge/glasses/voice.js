// What CanUEven itself draws around a question: the first screen, "Listening" and "Thinking", as one
// family, with the numbers of lens.js. Shapes for paint.js and the places on the display. The words version of each stays in
// app.html and card.js: it is shown where the glasses take no pictures, and on the phone.
//
// Listening and Thinking are one page: a sign and one large word in a small picture, ordinary text
// under it (the words heard so far, an app's question, the question asked) and the line with the
// touches. The texts are there as fast as ever, and only the one picture follows. Until the glasses have
// taken it, "Listening..." stands in the line with the touches (hear): the microphone is never on without a word.
import { WORDS, linesOf } from './card.js';
import { keys } from './menu.js';
import { L, T, quiet, ring, sign, SIGN, MARK } from './lens.js';
import { linesOfBold, clockShapes } from './pick.js';
import { homeKeys, whereWords } from './day.js';
export { dayPicture, homeKeys, offWords } from './day.js';

/** The sign with its word, and what of a long word does not fit beside it: that second one stays empty, and is not sent, for the others. */
export const VOICE = [{ x: 16, y: 44, w: 288, h: 90, id: 21, name: 'sign' }, { x: 304, y: 44, w: 256, h: 90, id: 22, name: 'word' }];
export const VOICE_TEXT = { yPosition: 138, height: 112 };
export const VOICE_LINES = 4;              // lines of text under the sign

/** The last lines of a text that still grows, or the first ones of a text that is read from its start. */
export function fewLines(text, { end = false } = {}) {
  const lines = linesOf(String(text ?? '').trim());
  if (lines.length <= VOICE_LINES) return lines.join('');
  return end ? `...${lines.slice(1 - VOICE_LINES).join('').trimStart()}` : `${lines.slice(0, VOICE_LINES).join('').trimEnd().replace(/[\s.,;:]+$/, '')}...`;
}

const Z = L.size, ROOM = L.right - L.sign;
const word = (text) => T(text, L.sign, L.row, Z.title, { room: ROOM });
/** A microphone in a bright ring: the sign that it is on. */
export const listenShapes = (text) => [...sign('mic'), word(text)];
/** A ring that goes round slowly. beat: how many steps it has made. */
export function thinkShapes(text, beat = 0) {
  const from = (beat * 60) % 360, { x, y, r } = SIGN;
  return [...ring(0, SIGN), { arc: [x, y, r, from, from + 80], line: L.on, width: L.share }, word(text)];
}
export const voiceWords = (lang) => (WORDS[lang] ?? WORDS.en).voice;
/** The screen while the microphone is on: the same in every tool. main: what the other person or CanUEven said.
 *  by: what a touch does, by its names in TOUCH (menu.js). */
export function listenScreen(lang, main, ...by) {
  const w = voiceWords(lang);
  return { shapes: listenShapes(w.listening), main: fewLines(main), hear: w.hear, bottom: keys(lang, ...by) };
}
/** The moment before: the microphone is starting and may be on already, which only a word says. No sign: the one of
 *  "Listening" would have to wait until the glasses had taken this one. */
export const startScreen = (lang, main, ...by) => ({ shapes: [], main: fewLines(main), bottom: `${voiceWords(lang).starting}   ${keys(lang, ...by)}` });
/** And while something is worked out. word: 'thinking' or 'translating'. */
export const thinkScreen = (lang, main, beat, word, ...by) => ({ shapes: thinkShapes(voiceWords(lang)[word], beat), main: fewLines(main), bottom: keys(lang, ...by) });

// The first screen and the short messages are one picture over the whole display. Their sign stands exactly where
// the one of "Listening" does, so that a tap lights it up.
const status = (text) => quiet(text, L.left, L.top, Z.small, { room: 420 });
/** The first screen: the time, always at one place and of one size, what runs on behind it, and one thing to say. notes:
 *  [{ text, opens }], two at most. The first one is the one a swipe down opens: bright, with an arrow. */
export function homeShapes({ time, status: where, notes = [], idea = '' }) {
  const room = L.right - L.mark;
  return [
    ...(where ? [status(where)] : []), ...clockShapes(time),
    ...notes.flatMap(({ text, opens }, i) => {
      // a long line is smaller: its end says when, or how many
      const y = 184 + i * 36, first = i === 0 && opens, size = linesOfBold(text, Z.text, room) > 1 ? Z.small : Z.text;
      return [...(first ? [{ icon: 'down', at: [MARK, y], size: L.icon.mark, width: L.line, light: L.on }] : []), (first ? T : quiet)(text, L.mark, y, size, { room })];
    }),
    ...(idea ? [quiet(idea, L.left, 220, Z.text, { room: L.wide })] : []),
  ];
}

// The second of the ideas needs an AI, and is left out while none is chosen. noAi: what someone new is told then.
const HOME = {
  en: { ideas: ['Say: Open Time Plan', 'Say: Make me an app that tracks my time', 'Say: What can you do?', 'Say: Set a timer for ten minutes', 'Say: Shopping list with milk and eggs'], tap: 'Tap and ask', like: 'Why is the sky blue?', noAi: { tap: 'Tap and say', like: 'Set a timer for five minutes' } },
  zh: { ideas: ['可以说：打开两小时计划', '可以说：给我做一个记录时间的应用', '可以说：你能做什么', '可以说：十分钟计时', '可以说：购物清单，牛奶和鸡蛋'], tap: '轻点提问', like: '天空为什么是蓝色的？', noAi: { tap: '轻点说话', like: '定一个五分钟的计时器' } },
  'zh-Hant': { ideas: ['可以說：打開兩小時計畫', '可以說：給我做一個記錄時間的應用', '可以說：你能做什麼', '可以說：十分鐘計時', '可以說：購物清單，牛奶和雞蛋'], tap: '輕點提問', like: '天空為什麼是藍色的？', noAi: { tap: '輕點說話', like: '定一個五分鐘的計時器' } },
};
/** The first screen when nothing is known of the day; else dayPicture (day.js) stands in its place. kind and off: as in whereWords
 *  there. nth: which idea. */
export function homePicture({ lang, kind = 0, time, notes = [], nth = 0, answer = false, off = false, words }) {
  const w = HOME[lang] ?? HOME.en, ideas = off ? w.ideas.filter((_, i) => i !== 1) : w.ideas;
  return { words, bottom: homeKeys(lang, { notes, answer, off }), shapes: homeShapes({ time, status: whereWords(lang, kind, off), notes, idea: notes.length || off === true ? '' : ideas[nth % ideas.length] }) };
}
/** The very first screen, for someone who has not asked anything yet: what to do, and what to ask. Where the
 *  words go stands above it when that is not only this computer, or that no AI is chosen yet (off: 'ai'): then it names a
 *  sentence that needs none. lit: here the touches are what there is to do. */
export function firstPicture({ lang, kind = 0, off = false, words }) {
  const own = HOME[lang] ?? HOME.en, w = off ? own.noAi : own;
  return { words, lit: true, bottom: keys(lang, 'talk', 'leave'), shapes: [...(kind || off ? [status(whereWords(lang, kind, off))] : []), ...sign('mic'), word(w.tap), quiet(w.like, L.sign, 152, Z.text, { room: ROOM })] };
}
/** Two people, two languages, before the first word: names dim, what to do large, one or two sentences small under it. */
export const pairPicture = ({ lang, names, large, lines, words }) => {
  const two = Math.min(2, linesOfBold(large, Z.title, L.wide)), y = 74 + two * 22;
  return { words, bottom: keys(lang, 'talk', 'end'), shapes: [
    quiet(names, L.left, L.top, Z.small, { room: L.wide }), T(large, L.left, y, Z.title, { room: L.wide, lines: 2 }),
    quiet(lines[0], L.left, y + two * 22 + 20, Z.text, { room: L.wide }), ...(lines[1] ? [quiet(lines[1], L.left, 212, Z.small, { room: L.wide, lines: 3 })] : []),
  ] };
};
/** Nothing was heard, there is nothing yet, or the computer is away: one large line beside a microphone that is off. Or the computer
 *  is back, or an AI is there now: beside the one of the first screen, since a tap talks. which: 'nothing', 'short', 'noAnswer',
 *  'noConnection', 'connected' or 'aiReady' (card.js); hint: small text under it; by: what a touch does, where that is not to try again. */
export function shortPicture({ lang, which, hint = '', words, by = [which === 'noAnswer' ? 'talk' : 'again', 'close'] }) {
  const text = voiceWords(lang)[which], two = Math.min(2, linesOfBold(text, Z.title, ROOM));
  return { words, home: true, bottom: keys(lang, ...by), shapes: [...(['connected', 'aiReady'].includes(which) ? sign('mic') : sign('micOff', false)), T(text, L.sign, L.row + (two - 1) * 22, Z.title, { room: ROOM, lines: 2 }),
    ...(hint ? [quiet(hint, L.sign, two > 1 ? 188 : 166, Z.text, { room: ROOM, lines: 3 })] : [])] };
}
