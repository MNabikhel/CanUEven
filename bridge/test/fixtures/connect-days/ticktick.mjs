// TickTick. Names of the tools and what they do: help.ticktick.com/articles/7438129581631995904 (22 December 2026).
import { day, moment, FRIDAY, f, looks, changes, failed } from './days.mjs';

const stamp = (n, h, m = 0) => moment(n, h, m).replace('Z', '+0000');       // "2026-12-25T09:00:00.000+0000"
const task = (id, title, more = {}) => ({ id, projectId: 'p-home-61', title, content: '', desc: '', isAllDay: false, timeZone: 'Europe/London', priority: 0, status: 0, tags: [], sortOrder: -1099511627776, kind: 'TEXT', etag: 'k3x9q0ab', ...more });
const LONG = `## Steps\n\n1. Take the photos of the kitchen.\n2. Ask **Priya** for the plan.\n\n${'The builder wrote a lot about tiles, sockets and paint, and none of it is decided yet. '.repeat(70)}\n\n## Agreed\n\nAgreed on the phone: work begins on 11 January, and the deposit is 1,500.\n\n${'More about the colour of the doors, which can wait until spring. '.repeat(40)}`;
const all = [
  task('66f1a0c1', 'Water the plants', { dueDate: stamp(0, 8), startDate: stamp(0, 8), repeatFlag: 'RRULE:FREQ=WEEKLY;INTERVAL=1' }),
  task('66f1a0c2', 'Plan the new kitchen', { dueDate: stamp(0, 18, 30), startDate: stamp(0, 18, 30), priority: 5, content: LONG, items: [{ id: 'i1', title: 'Photos', status: 2 }, { id: 'i2', title: 'Plan from Priya', status: 0 }] }),
  task('66f1a0c3', 'Book the train to York', { dueDate: stamp(3, 12), startDate: stamp(3, 12), projectId: 'p-work-12', priority: 3, tags: ['travel'] }),
  task('66f1a0c4', 'Boiler service', { dueDate: stamp(20, 9), content: 'Mr Hale comes between 9 and 11. He needs the code of the side gate: 4471.' }),
  task('66f1a0c5', 'Old gym card', {}),
];
/** A list as many servers give it: every thing a text of its own, and all of them as data under "result". */
const listed = (things) => ({ content: things.map((x) => ({ type: 'text', text: JSON.stringify(x) })), structuredContent: { result: things } });
const one = (x) => ({ content: [{ type: 'text', text: JSON.stringify(x) }], structuredContent: x });

const taskId = f.s('Task ID'), projectId = f.s('ID of the list the task is in'), startDate = f.s('Start, yyyy-MM-dd'), endDate = f.s('End, yyyy-MM-dd');
const fields = { title: f.s('Title of the task'), content: f.s('Description'), dueDate: f.s('Due date, yyyy-MM-dd or yyyy-MM-ddTHH:mm:ss'), priority: f.i('0 none, 1 low, 3 medium, 5 high', { enum: [0, 1, 3, 5] }), projectId: f.s('ID of the list, empty for the inbox'), tags: f.l('Tags') };
export default {
  id: 'ticktick', name: 'TickTick',
  assumed: 'every field, every answer and all hints: only names and purposes are documented. That ticking off, deleting and commenting want the list (projectId) as well as the task (taskId); numbers for status (0 open, 2 done) and priority; that search_task gives ids, titles, days and links but not the text of a task ("task IDs, titles, links, and more")',
  tools: [
    looks('search_task', 'Search tasks by keyword. Returns task IDs, titles, links, and more.', { query: f.s('Keyword') }, ['query']),
    looks('get_task_by_id', 'Get the full content of a task by task ID.', { taskId }, ['taskId']),
    looks('list_undone_tasks_by_time_query', 'List undone tasks for a preset time range. Defaults to today.', { timeQuery: f.s('Range', { enum: ['today', 'last24hour', 'last7day', 'tomorrow', 'next24hour', 'next7day'] }) }),
    looks('list_undone_tasks_by_date', 'List undone tasks within a date range of at most 14 days.', { startDate, endDate, projectIds: f.l('List IDs') }, ['startDate', 'endDate']),
    looks('list_completed_tasks_by_date', 'List completed tasks in a list within a date range.', { startDate, endDate, projectIds: f.l('List IDs') }),
    looks('filter_tasks', 'Filter tasks by date, list, priority, tag, type and status.', { startDate, endDate, projectIds: f.l('List IDs'), priority: f.l('Priorities', { type: 'integer' }), tag: f.l('Tags'), status: f.l('Status', { type: 'integer' }) }),
    looks('list_projects', 'Get all lists.'), looks('get_project_with_undone_tasks', 'Get a list with its undone tasks.', { projectId }, ['projectId']),
    looks('get_task_in_project', 'Get a task in a list.', { projectId, taskId }, ['projectId', 'taskId']), looks('list_columns', 'Get the sections of a list.', { projectId }, ['projectId']),
    looks('get_comment', 'Get the comments of a task.', { projectId, taskId }, ['projectId', 'taskId']), looks('list_tags', 'Get all tags.'), looks('list_project_members', 'Members of a shared list.', { projectId }, ['projectId']),
    looks('list_habits', 'Get all habits.'), looks('get_habit_checkins', 'Get check-in records of habits.', { habitIds: f.l('Habit IDs'), startDate, endDate }, ['habitIds']),
    looks('get_focuses_by_time', 'Get focus records within a time range of up to one month.', { from: f.s('Start, yyyy-MM-dd'), to: f.s('End, yyyy-MM-dd') }, ['from', 'to']),
    looks('list_calendars', 'Get the connected calendars.'), looks('query_calendar_events', 'Query events of connected calendars. Defaults to the next three months.', { startDate, endDate, calendarIds: f.l('Calendar IDs') }), looks('list_countdowns', 'Get all countdowns.'),
    changes('create_task', 'Create a task with properties such as title, description, date, priority, list, and tags.', fields, ['title']),
    changes('batch_add_tasks', 'Create several tasks.', { tasks: f.l('Tasks', f.o(fields, ['title'])) }, ['tasks']),
    changes('update_task', 'Update a task.', { taskId, ...fields }, ['taskId']), changes('move_task', 'Move a task to another list.', { taskId, fromProjectId: f.s('List ID now'), toProjectId: f.s('List ID then') }, ['taskId', 'toProjectId']),
    changes('complete_task', 'Mark a task as completed.', { projectId, taskId }, ['projectId', 'taskId']), changes('complete_checklist_item', 'Complete an item of a checklist.', { taskId, itemId: f.s('Item ID') }, ['taskId', 'itemId']),
    changes('delete_task', 'Move a task to the Trash.', { projectId, taskId }, ['projectId', 'taskId'], true), changes('add_comment', 'Add a comment to a task.', { projectId, taskId, content: f.s('The comment') }, ['projectId', 'taskId', 'content']),
    changes('create_project', 'Create a list.', { name: f.s('Name') }, ['name']), changes('create_tag', 'Create a tag.', { name: f.s('Name') }, ['name']),
    changes('create_habit', 'Create a habit.', { name: f.s('Name') }, ['name']), changes('upsert_habit_checkins', 'Create or update habit check-ins of the past 90 days.', { habitId: f.s('Habit ID'), date: f.s('Day, yyyy-MM-dd'), value: f.n('How much') }, ['habitId', 'date']),
    changes('create_focus', 'Create a focus record.', { startTime: f.s('Start'), endTime: f.s('End'), note: f.s('Note') }, ['startTime', 'endTime']), changes('update_focus', 'Update the note of a focus record. The duration cannot be changed.', { focusId: f.s('Focus ID'), note: f.s('Note') }, ['focusId']),
  ],
  answer(tool, a) {
    const known = all.find((x) => x.id === a.taskId), here = (x) => new Date(x).toLocaleDateString('sv-SE'), within = (from, to) => all.filter((x) => x.dueDate && here(x.dueDate) >= from && here(x.dueDate) <= to);
    if (tool === 'search_task') return listed(all.filter((x) => a.query.toLowerCase().split(/\s+/).every((w) => `${x.title} ${x.content}`.toLowerCase().includes(w))).map((x) => ({ id: x.id, projectId: x.projectId, title: x.title, dueDate: x.dueDate, url: `https://ticktick.com/webapp/#p/${x.projectId}/tasks/${x.id}` })));
    if (tool === 'get_task_by_id') return known ? one(known) : failed('Task not found.');
    if (tool === 'list_undone_tasks_by_time_query') return listed(within(day(0), day(a.timeQuery === 'next7day' ? 7 : 0)));
    if (tool === 'list_undone_tasks_by_date') return listed(within(a.startDate, a.endDate));
    if (tool === 'list_completed_tasks_by_date') return listed([task('66f1a0b7', 'Pay the window cleaner', { status: 2, completedTime: stamp(-1, 17, 5), dueDate: stamp(-1, 12) })]);
    if (tool === 'filter_tasks') return listed(all);
    if (tool === 'list_projects') return listed([{ id: 'p-home-61', name: '🏡Home', color: '#F18181', closed: false, groupId: null, viewMode: 'list', permission: 'write', kind: 'TASK', sortOrder: 0 }, { id: 'p-work-12', name: '💼Work', color: '#4AA6EF', closed: false, viewMode: 'kanban', permission: 'write', kind: 'TASK', sortOrder: 1 }]);
    if (tool === 'list_habits') return listed([{ id: 'h-1', name: 'Reading', iconRes: 'habit_reading', color: '#97E38B', status: 0, encouragement: 'A page a day', goal: 1, unit: 'Count', totalCheckIns: 41, currentStreak: 6 }, { id: 'h-2', name: 'Run', iconRes: 'habit_run', color: '#4AA6EF', status: 0, encouragement: '', goal: 5, unit: 'km', totalCheckIns: 12, currentStreak: 0 }]);
    if (tool === 'get_focuses_by_time') return listed([{ id: 'f1', type: 0, startTime: stamp(-1, 9), endTime: stamp(-1, 9, 50), duration: 3000, note: '', tasks: [{ taskId: '66f1a0c2', title: 'Plan the new kitchen' }] }, { id: 'f2', type: 0, startTime: stamp(0, 7), endTime: stamp(0, 7, 25), duration: 1500, note: 'Quiet morning', tasks: [] }]);
    if (tool === 'query_calendar_events') return listed([{ id: 'e1', calendarId: 'c1', title: 'Coffee with Mia', dueStart: null, startDate: stamp(1, 10), endDate: stamp(1, 10, 45), isAllDay: false, location: 'Station cafe', attendees: [] }]);
    if (tool === 'list_countdowns') return listed([{ id: 'cd1', name: "Mia's wedding", date: day(53), type: 1, iconRes: 'heart', color: '#F18181', daysLeft: 53 }, { id: 'cd2', name: 'Holiday in Wales', date: day(120), type: 1, iconRes: 'plane', color: '#4AA6EF', daysLeft: 120 }]);
    if (a.taskId && !known) return failed('Task not found.');
    return one({ id: a.taskId ?? 'new', title: a.title ?? '' });
  },
  asks: [
    { say: 'What is on my list for today?', tool: 'list_undone_tasks_by_time_query', model: 'list_undone_tasks_by_time_query\ntimeQuery: today', list: true, shows: [/1\. Water the plants \(due Today/, /2\. Plan the new kitchen/], hides: [/, 0\)/, /York/, /66f1/] },
    { say: 'what tasks do I have?', tool: ['list_undone_tasks_by_time_query', 'list_undone_tasks_by_date', 'filter_tasks'], model: 'list_undone_tasks_by_time_query\ntimeQuery: next7day', list: true, shows: [/Water the plants/, /train to York \(due /], hides: [/, 0\)/, /Boiler/] },
    { say: 'what was agreed in the second one?', after: 0, whole: true, tool: 'get_task_by_id', model: null, shows: [/11 January/, /1,500/] },
    { say: 'read the second one', after: 0, whole: true, tool: 'get_task_by_id', model: null, shows: [/Plan the new kitchen/, /photos of the kitchen/], hides: [/##/, /k3x9q0ab/] },
    { say: 'move the first one to Friday', after: 0, whole: true, tool: 'update_task', model: `update_task\ndueDate: ${FRIDAY}`, shows: [/^which one: Water the plants/m, /\(Friday\)/], sends: { taskId: '66f1a0c1', dueDate: FRIDAY } },
    { say: 'postpone the boiler service to Friday', tool: 'update_task', model: `update_task\ndueDate: ${FRIDAY}`, shows: [/which one: Boiler service/], sends: { taskId: '66f1a0c4', dueDate: FRIDAY } },
    { say: 'mark the train to York as done', tool: 'complete_task', model: 'complete_task', shows: [/which one: Book the train to York/], sends: { taskId: '66f1a0c3', projectId: 'p-work-12' } },
    { say: 'delete the old gym card', tool: 'delete_task', model: 'delete_task', shows: [/which one: Old gym card/], sends: { taskId: '66f1a0c5', projectId: 'p-home-61' } },
    { say: 'add a task: call the bank tomorrow, important', tool: 'create_task', model: `create_task\ntitle: Call the bank\ndueDate: ${day(1)}\npriority: 5`, shows: [/title: Call the bank/], sends: { title: 'Call the bank', dueDate: day(1), priority: 5 } },
    { say: 'when is the boiler service?', tool: 'search_task', model: 'search_task\nquery: boiler', shows: [/Boiler service/, /due: /], hides: [/https?:/] },
    { say: 'what is the code of the side gate?', tool: ['search_task', 'filter_tasks'], model: 'search_task\nquery: side gate', shows: [/Boiler service/], about: 'its search gives titles only: the code itself takes a second question' },
    { say: 'what did I finish yesterday?', tool: 'list_completed_tasks_by_date', model: `list_completed_tasks_by_date\nstartDate: ${day(-1)}\nendDate: ${day(-1)}`, shows: [/Pay the window cleaner/, /done/] },
    { say: 'how is my reading habit going?', tool: ['list_habits', 'get_habit_checkins'], model: 'list_habits', shows: [/Reading/, /streak: 6/], hides: [/#97E38B/] },
    { say: 'check off my reading habit for today', tool: 'upsert_habit_checkins', model: `upsert_habit_checkins\ndate: ${day(0)}\nvalue: 1`, shows: [/which one: Reading/], sends: { habitId: 'h-1', date: day(0) } },
    { say: 'how long did I focus this week?', tool: 'get_focuses_by_time', model: `get_focuses_by_time\nfrom: ${day(-1)}\nto: ${day(5)}`, shows: [/3000|50 min/, /1500|25 min/, /new kitchen/] },
    { say: 'what is on my calendar tomorrow?', tool: 'query_calendar_events', model: `query_calendar_events\nstartDate: ${day(1)}\nendDate: ${day(1)}`, list: true, shows: [/Coffee with Mia \(Tomorrow .*Station cafe\)/] },
    { say: "how many days until Mia's wedding?", tool: 'list_countdowns', model: 'list_countdowns', shows: [/Mia's wedding/, /53/] },
    { say: 'which lists do I have?', tool: 'list_projects', model: 'list_projects', shows: [/Home/, /Work/], hides: [/#F18181/, /p-home/] },
    { say: '加一个任务：买牛奶', tool: 'create_task', model: 'create_task\ntitle: 买牛奶', shows: [/title: 买牛奶/], sends: { title: '买牛奶' } },
    { say: 'finish the budget', tool: 'complete_task', model: 'complete_task', shows: [/nothing called "budget"/], sends: null },
    { say: 'make my last focus ten minutes longer', tool: ['update_focus', 'create_focus'], model: 'The duration cannot be changed.', shows: [/could not work out|no way to do that|wants to know which/], sends: null },
  ],
};
