// The owner's own calendar, read from its private address: what Google calls "Secret address in
// iCal format", Outlook "Publish calendar" and iCloud "Public Calendar". No sign-in, no program to
// approve, and nothing can be changed through it. Whoever has the address can read the calendar, so
// it is kept like a key: never shown again in full, never in a message or the log.
import { read, guard, typedAddress } from './web.mjs';
import { readCalendar } from './ics.mjs';
import { EVENTS_TOOL, eventsAnswer, eventsWindow } from './events.mjs';
import { plain } from './store.mjs';

const FRESH_MS = 5 * 60000, KEEP_MS = 24 * 3600000, MOST = 25 * 1024 * 1024, WAIT_WITH_COPY_MS = 4000;
const MOST_QUIET = 500;

/** A pasted address, checked for the mistakes people make: the address of the web page instead of the calendar's. */
export function calendarAddress(text) {
  const u = typedAddress(text), host = u.hostname, path = u.pathname;
  if (/(?:^|\.)google\.com$/.test(host) && !/\/ical\/.+\.ics$/.test(path)) throw plain('That is the address of a Google page, not of the calendar. In Google Calendar\'s settings, choose your calendar on the left, go down to "Secret address in iCal format" and copy that.', 'address');
  if (/(?:^|\.)(?:outlook\.(?:live|office|office365)\.com|office\.com)$/.test(host) && /\.html$/i.test(path)) { u.pathname = path.replace(/\.html$/i, '.ics'); return u; }
  if (/(?:^|\.)(?:outlook\.(?:live|office|office365)\.com|office\.com)$/.test(host) && !/\.ics$/i.test(path)) throw plain('That is the address of an Outlook page, not of the calendar. In Outlook on the web, open Settings, Calendar, Shared calendars, and under "Publish a calendar" copy the ICS link.', 'address');
  if (host === 'www.icloud.com' || host === 'icloud.com') throw plain('That is the address of an iCloud page. In the Calendar app, share the calendar as a Public Calendar and copy the link, which begins with webcal://', 'address');
  return u;
}

export function calendarDriver({ connection, now = Date.now }) {
  const address = connection.secret?.address ?? '';
  let held = null, asking = null, slow = false, checking = false, drop;                      // held: { at, calendar, tag }; slow: the last reading took long
  /** Held for a day after it was last read, also when nobody asks again. */
  function keep(it) { held = { ...it, at: now() }; clearTimeout(drop); drop = setTimeout(() => { held = null; }, KEEP_MS); drop.unref?.(); return held; }
  const letGo = () => { clearTimeout(drop); held = null; };
  async function load(signal) {
    const home = new URL(address), had = held;
    const r = await read(home, { allowed: guard(home), hops: 4, signal, timeoutMs: 40000, most: MOST, headers: { Accept: 'text/calendar, */*;q=0.5', ...(had?.tag ? { 'If-None-Match': had.tag } : {}) } })
      // sent on to an address that may not be used, as a network's sign-in page does: the same as its page
      .catch((e) => { throw e.redirected && !checking ? Object.assign(e, { portal: true, message: `${home.host} sent a web page instead of your calendar. If this network has a sign-in page, sign in there, then ask again. If not, copy the calendar's address again and connect it anew.` }) : e; });
    if (r.status === 304 && had) return keep(had);
    // a company's web filter answers 403 too: then the address is good, and disconnecting it would be for nothing
    if (r.status === 403) throw Object.assign(plain(`${home.host} will not give the calendar (it answers 403). A company network may block it: ask the IT department. If not, copy the calendar's address again and connect it anew.`, 'refused', 502), { forbidden: true });
    if ([401, 404, 410].includes(r.status)) throw plain(`The calendar's address does not work any more (${home.host} answers ${r.status}). Copy the address again and connect it anew.`, 'sign-in', 502);
    if (r.status !== 200) throw plain(`${home.host} did not give the calendar (it answers ${r.status}). Try again later.`, 'unreachable', 502);
    // read once already, so the address was right: a web page now is something in between, often a network's sign-in
    if (!checking && /^\uFEFF?\s*</.test(r.text)) throw Object.assign(plain(`${home.host} sent a web page instead of your calendar. If this network has a sign-in page, sign in there, then ask again. If not, copy the calendar's address again and connect it anew.`, 'not-calendar', 502), { portal: true });
    // while connecting it may as well be the address of the web page that shows the calendar: both are said
    if (/^\uFEFF?\s*</.test(r.text)) throw plain('That address gave a web page, not a calendar. Copy the calendar\'s own address. If it is right, this may be the network\'s sign-in page: open any website in your browser.', 'not-calendar', 502);
    return keep({ calendar: readCalendar(r.text), tag: typeof r.headers.etag === 'string' ? r.headers.etag.slice(0, 300) : '' });
  }
  /** { at, calendar }: the time goes with it, for the day can be over before the answer is made. */
  async function calendar(signal) {
    // (a copy from after "now" is from before the computer's clock was set back: how old it is, nobody knows)
    if (held && now() >= held.at && now() - held.at < FRESH_MS) return held;
    const copy = held && Math.abs(now() - held.at) < KEEP_MS ? held : null;
    // already being read and there is a copy: answered from the copy, not waited for again
    if (asking && slow && copy) return copy;
    asking ??= load(null).finally(() => { asking = null; slow = false; });
    let mine = asking;
    mine.catch(() => {});
    // a server that hangs must not make every question wait, when there is a copy
    let timer = null;
    if (copy) mine = Promise.race([mine, new Promise((ok) => { timer = setTimeout(() => { slow = true; ok(copy); }, WAIT_WITH_COPY_MS); timer.unref?.(); })]);
    const stop = signal ? new Promise((_, no) => { if (signal.aborted) no(plain('Stopped.', 'stopped')); signal.addEventListener('abort', () => no(plain('Stopped.', 'stopped')), { once: true }); }) : null;
    try { return await (stop ? Promise.race([mine, stop]) : mine); }
    catch (e) {
      // off the internet for a while: yesterday's copy is better than none, and says so
      if (held && (e.portal || ['unreachable', 'slow'].includes(e.code)) && Math.abs(now() - held.at) < KEEP_MS) return held;
      throw e;
    } finally { clearTimeout(timer); }
  }
  return {
    async tools({ fresh = false } = {}) { if (fresh) letGo(); return [EVENTS_TOOL]; },
    async call(name, args, { signal, quiet = false } = {}) {
      const { calendar: c, at } = await calendar(signal), w = eventsWindow(args, now()), data = eventsAnswer(c.events(w.from, w.to), args, { now: now() });
      // for the first screen of the glasses (features/day.mjs): only what has a time and takes some, so that a hundred birthdays leave room
      // for the one meeting, and exactly when it was read
      if (quiet) { const day = { ...eventsAnswer(c.events(w.from, w.to).filter((e) => !e.allDay && !e.open), { ...args, most: MOST_QUIET }, { now: now() }), readAt: at }; return { data: day, text: JSON.stringify(day), failed: false }; }
      if (now() - at > 30 * 60000) data.old = Math.round((now() - at) / 60000);
      return { data, text: JSON.stringify(data), failed: false };
    },
    /** Reads it once, when it is connected: { name, count }. */
    async check() {
      letGo();
      checking = true;
      const { calendar: c } = await calendar(null).finally(() => { checking = false; }).catch((e) => {
        if (e.code !== 'sign-in' && !e.forbidden) throw e;
        const at = new URL(address), open = /\/public\/basic\.ics$/.test(at.pathname);
        if (e.forbidden && !open) throw e;
        throw plain(open ? `That is the public address, which works only for a calendar everyone may see. Copy the one below it, "Secret address in iCal format".` : `${at.host} has no calendar at this address. Copy the whole address once more and paste it.`, 'failed');
      });
      return { name: c.name, count: c.count }; },
    stop() { letGo(); },
  };
}
