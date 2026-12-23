// A forgiving reading of badly typed words, for offering only: map.mjs finds the controls nearest a sentence in
// what mend() made of it. Nothing is ever carried out, kept or sent from these words.
//
// A word that is not known is taken for the known one that is one or two letters away (wrong, missing, one too many
// or two swapped), for two known words written together, or for the one it is the first half of.

const PLAIN = 'a i to of on in is it my me the and for how what when with you your not no do can at be or if up out off timer timers alarm remind reminder reminders shopping list milk eggs bread half hour hours minute minutes mins tomorrow today call'.split(' ');

/** Letters wrong, missing, one too many or two swapped; `most` + 1 when there are more than `most`. */
export function apart(a, b, most = 2) {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let older = [], last = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], older[j - 2] + 1);
    }
    [older, last] = [last, row];
  }
  return Math.min(last[b.length], most + 1);
}

/** mend(sentence) with the words of `texts` as the known ones; the more often a word is in them, the likelier. */
export function mender(texts) {
  const known = new Map(PLAIN.map((w) => [w, 1]));
  for (const t of texts) for (const w of String(t).toLowerCase().replace(/[’']/g, '').match(/[a-z]+/g) ?? []) known.set(w, (known.get(w) ?? 0) + 1);
  const best = (list, score) => list.map((w) => [w, score(w)]).sort((x, y) => x[1] - y[1] || known.get(y[0]) - known.get(x[0]))[0]?.[0];
  const near = (w, most) => best([...known.keys()].filter((k) => k.length > 2 && apart(w, k, most) <= most), (k) => apart(w, k, most) * 2 + (k[0] === w[0] ? 0 : 1));
  // "setatimer": the fewest known words that make it up, a single letter only for "a" and "i"
  const split = (w) => {
    const to = [[]];
    for (let end = 1; end <= w.length; end++) for (let from = 0; from < end; from++) {
      const piece = w.slice(from, end);
      if (to[from] && known.has(piece) && (piece.length > 1 || piece === 'a' || piece === 'i') && (!to[end] || to[from].length + 1 < to[end].length)) to[end] = [...to[from], piece];
    }
    return to[w.length]?.length <= 4 ? to[w.length].join(' ') : '';
  };
  const half = (w) => best([...known.keys()].filter((k) => k.startsWith(w)), (k) => k.length);
  const one = (w) => {
    if (known.has(w) || w.length < 3) return w;
    return near(w, 1) || (w.length > 4 && split(w)) || (w.length > 4 && near(w, 2)) || (w.length > 3 && half(w)) || w;
  };
  return (text) => String(text ?? '').normalize('NFKC').toLowerCase().replace(/[’']/g, '').replace(/[a-z]+/g, one);
}
