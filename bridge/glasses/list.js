// A checklist: swipe to move, tap to tick. It is kept until the page closes.
import { listScene } from './scenes.js';
import { canPaint } from './pick.js';
import { cut, wrap, widthOf, inLanguage, timeText, LINE_WIDTH, LINES } from './text.js';

const WORDS = {
  en: {
    list: 'List', listKeys: 'Tap: tick   Swipe: move   Double tap: close', left: '{t}: {n} left', none: '{t}: all done', noList: 'There is no list yet.\nSay "make a packing list for a weekend".',
    allDone: 'All done!', more: 'and {n} more', said: '{item}, {state}, {at} of {all}', ticked: '{item}, ticked', done: 'ticked', open: 'not ticked',
  },
  zh: {
    list: '清单', listKeys: '轻点：打勾   滑动：移动   点两下：关闭', left: '{t}：还剩 {n} 项', none: '{t}：全部完成', noList: '还没有清单。\n可以说“做一个周末行李清单”。', allDone: '全部完成！', more: '还有 {n} 项', said: '{item}，{state}，第 {at} 项，共 {all} 项', ticked: '{item}，已打勾', done: '已打勾', open: '未打勾',
  },
  'zh-Hant': {
    list: '清單', listKeys: '輕點：打勾   滑動：移動   點兩下：關閉', left: '{t}：還剩 {n} 項', none: '{t}：全部完成', noList: '還沒有清單。\n可以說「做一個週末行李清單」。', allDone: '全部完成！', more: '還有 {n} 項', said: '{item}，{state}，第 {at} 項，共 {all} 項', ticked: '{item}，已打勾', done: '已打勾', open: '未打勾',
  },
};

export default {
  kind: 'list',
  create({ now, open, tell }) {
    let list = null, before = null;         // before: the line that was tapped last, as it was
    let came = '';                          // what was last done: '' the list was just opened, 'tap' or 'move'
    const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, name) => values[name] ?? all);
    const lines = (items) => items.map((text) => ({ text, done: false }));
    return {
      take(tool) {
        if (tool.do === 'start') { list = { mark: tool.mark, title: tool.title, items: lines(tool.items), at: 0 }; }
        else if (tool.do === 'add') { list ??= { title: '', items: [], at: 0 }; list.at = list.items.length; list.items.push(...lines(tool.items)); }
        else if (!list) return tell(inLanguage(WORDS, tool.lang).noList);
        list.lang = tool.lang; came = '';
        return open();
      },
      screen() {
        const t = inLanguage(WORDS, list.lang), done = list.items.filter((i) => i.done).length, all = list.items.length;
        const count = `  ${done}/${all}${done === all ? `  ${t.allDone}` : ''}`, head = cut(list.title || t.list, LINE_WIDTH - widthOf(count)) + count;
        // the lines around the one the wearer is on; that one in full, over two lines if it needs them
        const room = LINES - 4, from = Math.max(0, Math.min(list.at - 2, all - room));
        const words = [head, ...list.items.slice(from, from + room).flatMap((item, i) => {
          const here = from + i === list.at, mark = `${here ? '>' : '  '} ${item.done ? '[x]' : '[  ]'} `;
          if (!here) return [`${mark}${cut(item.text, LINE_WIDTH - 8)}`];
          const [first, second] = wrap(item.text, LINE_WIDTH - 8, 2);
          return second ? [`${mark}${first}`, `          ${second}`] : [`${mark}${first}`];
        }), list.mark || '', t.listKeys];
        if (!canPaint()) return words;
        return listScene({ title: list.title || t.list, count: `${done}/${all}`, note: list.mark || (done === all ? t.allDone : ''), clock: timeText(now()), before: list.items[list.at - 1], chosen: list.items[list.at],
          after: list.items.slice(list.at + 1), more: (n) => t.more.replace('{n}', n), keys: t.listKeys, words });
      },
      /** Read out in place of the screen's signs: the line the wearer is on; after a tap on another line, what was ticked too. */
      words() {
        const t = inLanguage(WORDS, list.lang), item = list.items[list.at], done = list.items.every((i) => i.done);
        const here = fill(t.said, { item: item.text, state: item.done ? t.done : t.open, at: list.at + 1, all: list.items.length });
        const ticked = came === 'tap' && before.item !== item && before.item.done ? fill(t.ticked, { item: before.item.text }) : '';
        return [came ? ticked : list.title || t.list, here, done ? t.allDone : ''].filter(Boolean).join(/^zh/.test(list.lang) ? '。' : '. ');
      },
      tap() {
        came = 'tap';
        const item = list.items[list.at];
        before = { item, done: item.done, at: list.at };
        item.done = !item.done;
        const next = item.done ? list.items.findIndex((i, n) => n > list.at && !i.done) : -1;
        if (next !== -1) list.at = next;                                  // on to the next one that is open
      },
      untap() { before.item.done = before.done; list.at = before.at; },
      comesBack: () => Boolean(list),
      note() { if (!list) return ''; const t = inLanguage(WORDS, list.lang), n = list.items.filter((i) => !i.done).length; return (n ? t.left : t.none).replace('{t}', cut(list.title || t.list, 26)).replace('{n}', n); },
      swipes: () => Boolean(list),
      keeps: () => (list ? `${list.title || inLanguage(WORDS, list.lang).list} (${list.items.length})` : ''),
      forget() { list = null; },
      up() { came = 'move'; list.at = Math.max(0, list.at - 1); },
      down() { came = 'move'; list.at = Math.min(list.items.length - 1, list.at + 1); },
    };
  },
};
