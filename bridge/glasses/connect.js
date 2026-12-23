// "Do this?": something a connected service is asked to change (features/connect.mjs). The display
// shows every word that will be sent, over as many pages as it takes. Only on the last page does a
// tap send it, so nothing is agreed to unseen; a double tap is a no.
import { cut, wrap, inLanguage, LINE_WIDTH, PASS } from './text.js';
import { pagesOf } from './kept.js';
import { yesScene, saidScene } from './scenes.js';
import { canPaint } from './pick.js';

const STAY = 'stay', EARLY_MS = 600, WAITING_MS = 10000, SLOW_MS = 30000, SHOWS_MS = 6000;     // the computer gives up after 25 s, with words of its own
const WORDS = {
  en: { ask: 'Do this?', add: 'Add to your to-do list?', tick: 'Tick this off?', yesAdd: "Tap: add it   Double tap: don't", yesTick: "Tap: yes   Double tap: don't", added: '{t} is on your list', ticked: '{t} is ticked off', sample: 'Sample', yes: "Tap: do it   Double tap: don't", read: "Down: read on   Double tap: don't", removes: 'This can not be undone here.', busy: 'One moment...', waiting: 'It is slow. Still waiting...', done: 'Done.', no: 'Not done.', slow: 'No answer yet. It may have been done: look before you say it again.', talk: 'Tap: talk   Double tap: close' },
  zh: { ask: '要这样做吗？', add: '加到待办清单？', tick: '勾掉这一项？', yesAdd: '轻点：添加   点两下：不要', yesTick: '轻点：是   点两下：不要', added: '“{t}”已加到清单', ticked: '“{t}”已勾掉', sample: '示例', yes: '轻点：执行   点两下：不要', read: '下滑：继续看   点两下：不要', removes: '执行后无法在这里撤回。', busy: '请稍等……', waiting: '回应较慢，还在等……', done: '完成了。', no: '没有执行。', slow: '还没有回应，可能已经执行。再说一次之前请先看看。', talk: '轻点：说话   点两下：关闭' },
  'zh-Hant': { ask: '要這樣做嗎？', add: '加到待辦清單？', tick: '勾掉這一項？', yesAdd: '輕點：新增   點兩下：不要', yesTick: '輕點：是   點兩下：不要', added: '「{t}」已加到清單', ticked: '「{t}」已勾掉', sample: '示例', yes: '輕點：執行   點兩下：不要', read: '下滑：繼續看   點兩下：不要', removes: '執行後無法在這裡復原。', busy: '請稍等……', waiting: '回應較慢，還在等……', done: '完成了。', no: '沒有執行。', slow: '還沒有回應，可能已經執行。再說一次之前請先看看。', talk: '輕點：說話   點兩下：關閉' },
};

export default {
  kind: 'connect',
  create({ now, open, isOpen, leave, post, redraw, sure }) {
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
      send('connect-yes', was.lang.startsWith('zh') ? { id: was.id, lang: was.lang } : { id: was.id }).then((r) => { if (r.ok) { was.step = 'done'; was.doneAt = now(); } else if (r.again && it === was && isOpen()) asked(r.again); else over(was.lang.startsWith('zh') ? r.zh : r.en); }, () => over(inLanguage(WORDS, was.lang).slow))
        .then(() => { clearTimeout(slow); clearTimeout(lasting); again(was); });
    }
    const no = () => { send('connect-no', { id: it.id }).catch(() => {}); };
    /** A question, new or asked again. */
    function asked(tool) {
        const t = inLanguage(WORDS, tool.lang), lines = Array.isArray(tool.lines) ? tool.lines : [], todo = ['add', 'tick'].includes(tool.todo?.do) ? tool.todo : null;
        const where = tool.sample && !tool.connector.includes(t.sample) ? `${tool.connector} (${t.sample})` : tool.connector;
        // a to-do as a sentence: its own words are all that is sent, the rest of the lines (a day, a number) stands under them
        const text = (todo ? [todo.text, ...lines.slice(todo.do === 'add' ? 1 : 0), where] : [`${where}: ${tool.title}`, ...lines]).join('\n');       // what it is stands in the pages too, whole
        it = { id: tool.id, lang: tool.lang ?? 'en', step: 'ask', page: 0, at: now(), why: '', removes: Boolean(tool.removes), todo, where, title: tool.title, lines, pages: pagesOf(text, tool.removes ? 6 : 7) };
        return open();
    }
    return {
      take(tool) { return asked(tool); },
      screen() {
        const t = w(), many = it.pages.length > 1, { todo } = it, paint = canPaint(), ask = todo ? t[todo.do] : t.ask, yes = todo ? (todo.do === 'add' ? t.yesAdd : t.yesTick) : t.yes;
        // why it did not end well may be that nobody knows yet: the picture claims no more than those words
        if (it.step === 'over') { const words = [...wrap(it.why, LINE_WIDTH, 7), '', t.talk]; return (paint && saidScene({ icon: 'flag', lit: false, top: '', said: it.why, keys: t.talk, page: 'over', words })) || words; }
        if (it.step === 'done' || it.step === 'not') {
          const ok = it.step === 'done', fact = (name) => t[todo.do === 'add' ? 'added' : 'ticked'].replace('{t}', () => name);
          // a long to-do is shortened, never what became of it
          let name = todo?.text;
          for (let n = 3 * LINE_WIDTH; ok && todo && n > 8 && wrap(fact(name), LINE_WIDTH, Infinity).length > 4; n -= 8) name = cut(todo.text, n);
          const said = ok && todo ? fact(name) : ok ? t.done : t.no, note = ok && todo ? it.where : `${it.where}: ${it.title}`;
          const words = ok && todo ? [...wrap(said, LINE_WIDTH, 4), '', t.talk] : [said, '', ...it.pages[0].slice(0, 5), '', t.talk];
          return (paint && saidScene({ icon: ok ? 'check' : 'cross', lit: ok, top: '', said: said.replace(/[.。]$/, ''), note, keys: t.talk, page: it.step, words })) || words;
        }
        const foot = [...(it.removes ? [t.removes] : []), it.step === 'busy' ? (it.lasting ? t.waiting : t.busy) : last() ? yes : t.read], words = [`${ask}${many ? `   ${it.page + 1}/${it.pages.length}` : ''}`, ...it.pages[it.page], ...foot];
        // one picture only when all of it is on one page of words too: those are what is shown where no picture is taken
        if (!paint || many) return words;
        const fields = (from) => it.lines.slice(from).map((l) => { const at = l.indexOf(': '); return [l.slice(0, at), l.slice(at + 2)]; });
        return yesScene({ icon: 'list', title: ask, foot, page: `ask ${it.id}`, words, all: it.pages[0], ...(todo ? { head: todo.text, note: it.where, fields: fields(todo.do === 'add' ? 1 : 0) } : { icon: 'speech', title: `${ask}   ${it.where}`, head: it.title, fields: fields(0) }) }) || words;
      },
      tap() {
        if (it.step === 'busy') return undefined;
        if (it.step !== 'ask') return PASS;
        if (now() - it.at < EARLY_MS || !last()) return undefined;         // meant for what was there before; or not everything was seen
        return yes();
      },
      // a finger that stays on the touchpad while it is asked is no "no": a double tap is
      asks: () => it?.step === 'ask',
      hold() { return it.step === 'ask' || it.waits ? undefined : PASS; },
      letGo() {},
      untap() { if (it?.waits) { it.waits = null; it.step = 'ask'; } },
      up() { if (it.step === 'ask' && it.page) it.page--; },
      down() { if (it.step === 'ask' && !last()) { it.page++; it.at = now(); } },
      close() { if (it.step === 'ask' || it.waits) { it.waits = null; no(); it.step = 'not'; return STAY; } it = null; return undefined; },
      away() { if (it?.step === 'ask' || it?.waits) no(); it = null; },
      /** What was done is shown for a moment, and closes by itself. */
      tick() { if (it?.step === 'done' && isOpen() && now() - it.doneAt >= SHOWS_MS) { it = null; leave(); } },
    };
  },
};
