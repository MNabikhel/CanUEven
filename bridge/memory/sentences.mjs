// What a sentence asks of the memory, by its wording alone, or null. Narrow: an ordinary question
// stays one. The time it names ("last week") is taken out first and answered with it.
import { isChinese } from '../lib.mjs';
import { plainZh } from '../features/kept.mjs';
import { when } from './find.mjs';

const POLITE = /^(?:(?:hey|hi|ok|okay|um+|uh+|so|and|please|now|can you|could you|would you|will you|remind me|tell me(?: again)?)[\s,]+)+/i;
const ZH_POLITE = /^(?:嗯+|啊|好的?|那|请问|请你?|麻烦你?|帮我|告诉我|提醒我|你?能不能|你?可以|[，, ])+/u;
const SAID = '(?:say|said|tell(?: you| to you)?|told(?: you| to you)?|mention(?:ed)?(?: to you)?|talk(?:ed)?|ask(?:ed)?(?: you)?)';
const WHICH = '(?:that|the|those)';

function en(text, now) {
  const whole = text.replace(/[’‘]/g, "'").replace(/[.!?\s]+$/u, '').replace(/,?\s*(?:please|thanks|thank you)$/i, '').replace(POLITE, '').trim();
  if (/^(?:don't|do not) (?:remember|save|keep|record) (?:this|that|it|what i (?:just )?said)$/i.test(whole)
    || /^(?:forget|delete|erase) (?:that|this|what i (?:just )?said)$/i.test(whole)) return { do: 'forgetLast', plain: /^(?:forget|delete|erase) (?:that|this)$/i.test(whole) };
  if (/^(?:forget|delete|erase|clear|wipe)(?: all(?: of)?)? (?:my |your |the )(?:whole |entire )?memory(?: of me)?$|^(?:forget|delete|erase) (?:everything|all(?: that)?) (?:you remember|i(?:'ve| have)? (?:ever )?(?:said|told you))(?: to you)?$/i.test(whole)) return { do: 'forgetAll' };
  if (/^(?:stop|quit) remembering(?: what i say| things| me| this)?$|^(?:don't|do not) remember what i say(?: any ?more)?$/i.test(whole)) return { do: 'stop' };
  if (/^(?:start remembering(?: what i say)?|remember what i say(?: from now on)?)$/i.test(whole)) return { do: 'start' };
  const t = when(whole, now), s = t.rest.replace(/[.,\s]+$/u, ''), time = t.from === undefined ? {} : { from: t.from, to: t.to };
  let m = s.match(new RegExp(`^(?:forget|delete|erase|remove) (?:everything |all |what )?(?:(?:that )?i(?:'ve| have)? ${SAID}|my (?:words|questions))(?: to you)?(?: (?:about|on|regarding) (.+))?$`, 'i'));
  if (m && (m[1] || time.from !== undefined)) return { do: 'forget', about: m[1] ?? '', ...time };
  m = s.match(/^what (?:do|did) you (?:still )?remember(?: about (?!me$)(.+?))?(?: about me)?$/i);
  if (m) return m[1] ? { do: 'recall', about: m[1], ...time } : { do: 'count' };
  // "what did I ask you to remember" is for the notes
  if (/\bto (?:remember|keep|save)\b/i.test(s)) return null;
  m = s.match(new RegExp(`^(?:what|which)(?: things?| questions?)? (?:did|have) (?:i|we) (?:just |last |already )?${SAID}(?: you| me)?(?: (?:about|on|regarding) (.+))?$`, 'i'));
  if (m) return { do: 'recall', about: m[1] ?? '', asked: /\bask/i.test(s), sure: true, ...time };
  m = s.match(new RegExp(`^(?:did|have) i (?:ever )?${SAID}(?: you)?(?: (?:anything|something))? (?:about|on) (.+)$`, 'i'))
    ?? s.match(new RegExp(`^when did i (?:last )?${SAID}(?: you)?(?: (?:about|of))? (.+)$`, 'i'));
  if (m) return { do: 'recall', about: m[1], sure: true, ...time };
  m = s.match(new RegExp(`^(?:what|who|which)(?:'s| is| was| were)(?: the name of)? ${WHICH} (.+?) (?:that |which )?(?:i|we) (?:mentioned|told you about|talked about|said|was talking about|were talking about)(?: (?:before|earlier))?$`, 'i'));
  if (m) return { do: 'recall', about: m[1], sure: true, ...time };
  m = s.match(/^[Ww]ho(?:'s| is| was) (\p{Lu}[\p{L}'-]+(?: \p{Lu}[\p{L}'-]+)?)$/u);
  if (m) return { do: 'who', name: m[1] };
  return null;
}

const ZH_SAID = '(?:说|讲|提(?:到|过)?|告诉(?:过)?你|跟你说|问(?:过)?你?)';
function zh(text, now) {
  const whole = plainZh(text.replace(/[.!?。！？\s]+$/u, '').replace(ZH_POLITE, '')).replace(/記/g, '记').replace(/說/g, '说').replace(/這/g, '这').replace(/個/g, '个').replace(/問/g, '问').replace(/憶/g, '忆').replace(/誰/g, '谁').replace(/麼/g, '么');
  if (/^(?:别|不要|不用)(?:记|记住|保存)(?:这个|这句|这条|它|刚才的|我刚才说的)(?:话)?$|^(?:忘掉|忘了|删掉|删除)(?:这个|这句|这条|那句|刚才的话|我刚才说的话?)$/u.test(whole)) return { do: 'forgetLast', plain: !/别|不要|不用/u.test(whole) };
  if (/^(?:(?:清除|清空|删除|删掉)(?:所有的?|全部的?)?(?:我的|你的)?记忆|(?:忘掉|忘记)(?:所有|全部)?我(?:说过|告诉你)的(?:所有)?(?:话|事))$/u.test(whole)) return { do: 'forgetAll' };
  if (/^(?:别|不要|停止)(?:再)?记(?:住)?我(?:说的话|说的)(?:了)?$|^停止记忆$/u.test(whole)) return { do: 'stop' };
  if (/^(?:开始)?记住我说的(?:话)?$/u.test(whole)) return { do: 'start' };
  const t = when(whole, now), s = t.rest.replace(/^[，, ]+|[，, ]+$/gu, ''), time = t.from === undefined ? {} : { from: t.from, to: t.to };
  let m = s.match(new RegExp(`^(?:忘掉|忘记|删掉|删除)(?:我)?${ZH_SAID}(?:过|的)*(?:关于|有关)?(.*?)(?:的)?(?:话|事情?|内容|东西)?$`, 'u'));
  if (m && (m[1] || time.from !== undefined)) return { do: 'forget', about: m[1], ...time };
  if (/^你(?:都)?(?:记得|记住了)(?:我)?(?:什么|些什么|哪些事?)$/u.test(s)) return { do: 'count' };
  if (/让你记|叫你记/u.test(s)) return null;                                     // for the notes
  m = s.match(new RegExp(`^(?:我)?(?:关于|有关)(.+?)[，, ]*(?:我)?(?:都)?${ZH_SAID}(?:过|了)?(?:些)?什么$`, 'u'))
    ?? s.match(new RegExp(`^我(?:都)?${ZH_SAID}(?:过|了)?(?:关于|有关)(.+?)(?:的)?(?:什么|啥|哪些(?:事|话)?)?$`, 'u'));
  if (m) return { do: 'recall', about: m[1], sure: true, ...time };
  m = s.match(new RegExp(`^我(?:都)?(?:跟你)?${ZH_SAID}(?:过|了)?(?:你)?(?:些)?(?:什么|啥|哪些(?:事|问题|话)?)$`, 'u'));
  if (m) return { do: 'recall', about: '', asked: /问/u.test(s), sure: true, ...time };
  m = s.match(/^我(?:之前)?(?:提到|提|说)(?:过|到|的)?(?:的)?(?:那个|那家|那位|那本|那部)?(.+?)(?:叫什么(?:名字)?|是什么|是哪(?:个|家)|是谁)$/u);
  if (m) return { do: 'recall', about: m[1], sure: true, ...time };
  m = s.match(/^(?:(.{2,8}?)是谁|谁是(.{2,8}))$/u);
  if (m && !/[你我他她它这那]/u.test(m[1] ?? m[2])) return { do: 'who', name: m[1] ?? m[2] };
  return null;
}

export function memoryRequest(text, now = Date.now()) {
  const said = String(text ?? '').trim();
  if (!said || said.length > 500) return null;
  return isChinese(said) ? zh(said, now) : en(said, now);
}
/** Said so that it is not remembered: "Don't remember this, ..." */
export const notToKeep = (text) => /^\s*(?:(?:hey|ok|okay|please)[\s,]+)*(?:don't|don’t|do not) remember this\b|^\s*(?:off the record)\b|^\s*(?:别|不要|不用)(?:记|記|记住|記住)(?:这个|這個|这句|這句)/i.test(text);
