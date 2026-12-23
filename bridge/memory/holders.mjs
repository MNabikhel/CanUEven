// Every place that holds words a person said, or an answer, outside the memory's own files. Deleting from the memory
// ("forget that", "forget what I said about ...", My things) goes through this list and nothing else: a place that is
// not here is not cleared. What a person put somewhere on purpose (a note, a list, a reminder, an app, a talk) stays
// there until it is removed there. test/holders-memory.test.mjs fails when code holds or writes something new that
// has not been looked at.
export const PLACES = {
  conversation: 'the running conversation with the model (server.mjs)',
  'chat window': 'the lines of the chat window on this computer (chat/engine.mjs)',
  features: 'what each feature holds: its forget() (features/index.mjs)',
  'app maker': 'a wish for an app that waits for its answer (builder/maker.mjs)',
  'texts for the computer': 'drafts, and texts waiting or just copied on this computer (features/desk.mjs)',
};
const forgetters = new Map();
export function holds(place, forget) {
  if (!Object.hasOwn(PLACES, place)) throw new Error(`"${place}" is not on the list of places (memory/holders.mjs).`);
  forgetters.set(place, forget);
}
export const registered = () => [...forgetters.keys()];
/** gone: the lines that were deleted, or null for all of them. */
export function forgetWords(gone) { for (const forget of forgetters.values()) forget(gone); }
