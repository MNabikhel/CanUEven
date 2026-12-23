// What a sentence is to the memory, by its wording alone: an order to it, or something not to be kept.
import { keptRequest } from '../features/kept.mjs';      // used only when called
import { isSecret } from './secrets.mjs';

const clean = (text) => String(text ?? '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();

/** 'forgetLast', 'delete' (anything wider), 'stop', 'count', or null. Whole sentences only. */
export function order(text) {
  const s = clean(text).replace(/[.!?。！？\s]+$/u, '').replace(/^(?:(?:hey|ok|okay|please|no|oh|can you|could you|now)[\s,]+|请|請)+/iu, '').replace(/(?:[\s,]+(?:please|now)|吧|啊)+$/iu, '');
  if (/^(?:forget|delete|erase) (?:that|this|what i (?:just )?said|the last (?:thing|one|sentence)(?: i said)?)$|^(?:don't|do not) remember (?:that|this)$|^(?:忘掉|忘了|删掉|删除|刪掉|刪除)(?:这个|这句|这条|這個|這句|這條|刚才(?:那|的)(?:个|句)?(?:话)?)$|^(?:别|別|不要)(?:记|記)(?:这个|这句|這個|這句)$/iu.test(s)) return 'forgetLast';
  if (/^(?:forget|delete|erase|clear|wipe) (?:my memory|everything i(?:'ve| have)? (?:ever )?(?:said|told you)|what i (?:said|told you) (?:about|on) .+)$|^(?:清除|清空|删除|删掉|刪除)(?:我的)?(?:记忆|記憶)$|^(?:忘掉|忘记|删掉)我(?:说|說)的(?:关于|關於).+$/iu.test(s)) return 'delete';
  if (/^(?:stop|quit) remembering(?: what i say)?$|^(?:别|別|不要|停止)(?:再)?(?:记住|記住|记|記)我(?:说的话|說的話)(?:了)?$/iu.test(s)) return 'stop';
  if (/^what do you remember(?: about me)?$|^(?:你记得什么|你記得什麼)$/iu.test(s)) return 'count';
  return null;
}

// A take-back, "do not keep this" or note wording ANYWHERE in a sentence: then none of it is kept. Losing a sentence
// that was worth keeping costs little; keeping one the person took back does not. Unusual wordings can be missed.
const UNSAID = [
  /\b(?:(?:forget|delete|erase|scratch|strike|wipe|remove) (?:about )?(?:that|this|it|everything|all (?:of )?(?:that|this)|(?:what )?i(?:'ve| have)? (?:just )?(?:said|told you))|(?:forget|ignore|disregard) what i (?:just )?(?:said|told you)|(?:cancel|ignore|disregard|undo|retract) (?:that|this|it)|(?:i )?take (?:that|it) back|you (?:don't|do not|dont) (?:have|need) to (?:save|remember|keep|note|record|write)|(?:don't|do not|dont|never) (?:share|repeat|mention|pass on) (?:that|this|it|any)|you (?:didn't|did not) hear (?:that|this|it)|never ?mind|off the record|between (?:us|you and me)|to yourself|(?:don't|do not|dont) remember|(?:don't|do not|dont|never) (?:save|keep|record|store|note|log|write)(?: down)? (?:that|this|it|any|what)|(?:don't|do not|dont) tell (?:anyone|anybody)|(?:keep|this is|that is|that's) (?:(?:that|this|it) )?(?:a )?(?:secret|private|confidential)|i (?:didn't|did not|never) (?:just )?(?:say|said) (?:that|this|anything)|stop (?:saving|recording|keeping|logging)|(?:it's|it is|that's|that is|this is|keep it|keep this) (?:all )?(?:a )?(?:big )?(?:secret|private|confidential|personal)|(?:don't|do not|dont) (?:tell|add|put|memori[sz]e)\b|(?:don't|do not|dont) let (?:anyone|anybody)|confidentially|in confidence|between ourselves|scrap that|forget (?:you heard|i mentioned)|please delete)\b/i,
  /[别別](?:记|記|保存|存下)|不要(?:记|記|保存)|不用(?:记|記|保存)|忘了|忘掉|忘(?:记|記)(?:这|這|那|它)|当我没|當我沒|就当没|就當沒|我(?:没说过|沒說過)|算了|不用了|取消|撤销|撤銷|撤消|收回|[别別不]要?(?:说出去|說出去|外传|外傳|乱说|亂說)|删掉|删除|刪掉|刪除|抹掉|保密|私下|秘密|隐私|隱私|不要存|[别別]存|[别別不]要?告诉|[别別不]要?告訴|[别別](?:告诉|告訴|跟)(?:别人|別人|任何人)/u,
  /\b(?:remember (?:that|this|to)|keep in mind|(?:make|take|write|add)(?: me)?(?: down)? (?:a |another )?(?:quick |little )?note|note (?:to self|that|down)|(?:jot|write|note) (?:(?:that|this|it) )?down)\b/i,
  /(?:记|記)住|(?:记|記)下|(?:记|記)一下|笔记|筆記|(?:记|記)个事|(?:記)個事/u,
];
const NOISE = /^(?:(?:oh |um+ |uh+ )?(?:no|nope|yes|yeah|okay|ok|thanks|thank you|stop|cancel)|好的?|谢谢|謝謝|嗯+)[\s.!?,。！？，]*$/i;
const PARTS = /[,;.!?，；。！？、]| and | then | also | plus | but | so /i;

/** May this sentence be written into the memory? */
export function worthKeeping(text) {
  const s = clean(text);
  if (!s || s.length > 1000 || NOISE.test(s) || order(s) || isSecret(s) || UNSAID.some((w) => w.test(s))) return false;
  return ![s, ...s.split(PARTS)].some((part) => ['keep', 'keepLast'].includes(keptRequest(part.trim())?.do));      // a note: the notes keep it
}
