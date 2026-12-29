// The timers, today's reminders and the list live in the page on the phone, and a page that is loaded again, or opened by a
// new scan, starts empty. So the page leaves a copy here, in this program's memory, and a freshly opened one takes it back
// (glasses/carried.js). Never in a file, the log or an error's message, and no model sees it. It goes with "forget
// everything", with each switch of Work IQ, when CanUEven closes, and a day after its phone was last heard.
//
// Two phones: each holds a random mark of its own in its own storage, and gets only what was left under that mark. A page
// that comes in the open (an old code on the same Wi-Fi) neither leaves nor gets anything. While Work IQ is on, only an
// encrypted connection gets this far (server.mjs).
const DAY_MS = 24 * 3600_000, MOST_PHONES = 12, LONGEST = 200_000;
const CLOSED_MS = 150_000;                 // an open page is heard every minute (glasses/carried.js): after this long it is closed
const copies = new Map();                  // mark -> { page, opened, n, text, at }. page: the one whose state this is. opened: how many pages of this phone there were by then. since: since when it is that one's. text: its own JSON, not looked into here
let timer = null;

function old() {
  for (const [mark, c] of copies) if (Date.now() - c.at >= DAY_MS || Date.now() < c.at - DAY_MS) copies.delete(mark);
  clearTimeout(timer);
  if (copies.size) { timer = setTimeout(old, 3600_000); timer.unref?.(); }
}
function put(mark, copy) {
  copies.delete(mark);                                                     // the one heard last stands last
  while (copies.size >= MOST_PHONES) copies.delete(copies.keys().next().value);
  copies.set(mark, copy); old();
}
/** On how many phones there is something: said before a switch to a cloud service, which offers to forget everything. */
export const carriedHeld = () => { old(); return [...copies.values()].filter((c) => c.text !== 'null').length; };
/** Work IQ goes on or off: what was left here before does not outlast that. */
export const dropCarried = () => { copies.clear(); };

const markOf = (body) => (/^[0-9a-f]{32}$/.test(String(body?.mark ?? '')) ? body.mark : '');
const mayHold = (ctx, body) => Boolean((ctx.encrypted || ctx.sealed) && markOf(body));
/** The page knows of the last "forget everything" and of the last switch of Work IQ. */
const upToDate = (ctx, body) => String(body.wiped ?? '') === ctx.wiped() && Number(body.work ?? 0) === ctx.workIqAt();

export default {
  name: 'carried',
  quiet: true,
  match: () => null,
  held() {
    return carriedHeld() ? { memory: true, en: 'In memory: a copy of the timers, reminders and lists on the glasses, for when the page on the phone is opened again.', zh: '内存里：眼镜上的计时、提醒和清单的副本，手机页面重新打开时使用。', questions: 0 } : null;
  },
  forget(why) { if (why === 'everything') copies.clear(); },
  phone: {
    'POST carried-take': async (ctx, { body }) => {
      if (!mayHold(ctx, body)) return { no: true };
      if (!upToDate(ctx, body)) return { later: true };
      old();
      const copy = copies.get(markOf(body));
      // The page opened last is the one that counts, also where there is nothing yet: what the one before it sent can still be on its way
      const opened = Number(body.opened) || 0;
      if (!copy) put(markOf(body), { page: ctx.page, opened, since: Date.now(), n: 0, text: 'null', at: Date.now() });
      else if (opened >= (copy.opened ?? 0)) Object.assign(copy, { at: Date.now(), page: ctx.page, opened, ...(copy.page === ctx.page ? {} : { since: Date.now() }) });      // else: the request of a page that is closed by now came late
      return { opened: copy?.opened ?? opened, ago: Date.now() - (copy?.since ?? Date.now()), n: copy?.n ?? 0, kept: copy ? JSON.parse(copy.text) : null };
    },
    /** { mark, n, kept, wiped, work, again }: how it stands on this phone now; kept null: nothing there, which is held too,
     *  so that an older page of this phone does not bring back what was stopped. again: nothing changed since the last time.
     *  { other }: another page of this phone counts. It gives way when it is closed and something changes on this one, and to a
     *  page that was opened later: after a new start of CanUEven the older one can be heard first. */
    'POST carried': async (ctx, { body }) => {
      if (!mayHold(ctx, body)) return { no: true };
      if (!upToDate(ctx, body)) return { later: true };
      old();
      const mark = markOf(body), there = copies.get(mark);
      if (there && there.page !== ctx.page && !(Number(body.opened) > (there.opened ?? 0)) && (body.again === true || Date.now() - there.at < CLOSED_MS)) return { other: true };
      const text = JSON.stringify(body.kept ?? null);
      if (text.length > LONGEST) { copies.delete(mark); return { no: true }; }
      const opened = Math.max(Number(body.opened) || 0, there?.opened ?? 0);
      put(mark, { page: ctx.page, opened, since: there?.page === ctx.page ? there.since : Date.now(), n: Number(body.n) || 0, text, at: Date.now() });
      return { ok: true, opened };
    },
  },
};
