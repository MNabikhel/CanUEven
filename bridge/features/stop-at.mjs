// "Cancel my 9:30 alarm", 取消九点半的闹钟. A reminder for a time of day has no other name, so what is set for that
// time is meant: on the glasses, or among the reminders kept on the computer. Exactly one is stopped, of two it is
// asked which, and with none it is said here. Nothing of this goes to a model.
import { isChinese } from '../lib.mjs';
import { stopped } from './basics.mjs';
import { T, clockOf, halfPast } from './hours.mjs';
import { simplifiedNow } from './chinese.mjs';
import reminders, { readReminders, switches, wallClock, dayMeant, whenText, zhWhen, DAY_EN } from './reminders.mjs';

// "九点半的闹钟取消", "把七点那个闹钟关了", "不要九点半的闹钟了": the same order, with the verb after what it is about
const ZH_AFTER = /^(?:请|帮我)?(?:把)?(.+?)(?:给我)?(?:取消|关掉|关了|删掉|删了|删除|停掉)(?:掉|了)?[吧啊]?$|^(?:请|帮我)?不要(.+?)了[吧啊]?$/u;
const DAYS = [['today|this (?<part>morning|afternoon|evening)', () => ({ plus: 0 })], ['tonight', () => ({ plus: 0, part: 'night' })], ...DAY_EN];

/** The time of day and the day in what is to be stopped: { h, m, half, day, named }, or null when that is not all it says. */
function timeSaid(rest) {
  let s = rest.toLowerCase().replace(/\b(today|tonight|tomorrow|[a-z]+day)'s\b/, '$1');
  if (!/\b(?:alarm|timer|reminder)s?\b/.test(s)) return null;
  s = s.replace(/\b(?:alarm clock|alarms?|timers?|reminders?|the|my|that|this(?! (?:morning|afternoon|evening))|an?|set)\b/g, ' ').replace(/\s+/g, ' ').trim();
  let day = null, part = '', led = false;
  for (let was; was !== s;) {
    was = s;
    const edge = s.replace(/^(?:for|at) | (?:for|at)$/, '');
    if (edge !== s) { led = true; s = edge; continue; }
    for (const [shape, make] of day ? [] : DAYS) {
      const got = s.match(new RegExp(`^(?:${shape})(?= |$)`, 'i')) ?? s.match(new RegExp(`(?<= )(?:${shape})$`, 'i'));
      if (!got) continue;
      day = make(got.groups ?? {}, got[0]); part = got.groups?.part || day.part || '';
      s = `${s.slice(0, got.index)}${s.slice(got.index + got[0].length)}`.trim();
      break;
    }
  }
  const run = s.match(/^(\d{1,2})(\d\d)$/);
  let time = null;
  if (run) {
    const h = Number(run[1]), m = Number(run[2]);
    if (h < 24 && m < 60) time = { h, m, half: h > 12 || h === 0 || run[1].startsWith('0') ? 'exact' : '' };
  } else {
    const got = s.match(new RegExp(`^(?:${T})$`, 'i'));
    // "stop timer 2" counts them and "cancel one alarm" says how many: a number alone is a time only when it reads as one
    if (got && !(/^\d{1,2}$/.test(s) && !led && !/\b\d{1,2} alarm(?: clock)?\b/i.test(rest)) && !(/^[a-z]+$/.test(s) && !led && !got.groups.named)) time = clockOf(got.groups);
  }
  return time && { ...time, day, part };
}
function zhTimeSaid(rest) {
  if (!/闹钟|提醒|计时|定时/u.test(rest)) return null;
  let s = rest.replace(/闹钟|计时器|计时|定时器|定时|提醒我?|设定在|设在|定在|设的|定的|那个|这个|我的/gu, '').replace(/的|个/gu, '').trim();
  const today = /^今[天晚早]/u.test(s);
  if (today) s = s.replace(/^今天/u, '').replace(/^今晚/u, '晚上').replace(/^今早/u, '早上');
  const run = s.match(/^(\d{1,2})(\d\d)$/);
  if (run) {
    const h = Number(run[1]), m = Number(run[2]);
    return h < 24 && m < 60 ? { h, m, half: h > 12 || h === 0 || run[1].startsWith('0') ? 'exact' : '', day: today ? { plus: 0 } : null, part: '' } : null;
  }
  const got = zhWhen(s);
  return got.time && got.used === s.length ? { ...got.time, day: got.day ?? (today ? { plus: 0 } : null), part: got.part } : null;
}

const flat = (s) => simplifiedNow(String(s ?? '').toLowerCase()).replace(/[^\p{L}\p{N}]+/gu, '');
const pad = (m) => String(m).padStart(2, '0');
/** "9:30", "9:30 PM", "下午9:30". */
function written({ h, m, half }, zh) {
  if (half !== 'am' && half !== 'pm') return `${h}:${pad(m)}`;
  const n = `${h % 12 || 12}:${pad(m)}`;
  return zh ? `${half === 'am' ? '上午' : h % 12 ? '下午' : '中午'}${n}` : `${n} ${half.toUpperCase()}`;
}
const ofClock = (c, zh) => written({ h: Math.floor(c / 60), m: c % 60, half: c < 720 ? 'am' : 'pm' }, zh);
const sameDay = (a, b) => a.y === b.y && a.mo === b.mo && a.d === b.d;
const WEEKDAY = (d) => new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'UTC' }).format(Date.UTC(d.y, d.mo - 1, d.d));
/** A day as it can be said again: "tomorrow", "on Friday", "on 3 January". */
function dayText(day, now, zone, zh) {
  const away = Math.round((Date.UTC(day.y, day.mo - 1, day.d) - Date.UTC(...((t) => [t.y, t.mo - 1, t.d])(dayMeant({ plus: 0 }, now, zone)))) / 864e5);
  if (away === 0 || away === 1) return zh ? ['今天', '明天'][away] : ['today', 'tomorrow'][away];
  if (zh) return `${day.mo}月${day.d}日`;
  return `on ${away > 0 && away < 7 ? WEEKDAY(day) : `${day.d} ${new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' }).format(Date.UTC(day.y, day.mo - 1, day.d))}`}`;
}

export default {
  name: 'stops',
  quiet: true,
  match(text, ctx) {
    if (!ctx.tools || ctx.about?.kind === 'app') return null;
    const zh = isChinese(String(text ?? ''));
    const said = zh ? simplifiedNow(text) : halfPast(String(text ?? '').trim()).replace(/[’‘]/g, "'").replace(/\b([ap])\.\s?m\b\.?/gi, '$1m');
    const after = zh && ZH_AFTER.exec(said.trim().replace(/[.!。！\s]+$/u, ''));
    const rest = stopped(said) ?? (after ? after[1] ?? after[2] : null);
    const time = rest && (zh ? zhTimeSaid(rest) : timeSaid(rest));
    if (!time || time.day?.repeat || time.day?.vague) return null;
    // the typed pages send their reminders for a time of day by themselves (alarms): the display may show something else
    const timers = ctx.about?.timers ?? (ctx.timers?.length ? ctx.timers : ctx.alarms ?? []);
    // a page from before this cannot say at what time its reminders are up
    if (timers.some((t) => t.at && !Number.isInteger(t.clock))) return null;
    let kept = [];
    try { kept = readReminders(ctx.folder); } catch (problem) { return { ...time, problem, timers }; }
    // "Room 930" is a name, not a time
    const name = flat(rest.replace(/\b(?:the|my|that|this|for|at|alarms?|timers?|reminders?)\b|闹钟|计时器?|提醒|定时器?|的/giu, ' '));
    if (name.length > 2 && [...timers, ...kept].some((i) => flat(i.label).includes(name))) return null;
    return { ...time, timers, kept };
  },
  async run({ h, m, half, day, part, problem, timers, kept = [] }, ctx) {
    const now = Date.now(), zh = Boolean(ctx.zh), zone = ctx.zone, read = wallClock(zone);
    if (!half && part) half = part === 'morning' ? 'am' : part === 'night' && h % 12 < 5 ? 'am' : 'pm';
    const say = async (en, cn) => (zh ? ctx.script(cn) : en);
    const wanted = (c) => c % 60 === m && (half === 'am' || half === 'pm' ? c === ((h % 12) + (half === 'pm' ? 12 : 0)) * 60 + m : half === 'exact' ? c === h * 60 + m : Math.floor(c / 60) % 12 === h % 12);
    const c0 = read(now), today = dayMeant({ plus: 0 }, now, zone), meant = day && dayMeant(day, now, zone);
    if (day && !meant) return { reply: await say('There is no such date. Nothing was changed.', '没有这个日期。什么都没有改。') };
    // one on the glasses is up within a day: today if that time is still to come
    const here = timers.filter((t) => t.at && wanted(t.clock)).map((t) => ({ clock: t.clock, label: t.label, day: t.clock > c0.hour * 60 + c0.minute ? today : dayMeant({ plus: 1 }, now, zone) }));
    const there = kept.filter((i) => i.at > now).map((item) => { const c = read(item.at); return { item, clock: c.hour * 60 + c.minute, label: item.label, day: { y: c.year, mo: c.month, d: c.day } }; }).filter((i) => wanted(i.clock));
    let found = [...here, ...there].filter((i) => !meant || sameDay(i.day, meant));
    // another day's is meant only when its day is said, or when there is no other at that time
    if (!meant) { const near = found.filter((i) => !i.item || sameDay(i.day, today)); if (near.length) found = near; }
    const at = written({ h, m, half }, zh), stored = found.filter((i) => i.item).map((i) => i.item);
    if (!found.length) {
      if (problem) throw problem;
      const when = meant ? dayText(meant, now, zone, zh) : '';
      return { reply: await say(`Nothing is set for ${at}${when ? ` ${when}` : ''}.`, `${when}没有设在${/^\d/.test(at) ? ' ' : ''}${at}${/\d$/.test(at) ? ' ' : ''}的提醒。`) };
    }
    if (found.length === 1 && stored.length) return reminders.run({ do: 'cancel', found: stored }, ctx);
    const tool = { kind: 'timer', do: 'stop', clock: [...new Set(found.map((i) => i.clock))] };
    if (found.length === 1) return { reply: zh ? await ctx.script('（在眼镜上打开）') : '(Opens on the glasses.)', tool };
    if (!stored.length) {
      // the glasses list them with their times, to tap the one
      const each = found.map((i) => `${ofClock(i.clock, zh)}${i.label ? ` ${i.label}` : ''}`);
      return { reply: await say(`More than one is set for ${at}. Choose the one to stop: ${each.join('; ')}.`, `${at} 有不止一个提醒。请选择要停止的：${each.join('；')}。`), tool };
    }
    const held = switches(ctx.folder);
    if (!held.on || (held.encryptedOnly && !ctx.encrypted)) return reminders.run({ do: 'cancel', found: stored }, ctx);       // which says why their words are not shown
    const lines = found.map((i) => (i.item ? `${whenText(i.item.at, ctx, now)}\n${i.label || (zh ? '提醒' : 'Reminder')}` : `${ofClock(i.clock, zh)}\n${i.label || (zh ? '提醒' : 'Reminder')}`));
    const named = found.find((i) => i.label)?.label, later = found.find((i) => !sameDay(i.day, today))?.day;
    const how = new Set(found.map((i) => i.clock)).size > 1 ? ['Say it again with am or pm.', '请带上“上午”或“下午”再说一遍。']
      : found.some((i) => !sameDay(i.day, found[0].day)) ? [`Say it again with the day, for example: cancel my ${at} alarm ${dayText(later, now, zone, false)}.`, `请带上日期再说一遍，例如：取消${dayText(later, now, zone, true)}${at}的闹钟。`]
        : named ? [`Say the words of the one you mean, for example: cancel the ${named} reminder.`, `请说出提醒的内容，例如：取消${named}的提醒。`]
          : ['To choose one, say: show my timers.', '要选一个，请说“显示计时器”。'];
    return { reply: await say(`More than one is set for ${at}. Nothing was changed.\n${lines.join('\n')}\n${how[0]}`, `${at} 有不止一个提醒。什么都没有改。\n${lines.join('\n')}\n${how[1]}`) };
  },
};
