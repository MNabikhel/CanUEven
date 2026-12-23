// Linear. Names of the tools: linear.app/docs/mcp and its changelog (22 December 2026).
import { day, moment, FRIDAY, json, f, looks, changes } from './days.mjs';

const issue = (n, title, more = {}) => ({ id: `9f1c-${n}`, identifier: `ENG-${n}`, title, description: '', priority: { value: 3, name: 'Medium' }, url: `https://linear.app/acme/issue/ENG-${n}`, createdAt: moment(-9, 9), updatedAt: moment(-1, 9), status: 'In Progress', assignee: 'Sam Reed', assigneeId: 'u-77a1', team: 'Engineering', teamId: 't-1', labels: [], ...more });
const all = [
  issue(41, 'Send the offer to Harbour Foods', { dueDate: day(0), description: '**Price** agreed with Priya: 4,200 a month. See [the sheet](https://docs.example.com/x).' }),
  issue(42, 'Fix the login page on phones', { dueDate: day(3), status: 'Todo', assignee: 'Mia Lopez' }),
  issue(43, 'Order badges for the fair', { status: 'Done' }),
  issue(44, 'Prepare the demo', { dueDate: day(-1), status: 'In Progress' }),
];
export default {
  id: 'linear', name: 'Linear',
  assumed: 'all fields of list_issues except completedAt; assignee "me"; id, dueDate, state of save_issue; the form of every answer',
  tools: [
    looks('list_issues', 'List issues in the workspace. Use "me" as the assignee for my own issues.', { query: f.s('Words in the title or description'), assignee: f.s('User name, ID, or "me"'), state: f.s('State name'), team: f.s('Team name'), project: f.s('Project name'), completedAt: f.s('ISO-8601 date or duration such as -P7D'), limit: f.n('Results, 50 at most') }),
    looks('get_issue', 'Retrieve one issue by its ID.', { id: f.s('Issue ID') }, ['id']),
    changes('save_issue', 'Create or update an issue. With an id it updates that issue, without one it creates a new one.', { id: f.s('Issue ID, only to update'), title: f.s('Title'), team: f.s('Team name'), dueDate: f.s('Due date, YYYY-MM-DD'), state: f.s('State name, such as Done'), assignee: f.s('User name, ID, or "me"'), priority: f.n('0 to 4') }),
    looks('list_projects', 'List projects.', { query: f.s('Words in the name'), limit: f.n('Results') }), looks('get_project', 'Retrieve one project.', { query: f.s('Project ID or name') }, ['query']),
    looks('list_teams', 'List teams.', {}), looks('list_users', 'List people in the workspace.', { team: f.s('Team name') }), looks('list_cycles', 'List cycles of a team.', { team: f.s('Team name, key or ID') }, ['team']),
    looks('list_comments', 'List comments of an issue.', { issueId: f.s('Issue ID'), limit: f.n('Results') }, ['issueId']), looks('get_status_updates', 'Status updates of projects.', { project: f.s('Project name') }),
    changes('save_project', 'Create or update a project.', { id: f.s('Project ID'), name: f.s('Name') }), changes('save_document', 'Create or update a document.', { id: f.s('Document ID'), title: f.s('Title'), content: f.s('Markdown') }),
  ],
  answer(tool, a) {
    const has = (x) => !a.query || a.query.toLowerCase().split(/\s+/).every((w) => `${x.title} ${x.description}`.toLowerCase().includes(w));
    if (tool === 'list_issues') return json({ issues: all.filter((x) => has(x) && (!a.assignee || a.assignee === 'me' ? x.assignee === 'Sam Reed' || !a.assignee : x.assignee.includes(a.assignee)) && (!a.state || x.status === a.state)), hasNextPage: false });
    if (tool === 'get_issue') return json(all.find((x) => x.id === a.id) ?? {});
    if (tool === 'list_projects') return json({ projects: [{ id: 'p1', name: 'Spring fair', status: 'On track', targetDate: day(40), trashed: false }] });
    if (tool === 'get_status_updates') return json({ statusUpdates: [{ id: 's1', body: 'Booth is booked, badges are late.', health: 'atRisk', user: { name: 'Mia Lopez' }, createdAt: moment(-1, 10) }] });
    return json({ id: a.id ?? 'new', title: a.title ?? '' });
  },
  // say: what the wearer says after "In Linear, " (whole: true: the whole sentence); tool: the one that has to be offered near the top
  // (several: any); model: how a model would fill it in; shows: what has to be in the list, or in what the model reads for its answer;
  // hides: what must not; sends: what goes out after the tap; list: true when code alone writes the answer
  asks: [
    { say: 'What is on my board today?', whole: true, as: 'what is on my board today', tool: 'list_issues', model: 'list_issues\nassignee: me', list: true, shows: [/1\. Send the offer to Harbour Foods \(due Today/, /Prepare the demo/], hides: [/login page/, /badges/, /https/] },
    { say: 'show my open issues', tool: 'list_issues', model: 'list_issues\nassignee: me', list: true, shows: [/offer to Harbour/, /demo/], hides: [/9f1c/] },
    { say: 'move the second one to Friday', after: 1, whole: true, tool: 'save_issue', model: `save_issue\ndueDate: ${FRIDAY}`, shows: [/^which one: /m, /\(Friday\)/], sends: { dueDate: FRIDAY } },
    { say: 'move "Send the offer to Harbour Foods" to Friday', tool: 'save_issue', model: `save_issue\ndueDate: ${FRIDAY}`, shows: [/which one: Send the offer/], sends: { id: '9f1c-41', dueDate: FRIDAY } },
    { say: 'mark the demo as done', tool: 'save_issue', model: 'save_issue\nstate: Done', shows: [/which one: Prepare the demo/, /state: Done/], sends: { id: '9f1c-44', state: 'Done' } },
    { say: 'mark the demo as done', tool: 'save_issue', model: 'save_issue\nid: ENG-99\nstate: Done', shows: [/which one: Prepare the demo/], sends: { id: '9f1c-44', state: 'Done' }, about: 'a number the model made up is not used' },
    { say: 'add an issue: call the printer', tool: 'save_issue', model: 'save_issue\ntitle: Call the printer', shows: [/title: Call the printer/], hides: [/which one/], sends: { title: 'Call the printer' } },
    { say: 'find the issue about the login page', tool: 'list_issues', model: 'list_issues\nquery: login page', shows: [/Fix the login page/, /Mia Lopez/, /Todo/] },
    { say: 'what is the price in the offer?', tool: 'list_issues', model: 'list_issues\nquery: offer', shows: [/4,200 a month/], hides: [/docs\.example/] },
    { say: 'who is working on the login page?', tool: 'list_issues', model: 'list_issues\nquery: login page', shows: [/Mia Lopez/] },
    { say: 'tell me more about it', after: 7, whole: true, tool: 'get_issue', model: null, shows: [/Fix the login page/] },
    { say: 'how is the spring fair project going?', tool: ['get_status_updates', 'list_projects', 'get_project'], model: 'get_status_updates\nproject: Spring fair', shows: [/Booth is booked/, /Mia Lopez/] },
    { say: 'which projects are there?', tool: 'list_projects', model: 'list_projects', shows: [/Spring fair/] },
    { say: 'delete the demo issue', tool: 'save_issue', model: 'I cannot', shows: [/could not work out|no way to do that|wants to know which/], sends: null },
    { say: 'finish the budget', tool: 'save_issue', model: 'save_issue\nstate: Done', shows: [/nothing called "budget"/], sends: null },
  ],
};
