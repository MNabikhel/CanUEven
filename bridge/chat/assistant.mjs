// The adapter to the rules the glasses have, which the assistant takes part in (design 4.7 and 7.5).
// The chat has no rules of its own for timers, notes, calendar and apps.
const asPart = (l) => ({ from: String(l?.from ?? ''), text: String(l?.text ?? ''), ok: !l?.no });
const OPENS = /\s*[(（](?:Opens on the glasses\.|在眼镜上打开|在眼鏡上打開)[)）]\s*$/;
const HAN = /\p{Script=Han}/u;
// kept reminders are known here, and there are none: what runs on a page or the glasses is not a kept one
const NONE_KEPT = /^(?:You have no reminders\.|你[没沒]有提醒。)$/;
// a kept reminder has its button under the line here: what is said of the glasses' tap would send the person away
const BY_TAP = /\n?[(（](?:Only a tap on the glasses (?:sets|removes) it\.|在眼[镜鏡]上[轻輕][点點]才[会會](?:设置|設置|取消)。)[)）]/;
/** A timer's answer on one line. It runs on the screen beside the chat, so nothing is said about the glasses. */
const APART = /\n(?=Runs while this page is open\.|[页頁]面打[开開][时時]才[会會][计計][时時]。)/;       // a sentence of its own stays one
/** Lines made one: a comma between them, and none after a sentence that has its own end. */
const joined = (lines, zh) => lines.map((line, i) => (i ? (/[.!?。！？]$/.test(lines[i - 1]) ? (zh ? '' : ' ') : zh ? '，' : ', ') : '') + line).join('');
const oneLine = (reply) => reply.replace(OPENS, '').split(APART).map((half) => joined(half.split('\n').filter(Boolean), HAN.test(reply))).join('\n') || reply;
// Captions listen, and the computer's screens have no microphone for them.
const NEEDS_GLASSES = { captions: { en: 'Not done: captions. Say it on the glasses, which can listen.', zh: '没有做：字幕。请在眼镜上说，眼镜能听到声音。' } };

export function makeAssistant(hands) {
  return {
    /** null: no rule wants the sentence. { spends, app }: a builder wish with a cloud builder, which is not run. */
    async order(text, at = {}) {
      const wanted = await hands.rules(text, at);
      if (!wanted) return null;
      if (wanted.off) return { off: wanted.off };
      if (at.cloudBuilder && wanted.name === 'builder' && wanted.spends !== false) return { spends: ['answer', 'confirm'].includes(wanted.does) ? 'answer' : true, app: wanted.app };
      const got = await wanted.run();
      if (!got) return null;
      const { reply = '', ask } = got, tool = got.tool ?? got.also?.[0]?.tool;
      const part = { text: reply, usedWorkIq: false };
      if (tool?.kind !== 'did') {
        if (!tool && NONE_KEPT.test(reply)) return { ...part, tool: { kind: 'timer', do: 'show' } };
        if (tool?.kind === 'reminders') Object.assign(part, { text: reply.replace(BY_TAP, '').replace(`\n${tool.text}`, () => ''), next: [tool] });
        if (tool) Object.assign(part, { tool }, tool.kind === 'timer' ? { text: oneLine(reply) } : {});
        // a question said with the order is answered under what was done, also when the answer fails
        if (ask) { part.answered = await at.answer(ask); part.text = [part.text.replace(OPENS, ''), part.answered].filter(Boolean).join('\n\n'); }
        return part;
      }
      // the chat shows it, so it is seen: the same words typed again are a new order
      await hands.feature('POST', 'did-seen', { id: tool.id });
      const parts = (tool.lines ?? []).map(asPart), cannot = NEEDS_GLASSES[tool.open?.kind];
      if (cannot) {
        const text = at.language === 'en' ? cannot.en : cannot.zh;
        parts.push({ from: '', text, ok: false });
        part.text = `${reply}\n${text}`;
      }
      // a timer, list lines or an app that the order also asked for are started by the card on the screen, so it
      // is shown. The questions stay here: a card that had them too would answer no to them when it is closed.
      const open = cannot ? null : tool.open ?? null;
      return {
        ...part, ...(tool.also?.length || open ? { tool: { ...tool, next: [], open } } : {}), parts, next: tool.next, back: Boolean(tool.undo), undoId: tool.id,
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
