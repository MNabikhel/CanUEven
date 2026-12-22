// Any.do. Names of the tools, what they do, { message, data } and next_cursor: any.do/developers (22 December 2026).
// Changes to a task or event that exists only open a preview there, saved after a press in Any.do's own app: never offered as done.
import { day, FRIDAY, json, f, looks, changes } from './days.mjs';

const task = (id, title, more = {}) => ({ id, title, status: 'UNCHECKED', due_date: null, list_id: 'l_01', list_name: 'Personal', priority: 'Normal', note: null, tags: [], subtasks_count: 0, assigned_to: null, is_recurring: false, last_update: `${day(-3)}T08:11:09`, ...more });
const NOTE = `<div>Call on ${day(-1)} with <b>Priya Nair</b>.</div>${'<div>They spoke about crates, pallets, labels and the ramp behind the hall at length.</div>'.repeat(60)}<div>Agreed: 40 crates a week from March, paid within 14 days.</div>${'<div>Small talk about the weather and the new office.</div>'.repeat(30)}`;
const all = [
  task('t_501', 'Pick up the parcel', { due_date: `${day(0)}T12:00:00` }),
  task('t_502', 'Prepare the visit of Harbour Foods', { due_date: `${day(0)}T16:30:00`, priority: 'High', note: NOTE, list_id: 'l_02', list_name: 'Work', subtasks_count: 2 }),
  task('t_503', 'Dentist', { due_date: `${day(1)}T09:00:00` }),
  task('t_504', 'Milk', { list_id: 'l_03', list_name: 'Shopping' }), task('t_505', 'Dishwasher salt', { list_id: 'l_03', list_name: 'Shopping' }),
];
const TEAMS = `<html><body><p>Agenda: prices for spring.</p>${'<p>________________</p><p>Join on your computer or mobile app: <a href="https://meet.example.com/l/19%3ameeting">Click here</a>. Learn more | Meeting options | Reset PIN</p>'.repeat(25)}</body></html>`;
const events = [
  { id: 'ev_1', calendar_id: 'cal_9', title: 'Budget round', start: `${day(1)}T11:00:00`, end: `${day(1)}T12:00:00`, all_day: false, location: 'Room 2', attendees: [{ email: 'mia.lopez@example.com', name: 'Mia Lopez', response: 'accepted' }], description: TEAMS, html_link: 'https://calendar.example.com/e/1' },
  { id: 'ev_2', calendar_id: 'cal_9', title: 'Lunch with Sam', start: `${day(3)}T12:30:00`, end: `${day(3)}T13:30:00`, all_day: false, location: null, attendees: [], description: null, html_link: 'https://calendar.example.com/e/2' },
];
const ok = (data) => json({ message: 'OK', data }), no = (message) => json({ message, data: null });

const from = f.s('Start of the range, ISO 8601'), to = f.s('End of the range, ISO 8601'), cursor = f.s('next_cursor of the last page'), limit = f.i('Page size', { minimum: 1, maximum: 100 }), id = (what) => f.s(`ID of the ${what}`);
export default {
  id: 'anydo', name: 'Any.do',
  assumed: 'the fields of every tool (except cursor) and what is inside data; which hints each tool has; that a list, a space and a board are given by their id; the words of reasons other than RATE_LIMIT_EXCEEDED',
  tools: [
    looks('get_tasks', 'Personal and team tasks, filtered by date range, owner, list, workspace, board, section or search text. Paged.', { due_from: from, due_to: to, owner_id: id('owner'), list_id: id('list'), space_id: id('workspace'), board_id: id('board'), section_id: id('section'), search_text: f.s('Words to look for'), cursor, limit }),
    looks('get_task', 'One task by ID.', { task_id: id('task') }, ['task_id']),
    looks('get_completed_tasks_for_date_range', 'Completed team tasks in a date range. Paged.', { start_date: from, end_date: to, space_id: id('workspace'), cursor, limit }, ['start_date', 'end_date']),
    looks('get_subtasks', 'Subtasks of a task.', { task_id: id('task') }, ['task_id']), looks('get_lists', "The user's personal lists.", {}),
    looks('get_active_spaces', 'Workspaces the user is in.', {}), looks('get_workspace_boards', 'Boards of a workspace.', { space_id: id('workspace') }, ['space_id']), looks('get_board_sections', 'Sections of a board.', { board_id: id('board') }, ['board_id']), looks('get_workspace_members', 'Members of a workspace.', { space_id: id('workspace') }, ['space_id']),
    looks('get_connected_calendars', 'The calendars the user has connected.', {}), looks('get_events_for_date_range', 'Events in a date range.', { start_date: from, end_date: to, calendar_ids: f.l('Calendar IDs') }, ['start_date', 'end_date']), looks('get_calendar_event', 'One event by ID.', { event_id: id('event') }, ['event_id']),
    looks('get_user_info', "The signed-in user's name, email and timezone.", {}),
    changes('create_personal_tasks', "Create tasks in the user's personal lists.", { tasks: f.l('The tasks', f.o({ title: f.s('Title'), due_date: f.s('ISO 8601'), list_id: id('list'), note: f.s('Note'), priority: f.s('Priority', { enum: ['Normal', 'High'] }) }, ['title'])) }, ['tasks']),
    changes('create_workspace_tasks', 'Create tasks on a team board, with owners and sections.', { board_id: id('board'), tasks: f.l('The tasks', f.o({ title: f.s('Title'), owner_ids: f.l('Owner IDs'), section_id: id('section') }, ['title'])) }, ['board_id', 'tasks']),
    changes('create_subtasks', 'Add subtasks to a task.', { task_id: id('task'), titles: f.l('Titles') }, ['task_id', 'titles']), changes('update_subtask', "Change a subtask's title, status or owners.", { subtask_id: id('subtask'), title: f.s('Title'), status: f.s('Status', { enum: ['CHECKED', 'UNCHECKED'] }) }, ['subtask_id']),
    changes('create_lists', 'Create personal lists.', { names: f.l('Names') }, ['names']), changes('create_board', 'Create a board with sections and members.', { space_id: id('workspace'), name: f.s('Name') }, ['space_id', 'name']),
    changes('set_reminder', 'Set a one-time reminder on a task.', { task_id: id('task'), remind_at: f.s('ISO 8601') }, ['task_id', 'remind_at']), changes('set_recurring_reminder', 'Set a daily, weekly, monthly or yearly reminder on a personal task.', { task_id: id('task'), frequency: f.s('How often', { enum: ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'] }), start_at: f.s('ISO 8601') }, ['task_id', 'frequency']),
    changes('create_calendar_events', 'Create events, with location and attendees.', { events: f.l('The events', f.o({ title: f.s('Title'), start: f.s('ISO 8601'), end: f.s('ISO 8601'), location: f.s('Place'), attendees: f.l('Email addresses'), calendar_id: id('calendar') }, ['title', 'start', 'end'])) }, ['events']),
    changes('update_task_preview', 'Preview edits to one or more tasks; saved when the user confirms.', { tasks: f.l('The edits', f.o({ id: id('task'), title: f.s('Title'), due_date: f.s('ISO 8601'), status: f.s('Status', { enum: ['CHECKED', 'UNCHECKED'] }) }, ['id'])) }, ['tasks']),
    changes('update_calendar_events_preview', 'Preview edits to events; saved when the user confirms.', { events: f.l('The edits', f.o({ id: id('event'), start: f.s('ISO 8601'), end: f.s('ISO 8601') }, ['id'])) }, ['events']),
    changes('delete_calendar_events_preview', 'Preview deleting events; deleted when the user confirms.', { event_ids: f.l('Event IDs') }, ['event_ids'], true),
  ],
  answer(tool, a) {
    if (tool === 'get_tasks') {
      if (a.list_id && !/^l_\d+$/.test(a.list_id)) return no(`List ${a.list_id} was not found`);
      const q = (a.search_text ?? '').toLowerCase(), d = (x) => String(x.due_date ?? '').slice(0, 10);
      return ok({ tasks: all.filter((x) => (!q || `${x.title} ${x.note ?? ''}`.toLowerCase().includes(q)) && (!a.list_id || x.list_id === a.list_id) && (!a.due_from || d(x) >= a.due_from.slice(0, 10)) && (!a.due_to || (d(x) && d(x) <= a.due_to.slice(0, 10)))), next_cursor: null });
    }
    if (tool === 'get_task') { const x = all.find((y) => y.id === a.task_id); return x ? ok(x) : no('Task was not found'); }
    if (tool === 'get_completed_tasks_for_date_range') return ok({ tasks: [task('t_390', 'Send the invitations', { status: 'CHECKED', completed_at: `${day(-1)}T14:02:00`, assigned_to: { id: 'u_7', name: 'Mia Lopez', avatar_url: 'https://img.example.com/u7.png' } })], next_cursor: null });
    if (tool === 'get_lists') return ok({ lists: [{ id: 'l_01', name: 'Personal', is_default: true, color: null }, { id: 'l_02', name: 'Work', is_default: false, color: '#aa3300' }, { id: 'l_03', name: 'Shopping', is_default: false, color: '#00aa33' }] });
    if (tool === 'get_active_spaces') return no('RATE_LIMIT_EXCEEDED: too many calls. Wait 12 seconds.');
    if (tool === 'get_events_for_date_range') return ok({ events: events.filter((x) => x.start.slice(0, 10) >= a.start_date.slice(0, 10) && x.start.slice(0, 10) <= a.end_date.slice(0, 10)) });
    if (tool === 'set_reminder' && !all.some((x) => x.id === a.task_id)) return no('Task was not found');
    return ok({ id: 'new_1' });
  },
  asks: [
    { say: 'What do I have to do today?', tool: 'get_tasks', model: `get_tasks\ndue_from: ${day(0)}\ndue_to: ${day(0)}`, list: true, shows: [/1\. Pick up the parcel \(due Today 12:00/, /2\. Prepare the visit/], hides: [/Dentist/, /t_50/, /UNCHECKED/] },
    { say: 'read me the second one', after: 0, whole: true, tool: 'get_task', model: null, shows: [/Prepare the visit/, /Priya Nair/], hides: [/<div>/] },
    { say: 'remind me about the first one at eleven', after: 0, whole: true, tool: 'set_reminder', model: `set_reminder\nremind_at: ${day(0)}T11:00:00`, shows: [/which one: Pick up the parcel/], sends: { task_id: 't_501', remind_at: `${day(0)}T11:00:00` } },
    { say: 'what was agreed with Harbour Foods?', tool: 'get_tasks', model: 'get_tasks\nsearch_text: Harbour Foods', shows: [/40 crates a week from March/], hides: [/<div>/] },
    { say: 'move the dentist to Friday', tool: 'update_task_preview', model: `update_task_preview\ntasks.due_date: ${FRIDAY}`, shows: [/only after a press in its own app/, /nothing was changed/], hides: [/Do this\?/], sends: null },
    { say: 'tick off the milk', tool: ['update_task_preview', 'update_subtask'], model: 'update_subtask\nstatus: CHECKED', shows: [/only after a press in its own app/], hides: [/Do this\?/], sends: null },
    { say: 'cancel lunch with Sam', tool: 'delete_calendar_events_preview', model: 'delete_calendar_events_preview', shows: [/only after a press in its own app/], hides: [/Do this\?/], sends: null },
    { say: 'delete the parcel task', tool: 'update_task_preview', model: 'I cannot delete tasks.', shows: [/nothing was changed|could not work out/], hides: [/Do this\?/], sends: null, about: 'tasks can not be deleted there' },
    { say: 'remind me to call the bank tomorrow at ten', tool: 'create_personal_tasks', model: `create_personal_tasks\ntasks.title: Call the bank\ntasks.due_date: ${day(1)}T10:00:00`, shows: [/Call the bank/], hides: [/which one/], sends: { tasks: [{ title: 'Call the bank', due_date: `${day(1)}T10:00:00` }] } },
    { say: 'add eggs and bread to my list', tool: 'create_personal_tasks', model: 'create_personal_tasks\ntasks.title: Eggs\ntasks.title: Bread', shows: [/Eggs/, /Bread/], sends: { tasks: [{ title: 'Eggs' }, { title: 'Bread' }] } },
    { say: 'set a reminder for the dentist tomorrow at eight', tool: 'set_reminder', model: `set_reminder\nremind_at: ${day(1)}T08:00:00`, shows: [/which one: Dentist/], sends: { task_id: 't_503', remind_at: `${day(1)}T08:00:00` } },
    { say: 'put coffee with Priya in my calendar on Friday at three', tool: 'create_calendar_events', model: `create_calendar_events\nevents.title: Coffee with Priya\nevents.start: ${FRIDAY}T15:00:00\nevents.end: ${FRIDAY}T16:00:00`, shows: [/Coffee with Priya/, /\(Friday\)/], sends: { events: [{ title: 'Coffee with Priya', start: `${FRIDAY}T15:00:00`, end: `${FRIDAY}T16:00:00` }] } },
    { say: 'what is on my calendar tomorrow?', tool: 'get_events_for_date_range', model: `get_events_for_date_range\nstart_date: ${day(1)}\nend_date: ${day(1)}`, list: true, shows: [/Budget round \(Tomorrow 11:00-12:00, Room 2\)/], hides: [/meet\.example/, /Lunch with Sam/] },
    { say: 'what is on my shopping list?', tool: 'get_tasks', model: 'get_tasks\nlist_id: shopping', shows: [/Milk/, /Dishwasher salt/], about: 'a name is not a number' },
    { say: 'find the task about the boiler', tool: 'get_tasks', model: 'get_tasks\nsearch_text: boiler', shows: [/found nothing/], sends: null },
    { say: 'what did my team finish this week?', tool: 'get_completed_tasks_for_date_range', model: `get_completed_tasks_for_date_range\nstart_date: ${day(-1)}\nend_date: ${day(5)}`, shows: [/Send the invitations/, /Mia Lopez/], hides: [/img\.example/] },
    { say: 'which lists do I have?', tool: 'get_lists', model: 'get_lists', shows: [/Work/, /Shopping/], hides: [/#aa3300/, /l_02/] },
    { say: 'which workspaces am I in?', tool: 'get_active_spaces', model: 'get_active_spaces', shows: [/12 seconds/], about: 'it says no in its own words' },
    { say: '明天有什么安排', tool: 'get_events_for_date_range', model: `get_events_for_date_range\nstart_date: ${day(1)}\nend_date: ${day(1)}`, shows: [/Budget round/] },
  ],
};
