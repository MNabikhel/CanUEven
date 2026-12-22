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
import { linesOfBold } from './pick.js';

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
    status(where), T(time, L.left - L.ink.hero, 96, Z.hero, { room: 548 }),
    ...notes.flatMap(({ text, opens }, i) => {
      // a long line is smaller: its end says when, or how many
      const y = 184 + i * 36, first = i === 0 && opens, size = linesOfBold(text, Z.text, room) > 1 ? Z.small : Z.text;
      return [...(first ? [{ icon: 'down', at: [MARK, y], size: L.icon.mark, width: L.line, light: L.on }] : []), (first ? T : quiet)(text, L.mark, y, size, { room })];
    }),
    ...(idea ? [quiet(idea, L.left, 220, Z.text, { room: L.wide })] : []),
  ];
}

const HOME = {
  en: { status: ['Local AI', 'Cloud AI', 'Local AI with Work IQ'], ideas: ['Say: Open Time Plan', 'Say: Make me an app that tracks my time', 'Say: What can you do?', 'Say: Set a timer for ten minutes', 'Say: Shopping list with milk and eggs'], tap: 'Tap and ask', like: 'Why is the sky blue?' },
  zh: { status: ['本地 AI', '云端 AI', '本地 AI 和 Work IQ'], ideas: ['可以说：打开两小时计划', '可以说：给我做一个记录时间的应用', '可以说：你能做什么', '可以说：十分钟计时', '可以说：购物清单，牛奶和鸡蛋'], tap: '轻点并提问', like: '天空为什么是蓝色的？' },
  'zh-Hant': { status: ['本地 AI', '雲端 AI', '本地 AI 和 Work IQ'], ideas: ['可以說：打開兩小時計劃', '可以說：給我做一個記錄時間的應用', '可以說：你能做什麼', '可以說：十分鐘計時', '可以說：購物清單，牛奶和雞蛋'], tap: '輕點並提問', like: '天空為什麼是藍色的？' },
};
/** What the touches do on the first screen. notes: as in homeShapes; answer: is there a last answer to go back to. */
export function homeKeys(lang, { notes = [], answer = false } = {}) {
  // a picture in use says in its own line what a double tap does
  return keys(lang, 'talk', notes[0]?.opens ? 'first' : 'apps', answer ? 'answer' : notes.some((n) => n.ends) ? '' : 'leave');
}
/** kind: 0 on this computer, 1 a cloud service, 2 with Work IQ. nth: which idea. */
export function homePicture({ lang, kind = 0, time, notes = [], nth = 0, answer = false, words }) {
  const w = HOME[lang] ?? HOME.en;
  return { words, bottom: homeKeys(lang, { notes, answer }), shapes: homeShapes({ time, status: w.status[kind], notes, idea: notes.length ? '' : w.ideas[nth % w.ideas.length] }) };
}
/** The very first screen, for someone who has not asked anything yet: what to do, and what to ask. Where the
 *  words go stands above it when that is not only this computer. lit: here the touches are what there is to do. */
export function firstPicture({ lang, kind = 0, words }) {
  const w = HOME[lang] ?? HOME.en;
  return { words, lit: true, bottom: keys(lang, 'talk', 'leave'), shapes: [...(kind ? [status(w.status[kind])] : []), ...sign('mic'), word(w.tap), quiet(w.like, L.sign, 152, Z.text, { room: ROOM })] };
}
/** Two people, two languages, before the first word: names dim, what to do large, one or two sentences small under it. */
export const pairPicture = ({ lang, names, large, lines, words }) => {
  const two = Math.min(2, linesOfBold(large, Z.title, L.wide)), y = 74 + two * 22;
  return { words, bottom: keys(lang, 'talk', 'end'), shapes: [
    quiet(names, L.left, L.top, Z.small, { room: L.wide }), T(large, L.left, y, Z.title, { room: L.wide, lines: 2 }),
    quiet(lines[0], L.left, y + two * 22 + 20, Z.text, { room: L.wide }), ...(lines[1] ? [quiet(lines[1], L.left, 212, Z.small, { room: L.wide, lines: 3 })] : []),
  ] };
};
/** Nothing was heard, or there is nothing yet: one large line beside a microphone that is off. which: 'nothing', 'short' or
 *  'noAnswer' (card.js); hint: small text under it. */
export function shortPicture({ lang, which, hint = '', words }) {
  const text = voiceWords(lang)[which], two = Math.min(2, linesOfBold(text, Z.title, ROOM));
  return { words, home: true, bottom: keys(lang, which === 'noAnswer' ? 'talk' : 'again', 'close'), shapes: [...sign('micOff', false), T(text, L.sign, L.row + (two - 1) * 22, Z.title, { room: ROOM, lines: 2 }),
    ...(hint ? [quiet(hint, L.sign, two > 1 ? 188 : 166, Z.text, { room: ROOM, lines: 3 })] : [])] };
}
