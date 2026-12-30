// Ready Together: every dish done at the same moment. Say the dishes and their minutes; it says
// when to start each one, and when you run late the rest moves along.
const WORDS = {
  en: {
    title: 'Ready Together', hello: ['Say each dish and how long it takes:', '"chicken 75, potatoes 40, beans 8,', 'eat at half past six"'],
    helloKeys: 'Tap: talk   Down: show me an example', hint: 'The dishes and their minutes, like:\n"chicken 75, potatoes 40, beans 8, eat at half past six"', hintOne: 'This dish again, like "potatoes 45", or "remove it"',
    example: 'EXAMPLE', full: 'Eight dishes are the most. Left out: {d}', onward: 'Tap: go on', none: 'No dish with minutes in that. I heard:', again: 'Tap: say it again   Down: an example', deaf: 'I did not hear anything. Tap to try again.', keysDeaf: 'Tap: talk again   Swipe: back', nowIs: 'now {t}', eatIs: 'eat {t}', home: 'eat at {t}', gap: '. ', startAt: 'Next: start {d} at {t}',
    eatAt: 'Eat at {t}', add: 'Add a dish', fresh: 'Start again with a new dinner', pillGo: 'Go', pillFresh: 'New dinner', go: 'Go: the plan is right', min: '{n} min',
    keysGo: 'Tap: go   Up: check the dishes', keysDish: 'Tap: say this dish again   Swipe: move', keysEat: 'Tap: change the time   Swipe: move', keysRow: 'Tap: choose   Swipe: move',
    keysTime: 'Tap: good   Up: later   Down: earlier', soon: 'Too soon: {n} more min are needed.',
    now: 'NOW: start {d}', late: 'Dinner moves to {t} if you start now.', next: 'Next: {d} in {n}', at: '{t}  {d}', on: '{d}: {n} to go', done: '{d}: done',
    keysNow: 'Tap: started   Up: 10 min later', keysRun: 'Up: all 10 min later   Down: back', keysOn: 'Up: all 10 min later   Down: undo start', keysSure: 'Tap: yes, started   Down: no',
    early: 'Start {d} now already?', earlyWhy: 'It would be done at {t}.', allOn: 'Everything is on. Ready in {n}.', ready: 'Everything is ready. Enjoy!', keysReady: 'Tap: a new dinner',
    remind: 'Ready Together: start {d} now', bad: 'I can\'t remind you: keep this open.', sample: [['Roast chicken', 75], ['Potatoes', 40], ['Beans', 8]],
  },
  zh: {
    title: '一起上桌', hello: ['说出每道菜和需要的时间：', '“鸡75分钟，土豆40分钟，青菜8分钟，', '六点半吃饭”'],
    helloKeys: '轻点：说话   下滑：看例子', hint: '每道菜和分钟数，比如：\n“鸡75分钟，土豆40分钟，青菜8分钟，六点半吃饭”', hintOne: '再说一次这道菜，比如“土豆45分钟”，或说“去掉”',
    example: '示例', full: '最多八道菜。没放进来的：{d}', onward: '轻点：继续', none: '没有听到带分钟数的菜。我听到的是：', again: '轻点：再说一次   下滑：看例子', deaf: '什么也没听到。轻点再试一次。', keysDeaf: '轻点：再说一次   滑动：返回', nowIs: '现在 {t}', eatIs: '开饭 {t}', home: '{t} 开饭', gap: '。', startAt: '接下来 {t} 开始做{d}',
    eatAt: '{t} 开饭', add: '加一道菜', fresh: '重新开始', pillGo: '开始', pillFresh: '重新开始', go: '开始：计划没问题', min: '{n}分钟',
    keysGo: '轻点：开始   上滑：检查', keysDish: '轻点：重说这道菜   滑动：移动', keysEat: '轻点：改时间   滑动：移动', keysRow: '轻点：选择   滑动：移动',
    keysTime: '轻点：好   上滑：晚一点   下滑：早一点', soon: '太早了：还需要多{n}分钟。',
    now: '现在开始做：{d}', late: '现在开始的话，{t} 开饭。', next: '下一个：{d}，还有{n}', at: '{t}  {d}', on: '{d}：还要{n}', done: '{d}：好了',
    keysNow: '轻点：开始了   上滑：推迟10分钟', keysRun: '上滑：全部推迟10分钟   下滑：返回', keysOn: '上滑：全部推迟10分钟   下滑：撤回开始', keysSure: '轻点：是，开始了   下滑：不',
    early: '现在就开始做{d}？', earlyWhy: '那样 {t} 就好了。', allOn: '都在做了。还有{n}开饭。', ready: '全部好了，请慢用！', keysReady: '轻点：新的一餐',
    remind: '一起上桌：现在开始做{d}', bad: '没法提醒你，请别关闭应用。', sample: [['烤鸡', 75], ['土豆', 40], ['青菜', 8]],
  },
};
const ms = (g) => g.now().getTime();
const MIN = 60000;
let w, plan, view = 'hello', at = 0, heard = '', warn = '', busy = false, again = null, left, full = '';
const say = (s, o = {}) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
const two = (n) => String(n).padStart(2, '0');
let time = (ms) => { const d = new Date(ms); return `${d.getHours()}:${two(d.getMinutes())}`; };
const zhText = (s) => /[\u4e00-\u9fff]/.test(s);
const span = (ms) => { const m = Math.max(1, Math.ceil(ms / MIN)); return m < 60 ? say(w.min, { n: m }) : `${Math.floor(m / 60)}:${two(m % 60)} h`; };
const low = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

// ---- from a sentence to dishes: "chicken 75, potatoes 40 minutes and beans 8, eat at half past six"
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
function zhNumber(s) {
  let sum = 0, digit = 0;
  for (const c of s) { const n = '零一二三四五六七八九'.indexOf(c.replace(/[两兩]/, '二')); if (c === '百') { sum += (digit || 1) * 100; digit = 0; } else if (c === '十') { sum += (digit || 1) * 10; digit = 0; } else digit = n; }
  return sum + digit;
}
const plainNumbers = (text) => text.toLowerCase().replace(/[’]/g, "'").replace(/\b([ap])\.m\b\.?/g, '$1m')
  .replace(new RegExp(`\\b(${Object.keys(TENS).join('|')})(?:[ -](${ONES.slice(1, 10).join('|')}))?\\b`, 'g'), (_, t, o) => TENS[t] + (o ? ONES.indexOf(o) : 0))
  .replace(new RegExp(`\\b(${ONES.join('|')})\\b`, 'g'), (o) => ONES.indexOf(o))
  .replace(/[零一二两兩三四五六七八九十百]+(?=\s*(?:分|个|個|小|点|點|刻|度|人|吃|[开開][饭飯]|上桌|$|[,，。、]))|(?<=[零一二两兩三四五六七八九十][点點])[二三四五]?十[一二三四五六七八九]?/g, zhNumber);
/** Numbers that are not minutes: the heat of the oven and how many people come. */
const noise = (s) => s.replace(/(?:\bat )?\b\d{2,3} ?(?:degrees|°)(?: (?:celsius|fahrenheit|c|f)\b)?|\d{2,3} ?度/g, ' ').replace(/\b(?:at|on) (?:1[2-9]\d|[2-4]\d\d)\b(?! ?min)/g, ' ').replace(/\b(?:at |on )?gas mark \d\b/g, ' ')
  .replace(/\b(?:for |serves )?\d+ (?:people|persons|guests|of us|servings|portions)\b/g, ' ').replace(/\d+\s*(?:个人|個人|人份?)/g, ' ');
/** Lengths of time in one form: "1 hour, 15 minutes", "half an hour", "an hour and a half" become "75 min". */
const plainMinutes = (s) => {
  const h = (x) => Number(x) || 1;
  return s.replace(/\b3 quarters of an hour\b/g, ' 45 min ').replace(/\b(?:a )?quarter of an hour\b/g, ' 15 min ')
    .replace(/\b(\d+|an?) (?:hours?|hrs?) and (?:(a|1) half|(a|1) quarter|3 quarters)\b/g, (_, n, half, quarter) => ` ${h(n) * 60 + (half ? 30 : quarter ? 15 : 45)} min `)
    .replace(/\b(?:a )?couple of (min|hour)/g, '2 $1').replace(/\b(\d+) and (?:a|1) quarter hours?\b/g, (_, n) => ` ${n * 60 + 15} min `).replace(/\b(\d+) and (?:a|1) half hours?\b/g, (_, n) => ` ${n * 60 + 30} min `).replace(/\b(?:half an|a half|half a) hour\b/g, ' 30 min ')
    .replace(/\b(\d+|an?) (?:hours?|hrs?)(?:,? and |, | )(\d+) ?min(?:ute)?s?\b/g, (_, n, m) => ` ${h(n) * 60 + Number(m)} min `)
    .replace(/\b(\d+|an?) (?:hours?|hrs?) (\d+)\b/g, (_, n, m) => ` ${h(n) * 60 + Number(m)} min `)
    .replace(/\b(\d+(?:\.\d+)?|an?) ?(?:hours?|hrs?|h)\b/g, (_, n) => ` ${Math.round(h(n) * 60)} min `)
    .replace(/(\d+)\s*[个個]半[小钟鐘]?[时時头頭]?/g, (_, n) => ` ${n * 60 + 30} min `).replace(/半[个個]?[小钟鐘][时時头頭]/g, ' 30 min ').replace(/([123])\s*刻[钟鐘]/g, (_, n) => ` ${n * 15} min `)
    .replace(/(\d+)\s*[个個]?小[时時]\s*(?:(\d+)\s*分[钟鐘]?|(半))?/g, (_, n, m, half) => ` ${n * 60 + (half ? 30 : Number(m ?? 0))} min `)
    .replace(/(?<!\d\s*[点點]\s*\d*)(\d+)\s*(?:min(?:ute)?s?\b|分[钟鐘]?)/g, ' $1 min ')   // not the minutes of a clock time
    .replace(/(?<!\b(?:at|by) \d?)(\d+)(?: min)?\s*(?:to|or|-|–|到|至)\s*(\d+)(?= min|\s*(?:$|[,，.。、]))/g, (_, a, b) => Math.max(a, b));   // "8 to 10 minutes"
};
/** Takes "eat at half past six" or "eat in two hours" out of the text: [the rest, the moment or 0]. */
function eatTime(text, now) {
  let at = 0;
  // the first such moment from now on; either: it may be morning or evening
  const set = (h, m, either) => {
    for (const day of [0, 1]) for (const hour of either ? [h % 12, h % 12 + 12] : [h % 24]) { const d = new Date(now); d.setDate(d.getDate() + day); d.setHours(hour, m, 0, 0); if (!at && d.getTime() > now) at = d.getTime(); }
    return ', ';
  };
  const LEAD = "(?:\\b(?:and|so|then)\\b )?(?:\\b(?:we'd|i'd|we'll|i'll|we're|i'm|we|i)\\b )?(?:\\b(?:want to|wanna|would like to|like to|have to|plan to|will|are|am|to)\\b )*", EAT = '(?:\\b(?:eat|eating|have dinner|have lunch|dinner|lunch|breakfast|supper|serve|serving|be ready|ready|done|have it)\\b )';
  const rest = text
    .replace(/(早上|上午|中午|下午|晚上|今晚|傍晚|凌晨)?\s*(\d{1,2})\s*[点點](?:钟|鐘)?(?:(半)|([123])\s*刻|(\d{1,2})\s*分?)?\s*(?:我们|我們)?(?:要|想)?(?:吃[饭飯]?|[开開][饭飯]|上桌)?/, (all, part = '', h, half, quarter, m) => {
      h = Number(h); m = half ? 30 : quarter ? quarter * 15 : Number(m ?? 0); if (h > 24 || m > 59) return all;
      if (/下午|傍晚/.test(part) || (/晚/.test(part) && h !== 12) || (/中午/.test(part) && h < 6)) h = h % 12 + 12; else if (/晚|凌晨/.test(part) && h === 12) h = 0;
      return set(h, m, !part && h >= 1 && h <= 12);
    })
    .replace(/(\d+) min\s*(?:后|後|以后|以後|之后|之後)\s*(?:吃[饭飯]?|[开開][饭飯]|上桌)/, (_, n) => { at = now + n * MIN; return '，'; })
    .replace(new RegExp(`${LEAD}${EAT}(?:is )?(?:in|within) +(\\d+) min`), (_, n) => { at = now + n * MIN; return ', '; })
    .replace(new RegExp(`${LEAD}${EAT}?(?:is )?(?:ready )?\\b(?:at|by) (?:(noon|midday|12 noon)|(midnight)|(?:(half|quarter|\\d{1,2})(?: min(?:utes)?)? +(past|after|to|before) |(half) )?(\\d{1,2})(?:[:. ](\\d\\d))?(?!\\d)(?: ?(o'clock|am|pm)\\b)?(?: (?:in the |this )?(morning|afternoon|evening|tonight|at night)\\b)?(?! *(?:min|degrees)))`),
      (all, noon, midnight, part, way, britishHalf, h, m, ap, when) => {
        if (!/[ap]m/.test(ap ?? '')) ap = when === 'morning' ? 'am' : when ? 'pm' : ap;
        if (noon) return set(12, 0, false);
        if (midnight) return set(0, 0, false);
        h = Number(h); m = Number(m ?? 0); const clock = h >= 1 && h <= 12;
        if (h > 23 || m > 59) return all;
        if (britishHalf) m = 30;
        if (part) { m = part === 'half' ? 30 : part === 'quarter' ? 15 : Number(part); if (/to|before/.test(way)) { m = 60 - m; h = (h + 23) % 24; } }
        if (ap === 'pm') h = h % 12 + 12; else if (ap === 'am') h %= 12;
        return set(h, m, clock && !/[ap]m/.test(ap ?? ''));
      });
  return [rest, at];
}
const FILLER = /^(?:it|that|this|to|too|for|at|in|on|by|of|min|past|about|around|or|and|then|no|not|i|we|you|they|want|eat|eating|make|change|said|say|is|be|please|people|dinner|lunch|now|just|only|the|a|an|me|them|s|actually|should|take|takes|need|needs|sorry|wait|分|分钟|后|要|是|不|改成|改|它)$/;
/** A name without the small words around it; '' when nothing else is left. */
const tidy = (s) => {
  let t = s.replace(/["“”.!?:]/g, ' ').replace(/\s+/g, ' ').replace(/^[\s-]+|[\s-]+$/g, ''), was;
  do { was = t; t = t.replace(/^know (?=the )/, '').replace(/^(?:and|then|also|plus|with|the|a|an|some|my|for|of|i'm|i am|we're|we are|we've got|i've got|we|i|making|make|cooking|cook|having|have|got|there's|is|it's|no|um|uh|okay|ok|so|well)\s+/, '').replace(/\s+(?:takes?|needs?|for|is|are|about|around|and|will take|which|that|in|of|at|on)$/, '').replace(/^(?:然后|然後|还有|還有|再|我要做|我做|做)/, '').replace(/(?:要|需要|大概|大约)$/, '').trim(); } while (t !== was);
  if (t.split(' ').every((x) => FILLER.test(x))) return '';
  return t.slice(0, 24).trim().replace(/^[a-z]/, (c) => c.toUpperCase());
};
function dishesIn(text) {
  const out = []; let open = '';
  const put = (name, min) => {
    // "then it has to rest for ten" belongs to the dish before it
    if (out.length && /\bit(?:'s)? (?:has|needs|must|should|rests?|will)\b|\brest(?:s|ing)?\b|^\s*(?:然后|然後)?(?:静置|靜置|醒)/.test(name)) { out.at(-1).min = Math.min(1440, out.at(-1).min + min); return; }
    name = tidy(name); if (name && min >= 1 && min <= 1440) out.push({ name, min }); };
  for (const [, piece, after] of `${text},`.matchAll(/([^,，、;；。\n]*?)(\band\b|\bthen\b|然后|然後|还有|還有|[,，、;；。\n]|\.(?=\s|,|$))/g)) {
    let rest = piece.trim(), found = false;
    const first = /^(\d+)(?: min)?\s+(?:for |of )?(\D+)$/.exec(rest);
    if (first && !tidy(open)) { put(first[2], Number(first[1])); open = ''; continue; }
    for (let m; (m = /^(\D*?)\s*(\d+)(?:\s*min)?\b/.exec(rest)); rest = rest.slice(m[0].length)) { put(`${open} ${m[1]}`, Number(m[2])); open = ''; found = true; }
    open = found ? rest : `${open} ${rest}${after === 'and' ? ' and' : ''}`;
  }
  return out;
}
function understand(text, now) { const [rest, eat] = eatTime(plainMinutes(noise(plainNumbers(text))), now); return { dishes: dishesIn(rest), eat }; }

// ---- the plan: { eat, dishes: [{ name, min, on }], going } ; on is when it was really started
const longest = () => Math.max(...plan.dishes.map((d) => d.min)) * MIN;
const starts = (d) => plan.eat - d.min * MIN;
const waiting = () => plan.dishes.filter((d) => !d.on).sort((a, b) => b.min - a.min);
/** The dinner can't be before the last dish that is on is done. */
const settle = () => { for (const d of plan.dishes) if (d.on) plan.eat = Math.max(plan.eat, d.on + d.min * MIN); };
const round = (ms) => Math.ceil(ms / (5 * MIN)) * 5 * MIN;
/** An example is written down only once it was started. */
function keep(g) { if (!plan.example || plan.going) g.save('plan', plan); }
/** One reminder for each start. Reminders have to be a minute apart: dishes that start together share one. */
async function setReminders(g) {
  warn = '';
  const later = plan.going ? waiting().filter((d) => starts(d) > ms(g)) : [], groups = new Map();
  for (const d of later) groups.set(starts(d), [...(groups.get(starts(d)) ?? []), low(d.name)]);
  try {
    await g.remind(null);
    for (const [when, names] of groups) await g.remind(when, say(w.remind, { d: names.join(', ').slice(0, 80) }));
  } catch { warn = w.bad; draw(g); }
}
let line = Promise.resolve(), asked = 0;
/** One change after the other; of several that wait, only the newest is made. */
function remind(g) { const mine = asked += 1; line = line.then(() => (mine === asked ? setReminders(g) : undefined)); return line; }
const rows = () => [...plan.dishes.map((d) => ({ kind: 'dish', d, text: `${d.name}  ${say(w.min, { n: d.min })}` })), { kind: 'eat', text: say(w.eatAt, { t: time(plan.eat) }) }, { kind: 'go', text: w.go }, { kind: 'add', text: w.add }, { kind: 'fresh', text: w.fresh }];

const T = (text, x, y, size = 22, more = {}) => ({ text: String(text), at: [x, y], size, ...more });
/** The picture, and the same screen in words: for a screen reader, and for glasses that take no pictures. */
const put = (g, { top, body, bottom }, shapes) => (g.draw ? g.draw({ shapes, bottom, words: [top, ...[body].flat()].filter((l) => l.trim()).join('\n') }) : g.show({ top, body, bottom }));
/** The dinner as bars that all end at the same moment: now is the bright line, and it runs towards the finish. */
function chart(g, { from = 74, to = 250, chosen = -1, finish = false } = {}) {
  const now = Math.floor(ms(g) / MIN) * MIN, n = plan.dishes.length, row = Math.min(42, (to - from) / n), right = 522, left = 176, thick = Math.min(24, row - 8);
  const ends = finish ? plan.eat : Math.max(plan.eat, now), begin = Math.min(now, ...plan.dishes.map((d) => d.on || starts(d))), x = (t) => left + ((t - begin) / Math.max(MIN, ends - begin)) * (right - left);
  const size = Math.max(18, Math.min(24, row - 10)), out = [{ path: [right, from - 6, right, to], line: finish ? 15 : 8, width: finish ? 5 : 3 }, { icon: 'flag', at: [right + 22, from + 10], size: 34, light: finish ? 15 : 9 }];
  plan.dishes.forEach((d, i) => {
    const y = from + (i + 0.5) * row, start = d.on || starts(d), end = d.on ? d.on + d.min * MIN : plan.eat, on = i === chosen, going = d.on && end > now, over = d.on && end <= now;
    if (on) out.push({ box: [2, y - row / 2 + 1, left - 10, row - 2], round: 10, line: 15, width: 2, fill: 1 });
    out.push(T(d.name, 16, y, d.name.length > (zhText(d.name) ? 6 : 11) ? 20 : size, { bold: on || Boolean(going), light: over ? 6 : on || going || chosen < 0 ? 14 : 8, room: 150 }));
    const a = x(start), b = Math.max(a + 6, x(end));
    out.push({ box: [a, y - thick / 2, b - a, thick], round: thick / 2, line: over ? 5 : going ? 13 : 7, width: 2, fill: over ? 3 : 1 });
    if (going && x(now) > a + 8) out.push({ box: [a, y - thick / 2, x(now) - a, thick], round: thick / 2, fill: 9 });
    else if ((b - a <= 70 || thick < 20) && !d.on) out.push(...(a < left + 40 ? [{ box: [a + 16, y - 9, 44, 18], fill: 0 }, T(d.min, a + 38, y, 20, { align: 'center', light: 4 })] : [T(d.min, a - 8, y, Math.min(20, size), { align: 'right', light: 4 })]));
    else if (b - a > 70 && thick >= 20) out.push(T(say(w.min, { n: d.min }), (a + b) / 2, y, Math.min(20, size), { align: 'center' }));
  });
  if (!finish && plan.going) out.push({ path: [x(now), from - 8, x(now), to], line: 15, width: 2 }, { area: [x(now) - 7, from - 16, x(now) + 7, from - 16, x(now), from - 5], fill: 15 });
  return out;
}
/** A name with room beside it for what matters more: the time. */
const brief = (s, room = 15) => { const most = zhText(s) ? Math.floor(room / 2) : room; return s.length > most ? `${s.slice(0, most - 1).trim()}...` : s; };
/** One big line and a small one beside it. */
const headline = (big, small, more = {}) => [T(big, 16, 26, 24, { bold: true, room: 480, ...more }), T(small, 560, 26, 20, { align: 'right', light: 4, room: 150 })];
/** While a dinner is on, the first screen of the glasses says when it is eaten. */
function leave(g, now) {
  const line = plan.going && !plan.example && plan.eat > now ? say(w.home, { t: time(plan.eat) }) : '';
  if (line !== left && view !== 'time') { left = line; g.home?.(line || null, plan.eat); }
}
function draw(g) {
  const now = ms(g), top = (s) => `${plan.example ? `${w.example}   ` : ''}${s}   ${say(w.nowIs, { t: time(now) })}`;
  leave(g, now);
  if (view === 'none' && !heard) return put(g, { top: w.title, body: [w.deaf, '', ...w.hello.slice(1)], bottom: plan.dishes.length ? w.keysDeaf : w.again }, [{ icon: 'mic', at: [288, 48], size: 64, light: 9 }, T(w.deaf, 288, 116, 24, { align: 'center', bold: true, room: 550 }), ...w.hello.slice(1).map((l, i) => T(l, 288, 172 + i * 34, 24, { align: 'center', light: 4, room: 550 }))]);
  if (view === 'hello') return put(g, { top: w.title, body: w.hello, bottom: w.helloKeys }, [...[[60, 300], [150, 210], [290, 70]].flatMap(([a, len], n) => [{ box: [130 + a, 22 + n * 28, len, 16], round: 8, line: 9 - n, width: 2, fill: 2 }]), { path: [490, 12, 490, 104], line: 15, width: 4 }, { icon: 'cup', at: [526, 58], size: 46 }, { icon: 'flame', at: [66, 58], size: 60, light: 12 }, T(w.hello[0], 288, 140, 24, { align: 'center', bold: true, room: 556 }), T(w.hello.slice(1).join(zhText(w.hello[1]) ? '' : ' '), 288, 204, 24, { align: 'center', light: 4, room: 500, lines: 2 })]);
  if (view === 'none') return put(g, { top: w.title, body: [w.none, `"${heard.slice(0, 120)}"`], bottom: w.again }, [{ icon: 'speech', at: [288, 52], size: 70, light: 9 }, T(w.none, 288, 124, 24, { align: 'center', bold: true, room: 540, lines: 2 }), T(`"${heard.slice(0, 120)}"`, 288, 204, 20, { align: 'center', light: 4, room: 520, lines: 3 })]);
  if (view === 'time') { const short = Math.ceil((now + longest() - plan.eat) / MIN); return put(g, { top: w.title, body: ['', say(w.eatAt, { t: time(plan.eat) }), '', short > 0 ? say(w.soon, { n: short }) : ''], bottom: w.keysTime }, [{ icon: 'up', at: [288, 26], size: 44, light: 10 }, T(time(plan.eat), 288, 118, 128, { align: 'center', bold: true }), { icon: 'down', at: [288, 206], size: 44, light: 10 }, { icon: 'cup', at: [66, 116], size: 70, light: 9 }, ...(short > 0 ? [T(say(w.soon, { n: short }), 288, 240, 20, { align: 'center', light: 15, room: 560 })] : [])]); }
  if (view === 'check' && full) return put(g, { top: top(w.title), body: say(w.full, { d: full }), bottom: w.onward }, [T(say(w.full, { d: full }), 288, 120, 24, { align: 'center', bold: true, room: 540, lines: 5 })]);
  if (view === 'check') {
    const all = rows(), from = Math.max(0, Math.min(at - 3, all.length - 6));
    const kind = all[at].kind, n = plan.dishes.length, pills = [['go', w.pillGo], ['add', w.add], ['fresh', w.pillFresh]];
    const picture = [...headline(say(w.eatAt, { t: time(plan.eat) }), plan.example ? w.example : say(w.nowIs, { t: time(now) }), { light: kind === 'eat' ? 15 : 11 }), ...(kind === 'eat' ? [{ box: [2, 4, 300, 44], round: 10, line: 15, width: 2 }] : []), ...chart(g, { from: 62, to: 62 + Math.min(142, n * 38), chosen: kind === 'dish' ? at : -1 }),
      ...pills.flatMap(([k, t], i) => [{ box: [8 + i * 189, 211, 181, 38], round: 19, line: kind === k ? 15 : 4, width: 2, fill: kind === k ? 13 : 0 }, T(t, 98 + i * 189, 230, 20, { align: 'center', bold: kind === k, light: kind === k ? 0 : 4, room: 166 })])];
    return put(g, { top: top(w.title), body: all.slice(from, from + 6).map((r, i) => `${from + i === at ? '> ' : '   '}${r.text}`), bottom: { go: w.keysGo, dish: w.keysDish, eat: w.keysEat }[kind] ?? w.keysRow }, picture);
  }
  const wait = waiting(), next = wait[0], head = top(say(w.eatAt, { t: time(plan.eat) }));
  if (!next && plan.eat <= now) return put(g, { top: head, body: ['', w.ready], bottom: w.keysReady }, [T(w.ready, 288, 30, 36, { align: 'center', bold: true, room: 556 }), ...chart(g, { finish: true })]);
  const trouble = warn ? [{ box: [0, 226, 576, 28], fill: 0 }, T(warn, 288, 238, 20, { align: 'center', bold: true, room: 560 })] : [];
  const others = [...wait.slice(1).map((d) => say(w.at, { t: time(starts(d)), d: d.name })), ...plan.dishes.filter((d) => d.on).map((d) => (d.on + d.min * MIN > now ? say(w.on, { d: d.name, n: span(d.on + d.min * MIN - now) }) : say(w.done, { d: d.name })))];
  const body = (...lines) => [...lines, '', ...others.slice(0, 5 - lines.length - (warn ? 1 : 0)), ...(warn ? [warn] : [])];
  const keys = plan.dishes.some((d) => d.on) ? w.keysOn : w.keysRun;       // with something started, down takes that start back
  if (!next) return put(g, { top: head, body: body(say(w.allOn, { n: span(plan.eat - now) })), bottom: keys }, [...headline(say(w.allOn, { n: span(plan.eat - now) }), say(w.eatIs, { t: time(plan.eat) }), { size: 25, room: 480 }), ...chart(g), ...trouble]);
  if (view === 'sure') return put(g, { top: head, body: ['', say(w.early, { d: low(next.name) }), say(w.earlyWhy, { t: time(now + next.min * MIN) })], bottom: w.keysSure }, [{ icon: 'clock', at: [288, 52], size: 72, light: 12 }, T(say(w.early, { d: low(next.name) }), 288, 134, 36, { align: 'center', bold: true, room: 550, lines: 2 }), T(say(w.earlyWhy, { t: time(now + next.min * MIN) }), 288, 212, 24, { align: 'center', light: 4, room: 550 })]);
  if (starts(next) > now) return put(g, { top: head, body: body(say(w.next, { d: low(next.name), n: span(starts(next) - now) })), bottom: keys }, [...headline(say(w.next, { d: brief(low(next.name)), n: span(starts(next) - now) }), say(w.eatIs, { t: time(plan.eat) })), ...chart(g, { chosen: plan.dishes.indexOf(next) }), ...trouble]);
  const late = now - starts(next) >= MIN ? [say(w.late, { t: time(now + next.min * MIN) })] : [];
  return put(g, { top: head, body: body(say(w.now, { d: low(next.name) }).replace(/^NOW/, '*** NOW'), ...late), bottom: w.keysNow }, [{ box: [4, 4, 568, 50], round: 14, fill: 13 }, { icon: 'bell', at: [34, 29], size: 34, light: 0, width: 3 }, T(say(w.now, { d: brief(low(next.name), 20) }), 64, 29, 24, { bold: true, light: 0, room: 495 }), ...chart(g, { from: 82, to: 82 + Math.min(late.length ? 140 : 168, plan.dishes.length * 42), chosen: plan.dishes.indexOf(next) }), ...late.map((l) => T(l, 288, 240, 20, { align: 'center', light: 4, room: 560 }))]);
}
function take(g, dishes, eat, example = plan.example && !dishes.length) {
  if (plan.example && !example) plan = blank();
  const all = [...plan.dishes, ...dishes], most = new Set([...all].sort((a, b) => b.min - a.min).slice(0, 8));      // eight at most: the longest stay, they set the time
  plan.dishes = all.filter((d) => most.has(d)); full = all.filter((d) => !most.has(d)).map((d) => d.name).join(', ');
  if (eat) plan.eat = eat;
  if (!plan.eat || (!eat && plan.eat < ms(g) + longest())) plan.eat = round(ms(g) + longest() + 2 * MIN);
  view = 'check'; at = rows().findIndex((r) => r.kind === (plan.eat < ms(g) + longest() ? 'eat' : 'go'));
  keep(g); remind(g);
}
async function listen(g, hint) {
  if (busy) return '';
  busy = true;
  try { return String(await g.listen(hint) ?? '').trim(); } finally { busy = false; }
}
async function speak(g) {
  const text = await listen(g, w.hint);
  const { dishes, eat } = understand(text, ms(g));
  again = speak; heard = text;
  if (!text) view = 'none';
  else if (dishes.length) take(g, dishes, eat);
  else { view = plan.dishes.length ? 'check' : 'none'; if (eat && plan.dishes.length) take(g, [], eat); }
  draw(g);
}
async function sayAgain(g, dish) {
  const text = await listen(g, w.hintOne), n = plan.dishes.indexOf(dish), found = understand(text, ms(g)).dishes[0], numbers = plainMinutes(noise(plainNumbers(text))).match(/\d+/g);
  if (!text && n >= 0) { again = () => sayAgain(g, dish); heard = ''; view = 'none'; return draw(g); }
  const said = plainMinutes(noise(plainNumbers(text))), set = (min) => { plan.dishes[n].min = Math.max(1, Math.min(1440, Number(min))); };
  const gone = /\b(?:remove|delete)\b|\btake (?:it|this|that)(?: (?:one|1))? (?:off|away|out)\b|\bleave (?:it|this|that)(?: (?:one|1))? out\b|\bwithout it\b|去掉|删|刪|不要/i.test(said) && !/\d+ ?min|\d+ ?分/.test(said);
  const more = /(\d+)\s*(?:min(?:ute)?s?\s+)?(?:more|extra|longer)\b|\b(?:add|plus)\s+(\d+)|(?:再加|多加|多|加)\s*(\d+)/i.exec(said), less = /(\d+)\s*(?:min(?:ute)?s?\s+)?(?:less|fewer|shorter)\b|\btake off (\d+)|(?:少|减|減)\s*(\d+)/i.exec(said);
  const notThat = /(\d+)(?:\s*min(?:ute)?s?|\s*分[钟鐘]?)?\s*,?\s*(?:and )?not \d+/i.exec(said);
  if (n >= 0 && gone) plan.dishes.splice(n, 1);
  else if (n >= 0 && (more || less)) set(plan.dishes[n].min + Number((more ?? less).slice(1).find(Boolean)) * (more ? 1 : -1));
  else if (n >= 0 && notThat) set(notThat[1]);
  else if (n >= 0 && found) plan.dishes[n] = found;
  else if (n >= 0 && numbers) set(numbers.at(-1));
  else if (n >= 0 && /\bno\b/i.test(text)) plan.dishes.splice(n, 1);
  if (!plan.dishes.length) { plan = blank(); view = 'hello'; keep(g); remind(g); } else take(g, [], 0);
  return draw(g);
}
/** The plan that was kept. One that is damaged, or dinner days ahead by a clock that was wrong, is none. */
function read(g) {
  const p = g.load('plan'), number = (n, most = 8e15) => typeof n === 'number' && n > 0 && n < most;
  return number(p?.eat, ms(g) + 48 * 60 * MIN) && Array.isArray(p.dishes) && p.dishes.length <= 8 && p.dishes.every((d) => d && typeof d.name === 'string' && d.name && number(d.min, 1441) && (!d.on || number(d.on))) ? p : blank();
}
const blank = () => ({ eat: 0, dishes: [], going: false });
const example = (g) => { plan = { ...blank(), example: true }; take(g, w.sample.map(([name, min]) => ({ name, min })), 0, true); };
function later(g, min) { plan.eat = Math.max(plan.eat, waiting()[0] ? ms(g) + waiting()[0].min * MIN : 0) + min * MIN; keep(g); }
function putOn(g, dish) { dish.was = plan.eat; dish.on = ms(g); settle(); keep(g); }
function start(g, dish) { putOn(g, dish); view = 'run'; remind(g); }
/** The one dish of the plan that is meant: by its name, or by the end of it ("chicken" for "Roast chicken"). */
function dishNamed(text) {
  const bare = (s) => s.toLowerCase().replace(/^(?:the|my|our) |^(?:我|我们|我們)?把?|(?:已经|已經|刚|剛|刚刚|剛剛)$/g, '').replace(/(?<=[a-z]{2})s$/, '').trim(), name = bare(text), all = plan.dishes.filter((d) => name && bare(d.name) === name);
  const [one, ...more] = all.length ? all : plan.dishes.filter((d) => name && bare(d.name).endsWith(zhText(name) ? name : ` ${name}`));
  return more.length ? null : one;
}

app({
  start(g) {
    w = g.lang === 'en' ? WORDS.en : WORDS.zh; if (g.time) time = (t) => g.time(t);
    plan = read(g);
    if (!plan.dishes.length || plan.eat < ms(g) - 3 * 60 * MIN) { plan = blank(); view = 'hello'; } else if (plan.going) { view = 'run'; remind(g); } else take(g, [], 0);
    draw(g);
  },
  /** "Dinner ten minutes later", "the chicken is in", "when do we eat", with no app open: about the dinner that is planned, or not for this app. */
  said(g, words, found) {
    w = g.lang === 'en' ? WORDS.en : WORDS.zh; time = (t) => g.time(t); plan = g.load('plan') ?? blank();
    if (!plan.dishes.length || plan.eat <= ms(g)) return false;
    if (!found.ask && found.text !== undefined) {                              // "the chicken is in": what the tap says, for greasy hands
      const dish = plan.going && dishNamed(found.text);
      if (!dish) return false;
      if (!dish.on) { putOn(g, dish); setReminders(g); }
    } else if (!found.ask) {
      if (!(found.number >= 1 && found.number <= 240)) return false;
      later(g, Math.round(found.number));
      if (plan.going) setReminders(g);
    }
    if (plan.going) view = 'run'; else { view = 'check'; at = rows().findIndex((r) => r.kind === 'eat'); }
    draw(g);
    const next = waiting()[0], start = next && Math.max(starts(next), ms(g));
    return `${say(w.eatAt, { t: time(plan.eat) })}${next ? `${w.gap}${say(w.startAt, { d: low(next.name), t: time(start) })}` : ''}`;
  },
  tap(g) {
    if (busy) return undefined;
    if (full) { full = ''; return draw(g); }
    const now = ms(g);
    if (view === 'none') return (again ?? speak)(g);
    if (view === 'hello') return speak(g);
    if (view === 'time') { if (plan.eat >= now + longest()) { view = 'check'; at = rows().findIndex((r) => r.kind === 'go'); } else plan.eat = round(now + longest()); keep(g); remind(g); return draw(g); }
    if (view === 'check') {
      const row = rows()[at];
      if (row.kind === 'dish') return sayAgain(g, row.d);
      if (row.kind === 'add') return speak(g);
      if (row.kind === 'eat') view = 'time';
      if (row.kind === 'fresh') { plan = blank(); view = 'hello'; keep(g); remind(g); }
      if (row.kind === 'go') { if (!plan.going) plan.eat = Math.max(plan.eat, now + longest()); plan.going = true; view = 'run'; keep(g); remind(g); }
      return draw(g);
    }
    const next = waiting()[0];
    if (!next) { if (plan.eat <= now) { plan = blank(); view = 'hello'; keep(g); } } else if (view === 'sure' || starts(next) - now < 2 * MIN) start(g, next); else view = 'sure';
    return draw(g);
  },
  up(g) {
    if (busy) return;
    if (full) { full = ''; return draw(g); }
    if (view === 'none' && plan.dishes.length) view = 'check';
    else if (view === 'time') plan.eat += 5 * MIN;
    else if (view === 'check') at = Math.max(0, at - 1);
    else if (view === 'run' && (waiting().length || plan.eat > ms(g))) { later(g, 10); remind(g); }
    draw(g);
  },
  down(g) {
    if (busy) return;
    if (full) { full = ''; return draw(g); }
    if (view === 'none' && plan.dishes.length) view = 'check';
    else if (view === 'hello' || view === 'none') example(g);
    else if (view === 'time') plan.eat -= 5 * MIN;
    else if (view === 'check') at = Math.min(rows().length - 1, at + 1);
    else if (view === 'sure') view = 'run';
    else if (waiting().length || plan.eat > ms(g)) {
      // take back what was started last; with nothing started, a look at the list
      const last = plan.dishes.filter((d) => d.on).sort((a, b) => b.on - a.on)[0];
      if (last) { last.on = 0; plan.eat = last.was ?? plan.eat; } else { view = 'check'; at = rows().findIndex((r) => r.kind === 'go'); }      // only a look: the dinner goes on, with its reminders
      keep(g); remind(g);
    }
    draw(g);
  },
  tick(g) { if (!busy && (view === 'run' || view === 'check' || view === 'sure')) { if (view === 'sure' && !(waiting()[0] && starts(waiting()[0]) > ms(g))) view = 'run'; draw(g); } },
});
