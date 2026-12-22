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
const NUMBERS = 'zero one two three four five six seven eight nine ten eleven twelve'.split(' ');
const number = (s) => (/^\d/.test(s) ? Number(s) : /^an?$/i.test(s) ? 1 : NUMBERS.includes(s.toLowerCase()) ? NUMBERS.indexOf(s.toLowerCase()) : s === '半' ? 0.5 : s.length > 1 && s[0] === '十' ? 10 + '一二三四五六七八九'.indexOf(s[1]) + 1 : s === '十' ? 10 : '一二三四五六七八九'.indexOf(s.replace(/[两兩]/, '二')) + 1);
const N = `(\\d+(?:\\.\\d+)?|an?|${NUMBERS.slice(1).join('|')})`, ZN = '(\\d+|半|十[一二三四五六七八九]?|[一二两兩三四五六七八九])';
/** Takes the time out of what was said: [the rest, the moment, 0 for now, or -1: a time that is not clear]. */
function timeIn(text, now) {
  const units = { min: MIN, 分: MIN, hour: HOUR, 小: HOUR, 鐘: HOUR, 钟: HOUR, day: 24 * HOUR, 天: 24 * HOUR, week: 7 * 24 * HOUR, 周: 7 * 24 * HOUR, 週: 7 * 24 * HOUR, 星: 7 * 24 * HOUR, 礼: 7 * 24 * HOUR, 禮: 7 * 24 * HOUR };
  const ago = [[new RegExp(`\\b(?:about |around )?${N} hours? and a half ago\\b|\\b(?:about |around )?${N} and a half hours? ago\\b`, 'i'), (m) => (number(m[1] ?? m[2]) + 0.5) * HOUR], [/\b(?:about |around )?half an hour ago\b/i, () => 30 * MIN], [/\b(?:just )?a (?:moment|second) ago\b/i, () => 0], [/半(?:个|個)?(?:小时|小時|钟头|鐘頭)(?:之|以)?前/, () => 30 * MIN],
    [new RegExp(`\\b(?:about |around )?${N} (min|hour|day|week)(?:ute)?s? ago\\b`, 'i'), (m) => number(m[1]) * units[m[2].toLowerCase()]], [new RegExp(`(?:大概|大约)?${ZN}\\s*[个個]?半(小)[时時]前`), (m) => (number(m[1]) + 0.5) * HOUR], [new RegExp(`(?:大概|大约)?${ZN}\\s*[个個]?(分|小|钟|鐘|天|周|週|星|礼|禮)[钟鐘时時头頭期拜]*(?:之|以)?前`), (m) => number(m[1]) * units[m[2]]]];
  const without = (m) => `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`;
  for (const [find, long] of ago) { const m = find.exec(text); if (m) return [without(m), now - long(m)]; }
  const oclock = new RegExp(`\\b(?:(yesterday|last night|this morning|today) )?(?:at|around|about) (?:(half past|quarter past|quarter to) )?${N}(?:[:. ](\\d\\d|thirty|fifteen))?(?: ?(o'clock|am|pm|a\\.m\\.?|p\\.m\\.?))?(?: (yesterday|last night|this morning|in the morning|this afternoon|this evening|tonight|today))?(?=[\\s.,!]*$|,)`, 'i').exec(text);
  const cn = new RegExp(`(昨天|昨晚|今天|今早)?(早上|上午|中午|下午|晚上)?${ZN}[点點](半|${ZN}分?)?`).exec(text);
  let h, m, past = false, late = false, early = false, found;
  if (oclock) {
    found = oclock; h = number(oclock[3]); m = { thirty: 30, fifteen: 15 }[oclock[4]] ?? Number(oclock[4] ?? 0);
    if (oclock[2]) { m = /half/i.test(oclock[2]) ? 30 : /to/i.test(oclock[2]) ? 45 : 15; if (/to/i.test(oclock[2])) h -= 1; }
    const part = `${oclock[1] ?? ''} ${oclock[6] ?? ''}`.toLowerCase(); past = /yesterday|last night/.test(part); late = /^p/i.test(oclock[5] ?? '') || /night|afternoon|evening/.test(part); early = /^a/i.test(oclock[5] ?? '') || /morning/.test(part);
  } else if (cn) { found = cn; h = number(cn[3]); m = cn[4] === '半' ? 30 : cn[5] ? number(cn[5]) : 0; past = /昨/.test(cn[1] ?? ''); late = /下午|晚/.test(`${cn[1] ?? ''}${cn[2] ?? ''}`); early = /早|上午/.test(`${cn[1] ?? ''}${cn[2] ?? ''}`); }
  if (found && h <= 24 && m < 60) {
    // the latest such time that is already over
    const hours = late ? [h % 12 + 12] : early || h > 12 || h === 0 ? [h % 24] : [h % 12, h % 12 + 12], times = [];
    for (const back of past ? [1] : [0, 1]) for (const x of hours) { const d = new Date(now); d.setDate(d.getDate() - back); d.setHours(x, m, 0, 0); if (d.getTime() <= now) times.push(d.getTime()); }
    if (times.length) return [without(found), Math.max(...times)];
  }
  // a day without an hour: the middle of the part of the day that was said; the wearer sees it and says yes
  const PARTS = [[/morning|早|上午/i, 8], [/afternoon|下午/i, 15], [/evening|night|晚/i, 20], [/./, 12]], at1 = (back, said) => { const d = new Date(now); d.setDate(d.getDate() - back); d.setHours(PARTS.find(([p]) => p.test(said))[1], 0, 0, 0); return d.getTime(); };
  const WEEK = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const named = /\b(?:on |last |this )*(sun|mon|tues|wednes|thurs|fri|satur)day( morning| afternoon| evening| night)?\b/i.exec(text) ?? /(?:上个?|上個|这个?|這個)?(?:周|週|星期|礼拜|禮拜)([一二三四五六日天])(早上|上午|中午|下午|晚上)?/.exec(text);
  if (named) { const n = /[a-z]/i.test(named[1]) ? WEEK.indexOf(named[1].slice(0, 3).toLowerCase()) : '日一二三四五六'.indexOf(named[1].replace('天', '日')); return [without(named), at1((new Date(now).getDay() - n + 7) % 7 || 7, `${named[2] ?? ''}.`)]; }
  const eve = /\byesterday (morning|afternoon|evening|night)\b/i.exec(text) ?? /昨天(早上|上午|中午|下午|晚上)/.exec(text);
  if (eve) return [without(eve), at1(1, eve[1])];
  if (/\b(yesterday|last (?:night|week)|this (?:morning|afternoon)|earlier|ago|on (?:mon|tues|wednes|thurs|fri|satur|sun)day|the other day)\b|昨|前天|早上|上午|刚才那|早些|之前|以前|[周週]/i.test(text)) return [text, -1];
  return [text, 0];
}
function tidy(text) {
  let t = text.replace(/["“”]/g, '').replace(/\s+/g, ' ').replace(/[\s.!?。！？,，]+$/u, '').trim(), was;
  do { was = t; t = t.replace(/^(?:um|uh|okay|ok|well|so|and|i|i've|i have|we|we've|just|just now|now|today|already)[\s,]+/i, '').replace(/[\s,]+(?:just now|now|today|again|already|yet)$/i, '').replace(/^(?:我们|我們|我|刚才|剛才|刚刚|剛剛|刚|剛|今天|已经|已經|[\s,，])/, ''); } while (t !== was);
  return t.slice(0, 90).trim().replace(/^[a-z]/, (c) => c.toUpperCase());
}
/** What is the same thing in other words: "I took my pills", "have taken the pill", "take the pill". */
const FORMS = { took: 'take', taken: 'take', taking: 'take', fed: 'feed', gave: 'give', given: 'give', did: 'do', done: 'do', had: 'have', went: 'go', gone: 'go', ate: 'eat', eaten: 'eat', drank: 'drink', ran: 'run', swam: 'swim', slept: 'sleep', made: 'make', used: 'use', put: 'put', cut: 'cut', got: 'get', saw: 'see', called: 'call', rang: 'ring', wrote: 'write', paid: 'pay', swept: 'sweep', wound: 'wind', built: 'build', bought: 'buy' };
/** The traditional characters of everyday care as simplified ones: 澆花 is 浇花. */
const SIMPLE = Object.fromEntries('澆浇餵喂換换掃扫擦擦藥药貓猫魚鱼鳥鸟雞鸡寵宠樹树園园維维鈣钙葉叶單单濾滤網网過过電电燈灯隱隐鏡镜紗纱頭头髮发車车簾帘調调鍋锅戶户間间廚厨衛卫臥卧廳厅門门鎖锁關关爐炉針针膚肤島岛壓压體体溫温給给尿尿機机輪轮臟脏濕湿褲裤飯饭糧粮蟲虫蘭兰盤盘萬万錯错別别沒没幾几點点時时們们煙烟報报鏟铲齒齿劑剂'.match(/../g).map((p) => [p[0], p[1]]));
const simple = (s) => s.replace(/[\u4e00-\u9fff]/g, (c) => SIMPLE[c] ?? c);
const meaning = (s) => simple(s.toLowerCase()).replace(/[’']s\b/g, '').replace(/[^a-z0-9\u4e00-\u9fff ]+/g, ' ').replace(/\b(?:the|my|our|an|some|have|has|had)\b/g, ' ').replace(/\ba (?=\w)/g, ' ').replace(/[了的过過完]/g, '')
  .split(/\s+/).filter(Boolean).map((x) => (FORMS[x] ?? x).replace(/ie[sd]$/, 'y').replace(/(?<=[a-z]{2}(?:sh|ch|x|ss))es$/, '').replace(/(?<=[a-z]{2}[^s])s$/, '').replace(/(?<=[a-z]{2})ed$/, '').replace(/(?<=[aeiou])([bgmnpt])\1$/, '$1').replace(/(?<=[a-z]{3})e$/, '')).join(' ');
const known = (name) => things.find((t) => meaning(t.name) === meaning(name));
function understand(text, now) {
  const asks = /^(?:when|how long|(?:did|have) (?:i|we)|what time)\b|什么时候|甚麼時候|什麼時候|几点|幾點|哪天|多久|[吗嗎][？?。]?$/i.test(text.trim());
  if (asks) return { asks, name: tidy(text.replace(/^(?:when (?:did|was the last time|have) (?:i|we)(?: last)?|when was the last time (?:that )?(?:i|we)|how long (?:ago (?:did|have) (?:i|we)|since i|is it since i)|what time did i|(?:did|have) (?:i|we))\s*(?:last|already)?/i, '').replace(/上次|上一次|(?:是)?(?:什么|甚麼|什麼)[时時]候|几点|幾點|哪天|多久(?:[没沒]有?)?|[吗嗎]|是/g, '')) };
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
const NOT_PLAIN = /\b(?:wrong|too|many|much|few|several|half|another|others?|someone|somebody|everyone|extra|more|double|twice|whole|entire|dozens?|handful|of|your|if|because|but|no|not|never|almost|nearly|instead|without|expired|fake|virtual)\b/i, MANY = /\b(?:all|some|both|[3-9]|\d\d+|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|\w+ty|hundred|his|hers?|their)\b/i;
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
function choreZh(s) {
  const m = new RegExp(`^(?:给([^我你]{1,8}?))?(${CARE_ZH.map(([v]) => v).sort((a, b) => b.length - a.length).join('|')})(?:完了?|过|了|的)?(.+?)了?$`).exec(s);
  if (!m || (/[吃服打]/.test(m[2]) && /错|多|全|所有|过期|别|他|她|不|假|毒|农|火|炸|[三四五六七八九十百]/.test(m[3])) || (m[3] === '澡' && !m[1])) return false;
  return CARE_ZH.some(([v, o]) => v === m[2] && o.test(m[3]));
}

// ---- the screens
const keep = (g) => g.save('things', things);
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
  if (view === 'one' || view === 'noted' || view === 'look') {
    const [last, ...older] = open.times, gaps = open.times.slice(0, -1).map((t, i) => t - open.times[i + 1]).sort((a, b) => a - b);
    const body = [last ? both(last, now) : w.never];
    if (older.length) body.push(`${w.before} ${older.slice(0, 2).map((t) => day(t, now)).join(', ')}`);
    if (gaps.length >= 3) body.push(say(w.about, { t: span(gaps[Math.floor(gaps.length / 2)]) }));
    const question = view === 'noted' ? say(w.noted, { t: day(note, now) }) : when ? say(w.askEarlier, { t: day(when, now) }) : w.ask, facts = [...(older.length ? [`${w.before} ${day(older[0], now)}`] : []), ...body.slice(older.length ? 2 : 1)];
    const since = !last ? w.never : now - last < MIN ? w.now : say(w.ago, { t: span(now - last) });
    if (view === 'look') return put(g, { top: cut(open.name, 44), body }, [...pond(open.times, now), T(open.name, 268, 38, wide(open.name) > 28 ? 20 : 24, { light: 11, room: 300, lines: 2 }), T(since, 268, 108, wide(since) > 10 ? 34 : 46, { bold: true, room: 300 }), ...(last ? [T(day(last, now), 268, 152, 24, { light: 12, room: 300 })] : []), ...facts.map((f, n) => T(f, 268, 194 + n * 28, 19, { light: 7, room: 300 }))]);
    body.push('', question);
    return put(g, { top: cut(open.name, 44), body, bottom: view === 'noted' ? w.keysNoted : w.keysAsk }, [...pond(when && view === 'one' ? [when, ...open.times].sort((a, b) => b - a) : open.times, now), T(cut(open.name, 32), 268, 22, wide(open.name) > 28 ? 18 : 22, { light: 10, room: 300 }),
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
/** Writes down that the open thing was done, now or at the time that was said. A new thing joins the list. */
function noteIt(g) {
  before = open.times; note = when || ms(g);
  open.times = [note, ...open.times.slice(0, 29)].sort((a, b) => b - a);
  if (!things.includes(open)) things.push(open);
  view = 'noted'; keep(g);
}
function ready(g) {
  clock = (t) => g.time(t);
  zh = g.lang !== 'en'; w = g.lang === 'en' ? WORDS.en : WORDS.zh;
  things = g.load('things', []);
}
async function speak(g) {
  busy = true;
  let text = '';
  try { text = String(await g.listen(w.hint) ?? '').trim(); } finally { busy = false; }
  const said = understand(text, ms(g)), found = said.name && known(said.name);
  since = ms(g);
  if (!text) tell([w.deaf, w.hello.at(-1)]);
  else if (said.not) tell(w.not);
  else if (said.name) {
    if (said.asks) { if (found) see(found); else tell([w.unknown, `"${cut(said.name, 80)}"`]); } else if (said.time === -1) tell(w.vague);
    else if (!found && things.length >= 20) tell([w.full]);
    else see(found ?? { name: said.name, times: [] }, said.time);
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
    const chinese = /[\u4e00-\u9fff]/.test(words), said = understand(found.ask ? words.replace(/[没沒]有?$/, '吗') : words, ms(g)), name = said.time === -1 ? tidy(said.name.replace(UNCLEAR, ' ')) : said.name, mine = name && known(name);
    if (!name || (said.asks && !found.ask) || (!mine && !chore(name))) return false;
    if (found.ask) { open = mine ?? { name, times: [] }; view = 'look'; }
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
    if (view === 'noted') back();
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
