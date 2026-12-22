// Ready Together: every dish done at the same moment. Say the dishes and their minutes; it says
// when to start each one, and when you run late the rest moves along.
const WORDS = {
  en: {
    title: 'Ready Together', hello: ['Say each dish and how long it takes:', '"chicken 75, potatoes 40, beans 8,', 'eat at half past six"'],
    helloKeys: 'Tap: speak   Down: show me an example', hint: 'The dishes and their minutes', hintOne: 'This dish again, or "remove it"',
    none: 'No dish with minutes in that. I heard:', again: 'Tap: speak again   Down: an example',
    eatAt: 'Eat at {t}', add: 'Add a dish', fresh: 'Start again with a new dinner', go: 'Go: the plan is right', min: '{n} min',
    keysGo: 'Tap: go   Up: check the dishes', keysDish: 'Tap: say this dish again   Swipe: move', keysEat: 'Tap: change the time   Swipe: move', keysRow: 'Tap: choose   Swipe: move',
    keysTime: 'Up: later   Down: earlier   Tap: good', soon: 'Too soon: {n} more min are needed.',
    now: 'NOW: start {d}', late: 'Dinner moves to {t} if you start now.', next: 'Next: {d} in {n}', at: '{t}  {d}', on: '{d}: {n} to go', done: '{d}: done',
    keysNow: 'Tap: started   Up: 10 min later', keysRun: 'Up: all 10 min later   Down: go back', keysSure: 'Tap: yes, started   Down: no',
    early: 'Start {d} now already?', earlyWhy: 'It would be done at {t}.', allOn: 'Everything is on. Ready in {n}.', ready: 'Everything is ready. Enjoy!', keysReady: 'Tap: a new dinner',
    remind: 'Ready Together: start {d} now', bad: 'I can\'t remind you: keep this open.', sample: [['Roast chicken', 75], ['Potatoes', 40], ['Beans', 8]],
  },
  zh: {
    title: '一起上桌', hello: ['说出每道菜和需要的时间：', '“鸡75分钟，土豆40分钟，青菜8分钟，', '六点半吃饭”'],
    helloKeys: '点一下：说话   下滑：看例子', hint: '每道菜和分钟数', hintOne: '再说一次这道菜，或说“去掉”',
    none: '没有听到带分钟数的菜。我听到的是：', again: '点一下：再说一次   下滑：看例子',
    eatAt: '{t} 开饭', add: '加一道菜', fresh: '重新开始', go: '开始：计划没问题', min: '{n}分钟',
    keysGo: '点一下：开始   上滑：检查', keysDish: '点一下：重说这道菜   滑动：移动', keysEat: '点一下：改时间   滑动：移动', keysRow: '点一下：选择   滑动：移动',
    keysTime: '上滑：晚一点   下滑：早一点   点一下：好', soon: '太早了：还需要多{n}分钟。',
    now: '现在开始做：{d}', late: '现在开始的话，{t} 开饭。', next: '下一个：{d}，还有{n}', at: '{t}  {d}', on: '{d}：还要{n}', done: '{d}：好了',
    keysNow: '点一下：开始了   上滑：推迟10分钟', keysRun: '上滑：全部推迟10分钟   下滑：返回', keysSure: '点一下：是，开始了   下滑：不',
    early: '现在就开始做{d}？', earlyWhy: '那样 {t} 就好了。', allOn: '都在做了。还有{n}开饭。', ready: '全部好了，请慢用！', keysReady: '点一下：新的一餐',
    remind: '一起上桌：现在开始做{d}', bad: '无法提醒您：请不要关闭。', sample: [['烤鸡', 75], ['土豆', 40], ['青菜', 8]],
  },
};
const ms = (g) => g.now().getTime();
const MIN = 60000;
let w, plan, view = 'hello', at = 0, heard = '', warn = '', busy = false;
const say = (s, o = {}) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
const two = (n) => String(n).padStart(2, '0');
const time = (ms) => { const d = new Date(ms); return `${d.getHours()}:${two(d.getMinutes())}`; };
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
function plainNumbers(text) {
  return text.toLowerCase().replace(/[’]/g, "'")
    .replace(new RegExp(`\\b(${Object.keys(TENS).join('|')})(?:[ -](${ONES.slice(1, 10).join('|')}))?\\b`, 'g'), (_, t, o) => TENS[t] + (o ? ONES.indexOf(o) : 0))
    .replace(new RegExp(`\\b(${ONES.join('|')})\\b`, 'g'), (o) => ONES.indexOf(o))
    .replace(/[零一二两兩三四五六七八九十百]+(?=\s*(?:分|个|個|小|点|點|刻|$|[,，。、]))/g, zhNumber);
}
/** The heat of the oven is not a time: "chicken at 180 degrees 75 minutes". */
const noHeat = (s) => s.replace(/(?:\bat )?\b\d{2,3} ?(?:degrees|°)(?: (?:celsius|fahrenheit|c|f)\b)?|\d{2,3} ?度/g, ' ');
/** The minutes in one form: "1 hour and 15 minutes", "half an hour", "an hour and a half" become "75 min". */
const plainMinutes = (s) => s
  .replace(/\b(\d+|an?) hours? and (?:a|1) half\b|\b(\d+) and (?:a|1) half hours?\b/g, (_, a, b) => ` ${(Number(a ?? b) || 1) * 60 + 30} min `)
  .replace(/\b(?:half an|a half|half a) hour\b/g, ' 30 min ')
  .replace(/\b(\d+|an?) hours?(?: and)? (\d+)(?: ?min(?:ute)?s?)?\b/g, (_, h, m) => ` ${(Number(h) || 1) * 60 + Number(m)} min `)
  .replace(/\b(\d+(?:\.\d+)?|an?) ?(?:hours?|hrs?|h)\b/g, (_, h) => ` ${Math.round((Number(h) || 1) * 60)} min `)
  .replace(/(\d+)\s*[个個]半[小钟鐘]?[时時头頭]?/g, (_, h) => ` ${h * 60 + 30} min `).replace(/半[个個]?[小钟鐘][时時头頭]/g, ' 30 min ')
  .replace(/(\d+)\s*[个個]?小[时時]\s*(?:(\d+)\s*分[钟鐘]?|(半))?/g, (_, h, m, half) => ` ${h * 60 + (half ? 30 : Number(m ?? 0))} min `)
  .replace(/(\d+)\s*(?:min(?:ute)?s?\b|分[钟鐘]?)/g, ' $1 min ');
/** Takes "eat at half past six" out of the text: [the rest, the moment or 0]. */
function eatTime(text, now) {
  let ms = 0;
  const set = (h, m, half) => {
    const d = new Date(now); d.setSeconds(0, 0); d.setHours(h, m);
    while (d.getTime() <= now) d.setTime(d.getTime() + (half ? 12 : 24) * 60 * MIN);
    ms = d.getTime();
  };
  const rest = text
    .replace(/(?:\band\b )?(?:\b(?:we|i|we'll|i'll|we're|i'm)\b )?(?:\b(?:want|would like|like|have) to\b )?(?:\b(?:eat|eating|dinner|lunch|breakfast|supper|serve|serving|ready|done|have it|be)\b )?(?:is )?(?:ready )?\b(?:at|by) (?:(half past|quarter past|quarter to) )?(\d{1,2})(?:[:.](\d\d))?(?!\d)(?: ?(o'clock|am|pm|a\.m\.?|p\.m\.?))?(?! ?(?:min|degrees))/,
      (all, part, h, m, ap) => {
        h = Number(h); m = Number(m ?? 0);
        if (h > 23 || m > 59) return all;
        if (part) { m = part === 'half past' ? 30 : 15; if (part === 'quarter to') { h -= 1; m = 45; } }
        if (/^p/.test(ap ?? '') && h < 12) h += 12;
        if (/^a/.test(ap ?? '') && h === 12) h = 0;
        set(h, m, h >= 1 && h <= 12 && !/^[ap]/.test(ap ?? '')); return ', ';
      })
    .replace(/(?:在|想)?(早上|上午|中午|下午|晚上|今晚)?\s*(\d{1,2})\s*[点點](?:(半)|1刻|(\d{1,2})\s*分?)?\s*(?:钟|鐘)?\s*(?:吃[饭飯]?|[开開][饭飯]|上桌)?/, (all, part, h, half, m) => {
      h = Number(h); if (h > 23) return all;
      if (/下午|晚/.test(part ?? '') && h < 12) h += 12;
      set(h, half ? 30 : /1刻/.test(all) ? 15 : Number(m ?? 0), !part && h >= 1 && h <= 12); return '，';
    });
  return [rest, ms];
}
const tidy = (s) => {
  let t = s.replace(/["“”.!?]/g, ' ').replace(/\s+/g, ' ').trim(), was;
  do { was = t; t = t.replace(/^(?:and|then|also|plus|with|the|a|an|some|my|for|of|i'm|i am|we're|we are|we|i|making|make|cooking|cook|having|have|there's|is|it's|um|uh|okay|ok|so|well)\s+/, '').replace(/\s+(?:takes?|needs?|for|is|are|about|around|and|will take|which|that|in|of)$/, '').replace(/^(?:然后|然後|还有|還有|和|再|我要做|我做|做)/, '').replace(/(?:要|需要|大概|大约)$/, '').trim(); } while (t !== was);
  return t.slice(0, 24).trim().replace(/^[a-z]/, (c) => c.toUpperCase());
};
function dishesIn(text) {
  const out = []; let open = '';
  const put = (name, min) => { name = tidy(name); if (name && min >= 1 && min <= 1440 && out.length < 8) out.push({ name, min }); };
  for (const [, piece, after] of `${text},`.matchAll(/([^,，、;；。\n]*?)(\band\b|\bthen\b|然后|然後|还有|還有|[,，、;；。\n]|\.(?=\s|,|$))/g)) {
    let rest = piece.trim(), found = false;
    const first = /^(\d+)(?: min)?\s+(?:for |of )?(\D+)$/.exec(rest);
    if (first && !tidy(open)) { put(first[2], Number(first[1])); open = ''; continue; }
    for (let m; (m = /^(\D*?)\s*(\d+)(?:\s*min)?\b/.exec(rest)); rest = rest.slice(m[0].length)) { put(`${open} ${m[1]}`, Number(m[2])); open = ''; found = true; }
    open = found ? rest : `${open} ${rest}${after === 'and' ? ' and' : ''}`;
  }
  return out;
}
function understand(text, now) { const [rest, eat] = eatTime(noHeat(plainNumbers(text)), now); return { dishes: dishesIn(plainMinutes(rest)), eat }; }

// ---- the plan: { eat, dishes: [{ name, min, on }], going } ; on is when it was really started
const longest = () => Math.max(...plan.dishes.map((d) => d.min)) * MIN;
const starts = (d) => plan.eat - d.min * MIN;
const waiting = () => plan.dishes.filter((d) => !d.on).sort((a, b) => b.min - a.min);
/** The dinner can't be before the last dish that is on is done. */
const settle = () => { for (const d of plan.dishes) if (d.on) plan.eat = Math.max(plan.eat, d.on + d.min * MIN); };
const round = (ms) => Math.ceil(ms / (5 * MIN)) * 5 * MIN;
function keep(g) { g.save('plan', plan); }
/** One reminder for each start. Reminders have to be a minute apart: dishes that start together share one. */
async function remind(g) {
  warn = '';
  const later = plan.going ? waiting().filter((d) => starts(d) > ms(g)) : [], groups = new Map();
  for (const d of later) groups.set(starts(d), [...(groups.get(starts(d)) ?? []), low(d.name)]);
  try {
    await g.remind(null);
    for (const [when, names] of groups) await g.remind(when, say(w.remind, { d: names.join(', ').slice(0, 80) }));
  } catch { warn = w.bad; draw(g); }
}
const rows = () => [...plan.dishes.map((d) => ({ kind: 'dish', d, text: `${d.name}  ${say(w.min, { n: d.min })}` })), { kind: 'eat', text: say(w.eatAt, { t: time(plan.eat) }) }, { kind: 'go', text: w.go }, { kind: 'add', text: w.add }, { kind: 'fresh', text: w.fresh }];

function draw(g) {
  const now = ms(g), top = (s) => `${s}   ${time(now)}`;
  if (view === 'hello') return g.show({ top: w.title, body: w.hello, bottom: w.helloKeys });
  if (view === 'none') return g.show({ top: w.title, body: [w.none, `"${heard.slice(0, 120)}"`], bottom: w.again });
  if (view === 'time') { const short = Math.ceil((now + longest() - plan.eat) / MIN); return g.show({ top: w.title, body: ['', say(w.eatAt, { t: time(plan.eat) }), '', short > 0 ? say(w.soon, { n: short }) : ''], bottom: w.keysTime }); }
  if (view === 'check') {
    const all = rows(), from = Math.max(0, Math.min(at - 3, all.length - 6));
    return g.show({ top: top(w.title), body: all.slice(from, from + 6).map((r, i) => `${from + i === at ? '> ' : '   '}${r.text}`), bottom: { go: w.keysGo, dish: w.keysDish, eat: w.keysEat }[all[at].kind] ?? w.keysRow });
  }
  const wait = waiting(), next = wait[0], head = top(say(w.eatAt, { t: time(plan.eat) }));
  if (!next && plan.eat <= now) return g.show({ top: head, body: ['', w.ready], bottom: w.keysReady });
  const others = [...wait.slice(1).map((d) => say(w.at, { t: time(starts(d)), d: d.name })), ...plan.dishes.filter((d) => d.on).map((d) => (d.on + d.min * MIN > now ? say(w.on, { d: d.name, n: span(d.on + d.min * MIN - now) }) : say(w.done, { d: d.name })))];
  const body = (...lines) => [...lines, '', ...others.slice(0, 6 - lines.length - (warn ? 1 : 0)), ...(warn ? [warn] : [])];
  if (!next) return g.show({ top: head, body: body(say(w.allOn, { n: span(plan.eat - now) })), bottom: w.keysRun });
  if (view === 'sure') return g.show({ top: head, body: ['', say(w.early, { d: low(next.name) }), say(w.earlyWhy, { t: time(now + next.min * MIN) })], bottom: w.keysSure });
  if (starts(next) > now) return g.show({ top: head, body: body(say(w.next, { d: low(next.name), n: span(starts(next) - now) })), bottom: w.keysRun });
  const late = now - starts(next) >= MIN ? [say(w.late, { t: time(now + next.min * MIN) })] : [];
  return g.show({ top: head, body: body(say(w.now, { d: low(next.name) }).replace(/^NOW/, '*** NOW'), ...late), bottom: w.keysNow });
}
function take(g, dishes, eat) {
  plan.dishes = [...plan.dishes, ...dishes].slice(0, 8);
  if (eat) plan.eat = eat;
  if (!plan.eat || (!eat && plan.eat < ms(g) + longest())) plan.eat = round(ms(g) + longest() + 2 * MIN);
  view = 'check'; at = rows().findIndex((r) => r.kind === (plan.eat < ms(g) + longest() ? 'eat' : 'go'));
  keep(g);
}
async function listen(g, hint) {
  if (busy) return '';
  busy = true;
  try { return String(await g.listen(hint) ?? '').trim(); } finally { busy = false; }
}
async function speak(g) {
  const text = await listen(g, w.hint);
  const { dishes, eat } = understand(text, ms(g));
  if (dishes.length) take(g, dishes, eat);
  else if (text) { heard = text; view = plan.dishes.length ? 'check' : 'none'; if (eat && plan.dishes.length) take(g, [], eat); }
  draw(g);
}
async function sayAgain(g, dish) {
  const text = await listen(g, w.hintOne), n = plan.dishes.indexOf(dish), found = understand(text, ms(g)).dishes[0], only = /^\D*(\d+)\D*$/.exec(plainMinutes(plainNumbers(text)));
  if (n >= 0 && /\b(remove|delete|take it off|without|no)\b|去掉|删|刪|不要/i.test(text)) plan.dishes.splice(n, 1);
  else if (n >= 0 && found) plan.dishes[n] = { ...found, on: 0 };
  else if (n >= 0 && only && Number(only[1])) plan.dishes[n].min = Math.min(1440, Number(only[1]));
  if (!plan.dishes.length) { plan = blank(); view = 'hello'; keep(g); } else take(g, [], 0);
  draw(g);
}
const blank = () => ({ eat: 0, dishes: [], going: false });
const example = (g) => { plan = blank(); take(g, w.sample.map(([name, min]) => ({ name, min })), 0); };
function start(g, dish) { dish.on = ms(g); settle(); keep(g); view = 'run'; remind(g); }

app({
  start(g) {
    w = g.lang === 'en' ? WORDS.en : WORDS.zh;
    plan = g.load('plan') ?? blank();
    if (!plan.dishes.length || plan.eat < ms(g) - 3 * 60 * MIN) { plan = blank(); view = 'hello'; } else if (plan.going) { view = 'run'; remind(g); } else take(g, [], 0);
    draw(g);
  },
  tap(g) {
    const now = ms(g);
    if (view === 'hello' || view === 'none') return speak(g);
    if (view === 'time') { if (plan.eat >= now + longest()) { view = 'check'; at = rows().findIndex((r) => r.kind === 'go'); } else plan.eat = round(now + longest()); keep(g); return draw(g); }
    if (view === 'check') {
      const row = rows()[at];
      if (row.kind === 'dish') return sayAgain(g, row.d);
      if (row.kind === 'add') return speak(g);
      if (row.kind === 'eat') view = 'time';
      if (row.kind === 'fresh') { plan = blank(); view = 'hello'; keep(g); }
      if (row.kind === 'go') { plan.eat = Math.max(plan.eat, now + longest()); plan.going = true; view = 'run'; keep(g); remind(g); }
      return draw(g);
    }
    const next = waiting()[0];
    if (!next) { if (plan.eat <= now) { plan = blank(); view = 'hello'; keep(g); } } else if (view === 'sure' || starts(next) - now < 2 * MIN) start(g, next); else view = 'sure';
    draw(g);
  },
  up(g) {
    if (view === 'time') plan.eat += 5 * MIN;
    else if (view === 'check') at = Math.max(0, at - 1);
    else if (view === 'run' && (waiting().length || plan.eat > ms(g))) { plan.eat = Math.max(plan.eat, waiting()[0] ? ms(g) + waiting()[0].min * MIN : 0) + 10 * MIN; keep(g); remind(g); }
    draw(g);
  },
  down(g) {
    if (view === 'hello' || view === 'none') example(g);
    else if (view === 'time') plan.eat -= 5 * MIN;
    else if (view === 'check') at = Math.min(rows().length - 1, at + 1);
    else if (view === 'sure') view = 'run';
    else {
      // take back what was started last; with nothing started, back to the list
      const last = plan.dishes.filter((d) => d.on).sort((a, b) => b.on - a.on)[0];
      if (last) last.on = 0; else { plan.going = false; view = 'check'; at = 0; }
      keep(g); remind(g);
    }
    draw(g);
  },
  tick(g) { if (!busy && (view === 'run' || view === 'check')) draw(g); },
});
