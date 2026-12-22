// What the names and numbers of glyphs in a PDF's fonts stand for, for pdf.mjs. The published
// tables (Adobe's encodings and glyph names), cut down to what papers use: accented letters are
// put together from the letter and the name of the accent instead of being listed.
const dos = (label) => { const d = new TextDecoder(label); return Array.from({ length: 256 }, (_, c) => (c < 32 ? undefined : d.decode(Uint8Array.of(c)))); };
const win = dos('windows-1252');
win[127] = win[129] = win[141] = win[143] = win[144] = win[157] = '•';

const NAMES = {
  space: ' ', nbspace: ' ', nonbreakingspace: ' ', exclam: '!', quotedbl: '"', numbersign: '#', dollar: '$', percent: '%', ampersand: '&', quotesingle: "'", parenleft: '(', parenright: ')',
  asterisk: '*', plus: '+', comma: ',', hyphen: '-', minus: '−', period: '.', slash: '/', zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7',
  eight: '8', nine: '9', colon: ':', semicolon: ';', less: '<', equal: '=', greater: '>', question: '?', at: '@', bracketleft: '[', backslash: '\\', bracketright: ']',
  asciicircum: '^', underscore: '_', grave: '`', braceleft: '{', bar: '|', braceright: '}', asciitilde: '~', quoteleft: '‘', quoteright: '’', quotedblleft: '“', quotedblright: '”',
  quotesinglbase: '‚', quotedblbase: '„', guillemotleft: '«', guillemotright: '»', guilsinglleft: '‹', guilsinglright: '›', endash: '–', emdash: '—', dash: '–', ellipsis: '…', bullet: '•',
  periodcentered: '·', middot: '·', dagger: '†', daggerdbl: '‡', section: '§', paragraph: '¶', copyright: '©', registered: '®', trademark: '™', degree: '°', cent: '¢', sterling: '£',
  yen: '¥', Euro: '€', euro: '€', currency: '¤', florin: 'ƒ', perthousand: '‰', exclamdown: '¡', questiondown: '¿', brokenbar: '¦', logicalnot: '¬', plusminus: '±', multiply: '×', divide: '÷',
  onehalf: '½', onequarter: '¼', threequarters: '¾', onesuperior: '¹', twosuperior: '²', threesuperior: '³', ordfeminine: 'ª', ordmasculine: 'º', mu: 'µ', fraction: '⁄', softhyphen: '\u00ad', sfthyphen: '\u00ad',
  AE: 'Æ', ae: 'æ', OE: 'Œ', oe: 'œ', Oslash: 'Ø', oslash: 'ø', germandbls: 'ß', dotlessi: 'ı', dotlessj: 'ȷ', Lslash: 'Ł', lslash: 'ł', Eth: 'Ð', eth: 'ð', Thorn: 'Þ', thorn: 'þ', Dcroat: 'Đ', dcroat: 'đ', Hbar: 'Ħ', hbar: 'ħ',
  ff: 'ff', fi: 'fi', fl: 'fl', ffi: 'ffi', ffl: 'ffl', st: 'st', acute: '´', dieresis: '¨', circumflex: 'ˆ', tilde: '˜', macron: '¯', cedilla: '¸', caron: 'ˇ', breve: '˘', dotaccent: '˙', ring: '˚', ogonek: '˛', hungarumlaut: '˝',
  notequal: '≠', lessequal: '≤', greaterequal: '≥', approxequal: '≈', infinity: '∞', summation: '∑', product: '∏', radical: '√', integral: '∫', partialdiff: '∂', lozenge: '◊', arrowright: '→', arrowleft: '←', arrowup: '↑', arrowdown: '↓',
  checkmark: '✓', check: '✓', square: '□', filledbox: '■', H18533: '■', circle: '○', H22073: '□', openbullet: '◦', triagrt: '►', element: '∈', similar: '∼', equivalence: '≡', proportional: '∝', therefore: '∴', asteriskmath: '*', bulletmath: '•', visiblespace: ' ',
  Alpha: 'Α', Beta: 'Β', Gamma: 'Γ', Delta: 'Δ', Epsilon: 'Ε', Zeta: 'Ζ', Eta: 'Η', Theta: 'Θ', Iota: 'Ι', Kappa: 'Κ', Lambda: 'Λ', Mu: 'Μ', Nu: 'Ν', Xi: 'Ξ', Omicron: 'Ο', Pi: 'Π', Rho: 'Ρ', Sigma: 'Σ', Tau: 'Τ', Upsilon: 'Υ', Phi: 'Φ', Chi: 'Χ', Psi: 'Ψ', Omega: 'Ω',
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', iota: 'ι', kappa: 'κ', lambda: 'λ', nu: 'ν', xi: 'ξ', omicron: 'ο', pi: 'π', rho: 'ρ', sigma: 'σ', sigma1: 'ς', tau: 'τ', upsilon: 'υ', phi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
};
const ACCENTS = { grave: '\u0300', acute: '\u0301', circumflex: '\u0302', tilde: '\u0303', macron: '\u0304', breve: '\u0306', dotaccent: '\u0307', dieresis: '\u0308', ring: '\u030a', hungarumlaut: '\u030b', caron: '\u030c', cedilla: '\u0327', commaaccent: '\u0327', ogonek: '\u0328' };

/** The text a glyph name stands for ("eacute", "uni00E9", "f_i", "a.sc"), or undefined. */
export function glyphText(name) {
  const plain = String(name).replace(/(.)\..*$/, '$1');
  if (Object.hasOwn(NAMES, plain)) return NAMES[plain];
  if (/^[A-Za-z]$/.test(plain)) return plain;
  const uni = plain.match(/^uni((?:[0-9A-Fa-f]{4})+)$/) ?? plain.match(/^u([0-9A-Fa-f]{4,6})$/);
  if (uni) { try { return plain.startsWith('uni') ? uni[1].match(/.{4}/g).map((h) => String.fromCharCode(parseInt(h, 16))).join('') : String.fromCodePoint(parseInt(uni[1], 16)); } catch { return undefined; } }
  if (plain.includes('_')) { const parts = plain.split('_').map(glyphText); return parts.every(Boolean) ? parts.join('') : undefined; }
  const accented = plain.match(/^([A-Za-z])([a-z]+)$/);
  if (accented && Object.hasOwn(ACCENTS, accented[2])) return (accented[1] + ACCENTS[accented[2]]).normalize('NFC');
  const small = plain.match(/^([a-z]+)small$/i);
  return small ? glyphText(small[1]) : undefined;
}

const standard = Array.from({ length: 256 }, (_, c) => (c >= 32 && c < 127 ? String.fromCharCode(c) : undefined));
standard[39] = '’'; standard[96] = '‘';
Object.entries({ 161: '¡¢£⁄¥ƒ§¤\'“«‹›ﬁﬂ', 177: '–†‡·', 182: '¶•‚„”»…‰', 191: '¿', 193: '`´ˆ˜¯˘˙¨', 202: '˚¸', 205: '˝˛ˇ—', 225: 'Æ', 227: 'ª', 232: 'ŁØŒº', 241: 'æ', 245: 'ı', 248: 'łøœß' })
  .forEach(([from, text]) => [...text].forEach((ch, i) => { standard[Number(from) + i] = ch.normalize('NFKC').length > 1 && /[ﬁﬂ]/.test(ch) ? ch.normalize('NFKC') : ch; }));

const symbol = [...standard];
[...'ΑΒΧΔΕΦΓΗΙϑΚΛΜΝΟΠΘΡΣΤΥςΩΞΨΖ'].forEach((ch, i) => { symbol[65 + i] = ch; });
[...'αβχδεφγηιϕκλμνοπθρστυϖωξψζ'].forEach((ch, i) => { symbol[97 + i] = ch; });
Object.assign(symbol, { 45: '−', 163: '≤', 165: '∞', 176: '°', 177: '±', 179: '≥', 180: '×', 183: '•', 184: '÷', 185: '≠', 187: '≈', 188: '…', 160: '€', 172: '←', 173: '↑', 174: '→', 175: '↓', 210: '®', 211: '©', 212: '™' });
const dingbats = Array.from({ length: 256 }, (_, c) => (c === 32 ? ' ' : undefined));
Object.assign(dingbats, { 51: '✓', 52: '✔', 53: '✕', 54: '✖', 55: '✗', 56: '✘', 108: '●', 109: '❍', 110: '■', 111: '❏', 113: '❑', 114: '❒', 117: '◆', 216: '➢', 220: '➜', 222: '➞' });
for (let i = 0; i < 10; i++) { dingbats[172 + i] = String.fromCodePoint(0x2460 + i); dingbats[182 + i] = String.fromCodePoint(0x2776 + i); }

export const BASE_ENCODINGS = { WinAnsiEncoding: win, MacRomanEncoding: dos('macintosh'), StandardEncoding: standard, Symbol: symbol, ZapfDingbats: dingbats };

// How wide the letters from the space (32) to ~ (126) are in the two most used of the fonts a PDF
// may use without bringing them along, in thousandths of the size.
export const HELVETICA = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, ...Array(10).fill(556), 278, 278, 584, 584, 584, 556, 1015,
  667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333,
  556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
export const TIMES = [250, 333, 408, 500, 500, 833, 778, 180, 333, 333, 500, 564, 250, 333, 250, 278, ...Array(10).fill(500), 278, 278, 564, 564, 564, 444, 921,
  722, 667, 667, 722, 611, 556, 722, 722, 333, 389, 722, 611, 889, 722, 722, 556, 722, 667, 556, 611, 722, 722, 944, 722, 722, 611, 333, 278, 333, 469, 500, 333,
  444, 500, 444, 500, 444, 333, 500, 500, 278, 278, 500, 278, 778, 500, 500, 500, 500, 333, 389, 278, 500, 500, 722, 500, 500, 444, 480, 200, 480, 541];
