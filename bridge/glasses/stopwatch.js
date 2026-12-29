// A stopwatch: it runs on behind other screens. A tap marks a lap while it runs, a swipe stops it.
// Held in the page's memory only; what was said reaches it from features/counting.mjs.
import { cut, clock, page, inLanguage, timeText } from './text.js';
import { bigDigits } from './blocks.js';
import { timerScene } from './scenes.js';
import { canPaint } from './pick.js';

const WORDS = {
  en: {
    title: 'Stopwatch', stopped: 'Stopped', running: 'Running', ready: 'Ready', lap: 'Lap {n}: {t}', since: 'since {t}',
    runKeys: 'Tap: lap   Swipe: stop   Double tap: close', stopKeys: 'Tap: go on   Down: reset   Double tap: close', zeroKeys: 'Tap: start   Double tap: close',
    none: 'No stopwatch is running.\nSay "start a stopwatch".', noteRun: 'Stopwatch running', takenBack: 'Taken back.', noteStop: 'Stopwatch stopped at {t}',
  },
  zh: {
    title: '秒表', stopped: '已停止', running: '计时中', ready: '准备好了', lap: '第 {n} 圈：{t}', since: '{t} 开始',
    runKeys: '轻点：记圈   滑动：停止   点两下：关闭', stopKeys: '轻点：继续   下滑：清零   点两下：关闭', zeroKeys: '轻点：开始   点两下：关闭',
    none: '现在没有秒表在走。\n可以说“开始秒表”。', noteRun: '秒表计时中', takenBack: '撤销了。', noteStop: '秒表停在 {t}',
  },
  'zh-Hant': {
    title: '秒錶', stopped: '已停止', running: '計時中', ready: '準備好了', lap: '第 {n} 圈：{t}', since: '{t} 開始',
    runKeys: '輕點：記圈   滑動：停止   點兩下：關閉', stopKeys: '輕點：繼續   下滑：清零   點兩下：關閉', zeroKeys: '輕點：開始   點兩下：關閉',
    none: '現在沒有秒錶在走。\n可以說「開始秒錶」。', noteRun: '秒錶計時中', takenBack: '撤銷了。', noteStop: '秒錶停在 {t}',
  },
};
const fill = (s, values) => s.replace(/\{(\w)\}/g, (all, name) => values[name] ?? all);
const whole = (ms) => clock(Math.floor(ms / 1000));
/** With tenths, for a time that stands still. */
const exact = (ms) => `${whole(ms)}.${Math.floor((ms % 1000) / 100)}`;

export default {
  kind: 'stopwatch',
  create({ now, open, isOpen, leave, tell }) {
    let it = null, lang = 'en', before = null;      // it: { started (the clock), from (null: stands), held (ms before from), laps: [ms at each] }
    const w = () => inLanguage(WORDS, lang);
    const elapsed = () => it.held + (it.from === null ? 0 : now() - it.from);
    const running = () => Boolean(it) && it.from !== null;
    const zero = () => ({ started: 0, from: null, held: 0, laps: [] });
    const go = () => { it.started ||= now(); it.from = now(); };
    const stop = () => { it.held = elapsed(); it.from = null; };
    const lap = () => { it.laps.push(elapsed()); };
    const lapAt = (n) => it.laps[n] - (it.laps[n - 1] ?? 0);
    const lastLap = () => (it.laps.length ? fill(w().lap, { n: it.laps.length, t: exact(lapAt(it.laps.length - 1)) }) : '');
    const fresh = () => !running() && !it.held;
    const DO = {
      start() { if (!it || fresh()) { it = zero(); go(); } },     // one with a time, running or stopped, is shown: "new" and "reset" start over
      new() { it = zero(); go(); },
      resume() { it ??= zero(); if (!running()) go(); },
      stop() { if (running()) stop(); },
      lap() { if (running()) lap(); },
      reset() { it = zero(); },
      show() {},
      undo() { it = before = null; },     // "never mind" right after it was started (features/takeback.mjs)
    };
    const state = () => (running() ? w().running : fresh() ? w().ready : w().stopped);
    const keysNow = () => (running() ? w().runKeys : fresh() ? w().zeroKeys : w().stopKeys);

    return {
      take(tool) {
        lang = tool.lang ?? lang;
        if (!Object.hasOwn(DO, tool.do)) return false;
        if (!it && !['start', 'new', 'resume'].includes(tool.do)) return tell(w().none);
        DO[tool.do]();
        if (tool.do === 'undo') return tell(w().takenBack);
        return open();
      },
      screen() {
        const t = w(), ms = elapsed(), keys = keysNow(), time = whole(ms), still = !running() && ms > 0 && ms < 3600000;
        const words = page([`${t.title}  (${state()})`, '', ...bigDigits(time), cut([lastLap(), still ? exact(ms) : ''].filter(Boolean).join('   '))], [keys]);
        if (!canPaint()) return words;
        return timerScene({
          title: t.title, clock: timeText(now(), { lang }), time: still ? exact(ms) : time, share: (Math.floor(ms / 1000) % 60) / 60, dim: !running(),
          name: lastLap() || state(), up: lastLap() ? state() : it.started && running() ? fill(t.since, { t: timeText(it.started, { lang }) }) : '', foot: [keys], words,
        });
      },
      words() { const ms = elapsed(); return [`${w().title}: ${running() ? whole(ms) : exact(ms)}, ${state()}`, lastLap()].filter(Boolean).join('\n'); },
      tap() {
        before = { ...it, laps: [...it.laps] };
        if (running()) lap(); else go();
      },
      up() { if (running()) { before = null; stop(); } },
      down() { if (running()) stop(); else it = zero(); },
      /** The tap was meant for Even's menu: as if it had not been. */
      untap() { if (before && it) it = before; before = null; },
      close() { if (it && fresh()) it = null; },
      about: () => (it ? { kind: 'stopwatch' } : null),
      empty: () => !it,
      keeps: () => (it && !fresh() ? `${w().title} ${whole(elapsed())}` : ''),
      forget() { it = before = null; if (isOpen()) leave(); },
      swipes: () => Boolean(it) && !fresh(),
      note: () => (!it || fresh() ? '' : running() ? w().noteRun : fill(w().noteStop, { t: whole(elapsed()) })),
    };
  },
};
