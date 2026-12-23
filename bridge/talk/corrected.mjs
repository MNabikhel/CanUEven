// "Remind me at three to call home, no, at four": the time or the day taken back inside one sentence.
// { text } is the sentence with the one that is meant, { unsure: true } when it cannot be told which
// that is (then nothing is set), and null when nothing is taken back.
import { T, HOUR as HOURS, ZH_HOUR } from '../features/hours.mjs';
import { NUMBER } from '../features/said.mjs';

const plain = (s) => s.replace(/\?<\w+>/g, '?:');
const UNIT = '(?:[ -](?:hours?|hrs?|minutes?|mins?|seconds?|secs?))';
const WHEN = `(?:(?:${plain(T)})|(?:${NUMBER}))${UNIT}?(?![\\w'])`;
const DAY = '(?:tomorrow|today|(?:on |next )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))';
const MARK = '(?:(?:no(?: wait)?|nope|wait|sorry|actually|oh|i mean|i meant|or rather|or(?= actually)|never ?mind|not that|make (?:it|that)|change (?:it|that) to)(?![\\w\'])[,.]?\\s*)+';
const REMIND = /^(?:(?:don't forget to|remember to|please) )?(?:remind me|(?:set|make|add|create)(?: me)? (?:a |another )?reminder)\b|[,.]? remind me\b/i;
const rx = (s) => new RegExp(s, 'i');
const unit = (s) => s.match(rx(`${UNIT}$`))?.[0] ?? '';
const half = (s) => s.match(/ ?(?:[ap]\.? ?m\.?|in the (?:morning|afternoon|evening)|at night)$/i)?.[0] ?? '';
/** The new time in the place of the old one, which keeps its unit or its "pm" when none was said again. */
const meant = (was, is) => (unit(was) || unit(is) ? (unit(is) ? is : `${is}${unit(was)}`) : half(is) ? is : `${is}${half(was)}`);

// "at half three... no that's gone, at half four": the time is called wrong or over, and not just put right
const OVER = `(?:(?:that|it)(?:'s| is| has)?(?: time(?:'s| is| has)?)? (?:already )?(?:gone(?: by)?|passed|past|been and gone|wrong|too (?:late|early|soon))(?: now| already)?|(?:scrap|scratch|forget|ignore|cancel) that)`;
const SAYS = "(?:(?:no(?: wait)?|nope|oh|oops|wait|sorry|actually)(?![\\w'])[\\s,.…;!-]*)";
const BACK = `(?:${SAYS}+|[,.…;!-]\\s*${SAYS}*)${OVER}(?=$|\\s*[,.…;!-]|\\s+(?:at|by|make|remind)\\b)`;
const GAP = '[\\s,.…;!-]*';

function english(text) {
  let s = text.replace(/[.!\s]+$/, '');
  if (!REMIND.test(s)) return null;
  s = s.replace(/\bhalf (?=(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|1[0-2]|[1-9])(?![\w':])(?! (?:hours?|minutes?|of)\b))/gi, 'half past ')
    ;
  const unput = s;
  // "at six to call Jo, no, in the morning": the half of the day goes to the time
  s = s.replace(/\b(at (?:half past )?(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d{1,2}(?::\d\d)?))\b(.*?),\s*(?:no|i mean|sorry),? (?:make (?:it|that) )?(in the (?:morning|afternoon|evening))$/i, '$1 $3$2');
  s = s.replace(/\bat (one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d{1,2})\b(.*?)[,.]? (?:no,? )?(?:make (?:it|that) )?half past$/i, 'at half past $1$2');
  // "half an hour from now remind me to …" is "remind me in half an hour to …"
  const ahead = s.match(/^((?:half an|an?|\d+|[a-z]+(?: a half an)?) (?:hours?|minutes?|mins?)) from now,? remind me (.+)$/i);
  if (ahead) return { text: `remind me in ${ahead[1]} ${ahead[2]}` };
  // the other time stands right after: that one is meant. Anything else that was called off is not guessed
  const time = `(?:half (?:${HOURS}|\\d{1,2})(?![\\w'])|${WHEN})`;                          // "half three", as timers.mjs hears it
  const put = s.replace(rx(`\\b(at|by) (${time})${GAP}${BACK}${GAP}(?:(?:make (?:it|that)|at|by) )?(${time})`), (all, at, was, is) => `${at} ${meant(was, is).replace(/^half (?!past )/i, 'half past ')}`);
  if (rx(BACK).test(put)) return { unsure: true };
  // "at nine, no, ten to call Sam"
  let out = put.replace(rx(`\\b(at|by|in) (${WHEN}),?\\s+${MARK}(?:(?:at|by|in) )?(${WHEN})`), (all, at, was, is) => `${at} ${meant(was, is)}`);
  const tail = out.match(rx(`^(.*?)(?:[,.]\\s*|(?<!\\bor)\\s+(?=(?:no|i mean|sorry)\\b))${MARK}(?:(at|by|in|on) )?(${DAY}|${WHEN})(?: o'? ?clock)?(?: instead| please)?$`));
  if (!tail) return out === unput ? null : { text: out };
  const [, before, word, is] = tail, day = rx(`^${DAY}$`).test(is);
  // "to buy eggs, actually twelve" may be about the eggs: a bare number after "actually" or "sorry" is not taken for a time
  if (!day && !word && !unit(is) && !half(is) && !/(?<![\w'])(?:no|nope|not that|i mean|i meant|never ?mind|make (?:it|that)|change (?:it|that) to)(?![\w'])[^,]*(?:,\s*)?[\w:' ]*$/i.test(out.slice(before.length))) return { unsure: true };
  const all = [...before.matchAll(new RegExp(day ? `(?<![\\w'])(${DAY})(?![\\w'])` : `(?<![\\w'])(at|by|in) (${WHEN})`, 'gi'))];
  if (all.length !== 1) return { unsure: true };
  const [whole] = all[0], at = all[0].index;
  if (!day && word && (word.toLowerCase() === 'in') !== (all[0][1].toLowerCase() === 'in')) return { unsure: true };
  const now = day ? (/^on /i.test(all[0][1]) && !/^(?:on|next) /i.test(is) ? `on ${is}` : is) : `${all[0][1]} ${meant(all[0][2], is)}`;
  return { text: `${before.slice(0, at)}${now}${before.slice(at + whole.length)}` };
}

const HOUR = plain(ZH_HOUR), LENGTH = '(?:[\\d一二两三四五六七八九十]{1,3}|半)个?(?:小时|钟头|分钟|秒钟?)';
// "不是四点" is "not four": only with a pause after it is "不是" a "no"
const ZH_MARK = '(?:(?:哦不对|说错了|算了|还是|不对|错了|等等|应该是|我是说|改成)[，,。 ]*|(?:不是|不)[，,。 ]+)+';
function chinese(text) {
  const s = text.replace(/[。.！!\s]+$/u, '');
  if (!/提醒/u.test(s) || !new RegExp(`[，,。 ](?:哦不对|不对|不是|说错了|错了|不|算了|还是|应该是|我是说|改成)`, 'u').test(s)) return null;
  if (new RegExp(`[，,。 ]不是?(?=(?:${HOUR}))`, 'u').test(s)) return { unsure: true };
  const part = (t) => t.match(/^(?:早上|早晨|上午|中午|下午|傍晚|晚上|夜里|凌晨)/u)?.[0] ?? '';
  const put = (was, is) => (part(is) ? is : `${part(was)}${is}`);
  for (const one of [HOUR, LENGTH]) {
    const near = s.match(new RegExp(`(${one})[，,。 ]+${ZH_MARK}(${one})`, 'u'));
    if (near) return { text: s.slice(0, near.index) + put(near[1], near[2]) + s.slice(near.index + near[0].length) };
    const tail = s.match(new RegExp(`^(.*?)[，,。 ]+${ZH_MARK}(?:是)?(${one})(?:后|之后|吧)?$`, 'u'));
    if (!tail) continue;
    const all = [...tail[1].matchAll(new RegExp(one, 'gu'))];
    if (all.length !== 1) return { unsure: true };
    return { text: tail[1].slice(0, all[0].index) + put(all[0][0], tail[2]) + tail[1].slice(all[0].index + all[0][0].length) };
  }
  return new RegExp(`[，,。 ]${ZH_MARK}(?:是)?(?:下?(?:周|星期|礼拜)[一二三四五六日天]|明天|后天)吧?$`, 'u').test(s) ? { unsure: true } : null;
}

export const corrected = (said) => (said.zh ? chinese(said.text) : english(said.text));
