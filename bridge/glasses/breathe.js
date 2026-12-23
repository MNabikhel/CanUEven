// A breathing exercise that draws itself: a hill that rises while breathing in and sinks while
// breathing out. It ends by itself.
import { inLanguage, page } from './text.js';
import { hill } from './blocks.js';

const WORDS = {
  en: { ready: 'Get comfortable. Stop if you feel dizzy.', in: 'Breathe in', hold: 'Hold', out: 'Breathe out', left: '{n} breaths left', one: 'Last breath', paused: 'Paused', keys: 'Tap: pause   Double tap: end', pausedKeys: 'Tap: go on   Double tap: end', done: 'Well done.', doneKeys: 'Tap: close   Down: once more' },
  zh: { ready: '找个舒服的姿势。头晕就停下。', in: '吸气', hold: '屏住', out: '呼气', left: '还有 {n} 次', one: '最后一次', paused: '已暂停', keys: '轻点：暂停   点两下：结束', pausedKeys: '轻点：继续   点两下：结束', done: '做得很好。', doneKeys: '轻点：关闭   下滑：再来一次' },
  'zh-Hant': { ready: '找個舒服的姿勢。頭暈就停下。', in: '吸氣', hold: '屏住', out: '呼氣', left: '還有 {n} 次', one: '最後一次', paused: '已暫停', keys: '輕點：暫停   點兩下：結束', pausedKeys: '輕點：繼續   點兩下：結束', done: '做得很好。', doneKeys: '輕點：關閉   下滑：再來一次' },
};
export const FRAME_MS = 500;               // two pictures a second, which is what the glasses keep up with
const READY = 4;                           // seconds before the first breath

export default {
  kind: 'breathe',
  create({ now, open, isOpen, leave, redraw }) {
    let it = null, frames = null, before = null;   // before: as it was when it was last tapped
    const w = () => inLanguage(WORDS, it.lang);
    /** Where the exercise is: { ready } | { done } | { what, left (seconds of this part), full (0 to 1), breaths (still to do) }. */
    function where() {
      let s = ((it.pausedAt || now()) - it.from) / 1000 - READY;
      if (s < 0) return { ready: true };
      const [inn, top, out, low] = it.pattern, length = inn + top + out + low, n = Math.floor(s / length);
      if (n >= it.breaths) return { done: true };
      s -= n * length;
      const breaths = it.breaths - n;
      if (s < inn) return { what: 'in', left: inn - s, full: s / inn, breaths };
      if ((s -= inn) < top) return { what: 'hold', left: top - s, full: 1, breaths };
      if ((s -= top) < out) return { what: 'out', left: out - s, full: 1 - s / out, breaths };
      return { what: 'hold', left: low - (s - out), full: 0, breaths };
    }
    const smooth = (x) => (1 - Math.cos(Math.PI * x)) / 2;                 // breath starts and ends gently
    const stop = () => { clearInterval(frames); frames = null; };
    const run = () => { stop(); frames = setInterval(() => { if (!isOpen() || it.pausedAt || where().done) stop(); redraw(); }, FRAME_MS); frames.unref?.(); };
    return {
      empty: () => !it,
      stepped(by) { if (it) { it.from += by; if (it.pausedAt) it.pausedAt += by; } },   // the clock was set back
      take(tool) { it = { lang: tool.lang, pattern: tool.pattern, breaths: tool.breaths, from: now(), pausedAt: 0 }; run(); return open(); },
      screen() {
        const t = w(), at = where();
        if (at.done) return page(['', '', t.done], [t.doneKeys]);
        const line = at.ready ? t.ready : `${t[at.what]}   ${Math.ceil(at.left)}`;
        const count = at.ready ? it.breaths : at.breaths;
        // before the first breath there is no last one to speak of
        return [count === 1 ? (at.ready ? '' : t.one) : t.left.replace('{n}', count), it.pausedAt ? t.paused : line, '', ...hill(at.ready ? 0 : smooth(at.full)), it.pausedAt ? t.pausedKeys : t.keys];
      },
      words() { const at = where(), t = w(); return it.pausedAt ? t.paused : at.done ? t.done : at.ready ? t.ready : t[at.what]; },
      tap() {
        before = { ...it };
        if (where().done) return leave();
        if (it.pausedAt) { it.from += now() - it.pausedAt; it.pausedAt = 0; run(); } else it.pausedAt = now();
        return undefined;
      },
      untap() { it = before; if (!it.pausedAt) run(); },
      down() { if (where().done) { it.from = now(); run(); } },
      /** Back after a timer had the display: the pictures go on. */
      tick() { if (isOpen() && !frames && !it.pausedAt && !where().done) run(); },
      close: stop,
      forget() { stop(); it = null; },
      away: stop,
    };
  },
};
