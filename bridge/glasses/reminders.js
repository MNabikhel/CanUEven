// Reminders for another day (features/reminders.mjs). "Set this reminder?" and "Remove this
// reminder?" wait for a tap. While the page is open it asks the computer every few seconds what is
// due, and shows it as soon as the display is free; a tap says it was seen. While the computer cannot be reached,
// those of the next hours that the page holds already ring from there.
import { wrap, inLanguage, timeText, LINE_WIDTH } from './text.js';
import { dayOf } from './kept.js';

const STAY = 'stay';                       // as in index.js, which imports this file
const EVERY_MS = 10000, ANSWER_MS = 20000, EARLY_MS = 600, MOST_SHOWN = 2, LATE_MS = 90000;   // LATE_MS: due longer ago than this is "missed", as in features/reminders.mjs
const OFFER_MS = 20000;                    // a question or its answer has the display this long before a reminder that is due may take it

const WORDS = {
  en: {
    set: 'Set this reminder?', cancel: 'Remove this reminder?', cancelAll: 'Remove all {n} reminders?', setKeys: "Tap: set   Double tap: don't", cancelKeys: "Tap: remove   Double tap: don't",
    setNow: 'Not set yet. Tap to set it.', cancelNow: 'Not removed yet. Tap to remove it.', cancelAllNow: 'Not removed yet. Tap: remove all {n}.',
    busy: 'One moment...', done: 'Reminder set.', removed: 'Removed.', not: 'Not done.', open: 'It rings only while CanUEven is open.',
    due: 'Reminder', missed: 'Missed reminder', more: '{n} more after this', hidden: 'Open "From anywhere" to read it.', ok: 'Tap: OK', close: 'Double tap: close', retry: 'Tap: try again   Double tap: close', noWords: '(no words)',
  },
  zh: {
    set: '要设置这个提醒吗？', cancel: '要取消这个提醒吗？', cancelAll: '要取消全部 {n} 个提醒吗？', setKeys: '轻点：设置   点两下：不设', cancelKeys: '轻点：取消提醒   点两下：保留',
    setNow: '还没有设置。轻点才会设置。', cancelNow: '还没有取消。轻点才会取消。', cancelAllNow: '还没有取消。轻点会取消全部 {n} 个。',
    busy: '请稍等……', done: '提醒已设置。', removed: '已取消。', not: '没有改动。', open: '只有打开着 CanUEven 时才会提醒。',
    due: '提醒', missed: '错过的提醒', more: '后面还有 {n} 个', hidden: '请用“在任何地方”打开后查看。', ok: '轻点：知道了', close: '点两下：关闭', retry: '轻点：再试一次   点两下：关闭', noWords: '（没有内容）',
  },
  'zh-Hant': {
    set: '要設定這個提醒嗎？', cancel: '要取消這個提醒嗎？', cancelAll: '要取消全部 {n} 個提醒嗎？', setKeys: '輕點：設定   點兩下：不設', cancelKeys: '輕點：取消提醒   點兩下：保留',
    setNow: '還沒有設定。輕點才會設定。', cancelNow: '還沒有取消。輕點才會取消。', cancelAllNow: '還沒有取消。輕點會取消全部 {n} 個。',
    busy: '請稍等……', done: '提醒已設定。', removed: '已取消。', not: '沒有改動。', open: '只有打開著 CanUEven 時才會提醒。',
    due: '提醒', missed: '錯過的提醒', more: '後面還有 {n} 個', hidden: '請用「在任何地方」打開後查看。', ok: '輕點：知道了', close: '點兩下：關閉', retry: '輕點：再試一次   點兩下：關閉', noWords: '（沒有內容）',
  },
};

export default {
  kind: 'reminders',
  create({ now, open, leave, redraw, isOpen, takeOver, turn = () => true, get, post, other, held = () => [] }) {
    let view = null;                       // { mode: 'offer', ... } or { mode: 'ring', items }
    let waiting = null;                    // the question a reminder that rings has taken the place of: it comes back
    let due = [], asked = -Infinity, asking = false;
    let heard = -Infinity, untold = [];    // when the computer that answered last was asked; the OKs it has not heard of
    const missed = new Map();              // id -> was it missed when first heard of
    const seen = new Set();
    const w = () => inLanguage(WORDS, view.lang);
    const lines = (text, most) => wrap(text, LINE_WIDTH, most);
    function look() {
      if (asking || Math.abs(now() - asked) < EVERY_MS) return;
      asking = true; asked = now();
      Promise.resolve().then(() => get('reminders-due', ANSWER_MS)).then((r) => {
        heard = asked; for (const body of untold.splice(0)) tell(body);
        due = (r?.due ?? []).filter((d) => !seen.has(d.id));
        for (const d of due) if (!missed.has(d.id)) missed.set(d.id, d.missed);
        if (Array.isArray(r?.due) && !r.waits) elsewhere();
      }).catch(() => {
        // The computer cannot be reached. The page holds the next reminders for its first screen (held: only those that may be shown
        // over this connection): one whose time has come since the last answer rings all the same (or just before: two clocks differ a little).
        for (const p of held()) {
          const at = p.rings ?? p.start;
          if (!p.id || at > now() || at <= heard - LATE_MS || seen.has(p.id) || due.some((d) => d.id === p.id)) continue;
          due.push({ id: p.id, at: p.start, label: p.title, lang: p.lang, hidden: false }); missed.set(p.id, now() - at > LATE_MS);
        }
      }).then(() => { asking = false; });
    }
    /** Which ones had their OK. It is said again when the computer is back; a page that is closed before has told nobody, and they are due again: better than lost. */
    const tell = (body) => { Promise.resolve().then(() => post('reminders-seen', body)).catch(() => { untold.push(body); }); };
    /** Its OK was given on another screen (the computer's page, another phone), or it was removed: it is not due any more, and
     *  leaves this display too. Nothing is reported: nobody read it here. */
    function elsewhere() {
      if (view?.mode !== 'ring') return;
      const still = due.filter((d) => view.items.some((i) => i.id === d.id));
      if (still.length === view.items.length) return;
      if (still.length) { view.items = still; redraw(); return; }
      view = waiting; waiting = null;
      if (view) { view.at = now(); redraw(); } else if (isOpen()) leave();
    }
    function ring() {
      if (!due.length || !turn()) return;
      if (isOpen() && view?.mode === 'ring') { const ids = new Set(view.items.map((i) => i.id)); if (due.slice(0, MOST_SHOWN).every((d) => ids.has(d.id))) return; }
      else if (isOpen() && view && (view.step === 'busy' || now() - view.at < OFFER_MS)) return;
      takeOver(() => { if (['ask', 'failed'].includes(view?.step)) waiting = view; view = { mode: 'ring', items: due.slice(0, MOST_SHOWN), lang: due[0].lang ?? 'en', at: now() }; });
    }
    function seenAll() {
      const ids = view.items.map((i) => i.id);
      for (const id of ids) seen.add(id);
      due = due.filter((d) => !seen.has(d.id));
      const hidden = view.items.filter((i) => i.hidden).map((i) => i.id);      // these were not read, and stay on the computer
      tell({ ids, hidden });
      view = waiting; waiting = null;
      if (view) view.at = now();
      return Boolean(view);
    }
    function yes() {
      const was = view; was.step = 'busy';
      const show = () => { if (view === was && isOpen()) redraw(); };
      Promise.resolve().then(() => post('reminders-yes', { id: was.id })).then((r) => {
        if (r.ok) { was.step = 'done'; if (was.today) other('timer')?.dropReminders?.(); } else { was.step = 'over'; was.why = was.lang.startsWith('zh') ? r.zh : r.en; }
      }, (e) => { was.step = 'failed'; was.why = e.message; }).then(() => { was.at = now(); show(); });
    }
    return {
      take(tool) {
        view = { mode: 'offer', what: tool.do, id: tool.id, today: Boolean(tool.today), again: Boolean(tool.again), count: Number(tool.count) || 1, text: tool.text, lang: tool.lang ?? 'en', step: 'ask', at: now(), why: '' };
        return open();
      },
      screen() {
        if (!view) return [''];
        const t = w();
        if (view.mode === 'ring') {
          const late = view.items.some((i) => missed.get(i.id));
          const left = due.length - view.items.length;
          return [late ? t.missed : t.due, '', ...view.items.flatMap((i) => [dayOf(i.at, now(), view.lang), ...lines(i.hidden ? t.hidden : i.label || t.noWords, view.items.length > 1 ? 2 : 4)]),
            ...(left > 0 ? [t.more.replace('{n}', left)] : []), '', t.ok];
        }
        const all = view.text.split('\n').flatMap((l) => lines(l, 2)), set = view.what === 'set', many = view.count > 1;
        // of several to remove, whole ones only, and that there are more: the tap removes them all
        const words = many && all.length > 5 ? [...all.slice(0, 4), '...'] : all.slice(0, 5);
        if (view.step === 'ask' || view.step === 'busy') return [view.again && view.step === 'ask' ? (set ? t.setNow : many ? t.cancelAllNow.replace('{n}', view.count) : t.cancelNow) : set ? t.set : many ? t.cancelAll.replace('{n}', view.count) : t.cancel, '', ...words, ...(set ? [t.open] : []), '', view.step === 'busy' ? t.busy : set ? t.setKeys : t.cancelKeys];
        if (view.step === 'done') return [set ? t.done : t.removed, '', ...words, ...(set ? ['', t.open] : []), '', t.close];
        if (view.step === 'not') return [t.not, '', ...words, '', t.close];
        return [...lines(view.why, 6), '', view.step === 'failed' ? t.retry : t.close];
      },
      tap() {
        if (!view) return leave();
        if (now() - view.at < EARLY_MS) return undefined;
        if (view.mode === 'ring') { if (!seenAll()) leave(); return undefined; }
        if (view.step === 'failed') { view.step = 'ask'; view.at = now(); }           // the words again, before anything is done
        else if (view.step === 'ask') yes();
        else if (view.step !== 'busy') { view = null; leave(); }
        return undefined;
      },
      asks: () => view?.mode === 'offer' && view.step === 'ask',
      offers: () => view?.mode === 'offer' && view.step === 'ask',
      /** What waits while a talk keeps the display (stage.js): one short line each. */
      due: () => due.map((d) => { const lang = d.lang ?? 'en', t = inLanguage(WORDS, lang); return { id: `reminder ${d.id}`, text: `${timeText(d.at, { lang })} ${(d.hidden ? t.due : d.label || t.noWords).replace(/\s+/g, ' ')}` }; }),
      close() {
        if (view?.mode === 'ring') return seenAll() ? STAY : undefined;
        if (view?.step === 'ask') { const { id } = view; view.step = 'not'; Promise.resolve().then(() => post('reminders-no', { id })).catch(() => {}); return STAY; }
        view = null;
        return undefined;
      },
      /** It was done from the computer's screen: the question about it goes. */
      answered(id) { if (waiting?.id === id) waiting = null; if (view?.mode === 'offer' && view.id === id) { view = null; if (isOpen()) leave(); } },
      away() { view = waiting = null; },             // what was not tapped comes again (due), an offer does not
      empty: () => !view,
      reminds: () => (view?.mode === 'ring' ? view.at : 0),
      tick() { look(); ring(); },
      forget() { view = waiting = null; due = []; untold = []; heard = Infinity; },      // what the page still held is forgotten too: nothing rings from it
    };
  },
};
