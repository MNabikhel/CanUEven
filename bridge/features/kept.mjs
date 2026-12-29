// "Remember that I parked on level 3, row F." What the wearer asks to keep, in their own words.
// The glasses show exactly what will be kept, and only a tap there keeps it. "Where did I park?"
// shows those words again with the day they were said. Everything is found by the code below, with one
// place where a model gets notes: when the wearer asks what they have about something (look everywhere,
// brief me), the notes that fit may be given to a model on this very computer, to word the answer
// (assistant/run.mjs, mayTell). No other model gets them.
//
// Off until the owner switches it on under My things (panel/kept.js). Kept in one plain file,
// remembered.json, in ctx.folder:
// { on, encryptedOnly?, items: [{ id, at, kind: 'said' | 'answer', text, question?, changed? }] }
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { isChinese, othersWait, phonePage, plainSaveError, readText } from '../lib.mjs';
import { replaceFile } from '../update.mjs';
import { dayOf } from '../glasses/kept.js';
import { photoRequest, pictureHeld } from './photo.mjs';
import { tableInTaiwan } from './taiwan.mjs';
import { correction } from '../answers.mjs';
import { ownOff, offSaid, OFF } from './off.mjs';
import { glassApps } from './glassapps.mjs';
import { mayHear, whatFits } from '../glassapps/hears.mjs';
import { appKnows } from './hears.mjs';

export const FILE = 'remembered.json';
export const LONGEST = 1500;               // characters in one thing kept
const MOST = 5000;                         // things kept
const MOST_SHOWN = 20;                     // found things sent to the glasses at once
const WAITS_MS = 10 * 60000;               // how long "Keep this?" and "forget that" stay good for

// ---- the file --------------------------------------------------------------------------
const plain = (message, status = 500) => Object.assign(new Error(message), { status });

/** What is kept. No file yet: nothing, and switched off. Throws a plain sentence for a file
 *  that cannot be read, so that it is never written over with an empty one. */
export function readKept(folder, tries = 0) {
  const file = path.join(folder, FILE);
  let text, saved = 0;
  try { saved = Math.round(fs.statSync(file).mtimeMs); text = readText(file, tries); }
  catch (e) { if (e.code === 'ENOENT') return { on: false, encryptedOnly: false, items: [], strange: [] }; throw plain(`The file with what you kept cannot be opened: ${file}. Close other programs that use it, then try again.`); }
  let data = null;
  try { data = JSON.parse(text); } catch { /* said below, without the text */ }
  if (!data || !Array.isArray(data.items)) throw Object.assign(plain(`The file with what you kept is damaged: ${file}. Nothing was changed in it. Move it somewhere else to start again with an empty one.`), { damaged: true });
  // Someone may have written in the file by hand: what misses its number or its day gets one, and
  // what cannot be read at all is put back as it was at the next save (strange).
  const items = [], strange = [];
  data.items.forEach((i, n) => {
    if (typeof i?.text !== 'string' || !i.text.trim()) { strange.push(i); return; }
    const at = Number.isFinite(i.at) ? i.at : Date.parse(i.at);
    items.push({ ...i, id: typeof i.id === 'string' && i.id ? i.id : crypto.createHash('sha256').update(`${n} ${i.text}`).digest('hex').slice(0, 16), at: Number.isFinite(at) ? at : saved, kind: i.kind === 'answer' ? 'answer' : 'said', ...(i.question === undefined ? {} : { question: String(i.question) }) });
  });
  const { on, encryptedOnly, items: _, ...more } = data;               // from a newer CanUEven: written back as it was
  return { on: on === true, encryptedOnly: encryptedOnly === true, items, strange, ...(Object.keys(more).length ? { more } : {}) };
}

/** Written next to the old file and then put in its place: a full disk or a crash leaves the old one whole. */
function writeKept(folder, kept) {
  const file = path.join(folder, FILE), fresh = `${file}.${process.pid}.new`;
  try {
    fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
    fs.writeFileSync(fresh, `${JSON.stringify({ ...kept.more, on: kept.on, ...(kept.encryptedOnly ? { encryptedOnly: true } : {}), items: [...kept.items, ...kept.strange] }, null, 2)}\n`, { mode: 0o600, flush: true });
    replaceFile(fresh, file);                                              // Windows: tries again while a virus scanner holds the file
  } catch (e) {
    try { fs.rmSync(fresh, { force: true }); } catch { /* the first problem is the one to tell */ }
    throw plain(plainSaveError(e, folder));
  }
}
/** Reads, changes and writes in one go: nothing else in this program runs in between. */
function change(folder, how) { const kept = readKept(folder, 5), answer = how(kept); writeKept(folder, kept); return answer; }

const same = (a, b) => a.toLowerCase().replace(/[\s.,!。，！]+/gu, ' ').trim() === b.toLowerCase().replace(/[\s.,!。，！]+/gu, ' ').trim();
function add(folder, item, replaces = []) {
  return change(folder, (kept) => {
    if (kept.items.some((i) => i.id === item.id)) return item;            // the same tap, sent twice
    const again = kept.items.filter((i) => replaces.includes(i.id) || (i.kind === item.kind && same(i.text, item.text) && same(i.question ?? '', item.question ?? '')));
    kept.items = kept.items.filter((i) => !again.includes(i));             // said again: the new day counts
    if (kept.items.length >= MOST) throw plain(`${MOST} things are kept already. Delete some under My things on the computer first.`, 400);
    kept.items.push(item);
    undo.set(item.id, { again, until: until(), page: phonePage() });
    return item;
  });
}

// ---- what waits for a tap, in memory only -------------------------------------------------
const offers = new Map();                  // id -> { kind, text, question, until }
const undo = new Map();                    // id -> { again, until }: just kept, and what it took the place of
let last = null;                           // what "forget that" means: { id, until }
let fixable = null;                        // the note just offered, for "no, make it ...": { id, text, replaces, until }
let passOn = '';                           // a question the wearer sends on to the AI: not answered here a second time
/** It went by a way that matches no rule (the computer chat's button): the pass is used up, for this sentence only. */
export const passUsed = (text) => { if (passOn === text) passOn = ''; };
let sweeping = null;
const fresh = (x) => (x && x.until > Date.now() ? x : null);
function sweep() {
  for (const [id, offer] of offers) if (!fresh(offer)) offers.delete(id);
  for (const [id, u] of undo) if (!fresh(u)) undo.delete(id);
  last = fresh(last); fixable = fresh(fixable);
  clearTimeout(sweeping); sweeping = null;
  if (offers.size || undo.size || last || fixable) { sweeping = setTimeout(sweep, WAITS_MS / 10); sweeping.unref?.(); }
}
const until = () => Date.now() + WAITS_MS;
const withdrawn = (id) => { offers.delete(id); if (fixable?.id === id) fixable = null; };
/** "Keep this?" once more, after a spoken yes (closes-card.mjs). The note was dropped when its card left the display for that sentence, and
 *  is offered anew from the words the last sentence is still known by (takeback.mjs): under another id, so that a kept-no that comes late drops nothing. */
export function offerAgain({ id: was, text, question, replaces, ...tool }) {
  withdrawn(was);
  const id = offer({ kind: question ? 'answer' : 'said', text, ...(question ? { question } : {}), replaces });
  if (!question) fixable = { id, text, replaces: replaces ?? [], until: until(), page: phonePage() };
  return { ...tool, id, text, ...(question ? { question } : {}), ...(replaces ? { replaces } : {}) };
}
/** For "never mind" (takeback.mjs): was that note kept by now, after its tap? */
export const noteKept = (ctx, id) => { try { return readKept(ctx.folder).items.some((i) => i.id === id); } catch { return false; } };
/** The note just offered is not wanted: 'gone', or 'kept' when the tap came first. */
export function withdrawNote(ctx, id) {
  if (noteKept(ctx, id)) return 'kept';
  withdrawn(id);
  return 'gone';
}
// With a cloud service chosen, a sentence that asks to keep something and that no feature took is not sent: it is
// offered as a note on this computer, and the AI is asked only by a swipe. Unsure is offered; a question stays one.
let askAnyway = '';                        // the sentence the swipe sends on
const SENDS_NOT = /\bbetween (?:you and me|us|ourselves)\b|\boff the record\b|^(?:private|confidential|note to self)(?= *[,:])|\bdon['’]?t (?:send|share|tell)\b|\bdo not (?:send|share|tell)\b|\bprivate note\b|\bfor the file\b|\bmy notes?\b|\b(?:delete|forget|remove|erase) (?:the|that|my) (?:[\p{L}'’-]+ ){0,3}note\b/iu;
const KEEPS = /^(?:(?:please|ok(?:ay)?|so|hey|and|also)[, ]+)*(?:(?:can|could|would|will) you (?:please )?)?(?:remember(?! when\b)|note(?: (?:that|down))?\b|jot\b|write (?:(?:this|that|it) )?down\b|keep (?:a note|this|that|in mind)\b|save (?:this|that|a note)\b|(?:make|take|add) a note\b)|[,;:.] *(?:please )?(?:make a note(?: of (?:that|this|it))?|remember (?:that|this|it)|note (?:that|this)|write (?:that|this|it) down|keep (?:that|this|it) (?:private|to yourself|between us))\b|^(?:(?:please )?(?:remember this|private|confidential|note to self|off the record)\b)|[,;] *off the record\b/iu;
const ASKS = /^(?:how|what|who|whose|when|where|why|which|is|are|am|was|were|do|does|did|can|could|would|will|should|shall|may|might|has|have|had)\b(?! you (?:please )?(?:remember|note|keep|save|jot|write|make|add|take|put)\b)|[?？] *$/i;
const ZH_SENDS_NOT = /保密|私下|别告诉|别發|别发出去|不要告诉|不要发|別告訴|不要告訴|不要發|我的(?:笔记|筆記|备忘|備忘)|(?:删掉|删除|刪掉|刪除|忘掉).{0,8}(?:笔记|筆記)/;
const ZH_KEEPS = /^(?:请|請|帮我|幫我|麻烦|麻煩|你)*(?:记住|記住|记一下|記一下|记下|記下|记个|記個|备注|備註|记到|記到|写下来|寫下來)|[，。；,;] *(?:请|請|帮我|幫我)?(?:记住|記住|记一下|記一下|记下来|記下來|备注一下|備註一下)/;
const ZH_ASKS = /^(?:怎么|怎麼|如何|为什么|為什麼|什么|什麼|谁|誰|哪|你知道|有没有|有沒有)|[吗嗎呢？?] *[。.]?$/;
// Such words count where they open the sentence or stand off by punctuation, and never in a plain question:
// "how do I organize my notes?" and "don't tell me the ending" are for the AI.
const ASKS_FIRST = /^(?:how|what|who|whose|when|where|why|which|is|are|am|was|were|does|did|do(?! not\b)|can|could|would|will|should|may|might|has|have|had)\b(?! you (?:please )?(?:keep|remember|note|save|delete|forget|remove|erase)\b)/i;
const ZH_ASKS_FIRST = /^(?:怎么|怎麼|如何|为什么|為什麼|什么|什麼|谁|誰|哪|你知道|有没有|有沒有)/;
// an order to put something in the notes, and the question what is in them
const MY_NOTES = /^(?:(?:please|ok(?:ay)?|so|hey|and|also|(?:can|could|would|will) you(?: please)?)[, ]+)*(?:put|add|file|stick|save|write|log|pop|drop)\b.*\bmy notes?\b|^what(?:['’]s| is) in my notes?\b|^what do my notes? say\b/i;
const OPENING = /(?:^(?:(?:please|ok(?:ay)?|so|hey|and|also|but|just|(?:can|could|would|will) you(?: please)?|请|請|麻烦|麻煩|帮我|幫我|你)[, ]*)*|[,;:.!—–，。；：！、] *)$/i;
function saysNotToSend(s, words, asks) {
  if (asks.test(s)) return false;
  for (const m of s.matchAll(new RegExp(words.source, `g${words.flags.replace('g', '')}`))) {
    const after = s.slice(m.index + m[0].length);
    if (/^(?: me\b|我)/i.test(after)) continue;
    if (OPENING.test(s.slice(0, m.index)) || /^ *(?:$|[,;:.!—–，。；：！])/.test(after)) return true;
  }
  return false;
}
export function asksToKeep(text) {
  const s = String(text).trim();
  if (MY_NOTES.test(s) || saysNotToSend(s, SENDS_NOT, ASKS_FIRST) || saysNotToSend(s, ZH_SENDS_NOT, ZH_ASKS_FIRST)) return true;
  return (KEEPS.test(s) && !(ASKS.test(s))) || (ZH_KEEPS.test(s) && !ZH_ASKS.test(s));
}
const COMPANY = { openai: 'ChatGPT', anthropic: 'Claude' };
const aiOf = (provider) => (provider?.name.startsWith('GitHub') ? 'GitHub Copilot' : COMPANY[String(provider?.name).toLowerCase()]);
export const keptWords = {
  name: 'keptWords', quiet: true,
  match(text, ctx) {
    if (!ctx.cfg?.provider?.cloud || askAnyway === text || !asksToKeep(text)) return null;
    return { text };
  },
  async run(asked, ctx) {
    const say = wordsFor(ctx), off = ownOff(ctx, 'own:notes'), company = aiOf(ctx.cfg.provider) ?? 'the AI';
    const not = ctx.zh ? `没有发送给 ${company}：这句话像是要记下的内容。` : `Not sent to ${company}: it sounds like something to keep.`;
    // asking the AI anyway is one tap away, also when the note cannot be kept: that tap is the person's choice
    const anyway = { kind: 'kept', do: 'send', text: asked.text, ask: asked.text, company };
    // a question about the notes is not offered to be kept: it is said why it was not sent, and can be sent
    if (ASKS_FIRST.test(asked.text.trim()) || /什么|什麼|哪|[吗嗎？] *$/.test(asked.text)) {
      let on = false; try { on = readKept(ctx.folder).on; } catch { /* said as switched off */ }
      const why = ctx.zh ? `没有发送给 ${company}：这句话问的是你的记事。` : `Not sent to ${company}: it asks about your notes.`;
      return { still: true, reply: off ? `${why}\n${offSaid(ctx, off).reply}` : on ? why : `${why}\n${say.off}`, tool: anyway };
    }
    if (off) return { still: true, reply: `${not}\n${offSaid(ctx, off).reply}`, tool: anyway };
    let on = false; try { on = readKept(ctx.folder).on; } catch { /* said as switched off */ }
    if (!on || [...asked.text].length > LONGEST) return { still: true, reply: `${not}\n${on ? say.long : say.off}`, tool: anyway };
    const id = offer({ kind: 'said', text: asked.text });
    return { still: true, reply: `${not}\n${say.offer(asked.text)}`, tool: { kind: 'kept', do: 'keep', id, text: asked.text, ask: asked.text, company } };
  },
};

const meant = (id) => { last = id ? { id, until: until(), page: phonePage() } : null; sweep(); };
/** What "forget that" means on this phone: not what another one was shown. */
const lastHere = () => (othersWait(last) ? null : fresh(last));
/** Only to try whether a sentence is for this feature (assistant/own.mjs): afterwards "forget that" means what it meant before. */
export const tried = async (look) => { const was = [last, passOn]; try { return await look(); } finally { [last, passOn] = was; sweep(); } };
function offer(o) {
  const id = crypto.randomBytes(8).toString('hex');
  offers.set(id, { ...o, until: until(), page: phonePage() });
  while (offers.size > 20) offers.delete(offers.keys().next().value);
  sweep();
  return id;
}

// ---- "no, make it oat milk", "not Tuesday, Wednesday": the note just made, put right -------
const NO = "(?:(?:no|nope|sorry|wait|actually)[\\s,.]+)";
const SAID_AS = new RegExp(`^(?:${NO}+(?:make (?:it|that)|it(?:'s| is| should be)|that should be|i (?:meant|mean|said)|change (?:it|that) to)|i meant) (.+)$`, 'i');
const NOT_THAT = new RegExp(`^${NO}*(?:i (?:mean|meant|said) )?not (.+?)(?:[,;]\\s*|\\s+but\\s+)(.+)$`, 'i');
const RATHER = new RegExp(`^(?:${NO}+(?:i (?:mean|meant|said) )?|i (?:mean|meant) )(.+?),? not (.+)$`, 'i');
const DATES = ['monday|tuesday|wednesday|thursday|friday|saturday|sunday', 'january|february|march|april|june|july|august|september|october|november|december'];
/** The note with the correction in it, or null when the sentence is none, or it is not clear which words it means. */
export function corrected(text, was) {
  const s = String(text ?? '').trim().replace(/[.!?\s]+$/u, '');
  const swap = (wrong, right) => {
    const at = new RegExp(`(?<![\\p{L}\\p{N}])${wrong.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'giu'), found = [...was.matchAll(at)];
    return found.length === 1 ? was.slice(0, found[0].index) + right + was.slice(found[0].index + found[0][0].length) : null;
  };
  let m = s.match(NOT_THAT);
  if (m) return swap(m[1], m[2]);
  m = s.match(RATHER);
  if (m) return swap(m[2], m[1]);
  m = s.match(SAID_AS);
  if (!m) return new RegExp(`^${NO}`, 'i').test(s) ? correction(text, was) : null;          // "no, Wednesday"
  const right = m[1].replace(/[,.;]+$/u, ''), only = (kind) => { const found = was.match(new RegExp(`(?<![\\p{L}\\p{N}])(?:${kind})(?![\\p{L}\\p{N}])`, 'giu')); return found?.length === 1 ? swap(found[0], right) : null; };
  if (/^\d+$/.test(right)) return only('\\d+');
  const date = DATES.find((d) => new RegExp(`^(?:${d})$`, 'i').test(right));
  if (date) return only(date);
  if (/^(?:what|why|how|who|where|when|is|are|do|does|did|can)\b/i.test(right)) return null;
  const out = phrase(was, right.split(' '));
  return out === was ? null : out && (/^\p{Lu}/u.test(was) ? out.charAt(0).toUpperCase() + out.slice(1) : out);
}
const SMALL = /^(?:a|an|the|my|his|her|our|their|your|this|that|at|on|in|to|of|for|with|by|from|near|and|or|is|are|was|were|be)$/i;
const COUNTS = /^(?:\d+|[b-hj-z]|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)$/i;
/** "i meant south gate": the words of the note that these are said instead of, replaced by them. null when that is not clear:
 *  a garbled note is worse than one that stays as it was. */
function phrase(was, right) {
  if (right.length < 2) return null;
  const words = [...was.matchAll(/[\p{L}\p{N}]+(?:['’]\p{L}+)*/gu)].map((m) => ({ w: m[0].toLowerCase(), from: m.index, to: m.index + m[0].length })), r = right.map((w) => w.toLowerCase());
  const at = (w) => words.flatMap((x, i) => (x.w === w ? [i] : [])), put = (a, b) => was.slice(0, words[a].from) + right.join(' ') + was.slice(words[b].to);
  const ends = at(r.at(-1));
  if (ends.length !== 1) return null;
  const end = ends[0];
  // the same stretch said again: "lunch with Bob at noon", "the third floor"
  const first = at(r[0]).filter((i) => i < end).at(-1);
  if (first !== undefined && Math.abs(end - first + 1 - r.length) <= 1 && r.filter((w) => !words.slice(first, end + 1).some((x) => x.w === w)).length <= 2) return put(first, end);
  // "level 3" and "the fourth level": which number goes is not clear
  if (words[end + 1] && COUNTS.test(words[end + 1].w) && r.some((w) => COUNTS.test(w))) return null;
  let from = end;
  for (let i = r.length - 2, k = end - 1; i >= 0 && k >= 0; i--, k--) {
    const word = words[k].w;
    if (word === r[i]) { from = k; continue; }
    if (SMALL.test(word) || SMALL.test(r[i])) break;
    // "the north gate": north is said instead. "buy milk": buy stays, and the new word goes in before milk
    if (k > 0 && SMALL.test(words[k - 1].w)) { from = k; continue; }
    if (k === 0) break;
    return null;
  }
  if (/^(?:a|an|the|my|our|their|his|her|your)$/.test(r[0]) && from > 0 && /^(?:a|an|the)$/.test(words[from - 1].w)) from--;
  return put(from, end);
}
/** "i meant ..." about the note just made, where it is not clear which words are meant: nothing is changed, and that is said. */
const MEANT = new RegExp(`^(?:${NO}*i (?:meant|said)|${NO}+(?:i mean|change (?:it|that) to)) (?!(?:to|what|why|how|who|where|when|is|are|do|does|can|that)\\b)(.+)$`, 'i');
const unclear = (text, was) => MEANT.test(String(text ?? '').trim().replace(/[.!?\s]+$/u, '')) && !/\?\s*$/.test(text) && corrected(text, was) === null;
/** Is this sentence about the note just made? Then nothing else is to make something of it (server.mjs). */
export const fixesNote = (text) => Boolean(fresh(fixable) && (corrected(text, fixable.text) || unclear(text, fixable.text)));
// 记一下，…… is a note, whole, whatever it speaks of: as "take a note, ..." is
const noteFirst = (text) => /^(?:请|麻烦|帮我|帮忙|给我|嗯|呃|好的?|那|[，, ])*(?:记一下|记下来?|记个笔记|做个笔记|記一下|記下來?|記個筆記|做個筆記)\s*[，,：:]/u.test(String(text ?? '').trim()) && keptRequest(text)?.do === 'keep';

// ---- what was asked for: English ----------------------------------------------------------
const POLITE = /^(?:(?:hey|hi|never mind|um+|uh+|er+|oh|hmm|ok|okay|alright|all right|right|please|so|well|and|also|now|just|quick|actually|no|yes|let's|let me|help me(?: to)?|can you|could you|would you|will you|i want you to|i'd like you to|i need you to)[\s,]+)*/i;
const ASKS_YOU = /\b(?:can|could|would|will) you\b/i;
const VERB = /\b(?:is|are|was|were|am|has|have|had|will|won't|can|can't|must|should|needs?|wants?|likes?|loves?|hates?|prefers?|lives?|works?|owes?|takes?|goes|starts?|ends?|opens?|closes?|costs?|put|left|lent|gave|told|met|said|bought|paid|sent|took|got|go|went|expires?|moved?|begins?|runs?|meets?|says?|means?|knows?|closed|broke|lost|won|drives?|wears?|eats?|drinks?|speaks?|calls?|comes?|leaves?|\w{2,}ed)\b|['’](?:s|re|m|ve|ll|d)\b/i;
const A_MEMORY = /^(?:the |that )?(?:time|times|day|days|night|moment|one|way|song|movie|film|book|show|guy|girl|man|woman|scene|episode|game|summer|winter|year|place|trip)\b/i;
const STATES = /\b(?:is|are|was|were)\b|['’]s\b/i;
// "remember to answer in Spanish" is for the model, not something to keep
const FOR_THE_MODEL = /^(?:to )?(?:(?:include|explain|mention|cite|use (?:bullet|short|a|only)|give me|show me|list|translate|summari[sz]e)\b|(?:that )?(?:this is for|i (?:only )?want (?:short|long|you|your|the answers?|answers?|simple)|i(?:'m| am) a beginner))|^(?:always |only |never |not )?(?:to )?(?:always |only |never |not )?(?:answer|reply|respond|speak (?:in|to me)|talk (?:in|to me)|use (?:short|simple|english|chinese|mandarin|metric|plain)|be (?:brief|short|concise|polite|nice|kind|honest|careful)|keep (?:it|your|the answers?|answers?))\b/i;
// a second sentence that asks something of the model makes the whole one for the model
const AND_THEN = /[.!?;]\s+(?:so |now |then |please )*(?:suggest|give|tell|what|how|who|where|when|why|write|make|can|could|show|explain|list|translate|summari[sz]e|help|find|answer|plan)\b/i;
const THAT_ANSWER = '(?:that|this|it|(?:that|this|the|your)(?: last| previous)? (?:answer|reply|response))';

const tidy = (s) => String(s ?? '').replace(/\s+/gu, ' ').replace(/^[\s,.:;：，。；-]+|[\s,;:，；：.。]+$/gu, '').trim();
const words = (s) => { const t = tidy(s).replace(/[\s,]+(?:please|okay|ok|thanks|thank you)$/i, ''); return (t.charAt(0).toUpperCase() + t.slice(1)).replace(/\b(row|level|gate|platform|seat|section|bay|terminal|zone|block|aisle) (?:([b-hj-z])\b(?!')|([ai])(?=$|,))/giu, (_, what, one, last) => `${what} ${(one ?? last).toUpperCase()}`); };   // "row f", as it is often heard

function enRequest(said) {
  const asked = /\?\s*$/.test(said), s = said.replace(/[.!?\s]+$/u, '').replace(/,\s*(?:ok|okay|alright|all right|please|thanks|thank you|will you|got it)$/i, '').replace(/[’‘]/g, "'").replace(POLITE, '');
  if (/^(?:(?:make|take|write|add|create|start)(?: me)?(?: down)? (?:a|an?other)(?: new| quick| little)? note|(?:a )?new note|take note|note to self)(?: for me)?(?: please)?$/i.test(s)) return { do: 'empty' };
  if (/^(?:make|take|keep|write)(?: down)? a note of (?:that|this|it)$/i.test(s)) return { do: 'keepLast' };
  if (new RegExp(`^(?:keep|save|store|remember|note|write(?: down)?|memori[sz]e) (?:${THAT_ANSWER}|(?:that|this) one|what you (?:just )?said)(?: down| in mind| (?:to|in|with) my (?:notes|things))?(?: for (?:me|later))?(?:,? please)?$`, 'i').test(s)) return { do: 'keepLast' };
  if (/^(?:forget|delete|remove|erase|scrap)(?: about)? (?:that|this|it|(?:that|this|the last) (?:one|note)|what i (?:just )?said)(?:,? please)?$/i.test(s)
    || /^(?:don't|do not) (?:keep|remember|save) (?:that|this|it)$/i.test(s)) return { do: 'forgetLast' };

  if (/^(?:delete|erase|remove|clear|wipe)(?: all)?(?: of)? (?:my|the) notes$/i.test(s)) return { do: 'deleteAll' };

  // something to keep
  if ((!asked || ASKS_YOU.test(said) || /[,?.]\s*(?:ok|okay|alright)\s*\?$/i.test(said)) && !AND_THEN.test(s)) {
    const statement = (t, strict) => !/^(?:you|your|you're)\b/i.test(t) && !FOR_THE_MODEL.test(t) && !(A_MEMORY.test(t) && !(!strict && /^the /i.test(t) ? VERB : STATES).test(t));
    let m = s.match(/^(?:remember|memori[sz]e|remind me(?= that\b)|save(?= that\b)|keep in mind|keep this in mind|note(?: to self)?|note down|(?:don't|do not)(?: let me)? forget|write (?:this |that )?down|jot (?:this |that )?down|(?:save|keep) (?=this\b)|take note|(?:make|take|keep|save|write|add)(?: me)?(?: down)? a (?:quick |little )?note|(?:a )?new note)(?: for me)?\s*(?:this\s*(?:down\s*)?(?:for (?:me|later)\s*)?[:,.]\s*|[:,.]\s*(?:that\s+)?|that(?: says?| saying)?\s+)(.+)$/is)
      ?? s.match(/^(?:make|take) a note (?:at|says?|saying)\s+(.+)$/is)
      // a note about somebody, by name, also where the colon was heard as a full stop or not at all
      ?? s.match(/^(?:(?:[Mm]ake|[Tt]ake) a )?[Nn]ote (for \p{Lu}[\p{L}'-]+(?:\s*[,:.]\s*|\s+(?=.*\b(?:says?|said|is|are|was|were|wants?|needs?)\b)).+)$/su)
      // the comma is often not heard: "take a note buy ink". Not "a note for my boss", nor "a note card"
      ?? s.match(/^(?:(?:make|take|add)(?: me)?(?: down)? a (?:new |quick |little )?note|(?:a )?new note|note down)\s+(?!(?:for|to|on|of|from|in|about|with|by|at|and|or|that|this|it|what|how|why|when|where|who|explaining|telling|saying|thanking|asking|inviting|fields?|generator|cards?|pads?|books?|taking|takers?|tak\w*|apps?|template|please)\b)(.+)$/is);       // "that" is often heard as "at"
    if (m && statement(m[1], false) && !(/^write|^jot/i.test(s) && /^(?:\w+ (?:ideas|ways|tips|reasons|names|examples)|step by step|how|what|why)\b/i.test(m[1]))) return { do: 'keep', text: words(m[1]) };
    m = s.match(/^note to self\s+(.+)$/is) ?? s.match(/^(?:make|take|keep|save|add)(?: me)?(?: down)? a (?:quick |little )?note (?:of|about)\s+(.+)$/is)
      ?? s.match(/^(?:make|take|keep|save|add)(?: me)?(?: down)? a (?:quick |little )?note to\s+(?!(?:my|the|him|her|them|our|mum|mom|dad|everyone)\b)(.+)$/isu)
      ?? s.match(/^(?:save|write down|note down|jot down)\s+((?:the|my|our|this)\s.*(?:[,:]\s*\S*\d|\b(?:is|are)\b).*)$/is);
    if (m && !/\bnote to \p{Lu}/u.test(s)) return { do: 'keep', text: words(m[1]) };        // "a note to Priya" is a letter
    m = s.match(/^(?:remember|(?:don't|do not)(?: let me)? forget)(?: for me)? to\s+(.+)$/is);
    if (m && !FOR_THE_MODEL.test(m[1])) return { do: 'keep', task: true, text: words(m[1]) };
    m = s.match(/^(?:remember|keep in mind|(?:don't|do not)(?: let me)? forget)(?: for me)?\s+(.+)$/is);
    if (m && !/^(?:you|your|you're|that|this|when|how|what|who|where|why|which|if|me|it)\b/i.test(m[1]) && (VERB.test(m[1]) || /^(?:my|our|the)\b.*[:,]\s*\S/i.test(m[1])) && statement(m[1], true)) return { do: 'keep', text: words(m[1]) };
    m = s.match(/^(.+?)[,.;?]\s*(?:and |so |please |can you |could you |will you )*(?:remember|don't forget|do not forget|keep|save|note)(?: (?:that|this|it))?(?:,? please| for me)*$/is);
    if (m && VERB.test(m[1]) && !/^(?:what|who|where|when|why|how|which|is|are|do|does|did|can|could|will|would|should)\b/i.test(m[1]) && statement(m[1], true)) return { do: 'keep', text: words(m[1]) };
    // "remember the gate code 4471": no verb, and nothing else to do with it
    m = s.match(/^(?:remember|memori[sz]e)(?: for me)?\s+((?:my|the|our)\b[^,:]{0,30}\b(?:code|pin|number|locker|gate|room|seat|platform|bay)\b.{0,12}\d.*)$/is);
    if (m && statement(m[1], true)) return { do: 'keep', text: words(m[1]) };
  }

  // "note the isolator is off", "note for the Acme invoice, it is overdue"
  if (!asked) {
    const m = s.match(/^(?:note|write down)\s+((?:the|his|her|their|my|our)\s+(?!difference\b|following\b).*\b(?:is|are|was|were)\b.+)$/is) ?? s.match(/^note (for [^,:]{2,40}[,:]\s*.+)$/is);
    if (m) return { do: 'keep', text: words(m[1]) };
  }

  // something to forget
  let m = s.match(/^(?:forget|delete|remove|erase)\s+(?:what i(?:'ve| have)? (?:said|told you|kept|saved|know|asked you to (?:remember|keep))|(?:everything|all)(?: that)?(?: i(?:'ve| have)? (?:said|told you|kept|saved|know))?|(?:the |my |that )?notes?)\s+(?:about|on|of)\s+(.+)$/i);
  if (m) return { do: 'forget', about: m[1], sure: true };
  m = s.match(/^(?:forget|delete|remove|erase)\s+(?:(?:about|that|where|when|what|who)\s+|(?=(?:the|my|our)\b|[\p{L}-]+'s\s))(.+)$/iu);
  if (m && !/^(?:everything|all|it|that|this)\b/i.test(m[1])) return { do: 'forget', about: m[1], ...(/\bpark/i.test(m[1]) ? { parking: true } : {}) };

  // everything, or one day's
  m = s.match(/^(?:what (?:do|did|have) (?:you|i) (?:remember(?:ed)?|keep|kept|saved?)|what (?:have|did) i (?:ask(?:ed)?|tell|told) you to (?:remember|keep)|what(?:'s| is| are)(?: in)? my notes|(?:show me |read me |what was )?(?:my|the) last (?:note|thing i asked you to (?:remember|keep))|(?:show|read(?: back)?|open|list)(?: me)? (?:(?:everything|all|the things|all the things|what)(?: that)? (?:i|you|i've|you've|i have|you have) (?:kept|keep|saved|remembered|remember|asked you to (?:remember|keep))|(?:all )?my notes))( today| yesterday)?$/i);
  if (m) return { do: 'all', day: (m[1] ?? '').trim().toLowerCase() };

  // about something: in so many words a question for what is kept
  m = s.match(/^what (?:do i (?:know|remember)|(?:did|have) i (?:say|said|tell you|told you|note|noted|write down|written down|keep|kept|saved?|ask(?:ed)? you to (?:remember|keep))) (?:about|on|regarding) (.+)$/i)
    ?? s.match(/^what (?:do|did|have) you (?:remember(?:ed)?|keep|kept|saved?) about (.+)$/i)
    ?? s.match(/^do (?:i|you) (?:have|remember) (?:anything|something) (?:about|on) (.+)$/i)
    ?? s.match(/^(?:find|show|open|read)(?: me)? (?:my notes?|the notes?|what i(?:'ve| have)? (?:kept|said|know|saved|told you)) (?:about|on) (.+)$/i);
  if (m) return /^(?:that|this|it|(?:our|this|the) (?:conversation|chat|talk))$/i.test(m[1]) ? null : { do: 'show', about: m[1], sure: true };
  m = s.match(/^(?:tell|remind) me about (.+)$/i);
  if (m) return { do: 'show', about: `about ${m[1]}`, others: true };
  const known = s.match(/^[Dd]o you (?:still )?(?:remember|know) (my .+|\p{Lu}[\p{L}-]+'s .+)$/u);
  if (known) return { do: 'show', about: known[1], ...(/^my /.test(known[1]) ? { own: true } : { others: true }) };
  const q = s.replace(/^(?:remember(?= where\b| what\b| who\b)|(?:do|did) you (?:still )?(?:remember|know)|remind me(?: again)?|tell me(?: again)?)\s+(?=(?:where|when|what|who|whose|which|how (?:much|many))\b)/i, '');
  if (!/^(?:where|when|what|who|whose|which|how (?:much|many|old)|did (?:i|we)|have (?:i|we))\b/i.test(q)) return null;
  // where the car is: said as "I parked ..." or as "the car is ..."
  if (/^(?:where|(?:what|which) (?:floor|level|row|street|space|spot|garage))\b/i.test(q) && /\bpark(?:ed)?\b|\b(?:my|the|our) car\b/i.test(q) && !/\b(?:should|can|could|to park|do i park)\b/i.test(q)) return { do: 'show', about: q, own: true, sure: true, parking: true };
  if (/\bleave off\b/i.test(q)) return null;
  // advice ("what should I do about my keys") and the time are not in what was kept
  if (/\b(?:should|can|could|would|might|shall|if|best|better)\b/i.test(q) || /^what(?:'s| is) the (?:time|date|weather)\b|^what time is it\b/i.test(q)) return null;
  if (/\b(?:i|my|mine|we|our|me|i've|i'm)\b/i.test(q)) return { do: 'show', about: q, own: true, plain: /^(?:where|what|when|who)(?:'s| is| are| was| were) (?:my|our)\b|^(?:where|what|when|who|which)\b.*\bdid (?:i|we)\b|^(?:where|what|when|who)\b.* (?:i|we) \w+ed\b/i.test(q), sure: /^where(?:'d| did| have)? (?:i|we)(?:'ve)? (?:park|put|leave|left|hide|hid|store)/i.test(q) };
  return { do: 'show', about: q, others: true };
}

// ---- what was asked for: Chinese ------------------------------------------------------------
// Read with the traditional forms of the characters used below written as simplified ones, one
// for one, so that the wearer's own words are cut out of the text as it was.
const FORMS = Object.fromEntries('記记 這这 個个 條条 來来 刪删 對对 說说 過过 關关 於于 麼么 嗎吗 裡里 裏里 兒儿 誰谁 幾几 點点 時时 讓让 顯显 開开 筆笔 錄录 東东 內内 們们 問问 請请 幫帮 給给 別别 車车 號号 剛刚 煩烦 應应 該该 還还 樣样 訴诉 複复 寫写 覆复 話话 將将 後后'.split(' ').map((p) => [...p]));
const plainZh = (s) => [...s].map((c) => FORMS[c] ?? c).join('');
const ZH_POLITE = /^(?:嗯+|呃|啊|好的?|那|哦|请问|请你?|麻烦|你?能不能|你?可不可以|你?可以|帮我|给我|帮忙|你?帮我|你能|你(?=记住|记下|记一下)|我要你|我想让你|[，, ])+/u;
const ZH_THIS = '(?:这个|这条|这|它|那个|那条|这个回答|这个答案|刚才的(?:回答|答案|那个)?|刚才说的(?:话)?|上一个(?:回答|答案)|回答|答案)';

function zhRequest(said) {
  const asked = /[?？吗嗎]\s*$/u.test(said);
  let own = said.replace(/[.!?。！？\s]+$/u, ''), s = plainZh(own);
  const lead = s.match(ZH_POLITE)?.[0].length ?? 0;
  own = own.slice(lead); s = s.slice(lead);
  if (!/吗$/u.test(s)) { const end = s.match(/(?:一下)?(?:吧|啊|哦|好吗|谢谢)$/u)?.[0].length ?? 0; if (end) { own = own.slice(0, -end); s = s.slice(0, -end); } }
  if (/^(?:记一下|记个笔记|做个笔记|写个笔记|新(?:建)?笔记|记录一下|记笔记)$/u.test(s) || /^记一下$/u.test(plainZh(said).replace(/[.!?。！？\s]+$/u, '').replace(ZH_POLITE, ''))) return { do: 'empty' };
  if (/^(?:删除|删掉|清空|清除)(?:掉)?(?:我的)?(?:所有的?|全部的?)?(?:笔记|记事)$|^把(?:我的)?(?:所有的?|全部的?)?(?:笔记|记事)(?:都|全部?)?(?:删除|删掉|清空|清除)(?:掉)?$/u.test(s)) return { do: 'deleteAll' };
  if (new RegExp(`^(?:记住|记下|保存|留下|存下)(?:来)?${ZH_THIS}$|^把${ZH_THIS}(?:记住|记下来?|保存(?:下来|起来)?|存(?:下来|起来)|留下来?)$|^(?:记下来|保存下来|存下来|留下来)$`, 'u').test(s)) return { do: 'keepLast' };
  if (new RegExp(`^(?:忘掉|忘了|忘记|删掉|删除|去掉)${ZH_THIS}$|^把${ZH_THIS}(?:忘掉|忘了|忘记|删掉|删除|去掉)$|^(?:别|不要)(?:记|记住|保存)${ZH_THIS}$`, 'u').test(s)) return { do: 'forgetLast' };
  // "忘记刚刚记的事" is "forget the last note", and "忘掉我的车停在哪里" is "forget where my car is parked": forgetting is asked
  // with a tap, so the question word in it does not make it a question (order). 忘了 and 忘记 there say what was forgotten.
  if (/^(?:(?:忘掉|忘记|忘了|删掉|删除)(?:我)?(?:刚刚|刚才|最后|上一次)(?:让你)?(?:记|说)(?:下|住|过|了)?的(?:那)?(?:(?:一)?[件条个])?(?:事情?|东西|笔记|记事|话)?|把(?:刚刚|刚才)(?:记|说)(?:下|住|过|了)?的(?:那)?(?:(?:一)?[件条个])?(?:事情?|东西|笔记|记事|话)?(?:忘掉|删掉|删除))$/u.test(s)) return { do: 'forgetLast' };
  if (/^(?:忘掉|删掉|删除)(?:我的?)?车(?:停(?:在)?(?:哪里|哪儿|哪|什么地方)|停的(?:地方|位置))$|^(?:(?:忘掉|忘记|删掉|删除)(?:我的?)?停车的?(?:位置|地方)|把(?:我的?)?停车的?(?:位置|地方)(?:忘掉|删掉|删除))$/u.test(s)) return { do: 'forget', about: '我的车停在哪里', parking: true, sure: true, order: true };
  if (/^(?:我的?)?(?:笔记|记事)(?:本)?(?:里面?|中)?(?:都)?(?:有|记了|写了)(?:些)?(?:什么|哪些(?:东西|事情?)?)$/u.test(s)) return { do: 'all', day: '' };
  const after = s.match(/^(.{4,}?)[，,。 ]\s*(?:请|你|麻烦|帮我|给我)*(?:记住|记一下|记下来?|别忘了|不要忘了)(?:这个|它)?$/u);
  if (after && !/哪|什么|怎么|多少|谁/u.test(after[1])) return { do: 'keep', text: tidy(own.slice(0, after[1].length)) };
  const keep = s.match(/^(?:(?:记住|记下来?|记一下|别忘了|别忘记|不要忘记|不要忘了|记得|记[着著](?!(?:呢|了|没有?|就好|就行|这个|一下)(?:[，,。 ]|$))(?!点(?!心)|[：:，, ]*(?:下次|以后)?(?:别|不要|不许|不准))(?!.*(?:[\d一二两三四五六七八九十]点|\d[:：]\d\d)))(?:这个|这件事)?[：:，, ]*|(?:做个笔记|记个笔记|新笔记|写下来|记录一下)(?:这个)?[：:，, ]+)(?=(.+)$)/u);
  const inOneWord = /(?:能不能|可不可以|你能|可以|能).*(?:记住|记一下|记下)/u.test(plainZh(said));
  if (keep && !/[：:，, ]$/u.test(keep[0]) && /(?:的(?:方法|办法|技巧|秘诀|诀窍|窍门|撇步)|有(?:什么|啥)(?:好处|坏处|撇步|方法|办法|技巧|风险|用))$/u.test(keep[1])) return null;   // about remembering, not to be kept
  if (keep && asked && inOneWord && /吗$/u.test(s)) { s = s.slice(0, -1); own = own.slice(0, -1); keep[1] = keep[1].replace(/吗$/u, ''); }
  // "记住单词的方法有哪些" asks, mark or none
  if (keep && (!asked || inOneWord) && !/(?:有哪些|有什么)$|^(?!我).{0,12}的(?:方法|技巧|窍门|办法)$/u.test(keep[1]) && !/^(?:你|您|用(?:中文|英文|简单)|回答)/u.test(keep[1]) && !/(?:什么|哪里|哪儿|怎么|多少|谁)$/u.test(keep[1])) return { do: 'keep', text: tidy(own.slice(keep[0].length)) };
  let m = s.match(/^(?:忘掉|忘记|忘了|删掉|删除)(?:我(?:说|记|保存)(?:过|了)?的?)?(?:关于|有关)(.+?)(?:的(?:事情?|记录|笔记|内容|话|东西))?$/u);
  if (m) return { do: 'forget', about: m[1], sure: true };
  m = s.match(/^(?:忘掉|忘记|删掉|删除)(?!一切|所有|全部|密码)(.{2,12})$/u);
  if (m) return { do: 'forget', about: m[1] };
  m = s.match(/^(今天|昨天)?(?:我(今天|昨天)?(?:让|叫)你(?:都)?记(?:住|下)?(?:了|过)?(?:些)?(?:什么|哪些(?:东西|事)?)|我(?:都)?记(?:了|过|住了|下了)(?:些)?(?:什么|哪些(?:东西|事)?)|你(?:都)?记(?:住|得|下)(?:了)?(?:些)?什么|(?:看看?|显示|打开)(?:我)?(?:的)?(?:笔记|记录|记住的(?:东西|事情?|内容)|保存的(?:东西|内容)))$/u);
  if (m) return { do: 'all', day: { 今天: 'today', 昨天: 'yesterday' }[m[1] ?? m[2]] ?? '' };
  m = s.match(/^(?:关于|有关)(.+?)[，, ]*我(?:都)?(?:知道|说过|记过|记了|记住了|保存了|告诉过你)(?:些)?(?:什么|哪些)$/u)
    ?? s.match(/^我(?:都)?(?:知道|说过|记过|记了|保存了|告诉过你)(?:些)?(?:什么)?(?:关于|有关)(.+?)(?:的)?(?:什么|事情?|东西|内容)?$/u)
    ?? s.match(/^你(?:还)?记得(?:关于|有关)(.+?)(?:的)?(?:什么|事情?|东西)?吗?$/u);
  if (m) return { do: 'show', about: m[1], sure: true };
  if (/车/u.test(s) && /哪|什么地方|几[楼层]/u.test(s) && /停|在/u.test(s) && !/应该|可以|能/u.test(s)) return { do: 'show', about: s, own: true, sure: true, parking: true };
  if (/怎么|如何|应该|为什么|能不能|可以|最好/u.test(s) || !/哪|什么|多少|几[点号月个]|谁|何时/u.test(s)) return null;
  if (/我/u.test(s)) return { do: 'show', about: s, own: true, plain: true, sure: /^我(?:把|的)?.{0,8}(?:停|放|忘)在(?:了)?(?:哪|什么地方)/u.test(s) };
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
  + 'please again ago still just last put leave left go went going get got keep kept remember forget tell know store hide called name\'s everything anything something some any all not no come came say tell think yesterday today tonight morning afternoon evening night week earlier off').split(' '));
const ALIKE = [['mum', 'mom', 'mother'], ['dad', 'father'], ['wifi', 'internet', 'network'], ['phone', 'mobile', 'cell'], ['code', 'pin', 'combination', 'password'], ['flat', 'apartment'], ['doctor', 'gp']];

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
  if (ALIKE.some((group) => { const g = group.map(stem); return g.includes(word) && g.some((w) => there.includes(w)); })) return 2;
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
export function find(items, about, { part = false, others = false, parking = false } = {}) {
  if (parking) {
    const where = items.filter((i) => i.kind === 'said' && (isChinese(i.text) ? /停在|停到|停了|车.{0,4}在/u.test(plainZh(i.text)) : /\bpark(?:ed|ing)\b|\bcar\b(?:'s| is| was)\b.*\b(?:on|in|at|near|by|outside|behind|under|opposite|next)\b/i.test(i.text)));
    // "where did I park at the airport": what names the airport, if anything does
    const more = isChinese(about) ? [] : telling(about).filter((w) => !['park', 'car'].includes(w)), named = more.length ? where.filter((i) => more.some((w) => within(w, stems(i.text)))) : [];
    return (named.length ? named : where).sort((a, b) => b.at - a.at);
  }
  const zh = isChinese(about), wanted = zh ? zhTelling(about) : telling(about);
  if (!wanted.length) return [];
  // a question that does not say "my" or "I" has to name something, or say two things about it
  if (others && !zh && wanted.length < 2 && !/\s\p{Lu}/u.test(about)) return [];
  if (others && zh && wanted.join('').length < 2) return [];
  const scored = items.map((item) => {
    const whole = `${item.text}\n${item.question ?? ''}`, there = zh ? plainZh(whole) : stems(whole);
    const hits = wanted.map((w) => (zh ? zhWithin(w, there) : within(w, there)));
    // and what was kept has to be about that, not only mention it
    if (others && (item.kind !== 'said' || !(zh ? wanted.some((w) => zhWithin(w, there.slice(0, 10))) : telling(item.text).slice(0, 2).some((w) => wanted.includes(w))))) return null;
    return { item, all: hits.every(Boolean), least: Math.min(...hits), share: hits.filter(Boolean).length / hits.length };
  }).filter(Boolean);
  let good = scored.filter((s) => s.all);
  if (good.length) { const best = Math.max(...good.map((s) => s.least)); good = good.filter((s) => s.least === best); }
  else if (part) { const best = Math.max(0, ...scored.map((s) => s.share)); good = best >= 0.5 ? scored.filter((s) => s.share === best) : []; }
  return good.map((s) => s.item).sort((a, b) => b.at - a.at);
}

// ---- what is said back --------------------------------------------------------------------------
// "三点该给花浇水了，帮我记着": a time, something that is to be done then, and "keep it in mind for me" ask to be told
// at that time. So the reminder is offered, when the model on this computer writes one that may be (server.mjs,
// ctx.reminderLine; not there for a cloud service, a model elsewhere or Work IQ); in every other case the note is, as for any
// other words. unplain: the words as said, before chinese.mjs made "记住：..." of them
const DUE_DAY = '(?:凌晨|清晨|早上|早晨|上午|中午|下午|傍晚|晚上|夜里|今早|今晚|明早|明晚|今天|明天|后天|後天|(?:周|週|星期|礼拜|禮拜)[一二三四五六日天末]|[号號日])[的，, ]?', DUE_N = '(?:\\d{1,2}|十[一二]?|[一二两兩三四五六七八九])';
// without a part of the day it has to open the sentence, and be no number of points: "两点要注意", "一点要说"
const DUE = new RegExp(`(?:${DUE_DAY}${DUE_N}|(?:^|[，,。]\\s*|我)(?!一[点點])${DUE_N}(?![点點][^，,。？?]{0,2}(?:要|得)(?:你|您|大家|特别|特別)?(?:注意|小心|说|說|跟|和|问|問|改|提|讲|講|补|補|确认|確認|讨论|討論|记|記|强调|強調)))[点點][^，,。？?]{0,4}?(?:该|該|要|得)[^。？?]*[，,]\\s*(?:你)?(?:帮我|幫我)?[记記][着著][。！!]*$`, 'u');       // 帮我 is cut off before this is asked
// 昨天晚上八点我就该吃药了: that time is over
const DUE_OVER = /昨[天晚日]|前[天晚]|上(?:次|周|週|[个個]?星期|[个個]?月)|[刚剛]才|就[该該]/u;
const dueIn = (text, ctx) => { const said = ctx.unplain ?? text; return ctx.tools && ctx.reminderLine && DUE.test(said) && !DUE_OVER.test(said) && !ownOff(ctx, 'own:timers') ? said : ''; };

const SAY = {
  en: {
    off: 'Not kept: notes are switched off. On the computer, open My things, then Notes, and switch them on. Then say it again.', inOneGo: 'Say it in one go: take a note, buy ink.',
    allStays: 'Nothing was deleted. Delete your notes on the computer, under My things.',
    noAnswer: 'There is no answer to keep yet. Ask a question first, then say "keep that".',
    notAnswer: 'That cannot be kept: only an answer from the AI can.\n\nTo keep something in your own words, say "remember that ..."',
    workIq: 'Not kept: Work IQ is on, and an answer can hold company information. You can still say "remember that ..." with your own words.',
    long: `That is too long to keep. ${LONGEST} characters is the most.`,
    none: 'Nothing is kept about that.\n\nTo keep something, say "remember that ..."', empty: 'Nothing is kept yet.\n\nTo keep something, say "remember that ..."',
    noneThen: { today: 'Nothing was kept today.', yesterday: 'Nothing was kept yesterday.' },
    hidden: 'What you kept is shown only over an encrypted connection, and this one is not. In CanUEven on the computer, open Home and scan the code for "From anywhere".',
    unchanged: (t) => `Nothing was changed: which words you meant is not clear. The note is still:\n"${t}"\nSay the whole note again: take a note, ...`,
    unsaved: (t) => `Which words you meant is not clear. This note is not saved:\n"${t}"\nSay the whole note again: take a note, ...`,
    already: 'That is kept already.', late: 'Not kept: that was too long ago. Say it once more.', offNow: 'Not kept: keeping things was switched off on the computer.',
    offer: (t) => `Keep this?\n"${t}"\n(Only a tap on the glasses keeps it. On this computer, use My things.)`,
    forget: '(Only a tap on the glasses forgets it. On this computer, use My things.)', forgetHead: 'Forget this?', more: (n) => `(and ${n} more, under My things)`,
  },
  zh: {
    off: '没有记下：记事功能没有打开。请在电脑上打开“我的内容”里的“记事”并开启，然后再说一遍。', inOneGo: '请一次说完：记一下，买墨水。',
    allStays: '没有删除任何内容。请在电脑上的“我的内容”里删除笔记。',
    noAnswer: '还没有可以保存的回答。先问一个问题，再说“记住这个”。',
    notAnswer: '这个不能保存，只能保存 AI 的回答。\n\n想用自己的话记下什么，可以说“记住……”。',
    workIq: '没有保存：Work IQ 已打开，回答里可能有公司信息。你仍然可以用自己的话说“记住……”。',
    long: `太长了，最多可以记 ${LONGEST} 个字。`,
    none: '没有记过这件事。\n\n想记下什么，可以说“记住……”。', empty: '还没有记下任何东西。\n\n想记下什么，可以说“记住……”。',
    noneThen: { today: '今天没有记下什么。', yesterday: '昨天没有记下什么。' },
    hidden: '记下的内容只在加密连接下显示，现在的连接没有加密。请在电脑上的 CanUEven 里打开“主页”，扫描“在任何地方”的二维码。',
    unchanged: (t) => `没有改动：不清楚你指哪几个字。笔记还是：\n“${t}”\n请把整条再说一遍：记一下，……`,
    unsaved: (t) => `不清楚你指哪几个字。这条笔记没有保存：\n“${t}”\n请把整条再说一遍：记一下，……`,
    already: '这个已经记下了。', late: '没有记下：时间太久了，请再说一次。', offNow: '没有记下：电脑上已经关掉了这个功能。',
    offer: (t) => `要记下这个吗？\n“${t}”\n（在眼镜上轻点才会记下。在这台电脑上，请用“我的内容”。）`,
    forget: '（在眼镜上轻点才会删除。在这台电脑上，请用“我的内容”。）', forgetHead: '要忘掉这个吗？', more: (n) => `（还有 ${n} 条，在“我的内容”里）`,
  },
};
let taiwan = null;
const wordsFor = (ctx) => (ctx.lang === 'zh-Hant' ? (taiwan ??= tableInTaiwan(SAY.zh)) : ctx.zh ? SAY.zh : SAY.en);
const forGlasses = ({ id, at, text, question }) => ({ id, at, text, ...(question ? { question } : {}) });

function shown(items, asked, ctx) {
  const say = wordsFor(ctx), some = items.slice(0, MOST_SHOWN), forget = asked.do.startsWith('forget');
  if (!forget) meant(some[0].id);
  const reply = [...(forget ? [say.forgetHead] : []), ...some.slice(0, 5).map((i) => `${dayOf(i.at, Date.now(), ctx.lang)}:\n${i.text}`),
    ...(items.length > 5 ? [say.more(items.length - 5)] : []), ...(forget ? [say.forget] : [])].join('\n\n');
  return { reply, tool: { kind: 'kept', do: forget ? 'forget' : 'show', items: some.map(forGlasses), ...(asked.ask ? { ask: asked.ask } : {}) } };
}

const tapOff = async (ctx, off) => ({ ok: false, en: OFF.en(off.en), zh: await ctx.script(OFF.zh(off.zh)) });

export default {
  name: 'kept',
  quiet: true,                             // its sentences stay out of the log, also with LOG_TEXT=1
  /** Examples to say, for a help screen. command: a whole sentence that can be said as it is. */
  group: 'mine',
  says: [
    { en: 'Remember that I parked on level 3, row F', zh: '记住我把车停在三楼 F 排', about: { en: 'Kept on your computer until you delete it.', zh: '留在你的电脑上，直到你删除。' } }, { en: 'Where did I park?', zh: '我把车停在哪里了？', command: true, about: { en: 'Your own words come back, with the day.', zh: '显示你当时说的话和日期。' } },
    { en: 'What do I know about Priya?', zh: '关于小李我知道什么？', about: { en: 'Everything you kept with that name in it.', zh: '提到这个名字的内容都会显示。' } }, { en: 'Keep that', zh: '记住这个', command: true },
    { en: 'Forget that', zh: '忘掉这个', command: true }, { en: 'What did I ask you to remember?', zh: '我让你记住了什么？', command: true },
  ],
  ready: (ctx) => { try { return readKept(ctx.folder).on; } catch { return false; } },
  /** "What do you remember?" is about the things kept while that is on; "forget what I just said" is while one was just kept or shown. */
  claims(text, ctx) { const what = keptRequest(text)?.do; return what === 'all' ? this.ready(ctx) : what === 'forgetLast' && Boolean(lastHere()); },
  /** For "what do you hold?": how much, never what. */
  held(ctx) {
    let n; try { n = readKept(ctx.folder).items.length; } catch (e) { return e.damaged ? { en: 'On disk: what you asked it to keep. The file is damaged: see My things.', zh: '电脑上：你让它记住的内容。文件已损坏，请看“我的内容”。' } : { en: 'On disk: what you asked it to keep. The file cannot be read: see My things.', zh: '电脑上：你让它记住的内容。文件无法读取，请看“我的内容”。' }; }
    return n ? { en: `On disk: ${n} ${n === 1 ? 'thing' : 'things'} you asked it to keep. Delete under My things.`, zh: `电脑上：你让它记住的 ${n} 条内容。可在“我的内容”里删除。`, few: { en: `${n} ${n === 1 ? 'note' : 'notes'}`, zh: `${n} 条记事`, at: 'My things' } } : null;
  },
  /** Another feature took the question: "forget that" no longer means the thing shown before it. */
  passed() { last = null; passOn = ''; fixable = null; },
  /** "no, make it oat milk" right after a note is about the note, also while a list has milk on it. */
  onDisplay: (text) => fixesNote(text) || noteFirst(text),
  /** The conversation is forgotten: so is what was offered and not kept. Not when only its time ran out: the offer is still
   *  on the glasses, and WAITS_MS ends it. */
  forget(why) {
    passOn = '';
    if (why === 'idle') return;
    const others = (o) => why === 'new' && othersWait(o);                 // a new conversation is this phone's only
    for (const map of [offers, undo]) for (const [id, o] of map) if (!others(o)) map.delete(id);
    if (!others(fixable)) fixable = null;
    if (!others(last)) last = null;
    sweep();
  },

  /** Only what is meant for this feature. A question becomes one for the things kept only when
   *  something kept answers to all of it, or when it says so in as many words. */
  async match(text, ctx) {
    if (pictureHeld() && photoRequest(text) === 'done') return null;       // "forget the picture" is the one in use, not a note about one
    const note = fresh(fixable), put = note && corrected(text, note.text), sentOn = passOn && passOn === text, before = lastHere();
    const lost = note && !put && unclear(text, note.text);
    const asked = put ? { do: 'keep', text: put, replaces: [note.id, ...note.replaces] } : lost ? { do: 'unclear', note } : keptRequest(text);
    askAnyway = sentOn ? text : ''; passOn = ''; fixable = lost ? note : null;
    if (!asked || !asked.do.startsWith('forget')) meant('');               // "forget that" is about the thing just before it
    if (!asked || sentOn) return null;
    const due = asked.do === 'keep' && dueIn(text, ctx);
    if (due) asked.due = due;
    // Switched off for the assistant: nothing is read. Only what is surely meant for the notes is answered; any other question stays one.
    if (ownOff(ctx, 'own:notes')) {
      const surely = ['keep', 'keepLast', 'deleteAll', 'empty', 'all'].includes(asked.do) || asked.sure || (asked.do === 'forgetLast' ? Boolean(before) : asked.own && asked.plain) || /\bnotes?\b|笔记|筆記/i.test(text);
      if (!surely) return null;
      // "when did I last water the plants?" is for the app that listens for it, when there is one (hears.mjs)
      if (asked.do === 'show') for (const app of glassApps(ctx).store.list().filter(mayHear)) if (await whatFits(text, app, { script: ctx.script })) return null;
      return { off: true, due };
    }
    let kept;
    // a file that cannot be read must not stand in the way of ordinary questions
    try { kept = readKept(ctx.folder); } catch (e) { if (['keep', 'keepLast', 'all', 'forget'].includes(asked.do) || asked.sure) return { ...asked, problem: e }; return null; }
    if (asked.do === 'unclear') return { ...asked, saved: kept.items.some((i) => i.id === note.id) };
    // off: whoever asks for a note is told that it is not kept, for the model would say that it is
    if (asked.do === 'empty') return { ...asked, on: kept.on };
    if (asked.do === 'deleteAll') return asked;
    if (!kept.on && asked.do === 'keepLast' && /^(?:save|store|write)\b(?!.* down\b)/i.test(text.replace(POLITE, ''))) return null;
    if (asked.do === 'keep' || asked.do === 'keepLast') return { ...asked, on: kept.on, already: Boolean(before) && kept.items.some((i) => i.id === before.id) };
    if (!kept.on) return null;
    const hidden = kept.encryptedOnly && !ctx.encrypted;
    if (asked.do === 'forgetLast') {
      const item = before && kept.items.find((i) => i.id === before.id);
      return item ? { ...asked, hidden, items: [item] } : null;
    }
    if (asked.do === 'all') {
      const day = (at) => new Date(at).toDateString(), then = new Date();
      if (asked.day === 'yesterday') then.setDate(then.getDate() - 1);
      return { ...asked, hidden, items: kept.items.filter((i) => !asked.day || day(i.at) === day(then)).sort((a, b) => b.at - a.at) };
    }
    // Chinese is compared in one kind of characters, whichever it was kept in
    const items = ctx.zh ? await Promise.all(kept.items.map(async (i) => ({ ...i, text: await ctx.script(i.text), question: i.question && await ctx.script(i.question), was: i }))) : kept.items;
    const found = find(items, asked.about, { part: Boolean(asked.sure), others: Boolean(asked.others), parking: Boolean(asked.parking) }).map((i) => i.was ?? i);
    if (!found.length && !asked.sure) return null;
    if (asked.do === 'show' && !asked.sure && await appKnows(text, found.map((i) => i.text), ctx)) return null;      // "what did I note about the plants?" is sure, and still finds it
    const toAi = asked.do === 'show' && (pictureHeld() || asked.others || (asked.own ? !asked.sure && !asked.plain : !found.length) || (asked.own && ctx.cfg.workIq));
    // not said in as many words: a tap sends the question on to the AI. The same while Work IQ is on, which may know more, and
    // while a picture is held, which may be what was meant.
    return { ...asked, hidden, items: found, ...(toAi ? { ask: text } : {}) };
  },

  async run(asked, ctx) {
    const line = asked.due && await ctx.reminderLine?.(asked.due).catch(() => null);
    if (ctx.cancel?.aborted) throw new Error('The question was cancelled.');
    if (line) return line;
    const say = wordsFor(ctx), off = ownOff(ctx, 'own:notes');
    if (off) return offSaid(ctx, off);
    if (asked.problem) throw asked.problem;
    if (asked.do === 'empty') return { reply: asked.on ? say.inOneGo : say.off };
    if (asked.do === 'unclear') return { reply: (asked.saved ? say.unchanged : say.unsaved)(asked.note.text) };
    if (asked.do === 'deleteAll') return { reply: say.allStays };
    if (asked.do === 'keep' || asked.do === 'keepLast') {
      const still = asked.do === 'keepLast';                               // "keep that" again, once it is switched on, means the same answer
      // typed at the computer, the switch is one press away: the chat asks for both at once (chat/assistant.mjs)
      if (!asked.on) return { reply: say.off, still, ...(ctx.desk && !still && [...asked.text].length <= LONGEST ? { tool: { kind: 'kept', do: 'off', text: asked.text } } : {}) };
      let what = { kind: 'said', text: asked.text };
      if (still) {
        if (asked.already) return { reply: say.already, still };
        if (ctx.cfg.workIq) return { reply: say.workIq, still };           // what an answer said is not written down while it is on
        const talk = ctx.talk(), at = talk.findLastIndex((m) => m.role === 'assistant');
        if (at === -1) return { reply: say.noAnswer, still };
        if (ctx.aside) return { reply: say.notAnswer, still };              // a list or a timer came after it: not that older answer
        what = { kind: 'answer', text: String(talk[at].content).trim(), question: String(talk[at - 1]?.content ?? '').slice(0, 300) };
      }
      if ([...what.text].length > LONGEST) return { reply: say.long, still };
      const id = offer({ ...what, replaces: asked.replaces });
      if (what.kind === 'said') fixable = { id, text: what.text, replaces: asked.replaces ?? [], until: until(), page: phonePage() };
      return { still, reply: say.offer(what.text), tool: { kind: 'kept', do: 'keep', id, text: what.text, ...(asked.task ? { task: true } : {}), ...(what.question ? { question: what.question } : {}), ...(asked.replaces ? { replaces: asked.replaces } : {}) } };
    }
    if (asked.hidden) return { reply: say.hidden };
    if (!asked.items.length && asked.ask) return { reply: say.none, tool: { kind: 'kept', do: 'show', items: [], ask: asked.ask } };
    if (!asked.items.length) return { reply: asked.do === 'all' ? say.noneThen[asked.day] ?? say.empty : say.none };
    return shown(asked.items, asked, ctx);
  },

  // From the page on the phone. It names a thing by its id and never sends words to keep: those
  // wait here, so what is written down is what was offered.
  phone: {
    'POST kept-yes': (ctx, { body }) => {
      const off = ownOff(ctx, 'own:notes');                                 // switched off between the question and the tap
      if (off) return tapOff(ctx, off);
      const id = String(body?.id ?? ''), kept = readKept(ctx.folder);
      const no = (why) => ({ ok: false, en: SAY.en[why], zh: SAY.zh[why] });
      if (kept.items.some((i) => i.id === id)) { meant(id); return { ok: true }; }   // the answer to the first tap was lost on the way
      const what = fresh(offers.get(id));
      if (!what) return no('late');
      if (!kept.on) { offers.delete(id); return no('offNow'); }
      if (what.kind === 'answer' && ctx.cfg.workIq) { offers.delete(id); return no('workIq'); }
      add(ctx.folder, { id, at: Date.now(), kind: what.kind, text: what.text, ...(what.question ? { question: what.question } : {}) }, what.replaces);
      offers.delete(id);
      meant(id);
      return { ok: true };
    },
    /** A double tap on "Keep this?", also when the tap before it had just been sent. left: its card only made room for a sentence, and "no, make it ..." is still about it. */
    'POST kept-no': async (ctx, { body }) => {
      const id = String(body?.id ?? '');
      if (body?.left) offers.delete(id); else withdrawn(id);
      const was = fresh(undo.get(id));                                    // only what was kept just now, not any id
      undo.delete(id);
      if (!was && readKept(ctx.folder).items.some((i) => i.id === id)) return { ok: false, en: 'It is still kept: that was too long ago. Say "forget that", or delete it under My things.', zh: await ctx.script('还留着：时间太久了。请说“忘掉这个”，或在“我的内容”里删除。') };
      if (was) change(ctx.folder, (kept) => { if (kept.items.some((i) => i.id === id)) kept.items = [...kept.items.filter((i) => i.id !== id), ...was.again]; });
      return { ok: true };
    },
    'POST kept-forget': (ctx, { body }) => {
      const off = ownOff(ctx, 'own:notes');
      if (off) return tapOff(ctx, off);
      const id = String(body?.id ?? '');
      if (readKept(ctx.folder).items.some((i) => i.id === id)) change(ctx.folder, (kept) => { kept.items = kept.items.filter((i) => i.id !== id); });
      meant('');
      return { ok: true };
    },
    /** Which of several is on the display, for "forget that". */
    'POST kept-seen': (ctx, { body }) => { meant(String(body?.id ?? '')); return { ok: true }; },
    /** "Ask the AI instead": the same question comes once more, and is not for here. */
    'POST kept-ask': (ctx, { body }) => {
      // the button named a company: if another one answers by now, nothing is passed on
      const now = aiOf(ctx.cfg?.provider);
      if (body?.company && ctx.cfg?.provider?.cloud && body.company !== (now ?? 'the AI')) {
        return { ok: false, en: `Your AI is ${now ?? 'another one'} now. Ask again.`, zh: `现在回答的是 ${now ?? '另一个 AI'}。请再问一次。` };
      }
      passOn = String(body?.text ?? ''); return { ok: true };
    },
  },

  pc: {
    'GET kept': (ctx) => { const { on, encryptedOnly, items } = readKept(ctx.folder); return { on, encryptedOnly, items: items.sort((a, b) => b.at - a.at), longest: LONGEST, file: path.join(ctx.folder, FILE) }; },
    'POST kept-switch': (ctx, { body }) => { change(ctx.folder, (kept) => { if (typeof body?.on === 'boolean') kept.on = body.on; if (typeof body?.encryptedOnly === 'boolean') kept.encryptedOnly = body.encryptedOnly; }); if (body?.on === false) offers.clear(); return { ok: true }; },
    /** New (no id), or other words for one that is there. */
    'POST kept-save': (ctx, { body }) => {
      const text = String(body?.text ?? '').trim();
      if (!text) throw plain('Write something first.', 400);
      if ([...text].length > LONGEST) throw plain(`That is too long. ${LONGEST} characters is the most.`, 400);
      if (!body.id) {
        const id = crypto.randomBytes(8).toString('hex'); add(ctx.folder, { id, at: Date.now(), kind: 'said', text });
        if (body.talk === true) meant(id);                                  // kept from the computer's chat: "forget that" is about it
        return { ok: true };
      }
      change(ctx.folder, (kept) => {
        const item = kept.items.find((i) => i.id === body.id);
        if (!item) throw plain('That one is not there any more.', 404);
        if (typeof body.was === 'string' && item.text !== body.was && item.text !== text) throw plain('This note was changed somewhere else since you began. Your words are still in the box. Copy them, then press Cancel to see the newer note.', 409);
        if (item.text !== text) Object.assign(item, { text, changed: Date.now() });
      });
      return { ok: true };
    },
    'POST kept-delete': (ctx, { body }) => { change(ctx.folder, (kept) => { kept.items = kept.items.filter((i) => i.id !== body?.id); }); return { ok: true }; },
    /** ids: what the screen showed when the yes was given. What was kept since then stays; left: how many that is. */
    'POST kept-delete-all': (ctx, { body }) => {
      const ids = Array.isArray(body?.ids) ? new Set(body.ids) : null;
      let left = 0;
      offers.clear(); meant('');
      change(ctx.folder, (kept) => { kept.items = ids ? kept.items.filter((i) => !ids.has(i.id)) : []; kept.strange = []; delete kept.more; left = kept.items.length; });
      return { ok: true, left };
    },
  },
};
