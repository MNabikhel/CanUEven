// What goes into the memory, and who may get it. One place, so that the rules hold for every way in.
import { settings, all, add } from './store.mjs';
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
export const remembering = (cfg, folder) => !cfg?.workIq && settings(folder).on;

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
    return add(folder, { at, said, answer, looked: Boolean(what.looked), via: what.via ?? '', app: what.app ?? '' });
  } catch (e) {
    log(`what was said could not be remembered (${e.code ?? e.status ?? 'error'})`);       // never its words
    return null;
  }
}
