// Connected services for the assistant, through one adapter. Which tool of a service is used, with which
// words, is settled in prepare(), from the person's sentence alone and before anything of any source is
// read; go() then calls exactly that, once. A change is never made here: it comes back as "Do this?" for a tap.
// tells(): may the model that answers be shown what this one finds? What it may not be told is shown by code.
import { connectorsFor } from '../connectors/index.mjs';
import { calendarRequest, namedCalendar, namedRequest, calendars, eventsFrom, calendarAnswer, theList, todosPlain, todoRequest, offer, easyTodo, squash, onlyOn, lentTo, dayIn, listOff } from '../features/connect.mjs';
import { choose, flat, serviceAnswer } from '../features/connect-service.mjs';
import { fits, plain, HAN } from './phrases.mjs';
import { mayUse } from './allowed.mjs';
import { within, LOOK_MS } from './run.mjs';
import { words } from './say.mjs';
import { ONLY_POINTS } from '../features/basics.mjs';

const MOST = 1500;                         // characters of one source that go on to a model
const ofService = (s) => ({ id: `service:${s.id}`, kind: 'service', name: s.name, zh: s.name });
const NEXT = { en: ['when (do|will) I (see|meet) {name} [next|again]', 'when (is|was) my [next] (meeting|call|appointment) with {name}', 'when am I (seeing|meeting) {name} [next|again]', 'do I (see|meet) {name} [today|tomorrow|this week]'], zh: ['我(下次|下一次)(什么时候|几时)(见|见到|跟){name}[见面|开会]', '我(什么时候|几时)[再|会](见|见到|碰到){name}', '(下次|下一次)(什么时候|几时)见{name}'] };
/** What is connected, and of it what may be used now; null while Work IQ is on: those two stay apart. */
function open(ctx, may) {
  if (ctx.cfg?.workIq) return null;
  try {
    const c = connectorsFor(ctx.folder), on = (s) => may(`service:${s.id}`), every = c.list(), all = every.filter(on), some = onlyOn(c, on);
    return every.length ? { c: some, every, all, cals: some.find('calendar'), list: theList(c, on), listOff: listOff(c, on) } : null;
  } catch { return null; }                                                 // a file that cannot be read: the screen Connectors says so
}
const CAL = { id: 'service:calendar', kind: 'service', name: 'Calendar', zh: '日历' };
const calendarStep = (o, asked, ctx) => ({ of: o.cals.length === 1 ? { ...ofService(o.cals[0]), name: 'Calendar', zh: '日历' } : CAL, about: asked.about ?? '', looks: true, tells: () => o.c.mayTell(ctx.cfg), async go() {
  o.c.mayShow({ encrypted: ctx.encrypted });
  const some = { ...o.c, find: (what) => (what === 'calendar' ? o.cals : o.c.find(what)) };
  if (asked.do !== 'find') return { reply: await calendarAnswer(some, asked, ctx) };
  const found = await eventsFrom(some, { days: 62, ...(asked.loose ? {} : { search: asked.about }) }, ctx);
  const events = asked.loose ? closest(found.events, (e) => `${e.title} ${e.where}`, asked.about).slice(0, 3) : found.events.slice(0, 1);
  if (!events.length) return null;
  const each = await Promise.all(events.map((e, i) => calendarAnswer(some, { do: 'find', about: asked.about, found: { ...found, events: [e], ...(i < events.length - 1 ? { old: 0, missing: '', sample: false } : {}) } }, ctx)));
  return { reply: each.join('\n') };
} });

// ---- several services in one question: "find the Berlin offer in Notion and in Todoist" ------------------
const FIND = /^(?:find|search(?: for)?|look (?:for|up)|show(?: me)?|get|check(?: for)?)\s+(?:me\s+)?(?:my |the |an? )?(.+)$/i, FIND_ZH = /^(?:查找|查一下|搜索|寻找|尋找|找一下|找|查|搜)(.+)$/u;
/** What is looked for: "find the Berlin offer" -> "Berlin offer"; '' when it is no such order. */
const lookedFor = (want) => { const s = plain(want); return (FIND.exec(s) ?? FIND_ZH.exec(s))?.[1].trim() ?? ''; };
/** The sentence once for each of the services it names side by side: [{ id, said }], or null. */
export function apart(text, names) {
  const said = plain(text), use = names.filter((n) => squash(n.name).length > 1).sort((a, b) => b.name.length - a.name.length);
  if (use.length < 2 || said.length > 300) return null;
  const pattern = (name) => [...squash(name)].join('[^\\p{L}\\p{N},，、:：;]*'), any = `(?:${use.map((n) => pattern(n.name)).join('|')})(?![a-z0-9])`;
  const item = `(?:my |the |我的)?${any}`, joint = '(?:\\s*[,，、]\\s*(?:and\\s+|和)?|\\s+(?:and|or)\\s+|\\s*&\\s*|\\s*(?:和|跟|与|與|及|以及|还有|還有)\\s*)(?:also\\s+|也)?(?:(?:in|on|to|from|into|with|at)\\s+|在|到|从|從)?';
  const run = new RegExp(`(?<![a-z0-9])(?:both\\s+)?(${item}(?:${joint}${item})+)`, 'iu').exec(said);
  if (!run) return null;
  const my = /\bmy\b/i.test(run[1]) ? 'my ' : run[1].includes('我的') ? '我的' : '', found = new Map();
  for (const [m] of run[1].matchAll(new RegExp(any, 'giu'))) { const n = use.find((x) => squash(x.name) === squash(m)); if (n && !found.has(n.id)) found.set(n.id, n); }
  if (found.size < 2) return null;
  return [...found.values()].map((n) => ({ id: n.id, said: `${said.slice(0, run.index)}${my}${n.name}${said.slice(run.index + run[0].length)}` }));
}
function severalSteps(part, o, ctx) {
  const zh = HAN.test(part), generic = [...(o.every.some((x) => ['calendar', 'example'].includes(x.kind)) ? [{ id: 'calendar', name: zh ? '日历' : 'calendar' }] : []), ...(o.list ? [{ id: o.list.id, name: zh ? '待办清单' : 'to-do list' }] : [])];
  const each = apart(part, [...o.every.filter((x) => x.kind !== 'calendar').map(({ id, name }) => ({ id, name })), ...generic]);
  if (!each) return null;
  const all = [];
  for (const { id, said } of each) { const one = oneStep(said, o, { ...ctx, text: said }, id); if (!one) return null; all.push(one); }
  return { of: all[0].of, looks: all.every((x) => x.looks), about: '', all };
}
/** The step for a sentence that names one service, or asks the calendar or the to-do list; null when it does not. */
function oneStep(said, o, ctx, id = '') {
  const cal = namedCalendar(said, o.every.filter((x) => x.kind === 'calendar'));
  if (cal) { const one = o.every.find((x) => x.id === cal.id); return o.all.includes(one) ? calendarStep({ ...o, cals: [one] }, cal, ctx) : offStep(one, ctx); }
  const todo = todoRequest(said);
  // "add that to my to-do list": "that" is not a thing to do
  if (todo?.do === 'unnamed') return o.list ? { of: ofService(o.list), looks: true, go: async () => ({ trouble: lentTo(ctx).say.unnamed }) } : null;
  if (todo && o.list) return serviceStep(o, o.list, todo, ctx);
  // every to-do list is switched off: said, as for this order alone, and not put on a list of our own instead
  if (todo && o.listOff) return offStep(o.every.find((x) => x.name === o.listOff), ctx);
  const inCal = /^(.+?)\s+in (?:my |the )?calendar$/i.exec(said) ?? /^在?我?的?日历(?:里|中|上)?(.+)$/u.exec(said), about = inCal && lookedFor(inCal[1]);
  if (about) { const off = o.every.find((x) => x.kind === 'calendar'); return o.cals.length ? calendarStep(o, { do: 'find', about, loose: true }, ctx) : off ? offStep(off, ctx) : null; }
  const inList = o.list && (/^(.+?)\s+in (?:my |the )?to-?\s?do list$/i.exec(said) ?? /^在?我?的?待办清单(?:里|中|上)?(.+)$/u.exec(said)), what = inList && lookedFor(inList[1]);
  if (what) return listStep(o, what, ctx);
  const named = namedRequest(said, o.every.filter((x) => x.kind !== 'calendar' && (!id || x.id === id)));
  if (named) { const one = o.every.find((x) => x.id === named.id); return o.all.includes(one) ? serviceStep(o, one, named, ctx) : offStep(one, ctx); }
  const asked = calendarRequest(said);
  return o.cals.length && asked && ['day', 'next', 'free'].includes(asked.do) ? calendarStep(o, asked, ctx) : null;
}
/** Named, but switched off: said, and not asked. */
const offStep = (s, ctx) => ({ of: ofService(s), looks: true, go: async () => ({ trouble: words(ctx).off(s.name) }) });

/** What a service offers for one part of an order: { of, looks, tells, prepare?, go }, or null. all: several of them, one for each service named. */
export async function byService(part, ctx, may) {
  const o = open(ctx, may), said = plain(part);
  if (!o) return null;
  const c2 = { ...ctx, text: said }, step = severalSteps(said, o, c2) ?? oneStep(said, o, c2);
  if (step || !o.cals.length) return step;
  const lang = ctx.zh ? 'zh' : 'en', next = await fits(said, NEXT[lang], lang, ctx.script);
  return next ? calendarStep(o, { do: 'find', about: next.values.name }, c2) : null;
}
/** "Find the Berlin offer in Notion and in Todoist", a whole sentence: a plan, or null. Asked before the feature for one service. */
export function planNamed(text, ctx) {
  const o = open(ctx, mayUse(ctx.folder)), step = o && severalSteps(plain(text), o, { ...ctx, text: plain(text) });
  return step ? { text, steps: [{ part: plain(text), ways: [step] }] } : null;
}
const WORD = /^(?:q|query|search|text|keywords?|searchtext|search_query)$/i;
/** A tool that looks for words and needs nothing else: { tool, field }, or null. */
function searchOf(tools) {
  for (const t of tools) {
    if (!t.on || !t.reads || t.via || !/search|find|query/i.test(t.name)) continue;
    const args = flat(t.args), word = args.find((a) => a.type === 'string' && WORD.test(a.name));
    if (word && args.every((a) => !a.needed || a === word)) return { tool: t, field: word.name };
  }
  return null;
}
function serviceStep({ c }, conn, asked, ctx) {
  const say = words(ctx), tells = () => c.mayTell(ctx.cfg), changes = Boolean(asked.changes);
  let picked = null, plainly = null;
  return { of: ofService(conn), looks: !changes, tells,
    async prepare() {
      c.mayShow({ encrypted: ctx.encrypted });                             // nothing is asked of it that could not be shown
      const tools = await within(LOOK_MS, c.tools(conn.id, { signal: ctx.cancel }), ctx.cancel), has = (name) => tools.some((t) => t.on && t.name === name);
      const easy = asked.plain || asked.task ? asked : (c.find('todos').some((x) => x.id === conn.id) && easyTodo(asked.want)) || {};
      if (easy.plain && has('todos')) { plainly = () => todosPlain(c, conn, easy.when, ctx); return; }
      if (easy.task && ONLY_POINTS.test(dayIn(easy.task)?.bare ?? easy.task)) { plainly = () => lentTo(ctx).say.unnamed; return; }
      if (easy.task && has('add_todo')) { const day = dayIn(easy.task), args = { text: (day?.text ?? easy.task).replace(/^./u, (x) => x.toUpperCase()), ...(day ? { due: day.due } : {}) }; picked = { tool: { name: 'add_todo', reads: false }, args, plan: await c.plan(conn.id, 'add_todo', args) }; return; }
      if (tells()) {
        picked = await choose(c, conn, { ...asked, changes }, ctx, lentTo(ctx));
        if (picked.find) picked = {};                                      // a thing known only by its name needs a look-up of its own: said as not worked out
        return;
      }
      // the model may not be told: code looks for the person's own words, when that is what was asked
      const about = changes ? '' : lookedFor(asked.want), search = about && searchOf(tools);
      if (search) picked = { tool: search.tool, args: { [search.field]: about } };
    },
    async go() {
      c.mayShow({ encrypted: ctx.encrypted });
      if (plainly) return { reply: await plainly() };
      if (!picked) return { cloud: true };
      if (picked.none === 'off') return { trouble: say.noReads(conn.name) };
      // why something cannot be done, and a thing named without its number (looked up once): as for one service alone
      if (picked.none || picked.find) { const r = await serviceAnswer(c, conn, { ...asked, changes }, ctx, { ...lentTo(ctx), picked }); return r.tool ? { next: r.tool } : { trouble: r.reply }; }
      if (!picked.tool) return { trouble: say.unsure(conn.name) };
      // the same question, in the same words, as for this order alone
      if (!picked.tool.reads) return { next: offer(conn, picked.tool.name, picked.args, picked.plan, await lentTo(ctx).asTodo(c, conn, picked.tool.name, picked.args, ctx)) };
      return material(await c.call(conn.id, picked.tool.name, picked.args, { signal: ctx.cancel, encrypted: ctx.encrypted }));
    } };
}
/** What was found, for the model (material) and as lines for a person (shown). */
function material({ text, data }) {
  const found = String((data ? JSON.stringify(data) : text) ?? '').trim();
  if (!found || /^(?:\[\]|\{\}|null|"")$/.test(found)) return null;
  const shown = inLines(data ?? text);
  return data && !shown ? null : { material: found.slice(0, MOST), shown };
}
const TITLES = ['title', 'name', 'content', 'text', 'subject', 'summary'];
/** Something found as at most six short lines, by code: the titles in it, or else its texts, or else what it says of each thing ("state: locked"). */
export function inLines(found) {
  let data = found;
  if (typeof found === 'string') { try { data = JSON.parse(found); } catch { /* it is text */ } }
  const titles = [], texts = [], facts = [], tidy = (s) => [...s.replace(/\s+/g, ' ').trim()].slice(0, 120).join('');
  if (typeof data === 'string') texts.push(...data.split('\n').map(tidy));
  let left = 2000;
  const walk = (v, deep) => {
    if (left-- <= 0 || deep > 8) return;
    if (typeof v === 'string') { if (/\s|\p{Script=Han}/u.test(v.trim()) && !/^\{|^\[/.test(v.trim())) texts.push(tidy(v)); return; }
    if (!v || typeof v !== 'object') return;
    const title = Array.isArray(v) ? '' : TITLES.map((k) => v[k]).find((x) => typeof x === 'string' && x.trim());
    if (title) titles.push(tidy(title));
    for (const [k, x] of Object.entries(v)) { if (['string', 'number', 'boolean'].includes(typeof x) && x !== '' && !Array.isArray(v)) facts.push(tidy(`${k}: ${x}`)); walk(x, deep + 1); }
  };
  if (typeof data !== 'string') walk(data, 0);
  return [...new Set((titles.length ? titles : texts.length ? texts : facts).filter(Boolean))].slice(0, 6).map((l) => `- ${l}`).join('\n');
}
/** The ones that hold most of the words looked for. */
function closest(items, textOf, about) {
  const telling = keys(about), wanted = telling.length ? telling : [about.toLowerCase()], rated = items.map((x) => ({ x, n: wanted.filter((w) => textOf(x).toLowerCase().includes(w)).length })), most = Math.max(0, ...rated.map((r) => r.n));
  return most ? rated.filter((r) => r.n === most).map((r) => r.x) : [];
}
const listStep = ({ c, list }, about, ctx) => ({ of: ofService(list), looks: true, tells: () => c.mayTell(ctx.cfg), async go() {
  c.mayShow({ encrypted: ctx.encrypted });
  const { todos } = (await c.call(list.id, 'todos', {}, { signal: ctx.cancel, encrypted: ctx.encrypted })).data, some = closest(todos, (t) => String(t.text), about).slice(0, 6);
  return some.length ? { reply: some.map((t) => `- ${t.text}`).join('\n') } : null;
} });

/** "What do I have about the Berlin trip?": one step for every service that has a search which takes only words. No model picks it. */
export async function everywhere(about, ctx, may) {
  const o = open(ctx, may);
  if (!o) return [];
  const { c, list } = o, steps = o.cals.length ? [calendarStep(o, { do: 'find', about, loose: true }, ctx)] : [];
  // a list without the shared name todos (connect.mjs, TASKS) is searched like any other service
  const shared = list && c.find('todos').some((x) => x.id === list.id);
  if (shared) steps.push(listStep(o, about, ctx));
  const others = o.all.filter((x) => !['calendar', 'example'].includes(x.kind) && !(shared && x.id === list.id)).map((s) => {
    let search = null, wrong = null;
    // one that is slow or away is not left out without a word: go() says it
    const settle = async () => { try { c.mayShow({ encrypted: ctx.encrypted }); search = searchOf(await within(LOOK_MS, c.tools(s.id, { signal: ctx.cancel }), ctx.cancel)); } catch (e) { wrong = e; } };
    return { settle, step: { of: ofService(s), looks: true, tells: () => c.mayTell(ctx.cfg), async go() {
      if (wrong) throw wrong;
      if (!search) return null;
      c.mayShow({ encrypted: ctx.encrypted });
      return material(await c.call(s.id, search.tool.name, { [search.field]: about }, { signal: ctx.cancel, encrypted: ctx.encrypted }));
    } } };
  });
  let ready = null;                                                        // all of them side by side, at the first prepare()
  for (const { step } of others) steps.push({ ...step, prepare: () => (ready ??= Promise.all(others.map((x) => x.settle()))) });
  return steps;
}
/** The telling words of what is looked for, in lower case. */
export const keys = (about) => (HAN.test(about) ? [about] : about.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)?.filter((w) => !['the', 'and', 'for', 'with', 'about'].includes(w)) ?? []);
/** For the menu: only our own words about a service, never what it says about itself. */
export function deeds(ctx, may) {
  const o = open(ctx, may);
  if (!o) return [];
  const { list } = o, out = [];
  const add = (of, en, zh, looks) => { for (const say of en) out.push({ of, say, lang: 'en', looks }); for (const say of zh) out.push({ of, say, lang: 'zh', looks }); };
  if (o.cals.length) add({ ...CAL, kind: 'own' }, ['when do I see {name} next', 'what is on my calendar today', 'what is on my calendar tomorrow'], ['我什么时候见{name}', '我今天有什么安排', '我明天有什么安排'], true);
  if (list) { add({ ...ofService(list), kind: 'own' }, ['what is on my to-do list'], ['我的待办清单上有什么'], true); add({ ...ofService(list), kind: 'own' }, ['add {text} to my to-do list'], ['把{text}加到我的待办清单'], false); }
  return out;
}
