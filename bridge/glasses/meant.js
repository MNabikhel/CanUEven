// "I did not do that. Did you mean: ...?": a sentence that went to the model, which took it for an order
// (assistant/meant.mjs). The one or two things offered stand under that line. A tap asks for the one marked,
// as if it had been typed; nothing happens without the tap.
import { wrap, wrapDots, inLanguage, LINE_WIDTH, LINE_PIXELS, LINES } from './text.js';
import { keys as touches } from './menu.js';

const HEAD = { en: 'I did not do that. Did you mean:', zh: '这件事我没有做。你是不是想说：', 'zh-Hant': '這件事我沒有做。你是不是想說：' };

const USE = { en: 'Use this as the answer? Tap: yes', zh: '要把这句话当作回答吗？轻点：要', 'zh-Hant': '要把這句話當作回答嗎？輕點：要' };

// two things the sentence may as well be: neither is done before the tap (features/home-or-timer.mjs)
const WHICH = { en: 'Which one? Nothing is done yet.', zh: '要哪一个？现在还什么都没做。', 'zh-Hant': '要哪一個？現在還什麼都沒做。' };

// how long something takes was only said (features/stated-time.mjs)
const ASIDE = { en: 'No timer is started yet. Tap for it:', zh: '还没有开始计时。轻点开始：', 'zh-Hant': '還沒有開始計時。輕點開始：' };

export default {
  kind: 'meant',
  create(page) {
    const { open, ask } = page;
    let it = null;                         // { lang, head, offers, on: the offer marked }
    const rows = () => [...it.head, ...it.offers.map((o, i) => `${i === it.on ? '>' : ' '} ${o.label ?? o.say}`)];
    return {
      take(tool) {
        it = { use: tool.use === true, asks: !tool.use && !tool.answer && !tool.timer, lang: tool.lang ?? 'en', head: tool.answer ? wrapDots(tool.answer, LINE_PIXELS, LINES - 2 - (tool.offers ?? []).length) : wrap(inLanguage(tool.use ? USE : tool.timer ? ASIDE : tool.which ? WHICH : HEAD, tool.lang ?? 'en'), LINE_WIDTH, 2), offers: tool.offers ?? [], on: 0 };
        return open();
      },
      screen() {
        const lines = rows().slice(0, LINES - 1);
        while (lines.length < LINES - 1) lines.push('');
        return [...lines, touches(it.lang, 'choose', it.offers.length > 1 ? 'move' : '', 'close')];
      },
      // said while the question "Use this as the answer?" is up, "yes" and "no" are about this sentence
      about: () => (it?.use ? { kind: 'meant', held: it.offers[0]?.label } : null),
      /** The lines on the display while it asks "did you mean" or "which one": a spoken yes is about these and no others. */
      offered: () => (it?.asks ? it.offers.map((o) => o.say) : []),
      tap() { ask(it.offers[it.on].say); },
      down() { it.on = Math.min(it.offers.length - 1, it.on + 1); },
      up() { it.on = Math.max(0, it.on - 1); },
      words: () => rows().join('\n'),
      forget() { it = null; },
      empty: () => !it,
    };
  },
};
