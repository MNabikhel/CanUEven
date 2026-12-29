// The words that call something off, and the order with such a word in the same breath ("三点提醒我开会，算了"), which
// sets nothing, as nothing is done yet. What they do to an order already given is takeback.mjs.
import { keptRequest } from './kept.mjs';
import { toolRequest } from './basics.mjs';
import { inPlainChinese } from './chinese.mjs';

// the whole of what was said, without its commas and full stops. A question (吗, ？, ?) is none of these
const WORD = /^(?:啊|哎呀?|唉|呃|嗯+|哦|噢|那个|那個|那|还是|還是|好吧|好了)*(?:(?:帮我|幫我)?取消(?:掉|它|吧)?|算(?:了|啦)|不要(?:了|啦)|不用(?:了|啦)|当我没说|當我沒說)+(?:啊|呀|啦|吧|了|喔|哦|噢|咯|囉)*$/u;
const EN_WORD = /^(?:(?:oh|ok|okay|um+|uh+|er+|no|nah|yeah|wait|sorry|actually|please) )*(?:never ?mind(?: that)?|(?:cancel|scratch|forget|delete|remove) (?:that|this|it)|forget about (?:that|it))(?: (?:please|thanks|thank you|then|actually))*$/i;
/** "我改主意了": behind an order to set or add something it calls that off. Said alone it is for the AI. */
export const ZH_MIND = /^我?(?:又|突然)?改(?:变|變)?主意了$/u;
const NOW = '(?:(?:刚才|剛才|刚刚|剛剛|上一步)(?:的|那个|那個|那条|那條|那一步|操作)*|那个|那個|操作)';
const UNDO = new RegExp(`^(?:帮我|幫我|请|請)?(?:把?${NOW})?(?:撤回|撤销|撤銷|撤消|收回|复原|復原)(?:一下)?${NOW}?[吧啦了]?$`, 'u');
const EN_UNDO = /^(?:(?:oh|ok|okay|um+|uh+|er+|no|wait|sorry|actually|please) )*(?:take (?:that|it) back|take back (?:that|it)|undo(?: (?:that|this|it|the last one))?)(?: (?:please|thanks|thank you))*$/i;
const plain = (text) => String(text ?? '').replace(/[\s，,。.、！!…~～]+/gu, ' ').trim();
export const undoWord = (text) => UNDO.test(plain(text).replace(/ /g, '')) || EN_UNDO.test(plain(text));
export function cancelWord(text) {
  const said = plain(text);
  return WORD.test(said.replace(/ /g, '')) || EN_WORD.test(said);
}

/** "那个……算了，不用了": "算了" and "不用了" said after a hesitation or together. Like each of them alone it takes nothing
 *  away (takeback.mjs); with "取消" among the words it is an order to cancel. */
export const letGo = (text) => cancelWord(text) && /算[了啦]|不用[了啦]/u.test(plain(text)) && !/取消/u.test(plain(text));

const LEAD = '(?:[\\s,.…]+(?:oh|no|wait|actually|sorry|um+|uh+))';
const AT_THE_END = new RegExp(`${LEAD}*[\\s,.…]+(?:never ?mind(?: that)?|(?:forget|cancel|scratch) (?:it|that)|forget about (?:it|that))[\\s.!…]*$`, 'i');
// these can be words of the order ("a timer for ten minutes to stop"), so they count right after the time or the word timer
const NO_AT_THE_END = new RegExp(`(?<=\\b(?:hours?|minutes?|mins?|seconds?|secs?|timer))(?:${LEAD}+[\\s,.…]+(?:stop|don'?t(?: do (?:that|it))?|do not)|${LEAD}*[\\s,.…]+(?:actually|no)[\\s,.…]+no)[\\s.!…]*$`, 'i');

/** "<an order>，算了": true when what stands before the word is an order that would be carried out. */
export async function calledOffOrder(said, ctx) {
  const text = String(said ?? '').replace(/^(?:(?:ok|okay|um+|uh+|hey|now|can you|could you|would you|will you)\b[,. ]*)+/i, '');     // said before the wish itself
  // "add ladder wax, never mind, to the shopping list": the word stands before the list is named
  if (/^\s*(?:please )?(?:add|put)\b.*?\S[,.]?\s+(?:never ?mind|scratch that|forget (?:it|that)|cancel that)[,.]?\s+(?:to|on|onto) (?:the|my|that) [\w ]*list[\s.!]*$/i.test(String(text ?? ''))) return true;
  if (/^\s*(?:please )?(?:add|put)\b.*?\S[,.]?\s+(?:never ?mind|scratch that)[\s.!]*$/i.test(String(text ?? ''))) return true;
  // a timer, and the word without the comma that nobody hears: "set a timer for ten minutes no wait don't". A reminder's words can end so.
  const end = /\bremind/i.test(text) ? null : AT_THE_END.exec(text) ?? NO_AT_THE_END.exec(text);
  if (end) { const order = toolRequest(text.slice(0, end.index)); if (order?.kind === 'timer' && order.do === 'start') return true; }
  const got = String(text ?? '').match(/^(.*[^\s，,。.！!…])\s*[，,。.！!…]+\s*([^，,。.！!…]+)[\s。.！!…]*$/su);
  if (!got || !(cancelWord(got[2]) || ZH_MIND.test(got[2].trim()))) return false;
  const head = await inPlainChinese(got[1], ctx) ?? got[1];
  const asked = toolRequest(head);
  return (asked?.kind === 'timer' && ['start', 'clock', 'far', 'wake', 'alarm'].includes(asked.do))
    || (asked?.kind === 'list' && ['add', 'start', 'make'].includes(asked.do))
    || asked?.kind === 'quiz' || keptRequest(head)?.do === 'keep';
}

// "take the eggs off, never mind", 把鸡蛋删掉，算了: nothing goes. Not 不要了 or "I changed my mind": behind these words that is the reason for it
const AWAY = /^(?:(?:please|can you|could you|would you|will you|just|now|ok(?:ay)?)[, ]+)*(?:take|remove|delete|cross|scratch|strike|clear|empty|wipe|drop|scrap|stop|cancel|end|kill|get rid of|(?:turn|switch|shut) (?=(?:[^,.;!?]* )?off\b)|(?:tick|check) (?=(?:[^,.;!?]* )?off\b))\b[^,.;!?]*$/i, ZH_AWAY = /^(?!.*[别別不])[^，,。]*(?:删|刪|去掉|划掉|劃掉|拿掉|清空|清掉|取消|停掉|停止|关掉|關掉|关了|關了|勾掉)[^，,。]*$/u;
const NEVER_MIND = /[\s,.…!]+(?:(?:oh|no|wait|actually|sorry|um+|uh+)[\s,.…]+)*(?:never ?mind(?: that)?|scratch that)[\s.!…]*$/i, ZH_NEVER_MIND = /[\s，,。.！!…]+(?:啊|哦|呃|还是|還是)?(?:算[了啦]|当我没说|當我沒說)[吧\s。.！!…]*$/u;
export function goesNowhere(said) {
  const text = String(said ?? '').trim(), end = NEVER_MIND.exec(text) ?? ZH_NEVER_MIND.exec(text);
  const order = end ? text.slice(0, end.index) : '';
  // "cancel that, never mind" says the same thing twice
  return Boolean(order) && !cancelWord(order) && !/\b(?:it|that|this|stop)$/i.test(order) && (AWAY.test(order) || ZH_AWAY.test(order));
}

/** The order and the word in one breath. Asked before the features that would carry the order out. */
export const sameBreath = {
  name: 'calledoff',
  match: async (text, ctx) => (ctx.about?.last?.did !== 'rang' && goesNowhere(text) ? { do: 'stays' } : await calledOffOrder(text, ctx) ? { do: 'nothing' } : null),
  run: async (asked, ctx) => (asked.do === 'stays' ? { reply: ctx.zh ? '好的，什么都没有改。' : 'OK, nothing was changed.' } : { reply: ctx.zh ? '好的，那就不弄了。' : 'OK, nothing was set.' }),
};

/** "刚才那个不要了": takes back what was just done, as "撤回" does. */
export const thatOneNotWanted = (text) => /^(?:把)?(?:刚刚?才?|剛剛?才?)(?:的|设的|設的)?那个?個?(?:提醒|计时器|計時器)?(?:就)?(?:不要|不用)了[吧啦]?$/u.test(String(text ?? '').trim().replace(/[.!。！\s]+$/u, ''));
