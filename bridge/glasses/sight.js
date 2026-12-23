// "Send what your Water app holds to OpenAI? 14 lines." (assistant/sight.mjs). Only a tap here says yes, and only for
// that ticket. The answer is held by this tool alone: it is gone when it closes, and no later question knows it.
import { wrap, inLanguage, PASS, STAY, LINE_WIDTH } from './text.js';

const WORDS = {
  en: { keys: "Tap: send   Double tap: don't", busy: 'Sending...', not: 'Nothing was sent.', close: 'Double tap: close', move: 'Swipe: more   Double tap: close', lost: 'No answer came from the computer.' },
  zh: { keys: '轻点：发送   点两下：不发', busy: '正在发送……', not: '什么都没有发送。', close: '点两下：关闭', move: '滑动：更多   点两下：关闭', lost: '电脑没有回应。' },
  'zh-Hant': { keys: '輕點：傳送   點兩下：不傳送', busy: '正在傳送……', not: '什麼都沒有傳送。', close: '點兩下：關閉', move: '滑動：更多   點兩下：關閉', lost: '電腦沒有回應。' },
};
const EARLY_MS = 600, ROWS = 7, WAIT_MS = 150000;   // a tap this soon was meant for the screen before

/** For the "Send" button on a screen (phone.js, panel/chat.js): a press counts only if it began once the question had
 *  stood a moment, and a key that is held down is one press. down: on keydown and pointerdown. counts(since): on click,
 *  since: when the question appeared. */
export function pressGuard(now = () => performance.now()) {
  let began = null;
  return {
    down(e) { if (e.repeat) e.preventDefault(); else if (e.type !== 'keydown' || e.key === 'Enter' || e.key === ' ') began = now(); },
    counts(since) { const at = began ?? now(); began = null; return since != null && at - since >= EARLY_MS; },
  };
}

export default {
  kind: 'sight',
  create({ now, open, redraw, isOpen, post, sure }) {
    let it = null;                           // { ticket, lang, ask, step: 'ask' | 'busy' | 'said', pages, page, at }
    let back = null;                         // takes the tap back while it can still be the first half of Even's menu
    const pagesOf = (text) => { const lines = wrap(text, LINE_WIDTH), pages = []; for (let i = 0; i < lines.length; i += ROWS) pages.push(lines.slice(i, i + ROWS)); return pages; };
    const say = (was, text) => { if (it !== was) return; Object.assign(was, { step: 'said', pages: pagesOf(text), page: 0 }); if (isOpen()) redraw('words'); else open(); };
    const send = (ticket, yes) => Promise.resolve().then(() => post('sight-send', { ticket, send: yes }, undefined, WAIT_MS));
    const no = (ticket) => { send(ticket, false).catch(() => {}); };
    const drop = () => { if (it?.step === 'ask') no(it.ticket); it = null; back = null; };
    const w = () => inLanguage(WORDS, it.lang);
    return {
      take(tool) {
        drop();
        it = { ticket: String(tool.ticket ?? ''), lang: tool.lang ?? 'en', ask: String(tool.ask ?? ''), step: 'ask', pages: [], page: 0, at: now() };
        return open();
      },
      screen() {
        if (!it) return [];
        if (it.step === 'ask') return [...wrap(it.ask, LINE_WIDTH, 5), '', w().keys];
        if (it.step === 'busy' || it.step === 'stopping') return [...wrap(it.ask, LINE_WIDTH, 5), '', w().busy];
        return [...it.pages[it.page], '', `${it.pages.length > 1 ? `${it.page + 1}/${it.pages.length}   ${w().move}` : w().close}`];
      },
      /** While it asks: for the phone, which shows the two buttons. */
      asking: () => it?.step === 'ask',
      tap() {
        if (!it || it.step !== 'ask') return it?.step === 'said' ? PASS : undefined;
        if (now() - it.at < EARLY_MS) return undefined;
        const was = it;
        was.step = 'busy';
        back = () => { if (it === was) was.step = 'ask'; };
        Promise.resolve(sure()).then((ok) => {
          if (!ok || was.step !== 'busy' || it !== was) { if (it === was && was.step === 'busy') { was.step = 'ask'; redraw(); } return null; }
          back = null;
          // after a double tap that stopped it, the screen keeps what that said
          const answer = (words) => { if (!was.stopped) say(was, words); };
          return send(was.ticket, true).then((r) => answer(r.reply), (e) => answer(e?.message || w().lost));
        });
        return undefined;
      },
      untap() { const b = back; back = null; b?.(); },
      up() { if (it?.step === 'said') it.page = Math.max(0, it.page - 1); },
      down() { if (it?.step === 'said') it.page = Math.min(it.pages.length - 1, it.page + 1); },
      /** A double tap is "don't", and the screen says so. While it is being sent: stopped if it has not left yet, and
       *  else the computer says that it is being sent. */
      close() {
        if (it?.step === 'stopping') return STAY;
        if (it?.step === 'busy') {
          const was = it;
          was.step = 'stopping';
          back = null;
          send(was.ticket, false).then((r) => { was.stopped = Boolean(r.stopped); if (was.step === 'stopping') say(was, r.reply); }, () => { if (was.step === 'stopping') say(was, w().lost); });
          return STAY;
        }
        if (it?.step === 'ask') { const was = it; no(was.ticket); was.step = 'said'; was.pages = pagesOf(w().not); was.page = 0; return STAY; }
        drop();
        return undefined;
      },
      away: drop, forget: drop,
    };
  },
};
