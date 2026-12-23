// Where the steps of written instructions begin. Rules only: no model, no service, nothing on the internet. Every
// character of what comes out was cut from the paper; nothing is written, shortened or put in another order.
//
// What comes out: title, then before, then the steps, then after. Together they are the part that was asked for,
// line by line. Two things differ from a plain cut: the header, footer and page number that a paper repeats on a
// later page are left out, and a warning that stands between two steps is shown with both (`repeats`).
// Where it cannot be told surely what the steps are, `sure` is false and the caller shows the passage instead.

// ---- lines ----------------------------------------------------------------------------------
const PAGE_NO = /^(?:(?:page|seite|p\.)\s*\d{1,4}(?:\s*(?:of|\/)\s*\d{1,4})?|[-–—]\s*\d{1,4}\s*[-–—]|第\s*\d{1,4}\s*[页頁](?:\s*[,，]?\s*共\s*\d{1,4}\s*[页頁])?)$/iu;
const EDGE = 3;                            // lines at the top and at the foot of a page that may be its furniture

/** The lines of text.slice(from, to): [{ s, indent, blank, from, to }]. blank: empty lines above it. */
function linesOf(text, from, to) {
  const pages = [[]];
  let at = from, blank = 0;
  for (const piece of text.slice(from, to).split(/(\n|\f)/)) {
    if (piece === '\n') { at += 1; continue; }
    if (piece === '\f') { at += 1; pages.push([]); continue; }
    const s = piece.trim();
    if (s) { const lead = piece.length - piece.trimStart().length; pages.at(-1).push({ s, indent: lead, blank, from: at + lead, to: at + lead + s.length }); blank = 0; } else blank++;
    at += piece.length;
  }
  if (pages.length === 1) return pages[0];
  // A header or footer says the same at the same height on a page: so many lines from its top, or from its foot. A line
  // that tells the reader something to do is never taken for one: an instruction said twice stays twice
  const seen = new Set(), out = [];
  for (const page of pages) {
    const places = page.map((line, i) => [...(i < EDGE ? [`top ${i} ${line.s}`] : []), ...(i >= page.length - EDGE ? [`foot ${page.length - i} ${line.s}`] : [])]);
    for (const [i, line] of page.entries()) {
      if (places[i].length && (PAGE_NO.test(line.s) || (places[i].some((x) => seen.has(x)) && !markOf(line.s) && !doing(line.s) && !isWarning(line.s)))) continue;
      out.push(line);
    }
    for (const x of places.flat()) seen.add(x);
  }
  return out;
}

// ---- marks ------------------------------------------------------------------------------------
const HAN_DIGITS = '一二三四五六七八九';
function hanNumber(s) {
  if (/^\d+$/.test(s)) return Number(s);
  const t = s.replace(/兩|两/g, '二'), ten = t.indexOf('十');
  if (ten < 0) return HAN_DIGITS.indexOf(t) + 1;
  return (ten ? HAN_DIGITS.indexOf(t[0]) + 1 : 1) * 10 + HAN_DIGITS.indexOf(t[ten + 1] ?? '') + 1;
}
const NUM = '[0-9一二三四五六七八九十两兩]{1,3}';
/** A number at the head of a line that is an amount: "10. minutes", "2. 分钟". */
const AMOUNT = /^(?:(?:minutes?|mins?|seconds?|secs?|hours?|days?|weeks?|months?|years?|bar|degrees|percent|ml|mm|cm|kg|g|litres?|liters?)\b|分钟|分鐘|秒|小时|小時|天|个月|個月|年|巴|度|℃|%|°)/iu;
const STYLES = [
  ['step', /^(?:step|stage)\s+(\d{1,3})\s*(?:[.:)\-–—]\s*|\s+)/iu],
  ['di', new RegExp(`^第\\s*(${NUM})\\s*步\\s*(?:[:：.、,，]\\s*)?`, 'u')],
  ['dot', /^(\d{1,3})\.(?!\d)\s*/u],
  ['paren', /^(\d{1,3})\)\s*/u],
  ['wrapped', new RegExp(`^[（(]\\s*(${NUM})\\s*[）)]\\s*`, 'u')],
  ['han', /^([一二三四五六七八九十两兩]{1,3})\s*[、.．]\s*/u],
  ['comma', /^(\d{1,3})\s*、\s*/u],
  ['table', /^(\d{1,3})(?:\t| {2,})\s*(?=\S)/u],
];
const BOX = /^(?:[☐☑☒]|\[[ xX]?\])/u;
const BULLET = /^(?:[•☐☑☒●▪◦■□✓✔‣]\s*|\[[ xX]?\]\s*|[*–—-]\s+)/u;
/** { style, n, mark, rest } | null */
function markOf(s) {
  for (const [style, re] of STYLES) {
    const m = s.match(re);
    if (!m) continue;
    const rest = s.slice(m[0].length);
    if (!rest || AMOUNT.test(rest)) return null;
    return { style, n: hanNumber(m[1]), mark: m[0].trim(), rest };
  }
  const b = s.match(BULLET);
  return b && s.length > b[0].length ? { style: 'bullet', n: 0, mark: b[0].trim(), rest: s.slice(b[0].length) } : null;
}

// ---- does it say what to do? --------------------------------------------------------------------
const VERBS = new Set(('add adjust arm ask attach bag bake boil book bring brush call carry change charge check choose clean clear click close collect connect cook cool copy count cover cut defrost dial dip disconnect disarm do dock drain draw drive drop dry empty enter fasten feed fetch fill find finish fit fix flush fold follow gather get give go grab grease hand hang have heat hold insert inspect keep label lay leave let lift light load lock log look loosen lower make mark measure mix mop move note open order pack park pay peel place plug point polish pour prepare press print pull pump punch push put raise read record refill release remove repeat replace reset restart return ring rinse roll rub run sanitise sanitize save say scan scrub seal secure see select send serve set shake shut sign slide slot soak sort sprinkle stack stand staple start stay stick stir stop store strip sweep swipe switch take tape tap tell test tick tidy tie tighten tip top turn type unlock unplug unscrew untie update use vacuum wait warm wash water wear weigh wind wipe wrap write '
  + 'beat bring buy chop email grate grind knead order peel phone shape slice spread strain tamp walk whisk').split(' ').filter(Boolean));
const LEAD = /^(?:(?:first(?:ly)?|second(?:ly)?|third(?:ly)?|then|next|now|finally|lastly|also|and|after that|afterwards|when (?:done|finished|ready)|at the end|please|always|never|do not|don't|carefully|slowly|gently|briefly|once more|again)\b[\s,:]*)+/iu;
const ZH_LEAD = /^(?:(?:首先|然后|然後|接着|接著|之后|之後|随后|隨後|最后|最後|先|再|请|請|记得|記得|务必|務必|小心地?|慢慢地?|轻轻地?|輕輕地?|马上|馬上|立即)[\s，,]*)+/u;
const ZH_VERB = /^(?:[锁鎖清关關开開打放把将將检檢查倒插按取拉冲沖擦加写寫记記停挂掛搬扫掃贴貼装裝让讓用拿洗切煮炒收调調输輸看喊盖蓋拔涂塗等换換填启啟设設给給叫呼保拧擰推去做数數点點戴穿泡晾扣拖整带帶交扔拍称稱量剪拌蒸烤抹摆擺送领領签簽扶抬压壓接连連断斷退进進]|确认|確認|核对|核對|长按|長按|在|从|從|对|對|小火|大火|中火)/u;
const ZH_DOING = /[把请請]|马上|馬上|切勿|不要|务必|務必/u;
/** Does this line tell the reader to do something? */
function doing(s) {
  const bare = s.replace(BULLET, '').replace(/^(?:\d+(?:\.\d+)*[.)、]?|[（(][^）)]{1,3}[）)])\s*/u, '').replace(/^[^\p{L}\p{N}]+/u, '');
  if (/\p{Script=Han}/u.test(bare.slice(0, 6))) return ZH_VERB.test(bare.replace(ZH_LEAD, '')) || ZH_LEAD.test(bare) || ZH_DOING.test(bare);
  if (/^(?:never|do not|don't|make sure)\b/iu.test(bare)) return true;
  const word = bare.replace(LEAD, '').match(/^[A-Za-z]+/)?.[0].toLowerCase();
  return Boolean(word) && VERBS.has(word) && !/^\w+\s+(?:is|are|was|were|has been|costs?)\b/iu.test(bare.replace(LEAD, ''));
}
/** A part that begins with "then" or 然后: does something get done in it? The word alone does not say so: "然后见了朋友" tells what happened. */
const doneNext = (s) => (/\p{Script=Han}/u.test(s.slice(0, 8)) ? ZH_VERB.test(s.replace(ZH_LEAD, '')) || ZH_DOING.test(s) : doing(s));
const share = (groups) => (groups.length ? groups.filter((g) => g.some(doing)).length / groups.length : 0);

const WARNING = /^(?:[⚠❗‼!]|(?:warning|caution|careful|danger|attention|important|beware|note|never|do not|don't|always|make sure|警告|注意|小心|危险|危險|当心|當心|重要|切勿|禁止|严禁|嚴禁|务必|務必|千万|千萬|不要))/iu;
const ALSO_WARNING = /\b(?:never|do not|don't|warning|caution|careful|danger|wear gloves)\b|切勿|严禁|嚴禁|警告|危险|危險|不要/iu;
const isWarning = (s) => WARNING.test(s) || ALSO_WARNING.test(s);

// ---- the parts of a paper ------------------------------------------------------------------------
const ENDS = /[.!?。！？；;，,、：:]$/u;
/** A short line with nothing at its end. */
const headLike = (s) => s.length <= 60 && !ENDS.test(s) && !markOf(s) && !/ {3}/.test(s) && !/[:：]\s*\S/u.test(s) && !/^https?:/i.test(s);
function isHead(lines, i) {
  const line = lines[i], next = lines[i + 1];
  if (!next || !headLike(line.s) || (i && !line.blank)) return false;
  if (next.blank) return true;
  return Boolean(markOf(next.s)) || ENDS.test(next.s) || (!doing(line.s) && next.s.length > line.s.length);
}
/** A line that says what kind of thing follows: "You need:", "做法：". */
const introduces = (s) => /[:：]$/u.test(s) && s.length <= 60 && !isWarning(s);

/** The whole paper, then one part for each heading: [{ head, from, to, open }]. */
export function sectionsOf(text) {
  const out = [{ head: '', from: 0, to: text.length, open: false }], lines = linesOf(text, 0, text.length);
  const heads = [];
  for (let i = 0; i < lines.length; i++) if (isHead(lines, i)) heads.push(lines[i]);
  heads.forEach((h, i) => out.push({ head: h.s, from: h.from, to: heads[i + 1]?.from ?? text.length, open: false }));
  return out;
}

// ---- cutting ---------------------------------------------------------------------------------------
const join = (lines) => lines.map((l) => l.s).join('\n');
const none = (title, before) => ({ how: '', sure: false, title, before, steps: [], after: '' });

/** Lines that go on after the last step and are no part of it. */
function tailOf(lines) {
  for (let i = 1; i < lines.length; i++) if (lines[i].blank || (WARNING.test(lines[i].s) && ENDS.test(lines[i - 1].s))) return i;
  return lines.length;
}
/** Steps beginning at these lines. A line that stands apart between two steps is shown with the one before; a
 *  warning there belongs to the nearer one, and when both are as near, to both. */
function fromHeads(body, heads, stripped) {
  const steps = [];
  let ahead = [], again = '';                       // lines that stand before the next step
  for (const [k, head] of heads.entries()) {
    const end = heads[k + 1] ?? body.length, mine = body.slice(head, end), last = k === heads.length - 1;
    let cut = mine.length, loose = [];
    if (last) cut = tailOf(mine);
    else {
      for (let i = 1; i < mine.length; i++) if (mine[i].blank && isWarning(mine[i].s)) { cut = i; loose = mine.slice(i); break; }
    }
    const first = mine[0], m = stripped ? markOf(first.s) : null, n = k + 1;
    const strip = m && (m.style === 'bullet' || m.n === n);
    const own = [strip ? m.rest : first.s, ...mine.slice(1, cut).map((l) => l.s)];
    let near = [], next = [];
    if (loose.length) {
      const above = loose[0].blank, below = body[end]?.blank ?? 0;
      if (above > below) { next = loose; loose = []; } else if (above === below) near = loose;
    }
    steps.push({ text: [...ahead.map((l) => l.s), ...(again ? [again] : []), ...own, ...loose.map((l) => l.s)].join('\n'), n, mark: strip ? m.mark : '', repeats: again });
    ahead = next; again = near.length ? join(near) : '';
  }
  return { steps, after: join(body.slice(heads.at(-1)).slice(tailOf(body.slice(heads.at(-1))))) };
}

/** The numbered lines that count on from one another, one list for each time they begin anew. */
function chains(lines) {
  const by = new Map();
  lines.forEach((l, i) => {
    const m = markOf(l.s);
    if (!m || m.style === 'bullet' || !m.n) return;
    const lists = by.get(m.style) ?? by.set(m.style, []).get(m.style), list = lists.at(-1), last = list?.at(-1);
    if (last && m.n > last.n && m.n <= last.n + 3) list.push({ i, n: m.n });
    else if (!last || m.n === 1) lists.push([{ i, n: m.n }]);
  });
  return [...by.values()].map((lists) => ({ lists: lists.filter((l) => l.length > 1) })).filter((s) => s.lists.length).sort((a, b) => a.lists[0][0].i - b.lists[0][0].i);
}
function numbered(body, title) {
  const [found] = chains(body);
  if (!found) return null;
  const { lists } = found, heads = lists[0].map((x) => x.i);
  const groups = heads.map((h, k) => body.slice(h, heads[k + 1] ?? h + tailOf(body.slice(h))).map((l, j) => (j ? l.s : markOf(l.s).rest)));
  const sure = lists.length === 1 && share(groups) >= 0.5;
  const cut = fromHeads(body, heads, true);
  const headings = groups.every((g) => g.length > 1 && !ENDS.test(g[0]) && !/^\d+\.\d/.test(g[1]) && !markOf(g[1]));
  return { how: headings ? 'headings' : 'numbered', sure, title, before: join(body.slice(0, heads[0])), ...cut };
}

function bulleted(body, title) {
  const bullets = body.map((l, i) => (markOf(l.s)?.style === 'bullet' ? i : -1)).filter((i) => i >= 0);
  if (bullets.length < 2) return null;
  const top = Math.min(...bullets.map((i) => body[i].indent)), lists = [[]];
  let from = 0;
  for (const i of bullets.filter((b) => body[b].indent === top)) {
    if (body.slice(from, i).some((l) => introduces(l.s) && !markOf(l.s)) && lists.at(-1).length) lists.push([]);
    lists.at(-1).push(i); from = i + 1;
  }
  const rest = (i) => markOf(body[i].s).rest;
  const rated = lists.filter((l) => l.length > 1).map((heads) => ({ heads, share: share(heads.map((i) => [rest(i)])) }));
  if (!rated.length) return null;
  // boxes to tick are a checklist, whatever stands beside them
  const good = rated.filter((r) => r.share >= 0.6 || r.heads.every((i) => BOX.test(body[i].s))), { heads } = good[0] ?? rated[0];
  // what comes after the list and begins another one is not part of its last step
  const next = lists.find((l) => l[0] > heads.at(-1))?.[0];
  let end = next ?? body.length;
  while (next !== undefined && end > heads.at(-1) + 1 && introduces(body[end - 1].s)) end--;
  const cut = fromHeads(body.slice(0, end), heads, true);
  return { how: 'bullets', sure: good.length === 1, title, before: join(body.slice(0, heads[0])), steps: cut.steps, after: [cut.after, join(body.slice(end))].filter(Boolean).join('\n') };
}

const SHORT_LINE = 100;
function plainLines(body, title) {
  if (body.length < 3 || body.some((l) => l.s.length > SHORT_LINE || markOf(l.s))) return null;
  const heads = [];
  body.forEach((l, i) => { if (doing(l.s) && !WARNING.test(l.s)) heads.push(i); });
  if (heads.length < 3 || heads.length < body.length * 0.6) return null;
  if (body.filter((l) => /[.。]$/u.test(l.s)).length > body.length / 2 && heads.length < body.length * 0.8) return null;
  return { how: 'lines', sure: true, title, before: join(body.slice(0, heads[0])), ...fromHeads(body, heads, false) };
}

// in the middle of a sentence only where it can begin something: not "the first light", not "by then"
const THEN = /(?:(?<=^|[.!?;,]\s|\n)(?:first(?:ly)?|then|next|after that|afterwards|finally|lastly|and then)\b|(?<=\s)(?=first\b)(?<!\b(?:the|a|an|at|your|our|my|his|her|their|its|very|on|in|for)\s+)first\b(?![-\s]+(?:aid|floor|thing|time|one)\b)|(?<=\s)(?=then\b)(?<!\b(?:by|until|since|from|just|even|if|not|now|than)\s+)then\b|(?<=^|[。！？；，,\n]|时候|時候)(?:首先|先|然后|然後|接着|接著|之后|之後|随后|隨後|最后|最後))/giu;
function thens(text, body, title) {
  const from = body[0]?.from ?? 0, to = body.at(-1)?.to ?? 0, at = [];
  for (const l of body) for (const m of l.s.matchAll(THEN)) at.push(l.from + m.index);
  if (at.length < 3) return null;
  const clean = (s) => s.split(/[\n\f]/).map((x) => x.trim()).filter(Boolean).join('\n');
  const pieces = at.map((a, i) => clean(text.slice(a, at[i + 1] ?? to))).filter(Boolean), sure = pieces.filter(doneNext).length >= pieces.length * 0.75;
  // "Open the back, then ...": what is to be done before the first "then" is a step too
  let before = clean(text.slice(from, at[0]));
  if (before && doneNext(before) && !/(?:时候|時候|时|時)[，,：:]?$/u.test(before)) { pieces.unshift(before); before = ''; }     // "关店的时候，" only says when
  return { how: 'then', sure, title, before, steps: pieces.map((t, i) => ({ text: t, n: i + 1, mark: '', repeats: '' })), after: '' };
}

/** A first line that names the list: "开店步骤", "Opening checklist". */
const LIST_NAME = /(?:步骤|步驟|清单|清單|流程|检查表|檢查表|\b(?:checklist|procedure|instructions|routine|steps))$/iu;
/** The steps of this part of a paper: { how, sure, title, before, steps: [{ text, n, mark, repeats }], after }. */
export function cutSteps(text, { from = 0, to = text.length } = {}) {
  const lines = linesOf(text, from, to);
  const named = lines.length > 1 && headLike(lines[0].s) && (LIST_NAME.test(lines[0].s) || lines[1].blank || Boolean(markOf(lines[1].s)) || ENDS.test(lines[1].s) || isHead(lines, 0));
  const title = named ? lines[0].s : '', body = named ? lines.slice(1) : lines;
  if (!body.length) return none(title, '');
  const found = [numbered(body, title), bulleted(body, title), plainLines(body, title), thens(text, body, title)].filter(Boolean);
  // a numbered list is what the writer counted: it is not traded for another way of cutting
  const best = found[0]?.how === 'numbered' || found[0]?.how === 'headings' ? found[0] : found.find((f) => f.sure) ?? found[0];
  if (!best || best.steps.length < 2) return none(title, join(body));
  return best;
}

// ---- where a model says the steps begin -------------------------------------------------------------
const LONG = 160;
/** The part as the pieces a step can begin at, long lines taken apart by sentence: [{ from, to }]. */
export function unitsOf(text, { from = 0, to = text.length } = {}) {
  const out = [];
  for (const l of linesOf(text, from, to)) {
    if (l.s.length <= LONG) { out.push({ from: l.from, to: l.to }); continue; }
    let at = 0;
    for (const m of l.s.matchAll(/[.!?]+["'”’)]*(?=\s+[\p{Lu}\p{N}])|[。！？；]+[”’」』）]*/gu)) {
      const end = m.index + m[0].length;
      out.push({ from: l.from + at, to: l.from + end });
      at = end + (l.s.slice(end).length - l.s.slice(end).trimStart().length);
    }
    if (at < l.s.length) out.push({ from: l.from + at, to: l.to });
  }
  return out;
}
/** The shape of cutSteps, cut at these units. null when the numbers are not ones that rise and exist. */
export function cutAt(text, range, starts) {
  const units = unitsOf(text, range);
  if (!Array.isArray(starts) || starts.length < 2 || !starts.every((n, i) => Number.isInteger(n) && n >= 0 && n < units.length && (!i || n > starts[i - 1]))) return null;
  const piece = (a, b) => units.slice(a, b).map((u) => text.slice(u.from, u.to)).join('\n');
  const title = starts[0] > 0 && headLike(piece(0, 1)) ? piece(0, 1) : '';
  return { how: 'model', sure: true, title, before: piece(title ? 1 : 0, starts[0]), steps: starts.map((s, i) => ({ text: piece(s, starts[i + 1] ?? units.length), n: i + 1, mark: '', repeats: '' })), after: '' };
}
