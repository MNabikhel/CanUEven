// Finding in the memory: by words, names and time, in English and Chinese, with the word matching
// of the notes (features/kept.mjs). One search for both: a note is a line like any other. All of it is
// code: no model reads the memory to find something in it.
import { split, stem, telling, nearly, zhTelling, plainZh } from '../features/kept.mjs';
import { isChinese } from '../lib.mjs';

// ---- when ------------------------------------------------------------------------------
const DAY = 86400000;
const start = (now, back = 0) => { const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - back); return d.getTime(); };
const span = (now, back, fromHour = 0, toHour = 24) => { const d = start(now, back); return { from: d + fromHour * 3600000, to: d + toHour * 3600000 }; };
const PART = { morning: [3, 12], afternoon: [12, 18], evening: [17, 24], night: [18, 29], 早上: [3, 12], 早晨: [3, 12], 上午: [3, 12], 中午: [11, 14], 下午: [12, 18], 晚上: [17, 24], 晚: [17, 24] };
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const weekStart = (now) => start(now, (new Date(now).getDay() + 6) % 7);          // Monday
const monthStart = (now, back = 0) => { const d = new Date(start(now)); d.setDate(1); d.setMonth(d.getMonth() - back); return d.getTime(); };

const EN_WHEN = [
  [/\b(?:this|the) (morning|afternoon|evening)\b|\btonight\b/i, (m, now) => span(now, 0, ...PART[m[1]?.toLowerCase() ?? 'night'])],
  [/\byesterday(?: (morning|afternoon|evening|night))?\b/i, (m, now) => span(now, 1, ...(m[1] ? PART[m[1].toLowerCase()] : [0, 24]))],
  [/\blast night\b/i, (m, now) => span(now, 1, 18, 29)],
  [/\b(one|two|three|four|five|six|seven|\d+) days? ago\b/i, (m, now) => span(now, Number(m[1]) || ['one', 'two', 'three', 'four', 'five', 'six', 'seven'].indexOf(m[1].toLowerCase()) + 1)],
  [/\b(?:last|at the|over the) weekend\b/i, (m, now) => ({ from: weekStart(now) - 2 * DAY, to: weekStart(now) })],
  [/\bin (january|february|march|april|may|june|july|august|september|october|november|december)\b/i, (m, now) => {
    const month = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'].indexOf(m[1].toLowerCase()), d = new Date(now);
    const year = month > d.getMonth() ? d.getFullYear() - 1 : d.getFullYear();
    return { from: new Date(year, month, 1).getTime(), to: new Date(year, month + 1, 1).getTime() };
  }],
  [/\bthe day before yesterday\b/i, (m, now) => span(now, 2)],
  [/\b(?:earlier )?today\b|\bearlier\b/i, (m, now) => span(now, 0)],
  [/\blast week\b/i, (m, now) => ({ from: weekStart(now) - 7 * DAY, to: weekStart(now) })],
  [/\bthis week\b/i, (m, now) => ({ from: weekStart(now), to: now + DAY })],
  [/\blast month\b/i, (m, now) => ({ from: monthStart(now, 1), to: monthStart(now) })],
  [/\bthis month\b/i, (m, now) => ({ from: monthStart(now), to: now + DAY })],
  [/\b(?:the other day|recently|lately|the last few days)\b/i, (m, now) => ({ from: start(now, 7), to: now + DAY })],
  [/\b(?:on |last )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)(?: (morning|afternoon|evening|night))?\b/i, (m, now) => {
    let back = (new Date(now).getDay() - WEEKDAYS.indexOf(m[1].toLowerCase()) + 7) % 7;
    if (!back && /^last/i.test(m[0])) back = 7;
    return span(now, back, ...(m[2] ? PART[m[2].toLowerCase()] : [0, 24]));
  }],
];
const ZH_WHEN = [
  [/大前天/u, (m, now) => span(now, 3)],
  [/前天/u, (m, now) => span(now, 2)],
  [/昨天?晚上?|昨晚/u, (m, now) => span(now, 1, 17, 29)],
  [/昨天(早上|早晨|上午|中午|下午)?/u, (m, now) => span(now, 1, ...(m[1] ? PART[m[1]] : [0, 24]))],
  [/(?:今天|今儿|今早)?(早上|早晨|上午|中午|下午|晚上)/u, (m, now) => span(now, 0, ...PART[m[1]])],
  [/今早/u, (m, now) => span(now, 0, 3, 12)], [/今晚/u, (m, now) => span(now, 0, 17, 24)],
  [/今天|刚才|剛才/u, (m, now) => span(now, 0)],
  [/上(?:个|個)?(?:周|週|星期|礼拜|禮拜)([一二三四五六日天])?/u, (m, now) => (m[1] ? span(weekStart(now) - 7 * DAY, -'一二三四五六日'.indexOf(m[1] === '天' ? '日' : m[1])) : { from: weekStart(now) - 7 * DAY, to: weekStart(now) })],
  [/(?:这|這|本)(?:个|個)?(?:周|週|星期|礼拜|禮拜)(?![一二三四五六日天])/u, (m, now) => ({ from: weekStart(now), to: now + DAY })],
  [/(?:周|週|星期|礼拜|禮拜)([一二三四五六日天])/u, (m, now) => span(now, (new Date(now).getDay() - ('日一二三四五六'.indexOf(m[1] === '天' ? '日' : m[1])) + 7) % 7)],
  [/上(?:个|個)?月/u, (m, now) => ({ from: monthStart(now, 1), to: monthStart(now) })],
  [/(?:这|這|本)(?:个|個)?月/u, (m, now) => ({ from: monthStart(now), to: now + DAY })],
  [/最近|前几天|前幾天/u, (m, now) => ({ from: start(now, 7), to: now + DAY })],
];
/** The time a sentence names: { from, to, rest: the sentence without it }, or { rest }. */
export function when(text, now = Date.now()) {
  for (const [pattern, range] of isChinese(text) ? ZH_WHEN : EN_WHEN) {
    const m = String(text).match(pattern);
    if (m) return { ...range(m, now), rest: `${text.slice(0, m.index)}${isChinese(text) ? '' : ' '}${text.slice(m.index + m[0].length)}`.replace(/\s+/g, ' ').replace(/ ([?？.!,])/g, '$1').trim() };
  }
  return { rest: String(text) };
}

// ---- words -----------------------------------------------------------------------------
// Words that are about one subject, for "that restaurant I mentioned" and "what size should I buy?"
const TOPICS = [
  { ask: 'restaurant cafe place bar 餐厅 饭店 馆子 咖啡店', line: 'restaurant cafe bistro pizzeria diner sushi ate dinner lunch brunch supper pizza noodle 餐厅 饭店 面馆 咖啡 火锅 吃了 吃饭 好吃' },
  { ask: 'size 尺码 尺寸 几码 多大码', line: 'size shoe shirt trouser jeans waist jacket dress hat glove 码 尺码 鞋 衬衫 裤 腰围 外套' },
  { ask: 'eat cook dinner lunch breakfast meal food recipe order drink 吃 做饭 晚饭 午饭 早饭 点菜 喝', line: 'allergic allergy vegetarian vegan gluten lactose intolerant diet hate dislike 过敏 素 不吃 忌口 不能吃 不喝 喜欢吃' },
  { ask: 'gift present 礼物 送什么', line: 'birthday likes loves wants wishes hobby collects 生日 喜欢 想要 爱好' },
];
let sets;                                  // built at first use: features/kept.mjs may still be loading
const topicSets = () => (sets ??= TOPICS.map((t) => ({ ask: new Set(split(t.ask).map(stem)), line: new Set(split(t.line).map(stem)), zhAsk: t.ask.split(' ').filter((w) => isChinese(w)), zhLine: t.line.split(' ').filter((w) => isChinese(w)) })));
let alike;
const ALIKE = () => (alike ??= [['mum', 'mom', 'mother'], ['dad', 'father'], ['wifi', 'internet', 'network'], ['phone', 'mobile', 'cell'], ['flat', 'apartment'], ['doctor', 'gp'], ['kitchen', 'cooker', 'oven'].slice(0, 1), ['bike', 'bicycle'], ['car', 'vehicle']].map((g) => g.map(stem)));
const ZH_TRAD = Object.fromEntries('記记 說说 個个 這这 廳厅 飯饭 館馆 麵面 鍋锅 過过 敏敏 喜喜 歡欢 禮礼 車车 廚厨 週周 買买 鞋鞋 碼码 寶宝 媽妈 爺爷 醫医 藥药 寵宠 貓猫 電电 話话 樓楼 號号 門门 開开 會会 議议 點点 兒儿 問问 時时 間间 裡里 裏里'.split(' ').map((p) => [...p]));
const simple = (s) => plainZh([...s].map((c) => ZH_TRAD[c] ?? c).join(''));

const prepared = new WeakMap();            // line -> { words: Set of stems, zh: string }
function prep(line) {
  let p = prepared.get(line);
  if (!p) {
    const whole = `${line.said}\n${line.answer ?? ''}`;
    prepared.set(line, p = { words: new Set(split(whole).map(stem)), zh: isChinese(whole) ? simple(whole.toLowerCase()) : '', mine: new Set(split(line.said).map(stem)) });
  }
  return p;
}
/** Readies lines for searching, so that the first question after a start is not the slow one. */
export const ready = (lines) => { for (const line of lines) prep(line); };

// words of a question about the memory itself, which say nothing about what is looked for
let frame;
const FRAME = () => (frame ??= new Set(split('mention mentioned talk talked ask asked note noted name called remember memory line thing one said say tell told about any anything some').map(stem)));
export const queryWords = (about) => (isChinese(about)
  ? zhTelling(simple(about).replace(/提到|提过|讲过|讲|问过|问|记得|那个|那家|那|哪个|叫什么|名字|事情|事|东西|话/gu, ' '))
  : telling(about).filter((w) => !FRAME().has(w)));

/** How well each wanted word is in a line: 3 itself, 2 the same thing or subject, 1 perhaps, 0 not. */
function hits(wanted, line, zh, topics) {
  const p = prep(line);
  return wanted.map((w) => {
    if (zh) {
      if (p.zh.includes(w)) return 3;
      const chars = [...w];
      if (chars.length >= 3) { const pairs = chars.slice(1).map((c, i) => chars[i] + c); if (pairs.filter((x) => p.zh.includes(x)).length * 2 >= pairs.length) return 1; }
      return topics && topicSets().some((t) => t.zhAsk.some((a) => w.includes(a)) && t.zhLine.some((l) => p.zh.includes(l))) ? 2 : 0;
    }
    if (p.words.has(w)) return 3;
    if (ALIKE().some((g) => g.includes(w) && g.some((x) => p.words.has(x)))) return 2;
    if (topics) for (const t of topicSets()) if (t.ask.has(w)) for (const x of p.words) if (t.line.has(x)) return 2;
    if (w.length >= 5) for (const x of p.words) if (nearly(x, w)) return 1;
    return 0;
  });
}

/** The lines that a question is about, best first, then newest first. No words: all of the time asked for.
 *  Lines that hold at least half of the words will do when none holds all. */
export function search(lines, { about = '', from = -Infinity, to = Infinity, limit = 20 } = {}) {
  const zh = isChinese(about), wanted = about ? queryWords(about) : [];
  const then = lines.filter((l) => l.at >= from && l.at < to);
  if (about && !wanted.length) return [];
  if (!wanted.length) return then.slice(-limit).reverse();
  const scored = [];
  for (const line of then) {
    const h = hits(wanted, line, zh, true), found = h.filter(Boolean).length;
    if (found * 2 >= wanted.length) scored.push({ line, share: found / wanted.length, score: h.reduce((a, b) => a + b, 0) });
  }
  const best = Math.max(0, ...scored.map((s) => s.share));
  return scored.filter((s) => s.share === best).sort((a, b) => b.score - a.score || b.line.at - a.line.at).slice(0, limit).map((s) => s.line);
}

/** Is a line about this subject, in these very words? For an app, which may ask about its own subject only. */
export function mentions(line, subject) {
  const p = prep(line);
  if (isChinese(subject)) return [...subject].length >= 2 && p.zh.includes(simple(subject.toLowerCase()));
  const words = split(subject).map(stem);
  return words.length > 0 && words.every((w) => w.length >= 3 && p.words.has(w));
}

// ---- what helps an ordinary question ----------------------------------------------------
const QUESTION = /^\s*(?:what|who|where|when|why|how|which|is|are|am|was|were|do|does|did|can|could|will|would|should|shall|may|have|has|tell me|show me|give me|list|explain|translate|find|open|set|start|stop|add|make|create|play)\b|[?？吗嗎呢]\s*$|什么|哪|怎么|多少|谁|帮我|请/iu;
const OF_ME = /\b(?:i|my|mine|me|we|our|i'm|i've|i'll|i'd)\b|我|咱/iu;
/** Something the person said about themselves or their world, not something they asked. */
export const isStatement = (said) => !QUESTION.test(said);

const PEOPLE = /\b(?:wife|husband|partner|mum|mom|mother|dad|father|son|daughter|sister|brother|boss|friend|grandma|grandpa)\b|妈|媽|爸|老婆|老公|儿子|兒子|女儿|女兒|姐|妹|哥|弟|朋友|老板|老闆/giu;
// names in a question: capitalised words that do not start it
const names = (text) => [...String(text).matchAll(/(?<=[\p{L}\p{N},] )\p{Lu}\p{Ll}{2,}/gu)].map((m) => m[0]);
/** Up to `most` things the person said that plainly help with this question; [] for most questions. */
export function helpful(lines, question, { most = 3, skip = null } = {}) {
  if (!OF_ME.test(question) || isStatement(question)) return [];            // only a question is helped
  // about somebody else's ring size, my shoes say nothing
  const who = [...question.matchAll(PEOPLE)].map((m) => m[0].toLowerCase());
  const zh = isChinese(question), wanted = queryWords(question);
  if (!wanted.length) return [];
  const low = simple(question.toLowerCase());
  const subjects = topicSets().filter((t) => (zh ? t.zhAsk.some((a) => low.includes(a)) : wanted.some((w) => t.ask.has(w))));
  const found = [];
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    // only what is surely the person's own matter: a wrong memory in an answer is worse than none
    if ((who.length && !who.some((w) => line.said.toLowerCase().includes(w))) || line === skip || line.said === question || !isStatement(line.said) || !(OF_ME.test(line.said) || names(question).some((n) => line.said.includes(n)))) continue;
    const p = prep(line);
    const onSubject = subjects.some((t) => (zh ? t.zhLine.some((w) => p.zh.includes(w)) : [...p.mine].some((w) => t.line.has(w))));
    let score = onSubject ? 2 : 0;
    if (!onSubject) {
      const h = hits(wanted, line, zh, false), n = h.filter((x) => x >= 2).length;
      if (n >= 2 || (n === 1 && wanted.length === 1)) score = n;
    }
    if (score) found.push({ line, score });
  }
  return found.sort((a, b) => b.score - a.score || b.line.at - a.line.at).slice(0, most).map((f) => f.line);
}
