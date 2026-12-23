// A focus session: work, rest, and again. While the wearer works the display hardly changes (once
// a minute), or shows something else. The rest starts by itself; the next round waits for a tap,
// so that it does not run on without anybody there.
import { clock, page, inLanguage, timeText } from './text.js';
import { ringScene } from './scenes.js';
import { canPaint } from './pick.js';

const WORDS = {
  en: {
    focus: 'Focus', round: 'Round {n}', stands: 'Paused', work: 'Focus, round {n}', left: '{n} min left', soon: 'Less than a minute left', paused: 'Focus, paused', keys: 'Tap: pause', pausedKeys: 'Tap: go on', hide: 'Double tap: close, it runs on', end: 'Double tap: end the session',
    rested: 'Round {n} is done. Time to rest.', restKeys: 'Tap: put this away', ready: 'The rest is over.', next: 'Tap: start round {n}',
    none: 'No focus session is running.\nSay "start a focus session".', off: 'The focus session has ended. Rounds done: {n}', noteWork: 'Focus until {t}', noteRest: 'Rest until {t}', noteReady: 'The rest is over', min: 'min', until: 'until {t}', restNow: 'Time to rest', doneRound: 'Round {n} is done.', readyShort: 'The rest is over', closeEnd: 'Double tap: end',
  },
  zh: {
    focus: '专注', round: '第 {n} 轮', stands: '已暂停', work: '专注，第 {n} 轮', left: '还剩 {n} 分钟', soon: '还剩不到一分钟', paused: '专注，已暂停', keys: '轻点：暂停', pausedKeys: '轻点：继续', hide: '点两下：关闭，继续计时', end: '点两下：结束',
    rested: '第 {n} 轮完成，休息一下。', restKeys: '轻点：收起', ready: '休息结束。', next: '轻点：开始第 {n} 轮',
    none: '现在没有专注时段。\n可以说“开始专注”。', off: '专注结束，完成了 {n} 轮。', noteWork: '专注到 {t}', noteRest: '休息到 {t}', noteReady: '休息结束', min: '分钟', until: '到 {t}', restNow: '休息一下', doneRound: '第 {n} 轮完成。', readyShort: '休息结束', closeEnd: '点两下：结束',
  },
  'zh-Hant': {
    focus: '專注', round: '第 {n} 輪', stands: '已暫停', work: '專注，第 {n} 輪', left: '還剩 {n} 分鐘', soon: '還剩不到一分鐘', paused: '專注，已暫停', keys: '輕點：暫停', pausedKeys: '輕點：繼續', hide: '點兩下：關閉，繼續計時', end: '點兩下：結束',
    rested: '第 {n} 輪完成，休息一下。', restKeys: '輕點：收起', ready: '休息結束。', next: '輕點：開始第 {n} 輪',
    none: '現在沒有專注時段。\n可以說「開始專注」。', off: '專注結束，完成了 {n} 輪。', noteWork: '專注到 {t}', noteRest: '休息到 {t}', noteReady: '休息結束', min: '分鐘', until: '到 {t}', restNow: '休息一下', doneRound: '第 {n} 輪完成。', readyShort: '休息結束', closeEnd: '點兩下：結束',
  },
};
const fill = (s, values) => s.replace(/\{(\w)\}/g, (all, name) => values[name] ?? all);
const BLINKS = 20;                         // seconds a change blinks: there is no sound

export default {
  kind: 'focus',
  create({ now, open, leave, tell, takeOver, other, keptClear = () => false }) {
    let before = null;                     // as it was when it was last tapped
    let it = null;                         // phase: 'work', 'rest' or 'ready' (rested, waiting for a tap)
    const w = () => inLanguage(WORDS, it?.lang);
    const left = () => (it.end - (it.pausedAt || now())) / 1000;
    const begin = (phase, minutes) => { it.phase = phase; it.end = now() + minutes * 60000; it.since = now(); it.pausedAt = 0; it.seen = 0; it.slept = false; };
    const pause = () => { if (it.phase === 'work') it.pausedAt ||= now(); };
    const goOn = () => { if (it.pausedAt) it.end += now() - it.pausedAt; it.pausedAt = 0; };
    const dark = () => { const s = Math.floor((now() - it.since) / 1000); return s < BLINKS && s % 2 === 1; };   // the ring blinks as a whole; without pictures a bar does
    const blink = () => (dark() ? '\u3000'.repeat(3) : '█'.repeat(3));
    return {
      empty: () => !it,
      /** The clock was set back (by is below zero): what was left of the round stays left. */
      stepped(by) { if (it) { it.end += by; it.since += by; if (it.seen) it.seen += by; if (it.pausedAt) it.pausedAt += by; } },
      /** Work or rest has ended behind a talk's notes: the line that says so (stage.js). */
      due: () => (it?.owed ? [{ id: `focus ${it.round} ${it.phase}`, text: it.phase === 'rest' ? w().restNow : w().readyShort }] : []),
      keeps() { return this.note(); },
      forget() { it = null; },
      take(tool) {
        if (tool.do === 'start') { it = { lang: tool.lang, work: tool.work, rest: tool.rest, round: 1 }; begin('work', it.work); return open(); }
        if (!it) return tell(inLanguage(WORDS, tool.lang).none);
        it.lang = tool.lang ?? it.lang;
        if (tool.do === 'stop') { const text = fill(w().off, { n: it.phase === 'work' ? it.round - 1 : it.round }); it = null; return tell(text); }
        if (tool.do === 'pause') pause(); else if (tool.do === 'resume') goOn();
        return open();
      },
      /** For the result card: stop, pause or resume without opening. Answers a function that puts it back as it was, or null when there is no work to do that to. */
      quietly(what) {
        if (!it || (what !== 'stop' && it.phase !== 'work') || !['stop', 'pause', 'resume'].includes(what)) return null;
        const was = it, { end, pausedAt } = it;
        if (what === 'stop') it = null; else if (what === 'pause') pause(); else goOn();
        return () => { if (what === 'stop') it ??= was; else if (it === was && was.phase === 'work') Object.assign(was, { end, pausedAt }); };
      },
      screen() {
        const t = w(), n = it.round, joined = (...keys) => keys.join('   '), paint = canPaint(), top = { title: t.focus, clock: timeText(now(), { lang: it.lang }) };
        if (it.phase === 'ready') {
          const keys = joined(fill(t.next, { n: n + 1 }), t.closeEnd), words = page([fill(t.work, { n }), '', `${blink()}  ${t.ready}`], [keys]);
          return paint ? ringScene({ ...top, share: 1, icon: 'flag', blank: dark(), name: t.readyShort, lines: [fill(t.doneRound, { n })], keys, words, page: 'ready' }) : words;
        }
        if (it.phase === 'rest') {
          const time = clock(Math.ceil(Math.max(0, left()) / 5) * 5), words = page([fill(t.work, { n }), '', `${blink()}  ${fill(t.rested, { n })}`, '', time], [t.restKeys]);
          return paint ? ringScene({ ...top, share: left() > 0 ? Math.ceil(left() / 60) / it.rest : 0, icon: 'cup', blank: dark(), name: t.restNow, lines: [{ text: time, lit: true }, fill(t.doneRound, { n })], keys: t.restKeys, words, page: 'rest' }) : words;
        }
        const minutes = Math.ceil(left() / 60), off = Boolean(it.pausedAt), keys = off ? joined(t.pausedKeys, t.closeEnd) : joined(t.keys, t.hide), title = off ? t.paused : fill(t.work, { n });
        const words = page([title, off ? fill(t.round, { n }) : '', '', minutes > 1 || off ? fill(t.left, { n: minutes }) : t.soon], [keys]);
        // once a minute the ring and the number change, and nothing else does
        return paint ? ringScene({ ...top, share: minutes / it.work, number: String(minutes), unit: t.min, name: off ? t.stands : fill(t.round, { n }), lines: off ? [fill(t.round, { n })] : [fill(t.until, { t: timeText(it.end, { lang: it.lang }) })], dim: off, keys, words, page: 'work' }) : words;
      },
      words() {
        const t = w(), n = it.round;
        if (it.phase === 'ready') return `${t.ready} ${fill(t.next, { n: n + 1 })}`;
        return it.phase === 'rest' ? fill(t.rested, { n }) : `${it.pausedAt ? t.paused : fill(t.work, { n })}. ${fill(t.left, { n: Math.ceil(left() / 60) })}`;
      },
      tap() {
        before = { ...it };
        if (it.phase === 'rest') return leave();
        if (it.phase === 'ready') { it.round++; begin('work', it.work); } else if (it.pausedAt) goOn(); else pause();
        return undefined;
      },
      untap() { it = before; },
      close() { if (it.phase === 'ready' || it.pausedAt) it = null; },
      swipes: () => Boolean(it),
      note() {
        if (!it) return '';
        const t = w();
        if (it.phase === 'ready') return t.noteReady;
        if (it.pausedAt) return t.paused;
        return fill(it.phase === 'work' ? t.noteWork : t.noteRest, { t: timeText(it.end, { lang: it.lang }) });
      },
      tick() {
        if (it?.owed && takeOver()) it.owed = false;                       // the talk is paused or over: now as a whole
        if (!it || it.pausedAt || it.phase === 'ready' || left() > 0) return;
        // A phone that slept: nobody looked for longer than a rest lasts since the round ended. A busy
        // display or a ringing timer is not that: this is looked at every second, and the rest waits.
        it.slept ||= now() - Math.max(it.end, it.seen) > it.rest * 60000;
        it.seen = now();
        if (other('timer').ringing()) return;                              // it waits for a timer that is up
        // work ends in rest, rest in waiting for a tap; both show themselves as soon as the display is free.
        // A rest that is over as well (the phone slept) is not begun now.
        const next = () => begin(it.phase === 'work' && !it.slept ? 'rest' : 'ready', it.rest);
        // behind a talk the next part starts on time all the same
        if (keptClear()) { next(); it.owed = true; } else if (takeOver(next)) it.owed = false;
      },
    };
  },
};
