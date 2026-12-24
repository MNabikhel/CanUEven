// What a service answered, cut down to what a person asked for. Services answer with everything they
// have: ids, addresses of pictures, colours, the same date three times. A small model loses the one line
// that matters in that, and a display of ten lines has no room for it. Here the things found become
// { id, title, facts, text }: the facts under plain names, days as a person says them.
//
// Nothing is judged by what a text says, only by where it stands. All of it stays text from somebody else.
import { oneLine } from './rules.mjs';
import { dayText, timeText } from './events.mjs';
import { fromToon } from './toon.mjs';

const key = (k) => String(k).replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();
const isThing = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const TITLE = ['title', 'subject', 'name', 'content', 'summary', 'displayname', 'fullname', 'headline', 'label', 'text', 'task', 'description', 'question'];
const TEXT = ['htmlbody', 'bodyhtml', 'notehtml', 'usernotehtml', 'textcontent', 'descriptionpreview', 'snippet', 'preview', 'bodypreview', 'description', 'desc', 'notes', 'note', 'body', 'textbody', 'content', 'text', 'summary', 'shortsummary', 'overview', 'highlight', 'markdown', 'comment', 'message', 'answer', 'transcript'];
// name on the display -> the names services give it, the most telling first
const FACTS = [
  ['due', ['duedate', 'due', 'dueon', 'dueat', 'deadline', 'deadlineat', 'duedatetime', 'closedate', 'expectedclosedate', 'dateexpected']],
  ['when', ['start', 'startdate', 'starttime', 'startat', 'startsat', 'scheduledat', 'scheduledstarttime', 'receivedat', 'receiveddatetime', 'sentat', 'internaldate', 'date', 'datetime', 'meetingdate', 'when', 'day', 'plannedfor', 'spentdate', 'startedat', 'completedat', 'timestamp']],
  ['written', ['createdat', 'created', 'createdtime', 'datecreated', 'lasteditedtime', 'updatedat']],
  ['until', ['end', 'enddate', 'endtime', 'endat', 'endsat', 'until']],
  ['from', ['from', 'sender', 'author', 'user', 'organizer', 'host', 'createdby', 'creator']],
  ['to', ['to', 'recipients']],
  ['who', ['assignee', 'assignees', 'assignedto', 'responsible', 'owner', 'people', 'attendees', 'participants', 'members', 'contact', 'contactname']],
  ['state', ['status', 'state', 'stage', 'statuslabel', 'dealstage', 'column', 'progress', 'completed', 'iscompleted', 'iscomplete', 'isdone', 'checked', 'isunread', 'unread', 'section', 'direction']],
  ['priority', ['priority', 'importance']],
  ['in', ['project', 'projectname', 'list', 'listname', 'board', 'team', 'folder', 'mailbox', 'notebook', 'company', 'companyname', 'organization', 'client', 'space', 'workspace']],
  ['place', ['location', 'place', 'room', 'where', 'area', 'areas', 'locations']],
  ['amount', ['amountformatted', 'valueformatted', 'amount', 'value', 'total', 'balance', 'price']],
  ['time', ['duration', 'durationminutes', 'hours', 'timespent', 'trackedtime', 'totaltime', 'time', 'estimate', 'timeestimate']],
  ['mail', ['email', 'emails', 'emailaddress', 'emailaddresses']], ['phone', ['phone', 'phones', 'phonenumber', 'phonenumbers', 'mobile', 'mobilephone']],
];
const TIMES = new Set(['due', 'when', 'until', 'written']);
/** What services call finished. */
export const FINISHED = /^(?:done|completed?|closed|cancell?ed|finished|won|lost|checked|archived)$/i;
const ID = ['id', 'uid', 'gid', 'identifier', 'key', 'uuid'];
/** Never worth a line: addresses, pictures, colours, and what is only for programs. */
const NOISE = /(?:^|_|-)(?:url|uri|link|href|icon|avatar|image|cover|colou?r|token|cursor|hash|etag|slug|locale|time_?zone|tz|object|type|kind|version|permalink|position|order|orderindex|index|encouragement|icon_?res|view_?mode|style|permission|wid|@type|part_type|delivered_as|etag|free_?busy_?status|visibility|verification_state|ui_option|sort_weight|text_content|format|mime)$|(?:Url|Uri|Link|Href|Icon|Avatar|Image|Color|Token|Cursor|Id|Ids|_id|_ids|_gid|TimeZone|Order|Res)$/;

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** The clock of another place: the moment at which it shows this time there. 0 when the place is not known. */
function inZone(utc, zone) {
  const want = Date.parse(utc);
  try {
    const f = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, dateStyle: 'short', timeStyle: 'medium' }), shows = (t) => Date.parse(`${f.format(t).replace(' ', 'T')}Z`);
    let t = want; for (let i = 0; i < 2; i++) t += want - shows(t);
    return t;
  } catch { return 0; }
}
/** A moment as services write it: { day: '2026-12-25', time: '14:00' or '' } on this computer's clock, or null. */
export function momentOf(v, zone = '') {
  if (isThing(v)) { for (const k of ['dateTime', 'datetime', 'date', 'start', 'value', 'iso', 'string']) if (v[k]) { const m = momentOf(v[k], v.timeZone ?? v.timezone ?? v.time_zone ?? zone); if (m) return m; } return null; }
  if (typeof v === 'number' || /^\d{10}(?:\d{3})?$/.test(String(v))) { const n = Number(v), ms = n > 1e12 ? n : n * 1000; return ms > 9e11 && ms < 5e12 ? { day: dayText(ms), time: timeText(ms) } : null; }
  const m = String(v ?? '').trim().match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?)?$/i);
  if (!m) return null;
  if (!m[2]) return Number.isNaN(Date.parse(m[1])) ? null : { day: m[1], time: '' };
  if (!m[3]) { const at = zone && inZone(`${m[1]}T${m[2]}:00Z`, zone); return at ? { day: dayText(at), time: timeText(at) } : { day: m[1], time: m[2] }; }
  const at = Date.parse(`${m[1]}T${m[2]}:00${m[3].toUpperCase().replace(/^([+-]\d{2})(\d{2})$/, '$1:$2')}`);
  return Number.isNaN(at) ? null : { day: dayText(at), time: timeText(at) };
}
/** "Fri 25 Dec 14:00", with "today" or "tomorrow" in front of the ones that are: a small model counts days badly. */
export function sayMoment(m, now = Date.now()) {
  const d = new Date(`${m.day}T12:00`), away = Math.round((d - new Date(now).setHours(12, 0, 0, 0)) / 86400000), near = { '-1': 'yesterday, ', 0: 'today, ', 1: 'tomorrow, ' }[away] ?? '';
  return `${near}${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() === new Date(now).getFullYear() ? '' : ` ${d.getFullYear()}`}${m.time ? ` ${m.time}` : ''}`;
}

const MOST_READ = 200000;
/** Text as a person reads it: no tags, no addresses, no marks for headings and bold; of a mail not what it answers to, nor what is made not to be seen. */
export function readable(s) {
  let t = String(s ?? '').slice(0, MOST_READ);
  const own = t.replace(/<blockquote\b[^<>]*(?:type="?cite|class="?gmail_quote)[^]*$/i, '').replace(/(?:^|\n)On [^\n]{5,150}\bwrote:\s*\n[^]*$/, '');
  if (own.replace(/<[^<>]*>/g, '').trim().length > 1) t = own;
  t = t.replace(/<(\w+)\b[^<>]*style="[^"<>]*(?:display:\s*none|visibility:\s*hidden|font-size:\s*[01](?:px|pt)?\b)[^"<>]*"[^<>]*>[^]*?<\/\1>/gi, ' ');
  if (/<\/?[a-z][^<>]{0,500}>/i.test(t)) t = t.replace(/<(style|script|head)\b[^<>]*>[^]*?<\/\1>/gi, ' ').replace(/<(?:br|\/p|\/div|\/li|\/tr|\/h[1-6])\b[^<>]*>/gi, '\n').replace(/<[^<>]{1,2000}>/g, ' ')
    .replace(/&nbsp;/gi, ' ').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&amp;/gi, '&');
  return t.replace(/!?\[([^\]\n]{0,300})\]\((?:https?:|mailto:|\/)[^)\s]{0,2000}\)/g, '$1').replace(/\bhttps?:\/\/[^\s)>\]",]+/g, '').replace(/[A-Za-z0-9+/=_-]{80,}/g, '').replace(/^#{1,6}\s+/gm, '').replace(/\*\*|__|`{1,3}/g, '').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{2,}/g, '\n').trim();
}

/** A value in a few words: a name instead of the whole person, a list with commas. */
function short(v, most = 80) {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  if (typeof v !== 'object') return oneLine(readable(v), most);
  if (Array.isArray(v)) { const all = v.slice(0, 5).map((x) => short(x, 40)).filter(Boolean); return all.length ? oneLine(all.join(', ') + (v.length > 5 ? ` and ${v.length - 5} more` : ''), most) : ''; }
  for (const k of ['value_formatted', 'name', 'displayName', 'display_name', 'fullName', 'full_name', 'title', 'username', 'phone', 'value', 'label', 'status', 'priority', 'email', 'address', 'emailAddress']) if (v[k] && v[k] !== v) { const s = short(v[k], most); if (s) return s; }
  return '';
}
/** Notion and others wrap a text in { title: [{ plain_text }] }. */
const unwrap = (v) => (Array.isArray(v) && v.length && v.every((x) => isThing(x) && typeof (x.plain_text ?? x.text) === 'string') ? v.map((x) => x.plain_text ?? x.text).join('') : v);

/** People and places as { "17": {...}, "18": {...} } are a list, too. */
const listed = (v) => (isThing(v) && Object.keys(v).length && Object.values(v).every(isThing) && Object.keys(v).every((k) => /\d/.test(k)) ? Object.values(v) : v);
/** A length of time in words. unit: what the service counts in, when it says so ('s', 'ms', 'min'). */
export function sayLength(v, unit = '') {
  let min = null;
  const iso = typeof v === 'string' && v.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:\d+S)?)?$/);
  if (iso) min = Number(iso[1] ?? 0) * 1440 + Number(iso[2] ?? 0) * 60 + Number(iso[3] ?? 0);
  else if (unit && /^\d+(?:\.\d+)?$/.test(String(v))) min = Number(v) / { s: 60, ms: 60000, min: 1 }[unit];
  if (min === null || !Number.isFinite(min)) return '';
  if (min && min < 1) return 'less than 1 min';
  const m = Math.round(min), h = Math.floor(m / 60);
  return m % 1440 === 0 && m > 0 && iso?.[1] ? `${m / 1440} day${m === 1440 ? '' : 's'}` : [h ? `${h} h` : '', m % 60 || !h ? `${m % 60} min` : ''].filter(Boolean).join(' ');
}
const LENGTH = /time$|duration|tracked|spent|estimate|budget|total|billable|elapsed|seconds$|used$|remaining|left$/;
/** A bare number for a length, with the beginning and the end beside it: the clock says how long that is. Below zero: it still runs. */
function between(facts, v, now) {
  if (!/^-?\d+(?:\.\d+)?$/.test(String(v))) return '';
  const ms = (n) => { const at = facts.find((f) => f.name === n)?.at; return at?.time ? new Date(`${at.day}T${at.time}`).getTime() : 0; }, a = ms('when'), runs = Number(v) < 0;
  // The service's clock may be a little ahead of this computer's: a timer that has just been started has run for 0 minutes.
  const b = !runs ? ms('until') : a > now && a - now < 600000 ? a : now;
  return a && b >= a ? `${sayLength(String((b - a) / 60000), 'min')}${runs ? ' so far' : ''}` : '';
}
const TALKS = /^(?:comments?|messages|conversationparts|parts|replies|steps|results|nextsteps|actionitems|attendees|participants|contacts|people|locations|lists|folders|sections|items|checklist|subtasks|events|entries|children|blocks|notes|highlights)$/;

function thingOf(raw, now, unit = '') {
  const inside = [], from = isThing(raw.node) ? raw.node : isThing(raw.fields) && !Object.keys(raw).some((k) => TITLE.includes(key(k))) ? { ...raw.fields, id: raw.id ?? raw.key } : isThing(raw.properties) && !Object.keys(raw).some((k) => TITLE.includes(key(k))) ? { ...raw.properties, ...raw } : raw;
  const by = new Map(), names = new Map(), add = (o, only) => { for (const [k, v] of Object.entries(o)) if (!by.has(key(k)) && (!only || only.includes(key(k)))) { by.set(key(k), listed(unwrap(v))); names.set(key(k), k); } };
  add(from);
  for (const k of ['source', 'message', 'content', 'body']) if (isThing(by.get(k))) { add(by.get(k), ['subject', 'author', 'from', 'body', 'text']); inside.push(k); }
  const zone = by.get('timezone'), used = new Set(inside), take = (k) => { used.add(k); return by.get(k); };
  let title = '';
  const reach = ['email', 'emails', 'phone', 'phones', 'phonenumbers'].some((k) => by.has(k));        // a person: "title" is the job
  for (const k of reach ? ['name', ...TITLE] : TITLE) {
    const v = isThing(by.get(k)) && k === 'task' ? short(by.get(k), 160) : by.get(k);
    if (typeof v === 'string' && v.trim()) { title = oneLine(readable(v), 160); if (title) { if ([...v].length <= 160) used.add(k); break; } }
  }
  if (!title && (by.get('firstname') || by.get('lastname'))) title = oneLine(`${short(take('firstname'))} ${short(take('lastname'))}`, 160);
  if (!title) for (const k of ['leadname', 'companyname', 'contactname', 'meetingtitle', 'task', 'project', 'event', 'user', 'tasks']) { const v = short(by.get(k), 160); if (v) { title = v; used.add(k); break; } }
  const facts = [], wholeDay = by.get('allday') === true || by.get('isallday') === true || by.get('showwithouttime') === true || by.get('duedateuioption') === 'date_only';
  for (const [name, keys] of FACTS) for (const k of keys) {
    if (!by.has(k) || used.has(k) || (name === 'written' && facts.some((f) => f.name === 'when' || f.name === 'due'))) continue;
    const v = by.get(k); let m = TIMES.has(name) ? momentOf(v, zone) : null;
    // ClickUp keeps a day without a time as four in the morning
    if (m && (wholeDay || (name === 'due' && m.time === '04:00' && /^\d+$/.test(String(v))))) m = { day: m.day, time: '' };
    // whole days end on the day after the last one
    if (m && name === 'until' && !m.time) { const at = facts.find((f) => f.name === 'when')?.at; if (at && !at.time && m.day > at.day) { const d = new Date(`${m.day}T12:00`); d.setDate(d.getDate() - 1); m = { day: dayText(d), time: '' }; if (m.day === at.day) { used.add(k); break; } } }
    let said = m ? sayMoment(m, now) : name === 'time' ? sayLength(v, /minutes$/.test(k) ? 'min' : unit) || between(facts, v, now) || short(v) : name === 'state' ? stateOf(k, v) : short(v);
    if (name === 'state' && /^\d+$/.test(said)) said = '';                 // a number is no state to a person
    if (!said || (TIMES.has(name) && !m && /^\d+$/.test(said))) continue;
    used.add(k); facts.push({ name, said, ...(m ? { at: m } : {}) });
    break;
  }
  if (!facts.some((f) => f.name === 'state') && ['completedtime', 'completedat', 'datedone'].some((k) => momentOf(by.get(k)))) facts.push({ name: 'state', said: 'done' });
  let text = '', best = '';
  for (const k of TEXT) { const v = by.get(k); if (typeof v === 'string' && !used.has(k)) { const t = readable(v); if (t && t !== title && t.length > text.length + (text ? 40 : 0)) { text = t; best = k; } } }
  used.add(best);
  // what was said under it, its steps, the people of it: a line for each
  const lines = [];
  for (const [k, v0] of by) {
    if (used.has(k)) continue;
    const v = Array.isArray(v0) ? v0 : isThing(v0) ? Object.values(v0).find((x) => Array.isArray(x) && x.some(isThing)) : null;
    if (!v || !TALKS.test(k) || !v.some(isThing)) continue;
    for (const x of v.filter(isThing).slice(-40)) { const t = thingOf({ ...x, comments: undefined, messages: undefined }, now, unit), who = t.facts.find((f) => f.name === 'from')?.said, own = t.text && t.title.startsWith(`${who}: `) ? '' : t.title, line = [who && who !== own ? `${who}: ` : '', own, ...t.facts.filter((f) => ['due', 'phone', 'mail', 'state'].includes(f.name)).map((f) => ` | ${f.name}: ${f.said}`), t.text && t.text !== t.title ? ` ${t.text.slice(0, 600)}` : ''].join(''); if (line.trim()) lines.push(`${names.get(k)}: ${line}`); }
    used.add(k);
  }
  if (lines.length) text = [text, ...lines].filter(Boolean).join('\n');
  // a few more small ones that have a name of their own: an hourly rate, a phase, what is left of a budget
  let more = 0;
  const small = (k, name, v) => {
    if (more >= 6 || NOISE.test(name) || /^verification/.test(name) || typeof v === 'boolean' || (typeof v === 'object' && !isThing(v))) return;
    const m = momentOf(v, zone), said = m ? sayMoment(m, now) : (LENGTH.test(k) && sayLength(v, unit)) || short(v, 60);
    if (/size$/.test(k) && Number(v) > 20000) return;                       // of a file, not of a company
    if (said && said !== title && !/^[\w-]{16,}$/.test(said)) { facts.push({ name: oneLine(name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase(), 30), said }); more++; }
  };
  const isKnown = (k) => ID.includes(k) || FACTS.some(([, all]) => all.includes(k)) || TITLE.includes(k) || TEXT.includes(k);
  for (const [k, v] of by) {
    if (used.has(k) || isKnown(k)) continue;
    if (isThing(v) && !short(v)) for (const [k2, v2] of Object.entries(v).slice(0, 8)) { if (!ID.includes(key(k2)) && typeof v2 !== 'object') small(`${k}${key(k2)}`, `${names.get(k)} ${k2}`, v2); } else small(k, names.get(k), v);
  }
  if (!title && text) { const who = facts.find((f) => f.name === 'from')?.said; title = oneLine(`${who ? `${who}: ` : ''}${text}`, 60); }
  const fits = (v) => (typeof v === 'string' && v && v.length <= 300) || Number.isSafeInteger(v);
  // "record_id" or "taskId" in front of everything else is its number too
  const isId = (k) => /[a-z]id$/.test(k) && /(?:Id|_id|ID)$/.test(names.get(k)) && fits(by.get(k));
  const id = ID.map((k) => by.get(k)).find(fits) ?? [...by.keys()].slice(0, 2).filter(isId).map((k) => by.get(k))[0];
  const ids = Object.fromEntries([...by.keys()].filter(isId).slice(0, 10).map((k) => [k, by.get(k)]));     // the list it is in, its calendar: some changes want these, too
  return { ...(id !== undefined ? { id } : {}), ...(Object.keys(ids).length ? { ids } : {}), title, facts, text };
}
function stateOf(k, v) {
  if (/unread/.test(k)) return v === true ? 'unread' : '';
  if (typeof v === 'boolean') return v ? 'done' : 'open';
  if (isThing(v) && /^(?:done|closed|completed)$/i.test(v.type ?? '')) return 'done';
  const s = short(v); return /^unchecked$|^needs[_-]?action$|^not[_ -]?completed$/i.test(s) ? 'open' : /^(?:checked|completed?)$/i.test(s) ? 'done' : s.replace(/_/g, ' ');
}

const WHEN_KEYS = FACTS.filter(([n]) => TIMES.has(n)).flatMap(([, k]) => k);
/** Can it stand for itself in a list: it has a title, or a number and a time or words. */
const stands = (x) => { const y = isThing(x.node) ? x.node : isThing(x.properties) ? { ...x.properties, ...x } : isThing(x.fields) ? x.fields : x, k = Object.keys(y).map(key); return k.some((n) => TITLE.includes(n) || ['firstname', 'leadname', 'companyname', 'contactname'].includes(n) || TEXT.includes(n)) || (k.some((n) => WHEN_KEYS.includes(n) || n === 'source') && (k.some((n) => ID.includes(n)) || k.length > 2)); };
/** The list that is the answer: the one with the most things that can stand for themselves, the nearest to the top of equals. */
function listIn(data) {
  let best = null, looked = 0;
  const visit = (v0, depth) => {
    const v = listed(v0);
    if (!v || typeof v !== 'object' || depth > 6 || ++looked > 3000) return;
    if (Array.isArray(v)) {
      const things = v.filter(isThing);
      if (things.length) { const named = things.filter(stands).length, score = (named ? 100 : 0) - depth * 30 + Math.min(named, 20); if (!best || score > best.score) best = { list: things, score }; }
      if (depth < 3) for (const x of v.slice(0, 20)) visit(x, depth + 2);
      return;
    }
    for (const x of Object.values(v)) visit(x, depth + 1);
  };
  visit(data, 0);
  return best?.list ?? null;
}
/** Things written as tags whose attributes say what they are: <meeting id="7" title="The offer" date="...">notes</meeting>. */
function tagged(text) {
  const out = [];
  for (const m of String(text ?? '').slice(0, 200000).matchAll(/<([a-z][\w-]{0,40})(?=[^<>]*\s(?:title|name|meeting_title)=")((?:\s+[\w-]{1,40}="[^"]{0,1000}")+)\s*(?:\/>|>([^]*?)<\/\1>)/gi)) {
    const o = Object.fromEntries([...m[2].matchAll(/([\w-]+)="([^"]*)"/g)].map((x) => [x[1], x[2]]));
    if (Object.keys(o).some((k) => ['title', 'name', 'meetingtitle'].includes(key(k)))) out.push({ ...o, text: m[3] ?? '' });
  }
  return out.length ? out : null;
}
const isEmpty = (data, depth = 0) => (Array.isArray(data) ? !data.length : isThing(data) && Object.keys(data).length > 0 && Object.values(data).some((v) => (Array.isArray(v) && !v.length) || (depth < 1 && isThing(v) && isEmpty(v, 1))) && Object.values(data).every((v) => !v || (typeof v === 'string' ? v.length < 40 : typeof v !== 'object' || isEmpty(v, 1))));

/** { things: [{ id?, ids?, title, facts: [{ name, said, at? }], text }], list: was it a list, words: the answer as text when there are no things, note: a line the service wrote beside its data }.
 *  unit: what the service counts time in, when it says so. */
export function digest({ data = null, text = '' } = {}, now = Date.now(), unit = '') {
  const wrote = String(text ?? '').trim(), given = Boolean(data && typeof data === 'object');
  if (!given) data = fromToon(text) ?? tagged(text) ?? data;
  // { data: {...} } is only a wrapping
  while (isThing(data) && Object.keys(data).length === 1 && isThing(Object.values(data)[0]) && Object.keys(Object.values(data)[0]).length > 1) data = Object.values(data)[0];
  const note = given && wrote && wrote.length <= 1500 && !/^[[{]/.test(wrote) ? readable(inLines(wrote)) : '', give = (things, list, words = '') => ({ things, list, words, ...(note ? { note } : {}) });
  if (data && typeof data === 'object') {
    // one thing with a list inside it (a task with its comments) stays one thing; an answer that is only a wrapping does not
    const top = isThing(data) ? Object.entries(data) : [], has = (names) => top.some(([k, v]) => names.includes(key(k)) && v !== null && v !== ''), one = isThing(data) && (has(ID) || top.slice(0, 2).some(([k, v]) => /[a-z](?:Id|ID|_id)$/.test(k) && ['string', 'number'].includes(typeof v))) && (top.some(([k, v]) => ['title', 'subject', 'name', 'label', 'content'].includes(key(k)) && typeof v === 'string') || has(WHEN_KEYS) || has(['source']));
    const list = one ? null : listIn(data), thing = (x) => thingOf(x, now, unit);
    if (list) return give(list.map(thing).filter((x) => x.title || x.text || x.facts.length), true);
    if (!one && isEmpty(data)) return { things: [], list: true, words: '' };
    if (isThing(data)) {
      const inner = one ? null : top.find(([, v]) => isThing(v) && Object.keys(v).some((k) => TITLE.includes(key(k))))?.[1], it = thing(inner ?? data);
      // what lies beside it counts too: a timer has its task inside, and its own hours outside
      if (inner && it.title) { const { facts } = thing(Object.fromEntries(top.filter(([, v]) => v !== inner))); for (const f of facts) if (!it.facts.some((x) => x.name === f.name) && f.said !== it.title) it.facts.push(f); }
      if (it.title || it.facts.length > 1) return give([it], false);
      const only = top.map(([, v]) => v).filter((v) => typeof v === 'string' && v.length > 40).sort((x, y) => y.length - x.length)[0];
      if (only) return give([], false, readable(inLines(only)));
      return give([], false, top.map(([k, v]) => `${oneLine(k, 40)}: ${typeof v === 'object' ? oneLine(JSON.stringify(v), 300) : (LENGTH.test(key(k)) && sayLength(v, unit)) || short(v, 300)}`).join('\n'));
    }
  }
  return { things: [], list: false, words: readable(inLines(text)) };
}
/** The names in a list that has names and no numbers: "- names: Hall lamp". */
export const namesIn = (words) => [...String(words).matchAll(/^[ \t]*- names?: ['"]?([^|\n]{1,100}?)['"]?\s*(?:\||$)/gm)].map((m) => m[1].trim());
/** A list as Home Assistant and others write it (YAML): each thing in one line, so that a lamp keeps its state. */
const inLines = (s) => (/^[ \t]*- [\w ]+:/m.test(s) ? s.replace(/\r/g, '').replace(/\n[ \t]+(?=[^\s-])/g, ' | ').replace(/: \| /g, ': ') : s);

const STOP = new Set('the and for with what who when where which how was were are did does has have had about from this that they them his her its our your you any all can could would should there their into show find search tell list get give look last next new open today more read first second third please'.split(' '));
/** The words of a question that say what it is about. */
export const telling = (s) => [...new Set(String(s ?? '').toLowerCase().match(/[\p{Script=Han}]{1,2}|[\p{L}\p{N}]{3,}/gu) ?? [])].filter((w) => !STOP.has(w)).map((w) => (w.length > 4 ? w.replace(/(?:'s|s)$/, '') : w));
const hits = (t, wanted) => { const s = t.toLowerCase(); return wanted.reduce((n, w) => n + (s.includes(w) ? 1 : 0), 0); };

/** The passages of a long text that the question is about, in their order; the beginning when none is. */
function passages(text, wanted, most) {
  if (text.length <= most) return text;
  const parts = [...new Set(text.split('\n'))].flatMap((p) => (p.length > 500 ? p.match(/[^]{1,400}(?:[.!?。！？]\s|\s|$)/g) ?? [p] : [p])).map((p, i) => ({ p: p.trim(), i })).filter((x) => x.p);
  const own = parts.map((x) => hits(x.p, wanted)), none = !own.some(Boolean), isHead = (p) => p.length < 80 && !/[.!?。]$/.test(p) && !/^[-*•\d]/.test(p), OUTCOME = /^(?:decisions?|decided|next steps?|actions?|action items|summary|outcome)\b/i;
  // a heading takes what stands under it along; when nothing fits: the beginning, what was decided or comes next, and the end
  let under = false;
  const ranked = parts.map((x, n) => {
    if (isHead(x.p)) under = OUTCOME.test(x.p);
    return { ...x, score: Math.max(own[n], n && isHead(parts[n - 1].p) ? own[n - 1] - 0.1 : 0, n > 1 && isHead(parts[n - 2].p) ? own[n - 2] - 0.3 : 0) * 10 - x.i / parts.length + (x.i === 0 ? 5 : 0) + (none ? (under || OUTCOME.test(x.p) ? 4 : 0) + (n === parts.length - 1 ? 3 : 0) : 0) };
  }).sort((a, b) => b.score - a.score), kept = [];
  let room = most;
  for (const x of ranked) { if (x.p.length + 5 > room) { if (!kept.length) kept.push({ ...x, p: x.p.slice(0, room) }); continue; } kept.push(x); room -= x.p.length + 5; }
  kept.sort((a, b) => a.i - b.i);
  return kept.map((x, n) => (n && kept[n - 1].i !== x.i - 1 ? `[...]\n${x.p}` : x.p)).join('\n').slice(0, most);
}

/** What the model reads, at most so many characters: every thing in one line, and of its text what the question is about. */
export function materialOf(found, want, most = 5000) {
  const wanted = telling(want);
  if (!found.things.length) return passages([found.words, found.note].filter(Boolean).join('\n'), wanted, most);
  if (found.note) return `${materialOf({ ...found, note: '' }, want, most - Math.min(found.note.length, 700) - 20)}\n${found.note.slice(0, 700)}`;
  const head = (t) => [t.title, ...t.facts.map((f) => `${f.name}: ${f.said}`)].filter(Boolean).join(' | ');
  let all = found.things.map((t, i) => ({ t, i, line: head(t) }));
  // too many: the ones the question names first, then the order of the service
  const full = all.reduce((n, x) => n + x.line.length + 6, 0) > most * 0.8;
  if (full) all = all.map((x) => ({ ...x, score: hits(`${x.line} ${x.t.text.slice(0, 2000)}`, wanted) })).sort((a, b) => b.score - a.score || a.i - b.i);
  const kept = [];
  let room = most - 60;
  for (const x of all) { if (x.line.length + 6 > room) break; kept.push(x); room -= x.line.length + 6; }
  const each = Math.floor(room / Math.max(1, kept.filter((x) => x.t.text).length)) - 6;
  kept.sort((a, b) => a.i - b.i);
  const lines = kept.map((x) => `${found.list ? `${x.i + 1}. ` : ''}${x.line}${x.t.text && each >= 40 ? `\n   ${passages(x.t.text, wanted, Math.min(each, 3000)).replace(/\n/g, '\n   ')}` : ''}`);
  const left = found.things.length - kept.length;
  return `${lines.join('\n')}${left > 0 ? `\n[${left} more were left out]` : ''}`;
}

/** Are these the words somebody used for this thing? Every telling word of theirs stands in its title. */
export const isCalled = (thing, words) => { const w = telling(words); return w.length > 0 && hits(thing.title, w) === w.length; };
/** Or the words are who it is from, or which customer it belongs to. */
export const isFrom = (thing, words) => { const w = telling(words); return w.length > 0 && hits([thing.title, ...(thing.facts ?? []).filter((f) => ['from', 'in', 'who'].includes(f.name)).map((f) => f.said)].join(' '), w) === w.length; };
