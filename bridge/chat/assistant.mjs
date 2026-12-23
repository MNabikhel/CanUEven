// The adapter to the rules the glasses have, which the assistant takes part in (design 4.7 and 7.5).
// The chat has no rules of its own for timers, notes, calendar and apps.
const asPart = (l) => ({ from: String(l?.from ?? ''), text: String(l?.text ?? ''), ok: !l?.no });

export function makeAssistant(hands) {
  return {
    /** null: no rule wants the sentence. { spends, app }: a builder wish with a cloud builder, which is not run. */
    async order(text, at = {}) {
      const wanted = await hands.rules(text, at);
      if (!wanted) return null;
      if (wanted.off) return { off: wanted.off };
      if (at.cloudBuilder && wanted.name === 'builder' && wanted.spends !== false) return { spends: wanted.does === 'answer' ? 'answer' : true, app: wanted.app };
      const { reply = '', tool } = await wanted.run();
      const part = { text: reply, usedWorkIq: false };
      if (tool?.kind !== 'did') return tool ? { ...part, tool } : part;
      return {
        ...part, parts: (tool.lines ?? []).map(asPart), next: tool.next, back: Boolean(tool.undo), undoId: tool.id,
      };
    },
    async undo(id) {
      const got = await hands.feature('POST', 'did-undo', { id });
      // some of it is taken back: "nothing was changed" would not be true
      if (got?.again) throw Object.assign(new Error('Not all of it was taken back: the computer could not save. Open the app to check.'), { said: true, none: { zh: '没有全部撤回：电脑无法保存。请打开应用看看。' } });
      return got?.ok !== false;                                             // these answer 200 also with { ok: false }
    },
  };
}
