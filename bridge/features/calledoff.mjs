// One rule for both languages. "算了", "never mind", "cancel that" close an offer that is not confirmed yet
// ("Keep this?") and change nothing that is already done: somebody who says it to themselves loses no list line.
// Only clear words ("take that back", "undo", "撤回", "撤销刚才的") take back the order just carried out: a timer
// or a reminder, lines for the list, and only when that order was the very last thing said.
// "三点提醒我开会，算了" in one breath sets nothing, as nothing is done yet.
import kept, { readKept, keptRequest } from './kept.mjs';
import { toolRequest } from './basics.mjs';
import { inPlainChinese } from './chinese.mjs';

const SOON_MS = 2 * 60000;                 // "right after": later the word is not about that order
// the whole of what was said, without its commas and full stops. A question (吗, ？, ?) is none of these
const WORD = /^(?:啊|哎呀?|唉|呃|嗯+|哦|噢|那个|那個|那|还是|還是|好吧|好了)*(?:(?:帮我|幫我)?取消(?:掉|它|吧)?|算(?:了|啦)|不要(?:了|啦)|不用(?:了|啦)|当我没说|當我沒說)+(?:啊|呀|啦|吧|了|喔|哦|噢|咯|囉)*$/u;
const EN_WORD = /^(?:(?:oh|ok|okay|um+|uh+|er+|no|wait|sorry|actually|please) )*(?:never ?mind(?: that)?|(?:cancel|scratch|forget|delete|remove) (?:that|this|it)|forget about (?:that|it))(?: (?:please|thanks|thank you|then|actually))*$/i;
const UNDO = /^(?:帮我|幫我|请|請)?(?:撤回|撤销|撤銷|撤消)(?:一下)?(?:(?:刚才|剛才|刚刚|剛剛|上一步)(?:的|那个|那個|那条|那條|那一步|操作)?|那个|那個|操作)?(?:吧)?$/u;
const EN_UNDO = /^(?:(?:oh|ok|okay|um+|uh+|er+|no|wait|sorry|actually|please) )*(?:take (?:that|it) back|take back (?:that|it)|undo(?: (?:that|this|it|the last one))?)(?: (?:please|thanks|thank you))*$/i;
const plain = (text) => String(text ?? '').replace(/[\s，,。.、！!…~～]+/gu, ' ').trim();
export const undoWord = (text) => UNDO.test(plain(text).replace(/ /g, '')) || EN_UNDO.test(plain(text));
export function cancelWord(text) {
  const said = plain(text);
  return WORD.test(said.replace(/ /g, '')) || EN_WORD.test(said);
}

/** "<an order>，算了": true when what stands before the word is an order that would be carried out. */
export async function calledOffOrder(text, ctx) {
  const got = String(text ?? '').match(/^(.*[^\s，,。.！!…])\s*[，,。.！!…]+\s*([^，,。.！!…]+)[\s。.！!…]*$/su);
  if (!got || !cancelWord(got[2])) return false;
  const head = await inPlainChinese(got[1], ctx) ?? got[1];
  const asked = toolRequest(head);
  return (asked?.kind === 'timer' && ['start', 'clock', 'far', 'wake', 'alarm'].includes(asked.do))
    || (asked?.kind === 'list' && ['add', 'start', 'make'].includes(asked.do))
    || asked?.kind === 'quiz' || keptRequest(head)?.do === 'keep';
}

let last = null;                           // what the order just carried out can be taken back with
let before = null;                         // the same, while the next sentence is looked at
/** server.mjs, after a feature has answered a screen that has the tools. */
export function carriedOut(tool) {
  const until = Date.now() + SOON_MS;
  if (tool?.kind === 'timer' && tool.do === 'start') last = { until, timers: (tool.timers ?? [tool]).map(({ seconds, label }) => ({ seconds, label })), reminder: Boolean(tool.clock !== undefined) };
  else if (tool?.kind === 'list' && ['add', 'start'].includes(tool.do) && tool.items) last = { until, items: tool.items, was: tool.do };
  else if (tool?.kind === 'kept' && tool.do === 'keep') last = { until, offer: tool.id };
}

const accepted = (ctx, id) => { try { return readKept(ctx.folder).items.some((i) => i.id === id); } catch { return true; } };
export default {
  name: 'calledoff',
  comesNext(text) { before = last && last.until > Date.now() ? { ...last, said: text } : null; last = null; },
  forget(why) { if (why !== 'idle') last = before = null; },
  match(text, ctx) {
    if (!ctx.tools || !before || before.said !== text || !(undoWord(text) || (before.offer && cancelWord(text)))) return null;
    return before.offer && accepted(ctx, before.offer) ? null : { do: 'undo', what: before };   // tapped yes meanwhile: nothing to drop
  },
  async run({ what }, ctx) {
    before = null;
    const say = (en, zh) => (ctx.zh ? zh : en);
    if (what.offer) { await kept.phone['POST kept-no'](ctx, { body: { id: what.offer } }); return { reply: say('OK, not kept.', '好的，没有记下。') }; }
    if (what.items) return { reply: say('OK, taken off the list again.', '好的，刚加的从清单里去掉了。'), tool: { kind: 'list', do: 'drop', items: what.items, was: what.was } };
    return { reply: what.reminder ? say('OK, that reminder is cancelled.', '好的，刚设的提醒取消了。') : say('OK, that timer is cancelled.', '好的，刚设的计时取消了。'), tool: { kind: 'timer', do: 'stop', instead: what.timers } };
  },
};

/** The order and the word in one breath. Asked before the features that would carry the order out. */
export const sameBreath = {
  name: 'calledoff',
  match: async (text, ctx) => (await calledOffOrder(text, ctx) ? { do: 'nothing' } : null),
  run: async (asked, ctx) => ({ reply: ctx.zh ? '好的，那就不弄了。' : 'OK, nothing was set.' }),
};
