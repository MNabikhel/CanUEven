// Everhour. Names of the tools: developers.everhour.com/mcp-tools (22 December 2026).
import { day, moment, both, f, looks, changes } from './days.mjs';

const user = (id, name) => ({ id, name, headline: '', avatarUrl: `https://cdn.example.com/a/${id}.png`, role: 'member', status: 'active' });
const SAM = user(1304, 'Sam Reed'), MIA = user(1305, 'Mia Lopez');
const LONG = `<h2>Homepage</h2><p>Goal: a calmer page with one clear button.</p>${Array.from({ length: 60 }, (_, i) => `<p>Round ${i + 1}: the layout was looked at again and the spacing of block ${i + 1} was written down for the next round.</p>`).join('')}<p>The <b>cookie banner</b> has to go at the bottom, Priya wants two buttons of the same size.</p>${Array.from({ length: 30 }, (_, i) => `<p>Picture ${i + 1} comes from the archive, see <a href="https://files.example.com/${i}">the file</a>.</p>`).join('')}`;
const task = (n, name, project, more = {}) => ({ id: `ev:98765${n}`, name, type: 'task', status: 'open', url: `https://app.example.com/#/tasks/ev:98765${n}`, iteration: 'Untitled', projects: [`ev:p${project}`], projectName: { 1: 'Website relaunch', 2: 'Harbour Foods' }[project], description: '', labels: [], createdAt: moment(-20, 9), ...more });
const tasks = [
  task(1, 'Design the homepage', 1, { description: LONG, estimate: { type: 'overall', total: 72000 }, dueOn: day(3) }), task(2, 'Invoice for November', 2, { description: 'Priya wants the hours of each person on it.' }),
  task(3, 'Weekly call', 2), task(4, 'Write the help texts', 1, { dueOn: day(8) }),
];
const rec = (id, who, t, n, time, comment = '') => ({ id, user: who, date: day(n), time, task: { id: t.id, name: t.name, projectName: t.projectName }, comment, isLocked: false, createdAt: moment(n, 17) });
const records = [rec(501, SAM, tasks[0], 0, 5400, 'Header and menu'), rec(502, SAM, tasks[2], 0, 2700), rec(503, SAM, tasks[1], -1, 3600), rec(504, MIA, tasks[3], 0, 10800)];
const TASK = f.s('Task ID, as given by the search'), DATE = f.s('Date, YYYY-MM-DD'), TIME = f.i('Time in seconds'), FROM = f.s('First day, YYYY-MM-DD'), TO = f.s('Last day, YYYY-MM-DD'), WHO = f.i('User ID; yourself when left out');
const hm = (s) => `${Math.floor(s / 3600)}h ${String(Math.round((s % 3600) / 60)).padStart(2, '0')}m`;

export default {
  id: 'everhour', name: 'Everhour',
  assumed: 'the descriptions; types of the fields, which field belongs to which tool and which are needed; the form of every answer (words for a person beside data with seconds in it). Documented: the names, and that time is given in seconds',
  tools: [
    looks('everhour_get_current_timer', 'Get the timer that is running now, if any.'),
    looks('everhour_get_user_time', 'Raw time records of a user in a range of at most 31 days.', { user_id: WHO, from: FROM, to: TO }, ['from', 'to']),
    looks('everhour_get_my_timesheet', 'Your timesheet of one week: totals for each day and each task.', { week: f.s('Any day of that week, YYYY-MM-DD; this week when left out') }),
    looks('everhour_get_timecards', 'Clock-in and clock-out times in a range of at most 31 days.', { user_id: WHO, from: FROM, to: TO }, ['from', 'to']),
    looks('everhour_search_tasks', 'Search tasks by name in all projects.', { query: f.s('Words in the name of the task'), limit: f.i('Results') }, ['query']),
    looks('everhour_recent_tasks', 'Tasks you tracked time on lately.', { limit: f.i('Results') }), looks('everhour_get_task', 'Get one task with its time and estimate.', { task_id: TASK }, ['task_id']),
    looks('everhour_list_tasks', 'List the tasks of one project.', { project_id: f.s('Project ID'), section: f.s('Section'), limit: f.i('Results') }, ['project_id']),
    looks('everhour_find_task_by_link', 'Find a task by its link in Asana, Jira, Trello and others.', { task_link: f.s('Link') }, ['task_link']), looks('everhour_resolve_platform_ids', 'Turn IDs of other platforms into Everhour IDs.', { task_link: f.s('Link') }, ['task_link']),
    looks('everhour_list_favorite_tasks', 'List your favorite tasks.'), looks('everhour_list_projects', 'List projects.', { query: f.s('Words in the name'), project_status: f.s('Status', { enum: ['open', 'archived'] }), limit: f.i('Results') }),
    looks('everhour_get_project', 'Get one project.', { project_id: f.s('Project ID') }, ['project_id']), looks('everhour_list_clients', 'List clients.', { query: f.s('Words in the name') }), looks('everhour_get_client', 'Get one client.', { client_id: f.i('Client ID') }, ['client_id']),
    looks('everhour_get_me', 'Get your own profile.'), looks('everhour_list_team_users', 'List the people in the team.', { query: f.s('Words in the name') }),
    looks('everhour_get_dashboard', 'Report for the team: tracked time of each person.', { from: FROM, to: TO, member_id: f.i('User ID'), columns: f.l('Columns') }, ['from', 'to']),
    looks('everhour_get_project_budgets', 'Budgets of projects and how much is used.', { query: f.s('Words in the name of the project'), budget_type: f.s('Type', { enum: ['money', 'time'] }), budget_period: f.s('Period') }),
    looks('everhour_get_time_off', 'Who is away: vacation, sick leave and holidays in a range.', { from: FROM, to: TO }, ['from', 'to']), looks('everhour_get_users_capacity', 'Weekly capacity of each person.'),
    looks('everhour_list_platforms', 'List connected platforms.'), looks('everhour_get_instructions', 'How to use these tools. Call this first.'),
    changes('everhour_start_timer', 'Start the timer on a task. Stops the one that is running.', { task_id: TASK, comment: f.s('Comment') }, ['task_id'], true), changes('everhour_start_timer_without_task', 'Start the timer without a task.', { comment: f.s('Comment') }, [], true),
    changes('everhour_stop_timer', 'Stop the timer that is running.', {}, [], true),
    changes('everhour_log_time', 'Log time on a task. Is added to a record of the same task and day.', { task_id: TASK, time: TIME, date: DATE, comment: f.s('Comment') }, ['task_id', 'time']),
    changes('everhour_update_time_entry', 'Set the time of a task on a day to a new value.', { task_id: TASK, date: DATE, time: TIME, comment: f.s('Comment') }, ['task_id', 'date'], true), changes('everhour_delete_time_entry', 'Delete the time of a task on a day.', { task_id: TASK, date: DATE }, ['task_id', 'date'], true),
    changes('everhour_clock_in', 'Clock in: begin your working day.', { date: DATE }), changes('everhour_clock_out', 'Clock out: end your working day. Stops the timer too.', { break_time: f.i('Break in seconds') }, [], true),
    changes('everhour_update_timecard', 'Change the clock-in, clock-out or break of a day.', { date: DATE, break_time: f.i('Break in seconds') }, ['date'], true), changes('everhour_favorite_task', 'Add a task to your favorites, or remove it.', { task_id: TASK, favorite: f.b('true adds, false removes') }, ['task_id', 'favorite']),
  ],
  answer(tool, a) {
    const find = (all, q) => all.filter((x) => !q || q.toLowerCase().split(/\s+/).some((w) => x.name.toLowerCase().includes(w))), who = [SAM, MIA].find((x) => x.id === (a.user_id ?? SAM.id));
    if (tool === 'everhour_get_current_timer') return both({ status: 'active', duration: 1520, today: 8100, startedAt: moment(0, 8, 30), task: { id: tasks[0].id, name: tasks[0].name, projects: ['ev:p1'], projectName: 'Website relaunch' }, user: SAM }, 'Running: Design the homepage (Website relaunch), 0h 25m');
    if (tool === 'everhour_get_user_time') { const all = records.filter((x) => x.user === who && x.date >= a.from && x.date <= a.to); return both({ records: all, count: all.length, hasMore: false }, all.map((x) => `${x.date} ${x.task.name}: ${hm(x.time)}${x.comment ? ` (${x.comment})` : ''}`).join('\n') || 'No time records.'); }
    if (tool === 'everhour_get_my_timesheet') return both({ week: { from: day(-2), to: day(4) }, total: 41400, approved: false, rows: [[tasks[0], 5400, 14400], [tasks[2], 2700, 0], [tasks[1], 0, 3600]].map(([t, x, y]) => ({ task: { id: t.id, name: t.name, projectName: t.projectName }, total: x + y, days: [{ date: day(-1), time: y }, { date: day(0), time: x }] })) }, 'Week total 11h 30m');
    if (tool === 'everhour_search_tasks') { const all = find(tasks, a.query); return both({ tasks: all, total: all.length }, all.map((x) => `${x.name} (${x.id})`).join('\n') || 'No tasks found.'); }
    if (tool === 'everhour_recent_tasks') return both({ tasks: [tasks[0], tasks[2], tasks[1]] });
    if (tool === 'everhour_get_task') return both(tasks.find((x) => x.id === a.task_id) ?? {});
    if (tool === 'everhour_list_projects') return both({ projects: [{ id: 'ev:p1', name: 'Website relaunch', status: 'open', type: 'board', client: null, color: '#33aa77', createdAt: moment(-90, 9) }, { id: 'ev:p2', name: 'Harbour Foods', status: 'open', type: 'list', client: { id: 9, name: 'Harbour Foods Ltd' }, color: '#aa3377', createdAt: moment(-30, 9) }] });
    if (tool === 'everhour_get_project_budgets') return both({ projects: [{ id: 'ev:p2', name: 'Harbour Foods', budget: { type: 'time', budget: 288000, progress: 230400, period: 'general' } }, { id: 'ev:p1', name: 'Website relaunch', budget: null }].filter((x) => find([x], a.query).length) }, 'Harbour Foods: 64h of 80h used, 16h left');
    if (tool === 'everhour_get_time_off') return both({ assignments: [{ id: 71, type: 'time-off', user: MIA, startDate: day(1), endDate: day(3), days: 3, timeOffType: { id: 2, name: 'Vacation', color: '#ffcc00', paid: true }, status: 'approved', note: null }] }, 'Mia Lopez: vacation');
    if (tool === 'everhour_get_dashboard') return both({ columns: ['member', 'time', 'billable'], members: [{ ...MIA, time: 97200, billableAmount: 0 }, { ...SAM, time: 41400, billableAmount: 0 }] }, 'Mia Lopez 27h 00m\nSam Reed 11h 30m');
    return both({ status: 'ok' });
  },
  asks: [
    { say: 'What did I work on today?', whole: true, as: 'what did I work on today?', tool: ['everhour_get_user_time', 'everhour_get_my_timesheet'], model: `everhour_get_user_time\nfrom: ${day(0)}\nto: ${day(0)}`, shows: [/Design the homepage/, /Header and menu/, /Weekly call/], hides: [/avatar|cdn\.example/, /98765/] },
    { say: 'how long did I work on the homepage today?', tool: ['everhour_get_user_time', 'everhour_get_my_timesheet'], model: `everhour_get_user_time\nfrom: ${day(0)}\nto: ${day(0)}`, shows: [/1 ?h(?:our)? ?30|1:30|90 min/], about: 'a person counts in hours, not in 5400 seconds' },
    { say: 'show my timesheet for this week', tool: 'everhour_get_my_timesheet', model: 'everhour_get_my_timesheet', shows: [/Design the homepage/, /Invoice for November/] },
    { say: 'is my timer running?', tool: 'everhour_get_current_timer', model: 'everhour_get_current_timer', shows: [/Design the homepage/, /Website relaunch/], hides: [/[{}]/, /ev:/] },
    { say: 'stop the timer', tool: 'everhour_stop_timer', model: 'everhour_stop_timer', shows: [/Stop timer/], sends: {} },
    { say: 'find the task about the invoice', tool: 'everhour_search_tasks', model: 'everhour_search_tasks\nquery: invoice', shows: [/Invoice for November/, /Harbour Foods/, /hours of each person/], hides: [/app\.example/] },
    { say: 'start it', after: 5, whole: true, tool: 'everhour_start_timer', model: 'everhour_start_timer', shows: [/which one: Invoice for November/], sends: { task_id: 'ev:987652' } },
    { say: 'start the timer on the homepage task', tool: 'everhour_start_timer', model: 'everhour_start_timer', shows: [/which one: Design the homepage/], sends: { task_id: 'ev:987651' } },
    { say: 'log two hours on the homepage for today', tool: 'everhour_log_time', model: `everhour_log_time\ntime: 7200\ndate: ${day(0)}`, shows: [/which one: Design the homepage/], sends: { task_id: 'ev:987651', time: 7200, date: day(0) } },
    { say: 'log one hour on it', after: 5, whole: true, tool: 'everhour_log_time', model: 'everhour_log_time\ntime: 3600', shows: [/which one: Invoice for November/], sends: { task_id: 'ev:987652', time: 3600 } },
    { say: 'change the homepage time today to three hours', tool: 'everhour_update_time_entry', model: `everhour_update_time_entry\ndate: ${day(0)}\ntime: 10800`, shows: [/which one: Design the homepage/], sends: { task_id: 'ev:987651', date: day(0), time: 10800 } },
    { say: 'change "Design the homepage" today to three hours', tool: 'everhour_update_time_entry', model: `everhour_update_time_entry\ndate: ${day(0)}\ntime: 10800`, shows: [/which one: Design the homepage/, /3 ?h|3:00/], sends: { task_id: 'ev:987651', date: day(0), time: 10800 }, about: 'three hours are not to be shown as "10800"' },
    { say: 'show my recent tasks', tool: 'everhour_recent_tasks', model: 'everhour_recent_tasks', list: true, shows: [/1\. Design the homepage/, /2\. Weekly call/], hides: [/ev:/, /Weekly call \(due/], about: 'the day a task was written is not the day it is due' },
    { say: 'start the second one', after: 12, whole: true, tool: 'everhour_start_timer', model: 'everhour_start_timer', shows: [/which one: Weekly call/], sends: { task_id: 'ev:987653' } },
    { say: 'clock in', tool: 'everhour_clock_in', model: 'everhour_clock_in', shows: [/Clock in/], sends: {} },
    { say: 'who is off this week?', tool: 'everhour_get_time_off', model: `everhour_get_time_off\nfrom: ${day(-2)}\nto: ${day(4)}`, shows: [/Mia Lopez/, /Vacation/, /tomorrow/] },
    { say: 'how long has my timer been running?', tool: 'everhour_get_current_timer', model: 'everhour_get_current_timer', shows: [/Design the homepage/, /1520|25 ?m/] },
    { say: 'which projects do we have?', tool: 'everhour_list_projects', model: 'everhour_list_projects', shows: [/Website relaunch/, /Harbour Foods/], hides: [/#33aa77/] },
    { say: 'how much of the Harbour Foods budget is left?', tool: 'everhour_get_project_budgets', model: 'everhour_get_project_budgets\nquery: Harbour Foods', shows: [/Harbour Foods/, /230400|64 ?h/], about: 'the numbers lie inside the project' },
    { say: 'how many hours has Mia done this week?', tool: 'everhour_get_dashboard', model: `everhour_get_dashboard\nfrom: ${day(-2)}\nto: ${day(4)}`, shows: [/Mia Lopez.*(?:97200|27 ?h)/] },
    { say: 'what does the homepage task say about the cookie banner?', tool: 'everhour_search_tasks', model: 'everhour_search_tasks\nquery: homepage', shows: [/two buttons of the same size/], hides: [/files\.example/, /<p>/] },
    { say: '在Everhour里我今天做了什么？', whole: true, tool: ['everhour_get_user_time', 'everhour_get_my_timesheet'], model: `everhour_get_user_time\nfrom: ${day(0)}\nto: ${day(0)}`, shows: [/Design the homepage/] },
    { say: 'find the task about the car park', tool: 'everhour_search_tasks', model: 'everhour_search_tasks\nquery: car park', shows: [/found nothing for "car park"/], sends: null, about: 'there is none' },
    { say: 'send the November invoice to Harbour Foods', model: 'I cannot send invoices', shows: [/could not work out|no way to do that|wants to know which/], sends: null, about: 'Everhour cannot do that here' },
  ],
};
