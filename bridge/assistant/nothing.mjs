// An order that no feature took goes to the model, which can only answer. A small model may still say "Done".
// So when the words are an order to do something, the display says first, in words of its own, that nothing was done.

// what people put in front of an order: "okay", "um", "no, I mean", "can you"
const LEAD = /^(?:(?:hey|ok(?:ay)?|right|so|oh|um+|uh|er|now|also|and|no|i mean|actually|scratch that|please|(?:can|could|will|would) you)\b[ ,.]*)+/i;
// Verbs that only act. What a model can do with words (write, tell, give, list, make, explain, translate) is not here,
// and neither is what goes on with an answer ("carry on", "continue").
const ORDER = new RegExp(`^(?:${[
  'cancel', 'delete', 'remove', 'tick off', 'cross off', 'check off', 'mark ', 'snooze', 'unlock', 'lock (?:the|my)', 'rename', 'reschedule', 'postpone',
  'stop (?:the (?:timer|clock|stopwatch|alarm|recording)|my|writing|recording|timing)', 'start (?:a|an|the|my|timing|counting|recording)\\b(?! (?:sentence|story|letter|email|poem|list of))', 'start \\w+ again',
  'add (?!up\\b|more$)[a-z]+[.!]?$', 'add (?!\\d|up\\b).*\\b(?:to|on|in) (?:my|the|our)\\b', 'add (?:to )?(?:my|an? )(?:to-?dos?|action|task|reminder|event)', 'put (?!.*\\binto words\\b).*\\b(?:on|in) (?:my|the|our)\\b', 'put down ', '(?:stick|throw|chuck|pop|jot) .*\\b(?:on|in) (?:my|the|our)\\b.*\\blist\\b', 'take (?:.+ )?off\\b', 'move (?:the|my)\\b', 'change (?:it|that|my)\\b', 'clear (?:my|the)\\b',
  'set (?!out\\b|up a (?:\\w+ )?(?:agenda|plan|template))(?:(?:a|an|the|my|another) )?(?:[\\w-]+ ){0,3}(?:timer|alarm|reminder|meeting|appointment|call)', 'keep the screen', 'turn (?:on|off|the|my|yourself)\\b(?!.*\\binto\\b)', 'switch (?:on|off)\\b',
  'send (?!me\\b)', 'forward ', 'reply to ', '(?:e-?mail|message|text) (?!etiquette|tips|templates?|me\\b|message)(?:my )?\\w+', '(?:call|phone|ring) (?:my \\w+|mum|mom|dad)\\b',
  '(?:book|reserve) (?:me )?(?:a|an)\\b(?!.*recommend)', 'order (?!these\\b|the following|.*\\b(?:words|list)\\b)(?:me )?(?:a|an|some|\\d)', 'buy (?:me )?(?:a|an|some|the|more)\\b(?!.*\\?)', 'pay (?:the|my)\\b',
  'count (?:one|another|this|that|a)\\b', '(?:put|write|jot|take) (?:that|it|this) (?:down|in)\\b', 'stop focus', 'log (?:this|that|a|an|my)\\b', 'note that ', 'make a note', 'make (?:the )?(?:words|letters|writing|text) (?:bigger|smaller)', 'i need to (?:e-?mail|call|text)',
  'remind (?:me|us)\\b(?! (?:what|who|how|why|where|which|of|the)\\b)', 'wake me',
].join('|')})`, 'i');
import { lengthOfTime } from '../features/said.mjs';
import { T, clockOf } from '../features/hours.mjs';
import { cleaned } from './whole.mjs';

const LATER = /\b(?:tick (?:it|that|them) off|take (?:it|them|that) off|cross (?:it|that|them) off|don't let me forget|make a note of (?:that|this|it)|make (?:that|the (?:words|letters|writing|text)) (?:bigger|big|smaller)|turn yourself off)\b/i;
const LEAD_ZH = /^(?:(?:嗯+|啊|呃|好的?|那|请|請|麻烦|麻煩|帮我|幫我|帮忙|幫忙|给我|給我|再)[\s，,、]*)+/u;
const ORDER_ZH = /^(?:(?:设|設|定|订|訂)(?![义義计計备備施想])(?!.*计划|.*計劃)|(?:昨天|前天)?提醒我(?!.*要点|.*要點)|叫醒我|记一下|記一下|(?:删|刪)(?:掉|除)(?!废话|廢話)|清空|取消(?!文化)|划掉|劃掉|(?:发|發)(?:一?[个個条條封])?(?:邮件|郵件|短信|消息|訊息|信息)|[给給].{1,8}(?:发|發|打)|打电话|打電話|把.{1,16}(?:[放加](?:到|进|進|入)|删|刪|划|劃)|(?:打开|打開|关掉|關掉|关上|關上|解锁|解鎖|锁上|鎖上)(?:我的|那个|那個)?.{0,4}(?:灯|燈|门|門|空调|空調)|(?:预订|預訂|预定|預定))/u;
const LATER_ZH = /(?:删掉|刪掉|划掉|劃掉)吧?[。.!！]?$/u;
// "call Sam" is an order, "call option meaning" is not: a person's name begins with a capital
const NAMED = /^(?:[Cc]all|[Pp]hone|[Rr]ing) (?!It\b|Me\b|This\b|That\b)[A-Z]\w*/;

// ---- what was said and not used ----------------------------------------------------------
// One check at the end, whatever feature did the work: the words used are compared with the words said, and a part
// that asked for something and left no trace in what was done is named. No feature can drop a rest in silence.
const CUT = /[,;!?，。；！？]|\.(?!\d)|\b(?:and|then|plus|also)\b|然后|然後|接着|接著|并且|並且|顺便|順便|同时|同時|再(?=把|设|設|加|计|計|定|提醒|给|給|打开|打開)|(?<=.{3})(?=(?:昨天|前天)提醒)|(?<=[钟鐘秒时時])\s*(?=提醒|把|打开|打開|关掉|關掉|给|給|发|發)|(?<=.{3})(?<!\bto)[ ](?=(?:add|put|send|order|email|turn (?:on|off)|remind me yesterday)\b)/iu;
const SKIP = /^(?:(?:and|also|then|plus|please|ok(?:ay)?|now|oh|um+|uh)\b[ ]*)+/i;
const WISH = /^(?:set|start|add|put|stick|throw|chuck|pop|remind|wake|open|show|stop|cancel|pause|resume|clear|remove|delete|tick|cross|move|send|email|order|buy|call|text|book|pay|reply|forward|turn|switch|give me|tell (?!me\b)|schedule|make (?!it\b|that\b)|create|write|note|play|another)\b|^(?:\S+ (?:for|on) (?:the |my )?\S)/i;
const ZH_WISH = /^(?:(?:昨天|前天)提醒|设|設|定|加|添|把|提醒|计时|計時|打开|打開|停|取消|发|發|打电话|打電話|给|給|买|買|订|訂|删|刪|记|記|写|寫|放)/u;
const PLAIN = new Set(('set start add put stick throw chuck pop remind wake open show stop cancel pause resume clear remove delete tick cross move send make create write note play turn switch give tell schedule another '
  + 'a an the my our me to for on of in it its them that this please now too well some more one new with at is be timer timers alarm list lists shopping grocery groceries packing check todo to-do do '
  + 'minute minutes min mins hour hours second seconds half quarter two three four five six seven eight nine ten eleven twelve fifteen twenty thirty forty fifty sixty ninety').split(' '));
const ZH_PLAIN = /[设設定加添把提醒计計时時器分钟鐘秒小个個一二两兩三四五六七八九十半零的到清单單里裡上我你请請帮幫给給打开開停止取消放记記下再也和在\d\s]/gu;
const AT_ONLY = new RegExp(`^(?:remind me|set (?:me )?(?:a |two )?reminders?)(?: for)?(?: (?:today|tonight|this (?:morning|afternoon|evening)))? (?:at |by )?${T}$`, 'i');
const COUNT = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30 };

// A clause with no order of its own belongs to the order beside it: the reason, the name, "tell me when it has been
// forty minutes". A lead-in ("set a study timer, ...") belongs to the clause that gives only its length.
const ASKING = /^(?:what|when|where|who|why|how|which|is|are|do|does|did)\b|^(?:什么|什麼|怎么|怎麼|哪|谁|誰)/i;
const LEAD_IN = /^(?:(?:set|start|run|make|put on|give me) (?:(?:a|an|the|my|another|new) )?(?:[\p{L}'-]+ ){0,2}(?:timer|countdown|alarm)$|(?:设|設|定|开|開)(?:一)?(?:个|個)?.{0,6}(?:计时器|計時器|定时器|定時器)$)/iu;

export const inParts = (text) => String(text ?? '').split(CUT).filter((p) => p?.trim()).length > 1;
/** The words of the sentence that what was done has used: the names and lines it holds, a question passed on, and
 *  what a feature says itself (used). Never what the screen shows: that repeats the sentence, done or not. The
 *  lengths of time are claimed by the timers that run for that long. */
function claimed(result, tools) {
  return [result.ask, ...(result.used ?? []), ...tools.flatMap((t) => [t.label, t.name, t.title, ...(t.items ?? []), ...(t.off ?? []), ...(t.timers ?? []).map((x) => x.label)])]
    .filter((x) => typeof x === 'string').join('\n').toLowerCase();
}
/** The parts of the sentence that ask for something and that nothing done has claimed. result: { reply, tool, also, ask, used }. */
export function notUsed(text, result) {
  const tools = [result.tool, ...(result.also ?? []).map((a) => a.tool)].filter(Boolean);
  const timers = tools.filter((t) => t.kind === 'timer').flatMap((t) => t.timers ?? [t]), seconds = new Set(timers.map((t) => t.seconds));
  const used = claimed(result, tools);
  // every length of time as one mark, so that "one hour and twenty minutes" is not cut in two
  const lengths = [];
  let rest = String(text ?? '').replace(/\b([apAP])\.[mM]\b(?:\.(?!\s+\p{Lu}))?/gu, '$1m'), masked = '';      // "at 9 p.m. to call Anna": the hearing writes it so, and no sentence ends there
  for (let t = lengthOfTime(rest); t; t = lengthOfTime(rest)) { masked += `${rest.slice(0, t.from)} ~${lengths.length} `; lengths.push({ seconds: t.seconds, said: rest.slice(t.from, t.to) }); rest = rest.slice(t.to); }
  masked += rest;
  const zh = /\p{Script=Han}/u.test(masked), parts = masked.split(CUT).map((p) => p.trim().replace(SKIP, '')).filter(Boolean);
  if (parts.length < 2) return [];
  const left = [];
  let done = 0;
  // the clauses that are a length and no more
  const bare = parts.some((p) => /~\d/.test(p) && !(zh ? ZH_WISH : WISH).test(p.replace(/~\d+/g, ' ').trim()) && !(zh ? [...p.replace(/~\d+/g, ' ').replace(ZH_PLAIN, '')].some((c) => /\p{L}/u.test(c)) : (p.replace(/~\d+/g, ' ').toLowerCase().match(/[\p{L}][\p{L}'-]*/gu) ?? []).some((w) => !PLAIN.has(w))));
  for (const part of parts) {
    const length = [...part.matchAll(/~(\d+)/g)].map((m) => lengths[Number(m[1])]);
    const plain = part.replace(/~\d+/g, ' ').toLowerCase();
    const words = zh ? [...plain.replace(ZH_PLAIN, '')].filter((c) => /[\p{L}]/u.test(c)) : (plain.match(/[\p{L}][\p{L}'-]*/gu) ?? []).filter((w) => !PLAIN.has(w)).map((w) => w.replace(/(?<=..)s$/, ''));
    const count = COUNT[plain.trim().split(/\s+/)[0]];
    // "set three timers potatoes twenty minutes rice twelve minutes": there is a timer for every time that was said, so none is left over
    const timed = length.length > 0 && lengths.length === timers.length && length.every((l) => seconds.has(l.seconds)) && /\btimers?\b/.test(plain);
    const found = timed || words.some((w) => used.includes(w)) || (!words.length && (length.length ? length.some((l) => seconds.has(l.seconds)) || !seconds.size : !count || [60, 3600, 1].some((n) => seconds.has(count * n))));
    // "add another task, water the plants": the first part only says what the second one is
    if (/^(?:(?:oh|and|also) )*(?:(?:add|create|make|put in) (?:a|another|one more) (?:new )?|new )(?:task|to-?do)(?: item)?\s*[:,]?$/.test(plain.trim()) && tools.some((t) => t.kind === 'list' && t.name === 'todo')) { done++; continue; }
    // "remind me at 1 pm and at 9 pm to take my tablets": the reminder for the first time is there, with the words behind the second
    const at = AT_ONLY.exec(plain.trim()), clock = at && clockOf(at.groups);
    if (clock && timers.length > 1 && timers.some((t) => Number.isInteger(t.clock) && t.clock % 720 === (clock.h * 60 + clock.m) % 720)) { done++; continue; }
    const order = (zh ? ZH_WISH : WISH).test(plain.trim());
    // not called "not done" unless it has an order of its own, or a length or a count that nothing done has
    const belongs = !order && length.length > 0 && length.every((l) => seconds.has(l.seconds)) && !ASKING.test(plain.trim());
    if (found || belongs || (bare && timers.length && !length.length && LEAD_IN.test(plain.trim()))) done++;
    else if (length.length || count || order) left.push(part.replace(/~(\d+)/g, (_, i) => lengths[Number(i)].said).replace(/\s+/g, ' ').trim());
  }
  return done ? left : left.slice(1);
}

/** Whether the words are clearly an order: then what to say for it, in their language; '' when they are not. */
export function nothingDone(text) {
  const said = cleaned(String(text ?? '').trim()), zh = /\p{Script=Han}/u.test(said);
  if (zh) {
    if (/什么|什麼|怎么|怎麼|为什么|為什麼|[吗嗎]\s*[?？]?$|呢\s*[?？]$/u.test(said) || !(ORDER_ZH.test(said.replace(LEAD_ZH, '')) || LATER_ZH.test(said))) return '';
    return '这件事我没有做。';
  }
  const bare = said.replace(LEAD, '');
  if (/\b(?:meaning|explained|tips|etiquette|vs|versus|first aid|humou?r)\b/i.test(bare)) return '';
  // "open my flying app and add milk to my list": the order can be the second thing said
  const later = /^(?:stop|open|show|set|start|add|put)\b/i.test(bare) && bare.split(/,|\b(?:and|then)\b/i).slice(1).some((p) => ORDER.test(p.replace(LEAD, '').trim()));
  return ORDER.test(bare) || NAMED.test(bare) || LATER.test(bare) || later ? 'I did not do that.' : '';
}

// ---- what is left to the model ----------------------------------------------------------
export const WRITING = /\b(?:write|draft|compose|reply|translate|rephrase|story|letter|e-?mail|message|how (?:do|would) (?:i|you) say)\b|写|寫|翻译|翻譯|回复|回覆|故事/i;

// A question is answered, and nothing in its answer is touched.
const ASKS = /^(?:why|what|how|who|where|when|which|is|are|was|were|am|does|did|do (?:i|you|we|they)\b|(?:has|have|had) (?:i|you|we|they|the|my)\b|can|could|would|will|should|shall|may|might|any|explain|give me|tell me(?! (?:at|in|when|once)\b))\b/i;
const REQUEST = /^(?:can|could|would|will) you\b(?!(?: please)? (?:tell me(?! (?:at|in|when|once)\b)|explain|help me understand))/i;
export function asks(said) {
  if (/\p{Script=Han}/u.test(said)) return /什么|什麼|怎么|怎麼|怎样|怎樣|如何|为何|為何|为啥|多少|多久|多长|多長|多大|多远|多遠|多高|几[点點分个個天次岁歲斤]|哪|谁|誰|(\p{Script=Han})不\1|有没有|有沒有|[吗嗎呢]\s*[?？。]?$|[?？]\s*$/u.test(said);
  const s = said.replace(/^(?:(?:so|and|but|hey|ok(?:ay)?|um+|uh|well|now)\b[ ,]*)+/i, '');
  if (REQUEST.test(s) || /\b(?:remind|wake) me\b/i.test(s)) return false;
  return ASKS.test(s) || /\?\s*$/.test(s);
}
