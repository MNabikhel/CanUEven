// "If the service changed anything meanwhile, nothing is sent": what a read showed of each thing is kept by its id, and
// after the yes the same read is asked once more. Compared are the title, the day and the state, as digest.mjs reads
// them out of a service's answer. Where the answers give no id, or the change names no id, nothing can be compared.
import { digest } from './digest.mjs';

const ID_NAME = /^(?:ids?|gids?)$|[a-z](?:Ids?|IDs?|_ids?|_gids?|Gid)$/;
/** A change that makes something new has nothing to look at. */
const MAKES = /^(?:add|create|new|log|send|post|reply)(?![a-z])/;
const words = (name) => String(name).split(/[^A-Za-z]+|(?<=[a-z])(?=[A-Z])/).filter(Boolean).map((w) => w.toLowerCase().replace(/(?<!s)s$/, ''));
const plainId = (v) => ['string', 'number'].includes(typeof v) && String(v) !== '';

/** The things a change names: [{ field, id }], ten at most. */
export function named(tool, sent) {
  if (MAKES.test(String(tool.name))) return [];
  const about = words(tool.name), one = (field, id) => ({ field, id: String(id) });
  let fields = Object.entries(sent).filter(([k, v]) => ID_NAME.test(k) && [v].flat().every(plainId));
  // "move task 4 to project 7": the task, which the name of the tool says
  const own = fields.filter(([k]) => /^(?:ids?|gids?)$/i.test(k) || words(k).some((w) => w !== 'id' && about.includes(w)));
  if (own.length) fields = own;
  const inLists = Object.values(sent).filter(Array.isArray).flat().filter((x) => x && plainId(x.id)).map((x) => one('id', x.id));
  return [...fields.flatMap(([k, v]) => [v].flat().map((x) => one(k, x))), ...inLists].slice(0, 10);
}

const seenAs = (t) => {
  const fact = (name) => t.facts.find((f) => f.name === name), day = fact('due') ?? fact('when');
  // the day as a date: "tomorrow" is "today" after midnight, and that is no change
  return { title: t.title, day: day?.at ? [day.at.day, day.at.time].filter(Boolean).join(' ') : day?.said ?? '', state: fact('state')?.said ?? '' };
};

/** What the answer of a read shows of the things in it: [[id, { title, day, state }]]. */
export const shown = (answer) => digest(answer).things.filter((t) => t.id !== undefined && t.title).map((t) => [String(t.id), seenAs(t)]);
/** The thing with this id in an answer, or null. */
export function found(answer, id) {
  const things = digest(answer).things, mine = things.find((t) => String(t.id ?? '') === id);
  return mine ? seenAs(mine) : null;
}
export const sayThing = (t) => [t.title, t.state, t.day].filter(Boolean).join(', ');
