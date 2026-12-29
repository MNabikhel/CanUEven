// What the wearer asked to keep: "Keep this?" with the exact words, the words shown again with
// their day, and "Forget this?". A tap says yes, a double tap says no (features/kept.mjs).
import { cut, wrap, inLanguage, timeText, LINE_WIDTH } from './text.js';
import { saidScene } from './scenes.js';
import { canPaint } from './pick.js';
import { keys as touches } from './menu.js';
import { failure } from './phone.js';

const PASS = 'pass', STAY = 'stay';        // as in index.js, which imports this file and so cannot be imported here

const WORDS = {
  en: {
    keepNow: 'Not kept yet. Tap to keep it.', forgetNow: 'Still kept. Tap to forget it.',
    keep: 'Keep this?', keepKeys: "Tap: keep   Double tap: don't", hereKeys: 'Tap: keep it here   Swipe: ask {c}', notSent: 'Not sent to {c}.', sendKeys: 'Tap: ask {c}', asked: 'You asked: ',
    forget: 'Forget this?', forgetKeys: "Tap: forget   Double tap: don't", readKeys: "Tap: read on   Double tap: don't", said: 'You said, {t}', answer: 'From the AI, {t}', none: 'Nothing is kept about that.', task: 'I cannot remind you of it by myself.',
    busy: 'One moment...', kept: 'Kept.', undo: 'Tap: talk   Down: undo   Double tap: close', no: 'Not kept.', stays: 'It stays kept.', keepAll: "Tap: keep all {n} pages   Double tap: don't",
    forgotten: 'Forgotten.',
    more: 'swipe for more', slow: 'The computer does not answer, so this may not be done.',
    today: 'today {t}', yesterday: 'yesterday {t}',
  },
  zh: {
    keepNow: '还没有记下。轻点才会记下。', forgetNow: '还没有忘掉。轻点才会忘掉。',
    keep: '要记下这个吗？', keepKeys: '轻点：记下   点两下：不记', hereKeys: '轻点：记在这里   滑动：问 {c}', notSent: '没有发送给 {c}。', sendKeys: '轻点：问 {c}', asked: '你问的是：',
    forget: '要忘掉这个吗？', forgetKeys: '轻点：忘掉   点两下：不忘', readKeys: '轻点：看下一页   点两下：不忘', said: '你说过，{t}', answer: 'AI 的回答，{t}', none: '没有记过这件事。', task: '我不会主动提醒你。',
    busy: '请稍等……', kept: '记下了。', undo: '轻点：说话   下滑：撤回   点两下：关闭', no: '没有记下。', stays: '还留着。', keepAll: '轻点：记下全部 {n} 页   点两下：不记',
    forgotten: '忘掉了。',
    more: '滑动看更多', slow: '电脑没有回应，可能没有完成。',
    today: '今天 {t}', yesterday: '昨天 {t}',
  },
  'zh-Hant': {
    keepNow: '還沒有記下。輕點才會記下。', forgetNow: '還沒有忘掉。輕點才會忘掉。',
    keep: '要記下這個嗎？', keepKeys: '輕點：記下   點兩下：不記', hereKeys: '輕點：記在這裡   滑動：問 {c}', notSent: '沒有發送給 {c}。', sendKeys: '輕點：問 {c}', asked: '你問的是：',
    forget: '要忘掉這個嗎？', forgetKeys: '輕點：忘掉   點兩下：不忘', readKeys: '輕點：看下一頁   點兩下：不忘', said: '你說過，{t}', answer: 'AI 的回答，{t}', none: '沒有記過這件事。', task: '我不會主動提醒你。',
    busy: '請稍等……', kept: '記下了。', undo: '輕點：說話   下滑：撤回   點兩下：關閉', no: '沒有記下。', stays: '還留著。', keepAll: '輕點：記下全部 {n} 頁   點兩下：不記',
    forgotten: '忘掉了。',
    more: '滑動看更多', slow: '電腦沒有回應，可能沒有完成。',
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
  const time = timeText(at, { lang });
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
  create({ now, open, leave, redraw, isOpen, post, ask, sure, confirms = false }) {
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
      }, (e) => { if (was.step === 'busy') { was.step = 'failed'; was.why = failure(was.lang, e.message); } }).then(() => { clearTimeout(slow); if (was.step !== 'undo' && was.step !== 'not') again(was); });
    }
    /** No after a yes: "Not kept." is said only once the computer has taken it out again. */
    function undo() {
      const was = it; it.step = 'undo'; it.redo = undo;
      const slow = setTimeout(() => { if (it === was && it.step === 'undo') { it.step = 'failed'; it.why = w().slow; again(was); } }, SLOW_MS);
      send('kept-no', { id: it.id }).then((r) => { if (r.ok) was.step = 'not'; else { was.step = 'over'; was.why = was.lang.startsWith('zh') ? r.zh : r.en; } },
        (e) => { was.step = 'failed'; was.why = failure(was.lang, e.message); }).then(() => { clearTimeout(slow); again(was); });
    }

    /** Words offered as a note instead of being sent: a swipe sends them after all, to the service named. */
    const swipeAsks = () => it.mode === 'keep' && Boolean(it.ask) && it.step === 'ask';
    function toAi() {
      if (now() - it.at < EARLY_MS) return;
      const was = it, question = it.ask;
      it.step = 'busy';
      quietly('kept-no', { id: it.id });
      sendOn(was, question);
    }
    /** The words go to the AI after all. The computer refuses when another company answers than the one shown. */
    function sendOn(was, question) {
      return send('kept-ask', { text: question, ...(was.company ? { company: was.company } : {}) }).then((r) => {
        if (r?.ok === false) { was.step = 'over'; was.why = was.lang.startsWith('zh') ? r.zh : r.en; again(was); return; }
        if (it === was && isOpen()) ask(question);
      }, (e) => { was.step = 'over'; was.why = failure(was.lang, e.message); again(was); });
    }

    // "Forget this?": every page of the note has been on the display before a tap forgets it
    const unread = () => (it.mode === 'forget' && it.step === 'ask' ? it.pages.findIndex((p, i) => i !== it.page && p.item === here().item && !it.read.has(i)) : -1);
    function move(by) {
      if (it.step !== 'ask' || !it.pages.length) return;
      const from = here().item, page = Math.max(0, Math.min(it.pages.length - 1, it.page + by));
      it.page = page;
      if (it.mode === 'show' && here().item !== from) quietly('kept-seen', { id: here().item.id });
    }

    return {
      take(tool) {
        const items = tool.do === 'keep' || tool.do === 'send' ? [{ text: tool.text, question: tool.question }] : tool.items;
        it = {
          mode: tool.do, read: new Set(), id: tool.id, task: Boolean(tool.task), again: Boolean(tool.again), hidden: false, lang: tool.lang ?? 'en', ask: tool.ask ?? '', company: tool.company ?? '', step: 'ask', page: 0, at: now(), why: '',
          pages: items.flatMap((item) => pagesOf(item.text, item.question ? 5 : 6).map((lines) => ({ item, lines }))),
        };
        return open();
      },
      /** The words large beside a sign, where all of them fit; else as lines of text. */
      screen() {
        const words = this.lines();
        if (!canPaint() || !it.pages.length || it.pages.length > 1 && it.pages.some((p) => p.item === it.pages[0].item && p !== it.pages[0]) || !['ask', 'busy', 'done', 'not'].includes(it.step)) return words;
        const { item } = here(), done = it.step === 'done' || it.step === 'not', top = words[0];
        // a tick: done. A cross: not kept. A pin: something that is kept, or is asked about; a cross there would look like a failure
        const icon = it.step === 'done' ? 'check' : it.step === 'not' && it.mode === 'keep' ? 'cross' : it.mode === 'show' ? 'speech' : 'pin';
        return saidScene({ icon, light: icon === 'cross' ? 9 : 15, top, said: item.text, note: done ? (it.task && it.step === 'done' ? words[1] : '') : item.question ? `${w().asked}${item.question}` : '', keys: words.at(-1), page: `${it.mode} ${it.step === 'busy' ? 'ask' : it.step} ${it.page}`, words }) ?? words;
      },
      /** The same in lines: for a screen reader, for the phone, and where nothing can be painted. */
      lines() {
        if (it.hidden) { it.hidden = false; it.at = now(); }              // back after a timer: a tap for that is not a yes
        const t = w(), talk = touches(it.lang, 'talk', 'close');
        if (!it.pages.length) return [t.none, '', it.step === 'busy' ? `${t.busy}   ${touches(it.lang, 'close')}` : it.step === 'ask' ? touches(it.lang, 'askAi', 'close') : it.why, ...(it.step === 'over' ? [talk] : [])];
        if (!confirms) it.read.add(it.page);
        const { item, lines } = here(), many = it.pages.length > 1, count = many ? `   ${it.page + 1}/${it.pages.length}` : '';
        if (it.step === 'over' || it.step === 'failed') return [...wrap(it.why, LINE_WIDTH, 6), '', it.step === 'over' ? talk : touches(it.lang, 'again', 'close')];
        if (it.step === 'not') return [it.mode === 'keep' ? t.no : t.stays, '', ...wrap(item.text, LINE_WIDTH, 3), '', talk];
        if (it.step === 'done') return [it.mode === 'keep' ? t.kept : t.forgotten, ...(it.task ? [t.task] : []), '', ...wrap(item.text, LINE_WIDTH, 3), '', it.mode === 'keep' ? t.undo : talk];
        const after = it.pages[it.page + 1];
        const question = item.question ? [cut(`${t.asked}${item.question}`)] : [];
        const words = lines.length + question.length < 6 ? ['', ...question, ...lines, ''] : [...question, ...lines, ''];
        const keys = (usual) => (it.step === 'ask' ? usual : t.busy);      // the words stay while the computer does it
        if (it.mode === 'send') return [t.notSent.replace('{c}', it.company), ...words, keys(t.sendKeys.replace('{c}', it.company))];
        if (it.mode === 'show') return [(item.question ? t.answer : t.said).replace('{t}', dayOf(item.at, now(), it.lang)) + count, ...words, keys(touches(it.lang, it.ask ? 'askAi' : 'talk', many ? 'move' : 'close'))];
        const said = it.again && it.step === 'ask' && (it.mode === 'keep' || unread() < 0);      // a yes was said: the tap is what counts. Not where a tap still turns the page
        return [said ? `${it.mode === 'keep' ? t.keepNow : t.forgetNow}${count}` : `${it.mode === 'keep' ? t.keep : t.forget}${count}${after ? `  ${t.more}` : ''}`, ...words, keys(it.mode === 'keep' ? (it.company ? t.hereKeys.replace('{c}', it.company) : many ? t.keepAll.replace('{n}', it.pages.length) : t.keepKeys) : unread() >= 0 ? t.readKeys : t.forgetKeys)];
      },
      tap() {
        if (it.step === 'busy' || it.step === 'undo') return undefined;
        if (it.step === 'failed') { if (it.mode !== 'forget') return it.redo(); it.step = 'ask'; it.at = now(); return undefined; }   // the words again, before it is gone
        if (it.step !== 'ask') return PASS;
        if (it.mode === 'show' && !it.ask) return PASS;
        if (now() - it.at < EARLY_MS) return undefined;
        const next = unread();
        if (next >= 0) { it.page = next; it.at = now(); return undefined; }
        if (it.mode !== 'show' && it.mode !== 'send') return yes();
        const was = it, question = it.ask;                                 // the same question, to the AI this time
        it.step = 'busy';
        settled(() => { was.step = 'ask'; }).then((ok) => ok && it === was && sendOn(was, question));
        return undefined;
      },
      untap,
      shown() { it?.read.add(it.page); },
      asks: () => it?.mode === 'forget' && it.step === 'ask',
      offers: () => ['keep', 'forget'].includes(it?.mode) && it.step === 'ask',
      up() { if (swipeAsks() && it.page === 0) return toAi(); return move(-1); },
      down() { if (it.mode === 'keep' && it.step === 'done') undo(); else if (swipeAsks() && it.page === it.pages.length - 1) toAi(); else move(1); },
      /** A double tap is a no, and the display says what became of it. */
      close() {
        if (it.mode === 'keep' && (it.step === 'busy' || (it.step === 'failed' && it.redo === yes))) { undo(); return STAY; }
        if (it.mode !== 'show' && it.mode !== 'send' && it.step === 'ask' && it.pages.length) { if (it.mode === 'keep') quietly('kept-no', { id: it.id }); it.step = 'not'; return STAY; }
        if (it.mode === 'forget' && it.step === 'busy' && back) { back = null; it.step = 'not'; return STAY; }   // nothing was sent yet
        it = null;
        return undefined;
      },
      // a yes under way stays a yes. Left for a sentence: the computer drops the note unless that sentence is about it ("yes", "keep it")
      away() { if (it?.mode === 'keep' && it.step === 'ask') quietly('kept-no', { id: it.id, left: true }); it = null; },
      tick() { if (it && !isOpen()) it.hidden = true; },
    };
  },
};
