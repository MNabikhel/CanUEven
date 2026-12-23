// "I did not do that. Did you mean: ...?": a sentence that went to the model, which took it for an order
// (assistant/meant.mjs). The one or two things offered stand under that line. A tap asks for the one marked,
// as if it had been typed; nothing happens without the tap.
import { wrap, inLanguage, LINE_WIDTH, LINES } from './text.js';
import { keys as touches } from './menu.js';

const HEAD = { en: 'I did not do that. Did you mean:', zh: '这件事我没有做。你是不是想说：', 'zh-Hant': '這件事我沒有做。你是不是想說：' };

const USE = { en: 'Use this as the answer? Tap: yes', zh: '要把这句话当作回答吗？轻点：要', 'zh-Hant': '要把這句話當作回答嗎？輕點：要' };
const OPEN = { en: 'A tap opens a helper for it:', zh: '轻点可以打开帮手：', 'zh-Hant': '輕點可以打開幫手：' };

export default {
  kind: 'meant',
  create(page) {
    const { open, ask } = page;
    let it = null;                         // { lang, head, offers, on: the offer marked }
    const rows = () => [...it.head, ...it.offers.map((o, i) => `${i === it.on ? '>' : ' '} ${o.label ?? o.say}`)];
    return {
      take(tool) {
        it = { lang: tool.lang ?? 'en', head: wrap(inLanguage(tool.use ? USE : tool.open ? OPEN : HEAD, tool.lang ?? 'en'), LINE_WIDTH, 2), offers: tool.offers ?? [], on: 0 };
        return open();
      },
      screen() {
        const lines = rows().slice(0, LINES - 1);
        while (lines.length < LINES - 1) lines.push('');
        return [...lines, touches(it.lang, 'choose', it.offers.length > 1 ? 'move' : '', 'close')];
      },
      tap() { ask(it.offers[it.on].say); },
      down() { it.on = Math.min(it.offers.length - 1, it.on + 1); },
      up() { it.on = Math.max(0, it.on - 1); },
      words: () => rows().join('\n'),
      forget() { it = null; },
      empty: () => !it,
    };
  },
};
