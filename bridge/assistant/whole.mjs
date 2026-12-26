// What is settled about a whole sentence before any part of it is done: is it only asking, and was something in it
// taken back? Both are about the sentence as one, so no feature may see a half of it first.

import { lengthOfTime, NUMBER } from '../features/said.mjs';
import { ways } from './split.mjs';
import { asRemind } from '../talk/again.mjs';

const ORDER = 'set|start|add|put|move|remove|clear|give|stop|cancel|remind|open|tick|delete';

// ---- the one cleaning step, at the very front -------------------------------------------
// Polite openings come off, at the start and before every further part, so that every rule sees the bare order.
const BEFORE = '(?<=^|[,;.!?]\\s*|\\b(?:and|then|also|plus)\\s+)';
const DOES = `(?:${ORDER}|stick|throw|chuck|pop|wake|pause|resume)\\b`;
// "would you mind adding milk", and "put bread on my to-do list" as the to-do list is asked for, connected or not
const MINDING = new RegExp(`${BEFORE}(?:would|do) you mind (add|sett|start|putt)ing\\b`, 'gi');
const TODO = new RegExp(`${BEFORE}(?:put|stick|throw|chuck|pop|jot) ((?:(?!\\b(?:and|then)\\b)[^,.;])+?) (?:on|onto|in|into) (my|the) (to-?\\s?do list)\\b`, 'gi');
const OPENING = new RegExp(`${BEFORE}(?:(?:(?:can|could|would|will) you(?= (?:please|kindly|go ahead))|please|kindly|go ahead and|i(?: also| really| just)? (?:need|want|would like)(?: for)? you to|i'd (?:also )?like you to)[ ,]+)+(?=${DOES}|give me\\b)`, 'gi');
const GIVE = new RegExp(`${BEFORE}give me (?:another )?(?=\\S)`, 'gi');
const ZH_AT = '(?<=^|[,，。；;！!]\\s*|然后|然後|再|并且|並且|并|並|同时|同時)';
const ZH_OPENING = new RegExp(`${ZH_AT}(?:(?:请|請|麻烦|麻煩|劳驾|勞駕)(?:你|您)?|我(?:现在|現在)?(?:需要|想要?|要)(?:让|讓|请|請)?(?:你|您)|(?:帮|幫)(?:我|忙)(?:一下)?)+(?=设|設|定|开|開|打开|打開|把|加|添|提醒|计时|計時|给我|給我|在|往|记|記|停|取消|暂停|暫停|继续|繼續|显示|顯示|做|列|写|寫|帮我|幫我)`, 'gu');
const ZH_GIVE = new RegExp(`${ZH_AT}(?<!再)(?:给|給)我(?!一(?:分|秒))(?=(?:[一二两兩三四五六七八九十半\\d]+)(?:个|個)?半?(?:分钟|分鐘|秒钟|秒鐘|秒|小时|小時|钟头)(?:\\s*$|\\s*[，,。！!]\\s*(?:$|然后|然後|把|再|并|並)|然后|然後))`, 'gu');
/** "Give me ten minutes (for the pasta)" is a timer; "give me a minute" is "hang on", "give me five minutes of ..." neither. */
function given(s) {
  return s.replace(GIVE, (all, at, whole) => {
    const rest = whole.slice(at + all.length), t = lengthOfTime(rest);
    if (!t || rest.slice(0, t.from).replace(/^about /i, '')) return all;
    const after = rest.slice(t.to);
    if (/^\s+(?:for|to)\s+(?:it|that|this|them)\b/i.test(after)) return all;
    if (!/^(?:\s*$|\s*[,.;!?]|\s+(?:for|on|to|and|then|now|please|plus)\b)/i.test(after)) return all;
    if (/^(?:an?|one) (?:minute|second|sec|moment|min|mo)s?$/i.test(rest.slice(t.from, t.to)) && !/^\s+(?:for|on)\b/i.test(after)) return all;   // "give me a sec" is "hang on"
    return /^\s+to\s/i.test(after) ? 'remind me in ' : 'set a timer for ';
  });
}
// Two orders said in one breath, a timer and a line for a list, get the comma that was not heard: else one order
// swallows the other as its name or its line.
const ZH_TIMED = '(?:计时器|計時器|定时器|定時器|分钟|分鐘|秒钟|秒鐘|秒|小时|小時|钟头)';
const ZH_LISTS = '(?:清单|清單|列表)';
const ZH_PUT = `(?:(?:把|将|將)[^，,。；]{1,30}?(?:加到|加入|放到|放进|放進|添加到)|(?:添加|加)[^，,。；分秒]{1,30}?(?:到|进|進))[^，,。；]{0,6}?${ZH_LISTS}`;
const ZH_RUN_ON = [new RegExp(`((?:计时|計時|定时|定時|倒计时)[^，,。；]{0,14}?${ZH_TIMED}|${ZH_TIMED}的?(?:计时|計時|定时|定時|倒计时)器?)(?=(?:再)?${ZH_PUT})`, 'gu'),
  new RegExp(`((?:加到|加入|放到|添加到)[^，,。；]{0,6}?${ZH_LISTS}(?:里|裡|中|上)?)(?=(?:再)?(?:提醒我|(?:设|設|定|开|開)?(?:一)?(?:个|個)?[^，,。；]{0,8}?(?:计时|計時|定时|定時|倒计时)))`, 'gu')];
const A_LIST = '(?:to|on) (?:my|the) (?:[\\w-]+ )?list';
const RUN_ON = [new RegExp(`(\\btimer (?:for )?[\\w-]+(?: and a half)? (?:minutes?|hours?|seconds?))\\s+(?=(?:add|put) [^,.;]+? ${A_LIST}\\b)`, 'gi'),
  new RegExp(`(\\b(?:add|put) [^,.;]+? ${A_LIST})\\s+(?=(?:set|start) (?:a|an|another|the) (?:[\\w-]+ ){0,3}timer\\b|remind me\\b)`, 'gi')];

// "six minutes, start six minutes": the length said, and said again with "start"
const SAID_TWICE = /^\s*((?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|ninety) (?:minutes?|mins?|hours?|seconds?))[,.;]? start (?:a |the )?\1[.!\s]*$/i;
// A stutter, as speech-to-text writes it: "add add bread", "put eggs on on the list", 把把牛奶. And "thirty" said with a t or a d.
const STUTTER = /\b(add|put|set|start|stop|cancel|delete|remove|clear|take|read|show|make|can|pause|on|to|the|a|my|at|me)(?:,? +\1\b)+/gi;
const THIRTY = /\b((?:at|by) (?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)) (?:turdy|tirdy|tirty|therty)\b/gi;

// "a potato timer for twenty, no, thirty minutes", "a ten no fifteen minute gravy timer": the last time holds. Put right here, so that
// every rule sees one plain order and the name in it, and "no, I said fifteen" after it finds one time and not two.
// Without "minutes" the second number stands alone: "no two eggs" and "actually a potato timer" are no times.
const A_TIMER = /^(?:(?:ok(?:ay)?|hey|um+|uh+|now|please|(?:can|could|would|will) you)[ ,]+)*(?:set|start|put on|make|give me|run) (?:(?:a|an|the|another|my) )?(?=.*\b(?:timer|countdown)\b)/i;
const A_UNIT = '[ -]?(?:hours?|hrs?|minutes?|mins?|seconds?|secs?)\\b';
const FIXED = new RegExp(`(?<![\\w.:])(?:${NUMBER})(${A_UNIT})?(?:[ ,.…]+(?:wait|oh|uh|um|sorry))*[ ,.…]+(?:no|nope|sorry|actually|i mean|i meant|or rather|make (?:it|that))(?:[ ,.…]+(?:no|wait|sorry|actually|i mean|i meant|i said|rather|make (?:it|that)))*[ ,.…]+(${NUMBER})(?![\\w:/])(?:(${A_UNIT})(?! (?:timers?|more|less)\\b)|(?<! an?)(?= *(?:$|[,.!?]|(?:please|instead|for)\\b|(?:[a-z]+ )?(?:timer|countdown)\\b)))`, 'i');
export function timePutRight(text) {
  let s = String(text ?? '');
  if (!A_TIMER.test(s)) return s;
  // "ten, no, twelve, no, fifteen": again for the next one
  for (let n = 0; n < 4; n++) {
    const got = FIXED.exec(s), unit = got?.[3] ?? got?.[1];
    if (!unit) break;
    s = s.slice(0, got.index) + got[2] + unit + s.slice(got.index + got[0].length);
  }
  return s;
}

/** The sentence without what only makes it polite. */
export function cleaned(text) {
  let s = String(text ?? '');
  // only beside something else: a reminder said alone in these words is read as it is (talk/again.mjs)
  const plainly = asRemind(s);
  if (plainly !== s && ways(plainly).length) s = plainly;
  if (/\p{Script=Han}/u.test(s)) return ZH_RUN_ON.reduce((t, r) => t.replace(r, '$1，'), s.replace(/(^|[，,。])把{2,}/gu, '$1把').replace(ZH_OPENING, '').replace(ZH_GIVE, '计时')) || s;
  const plainer = s.replace(/[’‘]/g, "'").replace(STUTTER, '$1').replace(THIRTY, '$1 thirty').replace(MINDING, (all, v) => ({ sett: 'set', putt: 'put' })[v.toLowerCase()] ?? v).replace(OPENING, '').replace(TODO, 'add $1 to $2 $3');
  return RUN_ON.reduce((t, r) => t.replace(r, '$1, '), timePutRight(given(plainer.replace(SAID_TWICE, 'set a timer for $1')))).trim() || s;
}
// ---- the one rule for questions -----------------------------------------------------------
// A sentence that opens as a question carries nothing out, whatever is named in it after the question. "Order, and
// question" is another thing: there the order comes first, and it is done.
const OPENER = /^(?:(?:so|and|but|hey|ok(?:ay)?|um+|uh|well|now|wait)[ ,]+)*/i;
const WHY = /^(?:why(?! (?:don't|not)\b)|how(?! (?:about|much|many|long)\b)|did|does|do (?:i|we|you|they)\b(?! (?:me\b|a favou?r))|should|shall|must|ought|whether|(?:would|will|am) (?:i|we)\b|do you think|is it (?:worth|a good idea|necessary|ok(?:ay)?)\b|would it\b(?! be (?:possible|ok))|tell me (?:whether|if (?:i|we) (?:should|need))\b)/i;
const IS = /^(?:is|are|was|were|has|have)\b/i;
const THING = /\b(?:timers?|alarms?|reminders?|countdown|list)\b/i;
const SECOND = new RegExp(`(?:,|\\band\\b|\\bthen\\b|\\bplus\\b)\\s*(?:(?:and|also|then) )*(?:${ORDER}|stick|throw|chuck|wake|make|create)\\b`, 'i');
const ZH_ADVICE = /^(?:那|请问|請問)?(?:(?:我们|我們|咱们|咱們|我)?(?:现在|現在|今天)?(?:需要|应该|應該|要|用)(?=.*[吗嗎么][?？。]?$)|.{0,4}?(?:要不要|该不该|該不該|应不应该|應不應該|需不需要|用不用|是不是(?:要|该|該|应该|應該|需要)))/u;
const ZH_WHY = /^(?:那|请问|請問|告诉我|告訴我)?(?:你|我们|我們|我)?(?:为什么|為什麼|为啥|為啥|为何|為何|怎么(?!还|還|样|樣)|怎麼(?!還|樣)|如何|是否|难道|難道)/u;
const ZH_DEED = /清单|清單|计时|計時|定时|定時|闹钟|鬧鐘|提醒|加到|添加/u;
const ZH_SECOND = /然后|然後|并|並|再|，|,|和|顺便|順便|同时|同時/u;

/** The sentence asks, and names something to do: nothing is done, it is answered. */
export function onlyAsks(text) {
  const s = cleaned(String(text ?? '').replace(/[’‘]/g, "'").trim());
  if (/\p{Script=Han}/u.test(s)) {
    if (ZH_WHY.test(s) && ZH_DEED.test(s) && !/一步/u.test(s)) return true;
    return ZH_ADVICE.test(s) && ZH_SECOND.test(s) && !/(?:好|行|可以)[吗嗎][?？。]?$/u.test(s);
  }
  const first = s.split(/[.?!;]\s+/)[0].replace(OPENER, '');
  if (first.length < s.replace(OPENER, '').length) return false;          // more sentences: a later one can be an order
  if (IS.test(first)) return SECOND.test(first);
  return WHY.test(first) && (SECOND.test(first) || THING.test(first));
}

// ---- something taken back -----------------------------------------------------------------
const NUM = '(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty(?:[ -]five)?|thirty|forty(?:[ -]five)?|fifty|sixty|ninety)';
const UNIT = '(?:minutes?|mins?|hours?|seconds?)';
const BACK = '(?:(?:no|wait|sorry|actually|rather|i mean|make (?:it|that))[, ]+)+';
const NEW_LENGTH = new RegExp(`\\b${NUM}[ -](${UNIT})\\b([^,.;]*?)[,;]\\s*${BACK}(${NUM})(?: (${UNIT}))?(?=\\s*(?:$|[,.;!?]|and\\b|then\\b))`, 'gi');
// "five, no, ten minutes": the unit is said once, with the second number
const BARE_FIRST = new RegExp(`\\b${NUM}[,;]\\s*${BACK}(?=${NUM}[ -]${UNIT}\\b)`, 'gi');
const DAY = '(?:this (?:morning|afternoon|evening)|tomorrow|today|tonight|(?:mon|tues|wednes|thurs|fri|satur|sun)day)';
const NEW_DAY = new RegExp(`\\b${DAY}[,;]\\s*${BACK}(${DAY})\\b`, 'gi');
const ZH_NUM = '[零一二两兩三四五六七八九十半\\d]+';
const ZH_NEW_LENGTH = new RegExp(`${ZH_NUM}(?:个|個)?(?:分钟|分鐘|秒|小时|小時)([^，,。；]*?)[，,]\\s*(?:(?:不对|不對|不是|错了|錯了|不|应该是|應該是|我是说|我是說)[，,]?\\s*)+(${ZH_NUM}(?:个|個)?(?:分钟|分鐘|秒|小时|小時))`, 'gu');
// what is still taken back after that cannot be told apart from what is to be done
const LEFT_BACK = /.(?:\bno,? wait\b|\bscratch that\b|\bnever ?mind\b|\bon second thought\b|[,;]\s*(?:i mean|sorry)\b|\b(?:i mean|sorry),)|[,;]\s*(?:no|wait|actually)\s*[,;]/i;
const ZH_LEFT_BACK = /不对|不對|我是说|我是說|算了/u;
// and what is said not to be done
const SAID_NOT = /(?:^|[,;.]\s*|\b(?:and|then|but)\s+)(?:(?:no|oh)[, ]+)?(?:don't|do not)\s+(?!forget\b|let\b|stop\b)/i;
const ZH_SAID_NOT = /(?:^|[，,。；]|然后|然後|再|但是?|不过|不過)\s*(?:别|別|不要|不用)(?!忘|停)/u;
// "..., but don't add milk": a clause of its own after a comma or "but", that names what is not to be done and ends
// where the sentence does or where the next order begins. Only that is left out; anything less clear stops it all.
const VERB = ORDER.replace('stop|', '');
const NOT_THIS = new RegExp(`(?:[,;]\\s*(?:but\\s+)?|\\s+but\\s+)(?:please )?(?:don't|do not) (?:${VERB})\\b(?:(?!\\b(?:and|then|plus|or|but|instead|just|only|yet|it|that|this|them)\\b)[^,.;!?])*(?=\\s*[.!]*$|\\s*[,;.]\\s*(?:(?:and|then|also|but|please) )*(?:${ORDER}|give)\\b)`, 'gi');
const ZH_NOT_THIS = /(?:[，,；]\s*(?:但是?|不过|不過|可是)?|但是?|不过|不過|可是)\s*(?:别|別|不要|不用)(?=把|设|設|加|放|开|開|打开|打開|提醒|记|記|计时|計時|删|刪|移)(?:(?!然后|然後|再|并|並|或|它|这|這|那)[^，,。；！？!?])*(?=\s*[。！!]*$|\s*[，,。；]\s*(?:然后|然後|再|也|还|還)?\s*(?:计时|計時|设|設|定|加|把|将|將|提醒|打开|打開|停|开始|開始|给|給))/gu;
const ORDERS = new RegExp(`\\b(?:${ORDER})\\b`, 'i'), ZH_ORDERS = /计时|計時|设|設|加|删|刪|放|移|提醒|打开|打開|停/u;
const CLAUSES = /[,;.!?，。；！？]|\b(?:and|then|plus|but)\b|但是?|然后|然後|并且|並且/iu;

/** A sentence with several orders and a take-back or a "don't" in it: { fixed } when it can be said without one,
 *  { ask: true } when it cannot, with dont when it is a "don't"; null for every other sentence. One order alone is its
 *  own feature's, which knows "no, twelve". */
export function takenBack(text) {
  const s = String(text ?? '').replace(/[’‘]/g, "'").trim();
  if (s.length > 400) return null;
  const zh = /\p{Script=Han}/u.test(s);
  if (s.split(CLAUSES).filter((c) => c && (zh ? ZH_ORDERS : ORDERS).test(c)).length < 2) return null;
  const put = zh ? s.replace(ZH_NEW_LENGTH, '$2$1')
    : s.replace(BARE_FIRST, '').replace(NEW_LENGTH, (m, unit, between, n, other) => `${n} ${other ?? unit}${between}`).replace(NEW_DAY, '$1');
  const fixed = put.replace(zh ? ZH_NOT_THIS : NOT_THIS, '');
  if ((zh ? ZH_LEFT_BACK : LEFT_BACK).test(fixed)) return { ask: true };
  if ((zh ? ZH_SAID_NOT : SAID_NOT).test(fixed)) return { ask: true, dont: true };
  return fixed === s ? null : { fixed, ...(fixed === put ? {} : { dont: true }) };
}
