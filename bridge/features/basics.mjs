// Tools the glasses run by themselves: a timer, a checklist, a quiz. The wearer says "set a
// timer for five minutes", "make a packing list for the beach" or "quiz me on the planets",
// and the answer is a tool on the display, not text about one.
//
// The tools themselves are CanUEven's own code (glasses/, on the page). The model only
// fills in words, such as the lines of a list; nothing it writes is ever run. What is asked for
// is recognised here by its wording, so a timer starts at once and needs no model at all.
import { calledByName } from './reminders.mjs';
import { listType } from '../glasses/list.js';
import { isChinese } from '../lib.mjs';
import { lengthOfTime, NUMBER, number, zhNumber, POLITE, ZH_POLITE, tidy, short, settingsChanged } from './said.mjs';
import { timerRequest, timerText, clockAnswer } from './timers.mjs';
import { apart, thing } from '../talk/things.mjs';
import { TIMER_WORD } from '../talk/timer.mjs';
import { pictureHeld, pointsAt, pointsAtPicture, withPicture } from './photo.mjs';
import { toolOff, offSaid } from './off.mjs';
import { savedStay } from './reminders.mjs';
export { lengthOfTime, NUMBER, number, zhNumber };

export const MOST_ITEMS = 20;              // lines in a list

// ---- what was asked for ---------------------------------------------------------------
/** Words that name nothing by themselves: no line for a list. "The ingredients" of a recipe are not known here either. */
export const ONLY_POINTS = /^(?:(?:(?:all|of|the|my|its) )*ingredients?|(?:所有|全部)?的?(?:食材|配料)|(?:all (?:of )?)?(?:this|that|it|these|those|them)(?: all)?(?: (?:ones?|things?|items?|stuff|ingredients?|note|message|sentence))?(?: (?:here|too|as well))?|[这這那它](?:一)?(?:个东西|個東西|些东西|些東西|个事情?|個事情?|件事?|事情?|句话?|句話|段话?|段話|个|個|些|条|條|项|項)?|[这這那](?:些|个|個|种|種)?(?:材料|食材|配料)|它们|它們)$/iu;
/** With a picture held, is a list or a quiz about what is in it ("quiz me on this page")? */
function aboutPicture({ kind, topic }) {
  const it = kind === 'quiz' ? topic : isChinese(topic) ? topic.replace(/的?(?:购物|購物|采购|採購|行李|待办|待辦|检查|檢查)?(?:清单|清單)$/u, '') : topic.match(/list for (.+)$/i)?.[1] ?? '';
  return ONLY_POINTS.test(it) || pointsAtPicture(it);
}

// both languages in one sentence: "milk 和 coffee", "鸡蛋 and 面包". In a Chinese one "and" parts only beside Chinese: "mac and cheese" is a name
const BETWEEN = /[，,、；;]|还有|還有|以及|和|\band then\b|\band\b|\bplus\b/iu;
const BETWEEN_ZH = /[，,、；;]|还有|還有|以及|和|(?<=\p{Script=Han}\s*)\band\b|\band\b(?=\s*\p{Script=Han})/iu;
/** Things said one after another: "milk, eggs and bread" -> three lines. */
export function saidItems(text, most = MOST_ITEMS) {
  const parts = String(text ?? '').split(isChinese(text) ? BETWEEN_ZH : BETWEEN);
  return [...new Set(parts.flatMap((p) => apart(p)).map((p) => short(p.replace(/^\s*(?:some|an?|the)\s+/i, ''))).filter((p) => p && !/^(?:um+|uh+|erm?|嗯+|呃+)$/i.test(p)))].slice(0, most);
}
/** All that was said, for a list order: what is over the limit is said to be left out (withItems). */
const allItems = (text) => saidItems(text, Infinity);
/** What goes on with a list order: "and bread", "Butter. And some eggs too." Only things that are surely things
 *  (known by name, or said with "a" or "some"); null when anything else is in it. */
export function moreThings(text) {
  const all = [];
  for (const sentence of String(text ?? '').split(/[.!;,]|\b(?:and then|and|plus)\b/i)) {
    const p = sentence.trim().replace(/^(?:(?:also|then|oh)\b[\s,]*)*(?:(?:add|put)\s+)?/i, '').replace(/\s+(?:too|as well|please)$/i, '');
    if (!p || /^(?:also|too|please)$/i.test(p)) continue;
    const items = saidItems(p);
    if (!items.length || /\b(?:to|on|my|list|timers?|it|them|that|this)\b/i.test(p) || /\b(?:time|today|tonight|tomorrow|later|soon|morning|afternoon|evening|week|month|moment|while|point|day)s?\b/i.test(p) || !(/^(?:a|an|some)\s+[\w'-]+(?: [\w'-]+)?$/i.test(p) || items.every((i) => thing(i) >= 0))) return null;
    all.push(...items);
  }
  return all.length ? all : null;
}
const OCCASION = /\b(?:weekends?|(?:one|two|three|four|five|six|seven|\d+|a few|couple of|long|half) (?:nights?|days?|weeks?|months?|kids|children|people|adults)|trips?|travel(?:l?ing)?|holidays?|vacation|getaway|flight|journey|tour|camping|hiking|skiing|fishing|festival|wedding|party|picnic|barbecue|bbq|conference|move|moving|(?:in|at|to|for|before|by|near) (?!case\b|go\b)[\p{L}])|周末|旅行|旅游|出差|度假|露营|搬家|婚礼|[一二两三四五六七八九十\d][天晚周]|去/iu;
/** "Packing list, weekend in Whitby, two kids": what the list is for, and nothing to put on it. A list of things to do names them. */
export const isOccasion = (list, rest) => (/do|待办|待辦/iu.test(list) ? /^(?:for|before)\b/i.test(rest) : OCCASION.test(rest)) && !saidItems(rest).some((i) => thing(i) >= 0);

// words about the list are never a line on it: "olive oil put it", "write that down"
const ABOUT_THE_LIST = /\b(?:add|put|write|jot|stick|note|chuck|pop) (?:down )?(?:it|that|them|those)\b|(?:记|加|写)(?:到|在|进)(?:我的)?(?:购物|采购|买菜|待办|行李)?(?:清单|单子)|帮我记/iu;
// "妈妈说鸡蛋没了，鸡蛋加到清单上": what she said is no line beside the thing
const SPOKEN = /^(?:(?:我)?(?:妈妈?|爸爸?|老公|老婆|老板|老师|同事|朋友|室友|孩子|他|她|他们|她们|小[\u4e00-\u9fff])(?:说|讲|要求)|(?:mum|mom|dad|he|she|they|my \w+) (?:says?|said)\b)/iu;
// Only a remark that names another thing of the same list, or speaks of the list, is left out: "小米说明书" and
// "my sister said hot sauce" are things, and nothing is left out in silence
const spoken = (items) => {
  const others = items.filter((i) => !SPOKEN.test(i));
  const names = (i, o) => (isChinese(o) ? i.includes(o) : ` ${i.toLowerCase()} `.includes(` ${o.toLowerCase()} `));
  return items.filter((i) => !SPOKEN.test(i) || !(ABOUT_THE_LIST.test(i) || others.some((o) => names(i.replace(SPOKEN, ''), o))));
};
const withItems = ({ ...tool }) => ((tool.items = spoken(tool.items)), tool.items.some((i) => ONLY_POINTS.test(i) || ABOUT_THE_LIST.test(i) || pointsAt(i) === 'this') ? { kind: 'list', do: 'unnamed' }
  : tool.items.length > MOST_ITEMS ? { ...tool, items: tool.items.slice(0, MOST_ITEMS), over: tool.items.length - MOST_ITEMS } : tool);
/** With a picture held, "a checklist of this page" is one to write from it, as "a checklist for this page" is. */
function fromPicture(said) {
  const s = said.replace(/^(.*?list) (?:of|with) (?=\S)/i, '$1 for '), asked = toolRequest(s);
  if (asked?.do === 'make' && aboutPicture(asked)) return { ...asked, picture: true };
  return toolRequest(said);
}

/** What tool a sentence asks for, or null when it is an ordinary question. Narrow on purpose:
 *  "how long is a five minute timer" and "what is a checklist" are questions.
 *    { kind: 'timer', ... }  see timers.mjs
 *    { kind: 'list', do: 'make', topic } | { kind: 'list', do: 'start' | 'add', title, items } | { kind: 'list', do: 'show' }
 *    { kind: 'list', do: 'unnamed' } for "add this to the list"
 *    { kind: 'quiz', do: 'make', topic } */
export function toolRequest(text) {
  const whole = String(text ?? '').trim().replace(/[.!?。！？\s]+$/u, '');
  if (!whole || whole.length > 600) return null;
  return timerRequest(whole) ?? pointed(whole) ?? listFirst(whole) ?? (isChinese(whole) ? zhRequest(whole) : enRequest(whole));
}

// ---- the thing first, then where it goes: "we need butter, put it on the shopping list", 我要买纸巾，帮我记到清单上 ----
const POINTED = /^(?<x>.+?)(?:\s*[,.;]\s*|\s+)(?:(?:so|and|then|also|please|can you|could you)[, ]+)*(?:add|put|write|jot|stick|chuck|pop|note|throw|include)(?: down)? (?:it|that|them|those|these)(?: down)?(?: (?:on|to|onto|in|into) (?:(?:the|my|our) )?(?<list>(?:(?:shopping|grocery|groceries|to-?\s?do|packing|check) ?)?list|shopping|groceries|to-?\s?dos?))?(?: (?:too|as well|please))*[.!]*$/i;
const NEEDED = /^(?:(?:i|we)(?:'ve| have|'d| would)? (?:really |also |still )?(?:need|want|have|got|like|should|must|gotta)(?: to)? |(?:need|have) to )/i;
const RUN_OUT = /^(?:(?:we|i)(?:'re|'m| are| am) (?:all |nearly |almost )?out of |(?:we(?:'ve| have) )?run out of )/i;
const NOT_A_WISH = /[?]|\b(?:do not|don't|not|never|didn't|said|says|told|was|were)\b|^(?:did|do|does|should|can|could|would|will|is|are|am|has|if|when|why|what|how|who|where|which|whose|have you)\b/i;
const ZH_POINTED = /^(?<x>[^，,。；;？?]+)[，,。]\s*(?:所以|那就?|就)?(?:请|麻烦|帮我|给我|你)*(?:把(?:它们?|这个|那个|这些))?(?:记|加|写|放|添)(?:一下)?(?:到|进|在|上)(?:我的)?(?:(?<list>购物|采购|买菜|行李|打包)?(?:清单|单子|列表)|(?<todo>待办)(?:清单|单子|列表)?)(?:里面?|上面?|中)?[吧啦]?[。！!]*$/u;
const ZH_NEED = /^(?:(?:我们?|家里|对了|哦|那)(?:现在|还)?)*(?:没有?(?<gone>[^了没有]{1,12})了|(?<out>[^了没快不]{1,12}?)(?:也|都|全|快要|快|已经|马上要)*(?:用完|用光|喝完|喝光|吃完|吃光|没有|没)了|(?:(?:要|想要?|得|需要|打算|应该|还要|还得)(?:去)?)(?<need>.{1,20})|(?<buy>买.{1,20}))$/u;
// "we finished the coffee, add it to the list", "the milk's gone off, put it on the list": the thing is to be bought
const HAD_UP = /^(?:(?:we|i)(?:['’]ve| have)?(?: just)? (?:finished|used up) (?:all )?(?:of )?(?:(?:the|our|my) )?(.+)|(?:(?:the|our|my) )?(.+?)(?:['’]s| is| has|['’]ve| have) gone (?:off|bad|sour|mouldy|moldy|stale))$/i;
function pointed(whole) {
  if (isChinese(whole)) {
    const got = whole.replace(/^(?:(?:嗯+|呃+|啊|哦|那个|对了)[，,。、\s]*)+/u, '').match(ZH_POINTED), need = got?.groups.x.match(ZH_NEED);
    if (!need || /[吗呢]|不|别/u.test(got.groups.x)) return null;
    const { list, todo } = got.groups, wish = need.groups.need ?? need.groups.buy, named = todo ? { name: 'todo' } : list ? named_(`${list}清单`) : {};
    const x = need.groups.gone ?? need.groups.out ?? (todo ? wish : wish.replace(/^(?:再)?(?:买|带|拿)(?:一?点儿?|一?些|一个)?/u, ''));
    return x ? withItems({ kind: 'list', do: 'add', title: '', ...named, items: todo ? [x] : allItems(x) }) : null;
  }
  const got = whole.match(POINTED);
  if (!got) return null;
  const { list } = got.groups, x = got.groups.x.replace(/^(?:(?:oh|so|and|also|ok|okay|actually)[, ]+)+/i, '').replace(/[, ]+(?:as well|too)$/i, '').trim();
  if (NOT_A_WISH.test(x) || /^order\b/i.test(x) || /[,;]\s*(?:(?!and\b)\w+ ){4,}/i.test(x)) return null;
  const out = x.match(RUN_OUT), need = x.match(NEEDED), name = /to-?\s?do/i.test(list ?? '') ? { name: 'todo' } : /shop|grocer/i.test(list ?? '') ? { name: 'shopping' } : /pack/i.test(list ?? '') ? { name: 'packing' } : {};
  // only where every one is a thing known by name: "the alarm's gone off" and "we finished the report" are not taken here
  const had = x.match(HAD_UP), used = had && !/todo|packing/.test(name.name ?? '') ? allItems(had[1] ?? had[2]) : [];
  if (used.length && used.every((i) => thing(i) >= 0)) return withItems({ kind: 'list', do: 'add', title: '', ...(list ? name : { name: 'shopping' }), items: used });
  let rest = x.slice((out ?? need)?.[0].length ?? 0);
  if (name.name === 'todo') return rest.split(' ').length <= 10 && !/,/.test(rest) ? withItems({ kind: 'list', do: 'add', title: '', ...name, items: [rest] }) : null;
  rest = rest.replace(/^(?:to )?(?:buy|get|pick up|grab) (?:(?:some|more) )?/i, '');
  const items = allItems(rest).map((i) => i.replace(/^(?:some|more) /i, ''));
  // what names no list is taken only for what surely goes on one; "get the door, put it on the list" names no thing to buy
  if (!items.length || !items.every((i) => thing(i) >= 0 || ((out || need || list) && i.split(' ').length <= 3 && !/\b(?:it|that|this|them|i|we|you|he|she|is|are|the meeting)\b/i.test(i)))) return null;
  if (!list && !(out && items.every((i) => thing(i) >= 0))) return null;
  return withItems({ kind: 'list', do: 'add', title: '', ...(list ? name : { name: 'shopping' }), items });
}
// "shopping list: add soap", 买菜清单，加鸡蛋: the list first, and "add" is no part of the line
const LIST_FIRST = /^(?:(?:on|to|for) )?(?:(?:my|the|our) )?((?:shopping|grocery|groceries|to-?\s?do|packing|check) ?list)\s*[,:;]?\s+(?:please )?(?:add|put|include|throw in|stick on|chuck on|pop on)\s+(?!(?:to|on|up)\b)(.+)$/i;
const ZH_LIST_FIRST = /^(?:我的)?((?:购物|采购|买菜|行李|打包|待办)(?:清单|单子|列表))(?:里面?|上面?|中)?\s*[，,:：]?\s*(?:请|帮我)?(?:再|还要)?(?:添加|加上|加入|记上|写上|加(?!班|油|薪|湿|热|州|菲|工|盟|入))(?:一下)?\s*[:：，,]?\s*(.+)$/u;
function listFirst(whole) {
  const got = whole.match(isChinese(whole) ? ZH_LIST_FIRST : LIST_FIRST);
  if (!got || /[?？吗]$/u.test(whole)) return null;
  const name = /to-?\s?do|待办/i.test(got[1]) ? { name: 'todo' } : /shop|grocer|购物|采购|买菜/i.test(got[1]) ? { name: 'shopping' } : named_(got[1]);
  const items = allItems(got[2].replace(/(?:\s*,)?\s+(?:too|as well|please)$/i, ''));
  return items.length ? withItems({ kind: 'list', do: 'add', title: '', ...name, items }) : null;
}

/** Is the whole sentence one of the two above? Then every word of it is used. */
export const listSaidWhole = (text) => { const s = String(text ?? '').trim().replace(/[.!?。！？\s]+$/u, ''); return Boolean(pointed(s) ?? listFirst(s)); };

const named_ = (phrase) => { const name = listType(phrase); return name ? { name } : {}; };     // which list was named

const TASK = /^(?:(?:oh|and|also)[, ]+)*(?:(?:add|create|make|put in)\s+(?:a|another|one more)(?:\s+new)?\s+(?:task|to-?\s?do)(?:\s+item)?(?:\s*[:,]\s*|\s+(?=to\s))|new (?:task|to-?\s?do)\s*[:,]\s*)(.+)$/i;
const NO_TASK = /^(?:my|the|this|that|our|an?|it)\b|\b(?:list|calendar|apps?)$|\bremind me\b/i;
function enRequest(whole) {
  const s = whole.replace(POLITE, '');
  const seen = s.match(/^(?:show|open|see|go back to|bring up|read)(?: me)? (?:the |my )?((?:check|to-?\s?do |shopping |packing |grocery )?\s?list)$/i);
  if (seen) return { kind: 'list', do: 'show', ...named_(seen[1]) };
  // "add a task: pay the rent", "new task, call mum": one line on the to-do list, never cut at an "and"
  const task = s.match(TASK)?.[1].replace(/^to\s+/i, '').replace(/,?\s+(?:too|as well|please)$/i, '').trim();
  if (task && !NO_TASK.test(task)) return withItems({ kind: 'list', do: 'add', title: '', name: 'todo', items: [task] });
  const add = s.match(/^(?:add|put)\s+(.+?)\s+(?:to|on)\s+(?:the |my )?((?:check|to-?\s?do |shopping |packing |grocery )?\s?list)$/i);
  // "bread on my to-do list and milk on my shopping list" is two orders, never one line
  // "put the eggs back on the list": "back" is no part of the line. "add call Sam back to my list" keeps it
  const again = add?.[1].match(/^(.+?) back$/i)?.[1], gone = again && allItems(again).every((x) => thing(x) >= 0) ? again : null;
  if (add) return /\b(?:on|onto|into|to) (?:my|the) (?:[\w-]+ )?list\b/i.test(add[1]) ? null : withItems({ kind: 'list', do: 'add', title: '', ...named_(add[2]), items: allItems(gone ?? add[1]) });
  // several sentences in one breath, "add eggs to my list. Bread. And butter.": every thing goes on
  const on = (/^i (?:need|want) /i.test(whole) ? whole : s).match(/^(?:add|put|i need|i want)\s+(.+?)\s+(?:to|on)\s+(?:the |my )?((?:check|to-?\s?do |shopping |packing |grocery )?\s?list)(?:\s*[.!;,]\s*|\s+(?=(?:and|plus)\b))(.+)$/i);
  const after = on && !/\blist\b/i.test(on[1]) && moreThings(on[3]);
  if (after) return withItems({ kind: 'list', do: 'add', title: '', ...named_(on[2]), items: [...new Set([...allItems(on[1]), ...after])] });
  // "add to my list, umbrellas, and, and the tickets": the list first. And "add umbrellas to my list, and the tickets":
  // what is named after the list, with "a" or "the" before it, is a line too, unless it is an order of its own
  const first = s.match(/^(?:add|put) (?:to|on) (?:the |my )?((?:check|to-?\s?do |shopping |packing |grocery )?\s?list)\s*[,:]\s*(.+)$/i);
  const also = first ? null : s.match(/^(?:add|put)\s+(.+?)\s+(?:to|on)\s+(?:the |my )?((?:check|to-?\s?do |shopping |packing |grocery )?\s?list)(?:\s*,\s*(?:and\b[\s,]*)*|\s+and\b[\s,]*(?:and\b[\s,]*)*)((?:also\s+)?(?:a|an|the|some)\s+.+)$/i);
  const more = first ? first[2] : also && !/\b(?:timers?|alarms?|countdown|reminder|list|set|start|add|put|remind|call|send|text|email|order|buy|cancel|stop|open|show|what|when|where|how|why|who)\b/i.test(also[3]) ? `${also[1]}, ${also[3].replace(/^also\s+/i, '')}` : '';
  if (more && !/\b(?:set|start|remind me|timer for|what|when|how)\b/i.test(more)) {
    const items = allItems(more.replace(/\band\b(?:[\s,]*\band\b)+/gi, 'and'));
    if (items.length) return withItems({ kind: 'list', do: 'add', title: '', ...named_(first ? first[1] : also[2]), items });
  }
  const named = s.match(/^(?:(?:make|create|start|write|build|give|begin)(?: me| us)?\s+)?(?:an?\s+|my\s+|the\s+|new\s+)*((?:shopping|grocery|packing|to-?\s?do|check)\s?-?list)\s*(?:with|:|,|of)\s*(.+?)(?:[\s,]+please)?$/i);
  if (named && /pack|do|check/i.test(named[1]) && /,|:|packing list of/i.test(s.slice(named[1].length, -named[2].length)) && isOccasion(named[1], named[2])) return { kind: 'list', do: 'make', topic: short(`${tidy(named[1])} for ${named[2]}`, 200) };
  if (named && saidItems(named[2]).length) return withItems({ kind: 'list', do: 'start', title: short(named[1].charAt(0).toUpperCase() + named[1].slice(1), 30), items: allItems(named[2]) });
  const list = s.match(/^(?:make|create|write|build|give|start|prepare)(?: me| us)?\s+(?:an?\s+|my\s+|the\s+|new\s+)*((?:[\w'-]+\s+){0,4}?)(check\s?-?list|packing list|shopping list|grocery list|to-?\s?do list)(?:\s+(?:for|to|about|of|on)\s+(.+))?$/i);
  if (list && (tidy(list[1]) || list[3] || !/^check|^to/i.test(list[2]))) return { kind: 'list', do: 'make', topic: short(`${tidy(list[1])} ${list[2]}${list[3] ? ` for ${list[3]}` : ''}`, 200) };
  const quiz = s.match(/^(?:quiz|test) me()(?:\s+(?:on|about|in|with)\s+(.+))?$/i)
    ?? s.match(/^(?:make|create|give|start|do)(?: me| us)?\s+(?:an?\s+|the\s+)?((?:(?:short|quick|little|hard|harder|difficult|tough|easy|easier|simple)\s+)*)quiz(?:\s+(?:on|about|for|in)\s+(.+))?$/i);
  // "quiz me on my Spanish cards" means the cards (features/cards.mjs)
  if (quiz && !/\b(?:flash ?-?cards|my (?:.+ )?cards)$|^(?:class|school)$|^(?:class|school) (?:today|tomorrow)$|\b(?:tomorrow|tonight|next week)$/i.test(` ${quiz[2] ?? ''}`.trim())) return { kind: 'quiz', do: 'make', topic: short(quiz[2] || '', 200), ...(/hard|difficult|tough/i.test(quiz[1]) ? { level: 'hard' } : /eas|simple/i.test(quiz[1]) ? { level: 'easy' } : {}) };
  return null;
}

function zhRequest(whole) {
  const s = whole.replace(ZH_POLITE, '').replace(/(?:吧|吗|嗎|好吗|好嗎|谢谢|謝謝)$/u, '');
  const seen = s.match(/^(?:看看?|显示|顯示|打开|打開)(?:我的)?((?:购物|購物|行李|待办|待辦|检查|檢查)?(?:清单|清單|列表))$/u);
  if (seen) return { kind: 'list', do: 'show', ...named_(seen[1]) };
  // "加到清单：牛奶": where it goes is said first
  const first = s.match(/^(?:加到|加入|放到|添加到)(?:我的)?((?:购物|購物|行李|待办|待辦)?(?:清单|清單|列表))(?:里|裡|中|上)?\s*[:：，,]\s*(.+)$/u);
  if (first) return withItems({ kind: 'list', do: 'add', title: '', ...named_(first[1]), items: allItems(first[2]) });
  const add = s.match(/^(?:把)?(.+?)(?:加到|加入|放到|添加到)(?:我的)?((?:购物|購物|行李|待办|待辦)?(?:清单|清單|列表))(?:里|裡|中|上)?$/u);
  // "昨天提醒我……，把牛奶加到清单" is two things, never two lines of a list
  if (add) return /(?:提醒|计时|計時).*[，,；;。]\s*把|(?:加到|加入|放到|添加到)(?:我的)?(?:购物|購物|行李|待办|待辦)?(?:清单|清單)/u.test(add[1]) ? null : withItems({ kind: 'list', do: 'add', title: '', ...named_(add[2]), items: allItems(add[1]) });
  const named = s.match(/^(?:做|列|写|寫|建|来|來)?(?:一)?(?:个|個|份|张|張)?((?:购物|購物|行李|待办|待辦|检查|檢查)(?:清单|清單))\s*[:：，,]\s*(.+)$/u);
  if (named && !/^[购購]/u.test(named[1]) && isOccasion(named[1], named[2])) return { kind: 'list', do: 'make', topic: short(`${named[2]}${named[1]}`, 200) };
  if (named) return withItems({ kind: 'list', do: 'start', title: named[1], items: allItems(named[2]) });
  const list = s.match(/^(?:做|列出?|写|寫|建|准备|準備|生成)(?:一)?(?:个|個|份|张|張)?(.{0,120}?(?:清单|清單))$/u);
  // "...，写进采购的清单" puts something on the list there is: no list to be made up
  if (list && /[进進到入](?:我的?)?(?:购物|購物|采购|採購|待办|待辦|要买|要買)[^，,。；;]{0,2}(?:清单|清單)$/u.test(list[1])) return null;
  if (list && !/^(?:检查|檢查)?(?:清单|清單)$/u.test(list[1])) return { kind: 'list', do: 'make', topic: list[1] };
  const quiz = s.match(/^(?:考考?|测试|測試)我(?:一下)?(?!的(?!.*(?:知识|知識|水平)))的?(.*)$/u) ?? s.match(/^(?:出|做|来|來)(?:一)?(?:个|個|份)?(?:关于|關於)?(.{0,40}?)的?(?:小测验|小測驗|测验|測驗|问答|問答)$/u);
  if (quiz) return { kind: 'quiz', do: 'make', topic: tidy(quiz[1].replace(/^(?:关于|關於)/u, '').replace(/的?(?:知识|知識)$|的$/u, '')) };
  return null;
}

// ---- what the model is asked to write, and how its reply is read ------------------------
// Plain lines, not JSON: a 1B model keeps to lines, and one odd line costs one line.
export const LIST_RULES = 'You write checklists for a very small display. Reply with the list only: 4 to 12 short lines, one thing to do or bring on each line, '
  + 'the most important first, at most 6 words a line. No title, no numbers, no explanation before or after. Use the language of the request.';
const LIST_SEEN = ' The user has just taken the picture. Write the list from what it shows, and copy names and amounts exactly as they stand in it.';
export const QUIZ_QUESTIONS = 5;
const SPARE = 1;                           // one more is written, because some do not pass the second look (sure, below)
// The right answer comes first and code puts the answers in a new order: a small model that has to
// name the letter of the right one names the wrong letter, or always the same one.
export const QUIZ_RULES = `You write quizzes for a very small display. Write exactly ${QUIZ_QUESTIONS + SPARE} different questions about well-known facts you are sure of. `
  + 'For each question give the right answer and then two wrong ones. Keep every question under 15 words and every answer under 6 words. Reply in exactly this form and with nothing else:\n\n'
  + 'Q1: What is the capital of France?\nRIGHT: Paris\nWRONG: Rome\nWRONG: Madrid\n\nQ2: How many legs does a spider have?\nRIGHT: Eight\nWRONG: Six\nWRONG: Ten\n\n'
  + `and so on to Q${QUIZ_QUESTIONS + SPARE}. Keep the marks Q1, RIGHT and WRONG as they are; write the rest in the language of the request.`;

const QUIZ_SEEN = `${QUIZ_RULES.replace('about well-known facts you are sure of', 'only about what the picture shows')} The user has just taken the picture. If it cannot be read, write no questions.`;

const BULLET = /^\s*(?:[-*•·–—]|\[[ xX]?\]|☐|□|\(?\d{1,2}[.):、]|[a-z][.)])\s*/u;
/** Lines of a list the model wrote: far more than it is asked for, so that a model that writes too much loses none. */
const MOST_WRITTEN = 60;
/** The lines of a list out of the model's reply; [] if there are none to use. */
/** "I'm sorry, but I can't help with that": a model that declines in words, with no list after it. */
const DECLINES = /^(?:i['’]?m (?:sorry|not able|unable)|i am (?:sorry|not able|unable)|sorry[,.]|unfortunately,? i |i (?:can['’]?t|cannot|can not|won['’]?t|will not) (?:help|assist|make|create|provide|do|write|comply|list)|as an ai\b|(?:很|非常)?抱歉|对不起|對不起|我(?:无法|無法|不能)(?:帮|幫|协助|協助|提供|列|做|满足|滿足))/iu;
export const declines = (reply) => { const lines = String(reply ?? '').split('\n').map((l) => l.trim()).filter(Boolean); return lines.filter((l) => BULLET.test(l)).length < 2 && DECLINES.test(lines[0] ?? ''); };

export function readList(reply, most = MOST_WRITTEN) {
  const lines = String(reply ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
  const marked = lines.filter((l) => BULLET.test(l));
  // where the model marks its lines, those without a mark are its introduction and goodbye
  const use = marked.length >= 2 ? marked : lines.filter((l) => !/[:：]$/u.test(l) && [...l].length <= 90);
  const items = use.map((l) => { let was; do { was = l; l = l.replace(BULLET, ''); } while (l !== was); const text = l.replace(/\*\*/g, '');
    return short(text, /\p{Script=Han}/u.test(text) ? 100 : 200); });   // the display shows the line one is on in full
  return [...new Set(items.filter((p) => p && !/^(?:um+|uh+|erm?|嗯+|呃+)$/i.test(p)))].slice(0, most);                          // the list scrolls: nothing written is dropped
}

const SMALL = /\b(?:what|which|who|is|are|was|were|the|an?|of|known|for|having|has|have|does|do|called|named)\b/g;      // "Which planet has the most moons" is "What planet is known for having the most moons"
/** The questions out of the model's reply: [{ ask, choices: [two to four], right: 0..3 }], the
 *  answers in a new order. Choices marked A, B, C with the letter of the right one are read too, and
 *  stay in their order. A question without its choices or its right answer is left out, and so is
 *  one that was there already (also in `not`, what was asked before). */
/** Two asterisks around words are the model's bold type; in "2**3" they are not. */
export const unbold = (s) => String(s ?? '').replace(/(?<![\p{L}\p{N}])\*\*(?=\S)([^*\n]+?)(?<=\S)\*\*(?![\p{L}\p{N}])/gu, '$1');
// An answer keeps what makes it another one: "-5", ".5", "C++". Only what closes a sentence goes.
const answer = (s) => { const t = [...String(s).replace(/\s+/g, ' ').trim().replace(/[\s,;.!?。，；！？]+$/u, '')]; return t.length > 40 ? `${t.slice(0, 37).join('').trimEnd()}...` : t.join(''); };
const alike = (s) => answer(s).toLowerCase().replace(/[\s"'“”‘’]/gu, '');

export function readQuiz(reply, { random = Math.random, not = [] } = {}) {
  const out = [], same = (q) => q.toLowerCase().replace(SMALL, ' ').replace(/[^\p{L}\p{N}]/gu, ''), seen = new Set(not.map(same));
  let now = null;
  const keep = () => {
    const q = now;
    now = null;
    if (!q?.ask || seen.has(same(q.ask))) return;
    let { choices, right } = q;
    if (!choices.length && q.answer && q.wrong.length) {
      const wrong = [...new Map(q.wrong.map((w) => [alike(w), w])).values()].filter((w) => alike(w) !== alike(q.answer)).slice(0, 2);
      right = Math.floor(random() * (wrong.length + 1));
      choices = wrong.length ? wrong.toSpliced(right, 0, q.answer) : [];
    } else if (right < 0 && q.answer) right = choices.findIndex((c) => alike(c) === alike(q.answer));
    if (choices.length < 2 || right < 0 || right >= choices.length || new Set(choices).size !== choices.length) return;
    seen.add(same(q.ask)); out.push({ ask: q.ask, choices, right });
  };
  for (const raw of unbold(reply).split('\n')) {
    const line = raw.trim();
    const ask = line.match(/^(?:Q(?:uestion)?|问题?|問題?)\s*\d*\s*[:：.)]\s*(.+)$/iu);
    if (ask) { keep(); now = { ask: short(ask[1], 140) + (/[?？]\s*$/.exec(ask[1])?.[0].trim() ?? ''), choices: [], right: -1, answer: '', wrong: [] }; continue; }
    if (!now) continue;
    const wrong = line.match(/^(?:WRONG|incorrect|错误(?:答案)?|錯誤(?:答案)?)\s*\d*\s*[:：]\s*(.+)$/iu);
    if (wrong) { now.wrong.push(answer(wrong[1])); continue; }
    const right = line.match(/^(?:RIGHT|(?:correct )?answer|correct|正确(?:答案)?|正確(?:答案)?|答案)\s*[:：]\s*(.+)$/iu);
    if (right) {
      const letter = now.choices.length ? right[1].match(/^\(?([A-D])(?:[).:：\s]|$)/i) : null;
      if (letter) now.right = letter[1].toUpperCase().charCodeAt(0) - 65; else now.answer = answer(right[1]);
      continue;
    }
    const choice = line.match(/^\(?([A-D])\s*[:：.)]\s*(.+)$/iu);
    if (choice && choice[1].toUpperCase().charCodeAt(0) - 65 === now.choices.length) now.choices.push(answer(choice[2]));
  }
  keep();
  return out.slice(0, QUIZ_QUESTIONS + SPARE);
}

/** Is what has arrived so far all that is needed? A small model often does not stop by itself
 *  and repeats lines until its limit; the wearer should not wait for that. Only whole lines count. */
export function enough(kind, sofar, not = [], most = QUIZ_QUESTIONS + SPARE) {
  const whole = String(sofar ?? '').split('\n').slice(0, -1);
  if (kind === 'quiz') {
    // the last question is whole only when its second wrong answer, or the letter of the right one, has arrived
    const last = whole.join('\n').split(/^\W*Q/im).at(-1), done = (last.match(/^\W*WRONG/gim)?.length ?? 0) >= 2 || (!/^\W*WRONG/im.test(last) && /[:：]\s*\(?[A-D]\)?\s*$/i.test(last));
    return (done && readQuiz(whole.join('\n'), { not }).length >= most) || whole.length > 60;
  }
  return readList(whole.join('\n')).length >= MOST_WRITTEN || whole.filter((l) => l.trim()).length > MOST_WRITTEN + 15;
}

// "cancel all timers" and nothing else: these words leave the reminders
export const ALL_TIMERS = /^(?:(?:(?:can|could|would) you |please )*(?:stop|cancel|clear|delete|remove)(?: all)?(?: (?:of )?(?:my|the))? timers(?:[,.]? (?:please|now|for me|thanks|thank you|too))*|(?:[请請]|[帮幫]我)?(?:取消|停止|[删刪]掉|[关關]掉)所有(?:的)?[计計][时時]器?(?:[，,]?(?:谢谢|謝謝))?)[.!?。！？]*$/i;

/** What a change does to the list: "Added: butter. Taken off: milk." */
export function changeText({ add, off, tick, untick, swap }, zh = false) {
  const say = (all, en, cn) => (all?.length ? [zh ? `${cn}：${all.map((x) => (x.to ? `${x.from}换成${x.to}` : x)).join('、')}。` : `${en}: ${all.map((x) => (x.to ? `${x.from} to ${x.to}` : x)).join(', ')}.`] : []);
  return [...say(add, 'Added', '已加上'), ...say(swap, 'Changed', '已改'), ...say(off, 'Taken off', '已去掉'), ...say(tick, 'Ticked', '已打勾'), ...say(untick, 'Open again', '重新打开')].join(zh ? '' : ' ');
}

// ---- the same thing as plain text ------------------------------------------------------
/** What a list did not take, said: nothing is dropped without a word. */
const leftOut = ({ over, cut }, zh) => (over ? (zh ? `有 ${over} 项没有加上，请再说一次。\n` : `${over} more ${over === 1 ? 'line was' : 'lines were'} not taken. Say ${over === 1 ? 'it' : 'them'} again.\n`)
  : cut ? (zh ? `清单太长，只取了前 ${MOST_WRITTEN} 项。\n` : `The list was longer: only the first ${MOST_WRITTEN} lines were taken.\n`) : '');
// For a screen without the tools (Try it on the computer), and for a screen reader.
export function toolText(tool, zh = false) {
  const onGlasses = zh ? '（在眼镜上打开）' : '(Opens on the glasses.)';
  if (tool.kind === 'timer') return timerText(tool, zh, onGlasses);
  if (tool.kind === 'list' && tool.do === 'change') return changeText(tool, zh);
  if (tool.kind === 'list' && tool.items) return `${tool.title ? `${tool.title}\n` : ''}${tool.items.map((i) => `- ${i}`).join('\n')}\n${leftOut(tool, zh)}${onGlasses}`;
  if (tool.kind === 'quiz') return `${tool.title}\n${tool.questions.map((q, i) => `${i + 1}. ${q.ask}\n${q.choices.map((c, n) => `   ${'ABCD'[n]}. ${c}`).join('\n')}`).join('\n')}\n${onGlasses}`;
  return onGlasses;
}

// ---- the feature, as features/index.mjs wants it ----------------------------------------
const title = (topic) => topic.charAt(0).toUpperCase() + topic.slice(1);
const LEVELS = { hard: [' Make the questions difficult, for somebody who knows the subject well.', '。题目要难一些'], easy: [' Make the questions easy, for a beginner.', '。题目要简单'] };
function quizWant({ about, level = '', used = [], zh }) {
  const [en, cn] = LEVELS[level] ?? ['', ''];
  return zh ? `主题：${about}${cn}${used.length ? `\n不要再问这些问题：\n${used.join('\n')}` : ''}` : `The subject: ${about}.${en}${used.length ? `\nAsk other questions than these:\n${used.join('\n')}` : ''}`;
}
async function writeQuiz(ctx, { about, level = '', not = [], most = QUIZ_QUESTIONS, zh }) {
  const used = not.slice(-15), want = quizWant({ about, level, used, zh });
  const questions = readQuiz(await ctx.write({ system: QUIZ_RULES, want, enough: (t) => enough('quiz', t, used, most + SPARE) }), { not: used });
  if (ctx.cfg?.provider?.cloud) return questions.slice(0, most);
  const good = [];
  for (const q of questions) if (good.length < most && await sure(ctx, q)) good.push(q);
  return good.length ? good : questions.slice(0, most);
}
/** The first question alone, as soon as it is written and checked: the glasses show it and fetch the others
 *  ('quiz-more') while it is being answered. [] when that is not possible: then the whole quiz is written. */
async function firstQuestion(ctx, { about, level, zh }) {
  if (!ctx.tools || ctx.cfg?.provider?.cloud) return [];                  // a cloud service is quick, and paid by the call
  const [q] = readQuiz(await ctx.write({ system: QUIZ_RULES, want: quizWant({ about, level, used: [], zh }), enough: (t) => enough('quiz', t, [], 1) }));
  return q && await sure(ctx, q) ? [q] : [];
}
/** Asked its own question, does the model still give the answer it called right? Measured with a
 *  1.5B model: of 30 questions 5 did not pass, 4 of them wrong or unclear, in a quarter of a second each. */
async function sure(ctx, { ask, choices, right }) {
  const said = alike((await ctx.write({ system: 'Answer the question with one of the given answers. Reply with that answer only.', want: `${ask}\n${choices.map((c) => `- ${c}`).join('\n')}`, most: 30 })
    .catch((e) => { if (ctx.cancel?.aborted) throw e; return ''; })).trim().replace(/^[-*•]\s+/u, ''));
  // only a clear other answer counts against a question
  const named = choices.findIndex((c) => alike(c) === said), inside = choices.flatMap((c, i) => (alike(c) && said.includes(alike(c)) ? [i] : []));
  return named !== -1 ? named === right : inside.length !== 1 || inside[0] === right;
}
const text = (s, most) => [...(typeof s === 'string' ? s : '')].slice(0, most).join('').trim();
// A sentence that begins with cancel, stop, turn off, 取消 … never starts a timer, whatever stands after it
const STOPS = /^(?:(?:please|can you|could you|would you|will you|ok|okay)[, ]+)*(?:cancel|stop|delete|remove|turn off|switch off|kill|clear)(?! ?watch)\s+(.+?)(?: please)?$|^(?:请|帮我|麻烦|可以|能不能|能)*(?:取消|关掉|关闭|删掉|删除|停掉|停止)(?:一下)?(.+?)[吧啊]?$|^(?:请|帮我)?把(.+?)(?:给我?)?(?:取消|关掉|删掉|删除|停掉)[了吧]?$/i;
export const stopped = (text) => { const m = STOPS.exec(String(text ?? '').trim().replace(/[.!?。！？\s]+$/u, '')), rest = m && (m[1] ?? m[2] ?? m[3]); return rest && !/^(?:它|他|这个|那个|這個|那個|it|that|this|them)$/i.test(rest) && !/[,;，；]|\b(?:and|then)\b|然后|再|吗|以后|还能|怎么|会不会/i.test(rest) ? rest : null; };
const NUMBERS = { one: 1, two: 2, three: 3, five: 5, ten: 10, fifteen: 15, twenty: 20, thirty: 30, 一: 1, 两: 2, 三: 3, 五: 5, 十: 10, 十五: 15, 二十: 20, 三十: 30 };
/** What is left of such a sentence when nothing else knew it: the one meant is stopped, or it is said that there is none. */
export const stopsOnly = {
  name: 'stops', quiet: true,
  match(text, ctx) {
    const rest = ctx.tools && ctx.about?.kind !== 'list' && ctx.about?.kind !== 'app' && stopped(text);
    if (!rest || /\b(?:lists?|app|button|all|every|meeting|appointment)\b|清单|应用|按钮|所有|全部|会议/i.test(rest)) return null;
    if (!/\b(?:timers?|alarms?|reminders?)\b|计时|闹钟|提醒|定时|\b\d+ ?(?:minutes?|mins?|hours?|seconds?)\b|分钟|小时|秒/i.test(rest) && toolRequest(rest)?.kind !== 'timer' && !/^\d{3,4}$/.test(rest)) return null;
    const name = rest.replace(/\b(?:the|my|a|an|that|this|for|at|number|of|to|timers?|alarms?|reminders?)\b|计时器|计时|闹钟|提醒我?|定时器?|的|个/gi, ' ').replace(/\s+/g, ' ').trim();
    if (!name) return null;
    const timers = ctx.about?.timers ?? ctx.timers ?? [], long = /^(\d+|[a-z]+|[一两三五十二]+)[ -]?(minutes?|mins?|hours?|seconds?|secs?|分钟|小时|秒钟?)$/i.exec(name);
    const length = long ? (Number(long[1]) || NUMBERS[long[1].toLowerCase()] || 0) * (/^(?:h|小)/i.test(long[2]) ? 3600 : /^(?:s|秒)/i.test(long[2]) ? 1 : 60) : 0;
    const low = name.toLowerCase(), found = timers.filter((t) => (length ? t.seconds === length : t.label && (String(t.label).toLowerCase().includes(low) || low.includes(String(t.label).toLowerCase()))));
    return { name, length, count: found.length, label: found[0]?.label ?? '', byTime: /^\d{1,2}(?:[:.]?\d{2})?(?: ?[ap]\.?m\.?)?$|[点點]/i.test(name) && timers.some((t) => t.at) };
  },
  async run({ name, length, count, label, byTime }, ctx) {
    const off = toolOff(ctx, { kind: 'timer', do: 'stop' });
    if (off) return offSaid(ctx, off);
    const say = async (en, zh) => ({ reply: ctx.zh ? await ctx.script(zh) : en });
    if (count === 1) { const tool = { kind: 'timer', do: 'stop', ...(length ? { length } : { name: label }) }; return { reply: toolText(tool, ctx.zh), tool }; }
    if (count) return say(`More than one is called ${name}. Say more of its words.`, '不止一个，什么都没有改。请多说几个字。');
    if (byTime) return say('Nothing was changed. Say the words of the reminder, not its time.', '什么都没有改。请说提醒的内容，不要说时间。');
    return say(`No timer or reminder called ${name}.`, '没有这样的提醒或计时器，什么都没有改。');
  },
};

export default {
  name: 'basics',
  phone: {
    /** "Five new questions" at the end of a quiz. not: what was asked already. */
    'POST quiz-more': async (ctx, { body }) => {
      const zh = /^zh/.test(body?.lang), not = (Array.isArray(body?.not) ? body.not : []).slice(-15).map((q) => text(q, 200)).filter(Boolean);
      const old = settingsChanged(ctx, body?.since, zh);                  // its subject and questions can be from the time Work IQ was on
      if (old) return { over: await ctx.script(old) };
      const questions = await writeQuiz(ctx, { about: text(body?.about, 200) || (zh ? '常识' : 'general knowledge'), level: text(body?.level, 10), not, most: Math.min(QUIZ_QUESTIONS, Math.max(1, Math.floor(Number(body?.most)) || QUIZ_QUESTIONS)), zh });
      if (!questions.length) throw new Error(zh ? '模型没有写出新题目。' : 'The model did not come up with new questions.');
      return { questions };
    },
  },
  match(text, ctx) {
    const asked = pictureHeld() ? fromPicture(String(text ?? '')) : toolRequest(text);
    if (asked?.kind === 'timer' && asked.do === 'start' && stopped(text)) return null;
    // "cancel my alarm for 930" with no timer of that number: "No timer or reminder called …", not "No timer is running"
    const number = ctx?.tools && asked?.kind === 'timer' && asked.do === 'stop' && /^\D{0,2}?(\d{3,4})$/u.exec(asked.name ?? '')?.[1];
    // what reminders.mjs knows by its words is left to it; the rest is answered here and never sent on ("stop my 930 timer")
    if (number && !(ctx.about?.timers ?? ctx.timers ?? []).some((t) => String(t.label ?? '').includes(number))) return !isChinese(String(text)) && calledByName.match(text, ctx) ? null : { kind: 'none', number };
    // "budget 45 minutes, email 20" said to an open app is its own: a timer starts there only when a timer is asked for
    if (ctx?.about?.kind === 'app' && asked?.kind === 'timer' && asked.do === 'start' && !TIMER_WORD.test(text)) return null;
    // 提前二十分钟提醒我, with a reminder for a time of day running, moves that one (talk/timer.mjs)
    return asked?.do === 'before' && isChinese(text) && (ctx?.about?.timers ?? ctx?.timers)?.some((t) => t.at) ? null : asked;
  },
  says: [
    { group: 'time', en: 'Set a timer for five minutes', zh: '五分钟计时', command: true, about: { en: 'It runs on behind other screens, and shows when time is up.', zh: '后台继续计时，时间到会提示。' } },
    { group: 'time', en: 'Make a packing list for a weekend', zh: '做一个周末行李清单', command: true, about: { en: 'A list to tick off, line by line.', zh: '一份可以逐项打勾的清单。' } },
    { group: 'learn', en: 'Quiz me on the planets', zh: '考考我行星的知识', command: true, about: { en: 'Five questions. Answer with a tap.', zh: '五道题，轻点回答。' } },
  ],
  async run(wanted, ctx) {
    if (wanted.kind === 'none') return { reply: ctx.zh ? await ctx.script('没有这样的提醒或计时器，什么都没有改。') : `No timer or reminder called ${wanted.number}.` };
    let asked = wanted;
    const off = toolOff(ctx, asked);
    if (off) return offSaid(ctx, off);
    const done = (tool) => ({ reply: toolText(tool, ctx.zh), tool });
    if (asked.do === 'unnamed') return { reply: ctx.zh ? '请说出要加什么，例如“把牛奶加到清单里”。' : 'Name what to add, for example "add milk to the list".' };
    const at = asked.kind === 'timer' && clockAnswer(asked, ctx);           // "remind me at three": the hour is looked up on the phone's clock
    if (at) return at;
    // "stop all timers" leaves the reminders that run, and says so
    const only = asked.kind === 'timer' && asked.do === 'stop' && asked.all && !asked.both && ALL_TIMERS.test(String(ctx.text ?? '').trim());
    if (only) asked = { ...asked, only: true };
    const running = only ? ctx.about?.timers ?? ctx.timers ?? [] : [], kept = (t) => t.at || t.remind;
    if (running.some(kept)) {
      const none = running.every(kept);                                    // first what became of the timers, then what is still there
      return { reply: `${ctx.zh ? `${none ? '现在没有计时。' : '所有计时都已停止。'}提醒还在。要一起取消，请说“取消所有计时器和提醒”。` : `${none ? 'No timer is running.' : 'All timers stopped.'} Your reminders stay. To stop them too, say: stop all timers and reminders.`}\n${toolText(asked, ctx.zh)}`, tool: asked };
    }
    const stays = await savedStay(asked, ctx);                                    // "stop all timers and reminders", with one saved
    if (stays) return { reply: `${stays}\n${toolText(asked, ctx.zh)}`, tool: { ...asked, stays } };
    if (asked.do !== 'make') return done(asked);
    // about the picture in use: it goes along, and what comes out says that it can be misread
    const write = async (p) => (asked.picture ? withPicture(ctx, (it) => ctx.write({ ...p, ...it })) : { raw: await ctx.write(p) });
    const made = (tool, check) => { const all = done({ ...tool, mark: check || ctx.mark }); return check || ctx.mark ? { ...all, reply: `${all.reply}\n${check || ctx.mark}` } : all; };
    if (asked.kind === 'list') {
      const { reply, raw, check } = await write({ system: LIST_RULES + (asked.picture ? LIST_SEEN : ''), want: ctx.text, enough: (t) => enough('list', t) });
      if (reply) return { reply };
      if (declines(raw)) return { reply: ctx.zh ? await ctx.script('模型不愿意写这个清单。请换个说法。') : 'The model declined to make that list. Say it in other words.' };
      const items = readList(raw, Infinity), more = items.length >= MOST_WRITTEN;                   // there, the model is stopped: more may have been coming
      if (items.length) return made({ kind: 'list', do: 'start', title: title(asked.topic), items: items.slice(0, MOST_WRITTEN), ...(more ? { cut: true } : {}) }, check);
      return { reply: ctx.zh ? '模型没有写出清单，请换个说法。' : 'The model did not come up with a list. Say it another way.' };
    }
    const about = asked.picture ? (ctx.zh ? '图片里的内容' : 'what the picture shows') : asked.topic || (ctx.zh ? '常识' : 'general knowledge'), level = asked.level ?? '';
    const { reply, raw, check } = asked.picture ? await write({ system: QUIZ_SEEN, want: quizWant({ about, level, zh: ctx.zh }), enough: (t) => enough('quiz', t) }) : {};
    if (reply) return { reply };
    // the second look asks without the picture, so a quiz about one goes without it, and there is no "new questions"
    const one = asked.picture ? [] : await firstQuestion(ctx, { about, level, zh: ctx.zh });
    const questions = asked.picture ? readQuiz(raw).slice(0, QUIZ_QUESTIONS) : one.length ? one : await writeQuiz(ctx, { about, level, zh: ctx.zh });
    if (questions.length) return made({ kind: 'quiz', do: 'start', title: (!asked.picture && title(asked.topic)) || (ctx.zh ? '小测验' : 'Quiz'), ...(asked.picture ? {} : { about, level }), questions, ...(one.length ? { of: QUIZ_QUESTIONS } : {}) }, check);
    return { reply: ctx.zh ? '模型没有写出测验，请换个主题，或在电脑上换一个大一点的模型。' : 'The model could not write that quiz. Try another subject, or a bigger model on the computer.' };
  },
};
