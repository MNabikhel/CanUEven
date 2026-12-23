// A checklist: swipe to move, tap to tick. It is kept until the page closes.
import { listScene } from './scenes.js';
import { canPaint } from './pick.js';
import { cut, wrap, widthOf, inLanguage, timeText, LINE_WIDTH, LINES } from './text.js';

const WORDS = {
  en: {
    list: 'List', listKeys: 'Tap: tick   Swipe: move   Double tap: close', left: '{t}: {n} left', none: '{t}: all done', noList: 'There is no list yet.\nSay "make a packing list for a weekend".',
    said: '{item}, {state}, {at} of {all}', ticked: '{item}, ticked', done: 'ticked', open: 'not ticked',
    allDone: 'All done!', more: 'and {n} more',
    back: 'Back as it was: {x}', noSuch: 'There is no {x} on this list.', already: 'Already on the list: {x}', empty: 'Nothing is on the list.\nSay "add milk".', gone: 'The list is gone again.\nSay "undo" to get it back.', nothing: 'There is nothing to take back.',
  },
  zh: {
    said: '{item}，{state}，第 {at} 项，共 {all} 项', ticked: '{item}，已打勾', done: '已打勾', open: '未打勾',
    list: '清单', listKeys: '轻点：打勾   滑动：移动   点两下：关闭', left: '{t}：还剩 {n} 项', none: '{t}：全部完成', noList: '还没有清单。\n可以说“做一个周末行李清单”。', allDone: '全部完成！', more: '还有 {n} 项',
    back: '已恢复：{x}', noSuch: '清单上没有{x}。', already: '清单上已经有了：{x}', empty: '清单是空的。\n可以说“加牛奶”。', gone: '清单又没有了。\n说“撤销”可以找回来。', nothing: '没有可以撤销的。',
  },
  'zh-Hant': {
    said: '{item}，{state}，第 {at} 項，共 {all} 項', ticked: '{item}，已打勾', done: '已打勾', open: '未打勾',
    list: '清單', listKeys: '輕點：打勾   滑動：移動   點兩下：關閉', left: '{t}：還剩 {n} 項', none: '{t}：全部完成', noList: '還沒有清單。\n可以說「做一個週末行李清單」。', allDone: '全部完成！', more: '還有 {n} 項',
    back: '已恢復：{x}', noSuch: '清單上沒有{x}。', already: '清單上已經有了：{x}', empty: '清單是空的。\n可以說「加牛奶」。', gone: '清單又沒有了。\n說「撤銷」可以找回來。', nothing: '沒有可以撤銷的。',
  },
};

const plainName = (s) => String(s ?? '').toLowerCase().replace(/[\s.,!?'’"，。]+/gu, ' ').trim().replace(/^(?:(?:the|an?|some|any|my|our|those|these|regular|normal|ordinary) )+/, '');
const single = (s) => s.split(' ').map((w) => w.replace(/(?<=\w\w)ies$/, 'y').replace(/(?<=(?:o|x|ch|sh|ss))es$/, '').replace(/(?<=[^s\W]{2})s$/, '')).join(' ');
/** One letter wrong, too many or too few. */
function slip(a, b) {
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 5) return false;
  let i = 0, end = 0;
  while (i < a.length && a[i] === b[i]) i++;
  while (end < Math.min(a.length, b.length) - i && a.at(-1 - end) === b.at(-1 - end)) end++;
  return Math.max(a.length, b.length) - i - end <= 1;
}
/** Which line is meant with this name: its place, or -1. First the same words, then "egg" for "eggs", then "milk" for
 *  "oat milk" and a slip of one letter, and those two only when they fit a single line. Also used by talk/list.mjs. */
export function findLine(items, name) {
  const want = single(plainName(name)), all = items.map((i) => single(plainName(i.text ?? i)));
  if (!want) return -1;
  const exact = items.findIndex((i) => plainName(i.text ?? i) === plainName(name));
  if (exact !== -1) return exact;
  if (all.includes(want)) return all.indexOf(want);
  const only = (fits) => { const n = all.flatMap((a, i) => (fits(a) ? [i] : [])); return n.length === 1 ? n[0] : -1; };
  const part = only((a) => (/[\u3400-\u9fff]/u.test(want) ? a.includes(want) : ` ${a} `.includes(` ${want} `)));
  return part !== -1 ? part : only((a) => slip(a, want));
}
const NOTE_MS = 8000;                      // how long the line about what was just said stays at the top

export default {
  kind: 'list',
  create({ open, tell, now = Date.now }) {
    let list = null, before = null;         // before: what untap() goes back to, from just before the last tap
    let came = '', tapped = null;           // for what is read out: '' the list was just opened, 'tap' or 'move'; the line tapped
    const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, name) => values[name] ?? all);
    let done = null;                        // the last change: { did, label, at, was } (was: the list before it), for "undo"
    let line = null;                        // a line at the top instead of the title: { text, at }
    const lines = (items) => (Array.isArray(items) ? items : []).map((text) => ({ text, done: false }));
    const copy = () => (list ? { ...list, items: list.items.map((i) => ({ ...i })) } : null);
    const did = (what, names, was) => { done = { did: what, label: names.join(', '), at: now(), was }; };
    const tellTop = (key, x) => { line = { text: inLanguage(WORDS, list.lang)[key].replace('{x}', x), at: now() }; };
    const within = (l) => { l.at = Math.max(0, Math.min(l.at, l.items.length - 1)); };
    /** Lines go, are ticked, become another or are added. A name that is not there is said, not guessed. */
    function change({ add = [], off = [], tick = [], untick = [], swap = [] }) {
      const was = copy(), missing = [], there = [], names = [];
      let what = '';
      list ??= { title: '', items: [], at: 0 };
      const note = (how, name) => { names.push(name); what = what && what !== how ? 'change' : how; };
      const each = (which, how, act) => { for (const x of which) { const at = findLine(list.items, x.from ?? x); if (at === -1) missing.push(x.from ?? x); else { act(at, x); note(how, x.to ?? x); } } };
      each(tick, 'tick', (at) => { list.items[at].done = true; list.at = at; });
      each(untick, 'untick', (at) => { list.items[at].done = false; list.at = at; });
      each(swap, 'swap', (at, { to }) => { list.items[at] = { text: to, done: false }; list.at = at; });
      each(off, 'off', (at) => { list.items.splice(at, 1); if (list.at > at) list.at--; within(list); });
      let first = -1;                                                       // of several new lines the first is the one the wearer is on
      for (const item of lines(add)) {
        const at = list.items.findIndex((i) => single(plainName(i.text)) === single(plainName(item.text))), old = list.items[at];
        if (old && !old.done) { there.push(item.text); if (first === -1) list.at = at; continue; }
        if (old) old.done = false; else list.items.push(item);              // bought before, and wanted again
        if (first === -1) list.at = first = old ? at : list.items.length - 1;
        note('add', item.text);
      }
      if (names.length) did(what, names, was);
      return () => { if (missing.length) tellTop('noSuch', missing.join(', ')); else if (there.length && !names.length) tellTop('already', there.join(', ')); };
    }
    return {
      take(tool) {
        const words = inLanguage(WORDS, tool.lang);
        let then = null;
        line = null;
        if (tool.do === 'start') { const was = copy(); list = { mark: tool.mark, title: tool.title, items: lines(tool.items), at: 0 }; did('start', [tool.title || words.list], was); }
        else if (tool.do === 'add') then = change({ add: tool.items });
        else if (tool.do === 'undo') {
          if (!done) return tell(words.nothing);
          const was = copy(), { label } = done;
          list = done.was; did('undo', [label], was);                        // undo again puts it forward
          if (!list) return tell(words.gone);
          then = () => tellTop('back', label);
        } else if (!list) return tell(words.noList);
        else if (tool.do === 'change') then = change(tool);
        list.lang = tool.lang; came = '';
        then?.();
        return open();
      },
      /** For another tool: these lines go on the list without opening it, on a new one with this title when there is
       *  none or another title is given. Answers a function that takes just these lines away again. "Undo" does so too. */
      put(title, items, lang) {
        const was = copy(), fresh = !list || Boolean(title && title !== list.title), by = {};       // by: on these lines, also in the copies of the list
        if (fresh) list = { title: title ?? '', items: [], at: 0, by };
        list.lang = lang ?? list.lang; list.at = list.items.length; list.items.push(...lines(items).map((i) => ({ ...i, by })));
        did('add', items, was);
        const mine = done, without = (l) => {
          if (!l?.items.some((i) => i.by === by)) return l;
          l.items = l.items.filter((i) => i.by !== by); within(l);
          return l.items.length ? l : l.by === by ? was : null;
        };
        return () => { list = without(list); if (done === mine) done = null; else if (done) done.was = without(done.was); };
      },
      didLast: () => (done ? { kind: 'list', did: done.did, label: done.label, at: done.at } : null),
      screen() {
        const t = inLanguage(WORDS, list.lang), done = list.items.filter((i) => i.done).length, all = list.items.length;
        if (!all) return [cut(line?.text || list.title || t.list, LINE_WIDTH), '', ...t.empty.split('\n')];
        const count = `  ${done}/${all}${done === all ? `  ${t.allDone}` : ''}`, top = line?.text || list.title || t.list, head = cut(top, LINE_WIDTH - widthOf(count)) + count;
        // the lines around the one the wearer is on; that one in full, over two lines if it needs them
        const room = LINES - 4, from = Math.max(0, Math.min(list.at - 2, all - room));
        const words = [head, ...list.items.slice(from, from + room).flatMap((item, i) => {
          const here = from + i === list.at, mark = `${here ? '>' : '  '} ${item.done ? '[x]' : '[  ]'} `;
          if (!here) return [`${mark}${cut(item.text, LINE_WIDTH - 8)}`];
          const [first, second] = wrap(item.text, LINE_WIDTH - 8, 2);
          return second ? [`${mark}${first}`, `          ${second}`] : [`${mark}${first}`];
        }), list.mark || '', t.listKeys];
        if (!canPaint()) return words;
        return listScene({ title: line ? line.text : list.title || t.list, count: `${done}/${all}`, note: list.mark || (done === all ? t.allDone : ''), clock: timeText(now()), before: list.items[list.at - 1], chosen: list.items[list.at],
          after: list.items.slice(list.at + 1), more: (n) => t.more.replace('{n}', n), keys: t.listKeys, words });
      },
      /** Read out in place of the screen's signs: the line the wearer is on; after a tap on another line, what was ticked too. */
      words() {
        const t = inLanguage(WORDS, list.lang), item = list.items[list.at], done = list.items.every((i) => i.done);
        const here = fill(t.said, { item: item.text, state: item.done ? t.done : t.open, at: list.at + 1, all: list.items.length });
        const ticked = came === 'tap' && tapped && tapped !== item && tapped.done ? fill(t.ticked, { item: tapped.text }) : '';
        return [came ? ticked : list.title || t.list, here, done ? t.allDone : ''].filter(Boolean).join(/^zh/.test(list.lang) ? '。' : '. ');
      },
      tap() {
        came = 'tap';
        const item = tapped = list.items[list.at];
        if (!item) return;
        before = { list: copy(), done }; line = null;
        did(item.done ? 'untick' : 'tick', [item.text], before.list);
        item.done = !item.done;
        const next = item.done ? list.items.findIndex((i, n) => n > list.at && !i.done) : -1;
        if (next !== -1) list.at = next;                                  // on to the next one that is open
      },
      untap() { if (before) ({ list, done } = before); before = null; },
      tick() { if (line && now() - line.at >= NOTE_MS) line = null; },
      comesBack: () => Boolean(list),
      about: () => (list ? { kind: 'list', title: list.title, at: list.at, items: list.items.map(({ text, done }) => ({ text, done })) } : null),
      note() { if (!list) return ''; const t = inLanguage(WORDS, list.lang), n = list.items.filter((i) => !i.done).length; return (n ? t.left : t.none).replace('{t}', cut(list.title || t.list, 26)).replace('{n}', n); },
      swipes: () => Boolean(list),
      keeps: () => (list ? `${list.title || inLanguage(WORDS, list.lang).list} (${list.items.length})` : ''),
      forget() { list = null; before = null; done = null; line = null; },
      up() { came = 'move'; line = null; list.at = Math.max(0, list.at - 1); },
      down() { came = 'move'; line = null; list.at = Math.max(0, Math.min(list.items.length - 1, list.at + 1)); },
    };
  },
};
