// What the wearer asked to keep: "Keep this?" with the exact words, the words shown again with
// their day, and "Forget this?". A tap says yes, a double tap says no (features/kept.mjs).
import { cut, wrap, inLanguage, timeText, LINE_WIDTH } from './text.js';
import { saidScene } from './scenes.js';
import { canPaint } from './pick.js';

const PASS = 'pass', STAY = 'stay';        // as in index.js, which imports this file and so cannot be imported here

const WORDS = {
  en: {
    keep: 'Keep this?', keepKeys: "Tap: keep   Double tap: don't", asked: 'You asked: ',
    forget: 'Forget this?', forgetKeys: "Tap: forget   Double tap: don't", said: 'You said, {t}', answer: 'From the AI, {t}', none: 'Nothing is kept about that.', task: 'I cannot remind you of it by myself.',
    busy: 'One moment...', kept: 'Kept.', undo: 'Tap: talk   Down: undo   Double tap: close', no: 'Not kept.', stays: 'It stays kept.', keepAll: "Tap: keep all {n} pages   Double tap: don't",
    older: 'Tap: talk   Swipe: older', olderAi: 'Tap: ask the AI   Swipe: older', back: 'Tap: talk   Up: back', backAi: 'Tap: ask the AI   Up: back', forgotten: 'Forgotten.',
    talk: 'Tap: talk   Double tap: close', next: 'Tap: talk   Swipe: more', askAi: 'Tap: ask the AI   Double tap: close', nextAi: 'Tap: ask the AI   Swipe: more',
    more: 'swipe for more', slow: 'The computer does not answer, so this may not be done.', again: 'Tap: try again   Double tap: close',
    today: 'today {t}', yesterday: 'yesterday {t}',
  },
  zh: {
    keep: '要记下这个吗？', keepKeys: '轻点：记下   点两下：不记', asked: '你问的是：',
    forget: '要忘掉这个吗？', forgetKeys: '轻点：忘掉   点两下：不忘', said: '你说过，{t}', answer: 'AI 的回答，{t}', none: '没有记过这件事。', task: '我不会主动提醒你。',
    busy: '请稍等……', kept: '记下了。', undo: '轻点：说话   下滑：撤回   点两下：关闭', no: '没有记下。', stays: '还留着。', keepAll: '轻点：记下全部 {n} 页   点两下：不记',
    older: '轻点：说话   滑动：更早的', olderAi: '轻点：问 AI   滑动：更早的', back: '轻点：说话   上滑：返回', backAi: '轻点：问 AI   上滑：返回', forgotten: '忘掉了。',
    talk: '轻点：说话   点两下：关闭', next: '轻点：说话   滑动：更多', askAi: '轻点：问 AI   点两下：关闭', nextAi: '轻点：问 AI   滑动：更多',
    more: '滑动看更多', slow: '电脑没有回复，可能没有完成。', again: '轻点：再试一次   点两下：关闭',
    today: '今天 {t}', yesterday: '昨天 {t}',
  },
  'zh-Hant': {
    keep: '要記下這個嗎？', keepKeys: '輕點：記下   點兩下：不記', asked: '你問的是：',
    forget: '要忘掉這個嗎？', forgetKeys: '輕點：忘掉   點兩下：不忘', said: '你說過，{t}', answer: 'AI 的回答，{t}', none: '沒有記過這件事。', task: '我不會主動提醒你。',
    busy: '請稍等……', kept: '記下了。', undo: '輕點：說話   下滑：撤回   點兩下：關閉', no: '沒有記下。', stays: '還留著。', keepAll: '輕點：記下全部 {n} 頁   點兩下：不記',
    older: '輕點：說話   滑動：更早的', olderAi: '輕點：問 AI   滑動：更早的', back: '輕點：說話   上滑：返回', backAi: '輕點：問 AI   上滑：返回', forgotten: '忘掉了。',
    talk: '輕點：說話   點兩下：關閉', next: '輕點：說話   滑動：更多', askAi: '輕點：問 AI   點兩下：關閉', nextAi: '輕點：問 AI   滑動：更多',
    more: '滑動看更多', slow: '電腦沒有回覆，可能沒有完成。', again: '輕點：再試一次   點兩下：關閉',
    today: '今天 {t}', yesterday: '昨天 {t}',
  },
};
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** The day something was said: "today 14:05", "yesterday 9:30", "Friday 18 December" in the last week,
 *  "3 December", "3 December 2025". */
export function dayOf(at, now, lang = 'en') {
  const then = new Date(at), today = new Date(now), before = new Date(now), w = inLanguage(WORDS, lang);
  before.setDate(before.getDate() - 1);
  const time = timeText(at);
  if (then.toDateString() === today.toDateString()) return w.today.replace('{t}', time);
  if (then.toDateString() === before.toDateString()) return w.yesterday.replace('{t}', time);
  const week = new Date(now); week.setDate(week.getDate() - 6); week.setHours(0, 0, 0, 0);
  const day = at >= week.getTime() && at < now;
  const year = then.getFullYear() !== today.getFullYear();
  if (lang.startsWith('zh')) return `${year ? `${then.getFullYear()}年` : ''}${then.getMonth() + 1}月${then.getDate()}日${day ? ` 星期${'日一二三四五六'[then.getDay()]}` : ''}`;
  return `${day ? `${DAYS[then.getDay()]} ` : ''}${then.getDate()} ${MONTHS[then.getMonth()]}${year ? ` ${then.getFullYear()}` : ''}`;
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
  create({ now, open, leave, redraw, isOpen, post, ask, sure }) {
    let it = null;                         // { mode: 'keep' | 'show' | 'forget', step: 'ask' | 'busy' | 'done' | 'not' | 'undo' | 'over' | 'failed', pages, page, ... }
    const w = () => inLanguage(WORDS, it.lang), here = () => it.pages[it.page];
    const send = (name, body) => Promise.resolve().then(() => post(name, body));
    const quietly = (name, body) => { send(name, body).catch(() => {}); };
    let back = null;                       // takes the last tap back, while it can still be the first half of Even's menu
    const untap = () => { const b = back; back = null; b?.(); };
    /** Waits until the tap was surely a yes. If it was not, and nobody has taken it back yet, that is done here. */
    const settled = (undoes) => { back = undoes; return Promise.resolve(sure()).then((ok) => { if (back === undoes) { if (ok) back = null; else { untap(); redraw(); } } return ok; }); };
    /** Shown again after the computer has answered, and read out. */
    const again = (was) => { if (it === was && isOpen()) open(); };

    /** Yes: ask the computer to do it. It may be sent twice: the computer does it once. What is kept can be
     *  taken out again, what is forgotten is gone: that waits until the tap was surely a yes. */
    function yes() {
      const was = it, keep = it.mode === 'keep', id = keep ? it.id : here().item.id;
      it.step = 'busy';
      const slow = setTimeout(() => { if (it === was && it.step === 'busy') { it.step = 'failed'; it.why = w().slow; again(was); } }, SLOW_MS);
      it.redo = yes;
      const may = settled(() => { if (it !== was) return; if (!keep) was.step = 'ask'; else if (was.step !== 'undo' && was.step !== 'not') undo(); });
      (keep ? send('kept-yes', { id }) : may.then((ok) => ok && was.step === 'busy' && send('kept-forget', { id }))).then((r) => {
        if (!r) return;                                                    // it was not a yes, or a double tap called it off
        if (was.step === 'undo' || was.step === 'not') return;             // taken back meanwhile
        if (r.ok) was.step = 'done'; else { was.step = 'over'; was.why = was.lang.startsWith('zh') ? r.zh : r.en; }
      }, (e) => { if (was.step === 'busy') { was.step = 'failed'; was.why = e.message; } }).then(() => { clearTimeout(slow); if (was.step !== 'undo' && was.step !== 'not') again(was); });
    }
    /** No after a yes: "Not kept." is said only once the computer has taken it out again. */
    function undo() {
      const was = it; it.step = 'undo'; it.redo = undo;
      const slow = setTimeout(() => { if (it === was && it.step === 'undo') { it.step = 'failed'; it.why = w().slow; again(was); } }, SLOW_MS);
      send('kept-no', { id: it.id }).then((r) => { if (r.ok) was.step = 'not'; else { was.step = 'over'; was.why = was.lang.startsWith('zh') ? r.zh : r.en; } },
        (e) => { was.step = 'failed'; was.why = e.message; }).then(() => { clearTimeout(slow); again(was); });
    }

    function move(by) {
      if (it.step !== 'ask' || !it.pages.length) return;
      const from = here().item, page = Math.max(0, Math.min(it.pages.length - 1, it.page + by));
      it.page = page;
      if (it.mode === 'show' && here().item !== from) quietly('kept-seen', { id: here().item.id });
    }

    return {
      take(tool) {
        const items = tool.do === 'keep' ? [{ text: tool.text, question: tool.question }] : tool.items;
        it = {
          mode: tool.do, id: tool.id, task: Boolean(tool.task), hidden: false, lang: tool.lang ?? 'en', ask: tool.ask ?? '', step: 'ask', page: 0, at: now(), why: '',
          pages: items.flatMap((item) => pagesOf(item.text, item.question ? 5 : 6).map((lines) => ({ item, lines }))),
        };
        return open();
      },
      /** The words large beside a sign, where all of them fit; else as lines of text. */
      screen() {
        const words = this.lines();
        if (!canPaint() || !it.pages.length || it.pages.length > 1 && it.pages.some((p) => p.item === it.pages[0].item && p !== it.pages[0]) || !['ask', 'busy', 'done', 'not'].includes(it.step)) return words;
        const { item } = here(), done = it.step === 'done' || it.step === 'not', top = words[0];
        const icon = done ? (it.step === 'done' && it.mode === 'keep' ? 'check' : it.step === 'not' && it.mode !== 'keep' ? 'check' : 'cross') : it.mode === 'keep' ? 'pin' : it.mode === 'forget' ? 'cross' : 'speech';
        return saidScene({ icon, light: icon === 'cross' ? 9 : 15, top, said: item.text, note: done ? (it.task && it.step === 'done' ? words[1] : '') : item.question ? `${w().asked}${item.question}` : '', keys: words.at(-1), page: `${it.mode} ${it.step === 'busy' ? 'ask' : it.step} ${it.page}`, words }) ?? words;
      },
      /** The same in lines: for a screen reader, for the phone, and where nothing can be painted. */
      lines() {
        if (it.hidden) { it.hidden = false; it.at = now(); }              // back after a timer: a tap for that is not a yes
        const t = w();
        if (!it.pages.length) return [t.none, '', it.step === 'busy' ? t.busy : it.step === 'ask' ? t.askAi : it.why, ...(it.step === 'over' ? [t.talk] : [])];
        const { item, lines } = here(), many = it.pages.length > 1, count = many ? `   ${it.page + 1}/${it.pages.length}` : '';
        if (it.step === 'over' || it.step === 'failed') return [...wrap(it.why, LINE_WIDTH, 6), '', it.step === 'over' ? t.talk : t.again];
        if (it.step === 'not') return [it.mode === 'keep' ? t.no : t.stays, '', ...wrap(item.text, LINE_WIDTH, 3), '', t.talk];
        if (it.step === 'done') return [it.mode === 'keep' ? t.kept : t.forgotten, ...(it.task ? [t.task] : []), '', ...wrap(item.text, LINE_WIDTH, 3), '', it.mode === 'keep' ? t.undo : t.talk];
        const after = it.pages[it.page + 1], swipes = !many ? '' : !after ? 'back' : after.item === item ? 'next' : 'older';
        const question = item.question ? [cut(`${t.asked}${item.question}`)] : [];
        const words = lines.length + question.length < 6 ? ['', ...question, ...lines, ''] : [...question, ...lines, ''];
        const keys = (usual) => (it.step === 'ask' ? usual : t.busy);      // the words stay while the computer does it
        if (it.mode === 'show') return [(item.question ? t.answer : t.said).replace('{t}', dayOf(item.at, now(), it.lang)) + count, ...words, keys(swipes ? t[swipes + (it.ask ? 'Ai' : '')] : it.ask ? t.askAi : t.talk)];
        return [`${it.mode === 'keep' ? t.keep : t.forget}${count}${after ? `  ${t.more}` : ''}`, ...words, keys(it.mode === 'keep' ? (many ? t.keepAll.replace('{n}', it.pages.length) : t.keepKeys) : t.forgetKeys)];
      },
      tap() {
        if (it.step === 'busy' || it.step === 'undo') return undefined;
        if (it.step === 'failed') return it.redo();
        if (it.step !== 'ask') return PASS;
        if (it.mode === 'show' && !it.ask) return PASS;
        if (now() - it.at < EARLY_MS) return undefined;
        if (it.mode !== 'show') return yes();
        const was = it, question = it.ask;                                 // the same question, to the AI this time
        it.step = 'busy';
        settled(() => { was.step = 'ask'; }).then((ok) => ok && it === was && send('kept-ask', { text: question }).then(() => { if (it === was && isOpen()) ask(question); }, (e) => { was.step = 'over'; was.why = e.message; again(was); }));
        return undefined;
      },
      untap,
      up: () => move(-1),
      down() { if (it.mode === 'keep' && it.step === 'done') undo(); else move(1); },
      /** A double tap is a no, and the display says what became of it. */
      close() {
        if (it.mode === 'keep' && (it.step === 'busy' || (it.step === 'failed' && it.redo === yes))) { undo(); return STAY; }
        if (it.mode !== 'show' && it.step === 'ask' && it.pages.length) { if (it.mode === 'keep') quietly('kept-no', { id: it.id }); it.step = 'not'; return STAY; }
        if (it.mode === 'forget' && it.step === 'busy' && back) { back = null; it.step = 'not'; return STAY; }   // nothing was sent yet
        it = null;
        return undefined;
      },
      away() { if (it?.mode === 'keep' && it.step === 'ask') quietly('kept-no', { id: it.id }); it = null; },   // a yes under way stays a yes
      tick() { if (it && !isOpen()) it.hidden = true; },
    };
  },
};
