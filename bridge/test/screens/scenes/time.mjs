// Every screen of the timer, the focus session, the breathing exercise, the clock and the reminders: the real tools,
// driven to each state by a clock that the scene sets. "-words" is the same screen where no picture can be painted.
import { makeScreen } from '../capture.mjs';
import { homePicture } from '../../../glasses/voice.js';
import { newCard, cardScreen } from '../../../glasses/card.js';
import { timeText } from '../../../glasses/text.js';
import appTool from '../../../glasses/app.js';

const T0 = new Date(2026, 11, 23, 15, 7, 0).getTime();
const MIN = 60000, SEC = 1000;

const NAMES = {
  en: { pasta: 'pasta', egg: 'eggs', tea: 'green tea', long: "grandmother's slow beef stew in the oven", more: ['rice', 'bread dough', 'washing machine', 'parking meter', 'the dog walk'] },
  zh: { pasta: '意面', egg: '煮蛋', tea: '绿茶', long: '外婆的小火慢炖红烧牛肉记得中途翻一翻再加一点热水别让它糊锅底了啊', more: ['米饭', '面团', '洗衣机', '停车时间', '遛狗'] },
};

/** A page with its own clock. go(ms): time passes, and the tools are told. */
function screen(lang, more = {}) {
  const clock = { t: T0 };
  const s = makeScreen({ lang, now: () => clock.t, ...more });
  s.go = (ms) => { clock.t += ms; s.tools.tick(); };
  s.wait = (ms) => { clock.t += ms; };
  s.now = () => clock.t;
  s.words = () => ({ text: s.frame().text, full: true });
  const timer = (what, extra = {}) => s.tools.take({ kind: 'timer', do: what, lang, ...extra });
  s.timer = timer;
  s.start = (seconds, label = '', extra = {}) => timer('start', { seconds, label, ...extra });
  s.startMany = (list) => timer('start', { timers: list.map(([seconds, label = '']) => ({ seconds, label })) });
  return s;
}
const eight = (n) => [[300, n.pasta], [600, n.egg], [180, n.tea], [5400, n.long], [1200, n.more[0]], [2700, n.more[1]], [3600, n.more[2]], [900]];

export default async function ({ add }) {
  for (const lang of ['en', 'zh']) {
    const n = NAMES[lang];
    const put = (id, s, note = '') => add(id, lang, s.frame(), note);
    const both = (id, s, note = '') => { add(id, lang, s.frame(), note); add(`${id}-words`, lang, s.words(), `${note} (no pictures)`); };
    const home = (id, s, note = '') => { s.tools.away(); add(id, lang, { picture: homePicture({ lang, time: timeText(s.now(), { lang }), notes: s.tools.notes, words: '' }) }, note); };
    let s;

    // ---- one timer -------------------------------------------------------------------------
    s = screen(lang); s.start(300); both('timer-new', s, 'no name');
    s.go(95 * SEC); put('timer-running', s);
    s.tools.down(); put('timer-less', s, 'swipe down: a minute less');
    s = screen(lang); s.start(480, n.pasta); s.go(100 * SEC); put('timer-named', s);
    s.tools.tap(); both('timer-paused', s);
    home('home-timer-paused', s);
    s = screen(lang); s.start(5400, n.long); s.go(10 * SEC); both('timer-long-name', s, 'over an hour, long name');
    s.tools.tap(); put('timer-long-name-paused', s);
    home('home-timer-long-paused', s);
    s = screen(lang); s.start(86400, n.long); put('timer-24h', s, 'the longest');
    s = screen(lang); s.start(300, n.egg); s.go(291 * SEC); put('timer-last-seconds', s);
    s = screen(lang); s.start(90); put('timer-seconds-length', s, 'a length with seconds');
    s = screen(lang); s.start(600, n.pasta); home('home-timer', s);
    s = screen(lang); s.start(600, n.long); home('home-timer-long', s);

    // ---- a timer that is up ----------------------------------------------------------------
    s = screen(lang); s.start(60); s.go(60 * SEC); both('timer-ringing', s);
    s.go(1 * SEC); both('timer-ringing-blink', s, 'the dark half');
    s.go(75 * SEC); put('timer-ringing-ago', s, '1:15 ago');
    s = screen(lang); s.start(60, n.long); s.go(60 * SEC); both('timer-ringing-long', s);
    s.go(92 * SEC); put('timer-ringing-long-ago', s);
    s = screen(lang); s.startMany([[60, n.pasta], [60, n.egg]]); s.go(60 * SEC); put('timer-ringing-one-more', s);
    s = screen(lang); s.startMany([[60, n.long], [60, n.egg], [60, n.tea], [60]]); s.go(60 * SEC); both('timer-ringing-3-more', s);
    s.go(40 * SEC); put('timer-ringing-3-more-ago', s);
    // a step's timer: its step is said when it is up
    for (const [id, title, text] of [
      ['timer-ringing-step', lang === 'en' ? 'Boiled eggs' : '煮鸡蛋', lang === 'en' ? 'Boil the eggs for eight minutes.' : '鸡蛋煮八分钟。'],
      ['timer-ringing-step-long', lang === 'en' ? 'Sunday roast with all the trimmings' : '周末全家人的丰盛烤肉大餐和配菜做法', lang === 'en' ? 'Roast the potatoes in the hot fat for forty minutes, turning them twice so that every side gets crisp and golden, then salt them well and keep them warm.' : '土豆放进热油里烤四十分钟，中途翻两次，让每一面都金黄酥脆，然后多撒一点盐，盖好保温，等肉切好以后一起端上桌。'],
    ]) {
      s = screen(lang);
      s.tools.take({ kind: 'steps', do: 'start', lang, title, need: [], steps: [{ text, seconds: 480 }] });
      s.tools.down(); s.tools.tap(); s.tools.away();
      s.go(480 * SEC); both(id, s);
    }

    // ---- several ---------------------------------------------------------------------------
    s = screen(lang); s.startMany([[300, n.pasta], [600, n.egg]]); both('timers-list-2', s);
    s.tools.tap(); put('timers-one-of-many', s, 'one of two, by itself');
    s.tools.tap(); put('timers-one-of-many-paused', s);
    s.tools.down(); put('timers-list-2-paused', s);
    s = screen(lang); s.startMany([[300, n.pasta], [600, n.egg], [900, n.tea]]); s.tools.down(); put('timers-list-3-middle', s);
    home('home-timers-many', s);
    s = screen(lang); s.startMany(eight(n)); s.go(7 * SEC); both('timers-list-8-first', s);
    for (let i = 0; i < 4; i++) s.tools.down(); both('timers-list-8-middle', s);
    for (let i = 0; i < 4; i++) s.tools.down(); put('timers-list-8-last', s, 'the longest, with the long name');
    s.tools.tap(); put('timers-8-long-one', s, 'opened from the list');
    s.timer('pause', { all: true }); both('timers-list-8-all-paused', s);
    home('home-timers-all-paused', s);
    s = screen(lang); s.startMany(eight(n)); home('home-timers-8', s);

    // ---- what is asked of them -------------------------------------------------------------
    const two = () => { const x = screen(lang); x.startMany([[300, n.pasta], [600, n.egg]]); return x; };
    for (const [id, what, extra] of [['stop', 'stop'], ['pause', 'pause'], ['resume', 'resume'], ['restart', 'restart'], ['add', 'add', { seconds: 120 }], ['less', 'add', { seconds: -120 }]]) {
      s = two(); s.timer(what, extra); put(`timers-which-${id}`, s);
    }
    s = two(); s.timer('set', { seconds: 900 }); put('timers-which-set', s);
    s = two(); s.timer('stop', { name: 'zzz' }); both('timers-no-such', s);
    s = two(); s.timer('stop', { name: n.long }); put('timers-no-such-long', s);
    s = two(); s.timer('stop', { length: 420 }); put('timers-no-such-length', s);

    // ---- only words ------------------------------------------------------------------------
    s = screen(lang); s.timer('stop'); put('timer-none', s);
    s = screen(lang); s.timer('tooLong'); put('timer-too-long', s);
    s = screen(lang); s.startMany(eight(n)); s.start(60); put('timer-too-many', s);
    s = two(); s.timer('stop', { name: n.pasta }); put('timer-stopped', s);
    s = screen(lang); s.start(5400, n.long); s.timer('stop'); put('timer-stopped-long', s);
    s = two(); s.timer('stop', { all: true }); put('timer-all-stopped', s);
    s = screen(lang); s.timer('undo'); put('timer-nothing-to-undo', s);
    s = screen(lang); s.start(300); s.timer('undo'); put('timer-as-it-was', s);
    s = two(); s.timer('stop', { all: true }); s.timer('undo'); put('timers-list-back-as-it-was', s);
    s = screen(lang); s.start(300, n.pasta); s.timer('add', { seconds: 60 }); s.timer('undo'); put('timer-back-said', s, '"Back: ..." for four seconds');
    s = screen(lang); s.start(300, n.long); s.timer('add', { seconds: 60 }); s.timer('undo'); put('timer-back-said-long', s);
    s = screen(lang); s.startMany(eight(n)); s.timer('stop', { name: n.pasta }); s.start(60); s.timer('undo', {}); put('timer-after-undo', s, 'undo of a start');

    // ---- under another screen --------------------------------------------------------------
    const under = (tool) => { const x = screen(lang); x.tools.take(tool); x.tools.away(); return x; };
    const steps = { kind: 'steps', do: 'start', lang, title: lang === 'en' ? 'Changing a tyre' : '换轮胎', need: [], steps: [{ text: lang === 'en' ? 'Loosen the nuts.' : '拧松螺母。' }] };
    const list = { kind: 'list', do: 'start', lang, title: lang === 'en' ? 'Shopping' : '购物', items: lang === 'en' ? ['milk', 'bread'] : ['牛奶', '面包'] };
    s = under(steps); s.start(300, n.pasta); put('timer-over-steps', s);
    s.tools.down(); put('timer-over-steps-paused', s);
    s = under(steps); s.startMany([[300, n.pasta], [600, n.egg]]); put('timers-list-over-steps', s);
    s.tools.tap(); put('timers-one-over-steps', s);
    s = under(list); s.start(300, n.pasta); put('timer-over-list', s);

    // ---- a reminder: a timer for a time of day ----------------------------------------------
    // the very first one says when it works; a fresh copy of the tool for each language
    const fresh = (await import(`../../../glasses/timer.js?first-${lang}`)).default;
    try { localStorage.removeItem('reminded'); } catch { /* none */ }
    const at = (x, minutes, label = '') => x.start(minutes * 60, label, { at: x.now() + minutes * MIN });
    const call = lang === 'en' ? 'call home' : '给家里打电话';
    s = screen(lang, { kinds: [fresh] }); at(s, 53, call); both('remind-first', s, 'the first reminder ever on this phone');
    s = screen(lang); at(s, 53); put('remind-running', s, 'no words to it');
    s = screen(lang); at(s, 53, call); both('remind-named', s);
    home('home-remind', s);
    s = screen(lang, { voice: () => true }); at(s, 125, n.long); both('remind-long', s, 'with a microphone');
    home('home-remind-long', s);
    s = screen(lang); at(s, 120, call); put('remind-in-hours', s);
    s = screen(lang); at(s, 1, call); s.go(30 * SEC); put('remind-soon', s);
    s = screen(lang, { voice: () => true }); at(s, 53, call); s.start(300, n.pasta); s.tools.down(); s.tools.down(); put('remind-among-timers-list', s);
    s.tools.tap(); put('remind-one-of-many', s);
    s = under(steps); at(s, 53, call); put('remind-over-steps', s);
    s = screen(lang); at(s, 53, call); s.timer('pause'); put('remind-paused', s);
    s = screen(lang); at(s, 5, call); s.timer('add', { seconds: 60 }); s.timer('undo'); put('remind-back-said', s);
    s = screen(lang); at(s, 1, call); s.go(60 * SEC); both('remind-ringing', s);
    s.go(1 * SEC); put('remind-ringing-blink', s);
    s = screen(lang); at(s, 1); s.go(60 * SEC); put('remind-ringing-unnamed', s);
    s = screen(lang); at(s, 1, n.long); s.start(60, n.egg); s.go(150 * SEC); both('remind-ringing-long', s, 'late, and another is up');

    // the replies about a time of day that no tool takes (features/timers.mjs, SAY): shown as an answer
    const replies = lang === 'en' ? {
      when: ['Remind me', 'When? Say, for example: remind me at three to call home.'],
      far: ['Remind me tomorrow to water the plants', 'That is too far ahead for a reminder here: it is lost when CanUEven closes.\nSay: add water the plants to my to-do list.'],
      passed: ['Remind me at three today', '3:00 PM has already passed today. For tomorrow, say it with “tomorrow”.'],
      wake: ['Wake me at seven', "The glasses make no sound, so they can't wake you. Use an alarm on your phone."],
      alarm: ['Set an alarm', 'The glasses make no sound. For an alarm, use your phone. They can show you something, though: "remind me at three to call home".'],
      'breathe-ended': ['Stop the breathing exercise', 'The breathing exercise has ended.'],
    } : {
      when: ['提醒我', '什么时候？例如：三点提醒我打电话回家。'],
      far: ['明天提醒我浇花', '时间太远了：CanUEven 关闭后提醒就没了。\n可以说：把浇花加到待办清单。'],
      passed: ['今天三点提醒我', '今天的15:00已经过了。如果是明天，请说上“明天”。'],
      wake: ['七点叫醒我', '眼镜没有声音，叫不醒你。请用手机闹钟。'],
      alarm: ['定个闹钟', '眼镜没有声音，闹钟请用手机。眼镜可以显示提醒，例如：三点提醒我打电话回家。'],
      'breathe-ended': ['停止呼吸练习', '呼吸练习已结束。'],
    };
    for (const [id, [q, a]] of Object.entries(replies)) add(`reply-${id}`, lang, { card: cardScreen(newCard(q, { lang, writing: false, parts: [a], turn: 't' })) });

    // ---- a reminder that an app set (glasses/app.js) ----------------------------------------
    for (const [id, name, text] of [
      ['app-reminder', lang === 'en' ? 'Focus Tree' : '专注树', lang === 'en' ? 'Water your tree.' : '该给你的树浇水了。'],
      ['app-reminder-long', lang === 'en' ? 'The very thorough medicine and habit tracker' : '非常周到细致的每日用药与生活习惯记录小助手应用程序', lang === 'en' ? 'Take the two white tablets with a full glass of water, then write down how you slept last night and how your knee feels this morning. Do not eat grapefruit today, and ring the pharmacy before they close at six about the new prescription.' : '请用一整杯水服下两片白色药片，然后记下昨晚睡得怎么样、今天早上膝盖感觉如何。今天不要吃西柚，药房六点关门前记得打电话问一下新处方的事情，别忘了带上医保卡和上次的检查结果。'],
    ]) {
      s = screen(lang, { kinds: [appTool], get: async () => ({ reminders: [{ id: 'r1', at: T0 }] }), post: async () => ({ text, name, lang }) });
      for (let i = 0; i < 4; i++) { s.go(SEC); await new Promise((ok) => setTimeout(ok, 10)); }
      put(id, s);
    }

    // ---- focus -----------------------------------------------------------------------------
    const focus = (x, what, extra = {}) => x.tools.take({ kind: 'focus', do: what, lang, ...extra });
    s = screen(lang); focus(s, 'stop'); put('focus-none', s);
    s = screen(lang); focus(s, 'start', { work: 25, rest: 5 }); both('focus-work', s);
    home('home-focus-work', s);
    focus(s, 'show'); s.go(13 * MIN); put('focus-work-half', s);
    s.tools.tap(); both('focus-paused', s);
    home('home-focus-paused', s);
    focus(s, 'resume'); s.go(11 * MIN + 30 * SEC); both('focus-last-minute', s);
    s.go(31 * SEC); both('focus-rest', s);
    s.go(1 * SEC); put('focus-rest-blink', s);
    s.go(29 * SEC); put('focus-rest-later', s);
    home('home-focus-rest', s);
    focus(s, 'show'); s.go(5 * MIN); both('focus-ready', s);
    s.go(1 * SEC); put('focus-ready-blink', s);
    home('home-focus-ready', s);
    focus(s, 'stop'); put('focus-ended', s);
    s = screen(lang); focus(s, 'start', { work: 120, rest: 30 }); put('focus-work-120', s, 'long session');

    // ---- breathing -------------------------------------------------------------------------
    const breathe = (pattern, breaths) => { const x = screen(lang); x.tools.take({ kind: 'breathe', do: 'start', lang, pattern, breaths }); return x; };
    s = breathe([4, 4, 4, 4], 8); put('breathe-ready', s);
    s.go(6 * SEC); put('breathe-in', s);
    s.go(4 * SEC); put('breathe-hold-full', s);
    s.go(4 * SEC); put('breathe-out', s);
    s.go(4 * SEC); put('breathe-hold-empty', s);
    s.tools.tap(); put('breathe-paused', s);
    s.tools.away();
    s = breathe([4, 0, 6, 0], 1); s.go(8 * SEC); put('breathe-last-breath', s);
    s.go(20 * SEC); put('breathe-done', s);
    s.tools.away();
    s = breathe([4, 7, 8, 0], 1); put('breathe-ready-one', s, 'one breath, before it begins');
    s.tools.away();

    // ---- the clock -------------------------------------------------------------------------
    const face = (x) => x.tools.take({ kind: 'clock', lang });
    s = screen(lang); face(s); both('clock', s);
    s = screen(lang); s.wait(-3 * 60 * MIN + 53 * MIN); face(s); put('clock-noon', s, '12:00');
    s = screen(lang); s.start(600, n.pasta); face(s); both('clock-with-timer', s);
    s = screen(lang); s.startMany(eight(n)); face(s); put('clock-with-timers', s);
    s = screen(lang); s.start(5400, n.long); face(s); put('clock-with-long-timer', s);
    s = screen(lang); s.start(600, n.long); s.tools.tap(); face(s); put('clock-with-paused-timer', s);
    s = screen(lang); focus(s, 'start', { work: 25, rest: 5 }); face(s); put('clock-with-focus', s);
    // a phone that writes 24 hours
    const Real = Intl.DateTimeFormat;
    Intl.DateTimeFormat = function (l, o) { return new Real(l, { ...o, hour12: false }); };
    try {
      s = screen(lang); face(s); put('clock-24h', s);
      s = screen(lang); s.start(600, n.pasta); face(s); put('clock-24h-timer', s);
      s = screen(lang); s.start(600, n.pasta); put('timer-24h-clock', s, 'a timer on a phone with 24 hours');
    } finally { Intl.DateTimeFormat = Real; }
  }
}
