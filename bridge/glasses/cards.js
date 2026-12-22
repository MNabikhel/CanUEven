// Flash cards: tap to turn one over, then swipe up if it was known and down if not. A card that
// was missed comes back a few cards later, until it is known. They are forgotten with the page
// unless the wearer picks "Keep these cards" (features/cards.mjs).
import { cut, wrap, inLanguage, LINE_WIDTH } from './text.js';
import { makeMenu, MENU_KEYS, spaced } from './menu.js';

const WORDS = {
  en: {
    known: 'known', turn: 'Tap: turn over', keys: 'Up: I knew it   Down: not yet', done: 'Done! {n} of {all} at the first go.', missed: 'The missed ones again', all: 'All of them again', swap: 'The other way round', keep: 'Keep these cards', close: 'Close',
    kept: 'Kept on the computer. Say "practise my cards".', early: 'Nothing is due today. A round for fun:', fewer: 'The AI wrote {n} good ones out of {all}.', keeping: 'Keeping them...', ai: 'The AI wrote these and can be wrong.',
  },
  zh: {
    known: '已会', turn: '点一下：翻面', keys: '上滑：我会   下滑：还不会', done: '完成！{all} 张里一次答对 {n} 张。', missed: '再练没答对的', all: '全部再来一遍', swap: '反过来练', keep: '保存这些卡片', close: '关闭',
    kept: '已保存在电脑上。可以说“复习我的卡片”。', early: '今天没有到期的卡片，随便练练：', fewer: 'AI 写出了 {n} 张，共要 {all} 张。', keeping: '正在保存……', ai: '内容由 AI 编写，可能有错。',
  },
  'zh-Hant': {
    known: '已會', turn: '點一下：翻面', keys: '上滑：我會   下滑：還不會', done: '完成！{all} 張裡一次答對 {n} 張。', missed: '再練沒答對的', all: '全部再來一遍', swap: '反過來練', keep: '儲存這些卡片', close: '關閉',
    kept: '已儲存在電腦上。可以說「複習我的卡片」。', early: '今天沒有到期的卡片，隨便練練：', fewer: 'AI 寫出了 {n} 張，共要 {all} 張。', keeping: '正在儲存……', ai: '內容由 AI 編寫，可能有錯。',
  },
};
const BACK_IN = 3;                         // a missed card comes back after this many others

export default {
  kind: 'cards',
  create({ post, open, leave, redraw }) {
    let c = null, turnedIn = null;         // turnedIn: the cards whose last tap turned one over
    const w = () => inLanguage(WORDS, c.lang);
    /** A round through these cards (places in c.cards). */
    function round(which, { swapped = c.swapped } = {}) {
      Object.assign(c, { swapped, queue: [...which], all: which.length, known: 0, missed: [], turned: false, menu: null, say: '' });
    }
    function over() {
      const t = w(), every = c.cards.map((_, i) => i), missed = [...c.missed];
      // the first round is the one that counts when the cards are kept
      c.first ??= missed.map((i) => c.cards[i][0]);
      c.menu = makeMenu([
        missed.length ? { text: `${t.missed} (${missed.length})`, do: () => round(missed) } : null,
        { text: t.swap, do: () => round(every, { swapped: !c.swapped }) }, { text: t.all, do: () => round(every) },
        c.keep && !c.id ? { text: t.keep, do: keep } : null, { text: t.close, do: () => { c = null; leave(); } },
      ]);
    }
    async function keep() {
      const mine = c;
      if (c.busy) return;
      c.busy = true; c.say = w().keeping;
      try {
        ({ id: mine.id } = await post('cards-keep', { title: c.title, cards: c.cards, missed: c.first, lang: c.lang }));
        mine.say = inLanguage(WORDS, mine.lang).kept;
      } catch (e) { mine.say = String(e?.message ?? e); }
      mine.busy = false;
      if (c !== mine) return;
      if (c.menu) over();
      redraw();
    }
    /** What did not arrive is sent again with the next card. */
    async function sendMarks(set) {
      if (set.sending) return;
      set.sending = true;
      try { while (set.unsent.length) { await post('cards-mark', set.unsent[0]); set.unsent.shift(); } } catch { /* it stays in the list */ }
      set.sending = false;
    }
    function answered(knew) {
      if (!c.turned || c.menu) return;
      const i = c.queue.shift(), again = c.missed.includes(i);
      // only the first answer of the day counts for when a kept card comes back
      if (c.id && !c.marked.has(i)) { c.marked.add(i); c.unsent.push({ id: c.id, front: c.cards[i][0], knew }); sendMarks(c); }
      if (knew) c.known++;
      else { c.queue.splice(Math.min(BACK_IN, c.queue.length), 0, i); if (!again) c.missed.push(i); }
      c.turned = false;
      if (!c.queue.length) { c.score = c.all - c.missed.length; over(); }
    }
    const drop = () => { c = null; };
    function screen() {
      const t = w();
      if (c.menu) return [cut(t.done.replace('{n}', c.score).replace('{all}', c.all)), ...(c.say ? wrap(c.say, LINE_WIDTH, 2) : c.keep && !c.id ? [t.ai] : []), ...c.menu.lines(), inLanguage(MENU_KEYS, c.lang)];
      const count = `   ${c.known}/${c.all} ${t.known}`, card = c.cards[c.queue[0]], [front, back] = c.swapped ? [card[1], card[0]] : card;
      const head = cut(c.title, LINE_WIDTH - count.length - (c.lang === 'en' ? 0 : 2)) + count;
      if (!c.turned) return [head, ...(c.note && !c.known && !c.missed.length ? [cut(c.note)] : []), '', ...wrap(front, LINE_WIDTH, 3), '', t.turn];
      return [head, ...(c.mark ? [] : ['']), ...wrap(front, LINE_WIDTH, 2), '', ...wrap(back, LINE_WIDTH, 3), ...(c.mark ? [c.mark] : []), t.keys];
    }
    return {
      take(tool) {
        c = { lang: tool.lang, id: tool.id ?? '', title: tool.title, cards: tool.cards, mark: tool.mark || '', keep: Boolean(tool.keep), note: tool.early ? inLanguage(WORDS, tool.lang).early : tool.wanted > tool.cards.length ? inLanguage(WORDS, tool.lang).fewer.replace('{n}', tool.cards.length).replace('{all}', tool.wanted) : '', swapped: false, marked: new Set(), unsent: [], sending: false };
        round(c.cards.map((_, i) => i));
        return open();
      },
      screen: () => spaced(screen()),
      tap() { turnedIn = null; if (c.menu) c.menu.tap(); else { c.turned = !c.turned; turnedIn = c; } },
      untap() { if (c && turnedIn === c) c.turned = !c.turned; },
      up() { if (c.menu) c.menu.up(); else answered(true); },
      down() { if (c.menu) c.menu.down(); else answered(false); },
      keeps: () => (c ? c.title : ''),
      forget: drop, close: drop, away: drop,
    };
  },
};
