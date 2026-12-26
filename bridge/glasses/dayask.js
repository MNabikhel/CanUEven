// "Show your day on the first screen?" (features/day.mjs): what will be shown and from which calendars, before any of
// them is read for it. A tap says yes, a double tap no. "Hide my day" needs no card: it is off on the computer already
// when this hears of it, and says so in one line. The picture of the day itself is drawn by the page (glasses/day.js).
import { wrap, cut, widthOf, inLanguage, LINE_WIDTH, STAY } from './text.js';
import { failure } from './phone.js';

const EARLY_MS = 600;                      // a tap this soon was meant for what was on the display before
const WORDS = {
  en: {
    ask: 'Show your day on the first screen?', what: 'What begins next, with its title and place, read about every 5 minutes from:', and: ', ', later: 'and any calendar you connect later.', more: '{n} more',
    travel: 'Titles travel over the Wi-Fi to the phone.', keys: "Tap: yes   Double tap: don't", busy: 'One moment...', done: 'Your day is on the first screen.', off: 'To take it off, say: hide my day.', not: 'Nothing was changed.', close: 'Double tap: close', retry: 'Tap: try again   Double tap: close',
  },
  zh: {
    ask: '要在首页显示你的日程吗？', what: '显示接下来的安排，包括标题和地点。大约每 5 分钟读取一次：', and: '、', later: '以及你以后连接的日历。', more: '另外 {n} 个',
    travel: '标题会通过 Wi-Fi 传到手机。', keys: '轻点：是   点两下：不要', busy: '请稍等……', done: '首页会显示你的日程。', off: '不想显示时，说“隐藏我的日程”。', not: '没有做任何更改。', close: '点两下：关闭', retry: '轻点：再试一次   点两下：关闭',
  },
  'zh-Hant': {
    ask: '要在首頁顯示你的行程嗎？', what: '顯示接下來的安排，包括標題和地點。大約每 5 分鐘讀取一次：', and: '、', later: '以及你以後連接的行事曆。', more: '另外 {n} 個',
    travel: '標題會透過 Wi-Fi 傳到手機。', keys: '輕點：是   點兩下：不要', busy: '請稍等……', done: '首頁會顯示你的行程。', off: '不想顯示時，說「隱藏我的行程」。', not: '沒有做任何更改。', close: '點兩下：關閉', retry: '輕點：再試一次   點兩下：關閉',
  },
};

/** The names of the calendars on one line. What has no room is counted, and never left out without a word. */
function namesLine(names, w) {
  const all = names.map((n) => String(n).replace(/\s+/g, ' ').trim());
  for (let n = all.length; n > 1; n--) {
    const line = [...all.slice(0, n), ...(n < all.length ? [w.more.replace('{n}', all.length - n)] : [])].join(w.and);
    if (widthOf(line) <= LINE_WIDTH) return line;
  }
  if (all.length < 2) return cut(all[0] ?? '');
  const more = `${w.and}${w.more.replace('{n}', all.length - 1)}`;
  return `${cut(all[0], LINE_WIDTH - widthOf(more))}${more}`;
}

export default {
  kind: 'dayask',
  create({ now, open, leave, redraw, isOpen, tell, post, sure }) {
    let it = null;                         // { id, names, lang, step: 'ask' | 'busy' | 'done' | 'not' | 'over' | 'failed', at, why }
    const send = (name, body) => Promise.resolve().then(() => post(name, body));
    const show = (was) => { if (it === was && isOpen()) redraw(true); };
    /** It can still be the first half of Even's own menu: nothing goes out before that is known. */
    function yes() {
      const was = it; was.step = 'busy';
      Promise.resolve(sure()).then((ok) => {
        if (it !== was || was.step !== 'busy') return undefined;
        if (!ok) { was.step = 'ask'; return undefined; }
        was.sent = true;
        return send('day-yes', { id: was.id }).then((r) => { if (r.ok) was.step = 'done'; else { was.step = 'over'; was.why = was.lang.startsWith('zh') ? r.zh : r.en; } });
      }).catch((e) => { was.step = 'failed'; was.why = failure(was.lang, e.message); }).then(() => show(was));
    }
    return {
      take(tool) {
        // said to the computer once more: the page looks at "day-no" to take the day off its display at once
        if (tool.do === 'gone') { it = null; send('day-no', {}).catch(() => {}); return tell(tool.text); }
        if (tool.do !== 'ask') return false;
        it = { id: tool.id, names: Array.isArray(tool.names) ? tool.names : [], lang: tool.lang ?? 'en', step: 'ask', at: now(), why: '' };
        return open();
      },
      screen() {
        if (!it) return [''];
        const w = inLanguage(WORDS, it.lang);
        if (it.step === 'ask' || it.step === 'busy') return [w.ask, '', ...wrap(w.what, LINE_WIDTH, 2), namesLine(it.names, w), w.later, w.travel, '', it.step === 'busy' ? w.busy : w.keys];
        if (it.step === 'done') return [w.done, '', ...wrap(w.off, LINE_WIDTH, 2), '', w.close];
        if (it.step === 'not') return [w.not, '', w.close];
        return [...wrap(it.why, LINE_WIDTH, 6), '', it.step === 'failed' ? w.retry : w.close];
      },
      tap() {
        if (!it) return leave();
        if (now() - it.at < EARLY_MS || it.step === 'busy') return undefined;
        if (it.step === 'failed') { it.step = 'ask'; it.at = now(); } else if (it.step === 'ask') yes(); else { it = null; leave(); }
        return undefined;
      },
      untap() { if (it?.step === 'busy' && !it.sent) it.step = 'ask'; },
      asks: () => it?.step === 'ask',
      close() {
        if (it?.step === 'ask') { const { id } = it; it.step = 'not'; send('day-no', { id }).catch(() => {}); return STAY; }
        it = null;
        return undefined;
      },
      away() { it = null; },
      empty: () => !it,
      forget() { it = null; },
    };
  },
};
