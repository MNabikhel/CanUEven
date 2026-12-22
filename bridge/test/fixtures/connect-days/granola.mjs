// Granola. Names of the tools: docs.granola.ai/help-center/sharing/integrations/mcp.md (22 December 2026).
import { day, text, failed, f, looks, changes } from './days.mjs';

const U = (n) => `5b1f0c${n}e-77aa-4d21-9c3e-0a1b2c3d4e5${n}`;
// About 12,000 characters of notes, with what was agreed near the end.
const long = `### Background\n${Array.from({ length: 60 }, (_, i) => `- Point ${i + 1}: the group went through the open questions of the fair, the booth, the travel and who brings what, without a decision. [Notes](https://notes.granola.ai/d/${i})`).join('\n')}\n\n### Decisions\n- **Price:** 4,200 a month, training included\n- Contract starts on 1 February\n\n### Next steps\n- Sam sends the contract by Thursday\n- Priya asks her lawyer`;
const all = [
  { id: U(1), title: 'Harbour Foods: offer', on: 0, at: '09:00', who: 'Sam Reed (note creator) from Acme <sam@example.com>, Priya Nair from Harbour Foods <priya@harbour.example>', short: 'Agreed on 4,200 a month with training. Sam sends the contract by Thursday.', notes: long },
  { id: U(2), title: 'Budget review', on: -1, at: '14:00', who: 'Sam Reed (note creator) from Acme <sam@example.com>, Leo Brandt from Acme <leo@example.com>', short: 'Travel is cut by 10 percent. Leo checks the printer costs.', notes: '### Decisions\n- Travel is cut by 10 percent\n\n### Next steps\n- Leo checks the printer costs' },
  { id: U(3), title: 'Team standup', on: -1, at: '09:15', who: 'Sam Reed (note creator) from Acme <sam@example.com>, Mia Lopez from Acme <mia@example.com>', short: 'Badges are late. Sam calls the printer.', notes: '### Next steps\n- Sam calls the printer about the badges' },
  { id: U(4), title: '预算会议', on: -3, at: '10:00', who: '林小雨 <xiaoyu@example.com>', short: '预算定为三万元，下周确认。', notes: '预算定为三万元' },
];
const xml = (m, inner) => `<meeting id="${m.id}" title="${m.title}" date="${day(m.on)} ${m.at}">\n<known_participants>\n${m.who}\n</known_participants>\n${inner}\n</meeting>`;
const has = (words, ...where) => !words || String(words).toLowerCase().split(/\s+/).every((w) => where.join(' ').toLowerCase().includes(w));
const M = { meeting_id: f.s('Meeting ID') };

export default {
  id: 'granola', name: 'Granola',
  assumed: 'all fields, the words of the descriptions, and the form of every answer: text with tags, whose attributes hold the title and the day of a meeting',
  tools: [
    looks('search_meetings', 'Search meetings by topic, keyword, date, attendee, company or folder.', { query: f.s('Topic or keywords'), start_date: f.s('From, YYYY-MM-DD'), end_date: f.s('Until, YYYY-MM-DD'), attendee: f.s('Name or email of somebody who was there'), company: f.s('Company'), folder_id: f.s('Folder ID'), limit: f.i('Results') }),
    looks('search_transcripts', 'Search what was said in meetings, word for word.', { query: f.s('Words that were said'), start_date: f.s('From, YYYY-MM-DD'), end_date: f.s('Until, YYYY-MM-DD') }, ['query']),
    looks('get_meetings', 'Get details and notes of meetings by ID.', { meeting_ids: f.l('Meeting IDs, 10 at most') }, ['meeting_ids']),
    looks('get_meeting_transcript', 'Get the full transcript of a meeting.', M, ['meeting_id']), looks('get_meeting_attachment', 'Get an attachment of a meeting.', { ...M, attachment_id: f.s('Attachment ID') }, ['meeting_id', 'attachment_id']),
    looks('list_meeting_folders', 'List the folders of meeting notes.', {}), looks('list_templates', 'List the templates for notes.', {}), looks('get_agent_brief', 'Get the brief your workspace wrote for agents.', {}), looks('get_account_info', 'Get the account and the plan.', {}),
    changes('create_folder', 'Create a folder.', { name: f.s('Name') }, ['name']), changes('update_folder', 'Rename or describe a folder.', { folder_id: f.s('Folder ID'), name: f.s('Name') }, ['folder_id']),
    changes('add_note_to_folder', 'Put a meeting note into a folder.', { ...M, folder_id: f.s('Folder ID') }, ['meeting_id', 'folder_id']), changes('remove_note_from_folder', 'Take a meeting note out of a folder.', { ...M, folder_id: f.s('Folder ID') }, ['meeting_id', 'folder_id']),
    changes('update_meeting_title', 'Change the title of a meeting.', { ...M, title: f.s('New title') }, ['meeting_id', 'title']), changes('update_private_notes', 'Write into the private notes of a meeting.', { ...M, text: f.s('Text') }, ['meeting_id', 'text']), changes('update_summary', 'Change the summary of a meeting.', { ...M, summary: f.s('Summary, Markdown') }, ['meeting_id', 'summary']),
    changes('generate_summary', 'Write the summary of a meeting again, with a template.', { ...M, template_id: f.s('Template ID') }, ['meeting_id']), changes('create_meeting_note_from_transcript', 'Create a meeting note from a transcript.', { title: f.s('Title'), transcript: f.s('Transcript') }, ['transcript']),
    changes('share_meeting', 'Prepare sharing a meeting with people.', { ...M, emails: f.l('Email addresses') }, ['meeting_id', 'emails']), changes('confirm_share_meeting', 'Confirm a prepared sharing.', { share_id: f.s('ID of the prepared sharing') }, ['share_id']),
    changes('give_feedback', 'Send feedback to Granola.', { feedback: f.s('Feedback') }, ['feedback']), changes('switch_workspace', 'Switch to another workspace.', { workspace_id: f.s('Workspace ID') }, ['workspace_id']), changes('sign_out', 'Sign out.', {}),
  ],
  answer(tool, a) {
    if (tool === 'search_meetings') {
      const found = all.filter((m) => has(a.query, m.title, m.short) && has(a.attendee, m.who) && has(a.company, m.who, m.title) && (!a.start_date || day(m.on) >= a.start_date) && (!a.end_date || day(m.on) <= a.end_date)).slice(0, a.limit ?? 10);
      return text(found.length ? `<meetings_data count="${found.length}">\n${found.map((m) => xml(m, `<excerpt>\n${m.short}\n</excerpt>`)).join('\n\n')}\n</meetings_data>` : 'No meetings found.');
    }
    if (tool === 'get_meetings') { const found = all.filter((m) => a.meeting_ids.includes(m.id)); return found.length ? text(`<meetings_data count="${found.length}">\n${found.map((m) => xml(m, `<summary>\n${m.notes}\n</summary>`)).join('\n\n')}\n</meetings_data>`) : failed('No meeting with that ID.'); }
    if (tool === 'search_transcripts') return text(`<transcript_matches count="1">\n<match meeting_id="${U(1)}" meeting_title="Harbour Foods: offer" date="${day(0)} 09:00">\nThem: The price is fine for us if the training is in it.\nMe: Then we say 4,200.\n</match>\n</transcript_matches>`);
    if (tool === 'list_meeting_folders') return text(`<folders count="2">\n<folder id="fo_81" title="Sales" note_count="12"></folder>\n<folder id="fo_82" title="Spring fair" note_count="4"></folder>\n</folders>`);
    return text('Done.');
  },
  asks: [
    { say: 'what was agreed with Harbour Foods?', tool: 'search_meetings', model: 'search_meetings\nquery: Harbour Foods', shows: [/4,200 a month/, /contract by Thursday/, /Harbour Foods: offer/], hides: [/5b1f0c1e/, /<excerpt>/] },
    { say: 'tell me more about it', after: 0, whole: true, tool: 'get_meetings', model: null, shows: [/4,200 a month/, /1 February/, /Priya asks her lawyer/], hides: [/notes\.granola/, /\*\*/] },
    { say: 'show my latest meetings', tool: 'search_meetings', model: 'search_meetings\nlimit: 5', list: true, shows: [/^1\. Harbour Foods: offer/m, /^2\. Budget review/m, /^3\. Team standup/m], hides: [/5b1f0c/] },
    { say: 'open the second one', after: 2, whole: true, tool: 'get_meetings', model: null, shows: [/Travel is cut by 10 percent/] },
    { say: 'what were my meetings today?', tool: 'search_meetings', model: `search_meetings\nstart_date: ${day(0)}\nend_date: ${day(0)}`, list: true, shows: [/Harbour Foods: offer/, /09:00/], hides: [/Budget review/] },
    { say: 'what did we discuss this week?', tool: ['search_meetings', 'search_transcripts'], model: `search_meetings\nstart_date: ${day(-1)}\nend_date: ${day(0)}`, shows: [/Harbour Foods: offer/, /Budget review/, /Team standup/, /yesterday/] },
    { say: 'what did Priya say about the price?', tool: ['search_transcripts', 'search_meetings'], model: 'search_transcripts\nquery: price', shows: [/if the training is in it/, /Then we say 4,200/, /Harbour Foods: offer/] },
    { say: 'who was in the budget review?', tool: 'search_meetings', model: 'search_meetings\nquery: budget review', shows: [/Leo Brandt/] },
    { say: 'what do I have to do after the standup?', tool: 'search_meetings', model: 'search_meetings\nquery: standup', shows: [/Sam calls the printer/] },
    { say: 'which folders do I have?', tool: 'list_meeting_folders', model: 'list_meeting_folders', shows: [/Spring fair/, /Sales/], hides: [/fo_82/] },
    { say: '在 Granola 里找关于预算的会议', whole: true, tool: 'search_meetings', model: 'search_meetings\nquery: 预算', shows: [/预算会议/, /三万元/] },
    { say: 'rename the budget review to Budget 2027', tool: 'update_meeting_title', model: 'update_meeting_title\ntitle: Budget 2027', shows: [/which one: Budget review/, /title: Budget 2027/], sends: { meeting_id: U(2), title: 'Budget 2027' } },
    { say: 'rename it to Harbour kickoff', after: 0, whole: true, tool: 'update_meeting_title', model: 'update_meeting_title\ntitle: Harbour kickoff', shows: [/which one: Harbour Foods: offer/], sends: { meeting_id: U(1), title: 'Harbour kickoff' } },
    { say: 'add to the notes of the budget review: ask Leo about the printer', tool: 'update_private_notes', model: 'update_private_notes\ntext: Ask Leo about the printer', shows: [/which one: Budget review/], sends: { meeting_id: U(2), text: 'Ask Leo about the printer' } },
    { say: 'create a folder called Suppliers', tool: 'create_folder', model: 'create_folder\nname: Suppliers', shows: [/name: Suppliers/], hides: [/which one/], sends: { name: 'Suppliers' } },
    { say: 'share the budget review with Mia', tool: 'share_meeting', model: 'share_meeting\nemails: Mia', shows: [/which one: Budget review/, /emails: Mia/], sends: { meeting_id: U(2) } },
    { say: 'delete the budget review', tool: ['remove_note_from_folder', 'update_meeting_title', 'update_private_notes', 'update_summary'], model: 'I cannot', shows: [/could not work out|no way to do that|wants to know which/], sends: null },
    { say: 'find the meeting about the roof', tool: 'search_meetings', model: 'search_meetings\nquery: roof', shows: [/No meetings found|found nothing/i], hides: [/Budget/] },
  ],
};
