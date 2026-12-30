// Money Tank: a budget as a tank of water. Each spend lets some out. A dashed line, the plan, shows where
// the water would stand today if the money went evenly, so ahead or behind is seen at once.
const WORDS = {
  en: {
    title: 'Money Tank', head: { week: 'left this week', month: 'left this month' }, over: { week: 'over, this week', month: 'over, this month' }, example: 'EXAMPLE', exampleHead: 'EXAMPLE · left',
    per: { week: '{n} a week', month: '{n} a month' }, day: '{n} a day for {d} days', today: '{n} for today', days: '{d} days left', lastDay: 'last day', planLine: 'plan today',
    above: '{n} ahead of plan', below: '{n} behind plan', on: 'right on plan', of: 'of {n}', spent: 'Spent {n}', spentOn: '{n} on {w}',
    setBudget: 'Say your budget:', sayBudget: '"four hundred a month"', hintBudget: 'Your budget, like:\n"four hundred a month"', hint: 'What did you spend? Like:\n"spent eight on lunch"',
    set: 'Budget: {n}', takenBack: 'Taken back: {n}', budgetBack: 'Budget as before', back: 'Put back: {n}',
    deaf: 'I heard nothing', lost: 'I did not get an amount', first: 'Your budget first', comes: 'I only count what you spend', nothing: 'Nothing to take back', tryAgain: 'Tap and say:', egSpend: '"spent eight on lunch"',
    keys: 'Tap: spend   Up: week   Down: take back', keysFirst: 'Tap: talk   Swipe: a week', keysUndone: 'Tap: spend   Up: put back   Down: more', keysWeek: 'Tap: the tank', keysAgain: 'Tap: try again   Swipe: the tank',
    week: 'Last 7 days: {n}', even: 'Plan line: {n} a day', names: 'Sun Mon Tue Wed Thu Fri Sat'.split(' '), now: 'Today', mixed: 'This tank counts in {c}',
  },
  zh: {
    title: '钱水缸', head: { week: '本周还剩', month: '本月还剩' }, over: { week: '本周超支', month: '本月超支' }, example: '示例', exampleHead: '示例 · 本月还剩',
    per: { week: '每周{n}', month: '每月{n}' }, day: '还有{d}天，每天{n}', today: '今天可花{n}', days: '还有{d}天', lastDay: '最后一天', planLine: '今天计划',
    above: '比计划多剩{n}', below: '比计划少剩{n}', on: '正好按计划', of: '预算{n}', spent: '花了{n}', spentOn: '{w} {n}',
    setBudget: '先说预算：', sayBudget: '“每月四百”', hintBudget: '说预算，比如：\n“每月四百”', hint: '花了多少？比如：\n“午饭花了八块”',
    set: '预算：{n}', takenBack: '已撤回：{n}', budgetBack: '预算改回来了', back: '放回去了：{n}',
    deaf: '什么也没听到', lost: '没有听出金额', first: '先说预算', comes: '这里只记花出去的钱', nothing: '没有可撤回的', tryAgain: '轻点后说：', egSpend: '“午饭花了八块”',
    keys: '轻点：记支出   上滑：近7天   下滑：撤回', keysFirst: '轻点：说话   滑动：看一周', keysUndone: '轻点：记支出   上滑：放回   下滑：再撤', keysWeek: '轻点：看水缸', keysAgain: '轻点：再说一次   滑动：看水缸',
    week: '近7天：{n}', even: '计划线：每天{n}', names: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'], now: '今天', mixed: '这缸记的是{c}',
  },
};
// speech recognition writes "twelve fifty" as 1250: for small everyday things that is 12.50
const SMALL = /\b(?:lunch|breakfast|brunch|coffee|tea|snacks?|sandwich|drinks?|bus|gum|ice cream)\b/i;
const MOST = 1e7, KEPT = 300, DAY = 86400000;

// ---- amounts said, in words or digits
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const CUR = { '$': '$', dollar: '$', dollars: '$', bucks: '$', '€': '€', euro: '€', euros: '€', '£': '£', pound: '£', pounds: '£', quid: '£', '¥': '¥', yuan: '¥' };
// 块 and 元 alone name no currency
const zhCur = (t) => (/美元|美金|美刀/.test(t) ? '$' : /欧元|歐元/.test(t) ? '€' : /英镑|英鎊/.test(t) ? '£' : /人民币|人民幣/.test(t) ? '¥' : '');
/** English: every amount in the sentence, as { n, from, to, cur }, counted in pieces. */
function english(t) {
  const p = t.toLowerCase().replace(/(\d),(?=\d{3}\b)/g, '$1').match(/\d+(?:\.\d+)?|[a-z']+|[$€£¥]|[^\s\w-]/g) ?? [];
  const small = (x) => (ONES.includes(x) ? ONES.indexOf(x) : TENS.includes(x) ? 20 + 10 * TENS.indexOf(x) : null);
  const one = (i) => {
    if (/^\d/.test(p[i] ?? '')) return p[i + 1] === 'thousand' || p[i + 1] === 'k' ? { n: Number(p[i]) * 1000, to: i + 2 } : { n: Number(p[i]), to: i + 1 };
    let total = 0, part = null, j = i;
    for (;;) {
      const x = p[j], v = small(x);
      if (v !== null && (part === null || (part % 100 === 0 && part) || (part % 100 >= 20 && part % 10 === 0 && v > 0 && v < 10))) part = (part ?? 0) + v;
      else if (x === 'a' && part === null && (p[j + 1] === 'hundred' || p[j + 1] === 'thousand')) part = 1;
      else if (x === 'hundred' && part !== null && part < 100) part *= 100;
      else if (x === 'thousand' && part !== null) { total += part * 1000; part = 0; } else if (x === 'and' && part !== null && (part % 100 === 0) && small(p[j + 1]) !== null) { /* four hundred and ten */ } else break;
      j += 1;
    }
    if (part === null) return null;
    let n = total + part;
    if (p[j] === 'point') { let digits = ''; while (ONES.indexOf(p[j + 1]) >= 0 && ONES.indexOf(p[j + 1]) < 10 || /^\d+$/.test(p[j + 1] ?? '')) { digits += /^\d/.test(p[j + 1]) ? p[j + 1] : ONES.indexOf(p[j + 1]); j += 1; } if (digits) { n += Number(`0.${digits}`); j += 1; } }
    return { n, to: j };
  };
  const out = [];
  for (let i = 0; i < p.length;) {
    const a = one(i);
    if (!a) { i += 1; continue; }
    let { n, to } = a, cur = CUR[p[i - 1]] ?? '';
    // "three hours" and "two weeks" are no money
    if (/^(?:hours?|hrs?|minutes?|mins?|days?|weeks?|months?|years?|dozen)$/.test(p[to] ?? '')) { i = to + 1; continue; }
    const big = { grand: 1000, million: 1e6, billion: 1e9 }[p[to]];
    if (big) { n *= big; to += 1; }
    if (p[to] === 'and' && p[to + 1] === 'a' && p[to + 2] === 'half') { if (n >= 100) { i = to + 3; continue; } n += 0.5; to += 3; }
    if (/^(?:cents?|pence|p)$/.test(p[to] ?? '')) { out.push({ n: n / 100, from: i, to: to + 1, cur }); i = to + 1; continue; }
    if (CUR[p[to]]) { cur = CUR[p[to]]; to += 1; }
    // "eight oh five"
    if (p[to] === 'oh' && Number.isInteger(n)) { const c = one(to + 1); if (c && Number.isInteger(c.n) && c.n >= 1 && c.n < 10) { n += c.n / 100; to = c.to; } }
    // "eight fifty", "eight pounds fifty", "eight euros and twenty cents"
    const and = p[to] === 'and' ? to + 1 : to, b = one(and);
    let pair = false;
    const inCents = b && /^(?:cents?|pence)$/.test(p[b.to] ?? '');
    if (b && Number.isInteger(n) && Number.isInteger(b.n) && b.n >= (inCents && cur ? 1 : 10) && b.n < 100 && (cur || (and === to && n < 100))) { pair = !cur; const cents = b.n; to = b.to; if (p[to] === 'cents' || p[to] === 'pence') to += 1; out.push({ n: n + cents / 100, big: n * 100 + cents, pair, from: i, to, cur }); } else out.push({ n, from: i, to, cur });
    i = to;
  }
  return { p, out };
}
const ZD = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
function chinese(s) {
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s);
  const [whole, after] = s.split(/[点點.]/);
  let total = 0, part = 0, digit = null, unit = 1;
  for (const c of whole) {
    if (c in ZD) { if (c === '零' || c === '〇') unit = 1; digit = digit === null || digit === 0 ? ZD[c] : NaN; } else if (/\d/.test(c)) digit = (digit ?? 0) * 10 + Number(c);
    else if (c === '十') { part += (digit ?? 1) * 10; digit = null; unit = 1; } else if (c === '百') { part += (digit ?? NaN) * 100; digit = null; unit = 10; } else if (c === '千') { part += (digit ?? NaN) * 1000; digit = null; unit = 100; } else if (c === '万' || c === '萬') { total = (total + part + (digit ?? 0)) * 10000; part = 0; digit = null; unit = 1000; }
  }
  // "四百五" is 450, "一千二" 1200
  let n = total + part + (digit ?? 0) * (digit !== null && /[百千万萬][一二两兩三四五六七八九]$/.test(whole) ? unit : 1);
  if (after) n += Number(`0.${[...after].map((c) => ZD[c] ?? c).join('')}`);
  return n;
}
const ZN = '[零〇一二两兩三四五六七八九十百千万萬\\d]+(?:[点點.][零〇一二三四五六七八九\\d]+)?';
const tidy = (s) => { const out = [...String(s ?? '').replace(/[{}"“”]/g, '').replace(/\s+/g, ' ').trim()].slice(0, 24).join('').replace(/^[\s,.!?，。！？、]+|[\s,.!?，。！？、]+$/g, ''); return out; };
/** Money that comes back or in, "I got 50 back" or 退了50块: taken for a spend, the water would go the wrong way. */
const SUM = `(?:about |another )?(?:[$€£¥]|\\d|a hundred|(?:${[...ONES, ...TENS].join('|')})\\b)`;
const ALL = [...ONES, ...TENS].join('|'), BACK = `(?:(?:some|part|half|all|most) of )?(?:my |the |our |some )?(?:money|deposit|cash|change|(?:about |another |a )?[$€£¥]? ?(?:\\d[\\d.,:]*|hundred|(?:${ALL})\\b)(?:[ -](?:and|hundred|thousand|${ALL})\\b)*(?: (?:euros?|dollars?|pounds?|bucks?|quid|cents?))?)`;      // "got a taxi back" is a ride, and paid for
const IN = new RegExp(`\\brefund(?:ed|s)?\\b|\\bgot ${BACK} back\\b|\\b(?:gave|sent|paid|gives|sends|pays) (?:me|us) (?:back\\b|${SUM})|(?:退了|退款|退回|退还|退還|还了我|還了我|还给我|還給我|转给我|轉給我|转了我|轉了我|给了我|給了我)|(?<!我|刚|剛|要)[还還]我(?![妈媽爸哥姐弟妹])|收到\\s*[零一二两兩三四五六七八九十百千\\d]`, 'i');
const comesIn = (t) => IN.test(t) && !/\b(?:spent|spend|cost)\b|花了|用了/i.test(t);
/** "No, 15", "sorry, I meant 15", 不对，十五: the words after it, or '' when it is no correction ("no name soap 5"). */
function corrected(text) {
  const m = /^(?:(?:no|sorry|i meant?|不对|不對)(?![a-z])([\s,.!，。！]*))+/i.exec(text), rest = m ? text.slice(m[0].length) : '';
  return rest && (/[,.!，。！]/.test(m[0]) || understand(rest, true)?.what === '') ? rest : '';
}
/** What was said: { n, cur, per } for a budget, { n, cur, what } for a spend, or null. No amount is ever made up.
 * hasBudget: the budget itself where it is known, to tell 12.50 from 1250. */
function understand(text, hasBudget) {
  const t = String(text).replace(/[’]/g, "'").trim();
  if (!t || /\b(?:not|didn't|don't|never)\b|没花|沒花|不是/i.test(t) || comesIn(t)) return null;
  const zh = /[\u4e00-\u9fff]/.test(t), clock = /(?<!\bat )\b(\d{1,2}):([0-5]\d)\b/g, period = /week|周|週|星期|礼拜|禮拜/i.test(t) ? 'week' : 'month';
  const budgetish = /\b(?:a|per|each|every|this) (?:week|month)\b|\b(?:weekly|monthly|budget)\b|每|预算|預算|[一个個本这這][月周週]/i.test(t);
  let n, cur = '', what = '', budget = false;
  if (!zh) {
    const { p, out } = english(t.replace(clock, '$1.$2'));              // "12:50" is how "twelve fifty" is sometimes written
    const spendWord = (x) => /^(?:spent|spend|paid|cost|costs)$/.test(x);
    let found = out.find((a) => spendWord(p[a.from - 1]) || (/^[$€£¥]$/.test(p[a.from - 1]) && spendWord(p[a.from - 2]))) ?? out.find((a) => a.cur) ?? (out.length === 1 ? out[0] : null);
    if (!found && out.at(-1)?.to === p.length && p[out.at(-1).from - 1] === 'for') found = out.at(-1);
    if (!found) return null;
    const rest = p.filter((x, i) => i < found.from || i >= found.to).filter((x) => /^[a-z']/.test(x) || /^\d/.test(x));
    budget = budgetish && rest.every((x) => /^(?:my|the|budget|is|of|set|to|make|it|i|have|got|spend|can|about|roughly|a|an|per|each|every|week|month|weekly|monthly|this|for|new|change|now|and|only|please|i've|with)$/.test(x));
    n = budget && found.pair ? found.big : found.n; cur = found.cur;
    what = t.replace(/^.*?\b(?:on|for)\s+(?=\D)/i, '');
    if (what === t) what = rest.filter((x) => !/^(?:i|i've|just|spent|spend|paid|cost|costs|was|is|it|the|a|an|and|today|bought|got|for|on|at|have|another)$/.test(x)).join(' ');
    what = tidy(what.replace(/\b(?:today|just now|please)\b/gi, ''));
  } else {
    // a week's day, "a bit" and counted things are not money
    const s = t.replace(/(?:周|週|星期|礼拜|禮拜)[一二三四五六日天]|一共|一下|一点儿|一點兒|每一?[个個]?[月周週]|[一1][个個]?(?:月|周|週|星期|礼拜|禮拜)/g, ' ')
      .replace(new RegExp(`(?:${ZN})\\s*(?:个|個|杯|份|次|张|張|件|本|斤|瓶|顿|頓|天|小时|小時|分钟|分鐘|点钟|點鐘|碗|只|隻)`, 'g'), ' ');
    // "几十块", "三十多块": no amount to go by
    if (/[几幾数數]\s*[十百千万萬块塊元]|[十百千万萬]\s*[几幾]|[\d零一二两兩三四五六七八九十百千万萬块塊元]\s*多(?!少)/.test(s)) return null;
    const money = `(${ZN})\\s*(?:(块钱|塊錢|块|塊|元|美元|美金|欧元|歐元|英镑|英鎊)(半|[一二三四五六七八九]十[一二三四五六七八九]?[分]?|\\d\\d(?!\\d)|([一二三四五六七八九\\d])(?![十百千\\d])[毛角]?)?|(毛(?:钱|錢)?|角|分钱|分錢)([一二三四五六七八九\\d](?![十百千\\d]))?)?`;
    const all = [...s.matchAll(new RegExp(money, 'g'))];
    const found = all.find((m) => m[2] || m[5]) ?? all.find((m) => /(?:花了?|用了|付了|给了)\s*$/.test(s.slice(0, m.index))) ?? (all.length === 1 ? all[0] : null);
    if (!found) return null;
    const tail = found[3] === '半' ? 0.5 : found[4] ? (ZD[found[4]] ?? Number(found[4])) / 10 : found[3] ? chinese(found[3].replace('分', '')) / 100 : 0;
    n = chinese(found[1]) / (!found[5] ? 1 : /分/.test(found[5]) ? 100 : 10) + tail + (found[6] ? (ZD[found[6]] ?? Number(found[6])) / 100 : 0); cur = zhCur(t);
    const rest = `${s.slice(0, found.index)} ${s.slice(found.index + found[0].length)}`;
    budget = budgetish && !rest.replace(/我的?|预算|預算|每|一|个|個|月|周|週|星期|礼拜|禮拜|是|设|設|为|為|改成|定|只有|有|大概|这|這|本|可以|能|花|现在|把|成|[\s,，。.!！]/g, '');
    what = tidy(rest.replace(/人民币|人民幣|我|刚刚|刚|剛剛|剛|今天|花了|花费|花|用了|付了|给了|了/g, ' ').replace(/^\s*(?:在|买|買)(?=\s*\S)/, ''));
  }
  n = Math.round(n * 100) / 100;
  if (!zh && !budget && !cur && typeof hasBudget === 'number' && n >= 105 && n <= 9999 && n % 100 && n > hasBudget / 4 && SMALL.test(what) && new RegExp(`\\b${n}\\b`).test(t)) n /= 100;
  if (!(n > 0 && n <= MOST)) return null;
  // with no budget yet, a bare amount is one
  if (budget || (!hasBudget && !what && !/\b(?:spent|paid|cost)\b|花了|花费|花費|用了|付了/i.test(t))) return { budget: true, n, cur, per: period };
  // "35 kuai" names no money: it is not shown with another money's sign
  return { n, cur, what, ...(zh && !cur && /[块塊元]/.test(t) ? { plain: true } : {}) };
}

// ---- what is kept, and what follows from it
const amountOk = (n) => typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= MOST;
/** At most KEPT spends. What no screen counts any more goes first; after that the two oldest become one, so no money is lost. */
function fit(spends, now) {
  if (spends.length <= KEPT) return spends;
  const today = dayNo(now), from = Math.min(today - (now.getDay() + 6) % 7, today - now.getDate() + 1, today - 6);
  let out = [...spends];
  for (let i = 0; i < out.length && out.length > KEPT;) if (dayNo(new Date(out[i].at)) < from) out.splice(i, 1); else i += 1;
  while (out.length > KEPT) out.splice(0, 2, { n: Math.round((out[0].n + out[1].n) * 100) / 100, what: '', at: out[1].at });
  return out;
}
const SIGNS = ['$', '€', '£', '¥'];
/** A spend said in another money than the budget's cannot be counted against it. It stays kept. */
const counts = (tank, s) => !s.c || !tank.cur || s.c === tank.cur;
function sound(kept, now) {
  const k = kept && typeof kept === 'object' ? kept : {};
  const spends = (Array.isArray(k.spends) ? k.spends : []).filter((s) => s && amountOk(s.n) && Number.isFinite(s.at) && s.at <= +now + DAY && s.at >= +now - 62 * DAY)
    .map((s) => ({ n: s.n, what: typeof s.what === 'string' ? tidy(s.what) : '', at: s.at, ...(SIGNS.includes(s.c) ? { c: s.c } : {}), ...(s.plain === true ? { plain: true } : {}) }));
  return { budget: amountOk(k.budget) ? k.budget : 0, per: k.per === 'week' ? 'week' : 'month', cur: SIGNS.includes(k.cur) ? k.cur : '', since: Number.isFinite(k.since) && k.since <= +now + DAY ? k.since : 0, spends: fit(spends, now) };
}
const dayNo = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
function state(tank, now) {
  const week = tank.per === 'week', d = week ? (now.getDay() + 6) % 7 : now.getDate() - 1;
  const of = week ? 7 : new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), first = dayNo(now) - d;
  const used = tank.spends.reduce((sum, s) => (dayNo(new Date(s.at)) >= first && counts(tank, s) ? sum + s.n : sum), 0);
  // the plan starts on the day the first budget was said, not on days before there was one
  const today = first + d, start = tank.since ? Math.min(today, Math.max(first, dayNo(new Date(tank.since)))) : first;
  const left = Math.round((tank.budget - used) * 100) / 100, should = (tank.budget * (of - d - 1)) / (of - (start - first));
  return { budget: tank.budget, per: tank.per, left, should, fresh: Boolean(tank.since) && start === today, days: of - d, daily: Math.max(0, left) / (of - d), even: tank.budget / of, first };
}
/** Whole amounts stay whole, small ones keep their cents. */
const num = (n) => { const a = Math.abs(n); return a >= 100 || Math.abs(a - Math.round(a)) < 0.005 ? String(Math.round(a)) : a.toFixed(2); };
const say = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);

// ---- the pictures
const T = (text, x, y, size, more = {}) => ({ text: String(text), at: [x, y], size, ...more });
const R = (v) => Math.round(v * 10) / 10;
const LOW = 238, HIGH = 24;
const yOf = (part) => R(LOW - Math.min(1, Math.max(0, part)) * (LOW - HIGH));
function wave(y, amp, phase) {
  const out = [];
  for (let x = 19; x <= 233; x += x < 227 ? 8 : 6) out.push(x, R(Math.min(LOW, Math.max(16, y + amp * Math.sin((x - 19) / 17 + phase)))));
  return out;
}
/** The tank. level and line are parts of the budget; splash: { out, label } while water moves. The water is
 * dim and only its surface bright: a full tank must not be a glaring block. */
function tankOf(level, line, phase, splash, plan) {
  const y = yOf(level), amp = splash ? 13 : 5, ly = Math.min(234, Math.max(26, yOf(line))), out = [];
  if (level > 0) {
    out.push({ area: [...wave(y - 7, amp, phase + 2.6), 233, LOW, 19, LOW], fill: 1 }, { area: [...wave(y, amp, phase), 233, LOW, 19, LOW], fill: 2 }, { path: wave(y, amp, phase), smooth: true, line: 15, width: 3 });
    for (const [x, part, r] of [[52, 0.3, 5], [70, 0.62, 3], [188, 0.45, 4], [204, 0.75, 6]]) { const by = R(y + (LOW - y) * part); if (LOW - y > 40) out.push({ circle: [x, by, r], line: 7, width: 2 }); }
  } else out.push({ path: [56, 233, 196, 233], line: 6, width: 3 }, { icon: 'drop', at: [62, 196], size: 34, light: 6 });
  // what is missing up to the line, faintly
  if (y - ly > 8 && !splash) for (let gy = ly + 10; gy < y - 8; gy += 12) out.push({ path: [24, R(gy), 228, R(gy)], line: 2, width: 2, dash: [2, 12] });
  out.push({ path: [10, 14, 16, 14, 16, 230, 26, 240, 226, 240, 236, 230, 236, 14, 242, 14], line: 8, width: 3 }, { path: [16, ly, 256, ly], line: 15, width: 3, dash: [10, 9] });
  // the line says what it is; while water moves, the amount has that room
  if (!splash) { const half = plan.length * (plan.charCodeAt(0) > 0x2e7f ? 10 : 5) + 8; out.push({ box: [160 - half, ly - 12, half * 2, 24], fill: 0, round: 12 }, T(plan, 160, ly + 1, 20, { align: 'center' })); }
  if (splash) {
    if (splash.out) out.push({ path: [236, 214, 251, 214, 251, 219], line: 10, width: 8 }, { icon: 'drop', at: [251, 231], size: 16, fill: 15 }, { icon: 'drop', at: [251, 246], size: 10, fill: 12 });
    else for (const [x, dy, s] of [[84, 58, 18], [126, 30, 26], [170, 48, 20]]) out.push({ icon: 'drop', at: [x, Math.max(14, R(y - dy))], size: s, fill: 15 });
    out.push(T(splash.label, 126, Math.min(218, R(y + 42)), 36, { align: 'center', bold: true, room: 190 }));
  }
  return out;
}
const hero = (text) => T(text, 264, 90, text.length <= 5 ? 96 : text.length <= 8 ? 60 : 36, { bold: true, room: 296 });

app({
  start(g) {
    this.w = g.lang === 'en' ? WORDS.en : WORDS.zh;
    this.tank = sound(g.load('tank', null), g.now());
    this.view = 'tank'; this.note = ''; this.splash = null; this.undone = []; this.was = null; this.busy = false;
    this.draw(g);
  },
  money(n) { return `${this.tank.cur}${num(n)}`; },
  spentMoney(s) { return s.plain ? num(s.n) : `${s.c ?? this.tank.cur}${num(s.n)}`; },
  what(s) { return s.what ? say(this.w.spentOn, { n: this.spentMoney(s), w: s.what }) : say(this.w.spent, { n: this.spentMoney(s) }); },
  /** The example is made up, marked, and never kept. */
  shown(g) {
    const real = this.tank.budget > 0;
    if (real) return { real, s: state(this.tank, g.now()) };
    return { real, s: { budget: 400, per: 'month', left: 212, should: 148, days: 12, daily: 212 / 12, even: 13, first: 0 } };
  },
  put(g, shapes, bottom, words) {
    this.last = JSON.stringify(shapes);
    const [top, ...body] = words.filter(Boolean);
    return g.draw ? g.draw({ shapes, bottom, words: [top, ...body].join('\n') }) : g.show({ top, body, bottom });
  },
  draw(g) {
    const w = this.w, { real, s } = this.shown(g);
    if (this.view === 'week') return this.week(g, real, s);
    if (this.splash && g.now() - this.splash.at >= 900) this.splash = null;
    const level = s.left / s.budget, moving = this.splash, phase = (this.tank.spends.length % 7) * 0.9 + (moving ? 1.7 : 0);
    const tank = tankOf(moving ? (level + moving.from) / 2 : level, s.should / s.budget, phase, moving, w.planLine);
    if (this.view === 'message') {
      const example = this.note === w.first || !real ? w.sayBudget : w.egSpend;
      return this.put(g, [...tank, { icon: 'speech', at: [290, 52], size: 48, light: 8 }, T(this.note, 264, 112, 36, { bold: true, room: 296, lines: 2 }), T(w.tryAgain, 264, 174, 24, { light: 4 }), T(example, 264, 210, 24, { room: 296, lines: 2 })], w.keysAgain, [w.title, this.note, `${w.tryAgain} ${example}`]);
    }
    const over = s.left < 0, gap = s.fresh ? Math.min(0, Math.round(s.left - s.should)) : Math.round(s.left - s.should), figure = this.money(s.left);
    const head = real ? (over ? w.over : w.head)[s.per] : w.exampleHead;
    // what may be spent is rounded down, so that it is never too much
    const may = this.money(s.daily >= 10 ? Math.floor(s.daily) : Math.floor(s.daily * 100) / 100);
    const daily = over ? (s.days > 1 ? say(w.days, { d: s.days }) : w.lastDay) : say(s.days > 1 ? w.day : w.today, { n: may, d: s.days });
    const line = gap > 0 ? say(w.above, { n: this.money(gap) }) : gap < 0 ? say(w.below, { n: this.money(-gap) }) : w.on;
    const shapes = [...tank, T(head, 264, 24, 24, { light: over || !real ? 15 : 4, room: 296 }), hero(figure)];
    if (!real) {
      shapes.push({ icon: gap < 0 ? 'down' : 'up', at: [276, 152], size: 26 }, T(line, 298, 152, 24, { room: 262 }), T(w.setBudget, 264, 196, 24, { light: 4, room: 296 }), T(w.sayBudget, 264, 230, 24, { bold: true, room: 296 }));
      return this.put(g, shapes, w.keysFirst, [`${w.title} · ${w.example}`, `${figure} ${w.head[s.per]}`, line, `${w.setBudget} ${w.sayBudget}`]);
    }
    const foot = this.note || say(w.of, { n: say(w.per[s.per], { n: this.money(s.budget) }) });
    shapes.push(T(daily, 264, 152, daily.length > 24 ? 20 : 24, { room: 296 }), { icon: gap < 0 ? 'down' : gap > 0 ? 'up' : 'check', at: [276, 188], size: 26 }, T(line, 298, 188, line.length > 20 ? 20 : 24, { bold: true, room: 262 }),
      T(foot, 264, 230, this.note ? 24 : 20, { light: this.note ? 15 : 4, room: 296, lines: 2 }));
    return this.put(g, shapes, this.undone.length ? w.keysUndone : w.keys, [w.title, `${figure} ${head}`, daily, line, this.note]);
  },
  /** Seven days as seven columns of water, with the even share a day as a line across. */
  week(g, real, s) {
    const w = this.w, now = g.now(), today = dayNo(now);
    const sums = real ? [6, 5, 4, 3, 2, 1, 0].map((back) => this.tank.spends.reduce((sum, x) => (dayNo(new Date(x.at)) === today - back && counts(this.tank, x) ? sum + x.n : sum), 0)) : [8, 22, 5, 12, 31, 9, 14];
    const top = Math.max(s.even * 1.8, ...sums), base = 208, high = 132, ey = R(base - (s.even / top) * high);
    const total = say(w.week, { n: this.money(sums.reduce((a, b) => a + b, 0)) });
    const even = say(w.even, { n: this.money(s.even) });
    const shapes = [T(real ? total : `${w.example} · ${total}`, 16, 22, real ? 24 : 20, { bold: true, room: 270 }), T(even, 560, 22, 20, { align: 'right', light: 7, room: 270 })];
    sums.forEach((n, i) => {
      const x = 28 + i * 77, h = n ? Math.max(8, (n / top) * high) : 0, y = R(base - h), date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i);
      if (n) {
        const surface = []; for (let k = 0; k <= 6; k += 1) surface.push(x + k * 8, R(y + 3 * Math.sin(k * 1.4 + i)));
        shapes.push({ area: [...surface, x + 48, base, x, base], fill: n > s.even ? 3 : 1 }, { path: surface, smooth: true, line: n > s.even ? 15 : 9, width: 3 });
      }
      shapes.push({ path: [x, base + 2, x + 48, base + 2], line: n ? 8 : 2, width: 3 }, T(n ? num(n) : '0', x + 24, R(Math.min(y, base) - 16), 20, { align: 'center', light: n ? 15 : 4, room: 74 }),
        T(i === 6 ? w.now : w.names[date.getDay()], x + 24, 232, 20, { align: 'center', light: i === 6 ? 15 : 4 }));
    });
    // the plan line stops short of a number that stands where it runs
    let from = 16;
    for (const [a, b] of [...sums.map((n, i) => {
      const x = 52 + i * 77, half = (n ? num(n) : '0').length * 6 + 6;
      return Math.abs(Math.min(base - (n ? Math.max(8, (n / top) * high) : 0), base) - 16 - ey) < 15 ? [x - half, x + half] : null;
    }).filter(Boolean), [560, 560]]) { if (a - from >= 8) shapes.push({ path: [from, ey, a, ey], line: 15, width: 2, dash: [10, 9] }); from = b; }
    return this.put(g, shapes, w.keysWeek, [w.title, real ? total : `${w.example} · ${total}`, even]);
  },
  keep(g) { this.tank.spends = fit(this.tank.spends, g.now()); g.save('tank', this.tank); },
  /** Money that is not the tank's: nothing is noted, and the reason is said. */
  other(got) { return !got.budget && Boolean(got.cur && this.tank.cur) && got.cur !== this.tank.cur; },
  /** One thing understood: a budget, or a spend. The water moves from where it was. */
  take(g, got, move = true) {
    const before = this.tank.budget ? state(this.tank, g.now()) : null;
    this.undone = []; this.view = 'tank';
    const was = { budget: this.tank.budget, per: this.tank.per, cur: this.tank.cur, at: this.tank.spends.length };
    if (got.cur) this.tank.cur = got.cur;
    if (got.budget) {
      if (!was.budget) this.tank.since = +g.now();
      this.was = was;
      this.tank.budget = got.n; this.tank.per = got.per;
      this.note = say(this.w.set, { n: say(this.w.per[got.per], { n: this.money(got.n) }) });
    } else {
      const spend = { n: got.n, what: got.what, at: +g.now(), ...(got.cur ? { c: got.cur } : {}), ...(got.plain ? { plain: true } : {}) };
      this.was = null; this.tank.spends.push(spend); this.note = this.what(spend);
    }
    const from = before ? before.left / before.budget : 0;
    this.splash = move ? { from: Math.max(0, Math.min(1, from)), at: +g.now(), out: !got.budget, label: got.budget ? this.money(got.n) : `-${this.spentMoney(got.plain ? got : { n: got.n })}` } : null;
    this.keep(g);
  },
  async tap(g) {
    if (this.busy) return;
    if (this.view === 'week') { this.view = 'tank'; return this.draw(g); }
    const w = this.w;
    this.busy = true; this.splash = null;
    let heard = '';
    try { heard = String(await g.listen(this.tank.budget ? w.hint : w.hintBudget) ?? '').trim(); } finally { this.busy = false; }
    const right = corrected(heard), got = heard ? understand(right || heard, this.tank.budget) : null, last = this.tank.spends.at(-1);
    if (got && this.tank.budget && this.other(got)) { this.view = 'message'; this.note = say(w.mixed, { c: this.tank.cur }); this.undone = []; }
    else if (got && (got.budget || this.tank.budget)) {
      // what was said a moment ago is put right: it takes the place of the last one
      if (right && !got.budget && last && +g.now() - last.at < 5 * 60000) { this.tank.spends.pop(); got.what ||= last.what; got.cur ||= last.c ?? ''; }
      this.take(g, got);
    }
    else { this.view = 'message'; this.note = !heard ? w.deaf : got ? w.first : comesIn(heard) ? w.comes : w.lost; this.undone = []; }
    return this.draw(g);
  },
  up(g) {
    if (this.busy) return;
    this.splash = null;
    if (this.view !== 'tank') { this.view = 'tank'; this.note = ''; } else if (this.undone.length) {
      const s = this.undone.pop(); this.tank.spends.push(s); this.note = say(this.w.back, { n: this.spentMoney(s) }); this.keep(g);
    } else { this.view = 'week'; this.note = ''; }
    return this.draw(g);
  },
  down(g) {
    if (this.busy) return;
    this.splash = null;
    if (!this.tank.budget) this.view = this.view === 'tank' ? 'week' : 'tank';
    else if (this.view !== 'tank') { this.view = 'tank'; this.note = ''; } else if (this.was && this.was.budget && this.was.at === this.tank.spends.length) {
      Object.assign(this.tank, { budget: this.was.budget, per: this.was.per, cur: this.was.cur }); this.was = null; this.note = this.w.budgetBack; this.keep(g);
    } else {
      // only what counts in this week or month can be taken back
      const s = state(this.tank, g.now()), last = this.tank.spends.at(-1);
      if (last && dayNo(new Date(last.at)) >= s.first) {
        this.tank.spends.pop(); this.undone.push(last); this.note = say(this.w.takenBack, { n: last.what ? say(this.w.spentOn, { n: this.spentMoney(last), w: last.what }) : this.spentMoney(last) });
        this.splash = { from: Math.max(0, Math.min(1, s.left / s.budget)), at: +g.now(), out: false, label: `+${this.spentMoney(last)}` };
        this.keep(g);
      } else this.note = this.w.nothing;
    }
    return this.draw(g);
  },
  /** Settles the water after a touch, and moves the line on when the day turns. */
  tick(g) {
    if (this.busy) return;
    const was = this.last, draw = g.draw;
    let next = null;
    this.draw({ ...g, lang: g.lang, now: () => g.now(), draw: (p) => { next = p; }, show: () => {} });
    if (next && this.last !== was) draw.call(g, next);
  },
  /** A sentence said with no app open. A spend needs a budget first: without one it is not ours. */
  said(g, words, found) {
    this.w = g.lang === 'en' ? WORDS.en : WORDS.zh;
    this.tank = sound(g.load('tank', null), g.now());
    this.view = 'tank'; this.note = ''; this.splash = null; this.undone = []; this.was = null;
    const budget = /budget|预算|預算/i.test(found.say);
    if (found.ask) { if (!this.tank.budget) return false; } else {
      // a thousand in Chinese characters comes with no number: then the app's own reading is the amount
      const heard = found.number === undefined ? null : Math.round(found.number * 100) / 100;
      if ((heard !== null && !amountOk(heard)) || (!budget && !this.tank.budget)) return false;
      const cur = zhCur(words) || (CUR[/[$€£¥]|\b(?:dollars?|bucks|euros?|pounds?|yuan)\b/i.exec(words)?.[0].toLowerCase()] ?? '');
      // the app's own reading has to agree: "fifty cents" is not 50, and "8块50" is not 8. 1250 for lunch is 12.50
      const read = understand(words, this.tank.budget || true), n = read?.n;
      if (!(n > 0) || (heard !== null && n !== heard && !(heard >= 105 && n === heard / 100))) return false;
      const got = budget ? { budget, n, cur, per: /week|周|週/i.test(words) ? 'week' : 'month' } : { n, cur, plain: read.plain, what: tidy(String(found.text ?? (/午饭/.test(found.say) ? read.what : '')).replace(/\b(?:today|just now)\b/gi, '')) };
      if (this.tank.budget && this.other(got)) {
        this.view = 'message'; this.note = say(this.w.mixed, { c: this.tank.cur }); this.draw(g);
        return this.note;
      }
      this.take(g, got, false);
    }
    const s = state(this.tank, g.now()), head = (s.left < 0 ? this.w.over : this.w.head)[s.per];
    this.draw(g);
    return [this.note, g.lang === 'en' ? `${this.money(s.left)} ${head}` : `${head}${this.money(s.left)}`].filter(Boolean).join(g.lang === 'en' ? '. ' : '，');
  },
});
