// A question somebody else asked aloud, and the sentence of the owner's papers that answers it. find.mjs
// does the looking; this file decides whether what it found may be shown. The bar is higher than for a
// question the owner put to the papers: nobody asked them this time, and a wrong sentence shown in a
// meeting is worse than none. In doubt the answer is: nothing. It is all counting words on this
// computer, without a model. test/overheard.test.mjs has the numbers it was tuned to, and those of a
// second set it was not tuned to.
//
// Three things have to hold: a paper can know the answer at all (not "when are you coming?"), the
// sentence has the kind of thing that is asked for (a month for "which month", a name for "who is"),
// and nearly all of what is asked about stands in it, its heading or the paper's name.
import { find, stem, wordsOf } from './find.mjs';

const plain = (s) => s.replace(/[’‘]/g, "'").replace(/\s+/g, ' ');
const HAN = /[\u3400-\u9fff]/;

// ---- the question without the talk around it ------------------------------------------------
const WHO = '(?:you|u|ya|we|anyone|anybody|someone|somebody|any of you|one of you|either of you)', BY_THE_WAY = '(?:(?:guys|all|still|happen to|perhaps|maybe|actually|even|also|quickly|just|please|by any chance|ever) )*';
const AROUND = new RegExp([
  `\\b(?:do|does|did|would|can|could|will|might) ${WHO} ${BY_THE_WAY}(?:know|remember|recall|tell (?:me|us|everyone)|remind (?:me|us)|say|check|look up|confirm|find out|have (?:any|an) idea|see)\\b(?: again)?`,
  `\\b${WHO} (?:remember|know|recall)\\b`, "\\b(?:any idea|no idea|remind me|tell me|let me know|help me out|refresh my memory|(?:just )?a? ?quick (?:question|one)|one (?:more|last) thing|i forgot|i forget|i keep forgetting|i(?: was|'m| am) wondering|i wonder|(?:i|we) (?:can't|cannot|don't|do not|never) (?:remember|recall|know))\\b",
  "\\b(?:(?:what )?(?:does|did) it say|what do we have written down|what(?:'s| is| was) (?:it|that) again|off the top of your head|by any chance|by the way|these days|or was that .*|or does that .*)",
].join('|'), 'gi');
const AROUND_ZH = new RegExp([
  '(?:你们|你|您|大家|有没有人|有人|谁)(?:还|有没有|能不能|可不可以|能|可以|有)*(?:记不记得|记得|知不知道|知道|清不清楚|清楚|告诉我|提醒我|提醒|印象|帮我看|帮忙看|帮我查|帮我确认|查|确认)(?:一下|下|过)?吗?',
  '(?:提醒|告诉)我(?:一下)?', '我(?:忘了|忘记了|不记得了|想不起来了|想知道|想问)(?:一下)?', '请问|想问一下|问一下|顺便问|等一下|那个|对了|到底|大概|当时|来着|一共|总共|究竟|其实|就是|话说',
].join('|'), 'gu');
// "Hey Marcus, " and "Sorry, " before it
const CALLED = /^\s*(?:(?:(?:hey|hi|ok|okay|so|um|uh|well|wait|sorry|and|but|now|oh|right|listen|look|actually)\b[\s,.]*)|(?:\p{Lu}\p{Ll}+,\s+))+/iu;
// what only a person can answer: what they do, did, want or have. "You" in "do you have to give notice" is anybody
const ANYBODY = '(?: (?:have to|need to|must|are allowed|are supposed|are entitled|can|may|get|want to)\\b|\'re\\b)';
const PERSONAL = new RegExp([
  `(?<!\\b(?:if|once|when) )\\byou\\b(?!${ANYBODY})`, `\\b(?:are|were|did|will|would|could|have|had) you\\b`, '\\byour(?:s|self)?\\b', '\\b(?:he|she|him|his|her|hers)\\b',
  '\\bdid (?!(?:we|they) (?:agree|say|settle|decide|set|write|put|sign)\\b)', '\\b(?:today|tomorrow|tonight|yesterday|right now|this (?:morning|afternoon|evening|week|weekend)|(?:last|next) (?:night|week|weekend|month|year|(?:mon|tues|wednes|thurs|fri|satur|sun)day))\\b',
].join('|'), 'i');
const PERSONAL_ZH = /你|您|他(?!们)|她|昨天|今天|明天|后天|昨晚|今晚|刚才|[这上下]个?(?:周|星期|礼拜)|[上下]个月|周末|[过了]吗|了没/u;
/** What is asked for, or '' when no paper can know it. */
export function coreOf(said, simple = (t) => t) {
  const zh = HAN.test(said), rest = zh ? simple(said).replace(AROUND_ZH, ' ') : plain(said).replace(AROUND, ' ').replace(CALLED, '');
  return (zh ? PERSONAL_ZH : PERSONAL).test(rest) ? '' : rest.replace(/^[\s,，、.]+/u, '').trim();
}

// ---- how people say it and how papers write it -------------------------------------------------
// Everyday turns whose single words would look for something else
const TURNS = [
  [/\bhow much notice\b.{0,30}\bgive\b|\bgiv(?:e|ing) (?:\w+ ){0,2}notice\b/gi, '$& end'],
  [/\b(?:run|runs|running|ran) out\b|\bcomes? to an end\b/gi, 'end expire'], [/\bmov(?:e|es|ing) out\b/gi, 'vacate'], [/\bup ?front\b|\bin advance\b/gi, 'advance'], [/\bmoney off\b/gi, 'discount'], [/\bcall(?:ed|ing)? off\b/gi, 'cancel'],
  [/\b(?:get|gets|got|getting) rid of\b|\btak(?:e|es|ing) (.{0,30}?) ?away\b/gi, 'removal $1'], [/\b(?:turn|turns|show|shows) up\b/gi, 'deliver'], [/\bdays? off\b|\btime off\b/gi, 'holiday'], [/\bpass(?:ed)? away\b|\bdied\b/gi, 'death bereavement'],
  [/\bwork(?:ing)? from home\b|\bhome office\b/gi, 'work home remote'], [/\bhand(?:ed|ing)? in\b|\bturn(?:ed|ing)? in\b/gi, 'submit'], [/\bput(?:ting)? up\b/gi, 'install'], [/\bget(?:ting)? paid\b/gi, 'salary paid'], [/\b(?:carry|carried|take|bring) (?:over|across)\b/gi, 'carry'], [/\bbreaks? down\b|\bpack(?:s|ed) up\b/gi, 'broken'],
  [/\brent out\b/gi, 'sublet'], [/\bbank holidays?\b/gi, 'public holiday'], [/\bfull pay\b/gi, 'full pay'], [/\bsign(?:ed|ing)? off\b/gi, 'approve'], [/\bget (?:my|our|the|his|her) money back\b/gi, 'refund'], [/\bextra hours\b/gi, 'overtime'],
];
const TURNS_ZH = [[/房租/gu, '租金'], [/养(?=[猫狗宠])/gu, '饲养 '], [/猫|狗/gu, '宠物'], [/电动车|电瓶车/gu, '电动自行车'], [/(?<![维装])修(?![理改正])/gu, '维修'], [/退房|搬走|搬出/gu, '退租'], [/到期|到什么时候为止/gu, '届满'], [/坏了|出故障/gu, '损坏'], [/涨(?:价|租|多少)?/gu, '上调'], [/打孔|钻洞|打洞/gu, '钻孔'], [/加班费/gu, '加班'], [/(?:一|每)个?(?:月|年|天|次|周)|几[天晚次个]|要是|如果|能不能|可不可以|是不是|多久|之内|以内|还是|以后|之后|的话|自己|我们|他们|可以|一般|等等|告诉|东西|时候|推到|规定|最多|最少|最晚|至少|现在|公寓里|一[张个次份](?!月)|啊|呀|哦|嘛/gu, ' ']];
// Other words for the same thing, besides those in find.mjs
const SAME = `guarantee warranty; fix repair maintain mend service; office premise; dog cat pet animal; car vehicle; cap limit exceed maximum more; permission consent approval permit allow; sign signage; interest; staff employee; probation trial; receipt expense voucher; technician engineer; lift elevator
  hotel accommodation overnight; flight plane air; train rail; taxi cab; meal food lunch dinner subsistence; broken fault defect faulty damage; laptop computer notebook; insurer insurance; excess deductible; invoice bill; interval frequency often; attendee participant; venue hall; delay late; doctor medical physician; certificate note
  present gift; pension retirement; paint repaint; record recording; recommend referral refer; discount reduction; total sum price; yearly annual annually year; monthly month; weekly week; daily day; cancel cancellation withdraw; expire expiry end; vacate handed; deliver delivery; submit hand claim; death bereavement; overtime extra; training course session; wedding marriage; children child; reachable reached; lose lost; door entrance; raise increase; gear equipment device; weight load; contract agreement lease; run last; removal removed remove; bonus reward; hire hired; ship delivery; phone telephone; ask request; sit withhold; guest visitor; wall partition alteration; pick collect; rubbish refuse; walk enter; fitter installation`
  .split(/;|\n/).map((g) => g.trim().split(/\s+/).map((w) => stem(w)));
const SAME_ZH = '年假 特休 特别休假; 薪水 薪资 工资; 上课 课程 进修; 奖金 奖励; 介绍 推荐; 离职 辞职 解除; 电动车 电动自行车; 晚上 每晚; 识别证 门禁; 掉 遗失 丢失; 丢 遗失; 弄丢 遗失; 不见 遗失; 请假 休假; 在家 远距 远程; 办公 工作; 维修 报修 修理; 最多 不得 上限 为限; 朋友 第三人; 房东 甲方 出租; 租客 乙方 承租; 押金 保证金; 交 付 支付 缴纳; 客人 访客; 转租 转借; 暖气 取暖 供暖; 水电 水费 电费; 车位 停车; 婚假 结婚; 产假 生育; 报销 费用; 密码 口令; 加班 延长; 试用 试用期; 迟交 逾期 拖欠; 罚 违约金; 宽带 网络; 保险 投保; 赔 赔偿; 发票 单据'.split(';').map((g) => g.trim().split(' '));
const more = (word) => (HAN.test(word) ? SAME_ZH.filter((g) => g.includes(word)).flatMap((g) => g.filter((x) => x.length > 1).flatMap(wordsOf)) : SAME.filter((g) => g.includes(word)).flat());
// Chinese is written without spaces, and find.mjs looks for pairs of characters: pairs of two half words would be missed in
// every paper. Without the words of the language in this Node.js the pairs stay, and less is found.
const split = (() => { try { return new Intl.Segmenter('zh', { granularity: 'word' }); } catch { return null; } })();
const inWords = (s) => (split ? [...split.segment(s)].map((x) => x.segment).filter((x) => [...x].length > 1 || /[车税\d]/u.test(x)).join(' ') : s);
const inPaperWords = (core) => { const zh = HAN.test(core), turned = (zh ? TURNS_ZH : TURNS).reduce((s, [says, writes]) => s.replace(says, writes), core); return zh ? inWords(turned) : turned; };

// ---- the kind of thing that is asked for ---------------------------------------------------------
const NUMBER = "(?:\\d[\\d,.]*|(?:(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[ -]?)?(?:one|two|three|four|five|six|seven|eight|nine)|ten|eleven|twelve|(?:thir|four|fif|six|seven|eigh|nine)teen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|(?:a |one )?hundred)";
const ZN = '[\\d一二两兩三四五六七八九十百千万萬半]+', MONTHS = '(?:January|February|March|April|May|June|July|August|September|October|November|December)', DAYS = '(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day';
const UNIT = (u) => `${NUMBER}(?: (?:calendar|working|business|full|consecutive))?[ -]${u}`;
const LENGTH = new RegExp(`\\b${UNIT('(?:minutes?|hours?|days?|weeks?|months?|years?)')}\\b|${ZN}\\s*(?:个|個)?\\s*(?:工作)?(?:分钟|分鐘|小时|小時|天|日|周|週|星期|月|年)`, 'i');
const MONEY = new RegExp(`[€$£¥₹]\\s?\\d|\\d\\s?(?:€|£|\\$|%)|\\b(?:EUR|USD|GBP|CNY|RMB) ?\\d|\\b${UNIT('(?:per cent|percent|euros?|dollars?|pounds?|pence|cents?|yuan)')}\\b|\\bmonths?['’]? (?:rent|salary|pay)\\b|free of charge|no charge|${ZN}\\s*(?:元|块|塊|美元|欧元|歐元)|[百万千]分之|免费|免費`, 'i');
const CLOCK = `\\b\\d{1,2}(?:[.:]\\d{2})? ?[ap]\\.?m\\b|\\b\\d{1,2}[:.]\\d{2}\\b|\\bnoon\\b|\\bmidnight\\b|${ZN}\\s*[点點时時]`;
const DATE = `\\b${MONTHS}\\b|\\b${DAYS}s?\\b|\\b\\d{1,2}(?:st|nd|rd|th)\\b|\\b\\d{4}-\\d\\d|\\b(?:first|last) (?:working )?day\\b|${ZN}\\s*[月日号號]|星期[一二三四五六日天]|[周週][一二三四五六日]`;
const NAME = /\p{Lu}\p{Ll}+ \p{Lu}\p{Ll}+/u, PARTY = /\b(?:landlord|tenant|company|manager|team|supplier|customer|client|contractor|employer|employee|department|office|provider|insurer|organi[sz]er|treasurer|chair)\b|甲方|乙方|公司|主管|经理|經理|部门|部門|人事|财务|財務|出租|承租/i;
// what is asked, and what the sentence then has to have; the first that fits holds. null: it cannot be told whether a sentence says it
const KINDS = [
  [/\bhow much (?:\w+ )?notice\b|\bnotice period\b|\bhow (?:long|many \w+) .{0,20}\bnotice\b/i, new RegExp(`(?:${LENGTH.source})(?:['’]s?)?(?: \\w+){0,2} notice\\b|\\bnotice\\b(?: period)?(?: \\w+){0,4} (?:${LENGTH.source})`, 'i')],
  [/\b(?:which|what) months?\b|哪(?:个|個|几个|幾個)?月/i, new RegExp(`\\b${MONTHS}\\b|${ZN}\\s*月`)],
  [/\bwhat time\b|几点|幾點/i, new RegExp(CLOCK, 'i')],
  [/\bhow often\b|\bhow many times\b|多久.{0,3}一次|几次|幾次/i, /\b(?:once|twice|every|each|daily|weekly|monthly|quarterly|yearly|annually|times)\b|每|次/i],
  [/\bhow (?:long|quickly|fast|soon|early|late)\b|\bhow much (?:time|notice|warning)\b|\bhow far (?:in advance|ahead)\b|提前多|多久|多长时间|多長時間|多快/i, LENGTH],
  [/\bhow many (days|weeks|months|years|hours|minutes)\b|几(?:天|个月|年|个小时|周)|幾(?:天|個月|年|個小時|週)|多少天/i, LENGTH],
  [/\bhow (?:much|big|high|large|low)\b(?=.*\b(?:deposit|rent|fee|fine|budget|price|excess|bonus|cost|salary|allowance|discount)\b)/i, MONEY],
  [/\bhow much\b(?! (?:weight|space|luggage))|\b(?:cost|costs|price|charge|fee|fine)\b|\bwhat (?:do|does|are|is) .{0,30}\b(?:pay|paying|earn|rent|deposit|excess|budget|limit)\b|多少钱|多少錢|租金.*多少|多少.*(?:费|費|钱|錢)|(?:费|費|金|价|價)[^？?]{0,6}多少/i, MONEY],
  [/\b(?:when|which day|what date)\b.*\b(?:end|ends|expires?|start|starts|begins?)\b|(?:届满|到期|开始|结束|開始|結束).*(?:什么时候|哪天|几号)|(?:什么时候|哪天|几号).*(?:届满|到期|开始|结束)|(?:合同|租约|保险).*(?:届满|为止)/i, new RegExp(DATE, 'i')],
  [/\bwhen\b|\bwhat (?:date|day)\b|\bwhich day\b|\b(?:until|till|by|up to|from) (?:what|when|which)\b|\bdeadline\b|什么时候|什麼時候|哪天|何时|何時|几号|幾號|截止/i, new RegExp(`${DATE}|${CLOCK}|${LENGTH.source}`, 'i')],
  [/\bhow (?:many|big|large|heavy|high|tall|wide|loud|hot|cold|old)\b|\bhow much (?:weight|space|luggage)\b|\bwhat (?:number|percentage|temperature|size)\b|多少|几[个個人位份张張]|幾[個人位份張]|多[大高重宽寬]|百分之几/i, new RegExp(`\\b${NUMBER}\\b|${ZN}`, 'i')],
  [/\bwho(?:'s| is| are| was)\b(?! (?:responsible|allowed|entitled|in charge|liable|paying|supposed))|\bwhose\b|\bwhat(?:'s| is) the name\b|叫什么|叫什麼|(?:是|找)(?:谁|誰)/i, NAME],
  [/\bwho\b|谁|誰/i, new RegExp(`${NAME.source}|${PARTY.source}`, 'u')],
  [/\bwhat(?:'s| is| was| are)? (?:the |our )?(?:\w+ )?(?:limit|maximum|minimum|most|least|cap)\b/i, new RegExp(`${MONEY.source}|\\b${NUMBER}\\b`, 'i')],
  [/\bwhat(?:'s| is| was)? (?:the |our )?(?:\w+ )?(?:period|term)\b/i, LENGTH], [/\bwhat(?:'s| is| was)? (?:the |our )?(?:\w+ )?(?:total|sum|amount|interest|rate|share|discount)\b/i, MONEY],
  [/\bwhat (?:are|were) (?:the |our )?(?:\w+ )?(?:hours|times)\b/i, new RegExp(CLOCK, 'i')],
  [/\b(?:which|what)\b|什么|什麼|哪(?:个|個|家|种|種|位)|怎么|怎麼|怎样|怎樣/i, null],
  [/\b(?:which|what) (?:countries|people|companies|cities|brands?|colou?r|version|model)\b|\bwhy\b|为什么|為什麼|哪些|\bhow (?:do|does|did|can|should) (?:i|we|they|you)\b/i, null],
];
// "more than ten days late", "trips costing over £500": the number is a condition and answers nothing. "Not more than" does
const IF = new RegExp(`(?<!\\b(?:not|no|never|be) )\\b(?:more than|over|exceeding|exceeds?|above|longer than|less than|worth|below|under) (?:about |a )?(?:${MONEY.source}|${LENGTH.source}|${NUMBER})|(?:超过|超過|满|滿|不足|未满|未滿)${ZN}\\s*(?:个|個)?(?:工作)?(?:元|天|日|年|月|小时|小時|周|週)`, 'gi');
const CLAUSE = /^\s*(?:第[\d一二三四五六七八九十百]+[条條章节節]|\(?\d{1,3}(?:\.\d{1,3})*[.)]?(?=\s))/u;               // its own number is no answer either
const answers = (kind, text) => !kind || kind[1].test(text.replace(CLAUSE, ' ').replace(/(?:不得|不|未)(?:超过|超過)/gu, ' ').replace(IF, ' '));
const kindOf = (core) => KINDS.find(([asks]) => asks.test(core));

// ---- sure enough? ----------------------------------------------------------------------------------
const EMPTY = new Set('thing guy place question everyone somebody sorry wait listen look sure idea put turn happen work whole lot bit stuff actual big high fast quick wrong right limit even old new now still already just front count wait sorry join come go stay'.split(' ').map(stem));
// words of the asking itself: the kind of answer has taken care of them
const ASKING = new Set('cost price charge pay money much many long time date day number amount month week year hour'.split(' ').map(stem).concat(['多少', '费用', '最多', '最晚', '以前']));
export const BAR = { kind: 0.52, strange: 0.7, plain: 0.8, own: 0.3, plainOwn: 0.7, ahead: 0.1 };

const inARow = (all, a, b) => all.some((x, i) => x === a && all[i + 1] === b);
/** At most two places { name, page, key, ... }, the best first and the second out of another paper; [] in doubt.
 *  told: gets the numbers of the best place, for tuning. */
export function overheard(papers, said, { simple, bar = BAR, told } = {}) {
  const core = coreOf(String(said ?? ''), simple);
  if (!core) return [];
  const kind = kindOf(core), wants = inPaperWords(core);
  if (kind && !kind[1]) return [];
  const asked = wordsOf(simple ? simple(wants) : wants);
  const sized = find(papers, wants, { simple, more, why: true, enough: 0.15, most: 12 }).filter((p) => answers(kind, p.key)).map((p) => {
    const words = p.why.words.filter((w) => !EMPTY.has(w.word) && !(kind && ASKING.has(w.word))), all = words.reduce((n, w) => n + w.counts, 0) || 1, share = (of) => words.reduce((n, w) => n + of(w) * w.counts, 0) / all;
    const own = share((w) => w.own), has = share((w) => Math.max(w.own, w.head * 0.9, w.name, w.beside * 0.5)), telling = words.filter((w) => w.weight >= 0.5 && Math.max(w.own, w.head, w.name) >= 0.5);
    // "the building insurance" is not the "liability insurance": the word before a word that is there says which one is meant
    const other = p.why.words.some((w, i, all) => i + 1 < all.length && w.weight >= 1 && !ASKING.has(w.word) && !EMPTY.has(w.word) && Math.max(w.own, w.head, w.name) < 0.5 && all[i + 1].own >= 0.5 && inARow(asked, w.word, all[i + 1].word));
    // what the question is most about has to be there itself: the rarest of its words
    const main = words.reduce((a, w) => (!a || w.counts > a.counts * 1.02 ? w : a), null), about = main && Math.max(main.own, main.head, main.name) >= 0.5;
    const strange = words.some((w) => !w.df && w.weight >= 1);            // a word that is in none of the papers: they may be about something else
    const dense = telling.filter((w) => w.own >= 0.5).length / Math.max(6, p.key.length / (HAN.test(p.key) ? 3 : 7));      // "The probation period is four months" says it, a long clause only mentions it
    return { ...p, own, has, telling, other, about, strange, total: has + own * 0.35 + Math.min(dense, 0.5) * 0.6 };
  }).sort((a, b) => b.total - a.total);
  // the same clause in two papers: the one added last goes first (papers come newest first)
  const age = (p) => papers.findIndex((x) => x.id === p.id), twin = sized.find((p) => p.id !== sized[0].id && sized[0].total - p.total < 0.06 && age(p) < age(sized[0]));
  if (twin) sized.unshift(...sized.splice(sized.indexOf(twin), 1));
  const sure = (p) => p.about && !p.other && p.has >= (!kind ? bar.plain : p.strange ? bar.strange : bar.kind) && p.own >= (kind ? bar.own : bar.plainOwn) && p.telling.some((w) => Math.max(w.own, w.head) >= 0.5) && (p.telling.length >= 2 || (p.telling.length === 1 && p.telling[0].df <= 2));
  const [best] = sized, rival = best && sized.find((p) => p !== best && p.id === best.id);
  told?.({ core, wants, kind: Boolean(kind), sized });
  if (!best || !sure(best) || (rival && best.total - rival.total < bar.ahead)) return [];
  const other = sized.find((p) => p.id !== best.id && sure(p) && best.total - p.total < 0.25);
  return (other ? [best, other] : [best]).map((p) => ({ ...p, key: toItsEnd(papers.find((x) => x.id === p.id), p) }));
}
/** "Within 48 hours; a leak on the same day." is one thing said: what stands after the semicolon can turn it round, so it is shown too. */
function toItsEnd(paper, { at, key }) {
  let whole = key;
  for (let n = at + 1; /[;；]$/u.test(whole) && paper.all[n] && !paper.all[n].heading && whole.length < 600; n++) whole += (HAN.test(whole) ? '' : ' ') + paper.all[n].text;
  return whole;
}
