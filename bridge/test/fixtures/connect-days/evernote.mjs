// Evernote. Names of the tools: dev.evernote.com/mcp/tools (22 December 2026). Their fields and answers are not documented.
import { day, moment, FRIDAY, next, json, failed, f, looks, changes } from './days.mjs';

const ms = (n, h) => Date.parse(moment(n, h)), PICTURE = 'iVBORw0KGgoAAAANSUhEUgAA'.repeat(60);
const note = (n, title, snippet, more = {}) => ({ note_id: `b7c2f0e4-5d1a-4c0e-9a55-0000000000${n}`, title, snippet, notebook: { notebook_id: `nb-${n % 3}`, name: 'Home' }, tags: [], created: ms(-60, 9), updated: ms(-n, 18), author: 'Sam Reed', source_url: null, content_hash: 'c0ffee00', thumbnail_url: `https://www.evernote.com/shard/s1/thm/${n}`, ...more });
const notes = [
  note(21, 'Boiler', 'Serviced by Falk Heating in October. Pressure has to stay between', { tags: [{ tag_id: 't4', name: 'house' }] }),
  note(22, 'Cottage', 'Wifi: seagull-1948. Key box code 4471. Bins go out on Tuesday.', { updated: ms(-2, 20) }),
  note(23, 'Talk with the landlord', 'Rent stays at 1,150 until June. He pays for the window, we paint the hall ourselves.', { updated: ms(-1, 19) }),
  note(24, 'Shopping', 'Oats, lemons, coffee'),
  note(25, 'Insurance 2019', 'Old policy, ended.'),
  note(26, '妈妈的菜谱', '红烧肉：五花肉一斤，小火炖一个半小时。'),
];
const task = (id, label, due, more = {}) => ({ task_id: `tsk_${id}`, label, status: 'open', due_date: due === null ? null : ms(due, 17), due_date_ui_option: 'date_only', flagged: false, in_note: { note_id: notes[3].note_id, title: 'To do' }, assignee: null, reminders: [], sort_weight: 'B', ...more });
const tasks = [task('a1', 'Pay the piano teacher', 0), task('a2', 'Renew the passport', 5), task('a3', 'Water the plants at Mum\'s', 0, { status: 'completed' }), task('a4', 'Descale the kettle', null)];
// a note as Evernote keeps it: HTML of its own kind, with a picture in the middle
const row = (i) => `<div style="--en-codeblock:false; font-size:14px"><span style="color:rgb(51,51,51)">Visit ${i + 1}: filter cleaned, pump listened to, flame looked at, radiators on the ${['ground', 'first', 'second'][i % 3]} floor bled; nothing to complain of, form signed and filed.</span></div>`;
const BOILER = `<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE en-note SYSTEM "http://xml.evernote.com/pub/enml2.dtd"><en-note>${Array.from({ length: 24 }, (_, i) => row(i)).join('')}<en-media type="image/png" hash="9a0b" src="data:image/png;base64,${PICTURE}"/><div>Pressure has to stay between 1.2 and 1.8 bar.&nbsp;Below that: open the blue valve <b>slowly</b>.</div>${Array.from({ length: 24 }, (_, i) => row(i + 24)).join('')}</en-note>`;

const NOTE = f.s('ID of the note'), TASK = f.s('ID of the task'), most = f.i('Most results');
export default {
  id: 'evernote', name: 'Evernote',
  assumed: 'everything but the names of the tools and what each is for: all fields, all answers, readOnlyHint',
  tools: [
    looks('search_notes', 'Search notes with the Evernote search grammar (notebook:, tag:, created:, updated:).', { query: f.s('Words or Evernote search grammar'), notebook: f.s('Name of a notebook'), tag: f.s('Name of a tag'), updated_after: f.s('YYYY-MM-DD'), max_results: most }),
    looks('semantic_search', 'Find passages in notes by their meaning, for questions in natural language.', { query: f.s('The question'), max_results: most }, ['query']),
    looks('get_note', 'Get a note with its content, tags and attachments.', { note_id: NOTE }, ['note_id']),
    looks('search_tasks', 'Search your tasks across all notes.', { query: f.s('Words in the task'), status: f.s('Missing: all', { enum: ['open', 'completed'] }), due_before: f.s('YYYY-MM-DD'), max_results: most }),
    looks('search_assigned_tasks', 'Search tasks assigned to people in a business account.', { query: f.s('Words in the task'), assignee: f.s('Email address') }), looks('get_task', 'Get one task.', { task_id: TASK }, ['task_id']),
    looks('search_notebooks', 'Search notebooks by name.', { query: f.s('Name of the notebook') }), looks('search_tags', 'Search tags by name.', { query: f.s('Name of the tag') }), looks('search_spaces', 'Search spaces by name.', { query: f.s('Name of the space') }), looks('get_space', 'Get a space.', { space_id: f.s('ID of the space') }, ['space_id']), looks('get_attachment', 'Get an attachment of a note.', { note_id: NOTE, attachment_id: f.s('ID of the attachment') }, ['note_id', 'attachment_id']),
    changes('create_note', 'Create a note, optionally in a notebook and with tags.', { title: f.s('Title'), content: f.s('Content in Markdown'), notebook: f.s('Name of the notebook'), tags: f.l('Names of tags') }, ['title']),
    changes('edit_note', 'Edit the title or the content of a note.', { note_id: NOTE, title: f.s('New title'), append: f.s('Text to add at the end'), replace_text: f.s('Text to replace'), with_text: f.s('What it is replaced with') }, ['note_id']),
    changes('delete_note', 'Move a note to the trash.', { note_id: NOTE }, ['note_id'], true), changes('restore_note', 'Restore a note from the trash.', { note_id: NOTE }, ['note_id']), changes('move_notes', 'Move notes to another notebook.', { note_ids: f.l('IDs of the notes'), notebook: f.s('Name of the notebook they go to') }, ['note_ids', 'notebook']),
    changes('update_note_tags', 'Add or remove tags of a note.', { note_id: NOTE, add: f.l('Tags to add'), remove: f.l('Tags to remove') }, ['note_id']),
    changes('create_task', 'Create a task inside a note.', { label: f.s('What to do'), due_date: f.s('YYYY-MM-DD'), note_id: f.s('ID of the note. Missing: the default task note'), flagged: f.b('With a flag') }, ['label']),
    changes('update_task', 'Update a task: its label, due date or status.', { task_id: TASK, label: f.s('What to do'), due_date: f.s('YYYY-MM-DD'), status: f.s('State', { enum: ['open', 'completed'] }), flagged: f.b('With a flag') }, ['task_id']), changes('delete_task', 'Delete a task.', { task_id: TASK }, ['task_id'], true),
    changes('create_notebook', 'Create a notebook.', { name: f.s('Name') }, ['name']), changes('rename_notebook', 'Rename a notebook.', { notebook_id: f.s('ID of the notebook'), name: f.s('New name') }, ['notebook_id', 'name']), changes('move_notebook', 'Move a notebook to a space.', { notebook_id: f.s('ID of the notebook'), space_id: f.s('ID of the space') }, ['notebook_id']), changes('create_space', 'Create a space.', { name: f.s('Name') }, ['name']),
    changes('create_tag', 'Create a tag.', { name: f.s('Name') }, ['name']), changes('edit_tag', 'Rename a tag.', { tag_id: f.s('ID of the tag'), name: f.s('New name') }, ['tag_id', 'name']), changes('start_attachment_upload', 'Begin to upload an attachment.', { note_id: NOTE, file_name: f.s('Name of the file') }, ['note_id', 'file_name']), changes('finalize_attachment', 'Finish an upload.', { upload_id: f.s('ID of the upload') }, ['upload_id']),
  ],
  answer(tool, a) {
    const words = String(a.query ?? '').toLowerCase().split(/\s+/).filter((w) => w && !/^(?:updated|created):/.test(w));
    if (tool === 'search_notes') {
      const since = a.updated_after ? Date.parse(a.updated_after) : /updated:day-7/.test(a.query ?? '') ? ms(-7, 0) : 0, hits = notes.filter((x) => x.updated >= since && words.every((w) => `${x.title} ${x.snippet}`.toLowerCase().includes(w)));
      return json({ total: hits.length, start_index: 0, notes: hits });
    }
    if (tool === 'semantic_search') return json({ passages: notes.filter((x) => words.some((w) => w.length > 3 && `${x.title} ${x.snippet}`.toLowerCase().includes(w))).map((x, i) => ({ note_id: x.note_id, note_title: x.title, text: x.snippet, score: 0.83 - i / 10, chunk: i })) });
    if (tool === 'get_note') { const x = notes.find((y) => y.note_id === a.note_id); return x ? json({ ...x, content: x.title === 'Boiler' ? BOILER : `<en-note><div>${x.snippet}</div></en-note>`, attachments: [] }) : failed('ENOTFOUND: no note with this ID'); }
    if (tool === 'get_task') { const x = tasks.find((y) => y.task_id === a.task_id); return x ? json(x) : failed('ENOTFOUND: no task with this ID'); }
    if (tool === 'search_tasks') return json({ total: tasks.length, tasks: tasks.filter((x) => (!a.status || x.status === a.status) && words.every((w) => x.label.toLowerCase().includes(w))) });
    return json({ ok: true, updated_at: ms(0, 9) });
  },
  asks: [
    { say: 'which tasks do I have today?', tool: 'search_tasks', model: 'search_tasks', list: true, shows: [/1\. Pay the piano teacher \(due Today/], hides: [/passport/, /Water the plants/, /tsk_/], about: 'what is completed is not shown' },
    { say: 'show my open tasks', tool: 'search_tasks', model: 'search_tasks\nstatus: open', list: true, shows: [/1\. Pay the piano teacher/, /2\. Renew the passport/, /3\. Descale the kettle/], hides: [/Water the plants/, /date_only/] },
    { say: 'mark the second one as done', after: 1, whole: true, tool: 'update_task', model: 'update_task\nstatus: completed', shows: [/which one: Renew the passport/, /status: completed/], sends: { task_id: 'tsk_a2', status: 'completed' } },
    { say: 'tell me more about the first one', after: 1, whole: true, tool: 'get_task', model: null, shows: [/Pay the piano teacher/, /today, /], hides: [/tsk_/] },
    { say: 'move "Renew the passport" to Friday', tool: 'update_task', model: `update_task\ndue_date: ${FRIDAY}`, shows: [/which one: Renew the passport/, /\(Friday\)/], sends: { task_id: 'tsk_a2', due_date: FRIDAY } },
    { say: 'find my note about the boiler', tool: ['search_notes', 'semantic_search'], model: 'search_notes\nquery: boiler', shows: [/Falk Heating/], hides: [/https/, /c0ffee/] },
    { say: 'what does it say about the pressure?', after: 5, whole: true, tool: 'get_note', model: null, shows: [/between 1\.2 and 1\.8 bar/, /blue valve slowly/], hides: [/<div/, /iVBOR/, /font-size/] },
    { say: 'what is the wifi password at the cottage?', tool: ['search_notes', 'semantic_search'], model: 'search_notes\nquery: wifi cottage', shows: [/seagull-1948/] },
    { say: 'what did I agree with the landlord?', tool: ['search_notes', 'semantic_search'], model: 'semantic_search\nquery: agreement with the landlord', shows: [/1,150 until June/, /Talk with the landlord/] },
    { say: 'which notes did I change this week?', tool: 'search_notes', model: `search_notes\nupdated_after: ${day(-7)}`, shows: [/Cottage/, /Talk with the landlord/], hides: [/Boiler/] },
    { say: '在Evernote里找妈妈的菜谱', whole: true, tool: ['search_notes', 'semantic_search'], model: 'search_notes\nquery: 菜谱', shows: [/一个半小时/] },
    { say: 'write a note: the plumber comes on Tuesday at nine', tool: 'create_note', model: 'create_note\ntitle: Plumber\ncontent: The plumber comes on Tuesday at nine', shows: [/title: Plumber/, /Tuesday at nine/], hides: [/which one/], sends: { title: 'Plumber', content: 'The plumber comes on Tuesday at nine' } },
    { say: 'remind me to call the dentist on Tuesday', tool: 'create_task', model: `create_task\nlabel: Call the dentist\ndue_date: ${next(2)}`, shows: [/Call the dentist/, /\(Tuesday\)/], sends: { label: 'Call the dentist', due_date: next(2) } },
    { say: 'add olive oil to the shopping note', tool: 'edit_note', model: 'edit_note\nnote_id: shopping\nappend: Olive oil', shows: [/which one: Shopping/, /append: Olive oil/], sends: { note_id: notes[3].note_id, append: 'Olive oil' }, about: 'the words of the wearer are no ID' },
    { say: 'move the boiler note to the House notebook', tool: 'move_notes', model: 'move_notes\nnotebook: House', shows: [/which one: Boiler/, /notebook: House/], sends: { note_ids: [notes[0].note_id], notebook: 'House' } },
    { say: 'delete the note "Insurance 2019"', tool: 'delete_note', model: 'delete_note', shows: [/which one: Insurance 2019/], sends: { note_id: notes[4].note_id } },
    { say: 'finish the tax return', tool: 'update_task', model: 'update_task\nstatus: completed', shows: [/nothing called "tax return"/], sends: null },
    { say: 'turn the cottage note into a PDF', tool: ['edit_note', 'create_note', 'move_notes'], model: 'There is no tool for that.', shows: [/could not work out|no way to do that|wants to know which/], sends: null, about: 'something it can not do' },
  ],
};
