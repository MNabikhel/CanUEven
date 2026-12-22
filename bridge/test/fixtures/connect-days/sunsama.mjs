// Sunsama. What its connector can do: help.sunsama.com/docs/ai/mcp (22 December 2026). It names no tool there: every name below is made up.
import { day, moment, FRIDAY, both, text, f, looks, changes } from './days.mjs';

const task = (n, title, more = {}) => ({ _id: `66f0c3a9e4b0d5${n}`, title, notes: '', completed: false, completedAt: null, day: day(0), dueDate: null, timeEstimate: 30, actualTime: 0, channel: { _id: 'ch1', name: 'Work', color: '#4b9cd3' }, subtasks: [], integration: null, sortOrder: -1690000 + n, createdAt: moment(-6, 9), lastModified: moment(-1, 9), private: false, ...more });
const all = [
  task(41, 'Send the offer to Harbour Foods', { timeEstimate: 45, actualTime: 25, notes: '<p>Price agreed with <strong>Priya</strong>: 4,200 a month.</p><p><a href="https://docs.example.com/x">The sheet</a></p>', subtasks: [{ _id: 's1', title: 'Ask Mia for the logo', completed: true }, { _id: 's2', title: 'Attach the terms', completed: false }], integration: { service: 'gmail', url: 'https://mail.example.com/1' } }),
  task(42, 'Prepare the demo', { timeEstimate: 90 }),
  task(43, 'Order badges for the fair', { completed: true, completedAt: moment(0, 0, 10) }),
  task(44, 'Book the venue', { day: day(9), channel: { _id: 'ch2', name: 'Spring fair', color: '#e67e22' } }),
];
// a meeting written on the clock of Tokyo, and one that takes the whole day: it "ends" on the day after
const inTokyo = (n, h, m = 0) => `${new Date(Date.parse(moment(n, h, m)) + 9 * 3600000).toISOString().slice(0, 19)}+09:00`;
const event = (n, title, start, end, more = {}) => ({ id: `evt_${n}`, calendarId: 'sam@example.com', title, start, end, isAllDay: false, status: 'confirmed', attendees: [], location: null, description: '', hangoutLink: null, colorId: '7', ...more });
const events = [
  event(1, 'Mia is away', { date: day(0) }, { date: day(1) }, { isAllDay: true }),
  event(2, 'Call with Tokyo', { dateTime: inTokyo(0, 15), timeZone: 'Asia/Tokyo' }, { dateTime: inTokyo(0, 15, 45), timeZone: 'Asia/Tokyo' }, { attendees: [{ displayName: 'Aiko Mori', email: 'aiko@example.com', responseStatus: 'accepted', self: false }, { displayName: 'Mia Lopez', email: 'mia@example.com', responseStatus: 'declined' }], hangoutLink: 'https://meet.example.com/abc' }),
  event(3, 'Dentist', { dateTime: moment(1, 9, 30) }, { dateTime: moment(1, 10) }, { location: 'Station Road 4' }),
];
const thread = `# Venue research\n\n${Array.from({ length: 45 }, (_, i) => `## Place ${i + 1}\n\nThe hall in street ${i + 1} has ${40 + i} seats, a kitchen and [a page](https://venues.example.com/${i}). It is far from the station and was put aside after a first look at the plan.\n`).join('\n')}\n## What was chosen\n\n**Old Mill** is the best one: 120 seats, 900 a day, free on the 14th.\n\n${'The other places stay on the list for next year. '.repeat(20)}`;

export default {
  id: 'sunsama', name: 'Sunsama',
  assumed: 'ALL names of tools, all fields, all descriptions, annotations and answers. Documented is only what it can do: create, edit, complete and reschedule tasks and subtasks; read, create and move events, timebox tasks; start and stop timers; weekly objectives, channels, agent threads; no mail. That there is a search for tasks is a guess that much depends on',
  tools: [
    looks('get-tasks-by-day', 'Get the tasks planned for a day.', { day: f.s('YYYY-MM-DD, today when left out'), completionFilter: f.s('Which ones', { enum: ['all', 'incomplete', 'completed'] }) }),
    looks('get-backlog', 'Get the tasks that are not planned for a day.'),
    looks('search-tasks', 'Search tasks by their title and notes.', { query: f.s('Words to look for'), limit: f.i('Results, 20 when left out') }, ['query']),
    looks('get-task', 'Get one task with its notes, subtasks and comments.', { taskId: f.s('Task ID') }, ['taskId']),
    changes('create-task', 'Create a task.', { task: f.o({ title: f.s('Title'), day: f.s('Day to plan it for, YYYY-MM-DD'), notes: f.s('Notes'), timeEstimate: f.i('Minutes'), channelId: f.s('Channel ID') }, ['title']) }, ['task']),
    changes('edit-task', 'Edit the title, notes, time estimate or channel of a task.', { taskId: f.s('Task ID'), changes: f.o({ title: f.s('Title'), notes: f.s('Notes'), timeEstimate: f.i('Minutes'), dueDate: f.s('YYYY-MM-DD') }) }, ['taskId', 'changes']),
    changes('complete-task', 'Mark a task as complete.', { taskId: f.s('Task ID') }, ['taskId']),
    changes('reschedule-task', 'Move a task to another day.', { taskId: f.s('Task ID'), newDay: f.s('YYYY-MM-DD') }, ['taskId', 'newDay']),
    changes('add-subtask', 'Add a subtask to a task.', { taskId: f.s('Task ID'), title: f.s('Title') }, ['taskId', 'title']),
    changes('complete-subtask', 'Mark a subtask as complete.', { taskId: f.s('Task ID'), subtaskId: f.s('Subtask ID') }, ['taskId', 'subtaskId']),
    changes('add-comment', 'Add a comment to a task.', { taskId: f.s('Task ID'), text: f.s('Comment') }, ['taskId', 'text']),
    looks('get-calendar-events', 'Get the calendar events between two days.', { startDay: f.s('YYYY-MM-DD'), endDay: f.s('YYYY-MM-DD') }, ['startDay']),
    changes('create-calendar-event', 'Create a calendar event.', { title: f.s('Title'), start: f.s('YYYY-MM-DDTHH:MM'), end: f.s('YYYY-MM-DDTHH:MM') }, ['title', 'start']),
    changes('move-calendar-event', 'Move a calendar event to another time.', { eventId: f.s('Event ID'), start: f.s('YYYY-MM-DDTHH:MM') }, ['eventId', 'start']),
    changes('timebox-task', 'Put a task on the calendar at a time.', { taskId: f.s('Task ID'), start: f.s('YYYY-MM-DDTHH:MM') }, ['taskId', 'start']),
    changes('start-timer', 'Start the timer of a task.', { taskId: f.s('Task ID') }, ['taskId']), changes('stop-timer', 'Stop the timer that is running.'),
    looks('get-weekly-objectives', 'Get the objectives of a week.', { weekOf: f.s('A day in the week, YYYY-MM-DD') }), changes('create-weekly-objective', 'Create an objective for a week.', { title: f.s('Title') }, ['title']),
    looks('get-channels', 'Get the channels that tasks are sorted into.'), looks('get-agent-threads', 'Get threads with agents, with their text.', { query: f.s('Words in the title') }), changes('attach-agent-thread', 'Attach a thread to a task.', { threadId: f.s('Thread ID'), taskId: f.s('Task ID') }, ['threadId', 'taskId']),
    looks('get-workspace-preferences', 'Get the settings of the workspace.'),
  ],
  answer(tool, a) {
    if (tool === 'get-tasks-by-day') { const some = all.filter((x) => x.day === (a.day ?? day(0)) && (a.completionFilter === 'incomplete' ? !x.completed : a.completionFilter === 'completed' ? x.completed : true)); return both({ day: a.day ?? day(0), tasks: some, totalTimeEstimate: 165 }, `${some.length} tasks`); }
    if (tool === 'search-tasks') { const w = a.query.toLowerCase().split(/\s+/), some = all.filter((x) => w.every((y) => `${x.title} ${x.notes}`.toLowerCase().includes(y))); return both({ tasks: some }, `${some.length} tasks`); }
    if (tool === 'get-task') return both({ task: all.find((x) => x._id === a.taskId) ?? null });
    if (tool === 'get-calendar-events') { const some = events.filter((x) => { const d = x.start.date ?? (x.id === 'evt_2' ? day(0) : day(1)); return d >= a.startDay && d <= (a.endDay ?? a.startDay); }); return both({ events: some, nextPageToken: null }, `${some.length} events`); }
    if (tool === 'get-weekly-objectives') return both({ weekOf: a.weekOf ?? day(0), objectives: [{ _id: 'o1', title: 'Close Harbour Foods', completed: false, streamIds: ['ch1'], alignedTaskIds: [all[0]._id] }, { _id: 'o2', title: 'Fair is ready to go', completed: true, streamIds: ['ch2'], alignedTaskIds: [] }] });
    if (tool === 'get-agent-threads') return text(thread);
    if (tool === 'get-channels') return both({ channels: [{ _id: 'ch1', name: 'Work', color: '#4b9cd3' }, { _id: 'ch2', name: 'Spring fair', color: '#e67e22' }] });
    return both({ success: true, taskId: a.taskId ?? 'new' }, 'Done.');
  },
  asks: [
    { say: 'what is on my plan for today?', tool: 'get-tasks-by-day', model: `get-tasks-by-day\nday: ${day(0)}`, list: true, shows: [/Send the offer/, /Prepare the demo/, /badges.*done/], hides: [/Book the venue/, /66f0c3/, /https/, /<p>/, /#4b9/] },
    { say: 'finish the second one', after: 0, whole: true, tool: 'complete-task', model: 'complete-task', shows: [/which one: Prepare the demo/], sends: { taskId: '66f0c3a9e4b0d542' }, about: 'after the plan for today' },
    { say: 'show my tasks', tool: 'get-tasks-by-day', model: 'get-tasks-by-day\ncompletionFilter: incomplete', list: true, shows: [/1\. Send the offer/, /2\. Prepare the demo/], hides: [/badges/, /66f0/] },
    { say: 'finish the second one', after: 2, whole: true, tool: 'complete-task', model: 'complete-task', shows: [/which one: Prepare the demo/], sends: { taskId: '66f0c3a9e4b0d542' } },
    { say: 'move the offer to Friday', tool: 'reschedule-task', model: `reschedule-task\nnewDay: ${FRIDAY}`, shows: [/which one: Send the offer/, /\(Friday\)/], sends: { taskId: '66f0c3a9e4b0d541', newDay: FRIDAY } },
    { say: 'add a task for tomorrow: call the printer', tool: 'create-task', model: `create-task\ntask.title: Call the printer\ntask.day: ${day(1)}`, shows: [/Call the printer/], hides: [/which one/], sends: { task: { title: 'Call the printer', day: day(1) } } },
    { say: 'what meetings do I have today?', tool: 'get-calendar-events', model: `get-calendar-events\nstartDay: ${day(0)}`, list: true, shows: [/Call with Tokyo \(Today 15:00-15:45\)/, /Mia is away/], hides: [/Dentist/, /https/, /evt_/] },
    { say: 'is Mia away tomorrow?', tool: 'get-calendar-events', model: `get-calendar-events\nstartDay: ${day(0)}\nendDay: ${day(1)}`, shows: [/Mia is away/], hides: [/Mia is away[^\n]*until: tomorrow/], about: 'a whole day ends on the day itself' },
    { say: 'when and where is the dentist?', tool: 'get-calendar-events', model: `get-calendar-events\nstartDay: ${day(0)}\nendDay: ${day(7)}`, shows: [/Dentist.*tomorrow, .* 09:30/, /Station Road 4/] },
    { say: 'move the dentist to Friday at three', after: 8, tool: 'move-calendar-event', model: `move-calendar-event\nstart: ${FRIDAY}T15:00`, shows: [/which one: Dentist/, /\(Friday\)/], sends: { eventId: 'evt_3', start: `${FRIDAY}T15:00` }, about: 'just seen' },
    { say: 'move the dentist to Friday at three', tool: 'move-calendar-event', model: `move-calendar-event\nstart: ${FRIDAY}T15:00`, shows: [/which one: Dentist/], sends: { eventId: 'evt_3', start: `${FRIDAY}T15:00` }, about: 'not seen before; only tasks can be searched' },
    { say: 'start the timer for the offer', tool: 'start-timer', model: 'start-timer\ntaskId: offer', shows: [/which one: Send the offer/], sends: { taskId: '66f0c3a9e4b0d541' } },
    { say: 'stop the timer', tool: 'stop-timer', model: 'stop-timer', shows: [/Stop timer/], sends: {} },
    { say: 'how much time did I spend on the offer?', tool: 'search-tasks', model: 'search-tasks\nquery: offer', shows: [/actual time: 25/, /4,200/], hides: [/docs\.example/] },
    { say: 'what are my goals for this week?', tool: 'get-weekly-objectives', model: 'get-weekly-objectives', shows: [/Close Harbour Foods/, /Fair is ready to go.*done/] },
    { say: 'which venue was chosen in the agent thread?', tool: 'get-agent-threads', model: 'get-agent-threads\nquery: venue', shows: [/Old Mill/, /900 a day/], hides: [/https/], about: 'at the end of 10,000 characters' },
    { say: '今天有什么任务？', tool: 'get-tasks-by-day', model: `get-tasks-by-day\nday: ${day(0)}`, shows: [/Send the offer/] },
    { say: 'finish the passport', tool: 'complete-task', model: 'complete-task', shows: [/nothing called "passport"/], sends: null },
    { say: 'delete the offer', tool: ['complete-task', 'edit-task'], model: 'None of these tools can delete a task.', shows: [/could not work out|no way to do that|wants to know which/], sends: null },
    { say: 'reply to the mail from Priya', tool: ['add-comment', 'edit-task'], model: 'There is no tool for mail.', shows: [/could not work out|no way to do that|wants to know which/], sends: null },
  ],
};
