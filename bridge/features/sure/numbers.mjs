// Numbers as people say them, and exact arithmetic with them. A number is a fraction of two
// whole numbers (BigInt), so 0.1 + 0.2 is 0.3 and a third stays a third until it is shown.
// Every reader here takes a whole phrase and answers null when any part of it is not understood.

const gcd = (a, b) => { a = a < 0n ? -a : a; while (b) [a, b] = [b, a % b]; return a; };
export function frac(n, d = 1n) {
  n = BigInt(n); d = BigInt(d);
  if (d < 0n) { n = -n; d = -d; }
  const g = gcd(n, d) || 1n;
  return { n: n / g, d: d / g };
}
export const add = (a, b) => frac(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a, b) => frac(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a, b) => frac(a.n * b.n, a.d * b.d);
export const div = (a, b) => frac(a.n * b.d, a.d * b.n);
export const less = (a, b) => a.n * b.d < b.n * a.d;
export const same = (a, b) => a.n === b.n && a.d === b.d;
export const isWhole = (a) => a.d === 1n;
export const toFloat = (a) => Number(a.n) / Number(a.d);
export const ZERO = frac(0), ONE = frac(1), HUNDRED = frac(100);
/** "12.50" as a fraction. */
export function fromDecimal(s) {
  const [whole, part = ''] = s.split('.');
  return frac(BigInt((whole || '0') + part), 10n ** BigInt(part.length));
}
/** Rounded to so many decimals, halves away from zero. */
export function round(a, places) {
  const p = 10n ** BigInt(places), n = a.n < 0n ? -a.n : a.n;
  const whole = (n * p * 2n + a.d) / (a.d * 2n);
  return frac(a.n < 0n ? -whole : whole, p);
}
export function roundUp(a, places) {
  const p = 10n ** BigInt(places);
  return frac((a.n * p + a.d - 1n) / a.d, p);
}
/** A number whose decimals end, with commas between thousands; at least `least` decimals. */
function decimals(a, least = 0) {
  let places = 0, p = 1n;
  while (p % a.d !== 0n) { places++; p *= 10n; }
  const n = (a.n < 0n ? -a.n : a.n) * (p / a.d);
  const s = String(n).padStart(places + 1, '0');
  const whole = s.slice(0, s.length - places).replace(/\B(?=(\d{3})+$)/g, ',');
  const part = s.slice(s.length - places).padEnd(least, '0');
  return `${a.n < 0n ? '-' : ''}${whole}${part ? `.${part}` : ''}`;
}
/** How many decimals leave `digits` figures that count (0.0033333, 3.333). */
const placesFor = (a, digits) => {
  const size = Math.floor(Math.log10(Math.abs(toFloat(a)) || 1));
  return Math.max(0, digits - 1 - size);
};
/** The number to show, and whether it is the exact one: { text, exact }. */
export function show(a, { places = 6, digits = 0, money = false } = {}) {
  const to = money ? 2 : digits ? placesFor(a, digits) : places;
  let r = round(a, to);
  if (!same(r, a) && !money && !digits) r = round(a, Math.max(4, placesFor(a, 4)));
  return { text: decimals(r, money && !isWhole(r) ? 2 : 0), exact: same(r, a) };
}
/** "2 1/2" for two and a half. */
export function asFraction(a) {
  const minus = a.n < 0n ? '-' : '', n = a.n < 0n ? -a.n : a.n, whole = n / a.d, rest = n % a.d;
  if (!rest) return `${minus}${whole}`;
  return `${minus}${whole ? `${whole} ` : ''}${rest}/${a.d}`;
}

// ---- English --------------------------------------------------------------------------
const ONES = { __proto__: null, zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { __proto__: null, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const SCALES = [['trillion', 10n ** 12n], ['billion', 10n ** 9n], ['million', 10n ** 6n], ['thousand', 1000n]];
const PARTS = { __proto__: null, half: 2, halves: 2, third: 3, thirds: 3, quarter: 4, quarters: 4, fourth: 4, fourths: 4, fifth: 5, fifths: 5, sixth: 6, sixths: 6,
  seventh: 7, sevenths: 7, eighth: 8, eighths: 8, ninth: 9, ninths: 9, tenth: 10, tenths: 10 };
const SIGNS = { '½': '1/2', '¼': '1/4', '¾': '3/4', '⅓': '1/3', '⅔': '2/3', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8' };

const DIGITS = /^(?:0|[1-9]\d{0,14}|[1-9]\d{0,2}(?:,\d{3}){1,4})(?:\.\d{1,10})?$|^\.\d{1,10}$/;
const digits = (s) => (DIGITS.test(s) ? fromDecimal(s.replace(/,/g, '')) : null);

function below100(w, i) {
  if (w[i] in TENS) return w[i + 1] in ONES && ONES[w[i + 1]] > 0 && ONES[w[i + 1]] < 10 ? [TENS[w[i]] + ONES[w[i + 1]], i + 2] : [TENS[w[i]], i + 1];
  return w[i] in ONES ? [ONES[w[i]], i + 1] : null;
}
function below1000(w, i) {
  const first = w[i] === 'a' && w[i + 1] === 'hundred' ? [1, i + 1] : below100(w, i);
  if (!first || w[first[1]] !== 'hundred' || first[0] === 0) return w[i] === 'a' ? null : first;
  let [n, at] = [first[0] * 100, first[1] + 1];
  const rest = below100(w, w[at] === 'and' ? at + 1 : at);
  return rest && rest[0] > 0 ? [n + rest[0], rest[1]] : [n, at];
}
function words(s) {
  const w = s.split(/[\s-]+/);
  let i = 0, total = 0n, limit = 10n ** 15n, any = false, hundreds = false;
  if (w[0] === 'hundred' || w[0] === 'thousand' || w[0] === 'million' || w[0] === 'billion') w.unshift('one');
  while (i < w.length && w[i] !== 'point') {
    const joined = any && w[i] === 'and';
    if (joined) i++;
    const group = w[i] === 'a' && SCALES.some(([name]) => name === w[i + 1]) ? [1, i + 1] : below1000(w, i);
    if (!group) return null;
    const scale = SCALES.find(([name]) => name === w[group[1]]);
    if (joined && (scale || group[0] >= 100)) return null;
    const size = scale ? scale[1] : 1n;
    if (size >= limit || hundreds || (any && group[0] === 0) || (group[0] === 0 && scale)) return null;
    if (group[0] >= 1000 && scale) return null;                          // "fifteen hundred thousand"
    if (any && !scale && group[0] >= 1000) return null;
    total += BigInt(group[0]) * size; limit = size; any = true; hundreds = !scale;
    i = group[1] + (scale ? 1 : 0);
  }
  if (w[i] !== 'point') return any ? frac(total) : null;
  const after = w.slice(i + 1).map((d) => (d in ONES && ONES[d] < 10 ? ONES[d] : /^\d$/.test(d) ? Number(d) : null));
  if (!after.length || after.length > 10 || after.includes(null)) return null;
  return fromDecimal(`${total}.${after.join('')}`);
}
function plain(s) {
  const d = digits(s);
  if (d) return d;
  const scaled = s.match(/^([\d.,]+) (hundred|thousand|million|billion|trillion)$/);
  if (scaled) {
    const n = digits(scaled[1]);
    return n && less(n, frac(1000000)) ? mul(n, scaled[2] === 'hundred' ? HUNDRED : frac(SCALES.find(([name]) => name === scaled[2])[1])) : null;
  }
  return words(s);
}
function part(s) {                                                       // less than one: "a half", "three quarters", "3/4"
  const slash = s.match(/^(\d{1,6})\/(\d{1,6})$/);
  if (slash) return /^0/.test(slash[1]) || /^0/.test(slash[2]) ? null : frac(slash[1], slash[2]);
  const said = s.match(/^(?:(.+?)[\s-]+)?([a-z]+)$/);
  if (!said || !Object.hasOwn(PARTS, said[2])) return null;
  const many = /(?:s|halves)$/.test(said[2]);
  if (!said[1]) return said[2] === 'half' ? frac(1, 2) : null;
  if (/^(?:an?|one|1)$/.test(said[1])) return many ? null : frac(1, PARTS[said[2]]);
  const n = many ? plain(said[1]) : null;
  return n && isWhole(n) && n.n > 0n && n.n < 100n ? frac(n.n, PARTS[said[2]]) : null;
}
/** A number said in English: "twenty-five", "2 and a half", "3.5 million", "minus 40", "a dozen". */
export function enNumber(text) {
  let s = String(text).trim().toLowerCase().replace(/[½¼¾⅓⅔⅛⅜⅝⅞]/g, (c) => ` ${SIGNS[c]}`).replace(/(\d)⁄(\d)/g, '$1/$2').replace(/\s+/g, ' ').trim();
  const minus = s.match(/^(?:minus |negative |[-−]\s?)(.+)$/);
  if (minus) { const n = /^(?:minus|negative|[-−])/.test(minus[1]) ? null : enNumber(minus[1]); return n && n.n > 0n ? frac(-n.n, n.d) : null; }
  const dozen = s.match(/^(?:(.+) )?dozen$/);
  if (dozen) {
    const n = !dozen[1] ? null : /^an?$/.test(dozen[1]) ? ONE : /^half an?$/.test(dozen[1]) ? frac(1, 2) : plain(dozen[1]);
    return n && less(n, frac(1000)) ? mul(n, frac(12)) : null;
  }
  const mixed = s.match(/^(.+?) and (.+)$/) ?? s.match(/^(\d+) (\d+\/\d+)$/);
  const whole = plain(s) ?? part(s);
  if (whole) return whole;
  if (!mixed) return null;
  for (let at = s.lastIndexOf(' and '); at > 0; at = -1) {               // "two and a half", "one hundred and two and a half"
    const n = plain(s.slice(0, at)), p = part(s.slice(at + 5));
    if (n && p && isWhole(n) && less(p, ONE)) return add(n, p);
  }
  const written = s.match(/^(\d+) (\d+\/\d+)$/);
  const n = written && plain(written[1]), p = written && part(written[2]);
  return n && p && n.n > 0n && less(p, ONE) ? add(n, p) : null;
}

const ORDINALS = { __proto__: null, first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12,
  thirteenth: 13, fourteenth: 14, fifteenth: 15, sixteenth: 16, seventeenth: 17, eighteenth: 18, nineteenth: 19, twentieth: 20, thirtieth: 30 };
/** "fifth", "5th", "twenty-first": the whole number, or null. */
export function enOrdinal(text) {
  const s = String(text).trim().toLowerCase();
  const d = s.match(/^([1-9]\d?)(st|nd|rd|th)$/);
  if (d) {
    const n = Number(d[1]), end = n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
    return d[2] === end ? n : null;
  }
  if (Object.hasOwn(ORDINALS, s)) return ORDINALS[s];
  const [tens, ones, more] = s.split(/[\s-]+/);
  return !more && tens in TENS && ORDINALS[ones] < 10 ? TENS[tens] + ORDINALS[ones] : null;
}

// ---- Chinese (simplified characters) ----------------------------------------------------
const HAN = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
export const ZH_NUM = '(?:[-负]?[\\d.,零〇一二两三四五六七八九十百千万亿点]+)';
function zhGroup(s) {                                                    // below ten thousand
  let total = 0, limit = 10000, i = 0, zero = false, any = false, lastUnit = 0;
  while (i < s.length) {
    if (s[i] === '零' || s[i] === '〇') { if (zero || !any) return null; zero = true; i++; if (i === s.length) return null; continue; }
    let n;
    if (s[i] === '十') { if (any && !zero) return null; n = 1; } else { n = HAN[s[i]]; if (!n) return null; i++; }
    const unit = { 千: 1000, 百: 100, 十: 10 }[s[i]] ?? 1;
    if (unit >= limit) return null;
    if (unit === 1 && i !== s.length) return null;
    if (unit === 1 && any && !zero && lastUnit >= 100) { if (s[i - 1] === '两') return null; n *= lastUnit / 10; }    // 三百五 is 350
    total += n * unit; limit = unit; lastUnit = unit; any = true; zero = false;
    if (unit > 1) i++;
  }
  return any ? total : null;
}
function zhWhole(s) {
  if (/^[零〇]$/.test(s)) return 0n;
  let total = 0n, rest = s, last = 0n;
  for (const [mark, size] of [['亿', 100000000n], ['万', 10000n]]) {
    const at = rest.indexOf(mark);
    if (at === -1) continue;
    const g = zhGroup(rest.slice(0, at).replace(/^[零〇]/, total ? '' : '零'));
    if (!g) return null;
    total += BigInt(g) * size; last = size; rest = rest.slice(at + 1);
  }
  if (!rest) return total || null;
  if (last && /^[一二三四五六七八九]$/.test(rest)) return total + BigInt(HAN[rest]) * (last / 10n);     // 一万二 is 12000
  const g = zhGroup(last ? rest.replace(/^[零〇]/, '') : rest);
  return g === null || g === 0 ? null : total + BigInt(g);
}
/** A number said in Chinese: 二十五, 三百五, 2.5万, 三分之二, 两点五, 负四十, 一半. */
export function zhNumber(text) {
  const s = String(text).replace(/\s+/g, '');
  if (/^[-−负]/.test(s)) { const n = /^.[-−负]/.test(s) ? null : zhNumber(s.slice(1)); return n && n.n > 0n ? frac(-n.n, n.d) : null; }
  if (s === '一半' || s === '半') return frac(1, 2);
  const of = s.match(/^(?:(.+)又)?(.+)分之(.+)$/);
  if (of) {
    const whole = of[1] ? zhNumber(of[1]) : ZERO, d = zhNumber(of[2]), n = zhNumber(of[3]);
    if (!whole || !d || !n || ![whole, d, n].every(isWhole) || d.n <= 0n || n.n <= 0n || (of[1] && n.n >= d.n)) return null;
    return add(whole, frac(n.n, d.n));
  }
  const slash = s.match(/^(\d{1,6})\/(\d{1,6})$/);
  if (slash) return part(s);
  const d = digits(s);
  if (d) return d;
  const scaled = s.match(/^([\d.,]+)([百千万亿])$/);
  if (scaled) { const n = digits(scaled[1]); return n && less(n, frac(1000000)) ? mul(n, frac({ 百: 100, 千: 1000, 万: 10000, 亿: 100000000 }[scaled[2]])) : null; }
  const point = s.match(/^(.+)点([零〇一二三四五六七八九]{1,10})$/);
  if (point) { const n = zhWhole(point[1]); return n === null ? null : fromDecimal(`${n}.${[...point[2]].map((c) => HAN[c]).join('')}`); }
  const n = zhWhole(s);
  return n === null ? null : frac(n);
}
/** 二〇二七 or 2027: a year. */
export function zhYear(s) {
  if (/^[1-9]\d{3}$/.test(s)) return Number(s);
  return /^[一二三四五六七八九][零〇一二三四五六七八九]{3}$/.test(s) ? Number([...s].map((c) => HAN[c]).join('')) : null;
}
