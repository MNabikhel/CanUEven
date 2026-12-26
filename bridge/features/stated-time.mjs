// "The ribs take 50 minutes" only says how long something takes: no order. The timer is offered to be tapped
// (glasses/meant.js) and nothing starts before. And "the stew could do with another quarter of an hour" is for the
// timer of that name that runs. Both are asked for by talk.mjs.
import { lengthOfTime, simplified } from './said.mjs';
import { notNow, timerFor } from './home-or-timer.mjs';

// said as an order, or with a word for a timer or a reminder: it starts as ever
const ORDERED = /\b(?:timers?|countdown|alarm|remind\w*|wake|set|start)\b|计时|定时|倒计时|提醒|闹钟|叫我|喊我|帮我|给我|请|设/iu;
// what is on the stove, in the oven or in the wash: only of these is a card shown where no timer would have started
const COOKS = /\b(?:ribs?|eggs?|pasta|noodles|rice|dough|bread|loaf|soup|stew|sauce|stock|chicken|turkey|beef|pork|lamb|roast|meat|fish|potatoes|vegetables|veg|beans|lentils|cake|pie|pizza|cookies|lasagn[ae]|casserole|curry|porridge|oats|tea|laundry|washing|washer|dryer)\b|[煮蒸炖烤泡焖煎熬炸煲卤腌洗烘蛋饭汤粥肉鱼菜茶衣鸡]|排骨|发面|面团/iu;
const EN = /^(?:(?:please|so|oh|and|ok(?:ay)?)[, ]+)*(?:(?:the|my|our|these|those|a|an|some) )?(?!(?:i|we|you|it|that|this|he|she|they|there)\b)([a-z][a-z' -]{1,30}?) (?:(?:will|is going to|are going to) )?(?:takes?|needs?|wants?) (?:(?:about|around|roughly) )?(.+?)(?: to (?:cook|boil|bake|rise|prove|rest|steep|brew|roast|simmer|dry))?[.!]*$/i;
const ZH = /^(?!我|你|您|这个|这|那个|它|还)([^，,。！!？?\d]{1,10}?)(?:大概|大约|差不多|一般)?(?:需要|要|得)[发煮蒸炖烤泡焖煎熬炸煲卤腌热洗烘花等醒晾冻]{0,3}((?:\d|[一二两三四五六七八九十半]).*?)(?:左右|就好|就行|才[好熟行])?[。.！!了]*$/u;

// Who said it is no part of what is on the stove: "Mum says the rice ...", 王阿姨说排骨... Only a named person or a
// written source, at the very start, with a verb of saying. "He says" and 他说 stay somebody else's words.
const EN_WHO = "(?:(?:[Mm]y|[Oo]ur|[Tt]he) )?(?:[A-Za-z]+['’]s )?(?:[Mm](?:um|om|ummy|ommy|am|a)|[Dd]ad(?:dy)?|[Nn]an(?:a|ny)?|[Gg]ran(?:ny|dma|dad|dpa)?|(?:[Aa]unt(?:ie|y)?|[Uu]ncle|Mrs?|Ms)(?: (?!says|said)[A-Z][a-z]+)?|wife|husband|partner|boyfriend|girlfriend|son|daughter|sister|brother|boss|chef|cook|butcher|neighbou?r|flatmate|roommate|friend|recipe|packet|package|box|bag|label|book|instructions"
  // or a name, written with a capital
  + "|(?!(?:I|He|She|They|We|You|It|This|That|Who|Nobody|Everyone|Yesterday|Today|Never|Not) )[A-Z][a-z]+)";
const EN_SAID = new RegExp(`^(?:(?:[Ss]o|[Oo]h|[Aa]nd|[Oo][Kk](?:ay)?)[, ]+)*(?:[Aa]ccording to ${EN_WHO}[, ]+|${EN_WHO} (?:says?|said|reckons?|reckoned|thinks|thought|tells (?:me|us)|told (?:me|us))(?: that\\b)?[,: ]+)`);
const ZH_WHO = '(?:隔壁)?(?:我们|咱们|我|咱|他|她)?(?:家)?(?:的)?(?:(?:[小老大阿]?[王李张刘陈杨黄赵周吴徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾])?(?:妈妈|妈|爸爸|爸|老公|老婆|爱人|丈夫|妻子|先生|太太|奶奶|爷爷|外婆|外公|姥姥|姥爷|婆婆|公公|阿姨|叔叔|婶婶|舅妈|舅舅|姑姑|哥哥|哥|姐姐|姐|弟弟|妹妹|儿子|女儿|男朋友|女朋友|朋友|邻居|室友|同事|老板|师傅|老师|大厨|厨师)|[小老阿][王李张刘陈杨黄赵周吴明红华丽强军芳]|(?:食谱|菜谱|包装|袋子|盒子|说明书|说明|网)(?:上面|上)?)';
const ZH_SAID = new RegExp(`^(?:(?:哦|嗯|对了|还有|然后)[，, ]*)?[听据]?${ZH_WHO}(?:也|刚)?(?:说|讲|告诉我|写着)(?![的过了话明])[，,：: ]*`, 'u');
// the Traditional characters of those words, which said.mjs's own short list does not hold
const AS_SIMPLE = new Map([...'媽說講聽爺鄰師兒劉陳楊黃趙吳張嬸訴寫剛還後書譜裝網'].map((c, i) => [c, '妈说讲听爷邻师儿刘陈杨黄赵吴张婶诉写刚还后书谱装网'[i]]));
const plainer = (s) => [...simplified(s)].map((c) => AS_SIMPLE.get(c) ?? c).join('');
/** The sentence without who said it, or as it is. */
function unreported(text) {
  const s = String(text ?? '').trim(), m = /\p{Script=Han}/u.test(s) ? ZH_SAID.exec(plainer(s)) : EN_SAID.exec(s);
  return m ? s.slice(m[0].length) : s;
}

/** The whole of these words is one length of time: its seconds, or 0. */
function lengthIn(words) {
  const got = lengthOfTime(words);
  return got && got.from === 0 && got.to === words.length ? got.seconds : 0;
}
function one(text) {
  const zh = /\p{Script=Han}/u.test(text), m = (zh ? ZH : EN).exec(zh ? simplified(text) : text);
  if (!m || /\b(?:not|no|never|more|another)\b|n't\b|[不没别再还]/iu.test(m[0])) return null;
  const seconds = lengthIn(m[2]), at = zh ? m.index + m[0].indexOf(m[1]) : 0;
  return seconds ? { thing: zh ? text.slice(at, at + m[1].length) : m[1], seconds } : null;
}
/** What the sentence states: [{ thing, seconds }], one or two, or null. */
function stated(text) {
  const s = String(text ?? '').trim();
  if (!s || s.length > 100 || ORDERED.test(simplified(s)) || /[?？]\s*$|[吗么呢][。.]?\s*$|^(?:do|does|did|will|would|can|could|how|what|why|when|is|are)\b/iu.test(s)) return null;
  const whole = one(s);
  const parts = s.split(/\s*(?:[,，]| and )\s*/).map(one);
  if (parts.length === 2 && parts.every(Boolean)) return parts;
  return whole && !/ and |[，,]/.test(whole.thing) ? [whole] : null;
}

/** What talk.mjs does instead of got (who would do the sentence, or null): a card with the tap, "nothing was changed"
 *  for what is past or somebody else's, or got as it is. */
export async function offerStated(text, got, ctx, timers, mayTimers) {
  const told = unreported(text), is = stated(told), would = got?.tool ?? got?.asked, starts = would?.kind === 'timer' && ['start', 'set'].includes(would.do);
  if (!is || !mayTimers || !(starts || (!got && is.every((x) => COOKS.test(x.thing))))) return got;
  // "汤要50分钟" with the soup's timer running is about that one
  if (would?.do === 'set' && is.some((x) => timers.some((t) => t.label?.toLowerCase() === x.thing.toLowerCase()))) return got;
  if (notNow(told) || /^(?:yesterday|last (?:night|week|time))\b/i.test(told)) return { ctx, whole: true, reply: ctx.zh ? '什么都没有改。' : 'Nothing was changed.' };
  return await timerCard(text, is, ctx) ?? got;
}
/** The card "No timer is started yet. Tap for it": { ctx, whole, reply, tool }, or null. of: [{ thing, seconds }], one or two. */
export async function timerCard(text, of, ctx) {
  const zh = /\p{Script=Han}/u.test(text), offers = of.map((x) => timerFor(x.seconds, x.thing, zh));
  if (!offers.every(Boolean)) return null;
  const shown = await Promise.all(offers.map(async (o) => ({ say: await ctx.script(o.say), label: await ctx.script(o.label) })));
  const either = shown.map((o) => `“${o.say}”`).join(zh ? '，或' : ', or ');
  const reply = await ctx.script(zh ? `还没有开始计时。要计时，请轻点，或说${either}。` : `No timer is started yet. Tap for it, or say ${either}.`);
  return { ctx, whole: true, reply, tool: { kind: 'meant', do: 'show', which: true, timer: true, lang: ctx.lang, offers: shown } };
}

// "another quarter of an hour" for a timer that runs, by its name
const EN_MORE = (name) => [`^(?:the |my )?${name} (?:(?:could|can|may|might|will) (?:do with|use|have|need) |needs |wants |gets )?another (.+?)(?: or so)?$`,
  `^(?:give |add )?(?:the |my )?${name} another (.+?)$`, `^another (.+?) (?:on|for|to) (?:the |my )?${name}$`,
  `^([\\w ]{1,20}?) more (minutes?|seconds?|hours?) (?:on|for) (?:the |my )?${name}$`];          // "two more minutes on the stew"
const ZH_MORE = (name) => [`^(?:再给|给)?${name}(?:的计时器?)?(?:可以|还可以|得|要|需要)?再(?:来|加|给|炖|煮|蒸|烤|焖|煲|热)?(.+?)(?:吧)?$`, `^再?给${name}(?:再)?(?:加|来)?(.+?)(?:吧)?$`];
const literal = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** { name, seconds } when the sentence gives a running timer of that name another length of time, or null. */
export function another(text, timers) {
  const zh = /\p{Script=Han}/u.test(text), s = (zh ? simplified(text) : text).trim().replace(/^(?:(?:please|oh|ok(?:ay)?|and)[, ]+)+/i, '').replace(/[.。!！\s]+$/u, '').replace(/[, ]+please$/i, '');
  if (!(zh ? /再/u : /\b(?:another|more)\b/i).test(s)) return null;
  for (const t of timers) {
    if (!t.label) continue;
    for (const way of (zh ? ZH_MORE : EN_MORE)(literal(zh ? simplified(t.label) : t.label))) {
      const m = new RegExp(way, 'iu').exec(s), seconds = m ? lengthIn(m[2] ? `${m[1]} ${m[2]}` : m[1]) : 0;
      if (seconds) return { name: t.label, seconds };
    }
  }
  return null;
}
