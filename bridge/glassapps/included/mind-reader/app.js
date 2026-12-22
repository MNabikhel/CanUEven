// Mind Reader: four party tricks. Someone says a birthday, ten things, a number; the glasses hear
// it and show the wearer what to say. All of it is arithmetic, none of it is a model.
const WORDS = {
  en: {
    title: 'Mind Reader', keysMenu: 'Tap: choose   Swipe: move', keysHow: 'Tap: ready, they speak now   Up: back', keysDone: 'Tap: again   Down: all tricks', keysBad: 'Tap: ask again   Down: all tricks', heard: 'I heard: "{t}"',
    names: ['Any Birthday', 'Perfect Memory', 'The Impossible Root', 'The Magic Square'],
    how: [
      ['Ask: "Tell me your birthday, with the year."', 'You say which day of the week it was.', '', 'Tap just before they answer. Tell them', 'afterwards that your glasses listened.'],
      ['Ask someone to call out ten things,', 'slowly, one after the other.', 'You say them back in any order.', '', 'Tap just before they start (30 seconds).'],
      ['"Think of a number from 10 to 99. On your', 'phone, multiply it by itself, then by the', 'number once more. Read me the result."', '', 'Tap just before they read it out.'],
      ['You need pen and paper.', '"Name any number from 35 to 99."', 'You write 16 numbers that make it', 'in every direction.', 'Tap just before they say it.'],
    ],
    hints: ['The birthday, with the year', 'Ten things, one by one', 'The long number', 'A number from 35 to 99'],
    days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], months: 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '),
    born: '*** {d} ***', old: '{n} days old today', turns: 'Turns {a} in {n} days', birthday: 'It is their birthday today!', pause: 'Look at them. Take your time.', noDate: 'No full date with a year in that.',
    memory: 'Forwards, backwards, or "say a number"', few: 'I need at least two things.', root: '*** {n} ***', rootTell: 'Close your eyes for three seconds first.', noRoot: 'That is not such a number. Let them read it digit by digit.',
    square: 'Write row by row. Each line makes {n}:', squareTell: 'So do the columns, corners and diagonals.', noSquare: 'I need a number from 35 to 99.',
  },
  zh: {
    title: '读心术', keysMenu: '点一下：选择   滑动：移动', keysHow: '点一下：准备好，请对方说   上滑：返回', keysDone: '点一下：再来   下滑：所有戏法', keysBad: '点一下：再问一次   下滑：所有戏法', heard: '我听到：“{t}”',
    names: ['任意生日', '过目不忘', '不可能的立方根', '神奇方阵'],
    how: [
      ['问：“你的生日是哪天？请带上年份。”', '你说出那天是星期几。', '', '对方开口前点一下。', '事后请告诉对方眼镜在听。'],
      ['请人慢慢说出十样东西，一样一样说。', '你可以按任何顺序背出来。', '', '对方开始前点一下（30秒）。'],
      ['“心里想一个10到99的数。用手机把它', '乘以自己，再乘一次。把结果念给我。”', '', '对方念之前点一下。'],
      ['需要纸和笔。', '“说一个35到99的数。”', '你写出16个数，横竖斜加起来都是它。', '', '对方说之前点一下。'],
    ],
    hints: ['生日，带年份', '十样东西，一样一样说', '那个长长的数', '35到99的一个数'],
    days: ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'], months: [],
    born: '*** {d} ***', old: '到今天 {n} 天', turns: '再过 {n} 天满 {a} 岁', birthday: '今天就是生日！', pause: '看着对方，慢慢来。', noDate: '没有听到带年份的完整日期。',
    memory: '正着背、倒着背，或让对方“说个号码”', few: '至少需要两样东西。', root: '*** {n} ***', rootTell: '先闭上眼睛三秒钟。', noRoot: '不是这样的数。请对方一位一位地念。',
    square: '一行一行写，每行加起来是 {n}：', squareTell: '竖行、四角和对角线也是。', noSquare: '需要35到99的一个数。',
  },
};
let w, zh, at = 0, view = 'menu', result = null, busy = false;
const say = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);

// ---- numbers and dates as people say them
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const TH = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15, sixteenth: 16, seventeenth: 17, eighteenth: 18, nineteenth: 19, twentieth: 20, thirtieth: 30 };
const one = (s) => TH[s] ?? Math.max(0, ONES.indexOf(s));
const plainNumbers = (text) => text.toLowerCase()
  .replace(new RegExp(`\\b(${Object.keys(TENS).join('|')})(?:[ -](${[...ONES.slice(1, 10), ...Object.keys(TH).slice(0, 9)].join('|')}))?\\b`, 'g'), (_, t, o) => TENS[t] + (o ? one(o) : 0))
  .replace(new RegExp(`\\b(${[...ONES, ...Object.keys(TH)].join('|')})\\b`, 'g'), (o) => one(o));
const MONTH = '(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\\.?';
/** A year at the beginning of the text: "1988", "19 88", "19 oh 5", "2 thousand and 4", "'88". */
function yearIn(t) {
  let m = /^[\s,.']*(\d{4})\b/.exec(t); if (m) return Number(m[1]);
  m = /^[\s,.]*(1[89]|20) (\d\d)\b/.exec(t); if (m) return Number(m[1] + m[2]);
  m = /^[\s,.]*(1[89]|20) (?:oh|o|0|hundred(?: and)?) ?(\d)\b/.exec(t); if (m) return Number(m[1]) * 100 + Number(m[2]);
  m = /^[\s,.]*2 thousand(?:(?: and)? (\d{1,2}))?\b/.exec(t); if (m) return 2000 + Number(m[1] ?? 0);
  m = /^[\s,.']*(\d\d)\b/.exec(t); return m ? Number(m[1]) : 0;
}
/** Chinese numbers: "四十五", "四十七万四千五百五十二", and digits read out one by one. */
function zhNumber(s) {
  s = s.replace(/[〇]/g, '零').replace(/[两兩]/g, '二').replace(/萬/g, '万');
  const digit = (c) => '零一二三四五六七八九'.indexOf(c);
  if (!/[十百千万]/.test(s)) return [...s].map(digit).join('');
  let all = 0, part = 0, n = 0;
  for (const c of s) { if (c === '万') { all += (part + n) * 10000; part = 0; n = 0; } else if ('十百千'.includes(c)) { part += (n || 1) * { 十: 10, 百: 100, 千: 1000 }[c]; n = 0; } else n = digit(c); }
  return `${all + part + n}`;
}
const cnNumbers = (text) => text.replace(/[〇零一二两兩三四五六七八九十百千万萬]+/g, zhNumber);
/** The date in "the 14th of June 1988": a Date, or null when a part is missing, not certain, or there is no such day. */
function dateIn(text, now) {
  let y, m, d;
  if (/[年月]/.test(text)) { const t = cnNumbers(text); y = Number(/(\d{4}|\d{2})\s*年/.exec(t)?.[1]); [, m, d] = (/(\d{1,2})\s*月\s*(\d{1,2})/.exec(t) ?? []).map(Number); } else {
    const t = plainNumbers(text).replace(/(\d)(?:st|nd|rd|th)\b/g, '$1');
    const after = new RegExp(`\\b${MONTH}(?: the)? (\\d{1,2})\\b`).exec(t), first = new RegExp(`\\b(\\d{1,2})(?: of)? ${MONTH}(?![a-z])`).exec(t);
    const rest = (x) => t.slice(x.index + x[0].length), names = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
    const digits = /\b(\d{1,4})[-/.](\d{1,2})[-/.](\d{1,4})\b/.exec(t);
    if (after && yearIn(rest(after)) && !(first && yearIn(rest(first)) > 99 && first.index < after.index && !/^[\s,.]*(?:\d{4}|(?:1[89]|20) \S+)/.test(rest(after)))) { m = names.indexOf(after[1].slice(0, 3)) + 1; d = Number(after[2]); y = yearIn(rest(after)); } else if (first) { m = names.indexOf(first[2].slice(0, 3)) + 1; d = Number(first[1]); y = yearIn(rest(first)); } else if (digits) {
      const [a, b, c] = digits.slice(1).map(Number);
      if (digits[1].length === 4) [y, m, d] = [a, b, c]; else if (a > 12 || a === b) [d, m, y] = [a, b, c]; else if (b > 12) [m, d, y] = [a, b, c];   // 6/7/1988 could be June or July: not certain
    }
  }
  if (!y || !m || !d) return null;
  if (y < 100) y += y > now.getFullYear() % 100 ? 1900 : 2000;
  const date = new Date(y, m - 1, d);
  return date.getMonth() === m - 1 && date.getDate() === d && y >= 1850 && date <= now ? date : null;
}
/** What was called out, one by one: at the commas or their numbers, or word by word when there are none. */
function thingsIn(text) {
  const tidy = (s) => s.replace(/^\s*(?:and|then|a|an|the|um|uh|还有|還有|然后|然後|和)(?=[\s\u4e00-\u9fff]|$)[\s:.]*/i, '').replace(/["“”.!?。！？]/g, '').trim();
  const isNumber = (s) => /^\d+$/.test(s) || ONES.includes(s.toLowerCase());
  text = text.replace(new RegExp(`\\bnumber (?:\\d+|${ONES.join('|')})\\b[\\s,.:]*`, 'gi'), ', ');
  if (/(?:^|\s)1[.):]? .*\s2[.):]? /.test(text)) text = text.replace(/(^|\s)\d{1,2}[.):]? /g, ', ');
  let parts = text.split(/[,，、;；.。!！?？\n]+|\s+and\s+/).map(tidy).map(tidy).filter(Boolean);
  if (parts.length < 3 && parts.some((p) => /\s/.test(p))) parts = parts.join(' ').split(/\s+/).map(tidy).filter(Boolean);
  if (parts.filter(isNumber).length >= 2) parts = parts.filter((p) => !isNumber(p));
  const short = (s) => { let out = '', n = 0; for (const c of s) { n += c > '\u2e7f' ? 2 : 1; if (n > 16) return `${out.trim()}...`; out += c; } return out; };
  return parts.slice(0, 14).map(short);
}
/** The number in "474,552", or read out one digit at a time. After "no" or "sorry" only what follows counts. */
function numberIn(text) {
  const t = cnNumbers(plainNumbers(text.replace(/\b(?:oh|o)\b/gi, 'zero'))).split(/\b(?:no|sorry|wait|i mean)\b|不对|不對|不是/);
  return Number(t.filter((x) => /\d/.test(x)).at(-1)?.replace(/\D/g, '').slice(0, 9) ?? 0) || 0;
}

const TRICKS = [
  (text, now) => {
    const born = dateIn(text, now);
    if (!born) return { bad: w.noDate };
    const day = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
    let next = new Date(now.getFullYear(), born.getMonth(), born.getDate());
    if (day(next) < day(now)) next = new Date(now.getFullYear() + 1, born.getMonth(), born.getDate());
    const left = day(next) - day(now), age = next.getFullYear() - born.getFullYear();
    return { top: zh ? `${born.getFullYear()}年${born.getMonth() + 1}月${born.getDate()}日` : `${born.getDate()} ${w.months[born.getMonth()]} ${born.getFullYear()}`,
      body: [say(w.born, { d: w.days[born.getDay()] }), w.pause, '', say(w.old, { n: String(day(now) - day(born)).replace(/\B(?=(\d{3})+$)/g, ',') }), left ? say(w.turns, { a: age, n: left }) : w.birthday] };
  },
  (text) => {
    const things = thingsIn(text);
    if (things.length < 2) return { bad: w.few };
    const lines = things.map((t, i) => `${i + 1} ${t}`), pairs = [];
    if (lines.length <= 6) pairs.push(...lines); else for (let i = 0; i < lines.length; i += 2) pairs.push(lines.slice(i, i + 2).join('    '));
    return { top: w.memory, body: pairs };
  },
  (text) => {
    const n = numberIn(text), root = Math.round(Math.cbrt(n));
    return root >= 10 && root <= 99 && root ** 3 === n ? { top: `${n}`.replace(/\B(?=(\d{3})+$)/g, ','), body: ['', say(w.root, { n: root }), '', w.rootTell] } : { bad: w.noRoot };
  },
  (text) => {
    const n = numberIn(text);
    if (n < 35 || n > 99) return { bad: w.noSquare };
    return { top: say(w.square, { n }), body: [[8, 11, n - 20, 1], [n - 21, 2, 7, 12], [3, n - 18, 9, 6], [10, 5, 4, n - 19]].map((r) => r.join('  -  ')).concat('', w.squareTell) };
  },
];
function draw(g) {
  if (view === 'menu') return g.show({ top: w.title, body: w.names.map((n, i) => `${i === at ? '> ' : '   '}${n}`), bottom: w.keysMenu });
  if (view === 'how') return g.show({ top: w.names[at], body: w.how[at], bottom: w.keysHow });
  if (result.bad) return g.show({ top: w.names[at], body: [result.bad, '', say(w.heard, { t: result.text.slice(0, 80) })], bottom: w.keysBad });
  g.show({ top: result.top, body: result.body, bottom: w.keysDone });
}

app({
  start(g) { zh = g.lang !== 'en'; w = g.lang === 'en' ? WORDS.en : WORDS.zh; at = g.load('trick', 0); draw(g); },
  async tap(g) {
    if (busy) return;
    if (view === 'menu') { view = 'how'; g.save('trick', at); return draw(g); }
    busy = true;
    let text = '';
    try { text = String(await g.listen(w.hints[at]) ?? '').trim(); } finally { busy = false; }
    if (text) { result = { ...TRICKS[at](text, g.now()), text }; view = 'done'; }
    draw(g);
  },
  up(g) { if (busy) return; if (view === 'menu') at = Math.max(0, at - 1); else if (view === 'how') view = 'menu'; draw(g); },
  down(g) { if (busy) return; if (view === 'menu') at = Math.min(TRICKS.length - 1, at + 1); else if (view === 'done') { view = 'menu'; result = null; } draw(g); },
});
