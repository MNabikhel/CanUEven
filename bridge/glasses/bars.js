// "Compare the calories of rice, bread and potatoes": a bar for each.
import { bars } from './draw.js';
import { cut, inLanguage, LINE_WIDTH, PASS } from './text.js';

const WORDS = {
  en: { ai: 'AI estimate: ', byAi: 'Numbers from the AI, can be wrong.', keys: 'Tap: ask more   Double tap: close' },
  zh: { ai: 'AI 估计：', byAi: '数字来自 AI，可能有错。', keys: '点一下：继续问   点两下：关闭' },
  'zh-Hant': { ai: 'AI 估計：', byAi: '數字來自 AI，可能有錯。', keys: '點一下：繼續問   點兩下：關閉' },
};

export default {
  kind: 'bars',
  create({ open }) {
    let chart = null;
    return {
      take(tool) { chart = tool; return open(); },
      screen() {
        const t = inLanguage(WORDS, chart.lang), title = cut(`${chart.byAi ? t.ai : ''}${chart.title}`, LINE_WIDTH + 6);   // figures a model wrote look like data: said first
        const bottom = [...(chart.byAi ? [cut(`${t.byAi}${chart.mark ? ` ${chart.mark}` : ''}`, 60)] : []), t.keys];
        return bars(chart.rows, { top: [title], bottom, words: [title, ...chart.rows.map((r) => `${cut(r.name, 24)}: ${r.text}`), ...bottom] });
      },
      tap: () => PASS,
      close() { chart = null; },
    };
  },
};
