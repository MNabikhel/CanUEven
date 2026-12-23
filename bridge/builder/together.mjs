// "Build it with me": the app that is being made and shaped by talking stays the subject until it is
// closed. One tap (or a spoken yes) at the start covers the changes asked for in that app. All of it
// is in memory only, and ends by itself.

export const QUIET_MS = 10 * 60000;        // after this long without a word about it, the app is not the subject any more
const KEPT = 6;                            // the last sentences said about it
const REOPEN_MS = 5000;                    // closed and opened again at once (a new version): that is not closing it

/** now(): the clock. One session at a time: the app looked after last. */
export function makeTogether({ now = Date.now } = {}) {
  let s = null;
  const live = () => {
    if (s && (now() - s.at >= QUIET_MS || (s.closedAt && now() - s.closedAt >= REOPEN_MS))) s = null;
    return s;
  };
  const end = () => { s = null; };
  return {
    end,
    /** The app that is the subject: its id, or ''. An app that was just closed is not. */
    id: () => (live() && !s.closedAt ? s.id : ''),
    /** An app is built or changed from the glasses, or said something about. The same one: it goes on. */
    start(id) {
      if (live()?.id !== id) s = { id, at: now(), consent: null, said: [], ideas: [], idea: '', ignored: 0, closedAt: 0 };
      s.at = now(); s.closedAt = 0;
    },
    /** The tap, or the yes: changes to this app may go to this company, with this key, until the session ends. */
    allow(id, company, key) { this.start(id); s.consent = { company, key }; },
    allowed: (id, company, key) => Boolean(live() && !s.closedAt && s.id === id && s.consent && s.consent.company === company && s.consent.key === key),
    /** A sentence about the app. shared: it was said under the consent, so it may go to a cloud service later. */
    remember(id, text, { shared = false } = {}) {
      if (live()?.id !== id) return;
      s.at = now();
      s.said = [...s.said, { text: String(text), shared }].slice(-KEPT);
    },
    /** The sentences said before, for the model that makes the change. cloud: only the ones that may go. */
    earlier: (id, { cloud = false } = {}) => (live()?.id === id ? s.said.filter((x) => !cloud || x.shared).map((x) => x.text) : []),
    closed(id) { if (live()?.id === id) s.closedAt = now(); },
    opened(id) { if (live()?.id === id && s.closedAt) s.closedAt = 0; },
    // ---- the one idea ----
    /** May an idea be shown? After two that were not taken, no more. */
    ideasFor: (id) => (live()?.id === id && s.ignored < 2 ? [...s.ideas] : null),
    showed(id, idea) {
      if (live()?.id !== id || !idea || s.ideas.includes(idea)) return;
      if (s.idea) s.ignored += 1;                                              // the one before it was left
      s.ideas.push(idea); s.idea = idea;
    },
    /** It was taken: its words, once; '' for none. */
    take(id) { if (live()?.id !== id || !s.idea) return ''; const idea = s.idea; s.idea = ''; return idea; },
    /** What is held, for "what do you know about me?": how many sentences. */
    held: () => (live() ? s.said.length : 0),
  };
}
