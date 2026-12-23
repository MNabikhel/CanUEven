// Speaking inside a tool: tap, say it, tap. The recording goes to the computer and comes back as
// words. The microphone is on only in the state 'listening' (and while it starts), for 30 seconds
// at most; what was recorded is held only until the computer has turned it into words.
import { inLanguage } from './text.js';
import { listenScreen, startScreen, thinkScreen } from './voice.js';
import { failure } from './phone.js';

export const SPEAK = {
  en: {
    listening: 'Listening... Tap when you are done.', letGo: 'Listening... Let go to send.', tooShort: 'Hold, speak, then let go.', starting: 'Starting the microphone...', hearing: 'One moment...', nothing: 'I heard nothing.',
    noMic: 'The microphone did not start. You can type on the phone.', types: 'This screen has no microphone. Type your answer in the box below.', stopped: 'Recording stopped.', retry: 'Tap: send again   Up: say it again',
  },
  zh: {
    listening: '正在听……说完轻点一下。', letGo: '正在听……松开就发送。', tooShort: '按住，说话，再松开。', starting: '正在打开麦克风……', hearing: '请稍等……', nothing: '没有听到声音。',
    noMic: '麦克风没有打开。可以在手机上打字。', types: '这个屏幕没有麦克风。请在下面的框里输入你的回答。', stopped: '录音已停止。', retry: '轻点：再发一次   上滑：重说',
  },
  'zh-Hant': {
    listening: '正在聽……說完輕點一下。', letGo: '正在聽……放開就傳送。', tooShort: '按住，說話，再放開。', starting: '正在開啟麥克風……', hearing: '請稍等……', nothing: '沒有聽到聲音。',
    noMic: '麥克風沒有開啟。可以在手機上打字。', types: '這個螢幕沒有麥克風。請在下面的框裡輸入你的回答。', stopped: '錄音已停止。', retry: '輕點：再傳一次   上滑：重說',
  },
};
const MOST_MS = 30000, MOST_BYTES = 32000 * 30, START_MS = 8000, HEAR_MS = 90000, SHORT_MS = 400;

/** got(text) is called with the words. state: 'ready' | 'starting' | 'listening' | 'hearing';
 *  note: what to say about the last try, or ''; canRetry: a recording is waiting to be sent again;
 *  words: what the screen says in a state that is not 'ready'. voice(): is there a microphone? Without one the
 *  page's box takes the answer. */
// While a screen waits for an answer, a new question or an order is not one: it goes where every question goes.
const ASKED = /^(?:(?:hey|ok|okay|so|please)[\s,]+)*(?:what(?:'s|\s+(?:is|are|do|does|did|can|will|would|should|was|were|time|day|a good|kind of))\b|who(?:'s| is| was)\b|how (?:do|does|can|should|would) (?:i|you|we)\b|how (?:far|tall|old|long) (?:is|does)\b|where (?:is|are|can|do)\b|why (?:is|are|do|does)\b|when (?:is|does|did)\b|(?:(?:can|could|will|would) you )?(?:please )?(?:tell me|give me|show me|define)\b)/i;
const ORDER = /^(?:(?:hey|ok|okay|so|please)[\s,]+)*(?:(?:(?:can|could|will|would) you )?(?:please )?(?:tell me a joke|set (?:(?:a|an|the|my|another) )?(?:[\w-]+[ -]){0,3}?(?:timer|alarm|stopwatch|reminder)\b|start (?:a |the )?(?:timer|stopwatch)|open \S|remind me\b|turn (?:on|off)\b|translate\b|add .+ (?:to|on) (?:my|the) )|what time is it)/i;
const ZH_ASKED = /^(?:请|請|那)?(?:告诉我|告訴我|什么是|什麼是|怎么(?!说呢)|怎麼(?!說呢)|为什么|為什麼|谁是|誰是)/u;
const ZH_ORDER = /^(?:请|請)?(?:(?:给我|給我)?(?:讲|講|说|說)(?:个|個|一个|一個)笑话|(?:给我|給我)?(?:讲|講|说|說)(?:个|個|一个|一個)笑話|现在几点|現在幾點|打开|打開|帮我(?:设|定)|幫我(?:設|定)|(?:设|設|定)(?:个|個|一个|一個)|提醒我|翻译|翻譯)/u;
// An app that listens has its own words ("stop the round", "add five"): only these leave it.
const APP_ORDER = /^(?:(?:hey|ok|okay|so|please)[\s,]+)*(?:(?:(?:can|could|will|would) you )?(?:please )?(?:(?:set|start) (?:(?:a|an|the|my|another) )?(?:[\w-]+[ -]){0,3}?(?:timer|alarm|stopwatch|reminder)\b|remind me (?:to|in|at|tomorrow|tonight)\b|(?:stop|cancel|close|quit|exit|pause) (?:(?:the|this|my|that|all|all my|all the) )?(?:app|timers?|alarm|reminders?|stopwatch|(?:shopping )?list)\b|add .+ (?:to|on) (?:my|the) (?:[\w-]+ )?list\b|(?:show|open|read) (?:me )?(?:my|the) (?:[\w-]+ )?(?:list|reminders|timers)\b|open (?!it\b|up\b)\S))/i;
const ZH_APP_ORDER = /^(?:请|請|帮我|幫我|给我|給我)*(?:(?:设|設|定|开始|開始)(?:一?个|一?個)?[^，。]{0,8}?(?:计时|計時|闹钟|鬧鐘|定时|定時)|提醒我|打开|打開|(?:关闭|關閉|关掉|關掉|停止|取消|暂停|暫停)(?:这个|這個|所有的?)?(?:应用|應用|计时器?|計時器?|闹钟|鬧鐘|提醒|清单|清單)|把[^，。]{1,20}(?:加到|加入|放进|放進)[^，。]{0,6}(?:清单|清單))/u;
/** A spoken or typed order an open app does not take. */
export const leavesApp = (text) => { const s = String(text ?? '').replace(/’/g, "'").trim(); return APP_ORDER.test(s) || ZH_APP_ORDER.test(s); };

/** orders: only what is plainly meant for CanUEven, for a screen where one talks to somebody and asks them things. */
export function meantElsewhere(text, { orders = false } = {}) {
  const s = String(text ?? '').replace(/’/g, "'").trim();
  return ORDER.test(s) || ZH_ORDER.test(s) || (!orders && (ASKED.test(s) || ZH_ASKED.test(s)));
}

export function makeSpeaker({ hear, deaf, voice = () => true, post, now, redraw, ask, leave }, got, how) {
  let state = 'ready', note = '', chunks = [], bytes = 0, waiting = null, since = 0, turn = 0, lang = 'en', held = 0;   // held: the turn that a hold began
  const w = () => inLanguage(SPEAK, lang);
  const off = () => { turn++; const was = state; state = 'ready'; chunks = []; bytes = 0; if (was === 'starting' || was === 'listening') deaf(); return was; };
  async function start() {
    if (!voice()) { note = w().types; return; }
    const mine = ++turn;
    chunks = []; bytes = 0; waiting = null; note = ''; since = now(); state = 'starting';
    const on = await Promise.resolve(hear((pcm) => { if (mine === turn && bytes < MOST_BYTES) { chunks.push(pcm); bytes += pcm.length; } })).catch(() => false);
    if (mine !== turn) return;                                             // called off while it was starting
    if (on) state = 'listening'; else { off(); note = w().noMic; }
    redraw();
  }
  async function send() {
    const mine = ++turn, pcm = waiting;
    state = 'hearing'; note = '';
    let heard = '', problem = '';
    try { ({ heard = '' } = await post('practice-hear', pcm, AbortSignal.timeout?.(HEAR_MS))); } catch (e) { problem = String(e?.message ?? e); }
    if (mine !== turn) return;                                             // the tool was closed meanwhile
    state = 'ready';
    if (problem) note = failure(lang, problem);                                           // the recording waits, to be sent again
    else if (heard && ask && meantElsewhere(heard, how)) { waiting = null; leave(); ask(heard); return; }
    else { waiting = null; if (heard) got(heard); else note = w().nothing; }
    redraw();
  }
  function finish() {
    const pcm = new Uint8Array(bytes); let o = 0;
    for (const c of chunks) { pcm.set(c, o); o += c.length; }
    off();
    if (!pcm.length) { note = w().nothing; return; }
    waiting = pcm; send();
  }
  return {
    get state() { return state; }, get note() { return note; }, get canRetry() { return Boolean(waiting) && state === 'ready'; },
    get words() { return state === 'listening' && held === turn ? w().letGo : w()[state]; },
    /** The same as CanUEven's own listening screen (voice.js), or null when it only waits for a tap. main: what is answered. */
    voice(main) {
      const by = held === turn ? 'letGo' : 'send';
      return state === 'listening' ? listenScreen(lang, main, by, 'cancel') : state === 'starting' ? startScreen(lang, main, 'cancel') : state === 'hearing' ? thinkScreen(lang, main, Math.floor(now() / 2000), 'thinking', 'cancel') : null;
    },
    /** A double tap in the middle of speaking ends only that: nothing is sent. Answers whether there was anything to end. */
    cancel() { if (state === 'ready') return false; off(); waiting = null; note = ''; return true; },
    speak(language) { lang = language; },
    /** Would a tap switch the microphone on? */
    get wouldListen() { return state === 'ready' && !waiting; },
    /** Is there no microphone, so that the box on the page takes the answer? */
    get byHand() { return !voice(); },
    /** Holding the touchpad speaks for as long as it is held; a recording that could not be sent is said again. */
    hold() { if (state === 'ready') { start(); held = turn; } },
    letGo() {
      if (held !== turn || (state !== 'starting' && state !== 'listening')) return;      // not begun by this hold, or over already
      if (state === 'listening' && now() - since >= SHORT_MS) finish(); else { off(); note = w().tooShort; }
    },
    tap() { if (state === 'listening') finish(); else if (state === 'ready') { if (waiting) send(); else start(); } },
    /** Forget the recording that could not be sent. */
    drop() { waiting = null; note = ''; },
    /** The microphone goes off, and what it heard is thrown away. */
    stop() { const was = off(); waiting = null; note = was === 'starting' || was === 'listening' ? w().stopped : ''; },
    tick() {
      if (state === 'listening' && (now() - since >= MOST_MS || bytes >= MOST_BYTES)) { finish(); redraw(); }
      else if (state === 'starting' && now() - since >= START_MS) { off(); note = w().noMic; redraw(); }
    },
  };
}
