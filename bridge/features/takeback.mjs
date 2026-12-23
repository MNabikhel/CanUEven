// "Never mind", "cancel that", "scratch that", "不用了", "撤销": said right after an order, they take back that one order and
// never an older one. After an answer of the AI they are about the answer and change nothing. A timer or a list is put back
// the way "undo" does it (tool do: 'undo'), and so are a stopwatch and a count that were just started; what still waits for
// its tap (a note, a reminder for another day) is dropped. server.mjs says what was just ordered: noteOrder.
// After a sentence an app was given without being opened (hears.mjs), these and "take that back" do what "Up: undo" does.
// After a question, "take that back" and "undo" remove nothing.
import kept, { noteKept, withdrawNote } from './kept.mjs';
import { reminderDone, withdrawReminder } from './reminders.mjs';
import { pictureHeld } from './photo.mjs';
import { takeHeard } from './hears.mjs';

const PHRASE = /^(?:(?:oh|ok|okay|no|nah|yeah|actually|wait|sorry|um+|uh+)[,.!\s]+|(?:哦|啊|哎呀?|嗯)[，,。\s]*)*(never ?mind|cancel that|forget that|scratch that|不用了|取消|撤销|撤銷|撤消|算了)(?: please)?[吧啦了]?[.!?。！？\s]*$/iu;
const BACK = /^(?:(?:oh|ok|okay|no|nah|yeah|actually|wait|sorry|um+|uh+)[,.!\s]+|(?:哦|啊|哎呀?|嗯)[，,。\s]*)*(take (?:that|it|this) back|scrap (?:that|it|this)|undo(?: (?:that|it|this))?|撤回|(?:撤销|撤銷|撤回|取消)(?:刚才|剛才)的)(?: please)?[吧啦了]?[.!?。！？\s]*$/iu;    // only after an app's addition, or a question
const JUST_NOW_MS = 3 * 60000;             // as long as the page holds what a tool did last (glasses/index.js)
const CLOSES = /^(?:never ?mind|不用了|算了)$/i;          // these may close without a word; the others ask for something to be undone
const MINE = ['timer', 'list', 'stopwatch', 'counter'];
const CHANGES = { timer: ['start', 'stop', 'pause', 'resume', 'restart', 'add', 'set', 'name', 'other'], list: ['start', 'add', 'change'] };

let just = null;                           // what the last sentence ordered: { at, feature, tools, before, has }, or null
let asked;                                 // when the last sentence was a question: the tools' last change as it was then

/** After every sentence. done: { feature, tools } of an order, or null for anything that was answered. */
export function noteOrder(done, ctx) {
  asked = done ? undefined : ctx?.about?.last?.at;
  just = done?.tools.length ? { ...done, at: Date.now(), before: ctx.about?.last?.at, has: ctx.has ?? [] } : null;
}

const SAY = {
  taken: ['Taken back.', '撤销了。'], back: ['Back as it was.', '已恢复。'], notSet: ['Not set.', '没有设置。'], stays: ['Not removed.', '没有删除。'],
  notKept: ['Not kept.', '没有记下。'], kept: ['It is already kept. To remove it, say "forget that".', '已经记下了。要删除，请说“忘掉这个”。'],
  set: ['That reminder is already set. To remove it, say "cancel the reminder" and what it is about.', '这个提醒已经设好了。要取消，请说“取消提醒”和提醒的内容。'],
  cannot: ['That cannot be taken back.', '这个没法撤销。'], ok: ['OK.', '好的。'],
  unchanged: ['Nothing was changed.', '什么都没有改。'], notBack: ['Not taken back. Open the app to see.', '没有撤回。请打开应用看看。'], none: ['There is nothing to take back.', '没有可以撤销的。'], timer: ['Nothing was changed. To stop the timer, say: stop the timer.', '什么都没有改。要停止计时器，请说“停止计时器”。'],
};

/** An order whose own words do it: what is on the display (steps, a focus session, an app) knows what "never mind" is to
 *  it, and "forget that" after a tap on "Keep this?" asks to forget the note (kept.mjs). */
const itsOwn = (tool, ctx, phrase) => (tool.kind === 'kept' ? tool.do === 'keep' && /^forget/i.test(phrase) && noteKept(ctx, tool.id) : !MINE.includes(tool.kind) && tool.kind !== 'reminders' && ctx.about?.kind === tool.kind);

/** What to do about one tool of the last order: { say, tool? }. */
function reverse(tool, ctx) {
  const { kind } = tool, last = ctx.about?.last;
  if (kind === 'reminders') {
    const was = withdrawReminder(tool.id);
    return { say: was === 'done' ? SAY.set : tool.do === 'set' ? SAY.notSet : SAY.stays };
  }
  if (kind === 'kept' && tool.do === 'keep') {
    return { say: withdrawNote(ctx, tool.id) === 'gone' ? SAY.notKept : SAY.kept };
  }
  if (kind === 'kept') return { say: SAY.ok };                               // only shown, or "Forget this?" which is left
  if (CHANGES[kind]) {
    if (tool.do === 'show') return { say: SAY.ok };
    // the page says what it did last: nothing new there means that the order changed nothing
    const changed = CHANGES[kind].includes(tool.do) && last?.kind === kind && last.at !== just.before
      && (tool.do === 'other' || tool.do === 'change' ? last.did !== 'undo' : last.did === tool.do);
    return changed ? { say: SAY.back, tool: { kind, do: 'undo' } } : { say: SAY.cannot };
  }
  if (kind === 'stopwatch' || kind === 'counter') {
    if (tool.do === 'show') return { say: SAY.ok };
    const started = !just.has.includes(kind) && (kind === 'stopwatch' ? ['start', 'new', 'resume'].includes(tool.do) : tool.do === 'start' || (tool.do === 'add' && tool.by > 0));
    return started ? { say: SAY.taken, tool: { kind, do: 'undo' } } : { say: SAY.cannot };
  }
  return { say: SAY.cannot };
}

function match(text, ctx) {
  const said = String(text ?? '').trim(), heard = just?.feature === 'hears' || Boolean(just?.heard);
  const phrase = ctx.tools && (said.match(PHRASE)?.[1] ?? said.match(BACK)?.[1]);
  if (!phrase) return null;
  const back = BACK.test(said) || /^撤/u.test(phrase);                   // it asks for a change to be undone
  if (ctx.about?.kind === 'did') return null;                             // the result card takes itself back (assistant.mjs)
  const about = ctx.about, undo = /^撤/u.test(phrase);
  // an app's question, and a timer that rings, come first
  if (ctx.maker?.answering?.() || about?.kind === 'builder' || about?.last?.did === 'rang') return null;
  if (just?.tools.some((t) => t.kind === 'reminders' && t.do === 'set' && reminderDone(t.id))) return null;
  if (just?.feature === 'takeback' && Date.now() - just.at <= JUST_NOW_MS) return { nothing: true, phrase };       // said twice: nothing older
  if (just?.feature === 'hears') {
    if (Date.now() - just.at <= JUST_NOW_MS) return { heard: true };
    if (!CLOSES.test(phrase)) return { heard: true, late: true };          // too long ago: said, and never a bare "OK"
  }
  // after only a question, unless a touch changed something since: a list or timer from before it stays
  const touched = about?.last && about.last.at !== asked;
  if (!just && back && ctx.last?.answered && !ctx.last.ordered && !touched && [undefined, ...MINE].includes(about?.kind)) return { nothing: true, phrase, none: true };
  // "undo" and "take that back" are otherwise for the rules that had them
  // "scrap that" right after a line was added to a list takes it back too, and is not left to the model
  const added = /^scrap/i.test(phrase) && Boolean(just?.tools.every((t) => t.kind === 'list' && t.do !== 'show'));
  if (!heard && !PHRASE.test(said) && !added) return null;
  if (just && Date.now() - just.at <= JUST_NOW_MS) return just.feature === 'builder' || just.tools.every((tool) => itsOwn(tool, ctx, phrase)) ? null : {};
  // nothing was just ordered
  if (pictureHeld() || kept.claims(text, ctx)) return null;                // "forget that" about a note just shown
  if (ctx.last?.answered) return ctx.last.ordered && undo ? null : { nothing: true, phrase };       // "撤销" after an order with a question is that order's
  // "撤销" after a touch that changed something, which is not a new timer or line: the undo of talk/
  if (undo && about?.last && !['start', 'add', 'undo'].includes(about.last.did)) return null;
  const could = [undefined, ...MINE].includes(about?.kind) && (MINE.some((k) => ctx.has?.includes(k)) || MINE.includes(about?.kind) || MINE.includes(about?.last?.kind));
  return could ? { nothing: true, phrase } : null;                                 // no rule may take an older one for this
}

export default {
  name: 'takeback',
  match,
  onDisplay: (text, ctx) => Boolean(match(text, ctx)),                     // before the tool on the display, whose own "cancel" would take an older one
  forget() { just = null; },
  async run(asked, ctx) {
    const said = (say) => say[ctx.zh ? 1 : 0];
    if (asked.heard) {
      const got = asked.late ? { ok: false } : await takeHeard(ctx);
      just = { at: Date.now(), feature: 'takeback', heard: true, tools: [{ kind: 'kept', do: 'show' }], has: [] };
      if (!got.ok) return { reply: said(got.nothing ? SAY.unchanged : SAY.notBack) };
      return { reply: said(SAY.taken), tool: { kind: 'app', do: 'visit', app: got.app, view: got.view, changed: true } };
    }
    if (asked.none) {
      just = { at: Date.now(), feature: 'takeback', heard: true, tools: [{ kind: 'kept', do: 'show' }], has: [] };     // said twice: still nothing
      return { reply: said(SAY.none) };
    }
    const real = asked.nothing ? [] : just.tools.map((tool) => reverse(tool, ctx));
    const [first, ...rest] = real.filter((d) => d.tool);
    // "cancel that" with nothing just ordered: a bare "OK" would sound as if an older timer were gone
    if (asked.nothing && !CLOSES.test(asked.phrase)) { return { reply: said((ctx.about?.timers ?? ctx.timers ?? []).length ? SAY.timer : SAY.unchanged) }; }
    const reply = asked.nothing ? said(SAY.ok) : [...new Set(real.map((d) => said(d.say)))].join(' ');
    // once taken back, the same words again must not bring it back, nor reach an older one
    just = { at: Date.now(), feature: 'takeback', tools: [{ kind: 'kept', do: 'show' }], has: [] };
    if (!first) return { reply, ...(asked.nothing || real.every((d) => d.say === SAY.ok) ? { leave: true } : {}) };
    return { reply, tool: first.tool, ...(rest.length ? { also: rest.map((d) => ({ reply, tool: { ...d.tool, lang: ctx.lang } })) } : {}) };
  },
};
