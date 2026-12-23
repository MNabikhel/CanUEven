// What is settled about a whole sentence before any part of it is done: is it only asking, and was something in it
// taken back? Both are about the sentence as one, so no feature may see a half of it first.

const ORDER = 'set|start|add|put|move|remove|clear|give|stop|cancel|remind|open|tick|delete';
// "should I ... and set a timer": the question governs both halves. "can you ..." is an order, politely
const ADVICE = /^(?:(?:so|and|hey|ok(?:ay)?|um+|uh|well)[ ,]+)*(?:(?:should|shall|must|ought|would|will|am|did) (?:i|we)\b|do (?:i|we)(?! have (?!to\b))\b|do you think\b|is it (?:worth|a good idea|necessary|ok(?:ay)?)\b|would it\b(?! be (?:possible|ok)))/i;
const SECOND = new RegExp(`(?:,|\\band\\b|\\bthen\\b|\\bplus\\b)\\s*(?:(?:and|also|then) )*(?:${ORDER})\\b`, 'i');
const ZH_ADVICE = /^(?:那|请问|請問)?(?:(?:我们|我們|咱们|咱們|我)?(?:现在|現在|今天)?(?:需要|应该|應該|要|用)(?=.*[吗嗎么][?？。]?$)|.{0,4}?(?:要不要|该不该|該不該|应不应该|應不應該|需不需要|用不用|是不是(?:要|该|該|应该|應該|需要)))/u;
const ZH_SECOND = /然后|然後|并|並|再|，|,|和|顺便|順便|同时|同時/u;

/** The sentence asks what to do, and names two things: nothing is done, it is answered. */
export function onlyAsks(text) {
  const s = String(text ?? '').replace(/[’‘]/g, "'").trim();
  if (/\p{Script=Han}/u.test(s)) return ZH_ADVICE.test(s) && ZH_SECOND.test(s) && !/(?:好|行|可以)[吗嗎][?？。]?$/u.test(s);
  const [first, ...more] = s.split(/[.?!;]\s+/);
  return !more.length && ADVICE.test(first) && SECOND.test(first);
}

// ---- something taken back -----------------------------------------------------------------
const NUM = '(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty(?:[ -]five)?|thirty|forty(?:[ -]five)?|fifty|sixty|ninety)';
const UNIT = '(?:minutes?|mins?|hours?|seconds?)';
const BACK = '(?:(?:no|wait|sorry|actually|rather|i mean|make (?:it|that))[, ]+)+';
const NEW_LENGTH = new RegExp(`\\b${NUM}[ -](${UNIT})\\b([^,.;]*?)[,;]\\s*${BACK}(${NUM})(?: (${UNIT}))?(?=\\s*(?:$|[,.;!?]|and\\b|then\\b))`, 'gi');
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
    : s.replace(NEW_LENGTH, (m, unit, between, n, other) => `${n} ${other ?? unit}${between}`).replace(NEW_DAY, '$1');
  const fixed = put.replace(zh ? ZH_NOT_THIS : NOT_THIS, '');
  if ((zh ? ZH_LEFT_BACK : LEFT_BACK).test(fixed)) return { ask: true };
  if ((zh ? ZH_SAID_NOT : SAID_NOT).test(fixed)) return { ask: true, dont: true };
  return fixed === s ? null : { fixed, ...(fixed === put ? {} : { dont: true }) };
}
