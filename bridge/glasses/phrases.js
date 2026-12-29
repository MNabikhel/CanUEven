// Cuts the sound of people talking into phrases, so that each can be turned into text by itself.
// A phrase ends where somebody pauses; somebody who does not pause is cut at the quietest
// moment. Quiet stretches are thrown away here and never sent. Nothing is kept longer than it
// takes to send it.
const RATE = 16000;                        // samples a second, 16 bits each, one channel
const FRAME = 320;                         // 20 ms, the smallest piece that is looked at
const FRAME_BYTES = FRAME * 2;
const MS = 20;                             // milliseconds in a frame
export const BYTES_A_SECOND = RATE * 2;

const FLOOR_FRAMES = 500;                  // 10 s: the room's own noise is the quietest part of it
const QUIETEST = 0.0025;                   // a frame quieter than this is never speech (a full voice is about 0.1)
const ABOVE_FLOOR = 1.5;                   // speech is at least this much louder than the room. At 2, a third of a meeting was missed 6 dB above noise
const BEFORE = 300;                        // ms kept from before the first loud frame: a word starts softly
export const PAUSE = 900;                         // ms of quiet that end a phrase. Shorter ones cost words: 30% wrong at 500, 20% at 900 (one meeting)
const BREATH = 200;                        // ms of quiet at which what was said so far is worth sending early
const LONG = 6000, SHORT_PAUSE = 240;      // after this long, a shorter pause will do
const LONGEST = 10000, LOOK_BACK = 3000;   // and at this length it is cut at the quietest moment of the last part
const LEAST_VOICE = 160;                   // ms: a cough or a click is no phrase
const APART_MOST = 20000;                  // ms waiting: up to here phrases stay apart. Beyond it, catching up matters more
export const MOST_AT_ONCE = 24000;         // ms of phrases sent together when the computer is behind (it takes 30 s at most)
export const MOST_WAITING = 60000;         // ms of phrases kept waiting; older ones are given up

const join = (frames) => {
  const out = new Uint8Array(frames.length * FRAME_BYTES);
  frames.forEach((f, i) => out.set(f.pcm, i * FRAME_BYTES));
  return out;
};

/** apart: phrases with a pause between them are never handed out as one. They can be two people in two languages, and
 *  the speech model takes a whole piece for one language: the words of the other are lost. Not when more than
 *  APART_MOST is waiting: a computer that is that far behind gets them together. */
export function makePhrases({ pause = PAUSE, apart = false } = {}) {
  let rest = new Uint8Array(0);            // bytes that do not fill a frame yet
  let levels = [], floor = 0, sinceFloor = 0;
  let before = [];                         // the last quiet frames, for the start of the next phrase
  let open = null;                         // the phrase being said: { frames, voiced, quiet, sent, id }
  let waiting = [];                        // phrases that are complete: { frames, id }
  let ids = 0, lost = false, time = 0, spokeAt = 0;

  const loudness = (pcm) => {
    const view = new DataView(pcm.buffer, pcm.byteOffset, FRAME_BYTES);
    let sum = 0;
    for (let i = 0; i < FRAME_BYTES; i += 2) { const v = view.getInt16(i, true) / 32768; sum += v * v; }
    return Math.sqrt(sum / FRAME);
  };
  /** The room's noise: the level that one frame in ten of the last ten seconds stays under. */
  const listenToRoom = (level) => {
    levels.push(level);
    if (levels.length > FLOOR_FRAMES) levels.shift();
    if (++sinceFloor < 10 && floor) return;
    sinceFloor = 0;
    floor = [...levels].sort((a, b) => a - b)[Math.floor(levels.length / 10)];
  };
  const close = (keep = []) => {
    if (open.voiced * MS >= LEAST_VOICE) waiting.push({ frames: open.frames, id: open.id });
    open = null;
    before = keep;
    while (waiting.length > 1 && waiting.reduce((n, p) => n + p.frames.length, 0) * MS > MOST_WAITING) { waiting.shift(); lost = true; }
  };
  /** Somebody talks on and on: end the phrase in the quietest 100 ms of the last part, and go on from there. */
  const cutLong = () => {
    const { frames, id } = open, from = frames.length - LOOK_BACK / MS;
    let best = frames.length - 1, least = Infinity;
    for (let i = from; i + 5 <= frames.length; i++) {
      const sum = frames.slice(i, i + 5).reduce((n, f) => n + f.level, 0);
      if (sum < least) { least = sum; best = i + 2; }
    }
    waiting.push({ frames: frames.slice(0, best), id });
    const left = frames.slice(best);
    open = { frames: left, voiced: left.filter((f) => f.loud).length, quiet: 0, sent: 0, heard: 0, id: ++ids };
  };
  const frame = (pcm) => {
    const level = loudness(pcm);
    listenToRoom(level);
    time += MS;
    const loud = level > Math.max(QUIETEST, floor * ABOVE_FLOOR), f = { pcm, level, loud, at: time };
    if (!open) {
      before.push(f);
      if (before.length > BEFORE / MS) before.shift();
      if (!loud) return;
      open = { frames: before, voiced: 1, quiet: 0, sent: 0, heard: 0, id: ++ids };
      before = [];
      return;
    }
    open.frames.push(f);
    if (loud) { open.voiced++; open.quiet = 0; if (open.voiced * MS >= LEAST_VOICE) spokeAt = time; } else open.quiet++;
    const length = open.frames.length * MS;
    if (open.quiet * MS >= (length > LONG ? SHORT_PAUSE : pause)) close(open.frames.slice(-BEFORE / MS));
    else if (length >= LONGEST) cutLong();
  };

  const from = (frames) => (frames.find((f) => f.loud) ?? frames[0]).at, to = (frames) => (frames.findLast((f) => f.loud) ?? frames.at(-1)).at;
  const piece = (frames, id, done) => ({ sound: join(frames), id, done, from: from(frames), to: to(frames) });

  return {
    /** Sound as it comes from the glasses, in pieces of any length. */
    add(bytes) {
      let all = bytes;
      if (rest.length) { all = new Uint8Array(rest.length + bytes.length); all.set(rest); all.set(bytes, rest.length); }
      let at = 0;
      for (; at + FRAME_BYTES <= all.length; at += FRAME_BYTES) frame(all.slice(at, at + FRAME_BYTES));
      rest = all.slice(at);
    },
    /** What to turn into text next, or null: { sound, id, done, from, to }, from
     *  and to being where its first and last loud moments were, in ms of sound. Complete phrases first,
     *  several together when there are several (the speech model takes as long for one second as for
     *  twenty; not those that are to stay apart). Otherwise the phrase being said so far, once `fresh` ms of it are new, or
     *  sooner when the person takes a breath: done is false then, and it comes again under the same id. */
    next(fresh = Infinity) {
      if (waiting.length) {
        // one piece at a time cannot catch a slow computer up, and the oldest words would be given up
        const keep = apart && waiting.reduce((n, p) => n + p.frames.length, 0) * MS <= APART_MOST;
        const take = [waiting.shift()];
        let length = take[0].frames.length;
        while (waiting.length && (length + waiting[0].frames.length) * MS <= MOST_AT_ONCE
          && !(keep && from(waiting[0].frames) - to(take.at(-1).frames) >= PAUSE)) { length += waiting[0].frames.length; take.push(waiting.shift()); }
        return piece(take.flatMap((p) => p.frames), take.at(-1).id, true);
      }
      if (!open || (open.voiced - open.heard) * MS < LEAST_VOICE) return null;       // nothing new was said
      if ((open.frames.length - open.sent) * MS < (open.quiet * MS >= BREATH ? Math.min(fresh, fresh / 2) : fresh)) return null;
      open.sent = open.frames.length; open.heard = open.voiced;
      return piece(open.frames, open.id, false);
    },
    /** Ends the phrase being said, so that next() hands it out as complete. */
    finish() { if (open) close(); },
    /** Were phrases given up because the computer was too slow? Asking resets it. */
    get lost() { const was = lost; lost = false; return was; },
    /** Is there speech that was not handed out as complete yet, other than the phrase being said when that is this one? */
    waits: (but) => waiting.length > 0 || Boolean(open && open.id !== but && open.voiced * MS >= LEAST_VOICE),
    /** Milliseconds of sound since somebody last spoke. */
    get quietFor() { return time - spokeAt; },
  };
}
