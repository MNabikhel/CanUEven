// What an app hears without being opened: which apps may, how a line of "hears" in about.json is
// read, and whether a sentence fits it. The shape is described in api.md, "hears". A line is taken
// apart here, piece by piece; it is never handed to the engine for regular expressions.
import { bare, bareZh, number, zhNumber } from '../features/said.mjs';
import { unsaid } from '../answers.mjs';

const MOST_LINES = 8, MOST_LONG = 120, MOST_TEXT = 60, MOST_SAID = 200;
const GAPS = ['text', 'name', 'number'];
// A line of nothing but these would fit half of what a person says.
const WEAK = new Set(['i', 'my', 'the', 'a', 'an', 'me', 'it', 'is', 'to', 'of', 'and', 'we', 'you', 'just', ...'我你了的是刚在一']);
const HAN = /\p{Script=Han}/u;
const plain = (message) => Object.assign(new Error(message), { status: 400 });

/** The apps that take part: those that came with CanUEven, and those made from its own templates. One whose code a
 *  model wrote does not; that is the owner's to decide. The only place where this is settled.
 *  named: the person named this app in the sentence, or it is on the display (assistant/apps.mjs): then any app may. */
export const mayHear = (app, { named = false } = {}) => Boolean(app && !app.broken && (named === true || app.included === true || typeof app.recipe?.kind === 'string'));

// ---- a sentence or a line in pieces: a word, or one Chinese character ------------------------------
const PIECE = /\p{Script=Han}|(?:(?!\p{Script=Han})[\p{L}\p{N}])(?:(?!\p{Script=Han})[\p{L}\p{N}\p{M}]|['.:&/%+,-](?=(?!\p{Script=Han})[\p{L}\p{N}]))*%?|\S/gu;
const ENDS = /^[,;.!?:…，。；！？：、—–]$/u;                                // a gap goes no further than this
const SOFT = /^[,:，：、]$/u;                                             // but before or inside a gap of words these are a space
let simple = null;
const known = new Map();
/** One traditional character as the simplified one, so that one line fits both ways of writing. */
function simplify(ch) {
  if (!simple) return ch;
  if (!known.has(ch)) known.set(ch, simple(ch));
  return known.get(ch);
}
const loadSimple = () => (simple ? null : import('opencc-js').then((o) => { simple = o.Converter({ from: 't', to: 'cn' }); read.clear(); }, () => { simple = (ch) => ch; }));
const pieces = (text) => [...String(text).matchAll(PIECE)].map((m) => ({ is: HAN.test(m[0]) ? simplify(m[0]) : m[0].toLowerCase(), from: m.index, to: m.index + m[0].length }));

// ---- reading a line ---------------------------------------------------------------------------------
/** "one point" is also written "1 point", 一分 also 1分: a count is the same in words and as a digit. */
const COUNT = Object.fromEntries([...'one two three four five six seven eight nine ten'.split(' ').map((w, i) => [w, String(i + 1)]), ...[...'一二三四五六七八九十'].map((w, i) => [w, String(i + 1)]), ['两', '2']]);
const alike = (x, y) => x === y || (x !== undefined && y !== undefined && (COUNT[x] ?? x) === (COUNT[y] ?? y));
const read = new Map();
/** The parts of a line that has been checked, taken apart once: every question is held against all of them. */
function partsKept(say) {
  if (!read.has(say)) { if (read.size > 1000) read.clear(); read.set(say, partsOf(say)); }
  return read.get(say);
}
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
      partsKept(say);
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
  if (here.some((p) => ENDS.test(p.is) && !(gap === 'text' && SOFT.test(p.is)))) return false;
  if (gap === 'text') return longOf(said, at, to) <= MOST_TEXT;
  if (gap === 'name') return here.some((p) => HAN.test(p.is)) ? longOf(said, at, to) <= 8 && !/[帮幫哪谁誰最吗嗎]|什[么麼]|我想|想要/u.test(here.map((p) => p.is).join('')) : here.length <= 3 && here.every((p, i) => (i ? /^[\p{L}\p{N}]/u : /^\p{L}/u).test(p.is));   // "player 2"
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
    for (const w of part.words) if (w.every((x, i) => alike(said.all[at + i]?.is, x))) { const rest = fit(parts, p + 1, said, at + w.length, tries); if (rest) return rest; }
    return part.maybe ? fit(parts, p + 1, said, at, tries) : null;
  }
  while (at < said.all.length && SOFT.test(said.all[at].is)) at++;          // "my next meeting: ask about dates"
  // a name right before a text: only the app knows where the name ends, so the text holds both
  if (part.gap === 'name' && parts[p + 1]?.gap === 'text') return said.all.length - at < 2 ? null : fit(parts, p + 1, said, at, tries);
  for (let to = at + 1; to <= said.all.length; to++) {
    if (!holds(part.gap, said, at, to)) { if (part.gap === 'number') { if (to - at > 5) break; continue; } break; }
    const rest = fit(parts, p + 1, said, to, tries);
    if (rest) return { [part.gap]: [at, to], ...rest };
  }
  return null;
}
const QUESTION = /[?？][\s.。!！]*$|(?:吗|嗎|呢|没有|沒有|没|沒|是不是|对不对|對不對|对吧|對吧)[\s。.!！…]*$/u;
const OPENING = /^(?:(?:so|and|well|oh|um+|uh+|er+m?|by the way|hey|hi|hello|okay|ok|al ?right|all right|right|yes|yeah|now|actually|对了|對了|那个|那個|那|好的?|哦|现在|現在)(?:[\s,，.…]+|(?=我|开始|開始))|(?:嗯|呃)+[\s,，.…]*|(?:请问|請問)[\s,，]*|(?:(?:can|could) you )?(?:please )?(?:tell|remind) me (?=when\b|how\b|what\b))+/iu;
const CLOSING = /(?:[\s,，.。!！…;；]+|[\s,，]+(?:by the way|thanks?(?: you)?)|(?<!\b(?:to|until|till|from|since|than|(?:to|until|till|from|since|than) (?:right|just)))[\s,，]+(?:(?:just|right) now|now)|,\s*(?:okay|ok|please)|[\s,，.。!！…]*(?:谢谢|謝謝)(?:你|您)?|(?<=\p{Script=Han})[呢啊呀啦咯喽])$/iu;
// "I took the wrong train", "I took the pill and feel sick what should I do": told to get an answer, not to have it noted.
const ANSWER = new RegExp([
  "\\b(?:what|how|why|where|when|which|who) (?:now|next|else|about|to do|should|do|does|did|can|could|is|are|was|were|will|would)\\b", "\\b(?:should|can|could|may|must|am|do|did|will|shall) i\\b", "\\b(?:is|was) (?:it|that|this)\\b",
  "\\bany (?:tips|ideas|advice|suggestions|thoughts|recommendations|good)\\b", "\\b(?:help(?: me)?|why|hurts?)$", "\\bwhat happen", "\\b(?:can|could|would) you\\b", "\\b(?:wrong|too (?:much|many)|but|because|did not|by (?:mistake|accident)|accidentally)\\b",
  "\\b(?:i|i'm|still|and|now) (?:now |still )?(?:feel|feeling|hurts?|sick|dizzy|can't|cannot|don't|doesn't)\\b", "\\band now (?:i|it|he|she|they|we|my|the)\\b",
  '(?<!(?:教|告诉|看看|问|想|商量).{0,4})怎么|咋办|什么(?:好|$)|为什么|为啥|什么意思|有什么|应该|该不该|能不能|可不可以|可以吗|是不是|会不会|要不要|有没有|多少|错|太多|但|可是|结果(?=我|他|她|它|还|却|没)|还是|不舒服|难受|[疼痛](?![药风])',
].join('|'), 'iu');
/** "I promised Anna to call her, remind me at five": the part after the comma is an order of its own, which a note would lose. */
const ORDER_FIRST = /^\s*(?:(?:please|can you|could you|will you|would you)\s+)*(?:remind|wake) (?:me|us)\b(?!\s+(?:when|how|what)\b)|^\s*(?:(?:请|請|麻烦|麻煩|帮我|幫我)[\s，,]*)*(?:到时候|到時候)?(?:提醒我|记得|記得|别忘|別忘|叫醒我|叫我)/iu;
const AND_ORDER = /[,:;，、：；]\s*(?:(?:and|then|so|also|please)\s+)*(?:(?:remind|tell|give|show|read|wake|send|text) (?:me|us)\b|set (?:a|an) (?:timer|alarm|reminder)\b)|[，、：；,]\s*(?:然后|然後|再|请|請)?(?:提醒我|告诉我|告訴我|帮我|幫我|给我|給我|定个|定個|设个|設個)/iu;
// Before an order to an app, "please" and "for me" say nothing more: "帮我停止工作". Before anything else they make it a request.
const ZH_ASKING = /^(?:(?:请|請|麻烦|麻煩)[\s，,]*)?(?:(?:帮我|幫我|给我|給我)[\s，,]*)?(?=开始|開始|继续|繼續|接着|接著|停|结束|結束|收工|切换|切換|换到|換到)/u;
/** What a wearer says about it all the same, in the words lines are written in: "I've already fed the cat, by the way" is "I fed the cat". */
const PAST = { taken: 'took', given: 'gave', seen: 'saw', done: 'did', eaten: 'ate', drunk: 'drank', gone: 'went', written: 'wrote', spoken: 'spoke', swum: 'swam' };
function plainly(text) {
  let s = text.normalize('NFC').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').replace(/^[\s"“”「」–—-]+|["“”「」]+(?=[\s.,!?。！？]*$)/gu, '').replace(/\b(Dr|Mr|Mrs|Ms|St|Prof)\. /g, '$1 '), was;
  s = s.replace(/[\s,]+(?:um+|uh+|erm+)(?=[\s,.])[\s,.]*/gi, ' ').trim();
  do { was = s; s = s.replace(OPENING, '').replace(CLOSING, ''); } while (s !== was);
  s = s.replace(/^when'd /i, 'when did ').replace(/^just (?=[a-z])/i, 'I just ').replace(/^(?=刚|剛)/u, '我');
  s = s.replace(/^我(?:已经|已經)/u, '我').replace(/^(我[刚剛])才/u, '$1');
  return s.replace(/^i('ve| have)?((?: (?:just|already|actually|finally|now|only))*) ([a-z]+)/i, (all, have, extra, verb) => (have || extra ? `I${/just/i.test(extra) ? ' just' : ''} ${(have && Object.hasOwn(PAST, verb.toLowerCase()) && PAST[verb.toLowerCase()]) || verb}` : all));
}
/** The first line of this app that the sentence fits: { words, found }, or null. script(text): Chinese in the characters the wearer reads. */
export async function whatFits(text, app, { script = async (t) => t, named = false } = {}) {
  const lines = hearsOf(app, { named });
  if (!lines.length || typeof text !== 'string' || !text.trim() || text.length > MOST_SAID || unsaid(text)) return null;
  // an order to be reminded or woken is the clock's, whatever words follow it
  if (ORDER_FIRST.test(text)) return null;
  const zh = HAN.test(text);
  if (zh) await loadSimple();
  const clean = plainly(text), asks = QUESTION.test(text) || ANSWER.test(zh ? [...clean].map(simplify).join('') : clean) || AND_ORDER.test(clean);
  // as it was said first ("point for me"), then without the polite words around it, and without "just" for a line that has none
  // In Chinese those words may be what makes it a wish or a request ("我想…", "可以…了"): only a line that looks takes them all off.
  const polite = plainly(zh ? bareZh(clean).said : bare(clean)), ordered = zh ? clean.replace(ZH_ASKING, '') : polite;
  const ways = [...new Set([clean, ordered, polite, clean.replace(/^I just /, 'I ').replace(/^我[刚剛]{1,2}/u, '我')])];
  for (const words of ways) for (const l of lines) {
    if ((l.lang === 'zh') !== zh || (asks && !l.ask) || (zh && !l.ask && words === polite && words !== clean && words !== ordered)) continue;
    const said = { text: words, all: pieces(words.replace(/[\s?？]+$/u, '')) }, at = said.all.length ? fit(partsKept(l.say), 0, said, 0, { left: 20000 }) : null;
    if (!at) continue;
    const found = { ask: l.ask, say: l.say };
    for (const [gap, [from, to]] of Object.entries(at)) {
      const value = said.text.slice(said.all[from].from, said.all[to - 1].to).replace(/[\s,:，：、]+$/u, '').trim();
      found[gap] = gap === 'number' ? numberIn(said, from, to) : zh ? await script(value) : value;
    }
    return { words: await (zh ? script : String)(words.replace(/[\s?？]+$/u, '')), found };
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
