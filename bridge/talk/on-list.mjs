// What a sentence does to the list that is there, the way people say it: "and butter", "got the milk", "apples should be pears", "还要酱油".
// A sentence is read clause by clause, and each clause adds something, takes it off, ticks it, or is only talk
// ("my flatmate's got loads"). What is on the display (now.about.items) decides much: "the bread is done" is a tick
// only when bread is on the list. A question anywhere in the sentence makes all of it a question.
import { loosen } from './words.mjs';
import { apart, plain, thing } from './things.mjs';
import { findLine } from '../glasses/list.js';
import { ONLY_POINTS } from '../features/basics.mjs';

export const TYPE = '(?:shopping|grocery|groceries|packing|check|to-?\\s?do|task)';
export const ZH = /[\u3400-\u9fff]/u;
export const ZH_LIST = '(?:(?:购物|采购|买菜|行李|打包|待办|任务|检查|准备)?(?:清单|单子|列表|(?<=[个份张])单(?![子位元词身人独]))|(?:(?:shopping|packing|check|to-?do) ?)?list)';
const REF = /^(?:it|that|this|them|those|these|(?:that|this) one|它们?|这个|那个|这些|那些)?$/;
// what is no thing to buy, bring or do: a clause with one of these is talk, or a question
const NO_THING = /\b(?:i|you|he|she|we|they|it|is|are|was|were|be|am|do|does|did|can|could|would|should|will|have|has|had|what|why|how|when|where|who|which|if|because|than|to|into|in|at|this|that|there|here|no|not|never|yes|yeah|okay|ok|gave|got|said|say|think|about|sure|thanks?|please|sorry|wait|else|nothing|everything|anything|something|less|much|instead|really|joke|minutes?|hours?|seconds?|timer|calendar|meeting|apps?|list|steps?|tomorrow|today|next|back|again|stop|mind|enough|idea|story|answer|sentence|word|question|all|times?|from|outta|down|on|off|with me|ideas|password|house|money|luck|shorter|longer|simpler|louder|slower|mistake|dear|fine|wrong|bad|again|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b|^(?:the )?phone$|^(?:tasks?|to-?dos?)$|^(?:me|us|things?|stuff|items?)$|\bme of\b|\bfirst$|^let\b|^(?:right|alright|well|like|hey|so|oh|hm+|ooh|yep|baby|love|mate|dear|good|great|cool)$|n't\b|'(?:s|re|ve|ll|m|d)(?: |$)/;
const ZH_NO_THING = /记的|[我你他她它吗呢吧就很太不没会能是了说讲想哪谁]|什么|怎么|多少|几点|还是|一遍|一次|告诉|解释|觉得|应该|可以|分钟|小时|秒|计时|明天|今天|问题|笑话|[诗歌]$|故事|星期|周[一二三四五六日末]|下午|上午|晚上|[好多很太]久|有多|多[长大高]|拿大|看[看懂完明]|以后|有(?!机)|^(?:[一两]?[个個条條项項])?(?:新的?)?(?:任务|任務|待办|待辦)|^(?:见|油|来|好|班|上|个|点|些|对)$/u;
export const ASKS = /^(?:(?:and|but|so|well|oh|also|then),? )*(?:(?:what|why|how|when|where|who|which|whose|is|are|do|does|did|should|shall|was|were|has|would it|could it|have you)(?![\w'](?!s\b))|(?:can|could|may|might|must) (?:i|we|you) (?!(?:please |just |also |maybe )*(?:add|put|have|take|remove|include|cross|tick|delete|get rid|see|get|write|make|also|note|give|do|draw|draft|prepare|list|help|throw|change|stick|chuck|pop|jot|scratch|strike|drop|mark|untick|check|clear|buy|grab|replace|switch|pick up|set up|pull|bring|open)\b))/;
export const SMALL_TALK = /^(?:what else$|what(?:'s| is) left|what was (?:the other|it|that)|what(?:'s| is) (?:it|that|the word)|how (?:to|do you|do i) (?:say|call)(?!.* in [a-z]+$))/;
export const ZH_ASKS = /为什么|怎么|是什么|什么是|什么意思|多少|哪[个里种些儿]|是不是|有没有|要不要|好不好吃|还是.*[好呢]|[吗呢]$/u;
export const FIX = /^(?:(?:oh |ah )?(?:(?:no|sorry|wait|hang on|hold on|i mean|i meant|rather|correction|actually)(?: |$))+|不|不是|不对|错了|说错了|等等|等一下|哦不|啊不|呃不是|应该是)$/;

const words = (s) => s.split(/\s+/).length;
// "…, add bread": beside "we are out of milk", an order for more of what everybody buys
const ADD_TOO = /^(?:(?:oh|so|and|also|then),? )*(?:(?:can|could) you |please )?(?:add|put|get|buy|grab|pick up)(?: some| more| a| an)? (.+?)(?: (?:(?:to|on|onto) (?:the|my|our) (?:shopping )?list|on there|too|as well|please))*$/i;
const OUT_OF = /^(?:(?:oh|so|and|also),? )?(?:we|i)(?:'re|'m| are| am) (?:\w+ ){0,2}?(?:out of|outta|low on) /i;
const COURTESY = /^(?:oh|so|too|also|as well|please|thanks|thank you)$/i;
export const clean = (x) => String(x).trim()
  .replace(/^(?:(?:and|also|plus|then|the|an?(?! (?:dozen|pair|box|bag|bottle|pack|can|jar)\b)|some|any|maybe|like|just|another|more|a bit of|a few|a couple of|some of|that|those|my|our|of|loads of|a lot of|with|(?:i|we)(?:'ll)? (?:also )?need|need)(?:\s+|$)|(?:刚才加的|刚刚加的|还有|也有|有(?!机)|以及|另外|然后|再[割切称打拿弄来买加要]|(?:我们?|还|再|也)*(?:需要|得买|要买|要|买|加|来)|那[个些]?|家里|还(?=[要得需]))\s*)+/u, '')
  .replace(/^(?:一?[个些]|一?点儿?(?!心))(?=[\u3400-\u9fffa-z])/u, '').replace(/[\s,]*(?:\b(?:too|also|as well|please|instead|there|on there|on it|to it|to that|already|again|lah|lor|ah)|也|吧|啊|哈|都|好了|就好|了)$/u, '').trim();
/** The things in "rice and the toilet paper", or null when it is something else. */
export function things(x) {
  const zh = ZH.test(x), parts = String(x).split(zh ? /[、&]|还有|以及|[和跟与及]|\band\b/u : /[&]|\band then\b|\band\b|\bplus\b/).flatMap((p) => apart(clean(p))).map(clean).filter(Boolean);
  const good = parts.every((p) => thing(p) >= 0 || (!ONLY_POINTS.test(p) && /\p{L}/u.test(p) && !NO_THING.test(p.replace(/\bto ?do\b/, '')) && !/^(?:one|two|three|four|five|six|seven|eight|nine|ten|(?:\w+teen|\w+ty)(?:[ -]\w+)?)$/.test(p) && (ZH.test(p) ? !ZH_NO_THING.test(p) && [...p].length <= (/[a-z]/i.test(p) ? 24 : 12) : words(p) <= 5)));
  return parts.length && good ? parts : null;
}

// ---- the clauses about a list that is there: [pattern, what it does, sure?] ---------------
// x is on the list, y is new. sure: said so plainly that the list may answer "there is no milk on this list"
const NOT_WANTED = "(?:(?:do|did|does) not|don't|didn't|doesn't|won't|will not|no longer|not|never)", MINE = "(?:(?:i|we|you|he|she|they)(?:'ve|'re|'ll|'m)? )?", SO = '(?:(?:really|actually|already|just|now|also|still|have|has|finally|all|both|been) )*';
const GOT = '(?:got|gotten|bought|buyed|grabbed|picked up|found|took|taken|caught|catched|packed|finished|done with|collected)', CART = '(?:(?:in|into|to) (?:my|the|our) (?:shopping )?(?:cart|basket|trolley|buggy|bag|case|suitcase|backpack|hand))';
const PUT = '(?:put|get|take|use|add|write|buy|have|do|make it|grab|pick)';
const RULES = [
  ['swap', '(?:replace|swap|switch|substitute|exchange|change|turn)(?: out)? (?<x>.+?) (?:with|for|to|into|by) (?<y>.+)'],
  ['swap', '(?:change|switch|swap)(?: to| for| into) (?<y>.+)'],
  ['swap', `(?:${PUT} )?(?<y>.+?),? (?:instead of|rather than|in place of|and not|not) (?<x>.+)`],
  ['swap', `(?:instead of|rather than|not) (?<x>.+?) (?:but|${PUT}) (?<y>.+)`],
  ['swap', '(?<x>.+?) (?:(?:should|must|ought to|needs? to|was|were)(?: have)? (?:be|been|supposed to be|meant to be)|(?:is|are) (?:actually|supposed to be|meant to be)|becomes?) (?<y>.+)'],
  ['swap', '(?:it |that |they |those )?(?:should|must|ought to)(?: have)? (?:be|been) (?<y>.+)'],
  ['turn', 'make (?<y>.+)'],
  ['untick', `(?:untick|uncheck|unmark) (?<x>.+)`, 1],
  ['untick', `${MINE}(?:haven't|have not|hasn't|didn't|did not)(?: actually| really)? (?:got|get|bought|buy|found|find|picked up|pick up|have|packed|pack) (?<x>.+?)(?: yet)?`],
  ['untick', '(?<x>.+?) (?:is|are) not (?:done|bought|packed|there)(?: yet)?'],
  ['tick', `(?:tick|check|cross|mark)(?: off| out)? (?<x>.+?)(?: off| out| as (?:done|bought|got))?`, 1],
  ['off', '(?:remove|delete|scratch|strike|scrap|erase|get rid of|take (?:off|out|away))(?: out| off)? (?<x>.+?)(?: off| out| away)?', 1],
  ['off', '(?:take|knock|kick|get|leave) (?<x>.+?) (?:off|out|away)', 1],
  ['off', '(?:drop|lose|skip|ditch|bin(?! (?:bags?|liners?|sacks?|lids?|rolls?)(?![a-z]))|cancel|forget(?: about)?|leave out|cut|never mind)(?: out)? (?<x>.+?)(?: off| out)?'],
  ['off', `(?!.*(?:did not|didn't) (?:\\w+ )?(?:get|buy) )${MINE}${SO}${NOT_WANTED} ${SO}(?:need|want|buy|get|require|bother with|take|add|have to (?:buy|get))(?: to (?:buy|get|have))? (?<x>.+?)`],
  ['off', '(?:not|no|no more|no need (?:for|of|to buy|to get)|instead of|without|except) (?<x>.+)', 0, 'from'],
  ['off', `(?<x>.+?) (?:can (?:go|come off|be (?:removed|deleted|dropped))|(?:has|have) to go|(?:is|are) (?:out|off|not needed|unnecessary|no longer needed|not necessary)|isn't needed|aren't needed|not needed|no need|no more|${MINE}(?:don't|do not) (?:want|need|buy)|don't have to be there|${MINE}(?:still )?(?:have|got) .*(?:at home|enough|plenty|loads))(?: .*)?`],
  ['off', `${MINE}${SO}(?:have|got) (?:enough |plenty of |loads of |lots of |so many )?(?<x>.+?) at home`],
  ['off', `${MINE}${SO}(?:have|got) (?:enough|plenty of|loads of|lots of) (?<x>.+?)`],
  ['tick', `${MINE}${SO}${GOT} ${SO}(?<x>.+?)(?: ${CART}| with me| here| now)?`],
  ['tick', `(?:i|we)(?:'ve)? ${SO}(?:have|put) ${SO}(?<x>.+?)(?: ${CART}| with me| here| now)?`],
  ['tick', `(?<x>.+?)(?:'s| is| are| was| were)? ${MINE}${SO}(?:${GOT}|have|done|sorted|check|checked|ticked|complete|completed|ready|there|${CART})(?: already| it| them| off| now)*`],
  // "we are out of butter": only what everybody buys, as "we are out of the house" is no line
  ['add', `(?:we|i) (?:are|am) ${SO}(?:(?:running|run) )?(?:out of|outta|low on) (?<y>.+?)`, 0, 'known'],
  ['add', `${MINE}${SO}(?:add|include|need|get|buy|grab|order|pick up|don't forget|do not forget|remember|forgot|missed|missing|(?:running |run |ran )?(?:out of|outta|low on))(?: also| to (?:get|buy|add)| on| in| me| us)* (?<y>.+?)`, 0, 'soft'],
  ['add', '(?:put|throw|chuck|stick|pop|toss|slap|write|jot|note|bung|whack)(?: (?:me|us|also|in|on|down))* (?<y>.+?)(?: (?:on|in|down)(?: there| too)*)?', 0, 'down'],
  ['add', '(?<y>.+?) (?:should|can|must|needs? to|has to|have to|goes|go) (?:also )?(?:go )?(?:on|be on|be there)'],
  ['add', "(?<y>.+?) (?:is|are) (?:missing|needed|also needed|lacking)"],
].map(([does, r, sure, how]) => ({ does, r: new RegExp(`^${r}$`), sure: Boolean(sure), how }));
const V = '(?:买|拿|捡|装|找|放|带|搞|收|挑|称|取|完成|打包|勾|划|弄)', WHO = '(?:我们?|咱们?|都|已经|也|刚刚?|刚才|全|就|给我|还|可以|先|这次)*';
const ZH_RULES = [
  // "交电费做完了": a thing to do is done. "做" alone is none of V: "做了鸡蛋" cooks them, and ticks nothing
  ['untick', `(?<x>.+?)${WHO}(?:还没有?|没有?)(?:做完|做好|办完|办好|弄完|干完)`],
  ['tick', `(?<x>.+?)${WHO}(?:做完|做好|办完|办好|弄完|干完)(?:了|啦)`],
  ['swap', '(?:不要|别买|不买|不是)(?<x>.+?)(?:而是|要|换成?|改成?|买|是)(?<y>.+)'],
  ['swap', `(?<x>.*?)${WHO}(?:改为|换为|换做|换成?|改成?|替换成?|替换为|变成|写成|应该是|其实是)(?:买)?(?<y>.+?)`],
  ['swap', '(?:用|拿|买)?(?<y>.+?)(?:代替|替换|取代|而不是)(?<x>.+)'],
  ['off', '不是(?<x>.+)', 0, 'from'], ['off', `${WHO}家里${WHO}(?:有|多)(?<x>.+)`], ['tick', '除了(?<but>.+?)(?:以外|之外)?(?:都|全).+'],
  ['untick', `${WHO}(?:还没|没有?)${V}(?:到|好|着)?(?<x>.+)`], ['untick', `(?<x>.+?)${WHO}(?:还没有?|没)${V}(?:到|好|着)?`],
  ['off', '(?:删除?掉?|去掉|拿掉|移除|划去|取消)(?:了)?(?<x>.+)', 1], ['off', `(?<x>.*?)${WHO}(?:删除?掉?|去掉|拿掉|拿走|移除|取消)(?:了|它|吧)*`, 1],
  ['off', `${WHO}(?:不要|不用|别|甭|不买|不需要|不想要|无需|用不着)(?:再)?(?:买|拿|要|带)?(?<x>.+?)(?:了)?`],
  ['off', `(?<x>.+?)${WHO}(?:不要|不用|别|甭|不买|不需要|不想|用不着|免了|算了|家里${WHO}(?:有|多)|${WHO}家里${WHO}有).*`],
  ['tick', `${WHO}(?:${V}(?:到|好|完|掉|上|齐|着|下)了?|${V}了|有了)(?:那个)?(?<x>.+?)(?:了)?`], ['tick', `(?:打勾|勾选)(?<x>.+)`, 1],
  ['tick', `(?<x>.*?)${WHO}(?:${V}(?:到|好|完|掉|上|齐|着|下)*了?|有了|好了|搞定了?|完成了?|打勾|勾选|齐了|get了?|done|(?:已经)?(?:放[进到]?|在|进)(?:了)?(?:购物)?(?:车|篮子?|袋子?|包|箱子?)里?面?了?)`],
  ['add', '(?:我们?|咱们?|对了|那)*(?:还有|还要|还得|还需要?|还差|还缺|还想|也要|也得|也需要|再|另外|顺便|多买|添|忘了|忘记|漏了?|别忘了?|记得|记上|写上|add)(?:买|加|来|带|要|写|记|上|入|进|一下)*(?<y>.+?)'],
  ['add', '(?:我们?|咱们?|对了|那)*多?加(?!油(?:$|[啊呀哦哇鸭！!])|班|薪)(?:上|个|一个|点儿?)?(?<y>.+?)', 0, 'known'],
  ['add', '(?:我们?|家里|咱们?|对了|那)*(?:需要|得|要|缺|少了?|差|放|没有?|买|来)(?:买|加|来|带)*(?<y>.+?)', 0, 'known'],
  ['add', '(?<y>.*?)(?:也|都|给我|还|一起|再)*(?:加上|加进去|加进来|加入|加|放进去|放上|写上|记上|写进去|也要买?|也需要|也得买|没有?了|用完了|快没了|吃完了|喝完了|add)(?:去|了|also)*'],
].map(([does, r, sure, how]) => ({ does, r: new RegExp(`^${r}$`, 'u'), sure: Boolean(sure), how }));
const ALL = /^(?:everything|all(?: of (?:it|them))?|them all|the lot|全部|所有(?:的|东西)?|都)(?:(?:'s| is| are)? (?:in|done|here))?(?: (?:except|but|apart from|other than)(?: for)? (?<but>.+))?$/;

const ON_LIST = new RegExp(`,? ?(?:\\b(to|on|onto|in|into|from|off|off of|out of) )?(?:the|my|that|this|our) (?:${TYPE} ?)?list\\b(?! of\\b)`), ZH_ON_LIST = new RegExp(`(?:在|到|往|从)?(?:我的|这个|那个|这张|那张)?${ZH_LIST}(?:里面?|上面?|中)?的?`, 'u');
// "I paid the electricity bill" for "pay the electricity bill", 交了电费 for 交电费: the line itself, said as done.
// Only the whole line, word for word: "she called the bank" and "I called the bank yesterday" are other sentences.
const PAST = { pay: 'paid', buy: 'bought', send: 'sent', get: 'got', take: 'took', make: 'made', do: 'did', feed: 'fed', write: 'wrote', ring: 'rang', find: 'found', give: 'gave', tell: 'told', sell: 'sold', bring: 'brought', fix: 'fixed', sweep: 'swept', build: 'built', choose: 'chose', drop: 'dropped', stop: 'stopped', plan: 'planned', ship: 'shipped', mop: 'mopped' };
const past = (verb) => PAST[verb] ?? (/[^aeiou]y$/.test(verb) ? `${verb.slice(0, -1)}ied` : `${verb}${verb.endsWith('e') ? 'd' : 'ed'}`);
const bareLine = (x) => plain(x).replace(/\b(?:the|a|an|my|our) /g, '').replace(/\s+/g, ' ').trim();
function saidDone(b, lines, zh) {
  if (zh) {
    const said = plain(b).replace(/^我们?(?:已经|刚刚?|刚才)?/u, ''), at = said.indexOf('了');
    if (at < 1 || at === said.length - 1) return null;                       // "交电费了" is also "time to pay"
    const is = said.slice(0, at) + said.slice(at + 1);
    return lines.find((l) => plain(l.text) === is);
  }
  const done = /^(?:(?:i|we)(?:'ve| have)? )?(?:(?:just|already|finally|now|also) )*([a-z]+) (.+)$/.exec(bareLine(b.replace(/(?: (?:too|as well|already|now))+$/, '')));
  return done && lines.find((l) => { const [verb, ...rest] = bareLine(l.text).split(' '); return rest.length && past(verb) === done[1] && rest.join(' ') === done[2]; });
}

/** What the clauses do to the list: { add, off, tick, untick, swap }, or null. lines: what is on it (null: not known here). */
export function changes(raw, lines, at = 0, lastly = null) {
  const zh = ZH.test(raw), out = { add: [], off: [], tick: [], untick: [], swap: [] }, text = (i) => lines[i].text;
  const listed = (zh ? ZH_ON_LIST : ON_LIST).test(raw);
  if (!lines && !listed) return null;
  // "scratch the onions, the coffee and the rice from the list": the commas are between the things to go
  const many = !zh && /^(?:(?:please|can you|could you)[, ]+)*(?:remove|delete|lose|ditch|drop|scratch|strike|scrap|bin|skip|erase|get rid of|take off|cross off|tick off)\b.*,.*\b(?:from|off) (?:the|my|our) [\w -]*list\b/i.test(raw);
  const clauses = (many ? raw.replace(/,(?: and)? (?=(?:(?:the|my|some) )?[\w'-]+(?: [\w'-]+){0,3}?(?:,| and | from | off ))/g, ' and ') : raw).split(zh ? /[，,。；;！!？?：:…]+|\s{2,}/u : /[.,;:!?]+(?=\s|$)|(?<!everything|all)\s+but\s+|\s+(?:and then|and also)\s+|\s+(?=(?:because|'?cause|since)\s)|\s+(?:and|then)\s+(?=(?:add|put|take|remove|delete|drop|lose|scrap|skip|scratch|strike|forget|leave|chuck|stick|buy|grab|mark|untick|cross|tick|check|change|swap|replace|get rid|get|throw|make|i|we)\b)/).map((c) => c.trim()).filter((c) => c && !(zh && /^我?改变?主意了$/u.test(c)));      // 我改主意了 names no line
  let loose = [], ref = [], fix = false, last = null, froms = false, did = false, talk = false, nothing = false;      // talk: something else was said before
  /** The lines that this names, or null. */
  const on = (x, sure) => {
    const c = clean(x);
    // "we are out of butter": "we" names no line, not even one that has the word in it ("we need lemons")
    if (/^(?:we|i|you|he|she|they)(?: (?:are|am|is|all))*$/.test(c)) return null;
    if (REF.test(c)) return loose.length ? (!lines || loose.every((x) => lines.some((l) => l.text === x)) ? loose : null) : ref.length ? ref : null;
    if (lines && /^(?:这个?|那个?|this|that) ?one$/.test(c)) return lines[at] ? [text(at)] : null;
    // "the bread because we have some", and a full stop that was not heard: "lose the eggs my flatmate has loads"
    const cut = c.match(/^(.+?) (?:my|i|we|he|she|they|because|cause|'cause|since|as|the|it's|for|today)\b/)?.[1];
    // "onions and coffee" is two lines: one of them is never taken for both
    const names = things(x) ?? (lines && findLine(lines, c) !== -1 && !(/\band\b|[,、和]/u.test(c) && !lines.some((l) => plain(l.text) === plain(c))) ? [c] : cut && lines && things(cut)?.every((t) => findLine(lines, t) !== -1) ? things(cut) : null);
    if (!names) return null;
    if (!lines) return names;
    const found = names.map((n) => { const i = findLine(lines, n); return i !== -1 ? i : lines.findIndex((l) => thing(n) >= 0 && thing(l.text) === thing(n)); });
    if (found.every((i) => i !== -1)) return found.map(text);
    return sure && names.every((n) => (ZH.test(n) ? [...n].length <= 6 : words(n) <= 3)) ? names.map((n, i) => (found[i] === -1 ? n : text(found[i]))) : null;
  };
  const put = (does, list) => {
    if (fix && last && last.does !== 'swap') out[last.does] = out[last.does].filter((x) => x !== last.list.at(-1));
    for (const x of list) if (!out[does].includes(x)) out[does].push(x);
    last = { does, list }; ref = list; loose = []; fix = false; did = true;
    return true;
  };
  const swap = (from, name) => {
    const to = /^[一二两三四五六七八九十半\d]+[盒瓶包斤袋个箱块罐条把]$/u.test(name) ? name + from : name;                  // 牛奶改成两盒
    out.off = out.off.filter((x) => x !== from); out.swap = out.swap.filter((s) => s.from !== from); out.swap.push({ from, to }); last = { does: 'swap', list: [to] }; ref = [from]; loose = []; did = true; froms = false; return true; };
  const add = (list) => {
    if (list.length === 1 && (out.off.length === 1 || froms) && ref.length === 1 && !out.add.length && !out.swap.length) return swap(ref[0], list[0]);
    if (fix && last?.does === 'swap') { out.swap.at(-1).to = list[0]; fix = false; return true; }
    return put('add', list);
  };
  const act = ({ does, sure, how }, { x, y, but }, asked, too) => {
    if (does === 'add') {
      if (REF.test(clean(y ?? ''))) return loose.length ? add(loose) : false;
      const list = things(y);
      return list && ((how !== 'known' && !(how === 'soft' && talk && !did)) || too || listed || list.every((t) => thing(t) >= 0)) && (how !== 'down' || froms || too || listed || /\b(?:on|in|down)\b/.test(asked) || list.every((t) => thing(t) >= 0)) ? add(list) : false;
    }
    if (does === 'turn') {                                                  // "make that oat milk", "make the apples pears"
      // "make that coffee beans" after "coffee": what it is to be is all of "coffee beans"
      const rest = y.match(/^(?:it|that|this) (.+)$/)?.[1], before = ref[0] ?? lastly ?? (rest && lines?.find((l) => plain(rest).startsWith(`${plain(l.text)} `))?.text), whole = rest && before && plain(rest).startsWith(`${plain(before)} `) && !plain(rest).endsWith(` ${plain(before)}`) && rest.split(' ').length <= 3 && !/\band\b|,/.test(rest) && things(rest);
      if (whole) return swap(before, clean(rest));
      const w = clean(y).split(' ');
      for (let n = w.length - 1; n > 0; n--) { const from = on(w.slice(0, n).join(' ')), to = things(w.slice(n).join(' ')); if (from?.length === 1 && to?.length === 1) return swap(from[0], to[0]); }
      const to = things(y.replace(/^(?:it|that|this|them|those) /, '')), from = ref[0] ?? (to && lines?.find((l) => ` ${plain(to[0])}`.endsWith(` ${plain(l.text)}`))?.text) ?? (to && thing(to[0]) >= 0 ? lastly : null);
      return to?.length === 1 && from ? swap(from, to[0]) : false;
    }
    if (does === 'swap') {
      const from = x === undefined || x === '' ? (loose.length ? on('') : ref.length ? ref : lastly && [lastly]) : on(x, listed), to = things(y);
      return from?.length === 1 && to?.length === 1 ? swap(from[0], to[0]) : false;
    }
    if (does === 'tick' && lines) {
      const all = plain(clean(x ?? '')).match(ALL), not = but ?? all?.groups.but, whole = !x && !loose.length && !ref.length && /都|全/.test(asked);
      if (all || but || whole) { const but = not ? on(not) ?? [] : []; return put('tick', lines.filter((l) => !l.done && !but.includes(l.text)).map((l) => l.text)); }
    }
    if (how === 'from' && out.tick.length) return true;                     // "got the milk but not the bread"
    const list = on(x ?? '', sure);
    if (list?.length && does === 'untick' && !sure && lines) nothing = true;           // "I don't have the milk yet": so it says
    if (!list?.length || (does === 'untick' && !(sure || list.every((t) => lines?.find((l) => l.text === t)?.done)))) return false;
    if (does === 'tick' && list.every((t) => out.off.includes(t) || out.swap.some((s) => s.from === t))) return true;
    if (how === 'from' && list.length === 1 && loose.length === 1 && loose[0] !== list[0]) return swap(list[0], loose[0]);     // "oat milk, not milk"
    froms = how === 'from';
    return put(does, list);
  };
  // "we are out of milk, call a plumber": what is said beside it is no line, so the whole is the model's
  if (!zh && clauses.some((c) => OUT_OF.test(c)) && !clauses.every((c) => OUT_OF.test(c) || COURTESY.test(c) || things(c.match(ADD_TOO)?.[1] ?? c)?.every((t) => thing(t) >= 0))) return null;
  for (const c of clauses) {
    const told = lines && !/[?？]\s*$/.test(raw) && saidDone(c.replace(/^(?:(?:oh|and|also)[, ]+)+/, ''), lines, zh);
    if (told) { put('tick', [told.text]); continue; }
    if (zh ? ZH_ASKS.test(c) : ASKS.test(c) && !SMALL_TALK.test(c)) return null;
    if (FIX.test(c)) { fix = did; continue; }
    if (/^add (?:me|us) on /i.test(c)) return null;                          // a way to reach somebody
    if (zh && /^加(?:油$|油[啊呀哦哇鸭！!]|班|薪)/u.test(c)) { talk = true; continue; }        // no 油, 班 or 薪 to buy
    if (zh && /(?<!别|不要)忘(?:了|记).+了$/u.test(c)) { talk = true; continue; }   // 忘了带钥匙了 tells what happened
    const too = zh ? /^(?:还有|还要|也|再|另外)|^and\b/u.test(c) : /^(?:oh )?(?:and|also|plus)\b|\b(?:too|also|as well)$/.test(c), where = c.match(ON_LIST)?.[1];
    let b = c.replace(zh ? ZH_ON_LIST : ON_LIST, (m) => (m.startsWith(',') ? '' : ' ')).replace(/\s+/g, ' ').trim();
    if (!zh) b = `${b}${/off|from|out/.test(where ?? '') && !/^(?:remove|delete|cross|tick|strike|scratch)/.test(b) ? ' off' : ''}`.replace(/\boff off\b/, 'off');
    b = loosen(b).s.replace(/^(?:(?:also|too|or|oh|then|again|still|yes|i said|i meant) )+/, '').replace(/ (?:to|on|in|onto|with) (?:there|it|that|this)$/, ' there').replace(/ (?:there|too|also|as well|finally|after all|any ?more|any longer|this time|instead|lah|lor|in (?:the|its|their) place|this week)(?: (?:too|also|as well|please))?$/, '').replace(/^(?:把|将|就|请|那|所以|再把|帮我把|对了)+/u, '').replace(/(?:好了|就好|好啦)$/u, (m) => (/[换改]/u.test(c) ? '' : m)).trim();
    b = b.replace(/^(?:it |that )?should say /, '');
    if (!b || /^(?:对了|哦对了|oh|okay|ok|yes|yeah|well|right|alright|listen|hey|now|(?:one|some|a few|two)? ?(?:more|other) things?)$/.test(b)) continue;
    if (/^(?:also|too|as well|也要?|也是)$/.test(b) && loose.length && add(loose)) continue;
    if (/ honey$/.test(c) && !/honey$/.test(b)) b += ' honey';               // loosen() takes it for a kind word
    if (fix || froms) b = b.replace(/^(?:是|i (?:said|meant|mean) )/u, '');
    const wrong = b.match(/^(.+?)(?: (?:is|are|was) wrong|(?:是)?(?:写|说|听|记|弄)?错了)$/u), those = wrong && on(wrong[1]);
    if (those) { loose = those; continue; }
    // "not milk, oat milk" and "Bread, done": a thing alone waits for its verb, or goes with the verb before it
    // 还有催发票，然后报税: after a task, "then" goes on with the next one; after "eggs" it may only say what one does next
    const then = zh && did && last?.does === 'add' && /^(?:然后|接着|以及)/u.test(c) && last.list.every((t) => thing(t) < 0);
    const alone = fix || (did && last?.does === 'add' && !zh) || froms || too || then ? things(b.replace(/^(?:然后|接着)/u, '')) : null;
    if (alone && (fix || !(zh ? ZH_RULES : RULES).some(({ r }) => r.test(b)))) {
      if (!fix && !froms && ((talk && !did) || /[?？]$/.test(raw)) && !alone.every((t) => thing(t) >= 0)) continue;       // "and Spain?"
      if (fix && last && last.does !== 'add' && last.does !== 'swap') { const list = on(b, true); if (list) put(last.does, list); } else add(alone);
      continue;
    }
    if (REF.test(b) || /^(?:done|check|tick|got it|got them|got those)$/.test(b) && loose.length && put('tick', on('') ?? [])) continue;
    let known = false;
    for (const rule of zh ? [...ZH_RULES, ...(/[a-z]/.test(b) ? RULES : [])] : RULES) { const m = b.match(rule.r); if (m && (known = act(rule, m.groups, b, too))) break; }
    if (known) continue;
    const bare = things(b), here = bare && lines && on(b);
    if (here) loose.push(...here); else if (bare) loose.push(...bare); else talk = true;
  }
  // "no, I meant brown bread": the line that it ends like
  if (!did && lines && loose.length === 1 && /^(?:no|sorry)\b.*\bi (?:meant|mean|said) /.test(raw)) { const to = loose[0], old = lines.find((l) => ` ${plain(to)}`.endsWith(` ${plain(l.text)}`) && plain(l.text) !== plain(to)); if (old) swap(old.text, to); }
  // nothing but things that everybody buys, and none of them there yet: "butter and jam"
  if (!did && lines && loose.length && loose.every((x) => thing(x) >= 0 && findLine(lines, x) === -1) && (/^(?:oh|and|also|plus|哦|对了)/.test(raw) || !talk || loose.length > 2)) add(loose);
  if (did && last?.does === 'add' && loose.length && loose.every((x) => !lines || findLine(lines, x) === -1)) for (const x of loose) if (thing(x) >= 0 && !out.add.includes(x)) out.add.push(x);
  out.off = out.off.filter((x) => !out.add.includes(x));
  const some = Object.fromEntries(Object.entries(out).filter(([, l]) => l.length));
  return Object.keys(some).length || nothing ? some : null;
}
