// What is taken back about a reminder or a timer that the question just before this one set: "no, make that
// twelve", "move it to four", "not Tuesday, Wednesday", "no, to call Sam". A reminder for a time of day is said
// again whole, in plain words, and the new one takes the old one's place (redo, server.mjs): so it stays a time of
// day. Another length for a countdown is for talk/timer.mjs; here only its name is changed.
import { timerRequest } from '../features/timers.mjs';
import { T, HOUR, ZH_HOUR, clockOf } from '../features/hours.mjs';
import { lengthOfTime } from '../features/said.mjs';
import { corrected } from './corrected.mjs';

const NO = "(?:no|nope|nah|not that|wait|sorry|actually|oh|oops|i mean|i meant)";
const LEAD = `(?:${NO}[,.]? )*`;
const MOVE = "(?:(?:make|change|move|set|switch|put) (?:it|that|this|the reminder)(?: to| for| at)? |(?:it|that)(?:'s| is| should be) )";
const DAY = '(?:today|tomorrow|(?:on |next )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))';
const plain = (s) => s.replace(/\?<\w+>/g, '?:');
// a time of day, and the word that says it is meant instead: one of the two. "Not that one" is a no, and not one o'clock
export const TIME = new RegExp(`^(?!.*\\bnot that one$)(${LEAD})(${MOVE})?(?:not (?:at )?(?:${plain(T)}),? (?:but )?)?(?:at )?(${plain(T)})( instead| rather| please| actually| then)*$`, 'i');
export const OTHER_DAY = new RegExp(`^(?:${LEAD}${MOVE}?(?:on )?|${LEAD}not ${DAY},? (?:but )?)(${DAY})(?: instead)?$`, 'i');
const NAME = new RegExp(`^(?:${NO}[,.]? )+(?:(?:make|change) (?:it|that) |it(?:'s| is) |that(?:'s| is) )?(?:(to|for) |(call it|name it) )?(.{2,40})$`, 'i');
const NOT_A_NAME = new RegExp(`^(?:how|what|why|when|where|who|which|is|are|do|does|can|the other|another|stop|cancel|me|it|that|now|later|good|sure|real|be|you|your|my mind)\\b|\\b(?:how|what|why|honest|fair|clear|exact|precise)\\b|\\b(?:${HOUR}|noon|midnight|tomorrow|today|tonight|\\d+)\\b`, 'i');

const ZH_LEAD = '(?:(?:不对|不是|不|错了|等等|哦|啊|算了)[，,。 ]*)*';
export const ZH_TIME = new RegExp(`^(${ZH_LEAD})((?:改成|改到|改为|换成|挪到|调到|移到|应该是|我是说|还是|是)[，, ]*)?(?:不是${plain(ZH_HOUR)}[，, ]*(?:是|而是|改成|改到|改为|换成|应该是)?[，, ]*)?(${plain(ZH_HOUR)})(?:吧|才对|啊)?$`, 'u');
export const ZH_DAY = /^(?:(?:不对|不是|不|错了)[，,。 ]*)*(?:(?:下?(?:周|星期|礼拜)[一二三四五六日天]|今天|明天)[，, ]*)?(?:是|改成|改到|换成)((?:下?(?:周|星期|礼拜)[一二三四五六日天])|明天|后天)吧?$/u;
const ZH_NAME = /^(?:不对|不是(?![^，,。 ])|不(?!是)|错了)[，,。 ]*(?:应该)?是(?!不是)(.{2,20}?)(?:才对)?$/u;
const ZH_NOT_A_NAME = /[点吗呢？?]|分钟|小时|秒|周|星期|明天|今天|什么|怎么/u;

export function means(said, now) {
  const fixed = corrected(said);
  if (fixed?.text) return { say: fixed.text, sure: true };
  if (fixed) return { reply: said.zh ? '一个也没设：没听清改的是哪一个时间。请把整句话再说一遍。' : 'Nothing set. I could not tell which time you meant. Say the whole reminder again.', sure: true };
  const before = now.last?.timers;
  if (before?.length > 1 && now.has.includes('timer')) return which(said, now, before);
  if (before?.length !== 1 || !now.has.includes('timer')) return null;
  const [{ label }] = before, old = timerRequest(now.last.text), zh = said.zh;
  const reminder = old?.do === 'clock' ? old : now.about?.timers?.some((t) => t.at && t.label === label) ? { half: '' } : null;
  // 不是三點，改成四點: the times are read in either script
  const s = said.s.replace(/[.!。！\s]+$/u, '').replace(/[點對應該換調還兩]/gu, (c) => '点对应该换调还两'['點對應該換調還兩'.indexOf(c)]), text = said.text.replace(/[.!。！\s]+$/u, '');
  const again = (say) => ({ say, redo: true, sure: true });
  if (reminder) {
    const day = s.match(zh ? ZH_DAY : OTHER_DAY);
    if (day) return again(zh ? `${day[1]}提醒我${label}` : `remind me on ${day[1].replace(/^(?:on|next) /, '')}${label ? ` to ${label}` : ''}`);
    const at = s.match(zh ? ZH_TIME : TIME);
    // "actually 10 pm": the word that puts it right is taken off the sentence before it comes here
    // "it is ten o'clock" alone says what the time is now
    const tells = !zh && at && !at[1] && /^it(?:'s| is) /i.test(s) && /o'? ?clock/i.test(at[3]) && !/^(?:no|sorry|actually|wait)\b/i.test(said.raw.trim());
    if (at && !tells && (at[1] || at[2] || (zh && /^不是/u.test(s)) || (!zh && (at[4] || /^not /.test(s) || /^(?:no|sorry|actually)\b/i.test(said.raw.trim()))))) {
      // "at 3 pm", "make it four": four in the afternoon too
      if (zh) return again(`${/^\d|^[一二两三四五六七八九十零]/u.test(at[3]) ? { am: '早上', pm: '下午' }[reminder.half] ?? '' : ''}${at[3]}提醒我${label}`);
      const says = /[ap]\.? ?m\b|morning|afternoon|evening|night|noon|midnight|midday/.test(at[3]);
      const half = says ? '' : ['am', 'pm'].includes(reminder.half) ? reminder.half : meantHalf(at[3], now.about?.timers?.find((t) => t.at && t.label === label));
      // "o'clock" and "pm" do not stand together
      return again(`remind me at ${half ? `${at[3].replace(/ ?o'? ?clock\b/i, '')} ${half}` : at[3]}${label ? ` to ${label}` : ''}`);
    }
  }
  const got = text.match(zh ? ZH_NAME : NAME);
  if (!got || lengthOfTime(text) || /[?？]$/u.test(said.raw.trim())) return null;
  let name = zh ? got[1].replace(/的$/u, '') : got[3].replace(/^(?:the|my) /i, '').replace(/ (?:instead|please)$/i, '');
  // "no, call Sam" for "call Bob": the same thing to do, said again
  if (!zh && !got[1] && !got[2] && !(label && name.split(' ')[0].toLowerCase() === label.split(' ')[0].toLowerCase())) return null;
  if ((zh ? ZH_NOT_A_NAME : NOT_A_NAME).test(name) || name.split(' ').length > 6) return null;
  if (reminder && old?.do === 'clock') return again(zh ? `${zhTime(now.last.text)}提醒我${name}` : `remind me at ${reminder.h}:${String(reminder.m).padStart(2, '0')}${['am', 'pm'].includes(reminder.half) ? ` ${reminder.half}` : ''} to ${name}`);
  return { tool: { kind: 'timer', do: 'name', label: name, it: true }, reply: zh ? `已改成${name}。` : `Changed to ${name}.`, sure: true };
}
/** "Make that ten o'clock" of a reminder set without am or pm, which runs at nine in the evening: ten in the evening,
 *  as long as that is within three hours of the time it has. Else '', and the usual rules (and questions) hold. */
function meantHalf(said, running) {
  const got = said.match(new RegExp(`^${T}$`, 'i')), time = got && clockOf(got.groups);
  if (!time || time.half || !Number.isInteger(running?.clock)) return '';
  const am = (time.h % 12) * 60 + time.m, near = (c) => Math.min(Math.abs(c - running.clock), 1440 - Math.abs(c - running.clock)) <= 180;
  return near(am) ? 'am' : near(am + 720) ? 'pm' : '';
}
/** "Move it to five" after several reminders were set in one sentence: which one is not guessed. */
function which(said, now, before) {
  const s = said.s.replace(/[.!。！\s]+$/u, ''), at = s.match(said.zh ? ZH_TIME : TIME);
  if (!at || !(at[1] || at[2]) || timerRequest(now.last.text)?.do !== 'several') return null;
  const names = before.map((t) => t.label).filter(Boolean), [one] = names;
  if (said.zh) return { reply: `哪一个？什么都没改。${names.join('、')}。${one ? `要改，请先说“停止${one}计时器”，再重新设。` : ''}`, sure: true };
  return { reply: `Which one? Nothing was changed. You set: ${names.join(', ')}.${one ? ` To move one, say "stop the ${one} timer", then set it again.` : ''}`, sure: true };
}
/** The time of day as it was said in the reminder before. */
const zhTime = (was) => was.match(new RegExp(plain(ZH_HOUR), 'u'))?.[0] ?? '';
