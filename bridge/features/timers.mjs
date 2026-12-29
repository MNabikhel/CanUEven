// What people say to timers. Several run at once, each with a name ("the pasta timer") or, without
// one, known by its length ("the five minute timer"). The computer only recognises the request;
// which timers there are is known to the page on the phone (glasses/timer.js), which finds the one
// that is meant.
//
//   { kind: 'timer', do: 'start', seconds, label }            one timer
//   { kind: 'timer', do: 'start', timers: [{ seconds, label }] }   two or more, said in one sentence
//       remind: true on one that was asked for as a reminder ("remind me in half an hour")
//   { kind: 'timer', do: 'tooLong' }
//   { kind: 'timer', do: 'clock', h, m, half, day, label }    "remind me at three to call home": a timer until the clock
//       shows that time. half: 'am', 'pm', 'exact' (15:30) or '' (the next one that comes); day: 'today' or ''
//       (what is sent: 'start' with seconds, at in milliseconds, and clock, the minutes since midnight it then shows)
//   { kind: 'timer', do: 'far', label }                       another day: too long to hold on to here
//   { kind: 'timer', do: 'wake' | 'alarm' }                   the glasses make no sound
//   { kind: 'timer', do: 'when' }                             a reminder without a time, or with one that is not understood
//   { kind: 'timer', do: 'repeat' | 'before' }                "every hour" and "twenty minutes before": neither can be done, and that is said
//   { kind: 'timer', do: 'show' | 'stop' | 'pause' | 'resume' | 'restart' | 'add', ... } with
//       name: 'pasta', length: 300 or order: 1 (which one), all: true (every one), seconds (add: how much)
//
// A start or a stop can have instead: [{ seconds, label }] (server.mjs adds it): the timers of a
// misheard request. A start takes their place; a stop only takes them away, and the page shows the reply.
import { isChinese } from '../lib.mjs';
import { lengthOfTime, number, short, tidy, bare, bareZh } from './said.mjs';
import { HOUR, T, ZH_HOUR, ZH_EARLIER, ZH_AHEAD, clockOf, zhClockOf, nextTime, timeIn, minutesIn, whichHalf, passedToday, halfPast } from './hours.mjs';
import connect from './connect.mjs';
import { tableInTaiwan } from './taiwan.mjs';
import { severalRequest } from './several.mjs';
import { toolOff, offSaid } from './off.mjs';
import { words } from '../assistant/say.mjs';

const LONGEST_TIMER = 24 * 3600;           // seconds
const LONGEST_NAME = 40;                   // characters
export const MOST_TIMERS = 8;              // at once (glasses/timer.js holds to it)

// Spoken as people speak: "ten, um, minutes"; "at three, no, four"; "at half two"; a remark after
// "cancel the tablets reminder"; and the reason said before "remind me in ten minutes".
const NUMBER = '(?:\\d{1,2}(?:[:.]\\d\\d)?|(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|twenty|thirty|forty|fifty)(?:[ -](?:one|two|three|four|five|fifteen|twenty|thirty|forty[ -]five|fifty))?)';
const TAKEN = new RegExp(`\\b${NUMBER},?\\s+(?:no(?: wait)?|i mean|sorry|or rather|actually)[,]?\\s+(?=${NUMBER}\\b)`, 'gi');
// "for seven, no, half past seven": the time of day that was meant
const TAKEN_FOR_CLOCK = new RegExp(`\\b${NUMBER},?\\s+(?:no(?: wait)?|i mean|sorry|or rather|actually)[,]?\\s+(?:make (?:it|that) )?(?=(?:half past|half|quarter past|quarter to) ${NUMBER}\\b)`, 'gi');
/** A time of day, or an alarm being set: never a length of time. "Ten to twelve minutes" is no time of day. */
export const namesClock = (s) => !/\b(?:hours?|minutes?|mins?|seconds?|secs?)\b|分钟|分鐘|小时|小時|秒/iu.test(s)
  ? /\b(?:set|put|make|need|want)\b.*\balarm\b|\balarm (?:for|at)\b/i.test(s) || clockPhrase.test(s)
  : clockPhrase.test(s.replace(/\b(?:half past|quarter (?:past|to)|past|to) [\w-]+ (?:and a half )?(?:hours?|minutes?|mins?|seconds?|secs?)\b/gi, ''));
const clockPhrase = new RegExp(`\\b(?:(?:half|quarter|a quarter) (?:past|to) (?:${HOUR}|\\d{1,2})|half (?:${HOUR})|(?:five|ten|twenty(?:[- ]five)?) past (?:${HOUR}))\\b`, 'i');
function asSpoken(said) {
  return said.replace(/(?:,\s*)?\b(?:um+|uh+|erm?)\b(?![-'])(?:\s*,)?/gi, ' ').replace(/\s{2,}/g, ' ').trim()
    .replace(TAKEN, '')
    .replace(TAKEN_FOR_CLOCK, '')
    .replace(new RegExp(`^(?:make|give) the ([\\w-]+) (?:one|timer) (?:another )?(${NUMBER}) (?:more (minutes?|seconds?)|(minutes?|seconds?) (?:more|longer))$`, 'i'), 'add $2 $3$4 to the $1 timer')
    .replace(/^((?:add|take) .{1,30}\b(?:minutes?|seconds?) (?:to|off|from) the [\w-]+) one$/i, '$1 timer')
    .replace(new RegExp(`\\b(at|by|alarm for) half (?=${NUMBER}\\b)`, 'gi'), '$1 half past ')
    .replace(/^((?:cancel|stop|delete|remove) (?:the|my) [^,]{0,30}\b(?:reminder|timer|alarm)),.*$/i, '$1')
    .replace(/^(?!(?:set|start|add|make|put|run|cancel|stop|please|ok|okay|hey|no|yes|can|could|and|then|so)\b)([^,.?!]{6,60}),\s*(?:(?:please|so) )?remind me ((?:in|at) [^,]{2,30}?)[.!]?$/i, 'remind me $2 about $1');
}
// "remind me every hour", "remind me twenty minutes before": only an order to remind, never a question about one
const EVERY = '(?:every|each) (?:(?:single|other|half|an?|few|couple of|one|two|three|four|five|ten|fifteen|twenty|thirty|forty[ -]five|forty|fifty|\\d+) )*(?:seconds?|minutes?|mins?|hours?|days?|mornings?|afternoons?|evenings?|nights?|weeks?|months?|monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?![\\w\'])';
const ORDERS = '(?:remind me|(?:set|start|make|create|give)(?: me)?(?: an?)?(?: repeating| recurring)? (?:reminder|timer|alarm))';
const REPEATS = new RegExp(`^(?:${ORDERS}\\b(?!.*\\b(?:what|why|how|who|where|whether|that) ).*\\b(?:${EVERY}|hourly)|${EVERY},? remind me\\b)`, 'i');
const ZH_EVERY = '每(?:隔)?[\\d一二两兩三四五六七八九十半几幾]*(?:个|個)?半?(?:小[时時]|钟头|鐘頭|分[钟鐘]|秒[钟鐘]?|天|周|星期|礼拜|禮拜|个月|個月|晚上|早上)';
const ZH_REPEATS = new RegExp(`^(?:请|請|帮我|幫我|麻烦你?|你)?(?:${ZH_EVERY}(?:一次)?[，,]?(?:就)?(?:提醒|叫|喊)(?:一下)?我|(?:提醒|叫|喊)我${ZH_EVERY}|(?:设|設|定|开|開)(?:定|置)?(?:一)?(?:个|個)?${ZH_EVERY}[^，,。]{0,8}(?:提醒|闹钟|计时))`, 'u');
const BEFORE = /^remind me (?:(?:about )?(?:it|that) )?(?:an? |half an |\d+ |[a-z]+[ -]){1,3}(?:minutes?|hours?) (?:before(?:hand)?|earlier|sooner|ahead)(?: (?:that|then|it|of that|of time))?$/i;
const ZH_BEFORE = /^(?:提前[\d一二两兩三四五六七八九十半]+(?:个|個)?(?:分[钟鐘]|小[时時])(?:提醒|叫)我|(?:提醒|叫)我提前[\d一二两兩三四五六七八九十半]+(?:个|個)?(?:分[钟鐘]|小[时時]))$/u;
// "remind me before my next meeting": no time is in it, and nothing here knows when that is
const EVENT = '(?:meeting|appointment|call|class|lesson|flight|interview|stand-?up|event)';
const BY_EVENT = new RegExp(`^remind me(?! .*\\b(?:at|by|in) (?:\\d|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|noon|midnight|half|quarter))(?: (?:to|about) [^,]{1,60}?)?,? (?:just |right )?(?:before|after) (?:my|the|our|that|this) (?:next )?(?:[\\w'-]+ )?${EVENT}(?: (?:starts?|ends?|begins?|is over))?(?:,? (?:to|about) [^.?!]{1,60})?$`, 'i');
const ZH_EVENT = '(?:下一?(?:个|個)?|下次|那个|那個|这个|這個)?(?:开会|開會|会议|會議|上课|上課|下课|下課|面试|面試|约会|約會|航班)(?:开始|開始|结束|結束)?(?:之?前|之?后|之?後|以后|以後|的时候|的時候)';
const ZH_BY_EVENT = new RegExp(`^(?!.*(?:[点點]|分[钟鐘]|小[时時]|明[天早晚]|后天|後天))(?:请|請|帮我|幫我)?(?:(?:在)?${ZH_EVENT}[，, ]*提醒我[^吗嗎]{0,20}|提醒我(?:在)?${ZH_EVENT}[^吗嗎]{0,20})$`, 'u');
function cannot(text) {
  const zh = isChinese(text), s = zh ? bareZh(text).s : order(bare(text));
  // "…有用吗" asks about it; "…好吗" asks for it
  if (zh && /(?<![好行以])[吗嗎][？?。\s]*$/u.test(text)) return null;
  if ((zh ? ZH_REPEATS : REPEATS).test(s)) return { kind: 'timer', do: 'repeat' };
  if ((zh ? ZH_BEFORE : BEFORE).test(s)) return { kind: 'timer', do: 'before' };
  return (zh ? ZH_BY_EVENT : BY_EVENT).test(s) ? { kind: 'timer', do: 'event' } : null;
}
// The built-in speech model often writes a clock time without its colon: "remind me at 238 pm". Only where
// the time of a reminder or alarm stands, or before am or pm: the thing to do is never rewritten.
const DIGITS = String.raw`(0?[1-9]|1\d|2[0-3]|00)([0-5]\d)`;
const TIME_PLACE = new RegExp(String.raw`(\b(?:remind me (?:(?:today|tonight|tomorrow|on (?:mon|tues|wednes|thurs|fri|satur|sun)day) )?at|(?:alarm|reminder) (?:at|for(?! (?:19|20)\d\d(?! ?[ap]\.? ?m\b)))|wake me (?:up )?at)) ` + DIGITS
  + String.raw`(?=$|[.!?,]*$|,? (?:[ap]\.? ?m\b|to\b|about\b|that\b|and\b|today\b|tonight\b|tomorrow\b|on (?:mon|tues|wednes|thurs|fri|satur|sun)day\b|please\b))`, 'gi');
const BEFORE_AM = new RegExp(String.raw`(\b(?:at|for)) ` + DIGITS + String.raw`(?=,? ?[ap]\.? ?m\b)`, 'gi');
// "remind me to call mum at 1530": the time said last. Four figures after "at" only, and not in a sentence that has
// another time, or whose thing has numbers of its own ("the oven at 2000", "the flood at 1953").
const TIME_LAST = new RegExp(String.raw`^(\s*(?:(?:please|oh|and|also)[, ]+)*(?:remind me|(?:set|add|make) (?:a )?reminder)(?: (?:today|tonight|tomorrow|on (?:mon|tues|wednes|thurs|fri|satur|sun)day))? to [^.!?]*?\S at) ([01]\d|2[0-3])([0-5]\d)`
  + String.raw`(?=(?:,? (?:today|tonight|tomorrow|on (?:mon|tues|wednes|thurs|fri|satur|sun)day|please))*[.!?\s]*$)`, 'i');
const OWN_NUMBER = /\b(?:oven|heat|preheat|bake|roast|cook|microwave|watts?|temperature|degrees|thermostat|set|turn|sell|buy|bid|price|shares|pay|page|read|year|flood|fire|war|flat|room|house|door|extension|number|code|pin|score|weight|rpm|psi|pressure|volume|channel|bus|flight)\b|\bin (?:\d+|an?|half|one|two|three|four|five|ten|fifteen|twenty|thirty) ?(?:an )?(?:sec|min|hour|day|week)|\b\d{1,2}[:.]\d\d\b|\d ?[ap]\.? ?m\b|o'clock|\bnoon\b|\bmidnight\b/i;
// "cancel my alarm for 930" names one by what it says: nothing in it is rewritten
const CALLS_OFF = /^\s*(?:(?:ok|okay|please|hey|can you|could you|would you)[,. ]+)*(?:cancel|stop|delete|remove|clear|turn off|switch off)\b/i;
export const withColon = (text) => (/\b(?:remind|reminder|alarm|wake me)\b/i.test(String(text ?? '')) && !CALLS_OFF.test(String(text)) ? String(text).replace(TIME_PLACE, '$1 $2:$3').replace(BEFORE_AM, '$1 $2:$3').replace(TIME_LAST, (all, before, h, m) => (OWN_NUMBER.test(all.replace(/ \d{4}$/, '')) ? all : `${before} ${h}:${m}`)) : text);

export function timerRequest(text) {
  text = withColon(text);
  const s = isChinese(String(text ?? '')) ? String(text) : halfPast(asSpoken(String(text ?? '').replace(/^(?:(?:actually|oh|so|and|also)[,. ]+)+(?=remind me\b)/i, '')));
  if (!s.trim() || s.length > 300) return null;
  // "stop all timers and reminders", as the app itself says to: today's reminders are timers
  if (/^(?:(?:can|could|would) you |please )*(?:stop|cancel|clear|delete|remove)(?: all)?(?: of)?(?: (?:my|the))?(?: all)? (?:timers(?:,? and|[,.](?: and)?)(?: also)? (?:all )?(?:of )?(?:(?:my|the) )?reminders|reminders(?:,? and|[,.](?: and)?)(?: also)? (?:all )?(?:of )?(?:(?:my|the) )?timers)(?:[,.]? (?:please|now|for me|thanks|thank you|too|as well))*[.!?]*$/i.test(s.trim())) return { kind: 'timer', do: 'stop', all: true, both: true };
  if (/^(?:请|請|帮我|幫我)?(?:取消|停止|删除|刪除|删掉|关掉|關掉)(?:所有|全部)的?(?:我的)?(?:(?:计时器?|計時器?)(?:[，,]?(?:和|跟|以及|还有|還有)|[，,、])(?:所有的?)?(?:我的)?提醒|提醒(?:[，,]?(?:和|跟|以及|还有|還有)|[，,、])(?:所有的?)?(?:我的)?(?:计时器?|計時器?))(?:吧)?(?:[，,]?(?:谢谢|謝謝))?[。！!.]*$/u.test(s.trim())) return { kind: 'timer', do: 'stop', all: true, both: true };
  const many = severalRequest(s, timerRequest);                             // several in one sentence (several.mjs)
  if (many?.timers?.some((t) => t.seconds > LONGEST_TIMER)) return { kind: 'timer', do: 'tooLong' };
  const found = many ?? cannot(s) ?? (isChinese(s) ? zhTimer(s) : enTimer(s));
  // "start captions and a timer for ten minutes" is two orders, not a timer called "captions and a"
  const two = found && !/remind|提醒/i.test(s) && [found, ...(found.timers ?? [])].some((t) => TWO_ORDERS.test(t.label ?? t.name ?? '') || SWALLOWED.test(t.label ?? t.name ?? ''));
  if (two) return null;
  // asked for as a reminder and not as a timer: the page counts it in whole minutes until the last one
  const reminded = /\bremind me\b|提醒我/i.test(s) || (/\breminders?\b|\btell me\b|提醒/i.test(s) && !/\btimers?\b|\bcount ?down|计时|計時|定时|定時|倒数|倒數/i.test(s));
  if (found?.do !== 'start' || !reminded) return found;
  const marked = (t) => ({ ...t, remind: true });
  return found.timers ? { ...found, timers: found.timers.map(marked) } : marked(found);
}
// nor another order, a question, a second length or a take-back: "pasta, and what is on ...", "pasta no twelve"
const SWALLOWED = /(?:^|[\s,])(?:and|then)(?:\s+(?:then|also))?\s+(?:move|clear|remove|tick|cross|delete|stop|cancel|send|email|reply|what|when|where|who|why|how|is|are|(?:\d+|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty)\s+(?:for|minutes?)\b)\b|\b(?:sorry|i mean|no wait|forget|don't)\b|\bno,? (?:\d+|five|ten|twelve|fifteen|twenty|thirty)\b|不对|不對|别|別/i;
// "the pasta timer for ten minutes and the egg timer for five", "ten minutes for the pasta and five for the eggs"
const N = '(\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty)', U = '(?: (minutes?|mins?|hours?|seconds?))?';
const NAMED_PAIR = new RegExp(`^(?:set|start|run|make|give me)(?: me)? (?:the|a|an) ([\\w-]+) timer (?:for )?${N}${U},? and (?:(?:the|a|an) )?([\\w-]+) (?:(?:timer|one) )?(?:for )?${N}${U}$`, 'i');
const SET = '(?:(?:set|start|run)(?: me)?(?: a| the)?(?: timers?)?(?: for)? )?';
const LENGTH_PAIR = new RegExp(`^${SET}${N}${U} (?:for|on) (?:the |my )?([\\w-]+),?(?: and)? ${N}${U} (?:for|on) (?:the |my )?([\\w-]+)$`, 'i');
// "a timer for the pasta for ten minutes and the eggs for six"
const FOR_PAIR = new RegExp(`^(?:(?:set|start|run)(?: me)?(?: a| the)? )?timers? for (?:the |my )?([\\w-]+) for ${N}${U},?(?: and)? (?:the |my )?([\\w-]+) (?:for )?${N}${U}$`, 'i');
// "... and another for five"
const ANOTHER = new RegExp(`^(.+?),? (?:and )?(?:then )?another(?: one| timer)? (?:for )?${N}${U}(?: for (?:the )?([\\w-]+))?$`, 'i');
function pair(s) {
  const a = NAMED_PAIR.exec(s) ?? FOR_PAIR.exec(s), b = a ? null : LENGTH_PAIR.exec(s);
  if (!a && !b) {
    const more = ANOTHER.exec(s), first = more && enTimer(more[1]);
    if (first?.do !== 'start' || first.timers) return null;
    const then = lengthOfTime(`${more[2]} ${more[3] ?? (/hour/i.test(more[1]) ? 'hours' : /second/i.test(more[1]) ? 'seconds' : 'minutes')}`);
    return then ? start([one(first.seconds, first.label), one(then.seconds, more[4])]) : null;
  }
  const [x, n, u, y, m, v] = a ? a.slice(1) : [b[3], b[1], b[2], b[6], b[4], b[5]], unit = u ?? 'minutes';
  const one1 = lengthOfTime(`${n} ${unit}`), two = lengthOfTime(`${m} ${v ?? unit}`);
  return one1 && two ? start([one(one1.seconds, x), one(two.seconds, y)]) : null;
}
// what no name of a timer holds, though "fish and chips" and "wash and dry" do
const TWO_ORDERS = /(?:^|\s)(?:and|then|plus)(?:\s+(?:also|then))?\s+(?:(?:set|start|run|give|make|create|add|put|open)\b|(?:a|an)$)|(?:and|plus)\s+(?:(?:another|one more)\b|(?:a|an)\s+(?:[\w-]+\s+){0,2}(?:timer|countdown|alarm)\b|tell\s+me\b)|[.!?]\s+(?:and|also|then)\b|^please\b|然后|接着|[并並](?:且)?[定设設开開]|再[定设設开開来來]/i;

/** The sentence with every length of time as "~", and the lengths. */
function masked(s) {
  const times = [];
  let out = '', rest = s;
  for (let t = lengthOfTime(rest); t; t = lengthOfTime(rest)) {
    out += `${rest.slice(0, t.from)}~`; times.push(t.seconds); rest = rest.slice(t.to);
  }
  return { m: out + rest, times };
}
// "fifteen minutes, it's my break": the timer is the break's
const one = (seconds, label) => ({ seconds, label: short((label ?? '').replace(/^(?:it's|it is|that's) (?:for )?(?:(?:the|my|a|an) )?(?=\S)/i, ''), LONGEST_NAME) });
function start(timers) {
  if (timers.some((t) => t.seconds > LONGEST_TIMER)) return { kind: 'timer', do: 'tooLong' };
  return timers.length === 1 ? { kind: 'timer', do: 'start', ...timers[0] } : { kind: 'timer', do: 'start', timers: timers.slice(0, MOST_TIMERS) };
}

// ---- English --------------------------------------------------------------------------
const TIMER = '(?:timers?|countdowns?|alarms?|reminders?)';
const VERB = '(?:(?:set|start|give|make|begin|create|run|do|put|add)(?: me| up| on)?\\s+)';
const A = "(?:an?\\s+|at\\s+|the\\s+|my\\s+|another\\s+|one more\\s+|new\\s+|second\\s+)*";
const NAMED = `((?!~|for\\b|me\\b|my\\b|a\\b|the\\b)[\\w'&-]+(?: (?!for\\b|about\\b|with\\b|on\\b|of\\b|timer|alarm)[\\w'&-]+){0,3}?)`;
// ("from the pasta" is what the speech model makes of "for the pasta")
const FOR = '(?:\\s*,?\\s*(?:for|from|to|called|named|labell?ed|on(?= the )|,)\\s*(?:the\\s+|my\\s+)?([^~]+))?';
/** One timer in a masked sentence with one "~": its name ('' for none), or null. */
function enOne(m, verb = `${VERB}?`) {
  for (const shape of [
    `^${verb}${A}(?:~[\\s-]*)${TIMER}${FOR}$`,                              // a ~ timer (for the pasta)
    `^${verb}${A}${TIMER}(?:\\s*[,:]?\\s*(?:for|of|in|to|at)?\\s*)~${FOR}$`,  // a timer for ~ (for the pasta)
    `^${verb}${A}~[\\s-]*(?!ago\\b|later\\b|from\\b|before\\b|after\\b|is\\b)${NAMED}\\s+${TIMER}$`,   // a ~ pasta timer
  ]) { const got = m.match(new RegExp(shape, 'i')); if (got) return tidy(got[1] ?? ''); }
  for (const shape of [
    `^${VERB}${A}${NAMED}\\s+${TIMER}\\s*(?:for|of|to|at)?\\s*~$`,            // set a pasta timer for ~
    `^${VERB}${A}${TIMER}\\s+(?:for|to|called|named)\\s+(?:the\\s+|my\\s+)?([^~]+?)\\s*,?\\s+(?:for|in|of|at)\\s+~$`,   // set a timer for the pasta for ~
  ]) { const got = m.match(new RegExp(shape, 'i')); if (got) return tidy(got[1]); }
  return null;
}

/** "cancel all reminders", "clear my reminders": every reminder, and no plain timer. */
const ofReminders = (s, w) => /\breminders?$/i.test(s) && !w.name && !w.length && !w.order && (w.all || /\breminders$/i.test(s));
/** Which timer is meant, out of what stands before "timer": {} for "the timer", { all }, { name }, { length } or { order }. */
function which(words) {
  const w = tidy(String(words ?? '').replace(/^(?:(?:the|my|a|an|that|this|running|current)\b\s*)+/i, ''));
  if (!w) return {};
  if (/^(?:all|both|every|all of|both of|all the|all my|both the|both my|all of the|all of my|both of the|both of my|所有|全部)$/i.test(w)) return { all: true };
  if (/^all(?: of)? (?:those|these|them)$/i.test(w)) return { all: true };
  if (/^(?:both(?: of)?(?: (?:those|these|them))?(?: two)?|两个|兩個)$/i.test(w)) return {};       // no name: a third may be running, so it asks which
  // "the first timer": in the order they were started. "The other one" is asked back
  const order = ['first', 'second', 'third', 'fourth'].indexOf(w.toLowerCase()) + 1;
  if (order) return { order };
  if (/^(?:other|last|next)(?: one)?$/i.test(w)) return {};
  const time = lengthOfTime(w);
  if (time && !tidy(w.slice(0, time.from) + w.slice(time.to))) return { length: time.seconds };
  return { name: short(w, LONGEST_NAME) };
}
// "the timer", "my pasta timer", "all timers": at most five words
const THE = `((?:[\\w'&-]+ ){0,5}?)${TIMER}(?: (?:for|called|named) (?:the |my )?([\\w'&-]+(?: [\\w'&-]+){0,2}))?`;
const meantIn = (got) => (got?.[2] ? { name: short(got[2], LONGEST_NAME) } : which(got?.[1]));      // "the timer for the pasta", or what stands before it
const DAYS = '(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)', PART = '(?:morning|afternoon|evening|night)', NTH = '\\d{1,2}(?:st|nd|rd|th)';
const MONTH = '(?:january|february|march|april|may|june|july|august|september|october|november|december)';
const LATER = `(?:the day after tomorrow|tomorrow(?: ${PART})?|(?:on |next |this )?${DAYS}s?(?: ${PART})?|(?:on |at |this |next )?(?:the )?weekend|next (?:week|month|year)|(?:on |by )?(?:the )?(?:${MONTH} (?:the )?(?:${NTH}|\\d{1,2})|(?:${NTH}|\\d{1,2}) (?:of )?${MONTH}|${NTH})|(?:every|each) (?:day|${PART}|week|month|${DAYS})|in (?:a|an|one|two|three|four|five|six|seven|\\d{1,2}) (?:days?|weeks?|months?|years?))`;
const SOON = `(?:today|tonight|this (?:morning|afternoon|evening))`;
/** "three to call home", "to call home tomorrow at 3 pm": the time, the day and what is left: { at, day, later, label }. */
function whenAndWhat(rest) {
  const found = { at: null, day: '', later: false, label: '' };
  let left = tidy(rest), was;
  const take = (g) => { const at = clockOf(g); if (!at) return false; found.at = at; return true; };
  const day = (word) => { if (/^(?:today|tonight|this)/i.test(word)) found.day = word.toLowerCase(); else found.later = true; };
  do {
    was = left;
    const d = left.match(new RegExp(`^(${LATER}|${SOON})(?=$|[\\s,])[\\s,]*`, 'i'));
    if (d) { day(d[1]); left = left.slice(d[0].length); continue; }
    const t = !found.at && left.match(new RegExp(`^(?<at>(?:at|by|around|about|for) )?${T}(?=$|[\\s,])[\\s,]*`, 'i'));
    if (t && (t.groups.at || t.groups.strong || t.groups.min || t.groups.named || t.groups.by) && take(t.groups)) left = left.slice(t[0].length);
  } while (left !== was);
  left = left.replace(/^(?:to|about|that|for)\s+/i, '');
  do {
    was = left;
    const d = left.match(new RegExp(`(?:^|[\\s,]+)(?:for )?(${LATER}|${SOON})$`, 'i'));
    // "to ring Devlin about Monday": the day is what it is about
    if (d && !/\S\s+(?:about|regarding)$/i.test(left.slice(0, d.index))) { day(d[1]); left = left.slice(0, d.index); continue; }
    const t = !found.at && left.match(new RegExp(`(?:^|[\\s,]+)(?:at|by) ${T}$`, 'i'));
    if (t && take(t.groups)) left = left.slice(0, t.index);
  } while (left !== was);
  return { ...found, label: short(left, LONGEST_NAME) };
}
/** What becomes of a reminder for a time of day. */
function reminder({ at, day, later, label }) {
  if (later) return { kind: 'timer', do: 'far', label };
  // "at nine or ten", "at three and at five": one of them would be dropped without a word
  if (!at || new RegExp(`^(?:or|and) (?:at )?${T}(?=$| )`, 'i').test(label)) return null;
  let { h, m, half } = at;
  if (!half && /night|evening/.test(day)) half = h % 12 < 5 ? 'am' : 'pm';
  if (!half && /morning/.test(day)) half = 'am';
  if (!half && /afternoon/.test(day)) half = 'pm';
  return { kind: 'timer', do: 'clock', h, m, half, day: day && !(/night/.test(day) && half === 'am') ? 'today' : '', label };
}
// "Remind me why we moved" asks for something that is known; "remind me that ..." is a note (kept.mjs)
const TELLS = /^(?:again$|that\b|of\b|what\b|which\b|who\b|whose\b|whom\b|why\b|how\b|where\b|(?:if|whether)\b(?!.* to \w)|when\b(?=.*\b(?:was|were|did|born)\b|.* (?:is|are)$| (?:is|are|does|do)\b))/i;
/** The same order without what people put before it: "don't forget to remind me", "remind me again in ten minutes", "remind me of the meeting at three". */
const order = (s) => s.replace(/^(?:don't forget to|remember to|(?:make|be) sure (?:to|you)) (?=remind me\b)/i, '').replace(/^(remind me) again(?= \S)/i, '$1').replace(/^(remind me (?:at|by)) ([01]\d|2[0-3]):?([0-5]\d)(?: hours)?\b/i, '$1 $2:$3')
  .replace(new RegExp(`^remind me of (?=(?!(?:what|who|why|how|where|when)\\b).+ (?:at ${T.replace(/\?<\w+>/g, '?:')}|(?<!\\bfor )${LATER})$)`, 'i'), 'remind me about ');
/** "Remind me at five to call", "set a reminder for 3 pm", "wake me at seven", "an alarm for 7 am". */
function enClock(said) {
  // what a speech model hears for "at three" and "at eleven pm"
  const s = said.replace(/\b(at|by) (?:free|tree)\b/i, '$1 three').replace(/^(remind me) (?:of|off)(?: the)? (?=\d{1,2}(?:[:.]\d\d)? ?(?:[ap]\.? ?m\b|o'? ?clock))/i, '$1 at ');
  if (/^wake me\b/i.test(s) || new RegExp(`^(?:(?:tomorrow|tonight|on ${DAYS})[ ,]*)?at ${T}[ ,]*(?:please )?wake me(?: up)?$`, 'i').test(s)) return { kind: 'timer', do: 'wake' };
  const first = s.match(new RegExp(`^(?:at |by )?(${T}|${LATER}|${SOON}),? (?:please )?remind me(?: to| about)?\\s+(.+)$`, 'i'));
  if (first && !TELLS.test(first.at(-1))) return reminder(whenAndWhat(`${/^(?:tomorrow|today|tonight|this|next|on|in|every|the)\b/i.test(first[1]) ? '' : 'at '}${first[1]} to ${first.at(-1)}`));
  const asked = s.match(/^remind me\b[\s,]*(.*)$/i) ?? s.match(new RegExp(`^${VERB}${A}reminders?\\b[\\s,]*(.*)$`, 'i')) ?? s.match(/^(?:(?:an?|new|another) )*reminder (?=(?:at|by|for|to|on|about|today|tonight|tomorrow)\b)(.*)$/i);
  if (asked) return TELLS.test(asked[1]) || /\b(?:in|to|on) my (?:calendar|agenda|diary|(?:to-?\s?do )?list)\b/i.test(asked[1]) ? null : reminder(whenAndWhat(asked[1]));
  const until = s.match(new RegExp(`^(?:${VERB}${A})?timers? (?:until|till) (.+)$`, 'i'));
  if (until) return reminder(whenAndWhat(`at ${until[1]}`));
  if (new RegExp(`^(?:${VERB}${A}alarms?(?: clock)?|alarm (?:at|for) ${T})$`, 'i').test(s)) return { kind: 'timer', do: 'alarm' };
  const alarm = s.match(new RegExp(`^${VERB}${A}(alarms?(?: clock)?|timers?) (?:for|at|to) (.+)$`, 'i')) ?? s.match(new RegExp(`^${VERB}${A}()(.+) alarm$`, 'i'));
  if (!alarm) return null;
  // "Set a timer for 5" is not a time of day: only "minutes" was left out
  if (/^timer/i.test(alarm[1]) && new RegExp(`^(?:\\d+|${HOUR})(?: to .+)?$`, 'i').test(alarm[2])) return null;
  // "a timer for 10 minutes ..." is never a time of day, and one for days is too long
  if (/^timer/i.test(alarm[1]) && /^(?:about |another )?(?:an?|one|two|three|\d+) (?:days?|weeks?)\b/i.test(alarm[2])) return { kind: 'timer', do: 'tooLong' };
  if (/^timer/i.test(alarm[1]) && /^(?:about |another )?[\w-]+(?: (?:hundred|thousand))? (?:hours?|minutes?|mins?|seconds?|secs?)\b/i.test(alarm[2])) return null;
  const when = reminder(whenAndWhat(`at ${alarm[2]}`));
  return !when || (when.do === 'far' && /^timer/i.test(alarm[1])) ? when : /^timer/i.test(alarm[1]) ? when : { kind: 'timer', do: 'alarm' };
}
/** What stands before "timer" and is not the name of one: "increase timer five minutes". */
const NO_NAME = 'how|what|why|when|where|which|who|is|are|was|does|do|did|can|my|the|a|an|this|that|no|not|stop|cancel|end|pause|hold|use|check|show|extend|give|clear|delete|remove|restart|reset|resume'
  + '|increase|decrease|reduce|lower|raise|shorten|lengthen|prolong|change|adjust|snooze|skip|advance|continue|turn|get|move';
const DOES = [
  ['stop', '(?:stop|cancel|end|clear|delete|remove|turn off|switch off|shut off|kill)'],
  ['pause', '(?:pause|hold|freeze)'],
  ['resume', '(?:resume|continue|unpause|go on with)'],
  ['restart', '(?:restart|reset|start over)'],
  ['show', '(?:show|open|see|check|list|go back to|bring up)(?: me)?'],
];
function enTimer(text) {
  // "five minutes from now" is five minutes; (bare() has taken the "now")
  const s = order(bare(text)).replace(/\b(hours?|minutes?|mins?|seconds?|secs?) (?:starting from|from|starting)$/i, '$1').replace(/\b(?:one|a) thousand\b/i, '1000');
  // "remove two minutes from the pasta timer" stops nothing: it is less time
  const off = lengthOfTime(s), less = off && /^(?:remove|delete|clear|cancel|take|cut|drop|knock|shave|subtract|deduct)(?: off)? (?:(?:another|the) )?$/i.test(s.slice(0, off.from)) && s.slice(off.to).match(new RegExp(`^ (?:from|off)(?: of)? ${THE}$`, 'i'));
  if (less) return { kind: 'timer', do: 'add', seconds: -off.seconds, ...meantIn(less) };
  const both = pair(s);
  if (both) return both;
  for (const [does, words] of DOES) {
    const got = s.match(new RegExp(`^${words} ${THE}$`, 'i'));
    if (got && !(got[2] && lengthOfTime(got[2]))) {
      const w = meantIn(got);
      if (does === 'stop' && ofReminders(s, w)) return { kind: 'timer', do: 'stop', all: true, reminders: true };
      return { kind: 'timer', do: does, ...(does === 'show' && w.all ? {} : w) };
    }
  }
  const wiped = s.match(/^(?:wipe|scrap|drop|get rid of) (?:all|every(?: single)?)(?: (?:of )?(?:my|the))? reminders?$/i);
  if (wiped) return { kind: 'timer', do: 'stop', all: true, reminders: true };
  const gone = s.match(new RegExp(`^forget(?: about)? ((?:(?:the|my|that|this|all|both)(?: the| my)? (?:[\\w'&-]+ ){0,2})?)${TIMER}$`, 'i'));
  if (gone) return { kind: 'timer', do: 'stop', ...which(gone[1]) };
  if (/^(?:what|which|how many) (?:timers|reminders) (?:are|do i have|have i got)\b[\w\s]{0,20}$/i.test(s) || /^(?:(?:what are my reminders|do i have any (?:reminders|timers)|my reminders)(?: (?:for )?(?:today|tomorrow))?|(?:when|what)(?:'?s| is) (?:my|the) next reminder|(?:what'?s|whats) (?:(?:are|on) )?(?:my|the) (?:timers?|reminders?)|any (?:timers|reminders)(?: (?:running|set|on))?)$/i.test(s) || /^how (?:much time|much longer|long)(?: is| do i have| have i got)? left$/i.test(s)) return { kind: 'timer', do: 'show' };
  const left = s.match(new RegExp(`^how (?:much|long)\\b[^,]*?\\b(?:left|remains?|remaining|to go)\\b (?:on|in|for|of) ${THE}$`, 'i'))
    ?? s.match(new RegExp(`^how (?:much|long)(?: time| longer)? (?:is|does|do|has|have|until|till) ${THE}(?: (?:have|has|got|is))? ?(?:left|to go|remaining|to run|done)?$`, 'i'));
  if (left && (/\b(?:left|to go|remain)/i.test(s) || (!lengthOfTime(left[1]) && !/^an? /i.test(left[1])))) return { kind: 'timer', do: 'show', ...meantIn(left) };

  // "two more minutes"; "timers for five and ten minutes"
  const { m, times } = masked(s.replace(/\bmore (?=(?:hour|minute|second)s?\b)/i, '')
    .replace(/^(.*\btimers\b.*?)\b([\w-]+)(?:,? and) ([\w-]+) (minutes|hours|seconds)$/i, (all, head, a, b, unit) => (lengthOfTime(`${a} ${unit}`) && lengthOfTime(`${b} ${unit}`) ? `${head}${a} ${unit} and ${b} ${unit}` : all)));
  if (!times.length) return enClock(s);
  if (times.length === 1) {
    const remind = m.match(/^(?:remind me|tell me(?= (?:in ~ )?to\b)) (?:in ~\s*(?:to|about|that)?\s*(.*)|(?:to|about)\s+(.+?)\s+in ~)$/i)
      ?? m.match(/^in ~\s*,?\s*(?:please )?(?:remind me|tell me(?= to\b))\s*(?:to|about|that)?\s*(.*)$/i);
    if (remind) return start([one(times[0], remind[1] ?? remind[2])]);
    if (/^(?:wake me(?: up)? in ~|in ~\s*,?\s*(?:please )?wake me(?: up)?)$/i.test(m)) return start([one(times[0], 'Wake up')]);
    // "pasta timer, eight minutes"; not "reduce the timer five minutes", and the "and" of "and timer for six minutes" is no name
    const bareName = m.match(new RegExp(`^(?:(?:and|then|also|plus)[\\s,]+)*(?!(?:${NO_NAME}|and|then|also|plus|(?:another|new|second) timer)\\b)([\\w'&-]+(?: (?!(?:is|was|for|the|a|an|my|your|this|that)\\b)[\\w'&-]+)?) timer\\s*,?\\s*(?:for |of |at )?~$`, 'i'));
    if (bareName && enOne(m) === null) return start([one(times[0], bareName[1])]);
    if (/^count down(?: from)? ~$/i.test(m)) return start([one(times[0])]);
    const add = m.match(new RegExp(`^(?:add|put) (?:another |an extra )?~(?: more)?(?: (?:to|on) ${THE})?$`, 'i')) ?? m.match(new RegExp(`^(?:give|extend|increase|lengthen|prolong) ${THE} (?:by |another )?~(?: more)?$`, 'i'));
    if (add) return { kind: 'timer', do: 'add', seconds: times[0], ...meantIn(add) };
    const same = m.match(new RegExp(`^${VERB}(two|three|four|five|six|seven|eight|[2-8]) ${TIMER} (?:for|of) ~(?: each)?$`, 'i'));
    if (same) return start(Array.from({ length: number(same[1]) }, () => one(times[0])));
    const name = enOne(m);
    if (name !== null) return start([one(times[0], name)]);
  } else {
    // "stop the five minute timer" went above; here "add two minutes to the five minute timer"
    const add = times.length === 2 && m.match(new RegExp(`^(?:add|put) ~(?: more)? (?:to|on) (?:the |my )?~[\\s-]*${TIMER}$`, 'i'));
    if (add) return { kind: 'timer', do: 'add', seconds: times[0], length: times[1] };
    // "set timers for five minutes and ten minutes", "a five minute timer for eggs and a ten minute timer for pasta"
    const list = m.match(new RegExp(`^${VERB}(?:(?:two|three|four|five|\\d|some|a few|a couple of)\\s+)?${TIMER}\\s*[,:]?\\s*(.+)$`, 'i'));
    const pieces = (list ? list[1] : m).split(/\s*(?:,\s*and\b|,|\band\b|\bplus\b)\s*(?=[^~]*~)/i).map(tidy).filter(Boolean);
    if (pieces.length !== times.length || !(list || new RegExp(TIMER, 'i').test(pieces[0]))) return null;
    const names = pieces.map((p, i) => {
      if (i === 0 && !list) return new RegExp(`^${VERB}`, 'i').test(p) ? enOne(p) : null;
      const plain = p.match(/^(?:(?:one|another|a second)\s+)?(?:for\s+|of\s+)?~(?:\s+(?:for|called|named)?\s*(?:the\s+|my\s+|an?\s+)?([^~]+))?$/i) ?? p.match(/^(?:for\s+)?(?:the\s+|my\s+|an?\s+)?([^~]{1,30}?)\s+(?:for|in|at)\s+~$/i);
      return enOne(p) ?? (plain ? tidy(plain[1] ?? '').replace(new RegExp(`\\s*${TIMER}$`, 'i'), '') : null);
    });
    if (names.every((n) => n !== null)) return start(names.map((n, i) => one(times[i], n)));
  }
  return enClock(s);                                                       // "remind me at three to take a ten minute break"
}

// ---- Chinese --------------------------------------------------------------------------
const ZH_TIMER = '(?:计时器|倒计时|倒数计时|定时器|闹钟|计时|提醒(?!我))';
const ZH_WHICH = '((?:所有|全部|我|那个|这个|[^~，,、。]{1,12}?)?)的?';
const ZH_DOES = [['stop', '(?:停止|取消|关掉|关闭|停掉|结束|删除|删掉)'], ['pause', '暂停'], ['resume', '(?:继续|恢复)'], ['restart', '(?:重置|重新开始)'], ['show', '(?:(?:看看?|看一看|显示|查看)(?:一?下)?|打开)']];
const ZH_LATER = '(?:明天|明早|明晚|后天|後天|大后天|大後天|下?(?:周|週|星期|礼拜|禮拜)[一二三四五六日天末]|下(?:个|個)?(?:周|週|星期|月)|明年|每天|每周|每週|[\\d一二两兩三四五六七八九十]{1,3}天(?:后|之后|以后))';
const ZH_CLOCK = `(?:今天|今日|今晚|${ZH_LATER})?(?:早上|早晨|上午|中午|下午|傍晚|晚上|夜里|凌晨)?(?:\\d{1,2}(?:[:：]\\d\\d|点)|(?:零|[一二两三四五六七八九十]{1,3})点)(?:半|整|钟|一刻|三刻|[\\d一二三四五六七八九十]{1,3}分?)?`;
const ZH_T = `(?<day>今天|今日|今晚)?(?<later>${ZH_LATER})?${ZH_HOUR}`;
// 一点 is also "a bit" and 三点 "three points": alone they are a time only when nothing after them says otherwise
const ZH_ACTION = '(?:去|开会|开會|吃(?!的)|喝(?!的)|起床|睡|出发|出發|出门|出門|打电话|打電話|给|接|关|开|拿|取|交|买|買|做|看|回|到|上班|上课|上課|下班|下课|下課)';
const ZH_REST = '(?:钟|半|整|[一三]刻|[\\d一二三四五六七八九十]{1,3}分|[二三四五]?十)';
const ZH_NO_TIME = `(?!一点(?!${ZH_REST}|${ZH_ACTION}))(?!(?:\\d{1,2}|[一二两三四五六七八九十]{1,3})点(?:注意|小?事(?!后)|建议|建議|意见|意見|要求|内容|內容|重点|重點|原因|东西|東西|[:：]))`;
// "Who is it that wakes me at ten?", "the thing that ...", "not a word to remind me"
const ZH_ASKS = /(?:提醒|叫)我的(?:话|話|时候|時候)|(?:铃声|鈴聲|歌曲?)(?:推荐|推薦)|(?:谁|誰|什么|的(?:人|事|事情|原因|声音|聲音))$|的(?:人)?是|(?:都|也)[没沒]/u;   // the first two: talk about reminding, not an order
const ZH_CLOCKS = [`^(?:设定|设置?|定|开|来)?(?:一)?(?:个)?${ZH_CLOCK}的?闹钟$`, `^(?:设定|设置?|定|开|来)?(?:一)?(?:个)?闹钟[，, ]*(?:到)?${ZH_CLOCK}$`, `^(?:在)?${ZH_CLOCK}(?:的时候)?[，, ]*(?:提醒|叫醒|叫)我.*$`, `^(?:提醒|叫醒|叫)我(?:在|${ZH_NO_TIME})${ZH_CLOCK}.*$`].map((r) => new RegExp(r, 'u'));
const ZH_SET = '(?:设定|设置?|定|加|新建|添加)(?:一)?(?:个)?';
// "给计时器加五分钟": the word for a timer is no name of one
const zhWhich = (words) => (/^(?:所有|全部)/u.test(words) ? { all: true } : /^(?:我的|我|那个|这个)?(?:计时器?|定时器?|倒计时|倒数计时|闹钟)?$/u.test(words) ? {} : which(words.replace(/^(?:我的|那个|这个)/u, '')));
/** The time in a Chinese sentence that has one, what it is for, as it was said, and whether it is an alarm. */
function zhClock(s, said) {
  if (ZH_ASKS.test(s) || /(?:[为為]什|怎[么麼]|如何|多少|哪|[谁誰]|[吗嗎]$|[过過]我)/u.test(s)) return null;
  const from = (got) => (got?.indices.groups.label ? said.slice(...got.indices.groups.label) : '').replace(/^[，,\s]+/u, '');
  if (/^(?:.{0,14}?)(?:叫醒我|叫我(?:起床|起来|醒))/u.test(s) && (/^(?:叫醒我|叫我)/u.test(s) || ZH_CLOCKS.some((r) => r.test(s)) || new RegExp(`^${ZH_LATER}`, 'u').test(s))) return { kind: 'timer', do: 'wake' };
  const later = s.match(new RegExp(`^${ZH_LATER}(?:早上|上午|中午|下午|晚上)?(?:提醒)我(?:一下)?(?<label>.*)$`, 'du')) ?? s.match(new RegExp(`^(?:提醒)我(?:在)?${ZH_LATER}(?:早上|上午|中午|下午|晚上)?(?!.*点)(?<label>.*)$`, 'du'));
  if (later) return { kind: 'timer', do: 'far', label: short(from(later), LONGEST_NAME) };
  // "提醒我三点前回电话", not 三点提醒我以前的同事生日: what stands right behind the time, and not behind 提醒我
  const isBefore = (got) => { const at = got.indices.groups.label?.[0]; return at !== undefined && ((ZH_EARLIER.test(s.slice(at)) && !/我(?:一下)?$/u.test(s.slice(0, at))) || ZH_AHEAD.test(s.slice(at))); };
  // "at noon" without a number, and "set a reminder for three"
  const noon = s.match(new RegExp(`^(?:在)?(?<day>今天|今日)?(?<named>中午|正午|午夜)(?:的时候)?[，, ]*提醒我(?:一下)?(?<label>.*)$`, 'du')) ?? s.match(/^提醒我(?:在)?(?<day>今天|今日)?(?<named>中午|正午|午夜)(?!.*点)(?<label>.*)$/du);
  if (noon && isBefore(noon)) return { kind: 'timer', do: 'event' };
  if (noon) return { kind: 'timer', do: 'clock', h: noon.groups.named === '午夜' ? 0 : 12, m: 0, half: 'exact', day: noon.groups.day ? 'today' : '', label: short(from(noon), LONGEST_NAME) };
  if (/^(?:设定|设置?|定|开|来)(?:一)?(?:个)?闹钟$/u.test(s)) return { kind: 'timer', do: 'alarm' };
  const set = s.match(new RegExp(`^${ZH_SET}(?:在)?${ZH_T}的?提醒$`, 'du')) ?? s.match(new RegExp(`^${ZH_SET}提醒[，, ]*(?:在)?${ZH_T}(?<label>.*)$`, 'du'));
  if (!set && !ZH_CLOCKS.some((r) => r.test(s))) return null;
  if (/闹钟/u.test(s)) return { kind: 'timer', do: 'alarm' };
  const got = set ?? s.match(new RegExp(`^(?:在)?${ZH_T}(?:的时候)?[，, ]*(?:提醒|叫)我(?:一下)?(?<label>.*)$`, 'du')) ?? s.match(new RegExp(`^(?:提醒|叫)我(?:在)?${ZH_T}(?<label>.*)$`, 'du'));
  if (!got) return null;
  if (isBefore(got)) return { kind: 'timer', do: 'event' };
  const { day = '', later: other } = got.groups, label = short(from(got), LONGEST_NAME);
  if (/^(?:起床|起来|起來)$/u.test(label)) return { kind: 'timer', do: 'wake' };
  if (other) return { kind: 'timer', do: 'far', label };
  const at = zhClockOf(got.groups, day);
  if (!at) return null;
  return { kind: 'timer', do: 'clock', ...at, day: day && !(/晚/.test(day) && at.half === 'am') ? 'today' : '', label };
}
/** Without "don't forget" before "remind me". */
const zhOrder = ({ s, said }) => { const n = s.match(/^(?:[记記]得|别忘了?|別忘了?|不要忘了)(?:要)?[，, ]*(?=.*提醒我)/u)?.[0].length ?? 0; return { s: s.slice(n), said: said.slice(n) }; };
function zhTimer(text) {
  const { s, said } = zhOrder(bareZh(text));
  // as "what reminders do I have" is answered (above, in enTimer)
  if (/^(?:今天)?(?:我)?(?:今天)?(?:还|還)?(?:都)?(?:有|设了|設了|定了)?(?:什么|什麼|哪些)提醒$|^(?:今天)?(?:我)?(?:今天)?有(?:什么|什麼|哪些)提醒$|^我的提醒(?:有哪些|有什么|有什麼)?$/u.test(s)) return { kind: 'timer', do: 'show' };
  const asSaid = (got, n) => (got[n] === undefined ? '' : said.slice(got.indices[n][0], got.indices[n][1]));
  const meant = (got) => zhWhich(/^(?:所有|全部|我|那个|这个)/u.test(got[1]) ? got[1] : asSaid(got, 1));
  const less = s.match(new RegExp(`^(?:从|把|给|将)?${ZH_WHICH}${ZH_TIMER}(?:里面?|上)?(?:再)?(?:减(?:去|掉|少)?|去掉|扣[掉除去]?|删[掉除去]|缩短|少)(.+)$`, 'du')), off = less && lengthOfTime(less[2]);
  if (off && !off.from && off.to === less[2].length) return { kind: 'timer', do: 'add', seconds: -off.seconds, ...meant(less) };
  for (const [does, words] of ZH_DOES) {
    const got = s.match(new RegExp(`^${words}${ZH_WHICH}${ZH_TIMER}$`, 'du')) ?? s.match(new RegExp(`^把${ZH_WHICH}${ZH_TIMER}(?:都)?${words}$`, 'du'));
    if (got && does === 'stop' && /(?:所有|全部)(?:的)?提醒|提醒(?:都|全部)/u.test(s)) return { kind: 'timer', do: 'stop', all: true, reminders: true };
    if (got) { const w = meant(got); return { kind: 'timer', do: does, ...(does === 'show' && w.all ? {} : w) }; }
  }
  if (/^把(?:我的)?(?:(?:所有|全部)(?:的)?提醒(?:都|全部?)?|提醒(?:都|全部))(?:给我)?(?:取消|删除|删掉|清除|清空)(?:掉|了)?$/u.test(s)) return { kind: 'timer', do: 'stop', all: true, reminders: true };
  // 忘了 is also "I forgot to": then only the timer itself
  const gone = s.match(new RegExp(`^(?:忘掉(?!关于|有关)${ZH_WHICH}|(?:忘了|忘记)((?:所有|全部|我|那个|这个)?)的?)${ZH_TIMER}$`, 'du')) ?? s.match(new RegExp(`^把${ZH_WHICH}${ZH_TIMER}(?:都)?(?:忘掉|忘了|忘记)$`, 'du'));
  if (gone) return { kind: 'timer', do: 'stop', ...(gone[1] === undefined ? zhWhich(gone[2]) : meant(gone)) };
  const left = s.match(new RegExp(`^(?:(.{0,12}?)的?${ZH_TIMER})?还[剩有]多(?:久|少时间|长时间)$`, 'du'));
  if (left && !/[节節年考假]|生日/u.test(left[1] ?? '')) return { kind: 'timer', do: 'show', ...(left[1] ? meant(left) : {}) };

  // the lengths of time, with everything else at a known place in the sentence as it was said
  const times = [], parts = [];
  let at = 0;
  for (let t = lengthOfTime(s); t; t = lengthOfTime(s.slice(at))) { parts.push([at, at + t.from]); times.push(t.seconds); at += t.to; }
  parts.push([at, s.length]);
  if (!times.length) return zhClock(s, said);
  const m = parts.map(([a, b]) => s.slice(a, b)).join('~');
  if (times.length === 1) {
    const cut = (got, n) => {                                              // a piece of m, as it was said
      if (got[n] === undefined) return '';
      const [a, b] = got.indices[n], tilde = m.indexOf('~'), move = a > tilde ? parts[1][0] - tilde - 1 : 0;
      return said.slice(a + move, b + move);
    };
    const remind = m.match(/^(?:再?过)?~\s*(?:后|之后|以后)?\s*(?:提醒|叫醒|叫)我?\s*(.*)$/du) ?? m.match(/^(?:提醒|叫醒|叫)我(?:在)?~\s*(?:后|之后|以后)\s*(.*)$/du);
    if (/^定时\s*~$/u.test(m)) return start([one(times[0])]);
    if (remind) return start([one(times[0], cut(remind, 1))]);
    const add = m.match(new RegExp(`^(?:给|把|在)?${ZH_WHICH}(?:${ZH_TIMER})?(?:上)?(?:再|多)?加(?:上)?~$`, 'du'));
    // "给我加一分" is a point in a game: a minute is said with 钟, or with the timer
    const point = /分(?![钟鐘])/u.test(s) && !new RegExp(ZH_TIMER, 'u').test(s);
    if (add && !point && (/^[再多]?$/u.test(add[1]) || new RegExp(ZH_TIMER, 'u').test(m))) return { kind: 'timer', do: 'add', seconds: times[0], ...zhWhich(cut(add, 1).replace(/^[再多]$/u, '')) };
    const VERB = '(?:设定|设置?|开始|定|来|启动|开|做|加)?', SET = `(?:再(?:[给給]我|[帮幫]我)?${VERB}一?个|${VERB}(?:一)?(?:个)?)\\s*`;     // "再来一个蒸蛋的计时器": one more; "再加两分钟煎鱼计时器" is more time
    for (const shape of [`^${SET}~\\s*的?([^~，,。]{0,10}?)的?${ZH_TIMER}$`, `^${SET}([^~，,。]{0,10}?)的?${ZH_TIMER}\\s*[，,:：]?\\s*~$`]) {
      const got = m.match(new RegExp(shape, 'du'));
      if (got && !/[?？吗能会是几什怎]/u.test(got[1])) return start([one(times[0], tidy(cut(got, 1)).replace(/^钟$/u, ''))]);
    }
    return zhClock(s, said);                                               // "15点30分" has a length of time in it
  }
  // "设两个计时器：五分钟煮蛋，十分钟煮面"
  const head = m.match(new RegExp(`^(?:设定|设置?|开始|定|来|启动|开)?(?:[两二三四几\\d]个)${ZH_TIMER}\\s*[，,:：]?\\s*`, 'u'));
  if (!head) return null;
  const pieces = m.slice(head[0].length).split(/[，,、和]/u).map((p) => p.trim()).filter(Boolean);
  if (pieces.length !== times.length || !pieces.every((p) => /^[^~]{0,10}~[^~]{0,10}$/u.test(p))) return null;
  return start(pieces.map((p, i) => one(times[i], tidy(p.replace('~', '').replace(/^一个|^的/u, '')))));
}

// ---- what becomes of a time of day -----------------------------------------------------

const SAY = {
  en: { wake: "The glasses make no sound, so they can't wake you. Use an alarm on your phone.", alarm: 'The glasses make no sound. For an alarm, use your phone. They can show you something, though: "remind me at three to call home".',
    repeat: 'A reminder cannot repeat. Set one at a time, for example: remind me in one hour to drink water.',
    before: 'I cannot count back from a time said before. Say the time itself, for example: remind me at 2:40.',
    event: 'Nothing set. I can only remind you at a time, not before or after something. Say the time, for example: remind me at 2:50 to get ready.',
    when: 'When? Say, for example: remind me at three to call home.', far: 'That is too far ahead for a reminder here: it is lost when CanUEven closes.', soon: 'For later today, say it with “today” or “tonight”.', todo: (l) => `Say: add ${l} to my to-do list.`,
    which: (t) => `Nothing set. ${t} AM or ${t} PM? Say it all again with am or pm.`,
    passed: (t) => `${t} has already passed today. For tomorrow, say it with “tomorrow”.`, tomorrow: (t) => `${t} tomorrow`, night: (at) => `Lost if CanUEven closes. For tonight, say: remind me at ${at}.` },
  zh: { wake: '眼镜没有声音，叫不醒你。请用手机闹钟。', alarm: '眼镜没有声音，闹钟请用手机。眼镜可以显示提醒，例如：三点提醒我打电话回家。',
    repeat: '提醒不能重复。一次设一个，例如：一小时后提醒我喝水。', before: '不能从刚才说的时间往前推。请直接说时间，例如：两点四十提醒我。',
    event: '没有设置：只能按说定的时间提醒，不能按“之前”或“之后”。请说出准确的时间，把整句再说一遍。',
    when: '什么时候？例如：三点提醒我打电话回家。', far: '超过 12 小时的提醒这里设不了：CanUEven 一关闭，提醒就没了。', soon: '如果是今天晚些时候，请说上“今天”或“今晚”。', todo: (l) => `可以说：把${l}加到待办清单。`,
    which: (t) => `没有设置。是上午${t}还是下午${t}？请带上“上午”或“下午”再说一遍。`,
    passed: (t) => `今天的${t}已经过了。如果是明天，请说上“明天”。`, tomorrow: (t) => `明天${t}`, night: (at) => `CanUEven 关闭后提醒就没了。如果是今晚，可以说：凌晨${at}提醒我。` },
};
const NONE = {
  en: { unclear: (p) => `Nothing set. I did not understand "${p}". Say all of them again.`, not: (why, p) => `Nothing set. "${p}": ${why}`, set: (n) => `${n} reminders:` },
  zh: { unclear: (p) => `一个也没设。没听懂“${p}”。请把全部再说一遍。`, not: (why, p) => `一个也没设。“${p}”：${why}`, set: (n) => `${n}个提醒：` },
};
/** Several in one sentence: all of them, each listed with its time and name, or none. */
function severalAnswer(asked, ctx, now) {
  const none = NONE[ctx.zh ? 'zh' : 'en'], lines = [], timers = [];
  if (asked.do === 'unclear') return { reply: none.unclear(asked.part) };
  let other = '';
  for (const { part, asked: it } of asked.items) {
    const got = it.do === 'start' ? { tool: { seconds: it.seconds, label: it.label } } : clockAnswer(it, ctx, now);
    if (!got.tool) return { reply: none.not(got.reply.split('\n')[0], part) };
    const { seconds, label, at, clock: minutes } = got.tool, said = got.reply?.split('\n') ?? [];
    timers.push({ seconds, label, ...(at ? { at, clock: minutes } : {}) });
    lines.push([at ? said[0] : timeIn(now + seconds * 1000, ctx), label && label[0].toUpperCase() + label.slice(1)].filter(Boolean).join(' '));
    if (at && nextTime(it, { zone: ctx.zone, now }).night) other ||= said.at(-2);                // "Lost if CanUEven closes. For tonight, say: ..."
  }
  return { reply: [none.set(timers.length), ...lines, other, ctx.zh ? '（在眼镜上打开）' : '(Opens on the glasses.)'].filter(Boolean).join('\n'), tool: { kind: 'timer', do: 'start', timers } };
}
/** The answer to what names a time of day or cannot be done (do: 'clock', 'far', 'wake', 'alarm', 'when', 'repeat', 'before' or 'event'), or null for the other requests. */
export function clockAnswer(asked, ctx, now = Date.now()) {
  const say = ctx.lang === 'zh-Hant' ? tableInTaiwan(SAY.zh) : ctx.zh ? SAY.zh : SAY.en, hasList = () => !ctx.cfg?.workIq && !connect.lacks(ctx).includes('todos');
  const far = (hint) => ({ reply: [say.far, ...(hint ? [hint] : []), ...(asked.label && hasList() ? [say.todo(asked.label)] : [])].join('\n') });
  if (asked.do === 'several' || asked.do === 'unclear') return severalAnswer(asked, ctx, now);
  if (asked.do === 'far') return far();
  if (asked.do !== 'clock') return ['wake', 'alarm', 'when', 'repeat', 'before', 'event'].includes(asked.do) ? { reply: say[asked.do] } : null;
  const { at, passed, night } = nextTime(asked, { zone: ctx.zone, now });
  const two = (n) => String(n).padStart(2, '0'), pm = asked.half === 'pm' ? (asked.h % 12) + 12 : asked.half === 'am' ? asked.h % 12 : asked.h;
  if (passed || (!at && passedToday(asked, { zone: ctx.zone, now }))) return { reply: say.passed(ctx.hour12 ? `${ctx.zh && asked.half ? (pm < 12 ? '上午' : '下午') : ''}${pm % 12 || 12}:${two(asked.m)}${!ctx.zh && asked.half ? (pm < 12 ? ' AM' : ' PM') : ''}` : `${pm}:${two(asked.m)}`) };
  if (!at) return far(asked.day ? '' : say.soon);
  // a bare hour that lands on another day, or late at night, is not guessed: which one is asked
  if (whichHalf(asked, at, { zone: ctx.zone, now })) return { reply: say.which(`${asked.h}${asked.m ? `:${two(asked.m)}` : ''}`) };
  const label = asked.label && /^[a-z]/.test(asked.label) ? asked.label[0].toUpperCase() + asked.label.slice(1) : asked.label;
  // seconds as well: a page from before this knows only those
  // said from noon on, "at three" is tomorrow afternoon's: the answer says so, and how to have the one tonight
  const when = night ? say.tomorrow(timeIn(at, ctx)) : timeIn(at, ctx), other = night ? say.night(ctx.zh ? `${asked.h % 12}点${asked.m ? `${asked.m}分` : ''}` : timeIn(night, { ...ctx, hour12: true })) : '';
  return { reply: [when, label, other, ctx.zh ? '（在眼镜上打开）' : '(Opens on the glasses.)'].filter(Boolean).join('\n'), tool: { kind: 'timer', do: 'start', seconds: Math.max(1, Math.round((at - now) / 1000)), at, clock: minutesIn(at, ctx), label: asked.label } };
}
// "Start a timer, she's gone down for her nap": a timer with no length, and a remark. The length is asked for, for
// nobody may make one up. With another order beside it the sentence is not for here.
const LENGTHLESS = /^(?:set|start|run)(?: me)? (?:a|another) (?:new )?timer(?: (?:for|on) (?:the |my )?([\p{L}][\p{L} ]{0,28}?))?(?=$|\s*[,.;!])/iu;
const ZH_LENGTHLESS = /^(?:设定|设置?|設定|設置?|定|开|開|开始|開始)(?:一)?(?:个|個)(?:计时器|計時器|定时器|定時器)(?=$|[，,。！!])/u;
const MORE_ORDERS = /\b(?:and|then|also|add|put|remind|set|start|stop|cancel|send|call|text|list|at|until|till)\b|\d|然后|然後|并|並|再|加|提醒|点|點/iu;
function lengthless(text) {
  const s = text.trim().replace(/[.!。！\s]+$/u, ''), got = LENGTHLESS.exec(s) ?? ZH_LENGTHLESS.exec(s);
  if (!got || lengthOfTime(s) || MORE_ORDERS.test(s.slice(got[0].length))) return null;
  return new RegExp(`^${NUMBER}\\b`, 'i').test(got[1] ?? '') ? null : got[1] ?? '';          // "a timer for five" has its number
}
// "三点前提醒我回电话", "周五前记得提醒我交报告", "设个三点前的提醒"; "老板三点前提醒我…" only tells of it
const ZH_BY = `(?:在|赶在|最晚|最迟|大概|你|今[天日晚]|${ZH_LATER}){0,3}(?:${ZH_HOUR.replace(/\?<\w+>/g, '?:')}|中午|今天|今晚|${ZH_LATER})(?:之前|以前|前)`;
const ZH_BY_TIME = new RegExp(`^${ZH_BY}(?:[\\d一二两三四五六七八九十半]+个?(?:分钟|小时|刻钟))?[，,]?(?:一定)?(?:[记記]得|要)?提醒我(?![们了过過的])|^${ZH_SET}${ZH_BY}的?提醒`, 'u');
/** Asked after all that could know better: whoever says "remind me" waits for it, so the AI must not answer as if it was done. */
export const lostReminder = {
  name: 'basics',
  match(text) {
    const noLength = lengthless(String(text ?? ''));
    if (noLength !== null) return { kind: 'timer', do: 'howLong', label: noLength };
    const zh = isChinese(String(text ?? ''));
    if (zh && ZH_BY_TIME.test(zhOrder(bareZh(text)).s) && !/(?<![好行以])[吗嗎][？?。\s]*$/u.test(text)) return { kind: 'timer', do: 'event' };
    if (zh) { const { s } = zhOrder(bareZh(text)); return new RegExp(`^(?:(?:到时候?|请|早上|上午|中午|下午|傍晚|晚上|半夜|夜里|今晚|睡前|.{1,6}(?:之前|之后|以后|的时候))[，, ]*)?提醒我(?!们)|^${ZH_SET}提醒`, 'u').test(s) && !ZH_ASKS.test(s) && !/[为為]什|什[么麼]|怎[么麼]|如何|多少|哪|[谁誰]|[几幾][点點号號个個]|[吗嗎]$/u.test(s) ? { kind: 'timer', do: 'when' } : null; }
    const s = order(bare(text)), rest = (s.match(/^(?:(?:in the (?:morning|afternoon|evening)|later|(?:after|before|when|once|as soon as) .{2,40}?),? (?<!\b(?:would|could|did|said|to) )(?=remind me (?:to|about)\b))?remind me\b[\s,]*(.*)$/i) ?? s.match(new RegExp(`^${VERB}${A}reminder\\b(?! app)[\\s,]*(.*)$`, 'i')))?.[1];
    return rest === undefined || TELLS.test(rest) ? null : { kind: 'timer', do: 'when' };
  },
  run: async (asked, ctx) => { const off = toolOff(ctx, asked); return off ? offSaid(ctx, off) : asked.do === 'howLong' ? { reply: await ctx.script(words(ctx).howLong(asked.label)) } : clockAnswer(asked, ctx); },
};

// ---- as plain text --------------------------------------------------------------------
const clock = (s) => (s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}` : String(Math.floor(s / 60))) + `:${String(s % 60).padStart(2, '0')}`;
export function timerText(tool, zh, onGlasses) {
  if (tool.do === 'tooLong') return zh ? '计时最长 24 小时。' : 'A timer can run for 24 hours at most.';
  if (tool.do !== 'start') return onGlasses;
  return `${(tool.timers ?? [tool]).map((t) => `${zh ? '计时' : 'Timer'} ${clock(t.seconds)}${t.label ? `\n${t.label}` : ''}`).join('\n')}\n${onGlasses}`;
}
