// How people say things, for the features that recognise a request by its wording: numbers and
// lengths of time in English and Chinese, and the polite words around a request.
import { isLoopbackAddress, isLocalUrl, hostOnInternet } from '../lib.mjs';

/** '' when what the page sends back (since: the mark it came with) is from the settings as they are now. Otherwise
 *  what to tell the wearer, and nothing of it may go to a model: it can be from the time Work IQ was on. Looked at
 *  here and not on the page, for a page can be old. */
export const settingsChanged = (ctx, since, zh = ctx.zh) => (since === ctx.since ? ''
  : zh ? 'CanUEven 的设置改了，或者重新启动过。请重新开始。' : 'The settings were changed, or CanUEven was started again. Start this again.');

/** Where a server is: 'here' (this computer), 'network' (another one in the own network) or its name on the internet. */
export const isHere = (url) => { try { const h = new URL(url).hostname; return h === 'localhost' || isLoopbackAddress(h.replace(/^\[|\]$/g, '')); } catch { return false; } };
export const whereIs = (url) => (isHere(url) ? 'here' : isLocalUrl(url) ? 'network' : hostOnInternet(url) || 'network');

// "What do you send to Anthropic?", "Does anything leave this computer?": whole sentences only, for the glasses (touch.mjs) and
// the chat (chat/understand.mjs). They are answered here, and are not sent to the company they ask about. ALONE: these name nobody
// who sends ("What is sent to Microsoft?"), and after a talk about something else they may be about that.
const AI = '(?:anthropic|claude|open ?ai|chat ?gpt|(?:github )?copilot)', FAR = '(?:github|microsoft|google|(?:the )?(?:internet|cloud))', THERE = `(?:${AI}|${FAR})`, IT = '(?:you|canueven|this app)';
const MY = '(?:my (?:questions?|answers?|voice|words)|what i (?:say|ask))', ANY = '(?:anything|something|my (?:data|conversations?|recordings))', MINE = `(?:${MY}|${ANY})`, HERE = '(?:this|my|the) (?:computer|laptop|pc|mac)';
const LOOSE = `(?:(?:what (?:is|gets)|(?:is|are) ${ANY}) sent to|(?:do|does) ${ANY} go to)`;
export const LEAVES = `what (?:(?:data|information) )?(?:(?:do|does) ${IT} (?:send to|share with)|are you sending to) ${THERE}|tell me what you (?:send to|share with) ${THERE}|(?:(?:do|does) ${IT} send|are you sending) ${MINE} to ${THERE}|(?:do|does) ${IT} share ${MINE} with ${THERE}|(?:is|are) ${MY} sent to ${THERE}|(?:do|does) ${MY} go to ${THERE}|(?:do|does) ${MINE} leave ${HERE}|what leaves ${HERE}|(?:does|can) ${AI} (?:see|hear|read|get) ${MY}|${LOOSE} ${AI}`;
export const LEAVES_ALONE = `${LOOSE} ${FAR}`;
const ZH_AI = '(?:anthropic|claude|openai|chatgpt|(?:github)?copilot)', ZH_FAR = '(?:github|microsoft|google|微软|谷歌|互联网|云端)', ZH_THERE = `(?:${ZH_AI}|${ZH_FAR})`, ZH_SEND = '(?:发送|传送|发|传)', ZH_SENDS = `${ZH_SEND}(?:给|到)`;
const ZH_MY = '我(?:的(?:问题|提问|话|声音)|说的话)', ZH_MINE = `(?:${ZH_MY}|我的(?:数据|资料))`, ZH_WHAT = '(?:什么|哪些)(?:内容|东西|数据)?', ZH_LOOSE = `(?:${ZH_WHAT}|我的(?:数据|资料))(?:会不会|会)?(?:被)?${ZH_SENDS}`;
export const ZH_LEAVES = `你会?把${ZH_WHAT}${ZH_SENDS}${ZH_THERE}|你会?${ZH_SEND}${ZH_WHAT}(?:给|到)${ZH_THERE}|你会?给${ZH_THERE}${ZH_SEND}${ZH_WHAT}|你?(?:会不会|会)把${ZH_MINE}${ZH_SENDS}${ZH_THERE}|${ZH_MY}(?:会不会|会)?(?:被)?${ZH_SENDS}${ZH_THERE}|${ZH_AI}(?:能|会)?(?:看到|听到)${ZH_MY}|(?:(?:有(?:没有)?)?(?:什么|哪些)?(?:内容|东西|数据)|有?什么|${ZH_MINE})会?离开(?:这台|我的)电脑|${ZH_LOOSE}${ZH_AI}`;
export const ZH_LEAVES_ALONE = `${ZH_LOOSE}${ZH_FAR}`;

const LONGEST_ITEM = 80;                   // characters in one line

// ---- numbers and times as people say them ---------------------------------------------
const UNITS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11,
  twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const WORD = `(?:${[...Object.keys(TENS)].join('|')})(?:[ -](?:one|two|three|four|five|six|seven|eight|nine))?|${Object.keys(UNITS).sort((a, b) => b.length - a.length).join('|')}`;
const HUNDRED = `(?:(?:an?|${WORD})\\s+)?hundred(?:(?:\\s+and)?\\s+(?:${WORD}))?`;
export const NUMBER = `(?:\\d+\\s+\\d/\\d|\\d/\\d|\\d*[½¼¾]|\\d+(?:[.,]\\d+)?|${HUNDRED}|${WORD}|an?|a couple of|a few)`;

export function number(text) {
  const s = String(text).toLowerCase().trim();
  const part = s.match(/^(\d+)?\s*(?:(\d)\/(\d)|([½¼¾]))$/);                // "1 1/2", "½"
  if (part) return Number(part[1] ?? 0) + (part[4] ? { '½': 0.5, '¼': 0.25, '¾': 0.75 }[part[4]] : part[2] / part[3]);
  if (/^\d/.test(s)) return Number(/^[1-9]\d{0,2},\d{3}$/.test(s) ? s.replace(',', '') : s.replace(',', '.'));      // "1,200 seconds", but "2,5 minutes"
  const hundred = s.match(/^(?:(.+?)\s+)?hundred(?:(?:\s+and)?\s+(.+))?$/);
  if (hundred) return (hundred[1] ? number(hundred[1]) : 1) * 100 + (hundred[2] ? number(hundred[2]) : 0);
  if (s === 'a' || s === 'an') return 1;
  if (s === 'a couple of') return 2;
  if (s === 'a few') return 3;
  const [tens, ones] = s.split(/[ -]/);
  return tens in TENS ? TENS[tens] + (UNITS[ones] ?? 0) : UNITS[s] ?? NaN;
}
const DIGITS = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
export function zhNumber(text) {
  if (/^\d/.test(text)) return Number(text);
  let total = 0, digit = 0;
  for (const ch of text) {
    if (ch === '百') { total += (digit || 1) * 100; digit = 0; }
    else if (ch === '十') { total += (digit || 1) * 10; digit = 0; }
    else digit = DIGITS[ch] ?? NaN;
  }
  return total + digit;
}
const PER = { h: 3600, m: 60, s: 1 };

/** The first length of time in a sentence: { seconds, from, to } (its place), or null.
 *  "5 minutes", "an hour and a half", "one hour twenty", "ninety seconds", "一个半小时". */
export function lengthOfTime(text) {
  // "a second timer" is another one, and no length
  const s = String(text ?? '').replace(/\b(a|the|my) second(?= (?:[\w'-]+ )?(?:timer|countdown|alarm)\b)/gi, (all) => all.replace(/second/i, '~~~~~~'));
  const quarter = s.match(/\b(?:(three)[\s-]+quarters|(?:an?\s+)?quarter)[\s-]+(?:of\s+an?\s+)?hour\b/i) ?? s.match(/([一两兩三1-3])刻[钟鐘]/u);
  if (quarter && !lengthOfTime(s.slice(0, quarter.index))) {
    const many = /^[一两兩三1-3]$/u.test(quarter[1] ?? '') ? zhNumber(quarter[1]) : quarter[1] ? 3 : 1;
    return { seconds: many * 900, from: quarter.index, to: quarter.index + quarter[0].length };
  }
  const zhPart = '(?:\\d+(?:\\.\\d+)?|[零〇一二两兩三四五六七八九十百]+)';
  const zh = s.match(new RegExp(`(?:(?:一[个個])?半分[钟鐘]|半个?小时|半個?小時|半个钟头|半個鐘頭|${zhPart}\\s*(?:个|個)?半?\\s*(?:小时|小時|钟头|鐘頭|分钟|分鐘|分半钟|分半鐘|分|秒钟|秒鐘|秒)(?:半)?)(?:\\s*(?:零|又)?\\s*${zhPart}\\s*(?:分钟|分鐘|分|秒钟|秒鐘|秒))*`));
  if (zh) {
    let seconds = 0;
    for (const [part, n = '', half1 = '', unit = '', half2 = ''] of zh[0].matchAll(new RegExp(`(?:一[个個])?半分[钟鐘]|半[个個]?(?:小时|小時|钟头|鐘頭)|(${zhPart})\\s*[个個]?(半)?\\s*(小时|小時|钟头|鐘頭|分钟|分鐘|分半钟|分半鐘|分|秒钟|秒鐘|秒)(半)?`, 'g'))) {
      if (!n) { seconds += part.includes('分') ? 30 : 1800; continue; }
      const per = /[时時头頭]/.test(unit) ? 3600 : unit.startsWith('秒') ? 1 : 60;
      seconds += zhNumber(n) * per + (half1 || half2 || unit.includes('半') ? per / 2 : 0);
    }
    // "一小时二十" is eighty minutes, "两分三十" two and a half
    let to = zh.index + zh[0].length;
    const unit = zh[0].match(/(小时|小時|钟头|鐘頭|分钟|分鐘|分)$/u)?.[1];
    const tail = unit && s.slice(to).match(/^\s*(?!一(?![十]))(零?[二两兩三四五六七八九十][一二三四五六七八九十]{0,2}|零[一二三四五六七八九]|\d{1,2})(?=\s*(?:$|[，,。！？!?]|后|後|的?(?:计时|計時|定时|定時|倒计|倒計|提醒|闹钟|鬧鐘)))/u);
    if (tail) { seconds += zhNumber(tail[1].replace(/^零/u, '')) * (/[时時头頭]/u.test(unit) ? 60 : 1); to += tail[0].length; }
    return Number.isFinite(seconds) && seconds > 0 ? { seconds: Math.round(seconds), from: zh.index, to } : null;
  }
  const unit = '(hours?|hrs?|minutes?|mins?|seconds?|secs?)';
  const half = s.match(/\b(?:a\s+)?half(?:\s+an?|-an)?[\s-]+(hour|minute)\b/i);
  const first = s.match(new RegExp(`(?<![\\w.,/])(${NUMBER})(\\s+and a (?:half|quarter))?[\\s-]*${unit}\\b(\\s+and a (?:half|quarter)\\b)?`, 'i'));
  if (half && (!first || half.index <= first.index)) {
    return { seconds: half[1].toLowerCase() === 'hour' ? 1800 : 30, from: half.index, to: half.index + half[0].length };
  }
  if (!first) return null;
  const of = (u) => PER[u[0].toLowerCase()];
  let seconds = number(first[1]) * of(first[3]) + (first[2] || first[4] ? of(first[3]) / (/quarter/i.test(first[2] || first[4]) ? 4 : 2) : 0);
  let to = first.index + first[0].length, last = of(first[3]);
  for (;;) {                                                             // "... and twenty minutes", "one hour twenty"
    const next = s.slice(to).match(new RegExp(`^(?:\\s*,)?\\s*(?:and\\s+)?(${NUMBER})[\\s-]*${unit}\\b`, 'i'));
    if (next && of(next[2]) < last) { seconds += number(next[1]) * of(next[2]); last = of(next[2]); to += next[0].length; continue; }
    let bare = last > 1 && s.slice(to).match(new RegExp(`^\\s+(\\d{1,2}|${WORD})(?=\\s*(?:$|[.,!?]|timer\\b|for\\b))`, 'i'));
    // "a minute thirty rest timer": a word for what it times stands before "timer" (ten or more: "one egg timer" is one egg)
    if (!bare && last > 1) { const got = s.slice(to).match(new RegExp(`^\\s+(\\d\\d|${WORD})(?=\\s+[a-z]+\\s+timer\\b)`, 'i')); if (got && number(got[1]) >= 10) bare = got; }
    // "an hour and ten", "one hour ten to call mum": minutes, but "an hour and ten people" stays an hour
    if (!bare && last === 3600) { const got = s.slice(to).match(new RegExp(`^\\s+(?:and\\s+)?(\\d{1,2}|${WORD})(?=\\s*(?:$|[.,!?])|\\s+(?:to|for|timer|and (?:add|put|set|start|remind))\\b)`, 'i')); if (got && number(got[1]) >= 5 && number(got[1]) < 60) bare = got; }
    if (bare) { seconds += number(bare[1]) * (last / 60); to += bare[0].length; }
    break;
  }
  return Number.isFinite(seconds) && seconds > 0 ? { seconds: Math.round(seconds), from: first.index, to } : null;
}

// ---- around a request ------------------------------------------------------------------
export const POLITE = /^(?:(?:hey|ok|okay|please|can you|could you|would you|will you|i want you to|i need you to|i'd like you to|i want|i need|i'd like|let's)[\s,]+)*/i;
export const ZH_POLITE = /^(?:请|請|麻烦|麻煩|帮我|幫我|给我|給我|帮忙|幫忙|你能|能不能|可以|可不可以|我要|我想)+\s*/u;
export const tidy = (s) => String(s ?? '').replace(/\s+/g, ' ').replace(/^[\s,.:：，。;-]+|[\s,.:：，。!！?？;-]+$/gu, '').trim();
export const short = (s, most = LONGEST_ITEM) => { const chars = [...tidy(s)]; return chars.length > most ? `${chars.slice(0, most - 3).join('').trimEnd()}...` : chars.join(''); };
/** Without the polite words around it and the end mark. */
export const bare = (text) => String(text ?? '').trim().replace(/[.!?。！？\s]+$/u, '').replace(POLITE, '').replace(/[\s,.!]+(?:please|now|for me|thanks|thank you)$/i, '').trim();
// Traditional characters that requests are recognised by, as Simplified ones: one for one, so
// that a place in the result is the same place in the sentence as it was said.
const FROM = '計時器鐘鬧設置開關閉顯還剩個個給後間繼續複復專註緒練習陪著帶導驟驗麼樣麼麵們兩點數從頭來這裡裏幾';
const TO = '计时器钟闹设置开关闭显还剩个个给后间继续复复专注绪练习陪着带导骤验么样么面们两点数从头来这里里几';
const SIMPLE = new Map([...FROM].map((ch, i) => [ch, [...TO][i]]));
export const simplified = (text) => [...String(text ?? '')].map((ch) => SIMPLE.get(ch) ?? ch).join('');
export const BY_STEP = /[\s,:]*\b(?:one step at a time|step[\s-]*by[\s-]*step|step for step)\b[\s,:]*/i;
export const ZH_STEPWISE = /(?:一步一步|一步步|分步骤?|手把手|逐步)(?:地|的|来)?/u;
/** The sentence without "step by step" and what goes with it, or '' when it is not there. */
export function withoutStepwise(text) {
  const s = String(text ?? ''), zh = simplified(s).match(new RegExp(`[，,\\s]*(?:教我|带我)?${ZH_STEPWISE.source}(?:教教?我|告诉我|带着?我)?`, 'u'));
  if (zh) return `${s.slice(0, zh.index)}${/[，,]$/u.test(s.slice(0, zh.index)) || !s.slice(zh.index + zh[0].length) ? '' : ' '}${s.slice(zh.index + zh[0].length)}`.trim();
  return BY_STEP.test(s) ? s.replace(BY_STEP, ' ').trim() : '';
}
/** A Chinese request in Simplified characters, without the polite words; cut(from, to) gives a piece as it was said. */
export function bareZh(text) {
  const whole = String(text ?? '').trim().replace(/[.!?。！？\s]+$/u, '');
  const from = simplified(whole).match(ZH_POLITE)?.[0].length ?? 0;
  const said = whole.slice(from).replace(/(?:吧|吗|嗎|好吗|好嗎|谢谢|謝謝|一下)$/u, '').replace(/[\s，,]+$/u, '');
  return { s: simplified(said), said };
}
