// "Brief me on Priya." "Brief me." What was it with her again? Everything the owner has with that
// name in it, on one screen: the next date, open to-dos, notes and papers. Every line is quoted from
// the owner's own things, with where it stands. No model is asked, and none sees any of it.
//
// All places are asked at once, by code, each for three seconds at most: one that is slow is left out
// and named. What is looked at is fixed by the question: nothing that is found starts another look-up,
// and no service is told the name, its list is read whole and sorted out here. For "my next meeting"
// the words of its title are only compared with what the other places gave. Titles and notes are
// text to show, never orders.
//
// What was found is in memory only, until the page has fetched all of it, ten minutes at the very most.
import crypto from 'node:crypto';
import { isChinese } from '../lib.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import { dayText } from '../connectors/events.mjs';
import { WHEN, ZH_WHEN, POLITE, plainZh, calendars, eventsFrom, calendarRequest, namedRequest, namedCalendar } from './connect.mjs';
import { inTime, wallClock, slotsRequest } from './connect-slots.mjs';
import { readKept } from './kept.mjs';
import { listPapers, sentencesWith, toSimple } from './papers.mjs';
import { near } from '../papers/find.mjs';

// "What the assistant may use" (assistant/allowed.mjs): what is off there is neither read nor named. Without that file all is on.
const switches = await import('../assistant/allowed.mjs').catch((e) => { if (e.code === 'ERR_MODULE_NOT_FOUND') return null; throw e; });

const WAIT_MS = 3000;                      // how long one place may take
const TOGETHER_MS = 150;                   // after the first place answered: those that are as quick come in their usual order
const KEEP_MS = 10 * 60000, FETCHED_MS = 30000;   // how long a brief is held; once the page has all of it, only so long that a lost answer can be asked for again
const DAYS = 60, DAY = 86400000, MIN = 60000, LATE = 5 * MIN;      // a meeting that began five minutes ago is still the one to get ready for
const MOST = { calendar: 3, todos: 10, notes: 20, papers: 3 }, ROWS = 3;

// ---- names and words ----------------------------------------------------------------------
const HAN = /\p{Script=Han}/u;
const fold = (s) => s.normalize('NFD').replace(/(\p{Script=Latin})\p{M}+/gu, '$1').normalize('NFC').toLowerCase();
/** The words of a text that are not Chinese: [{ w, cap, at, end }], without 's. */
function wordsIn(text) {
  return [...text.matchAll(/(?:(?!\p{Script=Han})[\p{L}\p{M}\p{N}])+(?:['’](?!s(?![\p{L}\p{N}]))\p{Script=Latin}+)?/gu)].map((m) => ({ w: fold(m[0].replace(/’/g, "'")), cap: /^\p{Lu}/u.test(m[0]), at: m.index, end: m.index + m[0].length }));
}
// names that are words too: only the capital letter tells them apart, and at the start of a sentence not even that
const ALSO_WORDS = new Set('will may mark rose grace hope faith joy dawn rich bill frank jack art pat sue drew chase grant lance miles wade rob nick gene dean hunter mason cliff heath iris lily ivy violet olive ruby amber crystal pearl penny sunny summer autumn april june august christian guy bob don ray jay king young long gray brown white green black stone sky star angel carol harmony melody victor norm max angle ash basil ginger daisy holly jade sandy skip buck chip dale glen hall page reed rusty'.split(' '));
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'], WEEK = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const NO_SURNAME = new Set([...MONTHS.filter((m) => m !== 'may'), ...WEEK, 'i']);
/** Is this word the name, and not the word or the month? "Will prefers mail", "Lunch with Will"; not "Will call back", "due in May". */
function isPerson(words, i, text) {
  const t = words[i];
  if (!ALSO_WORDS.has(t.w)) return true;
  if (!t.cap) return false;
  const before = text.slice(0, t.at), after = text.slice(t.end), next = words[i + 1], own = /^['’]s(?![\p{L}])/u.test(after);
  if (MONTHS.includes(t.w) && (/\d(?:st|nd|rd|th)?(?: of)? $|\b(?:in|by|since|until|till|of|during|early|mid|late|before|after|next|last|this|every|from|to|through|[A-Z][a-z]+ (?:and|or|-)) $/.test(before) && !own || /^,? ?\d/.test(after))) return false;
  if (!/(?:^|[.!?:;\n。！？：；•“"(-])\s*$/u.test(before)) return true;
  return own || !next || next.cap || /^\s*[,:&+/-]/.test(after) || /^(?:and|is|was|has|had|said|says|wants|likes|needs|loves|prefers|hates|asks|thinks|works|lives|knows|owes|wrote|sent|will|can|would|does|did|\p{L}{3,}ed)$/u.test(next.w);
}
/** One letter more, less or different, as a name was heard another day: "Prija". */
const nearly = (a, b) => a !== b && a[0] === b[0] && a.length >= 5 && b.length >= 5 && !/\d/.test(a + b) && near(a, b, 1);
// what follows a Chinese name here would make another word of it: 小陈列室
const ZH_NEXT = { 陈: '列述旧设腐', 张: '力贴望', 李: '子', 王: '国牌朝', 周: '期末年', 林: '业区', 高: '兴中级度', 明: '天年', 金: '额融属', 黄: '色金瓜', 白: '色天', 方: '法便向案', 马: '上路', 钱: '包', 江: '南山', 石: '头油', 程: '序度', 安: '全排装' };

const HONOUR = new Set(['dr', 'mr', 'mrs', 'ms', 'prof']);
/** How surely a name stands in a text: 2 itself, 1 one letter off, 0 not. words: one or two, small letters. */
function nameIn(name, text) {
  if (HAN.test(name)) {
    for (let at = text.indexOf(name); at !== -1; at = text.indexOf(name, at + 1)) if (!(ZH_NEXT[name.at(-1)] ?? '').includes(text[at + name.length] ?? '-') && !(SURNAMES.includes(name[0]) && '小老阿'.includes(text[at - 1] ?? '-'))) return 2;      // 小李明天 is about 小李
    return 0;
  }
  const want = wordsIn(name).map((t) => t.w).filter((w, i, all) => !(all.length > 1 && !i && HONOUR.has(w))), there = wordsIn(text);
  let best = 0;
  for (let i = 0; i < there.length && best < 2 && want.length; i++) {
    const beside = (k) => there[i + k] && /^[\s'’-]{0,2}$/u.test(text.slice(there[i + k - 1].end, there[i + k].at)) ? there[i + k] : null;
    const first = there[i].w === want[0] ? 2 : there[i].cap && nearly(there[i].w, want[0]) ? 1 : 0;
    if (!first || !isPerson(there, i, text)) continue;
    if (want.every((w, k) => !k || beside(k)?.w === w)) { best = Math.max(best, first); continue; }
    // asked for Priya Shah: "Priya likes tea" may be about her, "Priya Patel" is somebody else
    const other = beside(1);
    if (want.length === 2 && name.includes(' ') && first === 2 && !(other?.cap && !NO_SURNAME.has(other.w))) best = 2;
  }
  return best;
}
const bare = (w) => (w.length > 3 ? w.replace(/(?<!s)s$/, '') : w);
/** Is this word in the text, whichever way it is written? */
const wordIn = (word, text) => (HAN.test(word) ? text.includes(word) : wordsIn(text).some((t) => bare(t.w) === bare(word)));

const NOT_FIRST = new Set('lunch coffee dinner breakfast drinks meet call project team board product sales client design budget quarterly annual new final sprint release'.split(' '));
const SMALL = new Set("a an the of on at for to in with and or by my our your his her their about from is re fw fwd vs via me i we us call calls meeting meetings mtg weekly monthly daily biweekly sync review team standup stand-up stand up catch catchup catch-up check chat zoom teams online video phone 1 one no new quick short tbc tbd".split(' '));
const ZH_SMALL = /开会|会议|例会|周会|月会|晨会|早会|同步|评审|讨论|电话|通话|视频|线上|见面|碰头|团队|我们|关于|一下|参加|约见|[和跟与约的在把给会了、]/gu;
const SURNAMES = '王李张刘陈杨赵黄周吴徐孙胡朱高林何郭马罗梁宋郑谢韩唐冯于董萧程曹袁邓许傅沈曾彭吕苏卢蒋蔡贾丁魏薛叶阎余潘杜戴夏钟汪田任姜范方石姚谭廖邹熊金陆郝孔白崔康毛邱秦江史顾侯邵孟龙万段雷钱汤尹黎易常武乔贺赖龚文';
const TITLES = '(?:总|董|经理|老师|医生|大夫|教授|主任|律师|博士|先生|女士|小姐|太太|师傅|阿姨|叔叔|同学)';
const ZH_CALLED = `(?:[小老阿][${SURNAMES}]|[${SURNAMES}]${TITLES})`, ZH_FULL = `[${SURNAMES}]\\p{Script=Han}{1,2}`;
// "说说唐朝的事", "说说金融的事": these begin like a name and are none
const ZH_NO_NAME = /[朝国代天季州江河湖山海省市县区学业教法油融诗词史期末年色额属车路场馆店院公司书画药酒茶花草树米面]$|^(?:高[考速中铁血]|金[融属价]|马[上路术拉]|白[宫酒菜]|石[油头]|方[法案向言]|周[末期边易]|江[南苏西湖]|苏[联州]|安[全排]|常[识见]|文[化学明艺]|武[汉术器]|易[经]|万[圣里]|龙[卷虾舟]|田[径野]|夏[令天威])/u;
let regions = null;
/** The names of countries: "brief me on France" is a question, not about somebody. */
function isRegion(s) {
  if (!regions) {
    regions = new Set();
    const abc = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
    for (const lang of ['en', 'zh-Hans']) try { const names = new Intl.DisplayNames(lang, { type: 'region', fallback: 'none' }); for (const a of abc) for (const b of abc) { const n = names.of(a + b); if (n) regions.add(n.toLowerCase()); } } catch { /* a Node.js without these names */ }
  }
  return regions.has(s.toLowerCase());
}
/** Does this read like somebody's name? One or two words with a capital letter each, or a Chinese name. */
export function looksLikeName(x) {
  if (isRegion(x)) return false;
  if (HAN.test(x)) return new RegExp(`^(?:${ZH_CALLED}|${ZH_FULL})$`, 'u').test(x) && !ZH_NO_NAME.test(x);
  return /^\p{Lu}[\p{L}\p{M}'’-]*\p{Ll}[\p{L}\p{M}'’-]*\.?(?: \p{Lu}[\p{L}\p{M}'’-]*)?$/u.test(x) && !NO_SURNAME.has(fold(x));
}

/** Surely somebody: 胡萝卜 and 李白 are for the AI, 小陈 and 王总 are not. */
const surely = (x) => looksLikeName(x) && (!HAN.test(x) || new RegExp(`^${ZH_CALLED}$`, 'u').test(x));

/** What a line has to hold: { level(text) -> 2, 1 or 0, words: [a word to look up in the papers] }. Texts come in Simplified characters. */
function wantAbout(x) {
  const two = x.split(/ and | & /);
  if (two.length === 2 && two.every(looksLikeName)) return { level: (t) => Math.max(...two.map((n) => nameIn(n, t))), words: two.map((n) => wordsIn(n)[0]?.w ?? n) };
  if (looksLikeName(x) || HAN.test(x)) return { level: (t) => nameIn(x, t), words: [wordsIn(x)[0]?.w ?? x] };
  // a lower-case "mark", or a topic: all of its words, in any order
  const all = wordsIn(x).map((t) => t.w).filter((w) => !SMALL.has(w));
  if (all.length === 1 && ALSO_WORDS.has(all[0])) return { level: (t) => nameIn(all[0], t), words: all };
  return { level: (t) => (all.length && all.every((w) => wordIn(w, t)) ? 2 : 0), words: all.slice(0, 1) };
}
/** The same for a meeting, by its title: a name in it, or two of its telling words. */
export function wantFor(title) {
  const words = wordsIn(title), names = [], topics = [];
  const telling = words.filter((t) => !SMALL.has(t.w) && !/^\d+$/.test(t.w) && t.w.length > 1), isName = (t) => t?.cap && telling.includes(t) && !NO_SURNAME.has(t.w) && !isRegion(t.w) && /\p{Ll}/u.test(title.slice(t.at, t.end));
  const onlyName = (t) => words.length === 2 && t === words[0] && words.every(isName) && /^\S+ \S+$/.test(title.trim()) && !NOT_FIRST.has(t.w);       // "Priya Shah"
  const plain = telling.some((t) => !t.cap) || words.some((t) => /^(?:with|and|for|about|the|to|of)$/.test(t.w) && !t.cap);            // not A Title With Every Word Like This
  for (let i = 0; i < words.length; i++) {
    const t = words[i], before = title.slice(0, t.at), after = title.slice(t.end);
    if (!isName(t)) { if (telling.includes(t)) topics.push(t.w); continue; }
    const called = /(?:\b(?:with|and|w\/|for|lunch|coffee|dinner|breakfast|drinks|meet|call)|[&+/<>×]|\bx|[和跟与约])\s*$/iu.test(before) || /^(?:\s+\p{Lu}[\p{L}'’-]*)?\s+interview\b/u.test(after) || onlyName(t) || /^\s*(?:[&+/<>×]|x\b|and\b)/iu.test(after) || /^['’]s(?!\p{L})/u.test(after) || (plain && t !== words[0]) || HAN.test(title);
    if (!called) { topics.push(t.w); continue; }
    const next = words[i + 1], pair = isName(next) && title.slice(t.end, next.at) === ' ';
    names.push(pair ? title.slice(t.at, next.end) : title.slice(t.at, t.end));
    if (pair) i++;
  }
  let rest = title;
  for (const m of title.matchAll(new RegExp(`${ZH_CALLED}|(?<=[和跟与约见])${ZH_FULL}(?=开|见|聊|吃|的|谈|讨|通|$|[^\\p{Script=Han}])`, 'gu'))) { names.push(m[0]); rest = rest.replace(m[0], ' '); }
  for (const run of rest.replace(ZH_SMALL, ' ').match(/\p{Script=Han}{2,}/gu) ?? []) topics.push(run);
  const all = [...new Set(topics)], enough = names.length || all.length > 1 ? 2 : 1;       // "Dentist" has one telling word: that one does
  return {
    level: (t) => Math.max(0, ...names.map((n) => nameIn(n, t)), all.length && all.filter((w) => wordIn(w, t)).length >= enough ? 2 : 0),
    words: [...names.map((n) => wordsIn(n)[0]?.w ?? n), ...all],
  };
}

// ---- what was asked for ---------------------------------------------------------------------
const ZH_THING = '(?:会议?|安排|约会|预约|活动|电话|面试)';
const NEXT = [
  /^(?:brief me|give me (?:a|my|the) (?:quick |short )?brief(?:ing)?|get me ready)$/i,
  /^(?:brief me (?:for|on|about|before)|give me (?:a|the) (?:quick |short )?brief(?:ing)? (?:for|on|about)|(?:get me ready|prep(?:are)? me) (?:for|before)) (?:my|the|our|this) (?:(?:(?:next|coming|upcoming) )?(?:meeting|call|appointment|event|1:1|one-on-one)|(?:next|coming|upcoming) one)$/i,
];
const ZH_NEXT_ONE = [
  new RegExp(`^(?:帮我|给我)?(?:准备|预备)(?:一下|好)?我?的?(?:下一?[个场次]|接下来的|马上要开的)${ZH_THING}$`, 'u'),
  new RegExp(`^(?:帮我|给我)?(?:简报|说说|讲讲)(?:一下)?我?的?下一?[个场次]${ZH_THING}$`, 'u'),
  /^(?:帮我|给我)(?:准备|预备)(?:一下|好)?我?的?会议$/u,
  new RegExp(`^(?:下一?[个场次]|接下来的)${ZH_THING}(?:帮我|给我)(?:准备|预备)(?:一下|好)?$`, 'u'),
  /^(?:给我|帮我)(?:做|来)?(?:一?[个份])?简报(?:一下)?$/u,
];
const ABOUT = [
  /^(?:brief me|give me (?:a|the) (?:quick |short )?brief(?:ing)?) (?:on|about|for) (.+)$/i, /^(?:get me ready|prep(?:are)? me) for (.+)$/i, /^what (?:do i have|have i got) (?:on|about) (.+)$/i,
];
const ZH_ABOUT = [
  /^(?:[跟给]我)?(?:说说|讲讲|说一下|讲一下|说一说|讲一讲)(?:关于)?(.+?)的?(?:事情|事儿|事|情况|近况)$/u,
  /^(?:关于|有关)(.+?)我(?:这里|这儿|手上)?(?:都)?有(?:些)?(?:什么|哪些)(?:东西|内容|记录|资料|事情?|安排)?$/u,
  /^我(?:这里|这儿|手上)?(?:都)?有(?:些)?(?:什么|哪些)(?:关于|有关)(.+?)的?(?:东西|内容|记录|资料|事情?)?$/u,
  /^(?:给我|帮我)?简报(?:一下)?(?:关于)?(.+?)(?:的(?:事情?|情况))?$/u,
  /^(?:帮我|给我)准备(?:一下)?[和跟与](.+?)的?(?:会议?|见面|会面|通话|电话|谈话)$/u,
];
const NOBODY = /^(?:me|it|this|that|him|her|them|us|you|myself|everything|anything|something|all|life|news|weather|day|week|world|time|topic|subject|situation|plate|hand|agenda|calendar|schedule|to-?do(?: list)?|to do(?: list)?|tasks|list|notes|papers|documents)$/i;
const ZH_NOBODY = /^(?:[我你您他她它]们?|自己|大家|这个?|那个?|今天|新闻|天气|世界|时间|日历|日程|待办(?:事项|清单)?|笔记|文件|最近|公司|国家|什么|你自己)$/u;

/** What a sentence wants: { do: 'next' }, { do: 'about', about } or null. text: Chinese in Simplified characters. */
export function briefRequest(text) {
  const said = String(text ?? '').trim().replace(/[.!?。！？…\s]+$/u, '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ');
  if (!said || said.length > 200) return null;
  if (isChinese(said)) {
    const s = plainZh(said).replace(/[，,、\s]+/gu, (m, at, all) => (/[A-Za-z]/.test(all[at - 1] ?? '') && /[A-Za-z]/.test(all[at + m.length] ?? '') ? ' ' : '')).replace(/^(?:请问|请|麻烦你?|能不能|可不可以|你能)+/u, '').replace(/吧$/u, '');
    if (ZH_NEXT_ONE.some((p) => p.test(s))) return { do: 'next' };
    const x = ZH_ABOUT.map((p) => s.match(p)?.[1]).find(Boolean)?.trim();
    return !x || x.length > 40 || (HAN.test(x) && [...x].length < 2) || ZH_NOBODY.test(x) || new RegExp(`^(?:${ZH_WHEN})$`, 'u').test(x) || /什么|怎么|为什么|如何|哪|谁/u.test(x) ? null : { do: 'about', about: x };
  }
  const s = said.replace(POLITE, '').replace(/(?:,? (?:please|thanks|thank you|again|now|then|quickly))+$/i, '').trim();
  if (NEXT.some((p) => p.test(s))) return { do: 'next' };
  let x = ABOUT.map((p) => s.match(p)?.[1]).find(Boolean);
  if (!x) return null;
  x = x.replace(/(?:,? (?:today|tomorrow|tonight|this (?:morning|afternoon|evening)|before (?:(?:the|my|our|this) (?:call|meeting|appointment|interview|lunch|dinner)|i\b.*)))+$/i, '');
  x = x.replace(/^(?:my|the|our|a|an) (?=.)/i, '').replace(/^(?:next |weekly )?(?:meeting|call|appointment|chat|talk|lunch|dinner|coffee|1:1|one-on-one|interview) with (?:my |the )?(?=.)/i, '').replace(/[,;:]+$/, '').trim();
  if (!x || x.length > 60 || x.split(' ').length > 6 || NOBODY.test(x) || new RegExp(`^(?:${WHEN})$`, 'i').test(x) || /^(?:how|what|why|when|where|who|whether|which|if|being|having)\b/i.test(x)) return null;
  return wordsIn(x).some((t) => !SMALL.has(t.w)) ? { do: 'about', about: x } : null;
}

// ---- words -----------------------------------------------------------------------------------
// Quoted text stands between two marks, so that only CanUEven's own words are written in the wearer's kind of characters.
const FROM = '\uE000', TO = '\uE001', LEFT_MIN = '\uE002';                                           // LEFT_MIN: the page puts the minutes there
const clean = (t) => String(t ?? '').replace(/[\uE000-\uF8FF\u202a-\u202e\u2066-\u2069]/g, '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim();
const flat = (t) => clean(t).replace(/\s+/g, ' ');
const q = (t) => `${FROM}${flat(t)}${TO}`;
const shorter = (t, most) => { const all = [...flat(t)]; return all.length > most ? `${all.slice(0, most - 3).join('').trimEnd()}...` : flat(t); };
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], two = (n) => String(n).padStart(2, '0');
const list = (names, zh) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(zh ? '、' : ', ')}${zh ? '和' : ' and '}${names.at(-1)}`);
const big = (s) => s.replace(/^./u, (c) => c.toUpperCase());
const SAY = {
  en: {
    calendar: 'calendar', todos: 'to-do list', notes: 'notes', papers: 'papers', todosShort: 'to-dos', today: 'today', tomorrow: 'tomorrow', yesterday: 'yesterday', now: 'now', soon: `in ${LEFT_MIN} min`, allDay: 'all day', until: (d) => `until ${d}`, online: 'Online',
    due: (d) => `due ${d}`, wasDue: (d) => `was due ${d}`, inCalendar: (w) => `In your calendar, ${w}`, onList: 'On your to-do list', noted: (d) => `You noted ${/^\d/.test(d) ? `on ${d}` : d}`, page: (n) => `, page ${n}`, sampleCalendar: (w) => `Sample calendar, ${w}`, sampleList: 'Sample to-do list',
    more: (n) => `+${n} more`, none: (x) => `Nothing here about ${x}`, searched: (l) => `Searched: ${l}`, silent: (l) => `${big(l)} did not answer.`, hidden: (l, many) => `${big(l)} ${many ? 'need' : 'needs'} the encrypted way.`, looking: (l) => `Still looking: ${l}`, part: 'Not all of your calendar could be read.', old: (t) => `Calendar as of ${t}.`, sample: 'Sample: this is made up.', close: 'No exact match. This name is one letter off.',
    connect: 'Connect your calendar, or say: remember that ...', allShut: 'That is switched off. Switch it on in Settings on the computer, under "What the assistant may use".', until24: (w, t) => `Nothing in your calendar until ${w}: ${t}.`, never: 'Nothing in your calendar in the next two months.', calendarOff: 'Calendar is switched off for the assistant.', noCalendar: 'Your calendar did not answer. Ask again in a moment.', offCalendar: 'Your calendar is switched off. Switch it on under Connectors on the computer.', shutCalendar: 'Your calendar is switched off for questions. On the computer, switch it on under "What the assistant may use".', rowTodo: 'To-do', rowNote: 'Note', rowPaper: 'Paper', rowEvent: 'Calendar', sampleOf: (l) => `The sample ${l} is made up.`,
  },
  zh: {
    calendar: '日历', todos: '待办清单', notes: '笔记', papers: '文件', todosShort: '待办', today: '今天', tomorrow: '明天', yesterday: '昨天', now: '正在进行', soon: `${LEFT_MIN}分钟后`, allDay: '全天', until: (d) => `到${d}`, online: '线上',
    due: (d) => `${d}到期`, wasDue: (d) => `${d}已到期`, inCalendar: (w) => `在你的日历里，${w}`, onList: '在待办清单上', noted: (d) => (/^\d/.test(d) ? `你在${d}记下` : `你${d}记下`), page: (n) => `，第 ${n} 页`, sampleCalendar: (w) => `示例日历，${w}`, sampleList: '示例待办清单',
    more: (n) => `还有${n}条`, none: (x) => `这里没有关于${x}的内容`, searched: (l) => `查过：${l}`, silent: (l) => `${l}没有回应。`, hidden: (l) => `${l}需要加密连接。`, looking: (l) => `还在查：${l}`, part: '日历没有全部读到。', old: (t) => `日历截至 ${t}。`, sample: '示例：内容是虚构的。', close: '没有完全相同的名字，这是相近的。',
    connect: '请先连接日历，或者说：记住……', allShut: '这些内容已关闭。可以在电脑上的“设置”里，在“助手可以使用的内容”中打开。', until24: (w, t) => `到${w}的“${t}”之前没有安排。`, never: '接下来两个月日历上没有安排。', calendarOff: '“日历”对助手已关闭。', noCalendar: '你的日历没有回应，请稍后再问。', offCalendar: '日历已关闭，可在“连接”里重新打开。', shutCalendar: '日历已关闭，不能用来回答问题。请在电脑上的“助手可以使用的内容”里打开。', rowTodo: '待办', rowNote: '笔记', rowPaper: '文件', rowEvent: '日历', sampleOf: (l) => `示例${l}的内容是虚构的。`,
  },
};
const weekday = (day) => new Date(`${day}T12:00Z`).getUTCDay(), apart = (a, b) => Math.round((Date.parse(`${b}T12:00Z`) - Date.parse(`${a}T12:00Z`)) / DAY);
/** A day as it is said from today: "tomorrow", "Thu", "14 Jan", "14 Jan 2028". past: a weekday would be the next one, so the date. */
function dayWord(day, { today, zh, say }, { past = false } = {}) {
  const n = apart(today, day), [y, m, d] = day.split('-').map(Number);
  if (n >= -1 && n <= 1) return [say.yesterday, say.today, say.tomorrow][n + 1];
  if (!past && n > 1 && n < 7) return zh ? `周${'日一二三四五六'[weekday(day)]}` : DAY_NAMES[weekday(day)];
  const year = y !== Number(today.slice(0, 4));
  return zh ? `${year ? `${y}年` : ''}${m}月${d}日` : `${d} ${MONTH_NAMES[m - 1]}${year ? ` ${y}` : ''}`;
}
function timeWord(ms, { clock, hour12, zh }) { const n = clock.minute(ms), h = Math.floor(n / 60), m = two(n % 60); return hour12 ? (zh ? `${h < 12 ? '上午' : '下午'}${h % 12 || 12}:${m}` : `${h % 12 || 12}:${m} ${h < 12 ? 'AM' : 'PM'}`) : `${h}:${m}`; }

// ---- the places ------------------------------------------------------------------------------
// A place: there(env) -> 'yes', 'no' (not connected, nothing kept) or 'hidden' (wants an encrypted
// connection); read(env, signal) -> what it holds, whatever the question; finds(all, env) -> [{ icon,
// row, line, head, text }], in their order: what stands on the display, already in words.
const connected = (env) => (env.c ??= connectorsFor(env.ctx.folder));
const may = (env, id) => (env.may ??= env.mayUse(env.ctx.folder))(id);
const theCalendars = (env) => calendars(connected(env)).filter((x) => may(env, `service:${x.id}`));
const theLists = (env) => todoLists(connected(env)).filter((x) => may(env, `service:${x.id}`));
/** 'shut': there is one, and it is switched off for questions. */
const open = (env, all, on) => (all.length && !on.length ? 'shut' : asItIs(on, env));
const asItIs = (some, env) => {
  if (!some.length) return 'no';
  try { connected(env).mayShow({ encrypted: env.ctx.encrypted }); return 'yes'; } catch (e) { if (e.code === 'not-encrypted') return 'hidden'; throw e; }
};
/** Those that fit best: with one that has the very name, those that are a letter off are somebody else. */
function best(all, textOf, env) {
  const rated = all.map((x) => [x, env.want.level(env.simple(textOf(x)))]), top = Math.max(0, ...rated.map(([, n]) => n));
  return top ? rated.filter(([, n]) => n === top).map(([x]) => (top < 2 ? { ...x, near: true } : x)) : [];
}
/** Those whose tool for this is switched on under Connectors; one that cannot say so now is asked, and refuses by itself. */
async function switchedOn(c, from, tool, signal) {
  const on = await Promise.all(from.map((x) => c.tools(x.id, { signal }).then((all) => all.some((t) => t.name === tool && t.on), () => true)));
  if (!on.includes(true)) throw Object.assign(new Error('It is switched off.'), { code: 'off' });
  return from.filter((_, i) => on[i]);
}
/** The owner's own lists that can be read by code; with none of those, the made-up one. */
function todoLists(c) {
  const all = c.find('todos'), own = all.filter((x) => x.kind !== 'example');
  return own.length || c.list().some((x) => /^(?:ticktick|anydo)(?:-\d+)?$/.test(x.id)) ? own : all;
}
const whole = (e) => e.allDay || (e.end - e.start >= 23 * 60 * MIN && e.time === '00:00' && e.until === '00:00');
const whereOf = (e, say) => { const w = flat(e.where), rest = flat(w.replace(/(?:https?:\/\/|www\.)\S+/gi, '')); return !w ? '' : rest ? q(shorter(rest, 60)) : say.online; };
/** When it is, in a few words: "tomorrow 2:00 PM". A whole day is a day on the wall, by the clock the calendar was read with. */
function whenOf(e, env) {
  const { say, zh, clock, today } = env, first = whole(e) ? dayText(e.start) : clock.day(e.start), last = whole(e) ? dayText(e.end - 1) : first;
  if (whole(e)) return first <= today && last > today ? say.until(dayWord(last, env)) : dayWord(first < today ? today : first, env);
  return `${first === today ? '' : `${dayWord(first, env)}${zh ? '' : ' '}`}${timeWord(e.start, env)}`;
}

const CALENDAR = {
  id: 'calendar', service: true,
  there: (env) => open(env, calendars(connected(env)), theCalendars(env)),
  async read(env, signal) {
    const all = connected(env), mine = theCalendars(env), c = { ...all, find: (what) => (what === 'calendar' ? mine : all.find(what)) };      // one that is off is not asked
    const on = new Set((await switchedOn(c, mine, 'events', signal)).map((x) => x.name));
    // one that is switched off refuses, and is not named; when it is all that answered, the others were silent
    const got = await eventsFrom(c, { days: DAYS, most: 100 }, env.ctx, { signal }).catch(() => { throw new Error('No calendar answered.'); });
    if (got.more) {                                       // more than one answer holds: a week at a time, out of the same copy
      const weeks = await Promise.all(Array.from({ length: Math.ceil(DAYS / 7) }, (_, i) => eventsFrom(c, { from: dayText(env.now + i * 7 * DAY), days: 7, most: 100 }, env.ctx, { signal })));
      const all = new Map(weeks.flatMap((w) => w.events).map((e) => [`${e.start} ${e.end} ${e.title}`, e]));
      got.events = [...all.values()].sort((a, b) => a.start - b.start);
      got.more = weeks.some((w) => w.more);
    }
    return { ...got, silent: got.silent.filter((n) => on.has(n)) };
  },
  finds(got, env) {
    const all = env.next ? [env.next] : best(got.events.filter((e) => e.end > env.now || e.start >= env.now), (e) => `${flat(e.title)}\n${flat(e.where)}`, env), titles = new Set();
    const some = all.filter((e) => { const t = flat(e.title).toLowerCase(); return !titles.has(t) && titles.add(t); }).slice(0, MOST.calendar);      // "1:1 with Priya" every week is one thing
    return some.map((e, i) => {
      const near = Boolean(e.near), when = whenOf(e, env), where = whereOf(e, env.say), sep = env.zh ? '，' : ', ', title = env.asked.do === 'next' ? [] : [q(e.title)], today = env.clock.day(e.start) === env.today || whole(e);
      const say = (w) => [w, ...title, ...(where ? [where] : [])].join(sep);      // the time first: a long title is cut, never that
      return {
        near, ...(got.sample ? { sample: true } : {}), icon: 'calendar', row: env.say.rowEvent, line: `${when}${sep}${q(e.title)}`, head: got.sample ? env.say.sampleCalendar(when) : env.say.inCalendar(when), text: clean(`${flat(e.title)}${flat(e.where) ? `\n${flat(e.where)}` : ''}`),
        ...(i ? {} : { top: true, sub: say(when), ...(whole(e) || !today && e.start - env.now > 60 * MIN ? {} : { start: e.start, live: say(env.say.soon), on: say(env.say.now) }) }),
      };
    });
  },
};
const TODOS = {
  id: 'todos', service: true,
  there: (env) => open(env, todoLists(connected(env)), theLists(env)),
  /** Whole, as it is: the service is not told what is looked for. */
  async read(env, signal) {
    const c = connected(env), from = await switchedOn(c, theLists(env), 'todos', signal), all = await Promise.allSettled(from.map(async (x) => (await c.call(x.id, 'todos', {}, { signal, encrypted: env.ctx.encrypted })).data?.todos ?? []));
    if (all.every((r) => r.status === 'rejected')) throw all[0].reason;
    return { todos: all.flatMap((r) => r.value ?? []).filter((t) => t && !t.done && flat(t.text)), sample: from[0].kind === 'example', silent: from.filter((_, i) => all[i].status === 'rejected').map((x) => x.name) };
  },
  finds({ todos, sample }, env) {
    const { say, zh, today } = env, on = sample ? say.sampleList : say.onList;
    const fit = best(todos, (t) => t.text, env).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
    const out = fit.slice(0, MOST.todos).map((t) => {
      const due = /^\d{4}-\d\d-\d\d$/.test(t.due) ? (t.due < today ? say.wasDue(dayWord(t.due, env, { past: true })) : say.due(dayWord(t.due, env))) : '', more = due ? `${zh ? '，' : ', '}${due}` : '';
      return { near: t.near, ...(sample ? { sample: true } : {}), icon: 'check', row: say.rowTodo, line: `${q(t.text)}${more}`, head: `${on}${more}`, text: clean(t.text) };
    });
    return Object.assign(out, { left: fit.length - out.length });
  },
};
const NOTES = {
  id: 'notes',
  there(env) { if (!may(env, 'own:notes')) return 'shut'; env.kept = readKept(env.ctx.folder); return !env.kept.on || !env.kept.items.some((i) => i.kind === 'said') ? 'no' : env.kept.encryptedOnly && !env.ctx.encrypted ? 'hidden' : 'yes'; },
  read: (env) => env.kept.items.filter((i) => i.kind === 'said'),
  finds(items, env) {
    const fit = best(items, (i) => clean(i.text), env).sort((a, b) => b.at - a.at);
    const out = fit.slice(0, MOST.notes).map((i) => ({ near: i.near, icon: 'pin', row: env.say.rowNote, line: q(i.text), head: env.say.noted(dayWord(env.clock.day(i.at), env, { past: true })), text: clean(i.text) }));
    return Object.assign(out, { left: fit.length - out.length });
  },
};
const PAPERS = {
  id: 'papers',
  there: (env) => (!may(env, 'own:papers') ? 'shut' : listPapers(env.ctx).some((p) => p.kind !== 'damaged') ? 'yes' : 'no'),
  read: () => null,                        // they are read where they are looked through
  async finds(_, env) {
    for (const level of [2, 1]) {
      const got = new Map();
      for (const word of env.want.words) for (const s of await sentencesWith(env.ctx, word, (t) => env.want.level(t) === level, MOST.papers)) got.set(`${s.id} ${s.text}`, s);
      if (got.size) return [...got.values()].slice(0, MOST.papers).map((s) => ({ near: level < 2, icon: 'list', row: env.say.rowPaper, paper: true, line: q(s.text), head: `${q(s.name.replace(/\.(?:pdf|docx?|txt|md|rtf|odt|html?)$/i, ''))}${s.page ? env.say.page(s.page) : ''}`, text: clean(s.text) }));
    }
    return [];
  },
};
const PLACES = [CALENDAR, TODOS, NOTES, PAPERS];

/** The places a brief may look in, in the order they are shown. This one list decides: what is not in it is not read, not
 *  searched and not named. While Work IQ is on, only what is kept on this computer; Work IQ itself is never one. */
export function sourcesFor(ctx) {
  return PLACES.filter((p) => !(p.service && ctx.cfg?.workIq));
}

// ---- looking ----------------------------------------------------------------------------------
/** What comes of this within three seconds; fails when nothing does. It gets a signal, and one that ignores it is not waited for. */
async function within(how, cancel) {
  const time = inTime(WAIT_MS, cancel);
  try {
    return await Promise.race([Promise.resolve().then(() => how(time.signal)), new Promise((_, no) => {
      const stop = () => no(new Error('It took too long.'));
      if (time.signal.aborted) stop(); else time.signal.addEventListener('abort', stop, { once: true });
    })]);
  } finally { time.over(); }
}
const newId = () => crypto.randomBytes(8).toString('hex');

/** Begins to look in all places at once. */
function begin(asked, ctx, sources, simple, clockNow, mayUse) {
  const now = clockNow(), zh = Boolean(ctx.zh), clock = wallClock(ctx.zone), env = { ctx, mayUse, asked, now, zh, clock, today: clock.day(now), hour12: ctx.hour12, say: zh ? SAY.zh : SAY.en, simple, want: asked.do === 'about' ? wantAbout(asked.about) : null, next: null };
  const job = { id: newId(), env, now: clockNow, encrypted: Boolean(ctx.encrypted), until: now + KEEP_MS, places: [], items: [], came: [], big: '', under: '', title: big(clean(asked.about)), over: false, done: false, held: [], rows: [], left: 0, close: false };
  let known, first;
  const meeting = new Promise((r) => { known = (yes) => { if (!yes) { job.over = true; first(); } r(yes); }; });     // what the others are compared with is known: at once, or with the calendar
  job.first = new Promise((r) => { first = r; });
  if (asked.do === 'about') known(true);
  job.places = sources.map((place) => {
    const p = { id: place.id, state: 'looking', data: null, order: PLACES.findIndex((x) => x.id === place.id) };
    try { const there = place.there(env); if (there !== 'yes') p.state = there; } catch { p.state = 'silent'; }
    return { ...p, place };
  });
  if (asked.do === 'next' && !job.places.some((p) => p.id === 'calendar' && p.state === 'looking')) known(false);
  job.all = Promise.all(job.places.filter((p) => p.state === 'looking').map(async (p) => {
    try {
      p.data = await within((signal) => p.place.read(env, signal), ctx.cancel);
      if (p.id === 'calendar' && asked.do === 'next') known(nextOne(job, p.data));
      if (!await meeting) { p.state = 'done'; return; }
      const found = await within(() => p.place.finds(p.data, env));
      p.data = p.data && { sample: p.data.sample, old: p.data.old, more: p.data.more, silent: p.data.silent };      // only what was found is held
      if (p.id === 'notes') env.kept = null;
      p.state = 'done';
      if (found.length) { job.came.push({ order: p.order, found }); job.left += found.left ?? 0; if (found.some((f) => !f.near)) first(); }
    } catch (e) {
      p.state = e.code === 'off' ? 'off' : 'silent';                       // switched off under Connectors: as if it was not there
      if (p.id === 'calendar' && asked.do === 'next') known(false);
    }
  })).then(() => { job.done = true; first(); });
  return job;
}
/** The meeting to get ready for. False when there is none within a day: then that is all there is to say. */
function nextOne(job, { events }) {
  const { env } = job, { say, now } = env, e = events.find((x) => !whole(x) && x.start > now - LATE && x.end >= now);
  if (!e) { job.big = say.never; return false; }
  if (e.start - now > DAY) { job.big = say.until24(whenOf(e, env), q(shorter(e.title, 80))); return false; }
  env.next = e; env.want = wantFor(env.simple(flat(e.title))); job.title = flat(e.title) ? q(e.title) : big(say.rowEvent);
  return true;
}

/** Only CanUEven's own words change into the wearer's characters; what is quoted stays as it was written. */
async function said(text, { ctx, zh }) {
  if (!text) return '';
  const parts = text.split(new RegExp(`(${FROM}[^${TO}]*${TO})`));
  const traditional = zh && await ctx.script('这') !== '这', own = async (p) => { const t = await ctx.script(p); return traditional ? t.replace(/“/g, '「').replace(/”/g, '」') : t; };
  return (await Promise.all(parts.map((p) => (p.startsWith(FROM) ? p.slice(1, -1) : zh && p ? own(p) : p)))).join('');
}
/** The brief as it stands, for the glasses. What has a place keeps it: what comes later is put behind. */
async function view(job) {
  const { env } = job, { say, zh } = env, came = job.came.splice(0).sort((a, b) => a.order - b.order).flatMap((c) => c.found);
  const done = job.done || job.over;
  // a name one letter off waits until every place has answered: with the very name anywhere, it is somebody else
  job.items.push(...came.filter((x) => !x.near)); job.held.push(...came.filter((x) => x.near));
  if (done) { const off = job.held.splice(0); if (!job.items.length && off.length) { job.items.push(...off); job.close = true; } }
  const places = job.over ? job.places.filter((p) => p.id === 'calendar') : job.places;       // over: no meeting to compare the others with
  const names = (state, short) => places.filter((p) => p.state === state).map((p) => (short && p.id === 'todos' ? say.todosShort : say[p.id])), hidden = names('hidden'), silent = names('silent'), looking = names('looking');
  const calendar = job.places.find((p) => p.id === 'calendar')?.data, one = [...(calendar?.silent ?? []), ...(places.find((p) => p.id === 'todos')?.data?.silent ?? [])];
  const top = job.items.find((i) => i.top), rows = job.rows;
  // only what is shown can be made up, and the line never stands for the wearer's own note: beside it, it names what it means
  const made = job.items.filter((i) => i.sample), meeting = env.asked.do === 'next' && calendar?.sample;
  const sample = !made.length && !meeting ? '' : made.length === job.items.length ? say.sample : say.sampleOf(list([...new Set(meeting && !made.length ? [say.calendar] : made.map((i) => say[i.icon === 'calendar' ? 'calendar' : 'todos']))], zh));
  for (const each of [true, false]) for (const [i, x] of job.items.entries()) {      // first one of each kind, so that to-dos do not crowd out the notes
    if (!x.top && rows.length < ROWS && !rows.includes(i) && !rows.some((r) => (each || x.paper) && job.items[r].icon === x.icon)) rows.push(i);
  }
  const more = job.items.length - rows.length - (top ? 1 : 0) + job.left;
  const notes = [
    // "my meeting with Priya" with the calendar switched off: said, or the meeting is left out without a word
    ...(env.asked.do === 'about' && /\b(?:meeting|appointment|call|calendar)\b|会议|會議|开会|開會|日历|日曆|约会|約會/iu.test(env.ctx.text ?? '') && job.big !== say.allShut && job.places.some((p) => p.id === 'calendar' && p.state === 'shut') ? [say.calendarOff] : []),
    ...(job.close ? [say.close] : []), ...(looking.length ? [say.looking(list(looking, zh))] : []), ...(silent.length || one.length ? [say.silent(list([...silent, ...one.map(q)], zh))] : []),
    ...(hidden.length ? [say.hidden(list(hidden, zh), hidden.length > 1 || hidden[0] === say.notes)] : []), ...(calendar?.more && !top ? [say.part] : []), ...(calendar?.old ? [say.old(timeWord(env.now - calendar.old * MIN, env))] : []), ...(sample ? [sample] : []),
  ];
  let { big: large, under } = job;
  if (done && !job.items.length && !large) {
    const usable = job.places.filter((p) => !['no', 'off', 'shut'].includes(p.state)), hint = !usable.length && ['calendar', 'notes'].every((id) => job.places.some((p) => p.id === id));
    if (env.asked.do === 'next') large = { silent: say.noCalendar, off: say.offCalendar, shut: say.shutCalendar, hidden: say.hidden(say.calendar, false) }[job.places.find((p) => p.id === 'calendar')?.state] ?? say.connect;
    else { large = hint ? (job.places.some((p) => p.state === 'shut' && ['calendar', 'notes'].includes(p.id)) ? say.allShut : say.connect) : say.none(job.title); const l = names('done', true); under = l.length ? say.searched(list(l, zh).replace(' and ', ', ').replace('和', '、')) : ''; }
  }
  const words = (t) => said(t, env);
  return {
    id: job.id, done, title: await words(job.title), big: await words(large), under: await words(under), notes: await words(notes.filter((n) => !large || (n !== large && n !== say.silent(say.calendar) || env.asked.do === 'about')).join(zh ? '' : ' ')),
    sub: await words(top?.sub ?? ''), live: await words(top?.live ?? ''), on: await words(top?.on ?? ''), ...(top?.start ? { startsIn: top.start - job.now() } : {}),
    items: await Promise.all(job.items.map(async (i) => ({ icon: i.icon, row: await words(i.row), line: await words(i.line), head: await words(i.head), text: i.text, ...(i.top ? { top: true } : {}) }))), rows, more: more > 0 ? await words(say.more(more)) : '',
  };
}
/** The same as text, for the phone: every line with where it stands. */
function asText(v, zh) {
  if (v.big) return [v.big, v.under, v.notes].filter(Boolean).join('\n');
  const minutes = v.startsIn === undefined ? null : Math.ceil(v.startsIn / MIN), sub = minutes === null || minutes > 60 ? v.sub : minutes > 0 ? v.live.replace(LEFT_MIN, minutes) : v.on;
  const lines = v.items.filter((i) => !i.top).slice(0, 12).map((i) => `- ${shorter(i.text, 300)}${zh ? `（${i.head}）` : ` (${i.head})`}`);
  return [[v.title, sub].filter(Boolean).join('\n'), lines.join('\n'), v.notes].filter(Boolean).join('\n\n');
}

/** sources: which places may be looked in (sourcesFor). now: the clock, for the checks. */
export function makeBrief({ sources = sourcesFor, now = Date.now, mayUse = switches?.mayUse ?? (() => () => true) } = {}) {
  const jobs = new Map();                  // id -> what was found, for the page that shows it
  const drop = () => { for (const [id, j] of jobs) if (j.until < now()) jobs.delete(id); };
  function hold(job) {
    drop();
    while (jobs.size >= 3) jobs.delete(jobs.keys().next().value);
    jobs.set(job.id, job);
    setTimeout(drop, KEEP_MS + 1000).unref();
  }
  /** Looks, and comes back as soon as the first place has found something (all: when every place is through). */
  async function look(asked, ctx, all) {
    const job = begin(asked, ctx, sources(ctx), await toSimple(), now, mayUse);
    await (all ? job.all : Promise.race([job.all, job.first.then(() => new Promise((r) => { setTimeout(r, TOGETHER_MS); }))]));
    return job;
  }
  const none = (job) => job.done && !job.items.length && !job.came.length;
  /** "Only over an encrypted connection" can be ticked after a brief was made: asked again of every place it looked in. */
  const shut = (job, ctx) => job.places.some((p) => { try { return !['no', 'shut', 'off', 'hidden'].includes(p.state) && p.place.there({ ctx, mayUse: job.env.mayUse }) === 'hidden'; } catch { return true; } });

  return {
    name: 'brief',
    quiet: true,                             // its sentences stay out of the log, also with LOG_TEXT=1
    group: 'mine',
    says(ctx) {
      const there = usable(ctx, sources(ctx), mayUse), about = { en: 'Quoted from your own things, without the AI.', zh: '原句来自你自己的东西，不经过 AI。' };
      return [...(there.includes('calendar') ? [{ en: 'Brief me', zh: '帮我准备下一个会议', command: true, about }] : []), ...(there.length ? [{ en: 'Brief me on Priya', zh: '说说小陈的事', about }] : [])];
    },
    /** "Brief me" is about the next meeting, so its example needs a calendar. */
    lacks: (ctx) => (usable(ctx, sources(ctx), mayUse).includes('calendar') ? [] : ['brief']),
    held() { drop(); return jobs.size ? { en: 'In memory: the last brief you asked for.', zh: '内存里：你上次要的简报。', memory: true, gone: { en: 'The brief is gone too.', zh: '简报也清除了。' }, questions: 0 } : null; },
    /** When only the idle time ran out, what the page is about to fetch stays its few seconds. */
    forget(why) { for (const [id, j] of jobs) if (why === 'idle' && !j.fetched) j.until = Math.min(j.until, now() + FETCHED_MS); else jobs.delete(id); },

    async match(text, ctx) {
      const asked = briefRequest(isChinese(text) ? (await toSimple())(text) : text);
      if (!asked) return null;
      const places = sources(ctx);
      // "my next meeting" without a calendar that may be looked in: with Work IQ on, that is a question for Work IQ
      if (asked.do === 'next') return places.some((p) => p.id === 'calendar') ? asked : null;
      if (!places.length || forConnect(text, ctx)) return null;
      if (await appsHold(asked.about, text, ctx)) return null;                 // the assistant looks in all of them together
      const job = await look(asked, ctx, !ctx.tools);
      if (none(job)) {
        // An AI must not make a person up. Work IQ does not: it looks her up at work.
        if (!surely(asked.about) || /\b(?:on|about|for) (?:the|an?) /i.test(text) || ctx.cfg?.workIq || ctx.cancel?.aborted) return null;
        job.title = clean(asked.about);
      }
      return { ...asked, job };
    },
    async run(asked, ctx) {
      const job = asked.job ?? await look(asked, ctx, !ctx.tools), v = await view(job);
      if (!v.done) hold(job);                                              // the page asks for the rest; with nothing to come nothing is held
      return { reply: asText(v, ctx.zh), tool: { kind: 'brief', ...v } };
    },
    phone: {
      /** What has come since. The words are those of the question: this request does not know its language or its clock. */
      'GET brief-more': async (ctx, { query }) => {
        drop();
        const job = jobs.get(String(query.get('id') ?? ''));
        if (!job || (!ctx.encrypted && (job.encrypted || shut(job, ctx)))) return { gone: true };
        const v = await view(job);
        if (v.done && !job.fetched) { job.fetched = true; job.until = Math.min(job.until, now() + FETCHED_MS); setTimeout(drop, FETCHED_MS + 100).unref(); }
        return v;
      },
    },
  };
}
/** The places that have something to look in, whatever is in them. */
function usable(ctx, places, mayUse) {
  const env = { ctx, mayUse };
  return places.filter((p) => { try { return !['no', 'shut'].includes(p.there(env)); } catch { return false; } }).map((p) => p.id);
}
/** "What do I have about Lisbon?" when an app holds something of it: a brief does not look in apps, so it is not for here. */
async function appsHold(about, text, ctx) {
  if (!switches) return false;
  try {
    const [{ asksEverywhere }, { ownThings }] = await Promise.all([import('../assistant/index.mjs'), import('../assistant/things.mjs')]);
    if (!await asksEverywhere(text, ctx)) return false;
    for (const w of await ownThings(about, ctx, switches.mayUse(ctx.folder))) if (w.of.kind === 'app' && await w.go()) return true;
  } catch { /* what an app kept cannot be read: the brief says what the rest has */ }
  return false;
}
/** A sentence for a service by its name, the calendar or free times: not looked up here first, or it would be looked up twice. */
function forConnect(text, ctx) {
  if (calendarRequest(text) || slotsRequest(text)) return true;
  try {
    const all = connectorsFor(ctx.folder).list(), words = ` ${fold(text).replace(/[^\p{L}\p{N}]+|(?<=\p{Script=Han})(?=[^\p{Script=Han}])|(?<=[^\p{Script=Han}])(?=\p{Script=Han})/gu, ' ')} `;
    if (all.some((x) => !['calendar', 'example'].includes(x.kind) && words.includes(` ${fold(x.name).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `))) return true;       // wherever in the sentence it stands
    return Boolean(namedCalendar(text, all.filter((x) => x.kind === 'calendar')) ?? namedRequest(text, all.filter((x) => x.kind !== 'calendar').map(({ id, name }) => ({ id, name }))));
  } catch { return false; }
}

export default makeBrief();
