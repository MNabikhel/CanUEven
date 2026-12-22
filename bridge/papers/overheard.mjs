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
  `(?<!\\b(?:if|once|when) )\\byou\\b(?!${ANYBODY})`, `\\b(?:are|were|did|will|would|could|have|had) you\\b`, '\\byour(?:s|self)?\\b', '\\b(?:hear|see) (?:me|my|us)\\b', '\\b(?:he|she|him|his|her|hers)\\b',
  '\\bdid (?!(?:we|they) (?:agree|say|settle|decide|set|write|put|sign)\\b)', '\\b(?:today|tomorrow|tonight|yesterday|right now|this (?:morning|afternoon|evening|week|weekend)|(?:last|next) (?:night|week|weekend|month|year|(?:mon|tues|wednes|thurs|fri|satur|sun)day))\\b',
].join('|'), 'i');
// what happened once is in no rule: "when was the lift last repaired" is not "repairs within two days"
const ONCE = /\b(?:when|who|where|why|how (?:long|much|many|often|far|quickly))\b.{0,40}\b(?:was|were|has|have .{0,12}been)\b(?! (?:it|that) (?:again|two|three|four))|\blast (?:time|\w+ed|sent|held|done|seen)\b|\bso far\b/i, ONCE_ZH = /上次|上回|已经|曾经|了多少|了多久|了几/u;
const PERSONAL_ZH = /你|您|他(?!们)|她|昨天|今天|明天|后天|昨晚|今晚|刚才|[这上下]个?(?:周|星期|礼拜)|[上下]个月|周末|[过了]吗|了没/u;
// How a question begins. The speech models often write none of its question mark, least of all in a noisy room, and join it to
// the sentence before with a comma: "I'm booking for the fair, what's the limit for a hotel room, the cheap one is full."
const HELPS = "(?:is|are|was|were|do|does|did|can|could|will|would|should|shall|may|must|has|have|had)\\b(?:n't)?", OWNER = "(?:the|a|an|we|i|you|they|he|she|it|there|this|that|these|those|our|my|your|their|his|her|any|anyone|anybody|someone|somebody|everyone|all|\\p{Lu}\\p{Ll}+)\\b";
const WHICH = `(?:(?:up to|until|till|by|from|since|for|at|on|in|with) )?(?:(?:what|who|whom|when|where|why|how)(?:'s|'re|'ll|'d)\\b|(?:what|who|whom|when|where|why|how) (?!(?:i|we|you|he|she|it|they)\\b)(?:[a-z]+ )?${HELPS}|(?:what|which|whose) (?!(?:i|we|you|he|she|it|they|the|this|that)\\b)(?:[\\w-]+ ){1,3}${HELPS}|how (?:many|much|long|often|big|far|high|late|early|soon|old|large|quickly|fast|heavy)\\b(?! (?:i|we|you|he|she|it|they|the|this|that)\\b))`, WHETHER = `${HELPS} (?:even )?(?!(?:what|why|how|which|who)\\b)${OWNER}`;
const TALK = "(?:(?:so|and|but|okay|ok|well|sorry|hey|then|now|right|oh|um|uh|remind me|tell me)[, ]+)*";
const OPENS = { which: new RegExp(`^${TALK}${WHICH}`, 'iu'), whether: new RegExp(`^${TALK}(?:${WHETHER})`, 'iu') };
const OPENS_ZH = /多少|多久|多[大长長高重宽寬远遠快]|[几幾哪谁誰](?!乎)|什[么麼]|怎[么麼]|[为為]何|[吗嗎呢]$|能不能|可不可以|是不是|有[没沒]有|[会會]不[会會]|要不要/u;
/** Is a sentence a question, though it has no question mark? Not "What we need is time", "Which is fine" or "没什么". */
export function asksAloud(sentence) {
  if (HAN.test(sentence)) { return sentence.replace(/[。.!！\s]+$/u, '').split(/[，,]/u).some((c) => OPENS_ZH.test(c) && !/再(?:说|說|聊|看|定)|[他她][问問]我|[没沒](?:什[么麼]|多少|[几幾])|[几幾多什哪谁誰怎].{0,6}[都也]|不知道|不管|[无無][论論]|好[几幾]|有[几幾]个|有[几幾]個|多少有|[哪那][里裡]哪|[几幾]乎|十[几幾]|[几幾]十/u.test(c)); }
  return !/^\W*(?:so |and |but )?which (?:is|was) (?:why|what|how|where|when)\b/i.test(sentence) && !/^\W*(?:is|was) (?:that|this|it) (?:right|so|ok|okay|true|correct)\W*$/i.test(sentence) && clausesOf(plain(sentence).trim()).some((c) => OPENS.which.test(c) || OPENS.whether.test(c)) && !/!\s*$/.test(sentence);
}
const clausesOf = (s) => s.split(/[,;]\s+|\s(?=(?:then|so|and|but) (?:are|is|do|does|can|what|when|how|who|which) )/i);
// what belongs to the question though it stands before or after it: "If we pay late, ...", "About the lift, ..."
const BELONGS = /^\W*(?:if|when|once|unless|after|before|about|for|on|in|at|with|regarding|as for|concerning|or)\b/i, TELLS = /\b(?:[Ii]|we|you|he|she|they|it|somebody|someone|there|this|that)(?:'\w+)?\b|\b\p{Lu}\p{Ll}+ \w+(?:s|ed)\b|\bthe \w+ \w+(?:s|ed)\b|^\W*(?:asking|thanks|please|back to)\b/u;
/** The question alone, without what was said around it in the same breath. */
function alone(s) {
  const all = clausesOf(s); if (all.length < 2) return s;
  let i = all.findLastIndex((c) => OPENS.which.test(c)); if (i < 0) i = all.findLastIndex((c) => OPENS.whether.test(c)); if (i < 0) return s;
  let from = i, to = i;
  while (from > 0 && (BELONGS.test(all[from - 1]) || !TELLS.test(all[from - 1]))) from--;
  while (to + 1 < all.length && BELONGS.test(all[to + 1])) to++;
  return all.slice(from, to + 1).join(', ');
}
/** The same in Mandarin, where the clause before often names the thing ("识别证不见了，补一张要多少钱"): with it, and, when it can stand alone, without it. */
function aloneZh(s) {
  const all = s.replace(/[。？！?!.\s]+$/u, '').split(/[，,；;]/u), i = all.findLastIndex((c) => OPENS_ZH.test(c));
  if (all.length < 2 || i < 0) return [s];
  const it = all[i]; return i ? [`${all[i - 1]}，${it}`, ...([...it].length >= 8 && !/[这那它补]/u.test(it) ? [it] : [])] : [it];
}
/** What is asked for, or '' when no paper can know it. */
export const coreOf = (said, simple) => coresOf(said, simple)[0] ?? '';
/** The same, and a second and shorter one to try when the first finds nothing. */
function coresOf(said, simple = (t) => t) {
  if (HAN.test(said)) return aloneZh(simple(said)).map((s) => s.replace(AROUND_ZH, ' ')).filter((s) => !PERSONAL_ZH.test(s) && !ONCE_ZH.test(s)).map((s) => s.replace(/^[\s,，、.]+/u, '').trim()).filter(Boolean);
  // cut twice: "do you know" is a question too, until it is gone
  const rest = alone(plain(said).replace(CALLED, '').replace(AROUND, ' ').replace(/\bbecause\b.*$/i, '').replace(/^[\s,.]+/, '').replace(/\s+/g, ' ')).replace(CALLED, '');
  return PERSONAL.test(rest) || ONCE.test(rest) ? [] : [rest.replace(/^[\s,.]+/, '').trim()].filter(Boolean);
}

// ---- how people say it and how papers write it -------------------------------------------------
// Everyday turns whose single words would look for something else
const TURNS = [
  [/\bhow much notice\b.{0,30}\bgive\b|\bgiv(?:e|ing) (?:\w+ ){0,2}notice\b/gi, '$& end'],
  [/\b(?:run|runs|running|ran) out\b|\bcomes? to an end\b/gi, 'end'], [/\bmov(?:e|es|ing) out\b/gi, 'vacate'], [/\bup ?front\b|\bin advance\b/gi, 'advance'], [/\bmoney off\b/gi, 'discount'], [/\bcall(?:ed|ing)? off\b/gi, 'cancel'],
  [/\b(?:get|gets|got|getting) rid of\b|\btak(?:e|es|ing) (.{0,30}?) ?away\b/gi, 'removal $1'], [/\b(?:turn|turns|show|shows) up\b/gi, 'deliver'], [/\bdays? off\b|\btime off\b/gi, 'holiday'], [/\bpass(?:ed)? away\b|\bdied\b/gi, 'death'],
  [/\bwork(?:ing)? from home\b|\bhome office\b/gi, 'work home'], [/\bhand(?:ed|ing)? in\b|\bturn(?:ed|ing)? in\b/gi, 'submit'], [/\bput(?:ting)? up\b/gi, 'install'], [/\bget(?:ting)? paid\b/gi, 'salary'], [/\b(?:carry|carried|take|bring) (?:over|across)\b/gi, 'carry'], [/\bbreaks? down\b|\bpack(?:s|ed) up\b/gi, 'broken'],
  [/\brent out\b/gi, 'sublet'], [/\bbank holidays?\b/gi, 'public holiday'], [/\bfull pay\b/gi, 'full pay'], [/\bsign(?:ed|ing)? off\b/gi, 'approve'], [/\bget (?:my|our|the|his|her) money back\b/gi, 'refund'], [/\bextra hours\b/gi, 'overtime'],
];
const TURNS_ZH = [[/房租/gu, '租金'], [/养(?=[猫狗宠])/gu, '饲养 '], [/猫|狗/gu, '宠物'], [/电动车|电瓶车/gu, '电动自行车'], [/(?<![维装])修(?![理改正])/gu, '维修'], [/退房|搬走|搬出/gu, '退租'], [/到期|到什么时候为止/gu, '届满'], [/坏了|出故障/gu, '损坏'], [/涨(?:价|租|多少)?/gu, '上调'], [/打孔|钻洞|打洞/gu, '钻孔'], [/加班费/gu, '加班'], [/(?:一|每)个?(?:月|年|天|次|周)|几[天晚次个]|要是|如果|能不能|可不可以|是不是|多久|之内|以内|还是|以后|之后|的话|自己|我们|他们|可以|一般|等等|告诉|东西|时候|推到|规定|最多|最少|最晚|至少|现在|公寓里|一[张个次份](?!月)|啊|呀|哦|嘛/gu, ' ']];
// Other words for the same thing, besides those in find.mjs
const SAME = `guarantee warranty; fix repair maintain mend service; office premise; dog cat pet animal; car vehicle; cap limit exceed maximum more; permission consent approval permit allow; sign signage; interest; staff employee; probation trial; receipt expense voucher; technician engineer; lift elevator
  hotel accommodation overnight; flight plane air; train rail; taxi cab; meal food subsistence; lunch meal; dinner meal; breakfast meal; broken fault defect faulty damage; laptop computer notebook; insurer insurance; excess deductible; invoice bill; interval frequency often; attendee participant; venue hall; delay late; doctor medical physician; certificate note
  present gift; pension retirement; paint repaint; record recording; recommend referral refer; discount reduction; total sum price; yearly annual annually year; monthly month; weekly week; daily day; cancel cancellation withdraw; expire expiry end; vacate handed; deliver delivery; submit hand claim; death bereavement; overtime extra; training course session; wedding marriage; children child; reachable reached; home remote; lose lost; door entrance; raise increase; gear equipment device; weight load; contract agreement lease; run last; removal removed remove; bonus reward; hire hired; ship delivery; phone telephone; ask request; sit withhold; guest visitor; wall partition alteration; pick collect; rubbish refuse; walk enter; fitter installation`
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
const ZN = '[\\d一二两兩三四五六七八九十百千万萬半]+', MONTHS = '(?:January|February|March|April|(?<=\\b(?:in|of|by|until|from|to|before|after|since|on|\\d{1,2}(?:st|nd|rd|th)?) )May|May(?= \\d)|June|July|August|September|October|November|December)', DAYS = '(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day';
const UNIT = (u) => `${NUMBER}(?: (?:calendar|working|business|full|consecutive))?[ -]${u}`;
const LENGTH = new RegExp(`\\b${UNIT('(?:minutes?|hours?|days?|weeks?|months?|years?)')}\\b|${ZN}\\s*(?:个|個)?\\s*(?:工作)?(?:分钟|分鐘|小时|小時|天|日|周|週|星期|月|年)`, 'i');
const MONEY = new RegExp(`[€$£¥₹]\\s?\\d|\\d\\s?(?:€|£|\\$|%)|\\b(?:EUR|USD|GBP|CNY|RMB) ?\\d|\\b${UNIT('(?:per cent|percent|euros?|dollars?|pounds?|pence|cents?|yuan)')}\\b|\\bmonths?['’]? (?:rent|salary|pay)\\b|free of charge|no charge|${ZN}\\s*(?:元|块|塊|美元|欧元|歐元)|[百万千]分之|免费|免費`, 'i');
const CLOCK = `\\b\\d{1,2}(?:[.:]\\d{2})? ?[ap]\\.?m\\b|\\b\\d{1,2}[:.]\\d{2}\\b|\\bnoon\\b|\\bmidnight\\b|${ZN}\\s*[点點时時]`;
const DATE = `\\b${MONTHS}\\b|\\b${DAYS}s?\\b|\\b\\d{1,2}(?:st|nd|rd|th)\\b|\\b\\d{4}-\\d\\d|\\b(?:first|last) (?:working )?day\\b|${ZN}\\s*[月日号號]|星期[一二三四五六日天]|[周週][一二三四五六日]`;
// "within two weeks", "a month after": a length that says when. "Ten minutes in the meeting" does not
const SPAN = `\\b(?:within|after|later than|every|first|last) (?:about |the |a )?(?:${LENGTH.source})|(?:${LENGTH.source})(?:['’]s?)?(?: \\w+)? (?:before|after|prior|of|from|in advance|later|beforehand|ahead)\\b|(?:${LENGTH.source})\\s*(?:以|之)?[内內前后後]`;
const PARTY = /\b(?:landlord|tenant|company|manager|team|supplier|customer|client|contractor|employer|employee|department|office|provider|insurer|organi[sz]er|treasurer|chair)\b|甲方|乙方|公司|主管|经理|經理|部门|部門|人事|财务|財務|出租|承租/i;
// what is asked, and what the sentence then has to have; the first that fits holds. null: it cannot be told whether a sentence says it
const KINDS = [
  [/\bhow much (?:\w+ )?notice\b|\bnotice period\b|\bhow (?:long|many \w+) .{0,20}\bnotice\b/i, new RegExp(`(?:${LENGTH.source})(?:['’]s?)?(?: \\w+){0,2} notice\\b|\\bnotice\\b(?: period)?(?: \\w+){0,4} (?:${LENGTH.source})`, 'i')],
  [/\b(?:which|what) months?\b|哪(?:个|個|几个|幾個)?月/i, new RegExp(`\\b${MONTHS}\\b|${ZN}\\s*月`)],
  [/\bwhat time\b|几点|幾點/i, new RegExp(CLOCK, 'i')],
  [/\bhow often\b|\bhow many times\b|多久.{0,3}一次|几次|幾次/i, /\b(?:once|twice|every|each|daily|weekly|monthly|quarterly|yearly|annually|times)\b|每|次/i],
  [/\bhow (?:long|quickly|fast|soon|early|late)\b|\bhow much (?:time|notice|warning)\b|\bhow much\b.*\btime\b|\bhow far (?:in advance|ahead)\b|提前多|多久|多长时间|多長時間|多快/i, LENGTH],
  [/\bhow many (days|weeks|months|years|hours|minutes)\b|几(?:天|个月|年|个小时|周)|幾(?:天|個月|年|個小時|週)|多少天/i, LENGTH],
  [/\bhow (?:much|big|high|large|low)\b(?=.*\b(?:deposit|rent|fee|fine|budget|price|excess|bonus|cost|salary|allowance|discount)\b)/i, MONEY],
  [/\bhow much\b(?! (?:weight|space|luggage))|\b(?:cost|costs|price|charge|fee|fine)\b|\bwhat (?:do|does|are|is) .{0,30}\b(?:pay|paying|earn|rent|deposit|excess|budget|limit)\b|多少钱|多少錢|租金.*多少|多少.*(?:费|費|钱|錢)|(?:费|費|金|价|價)[^？?]{0,6}多少/i, MONEY],
  [/\b(?:when|which day|what date)\b.*\b(?:end|ends|expires?|start|starts|begins?)\b|(?:届满|到期|开始|结束|開始|結束).*(?:什么时候|哪天|几号)|(?:什么时候|哪天|几号).*(?:届满|到期|开始|结束)|(?:合同|租约|保险).*(?:届满|为止)/i, new RegExp(DATE, 'i')],
  // "when's the back-up date" wants a date, and "on Sunday" is none
  [/\b(?:when|what|which)\b.{0,40}\bdate\b|几号|幾號|哪一?天|日期/i, new RegExp(DATE.replace(`|\\b${DAYS}s?\\b`, '').replace('|星期[一二三四五六日天]|[周週][一二三四五六日]', ''), 'i')],
  [/\bwhen\b|\bwhat (?:date|day)\b|\bwhich day\b|\b(?:until|till|by|up to|from) (?:what|when|which)\b|\bdeadline\b|什么时候|什麼時候|哪天|何时|何時|几号|幾號|截止/i, new RegExp(`${DATE}|${CLOCK}|${SPAN}`, 'i')],
  [/\bhow (?:many|big|large|heavy|high|tall|wide|loud|hot|cold|old)\b|\bhow much (?:weight|space|luggage)\b|\bwhat (?:number|percentage|temperature|size)\b|多少|几[个個人位份张張]|幾[個人位份張]|多[大高重宽寬]|百分之几/i, new RegExp(`\\b${NUMBER}\\b|${ZN}`, 'i')],
  [/\bwho\b (?:(?:has|have|needs?) to|pays?|must|covers?|is (?:responsible|liable))\b|(?:谁|誰)(?:来|來|要|得|该|該)?(?:付|出|交|承担|承擔|负责|負責|负担|負擔)/i, PARTY], [/\bwhom?\b|\bwhose\b|\bthe name\b|谁|誰|叫什么|叫什麼/i, null],
  [/\bwhat(?:'s| is| was| are)? (?:the |our )?(?:\w+ )?(?:limit|maximum|minimum|most|least|cap)\b/i, new RegExp(`${MONEY.source}|\\b${NUMBER}\\b`, 'i')],
  [/\bwhat(?:'s| is| was)? (?:the |our )?(?:\w+ )?(?:period|term)\b/i, LENGTH], [/\bwhat(?:'s| is| was)? (?:the |our )?(?:\w+ )?(?:total|sum|amount|interest|rate|share|discount)\b/i, MONEY],
  [/\bwhat (?:are|were) (?:the |our )?(?:\w+ )?(?:hours|times)\b/i, new RegExp(CLOCK, 'i')],
  [/\b(?:which|what)\b|什么|什麼|哪(?:个|個|家|种|種|位)|怎么|怎麼|怎样|怎樣/i, null],
  [/\b(?:which|what) (?:countries|people|companies|cities|brands?|colou?r|version|model)\b|\bwhy\b|为什么|為什麼|哪些|\bhow (?:do|does|did|can|should) (?:i|we|they|you)\b/i, null],
];
// "more than ten days late", "trips costing over £500": the number is a condition and answers nothing. "Not more than" does
const IF = new RegExp(`(?<!\\b(?:not|no|never|be) )\\b(?:more than|over|exceeding|exceeds?|above|longer than|less than|worth|below|under) (?:about |a )?(?:${MONEY.source}|${LENGTH.source}|${NUMBER})|\\b(?:every|each|per) (?:${LENGTH.source})|每(?:隔)?(?:${LENGTH.source})|(?:超过|超過|满|滿|不足|未满|未滿)${ZN}\\s*(?:个|個)?(?:工作)?(?:元|天|日|年|月|小时|小時|周|週)`, 'gi');
const CLAUSE = /^\s*(?:第[\d一二三四五六七八九十百]+[条條章节節]|\(?\d{1,3}(?:\.\d{1,3})*[.)]?(?=\s))/u;               // its own number is no answer either
const answers = (kind, text) => !kind || kind[1].test(text.replace(CLAUSE, ' ').replace(/(?:不得|不|未)(?:超过|超過)/gu, ' ').replace(IF, ' '));
const kindOf = (core) => KINDS.find(([asks]) => asks.test(core));

// ---- sure enough? ----------------------------------------------------------------------------------
const EMPTY = new Set('expect number figure thing guy place question everyone somebody sorry wait listen look sure idea put turn happen work whole lot bit stuff actual big high fast quick wrong right limit even old new now still already just front count wait sorry join come go stay'.split(' ').map(stem));
// words of the asking itself: the kind of answer has taken care of them
const ASKING = new Set('cost price charge pay money much many long time date day number amount month week year hour'.split(' ').map(stem).concat(['多少', '费用', '最多', '最晚', '以前']));
// who a paper is about stands in every other sentence of it: it takes another word to say which sentence
const PEOPLE = new Set('tenant landlord company employee staff employer supplier customer client party manager team'.split(' ').map(stem).concat(['甲方', '乙方', '公司', '员工', '同仁', '房东', '租客']));
const MOST_SHOWN = 900;                                  // characters: what the display is given to swipe through
export const BAR = { kind: 0.52, strange: 0.7, plain: 0.8, own: 0.3, plainOwn: 0.7, ahead: 0.1 };

// who does it: the landlord's duty is not the tenant's. The one named first in the question has to be the one named first in the sentence
const SIDES = [/\blandlords?\b|\blessor\b|房东|出租(?:人|方)|甲方/i, /\btenants?\b|\blessee\b|租客|承租(?:人|方)|乙方/i, /\b(?:company|employer)\b|公司/i, /\b(?:suppliers?|sellers?|vendors?)\b|供应商|供方|卖方/i, /\b(?:customers?|clients?|buyers?|purchasers?)\b|客户|需方|买方/i,
  /\bcontractors?\b|承包(?:人|方|商)/i, /\binsurers?\b|保险人|保险公司/i, /\bbank\b|银行/i];
const firstOf = (t) => SIDES.map((x, i) => [t.search(x), i]).filter(([at]) => at >= 0).sort((a, b) => a[0] - b[0])[0]?.[1] ?? -1;
// The right words with the wrong meaning. [what the sentence says, what the question then has to say, only when the question says this]
const TWISTS = [
  [/\brefund(?:ed|s)?\b|\b(?:returned|repaid|paid back)\b|退还|返还|退回/i, /\bback\b|\brefund|\breturn|\brepa|退|还|拿回/i, /\bpa(?:y|id|ys|ying)\b|\bdue\b|\bcosts?\b|付|交|缴|租金/i],       // a deposit paid, and given back
  [/\bpays?\b.{0,60}\binto\b|\bcontributes?\b/i, /\binto\b|\bcontribut|\bpay(?:s|ing)? in\b/i, /\bpa(?:y|ys|id|ying) out\b|\bget\b|\breceive/i],                                  // paid in, and paid out
  [/保额|\b(?:sum insured|insured (?:sum|for)|cover(?:ed)? (?:up to|of))\b/i, /保额|赔|\binsured\b|\bcover/i, /费|钱|\bcosts?\b|\bpremium|\bpay/i],                                        // what an insurance pays, and what it costs
  [/\bless than|\bbelow\b|\bunder\b|\bup to\b|不足|未满|以下|以内/i, /\bless than|\bbelow\b|\bunder\b|\bup to\b|不足|未满|以下|以内/i, /\b(?:over|above|more than|exceeding) (?:[€$£¥]|\d)|超过\S?\d|以上/i],
  [/\b(?:over|above|more than|exceed\w*)\b|超过|以上/i, /\b(?:over|above|more than|exceed\w*)\b|超过|以上/i, /\b(?:under|below|less than|up to) (?:[€$£¥]|\d)|不足|以下/i],
  [/\bwe (?:hold|have|carry)\b/i, /\bwe (?:hold|have|carry)\b/i, /\b(?:needs?|required?|must|should|ha(?:ve|s) to)\b/i],                              // what somebody has is not what is asked of us
  [/\bnotice\b/i, /\bnotice\b|\bnotify|\btell\b|\bgive\b|\bcancel|\bend\b|\bterminat|\bleave\b/i, /^\W*when\b/i],                                                                      // "when does the landlord inspect" is not "after 48 hours' notice"
];
const twisted = (asked, key) => TWISTS.some(([says, needs, when]) => when.test(asked) && says.test(key) && !needs.test(asked));
// 8 yuan for each kilometre does not say what a month costs
const EACH = [['years', /\bevery (?:other|second|third|two|three|four|five|\d+) years?\b|每(?:隔)?[两二三四五\d]年/i], ['month', /\b(?:a|per|each|every) month\b|\bmonthly\b|(?:一个|每个?)月/i], ['year', /\b(?:a|per|each|every) year\b|\b(?:yearly|annual(?:ly)?)\b|[一每]年/i], ['week', /\b(?:a|per|each|every) week\b|\bweekly\b|(?:一|每)(?:周|星期)/i], ['day', /\b(?:a|per|each|every) (?:day|night)\b|\bdaily\b|[一每][天日晚]/i],
  ['hour', /\b(?:an|per|each|every) hour\b|\bhourly\b|(?:一|每)个?小时/i], ['way', /\b(?:per|a|each) (?:kilomet\w+|km|mile)\b|每公里/i], ['head', /\b(?:per|each) (?:person|head|participant|guest)\b|每[人位]/i]];
const rateDiffers = (asked, key) => { const wants = EACH.filter(([, x]) => x.test(asked)), has = EACH.filter(([, x]) => x.test(key)); return wants.length > 0 && has.length > 0 && !wants.some((x) => has.includes(x)); };
// "a van without a full tank costs 40" does not say what a full tank costs
const WITHOUT = /\b(?:without|except(?: for)?|excluding|not including|other than) (?:an? |the |any )?((?:[\w-]+ ?){1,3})/gi;
const leftOut = (asked, key) => !/\bwithout\b|\bno\b|\bnot\b|n't\b|\bexclud|\bexcept/i.test(asked) && [...key.matchAll(WITHOUT)].some(([, what]) => { const its = wordsOf(what); return its.length > 0 && its.filter((w) => wordsOf(asked).includes(w)).length >= Math.min(2, its.length); });
// "the back-up date" is not the date: the sentence has to say that it speaks of the other one
const SPARE = /\b(?:back-?up|fall-?back|spare|reserve|alternative|second)\b|备用|備用|备选|備選|替代/i;
const otherOne = (asked, key) => SPARE.test(asked) && !SPARE.test(key);
// "how many pallets": pallets are what is counted, so the sentence or its heading has to name them, not only the paper
const COUNTED = /\bhow many (?!times\b)([a-z][\w-]+)/i;
// The other end of the same thing: what the question asks about, the sentence says the opposite of, and not the thing itself
const OPPOSITES = [[/\bbefore\b|之前|以前|[点點日天]前|前(?=[\d一二两三四五六七八九十]+(?:个)?[天日周月年])/i, /\bafter\b|之后|以后|过了|[点點]后/i], [/\bduring\b|期间|期內|期内/i, /\bafter\b|之后|以后|过了|期满/i], [/\b(?:valid|open|effective|available) from\b|\bstarts?\b|\bbegins?\b|开始|起始/i, /\buntil\b|\bends?\b|\bexpires?\b|\bup to\b|截止|结束|有效期至|为止/i],
  [/\bpart[- ]?time\b|兼职|非全日/i, /\bfull[- ]?time\b|全职|全日制/i], [/(?<!un)\bopened\b|(?<![未没不])(?:开封|拆封|开过)/i, /\bunopened\b|[未没不](?:开封|拆封|开过)/i], [/(?<![未没不])使用过|\bused\b/i, /[未没不]使用|\bunused\b/i]];
const opposed = (asked, key) => OPPOSITES.some(([a, b]) => [[a, b], [b, a]].some(([mine, theirs]) => mine.test(asked) && !mine.test(key) && theirs.test(key)));
// what is asked to be done has to be what the sentence does: the day an invoice is paid is not the day it is made out
const ACTIONS = [[/洗|\bclean(?:ed|ing)?\b/i, /洗|清(?:洁|潔|理)|保洁|保潔|\bclean|\bwash/i], [/到达|抵达|降落|(?:几点|什么时候)\s*(?:能|可以|会)?\s*到(?!期)|\barriv|\blands?\b/i, /到达|抵达|降落|到(?![期底时])|\barriv|\blands?\b/i], [/\bback\b(?!-)/i, /\bback\b(?!-)|\breturn|\brefund|\brepa/i], [/\b(?:ends?|finish(?:es|ed)?)\b/i, /\bends?\b|\bfinish|\buntil\b|\bclos|\bto \d|[–—]|\d ?- ?\d/i], [/到账|到帳|退款/, /到账|到帳|退款|退还[^，。]{0,8}[款金]|返还/], [/(?:什么时候|几点|何时)开(?![始具票])/, /开(?![具票发])|启|供/],
  [/\bpa(?:y|ys|id|ying)\b|支付|缴|[付交]/i, /\bpa(?:y|ys|id|ying|yable|yments?)\b|\bdue\b|支付|缴|[付交]/i], [/\breturn(?:ed)?\b|\brefund|退|归还|返还/i, /\breturn|\brefund|\brepa|\bback\b|退|还/i],
  [/\bissu(?:e|ed|ing)\b|开(?:具|票|出)|发票.{0,12}开(?![始封门])/i, /\bissu|\bsen[dt]\b|\braise|开(?:具|票|出)|出具/i], [/\bship(?:ped|ping)?\b|\bdispatch|发货/i, /\bship|\bdispatch|\bsen[dt]\b|\bdeliver|发货|发出|寄/i]];
const actionMissing = (asked, key) => ACTIONS.some(([asks, does]) => asks.test(asked) && !does.test(key));
// "in the first year" is not "in the first three months", nor "after the second year"
const PERIOD = /\b(?:first|second|third|fourth|fifth|final|last) (?:year|month|week)\b|第[一二三四五\d]+(?:个)?(?:年|月|周)/gi;
const otherPeriod = (asked, key) => [...asked.matchAll(PERIOD)].some(([p]) => !key.toLowerCase().includes(p.toLowerCase()));
// "without a receipt" is not "with receipts"; "each extra hour" is not what it costs; "25 in each hall" is not how many halls
const otherCase = (asked, key) => [...asked.matchAll(/\b(?:no|without(?: an?| the| any)?) (\w{4,})/gi)].some(([, w]) => new RegExp(`\\bwith (?:an? |the )?${w.replace(/s$/, '')}`, 'i').test(key))
  || (/\b(?:extra|additional)\b|额外|超时|加收/i.test(key) && !/\b(?:extra|additional|more|over)\b|额外|超|加/i.test(asked))
  || (!asked.includes('每') && /一共|总共|共有/.test(asked) && asked.includes(/每[个間间]?(\p{Script=Han}{3})/u.exec(key)?.[1] ?? '\0'));
// "when does it start": what it is was said before, and nobody knows whether one word is enough
const BEFORE = /\b(?:it|that|those|these|them)\b|[这那它]/i;
const inARow = (all, a, b) => all.some((x, i) => x === a && all[i + 1] === b);
/** At most two places { name, page, key, ... }, the best first and the second out of another paper; [] in doubt.
 *  loose: instead, up to three that only may answer it, for a model to judge.
 *  told: gets the numbers of the best place, for tuning. */
export function overheard(papers, said, how = {}) {
  const whole = String(said ?? ''), turned = how.simple && HAN.test(whole) ? how.simple(whole) : whole;
  for (const core of coresOf(whole, how.simple)) { const found = answerTo(papers, core, { ...how, cut: cutOff(turned, core) }); if (found.length) return found; }
  return [];
}
// What was said in the same breath and left out of the search can name another thing: "we rented a warehouse as well,
// how much notice ...". Words that are only talk do not count.
const TALKING = new Set("do you know remember recall tell me us remind hey hi ok okay so um uh well wait sorry and but now oh right listen look actually by the way quick question one more thing just again please any idea guys can could would will did does say check confirm find out have see that is was it i we forget forgot wonder wondering off top of your head what who anyone someone".split(' ').map(stem));
function cutOff(said, core) {
  if (HAN.test(said)) return said.replace(AROUND_ZH, ' ').split(/[，,；;]/u).filter((c) => !core.includes(c.replace(/[。？！?!.\s]+$/u, '').trim())).join(' ');
  const kept = new Set(wordsOf(core));
  return wordsOf(plain(said).replace(CALLED, '').replace(AROUND, ' ')).filter((w) => !kept.has(w) && !TALKING.has(w)).join(' ');
}
// talk that points at something else: another deal, another place, "that one"
const ELSEWHERE = /\b(?:another|other|separate|their own|that was|that's|talking about|contract|agreement|policy|subscription|membership|warehouse|branch|flat|gym|phone|printer|cleaners|rented|storage)\b|另外|另一|那边|那個|那个|说的是|合同|租约|租的|仓库|宿舍|分公司|分店|健身房|手机|打印机/i;
// "three months" is in every paper's clauses and says nothing about which one is meant (in Chinese it comes apart: 三个, 个月)
const AMOUNT = /^(?:[\d一二两兩三四五六七八九十百千万几幾半]+(?:个|個)?(?:月|年|天|周|次|元)?|(?:个|個)(?:月|星期|小时|小時))$/u;
const NEAR = 0.3;
function answerTo(papers, core, { simple, bar = BAR, told, cut = '', loose }) {
  const kind = kindOf(core), wants = inPaperWords(core);
  if (kind && !kind[1]) return [];
  const asked1 = simple ? simple(core) : core, asked = wordsOf(simple ? simple(wants) : wants);
  const sized = find(papers, wants, { simple, more, why: true, enough: 0.15, most: 12 }).filter((p) => answers(kind, p.key)).map((p) => {
    const words = p.why.words.filter((w) => !EMPTY.has(w.word) && !(kind && ASKING.has(w.word))), all = words.reduce((n, w) => n + w.counts, 0) || 1, share = (of) => words.reduce((n, w) => n + of(w) * w.counts, 0) / all;
    const own = share((w) => w.own), has = share((w) => Math.max(w.own, w.head * 0.9, w.name, w.beside * 0.5)), telling = words.filter((w) => w.weight >= 0.5 && !AMOUNT.test(w.word) && Math.max(w.own, w.head, w.name) >= 0.5);
    // "the building insurance" is not the "liability insurance": the word before a word that is there says which one is meant
    const other = p.why.words.some((w, i, all) => i + 1 < all.length && w.weight >= 1 && !ASKING.has(w.word) && !EMPTY.has(w.word) && Math.max(w.own, w.head, w.name) < 0.5 && all[i + 1].own >= 0.5 && inARow(asked, w.word, all[i + 1].word));
    // what the question is most about has to be there itself: the rarest of its words
    const main = words.reduce((a, w) => (!a || w.counts > a.counts * 1.02 ? w : a), null), about = main && Math.max(main.own, main.head, main.name) >= 0.5;
    // every word that names something has to be there: a missing one says that it is about another pool, supplier or deposit
    const whole = words.every((w) => w.weight < 1 || Math.max(w.own, w.head, w.name) >= 0.5);
    const strange = words.some((w) => !w.df && w.weight >= 1);            // a word that is in none of the papers: they may be about something else
    const dense = telling.filter((w) => w.own >= 0.5).length / Math.max(6, p.key.length / (HAN.test(p.key) ? 3 : 7));      // "The probation period is four months" says it, a long clause only mentions it
    const counted = stem(COUNTED.exec(asked1)?.[1]?.toLowerCase() ?? ''), uncounted = p.why.words.some((w) => w.word === counted && !EMPTY.has(w.word) && !ASKING.has(w.word) && Math.max(w.own, w.head) < 0.5);
    return { ...p, uncounted, own, has, telling, other, about, whole, plain: simple ? simple(p.key) : p.key, strange, total: has + own * 0.35 + Math.min(dense, 0.5) * 0.6 };
  }).sort((a, b) => b.total - a.total);
  // the same clause in two papers: the one added last goes first (papers come newest first)
  const age = (p) => papers.findIndex((x) => x.id === p.id), twin = sized.find((p) => p.id !== sized[0].id && sized[0].total - p.total < 0.06 && age(p) < age(sized[0]));
  if (twin) sized.unshift(...sized.splice(sized.indexOf(twin), 1));
  const aside = wordsOf(inPaperWords(cut)).filter((w) => !EMPTY.has(w) && !TALKING.has(w));
  const elsewhere = ELSEWHERE.test(cut), named = (p) => { if (!elsewhere) return true; const its = new Set(wordsOf(`${p.plain} ${papers.find((x) => x.id === p.id).name}`)); return aside.every((w) => its.has(w)); };
  const side = firstOf(asked1), against = (p) => !named(p) || twisted(asked1, p.plain) || rateDiffers(asked1, p.plain) || leftOut(asked1, p.plain) || opposed(asked1, p.plain) || actionMissing(asked1, p.plain) || otherPeriod(asked1, p.plain) || otherCase(asked1, p.plain) || otherOne(asked1, p.plain) || p.uncounted  || !(side < 0 || side === firstOf(p.plain));
  const sure = (p) => !against(p) && p.whole && p.about && !p.other && p.has >= (!kind ? bar.plain : p.strange ? bar.strange : bar.kind) && p.own >= (kind ? bar.own : bar.plainOwn) && p.telling.some((w) => Math.max(w.own, w.head) >= 0.5 && !PEOPLE.has(w.word)) && (p.telling.length >= 2 && !(BEFORE.test(core) && p.telling.filter((w) => Math.max(w.own, w.head) >= 0.5).length < 2) || (p.telling.length === 1 && !(HAN.test(core) && !kind) && p.telling[0].df <= 2 && !BEFORE.test(core)));
  const [best] = sized, rival = best && sized.find((p) => p !== best && p.id === best.id);
  told?.({ core, wants, kind: Boolean(kind), sized });
  const shown = (p) => ({ ...p, key: toItsEnd(papers.find((x) => x.id === p.id), p) });
  // for a model to judge (confirm.mjs): the nearest few that no rule speaks against. Counting words alone shows none of these.
  if (loose) return sized.filter((p) => p.has >= NEAR && !against(p)).map(shown).filter((p, i, all) => all.findIndex((x) => x.key === p.key) === i).slice(0, 3);
  if (!best || !sure(best) || (rival && best.total - rival.total < bar.ahead)) return [];
  const other = sized.find((p) => p.id !== best.id && sure(p) && best.total - p.total < 0.25 && p.has >= best.has && p.telling.length >= best.telling.length);
  return (other ? [best, other] : [best]).map(shown);
}
/** The whole of what is said: find.mjs takes a very long sentence apart, and "Within 48 hours; a leak on the same day." is
 *  one thing said too. What was left out can turn it round, so it is shown; when even that is too much, "..." says so. */
function toItsEnd(paper, { at, key }) {
  const all = paper.all, ends = (t) => /[.!?。！？"”'’)）]$/u.test(t), goesOn = (n) => all[n] && all[n + 1] && !all[n + 1].heading && all[n + 1].para === all[n].para && !ends(all[n].text);
  const join = (a, b) => a + (HAN.test(a) ? '' : ' ') + b;
  let whole = key, from = at, to = at;
  while (from > 0 && !all[from].heading && goesOn(from - 1) && whole.length < MOST_SHOWN) whole = join(all[--from].text, whole);
  while (to + 1 < all.length && !all[to].heading && (goesOn(to) || (/[;；]$/u.test(whole) && !all[to + 1].heading)) && whole.length < MOST_SHOWN) whole = join(whole, all[++to].text);
  const before = from > 0 && !all[from].heading && goesOn(from - 1), after = !all[to].heading && goesOn(to);
  return `${before ? '... ' : ''}${whole}${after ? ' ...' : ''}`;
}
