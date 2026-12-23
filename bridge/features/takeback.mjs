// One rule for both languages. "算了", "never mind", "cancel that" drop what is not confirmed yet (a note or a reminder for
// another day that waits for its tap) and change nothing that is done: somebody who says it to themselves loses no list
// line and no timer. Only clear words ("take that back", "undo", "撤回", "撤销刚才的") take back the order just carried out,
// and never an older one: a timer or a list is put back the way "undo" does it (tool do: 'undo'), and so are a stopwatch
// and a count that were just started. After an answer of the AI the words are about the answer. server.mjs says what was
// just ordered: noteOrder. "…，算了" in one breath is calledoff.mjs.
import kept, { noteKept, withdrawNote } from './kept.mjs';
import { reminderDone, withdrawReminder } from './reminders.mjs';
import { pictureHeld } from './photo.mjs';
import { cancelWord, undoWord } from './calledoff.mjs';
import { UNDO, ZH_UNDO } from '../talk/timer.mjs';

const PHRASE = /^(?:(?:oh|ok|okay|no|nah|yeah|actually|wait|sorry|um+|uh+)[,.!\s]+|(?:哦|啊|哎呀?|嗯)[，,。\s]*)*(never ?mind|cancel that|forget that|scratch that|不用了|取消|撤回|撤销|撤銷|撤消|算了)(?: please)?[吧啦了]?[.!?。！？\s]*$/iu;
const JUST_NOW_MS = 3 * 60000;             // as long as the page holds what a tool did last (glasses/index.js)
const CLOSES = /^(?:never ?mind|不用了|算了)$/i;          // these may close without a word; the others ask for something to be undone
const MINE = ['timer', 'list', 'stopwatch', 'counter'];
const CHANGES = { timer: ['start', 'stop', 'pause', 'resume', 'restart', 'add', 'set', 'name', 'other'], list: ['start', 'add', 'change'] };

let just = null;                           // what the last sentence ordered: { at, feature, tools, before, has }, or null

/**
 * The one thing "undo" may take back: what the sentence just before really did. Every sentence that arrives takes it
 * (and so clears it), whoever answers; only a sentence that changed something puts one back (noteDeed, server.mjs).
 */
let lastDeed = null;
export function takeDeed() {
  const was = lastDeed && Date.now() - lastDeed.at <= JUST_NOW_MS ? lastDeed : null;
  lastDeed = null;
  return was;
}
export function noteDeed(tools) {
  const done = tools.filter((t) => !['show', 'undo'].includes(t.do));
  if (done.length) lastDeed = { at: Date.now(), kinds: [...new Set(done.map((t) => t.kind))] };
}

/** "undo", "put it back", "撤回", with "no," or "actually" before it. "put the milk back" is an order for a list. */
function asksBack(text) {
  const s = String(text ?? '').toLowerCase().replace(/[’‘]/g, "'").replace(/[.!?。！？\s]+$/u, '').replace(/^(?:(?:actually|no|nah|wait|oops|sorry|please|just|ok(?:ay)?|oh|um+)(?![\w'])[,.!\s]*|(?:不对|错了|等等|哎呀?)[，,。\s]*)+/u, '');
  if (/\bthe (?![\w' -]*timer)[\w' -]+ back$/.test(s)) return false;
  return Boolean(s) && (/^(?:scrap|bin|remove|delete) (?:that|it)$/.test(s) || UNDO.test(s) || ZH_UNDO.test(s) || /^(?:撤销|撤消|撤回)/u.test(s));
}

/** After every sentence. done: { feature, tools } of an order, or null for anything that was answered. */
export function noteOrder(done, ctx) {
  just = done?.tools.length ? { ...done, at: Date.now(), before: ctx.about?.last?.at, has: ctx.has ?? [] } : null;
}

// the orders that only a tap makes real: every word that calls something off drops these
const offer = (t) => t.kind === 'reminders' || t.kind === 'kept';
const reversible = (t) => MINE.includes(t.kind) || t.kind === 'reminders' || (t.kind === 'kept' && t.do === 'keep');

const SAY = {
  taken: ['Taken back.', '撤销了。'], back: ['Back as it was.', '已恢复。'], notSet: ['Not set.', '没有设置。'], stays: ['Not removed.', '没有删除。'],
  notKept: ['Not kept.', '没有记下。'], kept: ['It is already kept. To remove it, say "forget that".', '已经记下了。要删除，请说“忘掉这个”。'],
  set: ['That reminder is already set. To remove it, say "cancel the reminder" and what it is about.', '这个提醒已经设好了。要取消，请说“取消提醒”和提醒的内容。'],
  removed: ['That reminder is removed. To have it again, say the whole reminder.', '这个提醒已经取消了。要恢复，请把提醒再完整说一遍。'],
  cannot: ['That cannot be taken back.', '这个没法撤销。'], ok: ['OK.', '好的。'],
  unchanged: ['Nothing was changed.', '什么都没有改。'], justNow: ['Nothing was changed just now.', '刚才什么都没有改。'], timer: ['Nothing was changed. To stop the timer, say: stop the timer.', '什么都没有改。要停止计时器，请说“停止计时器”。'],
};

/** An order whose own words do it: what is on the display (steps, a focus session, an app) knows what "never mind" is to
 *  it, and "forget that" after a tap on "Keep this?" asks to forget the note (kept.mjs). */
const itsOwn = (tool, ctx, phrase) => (tool.kind === 'kept' ? tool.do === 'keep' && /^forget/i.test(phrase) && noteKept(ctx, tool.id) : !MINE.includes(tool.kind) && tool.kind !== 'reminders' && ctx.about?.kind === tool.kind);

/** What to do about one tool of the last order: { say, tool? }. */
function reverse(tool, ctx) {
  const { kind } = tool, last = ctx.about?.last;
  if (kind === 'reminders') {
    const was = withdrawReminder(tool.id);
    return { say: was === 'done' ? (tool.do === 'set' ? SAY.set : SAY.removed) : tool.do === 'set' ? SAY.notSet : SAY.stays };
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
  if (!ctx.tools) return null;
  const said = String(text ?? '').trim(), phrase = said.match(PHRASE)?.[1];
  // a timer was just changed with a list up, or the other way round: that is what comes back, whatever is on the display
  const did = ctx.lastDeed?.kinds?.length === 1 && ['timer', 'list'].includes(ctx.lastDeed.kinds[0]) ? ctx.lastDeed.kinds[0] : null;
  const shown = ['timer', 'list'].includes(ctx.about?.kind) ? ctx.about.kind : ctx.about?.last?.kind;
  if (did && ['timer', 'list'].includes(shown) && shown !== did && asksBack(said) && ctx.about?.last?.did !== 'rang') return { phrase: said, undo: true, nothing: true, back: did };
  // the sentence before did nothing: no rule, here or elsewhere, takes back something older
  if (ctx.lastDeed === null && asksBack(said) && !ctx.maker?.answering?.() && !['builder', 'did'].includes(ctx.about?.kind) && ctx.about?.last?.did !== 'rang') return { phrase: said, undo: true, nothing: true, gone: true };
  // "put it back" right after a note or a reminder is that one's, not the list's or the timer's behind it
  const undo = undoWord(said) || /^撤/u.test(phrase ?? '') || Boolean(just && Date.now() - just.at <= JUST_NOW_MS && asksBack(said) && !just.tools.some((t) => MINE.includes(t.kind)));
  if (!phrase && !undo && !cancelWord(said)) return null;
  if (ctx.about?.kind === 'did') return null;                             // the result card takes itself back (assistant.mjs)
  const about = ctx.about, fresh = just && Date.now() - just.at <= JUST_NOW_MS;
  // an app's question, and a timer that rings, come first
  if (ctx.maker?.answering?.() || about?.kind === 'builder' || about?.last?.did === 'rang') return null;
  if (just?.tools.some((t) => t.kind === 'reminders' && t.do === 'set' && reminderDone(t.id))) return null;
  // the sentence before changed something these words cannot take back (an app's note): nothing older is taken for it
  if (fresh && ['list', 'timer'].includes(about?.kind) && asksBack(said) && just.feature !== 'takeback' && !just.tools.some((t) => MINE.includes(t.kind) || t.kind === about?.kind) && !just.tools.every(reversible)) return { phrase: said, undo: true, nothing: true, cannot: true };
  // "take that back", "forget it" and the like: only for the order just given. Anything else has its own meaning for them
  if (!phrase && !(fresh && (just.feature === 'takeback' || (undo ? just.tools.every(reversible) : just.tools.some(offer))))) return null;
  const asked = { phrase: phrase ?? said, undo };
  if (fresh && just.feature === 'takeback') return { ...asked, nothing: true };     // said twice: nothing older
  if (fresh) return just.feature === 'builder' || just.tools.every((tool) => itsOwn(tool, ctx, asked.phrase)) ? null : asked;
  // nothing was just ordered
  if (pictureHeld() || kept.claims(text, ctx)) return null;                // "forget that" about a note just shown
  if (ctx.last?.answered) return ctx.last.ordered && undo ? null : { ...asked, nothing: true };       // "撤销" after an order with a question is that order's
  // "撤销" after a touch that changed something, which is not a new timer or line: the undo of talk/
  if (undo && about?.last && !['start', 'add', 'undo'].includes(about.last.did)) return null;
  const could = [undefined, ...MINE].includes(about?.kind) && (MINE.some((k) => ctx.has?.includes(k)) || MINE.includes(about?.kind) || MINE.includes(about?.last?.kind));
  return could ? { ...asked, nothing: true } : null;                               // no rule may take an older one for this
}

export default {
  name: 'takeback',
  match,
  onDisplay: (text, ctx) => Boolean(match(text, ctx)),                     // before the tool on the display, whose own "cancel" would take an older one
  forget() { just = null; },
  async run(asked, ctx) {
    const said = (say) => say[ctx.zh ? 1 : 0];
    const real = asked.nothing ? [] : just.tools.filter((t) => asked.undo || offer(t)).map((tool) => reverse(tool, ctx));
    if (asked.back) return { reply: said(SAY.back), tool: { kind: asked.back, do: 'undo' } };
    if (asked.cannot) return { reply: said(SAY.cannot) };
    if (asked.gone) {
      // lines of a list went a little earlier: offered back by a tap, never by itself
      const last = ctx.about?.last;
      if (last?.kind === 'list' && ['off', 'change'].includes(last.did) && Date.now() - last.at < 10 * 60000) return { reply: ctx.zh ? '要找回清单里的内容吗？在眼镜上轻点确认。' : 'Bring back what was taken off the list? Tap the glasses for yes.', tool: { kind: 'list', do: 'undo', ask: true } };
      return { reply: said(SAY.justNow) };
    }
    const nothing = !real.length;                                           // done already, and only "undo" takes that back
    const [first, ...rest] = real.filter((d) => d.tool);
    // "cancel that" with nothing just ordered: a bare "OK" would sound as if an older timer were gone
    if (nothing && !CLOSES.test(asked.phrase)) { return { reply: said((ctx.about?.timers ?? ctx.timers ?? []).length ? SAY.timer : SAY.unchanged) }; }
    const reply = nothing ? said(SAY.ok) : [...new Set(real.map((d) => said(d.say)))].join(' ');
    // once taken back, the same words again must not bring it back, nor reach an older one
    just = { at: Date.now(), feature: 'takeback', tools: [{ kind: 'kept', do: 'show' }], has: [] };
    if (!first) return { reply, ...(nothing || real.every((d) => d.say === SAY.ok) ? { leave: true } : {}) };
    return { reply, tool: first.tool, ...(rest.length ? { also: rest.map((d) => ({ reply, tool: { ...d.tool, lang: ctx.lang } })) } : {}) };
  },
};
