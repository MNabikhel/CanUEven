// The result card: what the assistant did after one sentence, in lines (assistant/api.md, "tool"). What the page
// itself has to start, a timer or lines of a list, starts without opening. Questions that need a tap come one after
// another, each by the tool that asks it everywhere else (connect.js, kept.js), here inside the card.
import connect from './connect.js';
import kept from './kept.js';
import { wrap, clock, inLanguage, timeText, pixelsOf, page as paged, LINE_WIDTH, LINES, PASS, STAY } from './text.js';
import { canPaint, picture } from './pick.js';
import { saidScene } from './scenes.js';
import { LINE } from './draw.js';
import { L, MARK, mark } from './lens.js';
import { keys as touches } from './menu.js';

const WORDS = {
  en: {
    go: 'Tap: go on', undo: 'Up: take back', more: 'Down: read on', up: 'Up: back', busy: 'One moment...',
    back: 'Taken back.', unsaved: 'Not all of it was taken back: the computer could not save. Swipe up to try again.', late: 'That can not be taken back any more.', part: 'Only the timer, focus session or list was taken back.', lost: 'The computer does not answer. Swipe up to try again.',
    yes: 'Done. {x}', no: 'Not done: {x}', unsure: 'No answer yet. It may have been done: {x}', waits: 'This waits for your tap.',
    timer: 'Timer {t} {n}, running', plain: 'Timer {t}, running', at: 'Reminder at {t}: {n}', bare: 'Reminder at {t}', many: 'Timer {t} {n}: not started, too many are running', list: 'On your list: {x}', off: 'Off your list: {x}', missing: 'Not on your list: {x}', named: '{l}: {x}',
    stop: '{n}: stopped', pause: '{n}: paused', resume: '{n}: goes on', restart: '{n}: from the start', add: '{n}: {t} more', which: 'Timer: not clear which one. Nothing was changed there.', idle: 'No timer is running.',
    added: '{t} is on your list', ticked: '{t} is ticked off', toAdd: 'Not added yet, waits for your tap: {x}', toTick: 'Not ticked off yet, waits for your tap: {x}', toDo: 'Waits for your tap: {x}', focus: 'Focus session', noFocus: 'Focus session: none is running that this could be done to.', cannot: 'One part can not be done here.', next: '{n}: starts next', unstarted: '{n}: not started', colon: ': ', comma: ', ',
  },
  zh: {
    go: '轻点：继续', undo: '上滑：撤回', more: '下滑：继续看', up: '上滑：返回', busy: '请稍等……',
    back: '已撤回。', unsaved: '没有全部撤回：电脑无法保存。上滑再试一次。', late: '已经不能撤回了。', part: '只撤回了计时、专注或清单。', lost: '电脑没有回复。上滑再试一次。',
    yes: '完成了。{x}', no: '没有做：{x}', unsure: '还没有回应，可能已经执行：{x}', waits: '等你轻点确认。',
    timer: '计时 {t} {n}，已开始', plain: '计时 {t}，已开始', at: '{t} 提醒：{n}', bare: '{t} 提醒', many: '计时 {t} {n}：没有开始，计时太多了', list: '清单加上了：{x}', off: '清单去掉了：{x}', missing: '清单上没有：{x}', named: '{l}：{x}',
    stop: '{n}：已停止', pause: '{n}：已暂停', resume: '{n}：继续', restart: '{n}：重新开始', add: '{n}：加 {t}', which: '计时：不清楚是哪一个。那里什么都没有改。', idle: '现在没有计时。',
    added: '“{t}”已加到清单', ticked: '“{t}”已勾掉', toAdd: '还没加上，等你轻点确认：{x}', toTick: '还没勾掉，等你轻点确认：{x}', toDo: '等你轻点确认：{x}', focus: '专注', noFocus: '专注：现在没有可以这样做的专注时段。', cannot: '有一部分在这里做不了。', next: '{n}：接着开始', unstarted: '{n}：没有开始', colon: '：', comma: '、',
  },
  'zh-Hant': {
    go: '輕點：繼續', undo: '上滑：撤回', more: '下滑：繼續看', up: '上滑：返回', busy: '請稍等……',
    back: '已撤回。', unsaved: '沒有全部撤回：電腦無法儲存。上滑再試一次。', late: '已經不能撤回了。', part: '只撤回了計時、專注或清單。', lost: '電腦沒有回覆。上滑再試一次。',
    yes: '完成了。{x}', no: '沒有做：{x}', unsure: '還沒有回應，可能已經執行：{x}', waits: '等你輕點確認。',
    timer: '計時 {t} {n}，已開始', plain: '計時 {t}，已開始', at: '{t} 提醒：{n}', bare: '{t} 提醒', many: '計時 {t} {n}：沒有開始，計時太多了', list: '清單加上了：{x}', off: '清單去掉了：{x}', missing: '清單上沒有：{x}', named: '{l}：{x}',
    stop: '{n}：已停止', pause: '{n}：已暫停', resume: '{n}：繼續', restart: '{n}：重新開始', add: '{n}：加 {t}', which: '計時：不清楚是哪一個。那裡什麼都沒有改。', idle: '現在沒有計時。',
    added: '「{t}」已加到清單', ticked: '「{t}」已勾掉', toAdd: '還沒加上，等你輕點確認：{x}', toTick: '還沒勾掉，等你輕點確認：{x}', toDo: '等你輕點確認：{x}', focus: '專注', noFocus: '專注：現在沒有可以這樣做的專注時段。', cannot: '有一部分在這裡做不了。', next: '{n}：接著開始', unstarted: '{n}：沒有開始', colon: '：', comma: '、',
  },
};
const EARLY_MS = 600;                      // a touch this soon was meant for what was on the display before
const READ_MS = 3000;                      // the lines stay this long before a question or an app follows
const UNDO_WAIT = 15000, CARDS = 8;        // cards whose timers and lines can still be taken back by voice
const ASKS = { connect, kept }, NO = { connect: 'connect-no', kept: 'kept-no' };
const PLACES = { timer: ['Timers', '计时', '計時'], list: ['Checklists', '清单', '清單'] };   // what the computer calls them (assistant/own.mjs)
PLACES.focus = PLACES.timer;                                               // a focus session is one of the timers' things
const OPENS = /(?:^|\n)[(（](?:Opens on the glasses\.|在眼镜上打开|在眼鏡上打開)[)）]\s*$/;
const fill = (s, values) => s.replace(/\{(\w)\}/g, (all, name) => values[name] ?? all);
/** What a question is about, in the words of the person: a to-do by its own words. */
const about = (ask, t) => (ask.connector ? `${ask.connector}${t.colon}${ask.todo?.text ?? ask.title}` : ask.text ?? '');
const TOP = 12, SIDE = L.mark, WIDE = 504, NARROW = 39, EDGE = L.foot;   // beside the signs a line has 480 dots

/** Rows [{ from, text, no }] as lines [{ text, no, first }], with nothing cut off: a word longer than a line goes on on the next. */
function linesOf(rows, width, colon) {
  const long = new RegExp(`[^\\s\\u2e80-\\ua4cf\\uac00-\\ud7a3\\uf900-\\ufaff\\uff00-\\uff60]{${Math.floor(width * 0.7)}}(?=\\S)`, 'gu');
  return rows.flatMap((r) => `${r.from ? `${r.from}${colon}` : ''}${r.text}`.replace(long, '$& ').split('\n').flatMap((part) => wrap(part, width, Infinity)).map((text, i) => ({ text, no: Boolean(r.no), done: Boolean(r.done), open: Boolean(r.open), part: Boolean(r.part), first: !i })));
}
/** Each row with its sign (a tick: done; a cross: not done; a ring: nobody knows yet; a flag: only a part; a dot: something to read), and a little room between a few of them. The glasses take 8 texts on a
 *  page and two are the page's own, so 6 at most (Even's simulator 0.9.5 refuses a ninth). */
const sign = (g, y) => (g.no ? { icon: 'cross', at: [MARK, y], size: L.icon.mark, width: L.line, light: L.quiet } : g.done ? mark(y, { done: true, lit: true })
  : g.part ? { icon: 'flag', at: [MARK, y], size: L.icon.mark, width: L.line, light: L.on } : g.open ? mark(y, { lit: true }) : { circle: [MARK, y, 8], line: L.on, width: L.line, fill: L.on });
/** count: "2/3", at the right of the top line, where a screen says how many there are. */
function rowsScene({ lines, count, keys, words, page }) {
  const groups = [];
  for (const l of lines) if (l.first || !groups.length) groups.push({ ...l, lines: [l.text] }); else groups.at(-1).lines.push(l.text);
  const loose = groups.length + (count ? 2 : 1) <= 6, all = lines.length, gap = loose && groups.length > 1 ? Math.min(14, Math.floor((EDGE - 8 - TOP - all * LINE) / groups.length)) : 0;
  let y = TOP;
  const signs = groups.map((g) => { const at = y; y += g.lines.length * LINE + gap; return { ...g, y: at }; });
  const wide = count ? L.right - pixelsOf(count) - SIDE : WIDE;
  const text = (x, top, w, rows, dim = false) => ({ x, y: top, w, h: rows.length * LINE + 2, text: rows.join('\n'), dim });
  return {
    words, page,
    texts: [...(loose ? signs.map((g) => text(SIDE, g.y, wide, g.lines)) : [text(SIDE, TOP, wide, lines.map((l) => l.text))]), ...(count ? [text(L.right - pixelsOf(count), TOP, pixelsOf(count) + 12, [count], true)] : []), text(L.left, EDGE, L.wide + 8, [keys], true)],
    pictures: [picture(0, TOP, 48, 2 * Math.ceil((y - TOP) / 2), signs.filter((g) => g.first).map((g) => sign(g, g.y - TOP + 14)))],
  };
}

export default {
  kind: 'did',
  create(page) {
    const { now, open, isOpen, post, other, confirms = false } = page;
    let it = null;                         // the card: { id, lang, rec, page, at: since when it can be read (0: not yet), next, open, q: the question on it, note, busy, seen }
    let tapped = null;                     // what the last tap was for: { q } or { card }
    const cards = new Map();               // id -> { main, results, parts, own, computer, undone }: the display can forget a card that is still taken back by voice
    const w = (lang = it.lang) => inLanguage(WORDS, lang);
    const send = (name, body, ms) => Promise.resolve().then(() => post(name, body, undefined, ms));
    const quietly = (name, body) => { send(name, body).catch(() => {}); };
    const mark = () => { it.at = confirms ? 0 : now(); };
    const early = () => !it.at || now() - it.at < EARLY_MS;
    /** What has not happened yet because it waits for a tap: said on the card, so that nobody takes it for done. */
    function waiting() {
      const t = w();
      return it.next.filter((a) => !it.rec.main.some((l) => l.from === a.connector && l.text === t.waits))
        .map((a) => ({ text: fill(a.todo?.do === 'add' ? t.toAdd : a.todo?.do === 'tick' ? t.toTick : t.toDo, { x: a.todo?.text ?? about(a, t) }) }));
    }
    /** A focus session comes up by itself after the lines: said on the card, which names only the rest. */
    const toStart = () => it.open?.kind === 'focus' && it.open.do === 'start';
    function rows() {
      const note = it.busy || it.note ? [{ text: it.busy ? w().busy : it.note, no: !it.busy }] : [], done = [...it.rec.main, ...it.rec.results], still = [...waiting(), ...(toStart() ? [{ text: fill(w().next, { n: w().focus }) }] : [])];
      // last, where all of it is on one page; else first, so that it is seen at once
      return linesOf([...note, ...done, ...still], canPaint() ? NARROW : LINE_WIDTH, w().colon).length < LINES ? [...note, ...done, ...still] : [...note, ...still, ...done];
    }
    const can = () => !it.busy && !it.rec.over && (it.rec.computer || it.rec.own);
    function pages() {
      const wide = canPaint() ? NARROW : LINE_WIDTH, one = linesOf(rows(), wide, w().colon);
      // where there are pages, the count stands beside the first row, which ends before it
      const all = one.length > LINES - 1 && canPaint() ? linesOf(rows(), NARROW - 4, w().colon) : one, most = all.length > LINES - 1 ? LINES - 2 : LINES - 1, out = [];
      // a row of a few lines is not split over two pages
      for (let i = 0; i < all.length;) {
        let end = i + 1;
        while (end < all.length && !all[end].first) end++;
        const row = all.slice(i, end), fits = out.length && out.at(-1).length + row.length <= most;
        if (fits) out.at(-1).push(...row);
        else if (row.length <= most && (row.length <= 3 || !out.length || out.at(-1).length === most)) out.push(row);
        else { const room = out.length ? most - out.at(-1).length : 0; if (room) out.at(-1).push(...row.splice(0, room)); while (row.length) out.push(row.splice(0, most)); }
        i = end;
      }
      return out.length ? out : [[]];
    }

    // ---- what the page does itself
    /** Does one tool without opening it: { rows, undo }. */
    function quiet(tool, t, lang) {
      if (tool.kind === 'timer' && tool.do === 'start') {
        const made = [];
        other('timer').misheard(tool.instead);                             // first, so that there is room for the right one
        const said = (tool.timers ?? [tool]).map(({ seconds, label = '', at, clock: hour }) => {
          const id = other('timer').start(seconds, label, lang, '', at, hour);
          if (id) made.push(id);
          const values = { t: at ? timeText(at, { lang }) : clock(seconds), n: label };
          return id ? { text: fill(at ? (label ? t.at : t.bare) : label ? t.timer : t.plain, values) } : { text: fill(t.many, values).replace(/ (?=[:：])/, ''), no: true };
        });
        return { rows: said, made, undo: made.length ? () => made.forEach((id) => other('timer').drop(id)) : null };
      }
      if (tool.kind === 'timer') {
        const did = t[tool.do] && other('timer').quietly(tool);
        if (did) return { rows: did.names.map((n) => ({ text: fill(t[tool.do], { n, t: clock(tool.seconds ?? 0) }) })), undo: did.undo };
        return { rows: [{ text: tool.all || other('timer').idle() ? t.idle : t.which, no: true }] };
      }
      if (tool.kind === 'focus') {
        const back = other('focus').quietly(tool.do);
        return back ? { rows: [{ text: fill(t[tool.do], { n: t.focus }) }], undo: back } : { rows: [{ text: t.noFocus, no: true }] };
      }
      if (tool.kind === 'list' && ['start', 'add'].includes(tool.do)) return { rows: [{ text: fill(tool.title ? t.named : t.list, { l: tool.title, x: tool.items.join(t.comma) }) }], undo: other('list').put(tool.title, tool.items, lang) };
      if (tool.kind === 'list' && tool.do === 'change') {
        const off = tool.off ?? [], { missing, undo } = other('list').strike(off), gone = off.filter((x) => !missing.includes(x));
        return { rows: [...(gone.length ? [{ text: fill(t.off, { x: gone.join(t.comma) }) }] : []), ...(missing.length ? [{ text: fill(t.missing, { x: missing.join(t.comma) }), no: true }] : [])], undo };
      }
      return { rows: [{ text: t.cannot, no: true }] };
    }
    function begin(tool, lang) {
      const t = w(lang), main = (tool.lines ?? []).map((l) => ({ from: l.from ?? '', text: String(l.text ?? '').replace(OPENS, ''), no: l.no, done: l.done, ...(l.answer ? { own: true, answer: true } : {}) })).filter((l) => l.text), parts = [], also = tool.also ?? [], timers = [];
      for (const each of also) {
        const did = quiet(each, t, lang), first = each.timers?.[0] ?? each;
        // the computer's own line for it, which cannot know whether the timer started: this one takes its place
        const mine = main.filter((l) => !l.own && !l.no && PLACES[each.kind]?.includes(l.from));
        // for what is not started (stop, pause, a focus session) that line is only the order said again: it goes whatever it says
        const line = each.kind === 'list' || each.do === 'start' ? mine.find((l) => (each.kind === 'list' ? (each.off ? each.off.some((i) => l.text.includes(i)) : each.items?.every((i) => l.text.includes(i))) : first.seconds && l.text.includes(clock(first.seconds)))) ?? mine.find((l) => (each.kind === 'list' ? /^- /m : /\d:\d\d/).test(l.text))
          : mine.find((l) => !/\d:\d\d/.test(l.text)) ?? mine[0];
        main.splice(line ? main.indexOf(line) : main.length, line ? 1 : 0, ...did.rows.map((r) => ({ from: '', own: true, done: !r.no, asked: line?.text, ...r })));
        if (did.undo) parts.push(did.undo);
        timers.push(...(did.made ?? []));
      }
      if (also.some((a) => a.kind === 'timer' && a.do === 'start')) other('timer').requested(timers);
      return { main, results: [], parts, own: parts.length > 0, computer: Boolean(tool.undo) && (!also.length || main.some((l) => !l.own && !l.no)), undone: false, over: false };
    }
    /** What the page started is gone again; twice is once. */
    function takeBack(rec) { if (rec.undone) return; rec.undone = true; for (const undo of rec.parts.reverse()) undo(); rec.parts = []; }
    /** Taken back: what still waited for a tap is a no, and is not asked any more. */
    function unask() {
      const t = w(), asks = it.next.splice(0);
      decline(asks);
      it.open = null;
      it.rec.main = it.rec.main.filter((l) => !asks.some((a) => a.connector === l.from && l.text === t.waits));
      it.rec.results.push(...asks.map((a) => ({ from: '', text: fill(t.no, { x: about(a, t) }).trimEnd(), no: true })));
    }
    function undo() {
      const was = it, { rec } = it;
      const over = (text, how) => { rec.over = true; rec.main = [{ from: '', text, ...how }, ...rec.main.filter((l) => l.answer)]; was.note = ''; ended(); };
      const ended = () => { was.busy = false; was.page = 0; if (it === was) { mark(); if (isOpen()) open(); } };
      unask(); takeBack(rec);
      if (!rec.computer) return over(w().back);
      was.busy = true; was.page = 0;
      const t = w();
      send('did-undo', { id: was.id }, UNDO_WAIT).then((r) => (r.again ? (was.note = t.unsaved, ended()) : r.ok ? over(t.back) : rec.own ? over(t.part, { part: true }) : over(t.late, { no: true })), () => { was.note = t.lost; ended(); });
      return undefined;
    }

    // ---- the questions
    const decline = (asks) => { for (const a of asks) if (NO[a.kind]) quietly(NO[a.kind], { id: a.id }); };
    function drop() { const was = it; it = null; if (was) { was.q?.tool.away(); decline(was.next); } }
    /** On to what comes after the lines: the next question, or the app. */
    function goOn() {
      if (it.next.length) { question(it.next.shift()); return undefined; }
      const was = it, tool = it.open;
      it.open = null;
      const took = other(tool.kind)?.take({ ...tool, lang: tool.lang ?? was.lang });
      if (!isOpen() && it === was) it = null;                              // the display is the other tool's now
      return took;
    }
    function question(ask) {
      const card = it, q = { ask, card, sent: false, back: false, row: null, tool: null }, here = () => it === card && card.q === q;
      if (!ASKS[ask.kind]) { settle(q, 'no'); return; }
      card.q = q;
      q.tool = ASKS[ask.kind].create({ ...page, isOpen: () => here() && isOpen(), redraw: () => { if (here()) page.redraw(); }, open: () => (here() && isOpen() ? open() : true),
        post(name, body, ...more) {
          const answer = Promise.resolve().then(() => post(name, body, ...more)), why = (r) => (card.lang.startsWith('zh') ? r.zh : r.en) ?? '';
          if (/-(?:yes|forget)$/.test(name)) { q.sent = true; answer.then((r) => { if (!q.back) settle(q, r.ok ? 'yes' : 'no', r.ok ? '' : why(r)); }, () => { if (!q.back) settle(q, 'unsure'); }); }
          else if (/-no$/.test(name) && q.sent) { q.back = true; answer.then((r) => settle(q, r.ok ? 'no' : 'unsure', r.ok ? '' : why(r)), () => settle(q, 'unsure')); }
          return answer;
        } });
      mark();
      q.tool.take({ ...ask, lang: ask.lang ?? card.lang });
    }
    /** What became of a question stands on the card; then the next one, or the card again. */
    function settle(q, how, why = '', draw = true) {
      const { card, ask } = q, { rec } = card, t = w(card.lang), done = how === 'yes' && { add: t.added, tick: t.ticked }[ask.todo?.do];
      const said = done ? done.replace('{t}', () => ask.todo.text) : fill(t[how], { x: about(ask, t) }).trimEnd();
      const row = { from: '', text: `${said}${why ? `\n${why}` : ''}`, no: how === 'no', done: how === 'yes', open: how === 'unsure' };
      if (q.row) Object.assign(q.row, row); else { rec.results.push(q.row = row); const i = rec.main.findIndex((l) => l.from === ask.connector && l.text === t.waits); if (i >= 0) rec.main.splice(i, 1); }
      if (it !== card) return;
      if (card.q === q || !card.q && !q.tool) {
        card.q = null;
        if (card.next.length) question(card.next.shift()); else { card.page = pages().length - 1; mark(); }
      }
      if (draw && isOpen() && !card.q) open();
    }

    return {
      take(tool) {
        const lang = tool.lang ?? 'en', id = String(tool.id ?? '');
        if (tool.do === 'again') {                                         // said, and not all of it could be saved: the card stays, to try again
          const rec = cards.get(id);
          if (!rec) return false;
          takeBack(rec); drop();
          it = { id, lang, rec, page: 0, at: 0, next: [], open: null, q: null, note: w(lang).unsaved, busy: false, seen: true };
          mark(); return open();
        }
        if (tool.do === 'undone') {
          const rec = cards.get(id);
          if (!rec) return false;                                          // the page shows the reply
          if (it?.id === id) unask();
          takeBack(rec); rec.over = true; rec.main = [{ from: '', text: w(lang).back }];
          // too late for the computer's part (also after a restart, when it no longer knows that the page had one): what went here is said
          if (tool.late && rec.own) { rec.main = [{ from: '', text: w(lang).part }]; drop(); it = { id, lang, rec, page: 0, at: 0, next: [], open: null, q: null, note: '', busy: false, seen: true }; mark(); return open(); }
          if (rec.computer) return false;                                  // only the reply knows how that went
          drop(); it = { id, lang, rec, page: 0, at: 0, next: [], open: null, q: null, note: '', busy: false, seen: true };
          mark(); return open();
        }
        drop();
        const rec = cards.get(id) ?? begin(tool, lang);                    // the same result once more (its answer was lost): nothing starts twice
        cards.delete(id); cards.set(id, rec);
        // for the chat on the computer (panel/chat.js): what became of each line, which it says as done only from here
        tool.told = rec.main.map(({ from, text, no, own, asked }) => ({ from, text, no: Boolean(no), own: Boolean(own), asked }));
        if (cards.size > CARDS) cards.delete(cards.keys().next().value);
        it = { id, lang, rec, page: 0, at: 0, next: [...(tool.next ?? [])], open: tool.open ?? null, q: null, note: '', busy: false, seen: false };
        if (!rec.main.length && !rec.results.length) {
          if (!it.next.length && !it.open) { it = null; return false; }
          if (!it.next.length) return goOn();
          goOn();
        }
        mark();
        if (!confirms) this.shown();
        return open();
      },
      screen() {
        if (!it) return [''];
        if (it.q) return it.q.tool.screen();
        const t = w(), all = pages(), at = Math.min(it.page, all.length - 1), lines = all[at], many = all.length > 1, only = rows();
        const keys = `${it.next.length ? t.go : touches(it.lang, it.open ? 'open' : 'talk')}${can() && !at ? `   ${t.undo}` : ''}`, more = many ? `${at + 1}/${all.length}   ${at < all.length - 1 ? t.more : t.up}` : '';
        const words = paged([...lines.map((l) => l.text), ...(more ? [more] : [])], [keys]);
        if (!canPaint()) return words;
        const unsure = only[0]?.open || only[0]?.part;                   // nobody knows yet, or only a part of it: neither a tick nor a cross
        const large = only.length === 1 && !many && saidScene({ icon: only[0].no ? 'cross' : unsure ? 'flag' : can() || it.rec.over ? 'check' : 'speech', lit: !only[0].no && !unsure, top: only[0].from || ' ', said: only[0].text, keys, page: 'one', words });
        const count = many ? `${at + 1}/${all.length}` : '', below = many ? `   ${at < all.length - 1 ? t.more : t.up}` : '';
        return large || rowsScene({ lines, count, keys: `${keys}${below}`, words, page: `card ${at}` });
      },
      shown() {
        if (!it) return;
        it.at ||= now();
        if (!it.seen) { it.seen = true; quietly('did-seen', { id: it.id }); }
      },
      tap() {
        if (it.q) {
          if (early()) return undefined;                                   // the words of a question are on the display before anything is agreed to
          const { q } = it; tapped = { q };
          if (q.tool.tap() === PASS) settle(q, 'unsure', '', false);       // it has given up waiting: its last words were read
          return undefined;
        }
        if (!it.next.length && !it.open) return PASS;
        if (it.busy || early()) return undefined;
        tapped = { card: it };
        goOn();
        return undefined;
      },
      untap() {
        const was = tapped; tapped = null;
        if (was?.q) was.q.tool.untap?.();
        else if (was?.card && it === was.card && it.q && !it.q.sent) { it.next.unshift(it.q.ask); it.q = null; mark(); }
      },
      up() {
        if (it.q) { it.q.tool.up(); mark(); return; }
        if (it.page) { it.page--; mark(); return; }
        if (can() && !early()) undo();
      },
      down() {
        if (it.q) { it.q.tool.down(); mark(); return; }
        if (it.page < pages().length - 1) { it.page++; mark(); }
      },
      /** On a question a double tap is a no, and the next one follows. On the lines it closes, and what was not asked yet is not done. */
      close() {
        const q = it?.q;
        if (q && q.tool.close() === STAY) { if (!q.sent) settle(q, 'no', '', false); return STAY; }
        if (q) it.q = null;
        // closed before the focus session came up: it was not started, and that is read before the card goes
        else if (toStart()) { it.rec.results.push({ from: '', text: fill(w().unstarted, { n: w().focus }), no: true }); it.open = null; it.page = 0; decline(it.next.splice(0)); mark(); return STAY; }
        drop();
        return undefined;
      },
      away: drop,
      comesUp() { if (it) mark(); },
      about: () => (it ? { kind: 'did', id: it.id } : null),
      forget() { drop(); cards.clear(); },
      tick() {
        if (!it || !isOpen()) return;
        if (it.q) { it.q.tool.tick(); return; }
        if (!it.busy && it.at && now() - it.at >= READ_MS && it.page >= pages().length - 1 && (it.next.length || it.open)) { tapped = null; goOn(); }
      },
    };
  },
};
