// What people say to timers. Several run at once, each with a name ("the pasta timer") or, without
// one, known by its length ("the five minute timer"). The computer only recognises the request;
// which timers there are is known to the page on the phone (glasses/timer.js), which finds the one
// that is meant.
//
//   { kind: 'timer', do: 'start', seconds, label }            one timer
//   { kind: 'timer', do: 'start', timers: [{ seconds, label }] }   two or more, said in one sentence
//   { kind: 'timer', do: 'tooLong' }
//   { kind: 'timer', do: 'clock' }                            asked for a time of day: only lengths of time work
//   { kind: 'timer', do: 'show' | 'stop' | 'pause' | 'resume' | 'restart' | 'add', ... } with
//       name: 'pasta', length: 300 or order: 1 (which one), all: true (every one), seconds (add: how much)
//
// A start or a stop can have instead: [{ seconds, label }] (server.mjs adds it): the timers of a
// misheard request. A start takes their place; a stop only takes them away, and the page shows the reply.
import { isChinese } from '../lib.mjs';
import { lengthOfTime, short, tidy, bare, bareZh } from './said.mjs';

const LONGEST_TIMER = 24 * 3600;           // seconds
const LONGEST_NAME = 40;                   // characters
export const MOST_TIMERS = 8;              // at once (glasses/timer.js holds to it)

export function timerRequest(text) {
  const s = String(text ?? '');
  if (!s.trim() || s.length > 300) return null;
  return isChinese(s) ? zhTimer(s) : enTimer(s);
}

/** The sentence with every length of time as "~", and the lengths. */
function masked(s) {
  const times = [];
  let out = '', rest = s;
  for (let t = lengthOfTime(rest); t; t = lengthOfTime(rest)) {
    out += `${rest.slice(0, t.from)}~`; times.push(t.seconds); rest = rest.slice(t.to);
  }
  return { m: out + rest, times };
}
const one = (seconds, label) => ({ seconds, label: short(label ?? '', LONGEST_NAME) });
function start(timers) {
  if (timers.some((t) => t.seconds > LONGEST_TIMER)) return { kind: 'timer', do: 'tooLong' };
  return timers.length === 1 ? { kind: 'timer', do: 'start', ...timers[0] } : { kind: 'timer', do: 'start', timers: timers.slice(0, MOST_TIMERS) };
}

// ---- English --------------------------------------------------------------------------
const TIMER = '(?:timers?|countdowns?|alarms?)';
const VERB = '(?:(?:set|start|give|make|begin|create|run|do|put|add)(?: me| up| on)?\\s+)';
const A = "(?:an?\\s+|at\\s+|the\\s+|my\\s+|another\\s+|one more\\s+|new\\s+|second\\s+)*";
const NAMED = `((?!~|for\\b|me\\b|my\\b|a\\b|the\\b)[\\w'&-]+(?: (?!for\\b|about\\b|with\\b|on\\b|of\\b|timer|alarm)[\\w'&-]+){0,3}?)`;
// ("from the pasta" is what the speech model makes of "for the pasta")
const FOR = '(?:\\s*,?\\s*(?:for|from|to|called|named|labell?ed|,)\\s*(?:the\\s+|my\\s+)?([^~]+))?';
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

/** Which timer is meant, out of what stands before "timer": {} for "the timer", { all }, { name }, { length } or { order }. */
function which(words) {
  const w = tidy(String(words ?? '').replace(/^(?:(?:the|my|a|an|that|this|running|current)\b\s*)+/i, ''));
  if (!w) return {};
  if (/^(?:all|both|every|all of|both of|all the|all my|both the|both my|all of the|all of my|both of the|both of my|所有|全部)$/i.test(w)) return { all: true };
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
const HOUR = '(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)';
const CLOCK = `(?:(?:half past|(?:a )?quarter (?:past|to)|\\w+ (?:past|to)) (?:\\d{1,2}|${HOUR})|\\d{1,2}(?:[:.]\\d\\d)?|${HOUR}(?: (?:oh |o' ?)?(?:ten|fifteen|twenty|thirty|forty|fifty|five|forty-five))?|noon|midday|midnight)`
  + "(?: ?(?:[ap]\\.? ?m\\.?|o'? ?clock))?(?: (?:in the (?:morning|afternoon|evening)|at night|today|tonight|tomorrow(?: morning)?))?";
/** "Set an alarm for 7 am", "remind me at five to call": a time of day, which nothing here keeps.
 *  "Set a timer for 5" is not one: only "minutes" was left out. */
const CLOCKS = [`^${VERB}${A}(?:alarms?(?: clock)? (?:for|at|to)|timers? (?:for|at|to)(?! (?:\\d{1,2}|${HOUR})(?: to .+)?$)) ${CLOCK}(?: to .+)?$`, `^${VERB}${A}${CLOCK} alarm$`, `^wake me(?: up)? (?:tomorrow |tonight )?at ${CLOCK}$`,
  `^remind me (?:today |tonight |tomorrow )?at ${CLOCK}(?: (?:to|about|that) .+)?$`, `^remind me to .+ at ${CLOCK}$`].map((r) => new RegExp(r, 'i'));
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
  const s = bare(text);
  for (const [does, words] of DOES) {
    const got = s.match(new RegExp(`^${words} ${THE}$`, 'i'));
    if (got && !(got[2] && lengthOfTime(got[2]))) { const w = meantIn(got); return { kind: 'timer', do: does, ...(does === 'show' && w.all ? {} : w) }; }
  }
  const gone = s.match(new RegExp(`^forget(?: about)? ((?:(?:the|my|that|this|all|both)(?: the| my)? (?:[\\w'&-]+ ){0,2})?)${TIMER}$`, 'i'));
  if (gone) return { kind: 'timer', do: 'stop', ...which(gone[1]) };
  if (/^(?:what|which|how many) timers (?:are|do i have|have i got)\b[\w\s]{0,20}$/i.test(s) || /^how (?:much time|much longer|long)(?: is| do i have| have i got)? left$/i.test(s)) return { kind: 'timer', do: 'show' };
  const left = s.match(new RegExp(`^how (?:much|long)\\b[^,]*?\\b(?:left|remains?|remaining|to go)\\b (?:on|in|for|of) ${THE}$`, 'i'))
    ?? s.match(new RegExp(`^how (?:much|long)(?: time| longer)? (?:is|does|do|has|have|until|till) ${THE}(?: (?:have|has|got|is))? ?(?:left|to go|remaining|to run|done)?$`, 'i'));
  if (left && (/\b(?:left|to go|remain)/i.test(s) || (!lengthOfTime(left[1]) && !/^an? /i.test(left[1])))) return { kind: 'timer', do: 'show', ...meantIn(left) };

  // "two more minutes"; "timers for five and ten minutes"
  const { m, times } = masked(s.replace(/\bmore (?=(?:hour|minute|second)s?\b)/i, '')
    .replace(/^(.*\btimers\b.*?)\b([\w-]+)(?:,? and) ([\w-]+) (minutes|hours|seconds)$/i, (all, head, a, b, unit) => (lengthOfTime(`${a} ${unit}`) && lengthOfTime(`${b} ${unit}`) ? `${head}${a} ${unit} and ${b} ${unit}` : all)));
  if (!times.length) return CLOCKS.some((r) => r.test(s)) ? { kind: 'timer', do: 'clock' } : null;
  if (times.length === 1) {
    const remind = m.match(/^(?:remind me|tell me(?= (?:in ~ )?to\b)) (?:in ~\s*(?:to|about|that)?\s*(.*)|(?:to|about)\s+(.+?)\s+in ~)$/i)
      ?? m.match(/^in ~\s*,?\s*(?:please )?(?:remind me|tell me(?= to\b))\s*(?:to|about|that)?\s*(.*)$/i);
    if (remind) return start([one(times[0], remind[1] ?? remind[2])]);
    if (/^(?:wake me(?: up)? in ~|in ~\s*,?\s*(?:please )?wake me(?: up)?)$/i.test(m)) return start([one(times[0], 'Wake up')]);
    // "pasta timer, eight minutes"; not "reduce the timer five minutes"
    const bareName = m.match(new RegExp(`^(?!(?:${NO_NAME})\\b)([\\w'&-]+(?: (?!(?:is|was|for|the|a|an|my|your|this|that)\\b)[\\w'&-]+)?) timer\\s*,?\\s*(?:for |of |at )?~$`, 'i'));
    if (bareName && enOne(m) === null) return start([one(times[0], bareName[1])]);
    if (/^count down(?: from)? ~$/i.test(m)) return start([one(times[0])]);
    const add = m.match(new RegExp(`^(?:add|put) (?:another |an extra )?~(?: more)?(?: (?:to|on) ${THE})?$`, 'i')) ?? m.match(new RegExp(`^(?:give|extend|increase|lengthen|prolong) ${THE} (?:by |another )?~(?: more)?$`, 'i'));
    if (add) return { kind: 'timer', do: 'add', seconds: times[0], ...meantIn(add) };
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
      const plain = p.match(/^(?:(?:one|another|a second)\s+)?(?:for\s+|of\s+)?~(?:\s+(?:for|called|named)?\s*(?:the\s+|my\s+)?([^~]+))?$/i) ?? p.match(/^(?:for\s+)?(?:the\s+|my\s+)?([^~]{1,30}?)\s+(?:for|in|at)\s+~$/i);
      return enOne(p) ?? (plain ? tidy(plain[1] ?? '').replace(new RegExp(`\\s*${TIMER}$`, 'i'), '') : null);
    });
    if (names.every((n) => n !== null)) return start(names.map((n, i) => one(times[i], n)));
  }
  return null;
}

// ---- Chinese --------------------------------------------------------------------------
const ZH_TIMER = '(?:计时器|倒计时|倒数计时|定时器|闹钟|计时)';
const ZH_WHICH = '((?:所有|全部|我|那个|这个|[^~，,、。]{1,12}?)?)的?';
const ZH_DOES = [['stop', '(?:停止|取消|关掉|关闭|停掉|结束|删除|删掉)'], ['pause', '暂停'], ['resume', '(?:继续|恢复)'], ['restart', '(?:重置|重新开始)'], ['show', '(?:看看?|显示|打开|查看)']];
const ZH_CLOCK = '(?:今天|今晚|明天|明早|明晚)?(?:早上|早晨|上午|中午|下午|晚上|凌晨)?(?:\\d{1,2}(?:[:：]\\d\\d|点)|[一二两三四五六七八九十]{1,3}点)(?:半|整|钟|一刻|三刻|[\\d一二三四五六七八九十]{1,3}分?)?';
// 一点 is also "a bit" and 三点 "three points": alone they are a time only when nothing after them says otherwise
const ZH_ACTION = '(?:去|开会|开會|吃(?!的)|喝(?!的)|起床|睡|出发|出發|出门|出門|打电话|打電話|给|接|关|开|拿|取|交|买|買|做|看|回|到|上班|上课|上課|下班|下课|下課)';
const ZH_REST = '(?:钟|半|整|[一三]刻|[\\d一二三四五六七八九十]{1,3}分|[二三四五]?十)';
const ZH_NO_TIME = `(?!一点(?!${ZH_REST}|${ZH_ACTION}))(?!(?:\\d{1,2}|[一二两三四五六七八九十]{1,3})点(?:注意|小?事(?!后)|建议|建議|意见|意見|要求|内容|內容|重点|重點|原因|东西|東西|[:：]))`;
// "Who is it that wakes me at ten?", "the thing that ...", "not a word to remind me"
const ZH_ASKS = /(?:谁|誰|什么|的(?:人|事|事情|原因|声音|聲音))$|的(?:人)?是|(?:都|也)[没沒]/u;
const ZH_CLOCKS = [`^(?:设定|设置?|定|开|来)?(?:一)?(?:个)?${ZH_CLOCK}的?闹钟$`, `^(?:设定|设置?|定|开|来)?(?:一)?(?:个)?闹钟[，, ]*(?:到)?${ZH_CLOCK}$`, `^(?:在)?${ZH_CLOCK}(?:提醒|叫醒|叫)我.*$`, `^(?:提醒|叫醒|叫)我(?:在|${ZH_NO_TIME})${ZH_CLOCK}.*$`].map((r) => new RegExp(r, 'u'));
const zhWhich = (words) => (/^(?:所有|全部)/u.test(words) ? { all: true } : /^(?:我|那个|这个)?$/u.test(words) ? {} : which(words.replace(/^(?:我的|那个|这个)/u, '')));
function zhTimer(text) {
  const { s, said } = bareZh(text);
  const asSaid = (got, n) => (got[n] === undefined ? '' : said.slice(got.indices[n][0], got.indices[n][1]));
  const meant = (got) => zhWhich(/^(?:所有|全部|我|那个|这个)/u.test(got[1]) ? got[1] : asSaid(got, 1));
  for (const [does, words] of ZH_DOES) {
    const got = s.match(new RegExp(`^${words}${ZH_WHICH}${ZH_TIMER}$`, 'du')) ?? s.match(new RegExp(`^把${ZH_WHICH}${ZH_TIMER}(?:都)?${words}$`, 'du'));
    if (got) { const w = meant(got); return { kind: 'timer', do: does, ...(does === 'show' && w.all ? {} : w) }; }
  }
  // 忘了 is also "I forgot to": then only the timer itself
  const gone = s.match(new RegExp(`^(?:忘掉(?!关于|有关)${ZH_WHICH}|(?:忘了|忘记)((?:所有|全部|我|那个|这个)?)的?)${ZH_TIMER}$`, 'du')) ?? s.match(new RegExp(`^把${ZH_WHICH}${ZH_TIMER}(?:都)?(?:忘掉|忘了|忘记)$`, 'du'));
  if (gone) return { kind: 'timer', do: 'stop', ...(gone[1] === undefined ? zhWhich(gone[2]) : meant(gone)) };
  const left = s.match(new RegExp(`^(?:(.{0,12}?)的?${ZH_TIMER})?还[剩有]多(?:久|少时间|长时间)$`, 'du'));
  if (left) return { kind: 'timer', do: 'show', ...(left[1] ? meant(left) : {}) };

  // the lengths of time, with everything else at a known place in the sentence as it was said
  const times = [], parts = [];
  let at = 0;
  for (let t = lengthOfTime(s); t; t = lengthOfTime(s.slice(at))) { parts.push([at, at + t.from]); times.push(t.seconds); at += t.to; }
  parts.push([at, s.length]);
  if (!times.length) return !ZH_ASKS.test(s) && ZH_CLOCKS.some((r) => r.test(s)) ? { kind: 'timer', do: 'clock' } : null;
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
    if (add && (/^[再多]?$/u.test(add[1]) || new RegExp(ZH_TIMER, 'u').test(m))) return { kind: 'timer', do: 'add', seconds: times[0], ...zhWhich(cut(add, 1).replace(/^[再多]$/u, '')) };
    const SET = '(?:设定|设置?|开始|定|来|启动|开|做|加)?(?:一)?(?:个)?\\s*';
    for (const shape of [`^${SET}~\\s*的?([^~，,。]{0,10}?)的?${ZH_TIMER}$`, `^${SET}([^~，,。]{0,10}?)的?${ZH_TIMER}\\s*[，,:：]?\\s*~$`]) {
      const got = m.match(new RegExp(shape, 'du'));
      if (got && !/[?？吗能会是几什怎]/u.test(got[1])) return start([one(times[0], tidy(cut(got, 1)).replace(/^钟$/u, ''))]);
    }
    return null;
  }
  // "设两个计时器：五分钟煮蛋，十分钟煮面"
  const head = m.match(new RegExp(`^(?:设定|设置?|开始|定|来|启动|开)?(?:[两二三四几\\d]个)${ZH_TIMER}\\s*[，,:：]?\\s*`, 'u'));
  if (!head) return null;
  const pieces = m.slice(head[0].length).split(/[，,、和]/u).map((p) => p.trim()).filter(Boolean);
  if (pieces.length !== times.length || !pieces.every((p) => /^[^~]{0,10}~[^~]{0,10}$/u.test(p))) return null;
  return start(pieces.map((p, i) => one(times[i], tidy(p.replace('~', '').replace(/^一个|^的/u, '')))));
}

// ---- as plain text --------------------------------------------------------------------
const clock = (s) => (s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}` : String(Math.floor(s / 60))) + `:${String(s % 60).padStart(2, '0')}`;
export function timerText(tool, zh, onGlasses) {
  if (tool.do === 'tooLong') return zh ? '计时最长 24 小时。' : 'A timer can run for 24 hours at most.';
  if (tool.do === 'clock') return zh ? '这里没有闹钟，只能按时长计时。可以说“二十分钟后提醒我关火”。' : 'There is no alarm clock here, only timers for a length of time. Say, for example, "remind me in 20 minutes to turn off the oven".';
  if (tool.do !== 'start') return onGlasses;
  return `${(tool.timers ?? [tool]).map((t) => `${zh ? '计时' : 'Timer'} ${clock(t.seconds)}${t.label ? `\n${t.label}` : ''}`).join('\n')}\n${onGlasses}`;
}
