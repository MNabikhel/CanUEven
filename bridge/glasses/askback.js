// "Timer, eggs, 6:30?": the computer was not sure what was meant, and asks in one line before anything is done
// (assistant/form.mjs). A tap says the order in plain words, as if the person had said it; a double tap drops it.
import { wrap, LINE_WIDTH, STAY } from './text.js';

const WORDS = {
  en: { keys: "Tap: yes   Double tap: don't", no: 'Nothing was done.' },
  zh: { keys: '轻点：是   点两下：不要', no: '什么都没有做。' },
  'zh-Hant': { keys: '輕點：是   點兩下：不要', no: '什麼都沒有做。' },
};
const EARLY_MS = 600;            // a tap meant for what was there before

export default {
  kind: 'askback',
  create({ open, leave, tell, ask, sure, now }) {
    let it = null;
    const w = () => WORDS[it?.lang] ?? WORDS.en;
    return {
      take(tool) { it = { line: String(tool.line ?? ''), say: String(tool.say ?? ''), lang: tool.lang ?? 'en', at: now() }; return open(); },
      screen() { return [...wrap(it.line, LINE_WIDTH, 6), '', w().keys]; },
      tap() {
        if (now() - it.at < EARLY_MS) return undefined;
        const { say } = it, mine = it, wait = sure();
        const go = (yes) => { if (!yes || it !== mine) return; it = null; leave(); ask(say); };
        if (wait === true) go(true); else Promise.resolve(wait).then(go);
        return undefined;
      },
      close() { if (!it) return undefined; const { no } = w(); it = null; tell(no); return STAY; },   // STAY: the first screen would cover the words at once
      away() { it = null; },
    };
  },
};
