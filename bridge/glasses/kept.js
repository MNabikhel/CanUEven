// What the wearer asked to keep: "Keep this?" with the exact words, the words shown again with
// their day, and "Forget this?". A tap says yes, a double tap says no (features/kept.mjs).
import { cut, wrap, inLanguage, LINE_WIDTH } from './text.js';

const PASS = 'pass';                       // as in index.js, which imports this file and so cannot be imported here

const WORDS = {
  en: {
    keep: 'Keep this?', keepKeys: "Tap: keep   Double tap: don't keep", asked: 'You asked: ',
    forget: 'Forget this?', forgetKeys: 'Tap: forget   Double tap: go back', said: 'You said, {t}', answer: 'Kept answer, {t}',
    busy: 'One moment...', kept: 'Kept.', undo: 'Not right? Say "forget that".', forgotten: 'Forgotten.',
    talk: 'Tap: talk   Double tap: close', next: 'Swipe: more   Tap: talk', askAi: 'Tap: ask the AI   Double tap: close', askAiMore: 'Swipe: more   Tap: ask the AI',
    more: 'swipe for more', slow: 'The computer does not answer, so this may not be done.', again: 'Tap: try again   Double tap: close',
    today: 'today {t}', yesterday: 'yesterday {t}',
  },
  zh: {
    keep: '要记下这个吗？', keepKeys: '点一下：记下   点两下：不记', asked: '你问的是：',
    forget: '要忘掉这个吗？', forgetKeys: '点一下：忘掉   点两下：返回', said: '你说过，{t}', answer: '保存的回答，{t}',
    busy: '请稍等……', kept: '记下了。', undo: '不对？可以说“忘掉这个”。', forgotten: '忘掉了。',
    talk: '点一下：说话   点两下：关闭', next: '滑动：更多   点一下：说话', askAi: '点一下：问 AI   点两下：关闭', askAiMore: '滑动：更多   点一下：问 AI',
    more: '滑动看更多', slow: '电脑没有回复，可能没有完成。', again: '点一下：再试   点两下：关闭',
    today: '今天 {t}', yesterday: '昨天 {t}',
  },
  'zh-Hant': {
    keep: '要記下這個嗎？', keepKeys: '點一下：記下   點兩下：不記', asked: '你問的是：',
    forget: '要忘掉這個嗎？', forgetKeys: '點一下：忘掉   點兩下：返回', said: '你說過，{t}', answer: '儲存的回答，{t}',
    busy: '請稍等……', kept: '記下了。', undo: '不對？可以說「忘掉這個」。', forgotten: '忘掉了。',
    talk: '點一下：說話   點兩下：關閉', next: '滑動：更多   點一下：說話', askAi: '點一下：問 AI   點兩下：關閉', askAiMore: '滑動：更多   點一下：問 AI',
    more: '滑動看更多', slow: '電腦沒有回覆，可能沒有完成。', again: '點一下：再試   點兩下：關閉',
    today: '今天 {t}', yesterday: '昨天 {t}',
  },
};
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** The day something was said: "today 14:05", "yesterday 9:30", "3 December", "3 December 2025". */
export function dayOf(at, now, lang = 'en') {
  const then = new Date(at), today = new Date(now), before = new Date(now), w = inLanguage(WORDS, lang);
  before.setDate(before.getDate() - 1);
  const time = `${then.getHours()}:${String(then.getMinutes()).padStart(2, '0')}`;
  if (then.toDateString() === today.toDateString()) return w.today.replace('{t}', time);
  if (then.toDateString() === before.toDateString()) return w.yesterday.replace('{t}', time);
  const year = then.getFullYear() !== today.getFullYear();
  if (lang.startsWith('zh')) return `${year ? `${then.getFullYear()}年` : ''}${then.getMonth() + 1}月${then.getDate()}日`;
  return `${then.getDate()} ${MONTHS[then.getMonth()]}${year ? ` ${then.getFullYear()}` : ''}`;
}

/** A text as pages of at most `most` lines, with nothing cut off: a word longer than a line goes on on the next. */
export function pagesOf(text, most) {
  const whole = String(text).replace(new RegExp(`[^\\s\\u2e80-\\ua4cf\\uac00-\\ud7a3\\uf900-\\ufaff\\uff00-\\uff60]{${LINE_WIDTH}}(?=\\S)`, 'gu'), '$& ');
  const lines = whole.split('\n').flatMap((part) => wrap(part, LINE_WIDTH, Infinity)), pages = [];
  for (let i = 0; i < lines.length; i += most) pages.push(lines.slice(i, i + most));
  return pages.length ? pages : [['']];
}

const EARLY_MS = 600;                      // a tap this soon was meant for what was on the display before
const SLOW_MS = 10000;                     // no answer from the computer for this long is said

export default {
  kind: 'kept',
  create({ now, open, leave, redraw, isOpen, post, ask }) {
    let it = null;                         // { mode: 'keep' | 'show' | 'forget', step: 'ask' | 'busy' | 'done' | 'over' | 'failed', pages, page, ... }
    const w = () => inLanguage(WORDS, it.lang), here = () => it.pages[it.page];
    const send = (name, body) => Promise.resolve().then(() => post(name, body));
    const quietly = (name, body) => { send(name, body).catch(() => {}); };
    /** Shown again after the computer has answered, and read out. */
    const again = (was) => { if (it === was && isOpen()) open(); };

    /** Yes: ask the computer to do it. It may be sent twice: the computer does it once. */
    function yes() {
      const was = it, id = it.mode === 'keep' ? it.id : here().item.id;
      it.step = 'busy';
      const slow = setTimeout(() => { if (it === was && it.step === 'busy') { it.step = 'failed'; it.why = w().slow; again(was); } }, SLOW_MS);
      send(it.mode === 'keep' ? 'kept-yes' : 'kept-forget', { id }).then((r) => {
        if (r.ok) was.step = 'done'; else { was.step = 'over'; was.why = was.lang.startsWith('zh') ? r.zh : r.en; }
      }, (e) => { if (was.step !== 'done') { was.step = 'failed'; was.why = e.message; } }).then(() => { clearTimeout(slow); again(was); });
    }
    function move(by) {
      if (it.step !== 'ask') return;
      const from = here().item, page = Math.max(0, Math.min(it.pages.length - 1, it.page + by));
      it.page = page;
      if (it.mode === 'show' && here().item !== from) quietly('kept-seen', { id: here().item.id });
    }

    return {
      take(tool) {
        const items = tool.do === 'keep' ? [{ text: tool.text, question: tool.question }] : tool.items;
        it = {
          mode: tool.do, id: tool.id, lang: tool.lang ?? 'en', ask: tool.ask ?? '', step: 'ask', page: 0, at: now(), why: '',
          pages: items.flatMap((item) => pagesOf(item.text, item.question ? 5 : 6).map((lines) => ({ item, lines }))),
        };
        return open();
      },
      screen() {
        const t = w(), { item, lines } = here(), many = it.pages.length > 1, count = many ? `   ${it.page + 1}/${it.pages.length}` : '';
        if (it.step === 'over' || it.step === 'failed') return [...wrap(it.why, LINE_WIDTH, 6), '', it.step === 'over' ? t.talk : t.again];
        if (it.step === 'done') return [it.mode === 'keep' ? t.kept : t.forgotten, '', ...wrap(item.text, LINE_WIDTH, 3), '', ...(it.mode === 'keep' ? [t.undo] : []), t.talk];
        const question = item.question ? [cut(`${t.asked}${item.question}`)] : [];
        const words = lines.length + question.length < 6 ? ['', ...question, ...lines, ''] : [...question, ...lines, ''];
        const keys = (usual) => (it.step === 'busy' ? t.busy : usual);     // the words stay while the computer does it
        if (it.mode === 'show') return [(item.question ? t.answer : t.said).replace('{t}', dayOf(item.at, now(), it.lang)) + count, ...words, keys(it.ask ? (many ? t.askAiMore : t.askAi) : many ? t.next : t.talk)];
        return [`${it.mode === 'keep' ? t.keep : t.forget}${count}${many ? `  ${t.more}` : ''}`, ...words, keys(it.mode === 'keep' ? t.keepKeys : t.forgetKeys)];
      },
      tap() {
        if (it.step === 'busy') return undefined;
        if (it.step === 'failed') return yes();
        if (it.step !== 'ask') return PASS;
        if (it.mode === 'show' && !it.ask) return PASS;
        if (now() - it.at < EARLY_MS) return undefined;
        if (it.mode !== 'show') return yes();
        const was = it, question = it.ask;                                 // the same question, to the AI this time
        it.step = 'busy';
        send('kept-ask', { text: question }).then(() => { if (it === was && isOpen()) ask(question); }, (e) => { was.step = 'over'; was.why = e.message; again(was); });
        return undefined;
      },
      up: () => move(-1),
      down: () => move(1),
      close() { no(); },
      away() { no(); },
    };
    /** No, or something else came first: nothing is kept, and the computer drops the words. */
    function no() {
      if (it?.mode === 'keep' && (it.step === 'ask' || it.step === 'busy' || it.step === 'failed')) quietly('kept-no', { id: it.id });
      it = null;
    }
  },
};
