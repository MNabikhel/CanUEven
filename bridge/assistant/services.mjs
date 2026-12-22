// Connected services for the assistant, through one adapter. Which tool of a service is used, with which
// words, is settled in prepare(), from the person's sentence alone and before anything of any source is
// read; go() then calls exactly that. A change is never made here: it comes back as "Do this?" for a tap.
import { connectorsFor } from '../connectors/index.mjs';
import { calendarRequest, namedCalendar, namedRequest, calendars, eventsFrom, calendarAnswer, theList, todosPlain, todoRequest, choose, offer, flat } from '../features/connect.mjs';
import { fits, plain, HAN } from './phrases.mjs';

const MOST = 1500;                         // characters of one source that go on to a model
const ofService = (s) => ({ id: `service:${s.id}`, kind: 'service', name: s.name, zh: s.name });
const NEXT = { en: ['when (do|will) I (see|meet) {name} [next|again]', 'when (is|was) my [next] (meeting|call|appointment) with {name}', 'when am I (seeing|meeting) {name} [next|again]', 'do I (see|meet) {name} [today|tomorrow|this week]'], zh: ['我(下次|下一次)(什么时候|几时)(见|见到|跟){name}[见面|开会]', '我(什么时候|几时)[再|会](见|见到|碰到){name}', '(下次|下一次)(什么时候|几时)见{name}'] };
/** The services that may be used now; none while Work IQ is on: those two stay apart. */
function open(ctx, may) {
  if (ctx.cfg?.workIq) return null;
  try {
    const c = connectorsFor(ctx.folder), all = c.list().filter((s) => may(`service:${s.id}`));
    return all.length ? { c, all, cals: calendars(c).filter((x) => may(`service:${x.id}`)) } : null;
  } catch { return null; }                                                 // a file that cannot be read: the screen Connectors says so
}
const CAL = { id: 'service:calendar', kind: 'service', name: 'Calendar', zh: '日历' };
const calendarStep = (o, asked, ctx) => ({ of: o.cals.length === 1 ? { ...ofService(o.cals[0]), name: 'Calendar', zh: '日历' } : CAL, about: asked.about ?? '', looks: true, async go() {
  o.c.mayShow({ encrypted: ctx.encrypted });
  const some = { ...o.c, find: (what) => (what === 'calendar' ? o.cals : o.c.find(what)) };          // one that is switched off is not looked in
  if (asked.do !== 'find') return { reply: await calendarAnswer(some, asked, ctx) };
  const found = await eventsFrom(some, { days: 62, search: asked.about }, ctx);
  return found.events.length ? { reply: await calendarAnswer(some, { ...asked, found }, ctx) } : null;
} });

/** What a service offers for one part of an order: { of, looks, prepare?, go }, or null. */
export async function byService(part, ctx, may) {
  const o = open(ctx, may), said = plain(part);
  if (!o) return null;
  const c2 = { ...ctx, text: said }, cal = namedCalendar(said, o.all.filter((x) => x.kind === 'calendar')) ?? null;
  if (cal) return calendarStep({ ...o, cals: o.all.filter((x) => x.id === cal.id) }, cal, c2);
  const one = theList(o.c), list = one && may(`service:${one.id}`) ? one : null, todo = todoRequest(said);
  if (todo && list) return todoStep(o.c, list, todo, c2);
  const named = namedRequest(said, o.all.filter((x) => x.kind !== 'calendar'));
  if (named) return serviceStep(o.c, o.all.find((x) => x.id === named.id), named, c2);
  if (!o.cals.length) return null;
  const lang = ctx.zh ? 'zh' : 'en', next = await fits(said, NEXT[lang], lang, ctx.script);
  if (next) return calendarStep(o, { do: 'find', about: next.values.name }, c2);
  const asked = calendarRequest(said);
  return asked && !['find', 'which', 'alter'].includes(asked.do) ? calendarStep(o, asked, c2) : null;
}
function todoStep(c, list, todo, ctx) {
  let plan = null, args = null;
  return { of: ofService(list), looks: !todo.changes,
    async prepare() { if (todo.changes) { args = { text: todo.task.replace(/^./u, (x) => x.toUpperCase()) }; plan = await c.plan(list.id, 'add_todo', args); } },
    async go() { c.mayShow({ encrypted: ctx.encrypted }); return todo.changes ? { next: offer(list, 'add_todo', args, plan) } : { reply: await todosPlain(c, list, todo.when, ctx) }; } };
}
function serviceStep(c, conn, asked, ctx) {
  let picked = null;
  return { of: ofService(conn), looks: !asked.changes, tells: () => c.mayTell(ctx.cfg),
    async prepare() { if (c.mayTell(ctx.cfg)) picked = await choose(c, conn.id, asked.want, asked.changes, ctx); },
    async go() {
      c.mayShow({ encrypted: ctx.encrypted });
      if (!c.mayTell(ctx.cfg)) return { cloud: true };
      if (!picked?.tool) return null;
      if (!picked.tool.reads) return { next: offer(conn, picked.tool.name, picked.args, picked.plan) };
      const { text, data } = await c.call(conn.id, picked.tool.name, picked.args, { signal: ctx.cancel, encrypted: ctx.encrypted });
      return material(data ? JSON.stringify(data) : text);
    } };
}
const material = (found) => (!String(found ?? '').trim() || /^(?:\[\]|\{\}|null)$/.test(String(found).trim()) ? null : { material: String(found).slice(0, MOST) });

/** "What do I have about the Berlin trip?": one step for every service that has a search which takes only words. No model picks it. */
export async function everywhere(about, ctx, may) {
  const o = open(ctx, may);
  if (!o) return [];
  const steps = o.cals.length ? [calendarStep(o, { do: 'find', about }, ctx)] : [], list = theList(o.c);
  if (list && may(`service:${list.id}`)) steps.push({ of: ofService(list), looks: true, async go() {
    o.c.mayShow({ encrypted: ctx.encrypted });
    const { todos } = (await o.c.call(list.id, 'todos', {}, { signal: ctx.cancel, encrypted: ctx.encrypted })).data, words = keys(about);
    const some = todos.filter((t) => words.some((w) => String(t.text).toLowerCase().includes(w))).slice(0, 6);
    return some.length ? { reply: some.map((t) => `- ${t.text}`).join('\n') } : null;
  } });
  for (const s of o.all.filter((x) => !['calendar', 'example'].includes(x.kind) && x.id !== list?.id && x.state === 'ready')) {
    let tool = null, field = null;
    steps.push({ of: ofService(s), looks: true, tells: () => o.c.mayTell(ctx.cfg),
      async prepare() {
        const all = (await o.c.tools(s.id, { signal: ctx.cancel })).filter((t) => t.on && t.reads && !t.via);
        const word = (t) => flat(t.args).find((a) => a.type === 'string' && /^(?:q|query|search|text|keywords?|searchtext|search_query)$/i.test(a.name));
        tool = all.find((t) => /search|find|query/i.test(t.name) && word(t) && flat(t.args).filter((a) => a.needed).every((a) => a.name === word(t).name)) ?? null;
        field = tool && word(tool).name;
      },
      async go() {
        if (!tool) return null;
        o.c.mayShow({ encrypted: ctx.encrypted });
        const { text, data } = await o.c.call(s.id, tool.name, { [field]: about }, { signal: ctx.cancel, encrypted: ctx.encrypted });
        return material(data ? JSON.stringify(data) : text);
      } });
  }
  return steps;
}
/** The telling words of what is looked for, in lower case. */
export const keys = (about) => (HAN.test(about) ? [about] : about.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)?.filter((w) => !['the', 'and', 'for', 'with', 'about'].includes(w)) ?? []);
/** For the menu: only our own words about a service, never what it says about itself. */
export function deeds(ctx, may) {
  const o = open(ctx, may);
  if (!o) return [];
  const list = theList(o.c), out = [];
  const add = (of, en, zh, looks) => { for (const say of en) out.push({ of, say, lang: 'en', looks }); for (const say of zh) out.push({ of, say, lang: 'zh', looks }); };
  if (o.cals.length) add({ ...CAL, kind: 'own' }, ['when do I see {name} next', 'what is on my calendar today', 'what is on my calendar tomorrow'], ['我什么时候见{name}', '我今天有什么安排', '我明天有什么安排'], true);
  if (list && may(`service:${list.id}`)) { add({ ...ofService(list), kind: 'own' }, ['what is on my to-do list'], ['我的待办清单上有什么'], true); add({ ...ofService(list), kind: 'own' }, ['add {text} to my to-do list'], ['把{text}加到我的待办清单'], false); }
  return out;
}
