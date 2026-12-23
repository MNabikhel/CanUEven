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
  const whole = text.replace(/[’‘]/g, "'").replace(/[.!?\s]+$/u, '').replace(/,?\s*(?:please|thanks|thank you)$/i, '').replace(POLITE, '').replace(/^(?:no|actually|wait|oh)[\s,]+/i, '').replace(POLITE, '').trim();
  if (/^forget (?:that )?i (?:just )?(?:said|told you) (?:that|this|it)$|^(?:forget|delete|erase) what i just (?:said|told you)$|^(?:delete|erase|remove|take) (?:that|this|it) (?:from|out of) (?:your |the )?memory$/i.test(whole)) return { do: 'forgetLast' };
  if (/^(?:forget|delete|erase) (?:the )?last (?:thing|one|sentence)(?: (?:i said|i told you))?$/i.test(whole)
    || /^(?:don't|do not) (?:remember|save|keep|record) (?:this|that|it|what i (?:just )?said)$/i.test(whole)
    || /^(?:forget|delete|erase) (?:that|this|what i (?:just )?said)$/i.test(whole)) return { do: 'forgetLast', plain: /^(?:forget|delete|erase) (?:that|this)$/i.test(whole) };
  if (/^(?:forget|delete|erase|clear|wipe)(?: all(?: of)?| every(?: one of)?)?(?: (?:my|your|the))?(?: whole| entire)? memor(?:y|ies)(?: of me)?$|^(?:forget|delete|erase|clear|wipe) (?:everything|all(?: that)?) (?:you (?:know|remember|have)(?: (?:about|on) me)?|i(?:'ve| have)? (?:ever )?(?:said|told you))(?: to you)?$/i.test(whole)) return { do: 'forgetAll' };
  if (/^(?:forget|delete|erase|wipe) all(?: of)? my data$|^(?:delete|clear|erase|wipe) (?:my )?history$/i.test(whole)) return { do: 'forgetAll' };
  if (/^(?:stop|quit) (?:remembering|recording|saving|keeping|logging)(?: what i say| things| me| this)?$|^(?:don't|do not) remember (?:what i say|anything(?: i say)?)(?: any ?more)?$|^(?:turn|switch) (?:off (?:the |your )?memory|(?:the |your )?memory off)$/i.test(whole)) return { do: 'stop' };
  if (/^(?:start remembering(?: what i say)?|remember what i say(?: from now on)?)$/i.test(whole)) return { do: 'start' };
  const t = when(whole, now), s = t.rest.replace(/[.,\s]+$/u, ''), time = t.from === undefined ? {} : { from: t.from, to: t.to };
  if (/^(?:forget|delete|erase) what (?:you (?:know|remember) (?:about|on) me|i(?:'ve| have)? told you)$/i.test(s)) return { do: 'forgetAll' };
  const from = s.match(/^(?:delete|remove|erase|forget) (.+?) from (?:your |the |my )?memory$/i) ?? s.match(/^(?:delete|erase|remove|forget) (?:all )?(?:my |your |the )?memor(?:y|ies) (?:of|about|on) (.+)$/i);
  if (from && !/^(?:it|that|this|everything|all)$/i.test(from[1])) return { do: 'forget', about: from[1], ...time };
  const mine = s.match(/^forget my (.+)$/i);
  if (mine && !/\b(?:timers?|alarms?|reminders?|lists?|notes?|pictures?|photos?|memor(?:y|ies)|history)\b/i.test(mine[1])) return { do: 'forget', about: mine[1], loose: true, ...time };
  let m = s.match(new RegExp(`^(?:forget|delete|erase|remove) (?:everything |all |what )?(?:(?:that )?i(?:'ve| have)? ${SAID}|my (?:words|questions))(?: to you)?(?: (?:about|on|regarding) (.+))?$`, 'i'));
  if (m && (m[1] || time.from !== undefined)) return { do: 'forget', about: m[1] ?? '', ...time };
  m = s.match(/^(?:forget about|(?:forget|delete|erase|remove) everything (?:about|on)) (.+)$/i) ?? s.match(/^[Ff]orget (\p{Lu}[\p{L}'-]+)$/u);
  if (m && !/^(?:it|that|this|me|them|him|her|all|everything)\b|\b(?:timers?|alarms?|reminders?|lists?|pictures?|photos?)\b/i.test(m[1])) return { do: 'forget', about: m[1], loose: true, ...time };
  if (/^what was the last thing i (?:said|told you|asked(?: you)?)$/i.test(s)) return { do: 'recall', about: '', last: true, sure: true };
  m = s.match(/^(?:do you (?:still )?(?:remember|know) )?what (?:was it )?(?:i|we) (?:said|told you|mentioned|talked about|asked(?: you)?)(?: to you)?(?: (?:about|on) (.+))?$/i)
    ?? s.match(/^(?:which|what) (.+?) did (?:i|we) (?:mention|talk about|tell you about)$/i)
    ?? s.match(/^(?:where|when|what time) did i say (?:that )?i (?:put|left|parked|hid|kept)(?: (?:the|my))? (.+)$/i)
    ?? s.match(/^(?:where|when|what time) did i say (?:that )?(?:the |my )?(.+?) (?:was|is|were|are)$/i)
    ?? s.match(/^have i (?:ever )?(?:mentioned|said anything about|told you about) (.+)$/i);
  if (m && !/\bto (?:remember|keep|save)\b/i.test(s)) return { do: 'recall', about: m[1] ?? '', sure: true, ...time };
  // "What was that film called?" is mostly about the answer just given: the memory's only where the person said it
  m = s.match(/^what (?:was|is) that (.+?) (?:called|named)$/i);
  if (m) return { do: 'recall', about: m[1], stated: true, ...time };
  m = s.match(/^do you know who (.+?) is$/i);
  if (m && !/^(?:the|a|an|this|that|my|i)\b/i.test(m[1])) return { do: 'who', name: m[1] };
  m = s.match(/^what (?:do|did) you (?:still )?remember(?: about (?!me$)(.+?))?(?: about me)?$/i);
  if (m) return m[1] ? { do: 'recall', about: m[1], ...time } : { do: 'count' };
  // "what did I ask you to remember" is for the notes
  if (/\bto (?:remember|keep|save)\b/i.test(s)) return null;
  m = s.match(new RegExp(`^(?:what|which)(?: things?| questions?)? (?:did|have) (?:i|we) (?:just |last |already )?${SAID}(?: to you| you| me)?(?: about| (?:about|on|regarding) (.+))?$`, 'i'));
  if (m) return { do: 'recall', about: m[1] ?? '', asked: /\bask/i.test(s), sure: true, ...time };
  m = s.match(new RegExp(`^(?:did|have) i (?:ever )?${SAID}(?: you)?(?: (?:anything|something))? (?:about|on) (.+)$`, 'i'))
    ?? s.match(new RegExp(`^when did i (?:last )?${SAID}(?: you)?(?: (?:about|of))? (.+)$`, 'i'));
  if (m) return { do: 'recall', about: m[1], sure: true, ...time };
  m = s.match(new RegExp(`^(?:what|who|which)(?:'s| is| was| were)(?: the name of)? ${WHICH} (.+?) (?:that |which )?(?:i|we) (?:mentioned|told you about|talked about|said|was talking about|were talking about)(?: (?:before|earlier))?$`, 'i'));
  if (m) return { do: 'recall', about: m[1], sure: true, ...time };
  m = s.match(/^[Ww]ho(?:'s| is| was) ([\p{L}'-]+(?: \p{Lu}[\p{L}'-]+)?)$/u);
  if (m && !/^(?:the|a|an|this|that|my|i|he|she|it|there|here)$/i.test(m[1])) return { do: 'who', name: m[1] };
  return null;
}

const ZH_SAID = '(?:说|讲|提(?:到|过)?|告诉(?:过)?你|跟你说|问(?:过)?你?)';
const ZH_FORMS = Object.fromEntries('記记 說说 這这 個个 問问 憶忆 誰谁 麼么 講讲 週周 關关 於于 廚厨 別别 刪删 閉闭 還还 嗎吗 剛刚 話话 內内 幫帮 過过'.split(' ').map((p) => [...p]));
const simple = (s) => plainZh([...s].map((c) => ZH_FORMS[c] ?? c).join(''));
function zh(text, now) {
  const whole = simple(text.replace(/[.!?。！？\s]+$/u, '').replace(ZH_POLITE, '')).replace(/[啊呀呢]$/u, '');
  if (/^(?:把)?(?:我)?刚才(?:说)?(?:的)?(?:那|这)?(?:个|句|条)?(?:话)?(?:删|删掉|删除|忘掉|忘)了?$|^(?:把)?刚才(?:那|这)(?:个|句|条)(?:话)?(?:别|不要)记(?:了|下来)?$/u.test(whole)) return { do: 'forgetLast' };
  const of = whole.match(/^(?:删掉|删除|忘掉|清除)(?:关于|有关)(.+?)的(?:记忆|记录)$/u);
  if (of) return { do: 'forget', about: of[1] };
  const put = whole.match(/^把(?:我)?(?:说过的|说的)?(?:关于|有关)(.+?)(?:的)?(?:话|事情?|内容|东西)?(?:都)?(?:删掉|删除|忘掉|删了)$/u);
  if (put) return { do: 'forget', about: put[1] };
  if (/^(?:别|不要|不用)(?:记|记住|保存)(?:这个|这句|这条|它|刚才的|我刚才说的)(?:话)?$|^(?:忘掉|忘了|删掉|删除)(?:这个|这句|这条|那句|(?:我)?刚才(?:说)?(?:的)?(?:那|这)?(?:个|句|条)?(?:话)?)$|^别记下来$/u.test(whole)) return { do: 'forgetLast', plain: /^(?:忘掉|忘了|删掉|删除)(?:这个|这句|这条)$/u.test(whole) };
  if (/^(?:把(?:我的|你的)?记忆(?:都|全部)?(?:删掉|删除|清除|清空)|(?:清除|清空|删除|删掉)(?:所有的?|全部的?)?(?:我的|你的)?记忆|(?:忘掉|忘记)(?:所有|全部)?我(?:说过|告诉你)的(?:所有)?(?:话|事))$/u.test(whole)) return { do: 'forgetAll' };
  if (/^(?:别|不要|停止)(?:再)?记(?:住|录)?我(?:说的话|说的)(?:了)?$|^(?:别|不要)(?:再)?(?:记|记住|记录)了$|^停止(?:记忆|记住|记录)$|^(?:关闭|关掉)记忆$/u.test(whole)) return { do: 'stop' };
  if (/^(?:开始)?记住我说的(?:话)?$/u.test(whole)) return { do: 'start' };
  const t = when(whole, now), s = t.rest.replace(/^[，, ]+|[，, ]+$/gu, ''), time = t.from === undefined ? {} : { from: t.from, to: t.to };
  let m = s.match(new RegExp(`^(?:忘掉|忘记|删掉|删除)(?:我)?${ZH_SAID}(?:过|的)*(?:关于|有关)?(.*?)(?:的)?(?:话|事情?|内容|东西)?$`, 'u'));
  if (m && (m[1] || time.from !== undefined)) return { do: 'forget', about: m[1], ...time };
  if (/^(?:忘记|忘了).*(?:了$|哪|什么|多少|几)/u.test(s) && !/我(?:说|讲|提)/u.test(s)) return null;      // "I forgot where ...": a question
  m = s.match(/^(?:忘掉|忘记|删掉|删除)(?:关于|有关)?(.{1,10}?)(?:的(?:内容|事情?|话|东西))?$/u);
  if (m && !/这|那|它|一切|所有|全部|密码|记忆|计时|闹钟|提醒|清单|图片|照片|对话|聊天|刚才/u.test(m[1])) return { do: 'forget', about: m[1], loose: true, ...time };
  if (/^(?:你(?:还)?记得)?我(?:都)?(?:跟你)?(?:说|讲|提)(?:过|了)(?:些)?(?:什么|啥)(?:吗)?$/u.test(s)) return { do: 'recall', about: '', sure: true, ...time };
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

// "... and set a timer": a second wish after one to forget. It is not searched for, and not done: said again, it is.
const THEN = [/,?\s+(?:and then|and also|then|and)\s+(?=(?:set|start|add|put|remind|open|show|make|turn|give|what|how|tell)\b)/i,
  /[，,]?\s*(?:然后|然後|顺便|順便|并且|並且|还有|還有|再)(?=.*(?:定|设|設|打开|打開|提醒|加|开始|開始|告诉|告訴))/u];
// ... and one to forget after another order: "set a timer and forget that"
const AFTER = [/,?\s+(?:and then|and also|then|and)\s+(?=forget\b)/i, /[，,]?\s*(?:然后|然後|并且|並且|再)(?=忘)/u];
export function memoryRequest(text, now = Date.now()) {
  for (const then of THEN) {
    const parts = String(text ?? '').split(then);
    if (parts.length < 2) continue;
    const first = one(parts[0], now);
    if (first && ['forget', 'forgetLast', 'forgetAll'].includes(first.do)) return { ...first, more: true };
  }
  for (const then of AFTER) {
    const parts = String(text ?? '').split(then);
    const last = parts.length > 1 ? one(parts.at(-1), now) : null;
    if (last && ['forget', 'forgetLast', 'forgetAll'].includes(last.do)) return { ...last, more: true, after: true };
  }
  return one(text, now);
}
function one(text, now) {
  const said = String(text ?? '').trim();
  if (!said || said.length > 500) return null;
  return isChinese(said) ? zh(said, now) : en(said, now);
}
/** Said so that it is not remembered: "Don't remember this, ..." */
// Said anywhere in the sentence: leaving a harmless one out costs little, keeping one that was not to be kept a lot.
export const notToKeep = (text) => /^\s*(?:别|別)(?:记|記)\s*[，,：:]|^\s*(?:please )?(?:don't|don’t|do not) (?:remember|save|keep|record)\s*[:,]|\b(?:this|it) is (?:just )?between (?:us|you and me)\b|\b(?:don't|don’t|do not|never) (?:remember|save|keep|record|store|write|note|log) (?:(?:any|all) of (?:this|that|it)\b|(?:this|that|it) down\b)|\bkeep (?:this|that|it) (?:between us|to yourself)\b|\bforget (?:that )?i (?:ever )?said (?:this|that|it)\b|\bstop (?:saving|recording|keeping|logging) what i say\b|^\s*(?:please )?(?:forget everything|(?:delete|clear|erase) (?:my |the )?history)\b|(?:这个|這個|这话|這話|这句|這句)(?:话)?(?:别|別|不要|不用)(?:记|記)|不要[记記][录錄]|(?:别|別|不要)把[^。，]{0,6}(?:记|記)(?:下来|下來)|把?(?:刚才|剛才)(?:说|說)的(?:话)?(?:删|刪)|\boff the record\b|\b(?:don't|don’t|do not) (?:remember|save|keep|record|store|note|log|write down) (?:this|that|it)\b|(?:别|別|不要|不用)(?:记|記|记住|記住|保存|记录|記錄)(?:下来|下來)?(?:这|這|下|了)|私下[说說]/i.test(text);
/** A sentence that asks something to be forgotten or stopped: never itself remembered, found or not. */
export const isMemoryOrder = (text) => ['forget', 'forgetAll', 'forgetLast', 'stop', 'start'].includes(memoryRequest(text)?.do);
