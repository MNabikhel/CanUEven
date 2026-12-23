// What goes into the memory, and who may get it. One place, so that the rules hold for every way in.
import { keptRequest } from '../features/kept.mjs';      // used only when called: each loads the other
import { settings, all, add, remove, removeWhere, wipedSince } from './store.mjs';
import { notToKeep, isMemoryOrder, memoryRequest } from './sentences.mjs';
import { turnDone, lastTurn } from './shown.mjs';
import { isSecret } from './secrets.mjs';
import { mayUse, cloudMemory } from '../assistant/allowed.mjs';

/** Is the model that answers on this very computer? (Not merely in the own network.) */
export function modelHere(cfg) {
  if (!cfg?.provider || cfg.provider.cloud) return false;
  try { return /^(?:localhost|127(?:\.\d+){3}|\[::1\])$/.test(new URL(cfg.llmUrl).hostname); } catch { return false; }
}
/** May remembered lines be put into a question for the model that answers now? Never while Work IQ is on. */
export function mayTellModel(cfg, folder) {
  if (!cfg?.provider || cfg.workIq) return false;
  if (!mayUse(folder)('own:memory')) return false;
  return modelHere(cfg) || (Boolean(cfg.provider.cloud) && cloudMemory(folder) === cfg.provider.name);
}
/** Is anything being remembered now? */
export const remembering = (cfg, folder) => !cfg?.workIq && settings(folder).on && mayUse(folder)('own:memory');      // off under "What the assistant may use" means off

const AGAIN_MS = 2 * 60000;

/** Writes down what was said, if the rules allow it. { said, answer?, looked?, via?, app? }
 *  looked: the answer came from something connected (or papers), so only that it was looked up is kept.
 *  Answers the line, or null. It never throws: a question is answered also when nothing can be written. */
export function remember(folder, cfg, what, { at = Date.now(), log = () => {} } = {}) {
  try {
    const said = String(what?.said ?? '').replace(/\s+/gu, ' ').trim();
    if (!said || !remembering(cfg, folder) || isSecret(said)) return null;
    const answer = what.looked || isSecret(what.answer) ? '' : String(what.answer ?? '').trim();
    // sent twice by a phone that lost the reply
    const last = all(folder, at).at(-1);
    if (last && last.said === said && at - last.at < AGAIN_MS) return last;
    return add(folder, { at, said, answer, looked: Boolean(what.looked), via: what.via ?? '', app: what.app ?? '', used: answer ? what.used : [] });
  } catch (e) {
    log(`what was said could not be remembered (${e.code ?? e.status ?? 'error'})`);       // never its words
    return null;
  }
}

// ---- the questions of the bridge (server.mjs) -------------------------------------------
// Their answers are kept as they are: made by this program, or from the person's own lists and timers.
const OWN_ANSWERS = new Set(['basics', 'sure', 'drawn', 'builder', 'captions', 'timers', 'lostReminder']);
// About the memory and the notes themselves, or about CanUEven: not something to remember.
const NOT_KEPT = new Set(['memory', 'kept', 'touch', 'speech', 'shortcut']);
const LOOKS = new Set(['connect', 'connectedTodos', 'papers', 'assistant']);

/** Is what this feature says part of the conversation something that may be written down later? */
export const answerIsOwn = (feature) => OWN_ANSWERS.has(feature);

/** What to write down for a sentence that a feature answered, or null. */
export function fromFeature(feature, said, reply, tool) {
  if (NOT_KEPT.has(feature)) return null;
  if (LOOKS.has(feature)) return { said, looked: true };
  // several orders: what was done. What an app or a service says about it can come from something connected.
  if (tool?.kind === 'did') return { said, answer: (tool.lines ?? []).filter((l) => l.done).map((l) => (l.from ? `Done in ${l.from}.` : l.text)).join(' ') };
  return OWN_ANSWERS.has(feature) ? { said, answer: reply } : { said };
}

// said, but nothing anybody would ask for again
const NOISE = /^\s*(?:(?:oh |um+ |uh+ )?(?:never ?mind|scratch that|forget it|no|nope|yes|yeah|okay|ok|thanks|thank you|stop|cancel)|好的?|算了|不用了?|没事|沒事|谢谢|謝謝|嗯+)[\s.!?,。！？，]*$/i;
// A take-back or "do not keep this" wording ANYWHERE in a sentence, and a note said anywhere in it: then nothing of the
// sentence is remembered. No working out of which part was meant, so no list of joining words. Losing a line that was
// worth keeping costs little; keeping one the person took back does not.
const UNSAID = [
  /\b(?:(?:forget|delete|erase|scratch|strike|wipe|remove) (?:about )?(?:that|this|it|everything|all (?:of )?(?:that|this)|(?:what )?i(?:'ve| have)? (?:just )?(?:said|told you))|(?:forget|ignore|disregard) what i (?:just )?(?:said|told you)|(?:cancel|ignore|disregard|undo|retract) (?:that|this|it)|(?:take (?:that|it) back|i take (?:that|it) back)|you (?:don't|do not|dont) (?:have|need) to (?:save|remember|keep|note|record|write)|(?:don't|do not|dont|never) (?:share|repeat|mention|pass on) (?:that|this|it|any)|you (?:didn't|did not) hear (?:that|this|it)|never mind|nevermind|off the record|between (?:us|you and me)|to yourself|(?:don't|do not|dont) remember|(?:don't|do not|dont|never) (?:save|keep|record|store|note|log|write)(?: down)? (?:that|this|it|any|what)|(?:don't|do not|dont) tell (?:anyone|anybody)|(?:keep|this is|that is|that's) (?:(?:that|this|it) )?(?:a )?(?:secret|private|confidential)|i (?:didn't|did not|never) (?:just )?(?:say|said) (?:that|this|anything))\b/i,
  /[别別](?:记|記|保存|存下)|不要(?:记|記|保存)|不用(?:记|記|保存)|忘了|忘掉|忘(?:记|記)(?:这|這|那|它)|当我没|當我沒|就当没|就當沒|我(?:没说过|沒說過)|算了|不用了|取消|撤销|撤銷|撤消|收回|[别別不]要?(?:说出去|說出去|外传|外傳|乱说|亂說)|删掉|删除|刪掉|刪除|抹掉|保密|私下|[别別](?:告诉|告訴|跟)(?:别人|別人|任何人)/u,
  /\b(?:remember (?:that|this|to)|keep in mind|(?:make|take|write|add)(?: me)?(?: down)? (?:a |another )?(?:quick |little )?note|note (?:to self|that|down)|(?:jot|write|note) (?:(?:that|this|it) )?down)\b/i,
  /(?:记|記)住|(?:记|記)下|(?:记|記)一下|笔记|筆記|(?:记|記)个事|(?:記)個事/u,
];
const unsaid = (said) => { const s = String(said).replace(/[’‘]/g, "'").replace(/\s+/g, ' '); return UNSAID.some((w) => w.test(s)); };
// A note in other words ("... so put in my notes that ..."): each part is asked of the notes' own reader.
const PARTS = /[,;.!?，；。！？、]| and | then | also | plus | but | so /i;
const holdsANote = (said) => [said, ...String(said).split(PARTS)].some((part) => ['keep', 'keepLast'].includes(keptRequest(part.trim())?.do));
let latest = null;                         // { turn, id, at }: so that a misheard sentence does not stay
export function rememberTurn(folder, cfg, turn, what, more) {
  // "forget that" said alone, answered by something else (it took an order back): the sentence before it goes all the same
  const asked = what ? memoryRequest(what.said) : null;
  if (asked?.do === 'forgetLast' && !asked.more) unkeepLast(folder);
  // askedAt: when everything was deleted while the answer was on its way, the question goes with it
  const stays = what && !wipedSince(folder, more?.askedAt) && !notToKeep(what.said) && !isMemoryOrder(what.said) && !NOISE.test(what.said) && !unsaid(what.said) && !holdsANote(what.said);
  const line = stays ? remember(folder, cfg, what, { log: more?.log }) : null;
  turnDone(line?.id ?? null);
  if (line) latest = { turn, id: line.id, at: line.at };
  return line;
}
/** Deletes the line of the sentence just before this one, when it left one. misheard: it only goes from the memory,
 *  and the conversation and what waits stay, for the correction works on them. */
export function unkeepLast(folder, { misheard = false } = {}) {
  const id = lastTurn()?.id;
  if (!id) return false;
  try { return (misheard ? removeWhere(folder, (l) => l.id === id) : remove(folder, [id])) > 0; } catch { return false; }   // it stays, and can be deleted under My things
}
/** "No, I said ...": the line of the sentence that was heard wrong goes. turn: only that one. */
export function misheardTurn(folder, turn) {
  if (!latest || (turn && latest.turn !== turn) || Date.now() - latest.at > 5 * 60000) return;
  try { removeWhere(folder, (l) => l.id === latest.id); } catch { /* it stays, and can be deleted under My things */ }
  latest = null;
}
