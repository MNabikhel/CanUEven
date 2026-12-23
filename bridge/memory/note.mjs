// What goes into the memory, and who may get it. One place, so that the rules hold for every way in.
import { keptRequest } from '../features/kept.mjs';      // used only when called: each loads the other
import { settings, all, add, remove, wipedSince } from './store.mjs';
import { notToKeep, isMemoryOrder } from './sentences.mjs';
import { turnDone } from './shown.mjs';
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
// "..., and remember that ...": a note, which is kept with the notes (and no model gets those)
const NOTE = /(?:^|[,;.] *|\b(?:and|then|also) )(?:please )?(?:(?:remember|don't forget|do not forget|keep in mind) (?:that|this|to)\b|(?:make|take|write|add)(?: me)?(?: down)? a (?:quick |little )?note\b|(?:jot|write|note) (?:(?:that|this|it) )?down\b|note (?:to self|that)\b)|(?:^|[，,。]|然后|然後|还有|還有) *(?:请|請)?(?:记住|記住|记下|記下|记一下|記一下|别忘了|別忘了|(?:做|记)个笔记|(?:做|記)個筆記)/i;
// Also one said together with other words, however the two are joined: then nothing of the sentence is kept. That is so
// for a note the notes would take, and for "forget that" or "don't remember this" said after the thing.
const JOINS = /[,;.!?，；。！？、]| and (?:then |also )?| then | also | plus | but | so |然后|然後|还有|還有|并且|並且|顺便|順便|另外|但是|但|可是|不过|不過|所以|再/i;
// "... delete that" at the end of a longer sentence, however it was joined on. "Don't forget that" means the opposite.
const AT_END = [
  /(?<!\b(?:don't|do not|never|not|didn't|can't|won't) )\b(?:forget|delete|erase|scratch|remove|wipe|strike)(?: about)? (?:that|this|it|what i(?:'ve| have)? (?:just )?said)(?:,? please)?[.!\s]*$/i,
  /(?<![别別不勿]|不要)(?:忘掉|忘了|忘记|忘記|删掉|删除|刪掉|刪除|抹掉|去掉)(?:这句话?|這句話?|这个|這個|它)(?:吧|啊|了)?[。！.!\s]*$/u,
];
const TAKEN_BACK = /^(?:and |but |so |oh |no,? )?(?:please )?(?:forget|(?:don't|do not) (?:remember|keep|save|note)) (?:that|this|it|what i(?:'ve| have)? (?:just )?said)(?:,? please)?$/i;
const TAKEN_BACK_ZH = /^(?:请)?(?:(?:不要|别|不用)(?:记住|记下来?|记|保存)(?:这句话?|这个|它|了)?|忘(?:掉|了)(?:这句话?|这个|它))(?:吧|啊)?$/u;
const holdsANote = (said) => {
  const parts = String(said).split(JOINS).map((x) => x.trim()).filter(Boolean);
  return AT_END.some((end) => end.test(String(said).trim())) || [said, ...parts].some((part) => ['keep', 'keepLast'].includes(keptRequest(part)?.do))
    || parts.some((part) => TAKEN_BACK.test(part) || TAKEN_BACK_ZH.test(part.replace(/請/g, '请').replace(/記/g, '记').replace(/別/g, '别')) || notToKeep(part));
};
let latest = null;                         // { turn, id, at }: so that a misheard sentence does not stay
export function rememberTurn(folder, cfg, turn, what, more) {
  // askedAt: when everything was deleted while the answer was on its way, the question goes with it
  const stays = what && !wipedSince(folder, more?.askedAt) && !notToKeep(what.said) && !isMemoryOrder(what.said) && !NOISE.test(what.said) && !NOTE.test(what.said) && !holdsANote(what.said);
  const line = stays ? remember(folder, cfg, what, { log: more?.log }) : null;
  turnDone(line?.id ?? null);
  if (line) latest = { turn, id: line.id, at: line.at };
  return line;
}
/** "No, I said ...": the line of the sentence that was heard wrong goes. turn: only that one. */
export function misheardTurn(folder, turn) {
  if (!latest || (turn && latest.turn !== turn) || Date.now() - latest.at > 5 * 60000) return;
  try { remove(folder, [latest.id]); } catch { /* it stays, and can be deleted under My things */ }
  latest = null;
}
