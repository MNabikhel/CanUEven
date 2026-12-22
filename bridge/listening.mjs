// Listening while the person is still speaking. The page on the phone sends the sound as it
// comes, a piece at a time ("hear"), and gets back the words so far; at the tap that sends the
// question the computer has all of it but the last moment, so nothing has to be waited for.
//
// The sound is in memory only, and not for long: it goes when the question is asked, when the
// recording is called off, or when the phone has said nothing more for a while.
import { hasSpeech } from './lib.mjs';

const RATE = 32000;                        // bytes in a second of 16 kHz 16-bit sound
const MOST_AT_ONCE = 4;                    // recordings held: one phone has one, a second after a reload

/** Was there nothing but quiet since the last word of the last look? Soft words count as words:
 *  at worst the sound is read once more. */
function quietSince(pcm, { whole, until, heardBytes }) {
  if (!whole || !until || heardBytes / RATE - until < 0.3) return false;    // it may have been in the middle of a word
  const { floor, peak } = hasSpeech(pcm), limit = Math.max(0.002, floor * 1.5, peak / 40);
  for (let at = heardBytes; at < pcm.length; at += RATE * 0.03) {
    const { peak: loud } = hasSpeech(pcm.subarray(at, at + RATE * 0.03));
    if (loud > limit) return false;
  }
  return true;
}

/** For how many seconds has it been quiet, up to now? "Uuuh" is not quiet, and not a word either. */
function quietFor(pcm) {
  const { floor, peak } = hasSpeech(pcm), limit = Math.max(0.005, floor * 2.5, peak / 6), step = RATE * 0.03;
  let quiet = 0;
  for (let at = pcm.length - step; at >= 0 && hasSpeech(pcm.subarray(at, at + step)).peak <= limit; at -= step) quiet += 0.03;
  return quiet;
}

/** hear(pcm, parts) -> { text, whole, until }: the words to show, the same as they would be sent, when the last one ended; or null when it cannot be done right now; parts: a list of its own for each recording, for hear to keep what it has read; most: bytes in one recording. */
export function makeListening({ hear, most, idleMs = 20000, now = Date.now }) {
  const open = new Map();                  // id -> { pcm, bytes, text, until, heardBytes, timer }
  const over = [];                         // ids that are done: a piece that arrives late does not open one again
  const drop = (id) => {
    const r = open.get(id);
    if (r) { clearTimeout(r.timer); r.pcm = null; }
    open.delete(id);
    if (!over.includes(id)) { over.push(id); if (over.length > 50) over.shift(); }
    return r;
  };
  const forget = (r) => () => { if (open.get(r.id) === r) drop(r.id); };
  /** Put a piece where it belongs. "from" is the byte it starts at, so one that is sent twice
   *  counts once. Answers the recording, or null when what came before is not here. */
  function add(id, from, piece) {
    if (over.includes(id)) return null;
    let r = open.get(id);
    if (!r) {
      if (from !== 0) return null;
      while (open.size >= MOST_AT_ONCE) drop(open.keys().next().value);
      open.set(id, r = { id, pcm: Buffer.alloc(RATE * 4), bytes: 0, text: '', whole: '', until: 0, heardBytes: 0, parts: [], timer: null });
    }
    if (from > r.bytes) return null;
    const end = from + piece.length;
    if (end > most) { drop(id); throw Object.assign(new Error('That recording is longer than 30 seconds. Ask a shorter question.'), { status: 413 }); }
    if (end > r.pcm.length) { const bigger = Buffer.alloc(Math.min(most, Math.max(end, r.pcm.length * 2))); r.pcm.copy(bigger, 0, 0, r.bytes); r.pcm = bigger; }
    piece.copy(r.pcm, from);
    r.bytes = Math.max(r.bytes, end);
    clearTimeout(r.timer);
    r.timer = setTimeout(forget(r), idleMs);
    r.timer.unref?.();
    return r;
  }
  return {
    /** A piece of a recording that goes on. Answers { got, text, pause, quiet }: the bytes that are
     *  here, the words so far, for how many seconds there was no other word (0 before the first),
     *  and for how many it has been quiet. */
    async more(id, from, piece) {
      const r = add(id, from, piece);
      if (!r) return { got: 0, text: '', pause: 0, ...(over.includes(id) ? { over: true } : {}) };
      const sound = Buffer.from(r.pcm.subarray(0, r.bytes));              // a copy: more can arrive meanwhile
      if (r.bytes - r.heardBytes >= RATE * 0.2 && hasSpeech(sound).speech) {
        const looking = hear(sound, r.parts);
        r.looking = looking.catch(() => {});
        const heard = await looking;
        if (heard && sound.length > r.heardBytes) Object.assign(r, { text: heard.text, whole: heard.whole, until: heard.until, heardBytes: sound.length });
        if (open.get(id) !== r) return { got: 0, text: '', pause: 0, over: true };   // asked or called off while it was read
      }
      return { got: r.bytes, text: r.text, pause: r.text && r.until ? Math.max(0, r.heardBytes / RATE - r.until) : 0, quiet: quietFor(sound) };
    },
    /** The question is asked: { pcm, text }, the whole recording with its last piece, and nothing
     *  of it stays. text is what was said when that is known already: people stop speaking a
     *  moment before they tap, and the last look then heard all of it. null: the recording is
     *  not (all) here, and the page has to send it whole. */
    async take(id, from, piece) {
      const r = add(id, from, piece);
      if (!r) { drop(id); return null; }
      const pcm = Buffer.from(r.pcm.subarray(0, r.bytes));
      drop(id);
      await r.looking;                                                    // a look under way may have heard all of it (the next one would wait for it anyway)
      return { pcm, text: quietSince(pcm, r) ? r.whole : '' };
    },
    drop,
    /** Everything goes: the settings changed, or "forget". */
    clear() { for (const id of [...open.keys()]) drop(id); },
    get size() { return open.size; },
  };
}

// ---- sending by itself after a pause ---------------------------------------------------------
// A question that stops at one of these is not finished: the person is looking for a word.
const UNFINISHED = /(?:^|\s)(?:a|an|the|of|to|for|with|in|on|at|from|by|about|and|or|but|than|as|if|is|are|was|were|my|your|his|her|their|our|what|which|who|where|when|how|why|um|uh|er)$|(?:的|和|跟|在|把|被|给|對|对|是|想|要|因为|因為|如果|还有|還有|那个|那個|就是|嗯|呃)$/i;
// These alone are how people start: they are never sent by themselves, only with a tap.
const ONLY_A_START = /^(?:u|um|uh|ok|okay|so|well|hey|hi|hello|right|all ?right|now|yes|no|please|excuse me|好|好的|那|那么|喂|你好|嗯|请问|請問)$/i;
export const PAUSE_SECONDS = 2, LONGER_PAUSE_SECONDS = 3.5, QUIET_SECONDS = 1;
/** Has the person finished? text: the words so far; pause: seconds since the last one; quiet:
 *  seconds without a sound. Where it is never quiet (a street, a train), a longer pause will do. */
export function finished(text, pause, quiet = pause) {
  const bare = String(text ?? '').replace(/[\p{P}\s]+$/u, '');
  if (!bare || ONLY_A_START.test(bare)) return false;
  const wait = UNFINISHED.test(bare) ? LONGER_PAUSE_SECONDS : PAUSE_SECONDS;
  return pause >= (quiet >= QUIET_SECONDS ? wait : wait + 2);
}
/** The words so far, to show while the person speaks: without the full stop the model puts after every piece. */
export const soFar = (text) => String(text ?? '').replace(/[.。,，、]+$/u, '');
/** Is there enough to show? The first guess at half a word is often another word, or even in
 *  another language: it is held back until there is a second one, or the person stops. */
export const steady = (text, pause) => pause >= 0.5 || (text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{L}\p{N}'’]+/gu) ?? []).length > 1;
