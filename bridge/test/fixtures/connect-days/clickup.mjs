// ClickUp. Names of the tools and fields: developer.clickup.com/docs/mcp-tools (22 December 2026).
import { day, moment, FRIDAY, json, failed, f, looks, changes } from './days.mjs';

const ms = (n, h, m = 0) => String(Date.parse(moment(n, h, m)));   // times are milliseconds, as text
const due = (n) => ms(n, 4);                                        // a day without a time is kept as four in the morning
const sam = { id: 81234501, username: 'Sam Reed', color: '#7b68ee', initials: 'SR', email: 'sam@example.com', profilePicture: 'https://attachments.example.com/profilePictures/81234501_x.jpg' };
const mia = { id: 81234502, username: 'Mia Lopez', color: '#ff7fab', initials: 'ML', email: 'mia@example.com', profilePicture: null };
const LEVEL = { urgent: '1', high: '2', normal: '3', low: '4' };
// a list has several ways to be finished: what is "done" stays in the answers until it is "closed"
const status = (s) => ({ id: `p901_${s.replace(/ /g, '')}`, status: s, color: '#d3d3d3', orderindex: 1, type: { complete: 'done', closed: 'closed', 'to do': 'open' }[s] ?? 'custom' });
const task = (n, name, state, more = {}) => ({
  id: `86cx1a${n}`, custom_id: null, custom_item_id: 0, name, text_content: '', description: '', status: status(state), orderindex: `11425${n}.00000000000000000000000000000000`, date_created: ms(-9, 9), date_updated: ms(-1, 16), date_closed: null, date_done: null, archived: false,
  creator: mia, assignees: [sam], group_assignees: [], watchers: [sam, mia], checklists: [], tags: [], parent: null, priority: null, due_date: null, start_date: null, points: null, time_estimate: null, custom_fields: [], dependencies: [], linked_tasks: [], locations: [], team_id: '9012', url: `https://app.clickup.com/t/86cx1a${n}`,
  sharing: { public: false, token: null, seo_optimized: false }, permission_level: 'create', list: { id: '9017001', name: 'Website', access: true }, project: { id: '9015001', name: 'hidden', hidden: true, access: true }, folder: { id: '9015001', name: 'hidden', hidden: true, access: true }, space: { id: '9013001' }, ...more });
const level = (p) => ({ priority: { color: '#f50000', id: LEVEL[p], orderindex: LEVEL[p], priority: p } });
const filler = (n) => Array.from({ length: n }, (_, i) => `${i + 1}. Step ${i + 1} was looked at on a small and on a large phone, and the picture of it is kept [here](https://attachments.example.com/shots/${i}/a-long-name-of-a-picture.png). Nothing more has to be done for this one.`).join('\n');
const all = [
  task(41, 'Send the offer to Harbour Foods', 'in progress', { due_date: due(0), ...level('high'), text_content: 'Price agreed with Priya: 4,200 a month, from January.', description: '**Price** agreed with Priya: 4,200 a month, from January.' }),
  task(42, 'Fix the login page on phones', 'to do', { due_date: due(3), assignees: [mia], ...level('normal'), time_estimate: 7200000, description: `# What happens\n${filler(20)}\n\n**Cause:** the button lies under the keyboard on small phones.\n\n${filler(20)}` }),
  task(44, 'Prepare the demo', 'in progress', { due_date: due(-1), ...level('urgent'), time_spent: 5400000 }),
  task(45, '登录页面翻译', 'to do', { due_date: due(20), description: '等小林确认文字后再上线。' }),
  task(43, 'Order badges for the fair', 'complete', { due_date: due(0), date_done: ms(-1, 11), list: { id: '9017002', name: 'Office', access: true } }),
];
const entry = (id, t, start, end) => ({ id, task: { id: t.id, name: t.name, status: t.status, custom_type: null }, wid: '9012', user: sam, billable: false, start, end, duration: String(end - start), description: '', tags: [], source: 'clickup', at: end, task_location: { list_id: 9017001, folder_id: 9015001, space_id: 9013001 }, task_tags: [], task_url: t.url });

export default {
  id: 'clickup', name: 'ClickUp',
  assumed: 'types, wording and annotations of all tools; fields of clickup_search, clickup_filter_tasks, clickup_get_time_entries, clickup_search_reminders; that filter_tasks takes "me" (there is a tool that turns "me" into a number, so it may not); days as YYYY-MM-DD in what is sent; every answer: written like the tasks, comments and time entries of ClickUp\'s ordinary API as remembered, with milliseconds as text and 04:00 for a day without a time',
  tools: [
    looks('clickup_search', 'Search the workspace for tasks, docs, comments and more by keywords.', { keywords: f.s('Words to look for'), filters: f.o({ asset_types: f.l('task, doc, comment, chat'), assignees: f.l('User IDs') }), sort: f.s('Field to sort by'), cursor: f.s('Next page') }),
    looks('clickup_get_task', 'Get the details of one task.', { task_id: f.s('Task ID'), include: f.l('Extra parts, such as subtasks'), expand_statuses: f.b('All statuses of the list') }, ['task_id']),
    looks('clickup_filter_tasks', 'Filter tasks of the workspace by list, status, assignee, tag or date.', { list_ids: f.l('List IDs'), statuses: f.l('Status names'), assignees: f.l('User IDs or "me"'), tags: f.l('Tag names'), due_date_from: f.s('YYYY-MM-DD'), due_date_to: f.s('YYYY-MM-DD'), include_closed: f.b('Closed ones too'), view_id: f.s('View ID') }),
    changes('clickup_create_task', 'Create a task in a list.', { name: f.s('Name of the task'), list_id: f.s('ID of the list'), status: f.s('Status name'), priority: f.s('urgent, high, normal or low'), due_date: f.s('YYYY-MM-DD'), assignees: f.l('User IDs, emails or "me"') }, ['name', 'list_id']),
    changes('clickup_update_task', 'Update the fields of a task: name, status, priority, dates, assignees.', { task_id: f.s('Task ID'), name: f.s('New name'), status: f.s('Status name'), priority: f.s('urgent, high, normal or low'), due_date: f.s('YYYY-MM-DD'), assignees: f.l('User IDs, emails or "me"') }, ['task_id']),
    changes('clickup_delete_task', 'Move a task to the Trash.', { task_id: f.s('Task ID') }, ['task_id'], true),
    changes('clickup_move_task', 'Move a task to another home list.', { task_id: f.s('Task ID'), list_id: f.s('ID of the new list') }, ['task_id', 'list_id']),
    changes('clickup_merge_tasks', 'Merge tasks into one.', { task_id: f.s('Task that stays'), source_task_ids: f.l('Tasks to merge into it') }, ['task_id', 'source_task_ids'], true),
    changes('clickup_add_tag_to_task', 'Add a tag to a task.', { task_id: f.s('Task ID'), tag_name: f.s('Tag') }, ['task_id', 'tag_name']),
    looks('clickup_get_current_time_entry', 'Get the timer that is running now.'),
    looks('clickup_get_time_entries', 'Get time entries, of a task or of a range of dates.', { task_id: f.s('Task ID'), start_date: f.s('YYYY-MM-DD'), end_date: f.s('YYYY-MM-DD'), assignee: f.s('User ID or "me"'), billable: f.b('Only billable ones') }),
    changes('clickup_start_time_tracking', 'Start a timer on a task.', { task_id: f.s('Task ID'), description: f.s('What is done') }, ['task_id']),
    changes('clickup_stop_time_tracking', 'Stop the timer that is running.'),
    changes('clickup_add_time_entry', 'Log time on a task by hand.', { task_id: f.s('Task ID'), start: f.s('Start, YYYY-MM-DD HH:MM'), duration: f.s('Such as 1h 30m'), end_time: f.s('End, YYYY-MM-DD HH:MM') }, ['task_id', 'start']),
    looks('clickup_get_task_comments', 'Get the comments of a task.', { task_id: f.s('Task ID') }, ['task_id']),
    looks('clickup_get_threaded_comments', 'Get the replies to a comment.', { comment_id: f.s('Comment ID') }, ['comment_id']),
    changes('clickup_create_task_comment', 'Add a comment to a task.', { task_id: f.s('Task ID'), comment_text: f.s('Text of the comment') }, ['task_id', 'comment_text']),
    looks('clickup_get_workspace_hierarchy', 'Get the spaces, folders and lists of the workspace.'),
    looks('clickup_get_list', 'Get one list by its ID or name.', { list_id: f.s('List ID'), list_name: f.s('List name') }),
    looks('clickup_get_workspace_members', 'Get the people of the workspace.'),
    looks('clickup_find_member_by_name', 'Find a person by name or email.', { name_or_email: f.s('Name or email') }, ['name_or_email']),
    looks('clickup_resolve_assignees', 'Turn names, emails or "me" into user IDs.', { assignees: f.l('Names, emails or "me"') }, ['assignees']),
    looks('clickup_get_chat_channels', 'Get the chat channels.'),
    looks('clickup_get_chat_channel_messages', 'Get the messages of a chat channel.', { channel_id: f.s('Channel ID') }, ['channel_id']),
    changes('clickup_send_chat_message', 'Send a chat message to a channel or to people.', { content: f.s('Text'), channel_id: f.s('Channel ID'), user_ids: f.l('User IDs') }, ['content']),
    looks('clickup_search_reminders', 'Search my reminders.', { query: f.s('Words in the title'), status: f.s('open or done') }),
    changes('clickup_create_reminder', 'Create a personal reminder.', { title: f.s('Title'), due_date: f.s('YYYY-MM-DD or YYYY-MM-DD HH:MM') }, ['title', 'due_date']),
    looks('clickup_list_document_pages', 'List the pages of a doc.', { document_id: f.s('Doc ID') }, ['document_id']),
    looks('clickup_get_schema', 'Get the schema of an operator.', { model: f.s('Model') }), changes('clickup_ask_brain', 'Ask ClickUp Brain, the assistant of ClickUp.', { prompt: f.s('Prompt'), request_id: f.s('Request ID') }, ['prompt']),
  ],
  answer(tool, a) {
    const one = all.find((x) => x.id === a.task_id);
    if (a.task_id !== undefined && !one) return failed(JSON.stringify({ error: 'Task not found, deleted', code: 'ITEM_013' }));
    if (tool === 'clickup_search') { const w = String(a.keywords ?? '').toLowerCase().split(/\s+/); return json({ overview: 'Results of the search', results: all.filter((x) => w.every((y) => `${x.name} ${x.description}`.toLowerCase().includes(y))), next_cursor: null, has_more: false }); }
    if (tool === 'clickup_filter_tasks') {
      const until = a.due_date_to ? Date.parse(moment(Math.round((Date.parse(`${a.due_date_to}T12:00Z`) - Date.parse(`${day(0)}T12:00Z`)) / 86400000), 23, 59)) : Infinity;
      return json({ tasks: all.filter((x) => (!a.assignees || (a.assignees.includes('me') && x.assignees.includes(sam))) && (a.include_closed || x.status.type !== 'closed') && (!a.due_date_to || (x.due_date && Number(x.due_date) <= until))), has_more: false });
    }
    if (tool === 'clickup_get_task') return json(one);
    if (tool === 'clickup_get_task_comments') return json({ comments: [{ id: '9008001', comment: [{ text: 'The fix is ready, please try it on your phone.' }, { text: '\n', attributes: { 'block-id': 'block-1' } }], comment_text: 'The fix is ready, please try it on your phone.\n', user: mia, assignee: null, group_assignee: null, reactions: [], date: ms(-1, 15, 20), reply_count: '0' }] });
    if (tool === 'clickup_get_current_time_entry') return json({ data: { ...entry('4004', all[3], ms(0, 0, 5), ms(0, 0, 5)), end: undefined, duration: `-${ms(0, 0, 5)}` } });
    if (tool === 'clickup_get_time_entries') return json({ data: [entry('4001', all[0], ms(0, 8, 30), ms(0, 10)), entry('4002', all[3], ms(0, 10, 15), ms(0, 11))] });
    if (tool === 'clickup_get_workspace_hierarchy') return json({ workspace: { id: '9012', name: 'Acme' }, spaces: [{ id: '9013001', name: 'Company', private: false, color: null, avatar: null, folders: [{ id: '9015002', name: 'Marketing', lists: [{ id: '9017003', name: 'Spring fair', task_count: 12 }] }], lists: [{ id: '9017001', name: 'Website', task_count: 4 }, { id: '9017002', name: 'Office', task_count: 9 }] }] });
    if (tool === 'clickup_search_reminders') return json({ reminders: [] });
    return json({ success: true, id: a.task_id ?? '86cx1a99' });
  },
  asks: [
    { say: 'What is on my board today?', whole: true, as: 'what is on my board today', tool: 'clickup_filter_tasks', model: `clickup_filter_tasks\nassignees: me\ndue_date_to: ${day(0)}`, list: true, shows: [/1\. Send the offer to Harbour Foods \(due Today/, /Prepare the demo/], hides: [/login page/, /86cx/, /https/] },
    { say: 'what is due today?', tool: 'clickup_filter_tasks', model: `clickup_filter_tasks\nassignees: me\ndue_date_to: ${day(0)}`, list: true, shows: [/offer/], hides: [/badges/], about: 'without what is finished' },
    { say: 'what is due today?', tool: 'clickup_filter_tasks', model: `clickup_filter_tasks\nassignees: me\ndue_date_to: ${day(0)}`, list: true, shows: [/offer/], hides: [/04:00/], about: 'a day without a time' },
    { say: 'show my open tasks', tool: 'clickup_filter_tasks', model: 'clickup_filter_tasks\nassignees: me', list: true, shows: [/1\. Send the offer/, /2\. Prepare the demo/], hides: [/badges/, /86cx/] },
    { say: 'move the second one to Friday', after: 3, whole: true, tool: 'clickup_update_task', model: `clickup_update_task\ndue_date: ${FRIDAY}`, shows: [/which one: Prepare the demo/, /\(Friday\)/], sends: { task_id: '86cx1a44', due_date: FRIDAY } },
    { say: 'mark the demo as done', tool: 'clickup_update_task', model: 'clickup_update_task\nstatus: complete', shows: [/which one: Prepare the demo/], sends: { task_id: '86cx1a44', status: 'complete' } },
    { say: 'find the task about the login page', tool: 'clickup_search', model: 'clickup_search\nkeywords: login page', shows: [/Fix the login page/, /to do/], hides: [/https/, /#ff7fab/] },
    { say: 'tell me more about it', after: 6, whole: true, tool: 'clickup_get_task', model: null, shows: [/Fix the login page/] },
    { say: 'why does the login button not work?', tool: 'clickup_search', model: 'clickup_search\nkeywords: login', shows: [/lies under the keyboard/], about: 'one line in 8,000 characters' },
    { say: 'who is working on the login page?', tool: 'clickup_search', model: 'clickup_search\nkeywords: login page', shows: [/who: Mia Lopez/] },
    { say: 'which of my tasks is the most urgent?', tool: 'clickup_filter_tasks', model: 'clickup_filter_tasks\nassignees: me', shows: [/demo.*urgent/, /offer.*high/] },
    { say: 'what did we agree on the price for Harbour Foods?', tool: 'clickup_search', model: 'clickup_search\nkeywords: Harbour Foods', shows: [/4,200 a month/] },
    { say: 'what are the comments on the login page?', after: 6, tool: 'clickup_get_task_comments', model: 'clickup_get_task_comments\ntask_id: login page', shows: [/The fix is ready/, /Mia Lopez/] },
    { say: 'comment on the login page that it works on my phone', tool: 'clickup_create_task_comment', model: 'clickup_create_task_comment\ncomment_text: It works on my phone', shows: [/which one: Fix the login page/, /It works on my phone/], sends: { task_id: '86cx1a42', comment_text: 'It works on my phone' } },
    { say: 'add a task: call the printer', tool: 'clickup_create_task', model: 'clickup_create_task\nname: Call the printer', shows: [/wants to know which list/], sends: null, about: 'a list is needed, and none was named' },
    { say: 'remind me tomorrow to call the printer', tool: 'clickup_create_reminder', model: `clickup_create_reminder\ntitle: Call the printer\ndue_date: ${day(1)}`, shows: [/title: Call the printer/], sends: { title: 'Call the printer', due_date: day(1) } },
    { say: 'how long did I work today?', tool: 'clickup_get_time_entries', model: `clickup_get_time_entries\nstart_date: ${day(0)}\nassignee: me`, shows: [/Send the offer/, /08:30/, /10:00/, /1 ?h(?:our)?\b.*30|1:30|90 min/], hides: [/5400000/] },
    { say: 'what am I tracking right now?', tool: 'clickup_get_current_time_entry', model: 'clickup_get_current_time_entry', shows: [/登录页面翻译/, /00:05/, /so far/], hides: [/\d{13}/, /https/] },
    { say: 'start the timer for the demo', tool: 'clickup_start_time_tracking', model: 'clickup_start_time_tracking\ntask_id: demo', shows: [/which one: Prepare the demo/], sends: { task_id: '86cx1a44' } },
    { say: 'stop the timer', tool: 'clickup_stop_time_tracking', model: 'clickup_stop_time_tracking', shows: [/Stop time tracking/], sends: {} },
    { say: 'which lists do we have?', tool: ['clickup_get_workspace_hierarchy', 'clickup_get_list'], model: 'clickup_get_workspace_hierarchy', shows: [/Website/, /Office/, /Spring fair/] },
    { say: '查一下登录页面的翻译', tool: 'clickup_search', model: 'clickup_search\nkeywords: 登录页面', shows: [/登录页面翻译/, /等小林确认/] },
    { say: 'finish the budget', tool: 'clickup_update_task', model: 'clickup_update_task\nstatus: complete', shows: [/nothing called "budget"/], sends: null },
    { say: 'invite Priya to the workspace', tool: ['clickup_create_task_comment', 'clickup_send_chat_message', 'clickup_update_task', 'clickup_create_task', 'clickup_ask_brain'], model: 'There is no tool for that.', shows: [/could not work out|no way to do that|wants to know which/], sends: null },
  ],
};
