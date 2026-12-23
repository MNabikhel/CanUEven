// "I did not do that. Did you mean: ...?": a sentence that went to the model, which took it for an order
// (assistant/meant.mjs). The one or two things offered stand above its answer. A tap asks for the one marked,
// as if it had been typed; nothing happens without the tap.
import { wrap, inLanguage, LINE_WIDTH, LINES } from './text.js';
import { keys as touches } from './menu.js';

const HEAD = { en: 'I did not do that. Did you mean:', zh: '这件事我没有做。你是不是想说：', 'zh-Hant': '這件事我沒有做。你是不是想說：' };

export default {
  kind: 'meant',
  create(page) {
    const { open, ask } = page;
    let it = null;                         // { lang, rows, offers, at: the row at the top, or the offer marked }
    const all = () => [...it.head, ...it.offers.map((o, i) => `${i === it.on ? '>' : ' '} ${o.label ?? o.say}`), '', ...it.answer];
    const last = () => Math.max(0, all().length - (LINES - 1));
    return {
      take(tool) {
        it = { lang: tool.lang ?? 'en', head: wrap(inLanguage(HEAD, tool.lang ?? 'en'), LINE_WIDTH, 2), offers: tool.offers ?? [], answer: String(tool.answer ?? '').split('\n').flatMap((l) => (l ? wrap(l, LINE_WIDTH, Infinity) : [''])), on: 0, top: 0 };
        return open();
      },
      screen() {
        const lines = all().slice(it.top, it.top + LINES - 1);
        while (lines.length < LINES - 1) lines.push('');
        return [...lines, touches(it.lang, 'choose', last() || it.offers.length > 1 ? 'move' : '', 'close')];
      },
      tap() { ask(it.offers[it.on].say); },
      // first through what is offered, then down the answer
      down() { if (it.on < it.offers.length - 1) it.on++; else it.top = Math.min(last(), it.top + 3); },
      up() { if (it.top > 0) it.top = Math.max(0, it.top - 3); else it.on = Math.max(0, it.on - 1); },
      words: () => [...it.head, ...it.offers.map((o) => o.label ?? o.say), ...it.answer].join('\n'),
      forget() { it = null; },
      empty: () => !it,
    };
  },
};
