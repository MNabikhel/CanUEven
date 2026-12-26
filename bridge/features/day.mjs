// The day on the first screen of the glasses (glasses/day.js): what the computer knows of it. The page asks when it
// opens, every five minutes, after a reminder changed and, while one is shown, after an answer. No model has any part in it, nothing is written to
// disk, and no title goes into the log.
//
// The reminders are under the switches of My things, as when one rings: with the notes off there are none, and
// one that may be shown only over an encrypted connection stays away from a page that came without. Timers are not here:
// they live on the page itself.
import { markOf, readReminders, switches } from './reminders.mjs';

const DAY_MS = 26 * 3600000;               // the day and a little of the next: the page's clock is not always this one's

/** The saved reminders from now on, as pieces of the day. Throws when their file cannot be read. */
function reminders(ctx, now) {
  const kept = switches(ctx.folder);
  if (!kept.on || (kept.encryptedOnly && !ctx.encrypted)) return [];
  return readReminders(ctx.folder).filter((i) => i.at > now && i.at < now + DAY_MS).map((i) => ({ kind: 'reminder', title: String(i.label ?? ''), start: i.at, from: 'reminders' }));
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
