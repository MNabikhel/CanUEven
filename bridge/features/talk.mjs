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
//   timers    the timers that run, on the display or behind it: [{ label, seconds, paused }]
//   last      { text, timers, answered }: the question before this one, the timers it started, and is its answer there; or null
//   calendar  true for five minutes after an answer about the calendar
//   apps      the apps there are: [{ id, name, zh: { name } }]
// It answers null (not mine), or
//   { say }            the wish in words that a feature knows: "Set a timer for 20 minutes"
//   { reply }          only words: nothing is done
//   { tool, reply }    something for a tool on the glasses
//   { leave, reply }   nothing is wanted, or no more: the display goes back to the first screen, with this short line
//   sure: true         nobody else can mean something with this sentence: it is asked before the other features
// An ordinary question must never be taken for a wish (test/talk.test.mjs has hundreds). Whatever deletes, sends
// or costs something still asks: a rule may only say the words that make the feature ask.
import { stopped } from './basics.mjs';
import { loosen } from '../talk/words.mjs';
import * as redo from '../talk/redo.mjs';
import * as again from '../talk/again.mjs';
import * as timer from '../talk/timer.mjs';
import { savedStay } from './reminders.mjs';
import * as list from '../talk/list.mjs';
import * as steps from '../talk/steps.mjs';
import * as apps from '../talk/apps.mjs';
import * as calendar from '../talk/calendar.mjs';
import * as answers from '../talk/answers.mjs';
import * as more from '../talk/more.mjs';
import { inWords } from '../talk/times.mjs';
import { orderAndQuestion, twoOrders } from '../talk/two.mjs';
import { REMARK } from '../talk/answers.mjs';
import { calendarOpen } from './connect.mjs';
import { glassApps } from './glassapps.mjs';
import { toolOff, offSaid } from './off.mjs';
import { offerStated, another } from './stated-time.mjs';

const AREAS = [redo, again, answers, timer, steps, list, apps, calendar, more];
const LONGEST = 400;                       // characters: who talks longer than that does not want a timer

/** What is there while a sentence is said. Looked at once: the other features change it while they are asked. */
function now(ctx) {
  return ctx.there ??= { about: ctx.about, has: ctx.has ?? [], timers: ctx.about?.timers ?? ctx.timers ?? [], last: ctx.last ?? null, older: ctx.older, unplain: ctx.unplain, calendar: calendarOpen(), typed: ctx.typed,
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
/** "Pause the rice countdown" said again as "Pause the timer" has lost the name: with several that run, the one that was named is meant. */
function byName(asked, ctx) {
  const { timers } = now(ctx);
  if (asked?.kind !== 'timer' || !['stop', 'pause', 'resume', 'add'].includes(asked.do) || asked.name || asked.label || asked.all || timers.length < 2) return asked;
  const name = timer.pointedAt(ctx.text.toLowerCase(), timers);
  return name ? { ...asked, name } : asked;
}
/** Who does it: { feature, asked, ctx }, or null when no feature knows the plain words either. */
async function doer(got, ctx) {
  if (got.leave) return { ...got, do: 'leave', reply: `${got.reply}${ctx.maker?.jobs?.().some((j) => j.state === 'building') ? STILL[ctx.zh ? 'zh' : 'en'] : ''}` };
  if (got.tool || got.say === undefined) return { ...got, ctx };                  // nothing to ask a feature: a tool, or only words
  const plain = { ...ctx, text: got.say, typed: true };                   // typed: nothing in it can be misheard any more
  for (const feature of others(ctx)) { const asked = byName(await feature.match?.(got.say, plain), ctx); if (asked && !(feature.name === 'steps' && asked.do === 'ask')) return { feature, asked, ctx: plain, ...(got.redo ? { redo: got.say } : {}) }; }      // "ask" about the step: no rule knew it
  return null;
}
const BUSY = ['steps', 'practice', 'interpreter'];                        // on the display: what is said is for them, whole
async function wanted(text, ctx, sure) {
  if (ctx.maker?.answering?.()) return null;                              // an app that is being made has asked something: this is the answer
  const there = now(ctx), order = async (part) => {
    const its = { ...ctx, text: part };
    for (const feature of others(ctx).filter((f) => !f.last && f.name !== 'kept' && f.name !== 'hears' && f.name !== 'keptWords')) { const asked = await feature.match?.(part, its); if (asked) return { feature, asked, ctx: its }; }
    // a half that only says "we are out of milk" is no order: the timer beside it is still set
    const got = !REMARK.test(part.trim()) && !/^(?:oh |so )?(?:we|i)(?:'re|'m| are| am) (?:\w+ ){0,2}?(?:out of|outta|low on) /i.test(part.trim()) && meaning(part, there);   // "never mind, tell me ..." waves a thing off
    return got && !got.leave ? doer(got, ctx) : null;
  };
  if (sure && !BUSY.includes(there.about?.kind)) { const hears = (part) => ctx.features.find((f) => f.name === 'hears')?.match(part, { ...ctx, text: part });
    // two orders beside the question are done as they are when they are said without it (assistant.mjs, several)
    const both = async (part) => {
      const its = { ...ctx, text: part }, feature = ctx.features.find((f) => f.name === 'assistant' && !f.last && f.onDisplay);
      const asked = feature && !await wanted(part, its, true) && await feature.match(part, its);
      return asked?.steps ? { feature, asked, ctx: its } : null;
    };
    const two = await orderAndQuestion(text, order, hears, both); if (two) return { two }; }
  // "the stew could do with another quarter of an hour": the stew's timer, when one runs
  const longer = another(text, there.timers);
  if (longer) {                                        // the amount and the timer are said back, so that a wrong one is seen
    const reply = ctx.zh ? `给${longer.name}加${inWords(longer.seconds, true)}。`
      : `${inWords(longer.seconds).replace(/^1 minutes/, '1 minute').replace(/^(\d+) /, '$1 more ')} for ${longer.name}.`;
    return doer({ whole: true, tool: { kind: 'timer', do: 'add', ...longer }, reply }, ctx);
  }
  let got = meaning(text, there, sure);
  // "cancel timer 930" is never read as a timer to start (features/basics.mjs answers it)
  if (got && stopped(text) && ((got.tool?.kind === 'timer' && got.tool.do === 'start') || /^set a\b|计时|后提醒我|計時/iu.test(got.say ?? ''))) got = null;
  // with a picture held, what ends it is the picture's (features/photo.mjs, asked after this one)
  const photo = got && await ctx.features.find((f) => f.name === 'photo')?.match(text, ctx);
  if (photo && photo.do !== 'ask') return null;
  // a rule that does one half of "set a timer and add milk" loses the other: the assistant's, or the model's, whole
  // after "make a list:" every comma is between two lines of it, also before "pay" or "call"
  const offer = (it) => offerStated(text, it, ctx, there.timers, !toolOff(ctx, { kind: 'timer', do: 'start' }));
  // only said how long it takes: offered to be tapped, not started. A card for what would start nothing comes after all others
  if (!got) return sure ? null : offer(null);
  if (!got.whole && !/^(?:please )?(?:make|start|create)(?: me)? (?:a|my) [\w -]{0,20}list ?:/i.test(text) && !BUSY.includes(there.about?.kind) && await twoOrders(text, order)) return null;
  const it = await doer(got, ctx), card = it && await offer(it);
  if (card !== it) return card;
  // not ours when the feature does the very same with the sentence as it was said
  if (sure && !got.whole && it?.feature && JSON.stringify(await it.feature.match?.(text, ctx)) === JSON.stringify(it.asked)) return null;
  return it;
}
const run = async (it) => (toolOff(it.ctx, it.tool) ? offSaid(it.ctx, toolOff(it.ctx, it.tool)) : it.feature ? it.feature.run(it.asked, it.ctx) : withStay(it));
async function withStay({ reply = '', tool, leave, ctx }) {
  const stays = await savedStay(tool, ctx);
  return { reply: stays ? `${stays}\n${reply}` : reply, ...(tool ? { tool: stays ? { ...tool, stays } : tool } : {}), ...(leave ? { leave: true } : {}) };
}

// A timer or a list runs on behind what is read, with a few words over the answer: "Timer 10:00", "+ milk, eggs".
const quiet = ({ tool }) => (tool?.kind === 'timer' && tool.do === 'start') || (tool?.kind === 'list' && ['start', 'add'].includes(tool.do));
function brief({ reply, tool }) {
  if (tool.kind === 'list') return tool.do === 'start' && tool.title ? tool.title : `+ ${(tool.items ?? []).join(', ')}`;
  return String(reply).split('\n').filter((l) => l && !/^[（(].*[）)]$/u.test(l)).join('\n');       // without "(Opens on the glasses.)"
}

const talk = {
  name: 'talk', talks: true,
  match: (text, ctx) => wanted(text, ctx, false),
  /** For an order with a question: ask is the question, which the computer answers afterwards. under: the order
   *  takes the display, and the answer is what is there when it leaves. */
  async run(asked, ctx) {
    if (!asked.two) return run(asked);
    const got = await run(asked.two.order), ask = asked.two.question;
    if (!got.tool) return { ...got, ask };
    const tool = { lang: ctx.lang, ...got.tool };
    return quiet(got) ? { reply: brief(got), also: [{ reply: got.reply, tool }], ask } : { ...got, tool, ask, under: true };
  },
};
export default talk;

/** Asked before all the others: only for what is surely meant, and for two wishes in one sentence. */
export const surely = { name: 'talk', talks: true, match: (text, ctx) => wanted(text, ctx, true), run: talk.run };

/** "Too long, mate" is "shorter": for server.mjs, which changes the last answer. */
export const againIn = (text, ctx) => (ctx.last?.answered ? answers.again({ ...loosen(text), raw: String(text) }, now(ctx)) : null);
/** "I meant Australia, the country": the question before this one as it was meant, or ''. */
export const putRightIn = (text, was) => (was ? answers.putRight({ ...loosen(text), raw: String(text) }, was) : '');
