// What the owner's papers say: the sentence that answers the question, word for word, on the first
// screen with the paper's name; a line in plain words from the model under it once it is written;
// then, a swipe away, what stands around the sentence, and the next place. A tap asks a new question.
import { cut, wrap, widthOf, inLanguage, LINE_WIDTH, LINES } from './text.js';
import { PASS } from './index.js';

const WORDS = {
  en: { page: ', page {n}', first: 'Swipe down: more   Tap: ask', more: 'Swipe: turn   Tap: ask', only: 'Tap: ask   Double tap: close', around: 'More of it:', loose: 'The closest I found:', ai: 'AI: ', writing: 'AI: ...', unsure: 'AI: this may not answer it.', open: '“', close: '”' },
  zh: { page: '，第{n}页', first: '下滑：更多   点一下：提问', more: '滑动：翻页   点一下：提问', only: '点一下：提问   点两下：关闭', around: '前后文：', loose: '最接近的内容：', ai: 'AI：', writing: 'AI：……', unsure: 'AI：这段可能没有回答。', open: '“', close: '”' },
  'zh-Hant': { page: '，第{n}頁', first: '下滑：更多   點一下：提問', more: '滑動：翻頁   點一下：提問', only: '點一下：提問   點兩下：關閉', around: '前後文：', loose: '最接近的內容：', ai: 'AI：', writing: 'AI：……', unsure: 'AI：這段可能沒有回答。', open: '「', close: '」' },
};

const ROOM = LINES - 2;                    // lines between the name on top and what a touch does at the bottom
/** A text over as many lines as it needs, nothing left out: a word longer than a line goes on in the next. */
export function allLines(text) {
  return String(text).split('\n').flatMap((l) => wrap(l.replace(/[^\s\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60]{41,}/gu, (w) => w.match(/.{1,40}/gu).join(' ')), LINE_WIDTH, Infinity));
}
const inPieces = (lines, size) => Array.from({ length: Math.ceil(lines.length / size) }, (_, i) => lines.slice(i * size, (i + 1) * size));

export default {
  kind: 'papers',
  create({ open, redraw, post }) {
    let got = null;                        // { lang, question, places, loose, plain, lines: Map, at }
    const t = () => inLanguage(WORDS, got.lang), said = (line, mark) => `${t().ai}${line}${mark ? ` ${mark}` : ''}`;
    /** The model's line under the sentence of this place: [] when there is none. */
    const plainOf = (i) => {
      const line = got.lines.get(i);
      if (!got.plain || line === '') return [];
      return line === undefined ? [t().writing] : wrap(line, LINE_WIDTH, 3);
    };
    const write = (i) => {                 // asked for when the place is first shown, one at a time on the computer
      if (!got.plain || got.asked.has(i)) return;
      const mine = got, { id, at } = got.places[i];
      mine.asked.add(i);
      const done = (line) => { mine.lines.set(i, line); if (got === mine) { got.at = Math.min(got.at, screens().length - 1); redraw(); } };
      post('papers-plain', { question: got.question, id, at })
        .then((r) => done(r.unsure ? t().unsure : r.plain ? said(r.plain, r.mark) : ''))
        .catch(() => done(''));            // no model, no connection: the paper's own words are there already
    };
    /** Every screen, in the order of the swipes: { place, lines }. */
    const screens = () => got.places.flatMap((p, i) => {
      const key = [...(got.loose && i === 0 ? [t().loose] : []), ...allLines(`${t().open}${p.key}${t().close}`)], ai = plainOf(i), out = inPieces(key, ROOM);
      const last = out.at(-1);
      if (ai.length && last.length + ai.length + (last.length + ai.length < ROOM ? 1 : 0) <= ROOM) last.push(...(last.length + ai.length < ROOM ? [''] : []), ...ai);
      else if (ai.length) out.push(ai);
      const flat = (s) => s.replace(/\s+/g, '');
      if (flat(p.text) !== flat(p.key)) out.push(...inPieces([t().around, ...allLines(p.text)], ROOM));
      return out.map((lines) => ({ place: i, lines }));
    });
    return {
      take(tool) {
        got = { lang: tool.lang, question: tool.question, places: tool.places, loose: tool.loose, plain: tool.plain, lines: new Map(), asked: new Set(), at: 0 };
        tool.places.forEach((p, i) => { if (p.line) { got.lines.set(i, said(p.line, p.mark)); got.asked.add(i); } });
        return open();
      },
      screen() {
        const all = screens(), now = all[got.at], p = got.places[now.place], count = all.length > 1 ? `  ${got.at + 1}/${all.length}` : '';
        write(now.place);
        const page = p.page ? t().page.replace('{n}', p.page) : '', body = [...now.lines];
        while (body.length < ROOM) body.push('');
        return [`${cut(p.name, LINE_WIDTH - widthOf(page + count))}${page}${count}`, ...body, all.length === 1 ? t().only : got.at ? t().more : t().first];
      },
      tap: () => PASS,
      up() { got.at = Math.max(0, got.at - 1); },
      down() { got.at = Math.min(screens().length - 1, got.at + 1); },
      close() { got = null; },
      away() { got = null; },
    };
  },
};
