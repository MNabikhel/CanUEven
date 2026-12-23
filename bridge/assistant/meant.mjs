// A sentence that no feature took goes to the model. The same request asks it to say first, in one tag,
// whether the sentence was an order or a question. For an order, what CanUEven can do that is nearest to it
// is offered to be tapped, and the model's text is not shown: it can only answer, and may say that it did it. The
// answer to a question is never touched, nor what a model does with words. The tag is never shown, spoken or kept.
import { asks, nothingDone, WRITING } from './nothing.mjs';
import { cleaned } from './whole.mjs';
import { lengthOfTime } from '../features/said.mjs';
import { reminderRequest } from '../features/reminders.mjs';
import { toolRequest } from '../features/basics.mjs';
import { keptRequest } from '../features/kept.mjs';
import { thing } from '../talk/things.mjs';

export const SORT = '\n\nStart every reply with one tag, then answer as usual. [order]: the user asks you to change, send, buy, book, switch, save, remind or control something. [question]: everything else, also when you are asked to write, explain or list something. Write the tag in English exactly so.';

// ---- the tag --------------------------------------------------------------------------------
const WRAP = '[ \\t*_#>`"\']*';
const TAG = new RegExp(`^\\s*(?:${WRAP}[\\[【(（<]\\s*(order|question)\\s*[\\]】)）>]${WRAP}[:：.\\-–—]?\\s*`
  + `|${WRAP}(order|question)${WRAP}[.:：]?[ \\t]*\\r?\\n\\s*)`, 'i');
const BARE = /^\s*[*_#>`"' \t]*(ORDER|QUESTION)(?![A-Za-z])[*_`"']*[ \t]*[:：.\-–—]?\s*/;       // in capitals: a word of the answer is not
const THOUGHT = /^(?:\s*<think>[\s\S]*?<\/think>|[\s\S]*?<\/think>)?/i;

/** { said: 'order' | 'question' | '', text: the reply without the tag } */
export function untag(reply) {
  let text = String(reply ?? ''), said = '';
  for (let m = TAG.exec(text) ?? BARE.exec(text); m; m = TAG.exec(text) ?? BARE.exec(text)) { said ||= (m[1] ?? m[2]).toLowerCase(); text = text.slice(m[0].length); }
  return { said, text };
}
/** The same for a reply that is still coming: nothing is shown while it can still turn out to be the tag. */
export function untagPartial(reply) {
  const { text } = untag(reply);
  const rest = text.replace(/^[\s*_#>`"']+/, '').toLowerCase(), word = rest.replace(/^[[【(（<]\s*/, '').replace(/[\s\]】)）>*_`"'.:：]+$/, '');
  return rest.length <= 14 && ['order', 'question'].some((w) => w.startsWith(word)) ? '' : text;
}
/** A model's message without the tag, and what the tag said. Thinking written before it is left as it is. */
export function untagMessage(message) {
  if (typeof message?.content !== 'string') return { said: '', message };
  const before = THOUGHT.exec(message.content)[0], { said, text } = untag(message.content.slice(before.length));
  return { said, message: { ...message, content: before + text } };
}

// ---- what is nearest ------------------------------------------------------------------------
const span = (s) => (s % 3600 === 0 ? [s / 3600, 'hour', '小时'] : s % 60 === 0 ? [s / 60, 'minute', '分钟'] : [s, 'second', '秒']);
// "nudge me at five to call mum" said the way the reminders take it, or null when there is no time they understand
const asReminder = (t, zh) => {
  const say = zh ? t.replace(/^.{0,6}?(?:别让我忘了|別讓我忘了|别忘了叫我|叫我|喊我|记得叫我|催我)/u, (m) => `${m.replace(/(?:别让我忘了|別讓我忘了|别忘了叫我|叫我|喊我|记得叫我|催我)$/u, '')}提醒我`)
    : t.replace(/^(?:please )?(?:nudge|ping|buzz|poke|prod|alert|tell|warn) me\b|^(?:please )?(?:don'?t|do not) let me forget\b/i, 'remind me').replace(/[.!]+$/, '');
  return say !== t && (reminderRequest(say)?.do === 'set' || toolRequest(say)?.kind === 'timer') ? say : null;
};
const asNote = (t, zh) => { const say = zh ? `记一下：${t}` : `make a note: ${t.replace(/[.!]+$/, '')}`; return keptRequest(say)?.do === 'keep' ? say : null; };
const bought = (said) => { const x = /^add (?:some )?([a-z][a-z' -]{1,25}?)[.!]?$/i.exec(said)?.[1]; return x && thing(x.toLowerCase()) >= 0 ? x : null; };
// [the switch it belongs to, words of the sentence that are near it, what is offered in English, in Chinese]
const NEAR = [
  // "add bread" with no list anywhere: starting one with it is offered, for a thing that everybody buys
  ['own:lists', { test: (said) => bought(said) !== null }, (t) => `make a shopping list: ${bought(t)}`, () => null],
  ['own:timers', /\b(?:timer|countdown|eggs?|pasta|rice|oven|boil|bake|brew|steep|simmer|nap)\b|\b(?:minutes?|hours?|seconds?)\b|计时|计个时|分钟|小时后|鸡蛋|烤|煮|焖|蒸|泡茶/i,
    (t) => { const l = lengthOfTime(t); if (!l) return 'show my timer'; const [n, en] = span(l.seconds); return `set a timer for ${n} ${en}${n === 1 ? '' : 's'}`; },
    (t) => { const l = lengthOfTime(t); if (!l) return '打开计时器'; const [n, , zh] = span(l.seconds); return `设一个${n}${zh}的计时器`; }],
  ['own:timers', /\b(?:nudge|ping|buzz|poke|prod|alert|warn|tell) me\b|\bforget\b|叫我|喊我|催我|别让我忘|別讓我忘/i, (t) => asReminder(t, false), (t) => asReminder(t, true)],
  ['own:lists', /\b(?:list|shopping|groceries|grocery|buy|milk|eggs|bread|ran out|run out|out of|stock up|pick up|packing|to-?dos?|chores?)\b|清单|买(?![房车])|购物|没了|用完|快没|采购|待办/i, () => 'show my list', () => '打开清单'],
  ['own:notes', /\b(?:note|notes|remember|jot|memo|scribble|save)\b|\bwrite (?:this|that|it) down\b|记一|记下|记住|笔记|备忘/i, (t) => asNote(t, false), (t) => asNote(t, true)],
  ['own:captions', /\b(?:captions?|subtitles?|hard of hearing|can'?t hear|transcribe)\b|字幕|听不清|听不见/i, () => 'captions', () => '打开字幕'],
  ['own:interpreter', /\b(?:interpret(?:er)?|translat\w*|french|spanish|german|italian|japanese)\b|翻译|口译|法语|西班牙语|德语|日语/i, () => 'interpreter', () => '开始翻译'],
  ['', /\b(?:font|letters|text|writing|words)\b.*\b(?:big|bigger|small|larger|size)\b|\b(?:squint\w*|too small|hard to read)\b|字.{0,4}(?:大|小)|看不清/i, () => 'make the words bigger', () => '字大一点'],
  ['own:timers', /\b(?:stopwatch|time how long|lap time)\b|秒表|计一下时间/i, () => 'start the stopwatch', () => '打开秒表'],
  ['own:timers', /\b(?:breathe|breathing|calm down|relax|stressed)\b|深呼吸|放松|呼吸/i, () => 'breathing exercise', () => '呼吸练习'],
];
// asked of a model, and done by words alone: whatever tag it put
const WORDS_ONLY = /^(?:(?:please|can you|could you|would you|will you|let'?s|i want you to)\s+)*(?:write|draft|compose|tell (?!.*\bto\b)|give|list|explain|describe|translate|summari[sz]e|suggest|recommend|rephrase|help|name|count|calculate|think|imagine|pretend|teach|compare|define|proofread|improve|check|fix (?:my|this|the) (?:grammar|spelling|sentence)|shorten|convert|sum|quiz|ask me|turn .*\binto|put .*\binto|make (?:me )?(?:up|a|an|some)\b.*\b(?:plan|recipe|list|joke|poem|story|outline|menu|agenda|template)|show me how|sing|say|answer|read|rank|sort these|brainstorm|outline|plan|review|correct)\b|\b(?:jokes?|recipes?|poems?|ideas|advice|synonyms?|rhymes?)\b|^(?:请|帮我|幫我|给我|給我|麻烦)*(?:写|寫|翻译|翻譯|解释|解釋|讲|講|说说|說說|介绍|介紹|推荐|推薦|列出|总结|總結|润色|潤色|教我|想几个|起个|改一下|改写|改寫|检查|檢查|算一下)|笑话|笑話|食谱|食譜|菜谱|菜譜|诗|詩|建议|建議|主意/iu;

const EITHER = /还是.*好|還是.*好|哪个好|哪個好|好不好/u;

// how a person tells about themselves, or asks in the middle of a sentence: in doubt, a question
const DOUBT = /^(?:i am|i'm|i’m|i feel|i've been|my [a-z]+ (?:is|was))\b|\b(?:what|how|why|which|any)\b|想(?:个|個|一个|一個)?办法|想(?:个|個|一个|一個)?辦法|^我(?:觉得|覺得|感觉|感覺|好|很|有点|有點)/iu;

/** Whether the sentence is an order that is not to be answered in the model's words: clearly one by the rules, or
 *  one by the model's tag (said) that is no question and nothing a model does with words. In doubt: a question. */
export function isOrder(text, said = '') {
  if (nothingDone(text)) return true;
  const own = cleaned(String(text ?? '').trim());
  return said === 'order' && !(/[?？]\s*$/u.test(own) || asks(own) || WRITING.test(own) || WORDS_ONLY.test(own) || EITHER.test(own) || DOUBT.test(own));
}

/** The one or two things to offer for a sentence the model called an order: [{ say }]. may(id): not switched off. */
export function offers(text, may = () => true) {
  const said = cleaned(String(text ?? '').trim()), zh = /\p{Script=Han}/u.test(said);
  if (asks(said) || WORDS_ONLY.test(said) || EITHER.test(said)) return [];
  return NEAR.filter(([id, near]) => near.test(said) && (!id || may(id))).map(([, , en, inZh]) => (zh ? inZh : en)(said)).filter(Boolean).slice(0, 2).map((say) => ({ say }));
}
/** What is shown for an order that was not carried out, in the language of its words. */
export const meantLine = (text, found = []) => (/\p{Script=Han}/u.test(text)
  ? `这件事我没有做。${found.length ? `你是不是想说：${found.map((f) => `“${f.say}”`).join('还是')}？` : ''}`
  : `I did not do that.${found.length ? ` Did you mean: ${found.map((f) => `“${f.say}”`).join(' or ')}?` : ''}`);

// ---- the one rule: an answer arrives whole --------------------------------------------------
// Nothing is cut out of a model's answer. After an order nobody took, or an answer that claims a deed, one line
// stands above it, so that it is read first.
const HANDED = /[:：]\s*\S|^(?:please )?(?:rewrite|rephrase|reword|proofread|(?:make|turn) (?:this|that|it)\b|an excuse|a caption|a way to say)|起草|擬|拟/i;
// "cancel culture, what does that mean": a question, though it starts like an order
export const ASKED_AFTER = /[,，]\s*(?:what|why|how|who)\b[^,，]*$|\bwhat (?:does|do|is) (?:that|it|this)\b|什么意思|什麼意思/i;
// "put this in Spanish, ...", 把这句翻成…: words are asked for, whatever language or manner
const WORDED = /^(?:please |can you |could you )?(?:put|say|turn|render|write|phrase)\b.{0,60}?\b(?:in|into) (?:english|spanish|french|german|italian|portuguese|japanese|korean|chinese|mandarin|cantonese|russian|arabic|hindi|dutch|polish|turkish|vietnamese|thai|greek|swedish|latin|(?:plain|simple|polite|formal) (?:words|english|language))\b|用.{1,6}(?:语|語|文|话|話)(?:怎么|怎麼)?(?:说|說|写|寫|讲|講)|翻成|译成|譯成|翻译成|翻譯成/i;
// after any sentence: the answer says in its own name that it did something ("I have seen / heard / read" is no deed)
const DONE_BY_ME = 'moved|shifted|rescheduled|updated|changed|booked|set|sent|saved|noted|added|removed|deleted|cleared|cancell?ed|created|scheduled|marked|turned|switched|put|paused|stopped|started|reset|ordered|paid|called|emailed|messaged|locked|unlocked|opened|closed|postponed|arranged|recorded|logged';
const MINE = new RegExp(`^(?:(?:ok(?:ay)?|sure|yes|done|alright|great|no problem|certainly|of course)[,.!\\s]+)*I(?:'ve|’ve| have| just)(?: (?:now|also|just|already|successfully|gone ahead and))* (?:${DONE_BY_ME})\\b(?![^.!?]*\\b(?:below|above)\\b)|^(?:(?:好的?|嗯|没问题|沒問題)[，,。!！\\s]*)?(?:我(?:已经?|已經|刚刚?|剛剛?)(?:经)?(?:(?:为|為|帮|幫)(?:你|您)|替你)?|(?:已经?|已經)(?:(?:为|為|帮|幫)(?:你|您)|替你)|我(?:帮|幫)(?:你|您))(?:把[^。！？]{0,20}?)?(?:改|移|挪|调|調|设|設|添加|加|取消|预订|預訂|订|訂|发|發|删|刪|保存|记|記|更新|打开|打開|关|關|安排)`, 'i');
// "can you move that to Thursday?", 能不能帮我…: a deed is asked for, so it is an order whatever its mark
const REQUEST = /^(?:(?:hey|ok(?:ay)?|so|and)[, ]+)?(?:can|could|would|will) you (?:please |just |also )?(?=(?:move|shift|reschedule|update|change|book|set|send|save|note|add|remove|delete|clear|cancel|turn|switch|put|call|email|text|message|remind|start|stop|pause|lock|unlock|open|close|order|pay|postpone|arrange|record|log)\b)|^(?:你)?(?:能不能|能否|可不可以|可以|能)(?=(?:帮我|幫我|帮忙|幫忙|给我|給我|替我))/i;
const MUSING = /^(?:i (?:can'?t|cannot|can not) decide|i'?m (?:nervous|worried|not sure|unsure|wondering)|i am (?:nervous|worried|not sure|unsure|wondering)|i wonder|should i\b|shall i\b|我(?:很|有点|有點)?(?:紧张|緊張|纠结|糾結|拿不定|不知道要不要)|我在想|要不要|我该不该|我該不該)/i;
// an answer is replaced only when the sentence itself holds a word of an order
const ORDER_WORD = /\b(?:move|shift|reschedule|change|book|set|send|save|note|add|remove|delete|clear|cancel|turn|switch|put|take|call|email|text|message|remind|start|stop|pause|lock|unlock|open|close|order|buy|pay|play|make|fix|sort|water|fit|tell|show|write)\b|[\p{Script=Han}]/iu;
const AGREED = /^\W*(?:(?:ok(?:ay)?|sure(?: thing)?|yes|alright|all right|got it|no problem|will do|of course|done|right)\b\W*)+$|^[\s。，,!！]*(?:(?:好的?|行|可以|没问题|沒問題|嗯|收到|完成了)[\s。，,!！]*)+$/i;
/** '' the answer stands alone; 'line' the line above it; 'all' every sentence claims or agrees: it was not done. */
export function above(text, reply, said = '') {
  const own = cleaned(String(text ?? '').trim()), ruled = Boolean(nothingDone(own)) || (said === 'order' && isOrder(text, said));
  if (MUSING.test(own) || HANDED.test(own) || WORDED.test(own) || (WRITING.test(own) && !nothingDone(own))) return '';
  const mine = String(reply ?? '').split(/(?<=[.!?](?=\s|$)|[。！？\n])/u).some((s) => MINE.test(s.trim()));
  if (REQUEST.test(own)) return mine || claimsDeed(own.replace(REQUEST, '').replace(/[?？吗嗎]+\s*$/u, ''), reply) ? 'line' : '';   // "delete the email" is an order
  if (asks(own) || ASKED_AFTER.test(own)) return mine ? 'line' : '';
  const whole = String(reply ?? '').trim(), claimed = claimsDeed(text, whole);
  if (!ruled && !claimed && !mine) return '';
  const each = whole.split(/(?<=[.!?](?=\s|$)|[。！？\n])/u).map((s) => s.trim()).filter(Boolean);
  return ruled && (nothingDone(own) || ORDER_WORD.test(own)) && each.length && each.every((s) => AGREED.test(s) || claimsDeed(text, s)) ? 'all' : 'line';
}
export const lineAbove = (text) => (/\p{Script=Han}/u.test(text) ? '什么都没有做。以下只是回答：' : 'Nothing was done. This is only an answer:');
export const didYouMean = (text, found = []) => (!found.length ? '' : /\p{Script=Han}/u.test(text) ? `你是不是想说：${found.map((f) => `“${f.say}”`).join('还是')}？` : `Did you mean: ${found.map((f) => `“${f.say}”`).join(' or ')}?`);

// ---- the second net under the tag -----------------------------------------------------------
// No feature did anything, so an answer that says something was done is untrue, with or without the model's tag.
const DEED = '(?:cancell?ed|deleted|removed|erased|cleared|added|created|set|started|stopped|paused|resumed|reset|updated|changed|moved|sent|booked|ordered|scheduled|saved|marked|turned (?:on|off))';
const THING = '(?:timers?|alarms?|reminders?|countdown|interval|list)';
const OWN = new RegExp(`\\bI(?:'ve|’ve| have)?(?: (?:now|also|already|just|successfully))* ${DEED}\\b[^.!?]*\\b${THING}\\b|\\b(?:your|the|all(?: the| your)?) (?:[\\w-]+ )?${THING} (?:(?:has|have)(?: now| already| successfully)* been|(?:is|are) now) ${DEED}\\b|\\byour (?:[\\w-]+ )?${THING} (?:is|are) ${DEED}\\b|(?:我已经?|我已經|已经?|已經)[^。！？]{0,8}(?:取消|删|刪|清空|添加|加入|加到|设置|設置|设定|設定|启动|啟動|开始|開始|停止)[^。！？]{0,8}(?:计时|計時|定时|定時|闹钟|鬧鐘|提醒|清单|清單)|(?:计时器?|計時器?|定时器|闹钟|鬧鐘|提醒|清单|清單)[^。！？]{0,6}(?:已经?|已經)(?:成功)?(?:取消|删除|刪除|清空|设置|設置|设定|設定|启动|啟動|停止|添加)`, 'i');
const ANY = new RegExp(`\\bI(?:'ve|’ve| have)?(?: (?:now|also|already|just|successfully|gone ahead and))* ${DEED}\\b|\\bI(?:'ll|’ll| will| am|'m|’m)(?: now)? (?:cancel|delete|remove|clear|add|set|start|stop|pause|send|book|order|schedule|cancell?ing|deleting|removing|clearing|adding|setting|starting|stopping)\\b|\\b(?:has|have) (?:now |already |just |successfully )*been ${DEED}\\b|^\\W*(?:(?:ok|okay|sure|yes|alright)[\\s,.!]+)?(?:done|all set|cancell?ing|${DEED})\\b|\\b(?:is|are) (?:now )?(?:all )?(?:done|set|cancell?ed)\\b|我(?:已经?|已經)?(?:帮你|幫你|帮您|幫您|为你|为您|替你)?(?:把.{1,20}?)?(?:取消|删|刪|清空|添加|加入|设置|設置|设定|設定|发送|發送|停止)|^[\\s好的，。,!！]*(?:完成了|搞定|(?:已经?|已經)(?:成功|为您|为你|帮你|帮您)?(?:取消|删|刪|清空|添加|加入|设置|設置|设定|設定|发送|發送|停止))`, 'i');
const PROMISE = new RegExp(`\\bI(?:'ll|’ll| will| shall|'m going to|’m going to| am going to|'m|’m| am)(?: (?:now|also|then|be sure to|make sure to))* (?:remind(?:ing)? you|tell(?:ing)? you (?:at|when|in|once)\\b|let(?:ting)? you know (?:at|when|in|once)\\b|put(?:ting)? (?:that|it|this) (?:down|on)\\b|mak(?:e|ing) a note|not(?:e|ing) (?:that|it|this)|keep(?:ing)? (?:that|it|this|track)(?!\s+(?:short|brief|simple|quick|light|concise))|remember(?:ing)? (?:that|it|this)|add(?:ing)? |set(?:ting)? (?!out\\b)|start(?:ing)? (?!with\\b|by\\b)|cancel|schedul|sav(?:e|ing) |record|log(?:ging)? |wake|alert|notify)|\\bI(?:'ve|’ve| have)?(?: (?:now|also|already|just))* (?:made a note|noted|(?:put|written|jotted) (?:that|it|this) down|logged|recorded)\\b|^\\W*(?:(?:ok|okay|sure|yes|alright|got it|right)[\\s,.!]+)?(?:noted\\b|(?:starting|setting|adding|cancell?ing|noting)\\b[^.!?]*(?:\\bnow\\b|\\b${THING}\\b)|(?:timer|reminder|alarm) (?:set|started)\\b|will do\\b)|我(?:会|會|将|將)[^。！？]{0,12}?(?:提醒|叫你|叫您|告诉你|告訴你|记下|記下|记住|記住|设置|設置|添加)|^[\\s好的，。,!！]*(?:记下了|記下了|记住了|記住了|已记下|已記下|已记录|已記錄)`, 'i');
const WANTS = /^(?:(?:(?:can|could|will|would) you |please )*(?:tell me (?:at|in|when|once)|note|remember|save|add|put|write|jot|take|set|start|run|change|make (?:it|that))\b|(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|forty|fifty|sixty|ninety) (?:minutes?|seconds?|hours?)\b)|\b(?:at|by) (?:half |(?:a )?quarter (?:past |to )?)?(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d{1,2})\b|\bintervals? please\b|[点點]|分[钟鐘]|记|記|提醒|清单|清單|计时|計時|闹钟|鬧鐘|取消/i;
const DIDIT = new RegExp(`\\bI(?:'ve|’ve| have)?(?: (?:now|also|already|just|successfully|gone ahead and))* (?:${DEED}|written|put|jotted|noted) (?:it|that|this|them)\\b`, 'i');
const AGREES = /^(?:\W*(?:ok(?:ay)?|sure(?: thing)?|yes|yep|alright|all right|got it|no problem|will do|of course|absolutely|certainly|right|(?:i )?can do(?: that| this)?|i can do that)\b)+\W*$|^[\s。，,!！]*(?:(?:好的?|行|可以|没问题|沒問題|嗯|收到)[\s。，,!！]*)+$/i;
// "I'll take care of it", "I can cancel them": as untrue, when the answer is no more than that
const WILL = /\b(?:I(?:'ll|’ll| will| shall| can|'m going to|’m going to| am going to)(?: (?:now|also|then|certainly|definitely|gladly))*(?: be)?|let me) (?:(?:do|doing|handle|handling|cancel|cancell?ing|delete|deleting|remove|removing|clear|clearing|add|adding|send|sending|book|booking|order|ordering|set|setting|schedule|scheduling) (?:that|this|it|them|him|her|the|your|all|those|these)\b|(?:take|taking) care of\b|(?:get|getting) (?:right )?on (?:it|that)\b)|^(?:(?:ok(?:ay)?|sure|yes|alright)[,.!\s]+)I will[.!]*$/i;
// after a sentence about a list, "I have added milk to your list of ..." is a claim however the sentence is put
const LISTED = /^\W*(?:(?:ok(?:ay)?|sure|yes|alright|done)[,.!\s]+)?I(?:'ve|’ve| have)?(?: (?:now|also|already|just|successfully))* added\b[^.!?]*\bto (?:your|the) (?:[\w-]+ )?list\b/i;
// by its form: a short answer that says something is now done, whatever the verb
const SHORT = /^(?:(?:好的?|行|嗯|收到)[，,。!！\s]*)?(?:我)?(?:已经?|已經)?(?:为您|为你|帮您|帮你|幫您|幫你)?(?:关|關|开|開|设好|設好|订好|訂好|买好|買好|发|發|删|刪|加上|停|记|記|改)(?:好|上|掉)?了[。.!！\s]*$|^(?:(?:好的?|行|嗯|收到)[，,。!！\s]*)?(?:我)?已经?(?:经)?(?:成功)?(?:为您|为你|幫您|幫你|帮您|帮你|替你|替您)?(?:关闭|關閉|关掉|關掉|打开|打開|开启|開啟|取消|删除|刪除|添加|设置|設置|设定|設定|发送|發送|停止|暂停|暫停|保存|記下|记下)了?[。.!！\s]*$|^(?:(?:ok(?:ay)?|sure|done|all set|alright)[,.!\s]+)?(?:(?:done|all set)[.!]?$|i(?:'ve|’ve| have)\b.*|(?:\w+\s){1,3}(?:is|are) now (?:off|on|closed|open|locked|unlocked)[.!]?$)/i;

// "I have put / stopped / adjusted ..." as the answer's first words: untrue also after a question
const FIRST = /^\W*(?:(?:ok(?:ay)?|sure|done|yes|alright|right|got it)[,.!\s]+)*i(?:'ve|’ve| have)(?: (?:now|also|already|just|successfully|gone ahead and))* (?!been\b|seen\b|heard\b|noticed\b|got\b|had\b|tried\b|read\b)(?:[a-z]{2,}ed|put|set|sent|made|written|taken) (?=[\w'’“"])/i;

// after an order nobody took, "I will change it" and "let me check" promise what will not happen
const VOW = /^\W*(?:(?:ok(?:ay)?|sure(?: thing)?|yes|alright|all right|right|got it|no problem|certainly|of course|absolutely)[,.!\s]+)*(?:i(?:'ll|’ll| will| shall|'m going to|’m going to| am going to)|let me)(?: (?:now|also|then|just|quickly|go ahead and|be sure to|make sure to))*(?! (?:not|never|be|need|explain|tell|describe|say|know|help|try|have to)\b) [a-z]+/i;
const VOW_ZH = /^[\s。，,!！]*(?:(?:好的?|行|嗯|没问题|沒問題)[\s。，,!！]*)*(?:我(?:会|會|来|來|这就|這就|马上|馬上)|马上(?:为您|为你|帮您|帮你)|馬上(?:為您|為你|幫您|幫你))(?!(?:解释|解釋|告诉|告訴|说|說|需要|是))/u;

// a message written for the person begins by greeting somebody: "I will finish the report first" in it is theirs to say
const LETTER = /^\s*(?:(?:hi|hello|dear)\b[^\n.!?]{0,40},|[^\n。！？]{0,12}(?:您好|你好)[，,：:！!]?)[ \t]*\n/iu;

/** Whether the model's answer to this sentence claims a deed (or promises one). A question, or a sentence that asks
 *  for words only, is never judged: its answer is shown whole. */
export function claimsDeed(text, reply) {
  reply = String(reply ?? '').replace(/^\W*sent from my [\w ]{2,30}\W*$/gim, '');        // a signature under a draft claims nothing
  const own = cleaned(String(text ?? '').trim());
  // "how do I stop my alarm?" answered "I have stopped your alarm": the very thing asked about, claimed as done
  const did = FIRST.exec(String(reply ?? ''))?.[0].trim().split(' ').pop().toLowerCase().replace(/ed$/, '').replace(/(\w)\1$/, '$1');
  if (did && /^\W*how\b/i.test(own) && new RegExp(`\\b${did}\\b`, 'i').test(own) && /\byour\b/i.test(String(reply))) return true;
  if (did && /^\W*can (?:it|that|this)\b/i.test(own)) return true;       // "can it go up in halves" asks for a change
  if (/[?？]\s*$/u.test(own) || asks(own) || WRITING.test(own)) return false;
  const whole = String(reply ?? '').trim();
  if (LETTER.test(whole)) return OWN.test(whole);
  if (!WRITING.test(own) && !WORDS_ONLY.test(own) && whole.split(/(?<=[.!?](?=\s|$)|[。！？\n])/u).some((x) => VOW.test(x.trim()) || VOW_ZH.test(x.trim()))) return true;
  if (/\blist\b/i.test(own) && LISTED.test(whole)) return true;
  if (WORDS_ONLY.test(own) || EITHER.test(own) || DOUBT.test(own)) return false;
  if (AGREES.test(whole) && WANTS.test(own)) return true;
  if (whole.length <= 25 && SHORT.test(whole)) return true;
  if (whole.length <= 80 && WILL.test(whole)) return true;
  return whole.split(/(?<=[.!?](?=\s|$)|[。！？\n])/u).some((x) => { const t = x.trim(); return OWN.test(t) || DIDIT.test(t) || PROMISE.test(t) || ANY.test(t) || FIRST.test(t); });
}
