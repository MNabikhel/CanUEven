// Todoist. Names, fields, hints and the shapes of the answers: github.com/Doist/todoist-mcp (README and src/), 22 December 2026.
import { day, moment, FRIDAY, f, looks, changes, failed } from './days.mjs';

const task = (id, content, more = {}) => ({ id, content, recurring: false, priority: 'p4', projectId: '6Jf8VQXxpwv56VQ7', labels: [], checked: false, addedAt: moment(-20, 8, 12), ...more });
const HOME = '6Jf8VQXxpwv56VQ8';
const all = [
  task('6X7rM8997g3RQmva', 'Pay the electricity bill', { dueDate: day(-2), priority: 'p1', projectId: HOME, recurring: 'every month' }),
  task('6X7rM8997g3RQmvb', 'Call the dentist', { dueDate: day(0), projectId: HOME, description: 'Ask for a morning. Number: 555 0142' }),
  task('6X7rM8997g3RQmvc', 'Send Harbour Foods the kitchen quote', { dueDate: day(0), priority: 'p2', labels: ['work'], responsibleUid: '48812', description: 'Mia wants **4,800** at most. [Drawings](https://files.example.com/d/9911)' }),
  task('6X7rM8997g3RQmvd', 'Renew the passport', { dueDate: day(9), projectId: HOME, description: 'Two photos, the old passport and 82.50 in cash. Town hall, room 4.' }),
  task('6X7rM8997g3RQmve', 'Tax return', { dueDate: day(24), projectId: HOME, descriptionPreview: 'Everything goes to Mr Okafor by email, as one file. He still needs from us: the pay slips of all twelve months, the letter of the bank about the loan, and the receipt for the new boiler. Ask Sam for the...' }),
  task('6X7rM8997g3RQmvf', 'Call Priya about the fair', { dueDate: day(2), labels: ['work'] }),
  task('6X7rM8997g3RQmvg', 'Cancel the gym', { projectId: HOME }),
];
const inbox = [task('6X7rM8997g3RQmvh', 'Book for Sam: The Long Winter', { projectId: '6Jf8VQXxpwv56VQ6' }), task('6X7rM8997g3RQmvj', 'Idea: badges with first names only', { projectId: '6Jf8VQXxpwv56VQ6' })];
const done = [task('6X7rM8997g3RQmvk', 'Order the badges', { checked: true, completedAt: moment(-1, 15, 20) }), task('6X7rM8997g3RQmvm', 'Water the plants', { checked: true, completedAt: moment(0, 7, 40), projectId: HOME })];
const project = (id, name, more = {}) => ({ id, name, description: '', color: 'berry_red', isFavorite: false, isShared: false, inboxProject: false, viewStyle: 'list', childOrder: 1, isArchived: false, ...more });
/** Three forms of the same, as documented: JSON as text, a summary as text, and the data. */
const three = (o, summary) => ({ content: [{ type: 'text', text: JSON.stringify(o) }, { type: 'text', text: summary }], structuredContent: o });
const page = (tasks) => three({ tasks, hasMore: false, appliedFilters: {} }, `Found ${tasks.length} tasks. Use complete-tasks to tick them off.`);
const counts = (n, bad = []) => ({ failures: bad, totalRequested: n, successCount: n - bad.length, failureCount: bad.length });

const people = f.s('Name, email or user ID of the person the task is assigned to'), limit = f.i('Results, 100 at most', { minimum: 1, maximum: 100 }), cursor = f.s('Cursor of the next page');
const taskFields = { content: f.s('The task name or title'), description: f.s('More about the task, Markdown'), priority: f.s('Priority, p1 is the highest', { enum: ['p1', 'p2', 'p3', 'p4'] }), dueString: f.s('Due date in natural language, such as "tomorrow at 5pm"'), deadlineDate: f.s('Deadline, YYYY-MM-DD'), duration: f.s('Duration, such as 2h30m'), labels: f.l('Labels'), projectId: f.s('Project ID, or "inbox"'), sectionId: f.s('Section ID'), parentId: f.s('Parent task ID'), order: f.i('Position'), responsibleUser: people };
export default {
  id: 'todoist', name: 'Todoist',
  assumed: 'the words of the descriptions and of the summary; that searchText and search look for the phrase as it is written; that fetch wants "task:<id>", the form its search gives, and the tools for tasks the bare id; the words of failures',
  tools: [
    looks('find-tasks-by-date', 'Get tasks by date range. Use startDate "today" to get today\'s tasks including overdue ones.', { startDate: f.s('"today" or YYYY-MM-DD'), overdueOption: f.s('How to treat overdue tasks', { enum: ['overdue-only', 'include-overdue', 'exclude-overdue'] }), daysCount: f.i('Number of days from the start date', { minimum: 1, maximum: 30 }), limit, cursor, responsibleUser: people, labels: f.l('Labels') }),
    looks('find-tasks', 'Find tasks by text search, project, section, parent task, person or Todoist filter.', { searchText: f.s('The text to search for in tasks'), projectId: f.s('Project ID, or "inbox"'), sectionId: f.s('Section ID'), parentId: f.s('Parent task ID'), responsibleUser: people, limit, cursor, filter: f.s('Todoist filter query'), filterIdOrName: f.s('Saved filter'), labels: f.l('Labels') }),
    looks('find-completed-tasks', 'Get completed tasks, by completion date or due date.', { getBy: f.s('Which date', { enum: ['completion', 'due'] }), since: f.s('Start date, YYYY-MM-DD'), until: f.s('End date, YYYY-MM-DD'), projectId: f.s('Project ID'), responsibleUser: people, limit, cursor }),
    changes('add-tasks', 'Add one or more tasks to a project, section or parent task.', { tasks: f.l('The tasks to add', f.o(taskFields, ['content'])) }, ['tasks']),
    changes('complete-tasks', 'Complete one or more tasks by their IDs.', { ids: f.l('The IDs of the tasks to complete') }, ['ids'], true),
    changes('uncomplete-tasks', 'Reopen completed tasks by their IDs.', { ids: f.l('The IDs of the tasks to reopen') }, ['ids']),
    changes('update-tasks', 'Update existing tasks: content, description, priority, labels and so on. To change dates use reschedule-tasks.', { tasks: f.l('The tasks to update', f.o({ id: f.s('The ID of the task'), ...taskFields }, ['id'])) }, ['tasks'], true),
    changes('reschedule-tasks', 'Move tasks to another date and keep their recurrence.', { tasks: f.l('The tasks to move', f.o({ id: f.s('The ID of the task'), date: f.s('YYYY-MM-DD or YYYY-MM-DDTHH:MM:SS'), duration: f.s('Duration') }, ['id', 'date'])) }, ['tasks'], true),
    changes('manage-assignments', 'Assign, unassign or reassign tasks in shared projects.', { operation: f.s('What to do', { enum: ['assign', 'unassign', 'reassign'] }), taskIds: f.l('Task IDs'), responsibleUser: people, fromAssigneeUser: people, dryRun: f.b('Only try') }, ['operation', 'taskIds'], true),
    looks('find-projects', 'List or search projects.', { searchText: f.s('Words in the name'), limit, cursor, archivedStatus: f.s('Which', { enum: ['active', 'archived', 'all'] }) }),
    changes('add-projects', 'Add one or more projects.', { projects: f.l('Projects', f.o({ name: f.s('Name'), color: f.s('Color') }, ['name'])) }, ['projects']),
    looks('find-sections', 'Find sections of a project.', { projectId: f.s('Project ID, or "inbox"'), searchText: f.s('Words in the name') }, ['projectId']),
    looks('find-comments', 'Find comments by task, project or comment ID.', { taskId: f.s('Task ID'), projectId: f.s('Project ID'), commentId: f.s('Comment ID'), cursor, limit }),
    changes('add-comments', 'Add comments to tasks or projects.', { comments: f.l('The comments to add', f.o({ taskId: f.s('Task ID'), projectId: f.s('Project ID'), content: f.s('The comment, Markdown'), notifyUsers: f.l('People to notify') }, ['content'])) }, ['comments']),
    looks('view-attachment', 'View the file attached to a comment.', { commentId: f.s('Comment ID') }, ['commentId']),
    changes('add-reminders', 'Add reminders to tasks.', { reminders: f.l('Reminders', f.o({ type: f.s('Kind', { enum: ['relative', 'absolute', 'location'] }), taskId: f.s('Task ID'), minuteOffset: f.i('Minutes before the due time') }, ['type', 'taskId'])) }, ['reminders']),
    looks('find-labels', 'Find labels.', { searchText: f.s('Words in the name'), limit, cursor }),
    looks('find-filters', 'Find saved filters.', { search: f.s('Words in the name') }),
    looks('get-overview', 'Overview of the account, or of one project with its sections and tasks.', { projectId: f.s('Project ID, or "inbox"') }),
    looks('user-info', 'The user: name, timezone, current time, goals and plan.', {}),
    looks('find-activity', 'Activity log: what was added, changed or completed, and by whom.', { objectType: f.s('Kind of object'), eventType: f.s('Kind of event'), dateFrom: f.s('YYYY-MM-DD'), dateTo: f.s('YYYY-MM-DD'), limit, cursor }),
    looks('get-productivity-stats', 'Productivity statistics: completed tasks by day and week, goals, streaks and karma.', {}),
    changes('set-user-status', 'Set the status of the user.', { message: f.s('Words'), emoji: f.s('Emoji') }),
    looks('fetch-object', 'Fetch one task, project, comment or section by its ID.', { id: f.s('ID, task:<id> or a Todoist link'), type: f.s('Kind', { enum: ['task', 'project', 'comment', 'section', 'template'] }), includeChildren: f.b('With what is in it') }, ['id']),
    changes('delete-object', 'Delete a project, section, task, comment, label, filter or reminder.', { type: f.s('Kind of thing', { enum: ['project', 'section', 'task', 'comment', 'label', 'filter', 'folder', 'reminder'] }), id: f.s('The ID') }, ['type', 'id'], true),
    looks('search', 'Search across tasks and projects. Returns IDs, titles and links.', { query: f.s('The search query') }, ['query']),
    looks('fetch', 'Fetch the full contents of a task or project by its ID.', { id: f.s('ID in the form task:<id> or project:<id>') }, ['id']),
    looks('get-project-health', 'Health and progress of a project.', { projectId: f.s('Project ID') }, ['projectId']),
    looks('find-templates', 'Find project templates.', { query: f.s('Words') }),
  ],
  answer(tool, a) {
    const every = [...all, ...inbox], has = (x, q) => `${x.content} ${x.description ?? ''} ${x.descriptionPreview ?? ''}`.toLowerCase().includes(String(q).toLowerCase()), known = (id) => every.find((x) => x.id === id);
    if (tool === 'find-tasks-by-date') { const from = !a.startDate || a.startDate === 'today' ? day(0) : a.startDate; return page(all.filter((x) => x.dueDate && (a.overdueOption === 'overdue-only' ? x.dueDate < day(0) : x.dueDate <= day((a.daysCount ?? 1) - 1) && (from === day(0) || x.dueDate >= from)))); }
    if (tool === 'find-tasks') return page((a.projectId === 'inbox' ? inbox : every).filter((x) => (!a.searchText || has(x, a.searchText)) && (!a.responsibleUser || x.responsibleUid)));
    if (tool === 'find-completed-tasks') return page(done);
    if (tool === 'search') return three({ results: every.filter((x) => has(x, a.query)).map((x) => ({ id: `task:${x.id}`, title: x.content, url: `https://app.todoist.com/app/task/${x.id}` })) }, 'Search results.');
    if (tool === 'fetch') { const x = known(String(a.id).replace(/^task:/, '')); return !/^(?:task|project):/.test(a.id) || !x ? failed('Invalid ID format. Expected "task:{id}" or "project:{id}".') : three({ id: a.id, title: x.content, text: x.description ?? '', url: `https://app.todoist.com/app/task/${x.id}`, metadata: { priority: x.priority } }, x.content); }
    if (tool === 'fetch-object') { const x = known(String(a.id).replace(/^task:/, '')); return x ? three({ type: 'task', id: x.id, object: x }, `Found task: ${x.content}`) : failed('Not found.'); }
    if (tool === 'find-projects') return three({ projects: [project('6Jf8VQXxpwv56VQ6', 'Inbox', { inboxProject: true }), project('6Jf8VQXxpwv56VQ7', 'Work', { isShared: true }), project(HOME, 'Home'), project('6Jf8VQXxpwv56VQ9', 'Spring fair', { color: 'lime_green' })], hasMore: false }, 'Found 4 projects.');
    if (tool === 'get-productivity-stats') return three({ completedCount: 1312, daysItems: [{ date: day(0), totalCompleted: 5, items: [{ id: HOME, completed: 5 }] }, { date: day(-1), totalCompleted: 9, items: [{ id: HOME, completed: 9 }] }], weekItems: [{ from: day(-1), to: day(5), totalCompleted: 14, items: [] }], goals: { dailyGoal: 6, weeklyGoal: 30, currentDailyStreak: { count: 3, start: day(-3), end: day(-1) } }, karma: 8123, karmaTrend: 'up', karmaLastUpdate: 4, karmaGraphData: Array.from({ length: 7 }, (_, i) => ({ date: day(i - 7), karmaAvg: 8000 + i })), karmaUpdateReasons: [] }, 'Statistics.');
    const wrong = (ids) => ids.filter((x) => !known(x)).map((item) => ({ item, error: 'Task not found', code: 'NOT_FOUND' }));
    if (tool === 'complete-tasks') { const bad = wrong(a.ids); return three({ completed: a.ids.filter(known), ...counts(a.ids.length, bad) }, 'Completed.'); }
    if (tool === 'reschedule-tasks' || tool === 'update-tasks') { const bad = wrong(a.tasks.map((x) => x.id)); return three({ tasks: a.tasks, ...counts(a.tasks.length, bad) }, 'Changed.'); }
    if (tool === 'add-tasks') { const bad = a.tasks.filter((x) => x.projectId && !/^(?:inbox|6J.{14})$/.test(x.projectId)).map((x) => ({ item: x.content, error: 'Project not found' })); return three({ tasks: a.tasks, ...counts(a.tasks.length, bad) }, 'Added.'); }
    if (tool === 'add-comments') return three({ comments: a.comments, addedCommentIds: ['c1'], ...counts(1) }, 'Added.');
    if (tool === 'delete-object') return three({ deletedEntity: { type: a.type, id: a.id }, success: true }, 'Deleted.');
    return three({}, 'Nothing here.');
  },
  asks: [
    { say: 'What do I have to do today?', tool: 'find-tasks-by-date', model: 'find-tasks-by-date\nstartDate: today', list: true, shows: [/1\. Pay the electricity bill/, /Call the dentist \(due Today/, /kitchen quote/], hides: [/passport/, /6X7r/] },
    { say: 'read me the second one', after: 0, whole: true, tool: ['fetch', 'fetch-object'], model: null, shows: [/Call the dentist/, /555 0142/] },
    { say: 'tell me more about the third one', after: 0, whole: true, tool: ['fetch', 'fetch-object'], model: null, shows: [/4,800/], hides: [/files\.example/] },
    { say: 'push the second one to Friday', after: 0, whole: true, tool: 'reschedule-tasks', model: `reschedule-tasks\ntasks.date: ${FRIDAY}`, shows: [/^which one: Call the dentist/m, /\(Friday\)/], sends: { tasks: [{ id: '6X7rM8997g3RQmvb', date: FRIDAY }] } },
    { say: 'tick off the dentist', tool: 'complete-tasks', model: 'complete-tasks', shows: [/which one: Call the dentist/], sends: { ids: ['6X7rM8997g3RQmvb'] } },
    { say: 'mark the dentist call as done', tool: 'complete-tasks', model: 'complete-tasks', shows: [/which one: Call the dentist/], sends: { ids: ['6X7rM8997g3RQmvb'] }, about: 'its words in another order' },
    { say: 'finish the call', tool: 'complete-tasks', model: 'complete-tasks', shows: [/1\. Call the dentist\n2\. Call Priya/], sends: null },
    { say: 'the second one', after: 6, whole: true, tool: 'complete-tasks', model: 'complete-tasks', shows: [/which one: Call Priya about the fair/], sends: { ids: ['6X7rM8997g3RQmvf'] } },
    { say: 'add pick up the parcel tomorrow at five', tool: 'add-tasks', model: 'add-tasks\ntasks.content: Pick up the parcel\ntasks.dueString: tomorrow at 5pm', shows: [/Pick up the parcel/, /tomorrow at 5pm/], sends: { tasks: [{ content: 'Pick up the parcel', dueString: 'tomorrow at 5pm' }] } },
    { say: 'add milk, eggs and bread', tool: 'add-tasks', model: 'add-tasks\ntasks.content: Milk\ntasks.content: Eggs\ntasks.content: Bread', shows: [/Milk/, /Eggs/, /Bread/], sends: { tasks: [{ content: 'Milk' }, { content: 'Eggs' }, { content: 'Bread' }] } },
    { say: 'add fix the tap to the Home project', tool: 'add-tasks', model: 'add-tasks\ntasks.content: Fix the tap\ntasks.projectId: Home', shows: [/Fix the tap/], hides: [/project ?id: home/i], sends: { tasks: [{ content: 'Fix the tap', projectId: '6Jf8VQXxpwv56VQ8' }] }, about: 'a name is not a number: the one look-up finds it' },
    { say: 'what did I finish this week?', tool: 'find-completed-tasks', model: `find-completed-tasks\nsince: ${day(-1)}`, shows: [/Order the badges/, /Water the plants/, /done/] },
    { say: 'what do I need for the passport?', tool: ['find-tasks', 'search'], model: 'find-tasks\nsearchText: passport', shows: [/82\.50 in cash/, /room 4/] },
    { say: 'what does Mr Okafor still need for the tax return?', tool: ['find-tasks', 'search'], model: 'find-tasks\nsearchText: tax return', shows: [/pay slips/, /letter of the bank/], about: 'a long text comes as descriptionPreview' },
    { say: 'how many tasks have I done today?', tool: ['get-productivity-stats', 'find-completed-tasks', 'user-info'], model: 'get-productivity-stats', shows: [/today[^\n]*\b5\b/i] },
    { say: 'what is overdue?', tool: 'find-tasks-by-date', model: 'find-tasks-by-date\noverdueOption: overdue-only', list: true, shows: [/electricity bill/], hides: [/dentist/] },
    { say: 'what is in my inbox?', tool: 'find-tasks', model: 'find-tasks\nprojectId: inbox', list: true, shows: [/The Long Winter/, /badges with first names/], hides: [/dentist/] },
    { say: 'which projects do I have?', tool: 'find-projects', model: 'find-projects', shows: [/Work/, /Spring fair/], hides: [/berry/, /6Jf8/] },
    { say: 'comment on the kitchen quote: he can have it for 4,700', tool: 'add-comments', model: 'add-comments\ncomments.content: He can have it for 4,700', shows: [/which one: Send Harbour Foods the kitchen quote/, /4,700/], sends: { comments: [{ taskId: '6X7rM8997g3RQmvc', content: 'He can have it for 4,700' }] } },
    { say: 'delete the gym task', tool: 'delete-object', model: 'delete-object\ntype: task', shows: [/which one: Cancel the gym/], sends: { type: 'task', id: '6X7rM8997g3RQmvg' } },
    { say: '今天有什么任务', tool: 'find-tasks-by-date', model: 'find-tasks-by-date\nstartDate: today', shows: [/Call the dentist/, /electricity bill/] },
    { say: 'finish the budget', tool: 'complete-tasks', model: 'complete-tasks', shows: [/nothing called "budget"/], sends: null },
    { say: 'send the passport task to my printer', tool: ['update-tasks', 'add-comments', 'manage-assignments'], model: 'None of these tools can print.', shows: [/could not work out|no way to do that|wants to know which/], sends: null },
  ],
};
