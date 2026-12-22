// An app's name as the speech recognition tends to write it: "Open dead board" is the app Day Board, 打开专注书
// is 专注树. Only names of apps that are there are ever compared, and only after "open" (features/glassapps.mjs).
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
function apart(a, b) {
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
