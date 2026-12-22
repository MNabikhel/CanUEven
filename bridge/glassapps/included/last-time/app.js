// Last Time: "Fed the baby: 2 h 10 min ago." Things you do now and then, and when you last did them.
// It only says when. It never says that something is due or allowed.
const WORDS = {
  en: {
    title: 'Last Time', hello: ['When did I last do that?', '', 'Say something you did just now:', '"fed the baby", "took the pill",', '"watered the plants an hour ago"'], helloKeys: 'Tap: talk', hint: 'What did you do? Like:\n"watered the plants an hour ago"', deaf: 'I did not hear anything. Tap to try again.', keysDeaf: 'Tap: talk again   Swipe: back',
    fresh: 'Something new', remove: 'Take back or remove', which: 'Which one?', keysList: 'Tap: open   Swipe: move', keysRemove: 'Tap: choose   Swipe: move', stop: 'Leave all as it is',
    cut: 'Last noted: {t}', keysCut: 'Tap: no   Up: only that time   Down: all',
    never: 'Not noted yet', now: 'just now', ago: '{t} ago', today: 'today', yesterday: 'yesterday', before: 'Before that:', about: 'Most often {t} apart',
    ask: 'Did you do it now?', askEarlier: 'Did you do it {t}?', keysAsk: 'Tap: yes   Up: earlier   Down: back', noted: 'Noted: {t}', keysNoted: 'Tap: my list   Down: undo', week: 'Sun Mon Tue Wed Thu Fri Sat'.split(' '),
    full: '20 things fit. Remove one first.', not: ['Nothing was noted.', 'Say what you did, not what you did not.'], vague: ['When was that? Say it with the time:', '"took the pill at eight" or', '"took the pill two hours ago"'], unknown: 'Nothing noted for:', keysBack: 'Tap: my list',
  },
  zh: {
    title: '上一次', hello: ['我上次是什么时候做的？', '', '说一件刚做的事：', '“喂了宝宝”，“吃了药”，', '“一小时前浇了花”'], helloKeys: '轻点：说话', hint: '你做了什么？比如：\n“一小时前浇了花”', deaf: '什么也没听到。轻点再试一次。', keysDeaf: '轻点：再说一次   滑动：返回',
    fresh: '添加新的', remove: '撤回或删除', which: '哪一项？', keysList: '轻点：打开   滑动：移动', keysRemove: '轻点：选择   滑动：移动', stop: '都不动',
    cut: '最近一次：{t}', keysCut: '轻点：不删   上滑：只删这次   下滑：全删',
    never: '还没有记录', now: '刚刚', ago: '{t}前', today: '今天', yesterday: '昨天', before: '再之前：', about: '多数相隔{t}',
    ask: '是现在做的吗？', askEarlier: '是{t}做的吗？', keysAsk: '轻点：是   上滑：更早   下滑：返回', noted: '已记下：{t}', keysNoted: '轻点：列表   下滑：撤回', week: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
    full: '最多20项，请先删除一项。', not: ['什么都没有记。', '请说做了什么，不要说没做什么。'], vague: ['是什么时候？请带上时间说：', '“八点吃了药”或', '“两小时前吃了药”'], unknown: '没有记录：', keysBack: '轻点：列表',
  },
};
const ms = (g) => g.now().getTime();
const MIN = 60000, HOUR = 60 * MIN;
// view: list, remove (choose one), cut (what to take away), one (did you do it?), noted, message
let w, zh, things = [], at = 0, view = 'list', open = null, when = 0, busy = false, since = 0, note = 0, before = [], message = [], deaf = false;
const say = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
let clock = String;                        // g.time: the way the phone writes it
const daysAgo = (t, now) => { const a = new Date(t), b = new Date(now); return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / (24 * HOUR)); };
/** A long name keeps its beginning and its end: that is where "tablet one" and "tablet two" differ. */
const wide = (s) => [...s].reduce((n, c) => n + (c > '\u2e7f' ? 2 : 1), 0);
function cut(s, most) {
  if (wide(s) <= most) return s;
  let head = '', tail = '';
  for (const c of s) if (wide(head + c) <= most * 0.55 - 3) head += c; else break;
  for (const c of [...s].reverse()) if (wide(c + tail) <= most * 0.45) tail = c + tail; else break;
  return `${head.trim()}...${tail.trim()}`;
}
function span(t) {
  const m = Math.round(t / MIN), h = Math.floor(m / 60);
  if (m >= 48 * 60) return zh ? `${Math.round(m / 1440)}天` : `${Math.round(m / 1440)} days`;
  return zh ? `${h ? `${h}小时` : ''}${m % 60 || !h ? `${m % 60}分钟` : ''}` : `${h ? `${h} h ` : ''}${m % 60 || !h ? `${m % 60} min` : ''}`.trim();
}
/** "today 8:05", "Mon 21:10", "3 Dec 8:00" */
function day(t, now) {
  const days = daysAgo(t, now), d = new Date(t);
  return `${days === 0 ? w.today : days === 1 ? w.yesterday : days < 7 ? w.week[d.getDay()] : zh ? `${d.getMonth() + 1}月${d.getDate()}日` : `${d.getDate()} ${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getMonth()]}`} ${clock(t)}`;
}
const both = (t, now) => (now - t < MIN ? w.now : daysAgo(t, now) === 1 && now - t > 24 * HOUR ? day(t, now) : `${say(w.ago, { t: span(now - t) })}, ${day(t, now)}`);

// ---- what was said
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = 'twenty thirty forty fifty'.split(' ');
/** "2.5", "an", "twenty-five", "oh five", 半, 二十五, 廿, 零五, 二〇 */
function number(s) {
  if (/^\d/.test(s)) return Number(s);
  if (/[a-z]/i.test(s)) return s.toLowerCase().split(/[ -]/).reduce((n, x) => n + (TENS.includes(x) ? (TENS.indexOf(x) + 2) * 10 : /^an?$/.test(x) ? 1 : Math.max(0, ONES.indexOf(x))), 0);
  let sum = 0, digit = 0;
  for (const c of s.replace(/[两兩]/g, '二').replace(/廿/g, '二十')) if (c === '半') return 0.5; else if (c === '百' || c === '十') { sum += (digit || 1) * (c === '十' ? 10 : 100); digit = 0; } else digit = digit * 10 + Math.max(0, '零一二三四五六七八九'.indexOf(c));
  return sum + digit;
}
const ONE = `(?:${ONES.slice(1, 10).join('|')})`, FROM10 = `(?:(?:${TENS.join('|')})(?:[ -]${ONE})?|${ONES.slice(10).join('|')})`, W = `(?:${FROM10}|${ONE})\\b`, HOURS = `(?:\\d{1,2}|${W})`;
// a Chinese number is never cut in half: 二十 is not 二 and 十
const C = '一二两兩三四五六七八九', ANY = `\\d${C}十百廿零〇`, ZN = `(?<![.${ANY}])(?:\\d+(?:\\.\\d+)?|(?:[${C}]百)?[零〇]?(?:[${C}]?十[${C}]?|廿[${C}]?|[${C}])|[${C}]百)`;
const UNIT = '(min(?:ute)?|h(?:ou)?r|h|day|week|month|year)s?\\b', LONG = `(half an?|(?:a|one|three) quarters?(?: of)?(?: an)?|(?:\\d+(?:\\.\\d+)?|an?|${W}))(?: and a (half|quarter))?[ -]?${UNIT}(?: and a (half|quarter)\\b)?`;
const ZLONG = `(半|${ZN})[个個]?(半)?(分[钟鐘]?|刻[钟鐘]?|小[时時]|[钟鐘][头頭]?|天|日|周|週|星期|礼拜|禮拜|月|年)(半)?`, bare = (s) => s.replace(/\((?!\?)/g, '(?:');
const several = (one, and) => `(${bare(one)}(?:${and}${bare(one)}){0,3})`;
const AGO = new RegExp(`\\b(?:(?:just )?(?:about|around|roughly|maybe|nearly|almost|over|under) )?${several(LONG, '(?:,? and |, | )')}(?: or so)? (?:ago|back)\\b`, 'i'), ZAGO = new RegExp(`(?:大概|大约|大約|差不多|约|約|快)*${several(ZLONG, '[零又]?')}(?:左右)?[之以]?前(?!面)`);
const LENGTHS = { m: [0, 0, MIN], h: [0, 0, HOUR], d: [0, 1], w: [0, 7], mo: [1], y: [12], 分: [0, 0, MIN], 刻: [0, 0, 15 * MIN], 小: [0, 0, HOUR], 钟: [0, 0, HOUR], 鐘: [0, 0, HOUR], 天: [0, 1], 日: [0, 1], 周: [0, 7], 週: [0, 7], 星: [0, 7], 礼: [0, 7], 禮: [0, 7], 月: [1], 年: [12] };
/** So long before now: [the moment, whether it was said in whole days only]. Days and months go by the calendar, also where the clocks change. */
function earlier(words, now) {
  let months = 0, days = 0, rest = 0; const half = (s) => (!s ? 0 : /quarter/i.test(s) ? 0.25 : 0.5);
  for (const m of [...words.matchAll(new RegExp(LONG, 'gi')), ...words.matchAll(new RegExp(ZLONG, 'g'))]) {
    const n = (/^half/i.test(m[1]) ? 0.5 : /quarter/i.test(m[1]) ? (/three/i.test(m[1]) ? 0.75 : 0.25) : number(m[1])) + half(m[2]) + half(m[4]), [mo = 0, d = 0, t = 0] = LENGTHS[/^mo/i.test(m[3]) ? 'mo' : m[3][0].toLowerCase()];
    months += Math.floor(n * mo); days += n * d + (n * mo % 1) * 30; rest += n * t;
  }
  const d = new Date(now), first = new Date(d.getFullYear(), d.getMonth() - months, 1), last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  if (months || days >= 1) d.setFullYear(first.getFullYear(), first.getMonth(), Math.min(d.getDate(), last) - Math.floor(days));
  return [d.getTime() - (days % 1) * 24 * HOUR - rest, !rest];
}
const ENDS = `(?=\\s*(?:$|[,.;!?]|(?:and(?! a (?:half|quarter)| ${HOURS})|but|with|for|because|before|after|so|then|when|while|i|we)\\b))`, NOON = 'noon|midday|midnight';
// a time of day: 1 "at", 2 to 4 "ten past eight", 5 and 6 "half eight", 7 to 11 the hour with its minutes, 12 "noon", 13 "o'clock", 14 "pm"
const CLOCK = new RegExp(`\\b(?:(at|around|about)(?: (?:about|around|exactly|like|approximately|maybe))? )?(?:(half|(?:a )?quarter|${HOURS}(?: minutes?)?) (past|after|to|before|till|of) (${HOURS}|${NOON})|(half) (${HOURS})|(\\d{1,2}|${W})(?:([:.])(\\d\\d)| ?(\\d\\d)|[ -]((?:oh|o)[ -]${ONE}|${FROM10}))?|(?:(?:12|twelve) )?(${NOON}))( ?o['’]?clock)?(?: ?([ap])\\.? ?m\\b\\.?)?(?: ?ish| sharp| exactly)?${ENDS}`, 'gi');
const HAN_CLOCK = `[点點](?:[钟鐘](?!头|頭))?`, NO_MORE = `(?![半多前后後来來过過差]|左近|[之以][前后後]|的(?![时時]候))`;
// 1 and 2: 差五分 before it, 3 the hour, 4 半, 5 刻, 6 the minutes, 7 the same without 分, 8 and 9 差五分 behind it; 10 and 11 are 8:20
const ZCLOCK = new RegExp(`(?:大概|大约|大約|差不多|约|約|就?在|于|於|是)*(?:(?:差(${ZN})(分[钟鐘]?|刻[钟鐘]?)(?:不?到)?)?(?<![第快])(${ZN}|(?<![.${ANY}])[零〇])(?:${HAN_CLOCK}|[时時](?=[${ANY}]{1,3}分))(?:[过過]?(?:(半)|([一三])刻[钟鐘]?|([二三四五][零〇]|${ZN})分[钟鐘]?|(\\d\\d|[二三四五]?十[${C}]?|廿[${C}]?|[零〇][${C}]|[二三四五][零〇])(?![${ANY}分%片粒颗顆个個杯瓶次斤块塊碗条條本只隻张張毫克公度])|差(${ZN})(分[钟鐘]?|刻[钟鐘]?))|(?![${ANY.replace(/两兩/, '')}]))|(?<![\\d:：.])(\\d{1,2})[:：](\\d\\d)(?![\\d:：])(?=\\s*(?:[\\u4e00-\\u9fff,，。]|$)))${NO_MORE}(?:左右|整|的?[时時]候)?`, 'g');
const PART = '(?: (morning|afternoon|evening|night))?', ZPART = '(凌晨|清晨|清早|早晨|早上|上午|中午|正午|下午|午后|午後|傍晚|晚上|夜里|夜裡|夜晚|半夜|深夜|午夜)(?![茶饭飯餐觉覺好]|的(?![时時]候))', WEEK = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const DAY = new RegExp(`(?<!\\b(?:the|my|our|a|every) )\\b(?:(the day before yesterday)|(yesterday)|(last)(?= night)|(this)(?= (?:morning|afternoon|evening))|(tonight|today)|((?:(?:on|last|this|past) )*)(sun|mon|tues|wednes|thurs|fri|satur)day)${PART}\\b(?!['’])`, 'i');
const ZDAY = new RegExp(`(?:(大前|前|昨|今)(?:天|日)(?!的(?!${bare(ZPART)}))|([昨今前])(?=[晚早夜晨])|(上上|上|这|這|本)?[个個]?(?:周|週|星期|礼拜|禮拜)([一二三四五六日天]))的?(?:${ZPART}|([早晚夜晨]))?`);
const LONE = new RegExp(`(?:\\bin the (morning|afternoon|evening)|\\bat (night))\\b|${ZPART}|([早晚])(?=${ZN}[点點])`, 'i');
/** What sounds like a time, and was not understood: it is asked about, and never taken as now. */
const TIMELY = new RegExp(`\\b(?:yesterday(?!['’])|tonight|last (?:night|week|weekend|month|year|spring|summer|autumn|fall|winter)|this (?:morning|afternoon|evening|week|weekend|month)|earlier|ago|recently|on (?:mon|tues|wednes|thurs|fri|satur|sun)day|the other (?:day|night|week)|in the (?:morning|afternoon|evening)|at (?:night|(?:lunch|dinner|tea|supper|bed)(?:time)?|breakfast)${ENDS})\\b|\\b(?:${W}|an?|\\d+) (?:minute|hour|day|week)s? (?:before|after|back)\\b`
  + `|\\b(?:at|around|before|after|since|until|till|between|by|from) (?:${NOON}|${HOURS}(?:[:.]\\d\\d| ?[ap]\\.?m\\b| ?o['’]?clock|(?: (?:to|and|or))? (?:${HOURS}|[a-z]+ty)${ENDS}|${ENDS}))|\\bon the \\d{1,2}(?:st|nd|rd|th)${ENDS}|\\b(?:jan|febr)uary|\\b(?:march|april|may|june|july|august|(?:sept|octo|novem|decem)(?:em)?ber) (?:the )?\\d|\\d(?:st|nd|rd|th)?(?: of)? (?:march|april|may|june|july|august|(?:sept|octo|novem|decem)(?:em)?ber)\\b`
  + `|昨(?!天的)|前天|刚才那|早些|之前|以前|[天周週月年时時头頭钟鐘分期拜日]前(?!面)|前[几幾两兩][天周週个個]|前[阵陣段]|(?:上|这|這|本)[个個]?(?:周|週|星期|礼拜|禮拜|月)|[周週]末|去年|快[${ANY}]+[点點]|[早晚]一[点點]|[${ANY}]+[点點](?:半|[${ANY}]+分?|[钟鐘])?(?:多|过|過|[之以]?[前后後])|[${ANY}]月[${ANY}]+[日号號]`, 'i');
const EARLY = /morning|早|晨|上午/i, NOONISH = /^(?:noon|midday)$|[中正]午/i, NIGHT = /night|晚|夜/i;
/** Takes the time out of what was said: [the rest, the moment, 0 for now, or -1: a time that is not clear]. */
function timeIn(text, now) {
  let rest = text.replace(/(?<=[\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff\d])|(?<=\d)\s+(?=[\u4e00-\u9fff])/g, ''), backs = null, part = '', exact = 0, plain = false, today = false, m;
  const take = (x) => { rest = `${rest.slice(0, x.index)} ${rest.slice(x.index + x[0].length)}`; }, unclear = [text, -1], weekday = new Date(now).getDay(), late = new Date(now).getHours() < 5 ? [0, 1] : [0];      // after midnight "tonight" is still the evening before
  if ((m = AGO.exec(rest) ?? ZAGO.exec(rest))) {
    const open = /(?:\b(?:more than|less than|over)|\b(?:\d+|one|two|three|four|five|ten) (?:or|to))\s*$/i.test(rest.slice(0, m.index));      // "two or three hours ago": not one time
    const [t, days] = earlier(m[1], now); take(m);
    if (open || !(t > 0)) return unclear;
    if (!days) return [rest, t];
    exact = t; backs = [daysAgo(t, now)];
  } else if ((m = DAY.exec(rest))) {
    take(m); part = m[8] ?? (/tonight/i.test(m[5] ?? '') ? 'night' : ''); today = /today/i.test(m[5] ?? '');
    if (m[7]) { const n = (weekday - WEEK.indexOf(m[7].slice(0, 3).toLowerCase()) + 7) % 7; backs = /last/i.test(m[6]) ? [n || 7] : [n, n + 7]; plain = true; } else { backs = m[1] ? [2] : m[2] || m[3] ? [1] : late; plain = Boolean(m[8] && (m[1] || m[2])); }
  } else if ((m = ZDAY.exec(rest))) {
    take(m); part = m[5] ?? m[6] ?? ''; const day = m[1] ?? m[2]; today = day === '今' && !part;
    if (day) { backs = day === '今' ? late : [{ 昨: 1, 前: 2, 大前: 3 }[day]]; plain = Boolean(m[5]) && day !== '今'; } else {
      const n = '日一二三四五六'.indexOf(m[4].replace('天', '日')), ago = (weekday + 6) % 7 - (n + 6) % 7; plain = true;      // 上周五 is the one of the week before, a week begins on Monday
      backs = !m[3] ? [(ago + 7) % 7, (ago + 7) % 7 + 7] : [ago + 7 * (m[3].match(/上/g) ?? []).length].filter((x) => x >= 0);
    }
  }
  if (!part && (m = LONE.exec(rest))) { take(m); part = m[1] ?? m[2] ?? m[3] ?? m[4]; plain = Boolean(backs) && backs !== late; }
  const latest = (hours, minutes) => {                                        // the latest such time that is already over
    const d = new Date(now), times = [];
    for (const back of backs ?? [0, 1]) for (const h of hours) { const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back, h, minutes).getTime(), twice = t + HOUR; times.push(t, ...(new Date(twice).getHours() === new Date(t).getHours() ? [twice] : [])); }      // when the clocks go back an hour comes twice
    return Math.max(-1, ...times.filter((t) => t <= now));
  };
  const upTo = (h, minutes, half, zero) => {
    const night = NIGHT.test(part), early = half ? half === 'a' : EARLY.test(part) || part === '凌晨', next = h === 12 && minutes < 0 ? [24] : [];      // ten to twelve belongs to the day before
    if (NOONISH.test(part)) return latest([h > 9 ? h : h + 12], minutes);
    if (night && half !== 'p' && (h === 12 || h < 5)) return latest([h % 12 + 24], minutes);      // "last night at one" is today
    return latest(h > 12 || h === 0 || zero ? [h] : early ? [h % 12, ...next] : half || part ? [h % 12 + 12] : [h % 12, h % 12 + 12, ...next], minutes);
  };
  for (const c of rest.matchAll(CLOCK)) {
    const [, lead, some, way, to, half, by, hour, sign, m1, m2, m3, noon, oclock, pm] = c, whole = to ?? by ?? hour ?? noon, front = rest.slice(0, c.index);
    if (/\b(?:in|of|the|my|and|or|to|no|until|till|since|before|after|by|from|between|than)\s*$/i.test(front) || (!lead && !(some && (/past/i.test(way) || /quarter|half|min/i.test(some))) && !(half && pm) && !oclock && !pm && sign !== ':' && !(part && sign)) || (m2 && !/^at$/i.test(lead ?? '') && !/ \d\d/.test(c[0]))) continue;
    let h = number(whole), minutes = half || /half/i.test(some ?? '') ? 30 : /quarter/i.test(some ?? '') ? 15 : number((some ?? m1 ?? m2 ?? m3 ?? '0').replace(/ min.*/i, '')), noonish = pm?.toLowerCase();
    if (/noon|mid/i.test(whole)) { h = 12; if (/night/i.test(whole)) part = 'night'; else noonish = 'p'; }
    if (/^(?:to|before|till|of)$/i.test(way ?? '')) minutes = -minutes;
    if (h > 24 || Math.abs(minutes) > 59 || (/(?<!\d)\d{3}(?!\d)/.test(c[0]) && !pm && !part && minutes % 5 !== 0)) return unclear;      // "at 911" may be no time at all
    take(c); return ((m = upTo(h, minutes, noonish, /^0/.test(whole))) < 0 ? unclear : [rest, m]);
  }
  for (const c of rest.matchAll(ZCLOCK)) {
    const [, n1, u1, hour, half, quarter, m1, m2, n2, u2, h3, m3] = c, front = rest.slice(0, c.index), short = n1 ?? n2;
    if (h3 && !/[\u4e00-\u9fff]/.test(rest)) continue;
    // 吃了三点建议, 喝了一点水: how much, not when
    if (hour && !half && !quarter && !short && !m1 && !m2 && (/[了过過有提说說讲講]$/.test(front) || (/^[一1]$/.test(hour) && !/[钟鐘整]|左右|[时時]候/.test(c[0]) && !/^[^一]/.test(c[0]) && !/(?:^|[\s,，我们們])$/.test(front)))) continue;
    const h = number(hour ?? h3), minutes = half ? 30 : quarter ? number(quarter) * 15 : short ? -number(short) * (/刻/.test(u1 ?? u2) ? 15 : 1) : number(m1 ?? m2 ?? m3 ?? '0');
    if (h > 24 || Math.abs(minutes) > 59) return unclear;
    take(c); return ((m = upTo(h, minutes, '', /^0\d/.test(hour ?? h3))) < 0 ? unclear : [rest, m]);
  }
  if (NOONISH.test(part)) return (m = latest([12], 0)) < 0 ? unclear : [rest, m];
  // a day without an hour: the middle of the part of the day that was said; the wearer sees it and says yes
  if (part === '午夜') return [rest, latest([0], 0)];
  if (exact && !part) return [rest, exact];
  if ((plain || exact) && !/凌|半|深/.test(part)) { if (backs.length > 1) backs = [backs[0] || 7]; m = latest([EARLY.test(part) ? 8 : /afternoon|[下午][午后後]/i.test(part) ? 15 : part ? 20 : 12], 0); return m < 0 ? unclear : [rest, m]; }
  if ((backs && !today) || part || TIMELY.test(rest)) return unclear;
  return [rest, 0];
}
const HAN_GAP = /(?<=[\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])/g;
function tidy(text) {
  let t = text.replace(/["“”]/g, '').replace(/\s+/g, ' ').replace(HAN_GAP, '').replace(/[\s.!?。！？,，]+$/u, '').trim(), was;
  do { was = t; t = t.replace(/^(?:um|uh|okay|ok|well|so|and|i|i've|i have|we|we've|just|just now|now|today|already)[\s,]+/i, '').replace(/[\s,]+(?:just now|now|today|again|already)$/i, '').replace(/^(?:我们|我們|我|刚才|剛才|刚刚|剛剛|刚|剛|今天|已经|已經|[\s,，])/, ''); } while (t !== was);
  return t.slice(0, 90).trim().replace(/^[a-z]/, (c) => c.toUpperCase());
}
/** What is the same thing in other words: "I took my pills", "have taken the pill", "take the pill". */
const FORMS = { took: 'take', taken: 'take', taking: 'take', fed: 'feed', gave: 'give', given: 'give', did: 'do', done: 'do', had: 'have', went: 'go', gone: 'go', ate: 'eat', eaten: 'eat', drank: 'drink', ran: 'run', swam: 'swim', slept: 'sleep', made: 'make', put: 'put', cut: 'cut', got: 'get', saw: 'see', called: 'call', rang: 'ring', wrote: 'write', paid: 'pay', swept: 'sweep', wound: 'wind', built: 'build', bought: 'buy' };
const meaning = (s) => s.toLowerCase().replace(HAN_GAP, '').replace(/[’']s\b/g, '').replace(/[^a-z0-9\u4e00-\u9fff ]+/g, ' ').replace(/\b(?:the|my|our|an|some|have|has|had)\b/g, ' ').replace(/\ba (?=\w)/g, ' ').replace(/[了的过過]/g, '')
  .split(/\s+/).filter(Boolean).map((x) => (FORMS[x] ?? x).replace(/ies$/, 'y').replace(/(?<=[a-z]{2}(?:sh|ch|x|ss))es$/, '').replace(/(?<=[a-z]{2}[^s])s$/, '').replace(/(?<=[a-z]{2})ed$/, '').replace(/(?<=[a-z]{3})e$/, '')).join(' ');
const known = (name) => things.find((t) => meaning(t.name) === meaning(name));
function understand(text, now) {
  const asks = /^(?:when|how long|did i|have i|what time)\b|什么时候|甚麼時候|什麼時候|多久|[吗嗎][？?。]?$/i.test(text.trim());
  if (asks) return { asks, name: tidy(text.replace(/^(?:when (?:did|was the last time|have) i(?: last)?|when was the last time (?:that )?i|how long (?:ago did i|since i|is it since i)|what time did i|did i|have i)\s*(?:last|already)?/i, '').replace(/上次|上一次|(?:是)?(?:什么|甚麼|什麼)[时時]候|多久(?:没|沒)?|[吗嗎]|是/g, '')) };
  if (/\b(?:didn't|did not|haven't|have not|hasn't|don't|never|forgot|not)\b|[没沒]|忘/i.test(text.replace(/’/g, "'"))) return { not: true };
  const [rest, time] = timeIn(text, now);
  return { name: tidy(rest), time };
}

// ---- the screens
const keep = (g) => g.save('things', things);
/** What was kept, as far as it can be read: a damaged time is left out, and so is a thing without a name or any time. */
const sound = (list) => (Array.isArray(list) ? list : []).flatMap((t) => {
  const times = (Array.isArray(t?.times) ? t.times : []).filter((x) => typeof x === 'number' && x > 0 && x < 8e15).sort((a, b) => b - a);
  return typeof t?.name === 'string' && t.name.trim() && times.length ? [{ ...t, times }] : [];
});
const rows = () => [...things.map((t) => t.name), ...(view === 'remove' ? [w.stop] : [w.fresh, w.remove])];
const T = (text, x, y, size = 22, more = {}) => ({ text: String(text), at: [x, y], size, ...more });
/** The picture, and the same screen in words: for a screen reader, and for glasses that take no pictures. */
const put = (g, { top, body, bottom }, shapes) => (g.draw ? g.draw({ shapes, bottom, words: [top, ...[body].flat()].filter((l) => l.trim()).join('\n') }) : g.show({ top, body, bottom }));
/** Drops in a pond: every time it was done is a ring, that widens and fades as it gets older. */
function pond(times, at0, x = 128, y = 128, size = 118) {
  const now = Math.floor(at0 / MIN) * MIN, old = (t) => Math.log1p(Math.max(0, now - t) / (20 * MIN)) / Math.log1p((14 * 24 * HOUR) / (20 * MIN)), out = [];
  times.slice(0, 12).forEach((t, i) => {
    const k = Math.min(1, old(t)), r = Math.round((14 + k * (size - 14)) * 10) / 10;
    out.push({ circle: [x, y, r], line: Math.max(2, Math.round((i ? 9 : 15) - k * (i ? 7 : 5))), width: i ? 2 : 5 });
  });
  return [{ circle: [x, y, size], line: 2, width: 1 }, ...out, { circle: [x, y, 6], fill: times.length ? 15 : 5 }];
}
/** How long ago, as large as it fits: "2 h 12 min". */
const hero = (t, now) => (!t ? '' : now - t < MIN ? w.now : span(now - t));
function draw(g) {
  const now = ms(g);
  if (view === 'message') return put(g, { top: w.title, body: message, bottom: deaf ? w.keysDeaf : w.keysBack }, [{ icon: deaf ? 'mic' : 'speech', at: [288, 54], size: 76, light: 10 }, T(message[0], 288, 134, 28, { align: 'center', bold: true, room: 550, lines: 2 }), T(message.slice(1).join(' '), 288, 204, 22, { align: 'center', light: 10, room: 540, lines: 3 })]);
  if (view === 'cut') return put(g, { top: cut(open.name, 44), body: ['', say(w.cut, { t: day(open.times[0], now) })], bottom: w.keysCut }, [...pond(open.times, now), T(open.name, 268, 74, 30, { bold: true, room: 300, lines: 2 }), T(say(w.cut, { t: day(open.times[0], now) }), 268, 164, 23, { light: 11, room: 300, lines: 3 })]);
  if (view === 'one' || view === 'noted') {
    const [last, ...older] = open.times, gaps = open.times.slice(0, -1).map((t, i) => t - open.times[i + 1]).sort((a, b) => a - b);
    const body = [last ? both(last, now) : w.never];
    if (older.length) body.push(`${w.before} ${older.slice(0, 2).map((t) => day(t, now)).join(', ')}`);
    if (gaps.length >= 3) body.push(say(w.about, { t: span(gaps[Math.floor(gaps.length / 2)]) }));
    const question = view === 'noted' ? say(w.noted, { t: day(note, now) }) : when ? say(w.askEarlier, { t: day(when, now) }) : w.ask, facts = [...(older.length ? [`${w.before} ${day(older[0], now)}`] : []), ...body.slice(older.length ? 2 : 1)];
    body.push('', question);
    return put(g, { top: cut(open.name, 44), body, bottom: view === 'noted' ? w.keysNoted : w.keysAsk }, [...pond(when && view === 'one' ? [when, ...open.times].sort((a, b) => b - a) : open.times, now), T(open.name, 268, 22, wide(open.name) > 28 ? 18 : 22, { light: 10, room: 300 }),
      T(last ? hero(last, now) : w.never, 268, 64, last ? 42 : 30, { bold: true, room: 300 }), ...(last ? [T(day(last, now), 268, 101, 20, { light: 10, room: 300 })] : []), ...facts.map((f, n) => T(f, 268, 138 + n * 24, 18, { light: 7, room: 300 })),
      { box: [262, 192, 308, 58], round: 16, line: 14, width: 2, fill: view === 'noted' ? 14 : 1 }, ...(view === 'noted' ? [{ icon: 'check', at: [290, 221], size: 30, light: 0, width: 4 }] : []), T(question, view === 'noted' ? 314 : 416, 221, 21, { align: view === 'noted' ? 'left' : 'center', bold: true, light: view === 'noted' ? 0 : 15, room: view === 'noted' ? 246 : 290, lines: 2 })]);
  }
  if (!things.length) return put(g, { top: w.title, body: w.hello, bottom: w.helloKeys }, [...pond([2.2, 7, 26, 80, 200].map((h) => now - h * HOUR), now), T(w.hello[0], 268, 66, 30, { bold: true, room: 300, lines: 2 }), T(w.hello.slice(2).join(zh ? '' : ' '), 268, 176, 21, { light: 9, room: 300, lines: 5 })]);
  // the chosen thing takes a second line: how long ago, and the time of day
  const all = rows(), from = Math.max(0, Math.min(at - 2, all.length - 5)), bottom = view === 'remove' ? w.keysRemove : w.keysList;
  const body = all.slice(from, from + 5).flatMap((name, i) => {
    const n = from + i;
    if (n !== at) return [`   ${cut(name, 38)}`];
    return things[n] ? [`> ${cut(name, 38)}`, `      ${both(things[n].times[0], now)}`] : [`> ${name}`];
  });
  const mine = things[at], peep = (n, y) => (all[n] === undefined ? [] : [T(cut(all[n], 34), 268, y, 20, { light: 6, room: 300 })]);
  const symbol = at === things.length ? (view === 'remove' ? 'left' : 'plus') : 'cross';
  return put(g, { top: view === 'remove' ? w.which : `${w.title}   ${clock(now)}`, body, bottom }, [...(mine ? pond(mine.times, now) : [{ circle: [128, 128, 74], line: 12, width: 3 }, { icon: symbol, at: [128, 128], size: 80 }]), ...peep(at - 1, view === 'remove' ? 45 : 26), ...(view === 'remove' ? [T(w.which, 268, 20, 22, { bold: true, room: 300 })] : []), ...peep(at + 1, 236),
    ...(mine ? [T(mine.name, 268, 88, wide(mine.name) > 40 ? 21 : 26, { bold: true, room: 300, lines: 2 }), T(hero(mine.times[0], now), 268, 146, 42, { bold: true, room: 300 }), T(day(mine.times[0], now), 268, 188, 20, { light: 10, room: 300 })] : [T(all[at], 268, 128, 32, { bold: true, room: 300, lines: 2 })])]);
}
const tell = (lines) => { message = lines; deaf = lines[0] === w.deaf; view = 'message'; };
/** Opens one thing. A new one joins the list only with its first "yes". */
const see = (thing, time = 0) => { open = thing; when = time; view = 'one'; };
const back = () => { at = Math.max(0, things.indexOf(open)); view = 'list'; open = null; when = 0; };
async function speak(g) {
  busy = true;
  let text = '';
  try { text = String(await g.listen(w.hint) ?? '').trim(); } finally { busy = false; }
  const said = understand(text, ms(g)), whole = said.name && known(tidy(text)), found = said.name && (known(said.name) ?? whole);      // whole: a name on the list that holds a time itself, "Took the pill at night"
  since = ms(g);
  if (!text) tell([w.deaf, w.hello.at(-1)]);
  else if (said.not) tell(w.not);
  else if (said.name) {
    if (said.asks) { if (found) see(found); else tell([w.unknown, `"${cut(said.name, 80)}"`]); } else if (said.time === -1 && !whole) tell(w.vague);
    else if (!found && things.length >= 20) tell([w.full]);
    else see(found ?? { name: said.name, times: [] }, Math.max(0, said.time));
  }
  draw(g);
}

app({
  start(g) {
    clock = (t) => g.time(t);
    zh = g.lang !== 'en'; w = g.lang === 'en' ? WORDS.en : WORDS.zh;
    things = sound(g.load('things', []));
    at = Math.max(0, things.reduce((best, t, i) => (t.times[0] > (things[best]?.times[0] ?? 0) ? i : best), 0));
    draw(g);
  },
  tap(g) {
    if (busy) return undefined;
    since = ms(g);
    if (view === 'noted') back();
    else if (view === 'message' && deaf) return speak(g);
    else if (view === 'message' || view === 'cut') { view = 'list'; at = 0; open = null; } else if (view === 'one') {
      before = open.times; note = when || ms(g);
      open.times = [note, ...open.times.slice(0, 29)].sort((a, b) => b - a);
      if (!things.includes(open)) things.push(open);
      view = 'noted'; keep(g);
    } else if (!things.length) return speak(g);
    else if (view === 'remove') { if (at < things.length) { open = things[at]; view = 'cut'; } else { view = 'list'; at = 0; } } else if (at < things.length) see(things[at]);
    else if (at === things.length) return speak(g);
    else { view = 'remove'; at = things.length; }
    return draw(g);
  },
  up(g) {
    if (busy) return;
    since = ms(g);
    if (view === 'one') { const ago = (ms(g) - (when || ms(g))) / MIN; when = (when || ms(g)) - (ago < 30 ? 5 : ago < 120 ? 15 : 60) * MIN; } else if (view === 'cut') {
      open.times.shift();
      if (!open.times.length) things = things.filter((t) => t !== open);
      keep(g); back();
    } else if (view === 'list' || view === 'remove') at = Math.max(0, at - 1);
    draw(g);
  },
  down(g) {
    if (busy) return;
    since = ms(g);
    if (view === 'noted') {
      open.times = before; note = 0; when = 0; view = 'one';
      if (!before.length) things = things.filter((t) => t !== open);
      keep(g);
    } else if (view === 'one') back();
    else if (view === 'cut') { things = things.filter((t) => t !== open); keep(g); back(); } else if (view !== 'message' && things.length) at = Math.min(rows().length - 1, at + 1);
    draw(g);
  },
  tick(g) {
    if (busy) return;
    if (view === 'noted' && ms(g) - since > 60000) back();
    draw(g);
  },
});
