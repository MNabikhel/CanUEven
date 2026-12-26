// "Take it along": which picture a pasted text gets on the glasses. No model has a part in it: the form of the text alone
// decides, the same way on the computer's page (panel/along.js) and on the glasses (along.js).
//
//   kindOf(text) -> { kind, parts, title }
//     number   { pre, number, post }       one line with a code, a phone number or a figure, and the few words beside it
//     pairs    { rows: [{ name, gap, value }] }       two to six names with one value each
//     list     { head, gap, items: [{ mark, text, done }] }      a heading or '' and what stands between; lines with bullets, numbers or times, or short lines that are plainly items
//     text     { text }                    everything else
//   title: a short name for the card, for the computer's buttons ("Remove: Door code"). Not on the glasses.
//
// Two rules hold it together. Unsure means text: a text is never wrong, only less large. And nothing is changed: the parts put
// together again are the text, character for character (wholeOf), and where they are not, it is a text.
// The examples stand in test/fixtures/along-pastes.json.

export const MOST_CARDS = 7, LONGEST = 4000;           // cards at a time; characters in one

/** The text as it came, without what nobody can see: other line ends, control signs, empty lines at both ends. */
export function tidy(raw) {
  const text = String(raw ?? '').replace(/\r\n?|[\u000b\u000c\u0085\u2028\u2029]/g, '\n').replace(/[\u0000-\u0008\u000e-\u001f\u007f\ufeff]/g, '').replace(/^(?:[^\S\n]*\n)+/, '').trimEnd();
  return text.includes('\n') ? text : text.trimStart();
}

// ---- how wide words are -----------------------------------------------------------------------------------------------
// In parts of the size, for bold letters, and on the safe side: the phone's own letters differ from phone to phone, and the
// computer's page has to come to the same lines as the glasses. along-shapes.js measures as well where it can.
const HAN = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/;
const EM = [[0.3, " iIjl.,:;'|!’‘·"], [0.42, 'frt()[]{}-/\\"*°`“”'], [0.64, '0123456789$€£¥#+=<>~^?acesvxyzkJLFET'], [0.98, 'mMW@%&…—']];
const em = new Map(EM.flatMap(([n, all]) => [...all].map((ch) => [ch, n])));
const emOf = (ch) => em.get(ch) ?? (HAN.test(ch) ? 1 : /\p{Extended_Pictographic}/u.test(ch) ? 1.3 : /\p{M}|[\u200b-\u200f\ufe0f]/u.test(ch) ? 0 : /\p{Lu}/u.test(ch) ? 0.76 : ch < '\u0590' ? 0.66 : 0.9);
export const guessWide = (text, size) => [...String(text)].reduce((n, ch) => n + (ch === '\t' ? 0.9 : emOf(ch)), 0) * size;

// ---- one value ----------------------------------------------------------------------------------------------------------
const CURRENCY = '(?:US\\$|HK\\$|NT\\$|[ACS]\\$|[$€£¥₹₩₽₺₴฿₪]|USD|EUR|GBP|CHF|JPY|CNY|RMB|HKD|TWD|SEK|NOK|DKK|PLN|CZK|INR|AUD|CAD|kr\\.?)';
const UNIT = '(?:%|‰|°[CF]?|℃|℉|km\\/h|m\\/s|kWh|kW|MW|Wh|W|V|A|mAh|km|cm|mm|m²|m³|m2|m3|m|qm|sqm|kg|mg|g|t|ml|cl|l|L|KB|MB|GB|TB|GHz|MHz|Hz|kHz|h|hrs?|min|sec|s|ms|ft|in|lbs?|oz|mi|mph|k|K|M|bn|B|Mio\\.?|Mrd\\.?|Uhr|[AaPp]\\.?[Mm]\\.?|pcs|pts|dB|px|bar|kcal|万元|亿元|萬元|億元|元|万|亿|萬|億|块|塊|度|人|个|個|公斤|公里|千克|克|米|小时|小時|分钟|分鐘|天|层|層|楼|樓|室)';
const SP = '[ \\u00a0\\u202f]';
// 1.234,56   1 234,5   1'200.50   14:30   2026-03-04   12/25   3.5
const DIGITS = `(?:\\d{1,3}(?:${SP}\\d{3})+(?:[.,]\\d+)?|\\d+(?:[.,:/'’–-]\\d+)*)`;
const FIGURE = new RegExp(`^(?:[+−–-]${SP}?|±|~|≈)?(?:${CURRENCY}${SP}?)?(?:[+−–-])?${DIGITS}(?:${SP}?${UNIT})?(?:${SP}?${CURRENCY})?$|^(?:${CURRENCY}${SP}?)?\\d+[.,][-–—]{1,2}(?:${SP}?${CURRENCY})?$|^\\((?:${CURRENCY}${SP}?)?${DIGITS}\\)$`, 'u');
const PHONE = /^(?:\+|\(\+?|00)?\d[\d ()./\u00a0\u202f–-]*\d(?:\s?(?:ext\.?|x|#)\s?\d{1,5})?$/i;
const digitsIn = (s) => (s.match(/\d/g) ?? []).length;
const isPhone = (s) => PHONE.test(s) && digitsIn(s) >= 7 && digitsIn(s) <= 20 && !/ {2}|[(]{2}|--/.test(s) && (s.match(/\(/g) ?? []).length === (s.match(/\)/g) ?? []).length;
// B2.14   4711#   *31#   QX7-204   AB 1234: capitals, digits and the signs of a code, with a digit in it
const CODE = /^[A-Z0-9#*][A-Z0-9#*+./_-]*(?: [A-Z0-9#*][A-Z0-9#*+./_-]*){0,5}$/;
const isCode = (s) => CODE.test(s) && /\d/.test(s) && !/[A-Z]{9}|[./_+-]{2}|[./_+-]$/.test(s) && s.split(' ').every((p) => p.length <= 16) && s.split(' ').filter((p) => !/\d/.test(p)).length <= 1;
const plainDigits = (s) => s.replace(/[０-９．，：－￥]/g, (ch) => (ch === '￥' ? '¥' : String.fromCharCode(ch.charCodeAt(0) - 0xfee0)));      // only to look at: what is shown stays as it came
export const isValue = (raw) => { const s = plainDigits(raw); return FIGURE.test(s) || isPhone(s) || isCode(s); };

/** One run of letters and digits, or a code in groups, in which two letters can look alike (l I 1 |, O 0, 4x40): painted so that nobody mistypes it. */
export const looksAlike = (s) => (isCode(s) || (/^[!-~]{4,64}$/.test(s) && !NET.test(s) && !FIGURE.test(s) && (/\d/.test(s) || /[a-z][A-Z]|[A-Z]{2}[a-z]/.test(s) || /^[A-Z]{5,8}$/.test(s))))
  && /[A-Za-z]/.test(s) && /[lI1|O0]|\dx\d/.test(s);

// What is right before a number and says what it is
const LABEL = /(?:\b(?:code|pin|passcode|key ?code|door|gate|phone|tel|telephone|mobile|cell|fax|call|ext|extension|total|sum|summe|gesamt|amount|balance|price|preis|türcode|tür|telefon|handy|mobil|raum|room|zimmer|no|nr|number|nummer|id|ref|reference|order|booking|ticket|seat|platz|table|locker|dial-in|meeting id)|码|碼|密码|密碼|电话|電話|手机|手機|号|號|总计|總計|合计|合計|共|价格|價格|金额|金額)[.:：#]?\s*(?:is|ist|是|=)?\s*[:：]?\s*$/iu;
const PASS = /password|passwort|passphrase|kennwort|passwd|\b(?:pwd|pw|pass|key)\b|密码|密碼|口令/iu;
const LEADS_ON = /(?:^|\s)(?:at|to|by|in|on|of|for|from|until|till|with|is|are|was|were|be|has|have|and|or|than|about|over|under|the|a|an|only|um|bis|ab|am|im|zu|für|von|mit|auf|ist|sind|und|oder|der|die|das|ein|eine)\s*$/i;
const wordsIn = (s) => { const t = s.trim(); return t ? (t.match(new RegExp(HAN.source, 'g')) ?? []).length / 2 + t.replace(new RegExp(HAN.source, 'g'), ' ').split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length : 0; };

// ---- what is never a picture ----------------------------------------------------------------------------------------------
const STREET = /(?:stra(?:ß|ss)e|str\.|platz|allee|gasse|weg|ufer|damm|ring)(?:\s*\d|$)|\b(?:street|st\.?|road|rd\.?|avenue|ave\.?|lane|drive|dr\.?|blvd\.?|boulevard|court|square|terrace|close|highway|way|suite|apt\.?|floor|rue|via|calle|plaza|piazza|p\.?o\.? ?box|postfach|ul\.)\b|[路街巷弄道]\s*\d|\d\s*(?:号|號|弄|巷)|(?:省|市|区|區|县|縣|镇|鎮|村)[^\n]{0,20}\d/imu;
const NET = /:\/\/|\bwww\.|\S@\S+\.\w/, MACHINE = /<\/?[a-z!][^>]*>|^\s*=|[{};]|=>|==|&&|\|\||\b(?:function|const|SELECT|sudo)\b|^\s*(?:let|var|return|import)\b|\w\(\w*[),]|^\s*(?:\$|#|\/\/) |\\/m;

// ---- one line ---------------------------------------------------------------------------------------------------------------
/** The value at the end (or the start) of a line, and the words beside it: { pre, number, post }, or null. */
export function valueIn(line) {
  const s = line;
  if (s.length > 200 || /^\s|\s$/.test(s)) return null;                    // longer than any that fits, and slow to look through
  if (isValue(s)) return { pre: '', number: s, post: '' };
  // 会议室：B座1207: a building and its room are one place
  const place = /^([^:：\d]{1,20}[:：]\s*)([A-Z\d\p{Script=Han}-]{2,12})$/u.exec(s);
  if (place && /\d[室号號]?$/.test(place[2]) && /[座栋棟楼樓层層区區]\d/u.test(place[2])) return { pre: place[1], number: place[2], post: '' };
  // Password: kL0Il9xQ: any code after a word that says so and a colon
  const said = /^([^:：]{2,40}[:：]\s*)(\S+)$/u.exec(s);
  if (said && looksAlike(said[2]) && (LABEL.test(said[1].replace(/[:：\s]+$/u, '')) || PASS.test(said[1]))) return { pre: said[1], number: said[2], post: '' };
  // from the left: the longest value that ends the line, after a space, a colon or a Chinese character
  for (let i = 1; i < s.length; i++) {
    const before = s[i - 1];
    if (/\s/.test(s[i]) || !(/[\s:：]/.test(before) || HAN.test(before))) continue;
    if (before === ':' && /\d/.test(s[i - 2] ?? '')) continue;                 // 14:30
    const pre = s.slice(0, i), number = s.slice(i);
    if (!isValue(number)) continue;
    const words = pre.trim().replace(/\s+/g, ' '), label = LABEL.test(words), named = label || /[:：\t]\s*$/.test(pre);
    if (/^第|第$/u.test(words) || /[.!?。！？;；]\s/.test(words) || !/[\p{L}]/u.test(words)) return null;
    if (/\d/.test(words) && !label) return null;                               // two numbers, and nothing says which one is meant
    if (!named && (LEADS_ON.test(words) || /[.,!?。！？，]$/.test(words))) return null;
    return wordsIn(words) <= (named ? 7 : 4) && guessWide(words, 24) <= 2 * 520 ? { pre, number, post: '' } : null;
  }
  // "Your code is 730518. Do not share it.": one number only, the word before it says that it is a code, and nothing says that it is not
  const c = /^(\D*(?:\b(?:code|pin|passcode)\b(?: (?:is|ist|lautet))?|[码碼](?:是|为|為)?)\s*[:：]?\s*)(\d[\d -]{2,}\d)(\D*|[.。；;，,]\s*\D.*)$/iu.exec(s);
  if (c && s.length <= 110 && /^(?:[.,;。，；)）】]|\s*$)/u.test(c[3]) && !/\b(?:not valid|no longer|invalid|expired|old|wrong|nicht mehr|ungültig|abgelaufen|alt)\b|失效|过期|過期|作废|作廢|不是/iu.test(s) && isValue(c[2])) return { pre: c[1], number: c[2], post: c[3] };
  const m = /^(\S+(?: \S+)?)(\s+)([(（][^()（）\d]{1,30}[)）]|[a-zà-ÿ-]+(?: [a-zà-ÿ-]+)?)$/.exec(s);
  for (const number of m ? [m[1], m[1].split(' ')[0]] : []) if (number === m[1] && isValue(number)) return { pre: '', number, post: s.slice(number.length) };
  return null;
}

// ---- several lines ------------------------------------------------------------------------------------------------------------
const NAME_WIDE = 300, VALUE_WIDE = 330;               // of the 544 dots of a line, both at size 24: along-shapes.js finds the size
const short = (name, value) => { const n = guessWide(name, 20), v = guessWide(value, 20); return n <= NAME_WIDE && v <= VALUE_WIDE && n + v <= 500; };
const COLON = /^([^:：\t]{1,40}?(?:[:：]))(\s*)(\S.*)$/u;
const EQUALS = /^(\p{L}[^=\t.()[\]]{0,38}?\s+=)(\s+)([^=\s][^=]*)$/u;
function pairsIn(lines) {
  if (lines.length < 2 || lines.length > 6) return null;
  const rows = [];
  if ([BULLET, BOX, COUNTED].some((rule) => lines.every((l) => rule.test(l)))) return null;      // a word processor puts a tab after its bullets
  if (lines.some((l) => l.includes('\t'))) {
    for (const l of lines) {
      const [name, value, ...more] = l.split('\t');
      if (more.length || !name.trim() || !value?.trim()) return null;
      rows.push({ name, gap: '\t', value });
    }
  } else if (lines.every((l) => COLON.test(l))) {
    for (const l of lines) {
      const [, name, gap, value] = COLON.exec(l);
      if (!/\p{L}/u.test(name) || (!gap && name.endsWith(':')) || wordsIn(value) > (/\d/.test(value) ? 6 : 5) || /[!?。！？;；]$|[.,，]$|[.!?]\s/.test(value.replace(/\b\p{L}\.(?:\p{L}\.)+$/u, ''))) return null;
      rows.push({ name, gap, value });
    }
  } else if (lines.every((l) => EQUALS.test(l))) {
    for (const l of lines) { const [, name, gap, value] = EQUALS.exec(l); rows.push({ name, gap, value }); }
  } else {
    if (STREET.test(lines.join('\n'))) return null;
    for (const l of lines) {
      const v = valueIn(l);
      if (!v?.pre || /\d/.test(v.pre) || BULLET.test(l)) return null;
      const name = v.pre.trimEnd();
      rows.push({ name, gap: v.pre.slice(name.length), value: v.number });
    }
  }
  return rows.every((r) => r.name.trim() === r.name && r.value.trim() === r.value && short(r.name, r.value)) ? { rows } : null;
}

const BULLET = /^(\s*)([•·▪▫◦‣●○■□➤►→*+–—-])(\s+)(?=\S)/u, BOX = /^(\s*(?:[-*•]\s+)?)(\[[ xX✓]?\]|[☐☑☒✓✔✅])(\s+)(?=\S)/u;
const COUNTED = /^(\s*)(\d{1,2})([.)、．])(?!\d)\s*(?=\S)/u;
const CIRCLED = /^(\s*)([\u2460-\u2473])(\s*)(?=\S)/u;
const LETTERED = /^(\s*)([a-zA-Z])([.)])(\s+)(?=\S)/;
const TIME = String.raw`\d{1,2}(?:[:.]\d{2}|h\d{0,2})(?:\s?(?:[AaPp]\.?[Mm]\.?|Uhr))?|\d{1,2}\s?[AaPp][Mm]`;
const TIMED = new RegExp(`^(?:${TIME})(?:\\s?(?:–|-|to|bis|至|到)\\s?(?:${TIME}))?[\\s:：,-]+\\S*\\p{L}`, 'u');
const LETTER = /\b(?:dear|hello|hi|hey|regards|sincerely|thanks|thank|cheers|hallo|liebe|lieber|grüße|gruß|danke|is|are|am|was|were|will|have|has|i|i'm|you|we|he|she|it|they|my|your|our|not|ich|du|wir|ist|sind|hat|nicht)\b|您|你|我|他|她|是|了|吗|嗎|此致|敬|谢|謝/iu;
function listIn(lines) {
  if (lines.length < 2) return null;
  const same = (rule, pick) => { const got = lines.map((l) => rule.exec(l)); return got.every(Boolean) && new Set(got.map(pick)).size === 1 ? got : null; };
  const cutAt = (got, done = () => false) => ({ head: '', gap: '', items: got.map((m, i) => ({ mark: m[0], text: lines[i].slice(m[0].length), ...(done(m) ? { done: true } : {}) })) });
  const boxes = same(BOX, (m) => m[1]);
  if (boxes) return boxes.some((m) => m[2] === '☒') ? null : cutAt(boxes, (m) => /[xX✓☑✔✅]/u.test(m[2]));
  const bullets = same(BULLET, (m) => m[1] + m[2]);
  if (bullets) {
    const got = cutAt(bullets);
    return /[+–—-]/.test(bullets[0][2]) && got.items.some((i) => FIGURE.test(i.text)) ? null : got;         // "- 200" can be less than nothing
  }
  const counted = same(COUNTED, (m) => m[1] + m[3]);
  const plain = { head: '', gap: '', items: lines.map((l) => ({ mark: '', text: l })) };
  if (counted) return counted.every((m, i) => Number(m[2]) === Number(counted[0][2]) + i) ? plain : null;
  const circled = same(CIRCLED, (m) => m[1]);
  if (circled) return circled.every((m, i) => m[2].charCodeAt(0) === 0x2460 + i) ? plain : null;
  const lettered = same(LETTERED, (m) => m[1] + m[3]);
  if (lettered) return lettered.every((m, i) => m[2].charCodeAt(0) === lettered[0][2].charCodeAt(0) + i) && /^a$/i.test(lettered[0][2]) ? plain : null;
  if (lines.some((l) => /^\s|\s$|\t/.test(l))) return null;
  if (lines.every((l) => TIMED.test(l))) return plain;
  if (lines.length < 3) return null;
  if (lines.every((l) => FIGURE.test(l))) return plain;
  if (lines.some((l) => BULLET.test(l) || COUNTED.test(l) || BOX.test(l)) || STREET.test(lines.join('\n')) || NET.test(lines.join('\n'))) return null;
  // items of a shopping list, names: short, without the marks and the words of a sentence
  const item = (l) => wordsIn(l) <= 4 && guessWide(l, 24) <= 470 && !/[.,;:!?。，；：！？"“”„(]/.test(l.replace(/\(.*\)$/, '')) && !LETTER.test(l) && /^(?:\d{1,3} ?(?:x|g|kg|ml|l)?\s+(?=\p{Ll}))?[^\d]+$/u.test(l) && /\p{L}/u.test(l);
  return lines.every(item) ? plain : null;
}

/** A list under a heading: marked lines right under it or after an empty line, unmarked ones only after an empty line. */
function headedIn(lines) {
  const [head, next] = lines, gap = next?.trim() ? '\n' : '\n\n', rest = lines.slice(gap.length);
  if (gap.length > 1 && next !== '' || rest.length < 2 || !rest.every((l) => l.trim()) || /^\s|\s$|\t/.test(head)) return null;
  if ([BULLET, BOX, COUNTED, LETTERED, CIRCLED].some((rule) => rule.test(head)) || !/\p{L}/u.test(head) || /[.,;!?。，；！？]$/u.test(head) || wordsIn(head) > 8 || guessWide(head, 20) > 540 || STREET.test(head)) return null;
  const got = listIn(rest), marked = [BULLET, BOX, COUNTED, LETTERED, CIRCLED].some((rule) => rule.test(rest[0]));
  return got && (marked || (gap.length > 1 && !LETTER.test(head) && !/\d/.test(head))) ? { ...got, head, gap } : null;
}

// ---- the whole -------------------------------------------------------------------------------------------------------------------
/** The parts put together again: the text itself. */
export function wholeOf({ kind, parts }) {
  if (kind === 'number') return parts.pre + parts.number + parts.post;
  if (kind === 'pairs') return parts.rows.map((r) => r.name + r.gap + r.value).join('\n');
  if (kind === 'list') return parts.head + parts.gap + parts.items.map((i) => i.mark + i.text).join('\n');
  return parts.text;
}
const nameOf = (text, most = 28) => { const first = text.split('\n').find((l) => l.trim())?.trim().replace(/\s+/g, ' ') ?? '', all = [...first]; return all.length > most ? `${all.slice(0, most - 1).join('').trimEnd()}…` : first; };

export function kindOf(raw, { asText = false } = {}) {
  const text = tidy(raw), title = nameOf(text), asIs = { kind: 'text', parts: { text }, title };
  if (asText || !text) return asIs;
  const lines = text.split('\n'), one = lines.length === 1;
  let got = null;
  if (one) {
    const parts = !MACHINE.test(text) && !NET.test(text) && valueIn(text);
    if (parts && !(parts.pre + parts.post && STREET.test(text) && !LABEL.test(parts.pre)) && (looksAlike(parts.number) || guessWide(parts.number, 36) <= 544)) got = { kind: 'number', parts, title: nameOf(parts.pre.replace(/[:：\s]+$/, '') || text) };
  } else if (!MACHINE.test(text)) {
    const full = lines.every((l) => l.trim()), pairs = full && pairsIn(lines), list = !pairs && (headedIn(lines) || (full && listIn(lines)));
    got = pairs ? { kind: 'pairs', parts: pairs, title } : list ? { kind: 'list', parts: list, title: nameOf(list.head || list.items[0].text) } : null;
  }
  return got && wholeOf(got) === text ? got : asIs;
}

// ---- a password, a key ------------------------------------------------------------------------------------------------------------
const KEY = /(?:^|[^\p{L}\p{N}])(?:sk-|sk_live_|sk_test_|pk_live_|rk_live_|whsec_|gh[pousr]_|github_pat_|glpat-|xox[abeoprs]-|AKIA|ASIA|AIza|ya29\.|eyJ[\w-]{8,}\.|hf_|npm_|pypi-|AGE-SECRET-KEY-|SG\.)[\w.-]{6,}|-----BEGIN [A-Z ]*PRIVATE KEY|\bBearer\s+[\w.~+/-]{16,}|(?:^|\s)(?:\d{6}-){7}\d{6}\b|:\/\/[^\s/:@]+:[^\s/@]+@/u;
// "Password: ...", "Mein Passwort lautet ...": whatever follows, but figures alone after a word that also means the code of a door
const SAYS_SO = /(?:(password|passwort|passphrase|kennwort|passwd|\bpwd|\bpw|api[ -]?key|secret key|access token)|(secret|token|密码|密碼|口令|密钥|密鑰))\s*(?:[:：=]|\bis\b|\bist\b|\blautet\b|是)\s*(\S.{2,})$/gimu;
// the word on one line or in one cell, the password in the next; "pass: ...", which can also be a boarding pass
const SAYS_ABOVE = /(?:(?:password|passwort|passphrase|kennwort|passwd|\bpwd|\bpw|\bpass|密码|密碼|口令)[ \t]*[\t\n][ \t]*|\bpass[ \t]*[:=][ \t]*)(?=[^\s]*[^\s\d])(\S{6,})$/gimu;
/** Does this look like a password or a key? One run of letters, digits and signs, the beginning of a known key, or a word that says so. */
export function looksSecret(raw) {
  const text = tidy(raw).trim();
  if (KEY.test(text)) return true;
  for (const [, sure, , said] of text.matchAll(SAYS_SO)) if (sure || !/^[\d\s#*-]+$/.test(said)) return true;
  for (const [, said] of text.matchAll(SAYS_ABOVE)) if (/\d|[^\p{L}\p{N}]/u.test(said) && !/^[\d#*-]+$/.test(said)) return true;
  if (/\s|^=/.test(text) || text.length < 8 || NET.test(text) || HAN.test(text)) return false;
  const lower = /[a-z]/.test(text), upper = /[A-Z]/.test(text), digit = /\d/.test(text), mixed = (text.match(/[a-z]\d|\d[A-Za-z]|[a-z][A-Z]/g) ?? []).length;
  // B2.14#4711   #ORD20260417   B12@14:30   Türcode:4711#
  if (isCode(text) || /^[A-Z]{0,3}\d[\d.]*@\d{1,2}:\d\d$/.test(text) || /^\p{L}+code:[\d#*]+$/iu.test(text)) return false;
  // the signs of dates, file names, versions and order numbers do not count
  if ((lower || upper) && digit && /[^\p{L}\p{N}./:_,()+-]/u.test(text)) return true;
  if (lower && upper && digit && (/^[A-Za-z\d]{6}(?:-[A-Za-z\d]{6}){2}$/.test(text) || (/[_+]/.test(text) && !/[./:,()]/.test(text)))) return true;       // as a phone suggests them; Summer_2024
  if (/^[a-f\d]{32,}$/i.test(text) && digit && (lower || upper)) return true;
  if (text.length >= 32 && lower && upper && digit && /^[\w+/=-]+$/.test(text) && mixed >= 4 && !/[a-z]{12}/.test(text)) return true;
  return text.length >= 16 && lower && upper && digit && !/[./:,()]/.test(text) && mixed >= 4;
}
