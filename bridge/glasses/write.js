// "How do you write thank you in Chinese?": the characters large with how they are said, and on
// a tap one character stroke by stroke, to copy with a pen.
import { character, readStrokes, bigWords, LINE } from './draw.js';
import { makePicture } from './raster.js';
import { cut, wrap, widthOf, inLanguage, LINE_WIDTH } from './text.js';

const WORDS = {
  en: { keys: 'Tap: stroke by stroke', leave: 'Double tap: close', stroke: 'Stroke {n} of {all}', of: 'Character {n} of {all}',
    next: 'Tap: next stroke', nextOne: 'Tap: next character', done: 'Tap: back to the word', back: 'Up: one stroke back', down: 'Down: next character', byAi: 'The AI translated this and can be wrong.' },
  zh: { keys: '轻点：看笔顺', leave: '点两下：关闭', stroke: '第 {n} 笔，共 {all} 笔', of: '第 {n} 个字，共 {all} 个',
    next: '轻点：下一笔', nextOne: '轻点：下一个字', done: '轻点：回到整个词', back: '上滑：退回一笔', down: '下滑：下一个字', byAi: '由 AI 翻译，可能有错。' },
  'zh-Hant': { keys: '輕點：看筆順', leave: '點兩下：關閉', stroke: '第 {n} 筆，共 {all} 筆', of: '第 {n} 個字，共 {all} 個',
    next: '輕點：下一筆', nextOne: '輕點：下一個字', done: '輕點：回到整個詞', back: '上滑：退回一筆', down: '下滑：下一個字', byAi: '由 AI 翻譯，可能有錯。' },
};
const fill = (s, n, all) => s.replace('{n}', n).replace('{all}', all);

export default {
  kind: 'write',
  create({ open }) {
    let word = null, at = -1, stroke = 0;  // at: the character that is being written, or -1 for the whole word
    const t = () => inLanguage(WORDS, word.lang);
    /** Draws one character; one that the computer has no strokes for comes from the phone's own letters. */
    const put = (picture, c, x, y, side, how) => {
      if (c.strokes.length) return character(picture, c.strokes, x, y, side, how);
      const big = bigWords(c.ch, side, side);
      if (big) for (let b = 0; b < big.h; b++) for (let a = 0; a < side; a++) picture.light[(y + b) * picture.w + x + a] = big.light[b * side + a];
      return picture;
    };
    const canWrite = () => word.chars.some((c) => c.strokes.length);
    function whole() {
      const n = word.chars.length, side = n === 1 ? 180 : n <= 4 ? 136 : 68, said = word.chars.map((c) => c.say).join(' ');
      const keys = [...(word.byAi ? [t().byAi] : []), ...(canWrite() ? [`${t().keys}   ${t().leave}`] : [t().leave])];
      const top = [cut(word.meaning, LINE_WIDTH), ...(word.mark ? [word.mark] : [])];
      const y = 4 + top.length * LINE + (n <= 4 ? 0 : 24), high = Math.min(side, 288 - 4 - (keys.length + 1) * LINE - 6 - y), under = y + high + 6;
      const cell = n === 1 ? high : n <= 4 ? 140 : 70;
      // with few characters each has its sound under it; the text is moved to the middle by its likely width
      const at = (c, i) => Math.round(8 + i * cell + Math.max(0, (high - widthOf(c.say) * 10) / 2));
      const sounds = n <= 4 ? word.chars.map((c, i) => ({ x: at(c, i), y: under, w: Math.min(100, 568 - at(c, i)), h: LINE + 2, text: c.say }))
        : [{ x: 8, y: under, w: 560, h: LINE + 2, text: said }];
      return {
        words: [word.meaning, word.chars.map((c) => c.ch).join(''), said, ...(word.mark ? [word.mark] : []), '', ...keys],
        texts: [{ x: 8, y: 4, w: 560, h: top.length * LINE + 2, text: top.join('\n') }, ...sounds,
          { x: 8, y: 288 - 4 - keys.length * LINE, w: 560, h: keys.length * LINE + 2, text: keys.join('\n'), dim: true }],
        pictures: [{ x: 8, y, w: 2 * Math.ceil((n * cell) / 2), h: high, key: word.chars.map((c) => c.ch).join(''), draw: () => {
          const picture = makePicture(2 * Math.ceil((n * cell) / 2), high);
          word.chars.forEach((c, i) => put(picture, c, i * cell, 0, high));
          return picture;
        } }],
      };
    }
    function one() {
      const c = word.chars[at], all = c.strokes.length, last = stroke >= all, side = 272;
      const lines = [`${c.say}`, ...(word.chars.length > 1 ? [fill(t().of, at + 1, word.chars.length)] : []), all ? fill(t().stroke, stroke, all) : ''];
      const keys = [last ? (at < word.chars.length - 1 ? t().nextOne : t().done) : t().next, t().back, ...(word.chars.length > 1 && !last ? [t().down] : []), t().leave];
      return {
        words: [`${c.ch}  ${c.say}`, ...lines.slice(1), '', ...keys],
        texts: [{ x: 304, y: 8, w: 264, h: 4 * LINE + 2, text: lines.join('\n') }, { x: 304, y: 284 - 4 * LINE, w: 264, h: 4 * LINE + 2, text: keys.flatMap((k) => wrap(k, 24, 2)).slice(0, 4).join('\n'), dim: true }],
        pictures: [{ x: 8, y: 8, w: side, h: side, key: `${c.ch}/${stroke}`, draw: () => put(makePicture(side, side), c, 0, 0, side, { upTo: stroke, guide: true }) }],
      };
    }
    const go = (to) => { at = to >= word.chars.length ? -1 : Math.max(-1, to); stroke = 1; };
    return {
      take(tool) {
        word = { ...tool, chars: tool.chars.map((c) => ({ ch: c.ch, say: c.say, strokes: readStrokes(c.strokes) })) };
        at = -1; stroke = 0;
        return open();
      },
      screen: () => (at < 0 ? whole() : one()),
      tap() {
        if (!canWrite()) return;
        if (at < 0) go(word.chars.findIndex((c) => c.strokes.length));
        else if (stroke < word.chars[at].strokes.length) stroke++;
        else go(at + 1);
      },
      up() { if (at >= 0 && stroke > 1) stroke--; else if (at >= 0) go(at - 1); },
      down() { if (canWrite()) go(at + 1); },
      close() { word = null; },
    };
  },
};
