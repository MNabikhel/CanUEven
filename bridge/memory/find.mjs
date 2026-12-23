// Which remembered sentences have to do with a question: those that share words with it (Chinese: two characters).
const STOP = new Set('the and for you your with that this what when where who how why was were are is am did does have has had about can could would will tell me my our his her their them they she him its it of to in on at a an i we be do'.split(' '));
export function words(text) {
  const out = new Set();
  for (const w of String(text).toLowerCase().match(/[\p{Script=Latin}\p{N}']{2,}/gu) ?? []) if (!STOP.has(w)) out.add(w.replace(/'s$/, '').replace(/(?<=\w{3})s$/, ''));
  for (const run of String(text).match(/\p{Script=Han}{2,}/gu) ?? []) for (let i = 0; i + 1 < run.length; i++) out.add(run.slice(i, i + 2));
  return out;
}
/** The few lines that fit best, oldest first. */
export function fitting(lines, question, most = 5) {
  const want = words(question);
  return lines.map((l) => ({ l, n: [...words(l.said)].filter((w) => want.has(w)).length })).filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || b.l.at - a.l.at).slice(0, most).map((x) => x.l).sort((a, b) => a.at - b.at);
}
