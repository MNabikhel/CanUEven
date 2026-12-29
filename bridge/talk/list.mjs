// Lists, the way people ask for them: "uh, new list: tape, sandpaper", "can you write me up a list of what we need for
// the beach", "where's my list gone?". What is said about the list on the display is read in on-list.mjs.
import { LOST, loosen } from './words.mjs';
import { plain, thing } from './things.mjs';
import { ASKS, FIX, SMALL_TALK, TYPE, ZH, ZH_ASKS, ZH_LIST, changes, clean, things } from './on-list.mjs';
import { findLine, listType, otherThanShopping } from '../glasses/list.js';
import { isOccasion, MOST_ITEMS, changeText, toolText, moreThings, toolRequest, listSaidWhole } from '../features/basics.mjs';

const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const UNDO = /^(?:no,? )?(?:un-?do|re-?do|revert|(?:take|put|bring|change) (?:that|it|this|them) back(?: (?:how|as|the way) it was)?|(?:put|bring|get) (?:it|them|that|those|everything) all back|(?:put|bring|get) all of (?:it|them) back|un-?do (?:that|it|this|the last (?:one|change|thing))|put (?:it|that) back in|that was (?:a mistake|an accident|wrong)|i (?:did not|didn't) (?:mean|want) (?:that|to do that))(?: again)?$/;
const ZH_UNDO = /^(?:把|将)?(?:刚才的?|刚刚的?|上一步|那个|它|这个)*(?:撤销|撤消|撤回|收回|复原|还原|恢复|重做|放回去|加回来|加回去|改回去|改回来|退回去)(?:一下|上一步|刚才的?|它|吧|修改|操作)*$/u;
// "不清了，撤销", "don't clear it, undo": what stands before "undo" only says that the change is not wanted
const REGRET = /^(?:(?:no|oh|wait|actually|sorry|never ?mind|on second thoughts?|i changed my mind|keep (?:it|that|them|the list)|(?:do not|don't) (?:clear|empty|delete|wipe|remove) (?:it|that|them|(?:the|my) (?:[\w-]+ )?list)),? +)+/;
const ZH_REGRET = /^(?:(?:不清空?了|不删掉?了|别清空?了|别删掉?了|不要清空?了?|不要删了|算了|不对|哦不|啊不|等等|等一下)[，,。、\s]*)+/u;
const ENOUGH = /^(?:never ?mind|stop|(?:close|hide)(?: (?:this|that|it|the list|my list))?|enough|that(?:'s| is) (?:all|it|enough|everything)|go away|(?:i(?:'m| am) )?(?:done|finished) with (?:this|it|that|the list|my list|shopping)|put (?:it|the list|this) away)$/;
const ZH_ENOUGH = /^(?:算了|关掉|关闭|关上|关了|够了|不用了|收起来|就这些|就这样|退出|停)(?:它|清单|这个|单子)*(?:了|吧)?$/u;
const LEFT = /^(?:what(?:'s| is| else is)? (?:left|missing|still (?:open|left|missing|to (?:get|buy|do)))(?: on (?:the|my) list| to (?:get|buy|do))?|what (?:else )?do (?:i|we) still (?:need|have)(?: to (?:get|buy|do))?|what else do (?:i|we) need(?: to (?:get|buy))?|(?:我们?|单子上|清单上)?(?:还差|还剩|还缺|还要买|还有)(?:什么|哪些|哪几[样个])(?:没买|没拿|要买|要拿|东西)?)$/u;
const ZH_SHOPPING = /(?:要买的?东西的?|要买的|买东西的|买菜的)(?=清单|单子|列表)/u;
const CLEAR = new RegExp(`^(?:(?:clear|empty|wipe|delete|remove|erase|throw away|scrap|bin|get rid of) (?:(?:the|my|that|this|whole|entire|all of|everything (?:on|off|from)) )+(?:${TYPE} ?)?list|(?:clear|remove|delete|take off) everything|(?:把)?(?:整个|这个|这张|我的)*${ZH_LIST}(?:都|全部?)*(?:清空|清掉|删掉?|删除|不要)了?|(?:清空|清掉|删掉|删除)(?:整个|这个|这张|我的)*${ZH_LIST})$`, 'u');

const LONE = /^(?:(?:oh|and|also),? )*(?:(?:remove|delete|cross off) (?<off>.{1,40}?)|take (?<off2>.{1,40}?) off|add (?<add>.{1,40}?))(?: (?:too|as well|please))*$/;
const ZH_LONE = /^(?:(?:哦|对了|再|还要|也)[，,]?)*(?:(?:删掉|删除|去掉)(?<off>.{1,20}?)|(?:添加|加上|加)(?<add>.{1,20}?))$/u;
const COOKING = new Set(['salt', 'water', 'sugar', 'pepper', 'oil', 'olive oil', 'flour', 'vinegar', 'soy sauce', 'ginger', 'garlic', 'honey', 'cream', 'butter', 'tea', 'wine', 'yeast', 'vanilla', 'cinnamon'].map(thing));

// "delete the first one", 删掉最后一个: the line in that place. 划掉 and "cross off" tick it, as they do a line by name
const PLACE = /^(?:(?:oh|and|also),? )*(?:please )?(?<how>delete|remove|take off|scratch|cross off|tick off|check off|tick) (?:off )?the (?<which>first|last) (?:one|item|line|thing)(?: off)?(?: (?:too|as well|please))*$/;
const ZH_PLACE = /^(?:(?<how>删掉|删除|去掉|划掉|打勾|勾掉)(?<which>第[一二三四五六七八九十]|最后一)[个项条]|(?:把)?(?<which2>第[一二三四五六七八九十]|最后一)[个项条](?<how2>删掉|删了|去掉|划掉|打勾|勾掉))$/u;
// of a list whose lines are not here: said to be had or done, of what everybody buys. "The food is done" is none
const HAD = /^(?:(?:oh|and|also|ok|okay|right),? )*(?:(?:(?:i|we)(?:'ve| have)? )?(?:(?:just|already|finally) )?(?:got|bought|grabbed|picked up) (?:the |some |my )?(?<x>.{1,30}?)(?: (?:now|too|as well))*|(?:the )?(?<y>.{1,30}?) (?:is|are) (?:done|bought|in the (?:cart|basket|trolley|bag)))$/;
const ZH_HAD = /^(?:(?:哦|对了)[，,]?)*(?:(?:我们?)?(?:已经)?(?:买到|买了|拿到|拿了)(?<x>.{1,12}?)了?|(?<y>.{1,12}?)(?:已经)?(?:买到了|拿到了|买了|拿了))$/u;

// "put the eggs back on the list", 把鸡蛋加回清单. Without the list named it can be said of the milk in one's hand, so
// only what was just taken off goes back then. "back in the fridge" matches neither.
const BACK = new RegExp(`^(?:(?:oh|and|also|actually|sorry|no|wait|ok|okay),? )*(?:please )?(?:put|add|get|bring|stick|chuck|pop) (?<x>.+?) back(?<list> (?:on|onto|to|in|into)(?: to)? (?:the|my|our|that) (?:${TYPE} ?)?list)?(?: (?:again|too|as well|please))*$`);
const ZH_BACK = new RegExp(`^(?:(?:哦|对了|还是)[，,]?)*(?:把)?(?<x>.+?)(?:重新|再|还是)?(?:放回|加回|添回)(?:到|去|来)?(?<list>(?:我的)?(?:购物|采购|买菜|行李|待办|任务)?(?:清单|单子|列表)(?:里面?|上|中)?)?(?:去|来)?$`, 'u');

// ---- "where's my list gone?" ---------------------------------------------------------------
const MINE = new RegExp(`\\b(?:my|the|that|this|our)\\b (?:(?:last|old|same|previous|whole|current|little|other|first) )?(?:${TYPE} ?)?list\\b(?! of\\b)`);
// "is milk on the list?": a list that is named, or a thing that is on it or that everybody buys. "Is my name on the list?" and
// "the list the doctor gave me" are about another
const ON_IT = new RegExp(`^(?:is|are) (?<x>.+?)(?: (?:already|still|not))? on (?:(?<mine>my)\\b|the (?<kind>${TYPE} ?)?list(?: (?:already|yet|now))?$)`);
const ZH_ON_IT = new RegExp(`^(?:我的)?${ZH_LIST}(?:里|上)面?(?:有没有(?<x>[^，,。]{1,12})|(?:已经)?有(?<y>[^，,。]{1,12})吗)$|^(?<z>[^，,。]{1,12})在(?:我的)?${ZH_LIST}(?:里|上)面?了?吗$`, 'u');
function asksOnIt(s, zh, lines) {
  const { x, y, z, mine, kind } = s.match(zh ? ZH_ON_IT : ON_IT)?.groups ?? {};
  return Boolean(mine || kind || things(x ?? y ?? z ?? '')?.some((i) => thing(i) >= 0 || findLine(lines, i) !== -1));
}
const SEE = /\b(?:see|show|where|pull|bring|get|go|look|read|display|open|again|back|gone|view|give|there|what (?:was|is)|what's|what do (?:i|we) have|need|check(?= (?:my|the)\b))\b/;
const NOT_SEE = /\b(?:add|remove|delete|off|cross|tick|why|how|should|best|clear|empty|share|send|print|email|long|too|means?|mistakes?|better|order|new|another)\b/;
const ZH_MINE = new RegExp(`${ZH_LIST}|(?:记|列|写)(?:下来?|好|过)?的(?:那|这|东西|菜|些|个)`, 'u'), ZH_SEE = /看|调出|打开|显示|在哪|去哪|哪儿|哪里|回[到去]|show|呢$|咧|拿出来|找出来|翻出来|再/u, ZH_NOT_SEE = /为什么|怎么[写列做样]|是什么|什么是|意思|加[上到入]?|删|去掉|换成|改成|新的?|(?:[写列做建]|(?<!打)开)[一个张份]|发给|好看|电影|讲|一回事/u;
function shows(s, zh, lines) {
  if (s.length > 160) return false;
  if (zh) return ZH_MINE.test(s) && !ZH_NOT_SEE.test(s) && (ZH_SEE.test(s) || asksOnIt(s, zh, lines) || new RegExp(`^(?:我的|这个?|那个?|刚才的?)*${ZH_LIST}(?:(?:里|上)面?有(?:些)?(?:什么|哪些|啥).*)?$`, 'u').test(s));
  return MINE.test(s) && !NOT_SEE.test(s) && !/\bget rid\b/.test(s) && (SEE.test(s) || asksOnIt(s, zh, lines) || new RegExp(`^(?:the|my|that) (?:${TYPE} ?)?list(?: again| from (?:before|earlier))?$`).test(s));
}

// ---- "make a list, uh, soy sauce, ginger" ---------------------------------------------------
const MAKE = '(?:make|write(?: up| down| out)?|do|\\w+ up|draft|create|prepare|put together|give|come up with|need|build|compile|start|open|begin|set up|generate|get|want|help(?: me| us)?(?: to)?(?: (?:make|with|write|do|create))?)(?: me| us| up| out)*';
const HEAD = new RegExp(`^(?:${MAKE} )?(?:(?:a|an|one|the|my|some|another|new|quick|little|short|simple) )*(?:(?<type>${TYPE}) ?-?)?list\\b(?: for (?:me|us))?(?: ah| lah| down)?(?: (?<of>with|of|that has))?(?: (?<rest>.+))?$`);
const JOT = /^(?:(?:note|jot|write|take|put)(?: (?:this|that|these|those|the following|it|them|all that|all of that|there|for me|a note))* down(?: for me)?(?: (?:the following|this|these))?|(?:note|take a note)(?: there| this| the following| for me| down)*)(?: (?<rest>.+))?$/;
const ZH_HEAD = new RegExp(`^(?:(?:写|做|列|开|建|来|记|弄|整|make|new)(?:下|出)?(?:一|个|张|份|a)*)?\\s*(?:新的?)?(?<type>${ZH_LIST})(?:上|里)?(?:有|写)?(?<rest>.*)$`, 'u');
const ZH_JOT = /^(?:我们?|今天)*(?:记(?:一下|下来|下|到|住|个东西|几样东西|几样)+|(?:要|需要|得)(?:去)?(?:买|进货|带|采购|拿)的(?:东西)?(?:有|是)?)(?<rest>.*)$/u;
// "the rattle from the back": on a list that is asked for, a thing with its place is a line too
const PLACED = /^(.+?) (?:from|in|on|at|under|behind|near) (?:the|my|our|his|her) [a-z'-]+(?: [a-z'-]+)?$/;
function placed(x) {
  const all = x.split(/\band then\b|\band\b|\bplus\b/).map(clean).filter(Boolean).map((p) => (things(p.match(PLACED)?.[1] ?? '') ? [p] : things(p)));
  return all.length && all.every(Boolean) ? all.flat() : null;
}
/** What is named for a new list: { type, purpose, items }, or null. */
function named(raw, zh) {
  const clauses = raw.split(zh ? /[，,。；;！!？?：:…、]+/u : /[.,;:!?]+(?=\s|$)/).map((c) => c.trim()).filter(Boolean), items = [];
  let head = null, jot = false, fix = false, wanted = false, swapped = false, lost = false;
  const take = (x) => {
    const no = x.match(zh ? /^(?:不是|不要)(.+)$/u : /^not (.+)$/), gone = no && things(no[1]);
    if (gone && items.includes(gone[0])) { items.splice(items.indexOf(gone[0]), 1); swapped = true; return; }
    const all = things(fix || swapped ? x.replace(/^是/u, '') : x) ?? (head && !jot ? placed(x) : null);
    if (!all) { lost ||= Boolean(clean(x)); return; }
    if (fix) items.pop();
    fix = swapped = false; for (const i of all) if (!items.includes(i)) items.push(i);
  };
  for (const c of clauses) {
    if (FIX.test(c)) { fix = items.length > 0; continue; }
    if (zh ? ZH_ASKS.test(c) : ASKS.test(c) && !SMALL_TALK.test(c)) return null;
    const b = loosen(c).s, h = b.match(zh ? ZH_HEAD : HEAD), j = h ? null : b.match(zh ? ZH_JOT : JOT);
    if ((h || j) && !head) {
      if (h && /^of$/.test(h.groups.of ?? '') && !(things(h.groups.rest ?? '') ?? []).some((i) => thing(i) >= 0)) return null;     // "a list of games" is a question
      if (h && h.groups.rest && !things(h.groups.rest)) return null;
      head = h ?? j; jot = Boolean(j);
      if (!wanted) { items.length = 0; lost = false; }            // said before it: only talk
      if (head.groups.rest) take(head.groups.rest);
      continue;
    }
    if (/^(?:(?:i|we)(?:'ll)? )?(?:need|have|got)(?: to (?:get|buy|pick up))? |^(?:我们?)?(?:要|需要|得)买/u.test(c)) wanted = true;
    take(clean(b.replace(/^(?:(?:i|we)(?:'ll)? )?(?:need|have|got)? ?(?:to )?(?:get|buy|pick up) /, '')));
  }
  // "note for Ann, the lease is ..." is a note: a list would keep a few of its words and drop the rest
  if (jot && lost) return null;
  // "a list for the car, tyres, ..." is the car's list, and "for the car" no line of it
  const purpose = head && !jot && !zh && items.length > 2 ? items[0].match(/^for (?:(?:the|my|our) )?([a-z'-]+(?: [a-z'-]+)?)$/)?.[1] : undefined;
  if (purpose) items.shift();
  if (!head || !items.length || (items.length === 1 && thing(items[0]) < 0) || (!head.groups.type && !zh && !jot && items.length < 2)) return null;
  return { type: head.groups.type ?? '', purpose, sure: jot && items.length > 1 && (wanted || items.filter((i) => thing(i) >= 0).length * 2 >= items.length), items: items.slice(0, MOST_ITEMS) };
}

// ---- "write me a checklist for ..." ------------------------------------------------------------
const WANTED = new RegExp(`^(?:${MAKE} )?(?:(?:a|an|one|the|my|some|quick|short|proper|full|little|nice|simple|new|good|complete|detailed|kind of) )*(?<adj>(?:(?!(?:i|we|he|she|they|you|my|your|his|her|made|gave|got|had|has|is|was|of|to|a|the)\\b)[\\w'-]+ ){0,3}?)(?<type>${TYPE} ?-?)?list\\b(?: for (?:me|us)\\b)?(?<rest>.*)$`);
const FOR_DOING = /^\s*(?:for|of|with|on|about|like|which|that|to|showing|where)?\s*(?:.{0,30}\b)?(?:things?|stuff|items|everything|what|all)\b.*\b(?:needs?|needed|bring|take|pack|buy|prepare|get|must|should|have to|check|before|do)\b/, PLACES = /\bthings to (?:do|see) (?:in|at|near|around|on|with)\b/;
const ZH_VERB = /(?:写|列|做|拟|弄|整|开|来|要|准备|生成|整理|想|make|给我|搞)/u, ZH_DOING = /要带|带什么|带啥|准备|需要|要做|要买|该带|该买|要检查|检查|行李|待办|打包|注意|必备|出行|物品|东西|packing|check/u;
const ZH_REQUEST = new RegExp(`(?:你|请|麻烦|帮我|帮忙|给我|我(?=想要|要|需要))*(?:help me |make |do )?(?:想要|要|需要|写|列|做|拟|弄|整|开|来|准备|生成|整理)?(?:出来?|一下|成)?(?:一)?(?:个|份|张|a |some |些)*(?<inner>.*?)的?(?<list>${ZH_LIST})(?:给我|出来|嘛|吗)*`, 'u');
/** What the list to be written is for, as an order that basics.mjs knows, or ''. */
function wish(raw, zh, back) {
  const clauses = raw.split(zh ? /[，,。；;！!？?：:]+/u : /[.,;:!?]+(?=\s|$)/).map((c) => c.trim()).filter((c) => c && !/^(?:please|thanks|thank you|imagine|你?帮我写出来|写出来|谢谢|好吗)$/.test(c));
  if (zh) {
    if (!new RegExp(ZH_LIST, 'u').test(raw) || !ZH_VERB.test(raw) || !ZH_DOING.test(raw) || /为什么|怎么[写列做]|是什么|什么是|意思|区别|不同|[吗呢]$/u.test(raw.replace(/给我吗$/u, ''))) return '';
    const inner = clauses.map((c) => c.replace(ZH_REQUEST, (m, x) => (x ?? '')).replace(/^(?:你?帮我想一下|写一[份个张]|列一[份个张]|(?:你|请)?(?:帮我|给我)(?:写|列)(?:出来|一下)?)$/u, '').replace(/^(?:那个?|就是|我们?(?!班))/u, '').trim()).filter(Boolean);
    const type = /packing|行李|打包/.test(raw) ? '行李' : /checklist|检查/.test(raw) ? '检查' : '', topic = inner.map(back).join('，').replace(/的$/u, '');
    return topic ? `写一份${topic.slice(0, 100)}${topic.includes(type) ? '' : type}清单` : '';
  }
  for (const [n, c] of clauses.entries()) {
    const b = loosen(c).s.replace(/^help (?:me|us) (?:to )?(?=\w)/, ''), m = b.match(WANTED);
    if (!m) continue;
    const { type, adj } = m.groups, rest = m.groups.rest.trim(), after = clauses.slice(n + 1).filter((x) => !FIX.test(x) && !/^only the important/.test(x)), before = clauses.slice(0, n);
    if (/^(?:of|with|about)\b.{0,20}\b(?:reasons|questions|names|words|countries|ideas|games|films|movies|books|songs|facts|places|people)\b/.test(rest) || PLACES.test(rest) || (/\b(?:is|was|are|has)\b/.test(rest) && !/^(?:for|of)\b/.test(rest))) return '';
    if (/\b(?:the|my)\b/.test(b.slice(0, b.indexOf('list'))) && !rest && !before.length) return '';
    const generic = !type && !FOR_DOING.test(rest) && !(!rest && before.some((x) => /^what (?:do|should|must) (?:i|we)\b.*\b(?:need|pack|bring|take|do|buy)\b/.test(x))) && !/^for (?!me\b|us\b)\w/.test(rest);
    if (generic || (type && !rest && !adj.trim() && !after.length && !before.length)) return '';
    if (type && !rest.match(/^(?:for|to|of|on|about|before|when|if|with|what|so)\b/) && rest && !isOccasion(type, rest)) return '';
    const about = rest.replace(/^(?:for|of|about|on|with)\s+/, ''), thin = !about || /^(?:the same|it|that|this|(?:what|things?|stuff|everything)(?: all| that)? ?(?:i|we) (?:need|must|should|have)(?: to)? ?(?:do|bring|take|pack|buy|get)?)$/.test(about) || /^(?:what|everything|things|stuff) (?:all )?(?:i|we)\b/.test(about);
    const doing = (x) => loosen(x).s.replace(/^(?:hey|so|okay)\s+/, '').replace(/\b(?:i|we)(?:'m|'re|'ll| am| are| will| have| need| want| had)*(?: going to| gonna| having| to)*\b\s*/, ''), where = thin ? before.filter((x) => !ASKS.test(x)).map(doing) : [];
    const parts = [...where, ...(thin && where.length ? [] : [about]), ...after.map(doing)].map((x) => back(x.trim())).filter(Boolean);
    const kind = type ? `${type.trim().replace(/^check.*/, 'check').replace(/^groceries/, 'grocery')}${/^check/.test(type) ? '' : ' '}list` : /\b(?:pack|bring|take)\b/.test(rest) ? 'packing list' : 'checklist';
    return parts.length || adj.trim() ? `Make a ${adj}${kind}${parts.length ? ` for ${parts.join(', ')}` : ''}` : '';
  }
  return '';
}

// 待办清单给我看看: the list is to be seen. No line is made of it, and none is written
const ZH_SEE_IT = new RegExp(`^(?:请|帮我|给我|让我)*(?:把)?(?:我的)?${ZH_LIST}(?:里面?|上面?|中)?[，, ]*(?:请|帮我|给我|让我)*(?:看看|看一?下|看一看|瞧瞧|瞧一下|念|读|报)(?:一?下|一?遍)?(?:给我)?(?:听听|听|看看|看)?[吧啊呀]?[。！!]*$`, 'u');
/** "Room is done, tick it off", 房租交完了，打个勾: the one line that was said to be done, or null. */
function doneLine(s, zh, lines) {
  const got = s.match(zh ? /^(.+?)[，,。]\s*(?:帮我|给我|就)?(?:打个?勾|勾掉|勾上|划掉|划了)(?:吧|一下)?[。！!]*$/u : /^(.+?)[,.;]\s*(?:so |and |then )?(?:please )?(?:(?:tick|cross|check) (?:it|that) off|(?:tick|cross) off (?:it|that)|mark (?:it|that)(?: as)? done)[.!]*$/);
  if (!got || !lines.length) return null;
  if (!zh) { const did = changes(got[1], lines); return did?.tick?.length === 1 && Object.keys(did).length === 1 ? did.tick[0] : null; }
  if (/没|不|别|吗/u.test(got[1])) return null;
  const core = got[1].replace(/^(?:我们?)?(?:已经|刚刚?)?/u, '').replace(/(?:已经)?(?:做|办|弄|干)?[完好过]?了/u, '');
  // the object said first: 房租交 is the line 交房租
  const found = lines.filter((l) => [...core].some((_, i) => `${core.slice(i)}${core.slice(0, i)}` === l.text));
  return found.length === 1 ? found[0].text : null;
}
// "Call them the Smiths", "this is Sarah": a name for somebody, and no line of a list
const NAMING = /^(?:(?:and|also|oh)[, ]+)*(?:call (?:them|it|him|her|this|these)\b|this is\b|(?:叫|管)(?:他|她|它)们?|这是)/iu;
export function means(said, now) {
  let got = listed(said, now);
  // "we need butter, put it on the shopping list" is an order for one line, also with that list there (features/basics.mjs):
  // read here, its naming of the list would only show it
  if (got && (got.say || ['start', 'add', 'show'].includes(got.tool?.do)) && listSaidWhole(said.raw)) return null;
  // of a list whose lines are not here, only the glasses can say what was found on it
  if (now.about?.held && got?.tool?.do === 'change' && ['off', 'tick', 'untick', 'swap', 'offAt', 'tickAt'].some((k) => got.tool[k])) got = { ...got, reply: ZH.test(said.raw) ? '（在眼镜上打开）' : '(Opens on the glasses.)' };
  const tool = got?.tool, field = tool?.do === 'change' ? 'add' : 'items';
  const at = tool?.[field]?.findIndex((x) => NAMING.test(x)) ?? -1;
  if (at < 0) return got;
  const kept = tool[field].slice(0, at), rest = { ...tool, [field]: kept };
  if (!kept.length) delete rest[field];
  if (!kept.length && Object.keys(rest).every((k) => ['kind', 'do', 'name', 'title'].includes(k))) return null;
  const left = tool[field].slice(at).join(', ');
  return { ...got, tool: rest, reply: `${changeText({ add: kept }, ZH.test(said.raw))} ${ZH.test(said.raw) ? `没有做：${left}。` : `Not done: ${left}.`}`.trim() };
}
function listed(said, now) {
  // 买东西的清单, 买菜的单子: the shopping list by another name, and none of those words is a line
  if (said.zh && ZH_SHOPPING.test(said.raw)) said = Object.fromEntries(Object.entries(said).map(([k, v]) => [k, typeof v === 'string' ? v.replace(ZH_SHOPPING, '购物') : v]));
  const whole = String(said.raw).normalize('NFC').replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim(), zh = ZH.test(whole);
  const spoken = whole.replace(/^(?:naw|nah|nope)\b[,.]?\s*/i, '').replace(/\band ?u[hm]+\b/gi, 'and').replace(/(?:^|(?<=[\s,.]))(?:u+h+m*|u+m+|e+r+m*|e+h+|a+h+|etto|hm+)(?=$|[\s,.])[,.]?\s*/gi, '').replace(/(?:^|(?<=[，,。、\s]))(?:嗯+|呃+|额+|哦+|噢+|哎呀?|啊(?=[，,\s]))[，,。、\s]*/gu, '').replace(LOST, '$1 ').trim();
  // "note the differences between affect and effect" asks for something to be explained: it is no list
  if (/^(?:(?:oh|ok|okay|so|and|also)[, ]+)?(?:please )?(?:note|make a note of) (?:the )?(?:(?:key|main) )?(?:differences?|similarit(?:y|ies)|distinctions?) between\b/i.test(whole)) return null;
  let s = plain(spoken);
  const loose = plain(said.s), about = now.about?.kind === 'list' && !now.about.held ? now.about : null, unseen = now.about?.kind === 'list' && Boolean(now.about.held), lines = (Array.isArray(about?.items) ? about.items : []).filter((i) => typeof i?.text === 'string').slice(0, 60);
  const last = now.about?.last?.kind === 'list' ? now.about.last : null, has = Boolean(about) || now.has.includes('list');
  /** As it was said: with its capitals and in its own characters. */
  const back = (x) => { const at = s.indexOf(x); return at === -1 || lines.some((l) => l.text === x) ? x : spoken.slice(at, at + x.length); };
  // "no eggs for me, thanks" declines an offer and "got milk?" asks; emptying and filling in one breath is two orders
  if (/^(?:oh )?no\b[^,.]{0,30}\bfor me\b(?!.*\b(?:take|remove|delete|cross)\b)|^(?:oh |hey |so )?got [a-z' ]+\?$|\b(?:clear|empty|wipe|delete|scrap)\b[^,.]{0,20}\blist\b.*(?:\band\b|\bthen\b|,).*\b(?:add|put)\b|(?:清空|清掉|删掉).*[，,].*(?:加|放)/i.test(whole)) return null;
  // after an answer, "undo" does not take a whole new list away
  if (last?.did === 'start' && now.last?.answered && !now.last.ordered && (UNDO.test(loose) || ZH_UNDO.test(loose))) return null;
  const turned = loose.replace(zh ? ZH_REGRET : REGRET, '');
  if (last && (UNDO.test(loose) || ZH_UNDO.test(loose) || UNDO.test(turned) || ZH_UNDO.test(turned))) return { tool: { kind: 'list', do: 'undo' }, reply: zh ? '已恢复。' : 'Back as it was.', sure: true };
  if ((about || unseen) && (ENOUGH.test(loose) || ZH_ENOUGH.test(loose))) return { leave: true, reply: zh ? '好的，清单还在。' : 'OK. The list is still there.' };
  // "And bread", right after an order for a list that is not on the display, goes on with that list
  const before = !about && has && !now.last?.answered && /^and\b/i.test(spoken) ? toolRequest(now.last?.text) : null;
  if (before?.kind === 'list' && ['add', 'start'].includes(before.do)) {
    const items = moreThings(spoken.replace(/[.!\s]+$/, ''));
    if (items) return { tool: { kind: 'list', do: 'add', ...(before.name ? { name: before.name } : {}), items }, reply: changeText({ add: items }, zh), sure: true };
  }
  // "remove milk", "add bread" with no list anywhere: only of what everybody buys, and only said to add or remove.
  // Said so, with how to start one: not guessed, and no "I did not do that". "Add salt" may be cooking: the model's
  const lone = !has && !unseen && (!now.about || now.about.kind === 'timer') && loose.match(zh ? ZH_LONE : LONE);
  const wanted = lone && things(lone.groups.off ?? lone.groups.off2 ?? lone.groups.add);
  if (wanted && wanted.every((x) => thing(x) >= 0 && !(lone.groups.add && COOKING.has(thing(x)))) && !wanted.includes('key')) {   // a key of a cloud service is removed elsewhere
    const how = !lone.groups.add ? '' : zh ? `要新建一个，可以说“把${wanted.map(back).join('和')}加到购物清单”。` : ` To start one, say: add ${wanted.map(back).join(' and ')} to my shopping list.`;
    return { reply: `${zh ? '还没有清单，什么都没有改。' : 'There is no list yet. Nothing was changed.'}${how}`, none: true };
  }
  // "add the ingredients", of a recipe: which they are is not known here. Said as "add these to my list" is, not left to the AI
  if (about && !zh && /^(?:please )?(?:add|put) (?:[^,.]{1,40}? and )?(?:(?:all|of|the|these|those) )*ingredients(?: (?:to|on) (?:it|(?:the|my) .*list))?(?: (?:too|as well|please))*$/.test(loose)) return { say: 'add these to my list' };
  const show = { tool: { kind: 'list', do: 'show' }, reply: zh ? '（在眼镜上打开）' : '(Opens on the glasses.)' };
  if (zh && ZH_SEE_IT.test(said.s.trim())) return has || unseen ? { ...show, sure: true } : { sure: true, reply: '还没有清单，什么都没有改。', none: true };
  const done = about && doneLine(loose, zh, lines);
  if (done) { const tool = { kind: 'list', do: 'change', tick: [done] }; return { sure: true, whole: true, tool, reply: changeText(tool, zh) }; }
  const meantIs = zh && about && ['add', 'swap'].includes(last?.did) && lines.some((l) => l.text === last.label) && loose.match(/^(?:不对|不是|错了|说错了)[，,。 ]*(?:应该是|我(?:刚才)?(?:说|要|讲)的是|我是说)([^，,。吗呢不]{1,12})$/u)?.[1];
  if (meantIs && !lines.some((l) => l.text === meantIs)) { const tool = { kind: 'list', do: 'change', swap: [{ from: last.label, to: back(meantIs) }] }; return { sure: true, whole: true, tool, reply: changeText(tool, zh) }; }
  if (about && LEFT.test(loose)) return show;
  const put = !/[?？]\s*$/.test(whole) && loose.match(zh ? ZH_BACK : BACK);
  if (put) {
    const off = last?.did === 'off' ? String(last.label ?? '').split(', ').filter(Boolean) : [];
    if (off.length && /^(?:it|them|that|those|它们?|这个|那个)$/u.test(put.groups.x) && put.groups.list) return { tool: { kind: 'list', do: 'undo' }, reply: zh ? '已恢复。' : 'Back as it was.', sure: true };
    const again = zh && /[别把没]/u.test(put.groups.x) ? null : things(put.groups.x);
    if (again && (put.groups.list || (off.length && again.every((x) => findLine(off, x) !== -1)))) {
      const items = again.map(back), name = listType(put.groups.list);
      return { sure: true, tool: { kind: 'list', do: 'add', ...(name ? { name } : {}), items }, reply: changeText({ add: items }, zh) };
    }
  }
  // "取消鸡蛋的打勾" keeps the line; "not the eggs, the bread" after a tick moves the tick
  const off = about && zh && s.match(/^(?:把)?(?:取消(?:打勾|勾选|打钩)(.+)|取消(.+?)的(?:打勾|勾选|打钩)|(.+?)(?:的勾取消|(?:不要|别|取消)(?:打勾|勾选|打钩)了?))$/u), moved = about && last?.did === 'tick' && loose.match(/^(?:(?:no|actually|sorry|wait),? )*not (?:the )?(.+?),? (?:but )?(?:the )?([^,]+)$/);
  const swapTick = off ? [[back(off[1] ?? off[2] ?? off[3])], []] : moved ? [[back(moved[1])], [back(moved[2])]] : null;
  if (swapTick && swapTick.flat().every((x) => findLine(lines, x) !== -1)) { const tool = { kind: 'list', do: 'change', untick: swapTick[0], ...(swapTick[1].length ? { tick: swapTick[1] } : {}) }; return { tool, reply: changeText(tool, zh), sure: true }; }
  // which list is named: "my shopping list", 我的购物清单
  const phrase = loose.match(zh ? /(?:购物|采购|买菜|行李|打包|待办|任务|检查)(?:清单|单子|列表)/u : /\b(?:shopping|grocery|packing|to-? ?do|check ?-?)\s?list\b/)?.[0], type = listType(phrase);
  // it is not the one on the display: what comes off it or is ticked is for that one, and its lines are not known here
  const other = Boolean(about && type && (type === 'shopping' ? otherThanShopping(about.title) : listType(about.title) && listType(about.title) !== type));
  if (other && CLEAR.test(loose)) return { sure: true, leave: true, reply: zh ? `什么都没删：这不是${phrase}。请先说“显示${phrase}”。` : `Nothing was deleted: this is your ${about.title.toLowerCase()}. Say "show my ${phrase}" first.` };
  // the list is held but not on the display: the page empties it, as the words of its lines are not here
  // of one kept from before the number of lines is not known either: it asks for the tap, as for any list on the display
  if (unseen && CLEAR.test(loose)) return { sure: true, tool: { kind: 'list', do: 'change', clear: true, ask: true, ...(type ? { name: type } : {}) }, reply: zh ? '要删除整个清单吗？请看眼镜。' : 'Delete the whole list? Look at the glasses.' };
  const place = (about || unseen) && loose.match(zh ? ZH_PLACE : PLACE);
  if (place) {
    const off = /delete|remove|take off|scratch|删|去掉/.test(place.groups.how ?? place.groups.how2), named = place.groups.which ?? place.groups.which2, which = /last|最后/.test(named) ? 'last' : 'first', row = zh ? '一二三四五六七八九十'.indexOf(named[1]) : 0;
    // on a kept list the glasses know which line that is; here the English way on the display is read further down
    if (unseen && (row < 1 || which === 'last')) return { sure: true, tool: { kind: 'list', do: 'change', [off ? 'offAt' : 'tickAt']: which }, reply: '' };
    if (zh && (which === 'last' ? lines.length : lines[row])) { const tool = { kind: 'list', do: 'change', [off ? 'off' : 'tick']: [lines.at(which === 'last' ? -1 : row).text] }; return { sure: true, tool, reply: changeText(tool, zh) }; }
  }
  // 加苹果，算了: nothing is added
  if (about && zh && /^(?:再)?(?:添加|加上?)[^，,。]{1,12}[，,。]\s*(?:算了|我?改(?:变|變)?主意了)$/u.test(loose)) return { sure: true, reply: '好的，什么都没有改。' };
  // 鸡蛋别删, 别把牛奶删了: a line that is to stay. And 加两个苹果: how many of what everybody buys;
  // 加一个按钮 is a wish for an app, and 加十个俯卧撑 a count
  const stays = about && zh && loose.match(/^(?:(.{1,12}?)(?:先)?(?:别|不要)(?:删除?|去掉|划|拿掉)[掉了]*|(?:先)?(?:别|不要)把(.{1,12}?)(?:删除?|去掉|划|拿掉)[掉了]*)$/u);
  if (stays && findLine(lines, stays[1] ?? stays[2]) !== -1) return { sure: true, reply: '好的，什么都没有改。' };
  const some = about && zh && !/[?？]\s*$/.test(whole) && loose.match(/^(?:再)?(?:添加|加上|加)((?:[两二三四五六七八九十半]|\d{1,3})(?:个|瓶|盒|包|袋|斤|公斤|条|根|罐|把|块|颗|粒|箱|桶|只|片|串|卷|双|杯)(.{1,8}))$/u);
  if (some && thing(some[2]) >= 0) { const tool = { kind: 'list', do: 'add', items: [back(some[1])] }; return { sure: true, tool, reply: changeText({ add: tool.items }, zh) }; }
  const had = unseen && !/[?？]\s*$/.test(whole) && loose.match(zh ? ZH_HAD : HAD), named_ = had ? things(had.groups.x ?? had.groups.y) : null;
  if (named_?.every((x) => thing(x) >= 0)) return { sure: true, tool: { kind: 'list', do: 'change', tick: named_.map(back) }, reply: '' };
  // from home too a whole list waits for the tap
  if (!about && has && CLEAR.test(loose) && /list\b|清单|单子|列表/u.test(loose)) return { sure: true, tool: { kind: 'list', do: 'change', clear: true, ask: true, ...(type ? { name: type } : {}) }, reply: type ? (zh ? '请看眼镜。' : 'Look at the glasses.') : zh ? '要删除整个清单吗？在眼镜上轻点确认，滑动则保留。' : 'Delete the whole list? Tap the glasses for yes, swipe for no.' };
  // "幫我把雞蛋劃掉" with the list behind the display: said so plainly that it can only be a line of the list
  const cross = !about && has && loose.match(zh ? /^(?:帮我)?(?:把(.{1,12}?)划掉(?:了|吧)?|划掉(.{1,12}))$/u : /^cross (?:off (.{1,30})|(.{1,30}) off)$/), crossed = cross && things(cross[1] ?? cross[2] ?? cross[3] ?? cross[4]);
  if (crossed && !(zh ? /清单|单子|列表/u : /\blist\b/).test(loose)) { const tool = { kind: 'list', do: 'change', tick: crossed.map(back) }; return { sure: true, tool, reply: changeText(tool, zh) }; }
  if (about && CLEAR.test(loose)) { const tool = { kind: 'list', do: 'change', off: lines.map((l) => l.text), ...(lines.length > 1 ? { ask: true } : {}) };
    return lines.length ? { tool, reply: tool.ask ? (zh ? `要删除整个清单吗？共 ${lines.length} 项。在眼镜上轻点确认，滑动则保留。` : `Delete the whole list? ${lines.length} things. Tap the glasses for yes, swipe for no.`) : changeText(tool, zh) } : show; }
  if (has && (shows(loose, zh, lines) || shows(s, zh, lines))) {
    const old = /\b(?:old|previous|earlier)\b|[旧舊]|之前的|上一[个份张]/u.test(loose);
    return { ...show, tool: { ...show.tool, ...(type ? { name: type } : {}), ...(old ? { old } : {}) }, sure: true };
  }
  const fresh = zh ? new RegExp(`(?:写|做|列|开|建|新)(?:一|个|份|张|的)*${ZH_LIST}`, 'u').test(s) : /\b(?:new|make|start|write|create|another|(?<!\bto[- ])do|draw|draft|give|prepare)\b[^.,]*list\b/.test(s);
  // "make a to do list: call the dentist, pay rent": after the colon every comma is between two lines, whatever word follows it
  const spelt = /^(?:please )?(?:make|start|create)(?: me)? (?:a|my) ([\w -]{0,20}?) ?list ?: ?(.+?)[.!]*$/i.exec(said.raw.trim());
  if (spelt && /to-? ?do|task/i.test(spelt[1])) {
    const items = spelt[2].split(/[,;]+/).map((i) => i.trim().replace(/^and /i, '')).filter(Boolean).slice(0, MOST_ITEMS), title = spelt[1] ? `${capital(spelt[1].trim())} list` : 'List';
    if (items.length > 1) return { sure: true, whole: true, tool: { kind: 'list', do: 'start', title, items }, reply: [title, ...items.map((i) => `- ${i}`)].join('\n') };
  }
  // "delete the last one" means the line that is last, not a line of that name
  const nth = about && lines.length && /^(?:please )?(?:delete|remove|cross off|take off|tick(?: off)?|scratch) (?:off )?the (last|first) (?:one|item|line|thing)[.!]*$/i.exec(s);
  if (nth) s = s.replace(/the (?:last|first) \w+[.!]*$/i, lines.at(nth[1].toLowerCase() === 'last' ? -1 : 0).text);
  // of a list kept from before, whose lines are not here: without the word "list" only the plain "add x", "tick x",
  // "take x off", with it on the display. Anything else could be ordinary talk and is left as it is.
  const plainly = unseen && /^(?:please )?(?:take (?<off>.{1,40}?) off|(?:tick|check) off (?<tick>.{1,40}?)|(?:tick|check) (?<tick2>.{1,40}?) off|tick (?<tick3>.{1,40}?))[.!]*$/i.exec(s);
  if (plainly && !/\blist\b/i.test(s)) {
    const [does, said_] = Object.entries(plainly.groups).find(([, x]) => x !== undefined), named_ = things(said_);
    if (named_) { const tool = { kind: 'list', do: 'change', [does.replace(/\d$/, '')]: named_.slice(0, MOST_ITEMS).map(back) }; return { sure: true, tool, reply: changeText(tool, zh) }; }
  }
  if (!fresh && has) {
    // "make that jam" after "add butter": the one line known here is the one the wearer has just said
    const fix = unseen && ['add', 'swap'].includes(last?.did) && last.label && /\bmake (?:that|it)\b/i.test(s) ? [{ text: last.label }] : null;
    let did = changes(s, other ? null : about ? lines : fix, about?.at, fix ? last.label : last && ['add', 'swap'].includes(last.did) && lines.some((l) => l.text === last.label) ? last.label : null);
    // lines added are read as for any list; nothing else is, as no name can be checked. "Put the plums in a pan" is cooking
    if (unseen && !did && !/^put\b/i.test(s)) { const more = changes(s, [], 0, null); if (more && Object.keys(more).join() === 'add') did = more; }
    if (did && !Object.keys(did).length) return show;
    if (did) {
      const own = (x) => (x.from ? { from: back(x.from), to: back(x.to) } : back(x)), tool = { kind: 'list', do: 'change', ...Object.fromEntries(Object.entries(did).map(([k, l]) => [k, l.slice(0, MOST_ITEMS).map(own)])) };
      // only adding, to a list named by its kind: it goes on that one (glasses/list.js)
      if (type && Object.keys(did).join() === 'add') return { tool: { kind: 'list', do: 'add', ...(type ? { name: type } : {}), items: tool.add }, reply: changeText(tool, zh) };
      if (type && (other || !about)) return { tool: { ...tool, name: type }, reply: zh ? '（在眼镜上打开）' : '(Opens on the glasses.)' };
      const none = about ? ['off', 'tick', 'untick'].flatMap((k) => (tool[k] ?? []).filter((x) => findLine(lines, x) === -1)) : [], really = Object.fromEntries(Object.entries(tool).map(([k, l]) => [k, Array.isArray(l) ? l.filter((x) => !none.includes(x)) : l]));
      return { tool, reply: `${none.length ? (zh ? `清单上没有${none.join('、')}。` : `There is no ${none.join(', ')} on this list. `) : ''}${changeText(really, zh)}`.trim() };
    }
  }
  const made = (about || unseen) && !fresh && !new RegExp(zh ? ZH_LIST : 'list\\b', 'u').test(s) ? null : named(s, zh);
  if (made) {
    const type = made.type.trim(), title = zh ? (/购物|买菜|采购|行李|待办/.test(type) ? type : '清单') : type ? `${capital(type.replace(/^groceries/, 'grocery'))}${/^check/.test(type) ? '' : ' '}list` : made.purpose ? `${capital(back(made.purpose))} list` : 'List', tool = { kind: 'list', do: 'start', title, items: made.items.map(back) };
    return { tool, reply: toolText(tool, zh), ...(made.sure ? { sure: true } : {}) };
  }
  const say = wish(s, zh, back);
  return say ? { say } : null;
}
