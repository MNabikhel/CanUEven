// While the microphone is on, the sound goes to the computer a piece at a time and the words come
// back as they are said, when that is chosen on the computer: the page asks before any sound goes. The page keeps the whole recording as well: if any of this goes wrong
// (another Wi-Fi, a computer that was restarted), the question is sent in one piece as before.

/** How loud sound is at its loudest 30 ms, 0 to 1 (16 kHz, 16-bit). */
export function loudest(pcm) {
  const view = new DataView(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  let most = 0;
  for (let at = 0; at + 960 <= pcm.length; at += 960) {
    let sum = 0;
    for (let i = at; i < at + 960; i += 2) { const v = view.getInt16(i, true) / 32768; sum += v * v; }
    most = Math.max(most, Math.sqrt(sum / 480));
  }
  return most;
}

/** post(route, bytes) -> the computer's answer; onHeard({ text, auto, done }) for each one.
 *  auto: a pause will send the question. When the computer does not listen along, or cannot be
 *  reached for a moment, that is { text: '', auto: false }. */
export function makeLive({ post, onHeard, gapMs = 250 }) {
  let agreed = false;                       // the computer said that it listens along: no sound goes to it before
  let id = '', chunks = [], bytes = 0, sent = 0, on = false, round = 0;
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
  /** The sound from this byte on, as one piece. */
  const since = (from) => {
    const out = new Uint8Array(bytes - from);
    let at = 0;
    for (const c of chunks) {
      if (at + c.length > from) out.set(at >= from ? c : c.subarray(from - at), Math.max(0, at - from));
      at += c.length;
    }
    return out;
  };
  async function run(mine) {
    let failed = 0;
    while (on && mine === round) {
      if (agreed || failed) await new Promise((r) => setTimeout(r, gapMs * Math.min(8, 2 ** failed)));    // a computer that does not answer is asked less often
      if (!on || mine !== round || (agreed && bytes === sent)) continue;
      const from = sent, piece = agreed ? since(from) : new Uint8Array(0);
      let r;
      try { r = await post(`hear?id=${id}&from=${from}`, piece); } catch { r = null; }
      if (!on || mine !== round) return;
      if (!r) { if (++failed === 2) onHeard({ text: '', auto: false }); continue; }
      if (r.off) { sent = 0; id = ''; onHeard({ text: '', auto: false }); return; }   // this computer does not listen along
      if (r.over) { sent = 0; id = newId(); agreed = false; failed++; continue; }         // it threw away what it had (settings were saved): once more from the start
      failed = 0;
      if (!agreed) { agreed = true; continue; }
      sent = Math.min(r.got ?? 0, bytes);
      // the person may have gone on speaking while the answer was on its way
      if (sent) onHeard(r.done && loudest(since(sent)) > loudest(since(0)) / 4 ? { ...r, done: false } : r);
    }
  }
  return {
    start() {
      id = newId();
      chunks = []; bytes = 0; sent = 0; on = true; agreed = false;
      run(++round);
    },
    sound(pcm) { if (on) { chunks.push(pcm); bytes += pcm.length; } },
    /** No more sound. Answers how to send the question: what the computer does not have yet, and the whole of it. */
    stop() {
      on = false; round++;
      const out = { query: id && sent ? `?id=${id}&from=${sent}` : '', rest: since(id && sent ? sent : 0), whole: since(0) };
      const was = id;
      chunks = []; bytes = 0; sent = 0; id = '';
      return { ...out, id: was };
    },
    /** Thrown away: the computer forgets what it has, too. */
    drop() {
      const { id: was, whole } = this.stop();
      if (was && whole.length) post(`hear/forget?id=${was}`, new Uint8Array(0)).catch(() => {});
    },
  };
}
