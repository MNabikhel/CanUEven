// "Remember that I parked on level 3, row F." What the wearer asks to keep, in their own words.
// The glasses show exactly what will be kept, and only a tap there keeps it. "Where did I park?"
// shows those words again with the day they were said. Everything is found by the code below: the
// model never sees what is kept, so it is never sent anywhere and nothing is made up about it.
//
// Off until the owner switches it on under My things (panel/kept.js). Kept in one plain file,
// remembered.json, in ctx.folder: { on, items: [{ id, at, kind: 'said' | 'answer', text, question?, changed? }] }
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { isChinese, plainSaveError } from '../lib.mjs';
import { dayOf } from '../glasses/kept.js';

export const FILE = 'remembered.json';
export const LONGEST = 1500;               // characters in one thing kept
const MOST = 5000;                         // things kept
const MOST_SHOWN = 20;                     // found things sent to the glasses at once
const WAITS_MS = 10 * 60000;               // how long "Keep this?" and "forget that" stay good for

// ---- the file --------------------------------------------------------------------------
const plain = (message, status = 500) => Object.assign(new Error(message), { status });

/** What is kept. No file yet: nothing, and switched off. Throws a plain sentence for a file
 *  that cannot be read, so that it is never written over with an empty one. */
export function readKept(folder) {
  const file = path.join(folder, FILE);
  let text;
  try { text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''); }
  catch (e) { if (e.code === 'ENOENT') return { on: false, items: [] }; throw plain(`The file with what you kept cannot be opened: ${file}. Close other programs that use it, then try again.`); }
  let data = null;
  try { data = JSON.parse(text); } catch { /* said below, without the text */ }
  if (!data || !Array.isArray(data.items)) throw plain(`The file with what you kept is damaged: ${file}. Nothing was changed in it. Move it somewhere else to start again with an empty one.`);
  return { on: data.on === true, items: data.items.filter((i) => i && typeof i.id === 'string' && typeof i.text === 'string' && i.text && Number.isFinite(i.at)) };
}

/** Written next to the old file and then put in its place: a full disk or a crash leaves the old one whole. */
function writeKept(folder, kept) {
  const file = path.join(folder, FILE), fresh = `${file}.${process.pid}.new`;
  try {
    fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
    fs.writeFileSync(fresh, `${JSON.stringify(kept, null, 2)}\n`, { mode: 0o600 });
    fs.renameSync(fresh, file);
  } catch (e) {
    try { fs.rmSync(fresh, { force: true }); } catch { /* the first problem is the one to tell */ }
    throw plain(plainSaveError(e, folder));
  }
}
/** Reads, changes and writes in one go: nothing else in this program runs in between. */
function change(folder, how) { const kept = readKept(folder), answer = how(kept); writeKept(folder, kept); return answer; }

const same = (a, b) => a.toLowerCase().replace(/[\s.,!。，！]+/gu, ' ').trim() === b.toLowerCase().replace(/[\s.,!。，！]+/gu, ' ').trim();
function add(folder, item) {
  return change(folder, (kept) => {
    if (kept.items.some((i) => i.id === item.id)) return item;            // the same tap, sent twice
    kept.items = kept.items.filter((i) => !(i.kind === item.kind && same(i.text, item.text)));   // said again: the new day counts
    if (kept.items.length >= MOST) throw plain(`${MOST} things are kept already. Delete some under My things on the computer first.`, 400);
    kept.items.push(item);
    return item;
  });
}

// ---- what waits for a tap, in memory only -------------------------------------------------
const offers = new Map();                  // id -> { kind, text, question, until }
let last = null;                           // what "forget that" means: { id, until }
let passOn = '';                           // a question the wearer sends on to the AI: not answered here a second time
let sweeping = null;
const fresh = (x) => (x && x.until > Date.now() ? x : null);
function sweep() {
  for (const [id, offer] of offers) if (!fresh(offer)) offers.delete(id);
  last = fresh(last);
  clearTimeout(sweeping); sweeping = null;
  if (offers.size || last) { sweeping = setTimeout(sweep, WAITS_MS / 10); sweeping.unref?.(); }
}
const until = () => Date.now() + WAITS_MS;
const meant = (id) => { last = id ? { id, until: until() } : null; sweep(); };
function offer(o) {
  const id = crypto.randomBytes(8).toString('hex');
  offers.set(id, { ...o, until: until() });
  while (offers.size > 20) offers.delete(offers.keys().next().value);
  sweep();
  return id;
}

// ---- what was asked for: English ----------------------------------------------------------
const POLITE = /^(?:(?:hey|ok|okay|please|so|well|and|now|can you|could you|would you|will you|i want you to|i'd like you to|i need you to)[\s,]+)*/i;
const ASKS_YOU = /\b(?:can|could|would|will) you\b/i;
const VERB = /\b(?:is|are|was|were|am|has|have|had|will|won't|can|can't|must|should|needs?|wants?|likes?|loves?|hates?|prefers?|lives?|works?|owes?|takes?|goes|starts?|ends?|opens?|closes?|costs?|put|left|lent|gave|told|met|said|bought|paid|sent|took|got|go|went|expires?|moved?|drives?|wears?|eats?|drinks?|speaks?|calls?|comes?|leaves?|\w{2,}ed)\b|['’](?:s|re|m|ve|ll|d)\b/i;
const A_MEMORY = /^(?:the |that )?(?:time|times|day|days|night|moment|one|way|song|movie|film|book|show|guy|girl|man|woman|scene|episode|game|summer|winter|year|place|trip)\b/i;
const STATES = /\b(?:is|are|was|were)\b|['’]s\b/i;
// "remember to answer in Spanish" is for the model, not something to keep
const FOR_THE_MODEL = /^(?:always |only |never |not )?(?:to )?(?:always |only |never |not )?(?:answer|reply|respond|speak (?:in|to me)|talk (?:in|to me)|use (?:short|simple|english|chinese|mandarin|metric|plain)|be (?:brief|short|concise|polite|nice|kind|honest|careful)|keep (?:it|your|the answers?|answers?))\b/i;
const THAT_ANSWER = '(?:that|this|it|(?:that|this|the|your)(?: last| previous)? (?:answer|reply|response))';

const tidy = (s) => String(s ?? '').replace(/\s+/gu, ' ').replace(/^[\s,.:;：，。；-]+|[\s,;:，；：.。]+$/gu, '').trim();
const words = (s) => { const t = tidy(s).replace(/[\s,]+(?:please|okay|ok|thanks|thank you)$/i, ''); return t.charAt(0).toUpperCase() + t.slice(1); };

function enRequest(said) {
  const asked = /\?\s*$/.test(said), s = said.replace(/[.!?\s]+$/u, '').replace(/[’‘]/g, "'").replace(POLITE, '');
  if (new RegExp(`^(?:keep|save|store|remember|note|write down) ${THAT_ANSWER}(?: down)?(?: for (?:me|later))?(?:,? please)?$`, 'i').test(s)) return { do: 'keepLast' };
  if (/^(?:forget|delete|remove|erase|scrap)(?: about)? (?:that|this|it|(?:that|this|the last) (?:one|note)|what i (?:just )?said)(?:,? please)?$/i.test(s)
    || /^(?:don't|do not) (?:keep|remember|save) (?:that|this|it)$/i.test(s)) return { do: 'forgetLast' };

  // something to keep
  if (!asked || ASKS_YOU.test(said)) {
    let m = s.match(/^(?:remember|keep (?:this )?in mind|note(?: to self)?|(?:save|keep) (?=this\s*[:,])|(?:don't|do not)(?: let me)? forget|write down|jot down|(?:make|take|keep|save|write)(?: me)?(?: down)? a (?:quick )?note)(?: for me)?\s*(?:[:,.]\s*(?:that\s+)?|this\s*[:,.]\s*|that\s+)(.+)$/is)
      ?? s.match(/^(.+?)[,.;]\s*(?:please )?(?:remember|keep|save|note) (?:that|this|it)(?:,? please| for me)*$/is);
    if (m && !/^(?:you|your|you're)\b/i.test(m[1]) && !(A_MEMORY.test(m[1]) && !STATES.test(m[1])) && !FOR_THE_MODEL.test(m[1])) return { do: 'keep', text: words(m[1]) };
    m = s.match(/^(?:make|take|keep|save|write)(?: me)?(?: down)? a (?:quick )?note (?:of|to|about)\s+(.+)$/is);
    if (m) return { do: 'keep', text: words(m[1]) };
    m = s.match(/^(?:remember|(?:don't|do not)(?: let me)? forget)(?: for me)? to\s+(.+)$/is);
    if (m && !FOR_THE_MODEL.test(m[1])) return { do: 'keep', text: words(m[1]) };
    m = s.match(/^(?:remember|(?:don't|do not)(?: let me)? forget)(?: for me)?\s+(.+)$/is);
    if (m && !/^(?:you|your|you're|that|this|when|how|what|who|where|why|which|if|me|it)\b/i.test(m[1]) && VERB.test(m[1]) && !(A_MEMORY.test(m[1]) && !STATES.test(m[1]))) return { do: 'keep', text: words(m[1]) };
  }

  // something to forget
  let m = s.match(/^(?:forget|delete|remove|erase)\s+(?:what i(?:'ve| have)? (?:said|told you|kept|saved|know|asked you to (?:remember|keep))|(?:the |my |that )?notes?)\s+(?:about|on|of)\s+(.+)$/i);
  if (m) return { do: 'forget', about: m[1], sure: true };
  m = s.match(/^(?:forget|delete|remove|erase)\s+(?:(?:about|that|where|when|what|who)\s+|(?=(?:the|my|our)\b))(.+)$/i);
  if (m && !/^(?:everything|all|it|that|this)\b/i.test(m[1])) return { do: 'forget', about: m[1] };

  // everything, or one day's
  m = s.match(/^(?:what (?:do|did|have) (?:you|i) (?:remember(?:ed)?|keep|kept|saved?)|what (?:have|did) i (?:ask(?:ed)?|tell|told) you to (?:remember|keep)|(?:show|read|open|list)(?: me)? (?:(?:everything|all|the things|all the things|what)(?: that)? (?:i|you|i've|you've|i have|you have) (?:kept|keep|saved|remembered|remember|asked you to (?:remember|keep))|(?:all )?my notes))( today| yesterday)?$/i);
  if (m) return { do: 'all', day: (m[1] ?? '').trim().toLowerCase() };

  // about something: in so many words a question for what is kept
  m = s.match(/^what (?:do|did|have) i (?:know|say|said|tell you|told you|note|noted|write down|written down|keep|kept|saved?|ask(?:ed)? you to (?:remember|keep)) (?:about|on|regarding) (.+)$/i)
    ?? s.match(/^what (?:do|did|have) you (?:remember(?:ed)?|keep|kept|saved?) about (.+)$/i)
    ?? s.match(/^do (?:i|you) (?:have|remember) (?:anything|something) (?:about|on) (.+)$/i)
    ?? s.match(/^(?:find|show|open|read)(?: me)? (?:my notes?|the notes?|what i(?:'ve| have)? (?:kept|said|know|saved|told you)) (?:about|on) (.+)$/i);
  if (m) return { do: 'show', about: m[1], sure: true };
  const known = s.match(/^[Dd]o you (?:still )?(?:remember|know) (my .+|\p{Lu}[\p{L}-]+'s .+)$/u);
  if (known) return { do: 'show', about: known[1], ...(/^my /.test(known[1]) ? { own: true } : { others: true }) };
  const q = s.replace(/^(?:(?:do|did) you (?:still )?(?:remember|know)|remind me(?: again)?|tell me(?: again)?)\s+(?=(?:where|when|what|who|whose|which|how (?:much|many))\b)/i, '');
  if (!/^(?:where|when|what|who|whose|which|how (?:much|many|old)|did (?:i|we)|have (?:i|we))\b/i.test(q)) return null;
  // advice ("what should I do about my keys") and the time are not in what was kept
  if (/\b(?:should|can|could|would|might|shall|if|best|better)\b/i.test(q) || /^what(?:'s| is) the (?:time|date|weather)\b|^what time is it\b/i.test(q)) return null;
  if (/\b(?:i|my|mine|we|our|me|i've|i'm)\b/i.test(q)) return { do: 'show', about: q, own: true, sure: /^where(?:'d| did| have)? (?:i|we)(?:'ve)? (?:park|put|leave|left|hide|hid|store)/i.test(q) };
  return { do: 'show', about: q, others: true };
}

// ---- what was asked for: Chinese ------------------------------------------------------------
// Read with the traditional forms of the characters used below written as simplified ones, one
// for one, so that the wearer's own words are cut out of the text as it was.
const FORMS = Object.fromEntries('記记 這这 個个 條条 來来 刪删 對对 說说 過过 關关 於于 麼么 嗎吗 裡里 裏里 兒儿 誰谁 幾几 點点 時时 讓让 顯显 開开 筆笔 錄录 東东 內内 們们 問问 請请 幫帮 給给 別别 車车 號号 剛刚 煩烦 應应 該该 還还 樣样 訴诉 複复 寫写 覆复 話话 將将 後后'.split(' ').map((p) => [...p]));
const plainZh = (s) => [...s].map((c) => FORMS[c] ?? c).join('');
const ZH_POLITE = /^(?:请|麻烦|你?能不能|你?可不可以|你?可以|帮我|给我|帮忙|你能|我要你|我想让你|[，, ])+/u;
const ZH_THIS = '(?:这个|这条|这|它|那个|那条|这个回答|这个答案|刚才的(?:回答|答案|那个)?|上一个(?:回答|答案)|回答|答案)';

function zhRequest(said) {
  const asked = /[?？吗嗎]\s*$/u.test(said);
  let own = said.replace(/[.!?。！？\s]+$/u, ''), s = plainZh(own);
  const lead = s.match(ZH_POLITE)?.[0].length ?? 0;
  own = own.slice(lead); s = s.slice(lead);
  if (!/吗$/u.test(s)) { const end = s.match(/(?:一下)?(?:吧|啊|哦|好吗|谢谢)$/u)?.[0].length ?? 0; if (end) { own = own.slice(0, -end); s = s.slice(0, -end); } }
  if (new RegExp(`^(?:记住|记下|保存|留下|存下)(?:来)?${ZH_THIS}$|^把${ZH_THIS}(?:记住|记下来?|保存(?:下来|起来)?|存(?:下来|起来)|留下来?)$|^(?:记下来|保存下来|存下来|留下来)$`, 'u').test(s)) return { do: 'keepLast' };
  if (new RegExp(`^(?:忘掉|忘了|忘记|删掉|删除|去掉)${ZH_THIS}$|^把${ZH_THIS}(?:忘掉|忘了|忘记|删掉|删除|去掉)$|^(?:别|不要)(?:记|记住|保存)${ZH_THIS}$`, 'u').test(s)) return { do: 'forgetLast' };
  const keep = s.match(/^(?:记住|记下来?|记一下|别忘了|别忘记|不要忘记|记得|做个笔记|写下来)(?:这个|这件事)?[：:，, ]*(?=(.+)$)/u);
  if (keep && !asked && !/^(?:你|您|用(?:中文|英文|简单)|回答)/u.test(keep[1]) && !/(?:什么|哪里|哪儿|怎么|多少|谁)$/u.test(keep[1])) return { do: 'keep', text: tidy(own.slice(keep[0].length)) };
  let m = s.match(/^(?:忘掉|忘记|忘了|删掉|删除)(?:我(?:说|记|保存)(?:过|了)?的?)?(?:关于|有关)(.+?)(?:的(?:事情?|记录|笔记|内容|话|东西))?$/u);
  if (m) return { do: 'forget', about: m[1], sure: true };
  m = s.match(/^(?:忘掉|忘记|删掉|删除)(我的.+)$/u);
  if (m) return { do: 'forget', about: m[1] };
  m = s.match(/^(今天|昨天)?(?:我(今天|昨天)?(?:让|叫)你(?:都)?记(?:住|下)?(?:了|过)?(?:些)?(?:什么|哪些(?:东西|事)?)|你(?:都)?记(?:住|得|下)(?:了)?(?:些)?什么|(?:看看?|显示|打开)(?:我)?(?:的)?(?:笔记|记录|记住的(?:东西|事情?|内容)|保存的(?:东西|内容)))$/u);
  if (m) return { do: 'all', day: { 今天: 'today', 昨天: 'yesterday' }[m[1] ?? m[2]] ?? '' };
  m = s.match(/^(?:关于|有关)(.+?)[，, ]*我(?:都)?(?:知道|说过|记过|记了|记住了|保存了|告诉过你)(?:些)?(?:什么|哪些)$/u)
    ?? s.match(/^我(?:都)?(?:知道|说过|记过|记了|保存了|告诉过你)(?:些)?(?:什么)?(?:关于|有关)(.+?)(?:的)?(?:什么|事情?|东西|内容)?$/u)
    ?? s.match(/^你(?:还)?记得(?:关于|有关)(.+?)(?:的)?(?:什么|事情?|东西)?吗?$/u);
  if (m) return { do: 'show', about: m[1], sure: true };
  if (/怎么|如何|应该|为什么|能不能|可以|最好/u.test(s) || !/哪|什么|多少|几[点号月个]|谁|何时/u.test(s)) return null;
  if (/我/u.test(s)) return { do: 'show', about: s, own: true, sure: /^我(?:把|的)?.{0,8}(?:停|放|忘)在(?:了)?(?:哪|什么地方)/u.test(s) };
  return { do: 'show', about: s, others: true };
}

/** What a sentence wants of the things kept, by its wording alone, or null. Whether something is
 *  kept about it is looked at afterwards (match, below). */
export function keptRequest(text) {
  const said = String(text ?? '').trim();
  if (!said || said.length > 4000) return null;
  return isChinese(said) ? zhRequest(said) : enRequest(said);
}

// ---- finding ----------------------------------------------------------------------------------
const NUMBERS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const IRREGULAR = { bought: 'buy', met: 'meet', told: 'tell', said: 'say', lent: 'lend', gave: 'give', given: 'give', paid: 'pay', sent: 'send', took: 'take', taken: 'take', children: 'child', wife: 'wife', kids: 'child', kid: 'child', born: 'birthday' };
const LOOSE = new Set(('a an the i me my mine we us our you your it its this that these those he she him his her they them their and or but of to in on at for with from by about as into than then there here '
  + 'is are was were be been am do does did done have has had will would can could should what where when who whom whose which how why much many old long kind sort type time day '
  + 'please again ago still just last put leave left go went going get got keep kept remember forget tell know store hide called name\'s everything anything something some any all not no').split(' '));
const ALIKE = [['park', 'car', 'parking'], ['mum', 'mom', 'mother'], ['dad', 'father'], ['wifi', 'internet', 'network'], ['phone', 'mobile', 'cell'], ['code', 'pin', 'combination', 'password'], ['flat', 'apartment'], ['doctor', 'gp']];

function stem(word) {
  if (word in NUMBERS) return String(NUMBERS[word]);
  if (Object.hasOwn(IRREGULAR, word)) return IRREGULAR[word];
  let w = word;
  if (w.length > 4 && /(?:ies|ied)$/.test(w)) w = `${w.slice(0, -3)}y`;
  else if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  if (/([bdgklmnprt])\1$/.test(w) && w !== word) w = w.slice(0, -1);
  return w.length > 3 && w.endsWith('e') ? w.slice(0, -1) : w;
}
const split = (text) => String(text).toLowerCase().replace(/[’‘]/g, "'").replace(/wi[- ]?fi/g, 'wifi').replace(/'s\b/g, '').match(/[\p{L}\p{N}]+(?:'\p{L}+)?/gu) ?? [];
const stems = (text) => split(text).map(stem);
const telling = (text) => [...new Set(split(text).filter((w) => !LOOSE.has(w) && !/'(?:m|re|ve|ll|d|t)$/.test(w)).map(stem))];

/** One letter more, less or different: a name the way speech-to-text heard it another day. */
function nearly(a, b) {
  if (a[0] !== b[0] || Math.max(a.length, b.length) < 5 || Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1 || /\d/.test(a + b)) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return a.length === b.length ? a.slice(i + 1) === b.slice(i + 1) : a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}
/** How well a word is in there: 3 itself, 2 a word for the same thing, 1 perhaps, 0 not. */
function within(word, there) {
  if (there.includes(word)) return 3;
  if (ALIKE.some((group) => { const g = group.map(stem); return g.includes(word) && g.some((w) => there.includes(w)); })) return word === 'park' ? 1 : 2;   // "where did I park": what mentions a car comes after what says parked
  return there.some((w) => nearly(w, word)) ? 1 : 0;
}

const ZH_LOOSE = /什么时候|什么地方|哪里|哪儿|哪天|哪个|哪|什么|多少|何时|几点|几号|几月|几个|谁|我们|咱们|我|你|的|把|将|在|是|了|吗|呢|有|放|到|过|关于|知道|说|还记得|记得|记|请问|叫|[\s\p{P}]/gu;
function zhTelling(text) {
  const left = plainZh(text).replace(ZH_LOOSE, ' ').split(' ').map((r) => r.replace(/^停|停$/u, '')).filter(Boolean);
  return left.length ? left : /停/u.test(text) ? ['停'] : [];
}
function zhWithin(run, there) {
  if (there.includes(run)) return 3;
  const chars = [...run];
  if (chars.length < 3) return chars.length === 2 && chars.every((c) => there.includes(c)) ? 1 : 0;
  const pairs = chars.slice(1).map((c, i) => chars[i] + c);
  return pairs.filter((p) => there.includes(p)).length * 2 >= pairs.length ? 1 : 0;
}

/** The things kept that a question is about, best first and then newest first.
 *  part: things that hold at least half of the question's words will do when none holds all. */
export function find(items, about, { part = false, others = false } = {}) {
  const zh = isChinese(about), wanted = zh ? zhTelling(about) : telling(about);
  if (!wanted.length) return [];
  // a question that does not say "my" or "I" has to name something, or say two things about it
  if (others && !zh && wanted.length < 2 && !/\s\p{Lu}/u.test(about)) return [];
  if (others && zh && wanted.join('').length < 2) return [];
  const scored = items.map((item) => {
    const whole = `${item.text}\n${item.question ?? ''}`, there = zh ? plainZh(whole) : stems(whole);
    const hits = wanted.map((w) => (zh ? zhWithin(w, there) : within(w, there)));
    // and what was kept has to be about that, not only mention it
    if (others && (item.kind !== 'said' || !(zh ? wanted.some((w) => there.slice(0, 10).includes(w)) : telling(item.text).slice(0, 2).some((w) => wanted.includes(w))))) return null;
    return { item, all: hits.every(Boolean), least: Math.min(...hits), share: hits.filter(Boolean).length / hits.length };
  }).filter(Boolean);
  let good = scored.filter((s) => s.all);
  if (good.length) { const best = Math.max(...good.map((s) => s.least)); good = good.filter((s) => s.least === best); }
  else if (part) { const best = Math.max(0, ...scored.map((s) => s.share)); good = best >= 0.5 ? scored.filter((s) => s.share === best) : []; }
  return good.map((s) => s.item).sort((a, b) => b.at - a.at);
}

// ---- what is said back --------------------------------------------------------------------------
const SAY = {
  en: {
    off: 'Not kept: keeping things is switched off.\n\nTo use it, open CanUEven on the computer, go to My things and tick "Keep what I ask it to keep".',
    noAnswer: 'There is no answer to keep yet. Ask a question first, then say "keep that".',
    workIq: 'Not kept: Work IQ is on, and an answer can hold company information. You can still say "remember that ..." with your own words.',
    long: `That is too long to keep. ${LONGEST} characters is the most.`,
    none: 'Nothing is kept about that.\n\nTo keep something, say "remember that ..."', empty: 'Nothing is kept yet.\n\nTo keep something, say "remember that ..."',
    noneThen: { today: 'Nothing was kept today.', yesterday: 'Nothing was kept yesterday.' },
    already: 'That is kept already.', late: 'Not kept: that was too long ago. Say it once more.', offNow: 'Not kept: keeping things was switched off on the computer.',
    offer: (t) => `Keep this?\n"${t}"\n(Only a tap on the glasses keeps it. On this computer, use My things.)`,
    forget: '(Only a tap on the glasses forgets it. On this computer, use My things.)', forgetHead: 'Forget this?', more: (n) => `(and ${n} more, under My things)`,
  },
  zh: {
    off: '没有记下：这个功能还没有打开。\n\n请在电脑上打开 CanUEven，进入 My things，勾选“Keep what I ask it to keep”。',
    noAnswer: '还没有可以保存的回答。先问一个问题，再说“记住这个”。',
    workIq: '没有保存：Work IQ 已打开，回答里可能有公司信息。你仍然可以用自己的话说“记住……”。',
    long: `太长了，最多可以记 ${LONGEST} 个字。`,
    none: '没有记过这件事。\n\n想记下什么，可以说“记住……”。', empty: '还没有记下任何东西。\n\n想记下什么，可以说“记住……”。',
    noneThen: { today: '今天没有记下什么。', yesterday: '昨天没有记下什么。' },
    already: '这个已经记下了。', late: '没有记下：时间太久了，请再说一次。', offNow: '没有记下：电脑上已经关掉了这个功能。',
    offer: (t) => `要记下这个吗？\n“${t}”\n（在眼镜上点一下才会记下。在这台电脑上，请用 My things。）`,
    forget: '（在眼镜上点一下才会删除。在这台电脑上，请用 My things。）', forgetHead: '要忘掉这个吗？', more: (n) => `（还有 ${n} 条，在 My things 里）`,
  },
};
const wordsFor = (ctx) => (ctx.zh ? SAY.zh : SAY.en);
const forGlasses = ({ id, at, text, question }) => ({ id, at, text, ...(question ? { question } : {}) });

function shown(items, asked, ctx) {
  const say = wordsFor(ctx), some = items.slice(0, MOST_SHOWN), forget = asked.do.startsWith('forget');
  if (!forget) meant(some[0].id);
  const reply = [...(forget ? [say.forgetHead] : []), ...some.slice(0, 5).map((i) => `${dayOf(i.at, Date.now(), ctx.lang)}:\n${i.text}`),
    ...(items.length > 5 ? [say.more(items.length - 5)] : []), ...(forget ? [say.forget] : [])].join('\n\n');
  return { reply, tool: { kind: 'kept', do: forget ? 'forget' : 'show', items: some.map(forGlasses), ...(asked.ask ? { ask: asked.ask } : {}) } };
}

export default {
  name: 'kept',

  /** Only what is meant for this feature. A question becomes one for the things kept only when
   *  something kept answers to all of it, or when it says so in as many words. */
  async match(text, ctx) {
    const asked = keptRequest(text), before = fresh(last), sentOn = passOn && passOn === text;
    passOn = '';
    if (!asked || !asked.do.startsWith('forget')) meant('');               // "forget that" is about the thing just before it
    if (!asked || sentOn) return null;
    let kept;
    // a file that cannot be read must not stand in the way of ordinary questions
    try { kept = readKept(ctx.folder); } catch (e) { if (['keep', 'keepLast', 'all'].includes(asked.do)) return { ...asked, problem: e }; return null; }
    if (asked.do === 'keep' || asked.do === 'keepLast') return { ...asked, on: kept.on, already: Boolean(before) && kept.items.some((i) => i.id === before.id) };
    if (!kept.on) return null;
    if (asked.do === 'forgetLast') {
      const item = before && kept.items.find((i) => i.id === before.id);
      return item ? { ...asked, items: [item] } : null;
    }
    if (asked.do === 'all') {
      const day = (at) => new Date(at).toDateString(), then = new Date();
      if (asked.day === 'yesterday') then.setDate(then.getDate() - 1);
      return { ...asked, items: kept.items.filter((i) => !asked.day || day(i.at) === day(then)).sort((a, b) => b.at - a.at) };
    }
    // Chinese is compared in one kind of characters, whichever it was kept in
    const items = ctx.zh ? await Promise.all(kept.items.map(async (i) => ({ ...i, text: await ctx.script(i.text), question: i.question && await ctx.script(i.question), was: i }))) : kept.items;
    const found = find(items, asked.about, { part: Boolean(asked.sure) && !asked.own, others: Boolean(asked.others) }).map((i) => i.was ?? i);
    if (!found.length && !asked.sure) return null;
    // not said in as many words: a tap sends the question on to the AI. The same while Work IQ is on, which may know more.
    return { ...asked, items: found, ...(asked.others || (asked.own && ctx.cfg.workIq) ? { ask: text } : {}) };
  },

  async run(asked, ctx) {
    const say = wordsFor(ctx);
    if (asked.problem) throw asked.problem;
    if (asked.do === 'keep' || asked.do === 'keepLast') {
      if (!asked.on) return { reply: say.off };
      let what = { kind: 'said', text: asked.text };
      if (asked.do === 'keepLast') {
        if (asked.already) return { reply: say.already };
        if (ctx.cfg.workIq) return { reply: say.workIq };                  // what an answer said is not written down while it is on
        const talk = ctx.talk(), at = talk.findLastIndex((m) => m.role === 'assistant');
        if (at === -1) return { reply: say.noAnswer };
        what = { kind: 'answer', text: String(talk[at].content).trim(), question: String(talk[at - 1]?.content ?? '').slice(0, 300) };
      }
      if ([...what.text].length > LONGEST) return { reply: say.long };
      return { reply: say.offer(what.text), tool: { kind: 'kept', do: 'keep', id: offer(what), text: what.text, ...(what.question ? { question: what.question } : {}) } };
    }
    if (!asked.items.length) return { reply: asked.do === 'all' ? say.noneThen[asked.day] ?? say.empty : say.none };
    return shown(asked.items, asked, ctx);
  },

  // From the page on the phone. It names a thing by its id and never sends words to keep: those
  // wait here, so what is written down is what was offered.
  phone: {
    'POST kept-yes': (ctx, { body }) => {
      const id = String(body?.id ?? ''), kept = readKept(ctx.folder);
      const no = (why) => ({ ok: false, en: SAY.en[why], zh: SAY.zh[why] });
      if (kept.items.some((i) => i.id === id)) { meant(id); return { ok: true }; }   // the answer to the first tap was lost on the way
      const what = fresh(offers.get(id));
      if (!what) return no('late');
      if (!kept.on) { offers.delete(id); return no('offNow'); }
      if (what.kind === 'answer' && ctx.cfg.workIq) { offers.delete(id); return no('workIq'); }
      add(ctx.folder, { id, at: Date.now(), kind: what.kind, text: what.text, ...(what.question ? { question: what.question } : {}) });
      offers.delete(id);
      meant(id);
      return { ok: true };
    },
    /** A double tap on "Keep this?", also when the tap before it had just been sent. */
    'POST kept-no': (ctx, { body }) => {
      const id = String(body?.id ?? '');
      offers.delete(id);
      if (readKept(ctx.folder).items.some((i) => i.id === id)) change(ctx.folder, (kept) => { kept.items = kept.items.filter((i) => i.id !== id); });
      return { ok: true };
    },
    'POST kept-forget': (ctx, { body }) => {
      const id = String(body?.id ?? '');
      if (readKept(ctx.folder).items.some((i) => i.id === id)) change(ctx.folder, (kept) => { kept.items = kept.items.filter((i) => i.id !== id); });
      meant('');
      return { ok: true };
    },
    /** Which of several is on the display, for "forget that". */
    'POST kept-seen': (ctx, { body }) => { meant(String(body?.id ?? '')); return { ok: true }; },
    /** "Ask the AI instead": the same question comes once more, and is not for here. */
    'POST kept-ask': (ctx, { body }) => { passOn = String(body?.text ?? ''); return { ok: true }; },
  },

  pc: {
    'GET kept': (ctx) => { const { on, items } = readKept(ctx.folder); return { on, items: items.sort((a, b) => b.at - a.at), longest: LONGEST, file: path.join(ctx.folder, FILE) }; },
    'POST kept-switch': (ctx, { body }) => { change(ctx.folder, (kept) => { kept.on = body?.on === true; }); if (body?.on !== true) offers.clear(); return { ok: true }; },
    /** New (no id), or other words for one that is there. */
    'POST kept-save': (ctx, { body }) => {
      const text = String(body?.text ?? '').trim();
      if (!text) throw plain('Write something first.', 400);
      if ([...text].length > LONGEST) throw plain(`That is too long. ${LONGEST} characters is the most.`, 400);
      if (!body.id) { add(ctx.folder, { id: crypto.randomBytes(8).toString('hex'), at: Date.now(), kind: 'said', text }); return { ok: true }; }
      change(ctx.folder, (kept) => {
        const item = kept.items.find((i) => i.id === body.id);
        if (!item) throw plain('That one is not there any more.', 404);
        if (item.text !== text) Object.assign(item, { text, changed: Date.now() });
      });
      return { ok: true };
    },
    'POST kept-delete': (ctx, { body }) => { change(ctx.folder, (kept) => { kept.items = kept.items.filter((i) => i.id !== body?.id); }); return { ok: true }; },
    'POST kept-delete-all': (ctx) => { offers.clear(); meant(''); change(ctx.folder, (kept) => { kept.items = []; }); return { ok: true }; },
  },
};
