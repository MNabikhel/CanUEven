// Fair Split: "Sam paid twelve for milk." Those at the table when it is paid share a cost, and the web of who
// owes whom shrinks to the fewest payments. Worked out here, by code.
const WORDS = {
  en: {
    me: 'Me', pays: (n) => `${n} pays`, youPay: 'You pay', to: (n) => `to ${n}`, toYou: 'to you', paidBy: (n) => `${n} paid`, youPaid: 'You paid',
    example: 'Example', iou: (n) => (n === 1 ? 'IOU' : 'IOUs'), payment: (n) => (n === 1 ? 'payment' : 'payments'), was: (a, b) => `${a} IOUs, now ${b}`,
    square: 'All square', add: 'Say a cost', back: 'Take back', paid: 'Paid', fresh: 'New here', colon: ': ', shares: 'share new costs', late: 'only new costs', alone: ['Add someone to share with first.', 'Say "add Priya", then the cost again.'], added: (n) => `Added ${n}`, gone: (n) => `${n} left`,
    hint: 'Who paid what? Like:\n"Sam paid 12 for milk"\nA new person: "add Priya"',
    sayWho: 'Say who paid what', first: 'Tap: talk', keysArrow: 'Tap: paid   Swipe: next', keysAdd: 'Tap: talk   Swipe: next', keysOpen: 'Tap: talk   Down: settle up', only: (list) => `only ${list.length > 1 ? `${list.slice(0, -1).join(', ')} and ` : ''}${list.at(-1)}`, some: (n, of) => `for ${n} of ${of}`, you: 'you', keysBack: 'Tap: undo   Swipe: next', keysSaid: 'Tap: OK   Down: take it back', keysPaid: 'Tap: OK   Down: not paid', keysNo: 'Tap: try again   Swipe: back', keysWait: 'Tap: skip',
    deaf: ['I did not hear anything.', 'Tap to try again.'], lost: 'Say who paid, how much, and for what:', like: '"Sam paid 12 for milk"', full: ['The table is full.', 'Eight people, or 100 costs, at most.'], tied: (n) => [`${n} paid for something.`, 'Take that cost back first.'], nobody: ['Nobody by that name', 'is on the table.'], mixed: (c) => [`This table counts in ${c}.`, 'Say the amount in that money.'],
  },
  zh: {
    me: '我', pays: (n) => `${n}付`, youPay: '我付', to: (n) => `给${n}`, toYou: '给我', paidBy: (n) => `${n}付了`, youPaid: '我付了',
    example: '示例', iou: () => '笔欠账', payment: () => '笔付款', was: (a, b) => `${a}笔账变${b}笔`,
    square: '两清了', add: '说一笔花销', back: '撤回', paid: '已付清', fresh: '新加入', colon: '：', shares: '平摊之后的花销', late: '不平摊之前的花销', alone: ['先加上一起分账的人。', '说“加上小王”，再说这笔花销。'], added: (n) => `加上${n}`, gone: (n) => `${n}退出了`,
    hint: '谁付了什么？比如：\n“小李花了12块买牛奶”\n加人：“加上小王”',
    sayWho: '说说谁付了什么', first: '轻点：说话', keysArrow: '轻点：付清了   滑动：下一笔', keysAdd: '轻点：说话   滑动：下一个', keysOpen: '轻点：说话   下滑：结清', only: (list) => `只有${list.length > 1 ? `${list.slice(0, -1).join('、')}和` : ''}${list.at(-1)}`, some: (n, of) => `${of}人中的${n}人分`, you: '我', keysBack: '轻点：撤回它   滑动：下一个', keysSaid: '轻点：好   下滑：撤回', keysPaid: '轻点：好   下滑：其实没付', keysNo: '轻点：再说一次   滑动：返回', keysWait: '轻点：跳过',
    deaf: ['什么也没听到。', '轻点再试一次。'], lost: '请说谁付了多少钱、买什么：', like: '“小李花了12块买牛奶”', full: ['桌子坐满了。', '最多8个人、100笔花销。'], tied: (n) => [`${n}付过一笔。`, '请先撤回那笔花销。'], nobody: ['桌上没有', '叫这个名字的人。'], mixed: (c) => [`这桌账用的是${c}。`, '请用同一种钱说金额。'],
  },
};
const ME = '*';
const EXAMPLE = { people: ['Sam', 'Ben', 'Mia'], costs: [{ p: ME, a: 1500, f: '' }, { p: 'Sam', a: 3000, f: '' }, { p: 'Mia', a: 1500, f: '' }], paid: [], cur: '' };
const EXAMPLE_ZH = { ...EXAMPLE, people: ['小李', '小王', '小张'], costs: [{ p: ME, a: 1500, f: '' }, { p: '小李', a: 3000, f: '' }, { p: '小张', a: 1500, f: '' }] };
let w, zh, data, last = null, view = 'main', at = 0, note = null, busy = false, stage = 2, timer = null;

// ---- what is kept: only what is sound
const whole = (a) => Number.isInteger(a) && a > 0 && a <= 1e9;
function sound(d) {
  const people = [];
  for (const n of Array.isArray(d?.people) ? d.people : []) if (typeof n === 'string' && n.trim() && n !== ME && n.length <= 12 && !people.includes(n) && people.length < 7) people.push(n);
  const on = (n) => n === ME || people.includes(n);
  // w: who shares it, those at the table when it was paid
  const sharers = (x) => { const list = [ME, ...people].filter((n) => Array.isArray(x) && x.includes(n)); return list.length ? list : [ME, ...people]; };
  return {
    people,
    costs: (Array.isArray(d?.costs) ? d.costs : []).filter((c) => c && on(c.p) && whole(c.a)).slice(0, 100).map((c) => ({ p: c.p, a: c.a, f: typeof c.f === 'string' ? c.f.slice(0, 24) : '', w: sharers(c.w) })),
    paid: (Array.isArray(d?.paid) ? d.paid : []).filter((x) => x && on(x.from) && on(x.to) && x.from !== x.to && whole(x.a)).slice(-100).map((x) => ({ from: x.from, to: x.to, a: x.a })),
    cur: ['$', '£', '€', '元'].includes(d?.cur) ? d.cur : '',
  };
}
function load(g) {
  zh = g.lang !== 'en'; w = zh ? WORDS.zh : WORDS.en;
  data = sound(g.load('table'));
  // the way back is kept as one text: as a list it would look like something is taken away when the next cost's is shorter
  let l = g.load('undo') ?? g.load('last');
  if (typeof l === 'string') try { l = JSON.parse(l); } catch { l = null; }
  last = l && typeof l.what === 'string' && l.before ? { what: l.what.slice(0, 40), before: sound(l.before) } : null;
}
const keep = (g) => { g.save('table', data); g.save('undo', last ? JSON.stringify(last) : ''); };
const members = (d) => [ME, ...d.people];
const empty = () => !data.people.length && !data.costs.length;

// ---- who owes whom
/** Each cost split evenly among those who share it, in hundredths, so that nothing gets lost. */
function shares(d, each) {
  for (const c of d.costs) {
    const all = members(d).filter((n) => !c.w || c.w.includes(n));
    const low = Math.floor(c.a / all.length), over = c.a - low * all.length, first = all.indexOf(c.p);
    all.forEach((n, i) => { if (n !== c.p) each(n, c.p, low + ((i - first + all.length) % all.length < over ? 1 : 0)); });
  }
}
/** Every IOU as it stands, before anything is set against anything. */
function web(d) {
  const sum = new Map();
  shares(d, (from, to, a) => { if (a) sum.set(`${from}\n${to}`, (sum.get(`${from}\n${to}`) ?? 0) + a); });
  return [...sum].map(([k, a]) => { const [from, to] = k.split('\n'); return { from, to, a }; });
}
/** The IOUs of each two people set against each other: the step in between. */
function pairs(list) {
  const left = new Map();
  for (const x of list) { const k = `${x.to}\n${x.from}`; if (left.has(k)) left.set(k, left.get(k) - x.a); else left.set(`${x.from}\n${x.to}`, x.a); }
  return [...left].filter(([, a]) => a).map(([k, a]) => { const [from, to] = k.split('\n'); return a > 0 ? { from, to, a } : { from: to, to: from, a: -a }; });
}
/** The fewest payments: as many groups as can be found that are even among themselves, each then paid off in turn. */
function fewest(d) {
  const all = members(d), bal = all.map(() => 0);
  const move = (from, to, a) => { bal[all.indexOf(from)] -= a; bal[all.indexOf(to)] += a; };
  shares(d, move);
  for (const x of d.paid) move(x.to, x.from, x.a);
  const who = all.map((n, i) => i).filter((i) => bal[i]), size = 1 << who.length, sum = new Array(size).fill(0), best = new Array(size).fill(0);
  for (let m = 1; m < size; m += 1) {
    for (let i = 0; i < who.length; i += 1) if (m & (1 << i)) { sum[m] = sum[m & ~(1 << i)] + bal[who[i]]; best[m] = Math.max(best[m], best[m & ~(1 << i)]); }
    if (!sum[m]) best[m] += 1;
  }
  const out = [];
  let group = [];
  for (let m = size - 1; m;) {
    const i = who.findIndex((_, k) => m & (1 << k) && best[m & ~(1 << k)] === best[m] - (sum[m] ? 0 : 1));
    group.push({ n: all[who[i]], left: bal[who[i]] });
    m &= ~(1 << i);
    if (sum[m]) continue;
    for (;;) {
      group.sort((a, b) => a.left - b.left);
      const low = group[0], high = group[group.length - 1], a = Math.min(-low.left, high.left);
      if (!(a > 0)) break;
      out.push({ from: low.n, to: high.n, a }); low.left += a; high.left -= a;
    }
    group = [];
  }
  return out.sort((a, b) => b.a - a.a);
}

// ---- what was said
const EN = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
/** "12", "1,200", "twelve", "a hundred and five"; NaN for anything else, so that no number is made up. */
function english(s) {
  const t = s.toLowerCase().trim();
  if (/^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(t)) return Number(t.replace(/,/g, ''));
  let all = 0, part = 0, before = '';
  for (const x of t.split(/[\s-]+/)) {
    if (x in EN) { const n = EN[x]; if (before === 'one' || (before === 'ten' && n > 9)) return NaN; part += n; before = n >= 20 || n === 0 ? 'ten' : 'one'; } else if (x === 'hundred') { part = (part || 1) * 100; before = ''; } else if (x === 'thousand') { all += (part || 1) * 1000; part = 0; before = ''; } else if (!(x === 'and' && (all || part)) && !(x === 'a' && !all && !part)) return NaN;
  }
  return all + part || NaN;
}
const ZN = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
function chinese(s) {
  if (/^\d+(\.\d{1,2})?$/.test(s)) return Number(s);
  const [head, tail, more] = s.split(/[点點]/);
  if (more !== undefined) return NaN;
  let all = 0, part = 0, digit = 0, unit = 1;
  for (const c of head) {
    if (c in ZN) { if (digit) return NaN; digit = ZN[c]; if (!digit) unit = 1; continue; }
    const u = { 十: 10, 百: 100, 千: 1000, 万: 10000, 萬: 10000 }[c];
    if (!u) return NaN;
    if (u === 10000) { all += (part + digit) * u; part = 0; } else part += (digit || (u === 10 ? 1 : 0)) * u;
    digit = 0; unit = u;
  }
  let n = all + part + digit * (digit && unit >= 100 ? unit / 10 : 1);          // 一百二 is 120
  if (tail !== undefined) { const d = [...tail].map((c) => (c in ZN ? ZN[c] : /\d/.test(c) ? c : 'x')).join(''); n += Number(`0.${d}`); }
  return head ? n || NaN : NaN;
}
const CUR = [[/^(\$|dollars?|bucks?)$/i, '$'], [/^(£|pounds?|quid)$/i, '£'], [/^(€|euros?)$/i, '€'], [/^(块钱?|塊錢?|元|¥)$/, '元'], [/^(美元)$/, '$'], [/^(英镑|英鎊)$/, '£'], [/^(欧元|歐元)$/, '€']];
const curOf = (s) => CUR.find(([re]) => re.test(s ?? ''))?.[1] ?? '';
const NOBODY = /^(never|not|also|already|yesterday|today|still|only|then|no|just|he|she|they|we|you|it|who|someone|somebody|nobody|everyone|everybody|that|this|what|how|and|my|the|a|an|our|his|her|their|have|has|had|if|did|do)$/i;
/** The person meant: ME, a name as written on the table, a new name, or null when it is no name. */
function person(s) {
  const t = String(s ?? '').trim().replace(/\s+/g, ' ');
  if (/^(i|me|myself|我)$/i.test(t)) return ME;
  if (/[\u3400-\u9fff]/.test(t)) return /^[\u3400-\u9fff]{1,5}$/.test(t) && !/[他她它你我们們的了谁誰买買没沒替帮幫请請给給]|大家|有人|.[和跟]./.test(t) ? t : null;
  const words = t.split(' ');
  if (!t || t.length > 12 || words.length > 2 || words.some((x) => NOBODY.test(x) || !/^\p{L}[\p{L}'-]*$/u.test(x))) return null;
  return data.people.find((n) => n.toLowerCase() === t.toLowerCase()) ?? words.map((x) => x[0].toUpperCase() + x.slice(1)).join(' ');
}
const thing = (s) => String(s ?? '').trim().replace(/[.。!！]+$/, '').replace(/^(the|a|an|some) /i, '').slice(0, 24);
/** What friends often pay for. Chinese has no spaces: in 小王晚饭 this is where the name ends. */
const BUYS = /(?:[早午中晚吃][饭飯]|[早午晚]餐|夜宵|宵夜|外[卖賣]|火[锅鍋]|奶茶|咖啡|[买買]菜|超市|打[车車]|停[车車]|加油|油[费費]|房租|水[电電]|[电電水][费費]|[网網][费費]|[电電]影|(?:[门門]|[火汽][车車]|[飞飛]?[机機]|高[铁鐵]|[车車])票|酒店|住宿)[钱錢票费費]?/;
const OF_US = { two: 2, both: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
/** Who shares it, when that stands at the end of what it was for: { f, w } with w only when it is not everyone,
 * { nobody } for a name that is not at the table, { more } for more people than sit there, null when it is not sure. */
function whose(told, payer) {
  const f = told.replace(/,? only$/i, '');
  const all = [...new Set([...members(data), payer])], cjk = /[\u3400-\u9fff]/.test(f);
  const who = (s) => (/^(me|i|myself|我)$/i.test(s) ? ME : all.find((n) => n.toLowerCase() === s.toLowerCase()) ?? null);
  const bare = (s) => String(s ?? '').replace(cjk ? /[\s，,、]*(?:只|就)?(?:给|給|是|算)?$/ : /,?(?: (?:just|only|split|shared))*[ ,]*$/i, '');
  // the names first: "me and Cat", 我和小李两个人
  let m = f.match(cjk ? /^(.*?)((?:\p{Script=Han}{1,4}?|[a-z'-]+)(?:(?:和|跟|、)(?:\p{Script=Han}{1,4}?|[a-z'-]+))+)(?:[两兩三四五六七八]个人|[俩倆])?(?:一起|平分|平摊|平攤|分|的)*$/iu : /^(?:(?:(.*) )?(?:for|between) )?(?:just |only |both )?(.+)$/i);
  if (m) {
    let names = m[2].split(cjk ? /[和跟、]/ : /\s*,\s*(?:and )?| and | ?& ?/i).filter(Boolean), what = m[1];
    // Chinese has no spaces: the first name is what is left once the thing before it is off
    if (cjk) { const first = [...names[0]].map((_, i, c) => c.slice(i).join('')).find((x) => who(x)) ?? names[0]; what += names[0].slice(0, names[0].length - first.length); names = [first, ...names.slice(1)]; }
    const list = names.map(who), me = list.includes(ME);
    // one name alone is only sure for me: "a gift for Ben" can be from everyone
    if (list.every(Boolean) && (list.length > 1 || (me && what && payer !== ME))) return { f: bare(what), ...(all.every((n) => list.includes(n)) ? {} : { w: all.filter((n) => list.includes(n)) }) };
    if (((me && names.length === 2) || list.filter(Boolean).length > 1) && names.every((n) => who(n) || person(n))) return { nobody: true };
  }
  m = f.match(cjk ? /^(.*?)(?:给|給)?(?:我们|我們|咱们|咱們)?(?:([两兩三四五六七八2-8])个人|[俩倆])(?:一起|平分|平摊|平攤|分|的)*$/ : /^(?:(?:(.*) )?for )?(?:(?:all|the) (?:of )?)?(two|three|four|five|six|seven|eight|[2-8]|both) of us$/i);
  if (m) { const n = Number(m[2] ?? 2) || ZN[m[2]] || OF_US[m[2].toLowerCase()]; return n === all.length ? { f: bare(m[1]) } : n > all.length ? { more: true } : null; }
  m = f.match(cjk ? /^(.*?)(?:给|給)?(?:大家|所有人)(?:一起|平分|平摊|平攤|分|的)*$/ : /^(?:(?:(.*) )?for )?(?:everyone|everybody|all of us|us all|all)$/i);
  if (m) return { f: bare(m[1]) };
  m = cjk && payer !== ME && f.match(/^(.+?)[，,\s]*[给給]我$/); if (m) return { f: bare(m[1]), w: [ME] };
  // "everyone except me", "without Dan": somebody is left out, and that is not noted as a cost for everyone
  const left = /\b(?:(?:everyone|everybody|all)(?: of us)? but|except|excluding|without|apart from|but not|not for|only|just)\b(.*)|, ?(?:but )?not (.*)|(?:除了|不算|不包括|只有|只)(.*)|(.*)(?:除外|不算)$/i.exec(told);
  if (left && (/\b(?:me|myself)\b|我/i.test(left[0]) || all.some((n) => n !== ME && left[0].toLowerCase().includes(n.toLowerCase())))) return null;
  return { f };
}
/** { add: [names] }, { drop: name }, { p, a, f, cur, w }, or null. */
function understand(text) {
  const t = String(text).trim().replace(/[.。!！?？]+$/, '').replace(/^(and|so|ok|okay)[, ]+/i, '');
  let m = t.match(/^(?:please )?add (.+?)(?: to (?:the|our) (?:split|table))?$/i) || t.match(/^(?:分账里?)?(?:加上|添加|加)(.+)$/);
  if (m) { const names = m[1].split(/\s*(?:,|，|、|\band\b|和|跟)\s*/i).filter(Boolean).map(person); return names.length && names.every(Boolean) ? { add: names } : null; }
  m = t.match(/^(?:remove|delete) (.+?)$/i) || t.match(/^(?:去掉|删掉|删除)(.+)$/);
  if (m) { const n = person(m[1]); return n && n !== ME ? { drop: n } : null; }
  let p, n, c, f;
  if (/[\u3400-\u9fff]/.test(t)) {
    const N = '([\\d.零〇一二两兩三四五六七八九十百千万萬点點]+)', C = '(块钱|塊錢|块|塊|元|美元|欧元|歐元|英镑|英鎊)?';
    // "小王买菜花了80" first: else "小王买菜" would pass for a name
    m = t.match(new RegExp(`^(.+?)(?:买了|買了|买|買)(.+?)(?:花了|付了|用了)\\s*${N}\\s*${C}(?:钱|錢)?$`));
    if (m) { [, p, f, n, c] = m; n = chinese(n); } else {
      m = t.match(new RegExp(`^(.+?)(?:付了|花了|垫了|墊了|出了|付|花)\\s*${N}\\s*${C}(?:([一二三四五六七八九\\d])(?![\\u3400-\\u9fff]{0,1}个)[毛角]?)?\\s*(?:钱|錢)?(?:(?:买了|買了|买|買|的)(.*)|$)`));
      // "小王付了晚饭一百二": the thing before the amount, when it is one of those. "小王付了阿明一百" pays somebody back
      if (!m) { m = t.match(new RegExp(`^(.+?)(?:付了|花了|垫了|墊了|出了)([^\\d零〇一二两兩三四五六七八九十百千万萬点點块塊元钱錢，,的我你他她和跟给給]+?)\\s*${N}\\s*${C}(?:([一二三四五六七八九\\d])[毛角]?)?(?:钱|錢)?$`)); if (BUYS.exec(m?.[2])?.index !== 0) return null; m = [m[0], m[1], m[3], m[4], m[5], m[2]]; }
      if (!m) return null;
      [, p, n, c] = m; f = m[5]; n = chinese(n) + (m[4] ? (ZN[m[4]] ?? Number(m[4])) / 10 : 0);
    }
    p = p.replace(/[今昨前]天|[今昨]晚|[早晚]上|[上中下]午|(?:这|這|上)?(?:周|週|星期)[一二三四五六日天末]|刚才|剛才|刚刚|剛剛|一共|总共|總共/g, '').trim();
    if (!f && !data.people.includes(p)) {
      const b = BUYS.exec(p);
      if (b) [p, f] = (b.index ? [p.slice(0, b.index), p.slice(b.index)] : [p.slice(b[0].length), b[0]]).map((x) => x.replace(/^[，,\s]+|[，,\s]+$/g, ''));
      // "晚饭小李" only with somebody who is there: 酒店房间 has no payer. Somebody at the table and more is a thing, or somebody new. Not guessed
      if (p !== '我' && !data.people.includes(p) && (b?.index === 0 || (/^[\u3400-\u9fff]/.test(p) && data.people.some((x) => p.startsWith(x))))) return null;
    }
  } else {
    m = t.match(/^(.+?) (?:just )?(?:paid|pays|spent) ([$£€])? ?(.+?)(?: (dollars?|bucks?|pounds?|quid|euros?))?(?: (?:for|on) (.+))?$/i);
    if (m) { p = m[1]; c = m[2] ?? m[4]; n = english(m[3]); f = m[5]; } else {
      m = t.match(/^(.+?) (?:just )?bought (.+?) for ([$£€])? ?(.+?)(?: (dollars?|bucks?|pounds?|quid|euros?))?$/i);
      if (!m) return null;
      p = m[1]; f = m[2]; c = m[3] ?? m[5]; n = english(m[4]);
    }
  }
  const payer = person(p), a = Math.round(n * 100);
  f = String(f ?? '').trim();
  // "no wait, 16": which of the two amounts is meant is not guessed
  if (/\b(?:no,? wait|i mean)\b|, ?(?:no|sorry|actually|make (?:that|it))\b|\b(?:sorry|actually|make (?:that|it)),? (?:it was )?[$£€]?\d|不对|不對|说错|說錯|应该是|應該是/i.test(f)) return null;
  const by = payer ? whose(f, payer) : null;
  if (!by || by.nobody || by.more) return by;
  f = thing(by.f);
  // "for me" and "for Ben" are not for everyone, so they are not taken for a shared cost
  // two costs in one sentence: taking one would lose the other
  if (!payer || !whole(a) || /\b(?:paid|pays|spent)\b|付了|花了/i.test(f) || /^(me|him|her|them|us|you|我|他|她)$/i.test(f) || data.people.some((x) => x.toLowerCase() === f.toLowerCase())) return null;
  return { p: payer, a, f, cur: curOf(c), ...(by.w ? { w: by.w } : {}) };
}
/** Puts what was said on the table. Sets view and note; true when something changed. */
function act(said) {
  const before = sound(data), fresh = [];
  const seat = (n) => { if (n !== ME && !data.people.includes(n)) { data.people.push(n); fresh.push(n); } };
  const no = (lines) => { data = before; view = 'message'; note = { lines }; return false; };
  if (said.nobody) return no(w.nobody);
  if (said.more) return no(w.alone);
  if (said.drop) {
    if (!data.people.includes(said.drop)) return no(w.nobody);
    if (data.costs.some((c) => c.p === said.drop)) return no(w.tied(said.drop));
    data.people = data.people.filter((n) => n !== said.drop);
    for (const c of data.costs) c.w = c.w.filter((n) => n !== said.drop);
    data.costs = data.costs.filter((c) => c.w.length);      // nobody is left to share it: kept, it would be read as a cost for everyone
    data.paid = data.paid.filter((x) => x.from !== said.drop && x.to !== said.drop);
    last = { what: w.gone(said.drop), before }; view = 'main'; at = 0;
    return true;
  }
  if (!said.add && said.p === ME && !data.people.length) return no(w.alone);
  // one kind of money for the table: a second one would only rename the first amounts
  if (said.cur && data.cur && said.cur !== data.cur && (data.costs.length || data.paid.length)) return no(w.mixed(data.cur));
  for (const n of said.add ?? [said.p]) seat(n);
  if (data.people.length > 7 || (!said.add && data.costs.length >= 100)) return no(w.full);
  if (said.add) {
    if (!fresh.length) { view = 'main'; at = 0; return false; }
    last = { what: w.added(fresh.join(zh ? '、' : ', ')), before };
  } else {
    data.costs.push({ p: said.p, a: said.a, f: said.f, w: said.w ?? members(data) });
    if (said.cur) data.cur = said.cur;
    last = { what: `${name(said.p, 8)} ${money(said.a)}${said.f ? ` ${cut(said.f, 10)}` : ''}`, before };
  }
  view = 'said'; note = { ...said, fresh };
  return true;
}

// ---- the picture
const wide = (s) => [...s].reduce((n, c) => n + (c > '\u2e7f' ? 2 : 1), 0);
const cut = (s, most) => { if (wide(s) <= most) return s; let out = ''; for (const c of s) if (wide(out + c) < most) out += c; else break; return `${out.trim()}.`; };
const name = (n, most = 8) => (n === ME ? w.me : cut(n, most));
const money = (a) => { const s = a % 100 ? (a / 100).toFixed(2) : String(a / 100); return data.cur === '元' ? (zh ? `${s}元` : `¥${s}`) : data.cur + s; };
const T = (text, x, y, size, more = {}) => ({ text, at: [x, y], size, align: 'center', ...more });
const P = 476;                                              // the middle of the words at the right
const R = 31;
/** Round the table, the first at the left, so that two people face each other. */
const seats = (all) => new Map(all.map((n, i) => { const a = Math.PI + (2 * Math.PI * i) / Math.max(2, all.length); return [n, [196 + 147 * Math.cos(a), 125 + 90 * Math.sin(a)]]; }));
const TABLE = Array.from({ length: 16 }, (_, i) => [196 + 98 * Math.cos((i * Math.PI) / 8), 125 + 56 * Math.sin((i * Math.PI) / 8)]).flat();
/** An arrow from one seat to another, a little to one side when the other way is drawn too. */
function arrow(S, x, width, light, side = 0) {
  const [ax, ay] = S.get(x.from), [bx, by] = S.get(x.to), d = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / d, uy = (by - ay) / d;
  const ox = -uy * side, oy = ux * side, head = Math.min(9 + width * 1.2, (d - 2 * R) * 0.6), half = 5 + width * 0.8;
  const from = [ax + ux * (R + 5) + ox, ay + uy * (R + 5) + oy], tip = [bx - ux * (R + 4) + ox, by - uy * (R + 4) + oy], base = [tip[0] - ux * head, tip[1] - uy * head];
  return {
    shapes: [{ path: [...from, base[0] + ux, base[1] + uy], line: light, width }, { area: [...tip, base[0] - uy * half, base[1] + ux * half, base[0] + uy * half, base[1] - ux * half], fill: light }],
    from, to: tip, u: [ux, uy],
  };
}
const PILL = 12;                                            // half the height of an amount
/** How far a point is from the stretch between two others. */
function off([x, y], [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}
/** Each amount sits on its own arrow, clear of the faces, the other amounts and the other arrows, so that
 * it can be read with no other. The places do not change with what is picked. One with no clean place is
 * left out: the words at the right say it when it is picked. */
function labels(S, drawn, more) {
  const faces = [...S.values()], taken = [], out = [];
  for (const one of [...drawn].sort((a, b) => a.i - b.i)) {
    const { line, text, light, width } = one, half = wide(text) * 5.3 + 5, [ux, uy] = line.u;
    const others = [...drawn.filter((o) => o !== one), ...more];
    const long = Math.hypot(line.to[0] - line.from[0], line.to[1] - line.from[1]), covers = Math.min((2 * half) / (Math.abs(ux) || 1e-9), (2 * PILL) / (Math.abs(uy) || 1e-9));
    let best = null;
    for (let k = 0; k <= 40; k += 1) {
      const t = 0.5 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.02;
      const x = line.from[0] + (line.to[0] - line.from[0]) * t, y = line.from[1] + (line.to[1] - line.from[1]) * t, box = [x - half, y - PILL, x + half, y + PILL];
      if (faces.some(([fx, fy]) => Math.hypot(Math.max(box[0] - fx, 0, fx - box[2]), Math.max(box[1] - fy, 0, fy - box[3])) < R + 1)) continue;
      if (taken.some((b) => b[0] < box[2] + 3 && box[0] < b[2] + 3 && b[1] < box[3] + 2 && box[1] < b[3] + 2)) continue;
      if (others.some((o) => off([x, y], o.line.from, o.line.to) < o.width / 2 + PILL + 2) || box[0] < 2 || box[2] > 390 || box[1] < 0 || box[3] > 250) continue;
      // the point of the arrow and a bit of its tail stay to be seen
      const bare = Math.min(long * (1 - t) - covers / 2 - 12, long * t - covers / 2);
      const crossed = others.filter((o) => Array.from({ length: 24 }, (_, n) => [o.line.from[0] + ((o.line.to[0] - o.line.from[0]) * n) / 23, o.line.from[1] + ((o.line.to[1] - o.line.from[1]) * n) / 23]).some(([px, py]) => px > box[0] && px < box[2] && py > box[1] && py < box[3])).length;
      const bad = crossed * 20 + Math.max(0, 6 - bare) + Math.abs(t - 0.5) * 10;
      if (bare > -8 && (!best || bad < best.bad)) best = { x, y, box, bad };
    }
    if (!best) continue;
    taken.push(best.box);
    out.push({ box: [best.box[0], best.box[1], half * 2, PILL * 2], fill: 0, line: light, width: 2, round: PILL }, T(text, best.x, best.y + 1, 20, { bold: true, light }));
  }
  return out;
}
/** The table, the people and the arrows. show: 0 the whole web, 1 half set off, 2 the payments. */
function picture(d, { show = 2, chosen = -1, fresh = [], ticked = null, sharers = [] } = {}) {
  const all = members(d), S = seats(all), iou = web(d), out = [{ area: TABLE, smooth: true, fill: 1, line: 3, width: 2 }];
  const list = fewest(d), most = Math.max(1, ...list.map((x) => x.a));
  let lit = [];
  if (show < 2) {
    for (const x of show ? pairs(iou) : iou) out.push(...arrow(S, x, show ? 4 : 2, show ? 10 : 8, 7).shapes);
  } else {
    if (all.length < 5) for (const x of iou) out.push(arrow(S, x, 1, 3, 7).shapes[0]);      // what it was, faintly; with more it is only noise
    const drawn = list.map((x, i) => { const width = Math.round(4 + 12 * (x.a / most)), light = i === chosen ? 15 : chosen < 0 ? 8 : 5; return { line: arrow(S, x, width, light), x, width, light: i === chosen ? 15 : 8, text: money(x.a), i }; });
    drawn.sort((a, b) => (a.i === chosen) - (b.i === chosen));
    for (const x of drawn) out.push(...x.line.shapes);
    if (chosen >= 0 && list[chosen]) lit = [list[chosen].from, list[chosen].to];
    if (ticked) { if (list.length) out.push(...arrow(S, ticked, 3, 4).shapes); lit = [ticked.from, ticked.to]; }
    out.push(...labels(S, drawn, ticked && list.length ? [{ line: arrow(S, ticked, 3, 4), width: 3 }] : []));
  }
  for (const n of all) {
    const [x, y] = S.get(n), isNew = fresh.includes(n), on = isNew || lit.includes(n) || sharers.includes(n);
    if (isNew) out.push({ circle: [x, y, R + 2], fill: 0, line: 15, width: 5 }); else out.push({ circle: [x, y, R], fill: 0, line: on ? 15 : 5, width: 3 });
    out.push(T(name(n, 6), x, y + 1, 20, { bold: on, light: on ? 15 : 9 }));
  }
  if (!list.length && show === 2 && d.costs.length + d.paid.length > 0) out.push({ icon: 'check', at: [196, 125], size: 88, light: 15 });
  return out;
}
/** Five rows at the right: a small head, a line, the hero, a line, a small foot. */
function panel({ head, top, big, icon, low, foot, headLight = 7, footLight = 7 }) {
  const out = [];
  if (head) out.push(T(head, P, 22, 20, { light: headLight, room: 164 }));
  if (top) out.push(T(top, P, 68, 24, { room: 164 }));
  if (big) out.push(T(big, P, 126, wide(big) > 5 ? 36 : 60, { bold: true, room: 168 }));
  if (icon) out.push({ icon, at: [P, 126], size: 64 });
  if (low) out.push(T(low, P, 184, 24, { room: 164, lines: 2 }));
  if (foot) out.push(T(foot, P, 236, 20, { light: footLight, room: 168 }));
  return out;
}
/** Everyone just added, each name to be read: one on a line, or two when there are many. */
function newcomers(fresh) {
  const two = fresh.length > 4, rows = two ? fresh.reduce((all, n, i) => (i % 2 ? [...all.slice(0, -1), `${all.at(-1)}${zh ? '、' : ', '}${name(n)}`] : [...all, name(n)]), []) : fresh.map((n) => name(n));
  const size = two ? 20 : rows.length > 2 ? 24 : 36, step = size + 10;
  return [T(w.fresh, P, 22, 20, { light: 15, room: 164 }), ...rows.map((row, i) => T(row, P, 112 + (i - (rows.length - 1) / 2) * step, size, { bold: true, room: 172 })), T(w.shares, P, 210, 24, { room: 168, lines: 2 })];
}
/** Beside the table it speaks of, so that what to say does not look like part of the example. */
const EXAMPLED = () => T(w.example, 52, 22, 20);
const count = (n) => `${n}${zh ? '' : ' '}${w.payment(n)}`;
const pays = (x) => (x.from === ME ? w.youPay : w.pays(name(x.from)));
const gets = (x) => (x.to === ME ? w.toYou : w.to(name(x.to)));
/** Who shares it, when not everyone does: else nobody could see that it was understood. */
const only = (list) => { const t = w.only(list.map((n) => (n === ME ? w.you : name(n, 6)))); return wide(t) > 17 ? w.some(list.length, members(data).length) : t; };
/** The stops a swipe goes through: a new cost first, so that a tap on opening never pays; then each payment, then the way back. */
const stops = () => [{ add: true }, ...fewest(data).map((x) => ({ x })), ...(last ? [{ undo: true }] : [])];
function draw(g) {
  let shapes, bottom, words;
  const demo = empty() && view === 'main', d = demo ? (zh ? EXAMPLE_ZH : EXAMPLE) : data;
  if (view === 'message') {
    shapes = [{ icon: 'speech', at: [288, 48], size: 56 }, T(note.lines[0], 288, 118, 24, { room: 520, lines: 2 }), T(note.lines[1], 288, 176, 24, { room: 520, lines: 2 }), ...(note.heard ? [T(`"${cut(note.heard, 40)}"`, 288, 228, 20, { light: 4, room: 540 })] : [])];
    bottom = w.keysNo; words = note.lines.join('\n');
  } else if (stage < 2) {
    const n = (stage ? pairs(web(d)) : web(d)).length;
    shapes = [...picture(d, { show: stage, fresh: note?.fresh }), ...panel({ big: String(n), low: w.iou(n) }), ...(demo ? [EXAMPLED()] : [])];
    bottom = demo ? w.first : view === 'main' ? w.keysOpen : w.keysWait; words = `${demo ? `${w.example}: ` : ''}${n} ${w.iou(n)}`;
  } else if (view === 'said') {
    const n = fewest(data).length, fresh = note.fresh, names = fresh.map((x) => name(x)).join(zh ? '、' : ', ');
    // somebody new, and costs from before: those are not theirs, and nothing else on the screen says so
    const late = !note.add && fresh.length && data.costs.length > 1 ? w.late : '';
    const head = fresh.length ? `${w.fresh}${w.colon}${names}` : '';
    shapes = [...picture(data, { fresh, sharers: note.w }), ...(note.add ? newcomers(fresh) : panel({ head, headLight: 15, top: note.p === ME ? w.youPaid : w.paidBy(name(note.p)), big: money(note.a), low: cut(note.f, 24), foot: note.w ? only(note.w) : late || (n ? count(n) : w.square), footLight: note.w || late ? 15 : 7 }))];
    bottom = w.keysSaid; words = note.add ? `${w.fresh}: ${names}` : [`${note.p === ME ? w.youPaid : w.paidBy(name(note.p))} ${money(note.a)} ${note.f}`, note.w && only(note.w), head && late ? `${head}${zh ? '，' : ', '}${late}` : head].filter(Boolean).join('\n');
  } else if (view === 'paid') {
    const n = fewest(data).length;
    shapes = [...picture(data, { ticked: note.x }), ...panel({ head: w.paid, headLight: 15, top: pays(note.x), icon: 'check', low: `${money(note.x.a)} ${gets(note.x)}`, foot: n ? count(n) : w.square })];
    bottom = w.keysPaid; words = `${w.paid}: ${pays(note.x)} ${money(note.x.a)} ${gets(note.x)}\n${n ? count(n) : w.square}`;
  } else if (demo) {
    const x = fewest(d)[0];
    shapes = [...picture(d, { chosen: 0 }), EXAMPLED(), T(w.sayWho, P, 92, 28, { bold: true, room: 172, lines: 2 }), T(w.like, P, 184, 20, { room: 172, lines: 2 })];
    bottom = w.first; words = `${w.sayWho}\n${w.like}\n${w.example}: ${pays(x)} ${money(x.a)} ${gets(x)}`;
  } else {
    const list = stops(), here = list[at = Math.min(at, list.length - 1)], n = list.filter((s) => s.x).length;
    if (here.x) {
      const was = web(data).length;
      shapes = [...picture(data, { chosen: at - 1 }), ...panel({ head: n > 1 ? `${at}/${n}` : '', top: pays(here.x), big: money(here.x.a), low: gets(here.x), foot: was > n ? w.was(was, n) : count(n) })];
      bottom = w.keysArrow; words = `${pays(here.x)} ${money(here.x.a)} ${gets(here.x)}\n${n} ${w.payment(n)}`;
    } else if (here.add) {
      shapes = [...picture(data), ...panel({ head: n ? count(n) : w.square, headLight: 15, icon: 'plus', low: w.add, foot: last ? cut(last.what, 16) : '' })];
      bottom = n ? w.keysOpen : w.keysAdd; words = `${n ? count(n) : w.square}\n${w.add}`;
    } else {
      shapes = [...picture(data), ...panel({ top: w.back, icon: 'cross', low: last.what })];
      bottom = w.keysBack; words = `${w.back}: ${last.what}`;
    }
  }
  g.draw({ shapes, bottom, words });
}
/** The web first, then less of it, then the payments: a picture each second. */
function collapse(g, d) {
  clearTimeout(timer);
  stage = web(d).length > fewest(d).length ? 0 : 2;
  const next = () => { stage += 1; draw(g); if (stage < 2) timer = setTimeout(next, 1100); };
  if (stage < 2) timer = setTimeout(next, 1300);
}
const settle = () => { clearTimeout(timer); stage = 2; };
function takeBack(g) {
  if (!last) return;
  data = last.before; last = null; at = view === 'paid' ? note.at : 0; view = 'main'; note = null; keep(g);
}
async function speak(g) {
  busy = true;
  let text = '';
  try { text = String(await g.listen(w.hint) ?? '').trim(); } catch (error) { view = 'message'; note = { lines: [error.message, ''] }; busy = false; return draw(g); }
  busy = false;
  const said = text && understand(text);
  if (!text) { view = 'message'; note = { lines: w.deaf }; } else if (!said) { view = 'message'; note = { lines: [w.lost, w.like], heard: text }; } else if (act(said)) { keep(g); if (!said.add && !said.drop) collapse(g, data); }
  return draw(g);
}
function step(g, by) {
  if (busy) return;
  settle();
  if (view === 'message') view = 'main';
  else if (view === 'said' && by > 0) takeBack(g);
  else if (view === 'paid' && by > 0) takeBack(g);
  else if (view !== 'main') { at = view === 'paid' && fewest(data).length ? 1 : 0; view = 'main'; } else if (!empty()) at = (at + by + stops().length) % stops().length;
  draw(g);
}

app({
  start(g) {
    load(g);
    view = 'main'; at = 0; note = null; busy = false;
    collapse(g, empty() ? (zh ? EXAMPLE_ZH : EXAMPLE) : data);
    draw(g);
  },
  tap(g) {
    if (busy) return undefined;
    const moving = stage < 2;
    settle();
    if (view === 'message' || (view === 'main' && empty())) return speak(g);
    if (moving && view !== 'main') return draw(g);          // a tap during the collapse after a cost only ends it
    // whoever is paying goes on to the next payment
    if (view !== 'main') { at = view === 'paid' && fewest(data).length ? 1 : 0; view = 'main'; return draw(g); }
    const here = stops()[at] ?? { add: true };
    if (here.add) return speak(g);
    if (here.undo) { takeBack(g); return draw(g); }
    last = { what: `${pays(here.x)} ${money(here.x.a)}`, before: sound(data) };
    data.paid.push(here.x);
    // nothing left to pay: the round is over, the people stay
    if (!fewest(data).length) { data.costs = []; data.paid = []; }
    view = 'paid'; note = { x: here.x, at }; keep(g);
    return draw(g);
  },
  up(g) { step(g, -1); },
  down(g) { step(g, 1); },
  /** A sentence said with no app open. */
  said(g, words, found) {
    load(g); view = 'main'; at = 0; note = null; stage = 2;
    if (found.ask) {
      // with nothing on the table there is nothing owed
      if (empty()) g.draw({ shapes: [{ icon: 'check', at: [288, 100], size: 88, light: 15 }, T(w.square, 288, 196, 36, { bold: true, room: 520 })], bottom: null, words: w.square });
      else { at = fewest(data).length ? 1 : 0; draw(g); }
      return fewest(data).map((x) => `${pays(x)} ${money(x.a)} ${gets(x)}`).join(zh ? '，' : '. ').slice(0, 190) || w.square;
    }
    const said = understand(words);
    // "I paid 40 for dinner" is only for the table when there is someone to share it with, and "I spent 8 on lunch" is one's own money
    if (!said || said.drop || (said.p === ME && (!data.people.length || /\bspent\b|花了/i.test(words))) || !act(said)) return false;
    keep(g); draw(g);
    const fresh = note.fresh.map((x) => name(x)).join(zh ? '、' : ', ');
    return `${said.add ? '' : `${said.p === ME ? w.youPaid : w.paidBy(name(said.p))} ${money(said.a)}${said.f ? (zh ? `（${said.f}）` : ` for ${said.f}`) : ''}${said.w ? `${zh ? '，' : ', '}${only(said.w)}` : ''}. `}${fresh ? `${w.fresh}: ${fresh}${said.add || data.costs.length < 2 ? '' : `${zh ? '，' : ', '}${w.late}`}` : ''}`.trim().slice(0, 190);
  },
});
