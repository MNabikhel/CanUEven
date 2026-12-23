// Counting: "count one", "take one off", or a tap for one more. The number stays while other things
// are on the display. Held in the page's memory only.
import { page, inLanguage, timeText } from './text.js';
import { bigDigits } from './blocks.js';
import { clockScene } from './scenes.js';
import { canPaint } from './pick.js';

const WORDS = {
  en: { title: 'Count', counted: 'counted so far', keys: 'Tap: add one   Down: take one off   Double tap: close', none: 'Nothing is being counted.\nSay "count one".', ended: 'Counting ended at {n}.', note: 'Count: {n}', takenBack: 'Taken back.' },
  zh: { title: '计数', counted: '目前数到', keys: '轻点：加一   下滑：减一   点两下：关闭', none: '现在没有在计数。\n可以说“数一个”。', ended: '计数结束，一共 {n}。', note: '计数：{n}', takenBack: '撤销了。' },
  'zh-Hant': { title: '計數', counted: '目前數到', keys: '輕點：加一   下滑：減一   點兩下：關閉', none: '現在沒有在計數。\n可以說「數一個」。', ended: '計數結束，一共 {n}。', note: '計數：{n}', takenBack: '撤銷了。' },
};
const MOST = 99999;                      // five figures: what fits in large digits
const fill = (s, n) => s.replace('{n}', n);

export default {
  kind: 'counter',
  create({ now, open, leave, tell, isOpen }) {
    let n = null, lang = 'en', before = null;
    const w = () => inLanguage(WORDS, lang);
    const add = (by) => { n = Math.max(0, Math.min(MOST, (n ?? 0) + by)); };
    return {
      take(tool) {
        lang = tool.lang ?? lang;
        if (tool.do === 'add') add(tool.by < 0 ? -1 : 1);
        else if (tool.do === 'start') n ??= 0;
        else if (tool.do === 'reset') n = 0;
        else if (tool.do === 'undo') { n = before = null; return tell(w().takenBack); }
        else if (n === null) return tell(w().none);
        else if (tool.do === 'end') { const last = n; n = null; return tell(fill(w().ended, last)); }
        return open();
      },
      screen() {
        const t = w(), words = page([t.title, '', ...bigDigits(String(n)), t.counted], [t.keys]);
        return canPaint() ? clockScene({ title: t.title, clock: timeText(now(), { lang }), time: String(n), lines: [t.counted], foot: [t.keys], words }) : words;
      },
      words: () => fill(w().note, n),
      tap() { before = n; add(1); },
      down() { add(-1); },
      untap() { if (before !== null) n = before; before = null; },
      about: () => (n === null ? null : { kind: 'counter' }),
      empty: () => n === null,
      keeps: () => (n === null ? '' : fill(w().note, n)),
      forget() { n = before = null; if (isOpen()) leave(); },
      swipes: () => n !== null,
      note: () => (n === null ? '' : fill(w().note, n)),
    };
  },
};
