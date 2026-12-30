// Exact answers by code, at once and without the model: sums, tips, units, the time and the date,
// a coin or a die. A small model gets such things wrong with great confidence; this file answers
// only when it has understood the whole sentence, and leaves every other one to the model. What
// was understood is in the answer ("15% of 80 = 12"), so a misheard number is seen at once.
//
//   sure/numbers.mjs  numbers as they are said, and exact fractions      sure/sums.mjs    sums, tips, splitting
//   sure/units.mjs    units, and what a cup of flour weighs              sure/picks.mjs   coin, dice, a number, a card
//   sure/times.mjs    the time, dates, counting days                     sure/cities.mjs  places and their clocks
//   sure/bands.mjs    bands of day and night for the glasses: here and up to three cities
import { createHash } from 'node:crypto';
import { isChinese } from '../lib.mjs';
import { lengthOfTime } from './said.mjs';
import { enSum, zhSum, goOn, zhGoOn, first, isMoney } from './sure/sums.mjs';
import { enUnits, zhUnits } from './sure/units.mjs';
import { enTimes, zhTimes, zoneName } from './sure/times.mjs';
import { enPick, zhPick } from './sure/picks.mjs';
import { bandsEn, bandsZh } from './sure/bands.mjs';

const FOREIGN = /[^\x20-\x7e‘’´“”–−×÷²³½¼¾⅓⅔⅛⅜⅝⅞⁄°€£¥√áãéíóúüñ]/;
const LONGEST = 200;                       // characters: a longer question is about more than a sum
const LEAD = /^(?:(?:hey|hi|hello|ok|okay|so|well|um|uh|and|now|then|please|alright|all right|quick question|excuse me|just)[\s,.!:]+)+/i;
const ASKING = /^(?:(?:can|could|would|will) you (?:please |quickly |just )*(?:tell me |give me |help me |work out |calculate |figure out |compute |convert )?|(?:please )?(?:tell me|give me) |do you know |i (?:want|need|would like) to know |i'd like to know |(?:i |we )?(?:want|need)(?: you)? to (?=convert|calculate|split|flip|roll|pick|toss|work out)|let's |let us )/i;
const WORK = /^(?:calculate|compute|work out|figure out|solve|evaluate|do the math on)[\s:]+/;

/** Chinese written in simplified characters, however it was heard. The converter is a part of CanUEven
 *  that can be missing: then the text stays as it is. */
let converter = null;
export async function simplified(text) {
  try { converter ??= (await import('opencc-js')).Converter({ from: 'tw', to: 'cn' }); return converter(text); } catch { return text; }
}

/** The sentence without its lead-in, its "please" and its full stop. */
const enBare = (text) => text.replace(/[‘’´`]/g, "'").replace(/[“”]/g, '"').replace(/(\d)-(?=\d+\/\d+(?![\d/-]))/g, '$1 ').replace(/\s+/g, ' ').trim().replace(LEAD, '').replace(ASKING, '').replace(LEAD, '').replace(/[\s,]+please[.!?]*$/i, '').replace(/[\s.!?]+$/, '');

function english(text, ctx) {
  // "What is One Plus 12?" is a telephone
  if (/\bOne ?Plus\b/.test(text) || (/^(?:what(?:'s| is) )?(?:the )?one ?plus (?:[3-9]|1[0-5]|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen)[?.!]*$/i.test(text.trim()))) return null;
  const raw = enBare(text);
  if (!raw) return null;
  // "(tell me) what 7 times 8 is"
  const s = raw.toLowerCase().replace(/^(?:what|how much) (?!is |are |does |do |time |day |date |year |month |week )(.+) is$/, 'what is $1'), equals = / ?= ?\??$/.test(s);
  // commas between words are pauses; those inside 1,200 stay
  const flat = (t) => t.replace(/,(?!\d{3}(?!\d))/g, ' ').replace(/\s+/g, ' ').trim();
  const pick = enPick(flat(s), raw, ctx.random);
  if (pick) return { text: pick, chance: true };
  const time = enTimes(flat(s), ctx);
  if (time) return { text: time };
  let core = s, strong = equals;
  if (WORK.test(core)) { core = core.replace(WORK, ''); strong = true; }
  if (/^how much (?:is|are|does|do|would|will)\b/.test(core)) strong = true;
  const rate = first(flat(core), "(?:how much (?:is|are) |what(?: is|'s| are) |convert |change )?(?<a>.+?) (?:in|to|into|worth in) (?:us |american |british |canadian |australian )?(?<to>dollars|euros?|pounds|yen|yuan|rupees|pesos|francs|won|usd|eur|gbp|jpy|cny)");
  if (rate && isMoney(rate.a)) return { text: 'I have no exchange rates:\nthat needs the internet.', plain: true };
  const units = enUnits(flat(core.replace(/^(?:what(?:'s| is| are)|whats) /, '')), ctx);
  if (units) return { text: units };
  core = core.replace(/^(?:what(?:'s| is| are| does| do| would| will)|whats|how much (?:is|are|does|do|would|will)) /, '').replace(/^(?:the (?:answer to|result of|value of) )/, '').replace(/^(?:you get (?:when|if) you |i get (?:when|if) i )/, '').replace(/ ?= ?\??$/, '');
  const ends = core.match(/^(.+?),? (?:equals?|equal to|come to|make|be|add up to|come out to|is what|equals what)$/);
  if (ends) { core = ends[1]; strong = true; }
  // "10 minus 2, divided by 4": the pause means brackets, or nothing. Before a plus or a minus it changes nothing.
  if (/(?:plus|minus|[-+−]) .*, (?:then |and |and then |all )?(?:times|divided|multiplied|x |[*/×÷])/.test(core) || /(?:plus|minus|times|by| x|[-+*/×÷−]) .*, (?:then |and |and then |all )?(?:squared|cubed|to the )/.test(core)) return null;
  const lists = enSum(core.replace(/\s+/g, ' ').trim(), { strong }) ?? enSum(flat(core), { strong });
  if (lists) return lists;
  const more = goOn(flat(core), ctx.before);
  return (more && enSum(more, { strong: true })) || null;
}

const ZH_LEAD = /^(?:请问一下|请问|请你|请|麻烦你?|帮我|帮忙|你能|能不能|可以|可不可以|告诉我|你知道|我想知道|那么|那|嗯|呃|好的?|嘿|你好)[,，。\s]*/u;
async function zhBare(text) {
  let s = (await simplified(text)).replace(/[，]/g, ',').replace(/[？！。?!]+\s*$/u, '').replace(/％/g, '%').replace(/（/g, '(').replace(/）/g, ')').replace(/＝/g, '=').trim();
  for (let was; was !== s;) { was = s; s = s.replace(ZH_LEAD, ''); }
  return s.replace(/\s+/g, '').replace(/(?:呢|啊|呀|谢谢|吧)$/u, '').replace(/[,。]$/, '');
}
async function chinese(text, ctx) {
  const s = await zhBare(text);
  if (!s) return null;
  const pick = zhPick(s, ctx.random);
  if (pick) return { text: pick, chance: true };
  const time = zhTimes(s, ctx);
  if (time) return { text: time };
  const units = zhUnits(s.replace(/^我(?:的)?身高/u, ''), ctx);
  if (units) return { text: units };
  const rate = first(s, '(?<a>.+?)(?:是|等于|换成|兑换成|换|兑|合)(?:多少|几)(?<to>人民币|美元|美金|欧元|英镑|日元|日圆|港币|台币|韩元)');
  if (rate && isMoney(rate.a, true)) return { text: '查汇率要联网，我做不到。', plain: true };
  let core = s.replace(/^(?:算一下|算一算|算算|计算一下|计算|算)[,:：]?/u, ''), asked = core !== s;
  const end = core.replace(/(?:,)?(?:一共|总共)?(?:(?:等于|是|得|为|有|要付|要|该付|付|给|=)*(?:多少钱|多少|几块钱|几)|等于|=|的?结果(?:是多少|是什么)?)$/u, '');
  if (end !== core) { asked = true; core = end; }
  // "多少钱" asks for a price, unless the sum is about money; 一加12 is a telephone
  if (/钱$/.test(s) && !/[元块$€£¥镑折]|美金|人民币|[港台]币|小费|平分|平摊/u.test(core)) return null;
  if (/^一加[\d一二三四五六七八九十]+$/u.test(core) && !/(?:等于|得)(?:多少|几)$|是几$/u.test(s)) return null;
  const more = zhGoOn(core, ctx.before);
  return zhSum(core, { asked }) ?? (more ? zhSum(more, { asked: true }) : null);
}

/** The exact answer to a sentence, or null when it is not fully understood: { text, on?, chance?, plain? }.
 *  on: its result, for a next sum; chance: made by chance; plain: nothing was worked out.
 *  ctx: { now, zone, before, random, taiwan }, all of them optional. before: `on` of the last answer. */
export async function workOut(text, { now = Date.now(), zone, before = '', random, taiwan = false } = {}) {
  text = String(text ?? '').trim();
  if (!text || text.length > LONGEST || /\n/.test(text)) return null;
  const ctx = { now, zone: zoneName(zone) || Intl.DateTimeFormat().resolvedOptions().timeZone, before, random, taiwan };
  if (isChinese(text)) return chinese(text, ctx);
  return FOREIGN.test(text) ? null : english(text, ctx);
}

/** The same sentence, when it asks for the bands of day and night: the answer with the clocks for the glasses
 *  (zones), or what has to be said about a name; else the answer of workOut as it was. */
export async function withBands(text, hit, { now = Date.now(), zone } = {}) {
  text = String(text ?? '').trim();
  if (!text || text.length > LONGEST || /\n/.test(text) || (!isChinese(text) && FOREIGN.test(text))) return hit;
  const ctx = { now, zone: zoneName(zone) || Intl.DateTimeFormat().resolvedOptions().timeZone };
  return (isChinese(text) ? bandsZh(await zhBare(text), ctx, hit) : bandsEn(enBare(text), ctx, hit)) ?? hit;
}

// The next sum may go on only from an answer that was worked out here, not from a line of the model's (or
// Work IQ's) that looks like one. Of the last answer a
// fingerprint is held, and its result until the next question or until the conversation is forgotten.
let mine = '', on = '', byChance = false;
const print = (text) => createHash('sha256').update(String(text)).digest('base64');
const ours = (text) => (text && print(text) === mine ? text : '');

/** "And in Paris?", "and with 20 percent?" after an answer of ours: the last question with that one part changed, or ''. */
export function changed(text, before) {
  const said = String(text).trim().replace(/[\s.!?。？！]+$/u, ''), was = String(before ?? '').trim().replace(/[.!?。？！]+$/u, '');
  const en = said.match(/^(?:and|what about|how about|and what about|and how about|make it|make that)(?: (in|with|at|for))? (.+)$/i), zh = said.match(/^(?:那么?|还有)?(?:在)?(.{1,12})呢$/u);
  if (!en && !zh) return '';
  const part = (en ? en[2] : zh[1]).trim(), PERCENT = /\d+(?:\.\d+)?\s?(?:%|percent)|百分之[\d一二三四五六七八九十]+/giu;
  if (new RegExp(`^(?:${PERCENT.source})$`, 'iu').test(part)) return was.match(PERCENT)?.length === 1 ? was.replace(PERCENT, part) : '';
  // "and in 2 hours?" asks about another time, not another place
  if (lengthOfTime(part) || /\d|\b(?:later|ago|tomorrow|yesterday|tonight)\b|后|後|前|明天|昨天|今晚/iu.test(part)) return '';
  if (en && /^(?:(?:hey|ok|okay|so|and|please)[, ]+)*(?:what time is it|what(?:'s| is) the time)(?: right now| now)? in [^,]+$/i.test(was)) return `What time is it in ${part}?`;
  // "5 miles in km", "and in feet?"
  const last = en && /^in$/i.test(en[1] ?? '') && was.match(/^(.+ (?:in|to|into) )[a-z .'-]+$/i);
  if (last) return last[1] + part;
  if (zh && /^(?:现在|現在)?.{1,12}?(?:现在|現在)?[几幾](?:点|點)[了钟鐘]?$/u.test(was)) return `${part}现在几点？`;
  return '';
}

/** "Flip it again", "roll again" after a coin or a die: the last question once more, or ''. */
const again = (text, before) => (/^(?:and )?(?:(?:flip|toss|throw|roll|pick|draw|choose)(?: it| them| one| another(?: one)?)?(?: again| once more)|(?:再|重新)(?:抛|掷|扔|选|抽|来)一?(?:次|个|张))[\s.!。！]*$/iu.test(String(text).trim()) ? String(before ?? '') : '');

/** The words of the bands in the characters the wearer reads. */
async function inScript(zones, ctx) {
  const say = (t) => (t ? ctx.script(t) : t);
  return { ...zones, head: await say(zones.head), answer: await say(zones.answer), places: await Promise.all(zones.places.map(async (p) => ({ ...p, name: await say(p.name) }))), ...(zones.must ? { must: await Promise.all(zones.must.map(say)) } : {}) };
}

export default {
  name: 'sure',
  group: 'ask',
  says: [
    { en: 'What is a 20% tip on $64?', zh: '120块四个人平分每人多少钱？', command: true, about: { en: 'Worked out, not guessed. Units too.', zh: '算账、小费、单位换算：是算出来的，不是猜的。' } },
    { en: 'What time is it in Tokyo?', zh: '东京现在几点？', command: true, about: { en: 'The time and the date, here and elsewhere.', zh: '这里和别处的时间、日期。' } },
    { en: 'How many days until Christmas?', zh: '离春节还有几天？', command: true, about: { en: 'Weekdays of dates work as well.', zh: '数日子，也知道某天是星期几。' } },
  ],
  forget() { mine = on = ''; },

  async match(text, ctx) {
    try {
      const talk = ctx.talk?.() ?? [], last = ours(talk.at(-1)?.content), more = { zone: ctx.zone, before: last ? on : '', taiwan: ctx.lang === 'zh-Hant' };
      const answer = async (q) => withBands(q, await workOut(q, more), more);
      const hit = await answer(text);
      const question = !hit && last && (byChance ? again(text, talk.at(-2)?.content) : changed(text, talk.at(-2)?.content));
      const next = question && await answer(question);
      return next ? { ...next, question } : hit;
    } catch { return null; }                                              // a fault in here must not cost the person the model's answer
  },
  async run(asked, ctx) {
    const kept = await ctx.script(asked.text);
    mine = print(kept);
    on = asked.on ?? '';
    byChance = Boolean(asked.chance);
    ctx.keepInTalk(asked.question ?? ctx.text, kept);               // so that "and in miles?" can be asked of the model
    const more = asked.zones && ctx.tools ? { tool: await inScript(asked.zones, ctx) } : {};
    if (asked.plain) return { reply: `${asked.text}${ctx.mark ? `\n${ctx.mark}` : ''}` };
    const mark = asked.chance ? (ctx.zh ? '（随机）' : '(by chance)') : ctx.zh ? '（算出来的）' : '(worked out)';
    return { reply: `${asked.text}\n\n${mark}${ctx.mark ? `\n${ctx.mark}` : ''}`, ...more };
  },
};
