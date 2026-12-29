// The day on the first screen of the glasses (glasses/day.js): what the computer knows of it. The page asks when it
// opens, every five minutes, after a reminder changed and, while one is shown, after an answer. No model has any part in it, nothing is written to
// disk, and no title goes into the log.
//
// The reminders are under the switches of My things, as when one rings: with the notes off there are none, and
// one that may be shown only over an encrypted connection stays away from a page that came without. Timers are not here:
// they live on the page itself.
//
// Also what of them belongs to "what do I have tomorrow?" and "what is next?" (connect.mjs). Those words go to the glasses
// and nowhere else: no model is given them.
import { markOf, notShown, readReminders, runsNow, switches, wallClock } from './reminders.mjs';
import { daysOf, dayName, hoursOf, spelled, words, zoneLine } from './connect.mjs';
import { dayText } from '../connectors/events.mjs';
import { timeIn } from './hours.mjs';
import { isOff } from './off.mjs';

const DAY_MS = 26 * 3600000;               // the day and a little of the next: the page's clock is not always this one's

/** The saved reminders from now on, as pieces of the day. Throws when their file cannot be read. */
function reminders(ctx, now) {
  const kept = switches(ctx.folder);
  if (!kept.on || (kept.encryptedOnly && !ctx.encrypted)) return [];
  return readReminders(ctx.folder).filter((i) => i.at > now && i.at < now + DAY_MS).map((i) => ({ kind: 'reminder', title: String(i.label ?? ''), start: i.at, from: 'reminders', id: i.id, lang: i.lang }));
}

/** The person's own reminders, saved ones and those that run on the glasses, and with timers: true the timers too, that a question { do: 'day' |
 *  'next', when } is about: { all: [{ name, at, day, time, paused }], in order of time, what: the days in words, soon: today is one of them, why: saved ones are not shown }.
 *  Days and times are those of the phone's clock. */
function mine(ctx, asked, timers, now = Date.now()) {
  if (isOff(ctx, 'own:timers')) return { all: [], what: '', why: '', soon: false };
  const say = words(ctx), read = wallClock(ctx.zone), there = (t) => { const c = read(t); return new Date(c.year, c.month - 1, c.day, c.hour, c.minute); };
  const kept = switches(ctx.folder); let saved = [], why = '';
  try { saved = readReminders(ctx.folder).filter((i) => i.at > now); } catch { why = 'unreadable'; }
  if (saved.length && (!kept.on || (kept.encryptedOnly && !ctx.encrypted))) { saved = []; why = kept.on ? 'hidden' : 'offList'; }
  const today = dayText(there(now)), { from, days } = asked.do === 'next' ? { from: '', days: 0 } : daysOf(asked.when, there(now).getTime()), first = from || today;
  const last = new Date(`${first}T12:00`); last.setDate(last.getDate() + days - 1);
  const hours = days === 1 ? hoursOf(asked.when) : null, seen = new Set();
  const fits = (i) => !days || (i.paused ? first === today : i.day >= first && i.day <= dayText(last) && (!hours || (i.hour >= hours[0] && i.hour < hours[1])));
  const all = [...runsNow(ctx, now).filter((t) => timers || !t.timer), ...saved].map((i) => ({ at: i.at, paused: Boolean(i.paused), day: dayText(there(i.at)), hour: there(i.at).getHours(), time: timeIn(i.at, ctx), name: i.timer ? say.timer(i.label) : String(i.label || say.reminder) }))
    .filter(fits).sort((a, b) => a.paused - b.paused || a.at - b.at).filter((i) => { const k = `${i.name}|${i.day}|${i.time}`; return !seen.has(k) && seen.add(k); });       // the same one on the glasses and in the file
  return { all, why, today, soon: first === today, what: days ? spelled(first, days, hours, ctx.zh, there(now).getTime()) : '' };
}
/** Is anything there for it? */
export const hasOwn = (ctx, asked) => mine(ctx, asked, true).all.length > 0;
const MOST = 8, cut = (t) => { const all = [...t]; return all.length > 70 ? `${all.slice(0, 67).join('').trimEnd()}...` : t; };
/** The lines, under their day when there are several days, or when it is not said above. */
function lines(all, ctx, days, now, most = MOST) {
  const say = words(ctx), there = wallClock(ctx.zone)(now), here = new Date(there.year, there.month - 1, there.day, 12).getTime(), out = []; let day = '';
  for (const i of all.slice(0, most)) {
    if (days && !i.paused && i.day !== day) { if (day) out.push(''); day = i.day; out.push(dayName(day, ctx.zh, here)); }
    out.push(`${i.paused ? say.paused : i.time}  ${cut(i.name)}`);
  }
  return [...out, ...(all.length > most ? [say.more(all.length - most)] : [])];
}
/** Beside the calendar's answer: the reminders of the day asked about, or for "what is next?" the first of those that come before the next
 *  appointment (until); or ''. One typed on the computer does not know what runs on the glasses. */
export function besideCalendar(ctx, asked, now = Date.now(), until = Infinity) {
  const say = words(ctx), next = asked.do === 'next', got = mine(ctx, asked, false, now), all = next ? got.all.filter((i) => !i.paused && i.at <= until) : got.all, why = next ? '' : got.why, zone = zoneLine(ctx);
  const days = zone || (next ? all[0]?.day !== got.today : daysOf(asked.when, now)?.days !== 1);        // in another time zone "tomorrow" can be another day
  return [...(all.length ? [!knows(ctx) ? say.mineHere : zone ? say.minePhone : say.mine, ...lines(all, ctx, days, now, next ? 1 : MOST)] : []), ...(why ? [notShown(why, ctx)] : [])].join('\n');
}
const knows = (ctx) => Boolean(ctx.tools && !ctx.desk);
/** The whole answer when no calendar is connected. */
export function ownAnswer(ctx, asked, now = Date.now()) {
  const say = words(ctx), { all, why, what, soon } = mine(ctx, asked, true, now), out = [];
  if (asked.do === 'next' && all.length) {
    const [e, next] = all, more = next?.paused ? null : next, mins = Math.max(1, Math.round((e.at - now) / 60000)), when = (i) => { const [d] = lines([i], ctx, true, now); return i.paused ? say.paused : `${d}${say.comma}${i.time}`; };
    out.push(cut(e.name), !e.paused && mins <= 90 ? `${say.inMin(mins)}${say.comma}${e.time}` : when(e), ...(more ? ['', say.then, `${more.day === e.day ? more.time : when(more)} ${cut(more.name)}`] : []));
  } else if (all.length) out.push(...lines(all, ctx, true, now));
  else if (!why) out.push(knows(ctx) ? say.noOwn(what) : say.noKept(what));
  if (why) out.push(notShown(why, ctx));
  if (soon && !knows(ctx)) out.push(say.unseen);
  return [...out, all.length || why ? say.noCal : say.howOwn].join('\n');
}

const day = {
  name: 'day',
  phone: {
    /** { pieces: [{ kind, title, start, end, where, allDay, from }], calendars: [{ id, readAt }], now, missing, mark }, in milliseconds. from: which
     *  calendar a piece is of, or 'reminders'; calendars: those that are among them; missing: what could not be read, by the same names,
     *  never why, and never a title. The page keeps for a while what a missing one said before. mark: as in reminders-due, which the page
     *  asks far more often: when it is another one there, the page asks for the day again. */
    'GET day': (ctx) => {
      const now = Date.now(), missing = [], mark = markOf(ctx);                 // before they are read: a change in between is seen at the next look
      let pieces = [];
      try { pieces = reminders(ctx, now); } catch { missing.push('reminders'); }
      return { pieces, calendars: [], now, missing, mark };
    },
  },
};
export default day;
