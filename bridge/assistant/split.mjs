// One sentence with several orders, taken apart: "put milk on my list and start the pasta timer".
// It only proposes. Whoever asks (index.mjs) takes a proposal only when every part is an order by itself, so
// "remind me to call Sam and send the slides" stays whole.
import { plain } from './phrases.mjs';

const JOINT = /\s*[,;.!?]\s+(?:and |then |and then |also )*|\s+(?:and then|and also|then|and)\s+|\s*[，。；！？]\s*(?:然后|然後|并且|並且|还有|還有|再|顺便|順便)*|(?:，)?(?:然后|然後|并且|並且|顺便|順便)/giu;
const MOST = 4;
/** Ways to take it apart, finest first: [[part, ...], ...], each with 2 to 4 parts in the order said. */
export function ways(text) {
  const s = String(text ?? '').trim(), cuts = [...s.matchAll(JOINT)].filter((m) => m.index > 0 && m.index + m[0].length < s.length).slice(0, 5);
  const out = [];
  for (let mask = (1 << cuts.length) - 1; mask > 0; mask--) {
    const used = cuts.filter((_, i) => mask & (1 << i));
    if (used.length >= MOST) continue;
    const parts = []; let at = 0;
    for (const m of used) { parts.push(s.slice(at, m.index)); at = m.index + m[0].length; }
    parts.push(s.slice(at));
    const clean = parts.map((p) => plain(p));
    if (clean.every((p) => p.length > 1)) out.push({ n: used.length, parts: parts.map((p) => p.trim()) });
  }
  return out.sort((a, b) => b.n - a.n).map((x) => x.parts);
}
