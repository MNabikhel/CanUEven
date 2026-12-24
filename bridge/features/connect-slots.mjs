// "When can we meet?" "Find an hour this week." The free times between what is in the owner's
// calendars, worked out by the code below: no model sees any of it, and nothing is saved.
//
// The phone gets the times, the bars and the names of whole-day entries. The titles of meetings
// stay on this computer. features/connect.mjs asks here; glasses/slots.js draws it.
//
// All clock times are those of the place the phone says it is in (ctx.zone), which can be another
// one than this computer's. A whole-day entry is a day on the wall, the same one everywhere.
import { isChinese } from '../lib.mjs';
import { dayText } from '../connectors/events.mjs';
import { LINE_WIDTH, widthOf } from '../glasses/text.js';
// connect.mjs imports this file too: its names are used only inside functions, never while loading
import { WHEN, ZH_WHEN, POLITE, plainZh, zhNumber, daysOf, eventsFrom } from './connect.mjs';

const AGAIN_MS = 5 * 60000;                // how long "not on Friday" is about the times just shown
const WAIT_MS = 8000, WAIT_LESS_MS = 1500, SILENT_MS = 3 * 60000;     // somebody stands there: a calendar that takes longer has not answered, and is not waited for that long again soon
const SHORTEST = 15, LONGEST = 240, USUAL = 60, MOST_DAYS = 14, MOST_SHOWN = 9;
const SOON = 15, AROUND = 10;              // minutes from now; minutes kept free on both sides of a meeting
const MIN = 60000, DAY = 86400000;

// ---- what was asked for -------------------------------------------------------------------
// A sentence is ours when it begins like one and every word after that is one of the pieces below:
// a length, a day, a part of the day, what does not suit, or a word that adds nothing. One word
// that is none of these, and it is an ordinary question.
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const MORE = { fifteen: 15, twenty: 20, 'twenty-five': 25, 'twenty five': 25, thirty: 30, forty: 40, 'forty-five': 45, 'forty five': 45, fifty: 50, sixty: 60, ninety: 90 };
const EN_NUM = `(?:\\d{1,3}(?:\\.\\d)?|${[...Object.keys(MORE).sort((a, b) => b.length - a.length), ...ONES.slice(1).reverse()].join('|')})`;
const enNumber = (t) => (/^\d/.test(t) ? Number(t) : MORE[t] ?? Math.max(0, ONES.indexOf(t)));
const EN_LEN = `(?:(?:an|one) hour and a half|(?:half an|a half|half) hour|(?:a )?quarter of an hour|three quarters of an hour|(?:a couple of|${EN_NUM}) and a half hours|(?:an?|a couple of|${EN_NUM})[ -]?(?:hours?|hrs?|minutes?|mins?))(?: long)?`;
function enLength(t) {
  if (/hour and a half/.test(t)) return 90;
  if (/three quarters/.test(t)) return 45;
  if (/quarter/.test(t)) return 15;
  if (/^(?:half an|a half|half) hour/.test(t)) return 30;
  const n = /^an? /.test(t) && !/^a couple/.test(t) ? 1 : /^a couple/.test(t) ? 2 : enNumber(t.match(new RegExp(`^${EN_NUM}`))[0]);
  return Math.round((n + (/and a half/.test(t) ? 0.5 : 0)) * (/min/.test(t) ? 1 : 60));
}
const ZH_NUM = '(?:\\d{1,3}(?:\\.\\d)?|[一二两三四五六七八九十]{1,3})', ZH_HOUR = '(?:小时|钟头)';
const ZH_LEN = `(?:半个?${ZH_HOUR}|${ZH_NUM}个?半?${ZH_HOUR}半?|${ZH_NUM}分钟|[一三]刻钟)`;
const zhCount = (t) => (/^\d/.test(t) ? Number(t) : zhNumber(t.replace(/两/g, '二')));
function zhLength(t) {
  if (/刻钟/.test(t)) return t.startsWith('三') ? 45 : 15;
  if (/^半/.test(t)) return 30;
  const n = zhCount(t.match(new RegExp(`^${ZH_NUM}`, 'u'))[0]);
  return Math.round(/分钟/.test(t) ? n : (n + (/半/.test(t) ? 0.5 : 0)) * 60);
}

const EN_DAYPART = '(?:morning|afternoon|evening|night|lunchtime|midday|noon)', ZH_DAYPART = '(?:早上|上午|中午|下午|傍晚|晚上)';
/** The part of the day in a few words, or ''. */
const partOf = (t) => (/morning|早上|上午/.test(t) ? 'morning' : /lunchtime|midday|noon(?!$)|^noon|中午/.test(t) && !/afternoon/.test(t) ? 'noon' : /afternoon|下午/.test(t) ? 'afternoon' : /tonight|evening|night|晚/.test(t) ? 'evening' : '');
const EN_AT = `(?:(?:\\d{1,2}(?::[0-5]\\d)?|${ONES.slice(1).reverse().join('|')})(?: ?(?:am|pm|o'clock))?|noon|lunch|work)`, ZH_AT = `(?:(?:${ZH_DAYPART})?(?:\\d{1,2}|[一二两三四五六七八九十]{1,3})点(?:半|一刻|钟)?|午饭)`;
/** A time of day in minutes, or -1. "3" in the working day is in the afternoon, and "8" beside "tonight" in the evening. */
function clockTime(t, evening = false) {
  if (t === 'noon' || t === 'lunch' || t.startsWith('午饭')) return 720;
  if (t === 'work') return 1080;
  const zh = t.match(new RegExp(`^(${ZH_DAYPART})?(\\d{1,2}|[一二两三四五六七八九十]{1,3})点(半|一刻)?`, 'u')), en = t.replace(/^[a-z]+/, (w) => (ONES.includes(w) ? ONES.indexOf(w) : w)).match(/^(\d{1,2})(?::(\d\d))? ?(am|pm)?/);
  let h = zh ? zhCount(zh[2]) : Number(en?.[1] ?? -1);
  const m = zh ? { 半: 30, 一刻: 15 }[zh[3]] ?? 0 : Number(en?.[2] ?? 0), late = zh ? /下午|傍晚|晚上/.test(zh[1] ?? '') : en?.[3] === 'pm', early = zh ? /早上|上午/.test(zh[1] ?? '') : en?.[3] === 'am';
  if (h < 0 || h > 24) return -1;
  if (h < 12 && (late || (!early && (evening || h < 8)))) h += 12; else if (h === 12 && early) h = 0; else if (h === 12 && (evening || /晚上/.test(t))) h = 24;
  return h * 60 + m;
}

let made = null;
/** The pieces, made at the first question: [[pattern, what to do with it]] for each language. */
function pieces() {
  if (made) return made;
  const rx = (s) => new RegExp(`^(?:${s})(?= |$)`, 'iu'), zx = (s) => new RegExp(`^(?:${s})`, 'u');
  const part = `(?:in |during )?(?:the |an? )?(?:early |late )?${EN_DAYPART}`, one = `(?:on |in |at )?(?:${WHEN}|${part})`;
  const list = (t, x) => t.match(new RegExp(x, 'giu')) ?? [];
  const day = (r, t) => { const p = partOf(t); if (p && r.part && p !== r.part) r.mixed = true; if (p) r.part = p; r.whens.push(t); };   // mixed: "Monday morning or Tuesday afternoon" is more than can be asked at once
  const en = [
    [rx(`(?:but |and )?(?:not|except(?: for)?|other than|no) ${one}(?:(?: or| and| nor)(?: not)? ${one})*`), (r, t) => { r.not.push(...list(t.replace(/^(?:but |and )?(?:not|except(?: for)?|other than|no) /, ''), `${WHEN}|${EN_DAYPART}`)); }],
    [rx(`(?:i|we) (?:can't|cannot|can not) (?:do |make )?${one}|${one} (?:doesn't|does not|won't) (?:work|suit)(?: (?:for )?(?:me|us))?|${one} (?:is|are) (?:no good|not good|out|bad)`), (r, t) => { r.not.push(...list(t, `${WHEN}|${EN_DAYPART}`)); }],
    [rx(`(?:between|from) ${EN_AT} (?:and|to|until|till) ${EN_AT}(?: on)?`), (r, t) => { [r.after, r.before] = t.replace(/^\w+ /, '').replace(/ on$/, '').split(/ (?:and|to|until|till) /); }],
    [rx(`not (?:before|until) ${EN_AT}`), (r, t) => { r.after = t.replace(/^not \w+ /, ''); }],
    [rx(`not (?:after|past) ${EN_AT}`), (r, t) => { r.before = t.replace(/^not \w+ /, ''); }],
    [rx(`(?:any ?time|whenever)(?: at all)?(?: (?:is|works|suits|would be|will)(?: (?:fine|good|okay|ok|do|me|us))*)?`), (r) => { r.anyTime = true; }],
    [rx(`(?:for |and )?(?:about |around |at least )?${EN_LEN}`), (r, t) => { r.minutes = (r.minutes ?? 0) + enLength(t.replace(/^(?:for |and )?(?:about |around |at least )?/, '')); }],     // "1 hour 30 minutes" is one length
    [rx(`(?:any time )?(?:after|from) ${EN_AT}(?: on)?`), (r, t) => { r.after = t.replace(/^.*?(?:after|from) /, '').replace(/ on$/, ''); }],
    [rx(`(?:any time )?(?:before|until|by) ${EN_AT}(?: on)?`), (r, t) => { r.before = t.replace(/^.*?(?:before|until|by) /, '').replace(/ on$/, ''); }],
    [rx(`(before|until|by) (?:${WHEN})`), (r, t) => { r.until = t; }],
    [rx(`(?:(?:or|and) )?(?:some ?time )?(?:in |on |for |at |during |over |within )?(?:${WHEN})`), (r, t) => day(r, t.match(new RegExp(`(?:${WHEN})$`, 'i'))[0])],
    [rx(`(?:only |just )?${part}(?: only)?`), (r, t) => { r.part = partOf(t); }],
    [rx("to (?:meet|talk|speak|chat|catch up|sit down|get together|see each other)(?: up)?|for (?:a|an|the|our|another) (?:quick |short |long )?(?:meeting|call|chat|talk|coffee|lunch|catch-?up)|(?:(?:an?|another|our) (?:quick |short |long )?)?(?:meeting|call|chat|catch-?up|coffee|lunch|dinner)"), (r, t) => { r.meet = true; if (/lunch$/.test(t)) r.meal = 'noon'; if (/dinner$/.test(t)) r.meal = 'evening'; }],
    [rx("(?:an? )?(?:free|open) hour|(?:free|open|available)(?: (?:time|times|slots?|gaps?|hours?|window))?|time|times|slots?|gaps?|a (?:free |good )?(?:time|slot|gap|window)|any (?:free )?(?:time|slots?|gaps?)|some (?:free )?time"), (r, t) => { r.free = true; if (/^(?:an? )?(?:free|open) hour$/.test(t)) r.minutes ??= 60; }],
    [rx("(?:in|on) (?:my|our) (?:calendar|schedule|diary|agenda)"), (r) => { r.mine = true; }],
    [rx("with (?:(?:the|my|our) [\\p{L}-]+(?: (?!(?:today|tonight|this|next|tomorrow|the|on|in|for|at|before|after|by|until|not|but|except|sometime|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\\b)[\\p{L}-]+)?|(?:(?!(?:today|tonight|this|next|tomorrow|the|on|in|for|at|before|after|by|until|not|but|except|sometime|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\\b)[\\p{L}'-]+)(?: (?!(?:today|tonight|this|next|tomorrow|the|on|in|for|at|before|after|by|until|not|but|except|sometime|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\\b)[\\p{L}'-]+){0,2})"), (r) => { r.others = true; }],
    [rx("later(?= this week)|some ?time|some|somewhere|for us|for me|us|me|together|both|only|just|instead|again|then|please|of (?:free )?time|or so|that(?:'s| is) free|when (?:i am|i'm|we are|we're)(?: both)?|(?:is|are|would be|will be) (?:enough|fine|plenty|okay|ok)|will do|would do"), () => {}],
  ];
  const zone = `(?:(?:这|最近)(?:几|两|三)?天|最近|接下来几天|未来几天|(?:接下来|未来)?(?:这)?两(?:个)?(?:周|星期)(?:内|里)?|${ZH_WHEN})`, none = `(?:在)?(?:${zone}|${ZH_DAYPART})`;
  const zday = (t) => (/两(?:个)?(?:周|星期)/.test(t) ? 'the next 14 days' : /^(?:这|最近|接下来|未来)(?:几|两|三)?天?$|几天/.test(t) && !new RegExp(`^(?:${ZH_WHEN})$`, 'u').test(t) ? 'the next 4 days' : t);
  const zh = [
    [zx(`(?:但)?(?:不要|不能在|不能是|不想在|除了|别在|避开)${none}(?:(?:和|跟|或者?|还有|、|也不要)${none})*(?:以外|之外)?|别${none}|${none}(?:我们?|都)?(?:不行|不可以|不方便|没空|没时间|除外)`), (r, t) => { r.not.push(...list(t, `${ZH_WHEN}|${ZH_DAYPART}`)); }],
    [zx('(?:随便|任何|不管)?(?:什么时候|什么时间|任何时间|几点|随时)(?:都)(?:行|可以|好)|随便什么时候|随便|都可以|都行|随时|任何时间'), (r) => { r.anyTime = true; }],
    [zx(ZH_LEN), (r, t) => { r.minutes = (r.minutes ?? 0) + zhLength(t); if (/^[一二两三四五六七八九]{2}/.test(t)) r.mixed = true; }],      // "one or two hours" is no length
    [zx(`${ZH_AT}(?:以后|之后|后)`), (r, t) => { r.after = t; }],
    [zx(`${ZH_AT}(?:以前|之前|前)`), (r, t) => { r.before = t; }],
    [zx(zone), (r, t) => day(r, zday(t))],
    [zx(ZH_DAYPART), (r, t) => { r.part = partOf(t); }],
    [zx('我们(?:俩|两个)?|咱们?|我'), (r) => { r.mine = true; }],
    [zx('什么时候|啥时候|什么时间|哪些时间|哪个时间|哪一?天|几点|何时'), (r) => { r.asks = true; }],
    [zx('哪里|哪儿'), (r) => { r.where = true; }],                          // a place, unless it is "where is there an hour"
    [zx('吗'), (r) => { r.yesNo = true; }],
    [zx('还'), (r) => { r.still = true; }],
    [zx('有没有(?:空闲?|时间)'), (r) => { r.still = r.yesNo = r.free = true; }],
    [zx('约(?:个)?时间'), (r) => { r.finds = r.free = true; }],
    [zx('接下来|下一?个(?=空)|是|要|怎么样'), () => {}],
    [zx('空出来?|抽出来?|腾出来?|挤出来?|找出来?|找|抽'), (r) => { r.finds = true; }],
    [zx('有?空闲(?:时间)?|有?空档|有空|有时间|是空的|空着|空|时间|有'), (r) => { r.free = true; }],
    [zx('能不能|可不可以|能|可以'), (r) => { r.can = true; }],
    [zx('方便'), (r) => { r.can = r.suits = true; }],
    [zx('见个?面|见(?![过到])|碰个?面|碰个?头|开个?会|聊聊|聊一聊|聊一下|聊|谈谈|谈'), (r) => { r.meet = true; }],
    [zx('(?:和|跟|与)[\\p{L}]{1,4}?(?=什么|啥|哪|这|下周|下个|明|今|后天|能|可以|见|碰|开|聊|谈|周|星期|几点|找|抽|有|$)'), (r) => { r.others = true; }],
    [zx('就够了?|就行了?|就可以了?|就好|帮我们?|替我|麻烦你?|足够了?|够了?|也行|也可以|只要|只看|只能|只|改成|换成|改到|换到|最好|都|来|个|的|了|呢|吧|在|里|一下|一起|左右|大概|至少|或者?|和|那么?|那就|就'), () => {}],
  ];
  return (made = { en, zh });
}
/** The rest of a sentence taken apart into the pieces, or null when something is left over. */
function takeApart(text, zh) {
  const r = { whens: [], not: [] };
  let rest = text.trim();
  while (rest) {
    let hit = null;
    for (const [pattern, use] of pieces()[zh ? 'zh' : 'en']) { const m = rest.match(pattern); if (m?.[0] && (!hit || m[0].length > hit.said.length)) hit = { said: m[0], use }; }      // the longest one counts
    if (!hit) return null;
    hit.use(r, hit.said.toLowerCase());
    rest = rest.slice(hit.said.length).trim();
  }
  return r;
}
const FORMS = { 間: '间', 鐘: '钟', 見: '见', 頭: '头', 騰: '腾', 擠: '挤', 兩: '两', 檔: '档', 閑: '闲', 夠: '够', 隨: '随', 別: '别', 開: '开', 從: '从', 換: '换', 內: '内', 來: '来', 談: '谈', 倆: '俩', 與: '与', 該: '该', 當: '当', 訂: '订', 飯: '饭', 發: '发', 邀: '邀', 幾: '几', 時: '时' };
function tidy(text) {
  const said = String(text ?? '').trim().replace(/[.!?。！？…\s]+$/u, '').replace(/[’‘]/g, "'");
  if (!said || said.length > 200) return null;
  if (isChinese(said)) return { zh: true, s: plainZh(said).replace(/./gu, (c) => FORMS[c] ?? c).replace(/[，,、\s]+/gu, '').replace(/^(?:请问|请|帮我们?|给我们?|替我|麻烦你?|能不能|可不可以|看看|看一下|看下|查一?下|查查)+/u, '').replace(/((?:这|下|本)(?:周|星期))(?=[一二三四五六]个?(?:小时|钟头))/gu, '$1里') };
  const s = said.replace(/,/g, ' ').replace(/\b([ap])\.m\b\.?/gi, '$1m').replace(/\b((?:mon|tues|wednes|thurs|fri|satur|sun)day|morning|afternoon|evening)s\b/gi, '$1')
    .replace(/\b(?:the )?next (?:two|2|couple of) weeks\b/gi, 'the next 14 days').replace(/\b(?:the )?next few days\b/gi, 'the next 4 days').replace(/\bin the next week\b/gi, 'the next 7 days')
    .replace(/\bearly next week\b/gi, 'monday or tuesday next week').replace(/\blate(?:r)? next week\b/gi, 'thursday or friday next week').replace(/\s+/g, ' ').trim();
  return { zh: false, s };
}

const FIND = "(?:(?:shall|should|could|can) (?:we|i) |let(?:'s| us) |help (?:me|us) |(?:we|i) (?:should|need to|have to|want to|would like to|must) |(?:we|i)'(?:d|ll) (?:like to )?)?(?:find|look for|fit in|squeeze in)";
const MEET = '(?:meet|talk|speak|chat|catch up|sit down|get together|see each other)(?: up)?', ASKS = '(?:when|what times?|which days?|what days?|where)', dated = (r) => r.whens.length || r.until;
const EN_HEADS = [
  [new RegExp(`^${FIND}(?: (?:me|us))? (?=.)`, 'i'), (r) => r.minutes || (r.free && (r.meet || r.mine || r.others || r.whens.length))],
  [new RegExp(`^${ASKS} (?:am i|are we|are you and (?:i|me))(?: both| all)?(?: next)? (?=free|available)`, 'i'), () => true],
  [new RegExp(`^${ASKS} will (?:i|we) be(?: both| all)?(?: next)? (?=free|available)`, 'i'), (r) => dated(r) || r.minutes],      // "when will I be free?" is a sigh
  [/^(?:check|see|show|find out|look) when (?:i am|i'm|we are|we're)(?: both| all)? (?=free|available)|^when (?:i am|i'm|we are|we're)(?: both| all)? (?=free|available)/i, dated],
  [new RegExp(`^${ASKS} (?:do|will|can|could) (?:i|we)(?: both| all)?(?: next)? (?:have|get|find|fit in|spare)(?: (?:an?|some|any))?(?= (?:free|open)\\b)`, 'i'), () => true],
  [new RegExp(`^${ASKS} (?:do|will|can|could) (?:i|we)(?: both| all)?(?: next)? (?:have|get|find|fit in|spare) `, 'i'), (r) => r.minutes || (r.free && !r.meet)],
  [/^(?:when|what times?|which days?|what days?) (?:can|could) (?:i|we)(?: both| all)? have /i, (r) => r.meet && dated(r)],
  [/^(?:when|what times?|which days?|what days?) (?:can|could|shall) (?:i|we)(?: both| all)? (?:meet|catch up|sit down|get together|see each other)(?: up)?(?: |$)/i, () => true],
  [new RegExp(`^(?:when|what times?|which days?|what days?) (?:can|could|shall|should) (?:i|we)(?: both| all)? ${MEET}(?: |$)`, 'i'), (r) => dated(r) || r.minutes],      // "when should I talk to my ex?" is not about the calendar
  [new RegExp(`^(?:can|could|shall) (?:i|we)(?: both| all)? ${MEET} `, 'i'), (r) => r.minutes && dated(r)],
  [/^(?:when|what)(?:'s| is| would be) (?:an?|the) (?:good|best|better) (?:time|day|moment) (?:for (?:me|us|both of us) )?(?=to |for )/i, (r) => r.meet && dated(r)],
  [/^(?:what|which) (?:times?|days?) (?:works?|suits?|would work|would suit)(?: (?:for )?(?:me|us)(?: both)?)? /i, dated],
  [/^(?:is there|are there) (?:still )?|^(?:still )?(?=any (?:free|open|gaps?|slots?)\b)/i, (r) => (r.minutes || r.free) && dated(r)],
  [/^(?:how|what) about /i, (r) => r.minutes && dated(r)],
  [/^(?:i'm|i am|we're|we are) (?:looking for|trying to find) /i, (r) => (r.minutes || r.free) && (dated(r) || r.meet)],
  [/^(?:when|what time)(?:'s| is| are) (?:my|our) next (?=free|open)/i, (r) => r.free],
  [/^(?:what are |list |see )?(?:my|our) (?:next )?(?=(?:free|open|available) (?:time|times|slots?|gaps?|hours?)\b)/i, (r) => r.free],
  [/^(?:do (?:i|we)|will (?:i|we)) (?:still |both |all )?have (?:an? (?=free))?/i, (r) => (r.minutes || r.free) && dated(r)],
  [/^have (?:i|we) got /i, (r) => (r.minutes || r.free) && dated(r)],
  [/^(?:i|we)(?: (?:need|want|could use)|'d like) /i, (r) => r.minutes && (dated(r) || r.others || r.meet)],
];

const isSpan = (w) => /(?:week|month|days)$/i.test(w) || /^(?:这|本|下)个?(?:周|星期|月)$/u.test(w), isNextWeek = (w) => /next week$/i.test(w) || /^下个?(?:周|星期)$/u.test(w);
const EN_DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
/** 0 to 6 for a day of the week, -1 for anything else. */
function dayOfWeek(w) {
  const zh = w.match(/^下?(?:周|星期|礼拜)([一二三四五六日天])/u), en = w.toLowerCase().match(/^(?:on |this |next )?((?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/);
  return zh ? '日一二三四五六'.indexOf(zh[1].replace('天', '日')) : en ? EN_DAYS.indexOf(en[1]) : -1;
}
const inNextWeek = (w) => `下周${'日一二三四五六'[dayOfWeek(w)]}`;      // daysOf has a name only in Chinese for that day of the week after this one
/** "Friday next week" is one day, not "Friday or next week"; "next Monday or Tuesday" means both next. null: more than can be asked at once. */
function joined(whens) {
  const spans = whens.filter(isSpan), named = whens.filter((w) => dayOfWeek(w) >= 0);
  if (spans.length && named.length) {
    if (spans.length > 1 || spans.length + named.length < whens.length) return null;
    return isNextWeek(spans[0]) ? named.map(inNextWeek) : /this week$|^(?:这|本)个?(?:周|星期)$/iu.test(spans[0]) ? named : null;
  }
  let next = '';
  return whens.map((w) => { if (dayOfWeek(w) < 0) { next = ''; return w; } const said = w.match(/^(?:on )?(next )|^(下)/iu); if (said) { next = said[2] ? 'zh' : 'en'; return w; } return !next || /^this /i.test(w) ? w : next === 'zh' ? inNextWeek(w) : `next ${w.replace(/^on /i, '')}`; });
}
/** Fields of a request from the pieces of a sentence, or null for one that names no day there is. was: the request it goes on from. */
function requestOf(r, was = null) {
  if (r.mixed) return null;
  let whens = joined(r.whens);
  if (!whens) return null;
  if (was && whens.length && was.when.split('|').some((w) => isNextWeek(w) || /^下周./u.test(w)) && whens.every((w) => dayOfWeek(w) >= 0 && !/^(?:this|next|下)/iu.test(w))) whens = whens.map(inNextWeek);      // "and Friday?" after "next week"
  if ([...whens, ...(r.until ? [r.until.replace(/^\w+ /, '')] : [])].some((w) => !daysOf(w))) return null;
  const evening = (r.part || was?.part) === 'evening', after = r.after === undefined ? undefined : clockTime(r.after, evening), before = r.before === undefined ? undefined : clockTime(r.before, evening);
  if (after < 0 || before < 0) return null;
  return { do: 'slots', when: whens.join('|'), minutes: r.minutes ? Math.min(LONGEST, Math.max(SHORTEST, r.minutes)) : 0, part: r.part || (was ? '' : r.meal) || '', not: r.not, sure: true,
    ...(r.until ? { until: r.until } : {}), ...(after !== undefined ? { after } : {}), ...(before !== undefined ? { before } : {}), ...(r.others ? { others: true } : {}), ...(r.minutes > LONGEST ? { long: true } : {}) };
}
/** What a sentence asks of free times: { do: 'slots', when, minutes, part, not, ... }, or null. minutes 0: none were said. */
export function slotsRequest(text) {
  const t = tidy(text);
  if (!t) return null;
  if (t.zh) {
    if (!/[空见碰聊谈找抽腾挤开有约便]/.test(t.s)) return null;
    const r = takeApart(t.s, true);
    if (!r) return null;
    const ours = (r.mine && r.asks && (r.free || r.finds || (r.meet && r.can))) || (r.mine && r.where && (r.finds || (r.free && !r.meet))) || (r.finds && r.minutes) || (r.mine && r.minutes && r.free && (r.asks || r.yesNo)) || (r.finds && r.free && (r.meet || r.mine)) || (r.asks && r.whens.length && (r.free || (r.can && r.meet) || (r.mine && r.suits)))
      || (r.mine && r.free && r.still && r.yesNo && r.whens.length);
    return ours ? requestOf(r) : null;
  }
  const s = t.s.replace(POLITE, '');
  for (const [head, enough] of EN_HEADS) {
    const m = s.match(head);
    if (!m) continue;
    const r = takeApart(s.slice(m[0].length), false);
    if (r && enough(r)) return requestOf(r);
  }
  return null;
}

let silentUntil = 0;                       // a calendar has just not answered: it is asked again, but nobody waits long
let last = null;                           // { asked, until }: the last request, never what was found
/** Something else was asked or the conversation was forgotten: "not on Friday" is not about free times any more. */
export const slotsOver = () => { last = null; };
/** "Book it", "schedule that for Friday at 3": it can only look. */
const books = (s) => new RegExp(`^(?:please |can you |could you )*(?:(?:book|schedule|reserve|block)(?: (?:it|that|this|me|us|the (?:first|second|third|last)(?: one)?))?(?: (?:on |for |at )?(?:${WHEN}|${EN_AT}))*|take (?:it|that|the (?:first|second|third|last)(?: one)?)|(?:put|add) (?:it|that|this) (?:in|into|on|to) (?:my|our|the) (?:calendar|diary|schedule|agenda)|(?:send|make) (?:(?:me|us|them|him|her) )?(?:an|the) invit\\w+(?: (?:to|for) .{1,40})?)$`, 'i').test(s);
const ZH_BOOK = /^(?:就)?(?:约上|约这个|约那个|约第|约吧|订下|订这个|订第|订(?=这|下|周|星期|明|后)|定下|定这个|定第|预约|预订|加到日历|放进日历|记到日历|发[个出]?邀请)/u;
/** "Not on Friday", "only mornings", "half an hour is enough", "and next week?" after free times were shown: the whole request, or null. */
export function slotsAgain(text, now = Date.now()) {
  if (!last || last.until < now) return null;
  const t = tidy(text), was = last.asked;
  if (!t) return null;
  if (t.zh ? ZH_BOOK.test(t.s) : books(t.s)) return { do: 'alter', sure: true };
  const r = takeApart(t.zh ? t.s : t.s.replace(/^(?:and |but |or |so |ok(?:ay)? |no )*(?:what about |how about |(?:is there )?any ?thing (?=on|in|at|for|after|before|this|next|tomorrow|today)|make (?:it|that) |rather |let's say |say )?(?=.)/i, (m) => (/\bno $/i.test(m) ? m.slice(0, -3) : '')), t.zh);
  if (!r || !(r.whens.length || r.not.length || r.minutes || r.part || r.anyTime || r.until || r.after !== undefined || r.before !== undefined)) return null;
  const next = requestOf(r, was);
  if (!next) return null;
  const parts = (list) => list.filter((n) => daysOnly(n)), day = next.when || next.until;
  const hours = next.part || next.after !== undefined || next.before !== undefined || r.anyTime;       // other hours take the place of those before
  const base = hours ? { ...was, part: '', after: undefined, before: undefined, not: parts(was.not) } : was;
  const kept = next.when && !next.when.split('|').some(isSpan) ? base.not.filter((n) => !daysOnly(n)) : base.not;      // "what about Friday?" takes back "not on Friday"
  return {
    ...base, ...(day ? { when: next.when, until: next.until } : {}), ...(next.part ? { part: next.part } : {}), ...(next.after !== undefined ? { after: next.after } : {}), ...(next.before !== undefined ? { before: next.before } : {}),
    left: parts(kept), minutes: next.minutes || was.minutes, long: next.minutes ? next.long : was.long, not: [...kept, ...next.not],
  };
}
/** Is what does not suit a day, and not only a part of every day ("not in the morning")? */
const daysOnly = (t) => !new RegExp(`^(?:${EN_DAYPART}|${ZH_DAYPART})$`, 'iu').test(t);

// ---- clocks ---------------------------------------------------------------------------------
const two = (n) => String(n).padStart(2, '0');
const plus = (day, n) => { const [y, m, d] = day.split('-').map(Number), x = new Date(Date.UTC(y, m - 1, d + n)); return `${x.getUTCFullYear()}-${two(x.getUTCMonth() + 1)}-${two(x.getUTCDate())}`; };
const weekday = (day) => new Date(`${day}T12:00Z`).getUTCDay();
const between = (a, b) => Math.round((Date.parse(`${b}T12:00Z`) - Date.parse(`${a}T12:00Z`)) / DAY);
/** The clock on the wall in a zone; '' or a name this computer does not know: its own. day(ms), minute(ms) of the day, at(day, minute) -> ms. */
export function wallClock(zone = '') {
  let f = null;
  try { if (zone) f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); } catch { /* not a zone */ }
  const read = (ms) => {
    if (!f) { const d = new Date(ms); return [d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()]; }
    const p = Object.fromEntries(f.formatToParts(ms).map((x) => [x.type, Number(x.value)]));
    return [p.year, p.month, p.day, p.hour, p.minute, p.second];
  };
  const off = (ms) => { const [y, m, d, h, i, s] = read(ms); return Date.UTC(y, m - 1, d, h, i, s) - Math.floor(ms / 1000) * 1000; };
  return {
    day: (ms) => { const [y, m, d] = read(ms); return `${y}-${two(m)}-${two(d)}`; },
    minute: (ms) => { const [, , , h, i] = read(ms); return h * 60 + i; },
    at(day, minute) {
      const wall = Date.parse(`${day}T00:00Z`) + minute * MIN, first = wall - off(wall), better = wall - off(first);
      return off(better) === wall - better ? better : Math.max(first, better);     // an hour the clocks jump over: the time after it
    },
  };
}

// ---- working it out -------------------------------------------------------------------------
const HOURS = { morning: [480, 720], noon: [660, 840], afternoon: [720, 1080], evening: [1080, 1320] };
/** The days asked for, as days on the wall: { days, cut, less: [{ day, from, to }] hours that do not suit, day '': on every day, first }. today: the day it is where the wearer is. */
function daysFor(asked, today) {
  const noon = new Date(`${today}T12:00`).getTime(), span = (w) => { const { from, days } = daysOf(w, noon); return Array.from({ length: days }, (_, i) => plus(from || today, i)); };
  const whens = (asked.when || 'the next 7 days').split('|'), less = [], out = new Set();
  let days = whens.flatMap(span), chosen = !whens.some(isSpan);              // a day that was named is meant, also a Sunday
  if (asked.until) {
    const [, how, w] = asked.until.match(/^(\w+) (.*)$/), p = partOf(w), end = span(w)[how === 'before' ? 0 : span(w).length - 1], with_ = how !== 'before' || p;
    days = Array.from({ length: Math.max(0, between(today, end) + (with_ ? 1 : 0)) }, (_, i) => plus(today, i)); chosen = false;
    if (p) less.push({ day: end, from: HOURS[p][how === 'before' ? 0 : 1], to: 1440 });
  }
  days = [...new Set(days)].sort();
  // what does not suit: whole days, or a part of one day or of every day
  for (const n of asked.not ?? []) {
    const p = partOf(n.toLowerCase()), named = daysOnly(n) ? daysOf(n, noon) && span(n) : null, week = dayOfWeek(n);
    if (p) less.push({ day: named ? named[0] : '', from: HOURS[p][0], to: HOURS[p][1] });
    else if (named) for (const x of days) if (named.includes(x) || weekday(x) === week) out.add(x);
  }
  days = days.filter((d) => !out.has(d));
  const work = chosen ? days : days.filter((d) => weekday(d) % 6), near = work.filter((d) => between(work[0], d) < MOST_DAYS);
  return { days: near, cut: near.length < work.length, less, first: days[0] ?? today };
}
/** The hours looked at on one day: [[from, to]] in minutes. */
function hoursFor(day, asked, less) {
  let [from, to] = HOURS[asked.part] ?? (weekday(day) % 6 ? [540, 1080] : [600, 1080]);
  if (asked.after !== undefined) { from = asked.part ? Math.max(from, asked.after) : asked.after; if (!asked.part && from >= 1020) to = 1320; }
  if (asked.before !== undefined) { to = asked.part ? Math.min(to, asked.before) : asked.before; if (!asked.part && asked.after === undefined && to <= 600) from = 480; }
  let all = [[from, to]];
  for (const l of less) if (!l.day || l.day === day) all = all.flatMap(([a, b]) => [[a, Math.min(b, l.from)], [Math.max(a, l.to), b]]);
  return all.filter(([a, b]) => b > a);
}
/** Overlapping times put together: [[start, end]], in order. */
export function merged(list) {
  const out = [];
  for (const [a, b] of list.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0])) { const l = out.at(-1); if (l && a <= l[1]) l[1] = Math.max(l[1], b); else out.push([a, b]); }
  return out;
}
/** What is left of [from, to] between these. */
function gapsIn(from, to, busy) {
  const out = [];
  let at = from;
  for (const [a, b] of busy) { if (a >= to) break; if (a > at) out.push([at, Math.min(a, to)]); at = Math.max(at, b); }
  if (at < to) out.push([at, to]);
  return out;
}
/** An entry for a whole day, also one that is written as midnight to midnight. It blocks nothing. */
const whole = (e) => e.allDay || (e.end - e.start >= 23 * 60 * MIN && e.time === '00:00' && e.until === '00:00');

/** Events in, free times out. asked: a request; clock: wallClock(). Always the same for the same calendar and question.
 *  -> { slots: [{ day, start, minute, window: [from, to], busy: [[from, to]], allDay }], longest: { day, minute, minutes } | null, none: no day is left, entries, cut, days } , times in minutes of the day */
export function freeTimes(events, asked, { now = Date.now(), clock = wallClock(), unread = () => false } = {}) {
  const need = asked.minutes || USUAL, today = clock.day(now), { days, cut, less, first } = daysFor(asked, today), soon = now + SOON * MIN;
  const timed = events.filter((e) => !whole(e) && e.end > e.start), busy = merged(timed.map((e) => [e.start, e.end])), wide = merged(timed.map((e) => [e.start - AROUND * MIN, e.end + AROUND * MIN]));
  const all = days.filter((d) => !unread(d)).flatMap((day) => hoursFor(day, asked, less).map(([from, to]) => ({ day, from, to, a: clock.at(day, from), b: clock.at(day, to) })));
  const moment = (w, m) => (w.b - w.a === (w.to - w.from) * MIN ? w.a + (m - w.from) * MIN : clock.at(w.day, m));       // asking the zone is slow: only on a day the clocks change
  const starts = (w, [a, b], steps) => {
    for (const step of steps) {
      const found = [];
      let next = 0;
      for (let m = Math.ceil(w.from / step) * step; m < w.to; m += step) {
        const at = moment(w, m);
        if (m >= next && at >= a && at >= soon && at + need * MIN <= b) { found.push({ day: w.day, start: at, minute: m, at: w }); next = m + Math.max(need, 120); }
      }
      if (found.length) return found;
    }
    return [];
  };
  const look = (taken, steps) => all.flatMap((w) => gapsIn(w.a, w.b, taken).flatMap((g) => starts(w, g, steps)));
  let found = look(wide, [30, 15]);
  if (!found.length) found = look(busy, [30, 15, 5, 1]);
  // the first ones on different days, then the others as they come
  const seen = new Set(), early = found.filter((s) => seen.size < 3 && !seen.has(s.day) && seen.add(s.day));
  const slots = [...early, ...found.filter((s) => !early.includes(s))].slice(0, MOST_SHOWN);
  const names = (day) => events.filter((e) => whole(e) && dayText(e.start) <= day && dayText(e.end - 1) >= day).map((e) => e.title);
  const share = (w, ms) => Math.round(Math.min(w.to, Math.max(w.from, w.from + (ms - w.a) / MIN)));
  let longest = null;
  for (const w of all) for (const [a, b] of gapsIn(w.a, w.b, busy)) { const from = Math.ceil(Math.max(a, soon) / MIN) * MIN, minutes = Math.floor((b - from) / MIN); if (minutes >= 5 && minutes > (longest?.minutes ?? 0)) longest = { day: w.day, minute: clock.minute(from), minutes }; }
  const over = all.every((w) => w.b <= soon);
  return {
    slots: slots.map(({ day, start, minute, at: w }) => ({ day, start, minute, window: [w.from, w.to], busy: busy.filter(([a, b]) => a < w.b && b > w.a).map(([a, b]) => [share(w, a), share(w, b)]), allDay: names(day) })),
    hours: new Set(all.map((w) => `${w.from}-${w.to}`)).size === 1 ? [all[0].from, all[0].to] : null, longest, none: !days.length || over, entries: events.filter((e) => e.end > now && (whole(e) ? dayText(e.start) <= (days.at(-1) ?? '') && dayText(e.end - 1) >= first : days.length && e.start < clock.at(plus(days.at(-1), 1), 0) && e.end > clock.at(days[0], 0))).length, cut, days,
  };
}

// ---- words ------------------------------------------------------------------------------------
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function lengthText(n, zh) {
  const h = Math.floor(n / 60), m = n % 60;
  const many = { 1: '一', 2: '两' }[h] ?? h;
  if (zh) return n === 30 ? '半小时' : !m ? `${many}小时` : m === 30 ? `${many}个半小时` : `${n}分钟`;
  return n === 30 ? 'half an hour' : n === 60 ? 'an hour' : n === 90 ? 'an hour and a half' : !m ? `${h} hours` : m === 30 ? `${h} and a half hours` : `${n} minutes`;
}
/** "1 h 45 min": a gap is as long as it is. */
const gapText = (n, zh) => (n < 60 || n % 30 === 0 ? lengthText(n, zh) : zh ? `${Math.floor(n / 60)}小时${n % 60}分钟` : `${Math.floor(n / 60)} h ${n % 60} min`);
const cutTo = (t, most) => { const all = [...String(t)]; return all.length > most ? `${all.slice(0, most - 3).join('').trimEnd()}...` : String(t); };
/** The name of a day that is left out, in the language of the answer; '' for a date. */
const leftDay = (n, zh) => { const d = dayOfWeek(n); return d < 0 ? '' : zh ? `周${'日一二三四五六'[d]}` : DAYS[d]; };
const capital = (s) => s.replace(/^./u, (c) => c.toUpperCase());
function timeOf(minute, { zh, hour12, short = false }) {
  const h = Math.floor(minute / 60), m = minute % 60;
  if (hour12 && zh) return `${h % 24 < 12 ? '上午' : h < 19 ? '下午' : '晚上'}${h % 12 || 12}${short ? (m ? `:${two(m)}` : '点') : `:${two(m)}`}`;
  if (hour12) return `${h % 12 || 12}${short && !m ? '' : `:${two(m)}`} ${h % 24 < 12 ? 'AM' : 'PM'}`;
  return short && zh && !m ? `${h}点` : `${h}:${two(m)}`;
}
const nearDay = (day, today, zh) => (zh ? ['今天', '明天'] : ['Today', 'Tomorrow'])[between(today, day)] ?? '';
const shortDay = (day, today, zh) => {
  const near = nearDay(day, today, zh), far = between(today, day) > 6 ? Number(day.slice(8)) : 0;      // next week's Monday needs its date
  return near || (zh ? `${far ? `${far}日 ` : ''}周${'日一二三四五六'[weekday(day)]}` : `${DAYS[weekday(day)].slice(0, 3)}${far ? ` ${far}` : ''}`);
};
const longDay = (day, zh) => { const [, m, d] = day.split('-').map(Number); return zh ? `${m}月${d}日 星期${'日一二三四五六'[weekday(day)]}` : `${DAYS[weekday(day)]} ${d} ${MONTHS[m - 1]}`; };
/** The days asked for as they were said: "this week", "tomorrow", "on Friday". */
function spanText(asked, zh, days = []) {
  const w = asked.when;
  if (days.length === 1 && w && isChinese(w) !== zh) return zh ? longDay(days[0], zh) : `on ${longDay(days[0], zh)}`;
  if (asked.until || !w || w.includes('|') || (isChinese(w) !== zh)) return zh ? '这段时间' : asked.until || w ? 'in that time' : 'in the next 7 days';
  if (zh) return w;
  const low = w.toLowerCase().replace(/^on /, ''), bare = low.replace(new RegExp(` ${EN_DAYPART}$`), '');
  if (/^(?:mon|tues|wednes|thurs|fri|satur|sun)day/.test(bare)) return `on ${capital(bare)}`;
  if (/\d/.test(bare) && !/days$/.test(bare)) return `on ${bare.replace(/[a-z]{3,}/g, (m) => (/^the$/.test(m) ? m : capital(m)))}`;
  if (/^(?:christmas|boxing|new year)/.test(bare)) return `on ${bare.replace(/\b[a-z]/g, (x) => x.toUpperCase()).replace(/'S/, "'s")}`;
  return /^the next/.test(bare) ? `in ${bare}` : /^(?:this|next) \w+day$/.test(bare) ? bare.replace(/\w+day$/, capital) : bare;
}

const SAY = {
  en: {
    title: (len, a, b) => `${capital(len)}, ${a} to ${b}`, sample: 'Sample', allDay: (t) => `all day: ${t}`,
    noGap: (len, span) => (/^(?:an|half an) hour$/.test(len) ? `No free ${len.replace(/^an | an/, '')} ${span}` : `No ${len.replace(/^an /, '').replace(/^[234]\b/, (n) => ONES[n])} free ${span}`), longest: (len, day, time) => `Longest gap: ${len}, ${day} ${time}`, noLongest: 'Nothing is free in those hours.', full: (a, b) => `Full from ${a} to ${b}.`, less: 'No free hour, so half an hour.', left: (d) => (d.length ? `Without ${d.join(', ')}.` : ''),
    empty: (span) => `Nothing in your calendar ${span}. Any time works.`, over: (span) => `No working hours are left ${span}.`, next: 'Say: and next week?',
    silent: (names) => `${names.join(' and ')} did not answer, so check first.`, part: 'Not all of your calendar could be read.', old: (t) => `As of ${t}.`, cut: 'Only two weeks were looked at.', long: 'Four hours is the most it looks for.', yours: 'Only your own calendar was looked at.',
  },
  zh: {
    title: (len, a, b) => `${len}空档，${a}到${b}`, sample: '示例', allDay: (t) => `全天：${t}`,
    noGap: (len, span) => `${span}没有${len}的空档`, longest: (len, day, time) => `最长的空档：${len}，${day} ${time}`, noLongest: '这些时间都排满了。', full: (a, b) => `${a}到${b}都排满了。`, less: '没有一小时的空档，改找半小时的。', left: (d) => (d.length ? `不含${d.join('、')}。` : ''),
    empty: (span) => `${span}日历上没有安排，什么时候都行。`, over: (span) => `${span}没有剩下的工作时间了。`, next: '可以说：那下周呢？',
    silent: (names) => `${names.map((n) => `“${n}”`).join('和')}没有回应，请先核对。`, part: '日历没有全部读到。', old: (t) => `截至 ${t}。`, cut: '只查了两周内。', long: '最长只能找四小时的空档。', yours: '只看了你自己的日历。',
  },
};

/** A signal that stops after so many ms, or when the request is called off. over(): it is not needed any more.
 *  Not AbortSignal.any() with a timeout() in it: Node 20 forgets that timer. */
export function inTime(ms, cancel = null) {
  const c = new AbortController(), stop = () => c.abort(), timer = setTimeout(stop, ms);
  if (cancel?.aborted) stop(); else cancel?.addEventListener('abort', stop, { once: true });
  return { signal: c.signal, over() { clearTimeout(timer); cancel?.removeEventListener('abort', stop); } };
}

/** The answer to a request: { reply, tool }. c: the connectors; slow: what to say when none answers in time. */
export async function slotsAnswer(c, asked, ctx, { slow, now = Date.now() } = {}) {
  const zh = Boolean(ctx.zh), say = zh ? SAY.zh : SAY.en, clock = wallClock(ctx.zone), here = wallClock(), today = clock.day(now), how = { zh, hour12: ctx.hour12 };
  const { days } = daysFor(asked, today);
  last = { asked, until: now + AGAIN_MS };
  // The calendar counts its days by this computer's clock: elsewhere it may be another day already, so one more on both sides.
  const from = days[0] ?? today, to = days.at(-1) ?? today, more = [0, 6, 12, 18].some((h) => here.day(clock.at(from, h * 60)) !== from || here.minute(clock.at(from, h * 60)) !== h * 60 || here.minute(clock.at(to, h * 60)) !== h * 60) ? 1 : 0;
  const start = plus(from, -more), length = between(start, to) + 1 + more, time = inTime(now < silentUntil ? WAIT_LESS_MS : WAIT_MS, ctx.cancel);
  let parts = [{ from: start, days: length }], got;
  try {
    got = days.length ? [await eventsFrom(c, parts[0], ctx, { signal: time.signal })] : [];
    if (got[0]?.more && length > 7) {                                       // more than one answer holds: a week at a time, out of the same copy
      parts = Array.from({ length: Math.ceil(length / 7) }, (_, i) => ({ from: plus(start, i * 7), days: Math.min(7, length - i * 7) }));
      got = await Promise.all(parts.map((w) => eventsFrom(c, w, ctx, { signal: time.signal })));
    }
  } catch (e) { silentUntil = now + SILENT_MS; if (e.code === 'stopped' && !ctx.cancel?.aborted) return { reply: slow }; throw e; } finally { time.over(); }
  const known = new Set(), events = got.flatMap((g) => g.events).filter((e) => { const k = `${e.title}|${e.start}|${e.end}`; return !known.has(k) && known.add(k); });
  const full = parts.filter((_, i) => got[i]?.more), unread = (d) => full.some((w) => between(w.from, d) >= -more && between(w.from, d) < w.days + more);
  const silent = [...new Set(got.flatMap((g) => g.silent ?? []))], old = Math.max(0, ...got.map((g) => g.old ?? 0)), sample = got.some((g) => g.sample);
  if (got.length) silentUntil = silent.length ? now + SILENT_MS : 0;
  let need = asked.minutes || USUAL, free = freeTimes(events, asked, { now, clock, unread }), less = false;
  if (!asked.minutes && !free.slots.length && !free.none) { const half = freeTimes(events, { ...asked, minutes: 30 }, { now, clock, unread }); if (half.slots.length) { free = half; need = 30; less = true; } }      // nobody said an hour
  const length_ = lengthText(need, zh), span = spanText(asked, zh, free.days);
  const seenAt = clock.minute(now - old * MIN), notes = [...(silent.length ? [say.silent(silent.map((n) => cutTo(n, 18)))] : []), ...(full.length ? [say.part] : []), ...(old ? [say.old(`${clock.day(now - old * MIN) === today ? '' : zh ? '昨天 ' : 'yesterday '}${timeOf(seenAt, how)}`)] : []), ...(free.cut ? [say.cut] : []), ...(asked.long ? [say.long] : []), ...(less ? [say.less] : []), ...(asked.left?.length ? [say.left([...new Set(asked.left.map((n) => leftDay(n, zh)))].filter(Boolean))] : []), ...(asked.others ? [say.yours] : [])].filter(Boolean);
  // one line on the display: what matters most comes first, and what does not fit stands only on the phone
  const line1 = notes.reduce((all, n) => { const next = all ? `${all} ${n}` : n; return !all || widthOf(next) <= LINE_WIDTH + 8 ? next : all; }, '');
  const tool = { kind: 'slots', title: '', slots: [], big: '', under: '', notes: await ctx.script(line1) }, first = sample ? `${say.sample}${zh ? '：' : ': '}` : '';
  if (free.slots.length && (free.entries || silent.length || full.length || old)) {
    const hours = ({ window: [a, b] }) => say.title(length_, timeOf(a, { ...how, short: true }), timeOf(b, { ...how, short: true }));
    tool.slots = await Promise.all(free.slots.map(async (s) => ({
      title: await ctx.script(`${first}${hours(s)}`), day: await ctx.script(shortDay(s.day, today, zh)), time: timeOf(s.minute, how), about: await ctx.script([longDay(s.day, zh), ...(s.allDay.length ? [say.allDay(s.allDay.slice(0, 3).join(', ').slice(0, 90))] : [])].join(zh ? '，' : ', ')),
      window: s.window, at: [s.minute, s.minute + need], busy: s.busy,
    })));
    const line = (s) => `${longDay(s.day, zh)}${zh ? ' ' : ', '}${timeOf(s.minute, how)}${s.allDay.length ? ` (${say.allDay(s.allDay.slice(0, 3).join(', ').slice(0, 90))})` : ''}`;
    return { reply: [...free.slots.slice(0, 3).map(line), ...notes, ...(sample ? [say.sample] : [])].join('\n'), tool };
  }
  let big, under = '';
  if (free.slots.length) big = say.empty(span);
  else if (full.length && !free.longest) big = say.part;
  else if (free.none) { big = say.over(span); under = /next|下/.test(asked.when) ? '' : say.next; }
  else { big = say.noGap(length_, span); under = free.longest ? say.longest(gapText(free.longest.minutes, zh), shortDay(free.longest.day, today, zh).replace(/^T/, 't'), timeOf(free.longest.minute, how)) : free.hours ? say.full(timeOf(free.hours[0], { ...how, short: true }), timeOf(free.hours[1], { ...how, short: true })) : say.noLongest; }
  tool.notes = await ctx.script(notes.join(' '));
  if (big === say.part) tool.notes = await ctx.script(notes.filter((n) => n !== say.part).join(' '));
  tool.big = await ctx.script(`${first}${big}`); tool.under = await ctx.script(under);
  return { reply: [big, under, ...notes.filter((n) => n !== big), ...(sample ? [say.sample] : [])].filter(Boolean).join('\n'), tool };
}
