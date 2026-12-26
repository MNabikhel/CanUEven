// The day on the first screen of the glasses (glasses/day.js): what the computer knows of it. The page asks when it
// opens, every five minutes, and after a reminder changed. No model has any part in it, and no title goes into the
// log or onto the disk.
//
// The reminders are under the switches of My things, as when one rings: with the notes off there are none, and
// one that may be shown only over an encrypted connection stays away from a page that came without. Timers are not here:
// they live on the page itself.
//
// The calendars are read only after the person's yes: a tap on the card that "show my day on the first screen" brings
// (glasses/dayask.js), or the tick under Connectors on the computer. Until then none is looked at. The yes is all that is
// kept (day.json), and it goes with "hide my day", with the tick, and with the last calendar that is disconnected. What
// is made of them here is held in memory for an hour at most. The made-up calendar is never read here, and Work IQ and to-do lists have no part in it.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { plainSaveError, readText, writeText, phonePage, othersWait } from '../lib.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import { dayText } from '../connectors/events.mjs';
import { mayUse } from '../assistant/allowed.mjs';
import { readReminders, switches, wallClock, momentFor } from './reminders.mjs';
import connect from './connect.mjs';
import { offSaid } from './off.mjs';
import { daySaid } from './day-said.mjs';

const HOUR = 3600000, DAY_MS = 26 * HOUR;  // the day and a little of the next: the page's clock is not always this one's
export const FILE = 'day.json';
const WAIT_MS = 3000;                      // how long one calendar may take
const HELD_MS = 54 * 60000;               // what a calendar said is good for an hour (glasses/day.js), less the time until the page asks again
const AGAIN_MS = 60000, SOONER_MS = 15000; // two pages, or one that asks often, get what was read just now; one that did not answer is asked again sooner
const OFFER_MS = 10 * 60000;               // how long the card stays good

/** The saved reminders from now on, as pieces of the day. Throws when their file cannot be read. */
function reminders(ctx, now) {
  const kept = switches(ctx.folder);
  if (!kept.on || (kept.encryptedOnly && !ctx.encrypted)) return [];
  return readReminders(ctx.folder).filter((i) => i.at > now && i.at < now + DAY_MS).map((i) => ({ kind: 'reminder', title: String(i.label ?? ''), start: i.at, from: 'reminders' }));
}

// ---- the yes ---------------------------------------------------------------------------------
/** Did the person say yes? A file that is not there, damaged or held by another program is no yes. */
function saidYes(folder) { try { return JSON.parse(readText(path.join(folder, FILE), 2)).calendars === true; } catch { return false; } }
let changed = 0;                           // when the calendars were put on the first screen or taken off it: an open page asks again (health)
function setYes(folder, on) {
  changed = Math.max(Date.now(), changed + 1);
  if (!on) forgetRead();                                                   // first: what was read is gone, whatever the disk says
  try { if (on) writeText(path.join(folder, FILE), '{ "calendars": true }\n'); else fs.rmSync(path.join(folder, FILE), { force: true, maxRetries: 5, retryDelay: 100 }); }
  catch (e) { throw Object.assign(new Error(plainSaveError(e, folder)), { status: 500 }); }
}
const own = (c) => c.find('calendar').filter((x) => x.kind === 'calendar');       // never the made-up one
const watched = new Set();
/** The connectors. With the last calendar the yes goes too: it was not given for one that is connected months later. */
function connectors(folder) {
  const c = connectorsFor(folder);
  if (!watched.has(folder)) { watched.add(folder); c.onRemoved(() => { if (!own(c).length) setYes(folder, false); else changed = Math.max(Date.now(), changed + 1); }); }
  return c;
}
/** The calendars that may be looked in now, for this page. Throws when what is connected may not go over its connection. */
async function calendars(ctx) {
  const c = connectors(ctx.folder), may = mayUse(ctx.folder), mine = own(c).filter((x) => may(`service:${x.id}`));
  if (mine.length) c.mayShow({ encrypted: ctx.encrypted });
  // one whose reading is switched off under Connectors is as if it was not there
  const on = await Promise.all(mine.map((x) => c.tools(x.id).then((all) => all.some((t) => t.name === 'events' && t.on), () => false)));
  return mine.filter((_, i) => on[i]);
}

// ---- what the calendars say of today --------------------------------------------------------------
const read = new Map();                    // folder, calendar and day -> { asked, failed, good: { at, pieces }, busy }
let turn = 0;                              // a new one when all of it is forgotten: what still comes in then is dropped
function forgetRead() { read.clear(); turn++; }
const flat = (s, most) => { const all = [...String(s ?? '').replace(/[\u0000-\u001f\u007f\s]+/g, ' ').trim()]; return all.length > most ? `${all.slice(0, most - 3).join('').trimEnd()}...` : all.join(''); };
/** The phone's day, with one hour of the next: { from, to, day }. */
function today(zone, now) {
  const midnight = (plus) => momentFor({ day: { plus }, time: { h: 0, m: 0, half: 'exact' } }, { zone, now }).at, d = wallClock(zone)(now), two = (n) => String(n).padStart(2, '0');
  return { from: midnight(0), to: midnight(1) + HOUR, day: `${d.year}-${two(d.month)}-${two(d.day)}` };
}
function piecesOf(events, { from, to, day }, id) {
  // one marked "free" in the calendar takes no time. A whole day is a day on the wall, by the clock the calendar was read with
  return events.filter((e) => !e.open && (e.allDay ? dayText(e.start) <= day && dayText(e.end - 1) >= day : e.start < to && (e.end > from || e.start >= from))).map((e) => ({
    kind: 'meeting', title: e.title === '(no title)' ? '' : flat(e.title, 200), start: e.start, end: e.end,
    from: id, where: flat(String(e.where ?? '').replace(/(?:https?:\/\/|www\.)\S+/gi, ''), 100), allDay: Boolean(e.allDay) || e.end - e.start >= 23 * HOUR,       // what lasts a whole day is no meeting
  }));
}
/** One calendar, for three seconds at most. It is asked once for all that want it, and what it said last is held in case it does not answer. */
function readOne(c, folder, { id, made }, on) {
  const key = JSON.stringify([folder, id, made, on.from]), had = read.get(key), now = Date.now();
  if (had?.busy) return had.busy;
  if (had && Math.abs(now - had.asked) < (had.failed ? SOONER_MS : AGAIN_MS)) return had;
  const it = { asked: now, failed: false, good: had?.good && Math.abs(now - had.good.at) < HELD_MS ? had.good : null, busy: null }, late = new AbortController();
  let timer;
  const slow = new Promise((_, no) => { timer = setTimeout(() => { late.abort(); no(new Error('It took too long.')); }, WAIT_MS); });
  // days: 3, for the days are those of this computer, which can stand in another time zone than the phone
  const asked = c.call(id, 'events', { from: new Date(on.from).toISOString(), days: 3, most: 100 }, { quiet: true, encrypted: true, signal: late.signal });      // calendars() has asked whether it may be shown
  it.busy = Promise.race([asked, slow]).then(({ data }) => {
    // read earlier when it is a copy, for the calendar itself could not be reached
    if (data.more || !(now - data.readAt < HELD_MS)) it.failed = true; else it.good = { at: data.readAt, pieces: piecesOf(data.events, on, id) };
  }).catch(() => { it.failed = true; })
    .then(() => {
      clearTimeout(timer); it.busy = null;
      setTimeout(() => { if (read.get(key) === it) read.delete(key); }, it.good ? Math.min(HOUR, Math.max(0, it.good.at + HOUR - Date.now())) : HOUR).unref();
      return it;
    });
  read.set(key, it);
  return it.busy;
}
/** { calendars: [{ id, readAt }], pieces, missing }: what each said last, also when it does not answer now; missing: those of which nothing is held. */
async function meetings(ctx, now) {
  const nothing = { calendars: [], pieces: [], missing: [] };
  if (!saidYes(ctx.folder)) return nothing;
  try {
    const mine = await calendars(ctx), on = today(ctx.zone, now), was = turn, got = await Promise.all(mine.map((x) => readOne(connectors(ctx.folder), ctx.folder, x, on)));
    // taken back, switched off or disconnected while it was read: then it is not shown any more
    const still = turn === was && saidYes(ctx.folder) ? new Set((await calendars(ctx)).map((x) => `${x.id} ${x.made}`)) : new Set();
    const all = mine.map((x, i) => ({ id: x.id, made: x.made, good: got[i].good })).filter((x) => still.has(`${x.id} ${x.made}`)), known = all.filter((x) => x.good), once = new Map();
    for (const p of known.flatMap((x) => x.good.pieces)) { const key = `${p.title.toLowerCase()}|${p.start}|${p.end}`, same = once.get(key); if (!same) once.set(key, { ...p }); else same.where ||= p.where; }
    return { calendars: known.map((x) => ({ id: x.id, readAt: x.good.at })), pieces: [...once.values()].sort((x, y) => x.start - y.start || x.end - y.end), missing: all.filter((x) => !x.good).map((x) => x.id) };
  } catch { return nothing; }                                              // not over this connection, or the file with the connections cannot be read
}

// ---- the words --------------------------------------------------------------------------------
const SAY = {
  en: {
    ask: 'Show your day on the first screen?', what: (names) => `It shows what begins next, with its title and place, read about every five minutes from: ${names}, and any calendar you connect later.`, travel: 'The titles travel over the Wi-Fi to the phone.',
    tap: '(Only a tap on the glasses switches it on, or the tick on the computer, under Connectors.)', tick: 'Nothing is switched on yet. On the computer, open Connectors and tick "Show my day on the first screen of the glasses".',
    there: 'Your day is on the first screen already. To take it off, say: hide my day.', gone: 'Your calendar is no longer on the first screen.', not: 'Your calendar is not on the first screen.', own: 'Your reminders stay there.',
    left: (on) => `Nothing was changed. Your calendar is ${on ? 'on the first screen. To take it off, say: hide my day.' : 'not on the first screen.'}`,
    how: 'Say "show my day on the first screen", and tap to agree. Say "hide my day" to take it off.', late: 'Not done. Say it once more.', off: 'Reading your calendar is switched off. On the computer, open Connectors and switch it on.',
    held: 'On the computer: your yes to show your day on the first screen. Say "hide my day" to take it back.',
  },
  zh: {
    ask: '要在首页显示你的日程吗？', what: (names) => `首页会显示接下来的安排，包括标题和地点，大约每五分钟读取一次：${names}，以及你以后连接的日历。`, travel: '标题会通过 Wi-Fi 传到手机。',
    tap: '（在眼镜上轻点，或在电脑的“连接”里打勾，才会开启。）', tick: '还没有开启。请在电脑上打开“连接”，勾选“在眼镜的首页显示我的日程”。',
    there: '首页已经在显示你的日程。不想显示时，请说“隐藏我的日程”。', gone: '首页不再显示你的日历。', not: '首页没有显示你的日历。', own: '提醒仍会显示。',
    left: (on) => `没有做任何更改。${on ? '首页正在显示你的日历。不想显示时，请说“隐藏我的日程”。' : '首页没有显示你的日历。'}`,
    how: '说“在首页显示我的日程”，再轻点同意。说“隐藏我的日程”就不再显示。', late: '没有完成，请再说一次。', off: '日历的读取已关闭。请在电脑上打开“连接”，把它打开。',
    held: '电脑上：你同意在首页显示日程。说“隐藏我的日程”就会收回。',
  },
};
const offers = new Map();                  // id -> { until, page }: the cards that wait for their tap, in memory only
const plainly = async (e, ctx) => (ctx.zh ? ctx.script(e.code === 'not-encrypted' ? '你连接的内容只在加密连接下显示，而现在的连接没有加密。请在电脑上的 CanUEven 里打开“主页”，扫描“在任何地方”的二维码。' : '没有完成。请看电脑上的“连接”。') : e.message);

const day = {
  name: 'day',
  quiet: true,                             // the names of calendars stand in its answers
  group: 'mine',
  /** Only with a calendar of one's own: before that there is nothing to show. */
  says(ctx) {
    try { if (!own(connectorsFor(ctx.folder)).length) return []; } catch { return []; }
    return [saidYes(ctx.folder) ? { en: 'Hide my day', zh: '隐藏我的日程', command: true, about: { en: 'Takes your calendar off the first screen.', zh: '首页不再显示日程。' } }
      : { en: 'Show my day on the first screen', zh: '在首页显示我的日程', command: true, about: { en: 'What begins next, from your calendar. It asks first.', zh: '显示接下来的安排，会先问你。' } }];
  },
  match: (text) => daySaid(text),
  async run(asked, ctx) {
    const say = ctx.zh ? SAY.zh : SAY.en, on = saidYes(ctx.folder), script = async (t) => (ctx.zh ? ctx.script(t) : t);
    if (asked.do === 'how') return { reply: await script(say.how) };
    // "not on the first screen", said while it is there, is an end to it; before that it refuses the card
    if (asked.do === 'keep' || (asked.do === 'leave' && !on)) { offers.clear(); return { reply: await script(say.left(on)) }; }
    if (asked.do === 'away' || asked.do === 'leave') {
      offers.clear(); setYes(ctx.folder, false);
      let rest = false; try { rest = reminders(ctx, Date.now()).length > 0; } catch { /* their file cannot be read: then none are shown */ }
      const text = await script(`${on ? say.gone : say.not}${rest ? `${ctx.zh ? '' : ' '}${say.own}` : ''}`);
      // the tool tells the page, which takes it off the display now and not at its next look
      return { reply: text, ...(ctx.tools && !ctx.desk ? { tool: { kind: 'dayask', do: 'gone', text } } : {}) };
    }
    let mine, all;
    try { all = own(connectors(ctx.folder)); if (!all.length) return connect.run({ do: 'none' }, ctx); mine = await calendars(ctx); } catch (e) { return { reply: await plainly(e, ctx) }; }
    const may = mayUse(ctx.folder);
    if (!mine.length) return all.some((x) => may(`service:${x.id}`)) ? { reply: await script(say.off) } : offSaid(ctx, { en: all[0].name, zh: all[0].name });
    if (on) return { reply: await script(say.there) };
    if (ctx.desk) return { reply: await script(say.tick) };               // the chat on the computer: the tick is on the same screens
    const names = mine.map((x) => x.name), reply = [await script(say.ask), ctx.zh ? (await ctx.script(say.what('\uE000'))).replace('\uE000', () => names.join('、')) : say.what(names.join(', ')), await script(say.travel)];
    if (!ctx.tools) return { reply: [...reply, await script(say.tap)].join('\n') };
    const id = crypto.randomBytes(8).toString('hex');
    for (const [key, o] of offers) if (o.until < Date.now() || offers.size > 19) offers.delete(key);
    offers.set(id, { until: Date.now() + OFFER_MS, page: phonePage() });
    return { reply: reply.join('\n'), tool: { kind: 'dayask', do: 'ask', id, names } };
  },
  /** Goes along with what every open page hears twice a minute. */
  health: () => ({ dayAt: changed }),
  /** For "what do you hold?". "Forget everything" drops what was read; the yes is a setting, and stays as the calendar does. */
  held(ctx) { return saidYes(ctx.folder) ? { en: SAY.en.held, zh: SAY.zh.held } : null; },
  forget(why) {
    if (why === 'everything' || why === 'settings') forgetRead();
    if (why !== 'idle') for (const [id, o] of offers) if (why !== 'new' || !othersWait(o)) offers.delete(id);
  },

  phone: {
    /** "GET day?zone=Europe/Berlin", the zone the phone is in: { pieces: [{ kind, title, start, end, where, allDay, from }], calendars: [{ id, readAt }],
     *  now, missing }, in milliseconds. from: which calendar a piece is of, or 'reminders'; calendars: those whose word is here, and from when;
     *  missing: what could not be read, by the same names, never why, and never a title. The page keeps for a while what a missing one said
     *  before. One that is in neither (no yes, switched off, not over this connection) is not shown any more. */
    'GET day': async (ctx, { query } = {}) => {
      const now = Date.now(), missing = [];
      let pieces = [];
      try { pieces = reminders(ctx, now); } catch { missing.push('reminders'); }
      const got = await meetings({ ...ctx, zone: query?.get('zone') ?? ctx.zone ?? '' }, now);
      return { pieces: [...got.pieces, ...pieces], calendars: got.calendars, now, missing: [...missing, ...got.missing] };
    },
    /** The tap on the card. It may be sent twice. */
    'POST day-yes': async (ctx, { body }) => {
      const o = offers.get(String(body?.id ?? ''));
      if (!o || o.until < Date.now() || !own(connectors(ctx.folder)).length) return { ok: false, en: SAY.en.late, zh: await ctx.script(SAY.zh.late) };
      if (!o.done) { setYes(ctx.folder, true); o.done = true; }
      return { ok: true };
    },
    /** With an id: the double tap on the card, and nothing changes. Without one: off, as after "hide my day". */
    'POST day-no': (ctx, { body }) => {
      if (body?.id) offers.delete(String(body.id)); else { offers.clear(); setYes(ctx.folder, false); }
      return { ok: true };
    },
  },
  // the tick under Connectors (panel/connect.js), only on this computer
  pc: {
    'GET day-show': (ctx) => ({ on: saidYes(ctx.folder), calendars: own(connectors(ctx.folder)).length }),
    'POST day-show': (ctx, { body }) => {
      const on = body?.on === true;
      if (on && !own(connectors(ctx.folder)).length) throw Object.assign(new Error('Connect your calendar first.'), { status: 400 });
      offers.clear(); setYes(ctx.folder, on);
      return { on };
    },
  },
};
export default day;
