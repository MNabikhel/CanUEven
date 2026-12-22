// Finds the sentence in the owner's papers that answers a question. All of it is counting words
// on this computer: no model, no service. The words of the question are looked for in each
// sentence, its heading and the sentences beside it; rare words count for more than common ones,
// other forms of a word and a few plain synonyms count too, and a question for a length of time,
// a sum, a date or a number prefers a sentence that has one. When too few of the words are there,
// nothing is found, and the owner is told so.

// ---- words -------------------------------------------------------------------------------
const set = (s) => new Set(s.split(/\s+/));
// words that say nothing about what is looked for
const STOP = set(`a an the and or but if of in on at to for from by with without as is are was were be been being am do does did done have has had having i me my mine we us our you your he she it its they them their this that these
  those there here what which who whom whose when where why how will would can could should shall may might must not no so than then too very just also any some all each about into over under out up down
  please tell show find look search check say says said mention mentions mentioned paper papers document documents file files according get gets got give given need want know much many long far often soon anything something
  s t d ll re ve m let long's go goes happen happens exactly actually again ok okay hey use used back until during while via per there's mean means meant meaning`);
// words too general to carry a search by themselves
const WEAK = set('period time amount number date day days week weeks month months year years hour hours rule rules policy thing things part section clause kind type person people case way new old first last total current name word words detail details information allowed allow possible take make pay paid keep before after during end start bring ask pick put receive provide include apply help');
const NUMBERS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, ninety: 90, hundred: 100 };
// a word in the question also finds these, for a little less
const ALIKE = [
  'rent lease tenancy', 'end terminate termination cancel cancellation', 'salary pay wage remuneration compensation earnings', 'holiday vacation leave', 'sick ill illness sickness', 'pet animal dog cat', 'car vehicle',
  'doctor physician gp', 'price cost fee charge expense', 'phone telephone mobile call', 'start begin commence commencement', 'buy purchase', 'child kid', 'boss manager supervisor employer', 'landlord lessor owner', 'tenant lessee renter',
  'fix repair maintenance mend', 'warranty guarantee', 'baby maternity paternity parental', 'late overdue delay', 'fine penalty charge', 'job employment work position', 'home house flat apartment premises', 'rubbish trash garbage bin waste refuse',
  'send return post ship', 'refund reimburse repay return', 'refundable returned', 'deadline due', 'email e-mail mail', 'quit resign resignation notice terminate', 'fire dismiss dismissal terminate', 'sublet sublease', 'heating boiler radiator', 'break pause rest', 'party guest visitor', 'insurance insured cover coverage',
  'allowed permitted permission', 'forbidden prohibited', 'password code pin', 'bike bicycle', 'overtime extra', 'raise increase', 'garage parking', 'money sum payment', 'website site online', 'medicine medication drug tablet', 'eat food meal', 'arrive arrival check-in', 'depart departure check-out', 'luggage baggage bag suitcase',
];
const ALIKE_ZH = ['押金 保证金 定金', '工资 薪资 薪水 报酬 月薪', '解除 终止 解约 取消 退租', '年假 休假 假期 放假', '宠物 猫 狗 动物', '租金 房租', '费用 价格 收费 价钱', '电话 手机 号码', '开始 起始 生效', '结束 到期 届满', '维修 修理 保修', '辞职 离职', '病假 生病', '邮件 邮箱', '违约金 罚款', '医生 大夫', '房东 出租人', '租客 承租人', '老板 雇主 用人单位', '退款 退还 退回'];

/** A word without its ending, so that "terminated" finds "termination". */
export function stem(word) {
  let w = word;
  if (w.length < 4 || w.length > 40 || /\d/.test(w)) return w;
  if (w.endsWith('ies') && w.length > 4) w = `${w.slice(0, -3)}y`;
  else if (/(?:ss|sh|ch|x|z)es$/.test(w)) w = w.slice(0, -2);
  else if (w.endsWith('s') && !/(?:ss|us|is)$/.test(w)) w = w.slice(0, -1);
  const cut = w.match(/^(.{3,}?)(?:ations?|ating|ated|ates?|ators?)$/);
  if (cut) return cut[1];
  if (/^.{3,}(?:ment|ness)$/.test(w)) w = w.slice(0, -4);
  if (/^.{4,}ly$/.test(w)) w = w.slice(0, -2);
  const past = w.match(/^(.*[aeiouy].*?)(?:ing|ed)$/);
  if (past && past[1].length >= 3) { w = past[1]; if (/([bdfgklmnprt])\1$/.test(w)) w = w.slice(0, -1); }
  if (w.endsWith('e') && w.length > 3) w = w.slice(0, -1);
  if (w.endsWith('y') && w.length > 3) w = `${w.slice(0, -1)}i`;
  return w;
}
const plain = (s) => String(s ?? '').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, ' ').normalize('NFKC').toLowerCase().normalize('NFD').replace(/(\p{Script=Latin})\p{M}+/gu, '$1').normalize('NFC').replace(/[’‘ʼ]/g, "'").replace(/\bwi[- ]fi\b/g, 'wifi').replace(/\b(e|check|sign|log)-(mail|in|out|up)\b/g, '$1$2');
const HAN = /[\u3400-\u9fff\uf900-\ufaff]/, KANA = /[\u3040-\u30ff\uac00-\ud7a3]/;
/** The words of a text as they are looked up: endings off, "three" as 3, Chinese in pairs of characters. */
export function wordsOf(text) {
  const out = [];
  for (const m of plain(text).matchAll(/[\u3400-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7a3]+|\d+(?:[.,:]\d+)*|[\p{L}\p{M}]+(?:'[\p{L}]+)?/gu)) {
    const w = m[0];
    if (HAN.test(w) || KANA.test(w)) { const c = [...w]; if (c.length === 1) out.push(w); else for (let i = 0; i + 1 < c.length; i++) out.push(c[i] + c[i + 1]); continue; }
    if (/^\d/.test(w)) { out.push(w.replace(/,(?=\d{3}\b)/g, '')); continue; }
    const bare = w.replace(/'(?:s|re|ve|ll|d|t|m)$/, '');
    out.push(bare in NUMBERS ? String(NUMBERS[bare]) : stem(bare));
  }
  return out;
}

// ---- a paper, taken apart ------------------------------------------------------------------
const SHORT = /(?:^|[\s(])(?:mr|mrs|ms|dr|prof|st|no|nos|nr|art|sec|para|fig|vol|pp?|approx|incl|excl|max|min|tel|ext|dept|inc|ltd|co|corp|vs|etc|e\.g|i\.e|cf|al|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec|a\.m|p\.m|[a-z])\.$/i;
/** The sentences of a paragraph, word for word. */
export function sentences(text) {
  const out = []; let from = 0;
  for (const m of text.matchAll(/(?<![.!?…])[.!?…]+["'”’)\]]*(?=\s)|[。！？；]+[”’」』）]*|\n/gu)) {
    const to = m.index + m[0].length, sofar = text.slice(from, to), after = text.slice(to).trimStart();
    if (m[0] === '\n' || HAN.test(sofar.at(-2) ?? '')) { /* always an end */ }
    else if (/^\.["')]*$/.test(m[0]) && ((SHORT.test(sofar) && !(/[ap]\.m\.$/i.test(sofar) && /^\p{Lu}\p{Ll}/u.test(after))) || /^\p{Ll}/u.test(after) || /^\s*(?:\(?[\w]{1,3}|\d+(?:\.\d+)*)\.$/.test(sofar))) continue;
    if (sofar.trim()) out.push(sofar.trim());
    from = to;
  }
  if (text.slice(from).trim()) out.push(text.slice(from).trim());
  return out;
}
const LONGEST = 400;
/** A run of text without full stops is not one sentence: cut after a comma, else between words. */
function inReach(text) {
  const out = []; let rest = text;
  while (rest.length > LONGEST) {
    const part = rest.slice(0, LONGEST), at = Math.max(part.lastIndexOf(', '), part.lastIndexOf('，'), part.lastIndexOf('; ')), to = at > 150 ? at + 1 : part.lastIndexOf(' ') > 150 ? part.lastIndexOf(' ') : LONGEST;
    out.push(rest.slice(0, to).trim()); rest = rest.slice(to).trim();
  }
  return rest ? [...out, rest] : out;
}
const ENDS = /[.!?。！？；;:：”"’')）…]$/u;
const ITEM = /^(?:[•☐☑●▪◦*–—-]\s)/u;
const isHeading = (line, next) => line.length <= 80 && !/[.!?。！？；;,，、]$/u.test(line) && !/ {3}/.test(line) && !ITEM.test(line) && Boolean(next) && !/\d{3,}/.test(line)
  && (!/^[^:：]{2,40}[:：]\s*\S/u.test(line) || /^(?:article|section|clause|part|chapter|annex|schedule|\d|第)/iu.test(line))              // "Wi-Fi password: ..." is the thing itself
  && (/^(?:\d+(?:\.\d+)*[.)]?|§|第.{1,4}[条條章节節]|[一二三四五六七八九十]+、|(?:article|section|clause|part|chapter|annex|schedule)\b)/iu.test(line) || (line.length <= 60 && next.length > line.length));

/** The title on top of a paper, or ''. */
export const titleOf = (text) => { const line = text.slice(0, 400).split(/[\n\f]/)[0].trim(); return line.length <= 80 && !/[.!?。！？;；,，]$/u.test(line) && !/[:：]\s*\S+$/u.test(line) ? line : ''; };
/** What is looked through: the sentences of a paper and where each word stands. simple: turns
 *  Chinese into Simplified for the looking up; the sentences stay as they are written. */
export function takeApart(paper, simple = (t) => t) {
  const lines = [], many = paper.text.includes('\f');
  paper.text.split('\f').forEach((page, i) => page.split('\n').forEach((l, k) => {
    const line = l.trim(), last = lines.at(-1);
    if (!line) return;
    // a sentence that goes on over the page
    if (k === 0 && last && last.page === i && !ENDS.test(last.text) && (/^(?:\p{Ll}|\d+ \p{Ll})/u.test(line) || (HAN.test(last.text.at(-1)) && HAN.test(line[0]))) && last.text.length > 40) last.text += (HAN.test(line[0]) ? '' : ' ') + line;
    else lines.push({ text: line, page: i + 1 });
  }));
  const all = [], where = new Map();
  let head = -1;
  lines.forEach((l, para) => {
    const heading = isHeading(l.text, lines[para + 1]?.text), first = all.length;
    for (const text of heading ? [l.text] : sentences(l.text).flatMap(inReach)) all.push({ text, para, page: many ? l.page : 0, heading, head: heading ? -1 : head });
    if (heading) head = first;
  });
  all.forEach((s, n) => { const words = wordsOf(simple(s.text)); s.words = ` ${words.join(' ')} `; for (const w of new Set(words)) { const at = where.get(w); if (at) at.push(n); else where.set(w, [n]); } });
  // its first line, when that is a title, says what it is about as well as its name does
  const title = titleOf(paper.text);
  return { id: paper.id, name: paper.name, words: new Set(wordsOf(simple(`${title} ${paper.name}`).replace(/\.\w{1,8}$/, '').replace(/[_\-.]+/g, ' ').replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2'))), all, where };
}

// ---- the question ------------------------------------------------------------------------
const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const N = `(?:\\d+(?:[.,]\\d+)?|${Object.keys(NUMBERS).join('|')}|an?|half an?)`;
const KINDS = {
  length: [/\bhow (?:long|many (?:days|weeks|months|years|hours|minutes))\b|\bhow much (?:time|notice)\b|多久|多长时间|幾天|几天|几个月|幾個月|多少天|多長時間|几年|幾年/i,
    new RegExp(`\\b${N}(?:[ -](?:calendar|working|business|full))?[ -]?(?:minutes?|hours?|days?|weeks?|months?|years?|fortnights?)\\b|[\\d一二两兩三四五六七八九十百半]+\\s*(?:个|個)?\\s*(?:分钟|分鐘|小时|小時|天|日|周|週|星期|月|年)`, 'i')],
  money: [/\bhow much\b|\b(?:price|cost|costs|fee|salary|pay|rent)\b|多少钱|多少錢|费用|費用|价格|價格|工资|工資|租金/i, /[€$£¥₹]\s?\d|\d\s?(?:€|£|\$|%|eur\b|usd\b|gbp\b|euros?\b|dollars?\b|pounds?\b|percent\b|yuan\b)|\d[\d,.]*\s*(?:元|块|塊|万|萬)|months?['’]? (?:rent|salary|pay)/i],
  when: [/\bwhen\b|\bwhat (?:date|day|time)\b|\bdeadline\b|\bdue\b|\buntil what\b|什么时候|什麼時候|哪天|几点|幾點|何时|何時|日期|截止/i,
    new RegExp(`\\b${MONTH}\\b|\\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\\b|\\b\\d{1,2}[:.]\\d{2}\\b|\\b\\d{1,2} ?(?:[ap]\\.?m\\b)|\\b\\d{1,2}(?:st|nd|rd|th)\\b|\\b\\d{4}-\\d\\d|\\b\\d{1,2}[./]\\d{1,2}[./]\\d{2,4}|\\bwithin\\b|\\bday of\\b|\\bnoon\\b|\\bmidnight\\b|[\\d一二三四五六七八九十]+\\s*(?:月|日|号|號|点|點)|星期|之前|以前`, 'i')],
  count: [/\bhow many\b|\bwhat number\b|多少(?!钱|錢)|几个|幾個/i, new RegExp(`\\b(?:\\d+|${Object.keys(NUMBERS).join('|')})\\b|[\\d一二两兩三四五六七八九十]`, 'i')],
  reach: [/\b(?:phone|telephone|number|call|e-?mail|address|contact)\b|电话|電話|邮箱|郵箱|地址|联系|聯繫/i, /\b\d[\d ()/-]{5,}\d\b|\S@[^\s@]{1,100}\.\w|\b\d+[a-z]? [A-Z]\w+ (?:street|st|road|rd|lane|ave|avenue|way|square)\b|[路街号號]\s*\d+/i],
  who: [/\bwho\b|\bwhom\b|谁|誰/i, /\p{Lu}\p{Ll}+ \p{Lu}\p{Ll}+/u],
};
const ZH_EMPTY = /(?:是|有|要|需要|可以|能|能不能|可不可以|会|會)?(?:多久|多长时间|多長時間|多少钱|多少錢|多少天|多少|几个月|幾個月|几天|幾天|几点|幾點|什么时候|什麼時候|什么|什麼|怎么样|怎麼樣|怎么|怎麼|怎样|怎樣|哪里|哪裡|哪天|哪个|哪個|谁|誰|为什么|為什麼|如何|是否|有没有|有沒有|吗|嗎|呢|吧)|[的了是在和与與就把被]|需要|可以|关于|關於|我们|我們|他们|我|你|您|请|請|告诉|告訴|规定|規定|提到|写|寫|说|說/gu;

const alikeOf = (w) => ALIKE.filter((g) => g.split(' ').some((x) => stem(x) === w)).flatMap((g) => g.split(' ').map(stem));
/** What a question looks for: { terms: [{ word, weight, also }], kinds }. simple: turns Chinese into Simplified. more: further words for the same thing. */
export function lookFor(question, simple = (t) => t, more = () => []) {
  const asked = simple(question), kinds = Object.keys(KINDS).filter((k) => KINDS[k][0].test(asked)), terms = new Map();
  if (kinds.includes('length')) { const i = kinds.indexOf('money'); if (i >= 0 && !/\bhow much\b/i.test(asked)) kinds.splice(i, 1); }
  const add = (word, weight, also = []) => { if (word && !terms.has(word)) terms.set(word, { word, weight, also: [...also, ...more(word)].filter((w) => w !== word) }); };
  for (const m of plain(asked).matchAll(/\d+(?:[.,:]\d+)*|\p{Script=Latin}[\p{Script=Latin}\p{M}]*(?:'\p{L}+)?|[\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Thai}\p{Script=Devanagari}\p{M}]+/gu)) {
    const w = m[0].replace(/'\p{L}+$/u, '');
    if (STOP.has(w)) continue;
    const s = wordsOf(w)[0];
    add(s, WEAK.has(w) || WEAK.has(s) ? 0.3 : 1, alikeOf(s));
  }
  for (const run of asked.replace(ZH_EMPTY, ' ').match(/[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7a3]+/g) ?? []) {
    const c = [...run];
    if (c.length === 1) { add(run, 0.5); continue; }
    for (let i = 0; i + 1 < c.length; i++) { const two = c[i] + c[i + 1]; add(two, 1, ALIKE_ZH.filter((g) => g.split(' ').some((x) => x.includes(two) || (x.length === 1 && two.includes(x)))).flatMap((g) => g.split(' ').flatMap((x) => wordsOf(x)))); }
  }
  if (/\bback\b/i.test(asked) && terms.size) add('return', 0.6, ['refund', 'repay', 'reimburs']);          // "get my deposit back"
  const all = [...terms.values()];
  if (all.length && all.every((t) => t.weight < 1)) for (const t of all) t.weight = 1;
  return { terms: all, kinds };
}

export const near = (a, b, most) => {                                              // are two words the same but for `most` letters?
  if (Math.abs(a.length - b.length) > most) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
    if (Math.min(...row) > most) return false;
  }
  return row[b.length] <= most;
};

// words of a question that a sum, a date or a telephone number answers without repeating them
const SAID_BY = { money: 'cost price fee charge pay salary worth expensive', when: 'date deadline due', reach: 'phone telephone number email address contact call reach', count: 'number' };
for (const k of Object.keys(SAID_BY)) SAID_BY[k] = new Set(SAID_BY[k].split(' ').map(stem));

/** Does this answer a question for a time, a length of time or a sum with one? True when none is asked for. */
export const answersKind = (question, text) => { const asked = lookFor(question).kinds.filter((k) => ['length', 'when', 'money'].includes(k)); return !asked.length || asked.some((k) => KINDS[k][1].test(text)); };
const ENOUGH = 0.52;                       // the share of the question that has to be there
const MOST = 3;                            // places shown

/** The best places for a question: [{ id, name, page, at, key, text, score }], the best first; [] when it is not there.
 *  other: words the model suggests for the same thing; what is found with them is marked loose.
 *  why, enough, most, more: for overheard.mjs, which looks wider, sees which words of the question each place was found by, and then asks for more. */
export function find(papers, question, { simple, other = [], why = false, enough = ENOUGH, most = MOST, more } = {}) {
  const { terms, kinds } = lookFor(question, simple, more);
  if (!terms.length || !papers.length) return [];
  const total = papers.reduce((n, p) => n + p.all.length, 0) || 1;
  const spread = (w) => papers.reduce((n, p) => n + (p.where.get(w)?.length ?? 0), 0);
  const extra = [...new Set(other.flatMap((o) => wordsOf(simple ? simple(o) : o)))].filter((w) => !STOP.has(w));
  const rarity = (df) => Math.log(1 + total / Math.max(1, df)) / Math.log(1 + total), helps = new Map(extra.filter(spread).map((w) => [w, rarity(spread(w))]));
  // each word of the question: the words it finds, and how much each is worth
  const beside = (a, b) => papers.some((p) => p.where.has(a) && p.where.has(b) && p.where.get(a).some((n) => p.all[n].words.includes(` ${a} ${b} `)));
  const wanted = terms.map((t, i) => {
    const forms = new Map([[t.word, 1]]);
    for (const w of t.also) if (spread(w)) forms.set(w, 0.7);
    let df = spread(t.word);
    if (!df && t.word.length >= 5 && !HAN.test(t.word)) {                   // not there as it was heard: a longer form of it, or a slip of one or two letters
      for (const p of papers) for (const w of p.where.keys()) {
        if (forms.size > 25) break;
        if (w[0] !== t.word[0] || HAN.test(w)) continue;
        if ((w.length > t.word.length && w.startsWith(t.word)) || (w.length >= 5 && t.word.startsWith(w) && t.word.length - w.length <= 3)) forms.set(w, 0.85);
        // a short one only beside a word that is right: "novice period" is "notice period" misheard
        else if ((t.word.length >= 6 || (w.length === t.word.length && [[w, terms[i + 1]?.word], [terms[i - 1]?.word, w]].some(([a, b]) => a && b && beside(a, b)))) && near(t.word, w, t.word.length >= 9 ? 2 : 1)) { forms.set(w, 0.75); for (const o of alikeOf(w)) if (o !== w && spread(o) && !forms.has(o)) forms.set(o, 0.55); }
      }
    }
    if (forms.size > 1) df = Math.max(df, ...[...forms.keys()].map(spread));
    if (!df && extra.length) { for (const w of extra) if (spread(w)) forms.set(w, 0.6); df = Math.max(0, ...[...forms.keys()].map(spread)); }
    const rare = rarity(df);
    return { forms, df, weight: t.weight * Math.max(0.25, rare), word: t.word };
  });
  // a pair of Chinese characters that is nowhere, beside one that is, is most likely not a word of its own
  wanted.forEach((w, i) => { if (!w.df && HAN.test(w.word) && [wanted[i - 1], wanted[i + 1]].some((x) => x?.df && HAN.test(x.word) && (x.word[1] === w.word[0] || x.word[0] === w.word[1]))) w.weight *= 0.3; });
  const sum = wanted.reduce((n, w) => n + w.weight, 0);

  const found = [];
  for (const p of papers) {
    const hits = new Map();                                               // sentence -> what of each word it has
    wanted.forEach((w, i) => { for (const [form, worth] of w.forms) for (const n of p.where.get(form) ?? []) { let h = hits.get(n); if (!h) hits.set(n, h = new Float32Array(wanted.length)); h[i] = Math.max(h[i], worth); } });
    const inName = wanted.map((w) => Math.max(0, ...[...w.forms].map(([form, worth]) => (p.words.has(form) ? worth : 0))));
    const look = new Set();                                               // sentences with a word, those beside them, and those under a heading with one
    for (const n of hits.keys()) {
      for (let k = Math.max(0, n - 1); k <= Math.min(p.all.length - 1, n + 2); k++) look.add(k);
      if (p.all[n].heading) for (let k = n + 1; k < Math.min(p.all.length, n + 12) && p.all[k].head === n; k++) look.add(k);
    }
    for (const n of look) {
      const s = p.all[n], own = hits.get(n), head = hits.get(s.head);
      const beside = [n - 1, n - 2, n + 1].filter((k) => p.all[k] && !p.all[k].heading && (p.all[k].para === s.para || Math.abs(p.all[k].para - s.para) === 1)).map((k) => [hits.get(k), p.all[k].para === s.para ? 0.55 : 0.3]);
      const fits = kinds.filter((k) => KINDS[k][1].test(s.text));
      let has = 0, itself = 0, pairs = 0;
      wanted.forEach((w, i) => {
        const mine = Math.max(own?.[i] ?? 0, own && fits.some((k) => SAID_BY[k]?.has(w.word)) ? 0.7 : 0);
        if (i && mine && own?.[i - 1] && [...wanted[i - 1].forms.keys()].some((a) => [...w.forms.keys()].some((b) => s.words.includes(` ${a} ${b} `)))) pairs++;
        itself += mine * w.weight;
        has += Math.max(mine, (head?.[i] ?? 0) * 0.8, inName[i] * 0.6, ...beside.map(([h, worth]) => (h?.[i] ?? 0) * worth)) * w.weight;
      });
      const share = has / sum, inside = itself / sum;
      if (share < (extra.length ? enough * 0.8 : fits.length ? enough - 0.06 : enough) || (inside < 0.12 && !(head && share >= 0.6))) continue;
      // the words stand only in the heading: which of the sentences under it matters is not known, so the section is the answer
      let more = 0;                                                       // of the words the model suggested, a sentence with several is the better place
      for (const [w, rare] of helps) if (s.words.includes(` ${w} `)) more += rare * 0.2;
      // "Alarm code: 4471": a line that names what is asked for and then says it
      const label = own && !s.heading && s.text.match(/^([^:：]{2,40})[:：]\s*\S/u)?.[1], named = label ? ` ${wordsOf(simple ? simple(label) : label).join(' ')} ` : '';
      if (named && wanted.some((w) => w.weight >= 0.5 && named.includes(` ${w.word} `))) more += 0.4;
      const asks = kinds.some((k) => k === 'length' || k === 'when' || k === 'money');
      const whole = s.heading || (!itself && !fits.length && head);
      if (whole && asks && !kinds.some((k) => KINDS[k][1].test(keyOf(p, s.heading ? n : s.head)))) continue;       // a title does not say how long
      if (asks && !fits.length) more -= 0.25;
      found.push({ p, n: whole && !s.heading ? s.head : n, ...(why ? { why: { share, inside, fits, words: wanted.map((w, i) => ({ word: w.word, df: w.df, weight: terms[i].weight, counts: w.weight, own: own?.[i] ?? 0, head: head?.[i] ?? 0, name: inName[i], beside: Math.max(0, ...beside.map(([h]) => h?.[i] ?? 0)) })) } } : {}), score: share + inside * 0.35 + (fits.length ? 0.35 : 0) + Math.min(pairs, 2) * 0.12 + more - (s.heading ? 0.6 : 0) - (s.text.length < 12 ? 0.2 : 0) - Math.max(0, s.text.length - 500) / 5000 });
    }
  }
  found.sort((a, b) => b.score - a.score || a.n - b.n);
  const out = [], held = [];                                              // held: what the places so far have shown, copies of it too
  for (const f of found) {
    if (out.length >= most || f.score < found[0].score * (enough < ENOUGH ? 0.3 : 0.68)) break;
    const place = around(f.p, f.n), key = dated(f.p, f.n, kinds);
    if (held.some((o) => o.id === f.p.id && f.n >= o.from && f.n <= o.to)) continue;                 // the place shown already holds it
    held.push({ id: f.p.id, from: place.from, to: place.to });
    if (out.some((o) => o.key === key)) continue;                                                     // the same sentence in another copy of the paper
    out.push({ id: f.p.id, name: f.p.name, page: f.p.all[f.n].page, at: f.n, key, score: f.score, ...place, ...(why ? { why: f.why } : {}) });
  }
  return out;
}

/** Sentences from .. to of a paper as they stand there. */
const written = (p, from, to) => {
  let text = '';
  for (let k = from; k <= to; k++) text += (k === from ? '' : p.all[k].para === p.all[k - 1].para ? (HAN.test(p.all[k - 1].text.at(-2) ?? '') ? '' : ' ') : '\n') + p.all[k].text;
  return text;
};
/** The last sentence under a heading, as far as `most` characters go. */
const under = (p, n, most) => { let to = n; while (p.all[to + 1] && p.all[to + 1].head === n && (to === n || written(p, n, to + 1).length <= most)) to++; return to; };
/** What is shown first of a place: the sentence; of a heading, what stands under it too. */
export const keyOf = (p, n) => (p.all[n].heading ? written(p, n, under(p, n, 330)) : p.all[n].text);

/** The same for an answer: asked for a time or a sum the sentence does not have, its short paragraph is shown when that has one.
 *  "The trip costs $12." says nothing about when; the paragraph it stands in does, and which date is meant is for the reader to see. */
function dated(p, n, kinds) {
  const asked = kinds.filter((k) => k === 'length' || k === 'when' || k === 'money'), fits = (t) => asked.some((k) => KINDS[k][1].test(t)), own = keyOf(p, n);
  if (!asked.length || p.all[n].heading || fits(own)) return own;
  let from = n, to = n;
  while (p.all[from - 1]?.para === p.all[n].para) from--;
  while (p.all[to + 1]?.para === p.all[n].para) to++;
  const all = written(p, from, to);
  return all.length <= 330 && fits(all) ? all : own;
}

const ROOM = 700;                          // characters of a paper shown around a sentence
/** The sentence with what stands around it: its heading and paragraph, and short ones beside it. { text, from, to } */
export function around(p, n) {
  if (p.all[n].heading) { const to = under(p, n, ROOM); return { text: written(p, n, to), from: n, to }; }
  const s = p.all[n], size = (a, b) => p.all.slice(a, b + 1).reduce((k, x) => k + x.text.length + 1, 0);
  let from = n, to = n;
  const sameHead = (k) => p.all[k] && !p.all[k].heading && p.all[k].head === s.head;
  const samePara = (k) => sameHead(k) && p.all[k].para === s.para;
  for (let moved = true; moved;) {                                          // the paragraph, as far as there is room
    moved = false;
    if (samePara(to + 1) && size(from, to + 1) <= ROOM) { to++; moved = true; }
    if (samePara(from - 1) && size(from - 1, to) <= ROOM) { from--; moved = true; }
  }
  if (size(from, to) < 220) for (let moved = true; moved && size(from, to) < 300;) {                  // a short one: with its neighbours
    moved = false;
    if (sameHead(to + 1) && size(from, to + 1) <= 420) { to++; moved = true; }
    if (sameHead(from - 1) && size(from - 1, to) <= 420) { from--; moved = true; }
  }
  return { text: (s.head >= 0 && s.head < from ? `${p.all[s.head].text}\n` : '') + written(p, from, to), from, to };
}
