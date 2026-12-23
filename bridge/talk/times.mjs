// Lengths of time in a sentence as it is really said: several of them, some without their unit ("one with
// ten minutes and one with thirty"), and some that are taken back at once ("five, no, ten minutes").
import { lengthOfTime, number, zhNumber, NUMBER } from '../features/said.mjs';

/** What the speech model writes, or people say, so that no length is found in it. Only [pattern, what it becomes]. */
const FIXES = [
  [/(?<!\d),(?=\d)|(?<=\d),(?=\d{1,2}(?!\d))/g, ', '], [/(?<=[a-z])(?=\d)/g, ' '],                                   // "Timer,45", "by4", "8,8 minutes"
  [/(?:,?\s*\b(?:i (?:dunno|don't know|guess|think)|you know|let me see|let's see|let's say|say|like|maybe|perhaps|about|around|roughly|approximately|exactly|uh|um)\b[\s,.]*)+(?=(?:\d|an?\b|half|(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|twenty|thirty|forty|fifty|sixty|ninety)\b))/g, ' '],
  [/(?<=\bhours? and (?:five|ten|(?:fif|for|thir|twen|fif)?(?:teen|ty)(?:[ -]five)?|\d\d?))(?![\w-]| (?:five|minutes?|mins?|seconds?)\b)/g, ' minutes'], [/(?<=\ba couple )(?=(?:more|minutes|hours)\b)/g, 'of '],
  [/(?<=\b(?:minute|hour)) (?=ones?\b(?! (?:hour|min|sec)))/g, ' long '],                                        // "a ten minute one" is not 10:01
  [/(?<=\b(?:another|extra) )(?=(?:minute|hour)\b)/g, 'one '],
  [/\bmore (?=(?:hour|minute|min|second|sec)s?\b)/g, ''],                                                            // "two more minutes": more() looks for the word
  [/(?:即使|即石|纪时|记时|计石|鸡食|及时|既时|季时)(?=\s*(?:\d|[一二两三四五六七八九十半]|停|关|不用|掉|器|了))/gu, '计时'],                // they sound the same
  [/(?<=(\d+|[一二两三四五六七八九十]+)(?:分钟?|小时|秒钟?))(?=\1(?:分|小时|秒))/gu, '，'],                                      // "30分钟30分钟" is not an hour
  [/俩(?!人)/gu, '两'], [/仨/gu, '三'], [/(?<=[一二两三四五六\d]个|半个?)钟(?![头表])/gu, '钟头'],
];
/** Every length of time in s: [{ seconds, from, to }]. The Chinese ones are found first, so both sides are looked at again. */
function lengths(s, at = 0) {
  const t = lengthOfTime(s);
  return t ? [...lengths(s.slice(0, t.from), at), { ...t, from: at + t.from, to: at + t.to }, ...lengths(s.slice(t.to), at + t.to)] : [];
}
const BARE = new RegExp(`(?<![\\w.:/~-])(?!(?:an?|one|a few|a couple of|hundred)\\b)(${NUMBER})(?![\\w%:/-]|[.,]\\d|\\s*(?:timers?|alarms?|countdowns?|separate|different|at the|at once|of (?:them|those)|things|times|o'?clock|[ap]\\.?m\\b))`, 'g');
const ZH_BARE = /(?<![\d~一二两三四五六七八九十第点:：.])(\d{1,3}|[二三四五六七八九]?十[一二三四五六七八九]?|[二三四五六七八九])(?![\d个位号点次遍样件种颗只%:：.一二两三四五六七八九十])/gu;

/** The sentence with "~" for each length: { m, text, times: [{ seconds }] }. m and text are the same places, text as it was said.
 *  bare: numbers without a unit count too; unit: the seconds they mean when no length beside them has one. */
export function measured(said, { bare = false, unit = 60 } = {}) {
  let s = said.s.replace(/~/g, '-'), { text } = said;
  const put = (from, to, by) => { s = s.slice(0, from) + by + s.slice(to); text = text.slice(0, from) + by + text.slice(to); };
  for (const [what, by] of FIXES) for (const got of [...s.matchAll(what)].reverse()) put(got.index, got.index + got[0].length, by);
  const all = lengths(s);
  if (bare) {
    const free = (i) => all.every((t) => i < t.from || i >= t.to), more = [];
    for (const got of s.matchAll(BARE)) if (free(got.index)) more.push({ n: number(got[1]), from: got.index, to: got.index + got[0].length });
    if (said.zh) for (const got of s.matchAll(ZH_BARE)) if (free(got.index) && !more.some((t) => t.from === got.index)) more.push({ n: zhNumber(got[1]), from: got.index, to: got.index + got[0].length });
    for (const it of more) {                                               // "an hour, no, two": the unit of the one after it, or before it
      const near = all.filter((t) => t.from > it.from)[0] ?? all.at(-1), per = !near ? unit : near.seconds % 3600 === 0 && it.n <= 12 ? 3600 : /秒|sec/.test(s.slice(near.from, near.to)) ? 1 : 60;
      it.seconds = Math.round(it.n * per);
    }
    all.push(...more.filter((t) => t.seconds > 0));
    all.sort((a, b) => a.from - b.from);
  }
  for (const t of [...all].reverse()) put(t.from, t.to, '~');
  const spots = [...s.matchAll(/~/g)].map((got) => got.index);
  for (let i = all.length - 1; i > 0; i--) {                               // "一个钟，对，一个小时", "eight, eight minutes": said twice, meant once
    if (all[i].seconds !== all[i - 1].seconds || !/^[，,.。\s]*(?:对|嗯|就|就是|yes|yeah|right)?[，,.。\s]*$/u.test(s.slice(spots[i - 1] + 1, spots[i]))) continue;
    put(spots[i - 1] + 1, spots[i] + 1, ''); all.splice(i, 1);
  }
  return { m: s, text, times: all.map(({ seconds, n }) => ({ seconds, bare: n !== undefined })) };
}

const NOT = /(?:\b(?:not|instead of|rather than|isn't|wasn't|didn't (?:say|mean))(?: for| the| a)*|听成了?|而不是|(?<!还|要|就|也)不(?=~)|不是(?=\s*~[^~]*~)|不要(?=\s*~[^~]*~))\s*~/u;
const TAKEN_BACK = /\b(?:no|nope|nah|not|know|sorry|pardon|wait|actually|i mean|i meant|meant|make (?:it|that)|correction|rather|scratch that|wrong|oops|should be|supposed to|better|hang on|excuse me|mistake)\b|不对|不是|错了?|我?是说|抱歉|对不起|不好意思|应该|还是|改成|算了|不不|哦不|啊不|噢不|不，/u;

/** Is one length put in the place of another in this sentence? Then that one is left: { m, text, times: [it] }, otherwise null.
 *  The last one holds, wherever it stands; one that is said not to be it ("fifteen, not ten") never does. was: lengths that were
 *  there before and so are not the new one. sure: there can be only one. */
export function putRight(all, was = [], sure = false) {
  let { m, text, times } = all, gone = false;
  const drop = (i, from, to) => { m = `${m.slice(0, from)} ${m.slice(to)}`; text = `${text.slice(0, from)} ${text.slice(to)}`; times = times.filter((t, n) => n !== i); gone = true; };
  const place = (i) => { let at = -1; for (let n = 0; n <= i; n++) at = m.indexOf('~', at + 1); return at; };
  for (let got = m.match(NOT); got && times.length > 1; got = m.match(NOT)) drop(m.slice(0, got.index + got[0].length).split('~').length - 2, got.index, got.index + got[0].length);
  for (let i = times.length - 1; i >= 0 && times.length > 1; i--) if (was.includes(times[i].seconds) && times.some((t) => !was.includes(t.seconds))) drop(i, place(i), place(i) + 1);
  if (times.length > 1) {
    const between = m.slice(place(0), place(times.length - 1));
    if (!sure && !TAKEN_BACK.test(between)) return null;
    while (times.length > 1) drop(0, place(0), place(1));                  // with the words between: "no, wrong, for"
  } else if (!gone) return null;
  return { m, text, times };
}
/** A length in plain words that every feature reads: "8 minutes", "90秒". */
export const inWords = (seconds, zh) => (seconds % 60 ? `${seconds}${zh ? '秒' : ' seconds'}` : `${seconds / 60}${zh ? '分钟' : ' minutes'}`);
