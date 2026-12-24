// The one shape every calendar answers in, whether made up (example.mjs) or the owner's own
// (calendar.mjs): what the tool "events" takes and gives.
import { plain } from './store.mjs';

export const EVENTS_TOOL = {
  name: 'events', title: 'Read the calendar',
  description: 'What is in the calendar, the earliest first. Answers { events: [{ title, start, end, allDay, day, time, until, where }], more }. '
    + 'start and end are milliseconds, as Date.now(); day is like 2026-12-24, time and until like 15:30 (empty for a whole day, whose end is the midnight after it), all in the owner\'s own time; more is how many were left out.',
  annotations: { readOnlyHint: true, openWorldHint: false },
  inputSchema: { type: 'object', additionalProperties: false, properties: {
    from: { type: 'string', description: 'The first day, such as 2026-12-24, or a time such as 2026-12-24T15:30. Left out: from now on, with what is still going on' },
    days: { type: 'integer', minimum: 1, maximum: 366, description: 'How many days, the first one counted: 1 is only today. 7 when left out' },
    search: { type: 'string', description: 'Only events with these words in the title or the place' },
    most: { type: 'integer', minimum: 1, maximum: 100, description: 'The most events to answer, 20 when left out' },
  } },
};

const two = (n) => String(n).padStart(2, '0');
export const dayText = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
export const timeText = (ms) => { const d = new Date(ms); return `${two(d.getHours())}:${two(d.getMinutes())}`; };

/** From when to when a question about events is: { from, to } in milliseconds. */
export function eventsWindow({ from = '', days = 7 } = {}, now = Date.now()) {
  let start = now;
  if (from) {
    // a day alone would be read as midnight in Greenwich
    start = new Date(/^\d{4}-\d{2}-\d{2}$/.test(from) ? `${from}T00:00` : from).getTime();
    if (Number.isNaN(start)) throw plain('Write the day like 2026-12-24.', 'bad-args');
  }
  const end = new Date(start); end.setHours(0, 0, 0, 0); end.setDate(end.getDate() + days);
  return { from: start, to: end.getTime() };
}

/** all: [{ title, start, end, allDay, where }] in any order. */
export function eventsAnswer(all, args = {}, { now = Date.now() } = {}) {
  const { from, to } = eventsWindow(args, now), wanted = String(args.search ?? '').toLowerCase().split(/\s+/).filter(Boolean), most = args.most ?? 20;
  const found = all.filter((e) => e.start < to && (e.end > from || (e.end === e.start && e.start >= from)) && wanted.every((w) => `${e.title} ${e.where}`.toLowerCase().includes(w)))
    .sort((a, b) => a.start - b.start || a.end - b.end);
  return {
    events: found.slice(0, most).map((e) => ({ title: e.title, start: e.start, end: e.end, allDay: e.allDay, day: dayText(e.start), time: e.allDay ? '' : timeText(e.start), until: e.allDay ? '' : timeText(e.end), where: e.where, ...(e.open ? { open: true } : {}) })),
    more: Math.max(0, found.length - most),
  };
}
