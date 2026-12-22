// Time Plan: say what you want to do, and the next two hours become blocks. While they run, the time left in the block
// of now is the largest thing on the display. Minutes that were said are kept; blocks without minutes share what is left,
// again after every change. Everything is worked out from kept moments, so the plan goes on while the app is closed.
const EN = {
  ask: 'What do you\nwant to do?', like: 'Like: "email 20 minutes, then a walk, then write the report"', ended: 'Your last plan ended at {t}.', older: 'Your last plan was on another day.', waited: 'Your last plan was not started.',
  hint: 'What do you want to do? Like:\n"emails 20 minutes, then a walk"', hintMore: 'Say what to add, or "walk 40 minutes"', nothing: 'I heard nothing. Tap to try again.', failed: 'That did not work. Tap to try again.', what: 'I heard no activity. Tap to try again.', full: '{n} blocks are the most. The rest is left out.',
  start: 'Start', goOn: 'Go on', more: 'Say more', anew: 'Start over', next: 'Your next two hours', free: '{t} free at the end', over: '{a} in all: {t} more than two hours',
  now: 'NOW', left: 'left', until: 'until {t}', then: 'until {t}, then {b}', last: 'until {t}, the last block', done: 'All done', up: 'Time is up', upSay: 'That was the last block.', freeUntil: 'Free until {t}',
  keysAsk: 'Tap: talk', keysAskAgain: 'Tap: talk   Up: last plan again', keysStart: 'Tap: start   Swipe: change', keysGoOn: 'Tap: go on   Swipe: change', keysOff: 'Tap: take it off   Swipe: move', keysMore: 'Tap: talk   Swipe: move', keysAnew: 'Tap: start over   Swipe: move',
  keysRun: 'Tap: done   Up: 5 min more   Down: plan', keysNew: 'Tap: done   Up: back   Down: plan', keysSoon: 'Up: back   Down: plan', keysDone: 'Tap: new plan   Up: back', keysOver: 'Up: back',
  home: '{b} until {t}', remind: 'Now: {b}, {t}', remindDone: 'Time is up: that was your last block', min: '{m} min', hour: '{h} h', both: '{h} h {m}', comma: ', ',
};
const ZH = {
  ask: '接下来两小时\n想做什么？', like: '比如：“回邮件20分钟，然后散步，再写报告”', ended: '上一个计划在{t}结束了。', older: '上一个计划不是今天的。', waited: '上一个计划还没有开始。',
  hint: '你想做什么？比如：\n“回邮件20分钟，然后散步”', hintMore: '说要加什么，或者“散步40分钟”', nothing: '没有听到。轻点再试。', failed: '没有成功。轻点再试。', what: '没听出要做什么。轻点再试。', full: '最多{n}段，其余的没有加进去。',
  start: '开始', goOn: '继续', more: '再加', anew: '重来', next: '接下来的两小时', free: '最后还空{t}', over: '一共{a}，比两小时多{t}',
  now: '现在', left: '剩余', until: '到{t}', then: '到{t}，接着：{b}', last: '到{t}，最后一段', done: '都做完了', up: '时间到了', upSay: '这是最后一段。', freeUntil: '{t}之前都有空',
  keysAsk: '轻点：说话', keysAskAgain: '轻点：说话   上滑：再用上次的', keysStart: '轻点：开始   滑动：修改', keysGoOn: '轻点：继续   滑动：修改', keysOff: '轻点：去掉   滑动：移动', keysMore: '轻点：说话   滑动：移动', keysAnew: '轻点：重来   滑动：移动',
  keysRun: '轻点：做完   上滑：加5分   下滑：计划', keysNew: '轻点：做完   上滑：返回   下滑：计划', keysSoon: '上滑：返回   下滑：计划', keysDone: '轻点：新计划   上滑：返回', keysOver: '上滑：返回',
  home: '{b}，到{t}', remind: '现在：{b}，{t}', remindDone: '时间到了，这是最后一段', min: '{m}分钟', hour: '{h}小时', both: '{h}小时{m}分', comma: '，',
};
const HANT = {
  ask: '接下來兩小時\n想做什麼？', like: '比如：「回郵件20分鐘，然後散步，再寫報告」', ended: '上一個計畫在{t}結束了。', older: '上一個計畫不是今天的。', waited: '上一個計畫還沒有開始。',
  hint: '你想做什麼？比如：\n「回郵件20分鐘，然後散步」', hintMore: '說要加什麼，或者「散步40分鐘」', nothing: '沒有聽到。輕點再試。', failed: '沒有成功。輕點再試。', what: '沒聽出要做什麼。輕點再試。', full: '最多{n}段，其餘的沒有加進去。',
  start: '開始', goOn: '繼續', more: '再加', anew: '重來', next: '接下來的兩小時', free: '最後還空{t}', over: '一共{a}，比兩小時多{t}',
  now: '現在', left: '剩餘', until: '到{t}', then: '到{t}，接著：{b}', last: '到{t}，最後一段', done: '都做完了', up: '時間到了', upSay: '這是最後一段。', freeUntil: '{t}之前都有空',
  keysAsk: '輕點：說話', keysAskAgain: '輕點：說話   上滑：再用上次的', keysStart: '輕點：開始   滑動：修改', keysGoOn: '輕點：繼續   滑動：修改', keysOff: '輕點：去掉   滑動：移動', keysMore: '輕點：說話   滑動：移動', keysAnew: '輕點：重來   滑動：移動',
  keysRun: '輕點：做完   上滑：加5分   下滑：計畫', keysNew: '輕點：做完   上滑：返回   下滑：計畫', keysSoon: '上滑：返回   下滑：計畫', keysDone: '輕點：新計畫   上滑：返回', keysOver: '上滑：返回',
  home: '{b}，到{t}', remind: '現在：{b}，{t}', remindDone: '時間到了，這是最後一段', min: '{m}分鐘', hour: '{h}小時', both: '{h}小時{m}分', comma: '，',
};
const MIN = 60000, SPAN = 120, MOST = 8, LEAST = 5, OLD = 30 * MIN;         // OLD: after this a plan that is over, or was never started, is an old one
const fill = (s, o = {}) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
const list = (words) => new Set(words.split(' '));

// ---- from a sentence to blocks: every length of time becomes <minutes>, then the sentence is cut into things to do
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const NUM = `(\\d+(?:\\.\\d+)?|(?:${TENS.join('|')})(?:[ -](?:${ONES.slice(1, 10).join('|')}))?\\b|(?:${ONES.slice(1).reverse().join('|')})\\b)`, HOUR = '[ -]?(?:hours?|hrs?|h)\\b', MINUTE = '[ -]?(?:minutes?|mins?)\\b', ZNUM = '(\\d+(?:\\.\\d+)?|[一二两兩三四五六七八九十百]+)';
function value(s) {
  if (/^\d/.test(s)) return parseFloat(s);
  if (/^an?$/i.test(s)) return 1;
  if (/[a-z]/i.test(s)) return s.toLowerCase().split(/[ -]/).reduce((sum, x) => sum + (ONES.includes(x) ? ONES.indexOf(x) : (TENS.indexOf(x) + 2) * 10), 0);
  let sum = 0, digit = 0;
  for (const c of s) { if (c === '百') { sum += (digit || 1) * 100; digit = 0; } else if (c === '十') { sum += (digit || 1) * 10; digit = 0; } else digit = '零一二三四五六七八九'.indexOf(c.replace(/[两兩]/, '二')); }
  return sum + digit;
}
const mark = (n) => ` <${Math.max(1, Math.min(720, Math.round(n)))}> `;
function markTimes(text) {
  const to = (s, pattern, f) => s.replace(new RegExp(pattern, 'gi'), (_, ...m) => mark(f(...m))), A = NUM.replace('(', '(an?\\b|');
  let s = text.replace(/[’‘]/g, "'").replace(/\b(dr|mrs?|ms|st)\./gi, '$1').replace(/([钟鐘时時头頭半])左右/g, '$1').replace(/(\d)h(\d\d)\b/gi, '$1 hour $2 minutes').replace(/(?:剩下|剩余|剩餘|其余|其餘)的?(?:时间|時間)(?:用来|用來|用)?/g, '，').replace(/\b(?:a|one) hundred(?: and)?(?: (ten|twenty|thirty|forty|fifty))?(?=[ -]min)/gi, (_, n) => String(100 + (n ? value(n) : 0)))
    .replace(/\b(?:(?:in|for|over|during|within) )?(?:the|my) (?:next|coming) (?:(?:two|2|couple of) )?hours?\b/gi, ' ').replace(/(?:在|这|這)?(?:接下来|接下來|未来|未來|今后|今後)的?(?:这|這)?(?:[两兩二2][个個]?(?:小时|小時|钟头|鐘頭))?[里裡内內]?/g, ' ')
    .replace(/\b(?:for )?the rest(?: of (?:the|my) (?:time|two hours)(?: (?:is )?(?:for|on)\b)?| (?:is )?(?:for|on)\b)/gi, ' ')
    .replace(new RegExp(`${NUM}(?: to | or )${NUM}(?=${MINUTE})`, 'gi'), (_, a, b) => String(Math.max(value(a), value(b)))).replace(/\d+ ?[-–] ?(\d+)(?= ?min)/g, '$1').replace(new RegExp(`${ZNUM}(?:到|至|-)${ZNUM}(?=分[钟鐘])`, 'g'), (_, a, b) => String(Math.max(value(a), value(b))));
  s = to(s, `\\b(?:three|3)[ -]quarters of an hour\\b`, () => 45);
  s = to(s, `\\b${A}${HOUR},? and (a half|a quarter|three quarters)\\b`, (h, part) => value(h) * 60 + (/half/i.test(part) ? 30 : /three/i.test(part) ? 45 : 15));
  s = to(s, `\\b${NUM} and a (half|quarter)${HOUR}`, (h, part) => value(h) * 60 + (/half/i.test(part) ? 30 : 15));
  s = to(s, '\\b(?:a )?quarter(?: of)?(?: an)? hour\\b', () => 15);
  s = to(s, '\\b(?:a )?half(?: an?)?[ -]hour\\b', () => 30);
  s = to(s, `\\b${A}${HOUR}(?:,? and|,)? ${NUM}${MINUTE}`, (h, m) => value(h) * 60 + value(m));
  s = to(s, `\\b${A}${HOUR} ([1-5]\\d|fifteen|(?:twenty|thirty|forty|fifty)(?:[ -]five)?)\\b(?! (?:pages|questions|exercises|words)\\b)`, (h, m) => value(h) * 60 + value(m));       // "1 hour 30 report"
  s = to(s, `\\b${A}${HOUR}`, (h) => value(h) * 60);
  s = to(s, `\\b${NUM}${MINUTE}`, value);
  s = to(s, `${ZNUM}[个個]半(?:小时|小時|钟头|鐘頭|钟|鐘)`, (h) => value(h) * 60 + 30);
  s = to(s, `${ZNUM}[个個]?(?:小时|小時|钟头|鐘頭)(?:零|又)?${ZNUM}分[钟鐘]?`, (h, m) => value(h) * 60 + value(m));
  s = to(s, `${ZNUM}[个個]?(?:小时|小時|钟头|鐘頭)(半)?`, (h, half) => value(h) * 60 + (half ? 30 : 0));
  s = to(s, '半[个個]?(?:小时|小時|钟头|鐘頭)', () => 30);
  s = to(s, `${ZNUM}刻[钟鐘]`, (n) => value(n) * 15);
  return to(s, `${ZNUM}分(?:[钟鐘]|(?=$|[\\s,，。、]))`, value);
}

// words a thing to do begins with; the second list can be things as well ("the call"), so more has to follow them
const DOES = list('write answer reply finish buy send pay fix wash prepare feed learn read make tidy clean cook pack do go take get bake build bring change choose collect create cut decide drive eat edit fetch fill find have hoover install iron learn listen look meet meditate move organise organize paint pick play practise put relax repair return search sell set sew shave sit sleep solve start study talk think throw translate try tune vacuum visit wait watch write');
const MAYBE = list('call phone ring email mail text message book plan check review order practice work walk run water draft print update sort train exercise stretch swim shower rest nap sketch record test sign schedule file clear dust empty');
const EVENTS = list('walk break nap gym shower yoga workout run rest meditation stretching swim exercise bath jog piano guitar lunch dinner breakfast coffee tea snack'), FOOD = list('lunch dinner breakfast coffee tea snack');
const MANY = list('buy get bring');       // what follows these is often a list: "buy milk, bread and eggs"
const ALONE = list('relax eat cook run walk swim shower exercise rest nap meditate stretch train work study sleep jog email');
const wordsOf = (s) => s.toLowerCase().split(/\s+/).filter(Boolean);
const begins = (s) => { const [a, b] = wordsOf(s); return DOES.has(a) || (MAYBE.has(a) && Boolean(b)) || ZDO.test(s); };
const event = (s) => { const x = wordsOf(s).filter((v) => !/^(?:an?|some|my|the|short|quick|long|little)$/.test(v)); return x.length > 0 && x.length < 3 && (EVENTS.has(x[0]) || EVENTS.has(x.at(-1))) ? (FOOD.has(x.at(-1)) ? 2 : 1) : 0; };
const ZDO = /^(?:去|给|給|写|寫|回|打|买|買|做|看|读|讀|跑|散步|洗|整理|准备|準備|开会|開會|吃|喝|休息|练|練|学习|學習|复习|複習|收拾|打扫|打掃|发|發|订|訂|取|寄|付|遛|喂|餵|锻炼|鍛鍊|健身|睡|浇|澆|修|画|畫|弹|彈|冥想|拖地|扫地|掃地|做饭|做飯|完成|检查|檢查)/;

/** The bare name of a thing to do: without its minutes and without "I want to". */
function clean(part) {
  let t = part.replace(/(?:\b(?:for|about|around|maybe|roughly|spend|spending|takes?|needs?|(?<!\b(?:log|sign|check) )in|within|to|only|just)\s+)*(?:花|用|只要?|大概|大约|大約|差不多|各|每[个個])*\s*<\d+>\s*(?:each\b|左右|的)?/gi, ' ').replace(/[<>"“”「」]|[:：](?!\d)/g, ' ').replace(/\s+/g, ' ').trim(), before;
  do {
    before = t;
    t = t.replace(/^(?:i(?:'d|'ll|'m| will)?|we(?:'d|'ll|'re| will)?|want to|wanna|would like to|like to|need to|have to|have got to|got to|should|must|going to|gonna|my plan is|first of all|first(?! (?:aid|draft|version|part|half|chapter|page)\b)|then|and|so|well|okay?|um+|uh+|please|let me|let's|maybe|to|for|of|on|about|spend|also|an?)(?:\s+|$)/i, '')
      .replace(/(?:^|\s+)(?:for|about|around|of|on|takes?|and|please|each|first)$/i, '').replace(/^(?:我们|我們|我)?(?:想要|需要|打算)|^(?:我们|我們|我)(?:想|要|得)|^(?:我们|我們|我|首先|先(?![生进進前后後])|再(?![见見次])|嗯+|的|和(?=(?:给|給)?.?(?:写|寫|回|打|买|買|散|休|跑|洗)))/, '').replace(/(?:吧|的)$/, '').trim();
  } while (t !== before);
  if ([...t].length > 80) t = `${[...t].slice(0, 77).join('').replace(/ \S*$/, '')}...`;
  return /^(?:h+m+|yes|no|nothing|ok|uh|是|不|好)?$/i.test(t) || !/[\p{L}\p{N}]/u.test(t) ? '' : t[0].toUpperCase() + t.slice(1);
}
/** "write the report and the summary" is one thing, "write the report and call Sam" are two: is there something new to do after the "and"? */
function apart(left, right) {
  if (/>\s*$/.test(left) || /^\s*(?:(?:for|about|then|spend)\s+)*</.test(right)) return true;
  const a = clean(left), b = clean(right), first = wordsOf(a)[0], one = wordsOf(a).filter((x) => !/^(?:up|out|down)$/.test(x)).length < 2;
  if (!a || !b) return false;
  if (/^(?:ask|tell|say)\b|^\S+ (?:it|them|him|her|that)\b|\b(?:it|them|him)$/i.test(b)) return false;                // "call Sam and ask him"
  if (one && !ALONE.has(first) && !event(a) && (DOES.has(first) || MAYBE.has(first))) return false;                     // "read and answer mails"
  if (event(b)) return !(/^(?:make|cook|prepare|organi[sz]e|plan|order|buy|get)\b/i.test(a) || (event(a) === 2 && event(b) === 2));
  return begins(b) || (!begins(a) && wordsOf(a).length < 3 && wordsOf(b).length < 3 && !/[\u3400-\u9fff]/.test(a));
}
/** Spoken without a pause: "write the report answer mails call Sam". Cut before a word that can only begin something new. */
function runOn(s) {
  if (/[\u3400-\u9fff]/.test(s)) return /[和跟陪带帶帮幫]|^\s*(?:不|把|将|將|去掉|取消|删|刪)/.test(s) ? [s] : s.split(/(?<=[^\s去想要再先来來我一会會在出能给給]{2})(?=回(?:邮件|郵件|信|消息)|[给給][^给給]{1,6}打(?:电话|電話)|散步|休息|[买買写寫洗]|遛狗|跑步|做[饭飯])/);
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
/** "email <20> a walk <30>" and "<20> email <30> a walk": the minutes stand after the thing, or before it. */
function byTimes(s) {
  const ahead = !clean(s.split('<')[0].replace(/[花用]\s*$/, ''));
  return s.split(ahead ? /(?=[花用]\s*<)|(?<![花用]\s*)(?=<)/ : /(?<=>)(?!\s*(?:on|of|with|about|each|for|to|左右)(?:\s|$))/);
}
function understand(text) {
  let parts = [];
  const cuts = /[;!?\n。；！？]+|\.(?!\d)|\b(?:and )?(?:then|after that|afterwards|followed by|finally|lastly|plus|also|as well as|next(?! (?:week|month|year|time|\w+day)))\b|然后|然後|接着|接著|之后|之後|最后(?!一)|最後(?!一)|还有|還有|以及|再(?![见見次加])|(?<=[\u3400-\u9fff])\s+(?=[\u3400-\u9fff])(?!和)/i;
  for (const whole of markTimes(text).split(cuts)) whole.split(/[,，、]+/).forEach((s, i) => {
    // a number alone is minutes too: "email 20 and walk 30", but not "chapter 20"
    s = s.replace(new RegExp(`(\\S+) ${NUM}(?=\\s+and\\b|\\s*$)`, 'gi'), (all, before, n) => (value(n) < 5 || value(n) > 240 || />$|^(?:chapters?|pages?|room|part|number|exercises?|unit|lesson|task|questions?|step|version|from|between|to|at|by|before|after|till|until|and|level|bus|line|january|february|march|april|may|june|july|august|september|october|november|december|.*\d)$/i.test(before) ? all : before + mark(value(n))))
      .replace(new RegExp(`([\\u3400-\\u9fff])(?<![第到至点點和期零一二两兩三四五六七八九十百])${ZNUM}(?=\\s*$|\\s+[\\u3400-\\u9fff]|和)`, 'g'), (all, before, n) => (value(n) < (/\d/.test(n) ? 5 : 10) || value(n) > 240 ? all : before + mark(value(n))));
    const name = clean(s), before = parts.at(-1);
    if (i && name && before && !/</.test(before + s) && MANY.has(wordsOf(clean(before))[0]) && !begins(name.replace(/^and /i, '')) && !event(name) && !MAYBE.has(name.toLowerCase())) parts[parts.length - 1] += `, ${s.trim()}`;     // "buy milk, bread and eggs"
    else parts.push(s);
  });
  parts = parts.flatMap((s) => s.split(/(?:^|\s+)(?:and|&)\s+|(?<=[\u3400-\u9fff>]\s*)和(?=[\u3400-\u9fff<\s])/i).reduce((all, x) => { if (all.length && !apart(all.at(-1), x)) all[all.length - 1] += `${/[\u3400-\u9fff]/.test(x) ? '和' : ' and '}${x.trim()}`; else all.push(x); return all; }, []))
    .flatMap(byTimes).flatMap(runOn);
  const items = [];
  let waiting = 0, each = 0;
  for (const s of parts) {
    const said = Math.min(720, [...s.matchAll(/<(\d+)>/g)].reduce((sum, m) => sum + Number(m[1]), 0)), title = clean(s);
    if (/>\s*each\b|\beach\b.*<|(?:各|每[个個]).*</i.test(s)) each = said;
    if (title) { items.push({ title, said: said || waiting }); waiting = 0; } else if (said && items.length && !items.at(-1).said) items.at(-1).said = said; else if (said && !each) waiting = said;
  }
  return items.map((x) => ({ ...x, said: x.said || each }));
}

// ---- the plan
// blocks: [{ title, said (minutes, or 0), from (a moment), min, was (its end, when it was done early) }]; begin: 0 while it is only planned
// pick: what the frame in the list is on: 'go', 'more', 'anew' or a block. seen: the time of the last look, to notice a clock that was put back
let w, plan, view = 'main', pick = 'go', seen = 0, note = '', busy = false, touched = 0, shown = '';
const ms = (g) => g.now().getTime(), minute = (g) => Math.floor(ms(g) / MIN) * MIN;
const end = (b) => b.from + b.min * MIN;
const nowAt = (g) => Math.max(0, plan.blocks.findLastIndex((b) => b.from <= ms(g)));
/** Lays the blocks from number k on, one after the other from a moment. Those without said minutes share what is left of the two hours. */
function lay(k, from) {
  const rest = plan.blocks.slice(k), said = rest.reduce((sum, b) => sum + b.said, 0);
  let open = rest.filter((b) => !b.said).length, room = Math.max(open * LEAST, Math.round((plan.until - from) / MIN) - said);
  for (const b of rest) {
    b.min = b.said || (open === 1 ? room : Math.min(room - (open - 1) * LEAST, Math.max(LEAST, Math.ceil(room / open / 5) * 5)));
    if (!b.said) { room -= b.min; open -= 1; }
    b.from = from; from = end(b);
  }
}
/** Where the plan stands: 'ask' (there is none), 'draft', 'run' or 'done'. An old one is put aside, so that it never looks like one of today. */
function phase(g) {
  const now = ms(g), gone = Math.round((Math.max(seen, plan.at) - now) / MIN) * MIN;
  seen = now;
  if (gone > 0 && plan.blocks.length) {                                       // the clock was put back: the plan goes on with the time it had left
    plan.begin &&= plan.begin - gone; plan.until -= gone;
    for (const b of plan.blocks) { b.from -= gone; if (b.was) b.was -= gone; }
    changed(g);
  }
  const { blocks, begin } = plan;
  if (!blocks.length) return 'ask';
  const over = begin ? end(blocks.at(-1)) : plan.at;
  if (now > over + OLD) { putAside(g, begin ? over : 0, !begin); return 'ask'; }
  if (!begin) { plan.until = minute(g) + SPAN * MIN; lay(0, minute(g)); return 'draft'; }
  return now < over ? 'run' : 'done';
}
function putAside(g, ended, waited = false) {
  plan = { blocks: [], begin: 0, until: 0, at: 0, last: { items: plan.blocks.map(({ title, said }) => ({ title, said })), ended, waited } };
  view = 'main'; pick = 'go'; g.save('plan', plan); remind(g);
}
function changed(g) { plan.at = ms(g); g.save('plan', plan); remind(g); }
/** Tells the wearer at the end of each block, also when something else is on the display. CanUEven takes 300 such calls in ten minutes:
 * near that the old reminders stay until all the new ones can be set, and tick tries again. */
let calls = [], set = '', again = 0, left = null;
/** The first screen says what is on now, block after block, also while the app is closed. */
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
    if (calls.length + 1 + all.length > (all.length ? 280 : 300)) throw new Error('later');       // the last twenty are for calling off
    calls.push(now); g.remind(null);
    for (const [t, words] of all) { calls.push(now); g.remind(t, words); }
    set = key;
  } catch { again = now + 10000; }
}

// ---- drawing
const LEFT = 30, WIDE = 516;
let clock = String;                                                         // g.time, the way the phone writes it
const long = (m) => fill(m < 60 ? w.min : m % 60 ? w.both : w.hour, { h: Math.floor(m / 60), m: w === EN && m > 59 ? String(m % 60).padStart(2, '0') : m % 60 });
const text = (t, x, y, size, more) => ({ text: t, at: [x, y], size, room: WIDE, ...more });
const width = (s) => [...s].reduce((n, c) => n + (c > '\u2e7f' ? 1 : 0.56), 0);
const short = (s, most) => { let n = 0; const kept = [...s].filter((c) => (n += c > '\u2e7f' ? 1 : 0.56) <= most).join(''); return kept === s ? s : `${kept.trim()}...`; };
/** The two hours as a bar, longer when more was said. chosen: the bright block; past: how far it is gone. */
function bar(g, chosen, running) {
  const { blocks } = plan, now = minute(g), from = running ? plan.begin : now, until = running ? plan.until : from + SPAN * MIN, to = Math.max(until, blocks.length ? end(blocks.at(-1)) : 0), x = (t) => LEFT + WIDE * Math.max(0, Math.min(1, (t - from) / (to - from)));
  const shapes = [{ box: [LEFT, 190, WIDE, 28], round: 5, line: 3, width: 2 }];
  if (!blocks.length) for (const q of [1, 2, 3]) shapes.push({ path: [LEFT + (WIDE * q) / 4, 196, LEFT + (WIDE * q) / 4, 212], line: 4, width: 2 });
  blocks.forEach((b, i) => {
    const l = x(b.from) + 1, wide = x(end(b)) - l - 1, on = i === chosen, gone = running ? Math.min(wide, x(now) - l) : 0;
    if (wide < 3) return;
    shapes.push({ box: [l, 190, wide, 28], round: 5, fill: 0, line: on ? 15 : running && end(b) <= now ? 3 : 7, width: on ? 3 : 2 });
    if (gone > 6) shapes.push({ box: [l + 4, 194, gone - 5, 20], round: 3, fill: on ? 5 : 2 });
    if (wide > 24) shapes.push(text(String(i + 1), l + wide / 2, 204, 18, { align: 'center', bold: on, light: on ? 15 : running && end(b) <= now ? 5 : 9, room: 30 }));
  });
  if (to > until) {                                                             // here the two hours end
    const at = x(until);
    shapes.push({ path: [at, 180, at, 188], line: 14, width: 3 }, { path: [at, 220, at, 228], line: 14, width: 3 });
    if (at > 140 && at < 440) shapes.push(text(clock(until), at, 238, 18, { light: 14, align: 'center', room: 90 }));
  }
  shapes.push(text(clock(from), LEFT, 238, 18, { light: 9, room: 90 }), text(clock(to), LEFT + WIDE, 238, 18, { light: 9, align: 'right', room: 90 }));
  return shapes;
}
function askScreen(g) {
  const { last } = plan, old = !last ? '' : last.waited ? w.waited : !last.ended || last.ended > ms(g) ? '' : new Date(last.ended).toDateString() === g.now().toDateString() ? fill(w.ended, { t: clock(last.ended) }) : w.older;
  const shapes = [{ icon: 'speech', at: [78, 72], size: 86, width: 5 }, ...w.ask.split('\n').map((l, i) => text(l, 144, 48 + i * 48, 40, { bold: true, room: 402 })), text(note || old || w.like, LEFT, 152, 21, { light: note ? 14 : 10, lines: 2 }), ...bar(g, -1, false)];
  return { shapes, bottom: last?.items.length ? w.keysAskAgain : w.keysAsk, words: `${w.ask.replace('\n', w === EN ? ' ' : '，')}\n${note || old || w.like}` };
}
/** What can be chosen in the list: go, each block that is not over, say more, start over. */
function rows(g, running) {
  const first = running ? nowAt(g) : 0, blocks = plan.blocks.map((_, i) => ({ is: 'block', i })).slice(first);
  return [{ is: 'go' }, ...blocks, { is: 'more' }, { is: 'anew' }];
}
const framed = (all) => all.find((r) => (r.is === 'block' ? plan.blocks[r.i] : r.is) === pick) ?? all[0];
const frame = (r) => { pick = r.is === 'block' ? plan.blocks[r.i] : r.is; };
function listScreen(g, running) {
  const all = rows(g, running), on = framed(all), blocks = all.filter((r) => r.is === 'block'), from = running ? plan.begin : minute(g);
  const sum = Math.round((end(plan.blocks.at(-1)) - from) / MIN), spare = SPAN - sum, head = note || (spare < 0 ? fill(w.over, { a: long(sum), t: long(-spare) }) : spare ? fill(w.free, { t: long(spare) }) : w.next);
  const shapes = [];
  let x = LEFT;
  for (const { is } of all.filter((r) => r.is !== 'block')) {
    const chosen = on.is === is, name = is === 'go' ? (running ? w.goOn : w.start) : w[is], wide = is === 'go' ? 180 : 156;
    shapes.push({ box: [x, 12, wide, 36], round: 10, line: chosen ? 15 : 4, width: chosen ? 4 : 2 }, { icon: { go: 'play', more: 'speech', anew: 'cross' }[is], at: [x + 24, 30], size: 20, light: chosen ? 15 : 7 }, text(name, x + 44, 30, is === 'go' ? 26 : 20, { bold: chosen, light: chosen ? 15 : 8, room: wide - 50 }));
    x += wide + 12;
  }
  shapes.push(text(head, LEFT, 68, 20, { light: note || spare < 0 ? 14 : 9 }));
  const two = blocks.length > 4, size = two ? 20 : 22, wide = two ? 242 : WIDE, high = 25, much = (b) => (two ? fill(w.min, { m: b.min }) : long(b.min));
  if (on.is === 'block' && !note && width(plan.blocks[on.i].title) * size > (two ? 135 : 370)) shapes.at(-1).text = plan.blocks[on.i].title;      // a name that is cut in the list
  blocks.forEach((r, k) => {
    const b = plan.blocks[r.i], x0 = LEFT + (k > 3 ? 274 : 0), y = 96 + (k % 4) * high, chosen = r === on, light = chosen ? 15 : 12, room = two ? 74 : 110;
    if (chosen) shapes.push({ box: [x0 - 6, y - 12, wide + 12, 25], round: 6, line: 15, width: 2 });
    shapes.push(chosen ? { icon: 'cross', at: [x0 + 7, y], size: 18 } : text(String(r.i + 1), x0, y, size, { light: 7, room: 24 }), text(b.title, x0 + 26, y, size, { light, bold: chosen, room: wide - 30 - room }), text(much(b), x0 + wide, y, size, { light, align: 'right', room }));
  });
  shapes.push(...bar(g, on.is === 'block' ? on.i : running ? nowAt(g) : -1, running));
  const bottom = { go: running ? w.keysGoOn : w.keysStart, block: w.keysOff, more: w.keysMore, anew: w.keysAnew }[on.is];
  return { shapes, bottom, words: `${head}\n${on.is === 'block' ? `> ${short(plan.blocks[on.i].title, 18)}, ${long(plan.blocks[on.i].min)}` : short(blocks.map((r) => `${short(plan.blocks[r.i].title, 11)} ${long(plan.blocks[r.i].min)}`).join(', '), 88)}` };
}
/** A block that has just begun, after another one: its name is the news. The block before can still go on. */
const isNew = (g) => { const i = nowAt(g); return i > 0 && ms(g) - plan.blocks[i].from < 1.5 * MIN && !plan.blocks[i].seen; };
/** Just after a block ended by itself: a "done" that comes now was meant for that one. */
const justOver = (g, b) => Boolean(b) && !b.was && ms(g) >= end(b) && ms(g) - end(b) < 3000;
function runScreen(g) {
  const i = nowAt(g), b = plan.blocks[i], next = plan.blocks[i + 1], left = long(Math.max(1, Math.min(b.min, Math.ceil((end(b) - ms(g)) / MIN)))), many = width(b.title);
  if (isNew(g)) return {
    shapes: [{ icon: 'bell', at: [44, 32], size: 28 }, text(w.now, 68, 32, 24, { bold: true }), text(b.title, LEFT, 94, many > 17 ? 34 : 54, { bold: true, lines: many > 9 ? 2 : 1 }), text(`${long(b.min)}${w.comma}${fill(w.until, { t: clock(end(b)) })}`, LEFT, 160, 26, { light: 12 }), ...bar(g, i, true)],
    bottom: justOver(g, plan.blocks[i - 1]) ? w.keysSoon : w.keysNew, words: `${w.now}: ${short(b.title, 15)}\n${long(b.min)}${w.comma}${fill(w.until, { t: clock(end(b)) })}`,
  };
  const small = fill(next ? w.then : w.last, { t: clock(end(b)), b: next?.title });
  return {
    shapes: [text(b.title, LEFT, 34, many > 15 ? 22 : 32, { light: 13, lines: many > 21 ? 2 : 1 }), text(w === EN ? `${left} ${w.left}` : `${w.left}${left}`, LEFT, 110, w === EN && left.length < 7 ? 80 : 66, { bold: true }), text(small, LEFT, 167, 21, { light: 10 }), ...bar(g, i, true)],
    bottom: w.keysRun, words: `${w === EN ? `${left} ${w.left}` : `${w.left}${left}`}\n${b.title}\n${short(small, 40)}`,
  };
}
function doneScreen(g) {
  const early = plan.blocks.at(-1).was, head = early ? w.done : w.up, more = note || (plan.until > ms(g) + MIN ? fill(w.freeUntil, { t: clock(plan.until) }) : early ? '' : w.upSay);
  return { shapes: [{ circle: [96, 96, 58], line: 9, width: 5 }, { icon: early ? 'check' : 'bell', at: [96, 96], size: 72, width: 6 }, text(head, 186, 78, 56, { bold: true, room: 372 }), ...(more ? [text(more, 186, 134, 24, { light: 12, room: 372, lines: 2 })] : []), ...bar(g, -1, true)], bottom: justOver(g, plan.blocks.at(-1)) ? w.keysOver : w.keysDone, words: more ? `${head}\n${more}` : head };
}
/** Draws when the picture is another one than before, so that tick may ask for it every second. */
function draw(g) {
  const at = phase(g);
  if (at === 'done' || at === 'ask') view = 'main';
  const p = at === 'ask' ? askScreen(g) : at === 'draft' ? listScreen(g, false) : at === 'done' ? doneScreen(g) : view === 'list' ? listScreen(g, true) : runScreen(g), key = JSON.stringify(p);
  if (key !== shown) { shown = key; g.draw(p); }
}

// ---- touches
const NEVER = /^(?:cancel|never ?mind|stop|forget it|算了|取消|没事了?|沒事了?|不用了|不要了)[\s.!。！]*$/i, OVER = /^(?:start (?:over|again)|重来|重來|重新开始|重新開始)[\s.!。！]*$/i;
// The only sentences that change a block. Each has to fit from its first word to its last and to name a block that is there; anything else is a new thing to do.
// 1: longer, -1: shorter, 0: other minutes, 'off': take it off. Words that are things to do as well ("cancel the flight") need the whole name of the block.
const FIXES = [
  [1, /^(?:make )?(?<n>.+?) (?:by )?<(?<t>\d+)> (?:more|longer|extra)$|^(?:add )<(?<t2>\d+)> (?:more )?(?:to|for) (?<n2>.+)$|^<(?<t3>\d+)> more (?:to|for) (?<n3>.+)$|^(?:extend|lengthen) (?<n4>.+) by <(?<t4>\d+)>$/i],
  [-1, /^(?:make )?(?<n>.+?) (?:by )?<(?<t>\d+)> (?:less|shorter)$|^(?:take|cut) <(?<t2>\d+)> (?:off|from) (?<n2>.+)$|^(?:shorten|cut) (?<n3>.+) by <(?<t3>\d+)>$/i],
  [0, /^(?:(?:make|put|set) (?=(?:the|my) )|change |shorten |extend )(?<n>.+?)(?: to| only| just)* <(?<t>\d+)>(?: instead)?$|^(?<n2>.+) (?:only|just) <(?<t2>\d+)>$|^(?<n3>.+) <(?<t3>\d+)> (?:instead|only)$/i],
  ['off', /^(?:no|remove|take off|cross off) (?<n>.+)$|^take (?<n2>.+) off$|^(?:不要|去掉|删掉|刪掉)(?<n3>.+?)了?$|^不(?<n4>.+)了$|^(?:把|将|將)?(?<n5>.+)(?:去掉|删掉|刪掉|不要了)$/i],
  ['off', /^(?:cancel|delete|drop|skip) (?<n>.+)$|^取消(?<n2>.+)$|^(?:把|将|將)?(?<n3>.+)取消$/i, true],
  [1, /^(?:给|給|把|将|將)?(?<n>.+?)再?(?:加|多|延长|延長) ?<(?<t>\d+)>$/], [-1, /^(?:把|将|將)?(?<n>.+?)(?:减少?|減少?|少|缩短|縮短) ?<(?<t>\d+)>$/],
  [0, /^(?:把|将|將)?(?<n>.+?)(?:改成|改为|改為|改到|变成|變成|换成|換成|调到|調到|调成|調成|只要?) ?<(?<t>\d+)>$/],
];
/** { kind, blocks, min } when a part of a sentence is one of these, or null. */
function fix(there, part) {
  const s = markTimes(part.replace(/ more (min(?:ute)?s?)\b/i, ' $1 more')).replace(new RegExp(` to ${NUM}$`, 'i'), (_, n) => ` to${mark(value(n))}`).replace(/\s+/g, ' ').trim().replace(/^(?:and|then|please) /i, '');
  for (const [kind, form, whole] of FIXES) {
    const m = s.match(form)?.groups, get = (k) => Object.keys(m).filter((x) => x[0] === k).map((x) => m[x]).find(Boolean), name = m && get('n');
    if (!name) continue;
    const one = known(there, name, !whole), all = one ? [one] : kind === 'off' ? name.split(/ and |和/).map((x) => known(there, x, !whole)) : [undefined];
    if (all.every(Boolean)) return { kind, blocks: all, min: Number(get('t')) };
  }
  return null;
}
/** The block that is meant by a name; when it is corrected, a part of the name is enough: "the report" is "Write the report". */
function known(blocks, title, part) {
  const bare = (s) => s.toLowerCase().replace(/^(?:the|my|some|go for an?|take an?|have an?) /, ''), name = bare(title), all = blocks.filter((b) => (/[\u3400-\u9fff]/.test(name) ? b.title.endsWith(title) : ` ${bare(b.title)}`.endsWith(` ${name}`)));
  return blocks.find((b) => bare(b.title) === name) ?? (part && all.length === 1 ? all[0] : undefined);
}
async function speak(g) {
  busy = true; note = '';
  let said = null;
  try { said = String(await g.listen(plan.blocks.length && phase(g) !== 'done' ? w.hintMore : w.hint) ?? '').trim(); if (!said) note = w.nothing; } catch { note = w.failed; }
  busy = false; shown = '';                                                   // the question of the glasses stood over the picture
  if (OVER.test(said ?? '')) { if (['draft', 'run'].includes(phase(g))) putAside(g, 0); } else if (said && !NEVER.test(said)) add(g, said);
  draw(g);
}
/** What was said: corrections of blocks that are there, and new things to do. */
function add(g, words) {
  const at = phase(g), running = at === 'run', now = running ? nowAt(g) : -1, there = running || at === 'draft' ? plan.blocks.slice(Math.max(0, now)) : [], off = [];
  const minutes = (b, n) => { b.said = Math.max(1, Math.min(720, n)); if (running && b === plan.blocks[now]) b.min = Math.max(b.said, Math.floor((ms(g) - b.from) / MIN) + 1); };
  const rest = words.split(/([,;!?\n，；。！？、]+|\.(?!\d))/).map((part) => {
    const f = there.length ? fix(there, part) : null;
    if (f?.kind === 'off') off.push(...f.blocks); else if (f) minutes(f.blocks[0], f.kind ? f.blocks[0].min + f.kind * f.min : f.min);
    return f ? '' : part;
  }).join(''), fresh = [];
  for (const { title, said } of understand(rest)) {
    const old = said && known(there, title);                                  // said again with other minutes: those count
    if (old) minutes(old, said); else fresh.push({ title, said, from: 0, min: 0 });
  }
  if (rest === words && !understand(words).length) { note = w.what; return; }
  if (!there.length) { if (!fresh.length) return; plan = { blocks: [], begin: 0, until: 0, at: ms(g), last: plan.last }; }
  const room = MOST - there.length + off.length;
  if (fresh.length > room) note = fill(w.full, { n: MOST });
  plan.blocks.push(...fresh.slice(0, room));
  if (running) lay(now + 1, end(plan.blocks[now])); else phase(g);
  pick = 'go'; changed(g);
  for (const b of off) if (plan.blocks.includes(b)) takeOff(g, plan.blocks.indexOf(b));
}
function takeOff(g, i) {
  const running = plan.begin > 0, now = running ? nowAt(g) : -1;
  if (plan.blocks.length === 1) { putAside(g, 0); return; }
  plan.blocks.splice(i, 1);
  if (running && i === now && i === plan.blocks.length) plan.blocks[i - 1].was = end(plan.blocks[i - 1]);              // it was the last one: all done
  else lay(running && i !== now ? now + 1 : Math.max(0, now), running && i !== now ? end(plan.blocks[now]) : minute(g));
  changed(g);
}
/** The block before goes on: until its own end when it was done early, for five minutes at least. */
function back(g, i) {
  const b = plan.blocks[i], to = Math.max(b.was ?? 0, minute(g) + 5 * MIN);
  b.min = Math.round((to - b.from) / MIN); delete b.was; b.seen = true;       // seen: show its time, not its name as news
  for (const x of plan.blocks.slice(i + 1)) delete x.seen;
  lay(i + 1, to); changed(g);
}
async function use(g, what, at) {
  touched = ms(g);
  if (what === 'tap' && (at === 'done' || (at === 'run' && view === 'main')) && justOver(g, at === 'done' ? plan.blocks.at(-1) : plan.blocks[nowAt(g) - 1])) return draw(g);
  if (what === 'tap' && (at === 'ask' || at === 'done')) return speak(g);
  note = '';
  if (at === 'ask') {
    if (what !== 'up' || !plan.last?.items.length) return;
    plan = { ...plan, blocks: plan.last.items.map((b) => ({ ...b, from: 0, min: 0 })), at: ms(g) }; pick = 'go'; phase(g); changed(g);
  } else if (at === 'done') { if (what === 'up') back(g, plan.blocks.length - 1); }
  else if (at === 'draft' || view === 'list') {
    const all = rows(g, at === 'run'), on = framed(all);
    if (what !== 'tap') { frame(all[(all.indexOf(on) + (what === 'down' ? 1 : all.length - 1)) % all.length]); plan.at = Math.max(plan.at, at === 'draft' ? ms(g) : 0); }
    else if (on.is === 'more') return speak(g);
    else if (on.is === 'block') { frame(all[all.indexOf(on) + 1]); takeOff(g, on.i); }
    else if (on.is === 'anew') putAside(g, 0);
    else { if (at === 'draft') { plan.begin = minute(g); changed(g); } view = 'main'; }
  } else {
    const i = nowAt(g), b = plan.blocks[i];
    if (what === 'down') { view = 'list'; pick = 'go'; }
    else if (what === 'up' && isNew(g)) back(g, i - 1);
    else if (what === 'up') { b.min += 5; b.seen = true; lay(i + 1, end(b)); changed(g); }
    else { b.was = end(b); b.min = Math.max(0, Math.round((minute(g) - b.from) / MIN)); lay(i + 1, minute(g)); changed(g); }
  }
  draw(g);
}
const touch = (what) => async (g) => { if (!busy) await use(g, what, phase(g)); };
app({
  start(g) {
    clock = (t) => g.time(t);
    w = g.lang === 'zh' ? ZH : g.lang === 'zh-Hant' ? HANT : EN;
    plan = { blocks: [], begin: 0, until: 0, at: 0, last: null, ...g.load('plan', {}) };
    if (phase(g) === 'run') changed(g);                                       // CanUEven may have been closed since, and then its reminders are gone
    draw(g);
  },
  tap: touch('tap'), up: touch('up'), down: touch('down'),
  tick(g) {
    if (busy) return;
    if (view === 'list' && ms(g) - touched > MIN) { view = 'main'; note = ''; }        // the time left is what counts
    if (again && ms(g) >= again) remind(g);
    draw(g);
  },
});
