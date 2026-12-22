// "Do this?": something a connected service is asked to change (features/connect.mjs). The display
// shows every word that will be sent, over as many pages as it takes. Only on the last page does a
// tap send it, so nothing is agreed to unseen; a double tap is a no.
import { wrap, inLanguage, LINE_WIDTH, PASS } from './text.js';
import { pagesOf } from './kept.js';

const STAY = 'stay', EARLY_MS = 600, WAITING_MS = 10000, SLOW_MS = 30000;     // the computer gives up after 25 s, with words of its own
const WORDS = {
  en: { ask: 'Do this?', yes: "Tap: do it   Double tap: don't", read: "Down: read on   Double tap: don't", removes: 'This can not be undone here.', busy: 'One moment...', waiting: 'It is slow. Still waiting...', done: 'Done.', no: 'Not done.', slow: 'No answer yet. It may have been done: look before you say it again.', talk: 'Tap: talk   Double tap: close' },
  zh: { ask: '要这样做吗？', yes: '轻点：执行   点两下：不要', read: '下滑：继续看   点两下：不要', removes: '这里无法撤销。', busy: '请稍等……', waiting: '回应较慢，还在等……', done: '完成了。', no: '没有执行。', slow: '还没有回应，可能已经执行。再说一次之前请先看看。', talk: '轻点：说话   点两下：关闭' },
  'zh-Hant': { ask: '要這樣做嗎？', yes: '輕點：執行   點兩下：不要', read: '下滑：繼續看   點兩下：不要', removes: '這裡無法復原。', busy: '請稍等……', waiting: '回應較慢，還在等……', done: '完成了。', no: '沒有執行。', slow: '還沒有回應，可能已經執行。再說一次之前請先看看。', talk: '輕點：說話   點兩下：關閉' },
};

export default {
  kind: 'connect',
  create({ now, open, isOpen, post, redraw, sure }) {
    let it = null;                         // { id, pages, page, step: 'ask' | 'busy' | 'done' | 'not' | 'over', why, at }
    const w = () => inLanguage(WORDS, it.lang);
    const send = (name, body) => Promise.resolve().then(() => post(name, body));
    const again = (was) => { if (it === was && isOpen()) open(); };
    const last = () => it.page === it.pages.length - 1;
    function yes() {
      const was = it, over = (why) => { was.step = 'over'; was.why = why; };
      it.step = 'busy';
      // done on the computer it cannot be taken back: it waits until the tap was surely a yes, not the first half of Even's menu
      const mine = was.waits = {}, wait = sure();
      const settled = (ok) => { if (it !== was || was.waits !== mine) return; was.waits = null; if (ok) go(was, over); else { was.step = 'ask'; redraw(); } };
      if (wait === true) settled(true); else Promise.resolve(wait).then(settled);
    }
    function go(was, over) {
      const slow = setTimeout(() => { if (was.step === 'busy') { over(w().slow); again(was); } }, SLOW_MS);
      const lasting = setTimeout(() => { if (was.step === 'busy') { was.lasting = true; if (it === was && isOpen()) redraw(); } }, WAITING_MS);
      send('connect-yes', { id: was.id }).then((r) => { if (r.ok) was.step = 'done'; else over(was.lang.startsWith('zh') ? r.zh : r.en); }, () => over(inLanguage(WORDS, was.lang).slow))
        .then(() => { clearTimeout(slow); clearTimeout(lasting); again(was); });
    }
    const no = () => { send('connect-no', { id: it.id }).catch(() => {}); };
    return {
      take(tool) {
        const text = [`${tool.connector}: ${tool.title}`, ...(Array.isArray(tool.lines) ? tool.lines : [])].join('\n');       // what it is stands in the pages too, whole
        it = { id: tool.id, lang: tool.lang ?? 'en', step: 'ask', page: 0, at: now(), why: '', removes: Boolean(tool.removes), pages: pagesOf(text, tool.removes ? 6 : 7) };
        return open();
      },
      screen() {
        const t = w(), many = it.pages.length > 1, title = [`${it.step === 'done' ? t.done : it.step === 'not' ? t.no : t.ask}${many && it.step === 'ask' ? `   ${it.page + 1}/${it.pages.length}` : ''}`];
        if (it.step === 'over') return [...wrap(it.why, LINE_WIDTH, 7), '', t.talk];
        if (it.step !== 'ask' && it.step !== 'busy') return [...title, '', ...it.pages[0].slice(0, 5), '', t.talk];
        return [...title, ...it.pages[it.page], ...(it.removes ? [t.removes] : []), it.step === 'busy' ? (it.lasting ? t.waiting : t.busy) : last() ? t.yes : t.read];
      },
      tap() {
        if (it.step === 'busy') return undefined;
        if (it.step !== 'ask') return PASS;
        if (now() - it.at < EARLY_MS || !last()) return undefined;         // meant for what was there before; or not everything was seen
        return yes();
      },
      untap() { if (it?.waits) { it.waits = null; it.step = 'ask'; } },
      up() { if (it.step === 'ask' && it.page) it.page--; },
      down() { if (it.step === 'ask' && !last()) { it.page++; it.at = now(); } },
      close() { if (it.step === 'ask' || it.waits) { it.waits = null; no(); it.step = 'not'; return STAY; } it = null; return undefined; },
      away() { if (it?.step === 'ask' || it?.waits) no(); it = null; },
      tick() {},
    };
  },
};
