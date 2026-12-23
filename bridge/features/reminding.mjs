// "记得叫我二十分钟后关火": "remember to", with being asked to be told and a time anywhere in the sentence, is a
// reminder or a timer, never a note. What basics and reminders do not know in the order it was said is put into
// their order ("二十分钟后提醒我关火"). Without a time it asks when.
import { heard, inPlainChinese } from './chinese.mjs';
import { CLOCK, DAY } from './chinese/clock.mjs';
import { lengthOfTime } from './said.mjs';
import basics from './basics.mjs';
import reminders from './reminders.mjs';

const CUE = /记得|别忘|不要忘|到时候|待会/u;
const ASK = /(?:叫|喊|提醒|告诉)(?:一下)?我(?!们|的|妈|爸|老公|老婆|儿子|女儿|哥|姐|弟|妹)(?:一下|一声)?/gu;
// a question, or talk of the past or of somebody else: nothing is changed
const NOT = /[吗么？?]$|什么|怎么|为什么|谁|哪|会不会|有没有|是不是|能不能记|昨|上次|刚才|刚刚|已经|前天|我记得|还记得|[他她][^，,。]{0,12}(?:叫|喊|提醒|告诉)我|(?:叫|喊|提醒|告诉)(?:过我|我了)/u;
const LEAD = /记得|别忘记?了?|不要忘记?了?|到时候|待会儿?/gu;

/** The same wish with the time first ("二十分钟后提醒我关火"), or null when the sentence is not one of these. */
export async function reminding(text) {
  const { raw, s, cut } = await heard(text);
  if (!raw || raw.length > 60 || !CUE.test(s) || !s.match(ASK) || NOT.test(s)) return null;
  const gone = new Array(s.length).fill(false);
  const take = (from, to) => { gone.fill(true, from, to); return cut(from, to); };
  let day = '', time = '', length = '';
  const long = lengthOfTime(s);
  if (long) {
    const before = s.slice(0, long.from).match(/(?:再)?过$/u)?.[0].length ?? 0, after = s.slice(long.to).match(/^(?:钟)?(?:左右)?(?:以后|之后|过后|后)?/u)[0].length;
    length = cut(long.from, long.to);
    take(long.from - before, long.to + after);
  } else {
    for (const got of s.matchAll(DAY)) day ||= take(got.index, got.index + got[0].length);
    for (const got of s.matchAll(CLOCK)) if (got[0].trim() !== '一点') time ||= take(got.index, got.index + got[0].length).trim();
  }
  for (const rule of [ASK, LEAD]) for (const got of s.matchAll(rule)) take(got.index, got.index + got[0].length);
  const what = [...s].map((c, i) => (gone[i] ? '\n' : raw[i])).join('').split(/[\n，,。；;、\s]+/u)
    .map((p) => p.replace(/^(?:(?:我)?(?:要|得)(?!求)|的时候|的话|的|就|再)+/u, '').replace(/(?:的事情?|到了|了|哦|啊|哈|喔)+$/u, '').replace(/^(?:我|你|请)$/u, ''))
    .join('');
  return length ? `${length}后提醒我${what}` : `${day}${time}提醒我${what}`;
}

export default {
  name: 'reminding',
  async match(text, ctx) {
    const plain = await reminding(text);
    // what is known as it was said is left to the rules that know it, and so is a second wish about a list or a note
    if (!plain || /清单|清單|笔记|筆記|加到|然后|然後|顺便|順便|另外/u.test(text)) return null;
    for (const known of [basics, reminders]) if (await known.match(text, ctx)) return null;
    return await inPlainChinese(text, ctx) ? null : plain;
  },
  async run(plain, ctx) {
    const { featureFor } = await import('./index.mjs');
    ctx.text = plain;
    const hit = await featureFor(plain, ctx);
    return hit.feature.run(hit.asked, ctx);
  },
};
