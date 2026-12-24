// Attio. Names of the tools: docs.attio.com/mcp/overview; answers in TOON: attio.com/engineering/blog/building-the-attio-mcp-server (22 December 2026).
import { day, moment, FRIDAY, text, f, looks, changes } from './days.mjs';

// ---- TOON as its description has it: "key: value", a table for things with the same plain fields, "- " for other lists --------
const plainOne = (v) => v === null || typeof v !== 'object', pad = (n) => '  '.repeat(n);
const cell = (v) => (v === null || v === undefined ? 'null' : typeof v !== 'string' ? String(v) : v === '' || /[,:"\\\n[\]{}]|^\s|\s$|^-|^(?:true|false|null|-?\d+(?:\.\d+)?)$/.test(v) ? JSON.stringify(v) : v);
function lines(o, n) { return Object.entries(o).flatMap(([k, v]) => entry(k, v, n)); }
function entry(k, v, n) {
  if (plainOne(v)) return [`${pad(n)}${k}: ${cell(v)}`];
  if (!Array.isArray(v)) return [`${pad(n)}${k}:`, ...lines(v, n + 1)];
  if (!v.length) return [`${pad(n)}${k}[0]:`];
  if (v.every(plainOne)) return [`${pad(n)}${k}[${v.length}]: ${v.map(cell).join(',')}`];
  const names = Object.keys(v[0]);
  if (v.every((x) => Object.keys(x).join() === names.join() && Object.values(x).every(plainOne))) return [`${pad(n)}${k}[${v.length}]{${names.join(',')}}:`, ...v.map((x) => `${pad(n + 1)}${names.map((c) => cell(x[c])).join(',')}`)];
  return [`${pad(n)}${k}[${v.length}]:`, ...v.flatMap((x) => { const all = lines(x, n + 2); return [`${pad(n + 1)}- ${all[0].trimStart()}`, ...all.slice(1)]; })];
}
const toon = (o) => text(lines(o, 0).join('\n'));

// ---- made-up people and data ----------------------------------------------------------------------------------------------------
const id = (n) => `5e0c91a4-77b2-4c1d-9a3f-0000000000${n}`, web = (what, n) => `https://app.attio.com/acme/${what}/${id(n)}`;
const companies = [
  { record_id: id(11), object: 'companies', name: 'Harbour Foods', domains: ['harbourfoods.example'], phone_numbers: ['+44 20 7946 0123'], description: 'Fish and salads for 40 shops on the coast.', categories: ['Food', 'Retail'], logo_url: 'https://img.example.com/logo/hf.png', owner: 'Sam Reed', last_interaction_at: moment(-1, 15), created_at: moment(-200, 9), web_url: web('company', 11) },
  { record_id: id(12), object: 'companies', name: 'Harbour Lights Hotel', domains: ['harbourlights.example'], phone_numbers: [], description: null, categories: ['Travel'], logo_url: null, owner: 'Mia Lopez', last_interaction_at: moment(-40, 11), created_at: moment(-90, 9), web_url: web('company', 12) },
];
const people = [
  { record_id: id(21), object: 'people', name: 'Priya Shah', job_title: 'Head of Buying', company: 'Harbour Foods', email_addresses: ['priya@harbourfoods.example'], phone_numbers: ['+44 7700 900123'], avatar_url: 'https://img.example.com/a/21.png', created_at: moment(-180, 9), web_url: web('person', 21) },
  { record_id: id(22), object: 'people', name: 'Tom Baker', job_title: 'Accounts', company: 'Northwind Print', email_addresses: ['tom@northwind.example'], phone_numbers: [], avatar_url: null, created_at: moment(-60, 9), web_url: web('person', 22) },
];
const soon = moment(0, 9).slice(0, 8);                                    // '2026-12-' of this month
const deals = [
  { record_id: id(31), object: 'deals', name: 'Harbour Foods yearly supply', stage: 'Proposal sent', value: 50400, currency_code: 'GBP', close_date: `${soon}28`, associated_company: 'Harbour Foods', owner: 'Sam Reed', created_at: moment(-50, 9), web_url: web('deal', 31) },
  { record_id: id(32), object: 'deals', name: 'Northwind flyers', stage: 'In progress', value: 1800, currency_code: 'GBP', close_date: day(75), associated_company: 'Northwind Print', owner: 'Mia Lopez', created_at: moment(-20, 9), web_url: web('deal', 32) },
];
const tasks = [
  { task_id: id(41), content: 'Send Priya the contract', deadline_at: moment(0, 17), is_completed: false, assignees: 'Sam Reed', linked_records: 'Harbour Foods', created_at: moment(-3, 9) },
  { task_id: id(42), content: 'Check the badges, all 40 of them', deadline_at: moment(-1, 17), is_completed: false, assignees: 'Sam Reed', linked_records: null, created_at: moment(-6, 9) },
  { task_id: id(43), content: 'Book the hall for spring', deadline_at: moment(9, 12), is_completed: false, assignees: 'Sam Reed', linked_records: null, created_at: moment(-2, 9) },
];
const small = 'We went through the shelf plan, the colour of the labels and the parking at the back of the shop, and nobody had a strong view.';
const transcript = [...Array(45)].map((_, i) => `[${String(i).padStart(2, '0')}:10] ${i % 2 ? 'Priya Shah' : 'Sam Reed'}: ${i === 31 ? 'So we agreed: 4,200 pounds a month, first delivery on the fifth, and you send the contract.' : small}`).join('\n');
const say = { parent: f.s('ID of the record the note belongs to'), object: f.s('Object slug, such as people, companies or deals') };

export default {
  id: 'attio', name: 'Attio',
  assumed: 'all fields and all answers. Documented are only the names of the tools and that answers are in TOON. The names in them (record_id, task_id, content, deadline_at, is_completed) follow Attio\'s public REST API',
  tools: [
    looks('list-objects', 'List the objects of the workspace, such as people, companies and deals.', {}),
    looks('search-records', 'Search records of an object by full text: name, email address or domain.', { object: say.object, query: f.s('Name, email address, domain or phone number'), limit: f.i('Results, 20 at most') }, ['query']),
    looks('list-records', 'List records of an object, with filters and sorting.', { object: say.object, filter: f.o({}, [], 'Filter by attribute'), sort_by: f.s('Attribute slug'), limit: f.i('Results'), offset: f.i('Where to begin') }, ['object']),
    looks('get-records-by-ids', 'Get up to 100 records of an object by their IDs.', { object: say.object, record_ids: f.l('Record IDs') }, ['object', 'record_ids']),
    looks('list-attribute-definitions', 'List the attributes of an object.', { object: say.object }, ['object']),
    looks('list-activities', 'List the kinds of activity in the workspace.', {}), looks('list-activity-attribute-definitions', 'List the attributes of an activity.', { activity: f.s('Activity slug') }, ['activity']), looks('list-activity-records', 'List records of an activity.', { activity: f.s('Activity slug'), limit: f.i('Results') }, ['activity']),
    looks('list-lists', 'List the lists of the workspace.', { query: f.s('Words in the name') }), looks('list-list-attribute-definitions', 'List the attributes of a list.', { list: f.s('List slug or ID') }, ['list']), looks('list-records-in-list', 'List the entries of a list.', { list: f.s('List slug or ID'), limit: f.i('Results') }, ['list']),
    looks('list-views', 'List the saved views of an object or a list.', { object: say.object }), looks('get-view', 'Get one saved view.', { view_id: f.s('View ID') }, ['view_id']),
    looks('list-comments', 'List comments on a record or an entry.', { record_id: f.s('Record ID'), object: say.object }, ['record_id']), looks('list-comment-replies', 'List replies to a comment.', { comment_id: f.s('Comment ID') }, ['comment_id']),
    looks('search-notes-by-metadata', 'Find notes by the record they belong to, their author or their date.', { parent_record_id: say.parent, created_by: f.s('Workspace member'), created_after: f.s('ISO 8601'), created_before: f.s('ISO 8601'), limit: f.i('Results') }),
    looks('semantic-search-notes', 'Find notes by what they are about.', { query: f.s('What to look for, in plain words'), limit: f.i('Results') }, ['query']), looks('get-note-body', 'Get the full text of a note.', { note_id: f.s('Note ID') }, ['note_id']),
    looks('list-tasks', 'List tasks, with their deadline, assignees and linked records.', { assignee: f.s('Workspace member, or "me"'), is_completed: f.b('Only finished or only open tasks'), linked_record_id: f.s('Record ID'), limit: f.i('Results') }),
    looks('search-meetings', 'Find past and upcoming meetings.', { participant: f.s('Name or email address of a participant'), starts_after: f.s('ISO 8601'), starts_before: f.s('ISO 8601'), limit: f.i('Results') }),
    looks('search-call-recordings-by-metadata', 'Find call recordings by meeting, speaker or date.', { speaker: f.s('Name or email address'), started_after: f.s('ISO 8601'), started_before: f.s('ISO 8601'), limit: f.i('Results') }),
    looks('semantic-search-call-recordings', 'Find passages in call recordings by what was talked about.', { query: f.s('What to look for, in plain words'), limit: f.i('Results') }, ['query']), looks('get-call-recording', 'Get a call recording with its transcript.', { call_recording_id: f.s('Call recording ID') }, ['call_recording_id']),
    looks('search-emails-by-metadata', 'Find emails by sender, recipient or date.', { from: f.s('Email address'), to: f.s('Email address'), sent_after: f.s('ISO 8601'), limit: f.i('Results') }), looks('semantic-search-emails', 'Find emails by what they are about.', { query: f.s('What to look for, in plain words'), limit: f.i('Results') }, ['query']), looks('get-email-content', 'Get the full text of an email.', { email_id: f.s('Email ID') }, ['email_id']),
    looks('list-workspace-members', 'List the members of the workspace.', {}), looks('list-workspace-teams', 'List the teams of the workspace.', {}), looks('whoami', 'Who is signed in, and to which workspace.', {}),
    looks('run-basic-report', 'Count, add up or average records of an object, grouped by an attribute.', { object: say.object, metric: f.s('What to work out', { enum: ['count', 'sum', 'average'] }), attribute: f.s('Attribute slug'), group_by: f.s('Attribute slug') }, ['object', 'metric']), looks('query-particle-sql', 'Run a read-only SQL query on the workspace.', { sql: f.s('SQL') }, ['sql']),
    changes('create-record', 'Create a record of an object.', { object: say.object, values: f.o({ name: f.s('Name'), email_addresses: f.l('Email addresses'), phone_numbers: f.l('Phone numbers'), stage: f.s('Stage of a deal'), value: f.n('Value of a deal') }, [], 'Attributes and their values') }, ['object', 'values']),
    changes('upsert-record', 'Create a record, or update the one that matches.', { object: say.object, matching_attribute: f.s('Attribute slug'), values: f.o({}, [], 'Attributes and their values') }, ['object', 'matching_attribute', 'values']),
    changes('update-record', 'Update a record of an object.', { object: say.object, record_id: f.s('Record ID'), values: f.o({ name: f.s('Name'), stage: f.s('Stage of a deal'), value: f.n('Value of a deal'), close_date: f.s('YYYY-MM-DD') }, [], 'Attributes and their values') }, ['object', 'record_id', 'values']),
    changes('merge-records', 'Merge two records into one.', { object: say.object, record_id: f.s('Record ID that stays'), duplicate_record_id: f.s('Record ID that goes') }, ['object', 'record_id', 'duplicate_record_id'], true),
    changes('create-activity-record', 'Create a record of an activity.', { activity: f.s('Activity slug'), values: f.o({}) }, ['activity', 'values']), changes('add-record-to-list', 'Add a record to a list.', { list: f.s('List slug or ID'), record_id: f.s('Record ID') }, ['list', 'record_id']),
    changes('update-list', 'Update the settings of a list.', { list: f.s('List slug or ID'), name: f.s('Name') }, ['list']), changes('update-list-entry-by-id', 'Update an entry of a list by its ID.', { list: f.s('List slug or ID'), entry_id: f.s('Entry ID'), values: f.o({}) }, ['list', 'entry_id', 'values']),
    changes('update-data-model', 'Create or change objects and attributes.', { instructions: f.s('What to change') }, ['instructions']), changes('create-view', 'Create a saved view.', { object: say.object, name: f.s('Name') }, ['object', 'name']), changes('delete-view', 'Delete a saved view for the whole workspace.', { view_id: f.s('View ID') }, ['view_id'], true),
    changes('create-comment', 'Comment on a record or an entry, or reply to a comment.', { record_id: f.s('Record ID'), content: f.s('Text') }, ['record_id', 'content']), changes('delete-comment', 'Delete a comment.', { comment_id: f.s('Comment ID') }, ['comment_id'], true),
    changes('create-note', 'Create a note on a record.', { parent_object: say.object, parent_record_id: say.parent, title: f.s('Title'), content: f.s('Text, Markdown allowed') }, ['parent_object', 'parent_record_id', 'content']), changes('update-note', 'Update a note.', { note_id: f.s('Note ID'), title: f.s('Title'), content: f.s('Text') }, ['note_id']),
    changes('create-task', 'Create a task, with a deadline, assignees and linked records if wanted.', { content: f.s('What to do'), deadline_at: f.s('Deadline, ISO 8601 or YYYY-MM-DD'), assignees: f.l('Workspace members, or "me"'), linked_record_ids: f.l('Record IDs') }, ['content']),
    changes('update-task', 'Update a task: its deadline, assignees, linked records, or whether it is finished.', { task_id: f.s('Task ID'), deadline_at: f.s('Deadline, ISO 8601 or YYYY-MM-DD'), is_completed: f.b('Whether it is finished'), assignees: f.l('Workspace members') }, ['task_id']), changes('delete-task', 'Delete a task.', { task_id: f.s('Task ID') }, ['task_id'], true),
    changes('update-meeting', 'Update the linked records of a meeting.', { meeting_id: f.s('Meeting ID'), linked_record_ids: f.l('Record IDs') }, ['meeting_id']),
  ],
  answer(tool, a) {
    const has = (x) => !a.query || a.query.toLowerCase().split(/\s+/).every((w) => JSON.stringify(x).toLowerCase().includes(w)), of = { companies, people, deals }[a.object] ?? [...companies, ...people, ...deals];
    if (tool === 'search-records') return toon({ records: of.filter(has), has_more: false });
    if (tool === 'list-records') return toon({ records: of, has_more: false, next_offset: null });
    if (tool === 'get-records-by-ids') return toon({ records: [...companies, ...people, ...deals].filter((x) => a.record_ids.includes(x.record_id)) });
    if (tool === 'list-tasks') return toon({ tasks: tasks.filter((x) => a.is_completed !== true), has_more: false });
    if (tool === 'search-meetings') return toon({ meetings: [{ meeting_id: id(51), title: 'Harbour Foods: tasting', starts_at: moment(1, 10), ends_at: moment(1, 11), participants: 'Priya Shah, Sam Reed', is_all_day: false, web_url: web('meeting', 51) }], has_more: false });
    if (tool === 'search-call-recordings-by-metadata') return toon({ call_recordings: [{ call_recording_id: id(61), title: 'Call with Tom Baker', started_at: moment(0, 9, 20), duration_seconds: 340, speakers: 'Tom Baker, Sam Reed', status: 'completed', web_url: web('call', 61) }], has_more: false });
    if (tool === 'semantic-search-call-recordings') return toon({ results: [{ call_recording_id: id(62), title: 'Harbour Foods: prices', started_at: moment(-1, 15), speakers: ['Priya Shah', 'Sam Reed'], score: 0.8123, transcript, web_url: web('call', 62) }] });
    if (tool === 'semantic-search-notes') return toon({ results: [
      { note_id: id(71), title: 'Lunch with Priya', parent_record: 'Harbour Foods', created_by: 'Sam Reed', created_at: moment(-1, 13), score: 0.79, content: '## Lunch\nPriya wants **smaller boxes** for the shops in the south.\n- She is away from Monday' },
      { note_id: id(72), title: 'First call', parent_record: 'Harbour Foods', created_by: 'Mia Lopez', created_at: moment(-60, 13), score: 0.51, content: 'Asked for a price list, see [the sheet](https://docs.example.com/x).' }] });
    if (tool === 'semantic-search-emails') return toon({ results: [{ email_id: id(81), subject: 'Invoice 2207', from: 'tom@northwind.example', to: ['sam@acme.example'], sent_at: moment(-2, 8, 5), score: 0.7, snippet: 'Hi Sam, invoice 2207 is still open, could you pay it by Friday? Tom' }] });
    if (tool === 'create-task') return toon({ task_id: id(49), content: a.content });
    return toon({ success: true });
  },
  asks: [
    { say: 'what is the phone number of Harbour Foods?', tool: 'search-records', model: 'search-records\nobject: companies\nquery: Harbour Foods', shows: [/Harbour Foods/, /\+44 20 7946 0123/], hides: [/5e0c91a4/, /https/] },
    { say: 'which deals close this month?', tool: ['list-records', 'search-records'], model: 'list-records\nobject: deals', shows: [/Harbour Foods yearly supply/, /28 \w{3}|-28/, /50400/], hides: [/5e0c91a4/, /https/] },
    { say: 'who called today?', tool: 'search-call-recordings-by-metadata', model: `search-call-recordings-by-metadata\nstarted_after: ${day(0)}`, shows: [/Tom Baker/, /today/], hides: [/5e0c91a4/] },
    { say: 'add a note to Harbour Foods: they want a demo', tool: 'create-note', model: 'create-note\nparent_object: companies\nparent_record_id: Harbour Foods\ncontent: They want a demo', shows: [/which one: Harbour Foods/, /content: They want a demo/], sends: { parent_object: 'companies', parent_record_id: id(11), content: 'They want a demo' } },
    { say: 'what did we last talk about with Priya?', tool: ['semantic-search-notes', 'semantic-search-call-recordings'], model: 'semantic-search-notes\nquery: Priya', shows: [/smaller boxes/, /yesterday/], hides: [/docs\.example/, /5e0c91a4/, /\\n/] },
    { say: 'what are my tasks today?', tool: 'list-tasks', model: 'list-tasks\nassignee: me\nis_completed: false', list: true, shows: [/1\. Send Priya the contract \(due Today/, /Check the badges, all 40 of them/], hides: [/spring/, /5e0c91a4/] },
    { say: 'show my tasks', tool: 'list-tasks', model: 'list-tasks\nassignee: me', list: true, shows: [/1\. Send Priya the contract/, /3\. Book the hall/], hides: [/5e0c91a4/] },
    { say: 'move the second one to Friday', after: 6, whole: true, tool: 'update-task', model: `update-task\ndeadline_at: ${FRIDAY}`, shows: [/which one: Check the badges/, /\(Friday\)/], sends: { task_id: id(42), deadline_at: FRIDAY } },
    { say: 'mark the task about the contract as done', tool: 'update-task', model: 'update-task\nis_completed: true', shows: [/which one: Send Priya the contract/], sends: { task_id: id(41), is_completed: true } },
    { say: 'remind me to call Priya on Friday', tool: 'create-task', model: `create-task\ncontent: Call Priya\ndeadline_at: ${FRIDAY}`, shows: [/content: Call Priya/, /\(Friday\)/], hides: [/which one/], sends: { content: 'Call Priya', deadline_at: FRIDAY } },
    { say: 'who is our contact at Harbour Foods?', tool: 'search-records', model: 'search-records\nobject: people\nquery: Harbour Foods', shows: [/Priya Shah/, /Head of Buying/], hides: [/avatar|img\.example/, /5e0c91a4/] },
    { say: 'what was agreed in the call with Harbour Foods?', tool: 'semantic-search-call-recordings', model: 'semantic-search-call-recordings\nquery: agreed Harbour Foods', shows: [/4,200 pounds a month/], hides: [/5e0c91a4/, /\\n/] },
    { say: 'did Tom write about the invoice?', tool: ['semantic-search-emails', 'search-emails-by-metadata'], model: 'semantic-search-emails\nquery: Tom invoice', shows: [/invoice 2207 is still open/] },
    { say: 'when do I meet Harbour Foods?', tool: 'search-meetings', model: 'search-meetings\nparticipant: Harbour Foods', shows: [/tasting/, /tomorrow/] },
    { say: 'move the Harbour Foods deal to Won', tool: 'update-record', model: 'update-record\nobject: deals\nstage: Won', shows: [/which one: Harbour Foods yearly supply/, /stage: Won/], sends: { object: 'deals', record_id: id(31), values: { stage: 'Won' } } },
    { say: 'delete the task about the badges', tool: 'delete-task', model: 'delete-task', shows: [/which one: Check the badges/], sends: { task_id: id(42) } },
    { say: '查一下 Harbour Foods 的电话', tool: 'search-records', model: 'search-records\nobject: companies\nquery: Harbour Foods', shows: [/\+44 20 7946 0123/] },
    { say: 'find Blue Kettle Bakery', tool: 'search-records', model: 'search-records\nquery: Blue Kettle Bakery', shows: [/found nothing for "Blue Kettle Bakery"/], sends: null },
    { say: 'send Priya an email that we are late', tool: ['create-record', 'upsert-record', 'create-note', 'create-comment', 'create-task'], model: 'None of these tools can send an email.', shows: [/could not work out|no way to do that|wants to know which/], sends: null },
  ],
};
