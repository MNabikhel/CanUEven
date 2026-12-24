// Capacities. Tools and their fields: docs.capacities.io/developer/model-context-protocol (22 December 2026).
import { day, moment, both, failed, f, looks, changes } from './days.mjs';

const thing = (n, type, title, content, more = {}) => ({ id: `0f8e1c2a-77b0-4d3e-8c11-4400000000${n}`, title, type, url: `https://app.capacities.io/space-1/${n}`, snippet: content.slice(0, 140), content, ...more });
const all = [
  thing(31, 'RootPage', 'Packing list', 'Rain jackets, torch, the blue cool box.'),
  thing(32, 'RootPage', 'Packing list for the office move', 'Labels, tape, twenty boxes.'),
  thing(33, 'RootTask', 'Book the ferry', 'For four people and one car.', { properties: { status: 'not-started', priority: null, date: { start: `${day(2)}` } } }),
  thing(34, 'RootTask', 'Call the vet', 'About the second vaccination.', { properties: { status: 'next-up' } }),
  thing(35, 'RootPerson', 'Anna Berg', 'Harbour office. Prefers calls before noon, +49 30 5550 114.'),
  thing(36, 'Meeting', 'Kick-off with the harbour office', `Present: Anna Berg, Sam Reed.\n${'We went through the plans of the pier, the depth of the water, who may moor there and in which months, and looked at the pictures of last winter. '.repeat(24)}\n**Agreed:** the pier opens on 2 May, and Anna sends the permit by the end of January.\n${'After that we spoke about the café, the toilets and the new signs, without deciding anything yet. '.repeat(20)}`),
  thing(37, 'RootPage', 'Old ferry times', 'Summer of last year.'),
];
const daily = { [day(0)]: 'Slept badly. Idea: a bench at the pier with the names of the helpers.', [day(-1)]: 'Lunch with Jonas, he starts at the shipyard in February.' };
const byDay = (d) => ({ id: `d-${d}`, title: d, type: 'RootDailyNote', url: 'https://app.capacities.io/space-1/d', properties: {}, tags: [], collections: [], content: daily[d] ?? '', revision: 4 });
const about = ({ id, title, type, url, snippet }) => ({ id, title, type, url, snippet });
const SIZE = f.n('1 to 100, default 50', { minimum: 1, maximum: 100 }), CURSOR = f.s('From the last answer'), KEY = f.s('Prevents that the same is done twice');
const error = (t) => ({ ...failed(t) });
export default {
  id: 'capacities', name: 'Capacities',
  assumed: 'the words of the descriptions; the names around a result (results, objects, created, failures, reason, content); which properties a task has; the form of an error',
  tools: [
    looks('capacities-search', 'Search the space for objects by title and content.', { query: f.s('Text to search for, 512 characters at most'), objectType: f.s('Only this type, such as RootPage or RootTask') }, ['query']),
    looks('capacities-fetch', 'Read one object with its properties and content. Also reads a daily note by its day.', { id: f.s('ID or URL of the object, "today", or a day as YYYY-MM-DD'), content: f.s('Form of the content', { enum: ['blocks', 'markdown', 'json', 'none'] }), pageSize: f.n('1 to 500, default 200', { minimum: 1, maximum: 500 }), cursor: CURSOR, fromPage: f.n('For files: first page') }, ['id']),
    looks('capacities-list-objects', 'List objects of one type, collection or tag, or by when they were created or updated.', { filter: f.o({ objectType: f.s('Type of object, such as RootTask'), collection: f.s('ID of a collection'), tag: f.s('ID of a tag'), time: f.o({ createdAt: f.s('Day or range'), lastUpdated: f.s('Day or range') }, [], 'By time') }, [], 'Exactly one of these'), pageSize: SIZE, cursor: CURSOR }, ['filter']),
    looks('capacities-list-links', 'List what links to an object, or what it links to.', { objectId: f.s('ID of the object'), direction: f.s('Which way', { enum: ['backlinks', 'outgoing'] }), pageSize: SIZE, cursor: CURSOR }, ['objectId', 'direction']),
    looks('capacities-list-tags', 'List the tags of the space.', { query: f.s('Part of the name') }), looks('capacities-list-object-types', 'List the object types of the space.'), looks('capacities-get-object-type', 'Properties and templates of one object type.', { objectType: f.s('The type') }, ['objectType']),
    changes('capacities-create-objects', 'Create up to 20 objects of one type.', { objectType: f.s('Type of object, such as RootPage or RootTask'), objects: f.l('The objects', f.o({ title: f.s('Title'), properties: f.o({}, [], 'Properties'), content: f.s('Markdown'), templateId: f.s('ID of a template') })), idempotencyKey: KEY }, ['objectType', 'objects']),
    changes('capacities-update-object', 'Change the properties or the content of an object.', { objectId: f.s('ID of the object'), command: f.s('What to do', { enum: ['update_properties', 'update_content', 'insert_content', 'update_blocks', 'delete_blocks', 'apply_template'] }), properties: f.o({}, [], 'For update_properties, as JSON'), content: f.s('Markdown, for insert_content and update_content'), ifRevision: f.n('Only if it is still at this revision'), idempotencyKey: KEY }, ['objectId', 'command']),
    changes('capacities-save-to-daily-note', 'Add text to a daily note.', { content: f.s('Markdown'), date: f.s('YYYY-MM-DD, default today'), idempotencyKey: KEY }, ['content']),
    changes('capacities-upload-file', 'Save a file from a public address in the space.', { url: f.s('Public address of the file'), title: f.s('Title'), embedIn: f.o({ objectId: f.s('ID of the object'), position: f.s('Where') }, [], 'Put it into an object'), idempotencyKey: KEY }, ['url']),
    changes('capacities-delete-object', 'Move an object to the trash, for 30 days.', { objectId: f.s('ID of the object') }, ['objectId'], true),
  ],
  answer(tool, a) {
    if (tool === 'capacities-search') { const words = a.query.toLowerCase().split(/\s+/); return both({ results: all.filter((x) => (!a.objectType || x.type === a.objectType) && words.every((w) => `${x.title} ${x.content}`.toLowerCase().includes(w))).map(about) }); }
    if (tool === 'capacities-fetch') {
      const d = a.id === 'today' ? day(0) : a.id; if (/^\d{4}-/.test(d)) return both(byDay(d));
      const x = all.find((y) => y.id === d); if (!x) return error('object_not_found: There is no object with this ID.');
      return both({ id: x.id, title: x.title, type: x.type, url: x.url, properties: x.properties ?? {}, tags: [{ id: 'tg1', title: 'pier' }], collections: [], content: x.content, revision: 12, cursor: null });
    }
    if (tool === 'capacities-list-objects') return both({ objects: all.filter((x) => x.type === (a.filter.objectType === 'Task' ? 'RootTask' : a.filter.objectType)).map(({ id, type, title }) => ({ id, type, title })), cursor: null });
    if (tool === 'capacities-create-objects') return both(/^Root/.test(a.objectType) ? { created: a.objects.map((o) => ({ id: 'new-1', title: o.title, url: 'https://app.capacities.io/space-1/new-1' })), failures: [] } : { created: [], failures: [{ index: 0, title: a.objects[0].title, reason: `There is no object type "${a.objectType}" in this space.` }] });
    if (tool === 'capacities-save-to-daily-note') return both({ id: `d-${a.date ?? day(0)}`, url: 'https://app.capacities.io/space-1/d', date: a.date ?? day(0) });
    if (tool === 'capacities-update-object') return both({ revision: 13, changes: [{ kind: a.command, count: 1 }] });
    return both({ id: a.objectId ?? '', updatedAt: moment(0, 9) });
  },
  asks: [
    { say: 'what is in my daily note today?', tool: 'capacities-fetch', model: 'capacities-fetch\nid: today', shows: [/a bench at the pier/], hides: [/https/] },
    { say: 'what did I write in my daily note yesterday?', tool: 'capacities-fetch', model: `capacities-fetch\nid: ${day(-1)}`, shows: [/Lunch with Jonas/], about: 'a day is not a number the model made up' },
    { say: 'show my tasks', tool: ['capacities-list-objects', 'capacities-search'], model: 'capacities-list-objects\nfilter.objectType: RootTask', list: true, shows: [/1\. Book the ferry/, /2\. Call the vet/], hides: [/RootTask/, /0f8e/] },
    { say: 'mark the first one as done', after: 2, whole: true, tool: 'capacities-update-object', model: 'capacities-update-object\ncommand: update_properties\nproperties: {"status": "done"}', shows: [/which one: Book the ferry/, /status: done/], sends: { objectId: all[2].id, command: 'update_properties', properties: { status: 'done' } } },
    { say: 'show me the second one', after: 2, whole: true, tool: 'capacities-fetch', model: null, shows: [/Call the vet/, /second vaccination/], hides: [/ferry/] },
    { say: 'find the kick-off with the harbour office', tool: 'capacities-search', model: 'capacities-search\nquery: kick-off harbour office', shows: [/Kick-off with the harbour office/, /Anna Berg/] },
    { say: 'what does it say was agreed?', after: 5, whole: true, tool: 'capacities-fetch', model: null, shows: [/opens on 2 May/, /permit by the end of January/], about: 'one line in 5,500 characters' },
    { say: 'when can I call Anna Berg?', tool: 'capacities-search', model: 'capacities-search\nquery: Anna Berg\nobjectType: RootPerson', shows: [/before noon/, /5550 114/] },
    { say: 'find my notes about the lighthouse', tool: 'capacities-search', model: 'capacities-search\nquery: lighthouse', list: true, shows: [/found nothing for "lighthouse"/], about: 'no such thing' },
    { say: 'add to my daily note: the bench could be blue', tool: 'capacities-save-to-daily-note', model: 'capacities-save-to-daily-note\ncontent: The bench could be blue', shows: [/content: The bench could be blue/], hides: [/which one/], sends: { content: 'The bench could be blue' } },
    { say: 'add a task: order the paint', tool: 'capacities-create-objects', model: 'capacities-create-objects\nobjectType: RootTask\nobjects.title: Order the paint', shows: [/title: Order the paint/], sends: { objectType: 'RootTask', objects: [{ title: 'Order the paint' }] } },
    { say: 'add a book: The Salt Path', tool: 'capacities-create-objects', model: 'capacities-create-objects\nobjectType: Book\nobjects.title: The Salt Path', shows: [/The Salt Path/], sends: { objectType: 'Book' }, done: /no object type "Book"/, about: 'it was not done, and the reason is said' },
    { say: 'add sunscreen to the packing list', tool: 'capacities-update-object', model: 'capacities-update-object\nobjectId: packing list\ncommand: insert_content\ncontent: Sunscreen', shows: [/which one: Packing list$/m, /content: Sunscreen/], sends: { objectId: all[0].id, command: 'insert_content', content: 'Sunscreen' }, about: 'the words of the wearer are no ID' },
    { say: 'delete the note about packing', tool: 'capacities-delete-object', model: 'capacities-delete-object', shows: [/More than one fits/, /1\. Packing list\n/, /2\. Packing list for the office move/], sends: null, about: 'two fit' },
    { say: 'the second one', after: 13, whole: true, tool: 'capacities-delete-object', model: 'capacities-delete-object', shows: [/which one: Packing list for the office move/], sends: { objectId: all[1].id } },
    { say: 'rename the old ferry times to Ferry times last summer', tool: 'capacities-update-object', model: 'capacities-update-object\ncommand: update_properties\nproperties: {"title": "Ferry times last summer"}', shows: [/which one: Old ferry times/], sends: { objectId: all[6].id, properties: { title: 'Ferry times last summer' } } },
    { say: '在Capacities里找港口的会议', whole: true, tool: 'capacities-search', model: 'capacities-search\nquery: 港口', list: true, shows: [/found nothing for "港口"/], about: 'the notes are in English' },
    { say: 'finish the garden fence', tool: 'capacities-update-object', model: 'capacities-update-object\ncommand: update_properties\nproperties: {"status": "done"}', shows: [/nothing called "garden fence"/], sends: null },
  ],
};
