// People do not learn sentences, they talk: "um, could you maybe put another five minutes on that?",
// "no, the other one", "that's enough of this". When no feature knows a sentence word for word, it
// comes here. The rules are in talk/, a file for each thing it can be about; most of them only say the
// wish again in the plain words that a feature does know, and that feature does the work.
//
// A rule is means(said, now) in one of the files in AREAS. said is { text, s, zh, raw }: the sentence without the
// "um" and the "please" (text as it was said; s the same in lower case and Simplified characters, place for place), and raw, all of it.
// now is what is there: { about, has, last, calendar, apps, typed }
//   about     what is on the display, from the tool's about() (glasses/): { kind: 'timer' | 'list' | 'steps' | 'app' ... }, or null
//   has       the kinds of tools that run on or wait behind it: ['timer', 'list']
//   last      { text, timers, answered }: the question before this one, the timers it started, and is its answer there; or null
//   calendar  true for five minutes after an answer about the calendar
//   apps      the apps there are: [{ id, name, zh: { name } }]
// It answers null (not mine), or
//   { say }            the wish in words that a feature knows: "Set a timer for 20 minutes"
//   { tool, reply }    something for a tool on the glasses
//   { leave, reply }   nothing is wanted, or no more: the display goes back to the first screen, with this short line
//   sure: true         nobody else can mean something with this sentence: it is asked before the other features
// An ordinary question must never be taken for a wish (test/talk.test.mjs has hundreds). Whatever deletes, sends
// or costs something still asks: a rule may only say the words that make the feature ask.
import { loosen } from '../talk/words.mjs';
import * as timer from '../talk/timer.mjs';
import * as list from '../talk/list.mjs';
import * as steps from '../talk/steps.mjs';
import * as apps from '../talk/apps.mjs';
import * as calendar from '../talk/calendar.mjs';
import * as answers from '../talk/answers.mjs';
import * as more from '../talk/more.mjs';
import { twoWishes } from '../talk/two.mjs';
import { calendarOpen } from './connect.mjs';
import { glassApps } from './glassapps.mjs';

const AREAS = [answers, timer, steps, list, apps, calendar, more];
const LONGEST = 400;                       // characters: who talks longer than that does not want a timer

/** What is there while a sentence is said. Looked at once: the other features change it while they are asked. */
function now(ctx) {
  return ctx.there ??= { about: ctx.about, has: ctx.has ?? [], last: ctx.last ?? null, calendar: calendarOpen(), typed: ctx.typed,
    get apps() { try { return glassApps(ctx).store.list().filter((a) => !a.broken); } catch { return []; } } };
}
/** The first rule that knows this sentence. sure: only one that is sure. */
export function meaning(text, there, sure = false) {
  if (!text || text.length > LONGEST) return null;
  const said = { ...loosen(text), raw: String(text) };
  if (!said.s) return null;
  for (const area of AREAS) { const got = area.means(said, there); if (got && (!sure || got.sure)) return got; }
  return null;
}
// "OK." alone would sound as if that had stopped
const STILL = { en: '\nYour app is still being built. To end that, say: stop building the app.', zh: '\n你的应用还在制作。要停止，请说：停止制作应用。' };
const others = (ctx) => ctx.features.filter((f) => !f.talks && f.name !== 'builder');   // no app is ever built by a guess
/** Who does it: { feature, asked, ctx }, or null when no feature knows the plain words either. */
async function doer(got, ctx) {
  if (got.leave) return { ...got, do: 'leave', reply: `${got.reply}${ctx.maker?.jobs?.().some((j) => j.state === 'building') ? STILL[ctx.zh ? 'zh' : 'en'] : ''}` };
  if (got.tool) return { ...got };
  const plain = { ...ctx, text: got.say, typed: true };                   // typed: nothing in it can be misheard any more
  for (const feature of others(ctx)) { const asked = await feature.match?.(got.say, plain); if (asked) return { feature, asked, ctx: plain }; }
  return null;
}
const BUSY = ['steps', 'practice', 'interpreter'];                        // on the display: what is said is for them, whole
async function wanted(text, ctx, sure) {
  if (ctx.maker?.answering?.()) return null;                              // an app that is being made has asked something: this is the answer
  const there = now(ctx), order = async (part) => {
    const its = { ...ctx, text: part };
    for (const feature of others(ctx).filter((f) => !f.last && f.name !== 'kept')) { const asked = await feature.match?.(part, its); if (asked) return { feature, asked, ctx: its }; }
    const got = meaning(part, there);
    return got && !got.leave ? doer(got, ctx) : null;
  };
  if (sure && !BUSY.includes(there.about?.kind)) { const both = await twoWishes(text, order); if (both) return { both }; }
  const got = meaning(text, there, sure);
  return got && doer(got, ctx);
}
const run = async (it) => (it.feature ? it.feature.run(it.asked, it.ctx) : { reply: it.reply ?? '', ...(it.tool ? { tool: it.tool } : {}), ...(it.leave ? { leave: true } : {}) });

// Where the answers to several wishes go. One is on the display; a timer, a list and a time to work run on behind it.
const ALONE = 0, TOP = 1, READ = 2, BEHIND = { list: 3, focus: 4, timer: 5 };
const LAST = ['app', 'captions', 'interpreter', 'practice', 'stage', 'cards', 'steps'];      // these open something that waits for the wearer: only when the others are done
const place = ({ tool }) => (!tool ? READ : tool.kind === 'connect' ? ALONE : BEHIND[tool.kind] ?? TOP);        // connect: "Do this?", nothing may cover it
/** All the wishes of one sentence. One that fails does not stop the others: the reply says which it was. */
async function several(wishes, ctx) {
  const got = [], not = (it, why = '') => { it.failed = true; got.push({ it, reply: ctx.zh ? `没有做：${it.said}。${why || '请单独再说一次。'}` : `Not done: ${it.said}. ${why || 'Say it again on its own.'}` }); };
  const late = (it) => LAST.includes(it.feature?.name);
  for (const it of [...wishes.filter((w) => !late(w)), ...wishes.filter(late)]) {
    const has = (test) => got.some((g) => g.tool && test(g));
    if (late(it) && has((g) => place(g) === ALONE)) { not(it); continue; }
    try {
      const r = await run(it), { tool } = r;
      // two that need the display, or a second new list, which would take the place of the first
      if (tool && ((place(r) < READ && has((g) => place(g) < READ)) || (tool.kind === 'list' && tool.do === 'start' && has((g) => g.tool.kind === 'list')))) not(it);
      else if (tool?.kind === 'timer' && tool.do === 'tooLong') got.push({ it, reply: String(r.reply).split('\n')[0] });
      else got.push({ it, ...r });
    } catch (e) {
      if (ctx.cancel?.aborted) throw e;
      it.why = e; not(it, e.message);
    }
  }
  if (wishes.every((w) => w.failed && w.why)) throw wishes[0].why;
  got.sort((a, b) => wishes.indexOf(a.it) - wishes.indexOf(b.it));
  return got;
}
/** Timers that start together are one tool: "that's wrong" then takes back all of them (server.mjs). */
function together(got) {
  const starts = got.filter((g) => g.tool?.kind === 'timer' && g.tool.do === 'start');
  if (starts.length < 2) return got;
  const timers = starts.flatMap(({ tool }) => tool.timers ?? [{ seconds: tool.seconds, label: tool.label }]), one = { ...starts[0], reply: starts.map(brief).join(''), tool: { kind: 'timer', do: 'start', timers } };
  return got.filter((g) => !starts.includes(g) || g === starts[0]).map((g) => (g === starts[0] ? one : g));
}
/** A timer or a list that runs on behind what is read, in a few words over it: "Timer 10:00", "+ milk, eggs", "Packing list". */
function brief({ reply, tool }) {
  if (!['start', 'add'].includes(tool.do)) return '';
  if (tool.kind === 'list') return `${tool.do === 'start' && tool.title ? tool.title : `+ ${(tool.items ?? []).join(', ')}`}\n`;
  const lines = String(reply).split('\n').filter((l) => l && !/^[（(].*[）)]$/u.test(l));       // without "(Opens on the glasses.)"
  return tool.kind === 'timer' && lines.length ? `${lines.join('\n')}\n` : '';
}

const talk = {
  name: 'talk', talks: true,
  match: (text, ctx) => wanted(text, ctx, false),
  async run(asked, ctx) {
    if (!asked.both) return run(asked);
    const got = together(await several(asked.both, ctx)), top = Math.min(...got.map(place));
    // of two for the same tool the last one said is on top: "stop the timer and set one for ten minutes" is done in that order
    const main = top === READ ? null : got.filter((g) => place(g) === top).at(-1), read = got.filter((g) => !g.tool).map((g) => String(g.reply).trim()).filter(Boolean).join('\n\n');
    const lang = (tool) => ({ lang: ctx.lang, ...tool }), also = got.filter((g) => g.tool && g !== main).map((g) => ({ reply: g.reply, tool: lang(g.tool) })), over = also.map(brief).join('');
    const reply = [over.trim(), main && String(main.reply).trim(), read].filter(Boolean).join('\n\n');
    return { reply, ...(main ? { tool: main.tool } : {}), ...(also.length ? { also } : {}), ...(main && read ? { under: read } : {}) };
  },
};
export default talk;

/** Asked before all the others: only for what is surely meant, and for two wishes in one sentence. */
export const surely = { name: 'talk', talks: true, match: (text, ctx) => wanted(text, ctx, true), run: talk.run };

/** "Too long, mate" is "shorter": for server.mjs, which changes the last answer. */
export const againIn = (text, ctx) => (ctx.last?.answered ? answers.again({ ...loosen(text), raw: String(text) }, now(ctx)) : null);
/** "I meant Australia, the country": the question before this one as it was meant, or ''. */
export const putRightIn = (text, was) => (was ? answers.putRight({ ...loosen(text), raw: String(text) }, was) : '');
