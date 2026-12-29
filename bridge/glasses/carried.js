// What must outlast this page: the timers, today's reminders and the lists. A page that is loaded again, or opened by a
// new scan, starts empty; so the computer holds a copy in its memory (features/carried.mjs), and the new page takes it
// back. This tool sends the copy after each change, takes it back once at the start, and shows one screen when there is
// something to say: what was up while no page was open, or that something did not come back.
//
// In this phone's own storage are only a random mark, which tells this phone from another one, and numbers: how many
// changes there were, how many of them the computer has, and which timers and lines (by number, never their words) are
// gone since. So a timer that was stopped without a connection stays stopped.
//
// It works only on a page that gives it `carry`: { load(), save(text), ready(), wiped(), work(), lang(), look() }.
import { keys } from './menu.js';
import { cut, wrap, page as paged, inLanguage, timeText, LINE_WIDTH, LINES } from './text.js';

const WORDS = {
  en: {
    up: 'Time was up while this page was closed:', more: 'and {n} more',
    part: 'The last change before that did not reach the computer. Look over your timers and your list.',
    gone: 'The timers and the list from before are gone: CanUEven on the computer no longer has its copy of them.',
  },
  zh: {
    up: '页面关闭时，这些时间到了：', more: '还有 {n} 个',
    part: '之前最后的改动没有传到电脑。请看一下你的计时和清单。', gone: '之前的计时和清单没有了：电脑上的 CanUEven 已经没有它们的副本。',
  },
  'zh-Hant': {
    up: '頁面關閉時，這些時間到了：', more: '還有 {n} 個',
    part: '之前最後的改動沒有傳到電腦。請看一下你的計時和清單。', gone: '之前的計時和清單沒有了：電腦上的 CanUEven 已經沒有它們的副本。',
  },
};
const RETRY_MS = 5000, AGAIN_MS = 60000, REFUSED_MS = 60000, WAIT_MS = 15000;
const EMPTY = { timers: [], lists: [] };
const newMark = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** What is gone, or ticked, in "is" of what the computer has ("was"): numbers only. */
export function goneSince(was, is) {
  const lines = [];
  for (const l of was.lists) {
    const here = is.lists.find((x) => x.id === l.id);
    l.items.forEach((i, at) => { const it = here?.items.find((x) => x.text === i.text); if (!it) lines.push([l.id, at, 'off']); else if (it.done !== i.done) lines.push([l.id, at, it.done ? 'done' : 'open']); });
  }
  return { timers: was.timers.filter((t) => !is.timers.some((x) => x.id === t.id)).map((t) => t.id), lists: was.lists.filter((l) => !is.lists.some((x) => x.id === l.id)).map((l) => l.id), lines };
}
/** The copy without what was gone since. */
export function withoutGone(copy, gone) {
  const said = new Map((gone.lines ?? []).map(([id, at, how]) => [`${id} ${at}`, how]));
  return {
    ...copy, timers: copy.timers.filter((t) => !gone.timers?.includes(t.id)),
    lists: copy.lists.filter((l) => !gone.lists?.includes(l.id)).map((l) => ({ ...l, items: l.items.flatMap((i, at) => { const how = said.get(`${l.id} ${at}`); return how === 'off' ? [] : [how ? { ...i, done: how === 'done' } : i]; }) })),
  };
}

export default {
  kind: 'carried',
  create({ now, post, other, takeOver, open, leave, isOpen, carry }) {
    if (!carry) return { take: () => false, screen: () => '' };
    let own = null, loading = false;       // { mark, n, has, gone, more, holds, wiped }: what this phone's storage holds
    let taken = false, busy = false, notBefore = -Infinity, sentAt = -Infinity, sentWork = 0, turn = 0;   // turn: another one after "forget everything"
    let there = 'null', noted = 'null';    // what the computer has, and what was last noted in the storage
    let theirs = false;                    // another page of this phone counts: the numbers in the storage are about that one
    let missed = [], note = '', seen = false, at = 0, behind = false;               // behind: the computer has an older one, though nothing changes here any more
    const w = () => inLanguage(WORDS, carry.lang());
    const send = (name, body) => post(name, { mark: own.mark, wiped: carry.wiped(), work: carry.work(), ...body }, undefined, WAIT_MS);
    const later = (ms) => { notBefore = now() + ms; };
    /** How it stands here: null when there is nothing. What was up and has not been read yet is still in it. */
    function held() {
      const timers = [...other('timer').carries(), ...missed.filter((t) => !t.held).map(({ name, held: no, rang, ...t }) => t)], lists = other('list').carries();
      return timers.length || lists.length ? { timers, lists } : null;
    }
    const keep = () => carry.save(JSON.stringify(own));
    async function load() {
      loading = true;
      let was = null;
      try { was = JSON.parse(await carry.load()); } catch { /* nothing there yet */ }
      // everything was forgotten while no page was open: a new mark then, too
      own = /^[0-9a-f]{32}$/.test(was?.mark ?? '') && (was.wiped === undefined || !carry.ready() || was.wiped === carry.wiped()) ? was : { mark: newMark(), n: 0, has: 0 };
      if (own !== was) keep();
      loading = false;
    }
    async function takeBack() {
      const mine = turn;
      let r;
      busy = true;
      try { r = await send('carried-take'); } catch { return later(RETRY_MS); } finally { busy = false; }
      if (r?.no) return later(REFUSED_MS);
      if (r?.later || !r) { carry.look(); return later(RETRY_MS); }
      taken = true;
      if (mine !== turn) return undefined;                                  // everything was forgotten meanwhile
      const kept = Array.isArray(r.kept?.timers) && Array.isArray(r.kept.lists) ? r.kept : null;
      if (kept) {
        there = noted = JSON.stringify(kept);
        const late = own.n > r.n, back = late ? withoutGone(kept, r.n === own.has ? own.gone ?? {} : { timers: own.gone?.timers }) : kept;
        missed = other('timer').carried(back.timers);
        other('list').carried(back.lists);
        if (late && (own.more || r.n !== own.has)) note = 'part';
        behind = late;
      } else if (own.holds && own.wiped === carry.wiped()) note = 'gone';   // not after "forget everything": then it is meant so
      own.has = r.n; own.n = Math.max(own.n, r.n);                           // the storage can be of another address, and older
      return undefined;
    }
    async function leaveCopy(kept, text, again) {
      const mine = turn, n = own.n;
      busy = true; sentAt = now(); sentWork = carry.work();
      try {
        const r = await send('carried', { n, kept, ...(again ? { again } : {}) });
        if (r?.no) return later(REFUSED_MS);
        if (r?.other) { theirs = true; return later(REFUSED_MS); }
        if (r?.later) { carry.look(); return later(RETRY_MS); }
        if (mine !== turn) return undefined;
        there = text; behind = theirs = false;
        if (own.has !== n) { own.has = n; keep(); }
      } catch { later(RETRY_MS); } finally { busy = false; }
      return undefined;
    }
    const over = () => { if (note === 'gone' && own) { own.holds = Boolean(held()); keep(); } missed = []; note = ''; seen = false; };   // read: not said again
    const step = () => {
      if (!own) { if (!loading) load().then(step); return; }
      if ((missed.length || note) && !isOpen()) takeOver(() => { seen = false; at = 0; });
      if (taken) {
        const kept = held(), text = JSON.stringify(kept);
        if (text !== noted) {
          const was = JSON.parse(there) ?? EMPTY, is = kept ?? EMPTY;
          noted = text; own.n++; own.holds = Boolean(kept); own.wiped = carry.wiped();
          own.gone = goneSince(was, is);
          const left = withoutGone(was, own.gone), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
          own.more = !same(left.timers, is.timers) || !same(left.lists, is.lists);
          if (!theirs) keep();
        }
        if (busy || now() < notBefore || !carry.ready()) return;
        if (text !== there || behind) leaveCopy(kept, text, false);
        else if (own.n && (now() - sentAt > AGAIN_MS || now() < sentAt || (kept && carry.work() !== sentWork))) leaveCopy(kept, text, true);
      } else if (!busy && now() >= notBefore && carry.ready()) takeBack().then(step);     // at once: what was up is said as soon as the page is there
    };
    return {
      take: () => false,
      tick: step,
      screen() {
        const t = w(), room = LINES - 2 - (note ? 3 : 0), many = missed.length > room - 1 ? room - 2 : missed.length;
        const line = (m) => cut(`${timeText(m.end, { lang: carry.lang() })}   ${m.name}`);
        return paged([...(missed.length ? [cut(t.up), ...missed.slice(0, many).map(line), ...(many < missed.length ? [t.more.replace('{n}', missed.length - many)] : [])] : []),
          ...(note ? wrap(t[note], LINE_WIDTH, 4) : [])], [keys(carry.lang(), 'close')]);
      },
      words() { return [...(missed.length ? [w().up, ...missed.map((m) => `${timeText(m.end, { lang: carry.lang() })} ${m.name}`)] : []), ...(note ? [w()[note]] : [])].join('\n'); },
      shown() { seen = true; at ||= now(); },
      tap() { over(); return leave(); },
      close() { over(); },
      /** The app is in the background: it is still there afterwards. */
      rest() {},
      covered(by) { if (by === 'timer') at = 0; else if (seen) over(); },
      away() { if (seen) over(); },
      reminds: () => (missed.length || note ? at || now() : 0),
      empty: () => !missed.length && !note,
      /** The mark goes too: nothing from now on is known by the one from before. */
      forget() {
        turn++; missed = []; note = ''; seen = false;
        if (own) { own = { mark: newMark(), n: 0, has: 0 }; there = noted = 'null'; theirs = behind = false; keep(); }
      },
      /** Work IQ went off: what was up is still said, and goes nowhere any more. */
      shelve() { turn++; for (const m of missed) m.held = true; },
      stepped() {},
    };
  },
};
