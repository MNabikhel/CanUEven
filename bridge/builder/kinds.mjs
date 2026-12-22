// An app names a kind of thing, "calendar" or "todos", not somebody's service (docs/lanes/APPS.md): so it goes on
// working when the owner connects another calendar, and the model does not hear what theirs is called.
const KINDS = { calendar: ['events', 'add_event'], todos: ['todos', 'add_todo', 'finish_todo'] };
const ABOUT = { calendar: 'the calendar', todos: 'the to-do list' };
const own = (list) => [...list].sort((a, b) => (a.kind === 'example' || a.id === 'example') - (b.kind === 'example' || b.id === 'example'));

/** connected: [{ id, name, kind, tools }]. told: what the model hears of. all: that, and every connector by its
 *  own id, for an app that names one. */
export function kindsOf(connected) {
  const kinds = [], taken = new Map();
  for (const [kind, names] of Object.entries(KINDS)) {
    const from = own(connected.filter((c) => c.id !== kind || c.name !== ABOUT[kind])).find((c) => c.tools.some((t) => t.name === names[0] && t.on !== false));
    if (!from) continue;
    kinds.push({ id: kind, name: ABOUT[kind], tools: from.tools.filter((t) => names.includes(t.name)) });
    for (const c of connected) taken.set(c, [...(taken.get(c) ?? []), ...names]);
  }
  const rest = connected.map((c) => ({ ...c, tools: c.tools.filter((t) => !(taken.get(c) ?? []).includes(t.name)) })).filter((c) => c.tools.length);
  const told = [...kinds, ...rest.filter((c) => !kinds.some((k) => k.id === c.id))];
  return { told, all: [...told, ...connected.filter((c) => !told.some((t) => t.id === c.id))] };
}
