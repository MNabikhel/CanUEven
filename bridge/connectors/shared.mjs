// The same names for the same thing. An app asks for "todos", not for somebody's Todoist: for the
// services below, their own tools are offered once more as todos, add_todo and finish_todo, with the
// fields of the example connector. The switches and the yes of the tool behind it hold for these too.
//
// Todoist: the names and fields are those of its published program (@doist/todoist-mcp 9.0.0, read
// on 22 December 2026). When a tool there has other fields one day, it is left out here.
import { exampleTools } from './example.mjs';
import { oneLine } from './rules.mjs';

const has = (tool, ...names) => names.every((n) => Object.hasOwn(tool?.inputSchema?.properties ?? {}, n));
const failures = (r, done) => (r.data?.failureCount > 0 || r.data?.failures?.length ? { ...r, failed: true, text: oneLine(r.data.failures?.[0]?.error, 200) || 'It was not done.' } : { ...r, ...done });

const SHARED = {
  todoist: [
    { name: 'todos', via: 'find-tasks', fits: (t) => has(t, 'filter', 'limit'), send: () => ({ filter: 'all', limit: 100 }),
      pages: 'tasks',
      back(r) {
        if (!Array.isArray(r.data?.tasks)) return { failed: true, text: 'Its list came in a form that is not known here.' };
        const todos = r.data.tasks.filter((t) => t && !t.checked).map((t) => ({ id: String(t.id), text: String(t.content ?? ''), due: String(t.dueDate ?? '').slice(0, 10), done: false }));
        const data = { todos: todos.sort((a, b) => (a.due || '9').localeCompare(b.due || '9')), ...(r.data.hasMore ? { more: true } : {}) };
        return { data, text: JSON.stringify(data), failed: false };
      } },
    { name: 'add_todo', via: 'add-tasks', fits: (t) => has(t, 'tasks'), send: (a) => ({ tasks: [{ content: a.text, ...(a.due ? { dueString: a.due } : {}) }] }),
      back(r) { const t = r.data?.tasks?.[0]; return failures(r, { data: { added: { id: String(t?.id ?? ''), text: String(t?.content ?? ''), due: String(t?.dueDate ?? '').slice(0, 10), done: false } } }); } },
    { name: 'finish_todo', via: 'complete-tasks', fits: (t) => has(t, 'ids'), send: (a) => ({ ids: [a.id] }), back: (r) => failures(r, { data: { done: { id: String(r.data?.completed?.[0] ?? '') } } }) },
  ],
};
export const hasTodos = (c) => c.kind === 'example' || Object.hasOwn(SHARED, c.service ?? '');

/** The driver of a service, with the shared names added when what is behind them is there. */
export function withShared(service, driver) {
  const shared = SHARED[service];
  if (!shared) return driver;
  const tools = async (o) => {
    const own = await driver.tools(o), extra = [];
    for (const s of shared) {
      const behind = own.find((t) => t?.name === s.via);
      if (!behind || !s.fits(behind) || own.some((t) => t?.name === s.name)) continue;
      const like = exampleTools.find((t) => t.name === s.name);
      extra.push({ ...like, via: s.via, annotations: behind.annotations });
    }
    return [...own, ...extra];
  };
  return {
    ...driver, get auth() { return driver.auth; }, tools,
    async call(name, args, o) {
      const s = shared.find((x) => x.name === name);
      if (!s || !(await tools(o)).some((t) => t.name === name && t.via)) return driver.call(name, args, o);
      let r = await driver.call(s.via, s.send(args), o);
      // a long list comes in pieces: the rest is fetched, up to ten of them
      if (s.pages && Array.isArray(r?.data?.[s.pages]) && (await tools(o)).some((t) => t.name === s.via && has(t, 'cursor'))) {
        let all = r.data[s.pages], next = r.data.nextCursor;
        for (let i = 1; i < 10 && typeof next === 'string' && next && !r.failed; i++) {
          r = await driver.call(s.via, { ...s.send(args), cursor: next }, o);
          if (r?.failed || !Array.isArray(r?.data?.[s.pages])) return r?.failed ? r : s.back(r);
          all = all.concat(r.data[s.pages]); next = r.data.nextCursor;
        }
        r = { ...r, data: { ...r.data, [s.pages]: all, hasMore: Boolean(next) } };
      }
      return r?.failed ? r : s.back(r);
    },
  };
}
