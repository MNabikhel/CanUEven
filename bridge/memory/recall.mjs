// Remembered lines beside a question: how they are marked, and the last look before a request leaves (providers.mjs).
// They go to a model on this very computer only, so for any other model they are taken out again, whatever put them in.
export const RECALL = '[Earlier the person said the following to you.';
const BLOCK = /\n\n\[Earlier the person said the following to you\.[^]*?\n\]/g;
export const onThisComputer = (url) => { try { return /^(?:localhost|127(?:\.\d+){3}|\[::1\])$/.test(new URL(url).hostname); } catch { return false; } };
export const withoutRecalled = (history) => history.map((m) => (typeof m.content === 'string' && m.content.includes(RECALL) ? { ...m, content: m.content.replace(BLOCK, '') } : m));
