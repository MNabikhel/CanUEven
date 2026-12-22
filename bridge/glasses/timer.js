// A timer. It runs on behind other screens, and takes the display when it is up.
import { wrap, clock, inLanguage, LINE_WIDTH } from './text.js';
import { bigTime } from './draw.js';

const WORDS = {
  en: {
    timer: 'Timer', paused: 'Paused', timeUp: "Time's up!", timerKeys: 'Tap: pause   Up: +1 min', pausedKeys: 'Tap: go on   Up: +1 min',
    ringKeys: 'Tap: stop   Up: +1 min', leave: 'Double tap: close', runsOn: 'Double tap: close, timer keeps running',
    noTimer: 'No timer is running.\nSay "set a timer for five minutes".', timerOff: 'Timer stopped.',
    tooLong: 'A timer can run for 24 hours at most.', left: 'Timer: {t} left',
  },
  zh: {
    timer: '计时', paused: '已暂停', timeUp: '时间到！', timerKeys: '点一下：暂停   上滑：加1分钟', pausedKeys: '点一下：继续   上滑：加1分钟', ringKeys: '点一下：停止   上滑：加1分钟',
    leave: '点两下：关闭', runsOn: '点两下：关闭，计时继续', noTimer: '现在没有计时。\n可以说“五分钟计时”。', timerOff: '计时已停止。', tooLong: '计时最长 24 小时。', left: '计时：还剩 {t}',
  },
  'zh-Hant': {
    timer: '計時', paused: '已暫停', timeUp: '時間到！', timerKeys: '點一下：暫停   上滑：加1分鐘', pausedKeys: '點一下：繼續   上滑：加1分鐘', ringKeys: '點一下：停止   上滑：加1分鐘',
    leave: '點兩下：關閉', runsOn: '點兩下：關閉，計時繼續', noTimer: '現在沒有計時。\n可以說「五分鐘計時」。', timerOff: '計時已停止。', tooLong: '計時最長 24 小時。', left: '計時：還剩 {t}',
  },
};

export default {
  kind: 'timer',
  create({ now, open, leave, tell, takeOver }) {
    let timer = null;
    const w = () => inLanguage(WORDS, timer?.lang);
    const left = () => (timer.pausedAt ? timer.end - timer.pausedAt : timer.end - now()) / 1000;
    /** Between the seconds of the last minute the display changes every second, before it every
     *  five: each change is a message to the glasses. */
    const shown = () => { const s = Math.max(0, Math.ceil(left())); return s <= 60 || timer.pausedAt ? s : Math.ceil(s / 5) * 5; };
    return {
      take(tool) {
        const t = inLanguage(WORDS, tool.lang);
        if (tool.do === 'tooLong') return tell(t.tooLong);
        if (tool.do === 'start') { timer = { lang: tool.lang, seconds: tool.seconds, label: tool.label || '', end: now() + tool.seconds * 1000, pausedAt: 0, ringing: false }; return open(); }
        if (!timer) return tell(t.noTimer);
        if (tool.do === 'stop') { timer = null; return tell(t.timerOff); }
        timer.lang = tool.lang;
        return open();
      },
      screen() {
        const t = w(), label = wrap(timer.label, LINE_WIDTH, 2);
        if (timer.ringing) return bigTime('0:00', { top: [`*** ${t.timeUp} ***`, ...label, clock(timer.seconds)], bottom: [t.ringKeys], words: [`*** ${t.timeUp} ***`, '', ...label, clock(timer.seconds), '', t.ringKeys] });
        const head = timer.pausedAt ? t.paused : t.timer, keys = timer.pausedAt ? [t.pausedKeys, t.leave] : [t.timerKeys, t.runsOn];
        return bigTime(clock(shown()), { top: [head, ...label], bottom: keys, dim: Boolean(timer.pausedAt), words: [head, ...label, '', `      ${clock(shown())}`, '', ...keys] });
      },
      tap() {
        if (timer.ringing) { timer = null; return leave(); }
        if (timer.pausedAt) { timer.end += now() - timer.pausedAt; timer.pausedAt = 0; } else timer.pausedAt = now();
      },
      /** A minute more, also on a timer that has just run out. */
      up() {
        timer.end = (timer.ringing ? now() : timer.end) + 60000;
        if (timer.ringing) timer.seconds = 60;
        timer.ringing = false;
      },
      close() { if (timer.ringing || timer.pausedAt) timer = null; },
      away() { if (timer?.ringing) timer = null; },
      holds: () => Boolean(timer?.ringing),
      note: () => (timer && !timer.ringing ? w().left.replace('{t}', clock(Math.ceil(left() / 5) * 5)) : ''),
      keeps: () => (timer ? `${w().timer} ${clock(left())}${timer.label ? ` (${timer.label})` : ''}` : ''),
      forget() { timer = null; },
      tick() { if (timer && !timer.pausedAt && !timer.ringing && left() <= 0 && takeOver(() => { timer.ringing = true; })) return; },
    };
  },
};
