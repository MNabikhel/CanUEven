// Flash cards: tap to turn one over, then swipe up if it was known and down if not. A card that
// was missed comes back a few cards later, until it is known. They are forgotten with the page
// unless the wearer picks "Keep these cards" (features/cards.mjs).
import { cut, wrap, wrapDots, inLanguage, LINE_WIDTH, LINES } from './text.js';
import { cardScene, scoreScene } from './scenes.js';
import { canPaint } from './pick.js';
import { makeMenu, MENU_KEYS, spaced } from './menu.js';
import { failure } from './phone.js';

const WORDS = {
  en: {
    known: 'known', turn: 'Tap: turn over   Double tap: close', keys: 'Up: I knew it   Down: not yet', done: 'Done! {n} of {all} at the first go.', missed: 'The missed ones again', all: 'All of them again', swap: 'The other way round', keep: 'Keep these cards', close: 'Close',
    kept: 'Kept on the computer. Say "practise my cards".', early: 'Nothing is due today. A round for fun:', fewer: 'The AI wrote {n} good ones out of {all}.', keeping: 'Keeping them...', ai: 'The AI wrote these and can be wrong.',
  },
  zh: {
    known: '已会', turn: '轻点：翻面   点两下：关闭', keys: '上滑：我知道   下滑：还不会', done: '完成！{all} 张里一次答对 {n} 张。', missed: '再练没答对的', all: '全部再来一遍', swap: '反过来练', keep: '保存这些卡片', close: '关闭',
    kept: '已保存在电脑上。可以说“复习我的卡片”。', early: '今天没有到期的卡片，随便练练：', fewer: 'AI 写出了 {n} 张，共要 {all} 张。', keeping: '正在保存……', ai: '内容由 AI 编写，可能有错。',
  },
  'zh-Hant': {
    known: '已會', turn: '輕點：翻面   點兩下：關閉', keys: '上滑：我知道   下滑：還不會', done: '完成！{all} 張裡一次答對 {n} 張。', missed: '再練沒答對的', all: '全部再來一遍', swap: '反過來練', keep: '儲存這些卡片', close: '關閉',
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
      const items = [
        missed.length ? { text: `${t.missed} (${missed.length})`, do: () => round(missed) } : null,
        { text: t.swap, do: () => round(every, { swapped: !c.swapped }) }, missed.length && c.keep && !c.id && !c.busy && !c.refused ? null : { text: t.all, do: () => round(every) },      // four lines at most
        c.keep && !c.id && !c.busy && !c.refused ? { text: t.keep, do: keep } : null, { text: t.close, do: () => { c = null; leave(); } },
      ].filter(Boolean);
      // while it is being saved, or after a refusal, a second tap must not start a round unasked: it stands on Close
      c.menu = makeMenu(items, c.busy || c.refused ? items.length - 1 : 0);
    }
    async function keep() {
      const mine = c;
      if (c.busy) return;
      c.busy = true; c.say = w().keeping;
      over();                                // not offered a second time while it is being saved
      try {
        ({ id: mine.id } = await post('cards-keep', { title: c.title, cards: c.cards, missed: c.first, lang: c.lang }));
        mine.say = inLanguage(WORDS, mine.lang).kept;
      } catch (e) {
        mine.say = failure(mine.lang, String(e?.message ?? e));
        mine.refused = /Work IQ/.test(String(e?.message ?? e));       // no use asking again. After any other fault it can be tried again
      }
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
      const paint = canPaint();
      if (c.menu) {
        const done = t.done.replace('{n}', c.score).replace('{all}', c.all), more = c.say || (c.keep && !c.id ? t.ai : '');
        // why they could not be kept can be long: every line the menu leaves free is for it
        const menu = c.menu.lines(), words = [cut(done), ...(more ? wrap(more, LINE_WIDTH, LINES - 2 - menu.length) : []), ...menu, inLanguage(MENU_KEYS, c.lang)];
        // beside the ring there are seven lines. What does not fit there is read over the whole width
        const beside = wrapDots(more || done, 318, 9), fits = beside.length + menu.length <= 7;
        return paint && fits ? scoreScene({ title: c.title, score: c.score, of: c.all, keys: words.at(-1), words, lines: [...beside, ...(beside.length + menu.length < 7 ? [''] : []), ...menu] }) : words;
      }
      const count = `   ${c.known}/${c.all} ${t.known}`, card = c.cards[c.queue[0]], [front, back] = c.swapped ? [card[1], card[0]] : card;
      const head = cut(c.title, LINE_WIDTH - count.length - (c.lang === 'en' ? 0 : 2)) + count;
      const note = c.note && !c.known && !c.missed.length ? c.note : '', both = c.mark && note;       // both are kept: the mark goes up beside the count
      const drawn = (more, words) => (paint && cardScene({ title: c.title, count: `${c.known}/${c.all}${both && !c.turned ? `   ${c.mark}` : ''}`, asked: front, words: spaced(words), ...more })) || words;
      if (!c.turned) return drawn({ note: note || c.mark, keys: t.turn, page: 'front' }, [head, ...(note ? [cut(note)] : []), '', ...wrap(front, LINE_WIDTH, 3), '', ...(c.mark ? [c.mark] : []), t.turn]);
      // all of the answer: the empty lines are the first to go
      const asked = wrap(front, LINE_WIDTH, 2), room = LINES - 2 - asked.length - (c.mark ? 1 : 0), said = wrap(back, LINE_WIDTH, room), free = room - said.length;
      return drawn({ answer: back, note: c.mark, keys: t.keys, page: 'back' }, [head, ...(free > 1 ? [''] : []), ...asked, ...(free ? [''] : []), ...said, ...(c.mark ? [c.mark] : []), t.keys]);
    }
    return {
      take(tool) {
        c = { lang: tool.lang, id: tool.id ?? '', title: tool.title, cards: tool.cards, mark: tool.mark || '', keep: Boolean(tool.keep), note: tool.early ? inLanguage(WORDS, tool.lang).early : tool.wanted > tool.cards.length ? inLanguage(WORDS, tool.lang).fewer.replace('{n}', tool.cards.length).replace('{all}', tool.wanted) : '', swapped: false, marked: new Set(), unsent: [], sending: false };
        round(c.cards.map((_, i) => i));
        return open();
      },
      screen: () => { const s = screen(); return Array.isArray(s) ? spaced(s) : s; },
      tap() { turnedIn = null; if (c.menu) c.menu.tap(); else { c.turned = !c.turned; turnedIn = c; } },
      untap() { if (c && turnedIn === c) c.turned = !c.turned; },
      up() { if (c.menu) c.menu.up(); else answered(true); },
      down() { if (c.menu) c.menu.down(); else answered(false); },
      keeps: () => (c ? c.title : ''),
      comesBack: () => Boolean(c),           // a question has had the display: the round goes on where it was
      forget: drop, close: drop,
    };
  },
};
