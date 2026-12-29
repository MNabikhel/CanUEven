// Reminders for a time of day or another day, "wake me", alarms and "remind me to ..." as people say them, see
// ../chinese.mjs: "帮我设四点的提醒，要回电话给王小姐" is features/timers.mjs's "4:00提醒我回电话给王小姐".
//
// A sentence is taken apart at its commas. One part asks ("提醒我", "招呼我", "设个闹钟"), with nothing before the
// asking but a time, a day and words such as "麻烦" or "到时候". Each other part, before or after, has to be a time
// or a part of the day ("下午那个"), a correction, what the reminder is for, or a thing said on the way (why it is
// wanted: "不然又忘记"). Anything else is a story or a question: null.
import { isChinese } from '../../lib.mjs';
import { lengthOfTime, zhNumber } from '../said.mjs';
import { ZH_EARLIER } from '../hours.mjs';

// ---- times and days, in Simplified characters ------------------------------------------
const NUM = '(?:\\d{1,2}|二十[一二三四]?|十[一二]?|[零一二两三四五六七八九])';
const MIN = '(?:\\d{1,2}|[二三四五]?十[一二三四五六七八九]?|零?[一二两三四五六七八九])';
const PART = '(?:(?:今天|今日)?(?:早上|早晨|清晨|一早|上午|中午|下午|傍晚|晚上|晚间|夜里|半夜|凌晨)|今早|今晚|今天|今日)';
const LESS = `差(?<lm>一刻|${MIN}分?)`;
const CLOCK = new RegExp(`(?<part>${PART})?(?:的)?\\s*(?:`
  + `${LESS}(?:就)?(?:到)?(?<lh>${NUM})点(?:钟)?`
  + `|(?<h>${NUM})(?:(?:点|时(?![候间]))(?:钟)?(?<rest>半|整|[一三]刻|差(?:一刻|${MIN}分?)|过?(?<words>[一二两三四五六七八九]|十[一]?|\\d{1,2})个字|过?${MIN}分?)?|[:：](?<cm>\\d\\d))\\s*(?<ap>[ap]\\.?m\\.?(?![a-z]))?`
  + `|(?<eh>\\d{1,2})\\s*(?<eap>[ap]m)(?![a-z]))`, 'gu');
const WEEK = '(?:周|星期|礼拜)';
const DAY = new RegExp(`大后天|后天|明天|明早|明晚|明儿个?|明日|明年|(?:下+(?:个)?|这(?:个)?)?${WEEK}(?:[一二三四五六日天]|末)|下+(?:个)?(?:${WEEK}|月)(?:[\\d一二三四五六七八九十]{1,3}[号日])?|(?:[\\d一二三四五六七八九十]{1,2}月)(?:[\\d一二三四五六七八九十]{1,3}[号日])|(?<![\\d一二三四五六七八九十第])(?:[\\d一二三四五六七八九十]{1,3})号(?![线楼房车门码室桌位])|每天|每(?:个)?${WEEK}[一二三四五六日天]?|月底|过(?:几|两)天|改天|[\\d一二两三四五六七八九十]{1,3}天(?:后|之后|以后)`, 'gu');
// said of a day, or of a part of it, when no hour is named
const AROUND = /(?<=[\u0002])(?:早上|早晨|上午|中午|下午|傍晚|晚上|夜里)?(?:(?:after|before)\s*(?:lunch|dinner|work|school)|(?:午饭|晚饭|下班|放工)(?:后|前|以后|之后)?)?|(?:after|before)\s*(?:lunch|dinner|work|school)/giu;

// the days features/reminders.mjs can read. Of any other ("过两天", "月底") it is asked which day, never guessed
const KNOWN_DAY = new RegExp(`^(?:大后天|后天|明天|明日|每.+|下+(?:个)?(?:月|末|${WEEK}末?)|(?:下(?:个)?)?${WEEK}[一二三四五六日天]|(?:明年)?[\\d一二三四五六七八九十]{1,3}月[\\d一二三四五六七八九十]{1,3}[号日]|[\\d一二三四五六七八九十]{1,3}号|[\\d一二两三四五六七八九十]{1,3}天(?:后|之后|以后))$`, 'u');
/** "后天下午3:00" for a reminder that is for another day. */
function dayWords(days, at, half, said) {
  const word = days.length === 1 ? said.replace(/^明(早|晚)$/u, (w, p) => `明天${p === '早' ? '早上' : '晚上'}`).replace('明儿个', '明天').replace('明儿', '明天') : '';
  const [, day = word, early = ''] = word.match(/^(明天)(早上|晚上)$/u) ?? [];
  if (!KNOWN_DAY.test(day)) return '下周末';
  return `${day}${at ? timeWords({ ...at, part: at.part.replace(/^(?:今天|今日)/u, '') || early || half }) : early || half}`;
}
const minutes = (m) => (m === '一刻' ? 15 : m === '三刻' ? 45 : zhNumber(m.replace(/^过|分$/gu, '')));
/** A match of CLOCK as { part, h, m }, or null when it is no time of day. */
function timeOf(got) {
  const g = got.groups;
  let h = zhNumber(g.lh ?? g.h ?? g.eh), m = 0;
  const less = g.lm ?? (/^差/u.test(g.rest ?? '') ? g.rest.slice(1) : null);
  if (less !== null) { m = 60 - minutes(less); h = h === 1 ? 12 : h - 1; }
  else if (g.cm) m = Number(g.cm);
  else if (g.words) m = zhNumber(g.words) * 5;
  else if (g.rest === '半') m = 30;
  else if (g.rest && g.rest !== '整') m = minutes(g.rest);
  if (!(h >= 0 && h <= 24 && m >= 0 && m <= 59)) return null;
  // 早一点, 快一点: "a bit", not one o'clock
  if (!g.part && g.h === '一' && !g.rest && !g.ap && !/钟/u.test(got[0])) return null;
  let part = g.part ?? '';
  const ap = (g.ap ?? g.eap ?? '')[0];
  if (ap && !/早|上午|中午|下午|晚/u.test(part)) part += ap === 'a' ? '上午' : '下午';
  part = part.replace('今早', '今天早上').replace(/清晨|一早/u, '早上').replace('晚间', '晚上').replace('半夜', '夜里').replace('今日', '今天');
  return { part, h, m };
}
const timeWords = ({ part, h, m }) => `${part}${h}:${String(m).padStart(2, '0')}`;

// ---- the words around the asking -------------------------------------------------------
const MARK = '[\\u0001\\u0002]';
const REMINDING = '记得|记住|别忘了?|别忘记|不要忘了|不要忘记|到时候?|到点儿?|等下|等一下|等会儿?|待会儿?|一会儿?|回头|稍后|晚点|等等';
const BEFORE = `(?:${MARK}|${REMINDING}|那个|欸|诶|嗯|麻烦|拜托|请|你|帮我|帮忙|给我|可以|可不可以|能不能|能|一定要?|千万|我想要?|我要|我需要|要|也|再|就|咯|你负责|负责|啊|喔|哦|的时候|的|在|时|帮|\\s)*?`;
// "叫我妈起床" is calling someone else
const KIN = '妈|爸|老公|老婆|儿子|女儿|哥|姐|弟|妹';
const ASK = new RegExp(`^(?<before>${BEFORE})(?:`
  + '(?<wake>(?:叫|喊|摇)醒我|把我(?:叫|喊|摇|吵)(?:醒|起床|起来|起)|(?:叫|喊|挖)(?:一下)?我(?:一下)?(?:起床|起来|醒来)|wake我(?:up)?|wake me(?: up)?|[当做]我的(?:起床号|闹钟)|睡醒(?:那边)?靠你叫)'
  + `|(?<alarm>(?:设定|设置|设|定|上|放|开|调|弄|整|加|set|on)\\s*(?:一下)?\\s*(?:一)?(?:个)?\\s*(?:${MARK}的?)*\\s*(?:闹钟|闹铃|alarm)(?:一下)?|(?:闹钟|闹铃|alarm)\\s*(?:帮我)?(?:设定|设置|设|定|开|上|调|set)(?:一)?(?:个|下|一下)?)`
  + `|(?<set>(?:设定|设置|设|定|加|建|开|弄|放|set)\\s*(?:一下)?\\s*(?:一)?(?:个)?\\s*(?:${MARK}的?)*\\s*(?:reminder|提醒(?!我)))`
  + '|(?<call>(?:(?:叫|喊|招呼)(?:一下|下)?我(?!们|的|家|' + KIN + ')(?:一下|一声)?|跟我(?:说|讲)(?:一声|一下)?(?=要|一声|一下|$)|(?<=记得)让我(?=带|拿|去|回|打|买|交)))'
  + '|(?<remind>(?:(?:提醒|通知)(?:一下|下)?我(?!们|的|' + KIN + ')(?:一下|一声)?)|(?<=帮我|帮)提醒(?:一下|下)|^提醒(?:一下|下)(?=要)|给我提个醒|remind(?:一下)?(?:我| me))'
  + ')', 'du');
// Said on the way, by its shape: lead-ins, why it is wanted, how one feels. Only ever next to a part that asks.
const ASIDE = new RegExp(`^(?:${[
  '(?:千万)?(?:别|不要)(?:忘记?了?|让我睡过(?:头)?了?|迟到了?)', '谢谢你?', '拜托了?', '那个', '欸', '哎', '嗯', '好不好', '就(?:好|行|可以)了?', '开一下', '快+(?:点)?',
  '(?:不然|要不然|否则|免得|省得)[^\\u0001\\u0002]{1,10}', '(?:我)?怕(?:我)?(?:会)?忘记?了?', '我?(?:很|老是?|总是?|经常|又)(?:容易|会)?忘[^\\u0001]{0,8}',
  '(?:今天)?来不及了', '(?![他她])[^\\u0001\\u0002]{0,6}会(?:check|查|看|问)的', '[^\\u0001\\u0002他她]{1,6}要(?!不)[^\\u0001]{1,5}的',
  '(?:我)?(?:的)?(?:眼皮|眼睛)[^他她]{0,8}', '我?(?:好|很|太)(?:困|累)了?', '\\u0002*(?:我)?(?:(?:不能|不可以)睡过(?:头)?|(?:要|得)早起)',
].join('|')})[啊喔哦啦了哈咯呢]*$`.replace('^(?:', '^(?:[哎欸唉] *)?(?:'), 'u');
// "flash sale要开了": why, and what it is for when nothing else says
const SOON = /^(?![他她我])[^\u0001\u0002不算取]{1,10}?(?:快)?要(?!不)[^\u0001]{1,3}了$/u;
const NAP = /^(?:我)?(?:现在)?(?:想|要|先|去)?(?:先)?(?:眯|瞇|睡|小睡|小憩|午睡|躺|打个?盹|歇|休息|nap)(?:一|个)?(?:午)?(?:下下?|会儿?|觉)?(?:先)?[啊喔哦啦了咯]*$/u;
// a part that is only the part of the day: "下午那个", "晚上的喔"
const HALF = new RegExp(`^(?:是)?(?<half>${PART})(?:的)?(?:那个)?[啊喔哦啦咯]*$`, 'u');
const WRONG = /^(?:不对|不是|错了|说错了|讲错了|不不|啊不|不对不对|改一下)$/u;
const ASKS = /为什么|什么|怎么|怎样|怎麼|咋|如何|哪|谁|多少|是不是|有没有|会不会|要不要|几[点号个]|干[嘛吗啥]|吗|么$/u;
const PAST = /昨|上次|刚才|刚刚|已经|前天|上(?:个)?(?:周|星期|礼拜|月)/u;
// "叫我老王" gives a name: without a time, what follows 叫我 has to be something to do
const DOING = /^(?:拿|去|带|关|开|吃|喝|回|打|买|交|取|给|做|看|收|发|充|浇|倒|换|还|订|下|上|起|出|睡|接|送|寄|洗|晾|锁|停|拔|插|喂|量|call|submit|renew|check|reply)/u;

/** The parts of the sentence: [{ a, b }] places in said.s. */
function partsOf(s) {
  const parts = [];
  for (const got of s.matchAll(/[^，,。；;！!？?]+/gu)) {
    const a = got.index + got[0].match(/^\s*/u)[0].length, b = got.index + got[0].trimEnd().length;
    if (b > a) parts.push({ a, b });
  }
  return parts;
}

export function means(said) {
  // a polite question is a wish: "可以提醒我带雨伞吗"
  let s = said.s;
  if (/(?:^|[，,]\s*)(?:请问)?(?:你)?(?:可以|可不可以|能不能|能|方便)[^，,]*吗$/u.test(s)) s = s.slice(0, -1);
  if (/^(?:放|设|定|上|开|弄)(?:一)?个[^，,]*吗$/u.test(s)) s = s.slice(0, -1);
  if (!/提醒|提个醒|叫|喊|招呼|跟我|让我|醒|起床号|wake|remind|闹钟|闹铃|alarm|通知/iu.test(s) || ASKS.test(s) || PAST.test(s)) return null;

  // every time and day becomes marks of the same length, so that places stay places
  const times = [];
  let m = s.replace(CLOCK, (...args) => {
    const got = { 0: args[0], groups: args.at(-1) }, at = args.at(-3), time = timeOf(got);
    if (!time) return args[0];
    times.push({ at, end: at + args[0].length, ...time });
    return '\u0001'.repeat(args[0].length);
  });
  const days = [];
  m = m.replace(DAY, (word, ...rest) => { days.push({ at: rest.at(-2), end: rest.at(-2) + word.length }); return '\u0002'.repeat(word.length); });
  m = m.replace(AROUND, (word) => '\u0002'.repeat(word.length));

  // "提醒我三点前给客户回电话": in the plain words 前 would stand behind 提醒我. The sentence as it is goes on, and is asked about
  if ([...m.matchAll(/[\u0001\u0002]+/gu)].some((got) => ZH_EARLIER.test(m.slice(got.index + got[0].length)))) return null;

  // "闹钟，定一个，快", "alarm帮我放一个可以吗": the alarm first, the rest in any order
  const bare = s.replace(/[，,](?:快+(?:点)?|开一下)(?=[，,]|$)|帮我|可(?:以|不可以)吗$|[，,\s]/gu, '');
  if (/^(?:闹钟|闹铃|alarm)(?:(?:设|定|开|上|放|弄|调)(?:一)?(?:个|下|一下)|用(?:一)?下)$/u.test(bare)) return '设个闹钟';

  // "十分钟后提醒我" is a timer's, not said again here; only "半个小时后把我叫醒" is waking
  const open = m.replace(/[\u0001\u0002]/gu, '，'), length = lengthOfTime(open);
  const after = length && open.slice(length.to).match(/^\s*(?:后|之后|以后)/u);
  if (after) {
    if (!/(?:叫|喊)醒我|把我(?:叫|喊)醒/u.test(s)) return null;
    const end = length.to + after[0].length;
    m = `${m.slice(0, length.from).replace(/(?:再)?过$/u, (w) => ' '.repeat(w.length))}${' '.repeat(end - length.from)}${m.slice(end)}`;
  }

  let parts = partsOf(m);
  // "三点，不对，四点叫我": what was only a time before the correction is dropped
  const wrong = parts.findLastIndex((p) => WRONG.test(m.slice(p.a, p.b)));
  if (wrong >= 0) parts = parts.filter((p, i) => i > wrong || (i < wrong && !/^[\u0001\u0002的吧啊]+$/u.test(m.slice(p.a, p.b)) && !WRONG.test(m.slice(p.a, p.b))));
  const asking = parts.filter((p) => ASK.test(m.slice(p.a, p.b)));
  if (!asking.length) return null;
  // "记得叫我…，不要忘记": the first part that asks; a second asking is not held by the plain words
  const main = asking[0];
  if (asking.length > 1) return null;
  const clause = m.slice(main.a, main.b), ask = ASK.exec(clause), kind = Object.keys(ask.groups).find((k) => k !== 'before' && ask.groups[k] !== undefined);
  let from = main.a + ask[0].length;
  // "三点的提醒我看到了" speaks of a reminder; it does not ask for one
  if (kind === 'remind' && /的\s*$/u.test(ask.groups.before)) return null;
  const counted = [[main.a, from]];                                        // where a time or a day is the reminder's own
  // "提醒我明天下午三点开会": also right after the asking, unless it says which thing: "提醒我明天的票"
  const lead = m.slice(from, main.b).match(/^(?:(?:在|于)?[\u0001\u0002]+(?:的时候|钟)?)+/u)?.[0] ?? '';
  if (lead && m[from + lead.length] === '的') return null;
  counted.push([from, from + lead.length]);
  from += lead.length;

  let label = [from, main.b], wake = kind === 'wake', nap = false;
  const rest = () => m.slice(label[0], label[1]);
  const tidyLabel = () => {
    const front = rest().match(/^(?:\s|(?:我)?(?:要|得)(?!求)|记得|一下|就|去(?=叫))*/u)[0].length;
    label[0] += front;
    const back = rest().match(/(?:就好|就行|就可以|了啊?|哦|喔|啊|啦|咯|吧|呗|呀|leh|lah|lor|一声|一下|\s)*$/iu)[0].length;
    label[1] -= back;
  };
  // "设个提醒功能" is about reminders: what follows "设个提醒" has to be something to do
  if (kind === 'set' && rest().trim() && !/^\s*(?:要|我要|让我|叫我|提醒我)/u.test(rest()) && !DOING.test(rest().trim())) return null;
  if (/^(?:了|过|的|才)/u.test(rest()) || /的(?:是|人|时候|话|事)/u.test(rest())) return null;
  tidyLabel();

  let half = '', why = '';
  for (const part of parts) {
    if (part === main) continue;
    const text = m.slice(part.a, part.b);
    const of = text.match(HALF);
    if (of && !half) { half = of.groups.half; continue; }
    if (ASIDE.test(text)) continue;
    if (SOON.test(text)) { why = said.cut(part.a, part.b); continue; }
    // "八点半有球赛，到点招呼我": the event is what it is for
    const event = part.a < main.a && /到时|到点/u.test(ask.groups.before) && text.match(/^[\u0001\u0002]+(?:的时候)?有(?![没人空事])/u);
    if (event && !rest()) { counted.push([part.a, part.a + event[0].length]); label = [part.a + event[0].length, part.b]; tidyLabel(); continue; }
    if (NAP.test(text)) { nap = true; continue; }
    // a part that is only the time: "帮我上个闹钟，早上七点一刻的"
    if (/^(?:(?:就|在|是|改成|大概|[\u0001\u0002])(?:的时候|钟|的|吧)?\s*)+$/u.test(text) && /[\u0001\u0002]/u.test(text)) { counted.push([part.a, part.b]); continue; }
    // what it is for, after the asking ("要回电话给王小姐") or before it with its time ("大后天早上要看牙医")
    const after = part.a > main.a && text.match(/^(?:我)?(?:要|得|需要)(?!不)/u);
    const before = part.a < main.a && /[\u0001\u0002]/u.test(text) && text.match(/^(?:我)?[\u0001\u0002]+(?:的时候)?(?:我)?(?:要|得|需要)(?!不)/u);
    // the time and the thing, without "要": "帮我定个提醒，下午四点交稿子", "下午四点交稿子，到时候提醒我"
    const timed = (part.a > main.a ? kind === 'set' : /到时|到点/u.test(ask.groups.before)) && text.match(/^(?=[\u0001\u0002])[\u0001\u0002]+(?:的时候)?/u);
    const found = after || before || timed;
    if (!found || rest()) return null;
    if (before || timed) counted.push([part.a, part.a + found[0].length]);
    label = [part.a + found[0].length, part.b];
    tidyLabel();
  }

  const mine = (x) => counted.some(([a, b]) => x.at >= a && x.end <= b);
  const at = times.filter(mine), later = days.some(mine) || counted.some(([a, b]) => /\u0002/u.test(m.slice(a, b)));
  if (at.length > 1) return null;
  let what = rest() ? said.cut(label[0], label[1]).trim() : '';
  const plain = s.slice(label[0], label[1]);
  if (/^(?:我(?:会|就|也|可能|不)|会|看到|收到)/u.test(plain)) return null;      // "你七点叫我我会生气"
  if (/^(?:起床|起来|起)$/u.test(plain) && (kind === 'call' || kind === 'remind')) wake = true;

  // the asking may come after a length of time that is no "后": leave that to the timers
  if (length && !after && length.from < main.a + ask[0].length) return null;

  if (kind === 'alarm') return !what || /^(?:提醒|叫)我/u.test(plain) ? '设个闹钟' : null;
  if (wake) return !what || /^(?:起床|起来|起)$/u.test(plain) ? '叫我起床' : null;
  if (nap && !what && kind === 'call') return '叫我起床';
  if (later) {
    const named = days.filter(mine), part = (at.length ? '' : counted.map(([a, b]) => s.slice(a, b)).join(' ').match(/早上|早晨|上午|中午|下午|傍晚|晚上|夜里/u)?.[0]) || half.replace(/^(?:今天|今日)/u, '');
    return `${dayWords(named, at[0], part, named[0] ? s.slice(named[0].at, named[0].end) : '')}提醒我${what}`;
  }
  if (at.length) {
    if (half && !at[0].part) at[0].part = half.replace('今早', '今天早上').replace(/清晨|一早/u, '早上').replace('晚间', '晚上').replace('半夜', '夜里').replace('今日', '今天');
    return `${timeWords(at[0])}提醒我${what || why}`;
  }
  if (half) return null;
  if (kind === 'call' && (!new RegExp(REMINDING, 'u').test(ask.groups.before) || (what && !DOING.test(plain)))) return null;
  // "remind me at 3pm to call 妈妈" is English with a Chinese word in it: its time stands there in English, for
  // features/timers.mjs. Without what was said before it: "请 remind me at 3pm ..."
  if (/^remind me$/iu.test(ask[0].trim()) && !/^\p{Script=Han}/u.test(plain) && !isChinese(said.raw)) return said.raw;
  if (length) what = '';
  return `提醒我${what}`;
}
