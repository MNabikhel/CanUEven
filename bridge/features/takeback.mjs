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
import { heldRemoved, putBackRemoved, reminderDone, removedJustNow, reminderWaits, switches, withdrawReminder } from './reminders.mjs';
import { pictureHeld } from './photo.mjs';
import { takeHeard } from './hears.mjs';
import { bare } from './said.mjs';
import { noteThing } from './thread.mjs';
import { cancelWord, undoWord, thatOneNotWanted, letGo } from './calledoff.mjs';
import { UNDO, ZH_UNDO } from '../talk/timer.mjs';
import { saysNo } from './closes-card.mjs';

const PHRASE = /^(?:(?:oh|ok|okay|no|nah|yeah|actually|wait|sorry|um+|uh+)[,.!\s]+|(?:哦|啊|哎呀?|嗯)[，,。\s]*)*(never ?mind|cancel that|forget that|scratch that|不用了|取消|撤回|撤销|撤銷|撤消|收回|复原|復原|算了)(?: please)?[吧啦了]?[.!?。！？\s]*$/iu;
const BACK = /^(?:(?:oh|ok|okay|no|nah|yeah|actually|wait|sorry|um+|uh+)[,.!\s]+|(?:哦|啊|哎呀?|嗯)[，,。\s]*)*(scrap (?:that|it|this))(?: please)?[.!?。！？\s]*$/iu;    // only after an app's addition, or a question
const JUST_NOW_MS = 3 * 60000;             // as long as the page holds what a tool did last (glasses/index.js)
const CLOSES = /^(?:never ?mind|不用了|算了)$/i;          // these may close without a word; the others ask for something to be undone
const MINE = ['timer', 'list', 'stopwatch', 'counter'];
const CHANGES = { timer: ['start', 'stop', 'pause', 'resume', 'restart', 'add', 'set', 'name', 'other', 'move', 'chosen'], list: ['start', 'add', 'change'] };

// Each phone has its own (phonePage in lib.mjs), the last few of them:
//   just: what its last sentence ordered: { at, feature, tools, before, has }, or null
//   lastAsked: when its last sentence was a question: the tools' last change as it was then
//   deed: what its last sentence really did (takeDeed, noteDeed)
//   removed: the last "Remove ...?" of saved reminders, { id, today, before, after, past }. before, after: the tools' last
//          change at that sentence, and at the next one; past: something else was ordered since. No words of a reminder: those are held in reminders.mjs, for three minutes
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

/** For a sentence that was only about the one before it, and changed nothing: "that is not what I said", "scratch that",
 *  "never mind". What the sentence before really did (takeDeed) stays what "undo" takes back. */
export function stillThere(deed) {
  if (deed) keep({ deed });
}

/** "undo", "put it back", "撤回", with "no," or "actually" before it. "put the milk back" is an order for a list. */
function asksBack(text) {
  const s = String(text ?? '').toLowerCase().replace(/[’‘]/g, "'").replace(/[.!?。！？\s]+$/u, '').replace(/^(?:(?:actually|no|nah|wait|oops|sorry|please|just|ok(?:ay)?|oh|um+)(?![\w'])[,.!\s]*|(?:不对|错了|等等|哎呀?)[，,。\s]*)+/u, '');
  if (/\bthe (?![\w' -]*timer)[\w' -]+ back$/.test(s)) return false;
  return Boolean(s) && (/^(?:scrap|bin|remove|delete) (?:that|it)$/.test(s) || UNDO.test(s) || ZH_UNDO.test(s) || /^(?:撤销|撤消|撤回)/u.test(s));
}

// "撤销三点的提醒" names what it takes back: it is not about the last thing done, whatever that was
const NAMES_IT = /^(?:请|請)?(?:撤销|撤銷|撤消|撤回)(?!(?:(?:刚才|剛才|刚刚|剛剛|上一?[步次个個]|最后|最後|一?下|[这這那][个個]?|它|的|操作|修改|更改|改动|改動|吧|了|啦|谢谢|謝謝)[，,\s]*)*$)/u;
/** Does the whole sentence ask to have the last thing back, in any of the everyday ways? */
export const wantsBack = (text) => {
  const said = plainUndo(String(text ?? '').trim());
  return (undoWord(said) || asksBack(said)) && !NAMES_IT.test(said.replace(/[.!?。！？\s]+$/u, ''));
};

/** After every sentence. done: { feature, tools } of an order, or null for anything that was answered. */
export function noteOrder(done, ctx) {
  noteThing(done, ctx);                                                    // thread.mjs: what "it" means next
  // a sentence an app was given counts also when nothing came of it (not saved): "take it back" is about that one
  // since: when the sentences to this feature began, with nothing else said between them ("what else could it do?" after a change)
  const { just: was } = mine(), at = Date.now(), since = was && was.feature === done?.feature ? was.since ?? was.at : at;
  const { removed: held } = mine(), off = done?.tools.find((t) => t.kind === 'reminders' && t.do === 'cancel');
  const ordered = Boolean(done && (['hears', 'builder'].includes(done.feature) || done.tools.some((t) => !['show', 'undo'].includes(t.do))));
  const removed = off ? { id: off.id, today: off.today, before: ctx?.about?.last?.at } : held && { ...held, past: held.past || ordered, ...(ctx && !('after' in held) ? { after: ctx.about?.last?.at } : {}) };
  keep({ removed, lastAsked: done ? undefined : ctx?.about?.last?.at,
    just: done && (done.tools.length || done.feature === 'hears') ? { ...done, at, since, before: ctx.about?.last?.at, has: ctx.has ?? [] } : null });
}

// the orders that only a tap makes real: every word that calls something off drops these
const offer = (t) => t.kind === 'reminders' || t.kind === 'kept';
const ASKED_MS = 10 * 60000;               // a question for a tap is good for ten minutes, as in kept.mjs and reminders.mjs
/** The card of the sentence just before, "Keep this?" or "Set this reminder?", to be shown once more (closes-card.mjs), or null. Only when that
 *  sentence brought one card alone. What is on the disk ("Forget this?") comes only where it may be shown. */
export function cardAgain(ctx) {
  const { just } = mine(), t = just?.tools.length === 1 && Date.now() - just.at <= ASKED_MS ? just.tools[0] : null, { on, encryptedOnly } = switches(ctx.folder);
  if (!t || (['forget', 'cancel'].includes(t.do) && encryptedOnly && !ctx.encrypted)) return null;
  return (t.kind === 'reminders' ? reminderWaits(t.id) : t.kind === 'kept' && on && ['keep', 'forget'].includes(t.do)) ? t : null;
}
const reversible = (t) => MINE.includes(t.kind) || t.kind === 'reminders' || (t.kind === 'kept' && t.do === 'keep');

const SAY = {
  taken: ['Taken back.', '撤销了。'], back: ['Back as it was.', '已恢复。'], notSet: ['Not set.', '没有设置。'], stays: ['Not removed.', '没有删除。'],
  notKept: ['Not kept.', '没有记下。'], kept: ['It is already kept. To remove it, say "forget that".', '已经记下了。要删除，请说“忘掉这个”。'],
  set: ['That reminder is already set. To remove it, say "cancel the reminder" and what it is about.', '这个提醒已经设好了。要取消，请说“取消提醒”和提醒的内容。'],
  removed: ['That reminder is removed. To have it again, say the whole reminder.', '这个提醒已经取消了。要恢复，请把提醒再完整说一遍。'],
  snooze: ['The snooze cannot be taken back: the timer runs on and will ring again. To stop it, say: stop the timer.', '小睡没法撤销：计时器还在走，到时会再响。要停掉，请说“停止计时器”。'],
  cannot: ['That cannot be taken back.', '这个没法撤销。'], ok: ['OK.', '好的。'],
  lines: ['Nothing was changed. To take it back, say: undo.', '什么都没有改。要撤回，请说：撤销。'],
  kept2: ['Nothing was taken back. To remove a line, say which one to take off the list.', '什么都没有撤回。要删掉某一项，请说从清单上去掉哪一项。'],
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
  // a snoozed timer: taking the minutes off again would only make it ring at once
  if (tool.snooze) return { say: SAY.snooze };
  // "yes" to "Delete the list?": it is the list that was cleared then that comes back
  if (kind === 'list' && tool.do === 'yes' && last?.kind === 'list' && last.did === 'off' && last.at !== just.before) return { say: SAY.back, tool: { kind, do: 'undo' } };
  // "undo" while "Delete the whole list?" still waits for its tap: nothing is deleted, and the list is there again
  if (kind === 'list' && ctx.about?.asking && /undo|back|撤|恢复|恢復/iu.test(phrase)) return { say: SAY.ok, tool: { kind, do: ctx.about.asking === 'undo' ? 'yes' : 'no' } };
  if (CHANGES[kind]) {
    if (tool.do === 'show') return { say: SAY.ok };
    // the page says what it did last: nothing new there means that the order changed nothing
    const changed = CHANGES[kind].includes(tool.do) && last?.kind === kind && last.at !== just.before
      && (['other', 'change', 'chosen'].includes(tool.do) ? last.did !== 'undo' : last.did === tool.do);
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

// other everyday ways to ask for the last change back, put into "undo"
const BEFORE_UNDO = /^(?:(?:oh|no|wait|oops|sorry|actually)[,.! ]+)*(?:(?:i (?:wanted|needed) (?:that|it|those|them)(?: back)?|not that(?: one)?|my mistake|that was a mistake)[,.;! ]+)*/i;
const UNDO_TOO = /^(?:please )?(?:undo (?:the )?(?:last )?(?:clearing|removal|removing|delet(?:ion|ing|e)|adding|addition|change|action|step|thing)|(?:take back|reverse|revert) (?:the |that )?(?:last )?(?:thing|change|one|action)|(?:remove|delete|take off|undo) what (?:you|i) (?:just )?(?:added|did|changed|put (?:on|there))|(?:that|the last one) (?:doesn't|does not|didn't) count)(?: please)?$/i;
const ZH_UNDO_TOO = /^(?:(?:不对|等等?|哎呀?|哦)[，,。 ]*)*(?:刚才|刚刚)(?:那个|那次|那一下|的)?(?:不算(?:数|了)?|作废)(?:吧)?$/u;
function plainUndo(said) {
  const s = said.replace(/[.!。！\s]+$/u, '');
  if (ZH_UNDO_TOO.test(s)) return '撤销';
  const rest = s.replace(BEFORE_UNDO, '');
  return UNDO_TOO.test(rest) || (rest !== s && /^(?:please )?undo(?: (?:that|it))?$/i.test(rest)) ? 'undo' : said;
}
const AWAY = /\b(?:scrap|bin|remove|delete) (?:that|it)\b/i;            // after a question these are about what was asked for (a note, a list), and bring nothing back
const lastChanged = (name) => [`What you said last changed nothing. To take back the app's last change, say "undo the change to ${name}".`, `上一句话什么都没有改。要撤销这个应用的上一次修改，请说“恢复${name}的上一个版本”。`];
const tapBut = (name) => [`To take back the app's last change, say "undo the change to ${name}".`, `要撤销这个应用的上一次修改，请说“恢复${name}的上一个版本”。`];
/** "undo that" once more, with the app that just went back on the display: it takes nothing older by itself, so what does is named. */
const backAlready = ({ name, canUndo }) => (canUndo ? [`Taken back already. To go back one change more, say "undo the change to ${name}".`, `已经撤销了。要再退回一次修改，请说“恢复${name}的上一个版本”。`]
  : ['Not taken back: there is no earlier version of this app.', '没有撤回：这个应用没有更早的版本。']);

const SLIP = /^(?:(?:oh|no|wait|oops|sorry)[,.! ]+)*(?:that was (?:a mistake|an accident|wrong)|i (?:did not|didn['’]t) (?:mean|want) (?:that|to do that))[.! ]*$/i;
function match(text, ctx) {
  if (!ctx.tools) return null;
  const { just, lastAsked, removed } = mine();
  let said = String(text ?? '').trim();
  said = plainUndo(said);
  // "no thanks" to "Keep this?" or "Set this reminder?" is about that card, never about the timer behind it
  if (ctx.card === 'offer' && saysNo(said) && !undoWord(said)) said = /\p{Script=Han}/u.test(said) ? '算了' : 'never mind';
  if (thatOneNotWanted(said) && just && Date.now() - just.at <= JUST_NOW_MS) said = '撤回';   // with nothing just done, it means nothing here
  // "that was a mistake" is "undo" for a list and a timer (talk/): not for one from before the last sentence
  if (SLIP.test(said) && (just?.feature === 'builder' || (['start', 'add', 'undo'].includes(ctx.about?.last?.did) && ctx.about.last.at === (just ? just.before : lastAsked) && !just?.tools.some((t) => MINE.includes(t.kind))))) said = 'undo';
  const phrase = said.match(PHRASE)?.[1] ?? (letGo(said) ? '算了' : undoWord(said) && /\p{Script=Han}/u.test(said) ? '撤回' : undefined), scrap = BACK.test(said);
  const wants = (undoWord(said) || asksBack(said) || /^撤/u.test(said)) && !ctx.maker?.answering?.();
  // the last change of the open app was a tap (after the one that removed reminders): nothing older is taken for it, neither a list line nor a change to the app
  if (wants && ctx.about?.kind === 'app' && glassApps(ctx).runner.tappedAt(ctx.about.id) > Math.max(just?.at ?? 0, removed ? removedJustNow(removed.id) : 0)) return { phrase: said, undo: true, cannot: 'tap' };
  // a step has its own way back
  if (wants && ctx.about?.kind === 'steps' && !(just && Date.now() - just.at <= JUST_NOW_MS && just.tools.some((t) => t.kind !== 'steps' && t.kind !== 'kept'))) return { phrase: said, undo: true, cannot: 'step' };
  // something done at a service (a task added, a light switched), or cards taken along that are gone, is not taken back by words: said, and nothing older is taken for it
  if (just && Date.now() - just.at <= JUST_NOW_MS && just.tools.some((t) => t.kind === 'connect' || (t.kind === 'along' && t.do === 'done')) && asksBack(said) && !ctx.maker?.answering?.()) return { phrase: said, undo: true, cannot: true };
  // a result card takes itself back (assistant.mjs), also with a list or a timer changed before that sentence
  const last = wantsBack(said) && wants;
  if (last && ctx.about?.kind === 'did') return null;
  // reminders a tap has just removed come back, and today's, which that tap stopped on the glasses, with them: also when something
  // was only asked since, and when it is asked politely ("can you put them back"). An order, or a touch that changed a timer or a list since, is what "undo" is about instead
  const gone = (last || (wantsBack(bare(said)) && !ctx.maker?.answering?.())) && ctx.about?.kind !== 'builder' && ctx.about?.last?.did !== 'rang' && removed && !removed.past && !('after' in removed && AWAY.test(said)) && removedJustNow(removed.id) ? removed : null;
  if (gone) {
    const did = ctx.about?.last, touched = did && did.at !== gone.before, since = 'after' in gone && did?.at !== gone.after, today = Boolean(gone.today && touched && did.kind === 'timer' && did.did === 'stop');
    if (!since && (!touched || today)) return { phrase: said, undo: true, restore: gone.id, today };
  }
  // an app was just made, changed or offered (builder.mjs): "undo" is about that, unless a touch changed a list or a timer since
  if (last && ctx.about?.last?.did !== 'rang') {
    const since = ctx.about?.last?.at !== just?.before, now_ = just && Date.now() - just.at <= JUST_NOW_MS && !since ? just : null;
    const theirs = ctx.features?.find((f) => f.name === 'builder')?.backFor?.(ctx, now_);
    if (theirs) return theirs.do === 'same' ? { phrase: said, undo: true, nothing: true, gone: true } : { phrase: said, undo: true, builder: theirs };
    // an app was only opened: nothing older of a list or a timer is taken for that sentence
    if (now_?.feature === 'app' && ctx.about?.last && now_.tools.length && now_.tools.every((t) => t.kind === 'app' && t.do === 'run')) return { phrase: said, undo: true, nothing: true, gone: true };
  }
  // a timer was just changed with a list up, or the other way round: that is what comes back, whatever is on the display
  const did = ctx.lastDeed?.kinds?.length === 1 && ['timer', 'list'].includes(ctx.lastDeed.kinds[0]) ? ctx.lastDeed.kinds[0] : null;
  const shown = ['timer', 'list'].includes(ctx.about?.kind) ? ctx.about.kind : ctx.about?.last?.kind;
  if (did && ['timer', 'list'].includes(shown) && shown !== did && asksBack(said) && ctx.about?.last?.did !== 'rang') {
    // nothing changed with that sentence: said so, and no other rule may then take an older one
    return ctx.about?.last?.at === just?.before ? { phrase: said, undo: true, nothing: true, gone: true } : { phrase: said, undo: true, nothing: true, back: did };
  }
  // a timer changed a moment ago and nothing done since: still taken back after a sentence that only asked something or was refused.
  // Not a new timer: after only a question nothing is removed
  if (ctx.lastDeed === null && !(just?.feature === 'hears' || just?.heard) && asksBack(said) && !AWAY.test(said) && ctx.about?.last?.kind === 'timer' && ['stop', 'add', 'set', 'pause', 'resume', 'restart'].includes(ctx.about.last.did) && Date.now() - ctx.about.last.at < JUST_NOW_MS) {
    // those were today's reminders, stopped by the tap that removed the saved ones: all of them, or it would seem that all are back
    if (removed?.today && ctx.about.last.did === 'stop' && ctx.about.last.at === removed.after && removedJustNow(removed.id)) return { phrase: said, undo: true, restore: removed.id, today: true };
    return { phrase: said, undo: true, nothing: true, back: 'timer' };
  }
  // the sentence before did nothing: no rule, here or elsewhere, takes back something older
  // (not after an app was given a sentence: "never mind" kept it, and "take that back" is still about it)
  // after only a question, with nothing touched since, the rule further down says that there is nothing to take back
  const onlyAsked = !just && ctx.last?.answered && !ctx.last.ordered && !(ctx.about?.last && ctx.about.last.at !== lastAsked) && [undefined, ...MINE].includes(ctx.about?.kind)
    && (scrap || undoWord(said) || said.startsWith('撤'));
  if (ctx.lastDeed === null && !onlyAsked && !(just?.feature === 'hears' || just?.heard) && asksBack(said) && !ctx.maker?.answering?.() && !['builder', 'did'].includes(ctx.about?.kind) && ctx.about?.last?.did !== 'rang') return { phrase: said, undo: true, nothing: true, gone: true };
  // "scrap that" right after a line was added to a list takes it back too, and is not left to the model
  const added = scrap && /\bscrap\b/i.test(said) && Boolean(just?.tools.length && just.tools.every((t) => t.kind === 'list' && t.do !== 'show'));
  // "put it back" right after a note or a reminder is that one's, not the list's or the timer's behind it
  const undo = undoWord(said) || /^撤/u.test(phrase ?? '') || Boolean(just && Date.now() - just.at <= JUST_NOW_MS && asksBack(said) && !just.tools.some((t) => MINE.includes(t.kind))) || added;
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
  // a timer stopped by a touch since the last order (a double tap on a paused one): that is what "undo" brings back
  if (undo && about?.last?.kind === 'timer' && about.last.did === 'stop' && about.last.at > (just?.at ?? 0) + 500 && !just?.tools.some((t) => t.kind === 'timer' && t.do === 'stop')) return null;
  // after only a question, unless a touch changed something since: a list or timer from before it stays
  const touched = about?.last && about.last.at !== lastAsked;
  if (!just && (undo || scrap) && ctx.last?.answered && !ctx.last.ordered && !touched && [undefined, ...MINE].includes(about?.kind)) return { ...asked, nothing: true, none: true };
  // "scrap that" right after a line was added to a list takes it back too, and is not left to the model
  if (scrap && fresh && just.tools.every((t) => t.kind === 'list' && t.do !== 'show')) return { ...asked, undo: true };
  // the sentence before changed something these words cannot take back (an app's note): nothing older is taken for it
  if (fresh && ['list', 'timer'].includes(about?.kind) && asksBack(said) && just.feature !== 'takeback' && !just.tools.some((t) => MINE.includes(t.kind) || t.kind === about?.kind) && !just.tools.every(reversible)) return { phrase: said, undo: true, nothing: true, cannot: true };
  // the same with anything else on the display (an app deleted, help or captions opened): undoing would take away a list line or a timer from before it
  if (wantsBack(said) && fresh && !phrase && !['takeback', 'builder'].includes(just.feature) && ['start', 'add', 'undo'].includes(about?.last?.did) && about.last.at === just.before && just.tools.length && !just.tools.some((t) => reversible(t) || itsOwn(t, ctx, said))) return { phrase: said, undo: true, nothing: true, cannot: true };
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
  forget(why) { for (const [page, its] of phones) if (!(why === 'new' && phonePage() && page !== phonePage())) its.just = its.removed = null; },
  async run(asked, ctx) {
    const said = (say) => say[ctx.zh ? 1 : 0], { just } = mine();
    const done = () => keep({ just: { at: Date.now(), feature: 'takeback', tools: [{ kind: 'kept', do: 'show' }], has: [] } });
    if (asked.restore) {
      const saved = heldRemoved(asked.restore), not = await putBackRemoved(asked.restore, ctx);
      if (not) return { reply: not };                                      // today's stay away too: what is said holds for all of them
      done();
      return { reply: said(SAY.back), ...(asked.today ? { tool: { kind: 'timer', do: 'undo', saved } } : {}) };
    }
    if (asked.builder) return ctx.features.find((f) => f.name === 'builder').run(asked.builder, ctx);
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
    if (asked.none) {
      done();                                                            // said twice: still nothing
      // with a list there, a line added before the question stays: "nothing to take back" would not be true
      return { reply: said(ctx.has?.includes('list') || ctx.about?.kind === 'list' ? SAY.kept2 : SAY.none) };
    }
    // just is null when what cannot be taken back was a tap, with a question since
    const real = asked.nothing || !just ? [] : just.tools.filter((t) => asked.undo || offer(t)).map((tool) => reverse(tool, ctx, just, asked.phrase));
    if (asked.back) return { reply: said(SAY.back), tool: { kind: asked.back, do: 'undo' } };
    /** The app on the display (kind: how it is there), if it has what is asked. */
    const shown = (kind, has) => (ctx.about?.kind === kind && ctx.about.id && ctx.maker?.list?.().find((a) => a.id === String(ctx.about.id) && has(a))) || null;
    if (asked.cannot === 'tap') { const app = shown('app', (a) => a.canUndo && !a.included); return { reply: [said(SAY.tap), app && said(tapBut(app.name))].filter(Boolean).join(ctx.zh ? '' : ' ') }; }
    if (asked.cannot) return { reply: said(SAY[asked.cannot === true ? 'cannot' : asked.cannot]) };
    // "take the eggs off", said twice: the second changed nothing, and what the first took off is what is meant
    const last = ctx.about?.last, offered = last?.kind === 'list' && last.did === 'off' && Date.now() - last.at < 10 * 60000;
    const again = offered && !asked.nothing && asked.undo && just.tools.every((t) => t.kind === 'list' && t.do !== 'show') && last.at === just.before;
    if (asked.gone || again) {
      // lines of a list went a little earlier: offered back by a tap, never by itself
      if (offered) return { reply: ctx.zh ? '要找回清单里的内容吗？在眼镜上轻点确认。' : 'Bring back what was taken off the list? Tap the glasses for yes.', tool: { kind: 'list', do: 'undo', ask: true } };
      // with an app up that was changed before, "nothing was changed just now" would not be so: how to take that back
      const app = ctx.about?.kind === 'app' && glassApps(ctx).store.list().find((a) => a.id === String(ctx.about.id) && a.canUndo);
      const went = shown('builder', (a) => a.canRedo && !ctx.maker.job(a.id));      // not over a change that failed: nothing went back then
      return { reply: said(app ? lastChanged(app.name) : went ? backAlready(went) : SAY.justNow) };
    }
    const nothing = !real.length;                                           // done already, and only "undo" takes that back
    // "never mind" and its like that dropped nothing are no sentence of their own: "undo" still reaches what was done before
    const remark = nothing && !asked.undo && !asked.nothing;
    if (remark) stillThere(ctx.lastDeed);
    const [first, ...rest] = real.filter((d) => d.tool);
    // "cancel that" with nothing just ordered: a bare "OK" would sound as if an older timer were gone
    // lines just added stay (only "undo" takes them off), and it is said how: nothing about a timer
    // ("say: undo" only where it brings something: not after an order that changed nothing, unless lines went before it)
    if (nothing && !CLOSES.test(asked.phrase) && just?.tools.length && just.tools.every((t) => t.kind === 'list')) return { reply: said(last?.at === just.before && !offered ? SAY.unchanged : SAY.lines) };
    if (nothing && !CLOSES.test(asked.phrase)) {
      // "undo" said once more after this reaches nothing older either
      if (asked.undo) done();
      return { reply: said((ctx.about?.timers ?? ctx.timers ?? []).length ? SAY.timer : SAY.unchanged) };
    }
    const reply = nothing ? said(SAY.ok) : [...new Set(real.map((d) => said(d.say)))].join(' ');
    // once taken back, the same words again must not bring it back, nor reach an older one
    if (!remark) done();
    if (!first) return { reply, ...(nothing || real.every((d) => d.say === SAY.ok) ? { leave: true } : {}) };
    return { reply, tool: first.tool, ...(rest.length ? { also: rest.map((d) => ({ reply, tool: { ...d.tool, lang: ctx.lang } })) } : {}) };
  },
};
