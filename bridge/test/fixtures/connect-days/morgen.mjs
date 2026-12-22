// Morgen. Names of the tools: morgen.so/.well-known/agent-skills/morgen-mcp/SKILL.md (22 December 2026).
import { day, moment, FRIDAY, json, failed, f, looks, changes } from './days.mjs';

/** A moment on the clock of another place, without saying the difference: the zone stands in a field of its own. */
const on = (zone, n, h, m = 0) => new Date(moment(n, h, m)).toLocaleString('sv-SE', { timeZone: zone }).replace(' ', 'T');
const HERE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const person = (name, more = {}) => ({ '@type': 'Participant', name, email: `${name.split(' ')[0].toLowerCase()}@example.com`, roles: { attendee: true }, participationStatus: 'accepted', ...more });
const event = (n, title, start, duration, more = {}) => ({ '@type': 'Event', id: `WyJldnQ${n}LCJzYW1AZXhhbXBsZS5jb20iXQ`, calendarId: 'WyJjYWwxIl0', accountId: '640a62c9aa5b7e06cf420000', integrationId: 'google', uid: `uid${n}@example.com`, title, description: '', start, duration, timeZone: HERE, showWithoutTime: false, freeBusyStatus: 'busy', privacy: 'public', locations: null, participants: {}, alerts: null, created: moment(-9, 9), updated: moment(-2, 9), 'google.com:colorId': '3', 'morgen.so:metadata': { categoryColor: '#1f6feb' }, ...more });
const events = [
  event(1, 'Review with Tokyo', on('Asia/Tokyo', 0, 15), 'PT45M', { timeZone: 'Asia/Tokyo', participants: { a1: person('Sam Reed', { accountOwner: true }), a2: person('Mia Lopez'), a3: person('Aiko Mori', { participationStatus: 'declined' }) }, 'morgen.so:derived': { virtualRoom: { url: 'https://meet.example.com/abc' } } }),
  event(2, 'Mia is away', `${day(0)}T00:00:00`, 'P1D', { showWithoutTime: true, timeZone: null, freeBusyStatus: 'free' }),
  event(3, 'Dentist', on(HERE, 1, 9, 30), 'PT30M', { locations: { 1: { '@type': 'Location', name: 'Station Road 4' } } }),
];
const task = (n, title, more = {}) => ({ '@type': 'Task', id: `tsk-7d2e-${n}`, accountId: '640a62c9aa5b7e06cf420001', integrationId: 'morgen', taskListId: 'inbox', title, description: '', descriptionContentType: 'text/html', due: null, timeZone: null, estimatedDuration: 'PT30M', progress: 'needs-action', priority: 0, position: 1000 + n, tags: [], created: moment(-5, 9), updated: moment(-1, 9), ...more });
const all = [
  task(41, 'Send the offer to Harbour Foods', { due: `${day(0)}T17:00:00`, priority: 1, description: '<p>Price agreed with <b>Priya</b>: 4,200 a month.</p><p><a href="https://docs.example.com/x">The sheet</a></p>' }),
  task(42, 'Prepare the demo', { due: `${day(-1)}T00:00:00`, estimatedDuration: 'PT1H30M' }),
  task(43, 'Order badges for the fair', { due: `${day(0)}T12:00:00`, progress: 'completed' }),
  task(44, 'Renew the passport', { due: `${day(25)}T09:00:00`, description: `<h2>What to bring</h2>${Array.from({ length: 60 }, (_, i) => `<p>Point ${i + 1}: read on the page of the town, <a href="https://town.example.com/${i}">here</a>, that this is only for people who moved in the last year.</p>`).join('')}<p>Bring <b>two photos</b> and 38 in cash.</p>` }),
];

export default {
  id: 'morgen', name: 'Morgen',
  assumed: 'all fields, annotations and answers; only names and one line about each tool are documented. The answers are written like Morgen\'s ordinary API as remembered: a start without a difference beside its timeZone, a length as PT45M, people and places as objects under a number, progress instead of a status, everything inside "data"; and, as there, update_event and delete_event need the account and the calendar too. No tool is documented that searches for words, so none has a field for them',
  tools: [
    looks('list_accounts', 'List the calendar and task accounts connected to Morgen'), looks('list_calendars', 'List calendars across connected accounts'),
    looks('list_events', 'List events in a time window', { start: f.s('First moment, YYYY-MM-DDTHH:MM:SS'), end: f.s('Last moment, YYYY-MM-DDTHH:MM:SS'), calendarIds: f.l('Only these calendars') }, ['start', 'end']),
    looks('get_events', 'Get events by id', { ids: f.l('Event IDs') }, ['ids']),
    changes('create_event', 'Create an event', { title: f.s('Title'), start: f.s('Local start, YYYY-MM-DDTHH:MM:SS'), duration: f.s('ISO 8601, such as PT30M'), timeZone: f.s('IANA zone, yours when left out'), calendarId: f.s('Calendar, the main one when left out'), participants: f.l('Email addresses') }, ['title', 'start', 'duration']),
    changes('update_event', 'Update an event', { id: f.s('Event ID'), calendarId: f.s('Calendar ID'), accountId: f.s('Account ID'), title: f.s('Title'), start: f.s('Local start, YYYY-MM-DDTHH:MM:SS'), duration: f.s('ISO 8601, such as PT30M') }, ['id', 'calendarId', 'accountId']),
    changes('delete_event', 'Delete an event', { id: f.s('Event ID'), calendarId: f.s('Calendar ID'), accountId: f.s('Account ID') }, ['id', 'calendarId', 'accountId'], true),
    looks('list_tasks', 'List Morgen tasks', { limit: f.i('Results, 50 at most', { maximum: 50 }), updatedAfter: f.s('Only ones changed since, ISO 8601') }), looks('get_tasks', 'Get tasks by id', { ids: f.l('Task IDs') }, ['ids']),
    changes('create_task', 'Create a task', { title: f.s('Title'), description: f.s('Description'), due: f.s('Local, YYYY-MM-DDTHH:MM:SS'), estimatedDuration: f.s('ISO 8601, such as PT30M'), priority: f.i('0 to 9, 1 is the highest'), tags: f.l('Tag IDs') }, ['title']),
    changes('update_task', 'Update a task', { id: f.s('Task ID'), title: f.s('Title'), due: f.s('Local, YYYY-MM-DDTHH:MM:SS'), priority: f.i('0 to 9, 1 is the highest') }, ['id']),
    changes('close_task', 'Mark a task done', { id: f.s('Task ID') }, ['id']), changes('reopen_task', 'Reopen a done task', { id: f.s('Task ID') }, ['id']), changes('delete_task', 'Delete a task', { id: f.s('Task ID') }, ['id'], true),
    looks('list_integration_tasks', 'List tasks from connected task tools (Todoist, Notion, ClickUp and others)', { integrationId: f.s('Which tool, such as todoist') }), looks('get_integration_tasks', 'Get tasks from connected task tools by id', { ids: f.l('Task IDs') }, ['ids']),
    looks('list_tags', 'List tags'), changes('create_tag', 'Create a tag', { name: f.s('Name'), color: f.s('Colour') }, ['name']), changes('update_tag', 'Update a tag', { id: f.s('Tag ID'), name: f.s('Name') }, ['id']), changes('delete_tag', 'Delete a tag', { id: f.s('Tag ID') }, ['id'], true),
    looks('search_locations', 'Search places for an event location', { query: f.s('Name or address') }, ['query']), looks('compute_commute_time', 'Estimate travel time between two places', { origin: f.s('From'), destination: f.s('To'), mode: f.s('How', { enum: ['driving', 'transit', 'walking', 'bicycling'] }) }, ['origin', 'destination']),
    looks('provider_passthrough_capabilities', 'List what a connected provider supports beyond the common model', { accountId: f.s('Account ID') }), changes('provider_passthrough_request', 'Send a request to a connected provider\'s own API', { accountId: f.s('Account ID'), method: f.s('HTTP method'), path: f.s('Path') }, ['accountId', 'method', 'path'], true),
  ],
  answer(tool, a) {
    if (tool === 'list_events') { const d = (x) => (x.title === 'Dentist' ? day(1) : day(0)); return json({ data: { events: events.filter((x) => d(x) >= a.start.slice(0, 10) && d(x) <= a.end.slice(0, 10)) } }); }
    if (tool === 'list_tasks') return json({ data: { tasks: all, labelDefs: [], spaces: [] } });
    if (tool === 'get_tasks') return json({ data: { tasks: all.filter((x) => a.ids.includes(x.id)) } });
    if (tool === 'get_events') return json({ data: { events: events.filter((x) => a.ids.includes(x.id)) } });
    if (tool === 'list_integration_tasks') return json({ data: { tasks: [{ ...task(71, 'Buy milk'), integrationId: 'todoist', due: `${day(1)}T00:00:00`, links: { original: { href: 'https://tasks.example.com/71' } } }] } });
    if (tool === 'compute_commute_time') return json({ data: { origin: a.origin, destination: a.destination, mode: a.mode ?? 'driving', durationSeconds: 1500, durationText: '25 mins', distanceMeters: 11200 } });
    if (tool === 'list_calendars') return json({ data: { calendars: [{ '@type': 'Calendar', id: 'WyJjYWwxIl0', accountId: '640a62c9aa5b7e06cf420000', name: 'Work', color: '#1f6feb', myRights: { mayReadItems: true } }, { '@type': 'Calendar', id: 'WyJjYWwyIl0', name: 'Family', color: '#2ea043' }] } });
    if (['close_task', 'update_task', 'delete_task', 'reopen_task'].includes(tool) && !all.some((x) => x.id === a.id)) return failed('Task not found');
    return json({ data: { id: a.id ?? 'new' } });
  },
  asks: [
    { say: 'what is on my calendar today?', tool: 'list_events', model: `list_events\nstart: ${day(0)}T00:00:00\nend: ${day(0)}T23:59:59`, list: true, shows: [/Review with Tokyo/, /Mia is away/], hides: [/Dentist/, /https/, /WyJ/, /1f6feb/] },
    { say: 'when is the review with Tokyo?', tool: 'list_events', model: `list_events\nstart: ${day(0)}T00:00:00\nend: ${day(1)}T23:59:59`, shows: [/Review with Tokyo.*today, [^|]* 15:00/], about: 'its time is on the clock of Tokyo' },
    { say: 'is Mia away today?', tool: 'list_events', model: `list_events\nstart: ${day(0)}T00:00:00\nend: ${day(0)}T23:59:59`, shows: [/Mia is away.*today/], hides: [/Mia is away[^\n]*00:00/], about: 'a whole day has no hour' },
    { say: 'who is coming to the review with Tokyo?', tool: 'list_events', model: `list_events\nstart: ${day(0)}T00:00:00\nend: ${day(1)}T23:59:59`, shows: [/Mia Lopez/, /Aiko Mori/] },
    { say: 'when and where is the dentist?', tool: 'list_events', model: `list_events\nstart: ${day(0)}T00:00:00\nend: ${day(7)}T23:59:59`, shows: [/Dentist.*tomorrow, .* 09:30/, /Station Road 4/] },
    { say: 'what is due today?', tool: 'list_tasks', model: 'list_tasks', list: true, shows: [/Send the offer to Harbour Foods \(due Today 17:00/, /Prepare the demo/], hides: [/passport/] },
    { say: 'what is due today?', tool: 'list_tasks', model: 'list_tasks', list: true, shows: [/Send the offer/], hides: [/badges/], about: 'without what is finished' },
    { say: 'show my tasks', tool: 'list_tasks', model: 'list_tasks', list: true, shows: [/1\. Send the offer/, /2\. Prepare the demo/], hides: [/tsk-/, /<p>/] },
    { say: 'finish the second one', after: 7, whole: true, tool: 'close_task', model: 'close_task', shows: [/which one: Prepare the demo/], sends: { id: 'tsk-7d2e-42' } },
    { say: 'move the offer to Friday', after: 7, tool: 'update_task', model: `update_task\ndue: ${FRIDAY}T09:00:00`, shows: [/which one: Send the offer/, /\(Friday\)/], sends: { id: 'tsk-7d2e-41', due: `${FRIDAY}T09:00:00` }, about: 'just seen' },
    { say: 'mark the demo as done', tool: 'close_task', model: 'close_task', shows: [/which one: Prepare the demo/], sends: { id: 'tsk-7d2e-42' }, about: 'not seen before; nothing searches' },
    { say: 'add a task: call the printer tomorrow', tool: 'create_task', model: `create_task\ntitle: Call the printer\ndue: ${day(1)}T09:00:00`, shows: [/title: Call the printer/], hides: [/which one/], sends: { title: 'Call the printer', due: `${day(1)}T09:00:00` } },
    { say: 'book lunch with Priya on Friday at half past twelve', tool: 'create_event', model: `create_event\ntitle: Lunch with Priya\nstart: ${FRIDAY}T12:30:00\nduration: PT1H`, shows: [/Lunch with Priya/, /12:30/, /\(Friday\)/], sends: { title: 'Lunch with Priya', start: `${FRIDAY}T12:30:00`, duration: 'PT1H' } },
    { say: 'move the dentist to Friday at three', after: 4, tool: 'update_event', model: `update_event\nstart: ${FRIDAY}T15:00:00`, shows: [/which one: Dentist/], sends: { id: events[2].id, calendarId: 'WyJjYWwxIl0', start: `${FRIDAY}T15:00:00` }, about: 'the calendar and the account are needed too' },
    { say: 'what is the price in the offer?', tool: 'list_tasks', model: 'list_tasks', shows: [/4,200 a month/], hides: [/docs\.example/] },
    { say: 'what do I have to bring for the passport?', tool: 'list_tasks', model: 'list_tasks', shows: [/two photos and 38 in cash/], hides: [/https/], about: 'at the end of 9,000 characters' },
    { say: 'what is on my Todoist list?', tool: 'list_integration_tasks', model: 'list_integration_tasks\nintegrationId: todoist', shows: [/Buy milk/] },
    { say: 'how long does it take from the office to Station Road 4?', tool: 'compute_commute_time', model: 'compute_commute_time\norigin: office\ndestination: Station Road 4', shows: [/25 mins/] },
    { say: '我明天有什么安排？', tool: 'list_events', model: `list_events\nstart: ${day(1)}T00:00:00\nend: ${day(1)}T23:59:59`, shows: [/Dentist/] },
    { say: 'reply to Mia that I am late', tool: ['update_event', 'update_task', 'create_task', 'create_event'], model: 'No tool can send a reply.', shows: [/could not work out|no way to do that|wants to know which/], sends: null },
  ],
};
