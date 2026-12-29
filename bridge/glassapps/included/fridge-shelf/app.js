// Fridge Shelf: an open fridge you can see into. Each tub, jar and bottle is filled to the days it has left, and the one
// to use first stands first and brightest. The days are a guess the wearer can change: it never says food is safe.
const EN = {
  example: 'EXAMPLE', say: 'Say what you put in, like:\n"tomato sauce"', tapSay: 'Tap, then say', like: '"tomato sauce"',
  hint: 'What went in? Like:\n"tomato sauce" or "rice, 2 days"', deaf: 'I did not hear anything. Tap to try again.', what: 'I did not catch a food. Tap to try again.',
  add: 'Put food in', first: 'USE FIRST', added: 'NEW', gone: 'TAKEN OUT', one: 'day left', many: 'days left', today: 'today', last: 'last guessed day', past: 'past', over1: '1 day over', over: '{n} days over', check: 'check it first', done: 'Done', more: 'One day more', less: 'One day less', out: 'Take out', empty: 'The fridge is empty', full: 'The list is full', things: '{n} things',
  keys: 'Tap: open   Swipe: pick', keysAdd: 'Tap: talk   Swipe: pick', keysExample: 'Tap: talk', keysNew: 'Tap: keep   Swipe: days', keysNext: 'Tap: next   Swipe: days', keysItem: 'Tap: choose   Swipe: move', keysGone: 'Tap: go on   Swipe: put it back',
  home: 'Use first: {x}', inside: '{x}: in the fridge, {n} days.', insideOne: '{x}: in the fridge, 1 day.', insideMixed: '{x}: in the fridge.', careful: ' Check it first.', ate: '{x}: taken out of the fridge.',
  food: ['Soup', 'Rice', 'Milk', 'Salsa', 'Curry', 'Yoghurt', 'Pesto'],
};
const ZH = {
  example: '示例', say: '说说放进了什么，比如：\n“番茄酱”', tapSay: '轻点后说', like: '“番茄酱”',
  hint: '放进了什么？比如：\n“番茄酱”或“米饭两天”', deaf: '什么也没听到。轻点再试一次。', what: '没听出是什么吃的。轻点再试一次。',
  add: '放点东西', first: '先吃这个', added: '新放入', gone: '拿出来了', one: '天', many: '天', today: '今天', last: '估计的最后一天', past: '过了', over1: '过了1天', over: '过了{n}天', check: '先检查一下', done: '好了', more: '加一天', less: '减一天', out: '拿出来', empty: '冰箱是空的', full: '放不下了', things: '{n}样',
  keys: '轻点：打开   滑动：挑选', keysAdd: '轻点：说话   滑动：挑选', keysExample: '轻点：说话', keysNew: '轻点：好   滑动：改天数', keysNext: '轻点：下一个   滑动：改天数', keysItem: '轻点：选定   滑动：移动', keysGone: '轻点：继续   滑动：放回去',
  home: '先吃：{x}', inside: '{x}：已放进冰箱，{n}天。', insideOne: '{x}：已放进冰箱，1天。', insideMixed: '{x}：已放进冰箱。', careful: '先检查一下。', ate: '{x}：已从冰箱拿出。',
  food: ['剩汤', '米饭', '牛奶', '番茄酱', '咖喱', '酸奶', '青酱'],
};
/** The first guess for the days, by the end of the name: raw fish and mince go first, a few things keep long. All else gets NEW_DAYS, a cooked egg too. The wearer can change every one. */
const SOON = /(?:^|\s)(?:raw (?:fish|chicken|meat|beef|pork|turkey)|fish|salmon|cod|prawns?|shrimps?|mince|(?:minced|ground) (?:meat|beef|pork|turkey|chicken))$|(?:鱼|魚|虾|蝦|虾仁|蝦仁|肉末|肉馅|肉餡|绞肉|絞肉|生鸡肉|生雞肉)$/i, TREATED = /\b(?:smoked|tinned|canned|pickled|dried|frozen)\b|熏|燻|罐头|罐頭|咸|鹹/i;
const LONG = /^(?:(?:an?|half a|dozen|\d+|two|three|four|five|six|ten|twelve|fresh|large|brown|organic|free[- ]range) )*eggs?$|^(?:(?:salted|unsalted|peanut|almond) )?butter$|^(?:cheddar|parmesan|gouda|hard cheese)(?: cheese)?$|^(?:\w+ )?(?:jam|marmalade|ketchup)$|^(?:honey|mustard)$|^(?:[\d一二两兩三四五六七八九十]+[个個]|一[盒打])?(?:鸡蛋|雞蛋)$|^(?:花生)?[黄黃]油$|^花生[酱醬]$|^.{0,2}果[酱醬]$|^草莓[酱醬]$|^蜂蜜$/i;
const guess = (name) => (SOON.test(name) && !TREATED.test(name) ? 1 : LONG.test(name) ? 10 : NEW_DAYS);
const NEW_DAYS = 3, FULL = 5, MOST = 24, PAGE = 9, DAY = 86400000;
const fill = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
const wide = (s) => [...s].reduce((n, c) => n + (c > '\u2e7f' ? 2 : 1), 0);
const cut = (s, most) => { if (wide(s) <= most) return s; let head = ''; for (const c of s) { if (wide(head + c) > most - 2) break; head += c; } return `${head.trim()}..`; };
/** The number of today on this computer's calendar: days are counted by the date, not by hours. */
const today = (g) => { const d = g.now(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };

/** Only sound entries of what was kept: a name and the number of its last day. */
function loadItems(g) {
  const kept = g.load('items', null), now = today(g);
  if (!Array.isArray(kept)) return null;
  return order(kept.filter((x) => x && typeof x.n === 'string' && x.n.trim() && Number.isInteger(x.by) && x.by > now - 60 && x.by <= now + 30).slice(0, MOST).map((x) => ({ n: [...x.n.trim()].slice(0, 40).join(''), by: x.by })));
}
const order = (items) => items.sort((a, b) => a.by - b.by);
/** Keeps the list, and leaves a line on the first screen only when something is about to be past. */
function keep(g, w, items) {
  g.save('items', items);
  const first = items[0];
  if (!g.home) return;
  if (!first || first.by - today(g) > 1) { g.home(null); return; }
  const midnight = new Date(g.now()); midnight.setHours(24, 0, 0, 0);
  g.home(fill(w.home, { x: cut(first.n, 24) }), midnight);
}

// ---- what was said
const WORDS = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen'.split(' ');
const zhNum = (s) => { if (/^\d/.test(s)) return Number(s); const d = (c) => '一二三四五六七八九'.indexOf(c === '两' || c === '兩' ? '二' : c) + 1, at = s.indexOf('十'); return at < 0 ? d(s) : (at ? d(s[0]) : 1) * 10 + (s[at + 1] ? d(s[at + 1]) : 0); };
/** "Expires", "goes off", 过期: they go with the days, and are no food. */
const ENDS = "(?:(?:that|which|it|they)(?:'ll)? )?(?:will )?(?:expir(?:es?|ing|y)|go(?:es)? (?:off|bad)|off|best before|use(?: up| by)?|lasts?)", ZH_ENDS = '(?:过期|過期|到期|坏掉?|壞掉?|吃完|喝完|用完)';
const DAYS_EN = new RegExp(`(?:\\b(?:(?:(?:it )?(?:keeps?|is good|good)|${ENDS}) )?(?:for |about |in |within |only )*)\\b(\\d+|an?|${WORDS.slice(1).join('|')}) (?:more )?(day|week)s?\\b(?: left)?`, 'i');
const DAYS_ZH = new RegExp(`(?:大概|大约)?(?:[还還]?能放|可以放|放|(?:保[质質]期|有效期)(?:[还還]有|是)?)?\\s*(\\d+|[二两兩三]?十[一二三四五六七八九]?|[一二两兩三四五六七八九])\\s*[个個]?(天|周|週|星期|礼拜)(?:(?:[之以]?[后後内內])?(?:就|要|会|會|快)*${ZH_ENDS}了?)?`);
const NEAR_EN = new RegExp(`\\b(${ENDS}) (?:on )?(today|tomorrow|(?<!\\blast )(?:sun|mon|tues|wednes|thurs|fri|satur)day)\\b`, 'i'), NEAR_ZH = new RegExp(`(?:今天|明天|大?[后後]天)(?=(?:就|要|会|會|快)*${ZH_ENDS})|(?<!上[个個]?)[这這本下]?[个個]?(?:周|週|星期|[礼禮]拜)[日天一二三四五六](?=(?:就|要|会|會|快)+${ZH_ENDS}|${ZH_ENDS}(?!了))`);
/** The days until such a word. On a Friday, "Friday" is today: with food the sooner one is the safe one. A Friday that is over ("last Friday", 上周五, 周五过期了) is none of them. */
function daysTo(word, now) {
  const near = { today: 0, tomorrow: 1, 今天: 0, 明天: 1 }[word.toLowerCase()], zh = '日一二三四五六'.indexOf(word.at(-1).replace('天', '日')), en = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(word.slice(0, 3).toLowerCase());
  if (near !== undefined || /[后後]天$/.test(word)) return near ?? word.length;
  return word[0] === '下' ? 7 - ((now + 6) % 7) + ((zh + 6) % 7) : (Math.max(zh, en) - now + 7) % 7;                 // 下周五: in the week that begins next Monday
}
/** How old a thing is, which is not how long it still has: "two day old", "three days ago", "放了三天了". */
const AGE = new RegExp(`\\b(?:\\d+|an?|${WORDS.slice(1).join('|')})[ -](?:day|week)s?[ -](?:old|ago)\\b|(?:放了|已经)\\s*[\\d一二两兩三四五六七八九十]+\\s*[个個]?(?:天|周|週|星期|礼拜)了?|[\\d一二两兩三四五六七八九十]+\\s*[个個]?(?:天|周|週|星期|礼拜)(?:之)?前的?`, 'gi');
/** Words that answer the question but name no food. */
const NO_FOOD = /^(?:nothing|it|that|this|these|those|them|one|something|stuff|things?|东西|什么|它们?|这个?|那个?|这些|那些)(?: (?:back|all|away|there))?$|^that(?:'s| is) (?:it|all)$|^(?:never ?mind|cancel|stop|no|yes|okay|ok|thanks|thank you|no thanks|forget it|算|算了|取消|好|好的|谢谢)?$/i;
/** One part of a sentence: the food's name (maybe none) and the days that were said (maybe none). */
function part(text, now) {
  let t = ` ${String(text).replace(AGE, ' ').replace(/\byesterday\b|昨天/gi, ' ').replace(NEAR_EN, (_, ends, d) => `${ends} ${daysTo(d, now)} days`).replace(NEAR_ZH, (d) => `${daysTo(d, now)}天`)} `, days = null;
  const en = DAYS_EN.exec(t), zh = DAYS_ZH.exec(t), m = en ?? zh;
  if (m) {
    const n = en ? (/^an?$/i.test(m[1]) ? 1 : /^\d/.test(m[1]) ? Number(m[1]) : WORDS.indexOf(m[1].toLowerCase())) : zhNum(m[1]);
    days = Math.max(0, Math.min(14, n * (/week|周|週|星期|礼拜/i.test(m[2]) ? 7 : 1)));
    t = `${t.slice(0, m.index)} ${t.slice(m.index + m[0].length)}`;
  }
  t = t.replace(/\b(?:in|into|to|inside) (?:the |my |our )?(?:fridge|refrigerator)\b|\b(?:the )?(?:fridge|refrigerator)\b/gi, ' ').replace(/(?:放进|放進|放到|放在|放入|放)了?冰箱(?:里面|裡面|里|裡)?了?|冰箱(?:里面|裡面|里|裡)?(?:有|放了)?/g, ' ').replace(/\s+/g, ' ').trim();
  let was;
  do {
    was = t;
    t = t.replace(/^(?:um+|uh+|okay|ok|so|and|also|now|today|just|please|i've|i have|i|we've|we|there's|there is|put|stuck|added|add|made|cooked|got|bought|have|some|the|a|an|my|our)(?:\s+|$)/i, '').replace(/\s+(?:in|too|as well|today|please|now|just now)$/i, '')
      .replace(/^(?:还有|還有|然后|然後|我们|我們|我|刚刚|剛剛|刚|剛|今天|的|把|做了|煮了|买了|買了|放了|放进|放進|有|一些|一点|一[个個盒罐瓶碗包份])/, '').replace(/(?:放进去|放进去了|了)$/, '').replace(/^[\s.!?。！？"“”]+|[\s.!?。！？"“”]+$/g, '');
  } while (t !== was);
  return { name: [...t].slice(0, 40).join('').replace(/^[a-z]/, (c) => c.toUpperCase()), days };
}
/** Two words for one food: their "and" does not split. A space that does not break stands in; part() makes it a space again. */
const ONE = /\b(?:(?:mac|macaroni) (?:and|&|n) cheese|fish (?:and|&) chips|sweet (?:and|&) sour|salt (?:and|&) (?:pepper|vinegar)|rice (?:and|&) (?:beans|peas)|peanut butter (?:and|&) (?:jelly|jam)|half (?:and|&) half|bread (?:and|&) butter|sausages? (?:and|&) mash|(?:ham (?:and|&) cheese|chicken (?:and|&) mushroom|tomato (?:and|&) basil|leek (?:and|&) potato|carrot (?:and|&) coriander) (?:soup|pie|sandwich|toastie|quiche|pizza)|and a half)\b/gi;
const BETWEEN = /[,，、;；]|\. |。|(?:^| )(?:and then|and|plus|&)(?= |$)|(?<![温暖])和(?![牛果菓风風面])|还有|還有|以及|跟/i;
/** The foods in a sentence. Days said on their own ("rice, 2 days") go with the food before. now: the day of the week. */
function foods(text, now = 0) {
  const out = [];
  for (const piece of String(text).replace(ONE, (m) => m.replace(/ /g, '\u00a0')).split(BETWEEN)) {
    const p = part(piece, now);
    if (NO_FOOD.test(p.name)) { if (p.days !== null && out.length) out.at(-1).days = p.days; } else out.push(p);
  }
  return out;
}
const same = (a, b) => { const bare = (s) => s.toLowerCase().replace(/\b(?:the|my|some|a|an)\b|[\s.]/g, '').replace(/(?<=[a-z]{3})s$/, ''); return bare(a) === bare(b); };
const ATE = /^(?:(?:okay|so|and)[\s,]+)?(?:(?:i|we)(?:'ve| have)?(?: just)? (?:ate|eaten|drank|drunk|finished|used up|threw (?:out|away)|took out)|remove|take out)\s+|\s+(?:is|are) (?:all )?(?:gone|finished|eaten)$|(?:吃了|吃掉了|吃完了|喝了|喝完了|扔了|扔掉了)$|^(?:我们|我們|我)?(?:刚刚|刚)?(?:吃了|吃掉了|喝了|扔了)/i;
const eatenWords = (text) => String(text).replace(/[\s.!。！]+$/, '').replace(ATE, ' ').replace(/\bfrom (?:the |my )?fridge\b/i, ' ').replace(/^\s*(?:我们|我們|我)?(?:刚刚|刚)?把?(?:冰箱(?:里面|裡面|里|裡)?的)?/, '').replace(ATE, ' ').replace(/(?<=.)(?:我们|我們|我)\s*$/, '');
/** What is on the shelf of the foods that were eaten: "the milk and the rice" is two. */
const MENDS = /(?:^|[\s,，.])(?:no|sorry|wait|i mean(?:t)?)\b|不是|不对|不對|说错|說錯/i;
const onShelf = (items, text) => MENDS.test(text) ? [] : [...new Set(foods(eatenWords(text)).map((f) => items?.find((x) => same(x.n, f.name))).filter(Boolean))];

// ---- the picture
const T = (text, x, y, size, more = {}) => ({ text: String(text), at: [x, y], size, ...more });
const kindOf = (n) => (/milk|juice|drink|stock|broth|cream|water|beer|wine|奶(?!酪)|汁|饮|酒|水$/i.test(n) && !/酸奶|cream cheese/i.test(n) ? 'bottle' : /sauce|jam|pesto|pickle|paste|yog|salsa|honey|mayo|mustard|dip|酱|醬|酸奶|咸菜|泡菜|蜜/i.test(n) ? 'jar' : 'tub');
/** A tub, jar or bottle standing on y = 0, filled to its days. light: how much it counts now. */
function thing(kind, days, light) {
  const [lit, rim] = [[15, 15], [10, 11], [6, 8]][light], h = days < 1 ? 0 : Math.max(0.16, Math.min(1, days / FULL));
  const level = (x, w, tall) => (h ? [{ box: [x, -4 - (tall - 8) * h, w, (tall - 8) * h], round: 3, fill: lit }] : []);
  const wall = (x, y, w, tall, round) => ({ box: [x, y, w, tall], round, line: rim, width: 3 });
  if (kind === 'jar') return [wall(-25, -40, 50, 40, 10), ...level(-20, 40, 40), { box: [-18, -49, 36, 8], round: 3, fill: rim }];
  if (kind === 'bottle') return [wall(-19, -36, 38, 36, 9), ...level(-14, 28, 36), wall(-8, -47, 16, 11, 2), { box: [-10, -52, 20, 6], round: 2, fill: rim }];
  return [wall(-34, -34, 68, 34, 8), ...level(-29, 58, 34), { box: [-38, -43, 76, 9], round: 4, fill: rim }];
}
const spot = (i) => [108 + (i % 3) * 104, 58 + Math.floor((i % PAGE) / 3) * 80];
/** The open fridge: door, three glass shelves, and what stands on them. */
function fridge(items, sel, { fresh = [], hole = -1, plus = true } = {}) {
  const out = [
    { area: [52, 4, 14, 24, 14, 228, 52, 248], fill: 1 }, { path: [52, 4, 14, 24, 14, 228, 52, 248], line: 8, width: 3 },
    { path: [16, 96, 50, 92], line: 6, width: 3 }, { path: [16, 176, 50, 178], line: 6, width: 3 }, { box: [23, 66, 12, 26], round: 4, fill: 3 }, { box: [32, 150, 12, 26], round: 4, fill: 3 }, { box: [22, 154, 8, 22], round: 3, fill: 2 },
    { box: [52, 4, 320, 244], round: 12, line: 10, width: 3 },
    ...[58, 138, 218].map((y) => ({ path: [58, y + 2, 366, y + 2], line: 5, width: 3 })),
  ];
  const from = Math.floor(Math.max(0, sel) / PAGE) * PAGE;
  for (let i = from; i < from + PAGE; i += 1) {
    const [x, y] = spot(i);
    if (i === hole) out.push({ box: [x - 34, y - 40, 68, 40], round: 8, line: 6, width: 3, dash: [6, 8] });
    else if (items[i]) {
      const it = items[i], light = i === 0 || fresh.includes(it) ? 0 : it.days <= 2 ? 1 : 2;
      // the name is narrowed to its own place, so it never crosses the fridge or its neighbour
      out.push({ group: thing(kindOf(it.n), it.days, light), at: [x, y] }, T(cut(it.n, 12), x, y + 14, 18, { align: 'center', light: i === sel ? 15 : 8, room: 98 }));
    } else if (plus && i === items.length) out.push({ box: [x - 30, y - 40, 60, 38], round: 10, line: i === sel ? 15 : 4, width: 3, dash: [6, 8] }, { icon: 'plus', at: [x, y - 21], size: 26, light: i === sel ? 15 : 4 });
    if (i === sel && i !== hole) out.push({ box: [x - 48, y - 56, 96, 80], round: 12, line: 15, width: 3 });
  }
  return out;
}

app({
  start(g) {
    this.w = g.lang === 'en' ? EN : ZH;
    this.items = loadItems(g);
    this.sel = 0; this.view = 'list'; this.note = ''; this.since = +g.now(); this.day = today(g);
    this.draw(g);
  },
  /** The list with the days each has left, as of now. An example stands in until something was kept, and is never saved. */
  shelf(g) {
    const now = today(g);
    if (this.items) return this.items.map((x) => Object.assign(x, { days: x.by - now }));
    return [1, 2, 2, 3, 4, 5, 6].map((days, i) => ({ n: this.w.food[i], days }));
  },
  /** The right side: what is picked, how long it has, large. */
  panel(it, head) {
    const w = this.w, x = 476;
    const out = [T(head, x, 14, 18, { align: 'center', light: 9, room: 180 }), T(cut(it.n, 28), x, 58, 24, { align: 'center', bold: true, room: 176, lines: 2 })];
    if (it.days >= 1) out.push(T(it.days, x, 128, 60, { align: 'center', bold: true }), T(it.days === 1 ? w.one : w.many, x, 172, 18, { align: 'center', light: 9 }));
    else out.push(T(it.days === 0 ? w.today : w.past, x, 128, 60, { align: 'center', bold: true, room: 176 }), T(it.days === 0 ? w.last : it.days === -1 ? w.over1 : fill(w.over, { n: -it.days }), x, 172, 18, { align: 'center', light: 9, room: 180 }));
    if (it.days <= 1) out.push(T(w.check, x, 228, 24, { align: 'center', bold: true, room: 168 }));
    return out;
  },
  /** How long it has, in a few words. */
  left(it) { const w = this.w; return it.days >= 1 ? `${it.days} ${it.days === 1 ? w.one : w.many}` : it.days === 0 ? w.today : it.days === -1 ? w.over1 : fill(w.over, { n: -it.days }); },
  choices() { const w = this.w; return [w.done, w.more, w.less, w.out]; },
  draw(g) {
    const w = this.w, items = this.shelf(g), x = 476;
    let shapes, bottom, words;
    const line = (it) => `${cut(it.n, 24)}: ${this.left(it)}`;
    const checked = (it) => (it.days <= 1 ? `\n${w.check}` : '');
    if (this.view === 'gone') {
      const out = this.eaten, it = out[0], many = out.length > 1, name = many ? fill(w.things, { n: out.length }) : cut(it.n, 28);
      // the place it stood in stays empty, and the others keep theirs
      shapes = [...(many ? fridge(items, -1, { plus: false }) : fridge([...items.slice(0, this.sel), it, ...items.slice(this.sel)], this.sel, { hole: this.sel, plus: false })),
        T(w.gone, x, 14, 18, { align: 'center', light: 9 }),
        // it flies out of the fridge, with the lines of its way behind it
        { path: [386, 176, 412, 130, 440, 112], smooth: true, line: 8, width: 3, dash: [4, 10] }, { path: [392, 196, 428, 168], line: 5, width: 3 }, { group: thing(kindOf(it.n), 0, 0), at: [482, 130], turn: 24, scale: 1.3 },
        { icon: 'check', at: [538, 62], size: 36, width: 5 }, T(name, x, 208, 24, { align: 'center', bold: true, room: 168, lines: 2 })];
      bottom = w.keysGone; words = `${w.gone}: ${many ? out.map((o) => cut(o.n, 12)).join(', ') : cut(it.n, 24)}`;
    } else if (this.view === 'new') {
      const it = this.fresh[this.at], here = items.indexOf(it), [px, py] = spot(here), many = this.fresh.length;
      const head = many > 1 ? `${w.added} ${this.at + 1}/${many}` : w.added;
      shapes = [...fridge(items, here, { fresh: this.fresh }),
        // it has just dropped in
        ...[-43, 43].map((d) => ({ path: [px + d, py - 46, px + d, py - 22], line: 15, width: 3, dash: [6, 7] })),
        ...this.panel(it, head)];
      bottom = this.at < many - 1 ? w.keysNext : w.keysNew; words = `${head}: ${line(it)}${checked(it)}`;
    } else if (this.view === 'item') {
      const it = this.pick, here = items.indexOf(it), list = this.choices();
      shapes = [...fridge(items, here), T(cut(it.n, 28), x, 30, 24, { align: 'center', bold: true, room: 168, lines: 2 }),
        T(this.left(it), x, 64, 20, { align: 'center', light: 10, room: 168 }), ...(it.days <= 1 ? [T(w.check, x, 85, 18, { align: 'center', room: 168 })] : []),
        ...list.flatMap((c, i) => { const y = 114 + i * 37, on = i === this.choice; return [{ box: [394, y - 16, 164, 32], round: 10, ...(on ? { fill: 15 } : { line: 5, width: 2 }) }, T(c, x, y, 20, { align: 'center', bold: on, light: on ? 0 : 10, room: 156 })]; })];
      bottom = w.keysItem; words = `${line(it)}${checked(it)}\n${list.map((c, i) => (i === this.choice ? `> ${c}` : c)).join('\n')}`;
    } else if (!this.items) {
      shapes = [...fridge(items, -1, { plus: false }), T(w.example, x, 14, 18, { align: 'center', light: 9 }), { icon: 'mic', at: [x, 74], size: 56, width: 4 },
        T(w.tapSay, x, 138, 24, { align: 'center', room: 180, lines: 2 }), T(w.like, x, 188, 24, { align: 'center', bold: true, room: 180, lines: 2 })];
      bottom = w.keysExample; words = `${w.example}\n${w.say}`;
    } else {
      const it = items[this.sel];
      shapes = fridge(items, this.sel);
      if (this.note) shapes.push({ icon: 'mic', at: [x, 58], size: 48, width: 4, light: 9 }, T(this.note, x, 150, 24, { align: 'center', room: 180, lines: 4 }));
      else if (it) shapes.push(...this.panel(it, this.sel === 0 ? w.first : `${this.sel + 1} / ${items.length}`));
      else shapes.push(T(items.length ? w.add : w.empty, x, 38, 24, { align: 'center', bold: true, room: 180, lines: 2 }), { icon: 'mic', at: [x, 100], size: 48, width: 4 }, T(w.tapSay, x, 154, 18, { align: 'center', light: 9 }), T(w.like, x, 192, 24, { align: 'center', room: 180, lines: 2 }));
      bottom = it && !this.note ? w.keys : w.keysAdd;
      words = this.note || (it ? `${line(it)}${checked(it)}\n${items.filter((o) => o !== it).slice(0, 3).map(line).join('\n')}` : `${items.length ? w.add : w.empty}\n${w.say}`);
    }
    const [top, ...body] = words.split('\n');
    return g.draw ? g.draw({ shapes, bottom, words }) : g.show({ top, body, bottom });
  },
  /** Puts foods in; answers those that are new on the shelf. */
  put(g, list) {
    const now = today(g), items = this.items ?? [], fresh = [];
    for (const f of list) {
      if (items.length >= MOST) break;
      const days = f.days ?? guess(f.name), item = { n: f.name, by: now + days, days };
      items.push(item); fresh.push(item);
    }
    this.items = items; this.store(g); this.at = 0;
    return fresh;
  },
  takeOut(g, out) {
    this.sel = Math.min(...out.map((x) => this.items.indexOf(x))); this.eaten = out;
    this.items = this.items.filter((x) => !out.includes(x)); this.store(g);
    this.view = 'gone';
  },
  store(g) { keep(g, this.w, order(this.items).map(({ n, by }) => ({ n, by }))); },
  async speak(g) {
    this.busy = true;
    let text = '';
    try { text = String(await g.listen(this.w.hint) ?? '').trim(); } catch (error) { this.busy = false; this.note = error.message; this.items ??= []; this.sel = this.items.length; this.draw(g); return; }
    this.busy = false; this.since = +g.now(); this.note = ''; this.view = 'list';
    const asks = /[?？吗嗎]\s*$|^(?:what|is|are|do|did|can|should|how)\b|什么|甚麼|什麼/i.test(text);
    const ate = ATE.test(text.replace(/[\s.!?。！？]+$/, '')), found = ate && !asks ? onShelf(this.items, text) : [];
    const list = !ate && !asks && !/\b(?:not|didn't|don't|never)\b|[没沒不]/i.test(text) ? foods(text, g.now().getDay()) : [];
    if (found.length) { this.shelf(g); this.takeOut(g, found); }
    else if (list.length && (this.items?.length ?? 0) + list.length > MOST) { this.note = this.w.full; this.sel = this.items.length; }
    else if (list.length) { this.fresh = this.put(g, list); this.view = 'new'; }
    else if (asks) this.sel = 0;
    else if (this.items) { this.note = text ? this.w.what : this.w.deaf; this.sel = this.items.length; }
    else { this.items = []; this.sel = 0; this.note = text ? this.w.what : this.w.deaf; }
    this.draw(g);
  },
  tap(g) {
    if (this.busy) return undefined;
    this.since = +g.now();
    const items = this.shelf(g);
    if (this.view === 'new') {
      if (this.at < this.fresh.length - 1) this.at += 1;
      else { this.sel = items.indexOf(this.fresh[this.at]); this.view = 'list'; }
    } else if (this.view === 'item') {
      const it = this.pick;
      if (this.choice === 0) { this.sel = items.indexOf(it); this.view = 'list'; }
      else if (this.choice === 3) this.takeOut(g, [it]);
      else this.change(g, it, this.choice === 1 ? 1 : -1);
    } else if (this.view === 'gone') { this.view = 'list'; this.sel = 0; }
    else if (!this.items || this.note || !items[this.sel]) return this.speak(g);
    else { this.pick = items[this.sel]; this.choice = 0; this.view = 'item'; }
    return this.draw(g);
  },
  up(g) { this.swipe(g, 1); },
  down(g) { this.swipe(g, -1); },
  /** A day more or less for one thing. It stops at today and at two weeks: no number of days takes it out. */
  change(g, it, by) {
    const days = by > 0 ? Math.max(it.days, Math.min(14, it.days + 1)) : Math.min(it.days, Math.max(this.view === 'new' ? 1 : 0, it.days - 1));
    it.by += days - it.days; it.days = days; this.store(g);
  },
  /** by: 1 is a swipe up. It moves along the shelf or the choices, gives a new thing a day more, or puts back what was taken out. */
  swipe(g, by) {
    if (this.busy) return;
    this.since = +g.now();
    this.shelf(g);
    if (this.view === 'gone') {
      this.items.push(...this.eaten); this.store(g); this.sel = this.items.indexOf(this.eaten[0]); this.view = 'list';
    } else if (this.view === 'new') this.change(g, this.fresh[this.at], by);
    else if (this.view === 'item') { const n = this.choices().length; this.choice = (this.choice - by + n) % n; }
    else if (this.items) {
      this.note = '';
      const places = this.items.length + 1;
      this.sel = (this.sel - by + places) % places;
    }
    this.draw(g);
  },
  tick(g) {
    if (this.busy) return;
    const idle = +g.now() - this.since > 60000, turned = this.day !== today(g);
    // what was taken out stays on screen until the wearer moves on: that is the way back
    if (idle && this.view !== 'list' && this.view !== 'gone') { this.view = 'list'; this.sel = 0; this.draw(g); }
    else if (turned) { this.draw(g); }
    this.day = today(g);
  },
  /** A sentence with no app open. */
  said(g, words, found) {
    this.w = g.lang === 'en' ? EN : ZH;
    this.items = loadItems(g); this.sel = 0; this.view = 'list'; this.note = ''; this.since = +g.now();
    if (found.ask) { this.draw(g); return true; }
    if (/(?:ate|finished)|吃|喝/i.test(found.say)) {
      const out = onShelf(this.items, found.text ?? '');
      if (!out.length) return false;
      this.shelf(g); this.takeOut(g, out); this.draw(g);
      return fill(this.w.ate, { x: out.map((f) => f.n).join(g.lang === 'en' ? ', ' : '、') });
    }
    const list = foods(found.text ?? '', g.now().getDay());
    // nothing is left out without a word, and a list of another kind is another app's
    if (!list.length || (this.items?.length ?? 0) + list.length > MOST || list.some((f) => /\blist\b|清单|清單/i.test(f.name))) return false;
    this.fresh = this.put(g, list); this.view = 'new'; this.draw(g);
    const days = this.fresh[0].days, same = this.fresh.every((f) => f.days === days);
    const said = fill(!same || !days ? this.w.insideMixed : days === 1 ? this.w.insideOne : this.w.inside, { x: cut(this.fresh.map((f) => f.n).join(g.lang === 'en' ? ', ' : '、'), 120), n: days });
    return this.fresh.some((f) => f.days <= 1) ? said + this.w.careful : said;
  },
});
