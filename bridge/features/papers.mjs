// Ask my papers. The owner adds papers on the screen My things (a lease, a contract, house rules);
// "in my papers, how long is the notice period?" then shows the sentence that answers it, word for
// word, with the name of the paper.
//
// The finding is done by code on this computer (papers/find.mjs), so it works at once and without
// a model. The model adds one line in plain words, and only a model that runs on this computer:
// papers are never handed to a cloud service or to a model server elsewhere, and never while they
// could be passed on in a Work IQ look-up.
//
// What is kept: for each paper one plain text file in kept/papers, with a first line that says what
// it is. The file that was added is not kept, only the text that was read out of it.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { isChinese, languageNote, plainSaveError, asText, readText, writeText } from '../lib.mjs';
import { readApart } from '../papers/read.mjs';
import { withoutStepwise } from './said.mjs';
import { ownOff, offSaid } from './off.mjs';
import { numbersAgree } from '../papers/numbers.mjs';
import { answersKind, near, titleOf, takeApart, find, around, keyOf, lookFor, sentences, wordsOf } from '../papers/find.mjs';

const MOST_FILE = 30 * 1024 * 1024;        // bytes of a file that is added
const MOST_PAPERS = 200;
const MOST_IN_ALL = 8_000_000;             // characters of all papers together
const LONGEST_NAME = 100;

// ---- what is kept -----------------------------------------------------------------------
const dirOf = (ctx) => path.join(ctx.folder, 'papers');
const fileOf = (ctx, id) => {
  if (!/^[a-f0-9]{12}$/.test(id ?? '')) throw Object.assign(new Error('That paper is not here any more.'), { status: 404 });
  return path.join(dirOf(ctx), `${id}.txt`);
};
/** The first line of a kept file. One that was changed by hand and has lost it is shown all the same, so that it can be deleted. */
function headOf(text) {
  try { const h = JSON.parse(text.replace(/^\ufeff/, '').split('\n')[0]); if (h && typeof h.name === 'string') return h; } catch { /* damaged */ }
  return { name: 'Damaged paper', kind: 'damaged', pages: 0, note: 'The file in CanUEven’s folder was changed or cut off. Delete this and add your paper again.', added: 0, chars: 0 };
}
const PAPER = /^([a-f0-9]{12})\.txt$/;
const heads = new Map();                   // file -> { at, size, head }: the first lines read so far
/** What there is: [{ id, name, kind, pages, note, added, chars }], the newest first. */
export function listPapers(ctx) {
  let names = [];
  try { names = fs.readdirSync(dirOf(ctx)); } catch (e) {
    if (e.code === 'ENOENT') return [];                                    // nothing was ever added
    throw Object.assign(new Error(`The folder with your papers cannot be opened: ${dirOf(ctx)}. Close other programs that use it, then try again.`), { status: 500 });
  }
  const out = [];
  for (const name of names) {
    const id = name.match(PAPER)?.[1];
    if (!id) continue;
    const file = path.join(dirOf(ctx), name);
    try {
      const { mtimeMs, size } = fs.statSync(file);
      let known = heads.get(file);
      if (known?.at !== mtimeMs || known.size !== size) {
        const fd = fs.openSync(file, 'r'), part = Buffer.alloc(4096);
        let n; try { n = fs.readSync(fd, part, 0, part.length, 0); } finally { fs.closeSync(fd); }
        known = { at: mtimeMs, size, head: headOf(asText(part.subarray(0, n))) };
        heads.set(file, known);
      }
      const { name: called, title, kind, pages, note, added, chars } = known.head;
      out.push({ id, name: String(called), title, kind, pages, note, added, chars });
    } catch (e) {                                                          // ENOENT: deleted this moment
      if (e.code !== 'ENOENT') out.push({ id, name: 'A paper that cannot be opened now', kind: 'damaged', pages: 0, note: `The file cannot be opened: ${file}. Close other programs that use it, then open this page again.`, added: 0, chars: 0 });
    }
  }
  return out.sort((a, b) => b.added - a.added);
}
export function textOf(ctx, id) {
  const file = fileOf(ctx, id);
  let all;
  try { all = readText(file, 0); } catch (e) {
    if (e.code === 'ENOENT') throw Object.assign(new Error('That paper is not here any more.'), { status: 404 });
    throw Object.assign(new Error(`The file with this paper cannot be opened: ${file}. Close other programs that use it, then try again.`), { status: 500 });
  }
  return headOf(all).kind === 'damaged' ? all : all.slice(all.indexOf('\n') + 1);
}
// the papers taken apart for finding; a deleted one leaves memory with the next look
const apart = new Map();                   // file -> { at, paper }
async function openPapers(ctx, only = null) {
  const list = listPapers(ctx), files = new Set(list.map((p) => fileOf(ctx, p.id)));
  for (const f of [...apart.keys()]) if (!files.has(f)) { apart.delete(f); heads.delete(f); }
  const open = [];
  for (const p of list) {
    if (p.kind === 'damaged' || (only && !only.includes(p.id))) continue;
    const file = fileOf(ctx, p.id), at = heads.get(file)?.at;
    if (apart.get(file)?.at !== at) {
      await new Promise((r) => { setImmediate(r); });                      // many long papers take a moment: other requests get their turn in between
      try { apart.set(file, { at, paper: takeApart({ id: p.id, name: p.name, text: textOf(ctx, p.id) }, simple.of) }); } catch { continue; }
    }
    open.push(apart.get(file).paper);
  }
  return open;
}
/** Is it still here? It may have been deleted while the model was writing. */
const stillHere = (ctx, id) => fs.existsSync(fileOf(ctx, id));

// Chinese is looked up in Simplified characters whichever the paper or the question uses. The words
// that are shown stay the paper's own: only the look-up words are changed.
const simple = { convert: null, of: (t) => (simple.convert && /[\u3400-\u9fff]/.test(t) ? simple.convert(t) : t) };
let loadingSimple = null;
const loadSimple = () => (loadingSimple ??= import('opencc-js').then((o) => { simple.convert = o.Converter({ from: 'tw', to: 'cn' }); }).catch(() => {}));

/** Files that were being written when the computer stopped hold text and are on no list.
 *  age 0: all of them (a file's time can be a little ahead of the clock on Windows). */
function sweep(ctx, age = 60000) {
  let names = []; try { names = fs.readdirSync(dirOf(ctx)); } catch { return; }
  for (const n of names) if (/^[a-f0-9]{12}\.txt\.new$/.test(n)) try { const f = path.join(dirOf(ctx), n); if (!age || Date.now() - fs.statSync(f).mtimeMs >= age) fs.rmSync(f, { force: true }); } catch { /* in use */ }
}
/** The name as it was given, tidied, and with a number when another paper has it. */
function nameFor(name, list) {
  let called = String(name ?? '').normalize('NFC').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069\\/]+/g, ' ').replace(/\s+/g, ' ').trim();
  if ([...called].length > LONGEST_NAME) called = `${[...called].slice(0, LONGEST_NAME - 3).join('')}...`;
  called ||= 'Pasted text';
  const taken = new Set(list.map((p) => p.name.toLowerCase())), [, stemOf, end] = called.match(/^(.*?)(\.\w{1,8})?$/u);
  let unique = called;
  for (let i = 2; taken.has(unique.toLowerCase()); i++) unique = `${stemOf} (${i})${end ?? ''}`;
  return { called, unique };
}
function write(ctx, file, head, text) {
  try { writeText(file, `${JSON.stringify(head)}\n${text}`); }
  catch (e) { throw Object.assign(new Error(plainSaveError(e, dirOf(ctx))), { status: 500 }); }
}
function rename(ctx, id, name) {
  const text = textOf(ctx, id), list = listPapers(ctx), paper = list.find((p) => p.id === id);
  if (!paper || paper.kind === 'damaged') throw Object.assign(new Error('That paper is not here any more.'), { status: 404 });
  if (!String(name ?? '').trim()) throw Object.assign(new Error('Type a name first.'), { status: 400 });
  const { id: _, ...head } = paper, { unique } = nameFor(name, list.filter((p) => p.id !== id));
  write(ctx, fileOf(ctx, id), { ...head, name: unique }, text);
  heads.delete(fileOf(ctx, id)); apart.delete(fileOf(ctx, id));
  return { name: unique };
}
function keep(ctx, name, got) {
  sweep(ctx);
  const list = listPapers(ctx), fail = (text) => { throw Object.assign(new Error(text), { status: 400 }); };
  if (list.length >= MOST_PAPERS) fail(`There are ${MOST_PAPERS} papers here already. Delete one you no longer need first.`);
  if (list.reduce((n, p) => n + (p.chars || 0), 0) + got.text.length > MOST_IN_ALL) fail('There is no room for more papers: all together they are longer than about 3,000 pages. Delete one you no longer need first.');
  const same = list.find((p) => { try { return p.chars === got.text.length && textOf(ctx, p.id) === got.text; } catch { return false; } });   // one that cannot be opened stops no other
  if (same) return { paper: same, already: true };
  const { called, unique } = nameFor(name, list);
  const id = crypto.randomBytes(6).toString('hex'), head = { name: unique, title: titleOf(got.text), kind: got.kind, pages: got.pages, note: got.note, added: Date.now(), chars: got.text.length };
  write(ctx, fileOf(ctx, id), head, got.text);
  return { paper: { id, ...head }, renamed: unique !== called };
}
function remove(ctx, id) {
  const file = fileOf(ctx, id);
  try { fs.rmSync(file, { force: true }); }
  catch (e) { throw Object.assign(new Error('The paper could not be deleted. Close any program that has the file open, then try again.'), { status: 500, cause: e.code }); }
  apart.delete(file); heads.delete(file);
}

// ---- what was asked for ------------------------------------------------------------------
const MINE = "(?:my|our)\\s+(?:own\\s+)?(?:papers?|paper's|papers'|documents|files|texts|paperwork)";
const POLITE = /^(?:(?:hey|ok|okay|please|can you|could you|would you|will you|so|and|now|tell me|i want to know|i'd like to know)[\s,]+)*/i;
const FIND = '(?:look|search|check|go|browse)(?:\\s+(?:in|into|through|inside|up))?|find(?:\\s+(?:in|out from))|in|from|inside|according to|based on|going by|consult|read';
const ASKS = /^(?:what|when|who|whom|whose|where|which|how (?:long|much|many|often|far|late|early|soon|old|big)|is there|are there|does|do|did|is|are|was|were|has|have|can|may|must|find|look up|look for|search for|look|search|show(?: me)?|why)\b/i;
// "how do I end my lease according to my papers", but not "how do I add a picture in my documents"
const HOW_TO = /^how (?:do|does|can|should|to)\b.+\b(?:according to|based on|going by)\s+(?:my|our)\b/i;
// what is done to a document one is writing: "how do I put page numbers in my documents"
const WRITES = /\b(?:should|could|would|can|do|did|may|must)\s+(?:i|we)\s+(?:\w+\s+){0,2}?(?:write|put|add|include|use|cite|quote|change|store|save|keep|organi[sz]e|sort|format|insert|move|delete|open|print|scan|search|grade)\b/i;
// after "in my papers, ..." only these are: "can I keep a cat" is a question to a lease
const EDITS = /\b(?:should|could|would|can|do|did|may|must)\s+(?:i|we)\s+(?:\w+\s+){0,2}?(?:write|cite|quote|format|insert|organi[sz]e|sort|edit|print|scan|grade)\b/i;
const FILES = /\b(?:documents|files|texts|paper)$/i;   // these words can mean anything on a computer
const NOUN = '(?:contract|agreement|lease|policy|rules|manual|handbook|guide|letter|notes|minutes|report|instructions|terms|statement|plan|recipe|recipes|paper|document|file|pdf|script|list)';
const tidy = (s) => String(s ?? '').replace(/\s+/g, ' ').replace(/^[\s,.:;，。：；-]+|[\s,.!?;:，。！？；：]+$/gu, '').trim();
const lead = (s) => tidy(tidy(s).replace(/^(?:and\s+)?(?:for|to see|to find|find|look up|look for|tell me|see|check|about|on|regarding|and)\s+(?=\S)/i, ''));

/** What a sentence wants from the papers, or null for an ordinary question:
 *  { do: 'find', question, only?, maybe? } (only: the ids of the papers named; maybe: it could mean something
 *  else, so it counts only when something is found) | { do: 'list' } | { do: 'how' } */
export function papersRequest(text, papers = []) {
  const whole = tidy(text);
  if (!whole || whole.length > 600) return null;
  return isChinese(whole) ? zhRequest(whole, papers) : enRequest(whole, papers);
}

/** The papers whose name holds all these words ("rental agreement"), or null. */
export function named(words, papers) {
  const want = wordsOf(words.replace(/\b(?:the|my|our|paper|document|file|pdf|word|new|old)\b/gi, ' '));
  if (!want.length || want.join('').length < 3) return null;
  // one word of a longer name is enough only when it is a kind of paper: "my contract", not "my job"
  const kind = new RegExp(`\\b${NOUN}\\s*$`, 'i').test(words.trim());
  const by = (fits) => papers.filter((p) => [nameWords(p.name), nameWords(p.title ?? ''), nameWords(`${p.name.replace(/\.\w{1,8}$/, '')} ${p.title ?? ''}`)].some((has, i) => want.every((w) => fits(has, w)) && (want.length > 1 || kind || (i < 2 && has.size === 1)))).map((p) => p.id);
  let ids = by((has, w) => has.has(w));
  if (!ids.length) ids = by((has, w) => has.has(w) || (NAMED_TOO[w] ?? []).some((o) => has.has(o)));
  return ids.length ? ids : null;
}
/** The same for a name that was heard almost right: "my least" is "my lease". It can be a mistake, so the paper has to speak of the question. */
function nearlyNamed(words, papers) {
  const want = wordsOf(words);
  if (!want.some((w) => w.length >= 4)) return null;
  const ids = papers.filter((p) => { const has = [...nameWords(`${p.name.replace(/\.\w{1,8}$/, '')} ${p.title ?? ''}`)].flatMap((w) => [w, ...(NAMED_TOO[w] ?? [])]); return want.every((w) => has.includes(w) || (w.length >= 4 && has.some((o) => o[0] === w[0] && o.length >= 4 && near(o, w, 1)))); }).map((p) => p.id);
  return ids.length ? ids : null;
}
// "my lease" is the paper called "Rental agreement"
const NAMED_TOO = Object.fromEntries(['lease tenancy rental rent', 'contract agreement', 'manual instructions guide handbook'].flatMap((g) => { const all = wordsOf(g); return all.map((w) => [w, all]); }));
const nameWords = (name) => new Set(wordsOf(name.replace(/\.\w{1,8}$/, '').replace(/[_\-.]+/g, ' ').replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')));

function enRequest(whole, papers) {
  const s = whole.replace(POLITE, ''), of = (question, only, maybe) => { const q = lead(question); return q ? { do: 'find', question: q, ...(only ? { only } : {}), ...(maybe ? { maybe: true } : {}) } : null; };
  if (/^(?:what|which)\s+(?:papers|documents)\s+(?:do i have|have i (?:got|added)|are there|do you have|have you got|can you (?:see|read|search))(?:\s+(?:here|there|in there))?$/i.test(s)
    || /^(?:list|show|show me|what(?:'s| is| are) in)\s+(?:all\s+)?(?:of\s+)?my\s+(?:papers|documents)$/i.test(s)) return papers.length || /papers/i.test(s) ? { do: 'list' } : null;
  // "documents" and "files" can be anything on a computer: they count once papers were added
  const mine = papers.length ? MINE : "(?:my|our)\\s+(?:own\\s+)?(?:papers|papers'|paper's)";
  if (new RegExp(`^(?:search|check|ask|look in|look through|go through|in)\\s+${mine}$`, 'i').test(s)) return { do: 'how' };
  let m = s.match(new RegExp(`^(?:${FIND}|ask)\\s+${mine}(?:\\s*[,.:;]\\s*|\\s+)(.+)$`, 'i'));
  if (m && !EDITS.test(m[1])) return of(m[1]);
  m = s.match(new RegExp(`^(?:what|where|which)?\\s*(?:do|does)\\s+${mine}\\s+(?:say|says|tell|mention|state|have(?!\\s+to\\b)|cover|contain)(?:\\s+(?:me|us))?(.*)$`, 'i'));
  if (m) return of(m[1].replace(/^\s*(?:anything|something)\b/i, '').replace(/^\s*(?:about|on|regarding|for|to)\b/i, '')) ?? { do: 'how' };
  m = s.match(new RegExp(`^(.+?)[\\s,]+(?:in|from|according to|based on|going by|through|inside)\\s+(?:all\\s+(?:of\\s+)?)?${mine}$`, 'i'));
  if (m && (ASKS.test(m[1]) || HOW_TO.test(s)) && !WRITES.test(m[1])) return of(m[1].replace(/^(?:find|look up|look for|search for|look|search|show me|show)\s+(?:what\s+it\s+says\s+)?(?:about\s+|for\s+)?/i, '').replace(/^where (?:can|do|could) i find\s+/i, ''), null, FILES.test(s));
  if (!papers.length) return null;

  // a paper by its name: "what does my lease say about pets", "in my job contract, how many days off do I get"
  const NAME = "([\\p{L}\\d'’ _-]{2,50}?)";
  m = s.match(new RegExp(`^(?:what|where|which)?\\s*(?:do|does|did)\\s+(?:my|our|the)\\s+${NAME}\\s+(?:say|says|tell|mention|state|cover)(?:\\s+(?:me|us))?(?:\\s+(?:anything|something))?\\s+(?:about|on|regarding|for|to)?\\s*(.+)$`, 'iu'));
  let only = m && named(m[1], papers);
  if (only) return of(m[2], only, !/\b(?:my|our)\b/i.test(s));
  only = m && nearlyNamed(m[1], papers);
  if (only) return of(m[2], only, true);
  // "in the lease, how much is the deposit", "in the papers, when is the trip": only when something is found
  m = s.match(/^(?:in|according to|from|look in|check)\s+the\s+papers\s*[,.:;]?\s+(.+)$/i);
  if (m && ASKS.test(m[1])) return of(m[1], null, true);
  m = s.match(new RegExp(`^(?:${FIND})\\s+(?:my|our)\\s+${NAME}\\s*[,.:;]\\s*(.+)$`, 'iu')) ?? s.match(new RegExp(`^(?:${FIND})\\s+(?:my|our)\\s+${NAME}\\s+((?:for|what|when|who|where|which|how|is|are|do|does|can|may|must|if|whether)\\b.+)$`, 'iu'))
    ?? s.match(new RegExp(`^(?:${FIND})\\s+the\\s+(${NAME.slice(1, -1)}\\s?\\b${NOUN})(?:\\s*[,.:;]\\s*|\\s+)(.+)$`, 'iu'));
  only = m && !EDITS.test(m[2]) && named(m[1], papers);
  if (only) return of(m[2], only, /^(?:check|go|read|browse)\b/i.test(s));
  m = s.match(new RegExp(`^(.+?)\\s+(?:in|according to|from)\\s+(?:my|our)\\s+${NAME}$`, 'iu'));
  only = m && (ASKS.test(m[1]) || HOW_TO.test(s)) && !WRITES.test(m[1]) && named(m[2], papers);
  if (only) return of(m[1], only, true);
  m = s.match(new RegExp(`^(?:in|according to|from|look in|check)\\s+(?:my|our|the)\\s+${NAME}\\s*[,.:;]\\s*(.+)$`, 'iu'));
  only = m && ASKS.test(m[2]) && !EDITS.test(m[2]) && (named(m[1], papers) ?? (/\b(?:my|our)\b/i.test(s.slice(0, m[0].length - m[2].length)) ? nearlyNamed(m[1], papers) : null));
  return only ? of(m[2], only, true) : null;
}
// "And what about cats?" goes on about the papers shown a moment ago, when they speak of it
const GOES_ON = /^(?:and|what about|how about|and what about|and how about)\b[\s,]*(?=\S)/i, GOES_ON_ZH = /^(?:那么?|还有|還有)[，,\s]*|(?=.{2,30}呢$)/u;
const SHOWN_MS = 3 * 60 * 1000;
let shown = null;                          // { until, only }: which papers were just on the display; no words are kept
function goesOn(text) {
  const s = tidy(text);
  if (!shown || Date.now() > shown.until || s.length > 120) return null;
  const rest = isChinese(s) ? (GOES_ON_ZH.test(s) ? tidy(s.replace(GOES_ON_ZH, '').replace(/呢$/u, '')) : '') : GOES_ON.test(s) ? tidy(s.replace(GOES_ON, '').replace(/^(?:what|how) about\s+/i, '')) : '';
  return rest ? { do: 'find', question: rest, only: shown.only, maybe: true } : null;
}

const ZH_POLITE = /^(?:请|請|麻烦|麻煩|帮我|幫我|给我|給我|帮忙|幫忙|你能|能不能|可以|可不可以|我想知道|告诉我|告訴我)+\s*/u;
// what is done with files, not what they say: 我的文件里怎么插入图片
const ZH_EDITS = /怎(?:么|麼|样|樣)?.{0,3}(?:插入|添加|加页|加頁|删除|刪除|删掉|刪掉|打开|打開|排版|整理|设置|設置|转换|轉換|转成|轉成|压缩|壓縮|打印|列印)|病毒/u;
function zhRequest(whole, papers) {
  const s = whole.replace(ZH_POLITE, ''), MY = '(?:我|我们|我們)的?', THINGS = '(?:文件|资料|資料|文档|文檔|档案|檔案|文书|文書)', IN = '(?:里面|裡面|里边|裡邊|里|裡|中|上(?![传傳载載])|内|內)';
  if (ZH_EDITS.test(s)) return null;
  const of = (q, only) => { const t = tidy(q.replace(/^(?:有没有|有沒有|是否|有)?(?:说|說|写|寫|提到|讲|講)(?:了|到|过|過)?(?=\S)/u, '').replace(/^(?:查|找|搜|看)(?:一下|一查|查|找|索)?/u, '')); return t ? { do: 'find', question: t, ...(only ? { only } : {}) } : null; };
  if (new RegExp(`^${MY}有(?:哪些|什么|什麼)${THINGS}$`, 'u').test(s) || new RegExp(`^(?:列出|显示|顯示|看看)${MY}(?:所有)?(?:的)?${THINGS}$`, 'u').test(s) || new RegExp(`^${MY}${THINGS}${IN}(?:都)?有(?:什么|什麼|哪些)$`, 'u').test(s)) return papers.length ? { do: 'list' } : null;
  let m = s.match(new RegExp(`^(?:在|从|從|根据|根據|按照|按|查查?|看看?|翻翻?|搜索?|查一下|看一下)?${MY}${THINGS}${IN}(?:面)?[，,：:、\\s]*(.+)$`, 'u'))
    ?? s.match(new RegExp(`^(?:根据|根據|按照|查查?|查一下|搜索?|翻翻?)${MY}${THINGS}[，,：:、\\s]*(.+)$`, 'u'))
    ?? s.match(new RegExp(`^在${THINGS}${IN}(?:查|找|搜)(.+)$`, 'u'));
  if (m) return papers.length || !/^(?:放|存|删|刪|加|写入|打开|打開)/u.test(m[1]) ? of(m[1]) : null;
  m = s.match(new RegExp(`^(.+?)[，,\\s]*(?:在)?${MY}${THINGS}${IN}(?:怎么说|怎麼說|有写吗|有寫嗎|是怎么写的|是怎麼寫的)$`, 'u'));
  if (m) return of(m[1]);
  // a paper by its name: 我的租房合同里押金是多少
  m = s.match(new RegExp(`^(?:在|根据|根據|按照|按|查一下|看看)?(?:${MY}|这份|這份)([^，,：:\\s]{2,20}?)(?:${IN})(?:面)?[，,：:、\\s]*(.+)$`, 'u'));
  if (!m) return null;
  const want = simple.of(m[1]), ids = papers.filter((p) => simple.of(p.name).includes(want)).map((p) => p.id);
  return ids.length ? of(m[2], ids) : null;
}

// ---- the model's part: other words to look for, and one plain line ---------------------------
/** Does the model run on this very computer? Only then does it get to read from a paper. */
export function modelIsHere(cfg) {
  if (cfg.provider.cloud) return false;
  try { return /^(?:localhost|127(?:\.\d+){3}|\[::1\])$/.test(new URL(cfg.llmUrl).hostname); } catch { return false; }
}
const writing = new Set();                 // the plain lines being written: a question goes first, and they are written after it
const questionFirst = () => { for (const w of writing) w.abort(); };
/** What the model writes until it is enough; '' when it cannot. It ends at once when the signal says so, also while it waits for its turn. */
async function modelSays(ctx, { signal, enough, ...ask }) {
  let last = '', full = false;
  const stopped = new Promise((r) => { if (signal.aborted) r(''); else signal.addEventListener('abort', () => r(''), { once: true }); });
  const said = ctx.write({ ...ask, unless: signal, enough: (t) => { last = t; full = enough(t); return full; } }).then((t) => (t.trim().length < last.trim().length && full ? ctx.script(last) : t)).catch(() => '');
  return Promise.race([said, stopped]);
}
const PATIENCE_MS = 15000;                 // how long "nothing found" may wait for the model's other words

const WORD_RULES = 'You turn a question into words to search a document with. Reply with 6 single words that the document could use, with commas between them. Never answer the question.\n'
  + 'Example. Question: Can I keep a parrot? Words: pets, animals, birds, allowed, permission, keep\n'
  + 'Example. Question: When will I get my money? Words: payment, salary, paid, date, transfer, due';
async function otherWords(ctx, question, papers, signal) {
  const zhPapers = papers.some((p) => p.all.slice(0, 200).filter((s) => isChinese(s.text)).length > 5);
  const want = `Question: ${question}\n${zhPapers || isChinese(question) ? `Give the words in ${zhPapers ? 'Chinese' : 'English'}.\n` : ''}Words:`;
  const said = await modelSays(ctx, { system: WORD_RULES, want, most: 60, signal, enough: (t) => /\n/.test(t.trim()) || t.split(/[,，、;]/).length > 8 });
  return said.replace(/^[^\n]*:/, '').split(/[,，、;；\n]|\d+\./).map((w) => w.trim()).filter((w) => w && w.length <= 30 && w.split(' ').length <= 3).slice(0, 8);
}

const LINE_RULES = 'You read a piece of a document and a question about it. Answer the question in one short, plain sentence of at most 20 words, using only what the piece says. '
  + 'Keep numbers, dates and names exactly as they are written. If the piece does not answer the question, reply only: NOT THERE';
/** The model's line, tidied; '' when it is not to be used: it says a number that is not in the paper, or nothing at all. */
export function readLine(reply, { question, text }) {
  const line = tidyLine(reply);
  if (!line) return '';
  if (/\bNOT THERE\b/.test(reply) || NO_ANSWER.test(line) || NO_ANSWER_ZH.test(line)) return null;
  return numbersAgree(line, `${text}\n${question}`) ? line : '';
}
const PIECE = '(?:piece|documents?|text|passage|papers?|it|this|contract|agreement|section|excerpt|manual|letter)';
const NO_ANSWER = new RegExp(`^not there\\b|\\bnot there[.!"”]*$|\\b${PIECE}\\b[^.]*\\b(?:does not|doesn['’]t|do not|don['’]t)\\s+(?:\\w+\\s+)?(?:mention|say|state|answer|contain|specify|provide|include|address|give|cover|talk|discuss|indicate|have)\\b|\\bno (?:information|mention|details?|answer)\\b|\\bnot (?:mentioned|stated|specified|answered|clear|addressed|covered)\\b|\\b(?:as|am|i['’]m) an ai\\b|\\bi (?:cannot|can['’]t|do not|don['’]t)\\b|\\bunable to (?:answer|find|determine|say)\\b`, 'i');
const NO_ANSWER_ZH = /(?:没有|沒有|未|并未|並未)(?:提到|提及|说明|說明|回答|提供|给出|給出|涉及|包含|写明|寫明|相关|相關)|不在(?:文中|文件)|(?:无法|無法|不能)(?:回答|确定|確定|判断|判斷)|作为.{0,3}(?:AI|人工智能)/iu;
/** Enough for one line: a first sentence that says something is complete. */
const oneSaid = (t) => { const s = sentences(t); return s.length < 2 ? t : s[0].length < 12 ? s.slice(0, 2).join(' ') : s[0]; };
const lineDone = (t) => { const s = sentences(t.trim()); return s.length > (s[0]?.length < 12 ? 2 : 1); };
const tidyLine = (reply) => {
  const first = String(reply ?? '').replace(/\*\*/g, '').split('\n').map((l) => l.trim()).filter(Boolean)[0] ?? '';
  const line = oneSaid(first.replace(/^(?:answer|回答|答案)\s*[:：]\s*/i, '').replace(/^["“”']+/, '')).replace(/^["“”']+|["“”']+$/g, '').trim();
  return [...line].length > 200 ? '' : line;
};

/** One place in the owner's papers in plain words, for the glasses and for My things. */
async function plainLine(ctx, { body }) {
  const question = String(body?.question ?? '').slice(0, 600), at = Number(body?.at);
  if (!question || !Number.isInteger(at) || !modelIsHere(ctx.cfg)) return { plain: '' };
  await loadSimple();
  const paper = (await openPapers(ctx, [String(body.id)]))[0];
  if (!paper?.all[at]) return { plain: '' };
  // a question asked meanwhile goes first; the line is then written after it, once
  let line = '';
  for (let turn = 0; turn < 2; turn++) {
    const stop = new AbortController(); writing.add(stop);
    line = await lineOf(ctx, question, paper, at, AbortSignal.any([stop.signal, ...(ctx.cancel ? [ctx.cancel] : [])])).finally(() => writing.delete(stop));
    if (!stop.signal.aborted || ctx.cancel?.aborted) break;
    await new Promise((r) => { setTimeout(r, 300); });
  }
  if (!stillHere(ctx, paper.id)) return { plain: '' };
  if (line === null) return { plain: '', unsure: true };
  // a line that only repeats the sentence on the display is no help
  const flat = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  const own = new Set(wordsOf(keyOf(paper, at))), words = wordsOf(line), nearlyAll = words.length > 6 && words.filter((w) => own.has(w)).length >= Math.max(words.length * 0.9, own.size * 0.8);   // the same sentence, "neighbours" spelled "neighbors"
  if (!line || nearlyAll || flat(keyOf(paper, at)).includes(flat(line))) return { plain: '' };
  return { plain: line, ...markOf(ctx, question) };
}
const markOf = (ctx, question) => (ctx.cfg.workIq ? { mark: isChinese(question) ? '（未使用 Work IQ）' : '(not from Work IQ)' } : {});
/** The model's sentence about one place; '' when there is none to use, null when the place does not answer the question. */
async function lineOf(ctx, question, paper, at, signal) {
  if (signal.aborted || !stillHere(ctx, paper.id)) return '';
  const { text } = around(paper, at), key = keyOf(paper, at);
  // "novice period", as it was heard, is the paper's "notice period": the model gets the paper's word
  const there = new Set(text.toLowerCase().match(/\p{L}{5,}/gu) ?? []);
  question = question.replace(/\p{L}{5,}/gu, (w) => { const low = w.toLowerCase(); return there.has(low) || paper.where.has(wordsOf(low)[0]) ? w : [...there].find((o) => o[0] === low[0] && o.length === low.length && near(low, o, 1)) ?? w; });
  const said = await modelSays(ctx, { system: LINE_RULES, most: 90, signal, enough: lineDone, want: `From "${paper.name}":\n"""\n${text}\n"""\n\nQuestion: ${question}${languageNote(question, ctx.cfg.chinese)}` });
  const line = readLine(said, { question, text });
  if (!line) return line;
  if (/^(?:yes|no|是的?|不是|可以|不可以|不能|能|对|不对)[.。!！]?$/iu.test(line)) return '';           // a bare yes or no cannot be checked against the sentence
  // the sentence says no date and the line does: it is the date of something that stands beside it
  return !answersKind(question, key) && answersKind(question, line) ? null : line;
}

// ---- answering ---------------------------------------------------------------------------
const placeOf = (p, zh) => `${p.name}${p.page ? (zh ? `，第 ${p.page} 页` : `, page ${p.page}`) : ''}`;
const HOW = {
  en: { none: 'There are no papers yet. On the computer, open My things in CanUEven and add a file or paste text.', how: 'Ask about your papers like this: "In my papers, how long is the notice period?"', nothing: (n) => `Nothing about that in ${n === 1 ? 'your paper' : `your ${n} papers`}. It may have been heard wrong: say it again, or use a word that stands in the paper.`, nothingIn: (name) => `Nothing about that in ${name}. It may have been heard wrong: say it again, or use a word that stands in the paper.` },
  zh: { none: '还没有文件。请在电脑上打开 CanUEven 的“我的内容”，添加文件或粘贴文字。', how: '可以这样问：“在我的文件里，通知期是多久？”', nothing: (n) => `你的 ${n} 份文件里没有提到这个。也可能是听错了：请再说一遍，或换一个文件里有的词。`, nothingIn: (name) => `《${name}》里没有提到这个。也可能是听错了：请再说一遍，或换一个文件里有的词。` },
};

/** Look for a question: { places, loose }. loose: found only with other words the model suggested. */
async function look(ctx, question, only) {
  await loadSimple();
  const papers = await openPapers(ctx, only);
  let places = find(papers, question, { simple: simple.of }), loose = false;
  if (!places.length && papers.length && modelIsHere(ctx.cfg)) {
    const signal = AbortSignal.any([AbortSignal.timeout(PATIENCE_MS), ...(ctx.cancel ? [ctx.cancel] : [])]);
    const other = await otherWords(ctx, question, papers, signal);
    // found by the model's words and not by the question's: shown only when the model, reading the place, finds an answer in it
    for (const p of other.length ? find(papers, question, { simple: simple.of, other }).slice(0, 2) : []) {
      const line = await lineOf(ctx, question, papers.find((x) => x.id === p.id), p.at, signal);
      if (line) { places.push({ ...p, line, ...markOf(ctx, question) }); loose = true; }
    }
  }
  places = places.filter((p) => stillHere(ctx, p.id));
  return { papers, loose: loose && places.length > 0, places: places.map(({ id, at, name, page, key, text, line, mark }) => ({ id, at, name, page, key, text, ...(line ? { line, mark } : {}) })) };
}

/** For walk.mjs: Chinese in Simplified characters, once ready() has loaded what that takes; and the places in one paper, found without a model. */
export const inSimplified = Object.assign((t) => simple.of(t), { ready: () => loadSimple() });
export async function placesIn(ctx, question, id) {
  await loadSimple();
  return find(await openPapers(ctx, [id]), question, { simple: simple.of }).map(({ at, name, page, key, text }) => ({ id, at, name, page, key, text }));
}

/** What a sentence wants from the papers, also one that asks for it step by step; null when it is not for them. */
/** For the assistant: the sentences of the papers that are about this, two at most, each with where it stands. */
export async function findInPapers(ctx, about) {
  await loadSimple();
  return find(await openPapers(ctx), about, { simple: simple.of }).slice(0, 2).map((p) => `"${p.key}" (${placeOf(p, ctx.zh)})`);
}
export async function papersWant(text, ctx) {
  if (/[\u3400-\u9fff]/.test(text)) await loadSimple();
  // switched off for the assistant: not even the names are read, so only "my papers" in as many words is taken
  if (ownOff(ctx, 'own:papers')) { const said = papersRequest(withoutStepwise(text) || text, []); return (said && !said.maybe) || /\bmy (?:papers|documents)\b|我的(?:文件|文档|文檔)/iu.test(text) ? { ...said, off: true } : null; }
  let list = []; try { list = listPapers(ctx); } catch { /* the folder cannot be opened: said when the question is for the papers (run) */ }
  const want = papersRequest(withoutStepwise(text) || text, list);
  // "how much space is in my documents" is a question for the model, unless the papers speak of it
  return want && (!want.maybe || find(await openPapers(ctx, want.only), want.question, { simple: simple.of }).length > 0) ? want : null;
}

/** Chinese in Simplified characters, for comparing: a function (text) -> text. */
export async function toSimple() { await loadSimple(); return simple.of; }
/** The sentences of all papers that hold a word, word for word and without a model (features/brief.mjs): [{ id, name, page, text }], at most
 *  `most`, those of the newest paper first. word: one word (or a Chinese name); holds(text) has the last say. */
export async function sentencesWith(ctx, word, holds, most = 3) {
  await loadSimple();
  const [key] = wordsOf(simple.of(word)), out = [];
  if (!key) return out;
  for (const p of await openPapers(ctx)) {
    const at = new Set([...p.where].flatMap(([w, list]) => (w === key || (w[0] === key[0] && w.length > 3 && near(w, key, 1)) ? list : [])));
    for (const n of [...at].sort((a, b) => a - b)) {
      const text = p.all[n].heading ? keyOf(p, n) : p.all[n].text;
      if (holds(simple.of(p.all[n].text))) out.push({ id: p.id, name: p.name, page: p.all[n].page, text });
      if (out.length >= most) return out;
    }
  }
  return out;
}

export default {
  name: 'papers',
  group: 'mine',
  says: [
    { en: 'In my papers, when is the rent due?', zh: '在我的文件里，通知期是多久？', about: { en: 'Shows the sentence from the papers you added on My things.', zh: '显示你在“我的内容”里添加的文件中的原句。' } },
    { en: 'What papers do I have?', zh: '我有哪些文件？', command: true, about: { en: 'Lists the papers you added.', zh: '列出你添加的文件。' } },
  ],
  // by the names alone: this is asked at every status check of a screen, and no paper is looked into for it
  ready(ctx) { try { return fs.readdirSync(dirOf(ctx)).some((n) => PAPER.test(n)); } catch { return false; } },
  async match(text, ctx) {
    questionFirst();
    if (ownOff(ctx, 'own:papers')) { shown = null; return papersWant(text, ctx); }
    const want = await papersWant(text, ctx) ?? goesOn(text);
    const ours = want && (!want.maybe || find(await openPapers(ctx, want.only), want.question, { simple: simple.of }).length > 0);
    if (!ours) shown = null;
    return ours ? want : null;
  },
  async run(want, ctx) {
    const off = ownOff(ctx, 'own:papers');
    if (off) return offSaid(ctx, off);
    const list = listPapers(ctx), t = ctx.zh ? HOW.zh : HOW.en;
    if (!list.length) return { reply: t.none };
    if (want.do === 'how') return { reply: t.how };
    if (want.do === 'list') {
      const names = list.slice(0, 40).map((p) => `- ${p.name}`).join('\n'), more = list.length - 40;
      return { reply: `${ctx.zh ? `你有 ${list.length} 份文件：` : `You have ${list.length} ${list.length === 1 ? 'paper' : 'papers'}:`}\n${names}${more > 0 ? `\n${ctx.zh ? `还有 ${more} 份` : `and ${more} more`}` : ''}` };
    }
    const { places, loose } = await look(ctx, want.question, want.only);
    shown = { until: Date.now() + SHOWN_MS, only: want.only };
    const unread = places.length ? 0 : listPapers(ctx).filter((p) => p.kind === 'damaged').length;
    if (unread && !want.only) return { reply: `${t.nothing(list.length)}\n${ctx.zh ? `有 ${unread} 份文件无法读取：请看电脑上的“我的内容”。` : `${unread === 1 ? '1 paper' : `${unread} papers`} could not be read: look under My things on the computer.`}` };
    if (!places.length) return { reply: want.only?.length === 1 ? t.nothingIn(list.find((p) => p.id === want.only[0])?.name ?? '') : t.nothing(want.only?.length ?? list.length) };
    // A passage never goes into the conversation: the next question could take it to a cloud service or a Work IQ look-up.
    const [first, ...others] = places, quote = (p) => (ctx.zh ? `“${p.key}”\n（${placeOf(p, true)}）` : `“${p.key}”\n(${placeOf(p, false)})`);
    const also = others.map((p) => `${ctx.zh ? '另见：' : 'Also: '}${quote(p)}`);
    return { reply: [loose ? (ctx.zh ? '最接近的内容：' : 'The closest I found:') : '', quote(first), ...also].filter(Boolean).join('\n\n'), tool: { kind: 'papers', question: want.question, places, loose, plain: modelIsHere(ctx.cfg) } };
  },
  quiet: true,                             // what is asked about a paper stays out of the log, also with LOG_TEXT=1
  held(ctx) {
    let n; try { n = listPapers(ctx).length; } catch { return { en: 'Papers you added. Their folder cannot be opened: see My things.', zh: '你添加的文件。文件夹无法打开，请看“我的内容”。' }; }
    return n ? { en: `${n} ${n === 1 ? 'paper' : 'papers'} you added. See and delete them on My things.`, zh: `你添加的 ${n} 份文件。可在“我的内容”里查看和删除。`, few: { en: `${n} ${n === 1 ? 'paper' : 'papers'}`, zh: `${n} 份文件`, at: 'My things' } } : null;
  },
  passed() { shown = null; },
  forget() { shown = null; },
  phone: { 'POST papers-plain': (ctx, it) => (ownOff(ctx, 'own:papers') ? { plain: '' } : plainLine(ctx, it)) },
  pc: {
    'GET papers': (ctx) => ({ papers: listPapers(ctx), plain: modelIsHere(ctx.cfg), most: MOST_FILE }),
    'GET papers-text': (ctx, { query }) => ({ text: textOf(ctx, query.get('id')) }),
    'POST papers-add': Object.assign(async (ctx, { query, body }) => {
      if (!Buffer.isBuffer(body) || !body.length) throw Object.assign(new Error('That file is empty.'), { status: 400 });
      const name = query.get('name') || 'Paper';
      return keep(ctx, name, await readApart(name, body));
    }, { most: MOST_FILE }),
    'POST papers-paste': Object.assign(async (ctx, { body }) => keep(ctx, body?.name, await readApart('', String(body?.text ?? ''), { pasted: true })), { most: 8 * 1024 * 1024 }),
    'POST papers-rename': (ctx, { body }) => rename(ctx, body?.id, body?.name),
    'POST papers-delete': (ctx, { body }) => { remove(ctx, body?.id); return {}; },
    /** ids: what the screen showed when the yes was given. A paper added since then stays; left: how many that is. */
    'POST papers-clear': (ctx, { body } = {}) => { const seen = Array.isArray(body?.ids) ? new Set(body.ids) : null; for (const p of listPapers(ctx)) if (!seen || seen.has(p.id)) remove(ctx, p.id); sweep(ctx, 0); return seen ? { left: listPapers(ctx).length } : {}; },
    'POST papers-ask': async (ctx, { body }) => {
      const question = String(body?.question ?? '').trim().slice(0, 600);
      if (!question) throw Object.assign(new Error('Type a question first.'), { status: 400 });
      questionFirst();
      const want = papersRequest(question, listPapers(ctx));              // "in my papers, ..." is fine here too
      const { places, loose } = await look(ctx, want?.question ?? question, want?.only);
      return { question: want?.question ?? question, places, loose };
    },
    'POST papers-plain': plainLine,
  },
};
