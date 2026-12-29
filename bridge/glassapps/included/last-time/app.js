// Last Time: "Fed the baby: 2 h 10 min ago." Things you do now and then, and when you last did them.
// It only says when. It never says that something is due or allowed.
const WORDS = {
  en: {
    title: 'Last Time', hello: ['When did I last do that?', '', 'Say something you did just now:', '"fed the baby", "took the pill",', '"watered the plants an hour ago"'], helloKeys: 'Tap: talk', hint: 'What did you do? Like:\n"watered the plants an hour ago"', deaf: 'I did not hear anything. Tap to try again.', keysDeaf: 'Tap: talk again   Swipe: back',
    fresh: 'Something new', remove: 'Take back or remove', which: 'Which one?', keysList: 'Tap: open   Swipe: move', keysRemove: 'Tap: choose   Swipe: move', stop: 'Leave all as it is',
    cut: 'Last noted: {t}', keysCut: 'Tap: no   Up: only that time   Down: all',
    never: 'Not noted yet', now: 'just now', ago: '{t} ago', today: 'today', yesterday: 'yesterday', before: 'Before that:', about: 'Most often {t} apart',
    ask: 'Did you do it now?', askEarlier: 'Did you do it {t}?', keysAsk: 'Tap: yes   Up: earlier   Down: back', noted: 'Noted: {t}', keysNoted: 'Tap: my list   Swipe: undo', week: 'Sun Mon Tue Wed Thu Fri Sat'.split(' '),
    full: '20 things fit. Remove one first.', not: ['Nothing was noted.', 'Say what you did, not what you did not.'], vague: ['When was that? Say it with the time:', '"took the pill at eight" or', '"took the pill two hours ago"'], unknown: 'Nothing noted for:', near: 'Not noted: {n}. Close to it:', also: 'Also: {n}, {t}', keysBack: 'Tap: my list',
  },
  zh: {
    title: '上一次', hello: ['我上次是什么时候做的？', '', '说一件刚做的事：', '“喂了宝宝”，“吃了药”，', '“一小时前浇了花”'], helloKeys: '轻点：说话', hint: '你做了什么？比如：\n“一小时前浇了花”', deaf: '什么也没听到。轻点再试一次。', keysDeaf: '轻点：再说一次   滑动：返回',
    fresh: '添加新的', remove: '撤回或删除', which: '哪一项？', keysList: '轻点：打开   滑动：移动', keysRemove: '轻点：选择   滑动：移动', stop: '都不改',
    cut: '最近一次：{t}', keysCut: '轻点：不删   上滑：只删这次   下滑：全删',
    never: '还没有记录', now: '刚刚', ago: '{t}前', today: '今天', yesterday: '昨天', before: '更早：', about: '通常隔{t}',
    ask: '是现在做的吗？', askEarlier: '是{t}做的吗？', keysAsk: '轻点：是   上滑：更早   下滑：返回', noted: '已记下：{t}', keysNoted: '轻点：列表   滑动：撤回', week: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
    full: '最多20项，请先删除一项。', not: ['什么都没有记。', '请说做了什么，不要说没做什么。'], vague: ['是什么时候？请带上时间说：', '“八点吃了药”或', '“两小时前吃了药”'], unknown: '没有记录：', near: '没有记录：{n}。相近的有：', also: '还有：{n}，{t}', keysBack: '轻点：列表',
  },
};
const ms = (g) => g.now().getTime();
const MIN = 60000, HOUR = 60 * MIN;
// view: list, remove (choose one), cut (what to take away), one (did you do it?), noted, look (what a question found), message
let w, zh, things = [], at = 0, view = 'list', open = null, when = 0, busy = false, since = 0, note = 0, before = [], message = [], deaf = false, asked = null;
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
  do { was = t; t = t.replace(/^(?:um|uh|okay|ok|well|so|and|i|i've|i have|we|we've|just|just now|now|today|already)[\s,]+/i, '').replace(/[\s,]+(?:just now|now|today|again|already|yet)$/i, '').replace(/^(?:我们|我們|我|刚才|剛才|刚刚|剛剛|刚|剛|今天|已经|已經|[\s,，])/, ''); } while (t !== was);
  return t.slice(0, 90).trim().replace(/^[a-z]/, (c) => c.toUpperCase());
}
/** What is the same thing in other words: "I took my pills", "have taken the pill", "take the pill". */
const FORMS = { took: 'take', taken: 'take', taking: 'take', fed: 'feed', gave: 'give', given: 'give', did: 'do', done: 'do', had: 'have', went: 'go', gone: 'go', ate: 'eat', eaten: 'eat', drank: 'drink', ran: 'run', swam: 'swim', slept: 'sleep', made: 'make', used: 'use', put: 'put', cut: 'cut', got: 'get', saw: 'see', called: 'call', rang: 'ring', wrote: 'write', paid: 'pay', swept: 'sweep', wound: 'wind', built: 'build', bought: 'buy' };
/** The traditional characters of everyday care as simplified ones: 澆花 is 浇花. */
const SIMPLE = Object.fromEntries('澆浇餵喂換换掃扫擦擦藥药貓猫魚鱼鳥鸟雞鸡寵宠樹树園园維维鈣钙葉叶單单濾滤網网過过電电燈灯隱隐鏡镜紗纱頭头髮发車车簾帘調调鍋锅戶户間间廚厨衛卫臥卧廳厅門门鎖锁關关爐炉針针膚肤島岛壓压體体溫温給给尿尿機机輪轮臟脏濕湿褲裤飯饭糧粮蟲虫蘭兰盤盘萬万錯错別别沒没幾几點点時时們们煙烟報报鏟铲齒齿劑剂寶宝媽妈爺爷'.match(/../g).map((p) => [p[0], p[1]]));
const simple = (s) => s.replace(/[\u4e00-\u9fff]/g, (c) => SIMPLE[c] ?? c);
const meaning = (s) => simple(s.toLowerCase()).replace(HAN_GAP, '').replace(/[’']s\b/g, '').replace(/[^a-z0-9\u4e00-\u9fff ]+/g, ' ').replace(/\b(?:the|my|our|an|some|have|has|had)\b/g, ' ').replace(/\ba (?=\w)/g, ' ').replace(/[了的过過完]/g, '')
  .split(/\s+/).filter(Boolean).map((x) => (FORMS[x] ?? x).replace(/ie[sd]$/, 'y').replace(/(?<=[a-z]{2}(?:sh|ch|x|ss))es$/, '').replace(/(?<=[a-z]{2}[^s])s$/, '').replace(/(?<=[a-z]{2})ed$/, '').replace(/(?<=[aeiou])([bgmnpt])\1$/, '$1').replace(/(?<=[a-z]{3})e$/, '')).join(' ');
const known = (name) => things.find((t) => meaning(t.name) === meaning(name));
const BY = /^(?:his|her|their|its)$/, LINK = /^(?:at|in|on|for|with|before|after|from|to|and|by|off|out)$/;
/** Words that people swap: "did I take my tablet" after "took the pill". What is found so is only near. */
const SWAP = { pill: 'medicin', tablet: 'medicin', capsule: 'medicin', med: 'medicin', medication: 'medicin', nappy: 'diaper' };
const FOOD = /^(?:milk|bottl|formula|food|breakfast|lunch|dinner|porridg|kibbl)$/;      // as meaning() leaves them
/** How near two names are that are not the same: 2, only his, her or the order differs ("give the baby her medicine"); 1, one of them says more ("take my vitamin D pill"); 0, two things. Never for noting: only a question looks for these. */
const FOOD_ZH = /^(?:奶|牛奶|母乳|奶粉|食|饭|吃|东西|粮|狗粮|猫粮|辅食)$/;                        // the same: 吃的 is 吃
function nearness(asked, other, anyone = false) {
  if (/[\u4e00-\u9fff]/.test(asked + other)) return nearnessZh(meaning(asked).replace(/^给[他她]([吃服])?/, (_, eats) => (eats ? '喂' : '')), meaning(other), anyone);
  const holds = (x, y) => y.every((z) => x.includes(z)), names = [asked, other].map((n) => { const x = meaning(n).split(' ').filter((y, i) => i < 2 || !BY.test(y)); return x[0] === 'giv' ? x.filter((y) => y !== 'to') : x; });
  // "did I feed the baby" after "gave the baby milk", either way round
  const feed = meaning('feed'), [fed, gave] = names[0][0] === feed ? names : [names[1], names[0]];
  if (fed[0] === feed && gave[0] === 'giv' && fed.length > 1 && FOOD.test(gave.at(-1)) && fed.slice(1).join(' ') === gave.slice(1, -1).join(' ')) return 1;
  if (names[0][0] !== names[1][0]) return 0;
  if (holds(...names) && holds(names[1], names[0])) return 2;
  const whom = names[0][0] === 'giv' && /^(?:him|her|them)$/.test(names[0][1]) && names[0][1];      // "did I give her the medicine" may mean the baby: its name says whose it was
  if (whom && meaning(other).split(' ').some((x) => ({ him: ['her'], her: ['him', 'his'] })[whom]?.includes(x))) return 0;
  if (whom && names[1][1] !== whom) names[0].splice(1, 1);
  const [short, long] = names.map((n) => n.map((x) => SWAP[x] ?? x)).sort((a, b) => a.length - b.length);
  if (short.length < 2 || !holds(long, short) || (short[0] === 'tak' && long.some((x) => /^(?:him|them)$/.test(x) || BY.test(x)))) return 0;      // "took his pill" is not mine
  if (short.length === 2 && short[1] === 'vitamin' && long[1] === 'vitamin') return 1;      // "did I take my vitamins" after "took vitamin D"
  return short.at(-1) === long.at(-1) || (short.every((x, i) => x === long[i]) && (!long[short.length] || LINK.test(long[short.length]) || short[0] === 'giv')) ? 1 : 0;
}
function nearnessZh(one, other, anyone) {
  const [a, b] = [one, other].map((s) => new RegExp(`^(?:给(.{1,8}?))?(${VERBS_ZH})(.+)$`).exec(s.replace(/药[片丸]$/, '药').replace(/尿片|尿不湿|纸尿裤/, '尿布'))), ends = (x, y) => x.endsWith(y) || y.endsWith(x), does = (m) => (/[吃服]/.test(m[2]) ? (m[1] ? '喂' : '吃') : m[2]);      // 吃了药 is mine, 给宝宝吃了药 is not
  if (!a || !b || does(a) !== does(b)) return 0;
  // 喂宝宝 after 给宝宝喂奶, either way round: the same one was fed. Medicine, water and what is not known are no feeding
  if (a[2] === '喂' && ((!a[1] && b[1] === a[3] && FOOD_ZH.test(b[3])) || (!b[1] && a[1] === b[3] && FOOD_ZH.test(a[3])))) return 1;
  const [who, whom] = [a[1] ?? '', b[1] ?? ''], all = who + a[3], whole = whom + b[3];
  if (who && !whom && does(a) === '喂') return 0;                                                // 喂了药 does not say to whom: no answer about the baby
  return (who === whom && ends(a[3], b[3])) || (!who !== !whom && ends(all, whole)) ? (all === whole && a[2] === b[2] ? 2 : 1) : 0;
}
/** What a question means: { thing, near, also }. near: nothing has this name, and it is shown under its own. also: one that is close to it and newer. */
function meant({ name, anyone }) {
  const same = known(name), close = things.filter((t) => t !== same).map((t) => ({ t, k: nearness(name, t.name, anyone) })).filter((x) => x.k).sort((a, b) => b.k - a.k || b.t.times[0] - a.t.times[0]);
  const [thing] = [...(same ? [same] : []), ...close.filter((x) => x.k === 2).map((x) => x.t)].sort((a, b) => b.times[0] - a.times[0]), newest = close.filter((x) => x.k === 1).map((x) => x.t)[0];
  return thing ? { thing, also: newest?.times[0] > thing.times[0] ? newest : null } : { thing: newest, near: Boolean(newest) };
}
/** The name in a Chinese question: 花浇了 is 浇花, 喂的宝宝 is 喂宝宝. */
const turned = (s) => s.replace(/^把/, '').replace(/^([^给給浇澆喂餵換换洗遛吃].*?)(?:今天|刚才|剛才|已经|已經)?([浇澆喂餵换換洗倒遛吃锁鎖关關拖擦剪量])了$/, '$2$1').replace(/^((?:[给給].+?)?[浇澆喂餵换換洗倒遛吃])的/, '$1');
function understand(text, now) {
  const asks = /^(?:when|how long|(?:did|have) (?:i|we)|what time)\b|什么时候|甚麼時候|什麼時候|几点|幾點|哪天|多久|[吗嗎][？?。]?$|了[没沒]有?[？?。]?$|[?？]$/i.test(text.trim());
  if (asks) { const name = tidy(text.replace(/^(?:when (?:did|was the last time|have) (?:i|we)(?: last)?|when was the last time (?:that )?(?:i|we)|how long (?:ago (?:did|have) (?:i|we)|since i|is it since i)|what time did i|(?:did|have) (?:i|we))\s*(?:last|already)?/i, '').replace(/上次|上一次|(?:是)?(?:什么|甚麼|什麼)[时時]候|几点|幾點|哪天|多久(?:[没沒]有?)?|[吗嗎]|(?<=了)[没沒]有?(?=[？?。\s]*$)|是/g, '')), t = turned(name); return { asks, name: t, anyone: /了$/.test(name) && t !== name && !/^我/.test(text) }; }      // 药吃了吗 does not say whose
  // "did Tom take the pill" asks about Tom: nothing is noted, and nobody here can tell
  if (/^(?:did|has|does)\s+(?:(?!and\b|my\b)[^\s,]+\s+){1,3}?(?:take|taken|have|had|give|given|feed|fed|get|got|gotten|use|used|eat|eaten)\b/i.test(text)) return { not: true };
  if (/\b(?:didn't|did not|haven't|have not|hasn't|don't|never|forgot|not)\b|[没沒]|忘/i.test(text.replace(/’/g, "'"))) return { not: true };
  const [rest, time] = timeIn(text, now);
  return { name: tidy(rest).replace(/^把(.+?)(打[扫掃]|清理|清洗|[^了])了$/, '$2了$1'), time };       // "把垃圾倒了" is "倒了垃圾"
}

// ---- a sentence while the app is not open. What is on the list is always taken. Something new only when it is plainly
// a chore or care that comes back: "I took the train" and "I changed my mind" are not for this app
const all = (s) => new Set(s.split('|').map(meaning));
const HOME = 'baby|twins|kid|child|son|daughter|puppy|dog|cat|kitten|pet', ANIMALS = 'fish|bird|chicken|hen|duck|rabbit|bunny|hamster|guinea pig|parrot|turtle|tortoise|lizard|snake|horse|pony|goat|sheep|cow|pig', FAMILY = 'mum|mom|mother|dad|father|grandma|granny|grandpa|grandmother|grandfather|wife|husband|sister|brother|patient';
const ROOMS = 'kitchen|bathroom|bedroom|living room|toilet|bath|shower|hall|hallway|stair|house|flat|apartment|office|garage|balcony|terrace|garden|car|room|basement|greenhouse', LINEN = 'sheet|bed sheet|bed|bedding|bed linen|towel|pillowcase|duvet cover|laundry|clothes|curtain|blanket|tea towel';
const SPOTS = `${ROOMS}|floor|window|mirror|oven|stove|hob|fridge|freezer|microwave|sink|drain|dishwasher|washing machine|dryer|coffee machine|coffee maker|kettle|litter box|litter tray|litter|cage|hutch|fish tank|aquarium|tank|pond|pool|gutter|grill|barbecue|carpet|rug|sofa|bike|chain|glasses|retainer|denture|hearing aid|humidifier|air conditioner|filter|bin|patio|desk|keyboard|ears|teeth|wound`;
const BINS = 'bin|trash|garbage|rubbish|recycling|compost', HOT = 'stove|oven|iron|heating|heater|gas|hob|cooker|boiler|water', each = (s, f) => s.split('|').map(f).join('|');
const CARE = [
  ['water', 'plant|houseplant|flower|garden|lawn|grass|tree|rose|tomato|herb|orchid|cactus|succulent|seedling|vegetable|hedge|pot|basil|fern|bonsai|christmas tree'], ['feed', `${HOME}|${ANIMALS}|plant|orchid|lawn|sourdough|starter|sourdough starter`], ['walk', 'dog|puppy'],
  ['clean|wipe|scrub', SPOTS], ['vacuum|hoover|mop|sweep|dust|tidy|air', `${ROOMS}|floor|carpet|rug|sofa|shelf|shelves|patio|mattress|chimney`], ['wash', `${LINEN}|${HOME}|${SPOTS}|hair|dish|jeans|bottle|baby bottle`], ['iron', `${LINEN}|shirt`],
  ['change|replace', `${LINEN}|baby|diaper|nappy|filter|water filter|air filter|oil|tyre|tire|battery|light bulb|bulb|toothbrush|brush head|contact lens|contact|lens|lenses|bandage|dressing|plaster|patch|catheter|pad|razor|razor blade|litter|fish tank water|cat litter|vacuum bag|wiper blade|guitar string|smoke alarm battery`],
  ['empty', `${BINS}|dishwasher|dehumidifier|vacuum|litter box|litter tray|bag|catheter bag|lint filter`], ['descale', 'kettle|coffee machine|coffee maker|iron|shower|shower head'], ['defrost', 'freezer|fridge'], ['refill', 'pill box|bird feeder|feeder|humidifier|water bowl|soap|salt|prescription'], ['charge', 'car|bike|hearing aid|toothbrush|watch|camera|scooter|wheelchair|glasses'],
  ['check|measure|test', 'blood pressure|blood sugar|temperature|oil|tyre pressure|tire pressure|smoke alarm|smoke detector|boiler|pool water|weight|glucose'], ['mow', 'lawn|grass'], ['weed', 'garden|bed|flower bed|lawn'], ['fertilize|fertilise', 'plant|lawn|garden|orchid|rose|tomato'], ['trim|clip|cut', 'nail|fingernail|toenail|claw|hair|beard|hedge|lawn|grass|dog nail'], ['brush', `${HOME}|horse|teeth`], ['bathe|groom', `${HOME}|horse`],
  ['do', 'laundry|dish|washing|washing up|ironing|vacuuming|hoovering|dusting|injection|eye drop|physio|bin'], ['lock', 'door|house|car|bike|shed|garage|gate|office'], ['turn|switch', `${each(HOT, (x) => `off ${x}`)}|${each(HOT, (x) => `${x} off`)}`], ['take|put', `${each(BINS, (x) => `out ${x}`)}|${each(BINS, (x) => `${x} out`)}`], ['take', 'dog out|out dog|dog for walk|dog for a walk|temperature|blood pressure'], ['put', 'on sunscreen|sunscreen on|on cream|cream on|eye drop in|in eye drop'],
].flatMap(([verbs, things]) => verbs.split('|').map((v) => [meaning(v), all(things)]));
const MEDICINE = all('pill|tablet|capsule|medicine|medication|med|vitamin|vitamin a|vitamin b|vitamin b12|vitamin c|vitamin d|vitamin d3|vitamin e|vitamin k|multivitamin|supplement|antibiotic|painkiller|ibuprofen|paracetamol|acetaminophen|aspirin|insulin|iron|iron tablet|magnesium|zinc|calcium|folic acid|fish oil|probiotic|antihistamine|cough syrup|syrup|thyroxine|metformin|inhaler|eye drop|ear drop|nose drop|drop|injection|dose|hay fever tablet|worming tablet|flea treatment');
const GIVEN = all('bath|bottle|milk|formula|food|water|breakfast|lunch|dinner|brush|feed'), THEM = all('him|her|them|his|their|its'), WHO = all(`${HOME}|${ANIMALS}|${FAMILY}`), SOFT = new Set([...all('all|both|front|back|left|right|big|small|little|old|new|clean|dirty|upstairs|downstairs|guest|spare|winter|summer|indoor|outdoor|outside|inside|first|second|one|two|other'), ...THEM, ...WHO, ...CARE.flatMap(([, things]) => [...things]).flatMap((t) => t.split(' ')).filter((x) => !['out', 'off', 'on', 'in', 'for'].includes(x))]);
const TAIL = new RegExp(` (?:in|on|at|from) (?:${[...all(ROOMS)].join('|')})$`);
// "I took all my pills", "the wrong pill", "ten of them": nobody wants that noted with a tick
const NOT_PLAIN = /\b(?:wrong|too|many|much|few|several|half|another|others?|someone|somebody|everyone|extra|more|double|twice|whole|entire|dozens?|handful|of|your|if|because|but|no|not|never|almost|nearly|instead|without|expired|fake|virtual)\b|错|多|所有|过期|別|别|假|毒/i, MANY = /\b(?:all|some|both|[3-9]|\d\d+|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|\w+ty|hundred|his|hers?|their)\b/i;
/** A time that is no moment yet: the app asks for one instead of noting it. */
const UNCLEAR = /\b(?:yesterday|last (?:night|week)|(?:earlier )?this (?:morning|afternoon)|earlier(?: today)?|(?:\w+|a few|a couple of) (?:minutes?|hours?|days?|weeks?) ago|a while ago|the other day)\b|昨[天晚]|前天|今?早上|今早|上午/gi;
const NAMED = all('feed|bathe|groom');
function chore(name) {
  if (/[\u4e00-\u9fff]/.test(name)) return choreZh(simple(name));
  if (NOT_PLAIN.test(name)) return false;
  const [verb, ...rest] = meaning(name).replace(TAIL, '').split(' '), things = CARE.filter(([v]) => v === verb).map(([, t]) => t), names = all((name.match(/(?<=\s)[A-Z][a-z]+\b/g) ?? []).join('|') || '-');
  if (!rest.length) return false;
  const one = (words) => words.some((_, i) => {
    const before = words.slice(0, i), thing = words.slice(i).join(' ');
    if (things.some((t) => t.has(thing)) && before.every((x) => SOFT.has(x) || names.has(x))) return true;
    if (['tak', 'take', 'us', 'use', 'inject', 'do'].includes(verb)) return MEDICINE.has(thing) && before.length < 4 && !MANY.test(name) && !before.some((x) => ['to', 'for', 'from', 'with', 'and'].includes(x));
    const cared = (x) => WHO.has(x) || THEM.has(x) || names.has(x);
    return verb === 'giv' && (MEDICINE.has(thing) || GIVEN.has(thing)) && before.length < 7 && before.some(cared) && before.every((x) => cared(x) || SOFT.has(x) || (MEDICINE.has(thing) && !['to', 'for', 'from', 'with', 'and'].includes(x)));
  });
  if (NAMED.has(verb) && rest.length === 1 && names.has(rest[0])) return true;       // "fed Milo"
  const to = verb === 'giv' ? rest.lastIndexOf('to') : -1;                  // "gave the medicine to Mum"
  if (to > 0) return one([...rest.slice(to + 1), ...rest.slice(0, to)]);
  return rest.join(' ').split(' and ').every((part) => one(part.split(' ')));
}
const PLACES_ZH = '房间|厨房|卫生间|厕所|浴室|客厅|卧室|阳台|家|屋子|院子|办公室|车库', CARE_ZH = Object.entries({
  浇: '花|植物|绿植|盆栽|多肉|兰花|菜|草|草坪|草地|树|花园|菜园|水', 喂: '宝宝|孩子|娃|猫|猫咪|小猫|狗|狗狗|小狗|鱼|鸟|鸡|鸭|兔子|仓鼠|乌龟|宠物|马|奶|饭|水|药|猫粮|狗粮|食|母乳|奶粉|辅食', 遛: '狗|狗狗|小狗',
  换: '尿布|尿片|尿不湿|纸尿裤|床单|被套|枕套|四件套|滤芯|滤网|过滤器|猫砂|水|电池|牙刷|牙刷头|毛巾|机油|轮胎|灯泡|隐形眼镜|药|纱布|创可贴|刀片|鱼缸水', 洗: '头|头发|车|碗|碗筷|衣服|床单|被套|被子|毛巾|窗帘|地毯|鞋|鞋子|锅|空调|狗|猫|澡|奶瓶|杯子|窗户|洗衣机|鱼缸',
  擦: '窗|窗户|玻璃|地|地板|桌子|灶台|镜子', 拖: '地|地板', 扫: '地|院子', 倒: '垃圾|猫砂', 剪: '指甲|脚趾甲|头发|草|毛', 打扫: PLACES_ZH, 清理: `猫砂|猫砂盆|鱼缸|冰箱|垃圾|下水道|${PLACES_ZH}`, 清洗: '空调|洗衣机|滤网|鱼缸|冰箱|油烟机|咖啡机|水壶', 锁: '门|大门|车', 关: '煤气|火|炉子|燃气', 量: '血压|血糖|体温', 刷: '牙|鞋|毛', 涂: '药|药膏|防晒|防晒霜', 滴: '眼药水|药水', 打: '针|胰岛素|疫苗', 梳: '毛|头',
  吃: '', 服: '' }).map(([v, o]) => [v, new RegExp(`^(?:${o || '(?:[一两12]?[片粒颗次])?(?:[\\u4e00-\\u9fff]{0,4}药|维生素[A-Za-z]?\\d{0,2}|维他命[A-Za-z]?|钙片|铁剂|叶酸|鱼油|益生菌|阿司匹林|布洛芬|胰岛素)'})$`)]);
const VERBS_ZH = CARE_ZH.map(([v]) => v).sort((a, b) => b.length - a.length).join('|');
function choreZh(s) {
  const m = new RegExp(`^(?:给([^我你]{1,8}?))?(${VERBS_ZH})(?:完了?|过|了|的)?(.+?)了?$`).exec(s);
  if (!m || (/[吃服打]/.test(m[2]) && /错|多|全|所有|过期|别|他|她|不|假|毒|农|火|炸|[三四五六七八九十百]/.test(m[3])) || (m[3] === '澡' && !m[1])) return false;
  return CARE_ZH.some(([v, o]) => v === m[2] && o.test(m[3]));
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
  if (view === 'message') return put(g, { top: w.title, body: message, bottom: deaf ? w.keysDeaf : w.keysBack }, [{ icon: deaf ? 'mic' : 'speech', at: [288, 54], size: 76, light: 10 }, T(message[0], 288, 134, 24, { align: 'center', bold: true, room: 550, lines: 2 }), T(message.slice(1).join(' '), 288, 204, 20, { align: 'center', light: 4, room: 540, lines: 3 })]);
  if (view === 'cut') return put(g, { top: cut(open.name, 44), body: ['', say(w.cut, { t: day(open.times[0], now) })], bottom: w.keysCut }, [...pond(open.times, now), T(open.name, 268, 74, 24, { bold: true, room: 300, lines: 2 }), T(say(w.cut, { t: day(open.times[0], now) }), 268, 164, 24, { light: 4, room: 300, lines: 3 })]);
  if (view === 'one' || view === 'noted' || view === 'look') {
    const [last, ...older] = open.times, gaps = open.times.slice(0, -1).map((t, i) => t - open.times[i + 1]).sort((a, b) => a - b);
    const body = [last ? both(last, now) : w.never];
    if (older.length) body.push(`${w.before} ${older.slice(0, 2).map((t) => day(t, now)).join(', ')}`);
    if (gaps.length >= 3) body.push(say(w.about, { t: span(gaps[Math.floor(gaps.length / 2)]) }));
    const also = asked?.also && say(w.also, { n: cut(asked.also.name, 36), t: ms(g) - asked.also.times[0] < MIN ? w.now : say(w.ago, { t: span(now - asked.also.times[0]) }) });      // the same may stand on the list twice, in other words
    if (also) body.splice(1, 9, also);
    const question = view === 'noted' ? say(w.noted, { t: day(note, now) }) : when ? say(w.askEarlier, { t: day(when, now) }) : w.ask, facts = also ? [also] : [...(older.length ? [`${w.before} ${day(older[0], now)}`] : []), ...body.slice(older.length ? 2 : 1)], two = also ? { lines: 2 } : {}, y = also ? 12 : 0;
    const since = !last ? w.never : now - last < MIN ? w.now : say(w.ago, { t: span(now - last) });
    // nothing has the name that was asked for: that comes first, then what is close to it, and neither is larger than the other
    const head = asked?.near && say(w.near, { n: cut(asked.name.replace(/(?<=[\u4e00-\u9fff])了$/, ''), 60) });
    if (view === 'look' && head) return put(g, { top: head, body: [open.name, ...body.slice(0, 1)], bottom: asked.keys }, [...pond(open.times, now), T(head, 268, 46, 20, { light: 6, room: 300, lines: 3 }), T(open.name, 268, 128, 24, { bold: true, room: 300, lines: 2 }), T(since, 268, 182, 24, { light: 15, room: 300 }), T(day(last, now), 268, 212, 20, { light: 6, room: 300 })]);
    if (view === 'look') return put(g, { top: cut(open.name, 44), body }, [...pond(open.times, now), T(open.name, 268, 38, wide(open.name) > 28 ? 20 : 24, { light: 4, room: 300, lines: 2 }), T(since, 268, 108, wide(since) > 10 ? 36 : 48, { bold: true, room: 300 }), ...(last ? [T(day(last, now), 268, 152, 24, { light: 15, room: 300 })] : []), ...facts.map((f, n) => T(f, 268, 194 + y + n * 28, 20, { light: also ? 8 : 4, room: 300, ...two }))]);
    body.push('', question);
    return put(g, { top: cut(open.name, 44), body, bottom: view === 'noted' ? w.keysNoted : w.keysAsk }, [...pond(when && view === 'one' ? [when, ...open.times].sort((a, b) => b - a) : open.times, now), T(cut(open.name, 32), 268, 22, wide(open.name) > 28 ? 18 : 22, { light: 4, room: 300 }),
      T(last ? hero(last, now) : w.never, 268, 64, last ? 42 : 30, { bold: true, room: 300 }), ...(last ? [T(day(last, now), 268, 101, 20, { light: 4, room: 300 })] : []), ...facts.map((f, n) => T(f, 268, 138 + y + n * 24, 20, { light: also ? 8 : 4, room: 300, ...two })),
      { box: [262, 192, 308, 58], round: 16, line: 14, width: 2, fill: view === 'noted' ? 14 : 1 }, ...(view === 'noted' ? [{ icon: 'check', at: [290, 221], size: 30, light: 0, width: 4 }] : []), T(question, view === 'noted' ? 314 : 416, 221, 20, { align: view === 'noted' ? 'left' : 'center', bold: true, light: view === 'noted' ? 0 : 15, room: view === 'noted' ? 246 : 290, lines: 2 })]);
  }
  if (!things.length) return put(g, { top: w.title, body: w.hello, bottom: w.helloKeys }, [...pond([2.2, 7, 26, 80, 200].map((h) => Math.floor(now / MIN) * MIN - h * HOUR), now), T(w.hello[0], 268, 66, 24, { bold: true, room: 300, lines: 2 }), T(w.hello.slice(2).join(zh ? '' : ' '), 268, 176, 20, { light: 4, room: 300, lines: 5 })]);
  // the chosen thing takes a second line: how long ago, and the time of day
  const all = rows(), from = Math.max(0, Math.min(at - 2, all.length - 5)), bottom = view === 'remove' ? w.keysRemove : w.keysList;
  const body = all.slice(from, from + 5).flatMap((name, i) => {
    const n = from + i;
    if (n !== at) return [`   ${cut(name, 38)}`];
    return things[n] ? [`> ${cut(name, 38)}`, `      ${both(things[n].times[0], now)}`] : [`> ${name}`];
  });
  const mine = things[at], peep = (n, y) => (all[n] === undefined ? [] : [T(cut(all[n], 34), 268, y, 20, { light: 4, room: 300 })]);
  const symbol = at === things.length ? (view === 'remove' ? 'left' : 'plus') : 'cross';
  return put(g, { top: view === 'remove' ? w.which : `${w.title}   ${clock(now)}`, body, bottom }, [...(mine ? pond(mine.times, now) : [{ circle: [128, 128, 74], line: 12, width: 3 }, { icon: symbol, at: [128, 128], size: 80 }]), ...peep(at - 1, view === 'remove' ? 45 : 26), ...(view === 'remove' ? [T(w.which, 268, 20, 20, { bold: true, room: 300 })] : []), ...peep(at + 1, 236),
    ...(mine ? [T(mine.name, 268, 88, wide(mine.name) > 40 ? 21 : 26, { bold: true, room: 300, lines: 2 }), T(hero(mine.times[0], now), 268, 146, 36, { bold: true, room: 300 }), T(day(mine.times[0], now), 268, 188, 20, { light: 4, room: 300 })] : [T(all[at], 268, 128, 36, { bold: true, room: 300, lines: 2 })])]);
}
const tell = (lines) => { message = lines; deaf = lines[0] === w.deaf; view = 'message'; };
/** Opens one thing. A new one joins the list only with its first "yes". */
const see = (thing, time = 0) => { open = thing; when = time; view = 'one'; asked = null; };
/** Shows what a question found, or that there is nothing. */
const look = (said, keys) => { const m = meant(said), { name } = said; open = m.thing ?? { name, times: [] }; asked = { ...m, name, keys }; view = 'look'; };
const back = () => { at = Math.max(0, things.indexOf(open)); view = 'list'; open = null; when = 0; asked = null; };
/** Writes down that the open thing was done, now or at the time that was said. A new thing joins the list. */
function noteIt(g) {
  before = open.times; note = when || ms(g); asked = null;
  open.times = [note, ...open.times.slice(0, 29)].sort((a, b) => b - a);
  if (!things.includes(open)) things.push(open);
  view = 'noted'; keep(g);
}
/** Takes back what was just noted, and asks again whether it was done. */
function undo(g) {
  open.times = before; note = 0; when = 0; view = 'one';
  if (!before.length) things = things.filter((t) => t !== open);
  keep(g);
}
/** Do the words say that it is done? "Took the pill" does, "take the pill" does not. */
const isDone = (name) => (/[\u4e00-\u9fff]/.test(name) ? /[了过過完]/.test(name) : /^(?!\S*eed\b)\S+ed\b/i.test(name) || (Object.hasOwn(FORMS, name.split(' ')[0].toLowerCase()) && !/^taking\b/i.test(name)));
function ready(g) {
  clock = (t) => g.time(t);
  zh = g.lang !== 'en'; w = g.lang === 'en' ? WORDS.en : WORDS.zh;
  things = sound(g.load('things', []));
}
async function speak(g) {
  busy = true;
  let text = '';
  try { text = String(await g.listen(w.hint) ?? '').trim(); } finally { busy = false; }
  const said = understand(text, ms(g)), whole = said.name && known(tidy(text)), found = said.name && (known(said.name) ?? whole);      // whole: a name on the list that holds a time itself, "Took the pill at night"
  since = ms(g);
  if (!text) tell([w.deaf, w.hello.at(-1)]);
  else if (said.not) tell(w.not);
  else if (said.name) {
    if (said.asks) { const m = meant(said); if (m.near) look(said, w.keysBack); else if (m.thing) { see(m.thing); asked = m; } else tell([w.unknown, `"${cut(said.name, 80)}"`]); } else if (said.time === -1 && !whole) tell(w.vague);
    else if (!found && things.length >= 20) tell([w.full]);
    else {
      see(found ?? { name: said.name, times: [] }, Math.max(0, said.time));
      if (said.time !== -1 && isDone(said.name) && (found || chore(said.name))) noteIt(g);      // at once, as when it is said with the app closed
    }
  }
  draw(g);
}

app({
  start(g) {
    ready(g);
    at = Math.max(0, things.reduce((best, t, i) => (t.times[0] > (things[best]?.times[0] ?? 0) ? i : best), 0));
    draw(g);
  },
  /** "I just watered the plants", "when did I last feed the cat", with the app not open. */
  said(g, words, found) {
    ready(g);
    const chinese = /[\u4e00-\u9fff]/.test(words), said = understand(found.ask ? words.replace(/[没沒]有?$/, '吗') : words, ms(g)), name = said.time === -1 ? tidy(said.name.replace(UNCLEAR, ' ')) : said.name, mine = name && (known(name) ?? (said.asks && !NOT_PLAIN.test(name) ? meant({ ...said, name }).thing : undefined));
    if (!name || (said.asks && !found.ask) || (!mine && !chore(name)) || /^[我们們]*什[么麼][时時]候(?!.*[的了过過])/.test(words)) return false;      // 什么时候浇花 is about the next time
    if (found.ask) { if (said.asks) look({ ...said, name }); else { open = mine ?? { name, times: [] }; view = 'look'; } }      // after an undo it is the sentence that noted it, and only that thing counts
    else if (chinese && !/[了过過完]/.test(words)) return false;            // "吃药" alone does not say that it is done
    else if (said.time === -1) tell([w.not[0], ...w.vague]);
    else if (!mine && things.length >= 20) tell([w.not[0], w.full]);
    else { see(mine ?? { name, times: [] }, said.time); noteIt(g); }
    draw(g);
    return true;
  },
  tap(g) {
    if (busy) return undefined;
    since = ms(g);
    if (view === 'noted' || view === 'look') back();
    else if (view === 'message' && deaf) return speak(g);
    else if (view === 'message' || view === 'cut') { view = 'list'; at = 0; open = null; } else if (view === 'one') noteIt(g);
    else if (!things.length) return speak(g);
    else if (view === 'remove') { if (at < things.length) { open = things[at]; view = 'cut'; } else { view = 'list'; at = 0; } } else if (at < things.length) see(things[at]);
    else if (at === things.length) return speak(g);
    else { view = 'remove'; at = things.length; }
    return draw(g);
  },
  up(g) {
    if (busy) return;
    since = ms(g);
    if (view === 'noted') undo(g); else if (view === 'one') { const ago = (ms(g) - (when || ms(g))) / MIN; when = (when || ms(g)) - (ago < 30 ? 5 : ago < 120 ? 15 : 60) * MIN; } else if (view === 'cut') {
      open.times.shift();
      if (!open.times.length) things = things.filter((t) => t !== open);
      keep(g); back();
    } else if (view === 'list' || view === 'remove') at = Math.max(0, at - 1);
    draw(g);
  },
  down(g) {
    if (busy) return;
    since = ms(g);
    if (view === 'noted') undo(g); else if (view === 'one') back();
    else if (view === 'cut') { things = things.filter((t) => t !== open); keep(g); back(); } else if (view !== 'message' && things.length) at = Math.min(rows().length - 1, at + 1);
    draw(g);
  },
  tick(g) {
    if (busy) return;
    if (view === 'noted' && ms(g) - since > 60000) back();
    draw(g);
  },
});
