// Timers: several at once, each with a name if it was given one. They run on behind other screens,
// and one that is up takes the display. One timer is shown with digits large enough to read at
// a glance, over a bar for what is left; several are a list, the one that is up first at the top.
import { cut, cutDots, pixelsOf, wrap, clock, page, inLanguage, timeText, LINE_WIDTH, LINE_PIXELS, PASS } from './text.js';
import { bigDigits } from './blocks.js';
import { timerScene, clockScene, listScene, ringScene } from './scenes.js';
import { canPaint } from './pick.js';
import { L } from './lens.js';

// The lowest line of a timer that is counted has room for its swipes only as short as this: "Hold: talk" is put into it (menu.js, withHold).
const WORDS = {
  en: {
    timer: 'Timer', timers: '{n} timers', named: '{t} timer', paused: 'paused', upAt: 'up at {t}', timeUp: "Time's up", mins: '{m} min', isUp: 'Time is up: {n}', ago: '{t} ago', andMore: 'and {n} more', oneMore: 'One more is up too', more: '{n} more are up too',
    removed: 'Removed: {n}', removedKeys: 'Tap: bring back   Double tap: close', timerKeys: 'Tap: pause   Up: +1, down: -1 min   Double tap: close', pausedKeys: 'Tap: go on   Up: +1, down: -1 min   Double tap: remove', ringKeys: 'Tap: stop   Up: +1 min',
    manyKeys: 'Tap: pause   Up: +1 min   Down: list   Double tap: close', manyPaused: 'Tap: go on   Up: +1m   Down: list   Double tap: remove', atMany: 'Up: +1 min   Down: list   Double tap: close', atOne: 'Up: +1 min   Double tap: close',
    listKeys: 'Tap: open   Swipe: move   Double tap: close', stepsKeys: 'Tap: open   Swipe: move   Double tap: back', backKeys: 'Tap: back to the steps   Up: +1 min   Down: pause', backPaused: 'Tap: back to the steps   Up: +1 min   Down: go on', backMany: 'Tap: back to the steps   Up: +1 min   Down: list', backHere: 'Tap: back',
    stop: 'Which one should stop?', pause: 'Which one should pause?', resume: 'Which one should go on?', restart: 'Which one from the start?', add: 'Which one gets {t} more?', less: 'Which one gets {t} less?', set: 'Which one should be {t}?', back: 'Back: {n}', asWas: 'Back as it was.', nothing: 'There is nothing to take back.', pickKeys: 'Tap: choose   Swipe: move   Double tap: close',
    noTimer: 'No timer is running.\nSay "set a timer for five minutes".', noneHere: 'No timer on this page.\nFor one on your glasses, ask there.', noSuch: 'There is no {n}. These are running:', timerOff: '{n}: stopped.', goneTimer: 'The timer is taken away.', goneTimers: 'The {n} timers are taken away.', goneReminder: 'The reminder is taken away.', goneAll: 'What it started is taken away.', allOff: 'All timers stopped.', allOffKept: 'Your reminders stay.', remindersOff: 'All reminders removed.', todaysOff: "Today's reminders are removed.", noReminders: 'There are no reminders. Nothing was stopped.', itStays: 'No timer is running. Your reminder stays. To remove it, say: cancel the reminder.', theyStay: 'No timer is running. Your reminders stay.', itWaits: 'No timer is running. Your reminder is paused. Say: resume the reminder.',
    tooMany: '{n} timers at once is the most. Stop one first.', tooLong: 'A timer can run for 24 hours at most.', minutes: '{m} min timer', until: '{n}: up at {t}', untilMany: '{k} timers, the next is up at {t}', pausedAt: '{n}: paused at {t}',
    backAll: 'Back: {n} reminders', reminder: 'Reminder', inMinutes: 'in {m} min', inHours: 'in {h} h', inBoth: 'in {h} h {m}', soon: 'in less than a minute', talk: 'Tap: talk', whileOpen: 'Works while CanUEven is open on the phone.',
  },
  zh: {
    timer: '计时', timers: '{n} 个计时', named: '{t} 计时', paused: '已暂停', upAt: '{t} 到点', timeUp: '时间到', mins: '{m}分钟', isUp: '时间到：{n}', ago: '{t}前', andMore: '还有 {n} 个', oneMore: '还有一个也到了', more: '还有 {n} 个也到了',
    removed: '已删除：{n}', removedKeys: '轻点：找回   点两下：关闭', timerKeys: '轻点：暂停   上下滑：加减1分钟   点两下：关闭', pausedKeys: '轻点：继续   上下滑：加减1分钟   点两下：删除', ringKeys: '轻点：停止   上滑：加1分钟',
    manyKeys: '轻点：暂停   上滑+1分，下滑列表   点两下：关闭', manyPaused: '轻点：继续   上滑+1分，下滑列表   点两下：删除', atMany: '上滑：加1分钟   下滑：列表   点两下：关闭', atOne: '上滑：加1分钟   点两下：关闭',
    listKeys: '轻点：打开   滑动：移动   点两下：关闭', stepsKeys: '轻点：打开   滑动：移动   点两下：返回', backKeys: '轻点：回到步骤   上滑：加1分钟   下滑：暂停', backPaused: '轻点：回到步骤   上滑：加1分钟   下滑：继续', backMany: '轻点：回到步骤   上滑：加1分钟   下滑：列表', backHere: '轻点：返回',
    stop: '停止哪一个？', pause: '暂停哪一个？', resume: '继续哪一个？', restart: '哪一个重新开始？', add: '哪一个加 {t}？', less: '哪一个减 {t}？', set: '哪一个改成 {t}？', back: '已恢复：{n}', asWas: '已恢复。', nothing: '没有可以撤销的。', pickKeys: '轻点：选择   滑动：移动   点两下：关闭',
    noTimer: '现在没有计时。\n可以说“五分钟计时”。', noneHere: '这个页面上没有计时。\n眼镜上的计时，请在眼镜上问。', noSuch: '没有{n}。正在计时的有：', timerOff: '{n}：已停止。', goneTimer: '计时已取消。', goneTimers: '这 {n} 个计时已取消。', goneReminder: '提醒已取消。', goneAll: '刚才设的都已取消。', allOff: '所有计时都已停止。', allOffKept: '提醒还在。', remindersOff: '提醒都取消了。', todaysOff: '今天的提醒都取消了。', noReminders: '没有提醒。什么都没有停止。', itStays: '现在没有计时。提醒还在。要取消它，请说：取消提醒。', theyStay: '现在没有计时。提醒都还在。', itWaits: '现在没有计时。提醒已暂停。请说：继续提醒。',
    tooMany: '最多同时 {n} 个计时，请先停止一个。', tooLong: '计时最长 24 小时。', minutes: '{m}分钟计时', seconds: '{s}秒计时', both: '{m}分{s}秒计时', until: '{n}：{t} 到点', untilMany: '{k} 个计时，下一个 {t} 到点', pausedAt: '{n}：暂停在 {t}',
    backAll: '已恢复 {n} 个提醒', reminder: '提醒', inMinutes: '还有{m}分钟', inHours: '还有{h}小时', inBoth: '还有{h}小时{m}分', soon: '不到1分钟', talk: '轻点：说话', whileOpen: '手机上开着 CanUEven 时才会提醒。',
  },
  'zh-Hant': {
    timer: '計時', timers: '{n} 個計時', named: '{t} 計時', paused: '已暫停', upAt: '{t} 到點', timeUp: '時間到', mins: '{m}分鐘', isUp: '時間到：{n}', ago: '{t}前', andMore: '還有 {n} 個', oneMore: '還有一個也到了', more: '還有 {n} 個也到了',
    removed: '已刪除：{n}', removedKeys: '輕點：找回   點兩下：關閉', timerKeys: '輕點：暫停   上下滑：加減1分鐘   點兩下：關閉', pausedKeys: '輕點：繼續   上下滑：加減1分鐘   點兩下：刪除', ringKeys: '輕點：停止   上滑：加1分鐘',
    manyKeys: '輕點：暫停   上滑+1分，下滑列表   點兩下：關閉', manyPaused: '輕點：繼續   上滑+1分，下滑列表   點兩下：刪除', atMany: '上滑：加1分鐘   下滑：列表   點兩下：關閉', atOne: '上滑：加1分鐘   點兩下：關閉',
    listKeys: '輕點：打開   滑動：移動   點兩下：關閉', stepsKeys: '輕點：打開   滑動：移動   點兩下：返回', backKeys: '輕點：回到步驟   上滑：加1分鐘   下滑：暫停', backPaused: '輕點：回到步驟   上滑：加1分鐘   下滑：繼續', backMany: '輕點：回到步驟   上滑：加1分鐘   下滑：列表', backHere: '輕點：返回',
    stop: '停止哪一個？', pause: '暫停哪一個？', resume: '繼續哪一個？', restart: '哪一個重新開始？', add: '哪一個加 {t}？', less: '哪一個減 {t}？', set: '哪一個改成 {t}？', back: '已恢復：{n}', asWas: '已恢復。', nothing: '沒有可以撤銷的。', pickKeys: '輕點：選擇   滑動：移動   點兩下：關閉',
    noTimer: '現在沒有計時。\n可以說「五分鐘計時」。', noneHere: '這個頁面上沒有計時。\n眼鏡上的計時，請在眼鏡上問。', noSuch: '沒有{n}。正在計時的有：', timerOff: '{n}：已停止。', goneTimer: '計時已取消。', goneTimers: '這 {n} 個計時已取消。', goneReminder: '提醒已取消。', goneAll: '剛才設的都已取消。', allOff: '所有計時都已停止。', allOffKept: '提醒還在。', remindersOff: '提醒都取消了。', todaysOff: '今天的提醒都取消了。', noReminders: '沒有提醒。什麼都沒有停止。', itStays: '現在沒有計時。提醒還在。要取消它，請說：取消提醒。', theyStay: '現在沒有計時。提醒都還在。', itWaits: '現在沒有計時。提醒已暫停。請說：繼續提醒。',
    tooMany: '最多同時 {n} 個計時，請先停止一個。', tooLong: '計時最長 24 小時。', minutes: '{m}分鐘計時', seconds: '{s}秒計時', both: '{m}分{s}秒計時', until: '{n}：{t} 到點', untilMany: '{k} 個計時，下一個 {t} 到點', pausedAt: '{n}：暫停在 {t}',
    backAll: '已恢復 {n} 個提醒', reminder: '提醒', inMinutes: '還有{m}分鐘', inHours: '還有{h}小時', inBoth: '還有{h}小時{m}分', soon: '不到1分鐘', talk: '輕點：說話', whileOpen: '手機上開著 CanUEven 時才會提醒。',
  },
};
const MOST = 8;                            // timers at once (features/timers.mjs)
const ROWS = 6;                            // lines of the list in words
const BLINKS = 30, SOON = 15;              // seconds the ring of a timer that is up blinks: there is no sound; and from when on it says how long ago that was
const RANG_MS = 2 * 60000;                 // so long one that rang can still get more time
const TAKEN_BACK_MS = 3 * 60000;           // so long the last change can be taken back
const STAY = 'stay';                       // as in index.js, which imports this file
const SEEN_MS = 600;                       // a ring that was covered sooner than this was not seen: it comes back (index.js ignores a tap for as long)
const GONE_MS = 5000;                      // so long a removed timer can be brought back with a tap
const SAID_MS = 4000;                      // so long "Back: Pasta" stands over the time
const fill = (s, values) => s.replace(/\{(\w)\}/g, (all, name) => values[name] ?? all);
/** The first reminder there ever was on this phone says when it works. Only that it was said is remembered. */
const KEY = 'reminded', once = { was: false,
  get said() { try { return once.was || localStorage.getItem(KEY) === '1'; } catch { return once.was; } },
  now() { once.was = true; try { localStorage.setItem(KEY, '1'); } catch { /* until the page is closed */ } } };
const big = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// The words for the last screen that drew with blocks: what a screen reader on the phone gets in their place.
let blocks = { art: '', plain: '' };
/** The words for a screen of blocks, or '' for any other text. */
// The lowest line can have had "Hold: talk" put into it (app.html), so the digits above it are what is compared.
const above = (s) => s.slice(0, s.lastIndexOf('\n') + 1);
export const plainFor = (text) => (blocks.art && above(text) === above(blocks.art) ? blocks.plain : '');

export default {
  kind: 'timer',
  create({ now, open, isOpen, leave, tell, takeOver, waiting, voice }) {
    let timers = [], nextId = 1, lang = 'en', before = null, silenced = null;   // silenced: { t, when }, one that rang as something else took the display   // before: as they were when one was last tapped
    const ranOut = new Set();             // the numbers of those that were up: any other that is gone was taken away before
    let view = { at: 0, one: true };       // at: the id of the timer that is meant; one: shown by itself; pick: what the list is choosing for; said, until: a line over the time for a moment
    // the last change, for "undo" and "no, the other one": { did, how, label, at, was }. was: the timers it touched, by id: { t,
    // as: how it was before; null: it was not there }. The end is a time of day, so what comes back is right
    let done = null;
    let rangOut = null;                    // { t, at }: a question took this one off the display while it rang. It is over, or still there when nobody can have seen it
    const w = () => inLanguage(WORDS, lang);
    const left = (t) => (t.end - (t.pausedAt || now())) / 1000;
    /** While something else waits for this screen to be left: only step by step is called the steps. */
    const back = (keys) => (waiting() === 'steps' ? keys : [w().backHere, ...keys.split('   ').slice(1)].join('   '));
    /** In the last minute none is taken off any more (down): only the swipe that adds one is named. */
    const lastMinute = (keys, is) => (is ? keys.split('   ').map((k, i) => (i === 1 ? w().ringKeys.split('   ')[1] : k)).join('   ') : keys);
    /** The computer's page has timers of its own and knows nothing of those on the glasses: it speaks for itself alone. */
    const none = () => (voice?.() === false ? w().noneHere : w().noTimer);
    const nameOf = (t) => (t.label ? big(t.label) : t.at ? w().reminder : fill(w().named, { t: clock(t.seconds) }));
    /** How long until a time of day, in whole minutes: the display changes once a minute. */
    const until = (t) => { const all = Math.ceil(left(t) / 60), h = Math.floor(all / 60), m = all % 60; return left(t) < 60 ? w().soon : fill(!h ? w().inMinutes : m ? w().inBoth : w().inHours, { h, m }); };
    /** "20 min timer", for where its time does not run beside it: "20:00 timer: stopped" reads like eight in the evening. */
    const lasts = (t) => { const m = Math.floor(t.seconds / 60), s = t.seconds % 60, words = !s ? w().minutes : m ? w().both : w().seconds; return t.label || t.at || !words ? nameOf(t) : fill(words, { m, s }); };
    const sorted = () => [...timers].sort((a, b) => left(a) - left(b));
    const ringing = () => timers.find((t) => t.rang);
    const due = () => sorted().find((t) => !t.pausedAt && !t.rang && left(t) <= 0);
    /** In the last minute the display changes every second, before it every five: each change is a message to the glasses. */
    const shown = (t) => { const s = Math.max(0, Math.ceil(left(t))), step = t.remind ? 60 : 5; return s <= 60 || t.pausedAt ? s : Math.ceil(s / step) * step; };
    /** A reminder ("remind me in half an hour") is counted in whole minutes until the last one; a timer shows its seconds. */
    const minutes = (t) => t.remind && !t.pausedAt && shown(t) > 60;
    const face = (t) => (minutes(t) ? fill(w().mins, { m: shown(t) / 60 }) : clock(shown(t)));
    const at = () => timers.find((t) => t.id === view.at) ?? (view.among && sorted().find((t) => view.among.includes(t.id))) ?? sorted()[0];
    const remove = (t) => { timers = timers.filter((other) => other !== t); };
    /** It rang and was seen, or another tool let go of it: that is no change, and nothing brings it back. */
    const over = (t) => { remove(t); if (done?.was.has(t.id) || t.rang) done = null; };   // one that rang: "take it back" must not reach another
    const asNow = (which) => new Map(which.map((t) => { const there = timers.find((each) => each.id === t.id); return [t.id, { t: there ?? t, as: there ? { ...there } : null }]; }));
    /** Called before a change. how: the seconds that go with it, for doing the same to another one. */
    const changes = (did, which, how) => { done = { did, how, label: which.length === 1 ? which[0].label : '', at: now(), was: asNow(which) }; };
    const lastDone = () => (done && now() - done.at < TAKEN_BACK_MS ? done : (done = null));
    const show = (t) => { view = { at: t.id, one: true }; return open(); };
    // among: the ones a list asks about. The cursor stands on one of those, so that a tap never takes another
    const showAll = ({ among, ...more } = {}) => { view = { at: (sorted().find((t) => among?.includes(t)) ?? sorted()[0]).id, one: timers.length === 1 && !more.pick && !more.head, ...more, ...(among ? { among: among.map((t) => t.id) } : {}) }; return open(); };
    /** This one is up on the display. What was said over its first ring, which a question covered at once, is no longer about it. */
    const ring = (t) => { t.rang = now(); if (rangOut?.t === t) rangOut = null; if (silenced?.t === t) silenced = null; };
    /** None of those that were asked about is there any more: the list asks nothing, and a tap stops nothing. */
    const moot = () => { if (view.pick && view.among && !timers.some((t) => view.among.includes(t.id))) view = { at: sorted()[0]?.id ?? 0, one: false }; };

    /** The computer's idea of summer time can be older than the phone's: the hour on the phone's own clock is the one that was meant. */
    // (the difference is taken the short way round the clock: 00:30 and 23:30 are one hour apart)
    const onThisClock = (at, clock) => { const d = new Date(at), off = ((d.getHours() * 60 + d.getMinutes() - clock + 2160) % 1440) - 720; return Math.abs(off) === 60 ? at - off * 60000 : at; };
    /** The computer's date can be wrong by days or years: then "at" is nowhere near what it counted from there, and the
     *  time of day on this phone's clock is what was meant. */
    function meantAt(at, seconds, clock) {
      if (!at || Math.abs(at - (now() + seconds * 1000)) < 12 * 3600000) return at && onThisClock(at, clock);
      const d = new Date(now()); d.setHours(Math.floor(clock / 60), clock % 60, 0, 0);
      if (d.getTime() <= now()) d.setDate(d.getDate() + 1);
      return d.getTime();
    }
    /** at: "remind me at three", the time of day in milliseconds: shown as that, and up when this phone's clock says so. */
    function start(seconds, label = '', detail = '', at = 0, remind = false) {
      const t = { id: nextId++, label, detail, remind, seconds, from: now(), at: at > now(), end: at > now() ? at : now() + seconds * 1000, pausedAt: 0, rang: 0 };   // from: when it was started, later by as long as it was paused
      timers.push(t);
      return t;
    }
    const DO = {
      stop(t) { const name = lasts(t); remove(t); return tell(fill(w().timerOff, { n: name })); },
      pause(t) { t.pausedAt ||= now(); return show(t); },
      resume(t) { goOn(t); return show(t); },
      restart(t) { ranOut.delete(t.id); t.at = false; t.from = now(); t.end = t.from + t.seconds * 1000; t.pausedAt = 0; return show(t); },
      add(t, seconds) { t.end += seconds * 1000; if (seconds < 0) t.end = Math.max(t.end, t.pausedAt || now()); return show(t); },
      /** Another length, counted from when it was started; one that would be over already starts from now. */
      set(t, seconds) {
        ranOut.delete(t.id); t.seconds = seconds; t.at = false; t.end = t.from + seconds * 1000; t.rang = 0;
        if (left(t) <= 0) { t.from = t.pausedAt || now(); t.end = t.from + seconds * 1000; }
        return show(t);
      },
      /** Another name. */
      name(t, label) { t.label = label; return show(t); },
      show,
    };
    /** What is said of one that is up: its name, the hour or the step it was for, how long ago once that is a while, and whether others wait. */
    function upSaid(up) {
      const t = w(), ago = Math.floor((now() - up.end) / 1000), n = timers.filter((each) => each !== up && !each.pausedAt && left(each) <= 0).length;
      return { name: lasts(up), more: n === 1 ? t.oneMore : n ? fill(t.more, { n }) : '',
        lines: [up.at ? timeText(up.end, { lang }) : '', up.detail, ago < SOON ? '' : fill(t.ago, { t: clock(Math.floor(ago / 15) * 15) })].filter(Boolean) };
    }
    const QUIET = { stop: (t) => over(t), pause: (t) => { t.pausedAt ||= now(); }, resume: (t) => goOn(t), restart(t) { ranOut.delete(t.id); t.at = false; t.from = now(); t.end = t.from + t.seconds * 1000; t.pausedAt = 0; }, add: (t, seconds) => { t.end += seconds * 1000; if (seconds < 0) t.end = Math.max(t.end, t.pausedAt || now()); } };
    const goOn = (t) => { if (t.pausedAt) { const ms = now() - t.pausedAt; t.end += ms; t.from += ms; } t.pausedAt = 0; };
    /** One of DO, so that it can be taken back. "Show" changes nothing: "the other one" is then the other one to look at. */
    const act = (what, t, seconds) => { if (what === 'show') { if (done && timers.length > 1) done.did = 'show'; } else changes(what, [t], seconds); return DO[what](t, seconds); };
    /** The timers of the last change as they were before it. Answers those that are there again or still, or null when there are too many. */
    function takeBack({ was }) {
      const all = [...was.values()], back = all.filter((it) => it.as), stay = timers.filter((t) => !was.has(t.id));
      if (stay.length + back.length > MOST) return null;
      done = { did: 'undo', label: back.length === 1 ? back[0].as.label : '', at: now(), was: asNow(all.map((it) => it.t)) };       // "undo" once more puts it forward again
      timers = [...stay, ...back.map((it) => { it.t = timers.find((t) => t.id === it.t.id) ?? it.t; return Object.assign(it.t, it.as, { rang: 0 }); })].sort((a, b) => a.id - b.id);     // the same objects: another tool may hold one
      return back.map((it) => it.t);
    }
    /** saved: so many reminders for other days, kept on the computer, came back with these: they are counted too. */
    function undo(saved = 0) {
      const it = lastDone();
      if (!it) return tell(w().nothing);
      const back = takeBack(it);
      if (!back) return tell(fill(w().tooMany, { n: MOST }));
      const late = due();                                                  // its time has passed meanwhile: it rings now, and says how long ago
      if (late && !ringing()) ring(late);
      if (!timers.length || !back.length) return tell(it.did === 'start' && lang !== 'en' ? '已撤回。' : w().asWas);     // a new one is taken back, not restored
      const all = saved && fill(w().backAll, { n: back.length + saved });
      if (back.length > 1) return showAll({ head: all || w().asWas });
      view = { at: back[0].id, one: true, said: all || fill(w().back, { n: lasts(back[0]) }), until: now() + SAID_MS };
      return open();
    }
    /** "No, the other one": the last change is taken back and done to the other timer; with more of them the list asks which. */
    function other() {
      const it = lastDone(), what = it && DO[it.did] ? it.did : 'show', here = it && what !== 'show' && it.was.size === 1 ? [...it.was.keys()][0] : at()?.id;
      const rest = timers.filter((t) => t.id !== here);
      if (!rest.length && what !== 'show') return undo();
      if (!rest.length) return timers.length ? showAll() : tell(none());
      if (what === 'show') return rest.length > 1 ? showAll() : show(rest[0]);
      if (!takeBack(it)) return tell(fill(w().tooMany, { n: MOST }));
      if (rest.length > 1) return showAll({ pick: what, seconds: it.how, among: rest });
      const both = new Map([...done.was, [rest[0].id, { t: rest[0], as: { ...rest[0] } }]]);
      act(what, rest[0], it.how);
      done.was = both;                                                     // "undo" takes back all of it
      return true;
    }
    const toggle = (t) => { changes(t.pausedAt ? 'resume' : 'pause', [t]); if (t.pausedAt) goOn(t); else t.pausedAt = now(); };
    let asked = [];                        // the timers of the last request to start some, which can turn out to be misheard
    /** Those of the last request go, and not another one like it. */
    function misheard(instead = []) {
      const gone = [];
      for (const { seconds, label } of instead) {
        const was = asked.find((each) => each.seconds === seconds && each.label === label);
        if (was) { if (timers.includes(was)) gone.push(was); over(was); asked = asked.filter((each) => each !== was); }
      }
      return gone;
    }
    /** The time of day a reminder is up, in minutes after midnight on this phone. */
    const clockOf = (t) => { const d = new Date(t.end); return d.getHours() * 60 + d.getMinutes(); };
    /** The timers a request means: by name, by length, by the time of day, or all of them. */
    function meant({ name, length, order, clock: times, reminder, timer }, among = timers) {
      // timer: "the timer" was said, and that is none of the reminders while a timer is there; reminder: the other way round
      const own = among.filter((t) => !t.at && !t.remind);
      if (times) return among.filter((t) => t.at && times.includes(clockOf(t)));
      if (order) return (reminder ? among.filter((t) => t.at || t.remind) : own.length ? own : among).slice(order - 1, order);
      if (length) return (timer && own.length ? own : among).filter((t) => t.seconds === length);
      const plain = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), wanted = plain(name ?? '');
      if (!wanted) return timer && own.length ? own : among;
      const exact = among.filter((t) => plain(t.label) === wanted);
      if (exact.length) return exact;
      // "the potato timer" and "Potatoes": the whole name only, so "potato salad" is neither
      const one = (s) => plain(s).replace(/(?<=(?:tat|mat)o)es$/, ''), same = among.filter((t) => t.label && one(t.label) === one(name));
      if (same.length) return same;
      // "egg" and "eggs", "pasta" and "the pasta water", "Jade's timer" and "toner for Jade": whole words, so that
      // "steak" is not "tea". Chinese has no spaces between words, so there one inside the other counts.
      const words = (s) => ` ${plain(s.replace(/['’]s(?![\p{L}\p{N}])/gu, '')).split(' ').map((w) => w.replace(/(?<=..)s$/, '')).join(' ')} `;
      const inside = (a, b) => (/\p{Script=Han}/u.test(a + b) ? plain(a).includes(plain(b)) : words(a).includes(words(b)));
      const called = (t) => t.label && (inside(t.label, name) || (!/\p{Script=Han}/u.test(t.label + name) && inside(name, t.label))), near = among.filter(called);
      // one started from a step is called "Making dinner, step 2": "the bread timer" is the one whose step speaks of bread, when none has that name
      return near.length || timers.some(called) ? near : among.filter((t) => t.detail && inside(t.detail, name));
    }

    /** A name as it is compared: without 's, the, 要 and a plural. */
    const nameWords = (s) => String(s).toLowerCase().replace(/['’]s(?![\p{L}\p{N}])/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/^(?:the|my) /, '').replace(/^[后後]?(?:要|去|该|該)?(?=\p{Script=Han}{2})/u, '').split(' ').map((w) => w.replace(/(?<=(?:tat|mat)o)es$/, '').replace(/(?<=..)s$/, '')).join(' ');
    /** May this one be stopped by these words? The whole name, give or take a plural; or its beginning, when it is
     *  the only timer: "potato" of "potato salad". Two words or more of its beginning say enough by themselves
     *  ("the blood pressure one" of "blood pressure recheck"). Anything else is asked about first. */
    function surely(t, name) {
      const its = nameWords(t.label), said = nameWords(name);
      // "Jade's timer" says whose it is, wherever the name stands in "Toner for Jade"
      if (/['’]s(?![\p{L}\p{N}])/u.test(name) && ` ${its} `.includes(` ${said} `)) return true;
      // a number that the thing says ("my alarm for 930" of "catch bus 930") is that one's
      return /^\d+$/.test(said) ? its.split(' ').includes(said) : its === said || ((timers.length === 1 || said.includes(' ')) && its.startsWith(/\p{Script=Han}/u.test(said) ? said : `${said} `));
    }
    /** "Cancel the potato timer", said twice: that one was stopped just now, and "potato salad" is not it. */
    const goneNow = (name, found) => Boolean(name) && lastDone()?.did === 'stop' && Boolean(done.label) && nameWords(done.label) === nameWords(name) && !found.some((t) => nameWords(t.label) === nameWords(name));
    /** Found by a part of its name only, and not surely the one that is meant. */
    const unsure = (tool, found) => tool.do === 'stop' && Boolean(tool.name) && found.some((t) => !surely(t, tool.name));

    /** What the list asks: "Which one should stop?" */
    const asks = () => fill(w()[view.pick === 'add' && view.seconds < 0 ? 'less' : view.pick], { t: clock(Math.abs(view.seconds ?? 0)) });
    /** "Back: Pasta", for a moment after "undo". */
    const said = () => (view.said && now() < view.until ? view.said : '');

    const inBlocks = (lines) => { blocks = { art: lines.join('\n'), plain: api.words() }; return lines; };

    const api = {
      take(tool) {
        lang = tool.lang ?? lang;
        const t = w(), rang = rangOut && now() - rangOut.at < RANG_MS ? rangOut : null, late = rang?.t ?? null;
        rangOut = null;
        // "stop" while one rings means that one, and no other
        const reminder = (x) => x.at || x.remind;
        if (tool.do === 'stop' && !tool.all && !tool.name && !tool.length && !tool.order && !tool.clock && !tool.instead) {
          const up = tool.reminder && ringing() && !reminder(ringing()) ? null : ringing();
          const it = up ?? (late && (!tool.reminder || reminder(late)) ? late : null);
          if (it) { over(it); silenced = null; return tell(fill(t.timerOff, { n: lasts(it) })); }      // stopped: nothing brings it back
        }
        // too much was taken off and it rang at once: "undo" brings the time back
        if (tool.do === 'undo' && rang?.was?.was.has(late.id) && (rang.was.did === 'set' || (rang.was.did === 'add' && rang.was.how < 0))) done = rang.was;
        const gone = misheard(tool.instead);                               // misheard: just those, not another one like it
        if (tool.do === 'stop' && tool.instead) {                          // the page shows the reply, "Please say it again", and under it what is really gone
          const some = gone.length > 1, reminders = gone.some(reminder);
          if (gone.length) tool.gone = fill(some ? (reminders ? t.goneAll : t.goneTimers) : reminders ? t.goneReminder : t.goneTimer, { n: gone.length });
          return false;
        }
        // tool.refused: for the chat on the computer (panel/chat.js), which must not say done what was not
        const no = (text) => tell((tool.refused = text));
        if (tool.do === 'tooLong') return no(t.tooLong);
        if (tool.do === 'start') {
          const wanted = tool.timers ?? [tool];
          asked = [];
          // put right ("no, at six"), not misheard: "undo" brings back what stood before
          const replaced = tool.corrected ? gone : [];
          if (timers.length + wanted.length > MOST) return no(fill(t.tooMany, { n: MOST }));
          const made = asked = wanted.map(({ seconds, label, at, clock, remind }) => start(seconds, label, '', meantAt(at, seconds, clock), remind));
          changes('start', made);
          for (const it of done.was.values()) it.as = null;
          for (const old of replaced) done.was.set(old.id, { t: old, as: { ...old } });
          view = { at: made[0].id, one: timers.length === 1 || Boolean(made[0].at), first: Boolean(made[0].at) && !once.said };
          if (made[0].at) once.now();
          return open();
        }
        // The words that stop, lengthen or restart a timer are said over the one that rings, and holding to say
        // them has already taken it off the display: they are for that one, not for another that runs.
        const hushed = silenced && now() - silenced.when < 60000 && !tool.all && ['stop', 'add', 'restart'].includes(tool.do) ? silenced.t : null;
        silenced = null;
        if (hushed && (!tool.reminder || reminder(hushed)) && meant(tool, [hushed]).length) {
          if (tool.do === 'stop') { over(hushed); return tell(fill(t.timerOff, { n: lasts(hushed) })); }
          if (tool.do === 'add') hushed.end = now();
          hushed.rang = 0;
          if (!timers.includes(hushed)) timers.push(hushed);
          return act(tool.do, hushed, tool.seconds);
        }
        if (tool.do === 'undo') return undo(Number(tool.saved) || 0);
        if (tool.do === 'other') return other();
        // "stop" said over the one that rang, which holding to talk has taken off the display: not for another that runs
        if (late && tool.do === 'stop' && !tool.all && (!tool.reminder || reminder(late)) && meant(tool, [late]).length) { over(late); return tell(fill(t.timerOff, { n: lasts(late) })); }
        if (late && ['add', 'restart', 'set'].includes(tool.do)) {         // "two more minutes" to the one that has just rung
          const there = timers.includes(late);
          if (!there) timers.push(late);
          if (!(tool.timer && !tool.order) && !meant(tool).includes(late)) { if (!there) remove(late); }
          else { late.rang = 0; if (tool.do === 'add') late.end = now(); if (!tool.all && !tool.name && !tool.length && !tool.order) return act(tool.do, late, tool.seconds); }
        }
        if (!timers.length) return no(tool.stays ?? none());
        // "the timer", and there are only reminders: they stay as they are. One for a time of day without a name may have been set
        // as a timer ("set a timer for five o'clock"), and only looking at one changes nothing
        if (tool.timer && tool.do !== 'show' && timers.every((x) => x.remind || (x.at && x.label))) return no(tool.do === 'resume' && timers.some((x) => x.pausedAt) ? t.itWaits : timers.length > 1 ? t.theyStay : t.itStays);
        // a reminder of today moved to another time of day (features/reminders.mjs): that one, told by its name and length
        if (tool.do === 'move') {
          const it = timers.find((each) => (each.at || each.remind) && each.label === tool.label && each.seconds === tool.of);
          if (!it) return no(fill(t.noSuch, { n: `"${tool.label || t.reminder}"` }));
          changes('move', [it]);                                            // "undo" brings the time back
          ranOut.delete(it.id);
          Object.assign(it, { at: true, from: now(), end: meantAt(tool.at, tool.seconds, tool.clock), seconds: tool.seconds, pausedAt: 0, rang: 0 });
          return show(it);
        }
        // a name, a length or a row said to "Which one should stop?" (talk/timer.mjs): as a tap on that line; all: those it asks about
        if (tool.do === 'chosen') {
          const among = view.among ? timers.filter((each) => view.among.includes(each.id)) : timers;
          if (view.pick && tool.all) {
            const { pick, seconds } = view;
            changes(pick, among, seconds);
            if (pick !== 'stop') { for (const each of among) DO[pick]?.(each, seconds); return showAll(); }
            timers = timers.filter((each) => !among.includes(each));
            return timers.length && !timers.every(reminder) ? showAll() : tell(timers.length ? t.allOffKept : t.allOff);
          }
          // the row as it stands there; with a reminder between them, "the second one" does not say which, and the list asks on
          const row = (some) => some.at(tool.order < 0 ? tool.order : tool.order - 1), rows = sorted();
          const its = !view.pick ? [] : tool.order ? rows.filter((x) => x === row(rows) && x === row(rows.filter((each) => among.includes(each)))) : meant(tool, among);
          if (its.length !== 1) return view.pick ? open() : showAll();
          const { pick, seconds } = view;
          view = { at: its[0].id, one: true };
          return act(pick, its[0], seconds);
        }
        if (tool.all && tool.reminders) {                                  // "remove all reminders": those of today, no plain timer
          const theirs = timers.filter((x) => x.at || x.remind);
          if (!theirs.length) return no(t.noReminders);
          changes('stop', theirs);
          timers = timers.filter((x) => !theirs.includes(x));
          return tell(t.remindersOff);
        }
        if (tool.all) {
          // "all timers" leaves the reminders, unless both were asked for or one of them is ringing
          const kept = tool.do === 'stop' && tool.only ? timers.filter((x) => (x.at || x.remind) && !x.rang) : [];
          if (tool.do !== 'show') changes(tool.do, timers.filter((x) => !kept.includes(x)), tool.seconds);
          if (tool.do === 'stop') {                                        // both kinds are named: what stopped, and what is still there
            const off = timers.filter((x) => !kept.includes(x)), theirs = (x) => x.at || x.remind;
            timers = kept;
            if (kept.length) return tell(off.length ? `${t.allOff}\n${t.allOffKept}` : t.theyStay);
            return tell([!off.every(theirs) && t.allOff, off.some(theirs) && (tool.stays ? t.todaysOff : t.remindersOff), tool.stays].filter(Boolean).join('\n'));
          }
          for (const each of timers) DO[tool.do]?.(each, tool.seconds);
          return showAll();
        }
        // it: the one that is looked at, or was just started or changed
        const same = tool.it && (view.one ? at() : lastDone()?.was.size === 1 && timers.find((each) => done.was.has(each.id)));
        // reminder: said to a reminder ("cancel that reminder"): a kitchen timer is never meant
        let found = tool.reminder && !tool.order ? timers.filter(reminder) : same && !(tool.timer && reminder(same)) ? [same] : meant(tool);
        if (goneNow(tool.name, found)) found = [];
        if (!found.length) {
          if (tool.reminder && !timers.some(reminder)) return no(t.noReminders);
          const head = fill(t.noSuch, { n: `"${fill(t.named, { t: tool.length ? clock(tool.length) : tool.name ?? (tool.clock ? tool.clock.map((c) => timeText(new Date(2000, 0, 1, 0, c), { lang })).join(' / ') : `#${tool.order}`) })}"` });
          tool.refused = head.split(/[.。]/)[0];
          return showAll({ head });
        }
        if (unsure(tool, found)) { tool.refused = fill(t.stop, {}).split(/[?？]/)[0]; return showAll({ pick: 'stop', among: found }); }
        if (found.length === 1) return act(tool.do, found[0], tool.do === 'name' ? tool.label : tool.seconds);
        return showAll(tool.do === 'show' ? { among: found } : { pick: tool.do, seconds: tool.seconds, among: found });
      },
      /** The reminders of today go with the saved ones, on their tap (reminders.js). "undo" brings them back. */
      dropReminders() {
        const theirs = timers.filter((x) => x.at || x.remind);
        if (theirs.length) { changes('stop', theirs); timers = timers.filter((x) => !theirs.includes(x)); }
      },
      engaged: () => Boolean(view.pick),
      about: () => (timers.some((t) => !t.held) ? { kind: 'timer', timers: sorted().filter((t) => !t.held).map((t) => ({ seconds: t.seconds, label: t.label, left: Math.round(left(t)), paused: Boolean(t.pausedAt), ...(t.at ? { at: true, clock: clockOf(t) } : {}), ...(t.remind ? { remind: true } : {}) })), ...(view.pick ? { choosing: true } : {}) } : null),
      // asked before away(): what is said while one rings is about that one
      didLast: () => (ringing() ? { kind: 'timer', did: 'rang', label: ringing().held ? '' : ringing().label, at: now() } : lastDone() ? { kind: 'timer', did: done.did, label: [...done.was.values()].some((it) => it.t.held) ? '' : done.label, at: done.at, ...(done.did === 'add' ? { how: done.how } : {}), ...([...done.was.values()].some((it) => it.t.at) ? { clock: true } : {}) } : null),
      empty: () => !timers.length,
      /** The clock was set back (by is below zero): a length of time keeps what it had left. A time of day stays the time of day. */
      stepped(by) { for (const t of timers) { t.from += by; if (t.rang) t.rang += by; if (!t.at || t.pausedAt) t.end += by; if (t.pausedAt) t.pausedAt += by; } if (silenced) silenced.when += by; },
      ringing: () => Boolean(ringing()),
      /** Up, and not on the display yet: a line for a tool that keeps the display clear. A time of day is said as that. */
      due: () => sorted().filter((t) => !t.pausedAt && !t.rang && left(t) <= 0).map((t) => ({ id: `timer ${t.id} ${t.end}`, text: t.at ? `${timeText(t.end, { lang })} ${nameOf(t)}` : fill(w().isUp, { n: nameOf(t) }) })),
      /** For another tool: a timer that starts behind it; detail is said when it is up. Answers its number,
       *  0 when there are too many. */
      start(seconds, label, language, detail, at = 0, hour = 0) { lang = language ?? lang; return timers.length < MOST ? start(seconds, label, detail, at && onThisClock(at, hour)).id : 0; },
      /** For the result card: the timers of a misheard sentence go; and these are the ones of the last request now. */
      misheard, requested(ids) { asked = timers.filter((t) => ids.includes(t.id)); },
      /** For the copy that the next page takes back (carried.js). One that rings and was not stopped is still in it. */
      carries: () => timers.filter((t) => !t.held).map(({ id, label, detail, remind, seconds, from, at, end, pausedAt }) => ({ id, label, detail, remind, seconds, from, at, end, pausedAt, lang })),
      /** From where the numbers go on: no page of this phone gives one that the page before it gave (carried.js). */
      numbers(from) { nextId = Math.max(nextId, from); },
      /** They are back, and run on. Answers those that were up meanwhile, with their names: they are said, and do not ring. */
      carried(back) {
        const up = [], spoke = back.find((t) => Object.hasOwn(WORDS, t?.lang ?? ''))?.lang;
        if (spoke && !timers.length) lang = spoke;                            // they go on in the language they were set in
        for (const t of back) {
          if (![t?.id, t?.seconds, t?.from, t?.end].every(Number.isFinite)) continue;
          const id = timers.some((each) => each.id === t.id) ? nextId : t.id;
          nextId = Math.max(nextId, id + 1);
          const { lang: _, ...as } = t, it = { ...as, id, label: String(t.label ?? ''), detail: String(t.detail ?? ''), pausedAt: Number(t.pausedAt) || 0, rang: 0 };
          if (!it.pausedAt && left(it) <= 0) { ranOut.add(id); up.push({ ...it, name: lasts(it) }); } else timers.push(it);
        }
        return up.sort((a, b) => a.end - b.end);
      },
      /** No timer at all, running or paused. */
      idle: () => !timers.length,
      /** For the result card: stop, pause, resume, restart or add without opening. Answers { names, undo }, or null when it
       *  is not clear which timer is meant. undo() puts these back as they were. */
      quietly(tool) {
        if (tool.timer && timers.every((x) => x.at || x.remind)) return null;
        const found = tool.all ? timers.filter((x) => tool.do !== 'stop' || !tool.only || !(x.at || x.remind)) : tool.reminder && !tool.order ? timers.filter((x) => x.at || x.remind) : timers.length ? meant(tool) : [];
        if (!QUIET[tool.do] || !found.length || (found.length > 1 && !tool.all) || (!tool.all && unsure(tool, found))) return null;
        const was = found.map((t) => [t, { ...t }]), names = found.map(lasts);
        for (const t of found) QUIET[tool.do](t, tool.seconds);
        return { names, undo() { for (const [t, before] of was) if (tool.do === 'stop') { if (!timers.includes(t)) timers.push(t); } else Object.assign(t, { from: before.from, end: before.end, pausedAt: before.pausedAt, at: before.at }); } };
      },
      /** A timer another tool has started is not wanted after all. */
      drop(id) { const t = timers.find((each) => each.id === id); if (t) over(t); },
      /** The seconds left of a timer another tool has started, or null when it is over or gone. */
      leftOf(id) { const t = timers.find((each) => each.id === id && !each.rang); return t ? shown(t) : null; },
      /** Did that timer run out? One that was stopped did not. */
      ranOut: (id) => ranOut.has(id),

      screen() {
        const t = w(), up = ringing(), paint = canPaint();
        if (up) {
          const { name, lines, more } = upSaid(up), ago = Math.floor((now() - up.end) / 1000), rest = [...lines, more].filter(Boolean), off = ago < BLINKS && ago % 2 === 1;
          const mark = off ? '\u3000'.repeat(5) : '█'.repeat(5), words = inBlocks(page([`${mark}  ${t.timeUp}  ${mark}`, '', ...wrap(name, LINE_WIDTH, 2), ...rest.map((l) => cut(l))], [t.ringKeys]));
          if (!paint) return words;
          return ringScene({ title: up.at ? t.reminder : t.timer, clock: timeText(now(), { lang }), share: 1, icon: 'bell', blank: off, name: t.timeUp, lines: [{ text: name, lit: true, most: rest.length > 1 ? 1 : 2 }, ...rest], keys: t.ringKeys, words, page: 'up' });
        }
        if (view.gone) return page([cut(fill(t.removed, { n: view.gone })), ''], [t.removedKeys]);
        moot();
        if (!view.one && timers.length === 1 && !view.pick && !view.head) view = { at: timers[0].id, one: true };   // one is left: no list of one
        if (view.one) {
          const it = at(), many = timers.length > 1, name = nameOf(it);
          if (it.at && !it.pausedAt) {
            const when = [until(it), ...(view.first ? [t.whileOpen] : [])], time = timeText(it.end, { lang });
            const keys = waiting() ? back(t.backKeys.split('   ').slice(0, 2).join('   ')) : `${voice?.() ? `${t.talk}   ` : ''}${many ? t.atMany : t.atOne}`;
            const words = [cut(said() || name), '', time, ...when, keys];
            return paint ? clockScene({ title: said() || t.reminder, clock: timeText(now(), { lang }), time, lines: [{ text: name, lit: true }, ...when], foot: [keys], words }) : words;
          }
          const keys = waiting() ? back(many ? t.backMany : it.pausedAt ? t.backPaused : t.backKeys) : many ? (it.pausedAt ? t.manyPaused : t.manyKeys) : lastMinute(it.pausedAt ? t.pausedKeys : t.timerKeys, left(it) <= 60);
          const time = face(it), end = it.pausedAt ? t.paused : fill(t.upAt, { t: timeText(it.end, { lang }) });
          const head = `${cut(said() || (it.label ? big(it.label) : it.at ? t.reminder : t.timer), LINE_WIDTH - 12)}${it.pausedAt ? `  (${t.paused})` : ''}`;
          const words = minutes(it) ? [head, '', time, keys] : inBlocks([head, '', ...bigDigits(time), keys]);               // digits made of text, for glasses that take no picture
          return paint ? timerScene({ title: said() || (it.at ? t.reminder : t.timer), clock: timeText(now(), { lang }), time, share: Math.min(1, shown(it) / it.seconds), name: lasts(it), up: end, dim: Boolean(it.pausedAt), foot: [keys], words }) : words;
        }
        const all = sorted(), here = Math.max(0, all.indexOf(at())), from = Math.max(0, Math.min(here - 2, all.length - ROWS));
        const head = view.head ?? (view.pick ? asks() : fill(t.timers, { n: all.length })), keys = view.pick ? t.pickKeys : waiting() ? t.stepsKeys : t.listKeys;
        const lead = (each) => (each.at && !each.pausedAt ? timeText(each.end, { lang }) : face(each)), hidden = all.length - ROWS;
        /** A long name is shortened, never that it is paused. */
        const called = (each, name, room) => { const end = each.pausedAt ? `  (${t.paused})` : ''; return end ? `${cutDots(name(each), room - pixelsOf(end))}${end}` : name(each); };
        const line = (each, i) => { const start = `${from + i === here ? '>' : '  '} ${lead(each)}   `; return cut(`${start}${called(each, nameOf, LINE_PIXELS - pixelsOf(start))}`); };
        // "and 2 more" stands on the side where they are: above, at the end of the list
        const more = hidden > 0 ? [`     ${fill(t.andMore, { n: hidden })}`] : [], above = from > 0 && from === hidden;
        const words = page([cut(head), ...(above ? more : []), ...all.slice(from, from + ROWS).map(line), ...(above ? [] : more)], [keys]);
        if (!paint || /\n/.test(head)) return words;
        const row = (each) => ({ lead: lead(each), text: called(each, lasts, L.right - L.sign) });
        return listScene({ title: head, count: `${here + 1}/${all.length}`, before: all.slice(0, here).map(row), chosen: row(all[here]), after: all.slice(here + 1).map(row), more: (n) => fill(t.andMore, { n }), keys, words });
      },
      /** The large digits are a picture: this is what they say. */
      words() {
        const t = w(), up = ringing();
        if (up) { const { name, lines, more } = upSaid(up); return [`${t.timeUp}: ${name}`, ...lines, more].filter(Boolean).join('\n'); }
        if (view.gone) return fill(t.removed, { n: view.gone });
        if (view.one && at().at && !at().pausedAt) return `${nameOf(at())}: ${timeText(at().end, { lang })}, ${until(at())}${view.first ? `. ${t.whileOpen}` : ''}`;
        if (view.one) return `${nameOf(at())}: ${face(at())}${at().pausedAt ? `, ${t.paused}` : ''}`;
        return [view.head ?? (view.pick ? asks() : ''), ...sorted().map((each) => `${nameOf(each)}: ${face(each)}`)].filter(Boolean).join('\n');
      },
      tap() {
        before = { timers: timers.map((t) => ({ ...t, rang: 0 })), view: { ...view }, done };
        const up = ringing();
        if (up) {
          over(up);
          const next = due();
          if (next) { ring(next); return undefined; }
          if (!view.back || !timers.length) return leave();
          view = view.back;                                                // the timers were on the display when it went off
          return undefined;
        }
        if (view.gone) { view = { at: 0 }; undo(); return undefined; }
        moot();
        const it = at();
        if (view.pick) { const { pick, seconds } = view; view = { at: it.id, one: true }; return act(pick, it, seconds); }
        if (!view.one) { view = { at: it.id, one: true }; return undefined; }
        // looked at from the steps, a tap goes back to them, as it does from an answer: it must not stop the timer
        if (waiting()) return leave();
        if (it.at && !it.pausedAt) return PASS;                            // three o'clock cannot wait: the tap talks
        toggle(it);
        return undefined;
      },
      /** They run on as if nothing was touched; one that rang rings again at the next tick. */
      untap() { ({ timers, view, done } = before); },
      /** A minute more, also on a timer that has just run out; in the list, one up. */
      up() {
        const up = ringing();
        if (up) { changes('add', [up], 60); up.end = now() + 60000; up.rang = 0; view = { at: up.id, one: true }; const next = due(); if (next) ring(next); return; }
        if (view.gone) return;
        if (view.one) { changes('add', [at()], 60); at().end += 60000; return; }
        const all = sorted(); view.at = all[Math.max(0, all.indexOf(at()) - 1)].id;
      },
      /** A minute less, as long as more than one is left; to the list where there are several; in the list, one down. */
      down() {
        if (ringing() || view.gone) return;
        const all = sorted();
        if (view.one) { if (all.length > 1) view = { at: at().id, one: false }; else if (at().at && !at().pausedAt) return; else if (waiting()) toggle(at()); else if (left(at()) > 60) { changes('add', [at()], -60); at().end -= 60000; } } else view.at = all[Math.min(all.length - 1, all.indexOf(at()) + 1)].id;
      },
      close() {
        const up = ringing();
        if (up) { over(up); return undefined; }
        const it = view.one && !view.gone && !waiting() ? at() : null;
        if (!it?.pausedAt) return undefined;
        changes('stop', [it]); remove(it);
        view = { gone: lasts(it), until: now() + GONE_MS };          // the taking back that "undo" does, a tap away
        return STAY;
      },
      /** A question or a hold took the display. Who has seen it ring knows; one that stood there for a moment only rings again when the display is free. */
      away() { const up = ringing(); if (up) { const was = done; if (now() - up.rang < SEEN_MS) up.rang = 0; else over(up); rangOut = { t: up, at: now(), was }; silenced = { t: up, when: now() }; } },
      holds: () => (ringing() ? `${ringing().id} ${ringing().rang}` : ''),
      keeps() {
        if (!timers.length) return '';
        const each = sorted().map((t) => `${clock(Math.max(0, left(t)))}${t.label ? ` (${t.label})` : ''}`).join(', ');
        return `${timers.length === 1 ? (timers[0].at ? w().reminder : w().timer) : `${fill(w().timers, { n: timers.length })}:`} ${each}`;
      },
      forget() { timers = []; asked = []; done = rangOut = silenced = null; ranOut.clear(); },
      /** Work IQ went off: they run on and ring, and nothing about them goes with a question from now on. */
      older: () => ({ timers: timers.filter((t) => t.held && !t.at && !t.remind).length, reminders: timers.filter((t) => t.held && (t.at || t.remind)).length }),
      shelve() { for (const t of timers) { t.held = true; t.rang = 0; } asked = []; done = silenced = null; },
      swipes: () => timers.some((t) => !t.rang),
      /** Those that run, for the strip of the day (day.js): when each is up. A reminder is something that begins, a timer is not. */
      ends() { const all = sorted().filter((t) => !t.rang); return all.filter((t) => !t.pausedAt).map((t) => ({ kind: t.at || t.remind ? 'reminder' : 'timer', title: t.label, start: t.end, ...(all.length === 1 ? { line: this.note() } : {}) })); },
      fromHome() { view = { at: sorted()[0].id, one: timers.length === 1 }; },
      note() {
        const t = w(), all = sorted().filter((each) => !each.rang), next = all.find((each) => !each.pausedAt) ?? all[0];
        if (!next) return '';
        // the time it is up, not what is left: this line is not drawn again as time goes by. The name gives way, not the fact
        const values = { n: cut(lasts(next), 22), k: all.length, t: next.pausedAt ? clock(left(next)) : timeText(next.end, { lang }) };
        return cut(fill(next.pausedAt ? t.pausedAt : all.length > 1 ? t.untilMany : t.until, values), LINE_WIDTH + 4);
      },
      tick() {
        for (const t of timers) if (!t.pausedAt && left(t) <= 0) ranOut.add(t.id);
        const lost = !isOpen() && ringing();                                 // another screen came over it without asking: it is up again, and keeps no other one silent
        if (lost) lost.rang = 0;
        const next = ringing() ? null : due(), back = isOpen() ? view : null;
        if (next) takeOver(() => { ring(next); view = { ...view, gone: undefined, until: 0, back }; });   // the words "Removed" are over: they would close what rings
        else if (view.gone && isOpen() && now() >= view.until) leave();
      },
    };
    return api;
  },
};
