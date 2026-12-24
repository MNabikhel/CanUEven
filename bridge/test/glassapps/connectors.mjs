// A stand-in for connectors/index.mjs with the same shape and the same errors: a made-up calendar and
// to-do list. The real one is in bridge/connectors.
const plain = (message, code) => Object.assign(new Error(message), { code });
export function standInConnectors({ now = Date.now, cloudOk = false } = {}) {
  const calls = [], gone = [], todos = [{ id: 't1', text: 'Buy oat milk' }, { id: 't2', text: 'Post the parcel' }];
  const tools = [
    { name: 'events', title: 'Read the calendar', reads: true, on: true, args: [] }, { name: 'todos', title: 'Read the to-do list', reads: true, on: true, args: [] },
    { name: 'add_todo', title: 'Add a to-do', reads: false, on: true, args: [] },
    { name: 'finish_todo', title: 'Tick off a to-do', reads: false, on: true, args: [] }, { name: 'drop_todo', title: 'Delete a to-do', reads: false, removes: true, on: true, args: [] },
  ];
  const it = {
    calls, connected: [{ id: 'example', name: 'Example calendar and to-dos', kind: 'example', made: 1 }],
    list: () => it.connected.map((c) => ({ ...c })),
    find: (name) => { const own = it.list().filter((c) => c.kind !== 'example'), made = it.list().filter((c) => c.kind === 'example'); return name === 'calendar' || name === 'todos' ? [...own, ...made] : it.list().filter((c) => c.id === name); },
    onRemoved: (fn) => { gone.push(fn); },
    remove(id) { const c = it.connected.find((x) => x.id === id); it.connected = it.connected.filter((x) => x !== c); for (const fn of gone) fn({ id, made: c.made }); },
    tools: async () => tools,
    async call(id, name, args = {}, { by = null, confirm = null, signal = null, encrypted = false } = {}) {
      const c = it.connected.find((x) => x.id === id), tool = tools.find((t) => t.name === name);
      if (!c) throw plain('That is not connected. Open Connectors in CanUEven on the computer.', 'not-connected');
      if (!tool) throw plain(`"${c.name}" has nothing called "${name}".`, 'no-tool');
      if (!tool.reads) {
        if (typeof confirm !== 'function') throw plain('This changes something, so it needs a yes on the glasses first.', 'needs-yes');
        const lines = Object.entries(args).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`);
        if (await confirm({ connector: c.name, title: tool.title, tool: name, by: by?.name, removes: Boolean(tool.removes), lines, text: lines.join('\n') }) !== true) throw plain('Not done: there was no yes.', 'said-no');
      }
      if (signal?.aborted) throw plain('Stopped.', 'stopped');
      calls.push({ id, name, args, by, encrypted });
      if (name === 'events') return { data: { events: [{ title: 'Coffee with Priya', start: now() + 20 * 60000, end: now() + 50 * 60000, allDay: false, time: '14:00', until: '14:30', where: 'Corner Café' }], more: 0 }, text: '' };
      if (name === 'todos') return { data: { todos: todos.filter((t) => !t.done) }, text: '' };
      const t = todos.find((x) => x.id === args.id); if (t) t.done = true;
      return { data: null, text: 'Done.' };
    },
    mayTell: (cfg) => !cfg?.provider?.cloud || cloudOk,
  };
  return it;
}
