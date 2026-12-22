// For the stand-ins of a working day: days counted from today, and answers in the forms services use.
const two = (n) => String(n).padStart(2, '0');
const at = (n, h = 12, m = 0) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, m, 0, 0); return d; };
/** '2026-12-25': n days from today. */
export const day = (n) => { const d = at(n); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
/** A moment n days from today at h:m, as '...Z'. */
export const moment = (n, h, m = 0) => at(n, h, m).toISOString();
export const FRIDAY = (() => { const n = (5 - new Date().getDay() + 7) % 7; return day(n); })();
/** Today, or the next Tuesday and so on: what "Tuesday" means to CanUEven. weekday: 0 is Sunday. */
export const next = (weekday) => day((weekday - new Date().getDay() + 7) % 7);

export const json = (o) => ({ content: [{ type: 'text', text: JSON.stringify(o) }] });
export const both = (o, words = JSON.stringify(o)) => ({ content: [{ type: 'text', text: words }], structuredContent: o });
export const text = (t) => ({ content: [{ type: 'text', text: t }] });
export const failed = (t) => ({ isError: true, content: [{ type: 'text', text: t }] });

const S = (description, more = {}) => ({ type: 'string', description, ...more });
export const f = { s: S, n: (description, more = {}) => ({ type: 'number', description, ...more }), i: (description, more = {}) => ({ type: 'integer', description, ...more }), b: (description) => ({ type: 'boolean', description }), l: (description, items = { type: 'string' }) => ({ type: 'array', description, items }), o: (properties, required = [], description = '') => ({ type: 'object', description, properties, required }) };
/** A tool that looks, or one that changes something. needed: names of its fields. */
export const looks = (name, description, properties = {}, needed = []) => ({ name, description, annotations: { readOnlyHint: true }, inputSchema: { type: 'object', properties, required: needed } });
export const changes = (name, description, properties = {}, needed = [], destructiveHint = false) => ({ name, description, annotations: { readOnlyHint: false, destructiveHint }, inputSchema: { type: 'object', properties, required: needed } });
