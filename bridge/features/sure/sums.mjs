// Sums, percentages, tips and splitting a bill. The whole sentence has to be understood, or the
// answer is null and the model gets the question. What could be read in two ways (the root of
// 16 plus 9; 20% of 80 plus 5) is left to the model, too.
import { frac, add, sub, mul, div, less, same, isWhole, toFloat, round, roundUp, show, asFraction, enNumber, enOrdinal, zhNumber, ZERO, ONE, HUNDRED } from './numbers.mjs';

// ---- money ------------------------------------------------------------------------------
// The sign goes in front, the word behind, as it was said: "20 pounds" can be money or weight.
const EN_MONEY = { dollar: '$', dollars: '$', buck: '$', bucks: '$', euro: '€', euros: '€', pound: ' pounds', pounds: ' pounds', yen: ' yen', yuan: ' yuan', rupees: ' rupees', francs: ' francs', pesos: ' pesos', kronor: ' kronor', kroner: ' kroner', won: ' won' };
const ZH_MONEY = { 元: '元', 块: '元', 块钱: '元', 人民币: '元', 元人民币: '元', 美元: '美元', 美金: '美元', 欧元: '欧元', 英镑: '英镑', 日元: '日元', 日圆: '日元', 港币: '港币', 港元: '港币', 台币: '台币', 新台币: '台币' };
const WHOLE_ONLY = new Set([' yen', '日元', ' won']);              // money without cents
const SIGN = { $: '$', '€': '€', '£': '£', '¥': '¥' };
const cents = (cur) => (WHOLE_ONLY.has(cur) ? 0 : 2);
export function priced(a, cur) {
  const minus = a.n < 0n ? '-' : '', r = round(a, cents(cur)), s = show(a.n < 0n ? frac(-r.n, r.d) : r, { money: true });
  return { text: cur in SIGN ? `${minus}${cur}${s.text}` : `${minus}${s.text}${cur}`, exact: same(r, a) };
}

/** A number, an amount of money or a percentage: { value, cur?, percent?, slash? }, or null. */
function enAmount(text) {
  const s = text.trim();
  const pct = s.match(/^(.+?)\s?(?:%|per\s?cent)$/);
  if (pct) { const value = enNumber(pct[1]); return value && value.n >= 0n ? { value, percent: true } : null; }
  const sign = s.match(/^(-?)([$€£¥])\s?([\d.,]+(?: (?:thousand|million|billion))?)$/);
  if (sign) { const value = enNumber(sign[3]); return value && { value: sign[1] ? frac(-value.n, value.d) : value, cur: sign[2] }; }
  const cent = s.match(/^(?:(.+?) (dollars?|euros?|pounds?) (?:and )?)?(.+?) (?:cents?|pence)$/);
  if (cent) {
    const c = enNumber(cent[3]), whole = cent[1] ? enNumber(cent[1] === 'a' ? 'one' : cent[1]) : null;
    if (!c || !isWhole(c) || c.n < 1n || c.n > 99n || !whole || !isWhole(whole) || whole.n < 0n) return null;
    return { value: add(whole, frac(c.n, 100)), cur: EN_MONEY[cent[2]] };
  }
  const word = s.match(/^(.+?) ([a-z]+)$/);
  if (word && Object.hasOwn(EN_MONEY, word[2])) { const value = enNumber(word[1] === 'a' ? 'one' : word[1]); return value && { value, cur: EN_MONEY[word[2]] }; }
  const value = enNumber(s);
  return value && { value, slash: /\d\/\d/.test(s), part: /\/|hal(?:f|ves)|quarter|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|[½¼¾⅓⅔⅛⅜⅝⅞]/.test(s) };
}
function zhAmount(text) {
  const s = text.trim();
  const pct = s.match(/^(.+)%$/) ?? s.match(/^百分之(.+)$/);
  if (pct) { const value = zhNumber(pct[1]); return value && value.n >= 0n ? { value, percent: true } : null; }
  const sign = s.match(/^([$€£¥])([\d.,]+)$/);
  if (sign) { const value = zhNumber(sign[2]); return value && { value, cur: sign[1] }; }
  const jiao = s.match(/^(.+)块([一二三四五六七八九1-9])(?:毛|角)?$/);
  if (jiao) { const whole = zhNumber(jiao[1]); return whole && isWhole(whole) && whole.n > 0n ? { value: add(whole, div(zhNumber(jiao[2]), frac(10))), cur: '元' } : null; }
  const word = s.match(/^([\d.,零〇一二两三四五六七八九十百千万亿点]+)(.+)$/);
  if (word && Object.hasOwn(ZH_MONEY, word[2])) { const value = zhNumber(word[1]); return value && { value, cur: ZH_MONEY[word[2]] }; }
  const value = zhNumber(s);
  return value && { value, slash: /\d\/\d/.test(s), part: /分之|\/|半/.test(s) };
}
const told = (a) => (a.cur ? (priced(a.value, a.cur).exact ? priced(a.value, a.cur).text : a.cur in SIGN ? `${a.cur}${show(a.value).text}` : `${show(a.value).text}${a.cur}`) : a.percent ? `${show(a.value).text}%` : a.part || !show(a.value).exact ? asFraction(a.value) : show(a.value).text);

// ---- a sum of any length ------------------------------------------------------------------
const TOO_BIG = 10n ** 24n;
const fits = (a) => a && (a.n < 0n ? -a.n : a.n) < TOO_BIG * a.d && a.d < TOO_BIG;
function power(a, b) {
  if (!isWhole(b) || b.n < 0n || b.n > 100n || (same(a, ZERO) && b.n === 0n)) return null;
  let r = ONE;
  for (let i = 0n; i < b.n; i++) { r = mul(r, a); if (!fits(r)) return null; }
  return r;
}
/** The nth root: { value, exact }. */
function root(a, n) {
  if (a.n < 0n) return null;
  const of = (x) => { const g = BigInt(Math.round(Number(x) ** (1 / n))); return g ** BigInt(n) === x ? g : null; };
  const top = of(a.n), bottom = of(a.d);
  if (top !== null && bottom !== null) return { value: frac(top, bottom), exact: true };
  const f = n === 2 ? Math.sqrt(toFloat(a)) : Math.cbrt(toFloat(a));
  if (!Number.isFinite(f) || f > 1e9 || f < 1e-3) return null;
  return { value: frac(BigInt(Math.round(f * 1e6)), 1000000n), exact: false };
}

/** One piece between two signs. { value, cur?, percent?, text, closed? }: closed when a sign after
 *  it could be read two ways. */
function piece(s, zh) {
  s = s.trim();
  const amount = zh ? zhAmount : enAmount;
  const a = amount(s);
  if (a) return { ...a, text: told(a) };
  const rooted = zh ? (s.match(/^(.+)的()(平方|立方)根$/) ?? s.match(/^(?:根号)(.+)()$/)) : s.match(/^(?:the )?(?:(square|cube) )root of (.+)$/);
  if (rooted) {
    const inner = amount(zh ? rooted[1] : rooted[2]), n = (zh ? rooted[3] === '立方' : rooted[1] === 'cube') ? 3 : 2;
    if (!inner || inner.cur || inner.percent) return null;
    const r = root(inner.value, n);
    return r && { ...r, closed: true, text: `${n === 3 ? '³' : ''}√${inner.part ? `(${told(inner)})` : told(inner)}` };
  }
  const bang = zh ? s.match(/^(.+)的阶乘$/) : s.match(/^(.+) factorial$/);
  if (bang) {
    const n = amount(bang[1]);
    if (!n || n.cur || n.percent || !isWhole(n.value) || n.value.n < 0n || n.value.n > 20n) return null;
    let r = ONE; for (let i = 2n; i <= n.value.n; i++) r = mul(r, frac(i));
    return { value: r, closed: true, text: `${told(n)}!` };
  }
  const of = zh ? s.match(/^(.+)的(百分之.+|[\d.]+%|.+分之.+|一半)$/) : s.match(/^(.+?) of (.+)$/);
  if (of) {
    const share = amount(zh ? of[2] : of[1].replace(/^half$/, 'a half').replace(/^(third|quarter|fifth|tenth)$/, 'a $1')), whole = amount(zh ? of[1] : of[2]);
    if (!share || !whole || whole.percent || !(share.percent || (share.part && less(share.value, ONE)))) return null;
    const value = mul(share.percent ? div(share.value, HUNDRED) : share.value, whole.value);
    return { value, cur: whole.cur, closed: true, text: zh ? `${told(whole)} × ${told(share)}` : `${told(share)} of ${told(whole)}` };
  }
  return null;
}

function calculate(tokens, zh) {
  let at = 0, count = 0, exact = true, unclear = false, fractions = false;
  const eat = () => {
    let t = tokens[at++];
    if (t === '(') {
      const inner = sum();
      if (!inner || tokens[at++] !== ')') return null;
      return raised({ ...inner, text: `(${inner.text})`, closed: false });
    }
    if (typeof t !== 'string' || '+−×÷^)'.includes(t)) return null;
    const p = piece(t, zh);
    if (!p) return null;
    if (p.exact === false) exact = false;
    if (p.part) fractions = true;
    if (p.closed && at < tokens.length && tokens[at] !== ')') unclear = true;
    return raised(p);
  };
  const raised = (p) => {
    if (tokens[at] !== '^') return p;
    at++;
    const e = piece(tokens[at++] ?? '', zh);
    if (!e || p.cur || p.percent || e.cur || e.percent || e.slash || p.slash || tokens[at] === '^') return null;
    if (p.value.n < 0n && !p.text.startsWith('(')) return null;           // is minus three squared 9 or -9?
    const value = power(p.value, e.value);
    count++;
    return value && { value, text: `${p.text}${e.text === '2' ? '²' : e.text === '3' ? '³' : `^${e.text}`}` };
  };
  const product = () => {
    let a = eat();
    while (a && (tokens[at] === '×' || tokens[at] === '÷')) {
      const op = tokens[at++], b = eat();
      if (!b || (a.percent && b.percent) || a.closed || (b.closed && op === '÷')) return null;
      if (op === '÷' && b.slash) return null;                             // 12 ÷ 3/4: which first?
      const x = a.percent ? div(a.value, HUNDRED) : a.value, y = b.percent ? div(b.value, HUNDRED) : b.value;
      if (op === '÷' && y.n === 0n) return { zero: true };
      if (op === '×' ? a.cur && b.cur : b.cur && b.cur !== a.cur) return null;
      const value = op === '×' ? mul(x, y) : div(x, y);
      if (!fits(value)) return null;
      count++;
      a = { value, cur: op === '×' ? a.cur ?? b.cur : b.cur ? undefined : a.cur, text: `${a.text} ${op} ${b.value.n < 0n ? `(${b.text})` : b.text}` };
    }
    return a;
  };
  const sum = () => {
    let a = product();
    while (a && !a.zero && (tokens[at] === '+' || tokens[at] === '−')) {
      const op = tokens[at++], b = product();
      if (!b || b.zero) return b;
      if (b.percent && !a.percent) {                                      // 80 + 15% is 92, but only on its own
        if (count || at < tokens.length) return null;
        b.value = div(mul(a.value, b.value), HUNDRED); b.cur = a.cur;
      } else if (Boolean(a.percent) !== Boolean(b.percent)) return null;
      if (a.cur !== b.cur) return null;
      count++;
      a = { value: op === '+' ? add(a.value, b.value) : sub(a.value, b.value), cur: a.cur, percent: a.percent && b.percent, text: `${a.text} ${op} ${b.value.n < 0n ? `(${b.text})` : b.text}` };
    }
    return a;
  };
  const r = sum();
  if (r?.zero) return at === tokens.length || !tokens.slice(at).some((t) => t === ')') ? { zero: true } : null;
  if (!r || at !== tokens.length || unclear || !fits(r.value)) return null;
  return { ...r, count, exact, fractions };
}

const DIVIDED_BY_ZERO = { en: 'Nothing can be divided by zero.', zh: '任何数都不能除以零。' };
/** What a result is called in the next sum ("times three"): "120", "$18.69", "3 1/3" for 10 ÷ 3; '' when it is not exact. */
function carry(r) {
  if (r.percent || r.exact === false) return '';
  if (r.cur) return priced(r.value, r.cur).text;
  return show(r.value).exact ? show(r.value).text : r.value.d < 1000n ? asFraction(r.value) : '';
}
/** A result as an answer: { text, on }. A sum too long for one line of the glasses has its result first. */
function result(r) {
  const text = line(r), long = r.text.length > 70 && text.slice(r.text.length + 1);
  return { text: long ? `${long}\n${r.text}` : text, on: carry(r) };
}
/** The line for a result: "15 × 8 = 120". */
function line(r) {
  const s = r.cur ? priced(r.value, r.cur) : r.percent ? { ...show(r.value), text: `${show(r.value).text}%` } : show(r.value);
  if (r.fractions && !r.cur && !isWhole(r.value) && !s.exact && r.value.d < 1000n) return `${r.text} = ${asFraction(r.value)} ≈ ${s.text}`;
  return `${r.text} ${s.exact && r.exact !== false ? '=' : '≈'} ${s.text}`;
}

// a vehicle, a plank, a relay race, screens, a telephone number
const NAMES = /^(?:[24][x×]4|4[x×]100|\d{3,4}[x×](?:480|600|720|768|800|900|1024|1050|1080|1200|1440|1600|2160|4320)|\d{3}-\d{4}|24\/7|9\/11|7\/11)$/;

/** Signs said as words become one character each. Answers the pieces, and whether a sign was
 *  squeezed between two numbers ("9/11", "4x4", "9-11"), which is often a name and not a sum. */
function split(text, zh) {
  let s = ` ${text} `;
  if (zh) {
    s = s.replace(/乘以|乘上|乘/g, '×').replace(/除以/g, '÷').replace(/加上|加/g, '+').replace(/减去|减/g, '−')
      .replace(/的平方(?!根)/g, '^2').replace(/的立方(?!根)/g, '^3').replace(/的([\d零一二两三四五六七八九十]+)次方/g, '^$1').replace(/除/g, '?');
  } else {
    s = s.replace(/ (?:multiplied by|times) /g, ' × ').replace(/ divided by /g, ' ÷ ').replace(/ (?:plus|added to) /g, ' + ').replace(/ (?:minus|take away) (?=\S)/g, ' − ')
      .replace(/ to the power of /g, ' ^ ').replace(/ to the ([a-z\d-]+)(?: power)? /g, (m, w) => (enOrdinal(w) ? ` ^ ${enOrdinal(w)} ` : m)).replace(/ squared /g, ' ^ 2 ').replace(/ cubed /g, ' ^ 3 ')
      .replace(/ x /g, ' × ');
  }
  // 9-1-1, 1-800-273-8255, 4-3-3, 2026-12-21, 24 / 7: numbers with a hyphen or a stroke between them are names more often than sums
  const stripped = s.replace(/\s+/g, ''), tight = /\d[x-]\d/.test(s) || /^\d+(?:\/\d+)+$/.test(stripped);
  const name = (s.match(/\d-(?=\d)/g) ?? []).length > 1 || /^\d+\/\d+\/\d+/.test(stripped) || NAMES.test(text.replace(/\s+/g, '')) || (/^[12]\d{3}-[12]\d{3}$/.test(stripped) && stripped.slice(0, 4) < stripped.slice(5));
  s = s.replace(/²/g, '^2').replace(/³/g, '^3').replace(/(\d)x(?=\d)/g, '$1×').replace(/\*/g, '×').replace(/ \/ /g, ' ÷ ')
    .replace(/([\d)%])\s*[-–−]\s*(?=[\d($€£¥.])/g, '$1 − ').replace(/([\d)])\/(?=\()|(\))\/(?=\d)/g, '$1$2÷');
  const tokens = s.split(/([+−×÷^()])/).map((t) => t.trim()).filter(Boolean);
  // a minus in front of a number belongs to it
  for (let i = 0; i < tokens.length; i++) if (tokens[i] === '−' && (i === 0 || '+−×÷^('.includes(tokens[i - 1])) && tokens[i + 1] && !'+−×÷^()'.includes(tokens[i + 1])) tokens.splice(i, 2, `-${tokens[i + 1]}`);
  return { tokens, tight, name };
}
/** strong: the words around it say that this is a sum ("calculate", "how much is", "= ?"). */
function expression(text, { zh = false, strong = false } = {}) {
  const { tokens, tight, name } = split(text, zh);
  if (tokens.length > 60 || name) return null;
  // a range: "10 - 20 percent of 100"
  if (/\d ?- ?\d+ ?(?:%|per ?cent) of/.test(text)) return null;
  const r = calculate(tokens, zh);
  if (!r) return null;
  if (r.zero) return { text: DIVIDED_BY_ZERO[zh ? 'zh' : 'en'], plain: true };
  if (!r.count && !r.closed) return r.slash && strong && /^\d+\/\d+$/.test(text) ? expression(text.replace('/', ' / '), { zh, strong }) : null;     // only a number: nothing to work out
  if (tight && !strong && !r.closed && tokens.every((t) => !/^[+()^]$/.test(t))) return null;
  // 三加五的平方: of five, or of eight?
  if (zh && /^[^的]*(?:[加减乘除+\-−×x*/÷])[^的]*的(?:平方|立方|.{1,3}次方)/.test(text.replace(/^[^的]*的平方根/, ''))) return null;
  return result(r);
}

// ---- tips, discounts, splitting -------------------------------------------------------------
const pct = (p, a) => div(mul(a, p), HUNDRED);
const w = (zh, en, cn) => (zh ? cn : en);
/** "$120 ÷ 4 = $30 each": rounded up to the cent, so that the shares cover the bill. */
function shares(b, people, zh) {
  const cur = b.cur || '', exact = div(b.value, frac(people)), up = roundUp(exact, cents(cur)), even = same(up, exact), text = priced(up, cur).text;
  return { text: `${priced(b.value, cur).text} ÷ ${people} ${even ? '=' : '≈'} ${text}${w(zh, ' each', '（每人）')}${even ? '' : w(zh, ', rounded up', '，向上进位')}`, on: text };
}
/** A tip or a tax. What was asked for stands on the first line: the share, the tip, or (whole) the bill with it. */
function tip(bill, percent, people, zh, name, whole = false) {
  const cur = bill.cur || '', extra = pct(percent.value, bill.value), total = add(bill.value, extra), all = round(total, cents(cur)), sum = priced(total, cur), part = priced(extra, cur);
  const lines = whole ? [`${told(bill)} + ${told(percent)} ${name} ${sum.exact ? '=' : '≈'} ${sum.text}`, `${w(zh, name.charAt(0).toUpperCase() + name.slice(1), name)}${w(zh, ': ', '：')}${part.text}`]
    : [`${told(percent)} of ${told(bill)} ${part.exact ? '=' : '≈'} ${part.text} ${name}`, `Total: ${sum.text}`];
  if (!people) return { text: lines.join('\n'), on: sum.text };
  const exact = div(all, frac(people)), up = roundUp(exact, cents(cur)), each = priced(up, cur).text;
  return { text: [`${each} each${same(up, exact) ? '' : ', rounded up'}`, ...lines, `${sum.text} ÷ ${people} people`].join('\n'), on: each };
}
function tipTable(bill, people, zh) {
  const lines = [15, 18, 20].map((p) => {
    const t = pct(frac(p), bill.value), total = round(add(bill.value, t), cents(bill.cur)), cur = bill.cur || '';
    const each = people ? w(zh, `, ${priced(roundUp(div(total, frac(people)), cents(cur)), cur).text} each`, `，每人 ${priced(roundUp(div(total, frac(people)), cents(cur)), cur).text}`) : '';
    return `${p}%${w(zh, ': ', '：')}${priced(t, cur).text}${w(zh, ', total ', '，共 ')}${priced(total, cur).text}${each}`;
  });
  return { text: `${w(zh, `Tip on ${told(bill)}${people ? ` for ${people}` : ''}`, `${told(bill)} 的小费${people ? `，${people} 人` : ''}`)}\n${lines.join('\n')}` };
}
function off(price, percent, zh) {
  if (less(HUNDRED, percent.value)) return null;
  const saved = pct(percent.value, price.value), now = sub(price.value, saved), cur = price.cur;
  const s = cur ? priced(now, cur) : show(now), v = cur ? priced(saved, cur) : show(saved);
  return { text: `${told(price)} − ${told(percent)} ${s.exact ? '=' : '≈'} ${s.text}\n${w(zh, 'You save ', '省 ')}${v.text}`, on: carry({ value: now, cur }) };
}
/** Positive money, or a bare number where the sentence says what it is. */
const bill = (s, amount) => { const a = amount(s); return a && !a.percent && a.value.n > 0n && !a.part ? a : null; };
const percent = (s, amount) => { const a = amount(/%|cent|百分之/.test(s) ? s : `${s}%`); return a?.percent && !less(frac(1000), a.value) ? a : null; };
const PEOPLE = '(?: (?:people|persons|of us|friends|guests|ways|diners))?';
function heads(s) {
  const n = enNumber(s.replace(/^the /, ''));
  return n && isWhole(n) && n.n > 1n && n.n <= 100n ? Number(n.n) : 0;
}

/** A part of a whole as a percentage. */
function percentage(q) {
  const all = mul(q, HUNDRED), r = show(all, { places: 2 });
  return r.exact ? r : show(all, { digits: 4 });
}
/** The named pieces of the first of these patterns that fits the whole sentence, or null. */
export function first(s, ...patterns) {
  for (const p of patterns) { const m = s.match(new RegExp(`^${p}$`)); if (m) return m.groups ?? {}; }
  return null;
}

/** An English sentence without its question words. strong: see expression(). */
export function enSum(s, { strong = false } = {}) {
  const A = enAmount;
  let m;
  const list = (t) => {
    if (/(?<!\d)\d{3},\d{3}/.test(t)) return null;                        // 100,200 and 300: two numbers or three?
    const parts = t.split(/\s*,(?!\d{3}(?!\d))\s*(?:and )?/).flatMap(alone);
    return parts.length > 1 && parts.length <= 30 && parts.every((p) => p && !p.percent && p.cur === parts[0].cur) ? parts : null;
  };
  /** "2 and a half and 4": the numbers in it, or [null] when the "and" could belong to a number or not. */
  const alone = (t) => {
    const words = t.split(' and '), ways = [];
    const go = (i, got) => { if (i === words.length) ways.push(got); for (let n = i + 1; n <= words.length && ways.length < 2; n++) { const p = A(words.slice(i, n).join(' and ')); if (p && !(i && n === i + 1 && /^(?:an? (?:half|quarter|third)|three quarters|two thirds)$/.test(words[i]))) go(n, [...got, p]); } };
    if (words.length > 8) return [null];
    go(0, []);
    return ways.length === 1 ? ways[0] : [null];
  };
  if ((m = s.match(/^(?:the )?(average|mean|sum|total|product|difference|median) (?:of|between) (.+)$/))) {
    const parts = list(m[2]);
    if (!parts) return null;
    const all = parts.reduce((t, p) => add(t, p.value), ZERO), cur = parts[0].cur, texts = parts.map(told);
    if (m[1] === 'average' || m[1] === 'mean') return result({ value: div(all, frac(parts.length)), cur, text: `(${texts.join(' + ')}) ÷ ${parts.length}` });
    if (m[1] === 'sum' || m[1] === 'total') return result({ value: all, cur, text: texts.join(' + ') });
    if (m[1] === 'median') return null;
    if (m[1] === 'product') { const value = parts.reduce((t, p) => mul(t, p.value), ONE); return cur || !fits(value) ? null : result({ value, text: texts.join(' × ') }); }
    // 911 and 999, a 737 and a 747, 1040 and 1099: what is different about them is not a sum
    if (parts.length !== 2 || (!cur && !strong)) return null;
    const [a, b] = less(parts[0].value, parts[1].value) ? [parts[1], parts[0]] : parts;
    return result({ value: sub(a.value, b.value), cur, text: `${told(a)} − ${told(b)}` });
  }
  if ((m = s.match(/^(multiply|divide|add|subtract) (.+?) (by|and|to|from|with|into) (.+)$/))) {
    const [, op, x, word, y] = m;
    // "multiply 2 plus 3 by 4" needs brackets that nobody says
    const single = !/\S (?:plus|minus|times|x|[-+*/×÷]) \S|divided|multiplied|\d[-+*×÷]\d/.test(`${x} ; ${y}`);
    if (!single || (op === 'divide' && word === 'into')) return null;
    if (op === 'divide' && word === 'by') { const r = expression(`${x} divided by ${y}`, { strong: true }); if (r) return r; }
    if (op === 'multiply' && /by|and|with/.test(word)) return expression(`${x} times ${y}`, { strong: true });
    if (op === 'subtract' && word === 'from') return /%|cent/.test(x) ? null : expression(`${y} minus ${x}`, { strong: true });
    if (op === 'add' && word === 'and') { const parts = list(`${x} and ${y}`); return parts ? result({ value: parts.reduce((t, p) => add(t, p.value), ZERO), cur: parts[0].cur, text: parts.map(told).join(' + ') }) : null; }
    if (op === 'add' && word === 'to') {
      const taxed = x.match(/^(.+?)(?: (?:sales )?(tax|vat|tip|gst))?$/);
      const p = /%|cent/.test(x) ? percent(taxed[1], A) : null, b = bill(y, A);
      if (p) return b && (taxed[2] ? tip(b, p, 0, false, taxed[2], true) : expression(`${y} plus ${taxed[1]}`, { strong: true }));
      return expression(`${y} plus ${x}`, { strong: true });
    }
    if (op !== 'divide') return null;
  }
  // percentages
  const PCT = '(?:percent|percentage|per cent)', SHARE = '.+?(?:%|per\\s?cent)', TAX = '(?:sales )?tax|vat|gst|service(?: charge)?', MEAL = '(?: (?:bill|tab|check|meal|dinner|lunch))?';
  if ((m = first(s, `(?:what )?${PCT} of (?<whole>.+?) (?:is|are) (?<part>.+)`, `(?:what )?${PCT} (?:is|are) (?<part>.+?) (?:out )?of (?<whole>.+)`, `(?<part>.+?) (?:is|are) what ${PCT} of (?<whole>.+)`,
    `(?<part>.+?) (?:out of|of) (?<whole>.+?) (?:as|in) (?:an? )?${PCT}`, `(?<part>.+?) as (?:an? )?${PCT} of (?<whole>.+)`))) {
    const part = A(m.part), whole = A(m.whole);
    if (!part || !whole || part.percent || whole.percent || part.cur !== whole.cur || whole.value.n <= 0n || part.value.n < 0n) return null;
    const r = percentage(div(part.value, whole.value));
    return { text: `${told(part)} ÷ ${told(whole)} ${r.exact ? '=' : '≈'} ${r.text}%` };
  }
  if ((m = first(s, `(?:the )?${PCT} (?:change|increase|decrease|rise|drop) (?:from|between) (?<a>.+?) (?:to|and) (?<b>.+)`))) {
    const a = A(m.a), b = A(m.b);
    if (!a || !b || a.percent || b.percent || a.cur !== b.cur || a.value.n <= 0n) return null;
    const change = div(sub(b.value, a.value), a.value), r = percentage(change);
    return { text: `${told(a)} to ${told(b)}: ${r.exact ? '' : '≈ '}${change.n > 0n ? '+' : ''}${r.text}%` };
  }
  if ((m = first(s, `(?<p>${SHARE}) off (?:of )?(?:an? |the |my )(?<price>[$€£][\\d.,]+) [a-z]+`, `(?:an? )?(?<p>${SHARE}) (?:off|discount on|off of) (?:of )?(?<price>.+)`, `(?<price>.+?) (?:with|at|after|minus|less) (?:an? )?(?<p>${SHARE}) (?:off|discount)`, '(?<p>half) off (?<price>.+)'))) {
    const p = m.p === 'half' ? percent('50%', A) : percent(m.p, A), b = bill(m.price, A);
    return p && b && off(b, p, false);
  }
  if ((m = first(s, `(?<how>increase|raise|decrease|reduce|lower) (?<a>.+?) by (?<p>${SHARE})`, `(?<a>.+?) (?<how>increase|raise|decrease|reduce)d by (?<p>${SHARE})`, `(?<p>${SHARE}) (?<how>more|less) than (?<a>.+)`))) {
    return percent(m.p, A) && bill(m.a, A) ? expression(`${m.a} ${/^(?:increase|raise|more)$/.test(m.how) ? 'plus' : 'minus'} ${m.p}`, { strong: true }) : null;
  }
  // tips and tax, perhaps shared: "... split 3 ways", "... between 4 people"
  const shared = first(s, `(?<rest>.+?)(?: and)?(?: (?:split|divided|shared|splitting(?: it| the bill)?|split it))?(?: (?:between|among|amongst|by|for))? (?:the )?(?<n>[a-z\\d-]+) (?:ways|people|persons|friends|of us)`,
    '(?<rest>.+?)(?: and)? (?:split|divided|shared) (?:between|among|amongst) (?<n>[a-z\\d-]+)');
  const people = shared ? heads(shared.n) : 0, rest = people ? shared.rest : s;
  if ((m = first(rest, `(?:the |an? )?(?:(?<p>${SHARE}) )?(?<what>tip|gratuity|${TAX}) (?:on|for|of) (?:the |an? )?(?<b>.+?)${MEAL}`, `(?:an? )?(?:good|fair|normal|usual|standard|reasonable) (?<what>tip) (?:on|for) (?:the |an? )?(?<b>.+?)${MEAL}`, `how much (?:should (?:i|we) |do (?:i|we) |to )?(?<what>tip) (?:should (?:i|we) (?:leave|give) )?(?:on|for) (?:the |an? )?(?<b>.+?)${MEAL}`, `(?<what>tip) (?<p>${SHARE}) on (?:an? )?(?<b>.+?)${MEAL}`,
    `(?:an? )?(?<b>.+?)${MEAL} (?:plus|with|and) (?:an? )?(?<p>${SHARE}) (?<what>tip|gratuity|${TAX})`))) {
    const b = bill(m.b, A), p = m.p && percent(m.p, A);
    if (b && p) return tip(b, p, people, false, m.what, / (?:plus|with|and) (?:an? )?[^ ]+ ?(?:percent|per cent)? (?:tip|gratuity|sales|tax|vat|gst|service)/.test(rest));
    if (b && !m.p && /^(?:tip|gratuity)$/.test(m.what)) return tipTable(b, people, false);
  }
  // splitting. "Split sixty four ways": sixty by four, or sixty-four?
  if (/(?:ty|hundred|thousand)[ -](?:one|two|three|four|five|six|seven|eight|nine) (?:ways|people|persons)/.test(s)) return null;
  if ((m = first(s, `(?:split|divide|share) (?:the |an? )?(?<b>.+?)(?: (?:bill|tab|check))? (?:(?:evenly |equally )?(?:between|among|amongst|by) )?(?:the )?(?<n>[a-z\\d-]+)${PEOPLE}(?: (?:evenly|equally))?(?: (?:with|plus|and|including|adding) (?:an? )?(?<p>${SHARE}) (?<what>tip|gratuity|tax))?`,
    `(?:an? )?(?<b>.+?)(?: (?:bill|tab|check))? (?:(?:split|shared) (?:(?:evenly |equally )?(?:between|among|amongst|by) )?|divided (?:evenly |equally )?(?:between|among|amongst) )(?<n>[a-z\\d-]+)${PEOPLE}`))) {
    const n = heads(m.n), b = bill(m.b, A);
    if (!n || !b) return null;
    if (m.p) { const p = percent(m.p, A); return p && tip(b, p, n, false, m.what, true); }
    return shares(b, n, false);
  }
  // the rest of a division, and how often one number goes into another
  if ((m = first(s, '(?:the )?(?<rest>remainder) (?:of|when) (?<a>.+?) (?:is )?divided by (?<b>.+)', '(?<a>.+?) (?<rest>mod(?:ulo)?) (?<b>.+)', '(?:how many times|how often) does (?<b>.+?) go into (?<a>.+)'))) {
    const a = A(m.a), b = A(m.b);
    if (!a || !b || a.cur || b.cur || a.percent || b.percent || !isWhole(a.value) || !isWhole(b.value) || a.value.n < 0n || b.value.n <= 0n) return null;
    const left = a.value.n % b.value.n;
    return { text: `${told(a)} ÷ ${told(b)} = ${show(frac(a.value.n / b.value.n)).text}${left || m.rest ? `, remainder ${left}` : ''}` };
  }
  return expression(s, { strong });
}

/** A Chinese sentence (simplified) without its question words. asked: it had some. */
export function zhSum(text, { asked = false } = {}) {
  const s = text.replace(/\s+/g, ''), A = zhAmount;
  let m;
  const fold = (t) => { const d = t.match(/^([一二三四五六七八九1-9])([一二三四五六七八九\d])?$/); if (!d) return null; const v = (c) => Number(zhNumber(c).n); return frac(v(d[1]) * 10 + (d[2] ? v(d[2]) : 0), 100); };
  if ((m = s.match(/^(.+?)(?:的(?:东西|商品|衣服))?打(.{1,2})折(?:后|之后|以后)?$/))) {
    const b = bill(m[1], A), f = fold(m[2]);
    if (!b || !f) return null;
    const now = mul(b.value, f), say = (a) => (b.cur ? priced(a, b.cur) : show(a)), r = say(now);
    return { text: `${told(b)} × ${show(f).text} ${r.exact ? '=' : '≈'} ${r.text}\n省 ${say(sub(b.value, now)).text}` };
  }
  if ((m = s.match(/^(.+?)(?:的)?(?:账单)?[,，]?(?:加|付|给)?(百分之.+?|[\d.]+%)的?小费$/))) { const b = bill(m[1], A), p = percent(m[2], A); return b && p && tip(b, p, 0, true, '小费', true); }
  if ((m = s.match(/^(.+?)[,，]?(?:由|让|给)?([\d一二两三四五六七八九十]+)(?:个人|人|位)(?:平分|平摊|均摊|分摊|分|AA|aa)[,，]?(?:每(?:个)?人(?:要)?(?:付|出|给)?)?$/))) {
    const b = bill(m[1], A), n = zhNumber(m[2]);
    return b && n && n.n > 1n && n.n <= 100n ? shares(b, Number(n.n), true) : null;
  }
  if ((m = s.match(/^(.+?)(?:是|占)(.+?)的百分之$/))) {
    const a = A(m[1]), b = A(m[2]);
    if (!a || !b || a.percent || b.percent || a.cur !== b.cur || b.value.n <= 0n || a.value.n < 0n) return null;
    const r = percentage(div(a.value, b.value));
    return { text: `${told(a)} ÷ ${told(b)} ${r.exact ? '=' : '≈'} ${r.text}%` };
  }
  const bare = /^[\d.\s()+*×÷\-−/=^%]+$/.test(s) || /^\d[\d.]*(?:(?:加上?|减去?|乘以?|除以)\d[\d.]*)+$/.test(s);
  if (!asked && !bare) return null;                                       // 一加12 on its own is a telephone
  return expression(s, { zh: true, strong: asked });
}

/** Is this an amount of money ("100 dollars", "$50", 100美元)? */
export const isMoney = (s, zh = false) => Boolean((zh ? zhAmount : enAmount)(s.trim())?.cur);
/** "times 3", "split that four ways", "20% of that" after an answer of ours whose result was `before`
 *  ("120", "$76.80", "3 1/3"), as a whole sum; or ''. */
export function goOn(s, before) {
  if (!before) return '';
  if (/^(?:times|multiplied by|divided by|plus|minus) \S/.test(s)) return `${before} ${s}`;
  if (/^(?:multiply|divide|split|share) (?:that|it) /.test(s)) return s.replace(/ (?:that|it) /, ` ${before} `);
  if (/^(?:split|divided|shared) (?:between|among|by) \S|^split \S+ ways$/.test(s)) return s.replace(/^(?:split|divided|shared)/, `split ${before}`);
  const twice = s.match(/^(double|triple|halve) (?:that|it)$/);
  if (twice) return `${before} ${{ double: 'times 2', triple: 'times 3', halve: 'divided by 2' }[twice[1]]}`;
  const share = s.match(/^add (?:an? )?(\S+ ?(?:%|percent|per cent))( tip| tax| service)?(?: (?:to|on) (?:that|it))?$/);
  if (share) return `${before} plus ${share[1]}${share[2] ?? ''}`;
  const less = s.match(/^(?:take )?(\S+ ?(?:%|percent|per cent)) off(?: (?:that|it))?$/);
  if (less) return `${less[1]} off ${before}`;
  const more = s.match(/^(add|subtract|take away) ([^%]+?)(?: (?:to|from) (?:that|it))?$/);
  if (more && !/ (?:and|to|from) |cent$/.test(more[2])) return `${before} ${more[1] === 'add' ? 'plus' : 'minus'} ${more[2]}`;
  if (/^(?:.+ of|the square root of|square root of) that$/.test(s)) return s.replace(/that$/, before);
  if (/^that (?:times|multiplied by|divided by|plus|minus|squared|cubed)\b/.test(s)) return s.replace(/^that/, before);
  return '';
}
/** The same in Chinese: 再乘以三, 除以四, 三个人平分. */
export function zhGoOn(s, before) {
  if (!before) return '';
  const sum = s.match(/^(?:再|然后|然后再)?((?:乘以?|除以|加上?|减去?).+)$/), split = s.match(/^(?:再|让|给|由)?([\d一二两三四五六七八九十]+个?人(?:平分|平摊|均摊|分).*)$/);
  return sum ? before + sum[1] : split ? before + split[1] : '';
}
