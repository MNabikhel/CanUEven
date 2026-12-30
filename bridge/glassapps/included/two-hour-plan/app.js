// Time Plan: what you say becomes blocks of the next two hours. Said minutes are kept, blocks without share what is left.
// All is worked out from kept moments: the plan goes on while the app is closed.
const EN = {
  plan: 'Plan', unit: 'min', ask: 'What do you\nwant to do?', like: 'Like: "email 20 minutes, then a walk, then write the report"', ended: 'Your last plan ended at {t}.', older: 'Your last plan was on another day.', waited: 'Your last plan was not started.',
  hint: 'What do you want to do? Like:\n"emails 20 minutes, then a walk"', hintMore: 'Say what to add, "walk 40 minutes",\nor "skip the walk"', nothing: 'I heard nothing. Tap to try again.', failed: 'That did not work. Tap to try again.', what: 'I heard no activity. Tap to try again.', full: '{n} blocks are the most. The rest is left out.',
  start: 'Start', goOn: 'Go on', more: 'Say more', anew: 'Start over', next: 'Your next two hours', ends: 'Until {t}', stays: '{t} left', free: '{t} free at the end', over: '{a} in all: {t} more than two hours',
  now: 'NOW', left: 'left', until: 'until {t}', then: 'until {t}, then {b}', last: 'until {t}, the last block', done: 'All done', up: 'Time is up', upSay: 'That was the last block.', freeUntil: 'Free until {t}',
  keysAsk: 'Tap: talk', keysAskAgain: 'Tap: talk   Up: last plan again', keysStart: 'Tap: start   Swipe: change', keysGoOn: 'Tap: go on   Swipe: change', keysNow: 'Tap: do this now', keysFirst: 'Tap: do this first', keysMove: '   Swipe: move', keysAnew: 'Tap: start over',
  thenOnly: 'then {b}', lastOnly: 'the last block',
  keysRun: 'Tap: done   Up: 5 min more   Down: plan', keysNew: 'Tap: done   Up: back   Down: plan', keysSoon: 'Up: back   Down: plan', keysDone: 'Tap: new plan   Up: back', keysOver: 'Up: back',
  home: '{b} until {t}', remind: 'Now: {b}, {t}', remindDone: 'Time is up: that was your last block', min: '{m} min', hour: '{h} h', both: '{h} h {m}', comma: ', ', gone: '{b} is off', gap: 'Free', missed: 'Not at its time: {b}',
};
const ZH = {
  plan: '计划', unit: '分钟', thenOnly: '然后{b}', ask: '接下来两小时\n想做什么？', like: '比如：“回邮件20分钟，然后散步，再写报告”', ended: '上一个计划在{t}结束了。', older: '上一个计划不是今天的。', waited: '上一个计划还没有开始。',
  hint: '你想做什么？比如：\n“回邮件20分钟，然后散步”', hintMore: '说要加什么，“散步40分钟”，\n或者“去掉散步”', nothing: '没有听到。轻点再试。', failed: '没有成功。轻点再试。', what: '没听出要做什么。轻点再试。', full: '最多{n}段，其余的没有加进去。',
  start: '开始', goOn: '继续', more: '再加', anew: '重来', next: '接下来的两小时', ends: '到{t}', stays: '剩{t}', free: '最后还空{t}', over: '一共{a}，比两小时多{t}',
  now: '现在', left: '剩余', until: '到{t}', then: '到{t}，接着：{b}', last: '到{t}，最后一段', done: '都做完了', up: '时间到了', upSay: '这是最后一段。', freeUntil: '{t}之前都有空',
  keysAsk: '轻点：说话', keysAskAgain: '轻点：说话   上滑：再用上次的', keysStart: '轻点：开始   滑动：修改', keysGoOn: '轻点：继续   滑动：修改', keysNow: '轻点：现在做这个', keysFirst: '轻点：先做这个', keysMove: '   滑动：移动', keysAnew: '轻点：重来',
  lastOnly: '最后一段',
  keysRun: '轻点：做完   上滑：加5分钟   下滑：计划', keysNew: '轻点：做完   上滑：返回   下滑：计划', keysSoon: '上滑：返回   下滑：计划', keysDone: '轻点：新计划   上滑：返回', keysOver: '上滑：返回',
  home: '{b}，到{t}', remind: '现在：{b}，{t}', remindDone: '时间到了，这是最后一段', min: '{m}分钟', hour: '{h}小时', both: '{h}小时{m}分', comma: '，', gone: '{b}去掉了', gap: '空闲', missed: '时间对不上：{b}',
};
const PLAIN = '来两时么“邮钟后写报”个计划结还没开说听轻点试余进继续现着间这话动对闲', FULL = '來兩時麼「郵鐘後寫報」個計畫結還沒開說聽輕點試餘進繼續現著間這話動對閒', HANT = Object.fromEntries(Object.entries(ZH).map(([k, s]) => [k, s.replace(/./gu, (c) => FULL[PLAIN.indexOf(c)] ?? c)]));
const MIN = 60000, SPAN = 120, MOST = 8, LEAST = 5, OLD = 30 * MIN; // OLD: then a plan that is over or never began is put aside
const fill = (s, o = {}) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
const han = (s) => /[\u3400-\u9fff]/.test(s), list = (words) => new Set(words.split(' '));

// ---- from a sentence to blocks: every length of time becomes <minutes>, then it is cut into things to do
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const re = (pattern, flags = 'gi') => new RegExp(pattern, flags);
const NUM = `(\\d+(?:\\.\\d+)?|(?:${TENS.join('|')})(?:[ -](?:${ONES.slice(1, 10).join('|')}))?\\b|(?:${ONES.slice(1).reverse().join('|')})\\b)`, HOUR = '[ -]?(?:hours?|hrs?|h)\\b', MINUTE = '[ -]?(?:minutes?|mins?)\\b', HOURS = '(?:小[时時]|[钟鐘][头頭])', ZNUM = '(\\d+(?:\\.\\d+)?|[一二两兩三四五六七八九十百]+)';
function value(s) {
  if (/^\d/.test(s)) return parseFloat(s);
  if (/^an?$/i.test(s)) return 1;
  if (/[a-z]/i.test(s)) return s.toLowerCase().split(/[ -]/).reduce((sum, x) => sum + (ONES.includes(x) ? ONES.indexOf(x) : (TENS.indexOf(x) + 2) * 10), 0);
  let sum = 0, digit = 0;
  for (const c of s) { if (c === '百') { sum += (digit || 1) * 100; digit = 0; } else if (c === '十') { sum += (digit || 1) * 10; digit = 0; } else digit = '零一二三四五六七八九'.indexOf(c.replace(/[两兩]/, '二')); }
  return sum + digit;
}
const SLIP = re(`<\\d+>(?:[\\s,，.。;…-]*(?:\\b(?:no|sorry|i mean|make (?:that|it)|actually|wait(?=\\s*[,.]))\\b|不[对對是]?|[说說]?[错錯]了|[应應][该該]是))+[\\s,，.。…-]*(?:(?=<)|${NUM}(?=\\s*(?:[,.]|$|then\\b)))`);
const mark = (n) => ` <${Math.max(1, Math.min(720, Math.round(n)))}> `;
const PAST = 'fifteen|(?:twenty|thirty|forty|fifty)(?:[ -]five)?';
const larger = (_, a, b) => String(Math.max(value(a), value(b)));
function markTimes(text) {
  const to = (pattern, f) => { s = s.replace(re(pattern), (_, ...m) => mark(f(...m))); }, A = NUM.replace('(', '(an?\\b|'), B = `\\b${A}${HOUR}`, parts = (h, p) => value(h) * 60 + (/half/i.test(p) ? 30 : /three/i.test(p) ? 45 : 15), both = (h, m) => value(h) * 60 + value(m);
  let s = text.replace(/[’‘]/g, "'").replace(/\b(dr|mrs?|ms|st)\./gi, '$1').replace(/([钟鐘时時头頭半])左右/g, '$1').replace(/(\d)h(\d\d)\b/gi, '$1 hour $2 minutes').replace(/(?:剩下|[剩其][余餘])的?(?:[时時][间間])(?:用[来來]?)?/g, '，').replace(/\b(?:a|one) hundred(?: and)?(?: (ten|twenty|thirty|forty|fifty))?(?=[ -]min)/gi, (_, n) => String(100 + (n ? value(n) : 0)))
    .replace(/\b(?:(?:in|for|over|during|within) )?(?:the|my) (?:next|coming) (?:(?:two|2|couple of) )?hours?\b/gi, ' ').replace(/(?:[在这這])?(?:接下[来來]|未[来來]|今[后後])的?[这這]?(?:[两兩二2][个個]?(?:小[时時]|[钟鐘][头頭]))?[里裡内內]?/g, ' ')
    .replace(/\b(?:for )?the rest(?: of (?:the|my) (?:time|two hours)(?: (?:is )?(?:for|on)\b)?| (?:is )?(?:for|on)\b)/gi, ' ')
    .replace(re(`${NUM}(?: to | or )${NUM}(?=${MINUTE})`), larger).replace(/\d+ ?[-–] ?(\d+)(?= ?min)/g, '$1').replace(re(`${ZNUM}(?:到|至|-)${ZNUM}(?=分[钟鐘])`), larger);
  to(`\\b(?:three|3)[ -]quarters of an hour\\b`, () => 45);
  to(`${B},? and (a half|a quarter|three quarters)\\b`, parts);
  to(`\\b${NUM} and a (half|quarter)${HOUR}`, parts);
  to('\\b(?:a )?quarter(?: of)?(?: an)? hour\\b', () => 15);
  to('\\b(?:a )?half(?: an?)?[ -]hour\\b', () => 30);
  to(`${B}(?:,? and|,)? ${NUM}${MINUTE}`, both);
  to(`${B} ([1-5]\\d|${PAST})\\b(?! (?:pages|questions|exercises|words)\\b)`, both); // "1 hour 30 report"
  to(B, (h) => value(h) * 60);
  to(`\\b${NUM}${MINUTE}`, value);
  to(`${ZNUM}[个個]半(?:小[时時]|[钟鐘][头頭]?)`, (h) => value(h) * 60 + 30);
  to(`${ZNUM}[个個]?${HOURS}(?:零|又)?${ZNUM}分[钟鐘]?`, both);
  to(`${ZNUM}[个個]?${HOURS}(半)?`, (h, half) => value(h) * 60 + (half ? 30 : 0));
  to(`半[个個]?${HOURS}`, () => 30);
  to(`${ZNUM}刻[钟鐘]`, (n) => value(n) * 15);
  to(`${ZNUM}分(?:[钟鐘]|(?=$|[\\s,，。、]))`, value);
  return s.replace(SLIP, (_, n) => (n ? mark(value(n)) : '')); // the last one said counts
}

// what a thing to do begins with; those of the second can be things ("the call"): more has to follow
const MOVES = 'walk run swim shower exercise rest nap', MEALS = 'lunch dinner breakfast coffee tea snack';
const DOES = list('answer reply finish buy send pay fix wash prepare feed learn read make tidy clean cook pack do go take get bake build bring change choose collect create cut decide drive eat edit fetch fill find have hoover install iron listen look meet meditate move organise organize paint pick play practise put relax repair return search sell set sew shave sit sleep solve start study talk think throw translate try tune vacuum visit wait watch write');
const MAYBE = list(MOVES + ' call phone ring email mail text message book plan check review order practice work water draft print update sort train stretch sketch record test sign schedule file clear dust empty');
const EVENTS = list(`${MOVES} ${MEALS} break gym yoga workout meditation stretching bath jog piano guitar`), FOOD = list(MEALS);
const ALONE = list(MOVES + ' relax eat cook meditate stretch train work study sleep jog email');
const wordsOf = (s) => s.toLowerCase().split(/\s+/).filter(Boolean);
const begins = (s) => { const [a, b] = wordsOf(s); return DOES.has(a) || (MAYBE.has(a) && Boolean(b)) || ZDO.test(s); };
const event = (s) => { const x = wordsOf(s).filter((v) => !/^(?:an?|some|my|the|short|quick|long|little)$/.test(v)); return x.length > 0 && x.length < 3 && (EVENTS.has(x[0]) || EVENTS.has(x.at(-1))) ? (FOOD.has(x.at(-1)) ? 2 : 1) : 0; };
const ZDO = /^(?:[去给給写寫回打买買做看读讀跑洗吃喝练練发發订訂取寄付遛喂餵睡浇澆修画畫弹彈]|散步|整理|准备|準備|开会|開會|休息|学习|學習|复习|複習|收拾|锻炼|鍛鍊|健身|冥想|拖地|扫地|掃地|完成|检查|檢查)/;

// a time of day in a name: "the call with Tom at ten" begins then, "the report until ten" ends then
const BY = '\\b(?:at|from|until|till|by)', HR = `(?:\\d\\d?|${ONES.slice(1, 13).join('|')})\\b`, SURE = `(?:(?:half|quarter|\\d+|five|ten|twenty(?:[ -]five)?) past ${HR}|quarter to ${HR}|\\d{1,2}:\\d\\d|${HR} ?(?:[ap]\\.?m\\b|o'?clock)|noon|midday)`, ZT = '(?:今天)?(?:[上下中]午|[早晚]上)?(?:\\d{1,2}:\\d\\d|(?!一[点點](?![半一三钟鐘整]))(?:\\d{1,2}|[一二两兩三四五六七八九十]{1,3})[点點](?:半|[一三]刻|[钟鐘整]|[零〇]?[二三四五]?十?[一二三四五六七八九]?))';
const CLOCK = re(`(?<!\\b(?:look|one) )${BY} (?:about |around )?(?:${SURE}|${HR}(?=$|,| (?:to|until|till|about|with|for|and|on|in)\\b))|^${BY} ${HR}|\\b${SURE}|^${ZT}(?![要意总總建])|[从從到至在]${ZT}|${ZT}$`, 'i');
const AT = `(?:${SURE}|${HR})`, ENDS = re(`\\b(?:until|till|by) |(?<!等)[到至]${ZT}|${ZT}[之以]?前`, 'i'), ONLY = re(`^\\s*(?:${BY} ${AT}(?: (?:to|until|till) ${AT})?|${SURE}|[我想在到从從]*(?:${ZT}[到至])?${ZT}[之以]?前?)\\s*$`, 'i'), LATE = re(`(?<![从從到至在])${ZT}[之以]?前?\\s*$`, '');
/** "at nine thirty" and 十点二十分 with a colon: no minutes in it. */
const clocks = (t) => t.replace(re(`(${BY}) (${HR}) (\\d\\d|ten|${PAST})\\b(?![ -]?(?:min|h))`), (_, by, h, m) => `${by} ${value(h)}:${value(m)}`).replace(/ minutes? past\b/gi, ' past')
  .replace(re(`${ZNUM}[点點]([零〇]?)${ZNUM}分(?![钟鐘])`), (_, h, o, m) => `${value(h)}:${String(value(m)).padStart(2, '0')}`);
function clean(part) {
  let t = part.replace(/(?:\b(?:for|about|around|maybe|roughly|spend|spending|takes?|needs?|(?<!\b(?:log|sign|check) )in|within|to|only|just)\s+)*(?:花|用|只要?|大概|大约|大約|差不多|各|每[个個])*\s*<\d+>\s*(?:each\b|左右|的)?/gi, ' ').replace(/[<>"“”「」]|[:：](?!\d)/g, ' ').replace(/\s+/g, ' ').trim(), before;
  do {
    before = t;
    t = t.replace(/^(?:(?:i|we)(?:'d|'ll|'m|'re| will)?|(?:want|(?:would )?like|need|(?:have )?got|have|going) to|wanna|should|must|gonna|my plan is|first of all|first(?! (?:aid|draft|version|part|half|chapter|page)\b)|then|and|so|well|okay?|um+|uh+|please|let me|let's|maybe|to(?! do\b)|for|of|on|about|spend|also|an?)(?:\s+|$)/i, '')
      .replace(/(?:^|\s+)(?:for|about|around|of|on|takes?|and|please|each|first)$/i, '').replace(/^(?:我们|我們|我)?(?:想要|需要|打算)|^(?:我们|我們|我)(?:想|要|得)|^(?:我们|我們|我|首先|先(?![生进進前后後])|再(?![见見次])|嗯+|的|和(?=(?:给|給)?.?(?:写|寫|回|打|买|買|散|休|跑|洗)))/, '').replace(/(?:吧|的)$/, '').trim();
  } while (t !== before);
  if ([...t].length > 80) t = `${[...t].slice(0, 77).join('').replace(/ \S*$/, '')}...`;
  return /^(?:h+m+|yes|no|nothing|ok|uh|是|不|好)?$/i.test(t) || !/[\p{L}\p{N}]/u.test(t) ? '' : t[0].toUpperCase() + t.slice(1);
}
/** "the report and the summary" is one, "the report and call Sam" two. */
function apart(left, right) {
  if (/>\s*$/.test(left) || /^\s*(?:(?:for|about|then|spend)\s+)*</.test(right)) return true;
  const a = clean(left), b = clean(right), first = wordsOf(a)[0], one = wordsOf(a).filter((x) => !/^(?:up|out|down)$/.test(x)).length < 2;
  if (!a || !b) return false;
  if (CLOCK.test(a) && CLOCK.test(b)) return true;
  if (/^(?:ask|tell|say)\b|^\S+ (?:it|them|him|her|that)\b|\b(?:it|them|him)$/i.test(b)) return false;
  if (one && !ALONE.has(first) && !event(a) && (DOES.has(first) || MAYBE.has(first))) return false; // "read and answer mails"
  if (event(b)) return !(/^(?:make|cook|prepare|organi[sz]e|plan|order|buy|get)\b/i.test(a) || (event(a) === 2 && event(b) === 2));
  return begins(b) || (!begins(a) && wordsOf(a).length < 3 && wordsOf(b).length < 3 && !han(a));
}
/** 写报告十点给小李打电话: the time goes with what comes after it. */
const hang = (all) => { all.forEach((x, i) => { const t = i < all.length - 1 && x.match(LATE); if (t) { all[i] = x.slice(0, t.index); all[i + 1] = t[0] + all[i + 1]; } }); return all; };
/** No pause: "write the report answer mails call Sam". */
function runOn(s) {
  if (han(s)) return hang(/[和跟陪带帶帮幫]|^\s*(?:不|把|将|將|去掉|取消|删|刪)/.test(s) ? [s] : s.split(/(?<=[^\s去想要再先来來我一会會在出能给給]{2})(?=回(?:邮件|郵件|信|消息)|[给給][^给給]{1,6}打(?:电话|電話)|散步|休息|[买買写寫洗]|遛狗|跑步|做[饭飯])/));
  const w = s.trim().split(/\s+/), out = [[]];
  if (/^(?:help|let|ask|remind|tell|watch|see|have|make)$/i.test(wordsOf(clean(s))[0])) return [s];
  w.forEach((x, i) => {
    const v = x.toLowerCase(), before = (w[i - 1] ?? '').toLowerCase(), after = w[i + 1] ?? '';
    const fresh = out.at(-1).length > 1 && after && !/^(?:an?|the|my|your|his|her|our|their|to|and|or|not|me|him|us|them|i|we|you|for|of|on|with|go|will|can|please|no|some|this|that|.*'s)$/.test(before) && !/^(?:it|them|him|her|that)$/i.test(after)
      && ((DOES.has(v) && !/^(?:play|set|move|change|cut|drive|look|try|have|iron|paint|start|talk|watch|return|sleep|search|study|visit|build|clean|cook|find)$/.test(v)) || (MAYBE.has(v) && /^(?:the|my|an?|mum|mom|dad|[A-Z].*)$/.test(after)));
    if (fresh) out.push([]);
    out.at(-1).push(x);
  });
  return out.map((x) => x.join(' '));
}
/** "email <20> a walk <30>" or "<20> email <30> a walk". */
function byTimes(s) {
  // 写一个小时报告 is 写报告一个小时
  s = s.replace(/^(\s*(?:今天|现在|現在|我|想|要|先|再|得|去)*(?:[写寫看读讀开開回做改练練打听聽学學画畫洗上背弹彈吃喝]|跑(?=.*步)|睡(?=.*[觉覺])|整理|准备|準備|处理|處理|检查|檢查|修改|复习|複習|学习|學習|练习|練習|收拾))\s*(<\d+>)\s*的?\s*([^\s<>]{1,8})\s*$/, (all, does, time, what) => (runOn(what).length > 1 || (ZDO.test(what) && !/[写寫看读讀改]$/.test(does)) ? all : `${does}${what} ${time}`));
  const ahead = !clean(s.split('<')[0].replace(/[花用]\s*$/, ''));
  return s.split(ahead ? /(?=[花用]\s*<)|(?<![花用]\s*)(?=<)/ : /(?<=>)(?!\s*(?:on|of|with|about|each|for|to|左右)(?:\s|$))/);
}
const PAPER = /\b(?:reports?|slides|deck|budget|notes|e?mails?|calls?|meetings?|invoices?|presentation|homework|tax(?:es)?|expenses)$|(?:报告|報告|周报|週報|报表|報表|邮件|郵件|预算|預算|会议|會議|作业|作業|幻灯片|簡報)$/i;
/** A shopping list ends with an "and". "Buy milk, report" is two things. */
function bought(before, parts) {
  const k = parts.findIndex((x) => /\band\b|和/i.test(x));
  return /^(?:(?:buy|get|bring)\b|去?[买買])/i.test(clean(before)) && k >= 0 && parts.slice(0, k + 1).flatMap((x) => x.split(/(?:^|\s+)and\s+|和/i).slice(0, 2)).map(clean).filter(Boolean)
    .every((x) => !begins(x) && event(x) !== 1 && !MAYBE.has(x.toLowerCase()) && !PAPER.test(x) && !/lunch|dinner|breakfast/i.test(x));
}
/** After a comma, and only says more: "the report, the long one", "call Sam, my brother". */
const saysMore = (before, s) => /^\s*(?:the|that|this) (?:.+ )?ones?\b|^\s*[^\s]{1,6}的那[份个個篇封本张張件]/i.test(s)
  || (/^(?:call|phone|ring|e?mail|text|message|meet|visit)\b|\bwith \S+$/i.test(clean(before)) && /\s[A-Z]\S*\s*$/.test(before) && /^\s*(?:my|our|his|her) (?:brother|sister|mum|mom|dad|mother|father|wife|husband|partner|son|daughter|boss|friend|colleague|cousin|uncle|aunt|neighbou?r)\b/i.test(s))
  || (/[给給找见見约約]/.test(before) && /^\s*(?:我|他|她)(?:的)?(?:([弟哥姐妹妈媽爸])\1|老婆|太太|老公|先生|儿子|兒子|女儿|女兒|老板|老闆|朋友|同事)\s*(?:<|$)/.test(s))
  || /\ban? (?:quick|short|long|easy|slow|light|small|big|nice|gentle|clear|simple|brief|calm|quiet)\s*$/i.test(before);
const CUTS = /[;!?\n。；！？]+|\.(?!\d)|\b(?:and )?(?:then|after that|afterwards|followed by|finally|lastly|plus|also|as well as|next(?! (?:week|month|year|time|steps?|\w+day)))\b|[然之][后後]|接[着著]|最[后後](?!一)|[还還]有|以及|再(?![见見次加])|(?<=[\u3400-\u9fff])\s+(?=[\u3400-\u9fff])(?!和)/i;
function understand(text) {
  let parts = [];
  for (const whole of markTimes(clocks(text)).split(CUTS)) whole.split(/[,，、]+/).forEach((s, i, all) => {
    // a number alone is minutes too: "email 20 and walk 30", but not "chapter 20"
    s = s.replace(re(`(\\S+) ${NUM}(?=\\s+and\\b|\\s*$)`), (all, before, n) => (value(n) < 5 || value(n) > 240 || />$|^(?:chapters?|pages?|room|part|number|exercises?|unit|lesson|task|questions?|step|version|from|between|to|at|by|before|after|past|till|until|and|level|bus|line|(?:jan|febr|march|april|may|june|july|aug|sept|oct|nov|dec)\w*|.*\d)$/i.test(before) ? all : before + mark(value(n))))
      .replace(re(`([\\u3400-\\u9fff])(?<![第到至点點和期零一二两兩三四五六七八九十百])${ZNUM}(?=\\s*$|\\s+[\\u3400-\\u9fff]|和)`), (all, before, n) => (value(n) < (/\d/.test(n) ? 5 : 10) || value(n) > 240 ? all : before + mark(value(n))));
    const before = parts.at(-1);
    if (i && clean(s) && before && !/</.test(before) && (saysMore(before, s) || bought(before, all.slice(i)))) parts[parts.length - 1] += `${han(s) ? '，' : ', '}${s.trim()}`;
    else parts.push(s);
  });
  parts = parts.flatMap((s) => s.split(/(?:^|\s+)(?:and|&)\s+|(?<=[\u3400-\u9fff>]\s*)和(?=[\u3400-\u9fff<\s])/i).reduce((all, x) => { if (all.length && !apart(all.at(-1), x)) all[all.length - 1] += `${han(x) ? '和' : ' and '}${x.trim()}`; else all.push(x); return all; }, []))
    .flatMap(byTimes).flatMap(runOn);
  const items = [];
  let waiting = 0, each = 0, when = '';
  for (let s of parts) {
    if (ONLY.test(s)) { when = s.trim() + (han(s) ? '' : ' '); continue; } // "at ten, call Tom"
    s = when + s; if (clean(s)) when = '';
    const said = Math.min(720, [...s.matchAll(/<(\d+)>/g)].reduce((sum, m) => sum + Number(m[1]), 0)), title = clean(s);
    if (/>\s*each\b|\beach\b.*<|(?:各|每[个個]).*</i.test(s)) each = said;
    if (title) { items.push({ title, said: said || waiting }); waiting = 0; } else if (said && items.length && !items.at(-1).said) items.at(-1).said = said; else if (said && !each) waiting = said;
  }
  const last = items.at(-1); if (when && last && !CLOCK.test(last.title)) last.title += (han(when) ? '' : ' ') + when.trim(); // "report, at ten"
  return items.map((x) => ({ ...x, said: x.said || each }));
}

// ---- the plan
// blocks: [{ title, said (minutes, or 0), from, min, was (its end, when done early), part (the done piece of one put back), whole (what was said for it) }]; begin: 0 while only planned
// pick: the frame in the list: 'go', 'more', 'anew' or a block. seen: the last look, to notice a clock put back. came: when a tap left the list, for a double press
const empty = (last = null, at = 0) => ({ blocks: [], begin: 0, until: 0, at, last });
let w, plan, view = 'main', pick = 'go', seen = 0, note = '', busy = false, touched = 0, came = 0, shown = '';
const ms = (g) => g.now().getTime(), minute = (g) => Math.floor(ms(g) / MIN) * MIN;
const end = (b) => b.from + b.min * MIN, mins = (time) => Math.round(time / MIN);
const planEnd = () => end(plan.blocks.at(-1));
const nowAt = (g) => Math.max(0, plan.blocks.findLastIndex((b) => b.from <= ms(g)));
function share(rest, from, until) {
  let open = rest.filter((b) => !b.said).length, room = Math.max(open * LEAST, mins(until - from) - rest.reduce((sum, b) => sum + b.said, 0));
  for (const b of rest) {
    b.min = b.said || (open === 1 ? room : Math.min(room - (open - 1) * LEAST, Math.max(LEAST, Math.ceil(room / open / 5) * 5)));
    if (!b.said) { room -= b.min; open -= 1; }
    b.from = from; from = end(b);
  }
  plan.blocks.push(...rest);
  return from;
}
let times;
/** The times in the name of a block: [when, 1 for its end or 0 for its start]. */
const pins = ({ title }) => { const [a, z] = CLOCK.test(title) ? times(title).map(Number) : []; return z ? [[a, 0], [z, 1]] : a ? [[a, +ENDS.test(title)]] : []; };
/** Lays the blocks from number k on, from a moment. One with a time of day begins or ends then if there is room, after free time (gap). free: not the next one. */
function lay(k, from, free = false) {
  const rest = plan.blocks.splice(k).filter((b) => !b.gap), need = (n) => rest.slice(0, n).reduce((sum, b) => sum + (b.said || LEAST), 0) * MIN, at = new Map(rest.map((b, i) => [b, pins(b).filter(([, ends]) => (ends ? !b.said : !free || i))]));
  for (;;) {
    let hit;
    const i = rest.findIndex((b, n) => (hit = at.get(b).find(([t, ends]) => t > from && t <= plan.until && t - from >= need(n + ends))));
    if (i < 0) return void share(rest, from, plan.until);
    const [t, ends] = hit, own = at.get(rest[i]); own.splice(0, own.indexOf(hit) + 1);
    from = share(rest.splice(0, i + ends), from, t);
    const min = mins(t - from);
    if (min >= LEAST && plan.blocks.length + rest.length < MOST) { plan.blocks.push({ title: w.gap, said: min, from, min, gap: true }); from = t; }
  }
}
/** "Report from six to seven, emails" at five: what has no time goes into the free hour before. */
function intoGap() {
  const all = plan.blocks, last = all.findLastIndex((b) => pins(b)[0]) + 1, gap = all.findIndex((b) => b.gap), tail = all.slice(last);
  if (planEnd() > plan.until && tail.reduce((n, b) => n - (b.said || 15), all[gap]?.min) >= 0) all.splice(gap, MOST, ...tail, ...all.slice(gap + 1, last));
}
/** The kept plan: what is sound stays. Nothing is saved here. */
function keptPlan(g) {
  const k = { ...g.load('plan') }, time = (t) => (typeof t === 'number' && t > 1e12 && t < 1e13 ? t : 0), count = (n) => (Number.isInteger(n) && n > 0 && n <= 1e5 ? n : 0);
  const sound = (list) => (Array.isArray(list) ? list : []).filter((b) => typeof b?.title === 'string' && b.title.trim()), begin = time(k.begin), blocks = sound(k.blocks), { last } = k;
  blocks.forEach((b, i) => {
    const before = blocks[i - 1];
    b.said = count(b.said); b.was &&= time(b.was); if (b.whole && !count(b.whole)) delete b.whole;
    b.from = time(b.from) || (before ? end(before) : begin); if (b.min !== 0) b.min = count(b.min) || b.said || LEAST;
    if (before && k.blocks.length > blocks.length && end(before) < b.from) before.min = mins(b.from - before.from); // dropped one
  });
  return { blocks, begin, until: time(k.until) || begin && begin + SPAN * MIN, at: time(k.at) || ms(g), last: Array.isArray(last?.items) ? { items: sound(last.items).map((b) => ({ title: b.title, said: count(b.said) })), ended: time(last.ended), waited: last.waited === true } : null };
}
/** 'ask' (no plan), 'draft', 'run' or 'done'. An old one is put aside. */
function phase(g) {
  const now = ms(g), gone = mins(Math.max(seen, plan.at) - now) * MIN;
  seen = now;
  if (gone > 0 && plan.blocks.length) { // clock put back: the time left stays
    plan.begin &&= plan.begin - gone; plan.until -= gone;
    for (const b of plan.blocks) { b.from -= gone; if (b.was) b.was -= gone; }
    changed(g);
  }
  const { blocks, begin } = plan;
  if (!blocks.length) return 'ask';
  const over = begin ? planEnd() : plan.at;
  if (now > over + OLD) { putAside(g, begin ? over : 0, !begin); return 'ask'; }
  if (!begin) { plan.until = minute(g) + SPAN * MIN; lay(0, minute(g)); return 'draft'; }
  return now < over ? 'run' : 'done';
}
function putAside(g, ended, waited = false) {
  plan = empty({ items: plan.blocks.filter((b) => !b.part && !b.gap).map(({ title, said, whole }) => ({ title, said: whole ?? said })), ended, waited });
  view = 'main'; pick = 'go'; g.save('plan', plan); remind(g);
}
function changed(g) { plan.at = ms(g); g.save('plan', plan); remind(g); }
/** Tells the wearer at the end of each block. CanUEven takes 300 such calls in ten minutes: near that the old ones stay, and tick tries again. */
let calls = [], set = '', again = 0, left = null;
function leave(g) {
  const now = ms(g), all = plan.begin ? plan.blocks.filter((b) => end(b) > now).map((b) => ({ text: fill(w.home, { b: short(b.title, 10), t: clock(end(b)) }), until: end(b) })) : [], key = JSON.stringify(all), [first, ...then] = all;
  if (key === left) return;
  left = key;
  try { if (first) g.home(first.text, first.until, then); else g.home(null); } catch { /* changed too often: the line stays as it was */ }
}
function remind(g) {
  const now = ms(g), first = nowAt(g), all = plan.begin ? plan.blocks.flatMap((b, i) => { const next = plan.blocks[i + 1]; return i >= first && end(b) > now ? [[end(b), next ? fill(w.remind, { b: next.title, t: long(next.min) }) : w.remindDone]] : []; }) : [], key = JSON.stringify(all);
  again = 0; leave(g);
  if (key === set) return;
  calls = calls.filter((t) => Math.abs(now - t) < 10.5 * MIN);
  try {
    if (calls.length + 1 + all.length > (all.length ? 280 : 300)) throw new Error('later'); // the last twenty are for calling off
    calls.push(now); g.remind(null);
    for (const [t, words] of all) { calls.push(now); g.remind(t, words); }
    set = key;
  } catch { again = now + 10000; }
}

// ---- drawing
// ---- The numbers every screen of CanUEven is drawn with (glassapps/api.md, "One set of numbers"). The same lines stand in each app for work.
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
let clock = String; // g.time, the way the phone writes it
const long = (m) => fill(m < 60 ? w.min : m % 60 ? w.both : w.hour, { h: Math.floor(m / 60), m: w === EN && m > 59 ? String(m % 60).padStart(2, '0') : m % 60 });
const short = (s, most) => { let n = 0; const kept = [...s].filter((c) => (n += c > '\u2e7f' ? 1 : 0.56) <= most).join(''); return kept === s ? s : `${kept.trim()}...`; };
const head_ = (g, count = '') => D.top(`${w.plan}${count ? `   ${count}` : ''}`, clock(ms(g)));
/** The two hours as a bar in parts, longer when more was said: the chosen part is bright, what is over is hardly seen. */
function bar(g, chosen, running) {
  const { blocks } = plan, now = minute(g), from = running ? plan.begin : now, until = running ? plan.until : from + SPAN * MIN, to = Math.max(until, planEnd()), x = (t) => Math.round(20 + 536 * Math.max(0, Math.min(1, (t - from) / (to - from))));
  const line = (a, b, light) => ({ path: [a, 206, Math.max(a + 1, b), 206], line: light, width: 8 }), shapes = [];
  blocks.forEach((b, i) => {
    const l = x(b.from) + (i ? 7 : 0), far = x(end(b)) - (i < blocks.length - 1 || end(b) < to ? 7 : 0), gone = running ? Math.min(far, x(now)) : 0;
    if (gone > l) shapes.push(line(l, gone, 1));
    if (far > gone) shapes.push(line(Math.max(l, gone), far, i === chosen ? 15 : 4));
  });
  if (to > until) { // here the two hours end
    const at = x(until); shapes.push({ path: [at, 192, at, 220], line: 15, width: 3 });
    if (at > 150 && at < 430) shapes.push(D.T(clock(until), at, 234, 20, { align: 'center' }));
  } else if (planEnd() < to) shapes.push(line(x(planEnd()) + 7, 556, 1));
  return [...shapes, D.quiet(clock(from), 16, 234, 20), D.quiet(clock(to), 560, 234, 20, { align: 'right' })];
}
function askScreen(g) {
  const { last } = plan, old = !last ? '' : last.waited ? w.waited : !last.ended || last.ended > ms(g) ? '' : new Date(last.ended).toDateString() === g.now().toDateString() ? fill(w.ended, { t: clock(last.ended) }) : w.older;
  const shapes = [...head_(g), ...D.sign('speech', w.ask.replace('\n', w === EN ? ' ' : ''), note || old || w.like)];
  return { shapes, bottom: last?.items.length ? w.keysAskAgain : w.keysAsk, words: `${w.ask.replace('\n', w === EN ? ' ' : '，')}\n${note || old || w.like}` };
}
const stays = (g, b) => Math.max(1, Math.min(b.min, Math.ceil((end(b) - ms(g)) / MIN)));
function rows(g, running) {
  const first = running ? nowAt(g) : 0, blocks = plan.blocks.map((_, i) => ({ is: 'block', i })).slice(first);
  return [{ is: 'go' }, ...blocks, { is: 'more' }, { is: 'anew' }];
}
const framed = (all) => all.find((r) => (r.is === 'block' ? plan.blocks[r.i] : r.is) === pick) ?? all[0];
const frame = (r) => { pick = r.is === 'block' ? plan.blocks[r.i] : r.is; };
function listScreen(g, running) {
  const all = rows(g, running), on = framed(all), it = plan.blocks[on.i], blocks = all.filter((r) => r.is === 'block'), from = running ? plan.begin : minute(g);
  const sum = mins(planEnd() - from), spare = SPAN - sum, head = note || (running ? fill(w.ends, { t: clock(planEnd()) }) : spare < 0 ? fill(w.over, { a: long(sum), t: long(-spare) }) : spare ? fill(w.free, { t: long(spare) }) : w.next);
  const loud = note || (spare < 0 && !running), dot = (on, x, y) => ({ circle: [x, y, 8], line: on ? 15 : 4, width: 3, ...(on ? { fill: 15 } : {}) });
  const two = blocks.length > 4, wide = two ? 264 : 544, now = running ? plan.blocks[nowAt(g)] : null, much = (b) => { const m = b === now ? stays(g, b) : b.min, t = two ? fill(w.min, { m }) : long(m); return b === now ? fill(w.stays, { t }) : t; };
  const roomFor = (b) => Math.round(wide - 40 - D.wide(much(b), 20)), cut = it && !note && D.wide(it.title, 20) > roomFor(it); // a name that is cut in the list stands whole at the top
  const shapes = [cut || !loud ? D.quiet(cut ? it.title : head, 16, 18, 20, { room: 430 }) : D.T(head, 16, 18, 20, { room: 430 }), D.quiet(clock(ms(g)), 560, 18, 20, { align: 'right' })];
  all.filter((r) => r.is !== 'block').forEach(({ is }, i) => { const chosen = on.is === is, x = 16 + i * 188, name = is === 'go' ? (running ? w.goOn : w.start) : w[is]; shapes.push(dot(chosen, x + 12, 58), (chosen ? D.T : D.quiet)(name, x + 32, 58, 24, { bold: chosen, room: 148 })); });
  blocks.forEach((r, k) => {
    const b = plan.blocks[r.i], x = 16 + (k > 3 ? 280 : 0), y = 98 + (k % 4) * 27, chosen = r === on, make = chosen ? D.T : D.quiet;
    shapes.push(...(b.gap ? [] : [dot(chosen, x + 12, y)]), make(b.title, x + 32, y, 20, { bold: chosen, room: roomFor(b) }), make(much(b), x + wide, y, 20, { bold: chosen, align: 'right' }));
  });
  shapes.push(...bar(g, it ? on.i : running ? nowAt(g) : -1, running));
  const go = on.is === 'go' || (running && it === now), bottom = go ? (running ? w.keysGoOn : w.keysStart) : ((it ? (running ? w.keysNow : on.i ? w.keysFirst : '') : on.is === 'more' ? w.keysAsk : w.keysAnew) + w.keysMove).trim();
  return { shapes, bottom, words: `${head}\n${it ? `> ${short(it.title, 18)}, ${much(it)}` : short(blocks.map((r) => `${short(plan.blocks[r.i].title, 11)} ${long(plan.blocks[r.i].min)}`).join(', '), 88)}` };
}
const inRing = (icon) => [...D.ring(1), { icon, at: [108, 138], size: 88, width: 6 }];
/** Just begun: its name is the news, and the one before can still go on. */
const isNew = (g) => { const i = nowAt(g); return i > 0 && ms(g) - plan.blocks[i].from < 1.5 * MIN && !plan.blocks[i].seen; };
/** A block has just ended by itself: a "done" now was meant for it. */
const justOver = (g, b, ago = b && ms(g) - end(b)) => ago >= 0 && ago < 3000 && !b.was;
/** The large ring is how much of this block is left. A block that has just begun has a bell in it. */
function runScreen(g) {
  const i = nowAt(g), b = plan.blocks[i], next = plan.blocks[i + 1], m = stays(g, b), left = long(m), ends = fill(w.until, { t: clock(end(b)) }), lasts = `${long(b.min)}${w.comma}${ends}`, big = w === EN ? `${left} ${w.left}` : `${w.left}${left}`, count = `${i + 1}/${plan.blocks.length}`;
  if (isNew(g)) return {
    shapes: [...head_(g, count), ...inRing('bell'), ...D.beside(b.title, [lasts])],
    bottom: justOver(g, plan.blocks[i - 1]) ? w.keysSoon : w.keysNew, words: `${w.now}: ${short(b.title, 15)}\n${lasts}`,
  };
  const small = fill(next ? w.then : w.last, { t: clock(end(b)), b: next?.title });
  return {
    shapes: [...head_(g, count), ...D.ring(m / b.min), ...D.middle(m < 60 ? m : left, m < 60 ? w.unit : w.left), ...D.beside(b.title, [ends, next ? { text: fill(w.thenOnly, { b: next.title }), most: 3 } : w.lastOnly])],
    bottom: w.keysRun, words: `${big}\n${b.title}\n${short(small, 40)}`,
  };
}
function doneScreen(g) {
  const early = plan.blocks.at(-1).was, head = early ? w.done : w.up, more = note || (plan.until > ms(g) + MIN ? fill(w.freeUntil, { t: clock(plan.until) }) : early ? '' : w.upSay);
  return { shapes: [...head_(g), ...inRing(early ? 'check' : 'bell'), ...D.beside(head, [more])], bottom: justOver(g, plan.blocks.at(-1)) ? w.keysOver : w.keysDone, words: more ? `${head}\n${more}` : head };
}
/** Draws only another picture than before: tick asks every second. */
function draw(g) {
  const at = phase(g);
  if (at === 'done' || at === 'ask') view = 'main';
  const p = at === 'ask' ? askScreen(g) : at === 'draft' ? listScreen(g, false) : at === 'done' ? doneScreen(g) : view === 'list' ? listScreen(g, true) : runScreen(g), key = JSON.stringify(p);
  if (key !== shown) { shown = key; g.draw(p); }
}

// ---- touches
const NEVER = /^(?:cancel|never ?mind|stop|forget it|算了|取消|[没沒]事了?|不[用要]了)[\s.!。！]*$/i, OVER = /^(?:start (?:over|again)|重[来來]|重新[开開]始)[\s.!。！]*$/i;
// words around the name of a block when its minutes are changed, or it is taken off
const HEAD = /^(?:make|set|put|change|extend|lengthen|shorten|reduce|cut|take|remove|add|more|by|to|for|off|from|on)\s+|^(?:[把将將给給]|再?加)/i, TAIL = /(?:^|\s+)(?:longer|more|extra|shorter|less|instead|only|just|by|to)$|(?:只要?|[改加减減变變换換调調][到成为為]|再?(?:加|多|延[长長])|[缩縮]?短|[减減]?少|[减減])$/i;
const MORE = /longer|more|extra|extend|lengthen|add|加|多|延/i, LESS = /shorte|less|reduce|cut|take|remove|[短少减減]/i;
const OFF = /^(?:no more|no|remove|delete|drop|skip|cancel|take off|cross off)\s+(.+)$|^(?:不[要用]|[去删刪]掉|取消)(.+?)了?$|^不(.+)了$/i;
const ADD = /^add\s+(?!.*\bto\b)|^加(?![班油急入热熱密强強快固盖蓋湿濕工仓倉拿])/i;
/** The block meant by a name. Its end is enough when that fits one block: "the report" is "Write the report". */
function known(there, title) {
  const bare = (s) => s.toLowerCase().replace(/^(?:the|my|some|go for an?|take an?|have an?) /, ''), name = bare(title), gap = han(name) ? '' : ' ';
  const all = name ? there.filter((b) => (gap + bare(b.title)).endsWith(gap + name)) : [];
  return all.find((b) => bare(b.title) === name) ?? (all.length === 1 ? all[0] : undefined);
}
/** One piece: { what: 'remove', 'set', 'more', 'less' or 'again', block, minutes }, or { text } for something new. last: the piece before, its verb still counts.
 * null: meant for a block that is not there. over: the blocks that are behind. More of one of them is a new block of just those minutes. */
function read(there, piece, last, by = '', over = []) {
  let s = piece.trim().replace(/^(?:(?:and|then|please|can you|could you)\s+|[请請]|[帮幫]我)+/i, '').replace(/\s*(?:\bplease|吧)$/i, '');
  if (!s) return { text: '' };
  if (!/</.test(s)) s = s.replace(re(`(?<!\\bby)(?:\\s|^)${NUM}(?=(?: (?:longer|shorter|more|less))?$|\\s+to\\s)`, 'i'), (all, n) => (value(n) < 5 ? all : mark(value(n)))).replace(/(?<=[到加多少减減成])\d+$/, mark); // "the report by 5" is a time of day
  s = s.replace(/\s+/g, ' ').trim().replace(/\banother (?=<)/i, 'more ');
  const time = s.match(/ ?<(\d+)> ?/), minutes = Number(time?.[1] ?? 0);
  let name = s.replace(/ ?<\d+> ?/, ' ').trim(), what = '', block, done;
  if (time) {
    for (let m; !(block = known(there, name)) && !(done = known(over, name)) && (m = name.match(TAIL) ?? name.match(HEAD)); name = name.replace(m[0], '').trim()) what ||= MORE.test(m[0]) ? 'more' : LESS.test(m[0]) ? 'less' : '';
    if (/(?:\bto|[到成为為]) ?</.test(s)) what = 'set'; else what ||= (/^<\d+> (?:to|for|off|from)\b/i.test(s) && last?.minutes && last.what) || 'set';
    if (block && !/<.*</.test(s)) return { what, block, minutes };
    if (done && what === 'more' && !/<.*</.test(s)) return { what: 'again', block: done, minutes };
    return ADD.test(s) && name ? { add: true, text: `${name} <${minutes}>` } : { text: piece };
  }
  const off = s.match(OFF)?.slice(1).find(Boolean), fresh = s.replace(ADD, ''), listed = /^[和、]$/.test(by), goesOn = last?.what === 'remove' && (!last.no || listed) && !/\bthen\b|然[后後]/i.test(by + piece);
  if (off ?? (goesOn && (listed || !begins(name)))) block = known(there, off ?? name);
  if (block) return { what: 'remove', block, no: /^(?:no|不)/i.test(off ? s : '') };
  if (fresh !== s) return { add: true, text: fresh };
  return !off && goesOn && !begins(name) && /and|[和、]/i.test(by) ? null : { text: piece };
}
/** A correction: { fixes, rest, added }; null: all of it is new. */
function correction(there, words, over) {
  const s = words.replace(/ more (min(?:ute)?s?)\b/i, ' $1 more').replace(/\btake (?!off)(.+) off(?=[.!]?$)/i, 'remove $1').replace(/[把将將]?([^,，。]+?)(?:[去删刪]掉|取消|不要了)(?=$|[,，。])/, '去掉$1');
  const bits = markTimes(clocks(s)).split(/([,;!?\n，；。！？、]+|\.(?!\d)|\s+(?:and|then)\s+|和|然[后後])/i), fixes = [];
  let last = null, rest = '', added = '', plain = false;
  for (let i = 0, j; i < bits.length; i = j + 2) {
    const by = bits[i - 1]; // "skip the walk, write the report" takes off one, 去掉散步和写报告 both
    let one;
    for (j = bits.length - 1; j > i && !(one = read(there, bits.slice(i, j + 1).join(''), last, by, over))?.block; j -= 2); // the longest first: a name can have an "and" in it
    if (j === i) one = bits[i].trim() ? read(there, bits[i], last, by, over) : { text: '' };
    if (!one) return null;
    const text = (by ?? '') + one.text;
    if (one.block) fixes.push(one); else if (one.add || last?.add) added += text; else rest += text;
    plain ||= Boolean(one.text) && !one.add;
    if (one.block || one.text) last = one.block || one.add || !last?.add ? one : last;
  }
  return fixes.length || !plain ? { fixes, rest, added } : null;
}

async function speak(g) {
  busy = true; note = '';
  let said = null;
  try { said = String(await g.listen(plan.blocks.length && phase(g) !== 'done' ? w.hintMore : w.hint) ?? '').trim(); if (!said) note = w.nothing; } catch { note = w.failed; }
  busy = false; shown = ''; // the question of the glasses stood over the picture
  if (OVER.test(said ?? '')) { if (open(g).length) putAside(g, 0); } else if (said && !NEVER.test(said)) add(g, said);
  draw(g);
}
/** The blocks that words can change. */
const open = (g) => (['draft', 'run'].includes(phase(g)) ? plan.blocks.slice(plan.begin && nowAt(g)).filter((b) => !b.gap) : []);
function add(g, words) {
  const there = open(g), running = phase(g) === 'run', now = running ? nowAt(g) : -1, off = new Set();
  const minutes = (b, n) => { b.said = Math.max(1, Math.min(720, n)); if (running && b === plan.blocks[now]) b.min = Math.max(b.said, Math.floor((ms(g) - b.from) / MIN) + 1); };
  const over = running ? plan.blocks.slice(0, now) : phase(g) === 'done' ? plan.blocks : [];
  const { fixes, rest, added } = correction(there, words, over) ?? { fixes: [], rest: words, added: '' }, fresh = [];
  for (const { what, block, minutes: n } of fixes) if (what === 'again') fresh.push({ title: block.title, said: n }); else if (what === 'remove') off.add(block); else minutes(block, what === 'set' ? n : block.min + (what === 'more' ? n : -n));
  const news = understand(rest), count = news.length;
  [...news, ...understand(added)].forEach(({ title, said }, i) => {
    const old = said && i < count && known(there, title); // said again with other minutes: those count
    if (old) minutes(old, said); else fresh.push({ title, said });
  });
  if (!fixes.length && !count && !fresh.length) { note = w.what; return; }
  if (!there.length) { if (!fresh.length) return; plan = empty(plan.last, ms(g)); }
  const room = MOST - there.length + off.size - (plan.blocks[now]?.gap ? 1 : 0);
  if (fresh.length > room) note = fill(w.full, { n: MOST });
  plan.blocks.push(...fresh.slice(0, room));
  if (running) lay(now + 1, end(plan.blocks[now])); else { phase(g); if (!CUTS.test(words)) intoGap(); phase(g); }
  const late = plan.blocks.slice(now + 1).find((b) => !off.has(b) && pins(b).some(([t, ends]) => t - ms(g) < 360 * MIN && (ends ? end(b) - t : Math.abs(b.from - t)) >= LEAST * MIN));
  if (late) note ||= fill(w.missed, { b: late.title });
  pick = 'go'; changed(g);
  for (const b of off) if (plan.blocks.includes(b)) takeOff(g, plan.blocks.indexOf(b));
}
/** This one now, the block of now behind it with the minutes it has left. */
function doNow(g, i) {
  const all = plan.blocks, m = minute(g), k = nowAt(g), on = all[k], it = all[i], gone = mins(m - on.from);
  all.splice(i, 1);
  if (gone) {
    all.splice(k, 0, { title: on.title, said: gone, min: gone, from: on.from, was: end(on), part: true });
    on.whole ??= on.said; on.said = on.min -= gone;
  }
  const at = gone ? k + 1 : k, before = all[at - 1];
  all.splice(at, 0, it); it.seen = true; delete on.seen;
  let from = m;
  if (before?.part && before.title === it.title) { all.splice(at - 1, 1); it.said = it.min += before.min; from = before.from; }
  for (const b of all.slice(all.indexOf(it))) { b.from = from; from = end(b); }
  const next = all.indexOf(it) + 1;
  if (all.slice(next).some((b) => b.gap || pins(b).length)) lay(next, end(it));
  changed(g);
}
function takeOff(g, i) {
  const all = plan.blocks, running = plan.begin > 0, now = running ? nowAt(g) : -1;
  if (all.filter((b) => !b.gap).length === 1) { putAside(g, 0); return; }
  all.splice(i, 1);
  if (running && i === now && i === all.length) all[i - 1].was = end(all[i - 1]); // it was the last one: all done
  else if (running && i !== now) lay(now + 1, end(all[now])); else lay(Math.max(0, now), minute(g));
  changed(g);
}
/** The block before goes on, until its own end or for five minutes. */
function back(g, i) {
  const b = plan.blocks[i], to = Math.max(b.was ?? 0, minute(g) + 5 * MIN);
  b.min = mins(to - b.from); delete b.was; b.seen = true; // seen: show its time, not its name as news
  for (const x of plan.blocks.slice(i + 1)) delete x.seen;
  lay(i + 1, to); changed(g);
}
async function use(g, what, at) {
  touched = ms(g);
  const runs = at === 'run' && view === 'main';
  if (what === 'tap' && ((runs && Math.abs(touched - came) < 1000) || ((at === 'done' || runs) && justOver(g, runs ? plan.blocks[nowAt(g) - 1] : plan.blocks.at(-1))))) return draw(g);
  if (what === 'tap' && (at === 'ask' || at === 'done')) return speak(g);
  note = '';
  if (at === 'ask') {
    if (what !== 'up' || !plan.last?.items.length) return;
    plan = { ...plan, blocks: plan.last.items.map((b) => ({ ...b })), at: ms(g) }; pick = 'go'; phase(g); changed(g);
  } else if (at === 'done') { if (what === 'up') back(g, plan.blocks.length - 1); }
  else if (at === 'draft' || view === 'list') {
    const all = rows(g, at === 'run').filter((r) => !plan.blocks[r.i]?.gap), on = framed(all);
    if (what !== 'tap') { frame(all[(all.indexOf(on) + (what === 'down' ? 1 : all.length - 1)) % all.length]); plan.at = Math.max(plan.at, at === 'draft' ? ms(g) : 0); }
    else if (on.is === 'more') return speak(g);
    else if (on.is === 'block' && at === 'draft') { if (on.i) { frame(on); plan.blocks.unshift(...plan.blocks.splice(on.i, 1)); lay(0, minute(g)); changed(g); } }
    else if (on.is === 'block') { if (on.i !== nowAt(g)) doNow(g, on.i); view = 'main'; came = ms(g); }
    else if (on.is === 'anew') putAside(g, 0);
    else { if (at === 'draft') { plan.begin = minute(g); changed(g); } view = 'main'; came = ms(g); }
  } else {
    const i = nowAt(g), b = plan.blocks[i];
    if (what === 'down') { view = 'list'; pick = 'go'; }
    else if (what === 'up' && isNew(g)) back(g, i - 1);
    else if (what === 'up') { b.min += 5; b.seen = true; lay(i + 1, end(b)); changed(g); }
    else { b.was = end(b); b.min = Math.max(0, mins(minute(g) - b.from)); lay(i + 1, minute(g), b.gap); changed(g); }
  }
  draw(g);
}
// ---- said while the app is closed
/** "Plan a trip to Rome" is not meant: it takes two things, minutes, and an order. */
function planned(t) {
  const all = understand(t), sum = all.reduce((n, b) => n + b.said, 0);
  return all.length > 1 && sum && sum <= SPAN && (/\bthen\b|然[后後]|再/i.test(t) || all.every((b) => b.said));
}
async function answer(g, { ask, say, text: t, number: n }) {
  load(g);
  const there = open(g);
  if (!t || ask) {   // ask: also after an undo
    if (ask ? !plan.blocks.length : !there.length) return false;
    if (!ask && !plan.begin) await use(g, 'tap', 'draft'); else draw(g);
    return true;
  }
  if (/^(?:skip|\(take|跳|把)|more|分/.test(say)) {
    const words = n ? `${t}加${n}分钟` : say[0] === 'g' ? `${t} minutes more` : `skip ${t}`, c = correction(there, words);
    if (!c?.fixes.length || /[^\s,]/.test(c.rest + c.added)) return false;
    add(g, words); note = c.fixes.map(({ what, block: b }) => (what === 'remove' ? fill(w.gone, { b: b.title }) : `${b.title}${w.comma}${long(b.min)}`)).join(w.comma);
  } else {
    if (/^(?:plan|\(计)/.test(say) && !planned(t)) return false;
    add(g, t);
    if (note === w.what) return false;
  }
  view = 'list'; draw(g);
  return note || true;
}
const touch = (what) => async (g) => { if (!busy) await use(g, what, phase(g)); };
function load(g) {
  clock = (t) => g.time(t); times = (t) => g.parts(t).times;
  w = g.lang === 'zh' ? ZH : g.lang === 'zh-Hant' ? HANT : EN;
  plan = keptPlan(g);
}
app({
  said: (g, _, found) => answer(g, found),
  start(g) {
    load(g);
    if (phase(g) === 'run') changed(g); // CanUEven may have been closed: its reminders are gone then
    draw(g);
  },
  tap: touch('tap'), up: touch('up'), down: touch('down'),
  tick(g) {
    if (busy) return;
    if (view === 'list' && ms(g) - touched > MIN) { view = 'main'; note = ''; } // time left counts
    if (again && ms(g) >= again) remind(g);
    draw(g);
  },
});
