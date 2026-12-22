// Speaking inside a tool: tap, say it, tap. The recording goes to the computer and comes back as
// words. The microphone is on only in the state 'listening' (and while it starts), for 30 seconds
// at most; what was recorded is held only until the computer has turned it into words.
import { inLanguage } from './text.js';

export const SPEAK = {
  en: {
    listening: 'Listening... Tap when you are done.', starting: 'Starting the microphone...', hearing: 'One moment...', nothing: "I didn't hear anything.",
    noMic: 'The microphone did not start. You can type on the phone.', stopped: 'Recording stopped.', retry: 'Tap: send again   Up: say it again',
  },
  zh: {
    listening: '正在听……说完点一下。', starting: '正在打开麦克风……', hearing: '请稍等……', nothing: '没有听到声音。',
    noMic: '麦克风没有打开。可以在手机上打字。', stopped: '录音已停止。', retry: '点一下：再发一次   上滑：重说',
  },
  'zh-Hant': {
    listening: '正在聽……說完點一下。', starting: '正在開啟麥克風……', hearing: '請稍等……', nothing: '沒有聽到聲音。',
    noMic: '麥克風沒有開啟。可以在手機上打字。', stopped: '錄音已停止。', retry: '點一下：再傳一次   上滑：重說',
  },
};
const MOST_MS = 30000, MOST_BYTES = 32000 * 30, START_MS = 8000, HEAR_MS = 90000;

/** got(text) is called with the words. state: 'ready' | 'starting' | 'listening' | 'hearing';
 *  note: what to say about the last try, or ''; canRetry: a recording is waiting to be sent again. */
export function makeSpeaker({ hear, deaf, post, now, redraw }, got) {
  let state = 'ready', note = '', chunks = [], bytes = 0, waiting = null, since = 0, turn = 0, lang = 'en';
  const w = () => inLanguage(SPEAK, lang);
  const off = () => { turn++; const was = state; state = 'ready'; chunks = []; bytes = 0; if (was === 'starting' || was === 'listening') deaf(); return was; };
  async function start() {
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
    if (problem) note = problem;                                           // the recording waits, to be sent again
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
    speak(language) { lang = language; },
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
