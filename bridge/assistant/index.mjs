// One assistant for apps, our own tools and connected services: a person asks once, in their own words.
// The contract for the rest of CanUEven is api.md in this folder.
//
// plan() settles from the person's words alone what will be looked at and changed. run() does exactly that. Nothing
// that is found can add a step, and no model chooses anything after it has seen content.
import crypto from 'node:crypto';
import { ways } from './split.mjs';
import { plain, fits } from './phrases.mjs';
import { mayUse, near } from './allowed.mjs';
import { byRule, bySaid, deeds as ownDeeds, HOLD_ON } from './own.mjs';
import { byApp, usable, isNamed, namedApps, eitherWay, deeds as appDeeds } from './apps.mjs';
import { byService, everywhere, deeds as serviceDeeds } from './services.mjs';
import { ownThings } from './things.mjs';
import { likely, choose } from './pick.mjs';
import { carryOut, within, LOOK_MS } from './run.mjs';
import { words } from './say.mjs';
import { glassApps } from '../features/glassapps.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import { flat } from '../features/connect-service.mjs';
import { todoRequest } from '../features/connect.mjs';
import { toolRequest } from '../features/basics.mjs';
import { listType } from '../glasses/list.js';
import { readKept } from '../features/kept.mjs';
import { listPapers } from '../features/papers.mjs';

const UNDO_MS = 10 * 60000, AGAIN_MS = 2 * 60000;
const EVERYWHERE = { en: ['what do (I|we) have (about|on) {text}', 'what have (I|we) got (about|on) {text}', 'what do (I|we) know about {text}', '(find|search|look for) {text} everywhere', '(find|look up) everything (about|on) {text}', '(look|search) everywhere for {text}', 'where did I (write|note|put) [something] about {text}'],
  zh: ['我[这里|这儿|手上][都]有(什么|哪些)(关于|有关){text}的(东西|内容|信息|资料|记录|事|事情)', '(关于|有关){text}我[这里|这儿|手上][都]有(什么|哪些)(东西|内容|信息|资料|记录|事|事情|安排)', '(到处|全部|在所有地方)(找|查|搜索)[一下]{text}', '(找|查)[一下](所有|全部)(关于|有关){text}的(东西|内容|信息|资料)'] };
const THEM = /\b(?:her|him|them|it|that|this one)\b|[她他它]们?/iu;
const PERSON = /^(?:her|him|them|[他她]们?)$/i;
const THEY = /\b(?:her|him|them)\b|[他她]们?/iu;
// asked for, not ordered: a question keeps its ordinary answer also when the model could not be used to choose
const ASKED = /[?？]\s*$|[吗嗎呢][。.]?\s*$|什么|什麼|怎么|怎麼|多少|哪|几[个點点分]|幾|^(?:what|who|when|where|why|how|which)\b/iu;
const VERBS = 'order|buy|pay|send|email|message|delete|book|cancel', VERBS_ZH = '订|訂|买|買|付|发送|發送|发邮件|發郵件|发短信|發短信|删|刪|预订|預訂|取消';
const MORE = new RegExp(`(?:[,;] *|[ ](?:and|then|also|plus) +)(?:(?:and|then|also|please) +)*(${VERBS})\\b[^,.;]*|(?:然后|然後|并且|並且|并|並|再|，|,)\\s*(${VERBS_ZH})[^，,。；]*`, 'giu');
const JOINT = /^(?:[,;，]\s*|\s*(?:and|then|also|plus|然后|然後|并且|並且|并|並|再)\s*)+/iu;
// an order of its own that nobody here took: said as not done, beside the parts that are sure
const CANNOT = new RegExp(`^(?:(?:please|also) )*(?:(?:${VERBS}|add|put|text|call(?! it\\b)|phone|ring|post|share|unlock|lock|remove|clear|reply|forward|schedule|reschedule|move|turn|switch|tell(?! me\\b)|stop|pause|resume|open|show(?! me\\b)|tick|cross|check off|take|mark|rename|snooze|remind|set|start|stick|throw|chuck|pop|give me) |(?:${VERBS_ZH}|[给給].{1,12}(?:发|發|打)|把.{1,12}[放加倒发發送扔删刪划劃移清拿关關]|打电话|打電話|清空|划掉|劃掉|移|挪|停|关掉|關掉|打开|打開|提醒|叫我|告诉|告訴|回复|回覆|转发|轉發|(?:加|添)(?!.*(?:分|秒|小时|小時|时间|時間|钟|鐘))))`, 'iu');
// a timer with no length: asked for, not passed over
const NO_LENGTH = /^(?:(?:please|also) )*(?:(?:set|start|put on|give me) (?:a |an |the )?)(?:([\p{L}-]+) )?timer(?: (?:for|on) (?:the |my )?([\p{L} -]{2,30}))?$|^(?:给|給)?(.{0,8}?)(?:计时|計時|设个?计时器|定个?计时器)$/iu;
const TAKES_REST = /\b(?:promised?|remind|remember|note|write|jot|say|tell)\b|\b(?:minutes?|mins?|hours?|seconds?)\s+to\s+\p{L}|叫我|喊我|提醒|记|記|写|寫|告诉|告訴|答应|答應|承诺|承諾/iu;      // what follows these belongs to their words
const done = new Map();                    // id -> { undos, until, undone }
let last = null;                           // the order before, until the page says that its result was seen: { text, until, result, seen }

/** The app on the display. The page says so; it counts only when that app really is open here. */
const at = (ctx) => { const id = ctx.about?.kind === 'app' ? String(ctx.about.app ?? '') : ''; return id && glassApps(ctx).runner.openNow().some((o) => o.app === id) ? id : ''; };
/** Which apps the person named, from their own sentence and nothing else. */
const namedBy = (text, ctx, may) => namedApps([text, ...ways(text).flat()], usable(ctx, may));
/** Every way to do one part, the surest first. before: what the part before it was about. */
async function waysOf(part, ctx, may, before = {}, how = {}) {
  // "... and what did I promise her": a question about the person named just before is asked by name
  if (before.about && ASKED.test(part) && THEY.test(part)) part = part.replace(THEY, before.about);
  const c = { ...ctx, text: part }, opts = { may, named: how.named, words: how.words, onDisplay: at(ctx) };
  const named = before.app ? await byApp(part, c, { ...opts, app: before.app }) : [];
  const own = named.length ? null : await byRule(part, c, may, { ...how, it: before.about });
  if (own?.opens) return [own];
  const app = named.length ? named : await byApp(part, c, opts), service = (todoRequest(part) ? !app.some((a) => a.named) : !app.length) ? await byService(part, c, may) : null;
  // "... and when do I see her next": the calendar is not searched for "her" when a person was named just before
  if (before.about && PERSON.test(service?.about ?? '')) return waysOf(part.replace(THEM, before.about), ctx, may, { app: before.app }, how);
  // "add milk to my to-do list" is for the connected one; an app that listens for the whole sentence comes before a guess of ours
  const all = [...app.filter((a) => a.named), ...(service ? [service] : []), ...(own ? [own] : []), ...app.filter((a) => !a.named)];
  if (all.length) return all;
  if (before.about && THEM.test(part)) return waysOf(part.replace(THEM, before.about), ctx, may, { app: before.app }, how);
  return before.app && FOR_IT.test(plain(part)) ? [cannotYet(before.app, plain(part), ctx)] : [];
}
/** "Open Water and add one", and Water has no line for it: it opens, and says how it can learn it. */
const FOR_IT = /^(?:add|log|count|note|mark|set|put|start|reset|take|write)\b|^(?:加|记|記|开始|開始|标|標|放|写|寫)/iu;
const cannotYet = (app, part, ctx) => ({ of: { id: `app:${app.id}`, kind: 'app', name: app.name, zh: app.zh?.name ?? '' }, go: async () => ({ reply: words(ctx).cannotYet(part, (ctx.zh && app.zh?.name) || app.name) }) });
const aboutOf = (way) => way?.about ?? '';
/** The parts of a sentence, each with the ways to do it; null when one of them is no order. */
async function together(parts, ctx, may, named, how = {}) {
  const steps = []; let before = {};
  for (const part of parts) {
    const got = await waysOf(part, ctx, may, before, { ...how, named });
    if (!got.length) return null;
    steps.push({ part: plain(part), ways: got });
    const opened = got[0].opens && got[0].of.id.startsWith('app:') ? usable(ctx, may).find((a) => `app:${a.id}` === got[0].of.id) : null;
    before = { app: opened ?? null, about: aboutOf(got[0]) || before.about };
  }
  // an app decides itself whether a sentence is for it (its habit, its person): asked now, without any effect
  for (const s of steps) if (s.ways.every((w) => w.app)) { const tried = await tryApps(s, ctx, may); if (!tried) return null; }
  return steps;
}
async function tryApps(step, ctx, may) {
  const mine = [];
  let slow = null;
  for (let i = 0; i < step.ways.length; i += 2) mine.push(...(await Promise.all(step.ways.slice(i, i + 2).map(async (w) => ({ w, r: await w.go().catch((e) => { if (e.code === 'slow') slow ??= { w, e }; return null; }) })))).filter((x) => x.r));
  // no app took it, or not in time: a timer, a list or a reminder in it goes ahead ("put the kettle on a five minute timer")
  const own = mine.length ? null : await bySaid(step.part, ctx, may);
  if (own) { step.ways = [own]; return true; }
  // one that ran out of time is still a step: it is said, and the words do not go on as a question
  if (!mine.length && slow) { step.ways = [{ of: slow.w.of, go: async () => { throw slow.e; } }]; return true; }
  if (!mine.length) return false;
  const [{ w, r }] = mine, several = mine.filter((x) => !x.r.sealed);
  // two apps would take a change, and neither was named: the person says which
  if (!w.named && several.length > 1 && several.some((x) => x.r.commit)) { step.ways = [{ of: w.of, go: async () => ({ which: several.map((x) => x.w.of) }) }]; return true; }
  const { go } = w; let kept = r;
  step.ways = [{ ...w, go: () => { const k = kept; kept = null; return k ? Promise.resolve(k) : go(); } }];
  return true;
}

/** "Five minutes for the eggs and ten for the pasta": the timers know that sentence as a whole, so it stays theirs. */
async function itself(text, steps, ctx, may) {
  if (!steps.every((s) => s.ways[0].of.id === 'own:timers')) return false;
  const whole = await byRule(text, { ...ctx, text }, may), got = whole && await whole.go().catch(() => null);
  return (got?.tool?.timers?.length ?? 0) >= steps.length;
}
// "Add rice and set a timer" with a list on the display: "add rice" is for that list, as it is when it is said alone. Only
// plain things: "add five minutes", "add it" and "add a reminder" are no lines. Beside anything but a timer or a reminder, the list takes the whole itself.
const LINE = /^((?:(?:please|also) )*add )(?!(?:it|that|this|them|these|those|another|one|more|some more)$)(?!.*\b(?:to|on|onto|in|into|timers?|alarms?|reminders?|notes?|events?|appointments?|meetings?|tasks?|apps?|more|(?:minute|min|hour|second|sec)s?)\b)([\p{L}][\p{L}\d' -]{1,40})$/iu;
const TIMED = /\b(?:timer|countdown|remind me)\b/i;
const onTheList = (parts, ctx) => (ctx.about?.kind !== 'list' || !parts.some((p) => TIMED.test(p)) ? parts : parts.map((p) => (LINE.test(plain(p)) ? `${plain(p)} to the list` : p)));
/** An order of several parts, each of them surely understood; null otherwise. Asked before the features for one order. */
export async function planEarly(text, ctx) {
  // an end further off than it could be: the computer's clock was set back, and the order is not "just done"
  if (last && last.text === text && !last.seen && last.until > Date.now() && last.until - Date.now() <= AGAIN_MS) return { again: last.result };
  const all = ways(text).map((parts) => onTheList(parts, ctx));
  if (!all.length) return null;
  const may = mayUse(ctx.folder), named = namedBy(text, ctx, may);
  for (const parts of all) { const steps = await together(parts, ctx, may, named); if (steps) return await itself(text, steps, ctx, may) ? null : { text, steps }; }
  for (const parts of all) { const some = await partly(parts, ctx, may, named); if (some) return { text, ...some }; }
  return null;
}
// "To-do list: call the dentist, pay rent, buy stamps": what begins like an order is a line of that list. "Send it to Bob" is none
const startsTodo = (part) => { const t = toolRequest(part); return t?.do === 'start' && listType(t.title) === 'todo'; };
const WITH_IT = /^\S+ (?:it|this|that|them|(?:the|my|this) list)\b|它|清单|清單/iu;
/** "A timer for five minutes and send an email to Bob": the timer is done, and the other part is said as not done. */
async function partly(parts, ctx, may, named) {
  const sure = [], left = [], lines = [], say = words(ctx);
  let takes = false;                                  // the part before is a note or a reminder: what follows may be its words
  for (const part of parts) {
    if (await together([part], ctx, may, named)) { sure.push(part); takes = TAKES_REST.test(part); continue; }
    const either = await eitherWay(part, ctx, may);    // "10 minutes for the pasta": a timer or Home By, said and not done
    if (either) { lines.push(either); continue; }
    const p = plain(part), bare = NO_LENGTH.exec(p);
    if (takes || /[?？]\s*$/.test(part)) return null;
    if (/^[把将將给給][^放加发發送扔删刪改清记記写寫说說打开開关關停]{1,10}$/u.test(p)) return null;   // "把邮件再加五分钟" is one order: "把邮件" is no order of its own
    // switched off is not "not understood": the whole order then says which switch (features/assistant.mjs)
    if (await byRule(part, { ...ctx, text: part }, () => true)) return null;
    if (bare && !/\d|minute|hour|second|分|秒|小时/i.test(p)) lines.push(say.howLong((bare[2] ?? bare[1] ?? bare[3] ?? '').trim()));
    // with Work IQ on, a look at the calendar is a question for it, and not a part that is "not done"
    else if (CANNOT.test(p.replace(/^(?:昨天|前天)/u, '')) || (!ctx.cfg?.workIq && /(?:calendar|日历|日曆)/i.test(p))) { if (/^(?:(?:please|also) )*remind\b|^(?:昨天|前天)?提醒/i.test(p)) lines.push(say.when); left.push(p); }
    else return null;
  }
  if (!sure.length || !(left.length || lines.length)) return null;
  if (sure.length === 1 && !lines.length && startsTodo(sure[0]) && !left.some((p) => WITH_IT.test(p))) return null;     // the list takes the whole itself
  const steps = await together(sure, ctx, may, named);
  // "add milk to my list and add eggs": the eggs belong on the list too, so the whole sentence is not for here
  const onList = steps?.some((s) => s.ways[0].of.id === 'own:lists');
  if (onList && left.some((p) => /^(?:(?:please|also) )*(?:add|put) (?!.*\b(?:timer|alarm)\b)|^(?:再|也)?(?:把|加|添)/i.test(p))) return null;
  if (onList && ctx.about?.kind === 'list' && left.some((p) => /^(?:remove|take|tick|cross|delete|clear|check)\b|^(?:把|删|刪|划|劃)/i.test(p))) return null;
  return steps && { steps, left: left.join(', '), lines };
}
/** Looks through everything for the same words, a few places at a time: a step for each place that has something. */
async function lookEverywhere(about, ctx, may) {
  const looked = new Set(), all = [...await ownThings(about, ctx, may), ...await everywhere(about, ctx, may)], out = [];
  for (const w of all) if (w.prepare) { try { await w.prepare(); } catch (e) { if (ctx.cancel?.aborted) throw e; w.failed = e; } }
  const look = async (w) => {
    try { if (w.failed) throw w.failed; const r = await within(LOOK_MS, w.go(), ctx.cancel); if (r || await wasRead(w.of, ctx)) looked.add(w); if (r) out.push({ found: true, part: about, ways: [{ ...w, prepare: undefined, go: async () => r }] }); }
    catch (e) { if (ctx.cancel?.aborted) throw e; out.push({ part: about, ways: [{ ...w, prepare: undefined, go: async () => { throw e; } }] }); }
  };
  for (let i = 0; i < all.length; i += 4) await Promise.all(all.slice(i, i + 4).map(look));
  return Object.assign(out.sort((a, b) => order(all, a) - order(all, b)), { looked: all.filter((w) => looked.has(w)).map((w) => w.of) });
}
/** A place that answered with nothing: was there anything it read? A service without a search, or notes that are
 *  switched off, were not looked in and are not named. */
async function wasRead(of, ctx) {
  if (of.id === 'own:notes') { const kept = readKept(ctx.folder); return kept.on && !(kept.encryptedOnly && !ctx.encrypted); }
  if (of.id === 'own:papers') return listPapers(ctx).some((p) => p.kind !== 'damaged');
  const [kind, id] = [of.id.slice(0, of.id.indexOf(':')), of.id.slice(of.id.indexOf(':') + 1)];
  if (kind === 'app') { const { store, runner } = glassApps(ctx); return Boolean(store.keptSize(id)) && !await runner.hidden(id, ctx.encrypted); }
  const c = connectorsFor(ctx.folder);
  if (id === 'calendar' || [...c.find('calendar'), ...c.find('todos')].some((x) => x.id === id)) return true;
  // the same tool that services.mjs looks with: it reads, and needs only the words
  return (await c.tools(id, { signal: ctx.cancel })).some((t) => t.on && t.reads && !t.via && /search|find|query/i.test(t.name) && flat(t.args).some((a) => a.type === 'string' && /^(?:q|query|search|text|keywords?|searchtext|search_query)$/i.test(a.name)));
}
/** Where it was looked, as the last line of the answer. */
const lookedIn = (places, ctx) => {
  const names = [...new Set(places.map((of) => (ctx.zh && of.zh) || of.name))];
  return { part: '', ways: [{ of: { id: 'own:looked', kind: 'own', name: '' }, go: async () => ({ trouble: ctx.zh ? `查过：${names.join('、')}` : `Looked in: ${names.join(', ')}` }) }] };
};
/** Nothing of one's own has it: the ordinary answer of the model. It is given the question and the talk so far, nothing that was looked in. */
const ordinary = (text, ctx) => ({ part: '', ways: [{ of: { id: 'own:answer', kind: 'own', name: '' }, async go() {
  let said = '';
  try { said = String(await ctx.write({ system: ctx.cfg.system, history: ctx.talk(), want: text, show: true })).trim(); } catch (e) { if (ctx.cancel?.aborted) throw e; }
  if (!said) return { trouble: words(ctx).silent };
  ctx.keepInTalk(text, said);
  return { reply: said, whole: true };
} }] });
const order = (all, s) => all.findIndex((w) => w.of.id === s.ways[0].of.id);
/** "What do I have about the Berlin trip?": looked for everywhere. Asked before the notes, which would answer it alone.
 *  null when no service or app was looked in and nothing but notes has it (kept.mjs shows those as they are). Else the
 *  answer says where it was looked, also when nothing was found. */
export async function planWide(text, ctx) {
  const wide = await asksEverywhere(text, ctx);
  if (!wide) return null;
  const about = wide.values.text, steps = await lookEverywhere(about, ctx, mayUse(ctx.folder)), all = /everywhere|everything|到处|到處|所有|全部/iu.test(text);
  const theirs = async () => (await byRule(text, { ...ctx, text }, mayUse(ctx.folder)))?.of.id === 'own:notes';      // the notes know this sentence
  const { looked } = steps, away = looked.some((of) => of.kind !== 'own');     // a service was asked, or an app's things were read
  const last = looked.length ? [lookedIn(looked, ctx)] : [];
  const plan = (more) => ({ text, steps: Object.assign([...steps, ...more, ...last], { wording: true }) });
  if (steps.some((s) => s.found && (all || s.ways[0].of.id !== 'own:notes')) || (steps.some((s) => s.found) && (away || !await theirs()))) return plan([]);
  if (all) return steps.length || last.length ? { text, steps: [...steps, ...last], nothing: about } : { text, nothing: about };
  // words went to a service: that is said, with the ordinary answer. A sentence that names an app is asked about first
  return away && !ctx.namesApp?.() ? { text, steps: [...steps, ordinary(text, ctx), ...last] } : null;
}
/** Is this a question that is looked for everywhere? { values: { text } } or null. Never while Work IQ is on: "what do
 *  we know about X" is then a question about work, and looking through what is kept here would not ask Work IQ. */
export async function asksEverywhere(text, ctx) {
  return ctx.cfg?.workIq ? null : saidEverywhere(text, ctx);
}
function saidEverywhere(text, ctx) {
  const lang = ctx.zh ? 'zh' : 'en';
  return fits(text, EVERYWHERE[lang], lang, ctx.script);
}
/** What no feature for one order wanted: a new way to say it, and at last the model's choice. */
export async function planLate(text, ctx) {
  const atWork = Boolean(ctx.cfg?.workIq);
  if (atWork && await saidEverywhere(text, ctx)) return null;             // for Work IQ: see asksEverywhere
  const may = mayUse(ctx.folder);
  const named = namedBy(text, ctx, may), one = await together([text], ctx, may, named, { whole: true });
  if (one) return { text, steps: one };
  if (HOLD_ON.test(plain(text))) return null;                             // nothing for the model to choose
  if (ctx.namesApp?.()) return null;                                      // nor a menu for it before the tap (assistant/sight.mjs)
  const menu = await likely(text, [...ownDeeds().filter((d) => may(d.of.id)), ...appDeeds(ctx, may, named), ...serviceDeeds(ctx, may)]);
  if (!menu.length) return null;
  ctx.asks?.();                                                            // for measuring: the model is asked now
  let picked;
  // No usable choice: an ordinary answer could claim that it was done, so it is said that nothing was. A question stays one,
  // and while Work IQ is on so does all that is no plain order: it may be about work, and its answer is marked.
  const nothingDone = (failed) => (ASKED.test(text) || (atWork && !CANNOT.test(plain(text))) ? null : { text, ...failed });
  try { picked = await choose(text, menu, ctx); } catch (e) { if (ctx.cancel?.aborted) throw e; return nothingDone({ silent: true }); }
  if (picked.lost) return nothingDone({ unclear: true });
  const steps = [];
  for (const p of picked) {
    const c = { ...ctx, text: p.sentence }, how = { may, named, words: false, onDisplay: at(ctx) };
    let got = p.deed.app ? await byApp(p.sentence, c, { ...how, app: p.deed.app }) : await waysOf(p.sentence, ctx, may, {}, how);
    // the model's choice is no naming: when another app would take this change too, the person says which
    if (p.deed.app && got.length && !got[0].named && !p.deed.looks) got = [...got, ...(await byApp(p.sentence, c, how)).filter((w) => w.app.id !== p.deed.app.id)];
    const step = { part: p.sentence, ways: got };
    if (!got.length || (got.every((w) => w.app) && !await tryApps(step, ctx, may))) return nothingDone({ unclear: true });
    steps.push(step);
  }
  return steps.length ? { text, steps, left: leftOut(text, steps) } : null;
}
/** "Add milk to my list and order a pizza", and only the milk was picked: what spends, sends or deletes and is in no
 *  step is said, so that nobody takes it for done. */
function leftOut(text, steps) {
  const done = steps.map((s) => s.part).join(' ').toLowerCase();
  return [...plain(text).matchAll(MORE)].filter((m) => !done.includes((m[1] ?? m[2]).toLowerCase())).map((m) => m[0].replace(JOINT, '').trim())[0] ?? '';
}

/** Does a plan: { reply, tool?, lines, next }. */
export async function run(plan, ctx) {
  const say = words(ctx);
  if (plan.again) return { ...plan.again, reply: `${say.already}\n${plan.again.reply}` };
  if (plan.silent) return { reply: say.silent, lines: [], next: [] };
  if (plan.unclear) return { reply: say.unclear, lines: [], next: [] };
  if (plan.nothing && !plan.steps) return { reply: say.everywhere(plan.nothing), lines: [], next: [] };
  Object.assign(plan.steps, { question: plan.text });
  const got = await carryOut(plan.steps, ctx), id = crypto.randomBytes(8).toString('hex');
  // a reminder that had no time is one failure, one row: the question, and under it what was not done
  const when = plan.left && plan.lines?.includes(say.when) ? say.when : '';
  for (const text of plan.lines ?? []) if (text !== when) got.lines.push({ from: '', text, no: true });
  if (plan.left) got.lines.push({ from: '', text: [when, say.left(plan.left)].filter(Boolean).join('\n'), no: true });
  if (plan.nothing) got.lines.push({ from: '', text: say.everywhere(plan.nothing) });                  // under the places that could not be looked in
  if (got.looked) got.lines.push({ from: '', text: got.looked });
  const own = got.also.length > 0;                                         // timers and lines the page itself takes back
  if (got.undos.length || own) { for (const [k, v] of done) if (v.until < Date.now()) done.delete(k); done.set(id, { own, undos: got.undos, until: Date.now() + UNDO_MS, undone: null }); }
  const lines = await Promise.all(got.lines.map(async (l) => ({ from: l.from, text: await ctx.script(l.text), ...(l.no ? { no: true } : {}), ...(l.done ? { done: true } : {}) })));
  const reply = lines.map((l) => (l.from ? `${l.from}: ${l.text}` : l.text)).join('\n');
  const only = !lines.length && !got.also.length && got.next.length + Boolean(got.open) === 1 ? got.next[0] ?? got.open : null;
  const result = { reply: reply || (got.next.length || !got.open ? say.tap : got.opened || got.open.app?.name || ''), lines, next: got.next, tool: only ?? { kind: 'did', id, lines, also: got.also, next: got.next, open: got.open, undo: got.undos.length > 0 || got.also.length > 0 } };
  if (got.undos.length && ctx.tools) last = { text: plan.text, until: Date.now() + AGAIN_MS, result, seen: false };
  return result;
}
/** The page has shown the result of this order: the same words are a new order from now on. */
export function seen(id) { if (last?.result.tool?.id === id) last.seen = true; }
/** Takes back what an order changed in apps: { ok }. Twice is once. ok: false when it is too late, or something changed since; own: the page had a part of its own in it. */
export function undo(id, ctx) {
  const d = done.get(String(id));
  if (!d || d.until < Date.now()) return Promise.resolve({ ok: false });
  return d.undone ??= takeBack(d, String(id), ctx);
}
async function takeBack(d, id, ctx) {
  // all of what was written to apps, or none of it: "that can not be taken back" must not be said of a half that was
  const tops = new Map();
  for (const u of d.undos) if (u.stands && !u.gone() && !tops.has(u.app)) tops.set(u.app, u);              // the newest first
  let fits = !d.undos.some((u) => u.buried?.() && !u.gone());
  for (const u of tops.values()) if (fits && !await u.stands(ctx)) fits = false;
  if (!fits) { if (last?.result.tool?.id === id) last = null; return { ok: false, ...(d.own ? { own: true } : {}) }; }
  const left = [], stuck = new Set(), before = d.undos.length;              // the newest first: what is under one that is stuck waits for it
  for (const u of d.undos) {
    if (stuck.has(u.name)) { left.push(u); continue; }
    try { if (!(await u.undo(ctx)).ok) d.late = true; } catch { left.push(u); stuck.add(u.name); }
  }
  d.undos = left;
  if (left.length < before && last?.result.tool?.id === id) last = null;
  if (left.length) d.undone = null;
  return { ok: !left.length && !d.late, ...(d.own ? { own: true } : {}), ...(left.length ? { again: true } : {}) };
}
export function forget(why) { if (why === 'idle') return; done.clear(); last = null; }
export { mayUse, near, isNamed };
