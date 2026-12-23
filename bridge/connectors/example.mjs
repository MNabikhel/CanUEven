// A made-up calendar and to-do list. For someone who wants to see how it works before connecting
// anything of their own, for the trial run of a new app, and for the checks. It is held in memory:
// what is added is gone when CanUEven closes. Its calendar answers in the same shape as a real one
// (calendar.mjs), so an app made with it works with the owner's own calendar.
import { EVENTS_TOOL, eventsAnswer } from './events.mjs';
import { plain } from './store.mjs';

const reads = { readOnlyHint: true, openWorldHint: false }, adds = { readOnlyHint: false, destructiveHint: false };
export const exampleTools = [
  EVENTS_TOOL,
  { name: 'add_event', title: 'Add to the calendar', description: 'Puts one event in the calendar.', annotations: adds,
    inputSchema: { type: 'object', additionalProperties: false, required: ['title', 'start'], properties: {
      title: { type: 'string', description: 'What it is' }, start: { type: 'string', description: 'When it starts, such as 2026-12-24T15:30' },
      minutes: { type: 'integer', minimum: 1, maximum: 1440, description: 'How long it takes; 60 when left out' }, where: { type: 'string', description: 'The place' } } } },
  { name: 'todos', title: 'Read the to-do list', description: 'The things to do, the ones due first. Answers { todos: [{ id, text, due, done }] }; due is a day such as 2026-12-24, or empty.', annotations: reads,
    inputSchema: { type: 'object', additionalProperties: false, properties: { done: { type: 'boolean', description: 'true: also the finished ones' } } } },
  { name: 'add_todo', title: 'Add to the to-do list', description: 'Puts one thing on the to-do list.', annotations: adds,
    inputSchema: { type: 'object', additionalProperties: false, required: ['text'], properties: { text: { type: 'string', description: 'What to do' }, due: { type: 'string', description: 'The day it is due, such as 2026-12-24' } } } },
  { name: 'finish_todo', title: 'Tick off a to-do', description: 'Marks one thing on the to-do list as done.', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    inputSchema: { type: 'object', additionalProperties: false, required: ['id'], properties: { id: { type: 'string', description: 'The id, from todos' } } } },
];

const two = (n) => String(n).padStart(2, '0');
const dayText = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

export function exampleDriver({ now = Date.now } = {}) {
  const event = (title, start, minutes, where = '') => ({ title, start, end: start + minutes * 60000, allDay: false, where });
  /** The made-up days around today, made anew for each question: CanUEven can run for weeks. */
  function around() {
    const today = new Date(now()); today.setHours(0, 0, 0, 0);
    const at = (days, h, m = 0) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + days, h, m).getTime();
    // one that is always just ahead, and still today late in the evening
    const soon = Math.min(Math.ceil((now() + 20 * 60000) / 900000) * 900000, at(1, 0) - 1000);
    return [
      event('Coffee with Priya', soon, 30, 'Corner Café'), event('Call the plumber', soon + 90 * 60000, 15),
      event('Team lunch', at(1, 12, 30), 60, 'Canteen'), event('Dentist', at(1, 16), 45, '12 Mill Lane'),
      { title: 'Bins go out', start: at(2, 0), end: at(3, 0), allDay: true, where: '' }, event('Piano lesson', at(3, 17, 30), 45, 'Music school'), event('Dinner at Sam\'s', at(5, 19), 150, '8 Hill Road'),
    ];
  }
  const added = [];                        // what was put in by hand
  const day1 = new Date(now()); day1.setHours(0, 0, 0, 0);
  const at = (days, h) => new Date(day1.getFullYear(), day1.getMonth(), day1.getDate() + days, h).getTime();
  const todos = [
    { id: 't1', text: 'Buy oat milk', due: dayText(day1), done: false }, { id: 't2', text: 'Book the train to Leeds', due: dayText(new Date(at(1, 12))), done: false },
    { id: 't3', text: 'Water the plants', due: '', done: false }, { id: 't4', text: 'Renew the library card', due: dayText(new Date(at(4, 12))), done: false }, { id: 't5', text: 'Post the parcel', due: '', done: true },
  ];
  let next = 6;
  const answer = (data, text) => ({ data, text: text ?? JSON.stringify(data), failed: false });
  const day = (v) => {
    if (!v) return '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw plain('Write the day like 2026-12-24.', 'bad-args');
    return v;
  };
  return {
    tools: async () => exampleTools,
    async call(name, args) {
      if (name === 'events') return answer(eventsAnswer([...around(), ...added], args, { now: now() }));
      if (name === 'add_event') {
        const start = new Date(/^\d{4}-\d{2}-\d{2}$/.test(args.start) ? `${args.start}T00:00` : args.start).getTime();
        if (Number.isNaN(start)) throw plain('Write the start like 2026-12-24T15:30.', 'bad-args');
        added.push(event(args.title, start, args.minutes ?? 60, args.where ?? ''));
        return answer({ added: args.title }, `Added "${args.title}".`);
      }
      if (name === 'todos') return answer({ todos: todos.filter((t) => args.done || !t.done).map((t) => ({ ...t })).sort((a, b) => (a.due || '9').localeCompare(b.due || '9')) });
      if (name === 'add_todo') { const t = { id: `t${next++}`, text: args.text, due: day(args.due), done: false }; todos.push(t); return answer({ added: t }, `Added "${t.text}".`); }
      const t = todos.find((x) => x.id === args.id);
      if (!t) return { data: null, text: 'There is no to-do with that id.', failed: true };
      t.done = true;
      return answer({ done: { ...t } }, `Done: "${t.text}".`);
    },
    stop() {},
  };
}
