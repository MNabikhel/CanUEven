// What an app hears without being opened: which apps may, how a line of "hears" in about.json is
// read, and whether a sentence fits it. The shape is described in api.md, "hears". A line is taken
// apart here, piece by piece; it is never handed to the engine for regular expressions.
import { bare, bareZh, number, zhNumber } from '../features/said.mjs';

const MOST_LINES = 8, MOST_LONG = 120, MOST_TEXT = 60, MOST_SAID = 200;
const GAPS = ['text', 'name', 'number'];
// A line of nothing but these would fit half of what a person says.
const WEAK = new Set(['i', 'my', 'the', 'a', 'an', 'me', 'it', 'is', 'to', 'of', 'and', 'we', 'you', 'just', ...'我你了的是刚在一']);
const HAN = /\p{Script=Han}/u;
const plain = (message) => Object.assign(new Error(message), { status: 400 });

/** The apps that take part: those that came with CanUEven, and those made from its own templates. One whose code a
 *  model wrote does not; that is the owner's to decide. The only place where this is settled.
 *  named: the person named this app in the sentence, or it is on the display (assistant/apps.mjs): then any app may. */
export const mayHear = (app, { named = false } = {}) => Boolean(app && !app.broken && (named || app.included === true || (typeof app.recipe === 'string' && app.recipe)));

// ---- a sentence or a line in pieces: a word, or one Chinese character ------------------------------
const PIECE = /\p{Script=Han}|(?:(?!\p{Script=Han})[\p{L}\p{N}])(?:(?!\p{Script=Han})[\p{L}\p{N}\p{M}]|['.:&/%+,-](?=(?!\p{Script=Han})[\p{L}\p{N}]))*%?|\S/gu;
const ENDS = /^[,;.!?:…，。；！？：、—–]$/u;                                // a gap goes no further than this
let simple = null;
const known = new Map();
/** One traditional character as the simplified one, so that one line fits both ways of writing. */
function simplify(ch) {
  if (!simple) return ch;
  if (!known.has(ch)) known.set(ch, simple(ch));
  return known.get(ch);
}
const loadSimple = () => (simple ? null : import('opencc-js').then((o) => { simple = o.Converter({ from: 't', to: 'cn' }); }, () => { simple = (ch) => ch; }));
const pieces = (text) => [...String(text).matchAll(PIECE)].map((m) => ({ is: HAN.test(m[0]) ? simplify(m[0]) : m[0].toLowerCase(), from: m.index, to: m.index + m[0].length }));

// ---- reading a line ---------------------------------------------------------------------------------
/** A line as its parts: { words: [[...], ...], maybe } (one of these, may it be left out) and { gap }. Throws in plain words. */
function partsOf(say) {
  const no = (why) => plain(`"hears" has a line that cannot be used: "${[...say].slice(0, 60).join('')}". ${why}`);
  if ([...say].length > MOST_LONG) throw no(`It is longer than ${MOST_LONG} characters.`);
  const parts = [];
  let rest = say.trim();
  while (rest) {
    const gap = rest.match(/^\{([^{}]*)\}/), choice = rest.match(/^\(([^()[\]{}]*)\)/) ?? rest.match(/^\[([^()[\]{}]*)\]/), word = rest.match(/^[^()[\]{}|]+/);
    if (gap) {
      if (!GAPS.includes(gap[1])) throw no('A gap is {text}, {name} or {number}.');
      if (parts.some((p) => p.gap === gap[1])) throw no(`{${gap[1]}} can be there once.`);
      parts.push({ gap: gap[1] });
    } else if (choice) {
      const words = choice[1].split('|').map((w) => pieces(w).map((p) => p.is));
      if (words.some((w) => !w.length)) throw no('There is an empty word between its brackets.');
      parts.push({ words, maybe: choice[0][0] === '[' });
    } else if (word) { const w = pieces(word[0]).map((p) => p.is); if (w.length) parts.push({ words: [w], maybe: false }); }
    else throw no('Its brackets do not fit together.');
    rest = rest.slice((gap ?? choice ?? word)[0].length).trimStart();
  }
  const strong = (p) => p.words && !p.maybe && p.words.every((w) => w.some((x) => /[\p{L}\p{N}]/u.test(x) && !WEAK.has(x)));
  if (!parts.some(strong)) throw no('It needs a word of its own besides "I", "my", "the" and "a".');
  if (parts.some((p) => p.words?.some((w) => w.some((x) => ENDS.test(x))))) throw no('Leave out commas and end marks.');
  let open = '';                                                           // the gap before this part, with no word that is always there in between
  for (const p of parts) {
    if (p.gap && open && !(open === 'name' && p.gap === 'text' && parts[parts.indexOf(p) - 1].gap)) throw no('Between two gaps there has to be a word.');
    open = p.gap ?? (p.maybe ? open : '');
  }
  return parts;
}
/** "hears" of about.json, tidied: { en: [...], zh: [...] }, or null when there is none. A line that only looks is { say, ask: true }. */
export function checkHears(hears) {
  if (hears === undefined || hears === null) return null;
  if (typeof hears !== 'object' || Array.isArray(hears)) throw plain('"hears" has to be { "en": [ ... ], "zh": [ ... ] }.');
  const out = {};
  for (const lang of ['en', 'zh']) {
    const lines = hears[lang] ?? [];
    if (!Array.isArray(lines) || lines.length > MOST_LINES) throw plain(`"hears" can have ${MOST_LINES} lines in each language.`);
    if (!lines.length) continue;
    out[lang] = lines.map((l) => {
      const say = (typeof l === 'string' ? l : typeof l?.say === 'string' ? l.say : '').replace(/\s+/g, ' ').trim();
      if (!say) throw plain('"hears" has an empty line.');
      partsOf(say);
      return typeof l === 'object' && l.ask === true ? { say, ask: true } : say;
    });
  }
  return Object.keys(out).length ? out : null;
}
/** The lines of an app that may hear: [{ say, ask, lang, gaps }]. */
export function hearsOf(app, { named = false } = {}) {
  if (!mayHear(app, { named })) return [];
  return ['en', 'zh'].flatMap((lang) => (app.hears?.[lang] ?? []).map((l) => (typeof l === 'string' ? { say: l, ask: false } : { say: l.say, ask: l.ask === true })).map((l) => ({ ...l, lang, gaps: GAPS.filter((g) => l.say.includes(`{${g}}`)).sort((a, b) => l.say.indexOf(`{${a}}`) - l.say.indexOf(`{${b}}`)) })));
}

// ---- does a sentence fit -------------------------------------------------------------------------------
const longOf = (said, at, to) => [...said.text.slice(said.all[at].from, said.all[to - 1].to)].length;
/** May the pieces from at to (not with) to be this gap? */
function holds(gap, said, at, to) {
  const here = said.all.slice(at, to);
  if (here.some((p) => ENDS.test(p.is))) return false;
  if (gap === 'text') return longOf(said, at, to) <= MOST_TEXT;
  if (gap === 'name') return here.some((p) => HAN.test(p.is)) ? longOf(said, at, to) <= 8 : here.length <= 3 && here.every((p) => /^\p{L}/u.test(p.is));
  return Number.isFinite(numberIn(said, at, to));
}
function numberIn(said, at, to) {
  const text = said.text.slice(said.all[at].from, said.all[to - 1].to).trim();
  if (HAN.test(text)) return /^[零〇一二两兩三四五六七八九十百]+$/u.test(text) ? zhNumber(text) : NaN;
  return /^\d{1,3}(?:,\d{3})+$/.test(text) ? Number(text.replaceAll(',', '')) : /^\d/.test(text) && !/^\d+(?:[.,]\d+)?(?:\s+\d\/\d)?$|^\d\/\d$/.test(text) ? NaN : number(text);
}
/** Where the gaps are when the parts from p on fit the pieces from at on: { gap: [from, to] }, or null. Tried at most so often. */
function fit(parts, p, said, at, tries) {
  if (tries.left-- <= 0) return null;
  if (p === parts.length) return at === said.all.length ? {} : null;
  const part = parts[p];
  if (part.words) {
    for (const w of part.words) if (w.every((x, i) => said.all[at + i]?.is === x)) { const rest = fit(parts, p + 1, said, at + w.length, tries); if (rest) return rest; }
    return part.maybe ? fit(parts, p + 1, said, at, tries) : null;
  }
  // a name right before a text: only the app knows where the name ends, so the text holds both
  if (part.gap === 'name' && parts[p + 1]?.gap === 'text') return said.all.length - at < 2 ? null : fit(parts, p + 1, said, at, tries);
  for (let to = at + 1; to <= said.all.length; to++) {
    if (!holds(part.gap, said, at, to)) { if (part.gap === 'number') { if (to - at > 5) break; continue; } break; }
    const rest = fit(parts, p + 1, said, to, tries);
    if (rest) return { [part.gap]: [at, to], ...rest };
  }
  return null;
}
const QUESTION = /[?？]\s*$|(?:吗|嗎|呢|没有|沒有|没|沒|是不是|对不对|對不對|对吧|對吧)[\s。.!！…]*$/u;
const OPENING = /^(?:(?:so|well|oh|um+|uh+|er+|by the way|hey|okay|ok|对了|對了|那个|那個|嗯+|哦|呃)[\s,，]+)+/iu;
/** The first line of this app that the sentence fits: { words, found }, or null. script(text): Chinese in the characters the wearer reads. */
export async function whatFits(text, app, { script = async (t) => t, named = false } = {}) {
  const lines = hearsOf(app, { named });
  if (!lines.length || typeof text !== 'string' || !text.trim() || text.length > MOST_SAID) return null;
  await loadSimple();
  const zh = HAN.test(text), asks = QUESTION.test(text), clean = text.normalize('NFC').replace(/[’‘]/g, "'").trim().replace(OPENING, '');
  // as it was said first ("point for me"), then without the polite words around it ("I took the pill, thank you")
  const ways = [...new Set([clean.replace(/[\s.!。！…]+$/u, ''), (zh ? bareZh(clean).said : bare(clean)).replace(OPENING, '').trim()])];
  for (const words of ways) for (const l of lines) {
    if ((l.lang === 'zh') !== zh || (asks && !l.ask)) continue;
    const said = { text: words, all: pieces(words.replace(/[?？]$/u, '')) }, at = said.all.length ? fit(partsOf(l.say), 0, said, 0, { left: 20000 }) : null;
    if (!at) continue;
    const found = { ask: l.ask, say: l.say };
    for (const [gap, [from, to]] of Object.entries(at)) {
      const value = said.text.slice(said.all[from].from, said.all[to - 1].to).trim();
      found[gap] = gap === 'number' ? numberIn(said, from, to) : zh ? await script(value) : value;
    }
    return { words: zh ? await script(words.replace(/[?？]$/u, '')) : words.replace(/\?$/, ''), found };
  }
  return null;
}
/** A sentence for a line of hearsOf, with these values in its gaps, or '' when one is missing. Of a choice the first word is taken. */
export function sentenceOf(line, values = {}) {
  const zh = line.lang === 'zh';
  let missing = false;
  const out = line.say.replace(/\[[^\]]*\]/g, ' ').replace(/\(([^|)]*)[^)]*\)/g, '$1').replace(/\{(\w+)\}/g, (_, gap) => { const v = String(values[gap] ?? '').replace(/[\s,;.!?…，。；！？：、]+/gu, ' ').trim(); if (!v) missing = true; return v; });
  return missing ? '' : out.replace(/\s+/g, ' ').replace(zh ? /\s*(\p{Script=Han})\s*/gu : /^$/, '$1').trim();
}
