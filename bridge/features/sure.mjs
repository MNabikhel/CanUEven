// Exact answers by code, at once and without the model: sums, tips, units, the time and the date,
// a coin or a die. A small model gets such things wrong with great confidence; this file answers
// only when it has understood the whole sentence, and leaves every other one to the model. What
// was understood is in the answer ("15% of 80 = 12"), so a misheard number is seen at once.
//
//   sure/numbers.mjs  numbers as they are said, and exact fractions      sure/sums.mjs    sums, tips, splitting
//   sure/units.mjs    units, and what a cup of flour weighs              sure/picks.mjs   coin, dice, a number, a card
//   sure/times.mjs    the time, dates, counting days                     sure/cities.mjs  places and their clocks
import { isChinese } from '../lib.mjs';
import { enSum, zhSum, resultOf, goOn } from './sure/sums.mjs';
import { enUnits, zhUnits } from './sure/units.mjs';
import { enTimes, zhTimes, isZone } from './sure/times.mjs';
import { enPick, zhPick } from './sure/picks.mjs';

const LONGEST = 200;                       // characters: a longer question is about more than a sum
const LEAD = /^(?:(?:hey|hi|hello|ok|okay|so|well|um|uh|and|now|then|please|alright|all right|quick question|just)[\s,.!:]+)+/i;
const ASKING = /^(?:(?:can|could|would|will) you (?:please |quickly |just )*(?:tell me |give me |help me |work out |calculate |figure out |compute |convert )?|(?:please )?(?:tell me|give me) |do you know |i (?:want|need|would like) to know |i'd like to know |(?:i |we )?(?:want|need)(?: you)? to (?=convert|calculate|split|flip|roll|pick|toss|work out)|let's |let us )/i;
const WORK = /^(?:calculate|compute|work out|figure out|solve|evaluate|do the math on)[\s:]+/;

/** Chinese written in simplified characters, however it was heard. The converter is a part of CanUEven
 *  that can be missing: then the text stays as it is. */
let converter = null;
async function simplified(text) {
  try { converter ??= (await import('opencc-js')).Converter({ from: 'tw', to: 'cn' }); return converter(text); } catch { return text; }
}

function english(text, ctx) {
  // "What is One Plus 12?" is a telephone
  if (/\bOne ?Plus\b/.test(text)) return null;
  const raw = text.replace(/[‘’´`]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim().replace(LEAD, '').replace(ASKING, '').replace(LEAD, '').replace(/[\s,]+please[.!?]*$/i, '').replace(/[\s.!?]+$/, '');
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
  const units = enUnits(flat(core.replace(/^(?:what(?:'s| is| are)|whats) /, '')), ctx);
  if (units) return { text: units };
  core = core.replace(/^(?:what(?:'s| is| are| does| do| would)|whats|how much (?:is|are|does|do|would|will)) /, '').replace(/^(?:the (?:answer to|result of|value of) )/, '').replace(/^(?:you get (?:when|if) you |i get (?:when|if) i )/, '').replace(/ ?= ?\??$/, '');
  const ends = core.match(/^(.+?),? (?:equals?|equal to|come to|make|be|add up to|come out to)$/);
  if (ends) { core = ends[1]; strong = true; }
  const lists = enSum(core.replace(/\s+/g, ' ').trim(), { strong }) ?? enSum(flat(core), { strong });
  if (lists) return { text: lists.text, sum: true };
  const more = goOn(flat(core), resultOf(ctx.before));
  const next = more && enSum(more, { strong: true });
  return next ? { text: next.text, sum: true } : null;
}

const ZH_LEAD = /^(?:请问一下|请问|请你|请|麻烦你?|帮我|帮忙|你能|能不能|可以|可不可以|告诉我|你知道|我想知道|那么|那|嗯|呃|好的?|嘿|你好)[,，。\s]*/u;
async function chinese(text, ctx) {
  let s = (await simplified(text)).replace(/[，]/g, ',').replace(/[？！。?!]+\s*$/u, '').replace(/％/g, '%').replace(/（/g, '(').replace(/）/g, ')').replace(/＝/g, '=').trim();
  for (let was; was !== s;) { was = s; s = s.replace(ZH_LEAD, ''); }
  s = s.replace(/\s+/g, '').replace(/(?:呢|啊|呀|谢谢|吧)$/u, '').replace(/[,。]$/, '');
  if (!s) return null;
  const pick = zhPick(s, ctx.random);
  if (pick) return { text: pick, chance: true };
  const time = zhTimes(s, ctx);
  if (time) return { text: time };
  const units = zhUnits(s, ctx);
  if (units) return { text: units };
  let core = s.replace(/^(?:算一下|算一算|算算|计算一下|计算|算)[,:：]?/u, ''), asked = core !== s;
  const end = core.replace(/(?:,)?(?:一共|总共)?(?:(?:等于|是|得|为|有|要付|要|该付|付|给|=)*(?:多少钱|多少|几块钱|几)|等于|=|的?结果(?:是多少|是什么)?)$/u, '');
  if (end !== core) { asked = true; core = end; }
  // "多少钱" asks for a price, unless the sum is about money; 一加12 is a telephone
  if (/钱$/.test(s) && !/[元块$€£¥镑折]|美金|人民币|[港台]币|小费|平分|平摊/u.test(core)) return null;
  if (/^一加[\d一二三四五六七八九十]+$/u.test(core) && !/(?:等于|是|得)(?:多少|几)$/u.test(s)) return null;
  const sum = zhSum(core, { asked });
  return sum ? { text: sum.text, sum: true } : null;
}

/** The exact answer to a sentence, { text, chance?, sum? }, or null when it is not fully understood.
 *  ctx: { now, zone, before, random, taiwan }, all of them optional. */
export async function workOut(text, { now = Date.now(), zone, before = '', random, taiwan = false } = {}) {
  text = String(text ?? '').trim();
  if (!text || text.length > LONGEST || /\n/.test(text)) return null;
  const ctx = { now, zone: isZone(zone) ? zone : Intl.DateTimeFormat().resolvedOptions().timeZone, before, random, taiwan };
  if (isChinese(text)) return chinese(text, ctx);
  return /[^\x20-\x7e‘’´“”–−×÷²³½¼¾⅓⅔⅛⅜⅝⅞⁄°€£¥√áãéíóúüñ]/.test(text) ? null : english(text, ctx);
}

export default {
  name: 'sure',
  match: (text, ctx) => workOut(text, { zone: ctx.zone, before: ctx.talk?.().at(-1)?.content, taiwan: ctx.lang === 'zh-Hant' }),
  async run(asked, ctx) {
    ctx.keepInTalk(ctx.text, await ctx.script(asked.text));               // so that "and in miles?" can be asked of the model
    const mark = asked.chance ? (ctx.zh ? '（随机）' : '(by chance)') : ctx.zh ? '（算出来的）' : '(worked out)';
    return { reply: `${asked.text}\n\n${mark}${ctx.mark ? `\n${ctx.mark}` : ''}` };
  },
};
