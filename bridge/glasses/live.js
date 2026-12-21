// While the microphone is on, the sound goes to the computer a piece at a time and the words come
// back as they are said. The page keeps the whole recording as well: if any of this goes wrong
// (another Wi-Fi, a computer that was restarted), the question is sent in one piece as before.

/** post(route, bytes) -> the computer's answer; onHeard({ text, done }) for each one. */
export function makeLive({ post, onHeard, gapMs = 250 }) {
  let id = '', chunks = [], bytes = 0, sent = 0, on = false, round = 0;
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
      await new Promise((r) => setTimeout(r, gapMs));
      if (!on || mine !== round || bytes === sent) continue;
      const from = sent, piece = since(from);
      let r;
      try { r = await post(`hear?id=${id}&from=${from}`, piece); failed = 0; } catch { r = null; }
      if (!on || mine !== round) return;
      if (!r) { if (++failed >= 3) { sent = 0; id = ''; return; } continue; }
      if (r.off) { sent = 0; id = ''; return; }           // this computer does not listen along
      sent = Math.min(r.got ?? 0, bytes);
      if (sent) onHeard(r);
    }
  }
  return {
    start() {
      id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
      chunks = []; bytes = 0; sent = 0; on = true;
      run(++round);
    },
    sound(pcm) { if (on) { chunks.push(pcm); bytes += pcm.length; } },
    /** No more sound. Answers how to send the question: what the computer does not have yet, and the whole of it. */
    stop() {
      on = false; round++;
      const out = { query: id && sent ? `&id=${id}&from=${sent}` : '', rest: since(id && sent ? sent : 0), whole: since(0) };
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
