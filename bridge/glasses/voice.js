// What CanUEven itself draws around a question: the first screen, "Listening" and "Thinking", as one
// family. Shapes for paint.js and the places on the display. The words version of each stays in
// app.html and card.js: it is shown where the glasses take no pictures, and on the phone.
//
// Listening and Thinking are one page: a sign and one large word in a single picture, ordinary text
// under it (the words heard so far, an app's question, the question asked) and the line with the
// touches. The texts are there as fast as ever, and only the one picture follows.
import { WORDS, linesOf } from './card.js';

export const VOICE = [{ x: 0, y: 4, w: 288, h: 112, id: 21, name: 'sign' }];
export const VOICE_TEXT = { yPosition: 122, height: 128 };
export const VOICE_LINES = 4;              // lines of text under the sign

/** The last lines of a text that still grows, or the first ones of a text that is read from its start. */
export function fewLines(text, { end = false } = {}) {
  const lines = linesOf(String(text ?? '').trim());
  if (lines.length <= VOICE_LINES) return lines.join('');
  return end ? `...${lines.slice(1 - VOICE_LINES).join('').trimStart()}` : `${lines.slice(0, VOICE_LINES).join('').trimEnd().replace(/[\s.,;:]+$/, '')}...`;
}

/** A microphone in a ring: the sign that it is on. */
export function listenShapes(word) {
  return [{ circle: [64, 60, 46], line: 5, width: 3 }, { icon: 'mic', at: [64, 60], size: 60, width: 4 }, { text: word, at: [128, 60], size: 34, bold: true, room: 154 }];
}
/** A ring that goes round slowly. beat: how many steps it has made. */
export function thinkShapes(word, beat = 0) {
  const from = (beat * 60) % 360;
  return [{ circle: [64, 60, 40], line: 3, width: 8 }, { arc: [64, 60, 40, from, from + 80], line: 13, width: 8 }, { text: word, at: [128, 60], size: 34, bold: true, light: 13, room: 154 }];
}

/** The first screen: the time, what runs on behind it, and one thing to say. notes: lines, the first ones are shown. */
export function homeShapes({ time, status, notes = [], idea = '' }) {
  const few = notes.slice(0, 2), y = few.length > 1 ? 82 : few.length ? 98 : 112;
  return [
    { text: status, at: [16, 22], size: 20, light: 6, room: 420 },
    { text: time, at: [14, y], size: few.length > 1 ? 76 : few.length ? 88 : 104, bold: true, room: 548 },
    ...few.flatMap((n, i) => { const at = 168 + (i - (few.length - 1)) * 32; return [{ circle: [22, at, 5], fill: 13 }, { text: n, at: [40, at], size: 24, light: 13, room: 520 }]; }),
    ...(idea ? [{ text: idea, at: [16, 226], size: 22, light: 8, room: 544 }] : []),
  ];
}

const HOME = {
  en: { status: ['Local AI', 'Cloud AI', 'Local AI with Work IQ'], ideas: ['Say: Open Time Plan', 'Say: Make me an app that tracks my time', 'Say: What can you do?', 'Say: Set a timer for ten minutes', 'Say: Show my apps', 'Say: Shopping list with milk and eggs'], talk: 'Tap: talk', leave: 'Double tap: leave' },
  zh: { status: ['本地 AI', '云端 AI', '本地 AI 和 Work IQ'], ideas: ['可以说：打开两小时计划', '可以说：给我做一个记录时间的应用', '可以说：你能做什么', '可以说：十分钟计时', '可以说：我的应用', '可以说：购物清单，牛奶和鸡蛋'], talk: '轻点：说话', leave: '点两下：离开' },
  'zh-Hant': { status: ['本地 AI', '雲端 AI', '本地 AI 和 Work IQ'], ideas: ['可以說：打開兩小時計劃', '可以說：給我做一個記錄時間的應用', '可以說：你能做什麼', '可以說：十分鐘計時', '可以說：我的應用', '可以說：購物清單，牛奶和雞蛋'], talk: '輕點：說話', leave: '點兩下：離開' },
};
/** kind: 0 on this computer, 1 a cloud service, 2 with Work IQ. nth: which idea. back: the line about the last answer, or ''. */
export function homePicture({ lang, kind = 0, time, notes = [], nth = 0, back = '', words }) {
  const w = HOME[lang] ?? HOME.en;
  return { words, bottom: [w.talk, back || w.leave].join('   '), shapes: homeShapes({ time, status: w.status[kind], notes, idea: w.ideas[nth % w.ideas.length] }) };
}
export const voiceWords = (lang) => (WORDS[lang] ?? WORDS.en).voice;
