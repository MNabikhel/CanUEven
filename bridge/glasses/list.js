// A checklist: swipe to move, tap to tick. It is kept until the page closes; the next page takes it back (carried.js).
import { listScene, titleFits } from './scenes.js';
import { canPaint } from './pick.js';
import { cut, wrap, widthOf, inLanguage, timeText, LINE_WIDTH, LINES } from './text.js';

const WORDS = {
  en: {
    list: 'List', listKeys: 'Tap: tick   Swipe: move   Double tap: close', left: '{t}: {n} left', none: '{t}: all done', noList: 'There is no list yet.\nSay "make a packing list for a weekend".', noneHere: 'No list on this page.\nFor one on your glasses, ask there.',
    said: '{item}, {state}, {at} of {all}', ticked: '{item}, ticked', done: 'ticked', open: 'not ticked',
    allDone: 'All done!', more: 'and {n} more',
    over: 'Not taken: {x} more', long: 'Only the first {x} lines', back: 'Back as it was: {x}', noSuch: 'There is no {x} on this list.', already: 'Already on the list: {x}', empty: 'Nothing is on the list.\nSay "add milk".', gone: 'The list is gone again.', nothing: 'There is nothing to take back.', replaced: 'Say "undo" for {x}', oldOne: 'Old one: "show my old {x}"', noList_: 'No {x} list. This is another', addedTo: 'Added to {x}', del: 'Delete {x}? {n} things.', delOne: 'Delete {x}? 1 thing.', bring: 'Bring back {x}?', yesNo: 'Tap: yes   Swipe: no',
  },
  zh: {
    said: '{item}，{state}，第 {at} 项，共 {all} 项', ticked: '{item}，已打勾', done: '已打勾', open: '未打勾',
    list: '清单', listKeys: '轻点：打勾   滑动：移动   点两下：关闭', left: '{t}：还剩 {n} 项', none: '{t}：全部完成', noList: '还没有清单。\n可以说“做一个周末行李清单”。', noneHere: '这个页面上没有清单。\n眼镜上的清单，请在眼镜上问。', allDone: '全部完成！', more: '还有 {n} 项',
    over: '还有 {x} 项没加上', long: '只取了前 {x} 项', back: '已恢复：{x}', noSuch: '清单上没有{x}。', already: '清单上已经有了：{x}', empty: '清单是空的。\n可以说“加牛奶”。', gone: '清单又没有了。', nothing: '没有可以撤销的。', replaced: '说“撤销”找回{x}', oldOne: '旧的：说“显示旧{x}”', noList_: '没有{x}清单，这是另一个', addedTo: '已加到{x}', del: '要删除{x}吗？共 {n} 项。', delOne: '要删除{x}吗？共 1 项。', bring: '要找回{x}吗？', yesNo: '轻点：是   滑动：否',
  },
  'zh-Hant': {
    said: '{item}，{state}，第 {at} 項，共 {all} 項', ticked: '{item}，已打勾', done: '已打勾', open: '未打勾',
    list: '清單', listKeys: '輕點：打勾   滑動：移動   點兩下：關閉', left: '{t}：還剩 {n} 項', none: '{t}：全部完成', noList: '還沒有清單。\n可以說「做一個週末行李清單」。', noneHere: '這個頁面上沒有清單。\n眼鏡上的清單，請在眼鏡上問。', allDone: '全部完成！', more: '還有 {n} 項',
    over: '還有 {x} 項沒加上', long: '只取了前 {x} 項', back: '已恢復：{x}', noSuch: '清單上沒有{x}。', already: '清單上已經有了：{x}', empty: '清單是空的。\n可以說「加牛奶」。', gone: '清單又沒有了。', nothing: '沒有可以撤銷的。', replaced: '說「撤銷」找回{x}', oldOne: '舊的：說「顯示舊{x}」', noList_: '沒有{x}清單，這是另一個', addedTo: '已加到{x}', del: '要刪除{x}嗎？共 {n} 項。', delOne: '要刪除{x}嗎？共 1 項。', bring: '要找回{x}嗎？', yesNo: '輕點：是   滑動：否',
  },
};

const TYPES = { shopping: /shopping|grocer|购物|購物|采购|採購|买菜|買菜/i, packing: /packing|行李|打包/i, todo: /to-? ?do|待办|待辦/i, check: /check|检查|檢查/i };
/** The kind of list a title or a spoken name is of, or ''. Also used by features/basics.mjs and talk/list.mjs. */
export const listType = (s) => Object.keys(TYPES).find((k) => TYPES[k].test(String(s ?? ''))) ?? '';
/** A list with a name of its own that is no shopping list: emptying "the shopping list" leaves it. Also used by talk/list.mjs. */
export const otherThanShopping = (title) => Boolean(title) && listType(title) !== 'shopping' && !/^(?:list|清单|清單)$|超市|年货|年貨|买|買|buy/i.test(title);
const TITLES = { shopping: ['Shopping list', '购物清单', '購物清單'], packing: ['Packing list', '行李清单', '行李清單'], todo: ['To-do list', '待办清单', '待辦清單'], check: ['Checklist', '检查清单', '檢查清單'] };
const OLD_LISTS = 5;                       // lists that made room and can be asked for again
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
const WORDS_MS = 3 * 60000, CLEARED_MS = 10 * 60000;
const NOTE_MS = 8000;                      // how long the line about what was just said stays at the top

export default {
  kind: 'list',
  create({ open, tell, voice, now = Date.now }) {
    let list = null, before = null;         // before: what untap() goes back to, from just before the last tap
    let came = '', tapped = null;           // for what is read out: '' the list was just opened, 'tap' or 'move'; the line tapped
    const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, name) => values[name] ?? all);
    let done = null;                        // the last change: { did, label, at, was } (was: the list before it), for "undo"
    let line = null;                        // a line at the top instead of the title: { text, at }
    const lines = (items) => (Array.isArray(items) ? items : []).map((text) => ({ text, done: false }));
    const copy = () => (list ? { ...list, items: list.items.map((i) => ({ ...i })) } : null);
    const did = (what, names, was) => { done = { did: what, label: names.join(', '), at: now(), was }; };
    const tellTop = (key, x) => { line = { text: inLanguage(WORDS, list.lang)[key].replace('{x}', x), at: now() }; };
    let asking = null, left = null;                      // a whole list to go, or to come back: waits for a tap
    let older = [], lists = 0;               // the lists that made room for another, newest last
    const setAside = (l) => { if (l?.items.length) older = [...older.filter((o) => o.id !== l.id), l].slice(-OLD_LISTS); };
    const titleOf = (type, lang) => TITLES[type][lang === 'zh' ? 1 : lang === 'zh-Hant' ? 2 : 0];
    /** The list that is meant by "my shopping list" (or "my old list") comes forward: 'same', 'brought', or 'none'. */
    function bring(type, old, empty) {      // empty: to empty the shopping list, a list called something else is not it
      if (!old && (!type || !list || listType(list.title) === type)) return 'same';
      let at = older.findLastIndex((o) => o.id !== list?.id && (!type || listType(o.title) === type));
      // lines added with no list named are what "my shopping list" means, when no list is called that
      if (at === -1 && type === 'shopping' && list && listType(list.title)) at = older.findLastIndex((o) => o.id !== list.id && !o.title);
      if (at === -1) return old || !(empty && type === 'shopping' ? otherThanShopping(list.title) : listType(list.title)) ? 'same' : 'none';
      const [next] = older.splice(at, 1);
      setAside(copy()); list = next; before = null;
      return 'brought';
    }
    const within = (l) => { l.at = Math.max(0, Math.min(l.at, l.items.length - 1)); };
    /** Lines go, are ticked, become another or are added. A name that is not there is said, not guessed. */
    function change({ add = [], off = [], tick = [], untick = [], swap = [], offAt, tickAt }, title = '') {
      const was = copy(), missing = [], there = [], names = [];
      let what = '';
      list ??= { id: ++lists, title, items: [], at: 0 };
      // "the first one", said of a list whose words only the glasses have (talk/list.mjs)
      const placed = (which) => (which && list.items.length ? [list.items.at(which === 'last' ? -1 : 0).text] : []);
      off = [...off, ...placed(offAt)]; tick = [...tick, ...placed(tickAt)];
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
        // the question on the glasses, also when speaking has just covered it
        const card = asking ?? left; left = null;
        if (tool.do === 'yes' || tool.do === 'no') { asking = tool.do === 'yes' ? card : null; if (asking) this.tap(); return list ? open() : false; }
        asking = null;
        // the list asked about is brought forward first; with none of that kind, or nothing on it, there is nothing to ask
        if (tool.ask && list && !(tool.clear && (bring(tool.name, false, true) === 'none' || !list.items.length))) { asking = tool; list.lang = tool.lang; line = null; return open(); }
        const words = inLanguage(WORDS, tool.lang);
        let then = null;
        line = null;
        if (tool.do === 'start') { const was = copy(); setAside(copy()); list = { id: ++lists, mark: tool.mark, title: tool.title, items: lines(tool.items), at: 0 }; did('start', [tool.title || words.list], was);
          // one list is held: the one that made room is named, while something on it was still open. An older one of
          // the same kind comes first: the new one looks like it, and nothing else says that it is still there
          const waits = (l) => l?.items.some((i) => !i.done), type = listType(list.title), same = type ? older.findLast((o) => o.id !== was?.id && listType(o.title) === type) : null;
          if (waits(was) && was.title && was.title === list.title) then = () => tellTop('oldOne', words.list.toLowerCase());
          else if (waits(same)) then = () => tellTop('oldOne', titleOf(type, tool.lang).toLowerCase());
          else if (waits(was)) then = () => tellTop('replaced', was.title || words.list); }
        else if (tool.do === 'add') {
          // "add bananas to my shopping list" with the packing list up: not on that one
          const got = bring(tool.name, false), was = copy(), last = done;
          if (got === 'none') { setAside(was); list = null; }
          then = change({ add: tool.items }, TITLES[tool.name] ? titleOf(tool.name, tool.lang) : '');      // a new list has the name that was said
          if (got === 'none' && done !== last) done.was = was;             // "undo": the list before it, not an empty new one
          if (got !== 'same') { const say = then, to = list.title || words.list; then = () => { say(); tellTop('addedTo', to); }; }
        }
        else if (tool.do === 'undo') {
          if (!done) return tell(words.nothing);
          const was = copy(), { label, did: how } = done;
          list = done.was && { ...done.was }; did('undo', [label], was);   // undo again puts it forward
          if (!list) return tell(words.gone);
          older = older.filter((o) => o.id !== list.id);
          if (was && was.id !== list.id && how !== 'add') setAside(was);      // one that only the taken back line had made is gone
          then = () => tellTop('back', was && was.id !== list.id ? list.title || words.list : label);     // what is shown now
        } else if (tool.do === 'show' && list && bring(tool.name, tool.old) === 'none') then = () => tellTop('noList_', tool.name === 'todo' ? 'to-do' : tool.name);
        else if (!list) return tell(voice?.() === false ? words.noneHere : words.noList);       // the computer's page knows nothing of the list on the glasses
        else if (tool.do !== 'change') { /* shown as it is */ }
        else if (bring(tool.name, false, tool.clear) === 'none') then = (done = null, () => tellTop('noList_', tool.name === 'todo' ? 'to-do' : tool.name));
        else then = change(tool.clear ? { off: list.items.map((i) => i.text) } : tool);
        list.lang = tool.lang; came = '';
        // what was over the limit is said here, after anything else this order has to say
        if (tool.over || tool.cut) { const first = then; then = () => { first?.(); tellTop(tool.over ? 'over' : 'long', tool.over || list.items.length); }; }
        then?.();
        return open();
      },
      /** For another tool: these lines go on the list without opening it, on a new one with this title when there is
       *  none or another title is given. name: the kind of list that was said, as take() has it. Answers a function that
       *  takes just these lines away again. "Undo" does so too. */
      put(title, items, lang, name) {
        const got = title ? 'same' : bring(name, false), was = copy(), fresh = !list || got === 'none' || Boolean(title && title !== list.title), by = {};
        if (fresh) setAside(copy());       // by: on these lines, also in the copies of the list
        if (fresh) list = { id: ++lists, title: title || (TITLES[name] ? titleOf(name, lang) : ''), items: [], at: 0, by };
        list.lang = lang ?? list.lang; list.at = list.items.length; list.items.push(...lines(items).map((i) => ({ ...i, by })));
        did('add', items, was);
        const mine = done, without = (l) => {
          if (!l?.items.some((i) => i.by === by)) return l;
          l.items = l.items.filter((i) => i.by !== by); within(l);
          return l.items.length ? l : l.by === by ? was : null;
        };
        return () => { list = without(list); older = older.filter((l) => { without(l); return l.items.length; }); if (done === mine) done = null; else if (done) done.was = without(done.was); };
      },
      /** For another tool: these lines come off the list without opening it. Answers which were not on it, and a
       *  function that puts just the others back, or null when none came off. "Undo" does so too. */
      strike(items, type) {
        if (bring(type, false) === 'none') return { missing: items, undo: null };
        const was = copy(), mine = list, gone = [], missing = [];
        for (const name of items) {
          const at = list ? findLine(list.items, name) : -1;
          if (at === -1) { missing.push(name); continue; }
          gone.push({ at, item: list.items.splice(at, 1)[0] }); if (list.at > at) list.at--; within(list);
        }
        if (!gone.length) return { missing, undo: null };
        did('off', gone.map((g) => g.item.text), was);
        const change = done;
        return { missing, undo: () => { if (!list) return; const l = [list, ...older].find((o) => o.id === mine.id) ?? mine; for (const g of [...gone].reverse()) l.items.splice(g.at, 0, g.item); if (l !== list) setAside(l); if (done === change) done = null; } };
      },
      // of a list kept from before, that something was done and when, so that "undo" works: never its words
      // a list that was cleared is said for ten minutes (keep), so that "undo" still brings it back; its words for three, as any
      didLast: () => {
        if (!done) return null;
        const cleared = done.did === 'off' && !list?.items.length && Boolean(done.was);
        return { kind: 'list', did: done.did, label: (list?.held && !['add', 'swap'].includes(done.did)) || (cleared && now() - done.at >= WORDS_MS) ? '' : done.label, at: done.at, ...(cleared ? { keep: CLEARED_MS } : {}) };
      },
      screen() {
        if (asking) { const t = inLanguage(WORDS, list.lang), name = list.title || t.list; return [...wrap((asking.do === 'undo' ? t.bring : list.items.length === 1 ? t.delOne : t.del).replace('{x}', name).replace('{n}', list.items.length), LINE_WIDTH, 3), '', t.yesNo]; }
        const t = inLanguage(WORDS, list.lang), done = list.items.filter((i) => i.done).length, all = list.items.length;
        if (!all) return [cut(line?.text || list.title || t.list, LINE_WIDTH), '', ...t.empty.split('\n')];
        const count = `  ${done}/${all}${done === all ? `  ${t.allDone}` : ''}`, top = line?.text || list.title || t.list, head = cut(top, LINE_WIDTH - widthOf(count)) + count;
        // the lines around the one the wearer is on; that one in full, over two lines if it needs them
        // as many rows as it needs, the other lines make way for it
        const full = wrap(list.items[list.at].text, LINE_WIDTH - 8, 6), room = Math.max(1, LINES - 4 - Math.max(0, full.length - 2)), from = Math.max(0, Math.min(list.at - 2, all - room));
        const words = [head, ...list.items.slice(from, from + room).flatMap((item, i) => {
          const here = from + i === list.at, mark = `${here ? '>' : '  '} ${item.done ? '[x]' : '[  ]'} `;
          if (!here) return [`${mark}${cut(item.text, LINE_WIDTH - 8)}`];
          return full.map((row, k) => `${k ? '          ' : mark}${row}`);
        }), list.mark || '', t.listKeys];
        if (!canPaint()) return words;
        const note = [done === all && !(line && list.mark) ? t.allDone : '', list.mark].filter(Boolean).join('   '), clock = timeText(now(), { lang: list.lang });
        if (line && !titleFits(line.text, [`${done}/${all}`, note].filter(Boolean).join('   '), clock)) return words;      // "There is no ... on this list" is read whole
        return listScene({ title: line ? line.text : list.title || t.list, count: `${done}/${all}`, note, clock, before: list.items[list.at - 1], chosen: list.items[list.at],
          after: list.items.slice(list.at + 1), more: (n) => t.more.replace('{n}', n), keys: t.listKeys, words });
      },
      /** Read out in place of the screen's signs: the line the wearer is on; after a tap on another line, what was ticked too. */
      words() {
        if (asking) return undefined;                         // the question on the display is read
        const t = inLanguage(WORDS, list.lang), item = list.items[list.at], done = list.items.every((i) => i.done);
        if (!item) return undefined;                          // nothing on it: what the display says is read
        const here = fill(t.said, { item: item.text, state: item.done ? t.done : t.open, at: list.at + 1, all: list.items.length });
        const ticked = came === 'tap' && tapped && tapped !== item && tapped.done ? fill(t.ticked, { item: tapped.text }) : '';
        return [came ? ticked : list.title || t.list, here, done ? t.allDone : ''].filter(Boolean).join(/^zh/.test(list.lang) ? '。' : '. ');
      },
      tap() {
        if (asking) { const yes = { ...asking, ask: false }; asking = null; this.take(yes); return; }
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
      // kept from before: that a list is there, so the same orders work on it; no words of it, no title
      engaged: () => Boolean(asking),
      about: () => (list?.held ? { kind: 'list', held: true, title: '', at: 0, items: [] } : list ? { kind: 'list', ...(asking ? { asking: asking.do } : {}), title: list.title, at: list.at, items: list.items.map(({ text, done }) => ({ text, done })) } : null),
      note() { if (!list) return ''; const t = inLanguage(WORDS, list.lang), n = list.items.filter((i) => !i.done).length; return (n ? t.left : t.none).replace('{t}', cut(list.title || t.list, 26)).replace('{n}', n); },
      swipes: () => Boolean(list),
      keeps: () => (list ? [list, ...older.filter((o) => o.id !== list.id)].map((l) => `${l.title || inLanguage(WORDS, list.lang).list} (${l.items.length})`).join(', ') : ''),
      close() { asking = null; },
      away() { left = asking; asking = null; },
      forget() { asking = left = null; list = null; older = []; before = null; done = null; line = null; },
      /** Work IQ went off: the lists stay here, and nothing on them goes with a question from now on. */
      older: () => Boolean(list?.held),
      shelve() { for (const l of [list, ...older, before?.list]) if (l) l.held = true; asking = left = null; done = null; },
      /** For the copy that the next page takes back (carried.js): the list, then those that made room for it, newest first. */
      carries: () => [list, ...older.filter((o) => o.id !== list?.id).reverse()].filter((l) => l && !l.held).map(({ id, title, mark, lang, items }) => ({ id, title, mark, lang, items: items.map(({ text, done }) => ({ text, done })) })),
      /** From where the numbers go on: no page of this phone gives one that the page before it gave (carried.js). */
      numbers(from) { lists = Math.max(lists, from); },
      /** They are back. A list that was made on this page meanwhile stays the one in use. */
      carried(back) {
        const were = back.filter((l) => l && Array.isArray(l.items)).map((l) => {
          const items = l.items.map((i) => ({ text: String(i?.text ?? ''), done: Boolean(i?.done) })), id = [list, ...older].some((o) => o?.id === l.id) || !Number.isFinite(l.id) ? lists + 1 : l.id;
          lists = Math.max(lists, id);
          return { id, title: String(l.title ?? ''), mark: l.mark, lang: l.lang, items, at: Math.max(0, items.findIndex((i) => !i.done)) };
        });
        if (!list && were.length) list = were.shift();
        older = [...were.reverse(), ...older].slice(-OLD_LISTS);
      },
      up() { if (asking) { asking = null; return; } came = 'move'; line = null; list.at = Math.max(0, list.at - 1); },
      down() { if (asking) { asking = null; return; } came = 'move'; line = null; list.at = Math.max(0, Math.min(list.items.length - 1, list.at + 1)); },
    };
  },
};
