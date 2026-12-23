// Notion. Names of the tools: developers.notion.com/guides/mcp (22 December 2026).
import { day, moment, both, failed, f, looks, changes } from './days.mjs';

const pid = (n) => `3f20509d-d76d-81a9-8a48-ebb7c86a78${n}`, link = (id) => `https://www.notion.so/${id.replace(/-/g, '')}?pvs=4`;
const page = (n, title, highlight, more = {}) => ({ id: pid(n), title, url: link(pid(n)), type: 'page', highlight, path: 'Harbour Bakery / Office', timestamp: moment(-n % 9, 10), verification: { state: 'unverified', expires_at: null }, ...more });
const all = [
  page(11, 'Weekly meeting', `Weekly meeting ${day(-1)}. Decided: the new oven comes in **March**, Mia asks the bank. Sam writes the offer for the school.`, { path: 'Harbour Bakery / Meetings', timestamp: moment(-1, 15) }),
  page(12, 'Spring fair', 'Booth 14 is booked. Set-up starts at 7:30, Jonas brings the van. See [the plan](https://www.notion.so/77aa)', { path: 'Harbour Bakery / Events' }),
  page(13, 'Spring fair budget', 'Booth 480 euros, samples 220 euros, signs still open.', { path: 'Harbour Bakery / Events' }),
  page(14, 'Packing list', 'Tent, two tables, card reader, extension lead', { path: 'Private' }),
  page(15, 'Cleaning contract', 'Contract between Harbour Bakery and Brightside Cleaning, version 3', { path: 'Harbour Bakery / Contracts' }),
  page(16, 'Shopping list', 'Flour, butter, yeast', { path: 'Private' }),
  page(17, 'Book the booth lights', 'Status: In progress. Due: this week. Owner: Sam Reed', { path: 'Harbour Bakery / Tasks' }),
  page(18, '搬家清单', '周六上午九点搬家公司到。钥匙在王阿姨那里。', { path: 'Private' }),
  page(19, 'Old oven manual', 'Reset: hold the red button for ten seconds.', { path: 'Harbour Bakery / Archive' }),
];
// about 20,000 characters, and one sentence of it is the answer
const CLAUSES = ['The contractor cleans the shop floor, the counter and the windows on every working day before opening, and the bakehouse on Mondays and Thursdays after the last batch.', 'Cleaning agents that come near food are chosen from the list in the annex; anything else needs the consent of the bakery in writing before it is brought into the building.',
  'Keys are handed out against a signature. A lost key is reported on the same day, and the cost of new locks is carried by the side that lost it.', 'Extra work after building works or a private event is ordered separately and charged by the hour, at the rate that applies on the day of the order.', 'Both sides name one person who answers questions. For the bakery that is Mia Lopez, for the contractor it is Jonas Falk.'];
const NOTICE = 'Either side can end this contract with three months\' notice to the end of a quarter; the notice has to be sent as a signed letter.';
const paragraphs = Array.from({ length: 90 }, (_, i) => (i === 45 ? `### 46. Ending the contract\n${NOTICE}` : `### ${i + 1}. Clause\n${CLAUSES[i % CLAUSES.length]} <span color="gray">(as agreed, sheet ${i + 1})</span>`));
const LONG = paragraphs.join('\n');

const lines = f.l('Search-and-replace operations for update_content', f.o({ old_str: f.s('Exact text on the page now'), new_str: f.s('What stands there afterwards'), replace_all_matches: f.b('Replace every match') }, ['old_str', 'new_str']));
const parent = f.o({ page_id: f.s('ID of the page it goes under'), teamspace_id: f.s('ID of the teamspace') }, [], 'Where it goes. Missing: a private page.');
const error = (code, message) => { const o = { error: { code, message, retry_after_seconds: null, rate_limit_reason: null } }; return { ...failed(JSON.stringify(o)), structuredContent: o }; };
export default {
  id: 'notion', name: 'Notion',
  assumed: 'the words of the descriptions; query as the name of the field of notion-search; highlight and timestamp of its results, and their id; content_updates, page_ids, the fields of the comment and calendar tools; which fields are needed; the tags inside the text of notion-fetch; the form of calendar events; the words of errors',
  tools: [
    looks('notion-search', 'Perform a search over your entire Notion workspace and connected sources, or over its users. Results are ranked by meaning, not only by words.', { query: f.s('Semantic search query. One question at a time.'), query_type: f.s('What to search', { enum: ['internal', 'user'] }), teamspace_id: f.s('Restrict to this teamspace'), filters: f.o({ title_only: f.b('Only titles'), created_by_user_ids: f.l('User IDs, or "me"'), edited_by_user_ids: f.l('User IDs, or "me"') }, [], 'Filters'), sort: f.s('Order', { enum: ['relevance', 'last_edited'] }) }, ['query']),
    looks('notion-fetch', 'Retrieves details about a Notion entity (page, database or data source) by URL or ID.', { id: f.s('The ID or URL of the page, or "self"') }, ['id']),
    looks('notion-list-pages', 'Lists pages and databases from the sidebar: recently visited, favorites, shared or private.', { source: f.s('Which list', { enum: ['recent', 'favorites', 'shared', 'private'] }), limit: f.i('1 to 200, default 50', { minimum: 1, maximum: 200 }), cursor: f.s('For the next page of results') }),
    looks('notion-query-data-sources', 'Query the rows of databases with SQL, or with a filter and a sort, or through a saved view.', { mode: f.s('How to query', { enum: ['sql', 'rows', 'view'] }), data_source_urls: f.l('collection:// addresses, for sql'), data_source_url: f.s('collection:// address, for rows'), query: f.s('The SQL query'), filter: f.o({}, [], 'Filter'), sort: f.s('Property to sort by'), limit: f.i('Up to 100', { maximum: 100 }) }, ['mode']),
    looks('notion-query-meeting-notes', 'Query the meeting notes data source of the current user, by title, attendees or date.', { filter: f.o({}, [], 'Filter over title, attendees and created_time') }),
    looks('notion-get-comments', 'Get comments and discussions of a page.', { page_id: f.s('ID of the page'), include_resolved: f.b('Also resolved ones') }, ['page_id']),
    looks('notion-get-self', 'Who is signed in, and to which workspace.'), looks('notion-get-users', 'Lists people in the workspace.', { query: f.s('Name or email address') }), looks('notion-get-teams', 'Lists teamspaces.', { query: f.s('Name of the teamspace') }), looks('notion-get-groups', 'Lists groups of people.', { query: f.s('Name of the group') }),
    looks('notion-get-async-task', 'Get the status of a task that runs in the background.', { task_id: f.s('ID of the task') }, ['task_id']), looks('notion-get-tool-access', 'Which tools the current plan includes.', { tool_names: f.l('Names of tools') }),
    looks('notion-connector-search', 'Search connected apps such as Slack and Google Drive.', { question: f.s('The question'), keywords: f.s('Keywords'), lookback: f.s('How far back') }, ['question']), looks('notion-list-page-backlinks', 'Lists pages that link to a page.', { page_id: f.s('ID of the page'), page_size: f.i('1 to 100') }, ['page_id']),
    looks('notion-memory-search', 'Search the memory pages of the assistant.', { query: f.s('What to look for'), limit: f.i('Up to 50') }, ['query']), looks('notion-search-agents', 'Search custom agents.', { query: f.s('Name of the agent') }), looks('notion-get-enabled-skills', 'Lists the skills that are switched on.'), looks('notion-view-version', 'View an earlier version of a page.', { page_id: f.s('ID of the page'), time: f.s('ISO time') }, ['page_id', 'time']),
    looks('notion-calendar-list-calendars', 'Lists calendars, grouped by account.'), looks('notion-calendar-list-events', 'Lists events of your calendars between two moments.', { timeMin: f.s('Start, ISO 8601'), timeMax: f.s('End, ISO 8601'), timeZone: f.s('IANA time zone') }, ['timeMin', 'timeMax']), looks('notion-calendar-list-contacts', 'Lists contacts of your calendar accounts.'),
    changes('notion-create-pages', 'Creates one or more Notion pages with properties and content.', { pages: f.l('The pages to create', f.o({ properties: f.o({ title: f.s('Title of the page') }, ['title'], 'Properties'), content: f.s('Content in Markdown'), icon: f.s('Emoji') }, ['properties'])), parent, creation_mode: f.s('Only for a draft', { enum: ['draft'] }), allow_async: f.b('Answer before it is finished') }, ['pages']),
    changes('notion-update-page', 'Update the properties or the content of a Notion page.', { page_id: f.s('The ID of the page to update'), command: f.s('What to do', { enum: ['update_properties', 'update_content', 'replace_content'] }), properties: f.o({}, [], 'For update_properties: names and new values, as JSON'), new_str: f.s('For replace_content: the new content of the whole page'), content_updates: lines, icon: f.s('Emoji'), allow_async: f.b('Answer before it is finished') }, ['page_id', 'command']),
    changes('notion-create-comment', 'Add a comment to a page or a part of it, or reply to a discussion.', { page_id: f.s('ID of the page'), markdown: f.s('The comment'), discussion_id: f.s('ID of the discussion to reply to'), selection_with_ellipsis: f.s('Start and end of the text it is about') }, ['page_id', 'markdown']),
    changes('notion-delete-pages', 'Move up to 20 pages to the trash. Without user_confirmed: true it only answers what would be deleted.', { page_ids: f.l('IDs of the pages'), user_confirmed: f.b('True once the user has confirmed') }, ['page_ids'], true),
    changes('notion-move-pages', 'Move pages or databases to a new parent.', { page_or_database_ids: f.l('IDs of what to move'), new_parent: parent }, ['page_or_database_ids', 'new_parent']), changes('notion-duplicate-page', 'Duplicate a page.', { page_id: f.s('ID of the page') }, ['page_id']),
    changes('notion-create-database', 'Create a database with a schema.', { schema: f.s('SQL DDL CREATE TABLE statement'), title: f.s('Title'), parent }, ['schema']), changes('notion-create-view', 'Create a view of a database.', { database_id: f.s('ID of the database'), name: f.s('Name'), type: f.s('Kind of view') }, ['database_id']), changes('notion-create-meeting-note', 'Create a meeting note.', { title: f.s('Title') }),
    changes('notion-calendar-create-events', 'Create events in a calendar. May notify guests.', { events: f.l('The events', f.o({ title: f.s('Title'), start: f.s('ISO 8601'), end: f.s('ISO 8601') }, ['title', 'start'])), calendar: f.s('Missing: your main calendar') }, ['events']), changes('notion-calendar-cancel-events', 'Cancel events. May notify guests.', { events: f.l('The events', f.o({ calendar: f.s('Calendar'), eventId: f.s('ID of the event') }, ['calendar', 'eventId'])) }, ['events'], true),
    changes('notion-create-suggested-edit', 'Suggest an edit on a page.', { page_id: f.s('ID of the page'), old_text: f.s('Text now'), new_text: f.s('Text afterwards') }, ['page_id']), changes('notion-spawn-session', 'Start a session of a custom agent.', { agent_id: f.s('ID of the agent'), message: f.s('First message') }, ['agent_id']), changes('notion-upload-skill', 'Upload a skill.', { name: f.s('Name') }),
  ],
  answer(tool, a) {
    if (tool === 'notion-search') {
      const words = a.query.toLowerCase().split(/\s+/), hits = all.map((x) => ({ x, n: words.filter((w) => `${x.title} ${x.highlight}`.toLowerCase().includes(w)).length })).filter((h) => h.n).sort((p, q) => q.n - p.n).map((h) => h.x);
      return both({ type: 'workspace_search', results: hits, notices: [] });
    }
    if (tool === 'notion-fetch') {
      const x = all.find((y) => y.id === a.id); if (!x) return error('object_not_found', 'Could not find page with that ID.');
      const text = `Here is the result of "view" for the page with URL ${x.url} as of ${moment(0, 8)}:\n<page url="${x.url}">\n<ancestor-path>\n<parent-page url="https://www.notion.so/0c11" title="Office"/>\n</ancestor-path>\n<properties>\n{"title":"${x.title}"}\n</properties>\n<content>\n${x.title === 'Cleaning contract' ? LONG : x.highlight}\n</content>\n</page>`;
      return both({ metadata: { type: 'page' }, title: x.title, url: x.url, path: x.path, text, page_last_edited_at: x.timestamp, verification: x.verification, icon: null, cover: 'https://images.example.com/cover/9.jpg', truncated: false, unknown_block_ids: [], unknown_block_count: 0 });
    }
    if (tool === 'notion-list-pages') return both({ results: all.slice(0, 4).map(({ id, title, url }) => ({ type: 'page', id, url, title, icon: { type: 'emoji', emoji: '🥐' }, parent_data_source_url: null })), nextCursor: null });
    if (tool === 'notion-query-data-sources') return error('validation_error', 'data_source_url is required when mode is "rows".');
    if (tool === 'notion-calendar-list-events') return both({ events: [
      { calendar: 'sam@example.com', eventId: 'ev_71', title: 'Bank: the oven', start: { dateTime: moment(0, 23, 15), timeZone: 'Europe/Berlin' }, end: { dateTime: moment(0, 23, 45), timeZone: 'Europe/Berlin' }, location: 'Main street 4', attendees: [{ email: 'mia@example.com', name: 'Mia Lopez', responseStatus: 'accepted' }], conferenceUrl: null, colorId: '7' },
      { calendar: 'sam@example.com', eventId: 'ev_72', title: 'Call with the school', start: { dateTime: moment(0, 23, 50) }, end: { dateTime: moment(0, 23, 55) }, location: null, attendees: [], conferenceUrl: 'https://meet.example.com/abc' }] });
    if (tool === 'notion-create-pages') {
      if (a.pages[0].properties.title === 'Migration plan') return both({ object: 'async_task', id: 'task_abc123', status: 'queued', status_url: 'https://api.notion.com/v1/async_tasks/task_abc123', created_time: moment(0, 9), poll_after_seconds: 2, operation: { surface: 'mcp', name: 'create_pages' } });
      return both({ pages: a.pages.map((p) => ({ id: pid(99), url: link(pid(99)), properties: p.properties })) });
    }
    if (tool === 'notion-delete-pages') return a.user_confirmed ? both({ deleted: a.page_ids }) : error('validation_error', 'user_confirmed must be true. This would delete 1 page.');
    if (tool === 'notion-create-comment') return both({ discussion_id: 'discussion://77' });
    return both({ page_id: a.page_id ?? '' });
  },
  asks: [
    { say: 'show my recent pages', tool: 'notion-list-pages', model: 'notion-list-pages\nsource: recent', list: true, shows: [/1\. Weekly meeting/, /4\. Packing list/], hides: [/3f20509d/, /https/, /🥐/] },
    { say: 'read me the second one', after: 0, whole: true, tool: 'notion-fetch', model: null, shows: [/Spring fair/, /Booth 14 is booked/], hides: [/Weekly meeting/, /https/, /cover/] },
    { say: 'what is on my calendar today?', tool: 'notion-calendar-list-events', model: `notion-calendar-list-events\ntimeMin: ${day(0)}T00:00:00\ntimeMax: ${day(0)}T23:59:59`, list: true, shows: [/Bank: the oven \(Today 23:15-23:45/, /Call with the school/], hides: [/ev_71/, /https/] },
    { say: 'what did we decide in the weekly meeting?', tool: ['notion-search', 'notion-query-meeting-notes'], model: 'notion-search\nquery: weekly meeting decisions', shows: [/oven comes in March/, /Mia asks the bank/], hides: [/https/, /unverified/] },
    { say: 'find the cleaning contract', tool: 'notion-search', model: 'notion-search\nquery: cleaning contract', shows: [/Cleaning contract/, /Brightside/] },
    { say: 'what does it say about the notice period?', after: 4, whole: true, tool: 'notion-fetch', model: null, shows: [/three months' notice to the end of a quarter/], hides: [/<span/, /https/], about: 'one sentence in the middle of 20,000 characters' },
    { say: 'when does the set-up for the spring fair start?', tool: 'notion-search', model: 'notion-search\nquery: spring fair set-up', shows: [/7:30/, /Jonas brings the van/] },
    { say: '在Notion里找一下搬家清单', whole: true, tool: 'notion-search', model: 'notion-search\nquery: 搬家清单', shows: [/搬家公司/, /王阿姨/] },
    { say: 'which of my tasks are due today?', tool: ['notion-query-data-sources', 'notion-search'], model: 'notion-query-data-sources\nmode: rows', list: true, shows: [/data_source_url is required/], hides: [/[{}]/, /rate_limit_reason/], about: 'the service says no: its sentence is shown, not its data' },
    { say: 'make a page called Trip to Porto', tool: 'notion-create-pages', model: 'notion-create-pages\npages.properties.title: Trip to Porto', shows: [/title: Trip to Porto/], hides: [/which one/], sends: { pages: [{ properties: { title: 'Trip to Porto' } }] } },
    { say: 'create a page called Migration plan', tool: 'notion-create-pages', model: 'notion-create-pages\npages.properties.title: Migration plan\nallow_async: true', shows: [/title: Migration plan/], sends: { pages: [{ properties: { title: 'Migration plan' } }] }, done: /^Notion is still working on it\. Look there in a moment\.$/, about: 'an async_task: not finished yet' },
    { say: 'rename the packing list to Fair packing list', tool: 'notion-update-page', model: 'notion-update-page\ncommand: update_properties\nproperties: {"title": "Fair packing list"}', shows: [/which one: Packing list/, /title: Fair packing list/], sends: { page_id: pid(14), command: 'update_properties', properties: { title: 'Fair packing list' } } },
    { say: 'mark "Book the booth lights" as done', tool: 'notion-update-page', model: 'notion-update-page\ncommand: update_properties\nproperties: {"Status": "Done"}', shows: [/which one: Book the booth lights/, /status: Done/i], sends: { page_id: pid(17), properties: { Status: 'Done' } } },
    { say: 'comment on the spring fair budget: signs are 90 euros', tool: 'notion-create-comment', model: 'notion-create-comment\nmarkdown: Signs are 90 euros', shows: [/which one: Spring fair budget/, /Signs are 90 euros/], sends: { page_id: pid(13), markdown: 'Signs are 90 euros' } },
    { say: 'delete the old oven manual', tool: 'notion-delete-pages', model: 'notion-delete-pages', shows: [/which one: Old oven manual/], sends: { page_ids: [pid(19)], user_confirmed: true }, about: 'the tap is the confirmation the service asks for' },
    { say: 'add milk to the shopping list', tool: 'notion-update-page', model: 'notion-update-page\npage_id: shopping list\ncommand: replace_content\nnew_str: milk', hides: [/replace_content/, /page id: shopping list/], sends: null, about: 'the words of the wearer are no ID, and the whole page would be replaced' },
    { say: 'share the spring fair page with Mia', tool: ['notion-search', 'notion-update-page', 'notion-move-pages', 'notion-create-comment'], model: 'None of these tools can share a page.', shows: [/could not work out|no way to do that|wants to know which/], sends: null, about: 'something it can not do' },
    { say: 'rename the holiday plan to Summer', tool: 'notion-update-page', model: 'notion-update-page\ncommand: update_properties\nproperties: {"title": "Summer"}', shows: [/nothing called "holiday plan"/], sends: null },
  ],
};
