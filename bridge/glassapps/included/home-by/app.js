// Home By: one big time says when you can really go home. Meetings stand where the calendar has them; what there is
// to do is laid around them. Every change moves the time in front of you. All of it is counted here: no AI is asked.
// Kept: the leaving time, the tasks you said (and today's appointments you said), and for to-dos of a connected list only their number, minutes and state.
// Never a title from a calendar or a to-do list.
const WORDS = {
  en: {
    by: 'Home by', about: 'Home by about', noCal: 'Home by, no calendar', sample: 'Home by, a sample day', asOf: 'as of {t}', over: '{t} over', spare: '{t} to spare', past: '{t}|past {l}', before: '{t}|before {l}', right: 'right on time', done: 'Done for today', min: '{n} min', hours: '{h} h {m} min', whole: '{h} h',
    guess: 'guess', without: 'Without {name}: {t}', dropped: '{name} is off today. It fits', off: '{name} is off today', keysOwn: 'Tap: say your own day   Swipe: next', keysUndo: 'Tap: say your own day   Up: take it back', keysTake: 'Tap: change   Up: take it back', more: '{n} more', unnamed: '{n} with no day not counted', meeting: 'Meeting', task: 'Task', came: 'Came up',
    now: 'now', comma: ', ', keys: 'Tap: change   Swipe: next piece', keysMeet: 'Tap: see it   Swipe: next piece', keysAdd: 'Tap: talk   Swipe: next piece', keysTalk: 'Tap: not today   Swipe: next', keysBack: 'Tap: back', keysPick: 'Tap: do it   Swipe: move',
    add: 'Add: say a task and how long', empty: 'Tap, then say a task and how long', like: 'Like: "budget 45 minutes, email 20, leave at six"', noTodos: 'No to-do list connected: say your tasks.', hint: 'What is still to do? Like:\n"budget 45 minutes, email 20"', deaf: 'I did not hear anything. Tap to try again.',
    choices: ['Done', 'Start', '15 min longer', '15 min shorter', 'Not today', 'Back'], planned: 'planned {t}', running: 'running', not: 'Not ticked off.', home: 'Home by {t}, at {now}', wait: 'Looking at your day...',
    added: 'Added: {t}', leaves: 'You leave at {t}', see: 'Tap to see your home time', ask: 'When can you go home?',
    del: 'Delete', isDone: '{name}: done?', keysUp: 'Tap: done   Up: 15 min more', tomorrow: 'Not for today: kept for tomorrow', other: 'Home By only plans today and tomorrow', later: 'A leaving time is only for today', heard: 'Heard: “{t}”. Nothing added.',
    ask2: 'When do you want to leave? Say: leave at six', ticked: 'Done: {name}', appt: 'Appointment', passed: '{t} is already past today. Nothing added. When is it?', apptLater: 'A set time is only kept for today. Nothing added.', which: '“{a}” or “{b}”? Say the full name. Nothing ticked off.',
  },
  zh: {
    by: '可以下班', about: '大约下班', noCal: '下班时间（没有日历）', sample: '下班时间（示例）', asOf: '{t} 的数据', over: '超时{t}', spare: '富余{t}', past: '比{l}|晚{t}', before: '比{l}|早{t}', right: '刚刚好', done: '今天做完了', min: '{n}分钟', hours: '{h}小时{m}分钟', whole: '{h}小时',
    guess: '估计', without: '不做“{name}”，{t}下班', dropped: '今天不做{name}，来得及', off: '今天不做{name}', keysOwn: '轻点：说说你的一天   滑动：下一项', keysUndo: '轻点：说说你的一天   上滑：撤回', keysTake: '轻点：修改   上滑：撤回', more: '还有{n}项', unnamed: '{n}项没有日期，没算进去', meeting: '会议', task: '任务', came: '临时有事',
    now: '现在', comma: '，', keys: '轻点：修改   滑动：下一项', keysMeet: '轻点：查看   滑动：下一项', keysAdd: '轻点：说话   滑动：下一项', keysTalk: '轻点：今天不做   滑动：下一项', keysBack: '轻点：返回', keysPick: '轻点：确定   滑动：选择',
    add: '添加：说一件事和要多久', empty: '轻点，说一件事和要多久', like: '比如：“预算45分钟，邮件20分钟，六点下班”', noTodos: '没有连接待办清单：直接说出来。', hint: '还有什么要做？比如：\n“预算45分钟，邮件20分钟”', deaf: '什么也没听到。轻点再试一次。',
    choices: ['做完了', '现在开始', '多15分钟', '少15分钟', '今天不做', '返回'], planned: '安排在 {t}', running: '进行中', not: '没能勾掉。', home: '{t} 下班（{now} 算的）', wait: '正在看今天的安排……',
    added: '已加上：{t}', leaves: '记下了：打算{t}走', see: '轻点看几点能下班', ask: '几点能下班？',
    del: '删除', isDone: '{name}做完了吗？', keysUp: '轻点：做完了   上滑：再给15分钟', tomorrow: '不算今天：已留到明天', other: '几点下班只排今天和明天', later: '下班时间只记今天的', heard: '听到的是“{t}”，什么也没添加。',
    ask2: '打算几点走？说：六点下班', ticked: '做完了：{name}', appt: '约会', passed: '今天{t}已经过了，什么也没添加。是几点？', apptLater: '定好时间的事只记今天的，什么也没添加。', which: '是“{a}”还是“{b}”？请说全名。什么也没勾掉。',
  },
};
// the same words in traditional characters
const PLAIN = '时间历据会议务临进连还点计划动说项删选择轻标记过办单听钟预邮长现开没结对认开终设气试应该约数余话确来么几刚户电灯评审独谈报销吗给经请', FULL = '時間曆據會議務臨進連還點計劃動說項刪選擇輕標記過辦單聽鐘預郵長現開沒結對認開終設氣試應該約數餘話確來麼幾剛戶電燈評審獨談報銷嗎給經請';
const hant = (v) => (Array.isArray(v) ? v.map(hant) : v.replace(/./gu, (c) => FULL[PLAIN.indexOf(c)] ?? c));
WORDS['zh-Hant'] = Object.fromEntries(Object.entries(WORDS.zh).map(([k, v]) => [k, hant(v)]));

const MIN = 60000, LEAST_GAP = 15, LEFT_OVER = 5, GUESS = 30, STEP = 15, MOST = 8, STRIP = 5 * MIN;
const say = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);
const dayOf = (t) => { const d = new Date(t), two = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
const atMinute = (now, m) => { const d = new Date(now); if (m >= 24 * 60 && d.getHours() < 4) m -= 24 * 60; d.setHours(Math.floor(m / 60), m % 60, 0, 0); return d.getTime(); };

// ---- the day, counted. meetings: [{ title, start, end, allDay }], tasks: [{ id, name, min, guess }] in the order they are done.
/** Meetings that are still to come or going on, from now, with what overlaps counted once. */
function busyTimes(now, leave, meetings, until = new Date(now).setHours(24, 0, 0, 0)) {
  const list = meetings.filter((m) => !m.allDay && m.end > now && m.start < until && m.end > m.start).sort((a, b) => a.start - b.start), out = [];
  for (const m of list) {
    const last = out.at(-1), start = Math.max(now, m.start);
    if (last && start <= last.end) { last.end = Math.max(last.end, m.end); last.titles.push(m); } else out.push({ start, end: m.end, titles: [m] });
  }
  return out;
}
/** Where every piece stands, and when the last one ends. A task may be cut by a meeting; a gap under a quarter of an hour
 *  takes no part of a longer task. */
function plan(now, leave, meetings, tasks, until = new Date(now).setHours(24, 0, 0, 0)) {
  now = Math.floor(now / MIN) * MIN;
  const busy = busyTimes(now, leave, meetings, until), pieces = [];
  let t = now, finish = now;
  for (const task of tasks) {
    let left = task.min * MIN;
    while (left > 0) {
      const next = busy.find((b) => b.end > t);
      if (next && next.start <= t) { t = next.end; continue; }
      const gap = next ? next.start - t : Infinity;
      if (gap < left && gap < LEAST_GAP * MIN) { t = next.end; continue; }
      const take = Math.min(gap, left), last = pieces.at(-1);
      if (last && last.id === task.id && last.end === t) last.end = t + take; else pieces.push({ kind: 'task', id: task.id, name: task.name, start: t, end: t + take, guess: Boolean(task.guess) });
      t += take; left -= take; finish = t;
    }
  }
  // work that runs on into the evening goes around what the calendar has there
  const there = Math.max(finish, ...busy.map((b) => b.end));
  if (meetings.some((m) => !m.allDay && m.end > m.start && m.start >= until && m.start < there)) return plan(now, leave, meetings, tasks, there);
  for (const b of busy) { pieces.push({ kind: 'meeting', id: `m${b.titles[0].start}`, name: b.titles[0].title, titles: b.titles, start: b.start, end: b.end }); finish = Math.max(finish, b.end); }
  pieces.sort((a, b) => a.start - b.start);
  return { pieces, finish: Math.ceil(finish / MIN) * MIN, guess: tasks.some((x) => x.guess), empty: !pieces.length };
}

// ---- what was said, taken apart: one sentence can hold the whole day
const CAME = /\b(?:came up|comes up|urgent)\b|临时|臨時|突然|急事/i, GOES = /\b(?:(?:shift|my day|my work) (?:ends|finishes|is over) at|i (?:finish|clock off|clock out)(?: work)? at|\bgo (?:at|by)|be out (?:at|by)|leav(?:e|ing)|go(?:ing)? home|head(?:ing)? (?:home|out)|off at|be home|home by|(?:done|finished) (?:at|by)|(?:work(?:ing)?|here|stay(?:ing)?|office) (?:until|till)|^(?:until|till)|^(?:and )?i(?:'ll| will)? (?:finish|get off) (?:at|by))\b|加班到|干到|(?:下班|回家)(?![前后後之])|走人|离开|離開|(?:\d:\d\d|[点點](?:半|钟|鐘|[\d一二三四五六七八九十]+分?)?)\s*(?:之?前)?(?:就|我)?(?:要|得)?走(?![查廊访訪])/i;
const NOT_TASK = /^timer\b|\bwake me\b|\b(?:set (?:a |an )?(?:timer|alarm|reminder)|remind me|(?:minute|hour|second) timer|timer for)\b|计时|計時|定时|定時|提醒我|\bnever ?mind\b|\bdelete (?:it|that|everything|all|the last)\b|\bforget (?:it|that)\b|\bwhat time\b|\bwhen can i\b|算了|撤销|撤銷|几点能|幾點能|现在几点|現在幾點|改成|做完了|\btake (?:it|that) back\b|\bundo\b|\bnot today\b|\bi(?:'m| am) done\b|^(?:move|postpone|push|reschedule)\b|撤回|不做了|挪到|改到|推到|推迟|推遲|\b(?:is|are|it's|that's) (?:all )?done\b|^(?:i(?:'ve| have)? )?(?:just )?(?:done with|finished)\b|\bi(?:'m| am) leaving now\b|\btake the (?:afternoon|day|morning|evening) off\b|^(?:can|could|may|am|is|should|will|do|does) (?:i|we)\b|写完了|寫完了|搞定|弄好了|做好了|下班了|完成了$/i;
const UNDOES = /^\W*(?:no\b|nothing\b|cancel\b|stop\b|remove\b|delete\b)|删掉|刪掉|删除|刪除|取消|不要那|没事|沒事/i;
// Chinese is often said with no comma: a cut goes before the time of leaving, and after a length that has its name.
const ZN = '(?:\\d+(?:\\.\\d+)?|[零一二两兩三四五六七八九十百]+)';
const ZLONG = new RegExp(`(?:(?:${ZN}|半)\\s*[个個]?半?\\s*(?:小时|小時|钟头|鐘頭)半?(?:\\s*零?${ZN}\\s*(?:分钟|分鐘|分))?|(?:${ZN}|半)\\s*(?:分钟|分鐘))`, 'g');
const ZGO = `(?:(?:\\d{1,2}[:：]\\d\\d|${ZN}[点點](?:半|钟|鐘|${ZN}分?)?)\\s*(?:就|我)?(?:要|得)?(?:下班|回家|走(?![查廊访訪])))`;
function zhCut(said) {
  if (!/[\u3400-\u9fff]/.test(said)) return said;
  const HOURS = '一二三四五六七八九十';
  // 俩小时 is two hours; 差一刻六点 is a quarter to six; 六点以前要走 is when you go
  said = said.replace(/俩(?=个?小时|個?小時|钟头)/g, '两').replace(/差(一刻|[二三四五]?十五?|五|\d{1,2})分?钟?([一二三四五六七八九十]{1,2}|\d{1,2})([点點])/g, (all, m, h, dian) => {
    const hour = Number(h) || (h.startsWith('十') ? 10 + HOURS.indexOf(h[1] ?? '') + (h[1] ? 1 : 0) : HOURS.indexOf(h) + 1);
    const off = { 一刻: 15, 五: 5, 十: 10, 十五: 15, 二十: 20, 二十五: 25, 三十: 30, 四十: 40, 四十五: 45 }[m] ?? Number(m);
    return hour > 0 && off > 0 && off < 60 ? `${hour === 1 ? 12 : hour - 1}${dian}${60 - off}分` : all;
  }).replace(/(?:半夜|午夜|夜里|夜裡|晚上)(?:十二|12)(?=[点點])/g, '零').replace(/([点點](?:半|钟|鐘)?)[才就](?=走|下班|回家)/g, '$1').replace(/([点點](?:半|钟|鐘)?)(?:以前|之前)(?=(?:就|我)?(?:要|得)?(?:走|下班|回家))/g, '$1');
  // 花30分钟回邮件: 花 is spending, not a flower
  const s = said.replace(/(^|[,，。;；])(?:要)?花(?=[\d零一二两兩三四五六七八九十半])/g, '$1').replace(/([一三])刻[钟鐘]/g, (_, n) => (n === '三' ? '45分钟' : '15分钟')).replace(/左右/g, '')
    .replace(/(?:(?:帮我|幫我)(?:再)?(?:添加|加上?|记下?|記下?)(?:一下)?(?:一个|一個|个|個)?|(?:添加|加)(?:一个|一個|个|個))(?:任务|任務|待办|待辦)?[:：]?/g, '')
    .replace(new RegExp(`(?:我)?(?:今天|今晚)?(?:下午|晚上|傍晚)?(?:我)?${ZGO}`, 'g'), '，$&').replace(/还有|還有|另外/g, '，');
  let last = 0, out = '';
  for (const m of s.matchAll(ZLONG)) {
    const end = m.index + m[0].length, before = s.slice(last, m.index).split(/[,，、;；。!?！？]/).at(-1);
    if (!tidyName(before) || /^(?:再)?[过過]$/.test(before.trim()) || /^的/.test(s.slice(end))) continue;
    out += `${s.slice(last, end)}，`; last = end;
  }
  return out + s.slice(last);
}
// English as speech-to-text writes it: fillers and "I have to" go, and a cut goes after each length and before the time of leaving.
const NUM = '(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|ninety)';
const FIVES = '(?:\\d*[05]|ten|fifteen|twenty(?:[ -]five)?|thirty(?:[ -]five)?|forty(?:[ -]five)?|fifty(?:[ -]five)?|sixty|ninety)';
const LONG = '(?:minutes?|mins?|hours?(?: and a half)?|half an hour|half hour)';
/** Whether these words, without their lengths, still name something. */
const named = (s) => Boolean(tidyName(s.replace(new RegExp(`\\b(?:${NUM}(?:[ -]${NUM})?\\s*${LONG}?|an? hour|${LONG}|and|then|also|half|an?)\\b`, 'gi'), ' ')));
const UNITS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const HALVES = new RegExp(`\\b(\\d{1,2}|${UNITS.join('|')}) and a half hours?\\b|\\b(\\d{1,2}|${UNITS.join('|')}) hours? and a half\\b`, 'gi');
function enCut(said) {
  return said.replace(HALVES, (_, a, b) => { const n = a ?? b; return `${(Number(n) || UNITS.indexOf(n.toLowerCase()) + 1) * 60 + 30} minutes`; }).replace(/\b([ap])\.\s?m\b\.?/gi, '$1m')
    .replace(/[,.]?\s*\b(?:um+|uh+|erm?)\b[,.]?/gi, '')
    .replace(/,?\s*\b(?:that|it|which)(?: will|'ll)? (?=takes?\b)/gi, ' ')
    .replace(/\b(?:(?:i|we)(?:'ve| have)? (?:need|have|want|got|should)(?: to)?|(?:i )?gotta|got to|i'd like to|i should|i'll|i will)\s+/gi, '')
    .replace(/\banother (half )?(an )?hour\b/gi, (_, half) => (half ? 'half an hour' : 'an hour'))
    .replace(new RegExp(`(?<=^(.*?))\\b${LONG}\\b(?![,.;]|\\s*(?:(?:and )?(?:a half|${NUM}(?:[ -]${NUM})? ?(?:minutes?|mins?)\\b)|and \\d+\\s*$|(?:for|on|of|to)\\b))`, 'gi'), (long, before) => (named(before.split(/[,.;]|\bthen\b|\band\b/i).at(-1)) ? `${long}, ` : long))
    .replace(new RegExp(`(?<!hours?)\\s+and\\s+(?=(?:${NUM}(?:[ -]${NUM})?|an?|half an) (?:hours?|minutes?|mins?|half)\\b)`, 'gi'), ', ')
    .replace(new RegExp(`(\\b${FIVES})\\s+(?!(?:five|minutes?|mins?|hours?|and|am|pm)\\b)(?=[a-z]+(?: (?!minutes?\\b)[a-z]+){0,2} ${FIVES}\\s*(?:$|[,.]))`, 'gi'), '$1, ')
    .replace(/(?<!\b(?:i|i'm|we|we're|and))\s+(?=(?:and )?(?:(?:i|i'm|we|we're) )?(?:(?:leav(?:e|ing)|go(?:ing)? home|head(?:ing)? home|be home) (?:at|by|around)|(?:work(?:ing)?|here|stay(?:ing)?) (?:until|till)|done (?:at|by))\b)/gi, ', ')
    .replace(/(?<!\b(?:work|working|here|stay|staying|office))\s+(?=(?:until|till) [\w: ']{1,16}(?:$|[,.]))/gi, ', ');
}
function pieces(said) {
  said = said.replace(/\b(i(?:'ll| will)? (?:finish|get off) (?:at|by))\b/gi, ', $1').replace(/\band\s*,/gi, ',');
  return zhCut(enCut(said)).split(/[,，、;；。!?！？]+|\.(?!\d)|\b(?:and )?then\b|然后|然後|接着|接著/i).map((s) => s.trim()).filter(Boolean);
}
const tidyName = (s) => {
  let t = s.replace(/\s+/g, ' ').trim(), before;
  do {
    before = t;
    t = t.replace(/^(?:and|also|so|then|um+|uh+|i (?:need|have|want)(?: to)?|(?:i )?need|for|to|the|an?)\s+/i, '').replace(/\s+(?:for|takes?|needs?|about|around|maybe|and)$/i, '').replace(/^(?:还有|還有|还要|還要|(?:我)?需要|我要|我得|要|先|再|和|有个|有個|的)/, '').replace(/^(?:今天|今晚)(?:要做|得做|要|得)?/, '').replace(/^(?:最后|最後|我|就|下班|回家)$/, '').replace(/(?:(?<![纪紀重主摘需必])要|(?<![浇澆种種买買送插赏賞])花|(?<![费費作应應信])用|大概|大约|大約|需要|的)$/, '').trim();
  } while (t !== before);
  if ([...t].length > 40) t = `${[...t].slice(0, 37).join('').trim()}...`;
  return t ? t[0].toUpperCase() + t.slice(1) : '';
};
// Home By plans today, and keeps for tomorrow. "slides for Friday" or 周五的报告 is work of today that is about another day.
const WEEKDAY = '(?:mon|tues|wednes|thurs|fri|satur|sun)day', NOT_ABOUT = '(?<!\\b(?:for|by|before|until|till|of|the) )';
const OTHER_DAY = new RegExp(`${NOT_ABOUT}\\b(?:(?:the )?day after tomorrow|next (?:week|month|year|weekend)|(?:this )?weekend|(?:on|next|this|this coming) ${WEEKDAY}|${WEEKDAY}(?=$| (?:for )?(?:\\d+|an?|half)\\b))\\b(?!'s)|(?:(?<![然之以最])大?[后後]天|下(?:个|個)?(?:星期|礼拜|禮拜|周|週|月)[一二三四五六日天末]?|(?<![一每两兩几幾])(?:周|週|星期|礼拜|禮拜)[一二三四五六日天]|昨天|明年)(?!的|之?前)`, 'i');
const TOMORROW = new RegExp(`${NOT_ABOUT}\\btomorrow\\b(?!'s)|(?:明天|明儿|明兒|明早|明晚)(?!的|之?前)`, 'i'), TODAY = /\b(?:today|tonight)\b|今天|今晚/i;
const UNSURE = /^(?:what|how|why|where|who|which)\b|^(?:is|are|am|does|did|do|can|could|would|should|will) (?:i|you|it|we|they|this|that|there)\b|什么|什麼|怎么|怎麼|(?:吗|嗎|呢)$/i;
/** { when: 'today' | 'tomorrow' | 'other' | null, rest: the words without the day, first: the day was said first } */
function whenOf(s) {
  const m = OTHER_DAY.exec(s) ?? TOMORROW.exec(s);
  if (!m) return { when: TODAY.test(s) ? 'today' : null, rest: s, first: TODAY.test(s) };
  let when = TOMORROW.test(m[0]) && !OTHER_DAY.test(m[0]) ? 'tomorrow' : 'other';
  // the name of today's or tomorrow's weekday means that day
  const en = /(sun|mon|tues|wednes|thurs|fri|satur)day/i.exec(m[0]), zh = /(?:周|週|星期|礼拜|禮拜)([日一二三四五六天])/.exec(m[0]);
  const named = en ? ['sun', 'mon', 'tues', 'wednes', 'thurs', 'fri', 'satur'].indexOf(en[1].toLowerCase()) : zh ? '日一二三四五六'.indexOf(zh[1].replace('天', '日')) : -1;
  if (named >= 0 && !/next|下/i.test(m[0])) { const ahead = (named - new Date(now).getDay() + 7) % 7; if (ahead < 2) when = ahead ? 'tomorrow' : 'today'; }
  return { when, rest: `${s.slice(0, m.index)} ${s.slice(m.index + m[0].length)}`.replace(/\s+/g, ' ').trim(), first: m.index < 3 };
}
/** [{ leave: minute of the day } | { name, min, guess, came, day? } | { other: true } | { later: true }] */
function takeApart(g, said) {
  // a question as a whole: cut into pieces it would read as things to do
  const asked = /^\s*(?:can|could|may|am|is|should|will) (?:i|we)\b[^,.]*$/i.test(said), out = [], clauses = asked ? [] : pieces(said);
  let sticky = 'today';
  for (const [i, whole] of clauses.entries()) {
    const d = whenOf(whole), s = d.rest, when = d.when ?? sticky;
    if (d.when && d.first) sticky = d.when;
    if (d.when && /^(?:i|we|and|also|我|还有|還有|再?(?:做|弄|写|寫|说|說)|do (?:it|that))?$/i.test(s)) {
      // a day said on its own: for what follows, or at the end for what was just said
      sticky = d.when;
      if (d.when === 'other') out.push({ other: true });
      else if (d.when === 'tomorrow' && i === clauses.length - 1 && out.at(-1)?.name !== undefined) out.at(-1).day = 'tomorrow';
      continue;
    }
    if (when === 'other') { out.push({ other: true }); continue; }
    const p = g.parts(s), number = p.minutes ?? (!p.times.length && p.units.every((u) => !u || u === 'minutes' || u === 'min') ? p.numbers[0] : undefined);
    if (NOT_TASK.test(s) || (!GOES.test(s) && finishedName(s) !== null)) continue;                   // "can I leave by five" is a question, not a new leaving time
    // 再过半小时下班, 一小时后下班: so long from now
    if (/(?:(?:再)?[过過].{1,8}|(?:钟|鐘|时|時|头|頭)(?:之|以)?[后後])(?:就)?(?:要|得)?(?:下班|回家|走)/.test(s) && !p.times.length && p.minutes > 0) {
      const d = new Date(now + p.minutes * MIN);
      out.push({ leave: d.getHours() * 60 + d.getMinutes() + (dayOf(d) === dayOf(now) ? 0 : 24 * 60) }); continue;
    }
    if (GOES.test(s)) {
      let m = null;
      if (p.times.length) m = p.times[0].getHours() * 60 + p.times[0].getMinutes(); else if (p.minutes === null && p.numbers.length && p.numbers[0] <= 23) m = (p.numbers[0] < 10 ? p.numbers[0] + 12 : p.numbers[0]) * 60;
      // "leave at six" or 六点下班, said after six in the morning, is the evening, not tomorrow morning
      if (m !== null && m < 10 * 60 && !/\d\s*a\.?m\b|\bmorning\b|早上|早晨|上午|凌晨/i.test(s)) m += 12 * 60;
      if (m !== null && /midnight|午夜|半夜|零点|零點|(?:晚上|夜里|夜裡)(?:十二|12)[点點]|\b(?:twelve|12)(?::00)?(?: o'clock)? (?:tonight|at night)/i.test(whole)) m = 24 * 60; else if (m !== null && m < 4 * 60) m += 24 * 60;
      if (m !== null) { out.push(when === 'tomorrow' ? { later: true } : { leave: m, ...(TODAY.test(whole) ? { today: true } : {}) }); continue; }
    }
    // a clock time that is no leaving time: an appointment, which stands where it was said to be
    if (p.times.length && !GOES.test(s) && !UNDOES.test(s) && !UNSURE.test(s) && !CAME.test(s)) {
      let at = p.times[0].getTime();
      if (p.times[0].getHours() < 7 && !/\d\s*a\.?m\b|\bmorning\b|\d:\d\d\s*a|早上|早晨|上午|凌晨/i.test(s)) at += 12 * 60 * MIN;   // "at five" is in the afternoon
      const long = p.minutes ?? (p.times[1] ? (p.times[1] - p.times[0]) / MIN : null), name = tidyName(p.words.replace(/^i\s+/i, '').replace(/\s+(?:at|from)$/i, ''));
      out.push({ name, at, min: long > 0 ? Math.min(600, Math.round(long)) : GUESS, guess: !(long > 0), ...(when === 'tomorrow' ? { later: 'appt' } : {}) });
      continue;
    }
    // a question, a second thought or a correction is not a thing to do
    if (!(number > 0) && UNDOES.test(s)) continue;
    const came = CAME.test(s), name = came ? '' : tidyName(p.words);
    if (!came && !name) {
      // "something came up, 30 minutes": a length on its own belongs to what was just said without one
      const last = out.at(-1);
      if (number > 0 && last?.guess) Object.assign(last, { min: Math.min(600, Math.round(number)), guess: false });
      continue;
    }
    // with no length, a question or a long ramble is no task
    if (!came && !(number > 0) && (UNSURE.test(s) || s.split(/\s+/).length > 8 || (s.match(/\p{Script=Han}/gu)?.length ?? 0) > 16)) continue;
    const min = number > 0 ? Math.min(600, Math.round(number)) : GUESS;
    out.push({ name, min, guess: !(number > 0), came, ...(when === 'tomorrow' ? { day: 'tomorrow' } : {}) });
  }
  return out;
}

// ---- "I finished the report": the words that say a task is over, and the one task they name
const FINISHED = [/^(?:(?:i|we)(?:'ve| have|'m| am)? )?(?:just )?(?:finished|completed|done with)\s+(.+)$/i, /^(.+?)\s+(?:is|are) (?:all )?(?:done|finished)$/i,
  /^(?:我)?(?:刚|剛)?(?:写完|寫完|做完|弄好|做好|搞定|完成)(?:了(.+?)了?|(.+?)了)$/, /^(?:我)?(?:把)?(.+?)(?:写完|寫完|做完|弄完|弄好|做好|搞定|完成)了$/];
function finishedName(said) {
  for (const s of pieces(said)) for (const form of FINISHED) { const m = form.exec(s); const name = m && (m[1] ?? m[2]);
    if (name && !/^(?:下班|今天)$/.test(name)) return name; }
  return null;
}
const bare = (s) => s.toLowerCase().replace(/\b(?:the|my|a|an)\b/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** The tasks that fit by name: the same name alone, or every one whose words hold what was said, or the other way round. */
function fitting(tasks, said) {
  const x = bare(said), has = (a, b) => (/\p{Script=Han}/u.test(b) ? a.includes(b) : ` ${a} `.includes(` ${b} `));
  if (!x) return [];
  const same = tasks.filter((t) => bare(t.name) === x);
  return same.length ? same : tasks.filter((t) => bare(t.name) && (has(bare(t.name), x) || has(x, bare(t.name))));
}

// ---- what is kept
let w, now = 0, own = [], todo = {}, leaveAt = null, run = null, events = [], list = [], read = 0, stale = false, calendar = false, todos = false, loaded = false, busy = false, asked = 0, leaveDay = '';
let broke = false;
let rolling = false;
let back = null;                                                              // "Not today" can be taken back until the next touch
let doneDay = '', chosen = null, open = null, at = 0, note = '', looking = null, drawn = '', shownFinish = 0, again = 0;
function load(g) {
  const k = g.load('day', {});
  own = Array.isArray(k.own) ? k.own : []; todo = k.todo && typeof k.todo === 'object' ? k.todo : {}; leaveDay = k.leaveDay ?? ''; leaveAt = Number.isFinite(k.leave) && (!leaveDay || leaveDay === dayOf(g.now().getTime())) ? k.leave : null; run = k.run ?? null; doneDay = k.done ?? ''; askedOn = Array.isArray(k.askedOn) ? k.askedOn.slice(0, 2) : [];
  const today = dayOf(g.now().getTime());
  own = own.filter((t) => !(t.came || t.at) || t.day >= today);
}
const keep = (g) => g.save('day', { own: own.slice(0, 40), todo, leave: leaveAt, ...(leaveDay ? { leaveDay } : {}), run, done: doneDay, askedOn });
let count = 0;
const newId = () => `s${now.toString(36)}${(count += 1)}`;
function add(g, items) {
  const today = dayOf(now);
  for (const x of items) {
    if (x.leave !== undefined) { leaveAt = x.leave; leaveDay = x.today ? today : ''; }
    else if (x.at !== undefined) own.push({ id: newId(), name: x.name || w.appt, at: x.at, min: x.min, guess: x.guess, day: today });
    else own.push({ id: newId(), name: x.name || w.came, min: x.min, guess: x.guess, came: x.came, day: x.day === 'tomorrow' ? dayOf(atMinute(now, 0) + 36 * 60 * MIN) : today });
  }
  keep(g);
}
/** The tasks of today, in the order they are done: what runs, what came up, what was said, what is due. */
function tasksNow() {
  const today = dayOf(now);
  const mine = own.filter((t) => !t.at && t.moved !== today && (!t.came || t.day === today) && !(t.day > today) && !(t.day < dayOf(atMinute(now, 0) - 12 * 60 * MIN)));   // not ticked: one day over, no more
  const due = list.filter((t) => !t.done && t.due && String(t.due).slice(0, 10) <= today).map((t) => ({ id: `t${t.id}`, name: t.text, ref: t.id, min: todo[t.id]?.min ?? GUESS, guess: todo[t.id]?.min === undefined }))
    .filter((t) => todo[t.ref]?.done !== today && todo[t.ref]?.skip !== today);
  const all = [...mine.filter((t) => t.came), ...mine.filter((t) => !t.came), ...due];
  if (run && run.since > now) run = { ...run, since: now };
  const running = run && dayOf(run.since) === today && all.find((t) => t.id === run.id);
  if (!running) return all;
  return [{ ...running, min: Math.max(LEFT_OVER, running.min - Math.floor((now - run.since) / MIN)), running: true, up: running.min <= Math.floor((now - run.since) / MIN) }, ...all.filter((t) => t !== running)];
}
const undated = () => list.filter((t) => !t.done && !t.due).length;
let left = null;
/** Nothing connected and nothing said: a day that shows what this does. Four meetings, four things to do, and
 *  25 minutes too much: without the slides it would fit. */
function sampleDay() {
  const h = (m) => Math.ceil(now / (15 * MIN)) * 15 * MIN + m * MIN, zh = w === WORDS.zh || w === WORDS['zh-Hant'];
  const named = (en, cn) => (!zh ? en : w === WORDS['zh-Hant'] ? hant(cn) : cn);
  const meetings = [['Team meeting', '例会', 30, 60], ['Client call', '客户电话', 105, 135], ['Design review', '设计评审', 165, 195], ['One to one', '单独面谈', 225, 240]]
    .map(([en, cn, from, to]) => ({ title: named(en, cn), start: h(from), end: h(to), allDay: false }));
  const tasks = [['Budget', '预算', 60], ['Email', '邮件', 20], ['Slides', '幻灯片', 45, true], ['Report', '报告', 90]].map(([en, cn, min, guess], i) => ({ id: `x${i + 1}`, name: named(en, cn), min, guess: Boolean(guess) }));
  return { meetings, tasks: tasks.filter((t) => t.id !== left?.id), leave: plan(now, h(360), meetings, tasks).finish - 25 * MIN };
}
/** All that the picture is made of. */
function day() {
  const sample = loaded && !calendar && !todos && !broke && !own.length && leaveAt === null && doneDay !== dayOf(now);
  if (sample) { const s = sampleDay(); return { ...plan(now, s.leave, s.meetings, s.tasks), leave: s.leave, meetings: s.meetings, tasks: s.tasks, sample }; }
  if (leaveDay && leaveDay !== dayOf(now)) { leaveAt = null; leaveDay = ''; }
  const tasks = tasksNow(), leave = leaveAt === null ? null : atMinute(now, leaveAt);
  const meetings = [...events, ...own.filter((t) => t.at && t.day === dayOf(now)).map((t) => ({ title: t.name, start: t.at, end: t.at + t.min * MIN, allDay: false, own: t.id, guess: t.guess }))];
  return { ...plan(now, leave, meetings, tasks), leave, meetings, tasks, sample };
}
const without = (d, id) => plan(now, d.leave, d.meetings, d.tasks.filter((t) => t.id !== id)).finish;
/** When the day is too full: the smallest task whose leaving out makes it fit. */
function firstChoice(d) {
  if (!d.tasks.length) return d.pieces[0]?.id ?? null;                       // only meetings: the first of them
  if (d.leave === null || d.finish <= d.leave) return d.tasks[0].id;
  return [...d.tasks].sort((a, b) => a.min - b.min).find((t) => without(d, t.id) <= d.leave)?.id ?? d.tasks[0]?.id ?? null;
}

// ---- the numbers every screen of CanUEven is drawn with
const D = (() => {
  const T = (text, x, y, size = 24, more = {}) => ({ text: String(text), at: [x, y], size, ...(size > 24 ? { bold: true } : {}), ...more }), quiet = (text, x, y, size, more) => T(text, x, y, size, { light: 4, ...more });
  /** About how wide bold words are: an app cannot measure them. */
  const thin = 1.05;                                                          // words that are not bold are a little narrower
  const wide = (t, size) => [...String(t)].reduce((n, c) => n + (c > '\u2e7f' ? 1 : /[mwMW%&@…]/.test(c) ? 0.95 : /[ ijlI]/.test(c) ? 0.27 : /[.,;:'!()|trf1-]/.test(c) ? 0.41 : /[A-Z]/.test(c) ? 0.74 : c > '\u024f' ? 0.75 : 0.62), 0) * size;
  const parts = (t) => String(t).match(/[\u2e80-\uffef]|\s+|[^\s\u2e80-\uffef]+/g) ?? [];
  const rows = (t, size, room) => { let n = 1, at = 0; for (const p of parts(t)) { const w = wide(p, size); if (at && p.trim() && at + w > room) { n += 1; at = 0; } if (at || p.trim()) at += w; } return n; };
  /** The largest of the sizes [size, lines] the words fit in. */
  const fit = (t, room, sizes) => { const [size, lines] = sizes.find(([s, n]) => rows(t, s, room) <= n && parts(t).every((p) => wide(p, s) <= room)) ?? sizes.at(-1); return { size, lines, rows: Math.min(lines, rows(t, size, room)) }; };
  const ring = (share, [x, y, r] = [108, 138, 88], lit = true) => [{ circle: [x, y, r], line: 1, width: 8 }, ...(share >= 1 ? [{ circle: [x, y, r], line: lit ? 15 : 4, width: 8 }] : share > 0 ? [{ arc: [x, y, r, 0, Math.round(share * 3600) / 10], line: lit ? 15 : 4, width: 8 }] : [])];
  const bar = (share, y, { x = 16, room = 544, lit = true } = {}) => [{ path: [x + 4, y, x + room - 4, y], line: 1, width: 8 }, ...(share > 0 ? [{ path: [x + 4, y, x + 4 + Math.max(1, 2 * Math.round((room - 8) * Math.min(1, share) / 2)), y], line: lit ? 15 : 4, width: 8 }] : [])];
  const top = (title, clock = '') => [quiet(title, 16, 18, 20, { room: clock ? 430 : 544 }), ...(clock ? [quiet(clock, 560, 18, 20, { align: 'right' })] : [])];
  /** Words below each other from x on, as a block around the row middle: a title, then quieter lines ({ text, lit, most }). What does not fit any more is left out from the end. */
  const beside = (title, lines = [], x = 232, middle = 138) => {
    const room = 560 - x, all = lines.filter((l) => l && (l.text ?? l)).map((l) => (l.text ? l : { text: l })).map((l) => { const f = fit(l.text, room * thin, [[24, 1], [20, l.most ?? 2]]); return { ...l, ...f, high: 32 + (f.rows - 1) * f.size * 1.22 }; });
    const name = fit(title, room, all.length > 2 ? [[36, 1], [24, 2], [20, 3]] : [[36, 2], [24, 3], [20, 4]]), high = name.rows * (name.size > 24 ? 44 : name.size * 1.22) + (name.size > 24 ? 0 : 8);
    while (high + all.reduce((n, l) => n + l.high, 0) > 208) all.pop();
    let y = middle - (high + all.reduce((n, l) => n + l.high, 0)) / 2;
    const out = [T(title, x, y + high / 2, name.size, { bold: true, room, lines: name.lines })]; y += high + 18;
    for (const l of all) { out.push((l.lit ? T : quiet)(l.text, x, y + (l.rows - 1) * l.size * 0.61, l.size, { room, lines: l.lines })); y += l.high; }
    return out;
  };
  const middle = (number, unit) => [T(number, 108, unit ? 128 : 140, [60, 36, 24].find((s) => wide(number, s) <= 150) ?? 24, { bold: true, align: 'center', room: 150 }), ...(unit ? [quiet(unit, 108, 172, 20, { align: 'center', room: 130 })] : [])];
  /** An icon in a thin ring, what it is about beside it, and quieter lines from there on: a question, or what is wrong. */
  const sign = (icon, title, text = '', lit = false) => {
    const name = fit(title, 442, [[36, 2], [24, 3]]), about = fit(text, 432 * thin, [[24, 3], [20, 5]]), y = name.rows > 1 ? name.rows * name.size * 0.61 + 74 : 88, from = y + (name.rows * name.size * 1.22) / 2 + 30;
    return [{ circle: [60, 88, 40], line: lit ? 15 : 1, width: 3 }, { icon, at: [60, 88], size: 44, width: 3 }, T(title, 128, y, name.size, { bold: true, room: 440, lines: name.lines }), ...(text ? [quiet(text, 128, from + (about.rows - 1) * about.size * 0.61, about.size, { room: 432, lines: about.lines })] : [])];
  };
  /** Lines to choose from, up to eight: the chosen one is bright, with a full dot. */
  const choice = (list, at, y = 62) => {
    const high = Math.min(40, (232 - y) / Math.max(1, list.length - 1)), size = high < 32 ? 20 : 24;
    return list.flatMap((t, i) => { const on = i === at; return [{ circle: [28, y + i * high, 8], line: on ? 15 : 4, width: 3, ...(on ? { fill: 15 } : {}) }, (on ? T : quiet)(t, 64, y + i * high, size, { bold: on, room: 496 })]; });
  };
  return { T, quiet, wide, rows, fit, ring, bar, top, beside, middle, sign, choice };
})();
// ----
let clock = String;
const span = (ms) => { const m = Math.round(ms / MIN); return m < 60 ? say(w.min, { n: m }) : say(m % 60 ? w.hours : w.whole, { h: Math.floor(m / 60), m: m % 60 }); };
const short = (s, n) => { let out = '', wide = 0; for (const c of s) { wide += c > '\u2e7f' ? 2 : 1; if (wide > n) return `${out.slice(0, -2).trim()}...`; out += c; } return out; };
const put = (g, { words, bottom }, shapes) => {
  const key = JSON.stringify([shapes, bottom]);
  if (key === drawn) return undefined;
  drawn = key;
  const top = w.by, body = words.split('\n');
  return g.draw ? g.draw({ shapes, bottom, words }) : g.show({ top, body, bottom });
};
const Y = 178, X = 16, W = 544;
/** What can be chosen on the strip, from left to right: each meeting and task once, then "+". */
const stops = (d) => [...new Set(d.pieces.map((p) => p.id)), '+'];
/** The day as a strip, from now to the later of leaving and finishing, with room for the evening behind the leaving mark. */
function strip(d, pick, slide, at) {
  const from = Math.floor(at / STRIP) * STRIP, hour = 60 * MIN, none = d.leave === null;   // no leaving time said: no mark and no evening behind it
  const end = Math.max(from + 2 * hour, d.finish, from + ((none ? d.finish : d.leave) - from) * 1.18);
  const x = (t) => Math.round(X + (Math.max(from, Math.min(end, t)) - from) / (end - from) * W);
  const ids = stops(d).slice(0, -1), first = Math.max(0, (pick === '+' ? ids.length : ids.indexOf(pick) + 1) - MOST), shown = ids.slice(first, first + MOST), out = [];
  const gx = none ? null : x(d.leave), base = x(none ? d.finish : d.leave);
  if (base > X) out.push({ path: [X, Y, base, Y], line: 1, width: 3 });
  if (!none && d.leave > from) out.push({ path: [x(d.leave), Y + 21, X + W, Y + 21], line: 4, width: 2 });
  for (const p of d.pieces) {
    if (!shown.includes(p.id)) continue;
    // a piece that goes on past the leaving time is cut there, and what is past it stands lower
    for (const [s, e] of !none && p.start < d.leave && x(p.end) - x(d.leave) >= 12 ? [[p.start, d.leave], [d.leave, p.end]] : [[p.start, p.end]]) {
      const on = p.id === pick, a = x(s) + 1, b = Math.max(a + 4, x(e) - 1), late = !none && s >= d.leave, top = Y - 12 + (late ? 8 : 0) - (slide === p.id ? 14 : 0);
      if (on) out.push({ box: [a, top - 4, b - a, 32], fill: 15 });             // the chosen one alone is bright, and taller
      else if (p.kind === 'meeting') out.push({ box: [a, top, b - a, 24], fill: 4 });
      else if (p.guess) out.push({ box: [a, top, b - a, 24], fill: 0 }, { path: [a + 1, top + 1, b - 1, top + 1, b - 1, top + 23, a + 1, top + 23, a + 1, top + 1], line: 4, width: 2, dash: [6, 5] });
      else out.push({ box: [a + 1, top + 1, Math.max(2, b - a - 2), 22], fill: 0, line: 4, width: 2 });
    }
  }
  const house = () => out.push({ path: [505, Y - 1, 532, Y - 26, 559, Y - 1], line: 4, width: 3 }, { path: [512, Y - 5, 512, Y + 20, 552, Y + 20, 552, Y - 5], line: 4, width: 3 }, { box: [525, Y, 13, 13], fill: 15 });
  if (none) { if (pick !== '+') house(); }
  else {
  out.push({ path: [gx, Y - 20, gx, Y + 22], line: 15, width: 2, dash: [3, 5] });
  // the evening: the sun on its horizon, and when the day fits, stars and a house with a light on
  if (d.finish > d.leave) out.push({ arc: [gx, Y - 22, 9, 270, 450], fill: 15 });
  else {
    out.push({ arc: [gx + 18, Y + 20, 10, 270, 450], fill: 4 });
    for (const [sx, dy] of [[gx + 16, -26], [gx + 30, -6], [556, -24]]) if (sx > gx + 8 && !(pick === '+' && sx > 520)) out.push({ circle: [sx, Y + dy, 2], fill: 4 });
    if (pick !== '+' && gx < 494) house();
  }
  }
  // where you are: the strip begins now
  out.push({ area: [X, Y + 25, X + 14, Y + 25, X + 7, Y + 15], fill: 15 }, D.T(w.now, X, 214, 20));
  const step = Math.max(1, Math.ceil((end - from) / hour / 6));
  const twelve = /[ap]\.?m|午/i.test(clock(now));                              // the hours are counted the way the clock is
  for (let t = new Date(from).setMinutes(0, 0, 0) + hour; t <= end; t += step * hour) { const tx = x(t); if (tx < 92 || (!none && Math.abs(tx - gx) < 48)) continue; const h = new Date(t).getHours(); out.push(D.quiet(String(twelve ? h % 12 || 12 : h), tx, 214, 20, { align: tx > 546 ? 'right' : 'center' })); }
  if (!none && d.leave > from && gx >= 92) out.push(D.T(clock(d.leave).replace(/^\D*|\s*\D*$/g, ''), Math.min(gx, 560), 214, 20, { align: gx > 536 ? 'right' : 'center' }));
  // a chosen task in two parts: one thin line under the strip says that they belong together
  const own2 = d.pieces.filter((p) => p.kind === 'task' && p.id === pick);
  if (own2.length > 1) { const low = !none && own2.some((p) => p.end > d.leave) ? 25 : 20; out.push({ path: [x(own2[0].start) + 2, Y + low, x(own2.at(-1).end) - 2, Y + low], line: 15, width: 2 }); }
  const rest = ids.length - MOST;
  // beside what the time means, so that neither runs into the leaving mark
  if (rest > 0) out.push(D.quiet(say(w.more, { n: rest }), pick === '+' ? 524 : 560, 146, 20, { align: 'right' }));
  if (pick === '+') out.push({ icon: 'plus', at: [546, 146], size: 28, width: 3, light: 15 });
  return out;
}
/** The line under the strip: [what matters, what is dim behind it]. */
function lower(d, pick) {
  if (pick === '+') return [w.add];
  const p = d.pieces.find((x) => x.id === pick);
  if (!p) return [d.sample && left ? say(d.finish <= d.leave ? w.dropped : w.off, { name: left.name }) : undated() ? say(w.unnamed, { n: undated() }) : ''];
  if (p.kind === 'meeting') return [[short(p.name || w.meeting, 26), ...(p.titles.length > 1 ? [say(w.more, { n: p.titles.length - 1 })] : []), `${clock(p.titles[0].start)} - ${clock(p.end)}`].join(w.comma)];
  const t = d.tasks.find((x) => x.id === pick);
  const other = without(d, pick), rest = [span(t.min * MIN), ...(t.guess ? [w.guess] : []), ...(t.running ? [w.running] : [])].join(w.comma);
  let most = 24, line;
  do { const name = short(t.name || w.task, most); line = other !== d.finish ? say(w.without, { name, t: clock(other) }) : name; }
  while (D.wide(line, 20) + 14 + D.wide(rest, 20) > 560 && (most -= 2) >= 8);    // the name gives way, never the time
  return [line, rest];
}
/** A meeting that was tapped: every title of what overlaps, its times and its length, on the one line. */
function meetingLine(p) {
  const titles = p.titles.slice(0, 4).map((m) => m.title || w.meeting), begin = p.titles[0].start;
  const rest = [...(p.titles.length > 4 ? [say(w.more, { n: p.titles.length - 4 })] : []), `${clock(begin)} - ${clock(p.end)}`, span(p.end - begin)];
  let most = 60, line;
  do line = [...titles.map((t) => short(t, most)), ...rest].join(w.comma); while (D.wide(line, 20) > 560 && (most -= 2) >= 8);
  return line;
}
/** What the big time is: a sample, without a calendar, about, and from when if it is old. */
function titleOf(d) {
  const title = d.sample ? w.sample : !calendar ? w.noCal : d.guess ? w.about : w.by;
  return stale ? `${title}, ${say(w.asOf, { t: clock(read) })}` : title;
}
const WIDE = [0.674, 0.431, 0.63, 0.646, 0.676, 0.639, 0.649, 0.582, 0.651, 0.649];       // 0 to 9, in ems
/** The big time, and what it means: the digits large, AM or PM small beside them, the rest at the right. */
function head(d, shown) {
  const late = Math.round((shown - d.leave) / MIN), said = clock(shown);
  const [, before, digits, after] = /^(\D*?)\s*(\d{1,2}[:.]\d\d)\s*(\D*)$/.exec(said) ?? [null, '', said, ''];
  const out = [D.quiet(titleOf(d), X, 18, 20, { room: 440 }), D.quiet(clock(now), 560, 18, 20, { align: 'right' })];
  let x = X;
  if (before) { out.push(D.T(before, x, 112, 36)); x += Math.round(D.wide(before, 36)) + 10; }
  out.push(D.T(digits, x, 86, 112, { bold: true }));
  x += Math.round([...digits].reduce((n, c) => n + (w === WORDS.en ? WIDE[c] ?? 0.334 : WIDE[c] ? 0.61 : 0.29), 0) * 112) + (w === WORDS.en ? 4 : 12);   // the digits of this font are not equally wide
  if (after) { out.push(D.T(after, x, 112, 36)); x += Math.round(D.wide(after, 36)); }
  // beside the time: how far it is from the leaving time, in one line, or in two where the time is wide
  const means = howFar(d, late), one = oneLine(means);
  const size = [24, 20].find((s) => 560 - D.wide(one, s) >= x + 14), lines = !means ? [] : size ? [one] : means.split('|');
  lines.forEach((text, i) => out.push((late > 0 ? D.T : D.quiet)(text, 560, 116 - (lines.length - 1 - i) * 28, size ?? 20, { align: 'right' })));
  return out;
}
// a started task whose time is up is asked about on the lower line: shownAsk is its id while that is on the display
let shownAsk = null, prompted = '';
// the strip is a picture: it stands as it was at its last step of five minutes, or at the last change to what it shows
let ticked = '', stood = null, asking = true, askedOn = [];                               // the days the question was shown: two, then never again
function standing(d) {
  const key = JSON.stringify([events, list, own, todo, run, leaveAt, left?.id, calendar, todos, d.sample]), step = Math.floor(now / STRIP);
  if (stood?.key !== key || stood.step !== step) stood = { key, step, at: now, d };
  return stood;
}
function draw(g, moving = null) {
  shownAsk = null;
  now = g.now().getTime();
  if (!loaded) return put(g, { words: w.wait, bottom: '' }, [...D.top(w.by), ...D.sign('clock', w.wait)]);
  if (note) return put(g, { words: `${w.by}\n${note}`, bottom: w.keysBack }, [...D.top(w.by, clock(now)), ...D.sign('speech', note)]);
  const d = day();
  if (open) return task(g, d);
  if (d.empty) {
    const done = (doneDay === dayOf(now) || Object.values(todo).some((t) => t.done === dayOf(now)) || events.some((m) => m.start < new Date(now).setHours(24, 0, 0, 0)));
    const title = done ? w.done : w.empty, under = [...(leaveAt === null ? [] : [say(w.leaves, { t: clock(atMinute(now, leaveAt)) }) + (w.comma === '，' ? '。' : '.')]), done ? w.empty : w.like, ...(!todos && !broke ? [w.noTodos] : []), ...(undated() ? [say(w.unnamed, { n: undated() })] : [])].join(w.comma === '，' ? '' : ' ');
    return put(g, { words: `${title}\n${under}`, bottom: back ? w.keysTake : w.keysAdd.split('   ')[0] }, [...D.top(w.by, clock(now)), ...D.sign(done ? 'check' : 'clock', title, under, true)]);
  }
  const all = stops(d);
  if (!all.includes(chosen)) chosen = d.sample ? (left ? null : 'x3') : firstChoice(d);             // the sample points at its slides
  const due = !back && !looking && d.tasks.find((t) => t.up);
  if (due && prompted !== `${due.id}@${run.since}`) { prompted = `${due.id}@${run.since}`; chosen = due.id; }   // brought up once
  if (looking) chosen = looking.id;
  if (due && chosen === due.id) shownAsk = due.id;
  const shown = moving ? moving.from : d.finish;                              // never a time that is not true
  shownFinish = d.finish;
  // no leaving time yet: asked for on the lower line when the app is opened, until the first swipe
  const today = dayOf(now), wanted = d.leave === null && asking && !d.sample && !looking && !shownAsk && (askedOn.includes(today) || askedOn.length < 2);
  if (wanted && !askedOn.includes(today)) { askedOn.push(today); keep(g); }
  const [line, rest = ''] = looking ? [meetingLine(looking)] : shownAsk ? [say(w.isDone, { name: short(due.name || w.task, 26) })] : ticked ? [say(w.ticked, { name: short(ticked, 26) })] : wanted ? [w.ask2] : lower(d, chosen), kind = d.pieces.find((p) => p.id === chosen)?.kind;
  const keys = looking ? w.keysBack : shownAsk ? w.keysUp : back ? (d.sample ? w.keysUndo : w.keysTake) : d.sample ? (!left && d.tasks.some((t) => t.id === chosen) ? w.keysTalk : w.keysOwn) : chosen === '+' ? w.keysAdd : kind === 'meeting' ? w.keysMeet : w.keys;
  const late = Math.round((d.finish - d.leave) / MIN);
  const was = standing(d);
  return put(g, { words: [`${titleOf(d)} ${clock(d.finish)}`, oneLine(howFar(d, late)), looking ? line : short([line, rest].filter(Boolean).join(w.comma), 80)].filter(Boolean).join('\n'), bottom: keys },
    [...head(d, shown), ...strip(was.d, chosen, moving?.slide, was.at), D.T(line, X, 238, 20, { room: 544 }),
      ...(rest ? [D.quiet(rest, X + Math.round(D.wide(line, 20)) + 14, 238, 20)] : [])]);
}
/** After a change the piece slides in and the time rolls to its new value: one picture on the way, then the new one. */
function change(g, what, roll = 600) {
  now = g.now().getTime();
  const was = day(), before = was.sample ? 0 : shownFinish, had = new Set(was.pieces.map((p) => p.id));
  what();
  const d = day(), slide = d.pieces.find((p) => !had.has(p.id))?.id ?? null;
  if (before && !open && !note && !d.empty && (d.finish !== before || slide)) { draw(g, { from: before, slide }); rolling = true; setTimeout(() => { rolling = false; draw(g); }, roll); } else draw(g);
  homeLine(g);
}
function homeLine(g) {
  const d = day();
  if (d.sample || d.empty) return g.home(null);
  return g.home(say(w.home, { t: clock(d.finish), now: clock(now) }), d.finish);
}
// ---- one task
/** The tasks as Start would leave them: what ran until now goes back to its own place, with what is left of it. */
function startedNow(d, t) {
  const was = run; run = { id: t.id, since: minuteNow() };
  const tasks = tasksNow(); run = was;
  return tasks.map((x) => { const old = d.tasks.find((y) => y.id === x.id); return old?.running && x.id !== t.id ? { ...x, min: old.min } : x; });
}
const howFar = (d, late) => (d.leave === null ? '' : late ? say(late > 0 ? w.past : w.before, { t: span(Math.abs(late) * MIN), l: clock(d.leave).replace(/^\D*|\s*\D*$/g, '') }) : w.right);
const oneLine = (means) => means.replace('|', w === WORDS.en ? ' ' : '');
/** The day as it would be after each of the choices. */
function after(d, i) {
  const t = d.tasks.find((x) => x.id === open);
  const tasks = i === 0 || i === 4 || i === 6 ? d.tasks.filter((x) => x !== t) : i === 1 && !t.running ? startedNow(d, t) : i === 2 || i === 3 ? d.tasks.map((x) => (x === t ? { ...t, min: Math.max(LEFT_OVER, t.min + (i === 2 ? STEP : -STEP)), guess: false } : x)) : d.tasks;
  return plan(now, d.leave, d.meetings, tasks).finish;
}
/** The choices for one task: what you said yourself can also be deleted; a to-do of a connected list cannot. */
const choicesFor = (t) => (t && t.ref === undefined ? [...w.choices.slice(0, 5), w.del, w.choices[5]] : w.choices);
/** What the line at a place does: 0 Done .. 4 Not today, 5 Back, 6 Delete. */
const actOf = (t, i) => (t && t.ref === undefined ? [0, 1, 2, 3, 4, 6, 5][i] : i);
/** A task's name on its own screen: large, and when that is too long, smaller on two lines. */
const name = (s) => (D.wide(s, 36) <= 520 ? D.T(s, X, 30, 36, { room: 544 }) : D.T(short(s, 80), X, 32, 24, { bold: true, room: 544, lines: 2 }));
const apptOf = (d, id) => d.meetings.find((m) => m.own === id);
/** An appointment you said yourself: its times, and it can be deleted. */
function appointment(g, d, a) {
  const about = [`${clock(a.start)} - ${clock(a.end)}`, span(a.end - a.start), ...(a.guess ? [w.guess] : [])].join(w.comma), choices = [w.del, w.choices[5]];
  const home = plan(now, d.leave, d.meetings.filter((m) => m !== a), d.tasks).finish;
  return put(g, { words: `${short(a.title, 40)}\n${about}\n> ${choices[at]}\n${w.by} ${clock(at ? d.finish : home)}`, bottom: w.keysPick },
    [name(a.title), D.quiet(about, X, 74, 20, { room: 360 }), ...D.choice(choices, at, 102),
      D.quiet(w.by, 560, 108, 20, { align: 'right' }), D.T(clock(at ? d.finish : home), 560, 154, 60, { align: 'right', room: 260 })]);
}
function task(g, d) {
  const t = d.tasks.find((x) => x.id === open), a = !t && apptOf(d, open);
  if (a) return appointment(g, d, a);
  if (!t) { open = null; return draw(g); }
  const first = d.pieces.find((p) => p.id === open), about = [span(t.min * MIN), ...(t.guess ? [w.guess] : []), t.running ? w.running : first ? say(w.planned, { t: clock(first.start) }) : ''].filter(Boolean).join(w.comma);
  const home = after(d, actOf(t, at)), late = Math.round((home - d.leave) / MIN), means = oneLine(howFar(d, late));
  return put(g, { words: `${short(t.name || w.task, 40)}\n${about}\n> ${choicesFor(t)[at]}\n${w.by} ${clock(home)}`, bottom: w.keysPick },
    [name(t.name || w.task), D.quiet(about, X, 74, 20, { room: 360 }), ...D.choice(choicesFor(t), at, 102),
      D.quiet(w.by, 560, 108, 20, { align: 'right' }), D.T(clock(home), 560, 154, 60, { align: 'right', room: 260 }), ...(means ? [(late > 0 ? D.T : D.quiet)(means, 560, 204, 24, { align: 'right' })] : [])]);
}
async function choose(g, i, spoken = false) {
  if (apptOf(day(), open)) {
    const gone = open, del = at === 0; open = null; at = 0;
    return del ? change(g, () => { const was = own; own = own.filter((x) => x.id !== gone); back = () => { own = was; chosen = null; keep(g); }; chosen = null; keep(g); }) : draw(g);
  }
  const id = open, t = day().tasks.find((x) => x.id === id), today = dayOf(now);
  i = actOf(t, i);
  open = null; at = 0;
  if (!t || i === 5) return draw(g);
  if (i === 1) {
    if (t.running) return draw(g);
    return change(g, () => {
      const before = day().tasks.find((x) => x.running);
      if (before) setMinutes(before, before.min);
      run = { id, since: minuteNow() }; chosen = id; keep(g);
    });
  }
  if (i === 2 || i === 3) return change(g, () => {
    const min = Math.max(LEFT_OVER, t.min + (i === 2 ? STEP : -STEP));
    setMinutes(t, min, false);
    if (t.running) run = { id, since: minuteNow() };                           // one started yesterday is not started again by this
    chosen = id; keep(g);
  });
  if (i === 0 && t.ref !== undefined) {
    busy = true;
    try { await g.use('todos', 'finish_todo', { id: t.ref }); } catch (error) { busy = false; note = `${w.not} ${error.message}`; return draw(g); }
    busy = false;
    list = list.map((x) => (x.id === t.ref ? { ...x, done: true } : x));     // ticked just before midnight, it must not come back after it
  }
  return change(g, () => {
    const was = { own, todo: { ...todo }, run, doneDay };
    if (i === 4 || i === 6 || (spoken && t.ref === undefined)) back = () => { ({ own, todo, run, doneDay } = was); chosen = id; keep(g); };
    if (t.ref === undefined) own = i === 0 || i === 6 ? own.filter((x) => x.id !== id) : own.map((x) => (x.id === id ? { ...x, moved: today } : x));
    else todo[t.ref] = { ...todo[t.ref], [i === 0 ? 'done' : 'skip']: today };
    if (i === 0) doneDay = today;
    if (run?.id === id) run = null;
    chosen = null; keep(g);
  });
}
const minuteNow = () => Math.floor(now / MIN) * MIN;
/** New minutes for a task. What was said keeps being a guess or not; a to-do keeps the number only. */
function setMinutes(t, min, guess) {
  if (t.ref === undefined) own = own.map((x) => (x.id === t.id ? { ...x, min, guess: guess ?? x.guess } : x)); else todo[t.ref] = { ...todo[t.ref], min };
}
// ---- reading the calendar and the to-do list
async function look(g) {
  if (busy) return;
  busy = true; asked = g.now().getTime();
  let failed = '', old = false;
  try {
    const answer = await g.use('calendar', 'events', { days: 2, most: 60 });
    events = (answer?.events ?? []).filter((e) => !e.open).map((e) => ({ title: String(e.title || '').trim(), start: Number(e.start), end: Number(e.end), allDay: Boolean(e.allDay) }));
    // a calendar that stopped answering is shown as it was: the answer says how old it is, and the screen says so too
    const age = Number(answer?.old) || 0;
    calendar = true; read = g.now().getTime() - age * MIN; old = age > 0 || Boolean(answer?.missing);
  } catch (error) {
    if (error.code === 'not-connected' || !calendar) { calendar = false; events = []; if (error.code !== 'not-connected' && error.code !== 'said-no') failed = error.message; } else old = true;
  }
  try {
    const answer = await g.use('todos', 'todos', {});
    list = (answer?.todos ?? []).map((t) => ({ id: String(t.id), text: String(t.text ?? ''), due: t.due, done: Boolean(t.done) }));
    todos = true;
    if (!calendar) read = g.now().getTime();
    const there = new Set(list.map((t) => t.id));
    for (const id of Object.keys(todo)) if (!there.has(id)) delete todo[id];
  } catch (error) {
    if (error.code === 'not-connected' || !todos) { todos = false; list = []; if (error.code !== 'not-connected' && error.code !== 'said-no') failed = error.message; } else old = true;
  }
  stale = old;
  broke = Boolean(failed) && !calendar && !todos;
  busy = false;
  const first = !loaded;
  loaded = true; now = g.now().getTime();
  if (first) { chosen = null; if (failed) note = failed; }
  draw(g); homeLine(g);
}
// these words are never a task, also when there is nothing to take back
const TAKE_BACK = /^(?:(?:ok|okay|no|wait|sorry|please|actually),? )*(?:take (?:it|that|this) back|take back (?:it|that|this)|scrap (?:it|that|this)|undo(?: (?:that|it|this))?|(?:撤销|撤銷|撤回|撤消)(?:刚才的|剛才的|一下)?)(?: please)?[吧啦了]?[.!。！]?$/i;
let spokeBack = null;                                                          // what was last said can be taken back by saying so, after swipes too
async function talk(g, undo = null) {
  let said = '';
  busy = true;
  try { said = String(await g.listen(w.hint) ?? '').trim(); } finally { busy = false; }
  now = g.now().getTime();
  const taken = undo ?? spokeBack;
  const takes = TAKE_BACK.test(said);
  if (takes && taken) { spokeBack = null; return change(g, taken); }
  const over = said && !takes ? finishedName(said) : null;
  const items = said && !takes ? takeApart(g, said) : [];
  const gone = items.filter((x) => x.at !== undefined && !x.later && (x.at < minuteNow() || dayOf(x.at) !== dayOf(now)));
  const kept = items.filter((x) => !x.other && !x.later && !gone.includes(x));
  if (over !== null && !kept.length) {
    const fit = fitting(tasksNow(), over);
    if (fit.length === 1) { open = fit[0].id; ticked = fit[0].name || w.task; return choose(g, 0, true); }   // say which one was ticked
    note = fit.length ? say(w.which, { a: short(fit[0].name, 24), b: short(fit[1].name, 24) }) : say(w.heard, { t: short(said, 60) });
    return draw(g);
  }
  if (!said) note = w.deaf;
  else if (gone.length) note = say(w.passed, { t: clock(gone[0].at - (dayOf(gone[0].at) === dayOf(now) ? 0 : 24 * 60 * MIN)) });
  else if (items.some((x) => x.later === 'appt')) note = w.apptLater;
  else if (items.some((x) => x.other)) note = w.other;
  else if (items.some((x) => x.later)) note = w.later;
  else if (items.some((x) => x.day)) note = w.tomorrow;
  else if (!kept.length) note = say(w.heard, { t: short(said, 60) });
  if (!kept.length) return draw(g);
  return change(g, () => {
    const had = own.length, was = leaveAt;
    add(g, kept);
    // exactly what was just added can be taken back until the next touch
    const ids = new Set(own.slice(had).map((x) => x.id)), leaves = kept.some((x) => x.leave !== undefined);
    back = spokeBack = () => { own = own.filter((x) => !ids.has(x.id)); if (leaves) leaveAt = was; chosen = null; keep(g); };
    chosen = null;
  }, 1200);                                                                    // after listening the picture on the way needs its second
}
/** "Up: 15 min more": the running task has a quarter of an hour again, from now. */
function longer(g, id) {
  return change(g, () => {
    const t = day().tasks.find((x) => x.id === id);
    if (t) { setMinutes(t, STEP, false); run = { id, since: minuteNow() }; chosen = id; keep(g); }
  });
}
function move(g, by) {
  if (busy || !loaded || note || looking) return undefined;
  if (shownAsk && by < 0) return longer(g, shownAsk);
  const undo = back;
  back = null; ticked = '';
  if (undo && by < 0 && !open) return change(g, undo);
  asking = false;
  if (open) { const n = apptOf(day(), open) ? 2 : choicesFor(day().tasks.find((x) => x.id === open)).length; at = (at + by + n) % n; return draw(g); }
  const all = stops(day());
  chosen = all[(Math.max(0, all.indexOf(chosen)) + by + all.length) % all.length];
  return draw(g);
}
function begin(g) { spokeBack = null; ticked = ''; stood = null; asking = true; w = WORDS[g.lang] ?? WORDS.en; clock = (t) => g.time(t); now = g.now().getTime(); load(g); }

app({
  start(g) { begin(g); draw(g); return look(g); },
  tap(g) {
    if (busy || !loaded) return undefined;
    now = g.now().getTime();
    if (note) { note = ''; return draw(g); }                                 // closing what was said leaves "take it back"
    const undo = back;
    back = null; ticked = '';
    if (looking) { looking = null; return draw(g); }
    if (open) return choose(g, at);
    if (shownAsk) { open = shownAsk; return choose(g, 0); }
    const d = day();
    // the sample shows what a tap can do: the chosen thing is not done today, and the time moves. The next tap is for your own
    const sampled = d.sample && !left && d.tasks.find((t) => t.id === chosen);
    if (sampled) return change(g, () => { left = sampled; chosen = null; back = () => { left = null; chosen = null; }; });
    if (d.sample || d.empty || chosen === '+') return talk(g, undo);
    const piece = d.pieces.find((p) => p.id === chosen);
    if (!piece) return talk(g, undo);
    const mine = piece.titles?.find((m) => m.own);
    if (mine) { open = mine.own; at = 0; } else if (piece.kind === 'meeting') looking = piece; else { open = piece.id; at = 0; }
    return draw(g);
  },
  up(g) { return move(g, -1); },
  down(g) { return move(g, 1); },
  tick(g) {
    if (busy || !loaded || rolling) return undefined;                          // the picture on the way is not drawn over
    const t = g.now().getTime();
    // a new day, or a clock that was set back, asks again at once: what was read no longer says what is so
    if (run && run.since > t) { run = { ...run, since: t }; keep(g); }         // a clock set back adds nothing to a running task
    if (Math.abs(t - asked) > 5 * MIN || dayOf(t) !== dayOf(asked)) return look(g);
    return draw(g);
  },
  // a sentence said while the app is closed. The calendar cannot be read here, so no time is ever answered.
  said(g, words, found) {
    begin(g);
    // what was added while closed makes the first screen's time untrue: it goes until the app is opened again
    const had = own.length, was = leaveAt;
    const tell = (title) => { if (own.length !== had || leaveAt !== was) g.home(null); g.draw({ shapes: [...D.top(w.by), ...D.sign('clock', title, w.see, true)], words: `${title}\n${w.see}` }); return title; };
    if (found.ask) return tell(w.ask);
    const { when } = whenOf(words);
    const all = takeApart(g, words), several = all.filter((x) => x.name !== undefined && !x.day && x.at === undefined);
    if (several.length > 1 || (several.length && all.some((x) => x.leave !== undefined))) {
      add(g, [...several, ...all.filter((x) => x.leave !== undefined)]);
      return tell(say(w.added, { t: several.map((x) => `${x.name || w.came}${w.comma}${say(w.min, { n: x.min })}`).join(w.comma === '，' ? '；' : '; ') }));
    }
    // 半小时 or "an hour and a half" is written out in the line that heard it, with no {number}
    // "two hours": the number heard is not the minutes
    const number = (/hours?\b|小时|小時|钟头|鐘頭/i.test(words) ? g.parts(zhCut(words)).minutes ?? undefined : undefined) ?? found.number ?? (/half|quarter|半|刻[钟鐘]/.test(found.say) ? g.parts(zhCut(words)).minutes : undefined);
    const timed = !/下班|走|leav|go(?:ing)? home/i.test(words) && takeApart(g, words).find((x) => x.at !== undefined);
    if (timed) {
      if (when === 'other' || when === 'tomorrow' || timed.later) return tell(w.apptLater);
      if (timed.at < Math.floor(now / MIN) * MIN || dayOf(timed.at) !== dayOf(now)) return tell(say(w.passed, { t: clock(timed.at) }));
      add(g, [timed]);
      return tell(say(w.added, { t: `${timed.name || w.appt}${w.comma}${clock(timed.at)}` }));
    }
    if (number !== undefined && number !== null) {
      if (when === 'other') return tell(w.other);
      const came = found.text === undefined, name = came ? w.came : tidyName(whenOf(found.text).rest);
      if (!name || !(number > 0)) return false;
      add(g, [{ name, min: Math.min(600, Math.round(number)), guess: false, came, day: when }]);
      return tell(when === 'tomorrow' ? w.tomorrow : say(w.added, { t: `${name}${w.comma}${say(w.min, { n: Math.round(number) })}` }));
    }
    if (when === 'other' || when === 'tomorrow') return tell(when === 'other' ? w.other : w.later);
    const at1 = takeApart(g, /下班|走/.test(words) ? words : `leave at ${found.text}`).find((x) => x.leave !== undefined);
    if (!at1) return false;
    add(g, [at1]);
    return tell(say(w.leaves, { t: clock(atMinute(now, at1.leave)) }));
  },
});
