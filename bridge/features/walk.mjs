// "Walk me through closing the shop": the wearer's OWN written instructions, a paper added on My things or a
// kept note, one step at a time in the steps tool (glasses/steps.js) and word for word. Rules find the steps
// (papers/cut.mjs). Where a text is no clear list, a model on this very computer may say at which line a step
// begins; it never writes a word of what is shown. Where that is not sure either, the passage is shown and it
// is said why. What stands in no paper stays for steps.mjs, where the AI writes the steps and says so.
//
// Of a walk only the place is remembered (which paper, which step), in memory, while CanUEven runs: the words
// are read from the paper again each time, so a paper that was deleted or changed is not shown any more.
import { createHash } from 'node:crypto';
import { isChinese } from '../lib.mjs';
import { wordsOf, sentences } from '../papers/find.mjs';
import { cutSteps, cutAt, sectionsOf, unitsOf } from '../papers/cut.mjs';
import { wrapDots, cut, LINE_WIDTH } from '../glasses/text.js';
import { dayOf } from '../glasses/kept.js';
import { BY_STEP, ZH_STEPWISE, bare, bareZh, tidy, simplified } from './said.mjs';
import { listPapers, textOf, inSimplified, modelIsHere, placesIn } from './papers.mjs';
import { readKept } from './kept.mjs';
import { stepsRequest, timeIn, isUrgent } from './steps.mjs';

const MOST_STEPS = 99, MOST_NOTES = 200;
const LONGEST_PASSAGE = 4000;              // characters of a text that could not be cut
const LINES_A_STEP = 6, BESIDE = 440;      // what stands beside the large number: lines, and dots in a line (stepScene in glasses/scenes.js)
const PATIENCE_MS = 20000;                 // how long the model may think about where the steps begin

// ---- what was asked for -------------------------------------------------------------------
const NOUN = '(?:check ?list|procedure|instructions?|routine|steps|guide|manual|protocol)', OWN = new RegExp(`^(?:my|our)\\b.*\\b${NOUN}\\b`, 'i');
const LEAD = /^(?:(?:how (?:to|i can|we can|do i|do we|i|we)|(?:the |a |my |our )?(?:process|procedure|steps|instructions?|checklist|routine) (?:of|for|to|on))\s+)+/i;
const SOURCE = /^(.+?)[\s,]+(?:in|from|out of|according to|as (?:it says )?in|using|with)\s+(?:my|our|the)\s+(?:own\s+)?(.+)$/i;
const PLACE = /^(?:so |now )?(?:where (?:was|were) (?:i|we)(?: at)?|where did (?:i|we) (?:stop|get to|leave off)|(?:what|which) step (?:was|am|were|are) (?:i|we) (?:on|at|up to|doing))(?: (?:again|just now|in (?:the|my|our) [a-z -]{3,30}))?$/i;
const PLACE_ZH = /^(?:我|我们|刚才|刚刚)*(?:做到|到|进行到|走到|说到)(?:哪|哪里|哪儿|哪一步|第几步)(?:了)?$/u;

/** { topic, own, source } | { where: true } | null. own: "my closing checklist" can only be a paper or a note of theirs.
 *  goOn: from where it was left. An ordinary question may get through here: it counts only when a paper is found for it. */
export function walkRequest(text) {
  const whole = String(text ?? '').trim();
  if (!whole || whole.length > 300) return null;
  return isChinese(whole) ? zhRequest(whole) : enRequest(whole);
}
function enRequest(whole) {
  const s = bare(whole).replace(/’/g, "'");
  if (PLACE.test(s)) return { where: true };
  const stepwise = BY_STEP.test(s), plain = tidy(s.replace(BY_STEP, ' '));
  const through = plain.match(/^(?:walk|talk|guide|take|lead|coach|run|bring|step) (?:me|us) (?:through|thru)\s+(.+)$/i);
  const goes = plain.match(/^(?:go|run|step|work) (?:through|thru)\s+(.+)$/i), starts = plain.match(new RegExp(`^(?:start|begin|do|open|show(?: me)?|give me|read(?: me)?|follow) ((?:my|our|the) .*\\b${NOUN})$`, 'i'));
  // "back to my car" is said of many things: it has to name a list
  const on = plain.match(/^(?:continue|resume|(?:go|carry) on)(?: with)?\s+((?:my|our|the) .+)$/i) ?? plain.match(new RegExp(`^(?:go )?back to ((?:my|our) .*\\b${NOUN})$`, 'i'));
  let what = through?.[1] ?? (goes && (stepwise || /^(?:my|our)\b/i.test(goes[1])) ? goes[1] : '') ?? '';
  what ||= starts?.[1] || on?.[1] || '';
  if (!what && stepwise) what = stepsRequest(whole)?.topic ?? plain.match(/^(?:(?:show|tell|give|read)(?: me)?\s+)?((?:my|our)\s+.+)$/i)?.[1] ?? '';
  // "Coffee machine cleaning, step by step": only the thing is named
  if (!what && stepwise && !/^(?:how|what|why|when|where|who|which|is|are|can|could|does|do|did|should|explain|tell|show|give)\b/i.test(plain) && plain.split(' ').length <= 6) what = plain;
  what = what.replace(/\s+with (?:me|us)$/i, '');
  if (!what || /^(?:it|this|that|them|these|those)$/i.test(what)) return null;
  const from = what.match(SOURCE), topic = tidy((from?.[1] ?? what).replace(LEAD, ''));
  return topic ? { topic, own: OWN.test(what), ...(from ? { source: tidy(from[2]) } : {}), whole: what, ...(on ? { goOn: true } : {}) } : null;
}
function zhRequest(whole) {
  const s = simplified(bareZh(whole).s);                       // one character for one: 帶我 is 带我
  if (PLACE_ZH.test(s)) return { where: true };
  const stepwise = ZH_STEPWISE.test(s), plain = tidy(s.replace(ZH_STEPWISE, ' ').replace(/\s+/g, ''));
  const NAMED = '(?:检查清单|检查表|清单|流程|步骤|规程|操作说明|说明书|说明|手册)', on = /^(?:继续|接着|回到)/u.test(plain);
  const led = plain.match(/^(?:带着?|教教?|陪着?|领着?|引导|指导)(?:我|我们|咱们)(.+)$/u), named = plain.match(new RegExp(`^(?:开始|打开|继续|接着|回到|过一遍|走一遍|照着?|按照?|根据|念|读)(.+?${NAMED})(?:来|做|走|念给我听)?$`, 'u'));
  let what = led && (stepwise || new RegExp(`${NAMED}$`, 'u').test(plain) || /^(?:走|过)一遍/u.test(led[1])) ? led[1] : named ? named[1] : stepwise ? plain : '';
  what = what.replace(/(?:教教?我|带着?我|给我听|来做|一遍)$/u, '');
  if (!what) return null;
  const from = what.match(/^(?:按照?|照着?|根据|用)?(?:我|我们)的?(文件|资料|文档|笔记|手册)(?:里面?|中|上)?的?(.+)$/u);
  const topic = (from?.[2] ?? what).replace(/^(?:(?:走|过)一遍|[帮幫]|照顾|照顧|照料|看(?!门)|办理?(?!公)|去|来|怎么样?|如何|怎样|做|完成|进行|过|走|按照?|照着?|(?:我|我们)的?)+/u, '');
  return topic ? { topic, own: /^(?:做|过|走|按照?|照着?)?(?:我|我们)的/u.test(what) && new RegExp(NAMED, 'u').test(what), ...(from ? { source: from[1] } : {}), whole: what, zh: true, ...(on ? { goOn: true } : {}) } : null;
}

// ---- which paper, and which part of it -------------------------------------------------------
const set = (s) => new Set(s.split(' '));
/** Said around the thing itself: they find no paper. */
const EMPTY = set('the a an my our your of for to and on in at up it all this that how do i we with from before after every');
const GENERAL = new Set(wordsOf('checklist list check procedure instructions routine steps step guide manual protocol process paper document file notes note way whole thing make making do doing use using follow following perform performing complete completing carry carrying run running go going treat treating handle handling deal dealing recipe story daily new copy final version'));
const SAME = Object.fromEntries([['closing', 'shutting', 'close', 'shut', 'locking'], ['shop', 'store'], ['tyre', 'tire'], ['cleaning', 'washing'], ['fridge', 'refrigerator'], ['bin', 'trash', 'rubbish', 'garbage']].flatMap((g) => { const all = [...new Set(g.flatMap(wordsOf))]; return all.map((w) => [w, all]); }));
const labelWords = (s) => new Set(wordsOf(s.replace(/\.\w{1,8}$/, '').replace(/[_\-.]+/g, ' ').replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')));
const telling = (topic) => [...new Set(wordsOf(topic))].filter((w) => !EMPTY.has(w) && !GENERAL.has(w));
const has = (words, w) => words.has(w) || (SAME[w] ?? []).some((o) => words.has(o));
/** 0: not this one; 3: its name or heading says all of it; 2: it says what is done ("closing"), and the text speaks of the rest. */
function fitsEn(want, label, around) {
  if (!want.length) return 0;
  if (want.every((w) => has(label, w))) return 3;
  const named = want.filter((w) => has(label, w)).length;                  // "a card payment" is the paper "Card refund"
  return (has(label, want[0]) && want.every((w) => has(label, w) || has(around, w))) || (named >= 2 && named >= want.length - 1) ? 2 : 0;
}
const ZH_GENERAL = /检查清单|检查表|检查|清单|流程|步骤|规程|操作|说明书?|手册|方法|指南|工作|程序|怎么|如何|每天|每日|日常|[的了吧着]/gu, ZH_SAME = [[/关店|关门|闭店|收店|收铺|關店/gu, '打烊'], [/开门营业|开铺|开门/gu, '开店'], [/清理|打扫/gu, '清洁'], [/清洗/gu, '清洁']];
const han = (s) => { let t = simplified(inSimplified(s)).toLowerCase().replace(/\.\w{1,8}$/, '').replace(/[\s\p{P}\p{S}]+/gu, ''); for (const [from, to] of ZH_SAME) t = t.replace(from, to); return t; };
const core = (s) => han(s).replace(ZH_GENERAL, '');
/** Every character of it stands in the label beside one of its neighbours: 清洗咖啡机 is the paper 咖啡机清洗. */
const inLabel = (want, label) => want.length > 1 && [...want].every((c, i, all) => label.includes(`${all[i - 1] ?? '\n'}${c}`) || label.includes(`${c}${all[i + 1] ?? '\n'}`));

const PAPERS = /^(?:papers?|documents?|files?|paperwork|文件|资料|文档)$/i, NOTES = /^(?:notes?|笔记)$/i;
/** 锁画室 is the paper 画室锁门: what is done, then what it is done to, both in the name. */
const doneTo = (need, label) => /^[锁关开]/u.test(need) && label.includes(need[0]) && inLabel(need.slice(1), label);
/** All texts it could be: [{ key, kind, id, name, text, title, note }]. A text that cannot be read is left out. */
function texts(ctx) {
  const out = [];
  try { for (const p of listPapers(ctx)) if (p.kind !== 'damaged') out.push({ kind: 'paper', id: p.id, name: p.name, title: p.title ?? '', note: p.note || '', get text() { return textOf(ctx, p.id); } }); } catch { /* none were added */ }
  try {
    const kept = readKept(ctx.folder);
    if (kept.on && !(kept.encryptedOnly && !ctx.encrypted)) for (const i of kept.items.slice(-MOST_NOTES)) if (i.kind === 'said') out.push({ kind: 'note', id: i.id, name: '', at: i.at, title: headOfNote(i.text), note: '', text: i.text });
  } catch { /* its own feature says what is wrong with that file */ }
  return out;
}
/** What a note is about: its first line, or what is said before the first thing to do. */
function headOfNote(text) {
  const head = text.split(/[:：\n]|[,，]?\s*\b(?:first(?:ly)?|start by|begin by)\b|[,，]?\s*(?:首先|先)/iu)[0].trim();
  return [...head].length <= 80 ? head : '';
}
/** The texts that fit what was said, the best first: [{ source, from, to, rank, extra }]. */
export function candidates(want, all) {
  const zh = Boolean(want.zh), out = [], need = zh ? core(want.topic) : telling(want.topic);
  if (!need.length) return [];
  for (const source of all) {
    if (want.source && !PAPERS.test(want.source) && !NOTES.test(want.source) && !(zh || telling(want.source).every((w) => has(labelWords(`${source.name} ${source.title}`), w)))) continue;
    if (want.source && (PAPERS.test(want.source) && source.kind !== 'paper')) continue;
    if (want.source && (NOTES.test(want.source) && source.kind !== 'note')) continue;
    let text; try { text = source.text; } catch { continue; }                // deleted this moment
    const names = [source.name, source.title].filter(Boolean), whole = labelWords(names.join(' ')), wholeZh = names.map(han).join('\n');
    const words = zh ? null : new Set(wordsOf(text.slice(0, 200000)));
    const say = (rank, extra, from, to, open) => rank && out.push({ source, from, to, rank, extra, open });
    const extras = (label) => (zh ? Math.max(0, core(label).length - need.length) : [...labelWords(label)].filter((w) => !EMPTY.has(w) && !GENERAL.has(w) && !/^\d/.test(w) && !need.some((n) => has(new Set([w]), n))).length);
    const wholeRank = zh ? (inLabel(need, wholeZh) ? 3 : doneTo(need, wholeZh) ? 2 : 0) : fitsEn(need, whole, words);
    say(wholeRank, Math.min(...names.map(extras).concat(source.name && source.title ? [extras(names[1])] : [])), 0, text.length, false);
    if (source.kind === 'note') continue;
    for (const [i, s] of sectionsOf(text).entries()) {
      if (!i || !s.head || (wholeRank && !text.slice(0, s.from).trim())) continue;     // the title on top is the whole paper
      const label = labelWords(s.head), part = zh ? null : new Set([...whole, ...wordsOf(text.slice(s.from, s.to))]);
      const rank = zh ? (inLabel(need, han(s.head)) ? 3 : core(s.head).length > 1 && need.includes(core(s.head)) && inLabel(need, `${wholeZh}\n${han(s.head)}`) ? 2 : 0) : fitsEn(need, label, part);
      say(rank, extras(s.head), s.from, s.to, s.open);
    }
  }
  return out.sort((a, b) => (a.extra > 0) - (b.extra > 0) || b.rank - a.rank || a.extra - b.extra || (a.source.kind === 'note') - (b.source.kind === 'note'));
}

// ---- cutting -----------------------------------------------------------------------------------
export const WHERE_RULES = 'You get numbered lines of written instructions. Say at which lines a new step begins: a step is one thing the reader has to do. A line that explains, warns or goes on about the step before it does not begin one. '
  + 'Reply with the numbers of those lines only, with commas between them, such as: 2, 3, 5. If these are not instructions, reply: NONE';
/** The numbers in the model's reply, from 0, or null: only numbers that rise and that there are. */
export function readStarts(reply, count) {
  const s = String(reply ?? '').trim().split('\n')[0].replace(/^[^\d]{0,30}:\s*/, '').replace(/[.。\s]+$/u, '');
  if (!/^\d{1,3}(?:\s*[,，、]\s*(?:and\s+)?\d{1,3})+$/.test(s)) return null;
  const at = s.match(/\d+/g).map((n) => Number(n) - 1);
  return at.every((n, i) => n >= 0 && n < count && (!i || n > at[i - 1])) ? at : null;
}
async function byModel(ctx, text, range) {
  if (!modelIsHere(ctx.cfg)) return null;
  const units = unitsOf(text, range);
  if (units.length < 3 || units.length > 120 || range.to - range.from > 12000) return null;
  const signal = AbortSignal.any([AbortSignal.timeout(PATIENCE_MS), ...(ctx.cancel ? [ctx.cancel] : [])]), late = new Promise((r) => { signal.addEventListener('abort', () => r(''), { once: true }); });
  const said = ctx.write({ system: WHERE_RULES, want: units.map((u, i) => `${i + 1}. ${text.slice(u.from, u.to).replace(/\s+/g, ' ').trim()}`).join('\n'), most: 300, asIs: true, unless: signal, enough: (t) => /\S\n/.test(t) }).catch(() => '');
  const starts = readStarts(await Promise.race([said, late]), units.length);
  return starts && { starts, got: cutAt(text, range, starts) };
}

const print = (text) => createHash('sha256').update(text).digest('base64url').slice(0, 16);
/** A word longer than a line (an address on the internet) goes on on the next one; not a letter is left out. */
const breakable = (s) => s.replace(/[^\s\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60]{31,}/gu, (w) => w.match(/.{1,30}/gu).join('\n'));
const linesOf = (s) => s.split('\n').flatMap((l) => wrapDots(l, BESIDE, Infinity)).length;
/** A text as the screens it takes, nothing left out: broken between lines, else between sentences, else between words. */
export function onScreens(text) {
  const out = [''], add = (piece, between) => { const more = out.at(-1) ? `${out.at(-1)}${between}${piece}` : piece; if (linesOf(more) <= LINES_A_STEP) out[out.length - 1] = more; else if (out.at(-1)) out.push(piece); else out[out.length - 1] = piece; };
  for (const line of breakable(text).split('\n').map((l) => l.trim()).filter(Boolean)) {
    if (linesOf(line) <= LINES_A_STEP) { add(line, '\n'); continue; }
    let between = '\n';
    for (const sentence of sentences(line)) {
      if (linesOf(sentence) <= LINES_A_STEP) add(sentence, between);
      else { const lines = wrapDots(sentence, BESIDE, Infinity); for (let i = 0; i < lines.length; i += LINES_A_STEP) out.push(lines.slice(i, i + LINES_A_STEP).join(/[\u2e80-\ua4cf]/.test(lines[i]) ? '\n' : ' ')); }
      between = /[\u2e80-\ua4cf\uff00-\uff60]$/u.test(sentence) ? '' : ' ';
    }
  }
  return out.filter(Boolean);
}

// ---- where they are --------------------------------------------------------------------------
const places = new Map();                  // key -> { kind, id, from, to, print, starts, at, done }: numbers, no words
let last = '', madeUp = false;               // madeUp: the AI has written steps since
/** The AI has written steps (steps.mjs): those are what the glasses were on last, not a walk kept here. */
export const aiStepsBegun = () => { madeUp = true; };
const keep = (key, place) => { places.delete(key); places.set(key, place); last = key; madeUp = false; while (places.size > 20) places.delete(places.keys().next().value); };
/** The text of a walk as it stands in the paper now: { source, text, place, got }, or null when it is gone or was changed. */
function again(ctx, key) {
  const place = places.get(key), source = place && texts(ctx).find((s) => s.kind === place.kind && s.id === place.id);
  let text = ''; try { text = source?.text ?? ''; } catch { /* gone */ }
  if (!text || print(text) !== place.print) return null;
  const range = { from: place.from, to: place.to }, got = place.starts ? cutAt(text, range, place.starts) : cutSteps(text, range);
  return got && { source, text, place, got };
}

const SAY = {
  en: { from: (n) => `from: ${n}`, byAi: (n) => `from: ${n} (cut into steps by the AI)`, note: (d) => `your note, ${d}`, unsure: 'I cannot tell surely where each step begins. This is what it says:', on: 'It goes on: see My things on the computer.', hurt: 'Not all of this paper could be read. Look at the original too.',
    none: 'There is no paper or note of yours about that. On the computer, open My things and add your instructions.', two: (list) => `This could be ${list.join(' or ')}. Say the name of the one you mean.`, gone: 'That paper is not here any more, or it was changed. Start it again.', done: 'You had finished it. To do it again, say "walk me through" and its name.', all: 'You need the whole paper for that: it has more than 99 steps.', unfound: 'I could not find it in what can be read.', unread: (n) => `${n === 1 ? '1 paper' : `${n} papers`} could not be read: look under My things on the computer.`, folder: 'The folder with your papers cannot be opened. Close other programs that use it, then try again.', ai: 'The AI says this, not your paper.' },
  zh: { from: (n) => `来自：${n}`, byAi: (n) => `来自：${n}（由 AI 分步）`, note: (d) => `你记下的话，${d}`, unsure: '看不准每一步从哪里开始。原文是：', on: '后面还有，请在电脑的“我的内容”里看。', hurt: '这份文件有些内容没能读出来，请同时看原件。',
    none: '你的文件和记下的话里没有这个。请在电脑上打开“我的内容”，把说明加进去。', two: (list) => `可能是${list.join('，或者')}。请说出名称。`, gone: '这份文件已经不在了，或者改过了。请重新开始。', done: '已经做完了。想再做一遍，请说“一步一步带我做”和它的名称。', all: '这份文件超过 99 步，请看原件。', unfound: '能读的内容里没有找到。', unread: (n) => `有 ${n} 份文件无法读取：请看电脑上的“我的内容”。`, folder: '存放文件的文件夹无法打开。请关闭正在使用它的其他程序，再试一次。', ai: '这是 AI 说的，不是文件里的。' },
};
/** How many papers are there and cannot be read: 'there is no such paper' would not be true then. -1: not even their folder. */
const unread = (ctx) => { try { return listPapers(ctx).filter((p) => p.kind === 'damaged').length; } catch { return -1; } };
const nameOf = (source, ctx, t) => (source.kind === 'note' ? t.note(dayOf(source.at, Date.now(), ctx.lang)) : source.name);

/** CanUEven's own words around the paper's, in the wearer's characters: the paper's words and its name stay as they are. */
async function inTheirs(ctx) {
  const t = SAY[ctx.zh ? 'zh' : 'en'], MARK = '\u0001', [from, byAi] = await Promise.all([t.from(MARK), t.byAi(MARK)].map((s) => ctx.script(s)));
  return { from: (name, ai) => (ai ? byAi : from).replace(MARK, () => name), hurt: await ctx.script(t.hurt) };
}
/** What the glasses get. at: the screen to begin with. */
function toolOf({ key, source, got, byAi, at, urgent, from = (n) => n, hurt }, ctx) {
  const t = SAY[ctx.zh ? 'zh' : 'en'], name = nameOf(source, ctx, t), steps = [], of = got.steps.length;
  const put = (text, more, seconds = 0) => { const all = onScreens(text); all.forEach((part, i) => steps.push({ text: part, seconds: i === all.length - 1 ? seconds : 0, ...more, ...(all.length > 1 ? { part: `${i + 1}/${all.length}`, more: i < all.length - 1 } : {}) })); };
  if (source.note) put(hurt ?? t.hurt, { where: 'before' });
  if (got.before) put(got.before, { where: 'before' });
  for (const s of got.steps) put(s.text, { n: s.n }, timeIn(s.text));
  if (got.after) put(got.after, { where: 'after' });
  const title = got.title || (source.kind === 'note' ? source.title : name.replace(/\.\w{1,8}$/, ''));
  return { kind: 'steps', do: 'start', walk: key, title, urgent, need: [], steps, of, mark: cut(from(name, byAi), LINE_WIDTH), ...(at ? { at } : {}) };
}
const replyOf = (tool, got) => [tool.title, got.before, ...got.steps.map((s) => `${s.n}. ${s.text}`), got.after, tool.mark].filter(Boolean).join('\n');

export default {
  name: 'walk',
  group: 'mine',
  quiet: true,                             // what is asked about a paper stays out of the log
  says: [{ en: 'Walk me through my closing checklist', zh: '带我一步一步做打烊检查', about: { en: 'Your own instructions, one step at a time, word for word.', zh: '把你自己写的说明一步一步显示，一字不改。' } }],
  ready(ctx) { try { return listPapers(ctx).length > 0; } catch { return false; } },
  async match(text, ctx) {
    const want = walkRequest(text);
    if (!want) return null;
    if (want.where) {
      if (ctx.about?.kind !== 'steps') return places.has(last) ? { do: 'again', key: last, where: true } : null;
      // on the display, but out of a paper that has been deleted or changed since: that is said, not shown again
      const { walk } = ctx.about;
      return walk && places.has(walk) && !again(ctx, walk) ? { do: 'again', key: walk, where: true } : { do: 'show' };
    }
    const all = texts(ctx);
    if (all.length) await inSimplified.ready();
    // "a guide in the evening" is no paper called "evening": then the whole of it is what they want done
    let found = candidates(want, all);
    if (!found.length && want.source && !PAPERS.test(want.source) && !NOTES.test(want.source)) found = candidates({ ...want, topic: want.whole, source: '' }, all);
    // a note that is no list of things to do is only a note
    found = found.filter((f) => f.source.kind !== 'note' || cutSteps(f.source.text, f).sure);
    // "continue with my closing checklist" with no such paper any more: the AI is not to carry one on out of nothing
    if (!found.length) return want.own && !(want.goOn && ctx.about?.kind === 'steps') ? { do: 'none' } : null;
    // going on: the walk they left in one of these texts, also when it was asked for by other words than now
    const held = want.goOn && [...places.keys()].reverse().find((k) => !places.get(k).done && found.some((f) => `${f.source.kind}:${f.source.id}` === k.slice(0, k.lastIndexOf(':'))));
    if (held) return { do: 'again', key: held };
    const [best] = found, equal = found.filter((f) => f.rank === best.rank && f.extra === best.extra && f.source !== best.source && f.source.kind === best.source.kind);
    if (equal.length && best.source.kind === 'paper') return { do: 'which', names: [best, ...equal].slice(0, 3).map((f) => f.source.name) };
    const key = `${best.source.kind}:${best.source.id}:${best.from}`;
    return { do: 'start', found: best, key, urgent: isUrgent(text) };
  },
  async run(asked, ctx) {
    const t = SAY[ctx.zh ? 'zh' : 'en'], onGlasses = ctx.zh ? '（在眼镜上打开）' : '(Opens on the glasses.)';
    if (asked.do === 'show') return { reply: onGlasses, tool: { kind: 'steps', do: 'show' } };
    if (asked.do === 'none') { const n = unread(ctx); return { reply: n < 0 ? t.folder : n ? `${t.unfound} ${t.unread(n)}` : t.none }; }
    if (asked.do === 'which') return { reply: t.two(asked.names) };
    if (asked.do === 'again') {
      const was = again(ctx, asked.key), ai = asked.where && madeUp, shows = { reply: onGlasses, tool: { kind: 'steps', do: 'show' } };
      if (!was) {
        places.delete(asked.key);
        if (ai) return shows;
        const n = unread(ctx), reply = n < 0 ? t.folder : n ? `${t.gone} ${t.unread(n)}` : t.gone;
        return { reply, tool: { kind: 'steps', do: 'stop', walk: asked.key, text: await ctx.script(reply) } };   // the glasses let go of its words
      }
      last = asked.key;
      if (was.place.done) return ai ? shows : { reply: t.done };
      const tool = toolOf({ key: asked.key, source: was.source, got: was.got, byAi: Boolean(was.place.starts), at: was.place.at, ...(await inTheirs(ctx)) }, ctx);
      if (!asked.where) madeUp = false;
      // after steps of the AI's, the glasses may still hold those: they are where the person was (glasses/steps.js)
      return { reply: ai ? onGlasses : replyOf(tool, was.got), tool: { ...tool, do: 'again', ...(ai ? { where: true } : {}) } };
    }
    const { source, from, to, open } = asked.found, text = source.text, range = { from, to };
    let got = cutSteps(text, range), starts = null;
    if ((!got.sure || !got.steps.length) && !open) { const model = await byModel(ctx, text, range); if (model?.got) ({ got, starts } = model); }
    if (got.steps.length > MOST_STEPS) return { reply: t.all };
    if (open || (!starts && !(got.sure && got.steps.length))) return passage(asked, ctx, t);
    keep(asked.key, { kind: source.kind, id: source.id, from, to, print: print(text), starts, at: 0, done: false });
    const tool = toolOf({ key: asked.key, source, got, byAi: Boolean(starts), urgent: asked.urgent, ...(await inTheirs(ctx)) }, ctx);
    return { reply: replyOf(tool, got), tool };
  },
  forget(why) { if (why === 'everything') { places.clear(); last = ''; madeUp = false; } },
  phone: {
    /** The page says which screen of a walk is on the display. */
    'POST walk-at': (ctx, { body }) => {
      const place = places.get(String(body?.walk ?? '')), at = Number(body?.at);
      if (place && Number.isInteger(at) && at >= 0 && at < 10000) { Object.assign(place, { at, done: body.done === true }); last = String(body.walk); madeUp = false; }
      return { ok: true };
    },
  },
};

/** The text itself, where it could not be cut. */
function passage({ found: { source, from, to } }, ctx, t) {
  const whole = source.text.slice(from, to).replace(/\f/g, '\n').trim(), end = whole.length > LONGEST_PASSAGE ? Math.max(whole.lastIndexOf('\n', LONGEST_PASSAGE), whole.lastIndexOf('. ', LONGEST_PASSAGE) + 1, 1000) : whole.length;
  const text = whole.slice(0, end).trim(), note = `${t.unsure}${end < whole.length ? ` (${t.on})` : ''}`, name = nameOf(source, ctx, t);
  return { reply: `${note}\n\n${text}\n\n${t.from(name)}`, tool: { kind: 'papers', question: ctx.text, note, loose: false, plain: false, places: [{ id: source.id, at: 0, name, page: 0, key: text, text }] } };
}

// ---- a question about the step on the display (aboutStep in steps.mjs) ---------------------------
/** What a local model may read for it: the step they are on and those around it, as they stand in the paper. null: the walk is gone. */
export function aroundStep(ctx, key, at) {
  const was = again(ctx, String(key));
  if (!was) return null;
  const { got, source } = was, tool = toolOf({ key, source, got }, ctx), on = tool.steps[(Number(at) || 0) - 1]?.n, n = on ?? (Number(at) > 1 ? got.steps.length : 1);
  const lines = [...(got.before ? [got.before] : []), ...got.steps.filter((s) => Math.abs(s.n - n) <= 6).map((s) => `${s.n}. ${s.text}${s.n === on ? '   <- they are on this step' : ''}`), ...(got.after ? [got.after] : [])];
  return { title: tool.title, text: lines.join('\n').slice(0, 6000), says: SAY[ctx.zh ? 'zh' : 'en'].ai };
}
/** Without a model on this computer: the sentence of that very paper that answers it, or null. */
export async function saidThere(ctx, key, question) {
  const place = places.get(String(key));
  if (place?.kind !== 'paper' || !again(ctx, String(key))) return null;
  // the sentence with the short lines it stands among: "Set the alarm. The code is 4471."
  const found = (await placesIn(ctx, question, place.id)).map((f) => (f.text.length <= 330 ? { ...f, key: f.text } : f));
  return found.length ? found : null;
}
