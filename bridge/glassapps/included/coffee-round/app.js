// Coffee Round: a round table seen from above, one mug for each person. The teapot points at whose turn it is to make,
// and that mug wears the crown. People and their orders are said once, then kept.
const WORDS = {
  en: {
    turn: 'Turn to make', order: 'How they like it', example: 'EXAMPLE', sayWho: 'Say who drinks what:', sample: ['"Sam, tea with milk', 'and two sugars"'],
    hint: 'Name and drink, like:\n"Sam, tea with milk and two sugars"', deaf: 'I did not hear anything.', again: 'Tap to try again.', heard: 'I heard:', unsure: 'Say the name, then the drink.',
    add: 'Add someone', addHint: 'or change an order', full: 'The table is full', fullHint: '8 seats. Say "remove Sam".', who: 'Who is here?', whoHint: 'Leave someone out today', here: 'Here', away: 'Away today', done: 'Done', nobody: 'Nobody is here', nobodyHint: 'Mark who is back.',
    got: 'Got it', left: 'Left the table', made: 'Round made!', thanks: (n) => `Thank you, ${n}`, next: 'Next up', rounds: (n) => (n === 1 ? '1 round made' : `${n} rounds made`), count: (a, b) => `${a} of ${b} here`,
    drinks: { tea: 'Tea', green: 'Green tea', herbal: 'Herbal tea', coffee: 'Coffee', espresso: 'Espresso', latte: 'Latte', cappuccino: 'Cappuccino', flatwhite: 'Flat white', americano: 'Americano', chocolate: 'Hot chocolate', water: 'Water', juice: 'Juice' },
    milks: { milk: 'with milk', oat: 'with oat milk', soy: 'with soy milk', almond: 'with almond milk', no: 'no milk' }, sugar: (n) => (!n ? 'no sugar' : n === 1 ? '1 sugar' : `${n} sugars`),
    keys: { empty: 'Tap: talk', turn: (n) => `Tap: ${n} made it   Swipe: seats`, back: (n) => `Tap: ${n} ${n === 'you' ? 'are' : 'is'} back   Swipe: seats`, add: 'Tap: talk   Swipe: seats', who: 'Tap: choose   Swipe: seats', toggle: (away) => `Tap: ${away ? 'here' : 'away'}   Swipe: move`, done: 'Tap: done   Swipe: move', made: 'Tap: done   Down: undo', got: 'Tap: next person   Down: undo', deaf: 'Tap: talk again   Swipe: back' },
    words: { turn: (n) => (n === 'You' ? 'Your turn to make' : `${n}'s turn to make`), ex: 'Coffee Round, an example' },
    you: 'You', yours: 'you', initial: 'Y', thankYou: 'Thank you!',
  },
  zh: {
    turn: '这一轮谁来泡', order: '口味', example: '示例', sayWho: '说出谁喝什么：', sample: ['“小李，茶，', '加奶，两块糖”'],
    hint: '名字和饮料，比如：\n“小李，茶，加奶，两块糖”', deaf: '什么也没听到。', again: '轻点再试一次。', heard: '我听到：', unsure: '先说名字，再说喝什么。',
    add: '加一个人', addHint: '或改口味', full: '桌子坐满了', fullHint: '最多8人。可以说“删掉小李”。', who: '今天谁在？', whoHint: '不在的人先跳过', here: '在', away: '今天不在', done: '完成', nobody: '今天没人在', nobodyHint: '标出回来的人。',
    got: '记下了', left: '已离开桌子', made: '泡好啦！', thanks: (n) => `谢谢你，${n}`, next: '下一位', rounds: (n) => `泡过${n}次`, count: (a, b) => `${b}人中${a}人在`,
    drinks: { tea: '茶', green: '绿茶', herbal: '花草茶', coffee: '咖啡', espresso: '浓缩咖啡', latte: '拿铁', cappuccino: '卡布奇诺', flatwhite: '澳白', americano: '美式', chocolate: '热巧克力', water: '水', juice: '果汁' },
    milks: { milk: '加牛奶', oat: '加燕麦奶', soy: '加豆奶', almond: '加杏仁奶', no: '不加奶' }, sugar: (n) => (n ? `${n}块糖` : '不加糖'),
    keys: { empty: '轻点：说话', turn: (n) => `轻点：${n}泡好了   滑动：换座`, back: (n) => `轻点：${n}回来了   滑动：换座`, add: '轻点：说话   滑动：换座', who: '轻点：选人   滑动：换座', toggle: (away) => `轻点：${away ? '在' : '不在'}   滑动：移动`, done: '轻点：完成   滑动：移动', made: '轻点：好的   下滑：撤回', got: '轻点：下一个人   下滑：撤回', deaf: '轻点：再说一次   滑动：返回' },
    words: { turn: (n) => `这一轮${n}来泡`, ex: '轮流泡茶，示例' },
    you: '你', yours: '你', initial: '你', thankYou: '谢谢你',
  },
};

// ---- what was said
// each drink as it is said; the longer names first
const DRINKS = [
  ['chocolate', /hot chocolate|cocoa|热巧克力|熱巧克力|热可可|熱可可|巧克力|可可/i], ['green', /green tea|绿茶|綠茶/i], ['herbal', /(?:herbal|mint|peppermint|camomile|chamomile|fruit) tea|花草茶|薄荷茶|花茶|果茶/i],
  ['flatwhite', /flat ?white|澳白|馥芮白/i], ['cappuccino', /cappuccino|卡布奇诺|卡布奇諾|卡布基诺/i], ['latte', /latte|拿铁|拿鐵/i], ['americano', /americano|美式(?:咖啡)?/i], ['espresso', /espresso|浓缩(?:咖啡)?|濃縮(?:咖啡)?/i],
  ['coffee', /black coffee|coffee|黑咖啡|咖啡/i], ['tea', /(?:black |english breakfast |earl grey )tea|\btea\b|\bcuppa\b|奶茶|红茶|紅茶|茶/i], ['water', /(?:hot |sparkling )?water|热水|熱水|白开水|白開水|开水|開水|温水|水/i], ['juice', /(?:orange |apple )?juice|果汁|橙汁/i],
];
const NUMBERS = { no: 0, zero: 0, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, 零: 0, 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
const SUGAR = /\b(?:(\d+|no|zero|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) )?(?:lumps? of |spoons? of |spoonfuls? of |teaspoons? of )?(?:sugars?|lumps?)\b|\bunsweetened\b|(?:不加|不放|不要|无|無)糖|(?:[加放要])?(?:([零一二两兩三四五六七八九十]|\d+)(?:块|塊|勺|匙|颗|顆|个|個|份)?)?(?:方)?糖/i;
const MILK = [['oat', /oat ?milk|\boat\b|燕麦奶|燕麥奶/i], ['soy', /so(?:y|ya)(?: milk)?\b|豆奶|豆乳/i], ['almond', /almond(?: milk)?|杏仁奶/i], ['no', /\b(?:no|without) milk\b|\bblack\b|(?:不加|不放|不要)(?:牛)?奶|黑咖啡/i], ['milk', /\b(?:milk|white)\b|牛奶|奶(?!茶)|鲜奶/i]];
const PRONOUN = /^(?:i|he|she|it|we|you|they|someone|somebody|everyone|nobody|who|that|this|my|the|a|他|她|它|我们|我們|你|你们|大家|谁|誰|有人|今天|刚才|剛才)$/i;
/** The wearer, however they call themselves: the screens say "you", in the grammar that goes with it. */
const SELF = /^(?:me|myself|我|我自己)$/i;
const called = (w, name) => (SELF.test(name) ? w.you : name);
const thanks = (w, name) => (SELF.test(name) ? w.thankYou : w.thanks(name));
const clean = (s) => String(s ?? '').replace(/["“”]/g, '').replace(/\s+/g, ' ').replace(/[\s.!?。！？]+$/u, '').trim();
/** "他一天到晚都在喝茶", "小王老在办公室喝咖啡": what somebody does, not how they take it. 张总 and 我爸 are people. */
const HABIT = /^[他她它]|天天|[整成]天|一天到晚|一直|[经經]常|[总總]是(?:[,，]|.{0,4}喝)|老(?:是|在)|.在(?:家|[办辦]公室|公司|喝)|[正都]在|(?:们|們|家)都(?:[,，]|.?喝)/;
/** A name as it was said, without the words around it; '' when this is no name. */
function nameOf(text) {
  if (HABIT.test(clean(text))) return '';
  let n = clean(text).replace(/[,，、:：]+/g, ' ').replace(/\s+/g, ' ').trim(), was;
  do {
    was = n;
    n = n.replace(/^(?:um|uh|okay|ok|so|and|add|new|for|please|change) /i, '').replace(/ (?:takes|take|likes|like|has|have|drinks|drink|wants|want|would like|is having|'?d like|will have|a|an|his|her|the|with|and|now|cup|mug|of|iced|hot|half|decaf|strong|weak|large|small)$/i, '').replace(/’/g, "'").replace(/'(?:s|d|ll)$/i, '').trim()
      .replace(/([ 喝要])(?:冰|半|大杯|小杯|去冰)$/, '$1').trim()
      .replace(/^(?:请|請|帮|幫|给|給|添加|加上|新增|加)/, '').replace(/(?:爱喝|愛喝|想喝|要喝|喜欢喝|喜歡喝|喜欢|喜歡|想要|喝|要|也|的是|是|来一杯|一杯|杯|热|熱|加)$/, '').trim();
  } while (n !== was);
  if (/^i(?: love|(?: am|'m) having)?$/i.test(n)) return 'Me';                     // "I have green tea", "I'd like a latte": the wearer
  if (!n || n.length > 16 || n.split(' ').length > 3 || PRONOUN.test(n) || /^i\b|\d|\bmade\b|什么|什麼|[吗嗎呢不没沒别別]/i.test(n)) return '';
  // part of a sentence is no name: "Sam doesn't", "医生说", "妈妈了两", "记得", "多", two people at once
  if (/\b(?:not|never|no|hates?|does|is)\b|n't\b|[了说說]|记得|記得|记住|应该|應該|需要|可以|喜欢|喜歡|每天|昨天|明天|^[多少常该該再快去先还還]|.[和跟]./i.test(n) || / (?:one|two|three|four|five|six|seven|eight|nine|ten)$/i.test(n)) return '';
  return n.replace(/^[a-z]/, (c) => c.toUpperCase());
}
/** "Sam, tea with milk and two sugars" -> { name, drink, milk, sugar, rest }. rest: words after the name that mean nothing here. */
function order(text) {
  const t = clean(text);
  let first = t.length, drink = '', rest = t;
  for (const [id, find] of DRINKS) { const m = find.exec(rest); if (!m) continue; drink = id; first = m.index; rest = `${rest.slice(0, m.index)}${m[0] === '奶茶' ? '奶' : /black|黑/i.test(m[0]) && id === 'coffee' ? 'black' : ''}|${rest.slice(m.index + m[0].length)}`; break; }
  let sugar = null;
  const s = SUGAR.exec(rest);
  if (s) {
    const n = s[1] ?? s[2];
    sugar = /unsweetened|不|无|無/i.test(s[0]) ? 0 : n === undefined ? 1 : /^\d+$/.test(n) ? Number(n) : NUMBERS[n.toLowerCase()];
    first = Math.min(first, s.index); rest = `${rest.slice(0, s.index)}|${rest.slice(s.index + s[0].length)}`;
  }
  let milk = '';
  for (const [id, find] of MILK) { const m = find.exec(rest); if (!m) continue; milk ||= id; first = Math.min(first, m.index); rest = `${rest.slice(0, m.index)}|${rest.slice(m.index + m[0].length)}`; }
  const after = rest.slice(first).replace(/\b(?:with|and|a|an|of|please|cup|mug|just|some|dash|splash|today)\b|[加放要和的一杯,，、|\s]|咖啡|牛/gi, '');
  return { name: nameOf(t.slice(0, first)), drink, milk, sugar, rest: after };
}
/** away, back, remove, made: about one person who is already at the table */
const DEEDS = [
  ['remove', /^(?:remove|delete|drop) (.+)$|^(.+) (?:has left|is leaving)$|^(?:删掉|刪掉|删除|刪除|去掉)(.+)$/i],
  ['away', /^no (?:tea|coffee) for (.+?)(?: today)?$|^(.+?)(?: is|'s) (?:away|out|off|not here|not in)(?: today)?$|^(?:今天)?(.+?)(?:今天)?(?:不在|请假|請假|没来|沒來|不喝(?:茶|咖啡)?)(?:了)?$/i],
  ['back', /^(.+?)(?: is|'s) (?:back|here|in)(?: again)?$|^(.+?)(?:回来了|回來了|来了|來了|在了)$/i],
  ['made', /^(.+?) made (?:it|(?:the |a )?(?:tea|coffee|round|drinks))$|^(.+?)(?:泡|冲|沖|买|買)好?(?:了(?:茶|咖啡)|(?:茶|咖啡)?了)$|^(.+?)(?:泡好|冲好)了?$/i],
];

// ---- the table and who is at it
const SEATS = 8;
const today = (g) => g.now().toDateString();
const whole = (n, most) => (Number.isInteger(n) && n >= 0 ? Math.min(n, most) : 0);
function sound(kept) {
  const out = [], seen = new Set();
  for (const p of Array.isArray(kept?.people) ? kept.people.slice(0, 40) : []) {
    if (!p || typeof p.name !== 'string' || !clean(p.name) || typeof p.drink !== 'string' || !Object.hasOwn(WORDS.en.drinks, p.drink)) continue;
    const name = clean(p.name).slice(0, 16);
    if (seen.has(name.toLowerCase()) || out.length >= SEATS) continue;
    seen.add(name.toLowerCase());
    out.push({ name, drink: p.drink, milk: typeof p.milk === 'string' && Object.hasOwn(WORDS.en.milks, p.milk) ? p.milk : '', sugar: whole(p.sugar, 9), made: whole(p.made, 9999), last: Number.isFinite(p.last) && p.last > 0 ? p.last : 0, away: typeof p.away === 'string' ? p.away.slice(0, 20) : '' });
  }
  return { people: out, by: typeof kept?.by === 'string' ? kept.by : '' };
}
const isAway = (g, p) => p.away === today(g);
/** Who makes: the fewest rounds; then who has waited longest (someone new: since they sat down); then the next seat after the last maker. */
function maker(g, t) {
  const n = t.people.length, last = t.people.findIndex((p) => p.name === t.by);
  const seat = (i) => (i - last - 1 + 2 * n) % n;
  return t.people.map((p, i) => i).filter((i) => !isAway(g, t.people[i])).sort((a, b) => t.people[a].made - t.people[b].made || t.people[a].last - t.people[b].last || seat(a) - seat(b))[0] ?? -1;
}
const find = (t, name) => t.people.findIndex((p) => (SELF.test(name) ? SELF.test(p.name) : p.name.toLowerCase() === String(name).toLowerCase()));
/** Does what was said to the table. Answers { kind, i } or null when it is not understood. */
function change(g, t, text) {
  for (const [kind, form] of DEEDS) {
    const m = form.exec(clean(text));
    if (!m) continue;
    const who = m.slice(1).find(Boolean), i = find(t, /^i$/i.test(who) ? 'me' : nameOf(who));
    if (i < 0) continue;
    const p = t.people[i];
    if (kind === 'remove') t.people.splice(i, 1);
    else if (kind === 'made') { p.made += 1; p.last = +g.now(); p.away = ''; t.by = p.name; } else p.away = kind === 'away' ? today(g) : '';
    return { kind, i, name: p.name };
  }
  const o = order(text), i = o.name ? find(t, o.name) : -1;
  if (!o.name || o.sugar > 9 || (!o.drink && (i < 0 || (o.sugar === null && !o.milk)))) return null;
  if (i < 0 && t.people.length >= SEATS) return { kind: 'full' };
  const milky = ['latte', 'cappuccino', 'flatwhite'].includes(o.drink);
  if (i >= 0) {
    const p = t.people[i];
    if (o.drink) Object.assign(p, { drink: o.drink, milk: o.milk || (milky ? 'milk' : ''), sugar: o.sugar ?? 0 });
    else { if (o.milk) p.milk = o.milk; if (o.sugar !== null) p.sugar = o.sugar; }
    return { kind: 'order', i, name: p.name };
  }
  // someone new starts level with the others, so that they do not make every round until they have caught up
  const made = t.people.length ? Math.min(...t.people.map((p) => p.made)) : 0;
  t.people.push({ name: o.name, drink: o.drink, milk: o.milk || (milky ? 'milk' : ''), sugar: o.sugar ?? 0, made, last: +g.now(), away: '' });
  return { kind: 'order', i: t.people.length - 1, name: o.name };
}

// ---- the picture
const CX = 146, CY = 130, RING = 78;
const r1 = (n) => Math.round(n * 10) / 10;
const T = (text, x, y, size = 24, more = {}) => ({ text: String(text), at: [x, y], size, ...more });
const spot = (i, n, r = RING) => { const a = (i / n) * 2 * Math.PI; return [r1(CX + r * Math.sin(a)), r1(CY - r * Math.cos(a))]; };
const short = (s, most) => ([...s].length > most ? `${[...s].slice(0, most - 1).join('')}.` : s);
const milky = (p) => ['milk', 'oat', 'soy', 'almond'].includes(p.milk);
const surface = (p) => (milky(p) ? (p.drink === 'tea' || p.drink === 'green' ? 11 : 9) : { tea: 5, green: 4, herbal: 4, chocolate: 6, water: 1, juice: 8 }[p.drink] ?? 2);
const crown = (x, y, light = 15) => [{ area: [x - 17, y + 8, x - 19, y - 10, x - 8, y - 2, x, y - 13, x + 8, y - 2, x + 19, y - 10, x + 17, y + 8].map(r1), fill: light }];
const wisp = (x, y, light) => ({ path: [x, y, x - 4, y - 5, x + 3, y - 11, x - 1, y - 17].map(r1), smooth: true, line: light, width: 3 });
function mug(w, p, x, y, i, n, { away, chosen, crowned, filling }) {
  const a = (i / n) * 2 * Math.PI, out = [];
  const initial = SELF.test(p.name) ? w.initial : /[\u2e80-\u9fff]/.test(p.name) ? [...p.name].at(-1) : [...p.name][0].toUpperCase();
  if (away) return [{ circle: [x, y, 22], line: chosen ? 15 : 5, width: chosen ? 5 : 3, dash: [5, 8] }, T(initial, x, y, 24, { align: 'center', light: chosen ? 15 : 7, bold: true })];
  // the one in hand is a solid bright mug with a dark letter; the others are dark with a bright letter and their drink as a ring
  const fill = surface(p), lit = chosen && !filling, r = chosen ? 26 : 22, handle = r + 3;
  // at the foot of the table the handle turns aside, off the lumps; at the head it takes the place of the steam
  const ha = Math.cos(a) < -0.7 ? Math.PI / 2 : a;
  out.push({ circle: [r1(x + handle * Math.sin(ha)), r1(y - handle * Math.cos(ha)), 8], line: chosen ? 15 : 7, width: chosen ? 7 : 4 });
  out.push({ circle: [x, y, r], fill: lit ? 15 : 0, line: chosen ? 15 : 8, width: chosen ? 4 : 3 });
  if (filling) out.push({ circle: [x, y, 8], fill });
  else if (!lit) out.push({ circle: [x, y, 17], line: Math.max(3, fill), width: 2 });
  if (!filling) out.push(T(initial, x, y + 1, chosen ? 30 : 24, { align: 'center', bold: true, light: lit ? 0 : 15 }));
  // a full table has less room round each mug: smaller lumps and one wisp
  const full = n > 6, side = full ? 5 : 8, step = full ? 7 : 11;
  for (let k = 0, lumps = Math.min(p.sugar, 5); k < lumps; k += 1) out.push({ box: [r1(x - (lumps * step - step + side) / 2 + k * step), y + (chosen ? 31 : 27), side, side], round: 1, fill: chosen ? 15 : 9 });
  const up = chosen ? 30 : 26;
  if (!crowned && !(chosen && Math.cos(a) > 0.7)) out.push(...(full ? [wisp(x, y - up, chosen ? 9 : 5)] : [wisp(x - 6, y - up - 1, chosen ? 9 : 5), wisp(x + 7, y - up - 3, chosen ? 9 : 5)]));
  return out;
}
/** The pot in the middle: its spout points at whose turn it is. */
const pot = (turn) => ({ at: [CX, CY], turn: r1(turn), group: [{ area: [-10, -14, -4, -40, 4, -40, 10, -14], fill: 13 }, { circle: [0, 23, 9], line: 9, width: 6 }, { circle: [0, 0, 21], fill: 4, line: 13, width: 3 }, { circle: [0, 0, 11], line: 8, width: 2 }, { circle: [0, 0, 5], fill: 13 }] });
/** The table with everybody round it. seats: how many places are drawn; plus: an empty one for someone new. */
function table(w, t, away, { chosen = -1, crowned = -1, filling = false, plus = false, flight = null } = {}) {
  const n = Math.max(1, t.people.length + (plus ? 1 : 0)), out = [{ circle: [CX, CY, 116], fill: 1, line: 4, width: 3 }, { circle: [CX, CY, 108], line: 2, width: 1 }];
  if (crowned >= 0) out.push(pot((crowned / n) * 360)); else out.push(pot(0));
  t.people.forEach((p, i) => {
    const [x, y] = spot(i, n);
    // with nobody in hand, whoever wears the crown is the one that stands out
    out.push(...mug(w, p, x, y, i, n, { away: away(p), chosen: i === (chosen < 0 && !plus ? crowned : chosen), crowned: i === crowned, filling }));
  });
  if (plus) { const [x, y] = spot(n - 1, n); out.push({ circle: [x, y, 23], line: 15, width: 3, dash: [6, 9] }, { icon: 'plus', at: [x, y], size: 28 }); }
  if (flight) {
    // the crown on its way from the one who made to the next
    const [a, b] = flight.map((i) => spot(i, n)), mid = [r1((a[0] + b[0]) / 2 + ((a[0] + b[0]) / 2 - CX) * 0.4), r1(Math.max(20, (a[1] + b[1]) / 2 - 36))];
    out.push({ path: [a[0], a[1] - 34, ...mid, b[0], b[1] - 34].map((v, k) => (k % 2 ? Math.max(6, v) : v)), smooth: true, dash: [3, 9], line: 11, width: 3 }, ...crown(...mid));
  } else if (crowned >= 0) {
    // beside the empty seat there is not always room for the crown; the pot still points at whose turn it is
    const [x, y] = spot(crowned, n), [px, py] = spot(n - 1, n);
    if (!plus || Math.hypot(Math.max(0, Math.abs(px - x) - 19), Math.max(0, y - 49 - py, py - (y - 28))) > 26) out.push(...crown(x, y - 36));
  }
  return out;
}
/** A sugar lump, seen a little from the side. */
const cube = (x, y) => [{ area: [x, y - 8, x + 14, y - 15, x + 28, y - 8, x + 14, y - 1], fill: 15 }, { area: [x, y - 6, x + 13, y + 1, x + 13, y + 17, x, y + 10], fill: 9 }, { area: [x + 28, y - 6, x + 15, y + 1, x + 15, y + 17, x + 28, y + 10], fill: 5 }];
const X = 290, ROOM = 270;
const wide = (s) => [...s].reduce((n, c) => n + (c > '\u2e7f' ? 1.7 : 1), 0);
/** A person's name, large, with the drink, the milk and the lumps. */
function card(w, p, head, foot, nameRoom = ROOM) {
  const milk = p.milk || (['tea', 'coffee', 'americano'].includes(p.drink) ? 'no' : '');
  const lumps = Math.min(p.sugar, 5), plain = ['water', 'juice'].includes(p.drink) && !p.sugar;
  return [T(head, X, 22, 20, { light: 9, room: ROOM }), T(called(w, p.name), X, 60, 36, { bold: true, room: nameRoom }), { path: [X, 86, 556, 86], line: 3, width: 2 },
    T(w.drinks[p.drink], X, 114, wide(w.drinks[p.drink]) > 12 ? 24 : 36, { bold: true, room: ROOM }), ...(milk ? [T(w.milks[milk], X, 149, 24, { light: 10, room: ROOM })] : []),
    ...Array.from({ length: lumps }, (_, k) => cube(X + k * 34, 182)).flat(), ...(plain ? [] : [T(w.sugar(p.sugar), lumps ? X + lumps * 34 + 8 : X, 186, lumps > 3 ? 20 : 24, { light: p.sugar ? 15 : 10, room: 556 - X - (lumps ? lumps * 34 + 8 : 0) })]),
    T(foot, X, 232, 20, { light: 6, room: ROOM })];
}
/** A large line or two, and what goes with it underneath; each takes the rows it needs. */
function say(top, sub = [], head = '') {
  const out = head ? [T(head, X, 30, 20, { light: 9, room: ROOM })] : [];
  const high = wide(top) > 14 ? 2 : 1;
  out.push(T(top, X, high > 1 ? 84 : 90, 36, { bold: true, room: ROOM, lines: 2 }));
  let y = high > 1 ? 146 : 138;
  for (const s of sub) { const rows = wide(s) > 22 ? 2 : 1; out.push(T(s, X, y + (rows - 1) * 14, 24, { light: 10, room: ROOM, lines: 2 })); y += rows * 30 + 8; }
  return out;
}
const SAMPLE = {
  en: [['Sam', 'tea', 'milk', 2], ['Alex', 'coffee', '', 0], ['Priya', 'latte', 'oat', 1], ['Jo', 'chocolate', '', 0]],
  zh: [['小李', 'tea', 'milk', 2], ['阿明', 'coffee', '', 0], ['王芳', 'latte', 'oat', 1], ['老张', 'green', '', 0]],
};
const sample = (lang) => ({ by: '', people: SAMPLE[lang].map(([name, drink, milk, sugar]) => ({ name, drink, milk, sugar, made: 0, last: 0, away: '' })) });

/** Draws one screen. view: where the wearer is (see app below). */
function paint(g, t, view) {
  const lang = g.lang === 'en' ? 'en' : 'zh', w = WORDS[lang], away = (p) => isAway(g, p), n = t.people.length;
  const put = (shapes, [top, ...body], bottom) => (g.draw ? g.draw({ shapes, bottom, words: [top, ...body].join('\n') }) : g.show({ top, body, bottom }));
  const line = (p) => `${called(w, p.name)}: ${[w.drinks[p.drink], p.milk ? w.milks[p.milk] : '', w.sugar(p.sugar)].filter(Boolean).join(lang === 'en' ? ', ' : '，')}`;
  if (view.name === 'deaf' || view.name === 'unsure') {
    const top = view.name === 'deaf' ? w.deaf : view.heard ? `"${short(view.heard, 30)}"` : w.full;
    const sub = view.name === 'deaf' ? [w.again, ...w.sample] : view.heard ? [w.unsure, ...w.sample] : [w.fullHint];
    const shapes = n ? table(w, t, away) : table(w, sample(lang), away);
    // what was heard is set smaller, so that the whole example stays on the screen under it
    const words = view.name === 'unsure' && view.heard ? [T(w.heard, X, 20, 20, { light: 9, room: ROOM }), T(top, X, 62, 24, { bold: true, room: ROOM, lines: 2 }),
      T(w.unsure, X, 128, 24, { light: 10, room: ROOM, lines: 2 }), { path: [X, 164, 556, 164], line: 3, width: 2 }, ...w.sample.map((s, i) => T(s, X, 192 + i * 32, 24, { room: ROOM }))] : say(top, sub);
    return put([...shapes, ...words], [top, ...sub], w.keys.deaf);
  }
  if (!n) {
    const shapes = [...table(w, sample(lang), away, { chosen: 0, crowned: 0 }), T(w.example, 556, 22, 20, { align: 'right', light: 6 }), T(w.sayWho, X, 58, 24, { light: 10, room: ROOM }), ...w.sample.map((s, i) => T(s, X, 106 + i * 34, 24, { bold: true, room: ROOM })), ...cube(X, 190), ...cube(X + 36, 190), { icon: 'mic', at: [532, 196], size: 44, light: 10 }];
    return put(shapes, [w.words.ex, w.sayWho, ...w.sample], w.keys.empty);
  }
  const turn = maker(g, t);
  if (view.name === 'made') {
    const by = t.people[view.by], next = t.people[turn];
    const shapes = [...table(w, t, away, { crowned: view.flying ? -1 : turn, filling: view.flying, flight: view.flying && turn >= 0 ? [view.by, turn] : null }),
      T(w.made, X, 40, 36, { bold: true, room: ROOM }), { icon: 'check', at: [X + 12, 85], size: 26, width: 4 }, T(thanks(w, by.name), X + 34, 85, 24, { light: 10, room: ROOM - 34 }), { path: [X, 116, 556, 116], line: 3, width: 2 },
      ...(next ? [T(w.next, X, 144, 20, { light: 9 }), ...crown(X + 20, 188), T(called(w, next.name), X + 50, 186, 36, { bold: true, room: ROOM - 50 })] : []), T(w.rounds(by.made), X, 232, 20, { light: 6 })];
    return put(shapes, [w.made, thanks(w, by.name), ...(next ? [w.words.turn(called(w, next.name))] : [])], w.keys.made);
  }
  if (view.name === 'got') {
    const p = t.people[view.i];
    if (!p) return put([...table(w, t, away, { crowned: turn }), ...say(called(w, view.who), [], w.left)], [w.left, called(w, view.who)], w.keys.got);
    return put([...table(w, t, away, { chosen: view.i, crowned: turn }), ...card(w, p, w.got, away(p) ? w.away : turn >= 0 ? w.words.turn(called(w, t.people[turn].name)) : w.nobody)], [w.got, line(p), ...(away(p) ? [w.away] : [])], w.keys.got);
  }
  if (view.name === 'who') {
    const p = t.people[view.at], here = t.people.filter((x) => !away(x)).length;
    if (!p) return put([...table(w, t, away, { crowned: turn }), ...say(w.done, [w.count(here, n)]), { icon: 'check', at: [X + 130, 100], size: 48 }], [w.done, w.count(here, n)], w.keys.done);
    const out = away(p);
    return put([...table(w, t, away, { chosen: view.at, crowned: turn }), T(w.who, X, 30, 24, { light: 10 }), T(called(w, p.name), X, 90, 36, { bold: true, room: ROOM }), { icon: out ? 'cross' : 'check', at: [X + 22, 148], size: 44, width: 5, light: out ? 8 : 15 }, T(out ? w.away : w.here, X + 56, 148, 36, { light: out ? 8 : 15, room: ROOM - 56 }), T(w.count(here, n), X, 232, 20, { light: 6 })],
      [w.who, `${called(w, p.name)}: ${out ? w.away : w.here}`, w.count(here, n)], w.keys.toggle(out));
  }
  const at = view.at;
  if (at === n) {
    const full = n >= SEATS;
    return put([...table(w, t, away, { plus: !full, crowned: turn >= 0 && !full ? turn : -1 }), ...say(full ? w.full : w.add, full ? [w.fullHint] : [w.addHint, ...w.sample])], [full ? w.full : w.add, ...(full ? [w.fullHint] : w.sample)], w.keys.add);
  }
  if (at > n) return put([...table(w, t, away, { crowned: turn }), ...say(w.who, [w.whoHint, w.count(t.people.filter((x) => !away(x)).length, n)])], [w.who, w.whoHint], w.keys.who);
  const p = t.people[at], out = away(p);
  const head = at === turn ? w.turn : out ? w.away : w.order;
  const shapes = [...table(w, t, away, { chosen: at, crowned: turn }), ...card(w, p, head, turn < 0 ? w.nobody : at === turn ? w.rounds(p.made) : w.words.turn(called(w, t.people[turn].name)), at === turn ? 214 : ROOM), ...(at === turn ? crown(532, 58) : [])];
  return put(shapes, [at === turn ? w.words.turn(called(w, p.name)) : head, line(p), ...(at === turn || turn < 0 ? [] : [w.words.turn(called(w, t.people[turn].name))])], (out ? w.keys.back : w.keys.turn)(SELF.test(p.name) ? w.yours : short(p.name, 10)));
}

app({
  // view: seat (at = a person, then "add someone", then "who is here"), who, made, got, deaf, unsure
  start(g) {
    this.t = sound(g.load('round', null));
    this.home(g);
    this.draw(g);
  },
  draw(g) { paint(g, this.t, this.view); },
  home(g) { this.view = { name: 'seat', at: Math.max(0, maker(g, this.t)) }; },
  keep(g) { g.save('round', this.t); },
  /** what was there, for the swipe that takes it back */
  note() { this.before = JSON.stringify(this.t); },
  async speak(g) {
    this.busy = true;
    let text = '';
    try { text = clean(await g.listen(WORDS[g.lang === 'en' ? 'en' : 'zh'].hint)); } finally { this.busy = false; }
    this.since = +g.now();
    if (!text) this.view = { name: 'deaf' };
    else {
      this.note();
      const did = change(g, this.t, text);
      if (!did || did.kind === 'full') this.view = { name: 'unsure', heard: did ? '' : text };
      else { this.keep(g); this.view = { name: 'got', i: did.kind === 'remove' ? -1 : did.i, who: did.name }; }
    }
    this.draw(g);
  },
  tap(g) {
    if (this.busy) return undefined;
    const v = this.view, t = this.t, n = t.people.length;
    this.since = +g.now();
    if (!n || v.name === 'deaf' || v.name === 'unsure' || v.name === 'got') return this.speak(g);
    if (v.name === 'made') this.home(g);
    else if (v.name === 'who') {
      const p = t.people[v.at];
      if (p) { p.away = isAway(g, p) ? '' : today(g); this.keep(g); } else this.home(g);
    } else if (v.at === n) return this.speak(g);
    else if (v.at > n) this.view = { name: 'who', at: 0 };
    else {
      const p = t.people[v.at];
      if (isAway(g, p)) { p.away = ''; this.keep(g); } else {
        this.note();
        p.made += 1; p.last = +g.now(); t.by = p.name; this.keep(g);
        this.view = { name: 'made', by: v.at, flying: true };
      }
    }
    return this.draw(g);
  },
  swipe(g, by) {
    if (this.busy) return;
    const v = this.view, n = this.t.people.length;
    this.since = +g.now();
    if (!n && v.name === 'seat') { this.draw(g); return; }
    if ((v.name === 'made' || v.name === 'got') && by > 0) { this.t = sound(JSON.parse(this.before)); this.keep(g); this.home(g); }
    else if (v.name === 'seat') v.at = (v.at + by + n + 2) % (n + 2);
    else if (v.name === 'who') v.at = (v.at + by + n + 1) % (n + 1);
    else this.home(g);
    this.draw(g);
  },
  up(g) { this.swipe(g, -1); },
  down(g) { this.swipe(g, 1); },
  tick(g) {
    if (this.busy) return;
    // the crown lands a moment after the tap; the thank you goes after a minute
    if (this.view.name === 'made' && this.view.flying) this.view.flying = false;
    else if (this.view.name === 'made' && +g.now() - this.since > 60000) this.home(g);
    else if (this.day === today(g)) return;
    this.day = today(g);
    this.draw(g);
  },
  said(g, words, found) {
    const t = sound(g.load('round', null)), w = WORDS[g.lang === 'en' ? 'en' : 'zh'];
    if (found.ask) {
      const turn = maker(g, t);
      if (turn < 0) return false;
      paint(g, t, { name: 'seat', at: turn });
      return w.words.turn(called(w, t.people[turn].name));
    }
    // only an order in so many words, or something about one who already sits at the table
    const before = found.text === undefined ? t.people.length : -1;
    if (found.text !== undefined) {
      const o = order(found.name === undefined ? found.text : `${found.name}, ${found.text}`);
      // "I love tea" said to nobody in particular seats no one; milk or sugar alone is for someone who already sits
      if (!o.name || o.rest || (!o.drink && find(t, o.name) < 0) || (o.name === '我' && find(t, o.name) < 0)) return false;
    }
    const did = change(g, t, found.name !== undefined && found.text !== undefined ? `${found.name}, ${found.text}` : found.text ?? words);
    if (!did || did.kind === 'full' || t.people.length > before && before >= 0) return false;
    g.save('round', t);
    if (did.kind === 'made') {
      const turn = maker(g, t);
      paint(g, t, { name: 'made', by: did.i, flying: false });
      return `${thanks(w, did.name).replace(/!$/, '')}. ${turn < 0 ? '' : w.words.turn(called(w, t.people[turn].name))}`.trim();
    }
    paint(g, t, { name: 'got', i: did.kind === 'remove' ? -1 : did.i, who: did.name });
    return `${did.kind === 'remove' ? w.left : did.kind === 'away' ? w.away : w.got}: ${called(w, did.name)}`;
  },
});
