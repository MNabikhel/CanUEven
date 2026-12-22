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
async function wanted(text, ctx, sure) {
  if (ctx.maker?.answering?.()) return null;                              // an app that is being made has asked something: this is the answer
  const there = now(ctx), order = async (part) => {
    for (const feature of others(ctx).filter((f) => !f.last && f.name !== 'kept')) { const asked = await feature.match?.(part, ctx); if (asked) return { feature, asked, ctx: { ...ctx, text: part } }; }
    const got = meaning(part, there);
    return got && !got.leave ? doer(got, ctx) : null;
  };
  if (sure) { const both = await twoWishes(text, order); if (both) return { both }; }
  const got = meaning(text, there, sure);
  return got && doer(got, ctx);
}
const run = async (it) => (it.feature ? it.feature.run(it.asked, it.ctx) : { reply: it.reply ?? '', ...(it.tool ? { tool: it.tool } : {}), ...(it.leave ? { leave: true } : {}) });

const talk = {
  name: 'talk', talks: true,
  match: (text, ctx) => wanted(text, ctx, false),
  async run(asked, ctx) {
    if (!asked.both) return run(asked);
    // two wishes in one sentence: what is to be read stays on the display, the other runs behind it
    const all = [];
    for (const it of asked.both) all.push(it.question ? { question: it.question } : await run(it));
    const place = (r) => (r.question ? 0 : r.tool?.kind === 'app' ? 1 : r.tool ? (r.tool.kind === 'timer' ? 4 : 3) : 2);
    all.sort((a, b) => place(a) - place(b));
    const [first, then] = all, lang = (r) => (r.tool ? { ...r, tool: { lang: ctx.lang, ...r.tool } } : r);
    if (then.tool) return { ...first, ...(first.reply ? { reply: `${brief(then)}${first.reply}` } : {}), also: [lang(then)] };
    return first.question ? { ...first, before: then.reply } : { ...first, reply: `${first.reply}\n\n${then.reply}`, under: then.reply };
  },
};
/** The other wish in one line, over what is to be read. */
const brief = ({ reply, tool }) => (tool.kind === 'timer' ? `${String(reply).split('\n')[0]}\n\n` : '');
export default talk;

/** Asked before all the others: only for what is surely meant, and for two wishes in one sentence. */
export const surely = { name: 'talk', talks: true, match: (text, ctx) => wanted(text, ctx, true), run: talk.run };

/** "Too long, mate" is "shorter": for server.mjs, which changes the last answer. */
export const againIn = (text, ctx) => (ctx.last?.answered ? answers.again({ ...loosen(text), raw: String(text) }, now(ctx)) : null);
/** "I meant Australia, the country": the question before this one as it was meant, or ''. */
export const putRightIn = (text, was) => (was ? answers.putRight({ ...loosen(text), raw: String(text) }, was) : '');
