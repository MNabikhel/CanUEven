// One rule for both languages. "算了", "never mind", "cancel that" drop what is not confirmed yet (a note or a reminder for
// another day that waits for its tap) and change nothing that is done: somebody who says it to themselves loses no list
// line and no timer. Only clear words ("take that back", "undo", "撤回", "撤销刚才的") take back the order just carried out,
// and never an older one: a timer or a list is put back the way "undo" does it (tool do: 'undo'), and so are a stopwatch
// and a count that were just started. After an answer of the AI the words are about the answer. server.mjs says what was
// just ordered: noteOrder. "…，算了" in one breath is calledoff.mjs.
// After a sentence an app was given without being opened (hears.mjs), the clear words (and "scrap that") do what
// "Up: undo" does, and the others drop only what still waits for its tap. After only a question nothing is removed.
import { phonePage } from '../lib.mjs';
import { glassApps } from './glassapps.mjs';
import kept, { noteKept, withdrawNote } from './kept.mjs';
import { reminderDone, withdrawReminder } from './reminders.mjs';
import { pictureHeld } from './photo.mjs';
import { takeHeard } from './hears.mjs';
import { noteThing } from './thread.mjs';
import { cancelWord, undoWord, thatOneNotWanted } from './calledoff.mjs';
import { UNDO, ZH_UNDO } from '../talk/timer.mjs';

const PHRASE = /^(?:(?:oh|ok|okay|no|nah|yeah|actually|wait|sorry|um+|uh+)[,.!\s]+|(?:哦|啊|哎呀?|嗯)[，,。\s]*)*(never ?mind|cancel that|forget that|scratch that|不用了|取消|撤回|撤销|撤銷|撤消|收回|复原|復原|算了)(?: please)?[吧啦了]?[.!?。！？\s]*$/iu;
const BACK = /^(?:(?:oh|ok|okay|no|nah|yeah|actually|wait|sorry|um+|uh+)[,.!\s]+|(?:哦|啊|哎呀?|嗯)[，,。\s]*)*(scrap (?:that|it|this))(?: please)?[.!?。！？\s]*$/iu;    // only after an app's addition, or a question
const JUST_NOW_MS = 3 * 60000;             // as long as the page holds what a tool did last (glasses/index.js)
const CLOSES = /^(?:never ?mind|不用了|算了)$/i;          // these may close without a word; the others ask for something to be undone
const MINE = ['timer', 'list', 'stopwatch', 'counter'];
const CHANGES = { timer: ['start', 'stop', 'pause', 'resume', 'restart', 'add', 'set', 'name', 'other'], list: ['start', 'add', 'change'] };

// Each phone has its own (phonePage in lib.mjs), the last few of them:
//   just: what its last sentence ordered: { at, feature, tools, before, has }, or null
//   lastAsked: when its last sentence was a question: the tools' last change as it was then
//   deed: what its last sentence really did (takeDeed, noteDeed)
const PHONES = 8, phones = new Map();
const mine = () => phones.get(phonePage()) ?? { just: null };
function keep(more) {
  const now = { ...mine(), ...more };
  phones.delete(phonePage());                                              // the one used longest ago goes first
  phones.set(phonePage(), now);
  if (phones.size > PHONES) phones.delete(phones.keys().next().value);
}

/**
 * The one thing "undo" may take back: what this phone's sentence just before really did. Every sentence that arrives takes it
 * (and so clears it), whoever answers; only a sentence that changed something puts one back (noteDeed, server.mjs).
 */
export function takeDeed() {
  const { deed } = mine(), was = deed && Date.now() - deed.at <= JUST_NOW_MS ? deed : null;
  keep({ deed: null });
  return was;
}
export function noteDeed(tools) {
  const done = tools.filter((t) => !['show', 'undo'].includes(t.do));
  if (done.length) keep({ deed: { at: Date.now(), kinds: [...new Set(done.map((t) => t.kind))] } });
}

/** "undo", "put it back", "撤回", with "no," or "actually" before it. "put the milk back" is an order for a list. */
function asksBack(text) {
  const s = String(text ?? '').toLowerCase().replace(/[’‘]/g, "'").replace(/[.!?。！？\s]+$/u, '').replace(/^(?:(?:actually|no|nah|wait|oops|sorry|please|just|ok(?:ay)?|oh|um+)(?![\w'])[,.!\s]*|(?:不对|错了|等等|哎呀?)[，,。\s]*)+/u, '');
  if (/\bthe (?![\w' -]*timer)[\w' -]+ back$/.test(s)) return false;
  return Boolean(s) && (/^(?:scrap|bin|remove|delete) (?:that|it)$/.test(s) || UNDO.test(s) || ZH_UNDO.test(s) || /^(?:撤销|撤消|撤回)/u.test(s));
}

/** After every sentence. done: { feature, tools } of an order, or null for anything that was answered. */
export function noteOrder(done, ctx) {
  noteThing(done, ctx);                                                    // thread.mjs: what "it" means next
  // the same lines taken off a second time change nothing: "undo" is still for the time they went
  const offOnly = (order) => (order?.tools.length === 1 && order.tools[0].kind === 'list' && order.tools[0].do === 'change' && Object.keys(order.tools[0]).every((k) => ['kind', 'do', 'off', 'lang'].includes(k)) ? order.tools[0].off : null);
  const again = offOnly(done), first = offOnly(mine().just);
  if (again && first && again.every((x) => first.includes(x))) return;
  // a sentence an app was given counts also when nothing came of it (not saved): "take it back" is about that one
  keep({ lastAsked: done ? undefined : ctx?.about?.last?.at,
    just: done && (done.tools.length || done.feature === 'hears') ? { ...done, at: Date.now(), before: ctx.about?.last?.at, has: ctx.has ?? [] } : null });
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
  lines: ['Nothing was changed. To take it back, say: undo.', '什么都没有改。要撤回，请说：撤销。'],
  unchanged: ['Nothing was changed.', '什么都没有改。'], notBack: ['Not taken back. Open the app to see.', '没有撤回。请打开应用看看。'], tap: ['A tap in an app cannot be taken back by voice.', '在应用里轻点做的事，不能用语音撤销。'], step: ['To go back a step, swipe up.', '要回到上一步，请向上滑动。'], none: ['There is nothing to take back.', '没有可以撤销的。'], justNow: ['Nothing was changed just now.', '刚才什么都没有改。'], timer: ['Nothing was changed. To stop the timer, say: stop the timer.', '什么都没有改。要停止计时器，请说“停止计时器”。'],
};

/** An order whose own words do it: what is on the display (steps, a focus session, an app) knows what "never mind" is to
 *  it, and "forget that" after a tap on "Keep this?" asks to forget the note (kept.mjs). */
const itsOwn = (tool, ctx, phrase) => (tool.kind === 'kept' ? tool.do === 'keep' && /^forget/i.test(phrase) && noteKept(ctx, tool.id) : !MINE.includes(tool.kind) && tool.kind !== 'reminders' && ctx.about?.kind === tool.kind);

/** What to do about one tool of the last order: { say, tool? }. */
function reverse(tool, ctx, just, phrase) {
  const { kind } = tool, last = ctx.about?.last;
  if (kind === 'reminders') {
    const was = withdrawReminder(tool.id);
    return { say: was === 'done' ? (tool.do === 'set' ? SAY.set : SAY.removed) : tool.do === 'set' ? SAY.notSet : SAY.stays };
  }
  if (kind === 'kept' && tool.do === 'keep') {
    return { say: withdrawNote(ctx, tool.id) === 'gone' ? SAY.notKept : SAY.kept };
  }
  if (kind === 'kept') return { say: /^forget/i.test(phrase) ? SAY.unchanged : SAY.ok };   // only shown, or "Forget this?" which is left: nothing was forgotten
  if (CHANGES[kind]) {
    if (tool.do === 'show') return { say: SAY.ok };
    // the page says what it did last: nothing new there means that the order changed nothing
    const changed = CHANGES[kind].includes(tool.do) && last?.kind === kind && last.at !== just.before
      && (tool.do === 'other' || tool.do === 'change' ? last.did !== 'undo' : last.did === tool.do);
    // a new timer or line is taken back: in Chinese 恢复 would say that it is there again
    return changed ? { say: (last.did === 'start' || (kind === 'list' && last.did === 'add') ? [SAY.back[0], '已撤回。'] : SAY.back), tool: { kind, do: 'undo' } } : { say: SAY.cannot };
  }
  if (kind === 'stopwatch' || kind === 'counter') {
    if (tool.do === 'show') return { say: SAY.ok };
    const started = !just.has.includes(kind) && (kind === 'stopwatch' ? ['start', 'new', 'resume'].includes(tool.do) : tool.do === 'start' || (tool.do === 'add' && tool.by > 0));
    return started ? { say: SAY.taken, tool: { kind, do: 'undo' } } : { say: SAY.cannot };
  }
  return { say: SAY.cannot };
}

function match(text, ctx) {
  // at "Delete the list?" these answer the question, which talk/timer.mjs does: nothing has been deleted yet
  if (ctx.about?.asking === 'change' && /^(?:(?:no|oh|wait|actually)[, ]+)?(?:undo(?: (?:that|it))?|撤销|撤回)[.!。！]*$/iu.test(text.trim())) return null;
  if (!ctx.tools) return null;
  const { just, lastAsked } = mine();
  let said = String(text ?? '').trim();
  if (thatOneNotWanted(said) && just && Date.now() - just.at <= JUST_NOW_MS) said = '撤回';   // with nothing just done, it means nothing here
  const phrase = said.match(PHRASE)?.[1] ?? (undoWord(said) && /\p{Script=Han}/u.test(said) ? '撤回' : undefined), scrap = BACK.test(said);
  const wants = (undoWord(said) || asksBack(said) || /^撤/u.test(said)) && !ctx.maker?.answering?.();
  // "undo" after one was removed that way brings it back
  const gave = just?.feature === 'takeback' && Date.now() - just.at <= JUST_NOW_MS ? just.tools.find((x) => x.redo) : null;
  if (gave && (undoWord(said) || asksBack(said))) return { phrase: said, back: gave.redo };
  // the last change of the open app was a tap: nothing older is taken for it, neither a list line nor a change to the app
  if (wants && ctx.about?.kind === 'app' && glassApps(ctx).runner.tappedAt(ctx.about.id) > (just?.at ?? 0)) return { phrase: said, undo: true, cannot: 'tap' };
  // a step has its own way back
  if (wants && ctx.about?.kind === 'steps' && !(just && Date.now() - just.at <= JUST_NOW_MS && just.tools.some((t) => t.kind !== 'steps' && t.kind !== 'kept'))) return { phrase: said, undo: true, cannot: 'step' };
  // something done at a service (a task added, a light switched) is not taken back by words: said, and nothing older is taken for it
  if (just && Date.now() - just.at <= JUST_NOW_MS && just.tools.some((t) => t.kind === 'connect') && asksBack(said) && !ctx.maker?.answering?.()) return { phrase: said, undo: true, cannot: true };
  // a timer was just changed with a list up, or the other way round: that is what comes back, whatever is on the display
  const did = ctx.lastDeed?.kinds?.length === 1 && ['timer', 'list'].includes(ctx.lastDeed.kinds[0]) ? ctx.lastDeed.kinds[0] : null;
  const shown = ['timer', 'list'].includes(ctx.about?.kind) ? ctx.about.kind : ctx.about?.last?.kind;
  if (did && ['timer', 'list'].includes(shown) && shown !== did && asksBack(said) && ctx.about?.last?.did !== 'rang') {
    // nothing changed with that sentence: said so, and no other rule may then take an older one
    return ctx.about?.last?.at === just?.before ? { phrase: said, undo: true, nothing: true, gone: true } : { phrase: said, undo: true, nothing: true, back: did };
  }
  // a timer changed a moment ago and nothing done since: still taken back after a sentence that only asked something or was refused.
  // Not a new timer: after only a question nothing is removed
  if (ctx.lastDeed === null && !(just?.feature === 'hears' || just?.heard) && asksBack(said) && ctx.about?.last?.kind === 'timer' && ['stop', 'add', 'set', 'pause', 'resume', 'restart'].includes(ctx.about.last.did) && Date.now() - ctx.about.last.at < JUST_NOW_MS) return { phrase: said, undo: true, nothing: true, back: 'timer' };
  // the sentence before did nothing: no rule, here or elsewhere, takes back something older
  // (not after an app was given a sentence: "never mind" kept it, and "take that back" is still about it)
  // after only a question, with nothing touched since, the rule further down says that there is nothing to take back
  const onlyAsked = !just && ctx.last?.answered && !ctx.last.ordered && !(ctx.about?.last && ctx.about.last.at !== lastAsked) && [undefined, ...MINE].includes(ctx.about?.kind)
    && (scrap || undoWord(said) || said.startsWith('撤'));
  // after "scratch that" was answered with "say: undo", that "undo" takes the added lines off
  const told = /\bscratch that\b/i.test(ctx.last?.text ?? '') && Boolean(just?.tools.length && just.tools.every((t) => t.kind === 'list'));
  if (ctx.lastDeed === null && !told && !onlyAsked && !(just?.feature === 'hears' || just?.heard) && asksBack(said) && !ctx.maker?.answering?.() && !['builder', 'did'].includes(ctx.about?.kind) && ctx.about?.last?.did !== 'rang') return { phrase: said, undo: true, nothing: true, gone: true };
  // "scrap that" right after a line was added to a list takes it back too, and is not left to the model
  const added = scrap && /\bscrap\b/i.test(said) && Boolean(just?.tools.length && just.tools.every((t) => t.kind === 'list' && t.do !== 'show'));
  // "put it back" right after a note or a reminder is that one's, not the list's or the timer's behind it
  const undo = undoWord(said) || /^撤/u.test(phrase ?? '') || Boolean(just && Date.now() - just.at <= JUST_NOW_MS && asksBack(said) && !just.tools.some((t) => MINE.includes(t.kind))) || added;
  // "cancel that" right after a timer, a reminder or lines of a list takes those back, and says which
  const set = just && Date.now() - just.at <= JUST_NOW_MS && just.tools.length === 1 && just.tools[0].kind === 'timer' && just.tools[0].do === 'start' && !just.tools[0].corrected ? just.tools[0] : null;
  if (set && ctx.about?.kind !== 'did' && ctx.about?.last?.did !== 'rang' && /(?:cancel|forget) that(?: reminder)?(?: please)?[.!]*$|取消(?:这个|這個)/i.test(said)) return { phrase: said, remind: set };
  const lines = just && Date.now() - just.at <= JUST_NOW_MS && just.tools.length === 1 && just.tools[0].kind === 'list' && ['add', 'change'].includes(just.tools[0].do) ? just.tools[0] : null;
  const newLines = lines && !lines.off?.length && !lines.tick?.length && !lines.untick?.length ? lines.add ?? lines.items : null;
  if (newLines?.length && ctx.about?.kind !== 'did' && ctx.about?.last?.did !== 'rang' && /(?:cancel|forget) that(?: reminder)?(?: please)?[.!]*$|取消(?:这个|這個)/i.test(said)) return { phrase: said, newLines };
  if (!phrase && !undo && !scrap && !cancelWord(said)) return null;
  if (ctx.about?.kind === 'did') return null;                             // the result card takes itself back (assistant.mjs)
  const about = ctx.about, fresh = just && Date.now() - just.at <= JUST_NOW_MS;
  // an app's question, and a timer that rings, come first
  if (ctx.maker?.answering?.() || about?.kind === 'builder' || about?.last?.did === 'rang') return null;
  if (just?.tools.some((t) => t.kind === 'reminders' && t.do === 'set' && reminderDone(t.id))) return null;
  const asked = { phrase: phrase ?? said, undo };
  if (just?.feature === 'hears') {
    if (fresh) return { ...asked, heard: true, undo: undo || scrap };
    if (undo || scrap) return { ...asked, heard: true, late: true, undo: true };     // too long ago: said, and never a bare "OK"
  }
  // after only a question, unless a touch changed something since: a list or timer from before it stays
  const touched = about?.last && about.last.at !== lastAsked;
  if (!just && (undo || scrap) && ctx.last?.answered && !ctx.last.ordered && !touched && [undefined, ...MINE].includes(about?.kind)) return { ...asked, nothing: true, none: true };
  // "scrap that" right after a line was added to a list takes it back too, and is not left to the model
  if (scrap && fresh && just.tools.every((t) => t.kind === 'list' && t.do !== 'show')) return { ...asked, undo: true };
  // the sentence before changed something these words cannot take back (an app's note): nothing older is taken for it
  if (fresh && ['list', 'timer'].includes(about?.kind) && asksBack(said) && just.feature !== 'takeback' && !just.tools.some((t) => MINE.includes(t.kind) || t.kind === about?.kind) && !just.tools.every(reversible)) return { phrase: said, undo: true, nothing: true, cannot: true };
  // "take that back", "forget it" and the like: only for the order just given. Anything else has its own meaning for them
  if (!phrase && !(fresh && (just.feature === 'takeback' || (undo ? just.tools.every(reversible) : just.tools.some(offer))))) return null;
  // "forget that" after a note was only shown is about that note: kept.mjs asks before it removes it
  if (fresh && /^forget/i.test(asked.phrase) && just.tools.length && just.tools.every((t) => t.kind === 'kept' && t.do === 'show') && kept.claims(text, ctx)) return null;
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
  forget(why) { for (const [page, its] of phones) if (!(why === 'new' && phonePage() && page !== phonePage())) its.just = null; },
  async run(asked, ctx) {
    const said = (say) => say[ctx.zh ? 1 : 0], { just } = mine();
    const done = (redo) => keep({ just: { at: Date.now(), feature: 'takeback', tools: [{ kind: 'kept', do: 'show', ...(redo ? { redo } : {}) }], has: [] } });
    if (asked.heard) {
      // "never mind" and the like keep what the app has done: only what still waits for its tap is dropped
      if (!asked.undo) {
        await takeHeard(ctx, true);
        return CLOSES.test(asked.phrase) ? { reply: said(SAY.ok), leave: true } : { reply: said(SAY.unchanged), leave: true };
      }
      const got = asked.late ? { ok: false } : await takeHeard(ctx);
      done();
      if (!got.ok) return { reply: said(got.nothing ? SAY.unchanged : SAY.notBack) };
      return { reply: said(SAY.taken), tool: { kind: 'app', do: 'visit', app: got.app, view: got.view, changed: true } };
    }
    if (asked.newLines) {
      done('list');
      const names = asked.newLines.map((x) => x.text ?? x).join(ctx.zh ? '、' : ', ');
      return { reply: ctx.zh ? `已删掉：${names}。` : `Removed: ${names}.`, tool: { kind: 'list', do: 'undo', lang: ctx.lang } };
    }
    if (asked.remind) {
      const { at, clock, seconds, label, remind } = asked.remind, m = typeof clock === 'number' ? clock : null, two = (n) => String(n).padStart(2, '0');
      const when = at && m !== null ? (ctx.zh ? `${Math.floor(m / 60)}:${two(m % 60)}` : `${Math.floor(m / 60) % 12 || 12}:${two(m % 60)} ${m < 720 ? 'am' : 'pm'}`) : `${Math.floor(seconds / 60)}:${two(seconds % 60)}`;
      done('timer');
      // a reminder is named with its time; a timer by its name, or its length, with the way back
      const what = at || remind ? `${when}${label ? `${ctx.zh ? '，' : ', '}${label}` : ''}` : label || when;
      return { reply: ctx.zh ? `已取消：${what}。要恢复，请说：撤销。` : `Removed: ${what}. To bring it back, say: undo.`, tool: { kind: 'timer', do: 'undo', lang: ctx.lang } };
    }
    if (asked.none) {
      done();                                                            // said twice: still nothing
      return { reply: said(SAY.none) };
    }
    const real = asked.nothing ? [] : just.tools.filter((t) => asked.undo || offer(t)).map((tool) => reverse(tool, ctx, just, asked.phrase));
    if (asked.back) return { reply: said(SAY.back), tool: { kind: asked.back, do: 'undo' } };
    if (asked.cannot) return { reply: said(SAY[asked.cannot === true ? 'cannot' : asked.cannot]) };
    if (asked.gone) {
      // lines of a list went a little earlier: offered back by a tap, never by itself
      const last = ctx.about?.last;
      if (last?.kind === 'list' && last.did === 'off' && Date.now() - last.at < 10 * 60000) return { reply: ctx.zh ? '要找回清单里的内容吗？在眼镜上轻点确认。' : 'Bring back what was taken off the list? Tap the glasses for yes.', tool: { kind: 'list', do: 'undo', ask: true } };
      return { reply: said(SAY.justNow) };
    }
    const nothing = !real.length;                                           // done already, and only "undo" takes that back
    const [first, ...rest] = real.filter((d) => d.tool);
    // "cancel that" with nothing just ordered: a bare "OK" would sound as if an older timer were gone
    // lines just added stay (only "undo" takes them off), and it is said how: nothing about a timer
    if (nothing && !CLOSES.test(asked.phrase) && just?.tools.length && just.tools.every((t) => t.kind === 'list')) return { reply: said(SAY.lines) };
    if (nothing && !CLOSES.test(asked.phrase)) {
      // "undo" said once more after this reaches nothing older either
      if (asked.undo) done();
      return { reply: said((ctx.about?.timers ?? ctx.timers ?? []).length ? SAY.timer : SAY.unchanged) };
    }
    const reply = nothing ? said(SAY.ok) : [...new Set(real.map((d) => said(d.say)))].join(' ');
    // once taken back, the same words again must not bring it back, nor reach an older one
    done();
    if (!first) return { reply, ...(nothing || real.every((d) => d.say === SAY.ok) ? { leave: true } : {}) };
    return { reply, tool: first.tool, ...(rest.length ? { also: rest.map((d) => ({ reply, tool: { ...d.tool, lang: ctx.lang } })) } : {}) };
  },
};
