// An app's name as the speech recognition tends to write it: "Open dead board" is the app Day Board, 打开专注书
// is 专注树. Only names of apps that are there are ever
// compared, after "open" (features/glassapps.mjs) or where an app is surely talked about (talk/apps.mjs).
import { syllables } from '../features/readings.mjs';

const DIGITS = { 〇: 0, 零: 0, 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }, WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
/** 两小时计划 and 2小时计划 are one name. */
export const digits = (text) => text.replace(/[〇零一二两兩三四五六七八九]/g, (c) => DIGITS[c]);
const isHan = (text) => /\p{Script=Han}/u.test(text);

/** The syllables of a Chinese name, without tones, and with the pairs as one that are easily taken for each other (zh/z, ing/in). */
function spoken(text) {
  const plain = digits(text).replace(/\d/g, (d) => '〇一二三四五六七八九'[d]);
  return syllables(plain.replace(/[^\p{Script=Han}]/gu, '')).map((s) => (s ?? '?').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^([zcs])h/, '$1').replace(/ng$/, 'n'));
}
/** Two syllables that begin or end alike: xing and xin, shi and si, hua and hao; not zhou and tian. */
const close = (a, b) => { const [, a1, a2] = a.match(/^([^aeiouü]*)(.*)$/), [, b1, b2] = b.match(/^([^aeiouü]*)(.*)$/); return (a1 && a1 === b1) || a2 === b2; };
/** The words of an English name by their sounds: vowels alike, soft and hard pairs alike, nothing silent, nothing double. */
function sounded(text) {
  return text.toLowerCase().replace(/\d/g, (d) => ` ${WORDS[d]} `).replace(/[^a-z ]/g, '').split(/ +/).filter((w) => w && !/^(?:the|my|a)$/.test(w)).map((w) => w
    .replace(/^kn/, 'n').replace(/^wr/, 'r').replace(/^wh/, 'w').replace(/ph/g, 'f').replace(/igh/g, 'i').replace(/tch/g, 'ch').replace(/th/g, 't').replace(/dg/g, 'j').replace(/c(?=[eiy])/g, 's').replace(/ck|[cqg]/g, 'k')
    .replace(/x/g, 'ks').replace(/z/g, 's').replace(/d/g, 't').replace(/b/g, 'p').replace(/v/g, 'f').replace(/(.)e$/, '$1').replace(/(.)\1+/g, '$1'));
}
const run = (words) => words.join('').replace(/[aeiouyw]+/g, 'a').replace(/(.{1,3})\1+/g, '$1');      // "readerer" is a stutter of the recognition
/** "fo tree", "me pilot": every word begins like the one in the name, and one is there in full. */
const swallowed = (name, said) => name.length > 1 && name.length === said.length && said.every((w, i) => w.length > 1 && name[i].startsWith(w)) && said.some((w, i) => w.length > 2 && w === name[i]);
export function apart(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
/** How many sounds lie between a name and what was heard: 0 is the same to the ear. Infinity: something else. */
export function soundsApart(name, said) {
  if (isHan(name) !== isHan(said)) return Infinity;
  if (isHan(name)) {
    const a = spoken(name), b = spoken(said), off = a.length === b.length ? a.map((x, i) => [x, b[i]]).filter(([x, y]) => x !== y) : null;
    if (!off || a.length < 2) return Infinity;
    if (!off.length) return a.length === 2 ? 1 : 0;                  // two syllables are soon the same: 积分 is not surely 记分
    return a.length > 3 && off.length === 1 && close(...off[0]) ? 1 : Infinity;
  }
  const a = sounded(name), b = sounded(said), one = run(a), other = run(b);
  if (one.length === 4) return one === other ? 1 : Infinity;      // short: "square" is not surely Score
  if (one.length < 5 || one[0] !== other[0]) return Infinity;
  return Math.min(apart(one, other), swallowed(a, b) ? 1 : Infinity);
}

// ---- a name somewhere in a sentence (talk/apps.mjs) ---------------------------------------------
/** Lower case, one space, plain apostrophes. */
export const flat = (text) => String(text ?? '').normalize('NFKC').toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();
const FORMS = { 三: '[三3]', 两: '[两兩二2]', 二: '[二两兩2]', 一: '[一1]' }, SMALL = /^(?:the|my|our|this|that|it|up|a|of|and|in)$/;
const stem = (w) => (w.length > 4 ? w.replace(/(?:ing|er|e?s|e)$/, '') : w), ENDS = "(?:[a-z]?(?:ing|er|in'?|y)s?|e?s|e?r|e)?";
const wordsOf = (name) => flat(name).match(/[a-z0-9]+/g) ?? [];
const oneWord = (w, loose) => { const n = /^\d$/.test(w) ? Number(w) : WORDS.indexOf(w); return n >= 0 ? `(?:${WORDS[n]}|${n})` : loose && !SMALL.test(w) ? `${stem(w)}${ENDS}` : w; };
/** A name as a pattern. loose: "Speaking Timer", "Mind Reading" and "Promise" are Speaking Time, Mind Reader and Promises. */
const patterns = new Map();
const pattern = (name, loose) => { const key = `${loose} ${name}`; if (patterns.size > 2000) patterns.clear(); if (!patterns.has(key)) patterns.set(key, written(name, loose)); return patterns.get(key); };
const written = (name, loose) => (isHan(name) ? [...flat(name).replace(/[^\p{L}\p{N}]/gu, '')].map((c) => FORMS[c] ?? c).join('[ 的]?')
  : wordsOf(name).length ? `(?<![a-z0-9])${wordsOf(name).map((w) => oneWord(w, loose)).join("[ '-]?")}(?![a-z0-9])` : '') || null;
const namesOf = (a) => [a.name, a.zh?.name].filter(Boolean);
/** The apps named in a sentence, in the order they are said: [{ app, name, from, to, loose }]. Of names inside each other the longer one. */
export function namesIn(text, apps) {
  const all = [];
  for (const app of apps) for (const name of namesOf(app)) {
    for (const loose of [false, true]) {
      const p = pattern(name, loose), found = p ? [...text.matchAll(new RegExp(p, 'gu'))] : [];
      for (const m of found) all.push({ app, name, from: m.index, to: m.index + m[0].length, loose });
      if (found.length) break;
    }
  }
  return all.filter((x) => !all.some((y) => y !== x && y.from <= x.from && y.to >= x.to && (y.to - y.from > x.to - x.from || (x.loose && !y.loose)))).sort((a, b) => a.from - b.from);
}
/** "the habits thing", "the drawing one": the apps with these words in the name: { apps, whole: was every word there }.
 *  about: also in the line about the app ("the wheel one"), which is never whole. */
export function partly(phrase, apps, about = false) {
  const said = wordsOf(phrase).filter((w) => !SMALL.test(w));
  if (!said.length || said.every((w) => /^(?:next|last|first|other|same|look|new|old|right|wrong)$/.test(w))) return { apps: [], whole: false };
  const hits = (text) => { const words = wordsOf(text).filter((w) => !SMALL.test(w)); return said.filter((w) => words.some((n) => new RegExp(`^${oneWord(n, true)}$`).test(w) || (n.length > 4 && w.startsWith(n)))).length; };
  const best = (of) => { const n = apps.map((a) => hits(of(a))), most = Math.max(0, ...n); return { apps: most ? apps.filter((_, i) => n[i] === most) : [], whole: most === said.length }; };
  const named = best((a) => a.name);
  return named.apps.length || !about ? named : { ...best((a) => String(a.about ?? '').replace(/\b\p{L}{1,3}\b/gu, ' ')), whole: false };
}
/** The apps that sound like what was heard after "open the": "day for peace" was "Day Board, please". Only to be offered. */
export function nearly(phrase, apps) {
  const said = sounded(phrase);
  return apps.filter((a) => namesOf(a).some((n) => {
    if (isHan(n) || isHan(phrase)) return soundsApart(n, phrase) <= 1;
    const name = sounded(n);
    if (name.length < 2 || said.length < 2) return false;
    if (soundsApart(n, phrase) <= 1) return true;
    const alike = (whole) => apart(run(whole), run(said)) <= run(whole).length * 0.45;
    return run([name[0]]) === run([said[0]]) && (alike(name) || (said.length > 2 && alike([...name, 'pleas'])));
  }));
}
/** The same for a Chinese name written with other characters of the same sound, somewhere in a short piece: 记分版 is 记分板. */
export function namesLike(text, apps) {
  const all = [];
  if (!isHan(text) || text.length > 30) return all;
  for (const app of apps) for (const name of namesOf(app).filter((n) => isHan(n) && n.length > 2)) {
    for (let at = 0; at + name.length <= text.length; at++) if (soundsApart(name, text.slice(at, at + name.length)) === 0) { all.push({ app, name, from: at, to: at + name.length, loose: true }); break; }
  }
  return all.sort((a, b) => a.from - b.from);
}
/** "the meeting, pilot": a comma that the speech recognition put into a name is taken out. */
export const oneName = (text, apps) => (!/[a-z], [a-z]/.test(text) ? text : apps.reduce((t, a) => (wordsOf(a.name).length > 1 ? t.replace(new RegExp(`\\b${wordsOf(a.name).join(',? ')}\\b`, 'g'), (m) => m.replace(/,/g, '')) : t), text));
