// "Build it with me": the app that is being made and shaped by talking stays the subject until it is
// closed. One tap (or a spoken yes) at the start covers the changes asked for in that app. All of it
// is in memory only, and ends by itself.

export const QUIET_MS = 10 * 60000;        // after this long without a word about it, the app is not the subject any more
const KEPT = 6;                            // the last sentences said about it
const REOPEN_MS = 5000;                    // closed and opened again at once (a new version): that is not closing it

/** now(): the clock. One session at a time: the app looked after last. */
export function makeTogether({ now = Date.now } = {}) {
  let s = null;
  const live = () => {
    if (s && (now() - s.at >= QUIET_MS || (s.closedAt && now() - s.closedAt >= REOPEN_MS))) s = null;
    return s;
  };
  const end = () => { s = null; };
  return {
    end,
    /** The app that is the subject: its id, or ''. An app that was just closed is not. */
    id: () => (live() && !s.closedAt ? s.id : ''),
    /** An app is built or changed from the glasses, or said something about. The same one: it goes on. */
    start(id) {
      if (live()?.id !== id) s = { id, at: now(), consent: null, said: [], ideas: [], idea: '', ignored: 0, closedAt: 0 };
      s.at = now(); s.closedAt = 0;
    },
    /** The tap, or the yes: changes to this app may go to this company, with this key, until the session ends. */
    allow(id, company, key) { this.start(id); s.consent = { company, key }; },
    allowed: (id, company, key) => Boolean(live() && !s.closedAt && s.id === id && s.consent && s.consent.company === company && s.consent.key === key),
    /** A sentence about the app. shared: it was said under the consent, so it may go to a cloud service later. */
    remember(id, text, { shared = false } = {}) {
      if (live()?.id !== id) return;
      s.at = now();
      s.said = [...s.said, { text: String(text), shared }].slice(-KEPT);
    },
    /** The sentences said before, for the model that makes the change. cloud: only the ones that may go. */
    earlier: (id, { cloud = false } = {}) => (live()?.id === id ? s.said.filter((x) => !cloud || x.shared).map((x) => x.text) : []),
    closed(id) { if (live()?.id === id) s.closedAt = now(); },
    opened(id) { if (live()?.id === id && s.closedAt) s.closedAt = 0; },
    // ---- the one idea ----
    /** May an idea be shown? After two that were not taken, no more. */
    ideasFor: (id) => (live()?.id === id && s.ignored < 2 ? [...s.ideas] : null),
    showed(id, idea) {
      if (live()?.id !== id || !idea || s.ideas.includes(idea)) return;
      if (s.idea) s.ignored += 1;                                              // the one before it was left
      s.ideas.push(idea); s.idea = idea;
    },
    /** It was taken: its words, once; '' for none. */
    take(id) { if (live()?.id !== id || !s.idea) return ''; const idea = s.idea; s.idea = ''; return idea; },
    /** What is held, for "what do you know about me?": how many sentences. */
    held: () => (live() ? s.said.length : 0),
  };
}

/** The one session: the glasses are one person's. */
export const together = makeTogether();

// ---- what is said about the app, beyond the changes the builder already knows ----
/** "that's it": the app is kept as it is, and is not the subject any more. */
export const ENDS = /^(?:ok(?:ay)?[,. ]+)?(?:that['’]?s it|that['’]?s all|done|i['’]?m done|好了|就这样|就這樣|完成了)[.!。！]?$/i;
export const DISLIKES = /^(?:(?:no,? )?(?:i )?(?:do not|don['’]?t) like (?:it|that)|not like that|that['’]?s (?:not right|wrong|worse)|我不喜欢|我不喜歡|不是这样|不是這樣|不要这样|不要這樣)[.!。！]?$/i;
export const HOW_LONG = /^(?:how long(?: (?:will|does|is) (?:it|this)(?: going to)?(?: take)?| left| now)?|is it (?:ready|done)(?: yet)?|还要多久|還要多久|要多久|好了吗|好了嗎)[?.!。！？]?$/i;
// what only the app on the display can be meant by; lists, timers and the calendar keep their own words
const ELSEWHERE = /\b(?:lists?|timers?|alarms?|calendar|meetings?|reminders?|remind|shopping|notes?|messages?|e-?mails?)\b|清单|清單|计时|計時|闹钟|鬧鐘|日历|日曆|会议|會議|提醒|笔记|筆記|邮件|郵件/i;
const SHAPES = /\b(?:(?:on|at|to) (?:the )?(?:top|bottom|left|right)|on the screen|the (?:name|title|numbers?|screen|colou?rs?|buttons?) (?:\w+ )?(?:on|at|to|bigger|smaller|higher|lower|first|last)|(?:make|move|put) (?:the )?(?:name|title|numbers?|buttons?)\b|no,? the other one|bigger|smaller|what (?:else )?(?:could|can|should) (?:we|it) (?:add|do|show)|why is it (?:blank|empty))\b|标题|標題|数字|數字|屏幕|螢幕|大一点|大一點|小一点|小一點|还能加什么|還能加什麼/i;
/** Surely about the screen: the builder is asked before the other features. */
export const shapes = (text) => SHAPES.test(text) && !ELSEWHERE.test(text);
const MIGHT = /\b(?:(?:make|turn|put|show|add|remove|move|change|hide|use|give|let|keep|count)\b.*\b(?:it|this|that|one|app|screen)|(?:can|could|should|shall|what if|how about|maybe)\b.*\b(?:it|we|this)\b|it (?:should|could|needs?|looks?|is (?:blank|empty|wrong|too))|bigger|smaller|instead)\b|^(?:(?:and|also|now|then)[, ]+)?(?:add|show|hide|remove) |加上|再加|显示|顯示|去掉|改成|换成|換成|它|这个应用|這個應用/i;
/** Only perhaps about it: one card asks. */
export const mightShape = (text) => shapes(text) || MIGHT.test(text);
