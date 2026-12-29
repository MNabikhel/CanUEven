// "No to-do list yet": something was asked that needs a calendar or a service that is not connected (features/connect.mjs).
// A tap puts the button for it on the screen Connectors on the computer and keeps the question. When it is connected,
// this says so, and a tap asks the question in the ordinary way. Nothing is looked up before that tap.
import { cutsShort } from './pick.js';
import { wrap, cut, inLanguage, LINE_WIDTH, PASS } from './text.js';

const EARLY_MS = 600, OPEN_MS = 2000, AWAY_MS = 10000, CLOSING_MS = 700, ALONE_MS = 3000, NEWS_MS = 10 * 60000;
const WORDS = {
  en: {
    noTodos: 'No to-do list yet', noCalendar: 'No calendar is connected', connect: 'Connect {n}', atCalendar: 'On the computer: Connectors, then Your calendar, Connect.', atTodos: 'On the computer: Connectors, then To-dos.', at: 'On the computer: Connectors, then {n}, Connect.', keep: "I'll keep your question.",
    ask: 'Tap: show it there   Double tap: not now', there: 'Now on your computer', later: 'Double tap: not now',
    done: '{n} is connected', yourCalendar: 'Your calendar is connected', other: '{n} is connected', answer: 'Tap: answer it   Double tap: close', close: 'Double tap: close', again: 'Ask again.',
    waitTodos: 'Waiting: to-do list', waitCalendar: 'Waiting: calendar', wait: 'Waiting: {n}', keeps: 'a question that waits for a connection',
  },
  zh: {
    noTodos: '还没有待办清单', noCalendar: '还没有连接日历', connect: '连接 {n}', atCalendar: '电脑上：“连接”→“你的日历”→“连接”。', atTodos: '电脑上：“连接”→“待办、笔记和其他”。', at: '电脑上：“连接”→“{n}”→“连接”。', keep: '你的问题我先记着。',
    ask: '轻点：在电脑上打开   点两下：以后再说', there: '请看电脑', later: '点两下：以后再说',
    done: '{n} 已连接', yourCalendar: '日历已连接', other: '{n} 已连接', answer: '轻点：回答   点两下：关闭', close: '点两下：关闭', again: '请再问一次。',
    waitTodos: '等待连接：待办清单', waitCalendar: '等待连接：日历', wait: '等待连接：{n}', keeps: '一个等着连接的问题',
  },
  'zh-Hant': {
    noTodos: '還沒有待辦清單', noCalendar: '還沒有連接行事曆', connect: '連接 {n}', atCalendar: '電腦上：「連接」→「你的行事曆」→「連接」。', atTodos: '電腦上：「連接」→「待辦、筆記和其他」。', at: '電腦上：「連接」→「{n}」→「連接」。', keep: '你的問題我先記著。',
    ask: '輕點：在電腦上打開   點兩下：以後再說', there: '請看電腦', later: '點兩下：以後再說',
    done: '{n} 已連接', yourCalendar: '行事曆已連接', other: '{n} 已連接', answer: '輕點：回答   點兩下：關閉', close: '點兩下：關閉', again: '請再問一次。',
    waitTodos: '等待連接：待辦清單', waitCalendar: '等待連接：行事曆', wait: '等待連接：{n}', keeps: '一個等著連接的問題',
  },
};

/** A plug and its socket at the left, apart by so much; 0: closed. */
function plug(apart) {
  const y = 118, left = 34 - apart / 2, right = 96 + apart / 2;
  return [
    { path: [6, y, left, y], line: 7, width: 6 }, { box: [left, y - 28, 46, 56], line: 15, width: 4, round: 12 },
    { path: [left + 46, y - 12, left + 62, y - 12], line: 15, width: 6 }, { path: [left + 46, y + 12, left + 62, y + 12], line: 15, width: 6 },
    { box: [right, y - 28, 46, 56], line: 15, width: 4, round: 12 }, { path: [right + 46, y, Math.min(172, right + 46 + 30), y], line: 7, width: 6 },
  ];
}

export default {
  kind: 'plug',
  create({ now, open, isOpen, leave, redraw, get, post, ask, sure }) {
    let it = null;    // { ticket, what, name, question, lang, step: 'ask' | 'shown' | 'connected' | 'late', at, looked, news, seen, to, other }
    let asking = false;
    const w = () => inLanguage(WORDS, it.lang);
    // the made-up connection is called Sample, also on a Chinese display
    const named = (n) => (n === 'Sample' && it.lang.startsWith('zh') ? (it.lang === 'zh' ? '示例' : '範例') : n);
    const fill = (s) => s.replace('{n}', named(it.to ?? it.name));
    const drop = () => { if (it && (it.step === 'ask' || it.step === 'shown')) { const { ticket } = it; Promise.resolve().then(() => post('connect-drop', { ticket })).catch(() => {}); } };
    const title = () => (it.step === 'shown' ? w().there : it.step === 'ask' ? (it.what === 'calendar' ? w().noCalendar : it.what === 'todos' ? w().noTodos : fill(w().connect))
      : it.what === 'calendar' ? w().yourCalendar : fill(w().done));
    // exactly what is to be pressed on the computer, before the tap and after it
    const where = () => (it.what === 'calendar' ? w().atCalendar : it.what === 'todos' ? w().atTodos : fill(w().at));
    const under = () => (it.step === 'ask' ? [where(), ...(it.question ? [w().keep] : [])] : it.step === 'shown' ? [where()]
      : it.step === 'late' ? [w().again] : it.question ? [`${it.lang.startsWith('zh') ? '“' : '"'}${it.question}${it.lang.startsWith('zh') ? '”' : '"'}`] : []);
    const other = () => (it.other && (it.step === 'ask' || it.step === 'shown') ? (it.other.kind === 'calendar' ? w().yourCalendar : w().other.replace('{n}', named(it.other.name))) : '');
    const bottom = () => (it.step === 'ask' ? w().ask : it.step === 'shown' ? w().later : it.step === 'connected' && it.question ? w().answer : w().close);
    /** The news never covers anything: shown here if this is on the display, else it is a line on the first screen. */
    function tell() {
      if (!it?.news || !isOpen()) return;
      redraw(); it.news = false; it.seen = now();
    }
    /** A tap that cannot be taken back waits until it was surely not the first half of Even's menu. */
    function when(then) {
      const was = it, mine = was.waits = {}, wait = sure();
      const settled = (ok) => { if (it !== was || was.waits !== mine) return; was.waits = null; if (ok) then(was); };
      if (wait === true) settled(true); else Promise.resolve(wait).then(settled);
    }
    async function look() {
      const was = it;
      asking = true; was.looked = now();
      let got = null;
      try { got = await get(`connect-state?t=${encodeURIComponent(was.ticket)}`); } catch { /* no answer right now: ask again in a moment */ }
      asking = false;
      if (!got || it !== was || (was.step !== 'ask' && was.step !== 'shown')) return;
      if (got.state === 'over') { it = null; if (isOpen()) leave(); return; }
      if (got.state === 'waiting') { it.other = got.other ?? null; if (isOpen()) redraw(); return; }
      it.step = got.state === 'late' ? 'late' : 'connected'; it.to = got.name; it.other = null; it.news = true; it.done = now();
      tell();
    }
    return {
      take(tool) {
        const before = tool.keep && it?.what === tool.what ? it.question : '';
        it = { ticket: tool.ticket, what: tool.what, name: tool.name ?? '', question: String(tool.question || before || ''), lang: tool.lang ?? 'en', step: 'ask', at: now(), looked: now(), other: null };
        return open();
      },
      screen() {
        const said = under(), more = other();
        return [title(), '', ...said.flatMap((s) => wrap(s, LINE_WIDTH, 4)), ...(more ? ['', cut(more)] : []), '', bottom()];
      },
      picture() {
        const said = under(), more = other(), closing = it.step === 'connected' || it.step === 'late';
        const apart = !closing ? (it.step === 'shown' ? 34 : 16) : now() - it.done < CLOSING_MS ? 8 : 0;
        const shapes = [
          ...plug(apart),
          { text: title(), at: [192, 62], size: 32, bold: true, room: 372, lines: 2 },
          { text: said[0] ?? '', at: [192, 140], size: 23, light: 11, room: 372, lines: it.step === 'connected' ? 3 : 2 },
          ...(said[1] ? [{ text: said[1], at: [192, 196], size: 23, light: 11, room: 372, lines: 2 }] : []),
          ...(more ? [{ text: more, at: [192, 236], size: 20, light: 8, room: 372 }] : []),
        ];
        // what to press on the computer is never cut short
        return cutsShort(shapes) ? null : { words: this.screen().filter(Boolean).join('\n'), bottom: bottom(), shapes };
      },
      tap() {
        if (!it) return PASS;
        if (now() - (it.seen ?? it.at) < EARLY_MS) return undefined;          // meant for what was there before
        if (it.step === 'ask') {
          when((was) => {
            was.step = 'shown'; was.at = now(); redraw();
            Promise.resolve().then(() => post('connect-want', { ticket: was.ticket })).then((r) => { if (r.ok === false && it === was) { it = null; if (isOpen()) leave(); } }, () => {});
          });
          return undefined;
        }
        if (it.step === 'connected' && it.question) when((was) => { it = null; leave(true); ask(was.question); });
        return undefined;
      },
      untap() { if (it) it.waits = null; },
      // opened from the first screen: the news is seen now
      fromHome() { if (it?.news) { it.news = false; it.seen = now(); } },
      close() { drop(); it = null; return undefined; },
      // a question asked before the tap: not now. After the tap it goes on waiting, and the first screen says so
      away() { if (it && (it.step === 'ask' || (it.step !== 'shown' && !it.news))) { drop(); it = null; } },
      note() {
        if (it?.news) return title();
        return it?.step === 'shown' ? (it.what === 'calendar' ? w().waitCalendar : it.what === 'todos' ? w().waitTodos : fill(w().wait)) : '';
      },
      swipes: () => it?.step === 'shown' || Boolean(it?.news),
      empty: () => !it,
      keeps() { return it?.question && it.step !== 'late' ? w().keeps : ''; },
      forget() { it = null; },
      tick() {
        if (!it) return;
        if ((it.step === 'ask' || it.step === 'shown') && !asking && now() - it.looked >= (isOpen() ? OPEN_MS : AWAY_MS)) look();
        tell();
        if (it?.news && now() - it.done >= NEWS_MS) it = null;
        if (it && !it.news && it.step === 'connected' && !it.question && isOpen() && now() - it.seen >= ALONE_MS) { it = null; leave(); }
      },
    };
  },
};
