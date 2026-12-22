// The sound of a talk, cut into pieces short enough to follow and long enough to understand.
// Pure: gets 16 kHz 16-bit mono sound, hands on pieces of it, keeps nothing that was handed on.
const RATE = 16000, FRAME = 800;           // 50 ms
const SHORTEST = 1.2, WANTED = 3, LONGEST = 25;                           // seconds
const PAUSE = 6;                           // frames of quiet that end a phrase (0.3 s)

/** send(sound) is asked for one piece at a time; the next one waits until it has answered, so a
 *  slow computer gets fewer and longer pieces, never a queue. */
export function phraseCutter(send) {
  let sound = [], levels = [], left = new Uint8Array(0), busy = false, quietest = 0.01, off = false;
  let ending = false;                                                      // no more sound comes: hand on what is left
  let voiced = 0;                                                          // seconds of voice so far, for the pace
  const loud = (level) => level > Math.max(0.006, quietest * 2.5);
  const drop = (n) => { sound.splice(0, n); levels.splice(0, n); };
  const seconds = (frames) => (frames * FRAME) / RATE;
  /** Where to cut, in frames, or 0 to wait. */
  const cutAt = () => {
    if (!levels.some(loud)) { if (levels.length > 6) drop(levels.length - 6); return 0; }   // nobody speaks: forget it
    const n = levels.length;
    if (ending) return n;
    if (seconds(n) < SHORTEST) return 0;
    if (levels.slice(-PAUSE).every((l) => !loud(l))) return n;             // a pause: the phrase is over
    if (seconds(n) < WANTED) return 0;
    let at = n - 1;                                                        // no pause: the quietest moment of the last second
    for (let i = n - 1; i > n - 20; i--) if (levels[i] < levels[at]) at = i;
    return at + 1;
  };
  const go = () => {
    if (busy || off) return;
    const n = cutAt();
    if (!n) return;
    const piece = new Uint8Array(n * FRAME * 2);
    sound.slice(0, n).forEach((f, i) => piece.set(f, i * FRAME * 2));
    drop(n);
    busy = true;
    Promise.resolve(send(piece, voiced - seconds(levels.filter(loud).length))).catch(() => {}).finally(() => { busy = false; go(); });
  };
  return {
    get voiced() { return voiced; },
    /** Is somebody speaking right now? */
    get speaking() { return levels.slice(-8).some(loud) || (!levels.length && busy); },
    take(pcm) {
      if (off || ending) return;
      const all = new Uint8Array(left.length + pcm.length);
      all.set(left); all.set(pcm, left.length);
      let at = 0;
      for (; at + FRAME * 2 <= all.length; at += FRAME * 2) {
        const frame = all.slice(at, at + FRAME * 2), view = new DataView(frame.buffer);
        let sum = 0;
        for (let i = 0; i < FRAME; i++) { const v = view.getInt16(i * 2, true) / 32768; sum += v * v; }
        const level = Math.sqrt(sum / FRAME);
        // the quiet of the room: down at once, up slowly
        quietest = level < quietest ? Math.max(0.0005, level) : Math.min(0.05, quietest * 1.004);
        sound.push(frame); levels.push(level);
        if (loud(level)) voiced += FRAME / RATE;
      }
      left = all.slice(at);
      if (seconds(levels.length) > LONGEST) drop(levels.length - (LONGEST * RATE) / FRAME);
      go();
    },
    /** The microphone is off. What has not been handed on is forgotten, or with `last` handed on. */
    stop(last = false) {
      left = new Uint8Array(0);
      if (last) { ending = true; go(); return; }
      off = true; sound = []; levels = [];
    },
  };
}
