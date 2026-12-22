// What CanUEven itself draws around a question: the first screen, "Listening" and "Thinking", as one
// family. Shapes for paint.js and the places on the display. The words version of each stays in
// app.html and card.js: it is shown where the glasses take no pictures, and on the phone.
//
// Listening and Thinking are one page: a sign and one large word in a single picture, ordinary text
// under it (the words heard so far, an app's question, the question asked) and the line with the
// touches. The texts are there as fast as ever, and only the one picture follows. Until the glasses have
// taken it, "Listening..." stands in the line with the touches (hear): the microphone is never on without a word.
import { WORDS, linesOf } from './card.js';
import { keys } from './menu.js';
import { widthOf } from './text.js';

export const VOICE = [{ x: 0, y: 4, w: 288, h: 112, id: 21, name: 'sign' }];
export const VOICE_TEXT = { yPosition: 122, height: 128 };
export const VOICE_LINES = 4;              // lines of text under the sign

/** The last lines of a text that still grows, or the first ones of a text that is read from its start. */
export function fewLines(text, { end = false } = {}) {
  const lines = linesOf(String(text ?? '').trim());
  if (lines.length <= VOICE_LINES) return lines.join('');
  return end ? `...${lines.slice(1 - VOICE_LINES).join('').trimStart()}` : `${lines.slice(0, VOICE_LINES).join('').trimEnd().replace(/[\s.,;:]+$/, '')}...`;
}

const RING = [64, 60, 46], MIC = [64, 60];
/** A microphone in a ring: the sign that it is on. */
export function listenShapes(word) {
  return [{ circle: RING, line: 5, width: 3 }, { icon: 'mic', at: MIC, size: 60, width: 4 }, { text: word, at: [128, 60], size: 34, bold: true, room: 154 }];
}
/** A ring that goes round slowly. beat: how many steps it has made. */
export function thinkShapes(word, beat = 0) {
  const from = (beat * 60) % 360;
  return [{ circle: [64, 60, 40], line: 3, width: 8 }, { arc: [64, 60, 40, from, from + 80], line: 13, width: 8 }, { text: word, at: [128, 60], size: 34, bold: true, light: 13, room: 154 }];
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

// The first screen and the short messages are one picture over the whole display. Its sign stands exactly where
// the one of "Listening" does (VOICE), so that a tap lights it up.
const down = ([x, y, ...rest]) => [x, y + VOICE[0].y, ...rest];
const quiet = (icon, light = 6) => [{ circle: down(RING), line: 3, width: 3 }, { icon, at: down(MIC), size: 60, width: 4, light }];
/** The first screen: the time, what runs on behind it, and one thing to say. notes: [{ text, opens }], two at
 *  most. The first one is the one a swipe down opens: bright, with an arrow. */
export function homeShapes({ time, status, notes = [], idea = '' }) {
  // a long first line is smaller: its end says when, or how many
  const two = notes.length > 1, high = widthOf(notes[0]?.text ?? '') > 33 ? 22 : 26, y = two ? 82 : notes.length ? 94 : 112;
  return [
    { text: status, at: [16, 22], size: 20, light: 6, room: 420 },
    { text: time, at: [14, y], size: two ? 76 : notes.length ? 88 : 104, bold: true, room: 548 },
    ...notes.flatMap(({ text, opens }, i) => {
      const at = two ? 170 + i * 40 : 186, first = i === 0 && opens;
      return [first ? { icon: 'down', at: [24, at], size: 24, width: 3 } : { circle: [24, at, 4], fill: 6 }, { text, at: [46, at], size: first ? high : 22, light: first ? 15 : 7, room: 514 }];
    }),
    ...(idea ? [{ text: idea, at: [16, 226], size: 22, light: 8, room: 544 }] : []),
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
 *  words go stands above it when that is not only this computer. */
export function firstPicture({ lang, kind = 0, words }) {
  const w = HOME[lang] ?? HOME.en;
  return { words, bottom: keys(lang, 'talk', 'leave'), shapes: [
    ...(kind ? [{ text: w.status[kind], at: [128, 15], size: 20, light: 6, room: 432 }] : []),
    ...quiet('mic', 7), { text: w.tap, at: [128, kind ? 68 : 64], size: 46, bold: true, room: 440 }, { text: w.like, at: [128, 136], size: 28, light: 13, room: 440 },
  ] };
}
/** Two people, two languages, before the first word: names dim, what to do large, one or two sentences small under it. */
export const pairPicture = ({ lang, names, large, lines, words }) => ({ words, bottom: keys(lang, 'talk', 'end'), shapes: [
  { text: names, at: [16, 22], size: 20, light: 6, room: 544 }, { text: large, at: [16, 92], size: 38, bold: true, room: 544, lines: 2 },
  { text: lines[0], at: [16, 162], size: 22, light: 8, room: 544 }, ...(lines[1] ? [{ text: lines[1], at: [16, 214], size: 20, light: 8, room: 544, lines: 3 }] : []),
] });
/** Nothing was heard, or there is nothing yet: one large line beside a microphone that is off. which: 'nothing', 'short' or
 *  'noAnswer' (card.js); hint: small text under it. */
export function shortPicture({ lang, which, hint = '', words }) {
  return { words, home: true, bottom: keys(lang, which === 'noAnswer' ? 'talk' : 'again', 'close'), shapes: [...quiet('micOff'), { text: voiceWords(lang)[which], at: [128, 64], size: 36, bold: true, room: 440, lines: 2 },
    ...(hint ? [{ text: hint, at: [16, 164], size: 22, light: 8, room: 544, lines: 2 }] : [])] };
}
