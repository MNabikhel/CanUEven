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
  const is = stated(text), would = got?.tool ?? got?.asked, starts = would?.kind === 'timer' && ['start', 'set'].includes(would.do);
  if (!is || !mayTimers || !(starts || (!got && is.every((x) => COOKS.test(x.thing))))) return got;
  // "汤要50分钟" with the soup's timer running is about that one
  if (would?.do === 'set' && is.some((x) => timers.some((t) => t.label?.toLowerCase() === x.thing.toLowerCase()))) return got;
  if (notNow(text)) return { ctx, whole: true, reply: ctx.zh ? '什么都没有改。' : 'Nothing was changed.' };
  const zh = /\p{Script=Han}/u.test(text), offers = is.map((x) => timerFor(x.seconds, x.thing, zh));
  if (!offers.every(Boolean)) return got;
  const shown = await Promise.all(offers.map(async (o) => ({ say: await ctx.script(o.say), label: await ctx.script(o.label) })));
  const either = shown.map((o) => `“${o.say}”`).join(zh ? '，或' : ', or ');
  const reply = await ctx.script(zh ? `还没有开始计时。要计时，请轻点，或说${either}。` : `No timer is started yet. Tap for it, or say ${either}.`);
  return { ctx, whole: true, reply, tool: { kind: 'meant', do: 'show', which: true, timer: true, lang: ctx.lang, offers: shown } };
}

// "another quarter of an hour" for a timer that runs, by its name
const EN_MORE = (name) => [`^(?:the |my )?${name} (?:(?:could|can|may|might|will) (?:do with|use|have|need) |needs |wants |gets )?another (.+?)(?: or so)?$`,
  `^(?:give |add )?(?:the |my )?${name} another (.+?)$`, `^another (.+?) (?:on|for|to) (?:the |my )?${name}$`];
const ZH_MORE = (name) => [`^(?:再给|给)?${name}(?:的计时器?)?(?:可以|还可以|得|要|需要)?再(?:来|加|给|炖|煮|蒸|烤|焖|煲|热)?(.+?)(?:吧)?$`, `^再?给${name}(?:再)?(?:加|来)?(.+?)(?:吧)?$`];
const literal = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** { name, seconds } when the sentence gives a running timer of that name another length of time, or null. */
export function another(text, timers) {
  const zh = /\p{Script=Han}/u.test(text), s = (zh ? simplified(text) : text).trim().replace(/^(?:(?:please|oh|ok(?:ay)?|and)[, ]+)+/i, '').replace(/[.。!！\s]+$/u, '');
  if (!(zh ? /再/u : /\banother\b/i).test(s)) return null;
  for (const t of timers) {
    if (!t.label) continue;
    for (const way of (zh ? ZH_MORE : EN_MORE)(literal(zh ? simplified(t.label) : t.label))) {
      const m = new RegExp(way, 'iu').exec(s), seconds = m ? lengthIn(m[1]) : 0;
      if (seconds) return { name: t.label, seconds };
    }
  }
  return null;
}
