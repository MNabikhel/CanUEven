// One assistant for apps, our own tools and connected services: a person asks once, in their own words.
// The contract for the rest of CanUEven is api.md in this folder.
//
// plan() settles from the person's words alone what will be looked at and changed. run() does exactly that. Nothing
// that is found can add a step, and no model chooses anything after it has seen content.
import crypto from 'node:crypto';
import { ways } from './split.mjs';
import { plain, fits } from './phrases.mjs';
import { mayUse, near } from './allowed.mjs';
import { byRule, deeds as ownDeeds, HOLD_ON } from './own.mjs';
import { byApp, usable, isNamed, namedApps, deeds as appDeeds } from './apps.mjs';
import { byService, everywhere, deeds as serviceDeeds } from './services.mjs';
import { ownThings } from './things.mjs';
import { likely, choose } from './pick.mjs';
import { carryOut, within, LOOK_MS } from './run.mjs';
import { words } from './say.mjs';
import { glassApps } from '../features/glassapps.mjs';
import { tried } from '../features/kept.mjs';
import { changeFor } from '../builder/wish.mjs';
import { fillForm, checkForm, worthAsking, onlyLooks } from './form.mjs';

const UNDO_MS = 10 * 60000, AGAIN_MS = 2 * 60000;
const EVERYWHERE = { en: ['what do (I|we) have (about|on) {text}', 'what do (I|we) know about {text}', '(find|search|look for) {text} everywhere', '(find|look up) everything (about|on) {text}', '(look|search) everywhere for {text}', 'where did I (write|note|put) [something] about {text}'],
  zh: ['我有(什么|哪些)(关于|有关){text}的(东西|内容|信息|资料)', '(到处|全部|在所有地方)(找|查|搜索)[一下]{text}', '(找|查)[一下](所有|全部)(关于|有关){text}的(东西|内容|信息|资料)'] };
const THEM = /\b(?:her|him|them|it|that|this one)\b|[她他它]们?/iu;
// asked for, not ordered: a question keeps its ordinary answer also when the model could not be used to choose
const ASKED = /[?？]\s*$|[吗嗎呢][。.]?\s*$|什么|什麼|怎么|怎麼|多少|哪|几[个點点分]|幾|^(?:what|who|when|where|why|how|which)\b/iu;
const VERBS = 'order|buy|pay|send|email|message|delete|book|cancel', VERBS_ZH = '订|訂|买|買|付|发送|發送|发邮件|發郵件|发短信|發短信|删|刪|预订|預訂|取消';
const MORE = new RegExp(`(?:[,;] *|[ ](?:and|then|also|plus) +)(?:(?:and|then|also|please) +)*(${VERBS})\\b[^,.;]*|(?:然后|然後|并且|並且|并|並|再|，|,)\\s*(${VERBS_ZH})[^，,。；]*`, 'giu');
const JOINT = /^(?:[,;，]\s*|\s*(?:and|then|also|plus|然后|然後|并且|並且|并|並|再)\s*)+/iu;
// an order of its own for something that nobody here does: said as not done, beside the parts that are sure
const CANNOT = new RegExp(`^(?:(?:please|also) )*(?:(?:${VERBS}|add|put|text|call(?! it\\b)|phone|ring|post|share|unlock|lock) |(?:${VERBS_ZH}|[给給].{1,12}(?:发|發|打)|把.{1,12}[放加倒发發送扔]|打电话|打電話|(?:加|添)(?!.*(?:分|秒|小时|小時|时间|時間|钟|鐘))))`, 'iu');
const TAKES_REST = /\b(?:remind|remember|note|write|jot|say|tell)\b|\b(?:minutes?|mins?|hours?|seconds?)\s+to\s+\p{L}|叫我|喊我|提醒|记|記|写|寫|告诉|告訴/iu;      // what follows these belongs to their words
const done = new Map();                    // id -> { undos, until, undone }
let last = null;                           // the order before, until the page says that its result was seen: { text, until, result, seen }

/** The app on the display. The page says so; it counts only when that app really is open here. */
const at = (ctx) => { const id = ctx.about?.kind === 'app' ? String(ctx.about.app ?? '') : ''; return id && glassApps(ctx).runner.openNow().some((o) => o.app === id) ? id : ''; };
/** Which apps the person named, from their own sentence and nothing else. */
const namedBy = (text, ctx, may) => namedApps([text, ...ways(text).flat()], usable(ctx, may));
/** Every way to do one part, the surest first. before: what the part before it was about. */
async function waysOf(part, ctx, may, before = {}, how = {}) {
  const c = { ...ctx, text: part }, opts = { may, named: how.named, words: how.words, onDisplay: at(ctx) };
  const named = before.app ? await byApp(part, c, { ...opts, app: before.app }) : [];
  const own = named.length ? null : await byRule(part, c, may, { ...how, it: before.about });
  if (own?.opens) return [own];
  const app = named.length ? named : await byApp(part, c, opts), service = app.length ? null : await byService(part, c, may);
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
  for (const s of steps) if (s.ways.every((w) => w.app)) { const tried = await tryApps(s); if (!tried) return null; }
  return steps;
}
async function tryApps(step) {
  const mine = [];
  for (let i = 0; i < step.ways.length; i += 2) mine.push(...(await Promise.all(step.ways.slice(i, i + 2).map(async (w) => ({ w, r: await w.go().catch(() => null) })))).filter((x) => x.r));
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
/** An order of several parts, each of them surely understood; null otherwise. Asked before the features for one order. */
export async function planEarly(text, ctx) {
  if (last && last.text === text && !last.seen && last.until > Date.now()) return { again: last.result };
  const all = ways(text);
  if (!all.length) return null;
  const may = mayUse(ctx.folder), named = namedBy(text, ctx, may);
  for (const parts of all) { const steps = await together(parts, ctx, may, named); if (steps) return await itself(text, steps, ctx, may) ? null : { text, steps }; }
  for (const parts of all) { const some = await partly(parts, ctx, may, named); if (some) return { text, ...some }; }
  return null;
}
/** "A timer for five minutes and send an email to Bob": the timer is done, and the other part is said as not done. */
async function partly(parts, ctx, may, named) {
  const sure = [], left = [];
  for (const part of parts) {
    if (await together([part], ctx, may, named)) sure.push(part);
    else if (CANNOT.test(plain(part)) && !/[?？]\s*$/.test(part)) left.push(plain(part));
    else return null;
  }
  if (!sure.length || !left.length || sure.some((p) => TAKES_REST.test(p))) return null;
  const steps = await together(sure, ctx, may, named);
  // "add milk to my list and add eggs": the eggs belong on the list too, so the whole sentence is not for here
  if (steps?.some((s) => s.ways[0].of.id === 'own:lists') && left.some((p) => /^(?:(?:please|also) )*(?:add|put) |^(?:再|也)?(?:把|加|添)/i.test(p))) return null;
  return steps && { steps, left: left.join(', ') };
}
/** Looks through everything for the same words, a few places at a time: a step for each place that has something. */
async function lookEverywhere(about, ctx, may) {
  const all = [...await ownThings(about, ctx, may), ...await everywhere(about, ctx, may)], out = [];
  for (const w of all) if (w.prepare) { try { await w.prepare(); } catch (e) { if (ctx.cancel?.aborted) throw e; w.failed = e; } }
  const look = async (w) => {
    try { if (w.failed) throw w.failed; const r = await within(LOOK_MS, w.go(), ctx.cancel); if (r) out.push({ found: true, part: about, ways: [{ ...w, prepare: undefined, go: async () => r }] }); }
    catch (e) { if (ctx.cancel?.aborted) throw e; out.push({ part: about, ways: [{ ...w, prepare: undefined, go: async () => { throw e; } }] }); }
  };
  for (let i = 0; i < all.length; i += 4) await Promise.all(all.slice(i, i + 4).map(look));
  return out.sort((a, b) => order(all, a) - order(all, b));
}
const order = (all, s) => all.findIndex((w) => w.of.id === s.ways[0].of.id);
/** "What do I have about the Berlin trip?": looked for everywhere. Asked before the notes, which would answer it alone.
 *  null when nothing but notes has it (kept.mjs shows those as they are), or nothing at all: a question like any other. */
export async function planWide(text, ctx) {
  const lang = ctx.zh ? 'zh' : 'en', wide = await fits(text, EVERYWHERE[lang], lang, ctx.script);
  if (!wide) return null;
  const about = wide.values.text, steps = await lookEverywhere(about, ctx, mayUse(ctx.folder)), all = /everywhere|everything|到处|到處|所有|全部/iu.test(text);
  const theirs = async () => (await byRule(text, { ...ctx, text }, mayUse(ctx.folder)))?.of.id === 'own:notes';      // the notes know this sentence
  if (steps.some((s) => s.found && (all || s.ways[0].of.id !== 'own:notes')) || (steps.some((s) => s.found) && !await theirs())) return { text, steps: Object.assign(steps, { wording: true }) };
  if (!all) return null;
  return steps.length ? { text, steps, nothing: about } : { text, nothing: about };
}
/** What no feature for one order wanted: a new way to say it, and at last the model's choice. */
export async function planLate(text, ctx) {
  const may = mayUse(ctx.folder);
  const named = namedBy(text, ctx, may), one = await together([text], ctx, may, named, { whole: true });
  if (one) return { text, steps: one };
  if (HOLD_ON.test(plain(text))) return null;                             // nothing for the model to choose
  const meant = await understood(text, ctx, may, named);
  if (meant !== undefined) return meant;
  const menu = await likely(text, [...ownDeeds().filter((d) => may(d.of.id)), ...appDeeds(ctx, may, named), ...serviceDeeds(ctx, may)]);
  if (!menu.length) return null;
  ctx.asks?.();                                                            // for measuring: the model is asked now
  let picked;
  // No usable choice: an ordinary answer could claim that it was done, so it is said that nothing was. A question stays one.
  const nothingDone = (failed) => (ASKED.test(text) ? null : { text, ...failed });
  try { picked = await choose(text, menu, ctx); } catch (e) { if (ctx.cancel?.aborted) throw e; return nothingDone({ silent: true }); }
  if (picked.lost) return nothingDone({ unclear: true });
  const steps = [];
  for (const p of picked) {
    const c = { ...ctx, text: p.sentence }, how = { may, named, words: false, onDisplay: at(ctx) };
    let got = p.deed.app ? await byApp(p.sentence, c, { ...how, app: p.deed.app }) : await waysOf(p.sentence, ctx, may, {}, how);
    // the model's choice is no naming: when another app would take this change too, the person says which
    if (p.deed.app && got.length && !got[0].named && !p.deed.looks) got = [...got, ...(await byApp(p.sentence, c, how)).filter((w) => w.app.id !== p.deed.app.id)];
    const step = { part: p.sentence, ways: got };
    if (!got.length || (got.every((w) => w.app) && !await tryApps(step))) return { text, unclear: true };
    steps.push(step);
  }
  return steps.length ? { text, steps, left: leftOut(text, steps) } : null;
}
// ---- what the model reads into it (form.mjs) ----
/** A plan from the model's form; null: an ordinary question; undefined: no form, or it is about an app: the menu below. */
async function understood(text, ctx, may, named) {
  // the form is for what a wearer says: the computer's own chat keeps what is typed there for its own answers
  if (ctx.chat || ctx.trying || !await worthAsking(text) || await claimedLater(text, ctx)) return undefined;
  // a change to an app is the builder's, and may have to stay on this computer: it goes to no model from here
  const maker = ctx.maker, app = maker?.current?.();
  if (maker && changeFor(text, { names: maker.names(), current: app?.id, open: app?.open })) return undefined;
  // meetings with no calendar connected: nothing here could do it, and Work IQ or the model answers as before
  if (MEETINGS.test(text) && !serviceDeeds(ctx, may).length) return undefined;
  ctx.asks?.();
  const entries = await fillForm(text, ctx, may);
  if (!entries) return undefined;
  const form = await checkForm(entries, text);
  if (form.do === 'app') return undefined;
  if (form.do === 'ask') return null;
  if (form.do === 'unclear' && onlyLooks(entries)) return undefined;
  const asked = ASKED.test(text);
  if (form.do === 'cannot') {
    const what = form.what || plain(text), some = form.orders.length ? await together(form.orders.map((o) => o.canon), ctx, may, named) : null;
    return some ? { text, steps: some, left: [what, form.missed].filter(Boolean).join(', ') } : { text, cannot: what };
  }
  // a yes is offered only for plain words that the rules take: otherwise the tap would ask the same thing again
  const offer = async () => (form.orders.length && (await Promise.all(form.orders.map((o) => taken(o, ctx)))).every(Boolean) && await saysAll(form.orders, ctx, may) ? { text, confirm: form.orders, missed: form.missed } : { text, unsure: true });
  if (form.do === 'unclear') return asked ? null : offer();
  if (form.do === 'confirm') return offer();
  return await carried(text, form.orders, ctx, may, named) ?? (asked ? null : offer());
}
const MEETINGS = /\b(?:meetings?|calendar|appointments?)\b|会议|會議|日程/i;
/** Does a feature that comes after the assistant want these words? Then no rule is unsure of them: no form. */
async function claimedLater(text, ctx) {
  const all = ctx.features ?? [], later = all.slice(all.findLastIndex((f) => f.name === 'assistant') + 1);
  return tried(async () => {
    for (const f of later) if (f.name !== 'photo' && await f.match?.(text, ctx)) return true;
    return false;
  });
}
/** Several orders as one sentence, which a yes on the glasses says. */
const inOne = (orders, zh) => orders.map((o) => o.canon).join(zh ? '，然后' : ' and ');
/** Does that sentence still do each of them? A reminder with no time, for one, would take the whole of it as its own. */
async function saysAll(orders, ctx, may) {
  if (orders.length < 2) return true;
  const say = inOne(orders, ctx.zh), c = { ...ctx, text: say }, split = await planEarly(say, c);
  if (split) return split.steps?.length === orders.length && !split.left;
  // timers are not split: the timers take such a sentence whole (itself, above)
  if (!orders.every((o) => /^timer:(?:start|clock)/.test(o.kind))) return false;
  const got = await (await byRule(say, c, may))?.go().catch(() => null);
  return got?.tool?.timers?.length === orders.length;
}
/** Is what the rules make of the plain words the thing the form asked for? */
function fitting(hit, kind) {
  if (!hit) return false;
  if (kind === 'any') return true;
  if (kind === 'wide') return ['brief', 'kept'].includes(hit.feature.name);
  let { feature, asked } = hit;
  while (asked?.feature) ({ feature, asked } = asked);                     // talk.mjs passes a sentence on
  const tool = asked?.tool ?? asked, [want, does] = kind.split(':');
  if (want === 'timer' || want === 'list') return tool?.kind === want && does.split('|').includes(tool.do);
  return feature.name === want && (!does || asked.do === does);
}
/** What the rules make of one order in plain words, when it is what the form asked for. Nothing is done yet. */
async function taken({ canon, kind }, ctx) {
  const { featureFor } = await import('../features/index.mjs');
  const c = { ...ctx, text: canon }, all = (ctx.features ?? []).filter((f) => !['assistant', 'photo', 'hears'].includes(f.name));
  const hit = all.length ? await featureFor(canon, c, all) : null;
  return fitting(hit, kind) ? { ...hit, ctx: c } : null;
}
/** The orders of a form, each said plainly to the rules: nothing is done that a person could not have said. */
async function carried(text, orders, ctx, may, named) {
  if (orders.length > 1) { const steps = await together(orders.map((o) => o.canon), ctx, may, named); return steps && { text, steps }; }
  const [{ canon, kind }] = orders;
  // null when only the notes have it, or nothing: then the sentence is for the feature that shows them
  const wide = kind === 'wide' ? await planWide(canon, { ...ctx, text: canon }) : null;
  if (wide) return wide;
  const direct = await taken(orders[0], ctx);
  return direct ? { text, direct } : null;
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
  if (plan.direct) {
    const { feature, asked, ctx: c } = plan.direct, r = await feature.run(asked, c);
    return { reply: r.reply, ...(r.tool ? { tool: r.tool } : {}), lines: [], next: [] };
  }
  if (plan.confirm) {
    const line = await ctx.script(`${plan.confirm.map((o) => o.line).filter(Boolean).join(' + ')}${ctx.zh ? '？' : '?'}${plan.missed ? `${ctx.zh ? '' : ' '}${say.left(plan.missed)}` : ''}`), say2 = inOne(plan.confirm, ctx.zh);
    return { reply: ctx.tools ? line : `${line}\n${say.sayIt(say2)}`, lines: [], next: [], tool: { kind: 'askback', line, say: say2 } };
  }
  if (plan.cannot) return { reply: say.cannot(plan.cannot), lines: [], next: [] };
  if (plan.silent) return { reply: say.silent, lines: [], next: [] };
  if (plan.unsure) return { reply: say.noIdea, lines: [], next: [] };
  if (plan.unclear) return { reply: say.unclear, lines: [], next: [] };
  if (plan.nothing && !plan.steps) return { reply: say.everywhere(plan.nothing), lines: [], next: [] };
  Object.assign(plan.steps, { question: plan.text });
  const got = await carryOut(plan.steps, ctx), id = crypto.randomBytes(8).toString('hex');
  if (plan.left) got.lines.push({ from: '', text: say.left(plan.left), no: true });
  if (plan.nothing) got.lines.push({ from: '', text: say.everywhere(plan.nothing), no: true });       // under the places that could not be looked in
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
  return d.undone ??= (async () => { let ok = true; for (const u of d.undos) if (!(await u.undo(ctx)).ok) ok = false; if (last?.result.tool?.id === id) last = null; return { ok, ...(d.own ? { own: true } : {}) }; })();
}
export function forget(why) { if (why === 'idle') return; done.clear(); last = null; }
export { mayUse, near, isNamed };
