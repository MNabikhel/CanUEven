// A timer, a list or a reminder ordered the way people talk ("put the kettle on a five minute timer", features/talk.mjs),
// asked by whoever holds a sentence that an app also listens for. It imports nothing: features and the assistant both use it.
// Only what makes or lengthens something: "I changed my mind, add milk" stops no timer, and "I put milk on the list" ticks nothing
const DEEDS = { timer: ['start', 'clock', 'add'], list: ['start', 'add', 'change'], reminders: ['set', 'today'] };
const TAKES = ['off', 'offAt', 'tick', 'tickAt', 'untick', 'swap', 'clear', 'done', 'undo'], onlyAdds = (d) => d.kind !== 'list' || d.do !== 'change' || (d.add?.length > 0 && !TAKES.some((k) => d[k]));
/** { kind, asked, c, run } or null. Looks only. */
export async function saidAsTalk(text, ctx) {
  const talk = ctx.features?.findLast((f) => f.name === 'talk'), c = { ...ctx, text }, asked = await talk?.match(text, c);
  const deed = asked?.tool ?? asked?.asked, kind = asked?.feature?.name === 'reminders' ? 'reminders' : deed?.kind;
  return deed && !asked.two && DEEDS[kind]?.includes(deed.do) && onlyAdds(deed) ? { kind, asked, c, run: () => talk.run(asked, c) } : null;
}
