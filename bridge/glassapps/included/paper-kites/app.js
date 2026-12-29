// Paper Kites: what others owe you, one kite each, on strings from your hand. The longer you wait the higher it flies, a
// late one tangles, and the highest is who to chase. A tap reels one in when it has arrived. What YOU owe is in Promises.
const WORDS = {
  en: {
    title: 'Paper Kites', example: 'EXAMPLE', sayLike: 'Say who owes you what', eg: '"Sam owes me the budget by Thursday"', keysEmpty: 'Tap: talk',
    hint: 'Who owes you what? Like:\n"Sam owes me the budget by Thursday"', deaf: 'I did not hear anything.', again: 'Tap to try again.', unclear: 'I could not tell who owes what.', like: 'Like: "Sam owes me the budget"', heard: 'Heard: "{t}"', keysAgain: 'Tap: talk again   Swipe: back',
    chase: 'Chase {n}', keysHand: 'Tap: new kite   Swipe: pick one', keysKite: 'Tap: it arrived   Swipe: next', more: '+{n} more',
    reeling: 'Reeling in...', arrived: 'Arrived!', flew: 'flew {n} days', flewOne: 'flew 1 day', flewNone: 'here the same day', left: '{n} still flying', clear: 'The sky is clear', keysIn: 'Tap: the sky   Down: fly it again',
    fresh: 'New kite', already: 'Already flying', moved: 'New day', keysNew: 'Tap: the sky   Down: take it back', nothing: 'No kite for that', full: '20 kites fill the sky.', fullMore: 'Reel one in first.', keysBack: 'Tap: the sky',
    late: '{n} days late', lateOne: '1 day late', today: 'due today', tomorrow: 'due tomorrow', due: 'due {d}', since: 'waiting {n} days', sinceOne: 'waiting 1 day', sinceNone: 'since today',
    week: 'Sun Mon Tue Wed Thu Fri Sat'.split(' '), months: 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), colon: ': ', remind: '{n} owes you: {t}', others: ' (and {m} more)',
    demo: [['Sam', 'budget'], ['Priya', 'photos'], ['Leo', 'keys'], ['Mum', 'recipe']],
  },
  zh: {
    title: '纸风筝', example: '示例', sayLike: '说说谁欠你什么', eg: '“小王周四前要给我预算”', keysEmpty: '轻点：说话',
    hint: '谁欠你什么？比如：\n“小王周四前要给我预算”', deaf: '什么也没听到。', again: '轻点再试一次。', unclear: '没听出是谁欠什么。', like: '比如：“小王欠我一份预算”', heard: '听到的是：“{t}”', keysAgain: '轻点：再说一次   滑动：返回',
    chase: '先催{n}', keysHand: '轻点：放新风筝   滑动：挑一只', keysKite: '轻点：收到了   滑动：下一只', more: '还有{n}只',
    reeling: '收线中……', arrived: '收到啦！', flew: '飞了{n}天', flewOne: '飞了1天', flewNone: '当天就到了', left: '还有{n}只在飞', clear: '天上没有风筝了', keysIn: '轻点：看天空   下滑：放回去',
    fresh: '新风筝', already: '已经在飞了', moved: '改了日期', keysNew: '轻点：看天空   下滑：撤回', nothing: '没有这只风筝', full: '天上已有20只风筝。', fullMore: '请先收回一只。', keysBack: '轻点：看天空',
    late: '晚了{n}天', lateOne: '晚了1天', today: '今天到期', tomorrow: '明天到期', due: '{d}到期', since: '等了{n}天', sinceOne: '等了1天', sinceNone: '今天记下',
    week: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'], months: [], colon: '：', remind: '{n}欠你：{t}', others: '（还有{m}件）',
    demo: [['小王', '预算'], ['小李', '照片'], ['阿强', '钥匙'], ['妈妈', '菜谱']],
  },
};
const MOST = 20, SHOWN = 6, DAY_MS = 86400000;
let w, zh, kites = [], at = -1, view = 'sky', one = null, frame = 0, note = '', since = 0, busy = false, run = 0;
const say = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
const wide = (s) => [...s].reduce((n, c) => n + (c > '\u2e7f' ? 2 : 1), 0);
const cut = (s, n) => { if (wide(s) <= n) return s; let out = ''; for (const c of s) { if (wide(out + c) > n - 2) break; out += c; } return `${out.trim()}..`; };

// ---- days
const midnight = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d; };
const days = (a, b) => { const x = new Date(a), y = new Date(b); return Math.round((Date.UTC(y.getFullYear(), y.getMonth(), y.getDate()) - Date.UTC(x.getFullYear(), x.getMonth(), x.getDate())) / DAY_MS); };
const plus = (now, n) => { const d = midnight(now); d.setDate(d.getDate() + n); return d.getTime(); };
const lateBy = (k, now) => (k.due ? days(k.due, now) : 0);
const age = (k, now) => Math.max(0, days(k.made, now));
/** How high it flies: days waited, and much more once it is late. */
const height = (k, now) => age(k, now) + (lateBy(k, now) > 0 ? 7 + 2 * lateBy(k, now) : k.due && lateBy(k, now) === 0 ? 3 : 0);
/** Highest first: the first one is who to chase. */
const ranked = (now) => [...kites].sort((a, b) => height(b, now) - height(a, now) || a.made - b.made);
function when(k, now) {
  const n = lateBy(k, now), a = age(k, now);
  if (!k.due) return a > 1 ? say(w.since, { n: a }) : a ? w.sinceOne : w.sinceNone;
  if (n > 0) return n > 1 ? say(w.late, { n }) : w.lateOne;
  if (!n) return w.today;
  if (n === -1) return w.tomorrow;
  const d = new Date(k.due);
  return say(w.due, { d: n > -7 ? w.week[d.getDay()] : zh ? `${d.getMonth() + 1}月${d.getDate()}日` : `${d.getDate()} ${w.months[d.getMonth()]}` });
}

// ---- what was said
const EN_NUM = 'zero one two three four five six seven eight nine ten eleven twelve'.split(' ');
function count(s) {
  if (/^\d+$/.test(s)) return Number(s);
  if (/^an?$/i.test(s)) return 1;
  if (EN_NUM.includes(s.toLowerCase())) return EN_NUM.indexOf(s.toLowerCase());
  const digit = (c) => '一二三四五六七八九'.indexOf(c.replace(/[两兩]/, '二')) + 1;
  if (!s.includes('十')) return digit(s);
  const [t, o] = s.split('十');
  return (t ? digit(t) : 1) * 10 + (o ? digit(o) : 0);
}
const WEEK = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], MONTH = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const N = `(\\d{1,2}|an?|${EN_NUM.slice(1).join('|')})`, ZN = '(\\d{1,2}|[一二两兩三四五六七八九]?十[一二三四五六七八九]?|[一二两兩三四五六七八九])';
const MONTHS = '(january|february|march|april|may|june|july|august|september|october|november|december)';
const ahead = (now, n) => (n - now.getDay() + 7) % 7;
const dated = (now, m, d) => { const x = new Date(now.getFullYear(), m, d); if (x.getDate() !== d) return 0; if (days(now, x) < -31) x.setFullYear(x.getFullYear() + 1); return x.getTime(); };
const monthDay = (now, d) => { const x = new Date(now.getFullYear(), now.getMonth() + (d < now.getDate() ? 1 : 0), d); return x.getDate() === d ? x.getTime() : 0; };
const lead = '(?:\\s*\\b(?:by|before|on|due|until|no later than))?\\s*\\b';
const EN_DAYS = [
  ['(?:the )?day after tomorrow', (n) => plus(n, 2)], ['tomorrow', (n) => plus(n, 1)], ['today|tonight|this (?:morning|afternoon|evening)|end of (?:the )?day', (n) => plus(n, 0)],
  [`in ${N} (day|week)s?`, (n, [c, u]) => plus(n, count(c) * (/week/i.test(u) ? 7 : 1))],
  ['next week', (n) => plus(n, ahead(n, 5) + 7)], ['(?:the )?end of (?:the |this )?week', (n) => plus(n, ahead(n, 5))], ['(?:the )?end of (?:the |this )?month', (n) => new Date(n.getFullYear(), n.getMonth() + 1, 0).getTime()],
  ['next (sunday|monday|tuesday|wednesday|thursday|friday|saturday)', (n, [d]) => plus(n, (ahead(n, WEEK.indexOf(d.slice(0, 3).toLowerCase())) || 7) + (ahead(n, WEEK.indexOf(d.slice(0, 3).toLowerCase())) < 3 ? 7 : 0))],
  ['(?:this )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)', (n, [d]) => plus(n, ahead(n, WEEK.indexOf(d.slice(0, 3).toLowerCase())))],
  [`(?:the )?(\\d{1,2})(?:st|nd|rd|th)?(?: of)? ${MONTHS}`, (n, [d, m]) => dated(n, MONTH.indexOf(m.slice(0, 3).toLowerCase()), Number(d))], [`${MONTHS} (?:the )?(\\d{1,2})(?:st|nd|rd|th)?`, (n, [m, d]) => dated(n, MONTH.indexOf(m.slice(0, 3).toLowerCase()), Number(d))],
  // "the 1st draft" and "the 2nd floor" are no days: nothing but an end or a small word may follow
  ['the (\\d{1,2})(?:st|nd|rd|th)(?!\\s+(?!(?:please|at|for|so|and)\\b)[a-z])', (n, [d]) => monthDay(n, Number(d))],
];
const wd = (c) => '日一二三四五六'.indexOf(c.replace('天', '日'));
const ZH_DAYS = [
  ['大后天|大後天', (n) => plus(n, 3)], ['后天|後天', (n) => plus(n, 2)], ['明天|明晚', (n) => plus(n, 1)], ['今天|今晚', (n) => plus(n, 0)],
  [`${ZN}\\s*(天|周|週|个星期|個星期)(?:之?[内內后後]|以[内內后後])`, (n, [c, u]) => plus(n, count(c) * (u === '天' ? 1 : 7))],
  ['下[个個]?(?:周|週|星期|礼拜|禮拜)([一二三四五六日天])', (n, [d]) => plus(n, (wd(d) + 6) % 7 - (n.getDay() + 6) % 7 + 7)], ['(?:这|這|本)?[个個]?(?:周|週|星期|礼拜|禮拜)([一二三四五六日天])', (n, [d]) => plus(n, ahead(n, wd(d)))],
  ['下[个個]?(?:周|週|星期|礼拜|禮拜)', (n) => plus(n, ahead(n, 5) + 7)], ['(?:这个|這個|本)?月底', (n) => new Date(n.getFullYear(), n.getMonth() + 1, 0).getTime()],
  [`${ZN}月${ZN}[号號日]`, (n, [m, d]) => dated(n, count(m) - 1, count(d))], [`${ZN}[号號]`, (n, [d]) => monthDay(n, count(d))],
];
// a day that is over: "by yesterday" is late, "yesterday" alone is how long it has been waited for
const PAST_EN = [
  ['(?:the )?day before yesterday', (n) => plus(n, -2)], ['yesterday|last night', (n) => plus(n, -1)], [`${N} (day|week)s? ago`, (n, [c, u]) => plus(n, -count(c) * (/week/i.test(u) ? 7 : 1))], ['last week', (n) => plus(n, -7)],
  ['last (sunday|monday|tuesday|wednesday|thursday|friday|saturday)', (n, [d]) => plus(n, -((n.getDay() - WEEK.indexOf(d.slice(0, 3).toLowerCase()) + 7) % 7 || 7))],
];
const PAST_ZH = [
  ['大前天', (n) => plus(n, -3)], ['前天', (n) => plus(n, -2)], ['昨天|昨晚', (n) => plus(n, -1)], [`${ZN}\\s*(天|周|週|个星期|個星期)(?:之)?前`, (n, [c, u]) => plus(n, -count(c) * (u === '天' ? 1 : 7))],
  ['上[个個]?(?:周|週|星期|礼拜|禮拜)([一二三四五六日天])', (n, [d]) => plus(n, (wd(d) + 6) % 7 - (n.getDay() + 6) % 7 - 7)], ['上[个個]?(?:周|週|星期|礼拜|禮拜)', (n) => plus(n, -7)],
];
/** [the rest, the day it was due or 0, the day it has been waited for since or 0] */
function pastIn(text, now, chinese) {
  for (const [find, day] of chinese ? PAST_ZH : PAST_EN) {
    const re = chinese ? `(本[来來]?[应應]?[该該]|原定|[应應][该該])?(?:在|从|從|自)?(?:${find})(之前|以前|前)?(?:就)?`
      : `(?:,?\\s*\\b(?:which |it )?was)?(?:\\s*\\b(by|before|on|due|until|no later than|since|from))?\\s*\\b(?:${find})\\b(?!['’])`;
    const m = new RegExp(re, 'i').exec(text);
    if (!m) continue;
    const then = day(now, m.slice(chinese ? 2 : 2, chinese ? -1 : undefined).filter((x) => x !== undefined)), after = text.slice(m.index + m[0].length);
    const due = chinese ? Boolean(m[1] || m[m.length - 1] || /^(?:要)?(?:给|給|发|發|交|寄|还|還)/.test(after)) : Boolean(m[1]) && !/since|from/i.test(m[1]);
    return [`${text.slice(0, m.index)}${chinese ? '' : ' '}${after}`, due ? then : 0, due ? 0 : then];
  }
  return [text, 0, 0];
}
/** Takes the days out of what was said: [the rest, the day it is due or 0, waited for since or 0]. */
function dayIn(said, now) {
  const chinese = /[\u4e00-\u9fff]/.test(said);
  const [text, was, since] = pastIn(said, now, chinese);
  if (was) return [text, was, 0];
  for (const [find, day] of chinese ? ZH_DAYS : EN_DAYS) {
    const m = new RegExp(chinese ? `(?:在)?(?:${find})(?:之前|以前|前)?` : `${lead}(?:${find})\\b(?!['’])`, 'i').exec(text);
    const due = m && day(now, m.slice(1).filter((x) => x !== undefined));
    if (due) return [`${text.slice(0, m.index)}${chinese ? '' : ' '}${text.slice(m.index + m[0].length)}`, due, since];
  }
  return [text, 0, since];
}
/** "by Friday, no, by Wednesday": the day that was taken back goes, with the word that took it back. Only when nothing but a day comes after it. */
const MEND = /^(.+?)[\s,，.。]*(?:\b(?:no|sorry|wait(?! (?:for|until|till))|i mean(?:t)?)\b[\s,.]+(?:(?:sorry|wait|i mean(?:t)?)\b[\s,.]+)?|(?:不对|不對|说错了|說錯了|不,|不，|不是,|不是，)[\s,，。]*)(.+)$/i;
function mended(text, now) {
  const m = MEND.exec(text); if (!m) return text;
  const next = mended(m[2], now).replace(/^(?:应该|應該)?是/, ''), [head, had] = dayIn(m[1], now), [left, day] = dayIn(next, now);
  return had && day && !left.replace(/[\s,，.。!！]|please/gi, '') ? `${head.trim()} ${next}` : text;
}
const trim = (s) => s.replace(/\s+/g, ' ').replace(/^[\s,，.。:：!！]+|[\s,，.。:：!！?？]+$/g, '');
const cap = (s) => s.replace(/^[a-z]/, (c) => c.toUpperCase());
const nameOf = (s) => cap(trim(s).replace(/^(?:um |so |and |the |my |our )+/i, '').replace(/(?:\s+(?:has|have|just|finally|also|already|still))+$/i, '').replace(/(?<=.)(?:(?:已经|已經|刚刚|剛剛|刚|剛|终于|終於|还|還|也)\s*)+$/, '')).slice(0, 24);
// "Sam no longer owes me", "if Sam owes me": nothing to chase
const UNSURE = /\b(?:not|no longer|never|if|whether|does|did|do|maybe|think|wonder)\b|n['’]t\b|[不没沒]|如果|要是|是否/i;
const thingOf = (s) => { let t = trim(s), was; do { was = t; t = trim(t.replace(/^(?:the|a|an|that|this|my|his|her|their|some|back(?= (?:the|an?|my|his|her|our|some|\d)))\s+/i, '').replace(/\s+(?:back|please|soon|still|yet)$/i, '').replace(/^(?:一份|一个|一個|那个|那個|那份|这个|這個|我的|的)/, '').replace(/了$/, '')); } while (t !== was); return t.slice(0, 80); };
// not a person one can chase: a question, "he", "nobody"
const NOBODY = /^(?:who|what|which|how|when|why|nobody|no one|noone|everyone|everybody|someone|somebody|anyone|you|he|she|it|they|we|i|that|this|life|the world|world)\b|[谁誰我你他她它]|什么|甚麼|什麼|没人|沒人|大家/i;
const NOTHING = /^(?:nothing|anything|an? (?:hour|minute|while|bit)|\d+ (?:hours?|minutes?)|ages|long)\b|^(?:什么|甚麼|什麼|很久)/i;
// [what it looks like, who, what, 'in' when it says the thing has come, 'lent' when it went to them]
const FORMS = [
  [/^(.{1,30}?) (?:sent|gave|brought|delivered|returned|paid)(?: me)? (.+)$/i, 1, 2, 'in'], [/^i(?:'ve| have)? (?:got|received) (.+?) from (.+)$/i, 2, 1, 'in'],
  [/^(.{1,8}?)把(.+?)(?:给|給|发给|發給|发|發|寄给|寄給|交给|交給|还给|還給)我了/, 1, 2, 'in'], [/^(?:我)?收到了?(.{1,8}?)的(.+?)了?$/, 1, 2, 'in'],
  [/^i(?:'ve| have)?(?: just)? (?:lent|loaned) (my .+|(?:the|an?|our|some|\d+) .+) to (.{1,30})$/i, 2, 1, 'lent'], [/^[Ii](?:'ve| have)?(?: just)? (?:lent|loaned) ((?!(?:out|him|her|them|it|you|my|the|an?|our|some)\b)(?:\p{Lu}[\p{L}'-]*|[\p{L}'-]+(?= (?:my|the|an?|our|some|\d+) ))|my [\p{L}'-]+(?= (?:my|the|an?|our|some|\d+) )) (.+)$/u, 1, 2, 'lent'],
  [/^(.{1,30}?) borrowed (my .+?|.+(?= from me$))(?: from me)?$/i, 1, 2, 'lent'], [/^(.{1,30}?) (?:still )?has (?:still )?(?:got )?(my .+)$/i, 1, 2, 'lent'],
  [/^我(?:刚刚|剛剛|刚|剛)?把(.+?)借(?:给|給)了?([^，,]{1,8}?)了?(?:[，,]?\s*(?:要)?[还還](?:给我|給我|我)?)?$/, 2, 1, 'lent'], [/^我(?:刚刚|剛剛|刚|剛)?借(?:给|給)了?(.{1,8}?)((?:我的|[一两兩三四五六七八九十\d]).+?)了?(?:[，,]?\s*(?:要)?[还還](?:给我|給我|我)?)?$/, 1, 2, 'lent'], [/^(.{1,8}?)借(?:走了?我的?|走了|了我的?)(.+?)(?:[，,]?\s*(?:要)?[还還](?:给我|給我|我)?)?$/, 1, 2, 'lent'],
  [/^(.{1,30}?) (?:still )?owes me (.+)$/i, 1, 2], [/^(.{1,30}?) (?:has )?promised (?:me |to send (?:me )?)(.+)$/i, 1, 2], [/^(.{1,30}?) (?:will|is going to|should|has to|needs to) (?:send|give|bring|get) (?:me )?(.+)$/i, 1, 2],
  [/^(?:i am |i'm )?(?:still )?waiting (?:on|for) (.{1,30}?) (?:for|to send(?: me)?) (.+)$/i, 1, 2], [/^(?:i am |i'm )?(?:still )?waiting (?:on|for) (.+?) from (.+)$/i, 2, 1], [/^(.+?) from (.{1,30}?)$/i, 2, 1],
  [/^(.{1,8}?)(?:还|還)?欠(?:着|著)?我(.+)$/, 1, 2], [/^(.{1,8}?)(?:答应|答應)(?:了)?(?:给|給)我(.+)$/, 1, 2], [/^(.{1,8}?)(?:会|會|要)?(?:给|給|发给|發給|发|發|寄给|寄給|交给|交給|还给|還給)我(.+)$/, 1, 2], [/^(?:我)?(?:还|還)?在?等(.{1,8}?)的(.+)$/, 1, 2],
  [/^([^\s,，:：]{1,16})\s*[,，:：]\s*(.+)$/, 1, 2],
];
/** { name, what, due, since, in }, or null when who and what cannot be told. */
function understand(text, now) {
  const clean = trim(String(text).replace(/["“”「」]/g, '').replace(/[’‘]/g, "'"));
  const [rest, said, since] = dayIn(mended(clean, now), now), s = trim(rest).replace(/(?:应该|應該)(?=会|會|要|给|給)/, '');
  for (const [form, who, thing, came] of FORMS) {
    const m = form.exec(s);
    if (!m) continue;
    const name = nameOf(m[who].replace(/(?:应该|應該)$/, '')), what = thingOf(m[thing]);
    if (!name || !what || NOBODY.test(name) || /借$/.test(name) || UNSURE.test(name) || NOTHING.test(trim(m[thing])) || /^(?:what|how much)\b|[吗嗎么麼]$/i.test(what)) return null;
    // "I lent Anna a book today" says when it went, not when it is due
    const due = came === 'lent' && !/\b(?:by|until|before|due)\b|前|[还還]/i.test(clean) ? 0 : said;
    return { name, what, due, since, in: came === 'in' };
  }
  return null;
}
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
/** Do two ways of naming a thing share a word, or two Chinese characters in a row? */
function alike(a, b) {
  const parts = (s) => { const t = s.toLowerCase(), han = t.replace(/[^\u4e00-\u9fff]/g, ''); return [...(t.match(/[a-z0-9]{3,}/g) ?? []).map((x) => x.replace(/s$/, '')), ...[...han].slice(1).map((c, i) => han[i] + c), ...(han.length === 1 ? [han] : [])]; };
  const other = parts(b);
  return same(a, b) || parts(a).some((x) => other.includes(x));
}
/** The same thing: every word of one is in the other. "Q4 report" is not "Q3 report". */
function within(a, b) {
  const parts = (s) => s.toLowerCase().match(/[\u4e00-\u9fff]|[a-z0-9]+/g)?.map((x) => x.replace(/(?<=..)s$/, '')) ?? [s];
  const x = parts(a), y = parts(b), [few, many] = x.length < y.length ? [x, y] : [y, x];
  return few.every((p) => many.includes(p));
}
/** The kite that is meant: the closest one. To put one up, it has to be the same thing; to reel one in, a shared word does. */
function find(said) {
  const theirs = kites.filter((k) => same(k.name, said.name));
  return theirs.find((k) => same(k.what, said.what)) ?? theirs.find((k) => within(k.what, said.what)) ?? (said.in ? theirs.find((k) => alike(k.what, said.what)) : undefined);
}

// ---- keeping
function load(g) {
  zh = g.lang !== 'en'; w = g.lang === 'en' ? WORDS.en : WORDS.zh;
  const kept = g.load('kites', []), now = +g.now();
  kites = (Array.isArray(kept) ? kept : []).filter((k) => k && typeof k.name === 'string' && k.name.trim() && typeof k.what === 'string' && k.what.trim() && Number.isFinite(k.made))
    .slice(0, MOST).map((k, i) => ({ look: Number.isInteger(k.look) && k.look >= 0 && k.look < 4 ? k.look : i % 4, name: k.name.slice(0, 24), what: k.what.slice(0, 80), made: Math.min(now, Math.max(now - 3650 * DAY_MS, k.made)), due: Number.isFinite(k.due) && Math.abs(k.due - now) < 3650 * DAY_MS ? k.due : 0 }));
}
/** A reminder at nine on each day something is due. */
function keep(g) {
  g.save('kites', kites);
  const now = g.now(), on = new Map();
  for (const k of kites) if (k.due && days(now, k.due) < 29) { const nine = new Date(k.due); nine.setHours(9, 0, 0, 0); if (nine > now) on.set(+nine, [...(on.get(+nine) ?? []), k]); }
  try {
    g.remind?.(null);
    for (const [time, list] of [...on].sort((a, b) => a[0] - b[0]).slice(0, 10)) g.remind?.(time, say(w.remind, { n: list[0].name, t: cut(list[0].what, 60) }) + (list.length > 1 ? say(w.others, { m: list.length - 1 }) : ''));
  } catch { /* the sky works without them */ }
}

// ---- the picture
const T = (text, x, y, size = 20, more = {}) => ({ text: String(text), at: [x, y], size, ...more });
const HX = 46, HY = 230;
const round = (n) => Math.round(n * 10) / 10;
// four kinds, each with its own outline, sticks, tail and size, so that a new sky is not a row of twins
const HULLS = [
  [0, -34, 25, -10, 0, 30, -25, -10],                 // diamond, bows on its tail
  [0, -32, 23, -18, 23, 12, 0, 28, -23, 12, -23, -18], // six sides, two ribbons
  [0, -32, 36, 16, 0, 9, -36, 16],                     // wing, beads
  [-23, -28, 23, -28, 23, 22, -23, 22],                // square, one long streamer
];
const SIZES = [1, 0.9, 1.05, 0.82];
/** The kind that fewest kites have. */
const freeLook = () => [0, 1, 2, 3].sort((a, b) => kites.filter((k) => k.look === a).length - kites.filter((k) => k.look === b).length || a - b)[0];
/** A kite with its sticks and a tail that the wind takes to the right. */
function kite(look, x, y, scale, tilt, line, fill) {
  const faint = Math.max(3, line - 7), thin = Math.max(4, line - 5), flag = Math.max(3, line - 7);
  const stick = (path, smooth = false) => ({ path, smooth, line: faint, width: 2 });
  const tail = (path) => ({ path, smooth: true, line: thin, width: 2 });
  const sticks = [
    [stick([0, -34, 0, 30]), stick([-25, -10, 0, -18, 25, -10], true)],
    [stick([0, -32, 0, 28]), stick([-23, -18, 23, -18]), stick([-23, 12, 23, 12])],
    [stick([0, -32, 0, 9]), stick([-20, -3, 20, -3])],
    [stick([-23, -28, 23, 22]), stick([23, -28, -23, 22])],
  ][look];
  const tails = [
    [tail([0, 30, 12, 40, 24, 36, 34, 44, 46, 40]), ...[[12, 34, 16, 40, 12, 46], [12, 40, 8, 34, 8, 46], [34, 44, 40, 39, 39, 50], [34, 44, 29, 39, 29, 50]].map((area) => ({ area, fill: flag }))],
    [tail([-23, 12, -10, 34, 8, 36, 24, 46, 42, 42]), tail([23, 12, 34, 24, 46, 22, 56, 30])],
    [tail([0, 9, 8, 28, 24, 30, 36, 44, 52, 42]), ...[[8, 28], [24, 30], [36, 44], [52, 42]].map(([a, b]) => ({ circle: [a, b, 4], fill: flag + 2 }))],
    [{ path: [0, 22, 10, 40, 28, 30, 40, 46, 58, 34], smooth: true, line: thin, width: 6 }],
  ][look];
  return { group: [...tails, { area: HULLS[look], fill, line, width: 3 }, ...sticks], at: [round(x), round(y)], turn: tilt, scale: Math.round(scale * SIZES[look] * 100) / 100 };
}
/** A string that runs out low, above the words, and climbs to its kite from below: names stand above the kites, so no
 *  string crosses one. A late one has knots. */
function string(x, y, line, knots, width = 2) {
  const at = (t, a, b, c, d) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * d;
  const point = (t) => [at(t, HX, HX + (x - HX) * 0.15, x, x), at(t, HY, 165, 170, y)];
  const out = [{ path: Array.from({ length: 21 }, (_, i) => point(i / 20)).flat().map(round), line, width }];
  if (knots) { const [kx, ky] = point(0.35); out.push({ path: [kx - 16, ky + 4, kx + 8, ky - 12, kx + 10, ky + 8, kx - 8, ky - 9, kx + 18, ky - 2].map(round), smooth: true, line: 15, width: 2 }); }
  return out;
}
const sparks = (x, y) => [[-36, -10, -28, -8], [-42, 8, -32, 8], [30, -10, 38, -14], [34, 8, 44, 8]].map(([a, b, c, d]) => ({ path: [x + a, y + b, x + c, y + d].map(round), line: 15, width: 3 }));
/** The hand that holds them all: a spool on a stick, in a fist. */
const hand = (l) => [{ path: [16, 250, 30, 241], line: 8, width: 12 }, { circle: [HX, HY, 15], line: l, width: 3, fill: 0 }, { circle: [HX, HY, 6], line: l, width: 2, fill: 3 }, { path: [HX - 17, HY - 12, HX + 17, HY + 12], line: l, width: 3 }];
const wind = [[[150, 20, 186, 14, 222, 20], 0], [[16, 96, 46, 90, 70, 96], 1], [[492, 168, 524, 162, 556, 168], 2]].map(([p]) => ({ path: p, smooth: true, line: 4, width: 2 }));

/** Where each shown kite hangs: across in an order of its own, up by how long it has been waited for. */
function places(list, now) {
  const top = Math.max(1, ...list.map((k) => height(k, now)));
  const mix = (k) => [...k.name + k.what].reduce((n, c) => (n * 31 + c.codePointAt(0)) % 9973, 7);
  // who to chase and the late ones hang on the left: their short strings keep the knots in sight
  const first = (k) => (lateBy(k, now) > 0 || height(k, now) === top ? -height(k, now) : 0);
  const row = [...list].sort((a, b) => first(a) - first(b) || mix(a) - mix(b) || a.made - b.made);
  const step = row.length > 1 ? Math.min(150, 390 / (row.length - 1)) : 0;
  // kites waited for equally long hang in steps, the oldest highest: nothing comes lower than the words allow
  const up = (k) => {
    const same = list.filter((o) => height(o, now) === height(k, now)).sort((a, b) => a.made - b.made), gap = Math.min(22, 62 / Math.max(1, same.length - 1));
    const y = 136 - (60 * height(k, now)) / top, from = Math.min(136 - gap * (same.length - 1), Math.max(76, y - (gap * (same.length - 1)) / 2));
    return from + gap * same.indexOf(k);
  };
  return new Map(row.map((k, i) => [k, [row.length > 1 ? 306 - (step * (row.length - 1)) / 2 + step * i : 350, up(k)]]));
}
/** The whole sky. chosen: the kite in the hand, or null. dim: the one that is shown elsewhere. */
function sky(list, chosen, now, skip = null) {
  const first = list.slice(0, SHOWN), shown = chosen && !first.includes(chosen) ? [...first.slice(0, SHOWN - 1), chosen] : first, place = places(shown, now);
  const order = [...shown].sort((a, b) => (a === chosen) - (b === chosen)), shapes = [...wind], tags = [];
  for (const k of order) if (k !== skip) { const [x, y] = place.get(k); shapes.push(...string(x, y, k === chosen ? 15 : 5, lateBy(k, now) > 0, k === chosen ? 3 : 2)); }
  for (const k of order) {
    if (k === skip) continue;
    const [x, y] = place.get(k), late = lateBy(k, now) > 0, mine = k === chosen, name = cut(k.name, mine ? 11 : shown.length > 4 ? 6 : 8), wideTag = Math.min(150, wide(name) * 12 + 18);
    shapes.push(kite(k.look, x, y, mine ? 1.2 : 0.9, late ? -28 : 16, mine ? 15 : late ? 13 : 8, mine ? 4 : late ? 2 : 1));
    if (late) shapes.push(...sparks(x, y));
    const ty = round(y - (mine ? 57 : 46));
    tags.push({ box: [round(x - wideTag / 2), ty - 13, wideTag, 26], round: 8, fill: mine ? 3 : 0, line: mine ? 15 : 4, width: 2 }, T(name, round(x), ty, 20, { align: 'center', light: mine || late ? 15 : 9, bold: mine }));
  }
  return { shapes: [...shapes, ...tags, ...hand(chosen ? 15 : 11)], place };       // names last: no kite covers one
}
function put(g, { words, bottom }, shapes) {
  const [first, ...body] = words.split('\n'), top = cut(first, 40); // one line, however long the name
  return g.draw ? g.draw({ shapes, bottom, words: [top, ...body].join('\n') }) : g.show({ top, body, bottom });
}
const line = (k, now) => `${k.name}${w.colon}${cut(k.what, 22)}, ${when(k, now)}`;
const short = (k) => `${k.name}${w.colon}${cut(k.what, 22)}`;
const caption = (head, sub, light = 9) => [T(cut(head, 17), 560, 205, 36, { align: 'right', bold: true }), T(cut(sub, 34), 560, 238, 20, { align: 'right', light })];
/** The kite large on the left and what it is on the right. */
function card(k, head, sub, small, more, done) {
  return [...wind, ...string(132, 96, 9, false, 3), kite(k.look, 132, 94, 2.1, done ? 0 : 14, 15, 3), ...(done ? [{ icon: 'check', at: [132, 78], size: 48, width: 6 }] : []), ...hand(12),
    T(head, 272, 52, 36, { bold: true, room: 288 }), T(sub, 272, 122, 24, { room: 288, lines: 3 }), T(small, 272, 188, 24, { light: 11, room: 288 }), T(more, 272, 222, 20, { light: 8, room: 288 })];
}

function draw(g) {
  const now = g.now(), list = ranked(now);
  if (view === 'message') {
    const [head, sub, extra = ''] = note;
    return put(g, { words: [head, sub, extra].filter(Boolean).join('\n'), bottom: w.keysAgain }, [...wind, { path: [HX, HY, 120, 236, 196, 214, 262, 226], smooth: true, line: 8, width: 2 }, kite(0, 306, 208, 1, 108, 8, 1), ...hand(12),
      T(head, 288, 52, 36, { align: 'center', bold: true, room: 544, lines: 2 }), T(sub, 288, 118, 24, { align: 'center', room: 544, lines: 2 }), ...(extra ? [T(extra, 288, 158, 20, { align: 'center', light: 8, room: 544 })] : [])]);
  }
  if (view === 'new') return put(g, { words: `${note}\n${line(one, now)}`, bottom: note === w.fresh ? w.keysNew : w.keysBack }, card(one, one.name, one.what, when(one, now), note));
  if (view === 'in') {
    const a = age(one, now), flew = a > 1 ? say(w.flew, { n: a }) : a ? w.flewOne : w.flewNone, rest = kites.length ? say(w.left, { n: kites.length }) : w.clear;
    if (frame === 0) {                                                                       // on its way down the string
      const { shapes } = sky(ranked(now), null, now);
      return put(g, { words: `${w.reeling}\n${short(one)}`, bottom: w.keysIn }, [...shapes.map((s) => (s.text ? { ...s, light: 5 } : s.group ? s : s.line > 4 ? { ...s, line: 4 } : s)), ...string(178, 164, 15, false, 4), kite(one.look, 178, 160, 1.7, -20, 15, 4),
        { path: [214, 100, 204, 118], line: 11, width: 4 }, { path: [242, 108, 226, 128], line: 11, width: 4 }, { path: [252, 140, 234, 152], line: 11, width: 4 }, ...hand(15), ...caption(w.reeling, `${one.name}${w.colon}${one.what}`)]);
    }
    return put(g, { words: `${w.arrived}\n${short(one)}\n${flew}. ${rest}`, bottom: w.keysIn }, [...card(one, w.arrived, `${one.name}${w.colon}${one.what}`, flew, rest, true),
      ...[[44, 36, 24], [226, 30, 18], [226, 158, 22], [40, 150, 16]].map(([x, y, size]) => ({ icon: 'star', at: [x, y], size, light: 12 }))]);
  }
  if (!kites.length) {
    const demo = w.demo.map(([name, what], i) => ({ name, what, look: i, made: plus(now, [-3, -1, -5, 0][i]), due: i ? 0 : plus(now, -1) }));
    const { shapes } = sky(demo, null, now);
    return put(g, { words: `${w.title}\n${w.sayLike}\n${w.eg}`, bottom: w.keysEmpty }, [...shapes, T(w.example, 560, 20, 20, { align: 'right', light: 9, bold: true }), T(w.sayLike, 560, 206, 24, { align: 'right', bold: true }), T(w.eg, 560, 236, 20, { align: 'right', light: 11, room: 470 })]);
  }
  const chosen = at >= 0 ? list[at] : null, lead = chosen ?? list[0], { shapes } = sky(list, chosen, now), hidden = kites.length - Math.min(kites.length, SHOWN);
  const head = chosen ? chosen.name : say(w.chase, { n: list[0].name }), told = `${cut(lead.what, 22)}, ${when(lead, now)}`;
  return put(g, { words: [chosen ? `${chosen.name}${w.colon}${cut(chosen.what, 14)}` : head, chosen ? when(chosen, now) : told, ...list.filter((k) => k !== lead).slice(0, 2).map((k) => line(k, now))].join('\n'), bottom: chosen ? w.keysKite : w.keysHand }, [...shapes, ...caption(head, `${cut(lead.what, 30 - wide(when(lead, now)) - 3)}  ·  ${when(lead, now)}`, lateBy(lead, now) > 0 ? 15 : 9), ...(hidden ? [T(say(w.more, { n: hidden }), 82, 236, 20, { light: 8 })] : [])]);
}

// ---- what happens
const tell = (...lines) => { view = 'message'; note = lines; };
/** A sentence that was understood: a kite goes up, or one comes in. false: there is no such kite. */
function take(g, said) {
  const now = +g.now(), had = find(said);
  if (said.in) {
    if (!had) return false;
    one = had; kites = kites.filter((k) => k !== had); view = 'in'; frame = 1; since = now; keep(g); return true;
  }
  // already up: nothing is written unless the day changed, so no way back is offered for nothing
  if (had) {
    one = had; view = 'new';
    if (!said.due || said.due === had.due) note = w.already; else { had.due = said.due; note = w.moved; keep(g); }
    return true;
  } else {
    if (kites.length >= MOST) { tell(w.full, w.fullMore); return true; }
    const made = said.since ? now - days(said.since, now) * DAY_MS : now;
    one = { name: said.name, what: said.what, made, due: said.due, look: freeLook() }; kites.push(one); note = w.fresh;
  }
  view = 'new'; keep(g); return true;
}
async function speak(g) {
  busy = true;
  let text = '';
  try { text = String((await g.listen(w.hint)) ?? '').trim(); } finally { busy = false; }
  const said = text ? understand(text, g.now()) : null;
  if (!text) tell(w.deaf, w.again, w.eg);
  else if (!said) tell(w.unclear, w.like, say(w.heard, { t: cut(text, 40) }));
  else if (!take(g, said)) tell(w.nothing, `${said.name}${w.colon}${said.what}`);
  draw(g);
}
function reel(g) {
  one = ranked(g.now())[at]; kites = kites.filter((k) => k !== one); view = 'in'; frame = 0; since = +g.now(); keep(g); draw(g);
  const mine = run += 1;
  setTimeout(() => { if (mine === run && view === 'in' && frame === 0) { frame = 1; draw(g); } }, 1100);
}
const home = () => { view = 'sky'; at = -1; frame = 0; };
function swipe(g, by) {
  if (busy) return;
  if (view === 'in' && by > 0) { run += 1; kites.push(one); keep(g); view = 'sky'; at = ranked(g.now()).indexOf(one); } else if (view === 'new' && by > 0 && note === w.fresh) { kites = kites.filter((k) => k !== one); keep(g); home(); } else if (view !== 'sky') home();
  else if (kites.length) at = ((at + 1 + by + kites.length + 1) % (kites.length + 1)) - 1;
  draw(g);
}

app({
  start(g) { load(g); home(); run += 1; draw(g); },
  tap(g) {
    if (busy) return undefined;
    if (view === 'in' && +g.now() - since < 700) return undefined;                 // one tap too many: the way back stays
    if (view === 'in' || view === 'new' || (view === 'message' && note[0] !== w.deaf && note[0] !== w.unclear)) { run += 1; home(); return draw(g); }
    if (view === 'sky' && at >= 0 && kites.length) return reel(g);
    return speak(g);
  },
  up(g) { swipe(g, -1); },
  down(g) { swipe(g, 1); },
  tick(g) { if (!busy && !(view === 'in' && frame === 0)) draw(g); },
  said(g, words, found) {
    load(g);
    // asked with nothing kept: say so, the example sky would pass for an answer
    if (found.ask) { home(); if (!kites.length) tell(w.clear, w.sayLike, w.eg); draw(g); return true; }
    // the line says who and what; the day still stands in the words
    const said = understand(words, g.now());
    if (!said || !take(g, said)) return false;
    draw(g); return true;
  },
});
