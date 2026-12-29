// Two rules for Chinese, Simplified and Traditional, that stand over all the features (index.mjs):
//   asks     a question never changes anything. It may still be answered by what only shows or looks up.
//   remarked a length of time that somebody else gives, or that is only left over, starts no timer.
// Both go by the words of the language, not by sentences.
import { simplifier } from './chinese.mjs';

const HAN = /[㐀-鿿]/u;
const COUNT = '[0-9零一二两三四五六七八九十百半几俩仨]+';
const LENGTH = `${COUNT}个?半?(?:分钟|分(?![钟之])|分钟|小时|钟头|刻钟|秒)`;

// ---- questions --------------------------------------------------------------------------
// What is only politeness, not a question: "能不能帮我…", "可以…吗", "…好吗"
const DOING = '(?:帮|给|替|麻烦|开|打开|关|停|设|定|记|加|提醒|叫|计时|倒计时|暂停|继续|取消|删|做|写|列|启动|开始|显示|查|看|读|念|翻译|放|结束|清)';
const ABLE = new RegExp(`(?:你)?(?:能不能|可不可以|能否|可以|能)(?:请|麻烦)?(?=(?:再|先|也)?(?:你)?${DOING})`, 'gu');
const FRAMED = /帮|给我|能不能|可不可以|能否|可以|能|麻烦|请/u;
const POLITE_END = /[，, ]*(?:好吗|好不好|可以吗|可以不|可不可以|行吗|行不行|成吗|好么)[?？。.!！~～ ]*$/u;
// words that ask. "几点" asks too; in an order it stands after the verb that takes it ("提醒我…")
const ASKING = new RegExp([
  '哪(?!怕)', '(?<!不(?:太|怎)?)怎么(?!也)', '怎样', '怎么样', '如何', '为什么', '为啥', '为何', '干嘛', '干吗',
  '(?<!没|没有)什么(?!的|都|也)', '(?<!没)啥(?!都|也)', '(?<!不管|无论)谁(?!都|也)', '多少(?!有点|都)',
  '(?<![好这那十头前后来出做]|做了)几(?!十|乎)', '是不是', '是否', '难道', '要不要', '该不该', '应不应该', '需不需要', '用不用', '有没有', '会不会',
  '[吗么](?=[，,。.?？!！；; ]*$|[，,。?？!！；;])(?<![什怎这那要多]么)', '(?<!着)呢(?=[，,。.?？!！；; ]*$|[，,。?？!！；;])',
].join('|'), 'u');
// after these, a question word is what is to be written down or passed on, not what is asked
// an order to make something of it, wherever it stands: "要买啥年货，帮我拉个单子", "吃啥让它决定"
const MAKES = /(?:帮我?|幫我?)(?:拉|列|出)[^。？?]{0,12}?(?:单子|清单|题|要买)|一步一步|列成[^，,。]{0,6}清单|考考我|测测我|(?:让|叫)(?:它|你)决定|(?:做|想要|要)[^，,。？?]{0,8}?(?:应用|app)/iu;
const TAKES = /(?:提醒(?:我|一下我)|叫我|记一下|记下|记住|记个|记得|加到[^，,。]{0,6}[:：]|笔记[:：，,]|清单[:：，,]|翻译|教我|考考?我|帮我决定|一步一步|(?:做|写|造|生成)(?:一)?(?:个|款|份|张)?[^，,。？?]{0,12}?(?:应用|游戏|清单|测验|卡片))(?![是的吗么]|功能)/u;

/** Is this Chinese sentence a question? */
// "去超市买什么，列个购物清单", "要买什么菜记到购物清单": a clear order to write a list wins over a question word in what it is about
const WRITE_LIST = /(?:[，,；;](?:那?就?(?:请|帮我|给我)*)(?:列|做|写|弄|整)(?:一)?(?:个|张|份)[^，,。]{0,8}(?:清单|单子)|(?:记|加|写|放)(?:到|进)(?:我的)?(?:购物|采购|买菜|待办|行李)?(?:清单|单子)(?:里|上|中)?)[吧啦]?[。.！!]*$/u;
const ABOUT_WRITING = /^(?:请问)?(?:怎么|怎样|为什么|如何|能不能|可不可以|可以|要不要|是不是|是否|有没有|什么时候|谁|应该|我应该|你)|(?:吗|呢)[。.！!？?]*$/u;
export async function asks(text) {
  if (!HAN.test(text)) return false;
  let s = (await simplifier())(String(text)).trim().replace(POLITE_END, '');
  if (WRITE_LIST.test(s) && !ABOUT_WRITING.test(s)) return false;
  if (FRAMED.test(s)) s = s.replace(/[吗么](?<![什怎这那要多]么)[?？。.!！~～ ]*$/u, '');
  s = s.replace(ABLE, '').replace(/[?？。.!！~～ ]+$/u, '');
  const word = s.match(ASKING);
  if (!word || (MAKES.test(s) && !/(?:吗|呢)$/u.test(s))) return false;
  const takes = s.match(TAKES);
  return !takes || takes.index > word.index || /(?:吗|呢)$/u.test(s);
}

// what changes nothing: it shows, looks up, works out or says
const READS = new Set(['show', 'list', 'clock', 'far', 'howLong', 'state', 'when', 'find', 'day', 'free', 'next', 'help', 'how', 'which', 'phrase', 'ask',
  'slots', 'link', 'all', 'none', 'nothing', 'off', 'unclear', 'unnamed', 'no-todos', 'own-list', 'before', 'event', 'tooLong', 'again', 'service']);
const SHOWS = new Set(['drawn', 'shape', 'sure', 'brief', 'papers', 'hears', 'photo']);   // and what only draws or answers
/** Does carrying this out change nothing? got: { feature, asked }. */
export function onlyReads({ feature, asked }) {
  if (asked.two) return false;
  if (asked.asked && asked.feature) return onlyReads(asked);
  if (asked.leave) return false;
  // an app's name may be a question (打开几点下班): opening it by name changes nothing
  if (feature.name === 'app' && asked.do === 'open') return true;
  if (asked.order) return true;                                            // an order whose words name what to look for (kept.mjs)
  if (feature.name === 'touch') return !['new', 'forget'].includes(asked.do);
  if (asked.steps) return asked.steps.every((step) => step.ways.every((way) => way.looks || way.of?.id === 'own:looked'));   // the assistant only looks
  if (asked.tool) return READS.has(asked.tool.do);
  if (!asked.do && asked.reply !== undefined) return true;
  return SHOWS.has(feature.name) || READS.has(asked.do);
}
/** "定十分钟。明天天气怎么样？": an order, and then a question of its own. The order is done. */
export async function orderFirst(text) {
  const [first, ...rest] = String(text).split(/[，,。；;！!]/u);
  return rest.length > 0 && /[设定开打提记加停关]|计时|帮我/u.test(first) && !await asks(first);
}

// ---- remarks ----------------------------------------------------------------------------
const ORDERS = /提醒|叫|喊|通知|告诉我|计时|定时|闹钟|闹铃|倒数|倒计时|timer|掐|[设定](?![好了])/iu;
// before "给我" in an order stands nothing, or only words to the one who is asked
const ASKED = /^(?:(?:好的?|那就?|就|再|先|多|还|现在|你|请|麻烦|帮忙|来|快|赶紧|嗯+|欸+|喂|对了|能不能|可不可以|可以|能)[，,、 ]*)*$/u;
// (only from the start of a clause: from every place in it, a long one takes a quarter of a second)
const GIVEN = new RegExp(`(?<![^，,。；;！!？?])([^，,。；;！!？?]*?)给(?:了)?我(?:们)?(?:了)?(?:只有|最多|大概|整整)?${LENGTH}`, 'u');
const LEFT = new RegExp(`(?:还有|还剩|只剩|剩下?|只有|还要|还得|大概要)(?:不到|大概|差不多|最后)?${LENGTH}`, 'u');

/** A length of time that is told about, not ordered. */
export async function remarked(text) {
  if (!HAN.test(text)) return false;
  const s = (await simplifier())(String(text));
  if (ORDERS.test(s)) return false;
  const given = s.match(GIVEN);
  return (given !== null && !ASKED.test(given[1])) || LEFT.test(s);
}
// what was done earlier, told about: "我昨天设了一个十分钟的计时器", "我刚才把牛奶加到清单里了". Nothing is made or changed by it.
const EARLIER = '(?:昨天|昨晚|前天|上次|刚才|刚刚|刚(?=[设定开加计])|已经)';
const DID = new RegExp(`${EARLIER}[^，,。；;]*?(?:(?:设|定|开|加|记|放|计时|定时|倒数)(?:了|过)|(?:设|定|开|加|记|放|计时|定时|倒数|开始|提醒)[^，,。；;]{0,16}(?:了|过)$)|(?:设|定|开)过[^，,。；;]{0,10}(?:计时|闹钟|定时|秒表)|^(?:我)?${EARLIER}(?:已经)?把[^，,。；;]*(?:删|去|划)掉?了$`, 'u');
const STILL_ORDER = /[加记定设开]的.*(?:删|去|划|停|关)|请|帮|麻烦|给我|再|重新|撤|取消|停|关|改|吧$/u;
export async function toldOfEarlier(text) {
  if (!HAN.test(text)) return false;
  const clauses = (await simplifier())(String(text)).split(/[，,。.；;！!？?]+/u).map((c) => c.trim()).filter(Boolean);
  return clauses.length > 0 && clauses.every((c) => DID.test(c) && !STILL_ORDER.test(c));
}
/** Does carrying this out start a timer, or make one longer? */
export function timesSomething({ asked }) {
  if (asked.two) return timesSomething(asked.two.order);
  if (asked.asked && asked.feature) return timesSomething(asked);
  const tool = asked.tool ?? asked;
  return tool.kind === 'timer' && ['start', 'add', 'several'].includes(tool.do);
}
