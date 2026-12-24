// The bands of day and night (glasses/zones.js): which sentences ask for them, the clocks of the places
// they name, and the words that answer. All from the time zone data of this computer: no model, no
// internet. Three cities at most. A city that is not known here, or a name two places go by, is said,
// and never replaced by another.
//
//   "What time is it in Tokyo?"            the answer of times.mjs, with the bands beside it
//   "What time is it in London and Tokyo?" every one of them
//   "When is it morning in New York?"      the line stands where that morning begins
//   "When can I call Tokyo?"               the hours that are fair on every clock
import { offset, reliable } from './times.mjs';
import { place, land } from './cities.mjs';
import { wall, stretches, nextFair, hourText, FAIR } from '../../glasses/zones.js';

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
export const MOST = 3;

// ---- clocks ---------------------------------------------------------------------------------------
/** [[from (ms), minutes ahead of UTC], ...]: what the clock is at `from`, and every change up to `to`. */
export function clocksOf(zone, from, to) {
  const out = [[from, offset(from, zone)]];
  for (let t = from; t < to; t += 6 * HOUR) {
    const is = offset(t + 6 * HOUR, zone);
    if (is === out.at(-1)[1]) continue;
    let low = t, high = t + 6 * HOUR;                                      // the minute in which it changes
    while (high - low > MIN) { const mid = low + Math.floor((high - low) / (2 * MIN)) * MIN; if (offset(mid, zone) === is) high = mid; else low = mid; }
    out.push([high, is]);
  }
  return out;
}

// ---- the names ------------------------------------------------------------------------------------
// Names that two places with different clocks go by.
const EN_TWO = {
  georgia: 'the country or the US state', washington: 'the city (Washington DC) or the US state', 'san jose': 'in California or in Costa Rica',
  portland: 'in Oregon or in Maine', springfield: 'many places', cambridge: 'in England or in Massachusetts', hyderabad: 'in India or in Pakistan',
};
const ZH_TWO = { 华盛顿: '首都华盛顿特区或华盛顿州', 圣何塞: '美国加州或哥斯达黎加', 圣荷西: '美国加州或哥斯达黎加', 剑桥: '英国或美国麻省', 波特兰: '俄勒冈州或缅因州' };
// What can stand after "in" and is no place: "how do I say what time is it in Spanish?"
const NO_PLACE = /\b(?:english|spanish|french|german|italian|portuguese|chinese|mandarin|cantonese|japanese|korean|russian|arabic|hindi|latin|dutch|greek|polish|swedish|thai|vietnamese|turkish|hebrew|january|february|march|april|may|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday|spring|summer|autumn|fall|winter|time|format|clock|military|standard|daylight)\b/i;
const NAMED = /^\p{Lu}[\p{L}'’.-]*(?:,? (?:(?:of|de|del|upon|on|la|the) )*\p{Lu}[\p{L}'’.-]*){0,3}$/u;
// "Paris, Texas" is one name, also in a list
const STATE = /^(?:alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington|west virginia|wisconsin|wyoming|ontario|england|france)$/i;

// A person or a firm can be "over there" too, and is no city
const ZH_SOMEBODY = /老板|老師|老师|经理|领导|妈|爸|爷爷|奶奶|哥哥|姐姐|弟弟|妹妹|老公|老婆|孩子|儿子|女儿|对象|朋友|同事|客户|团队|公司|单位|家里|老家|学校|医院|办公室|总部|超市|客服/;
/** In "东京和亚特兰蒂斯现在几点" the second is meant as a place, and is said when it is not known here. */
const zhPlaceMeant = (s) => /^\p{Script=Han}{2,6}$/u.test(s) && !/[我你他她它这那哪去到的几点开关会飞车]/.test(s) && !ZH_SOMEBODY.test(s);

/** One name as it was said: { city, name } | { two } | { many } | { unknown } | { old } (clocks this Node.js has wrong) | null (no name at all). */
function lookUp(said, zh) {
  const key = zh ? said : said.toLowerCase().replace(/[’]/g, "'"), two = zh ? ZH_TWO : EN_TWO;
  const found = place(key, zh) ?? (zh ? null : place(key.replace(/^the /, ''), zh));
  if (found) return reliable(found.zone) ? { city: found, name: zh ? (/[州国]$/.test(said) ? found.zh : said) : found.en.split(', ')[0] } : { old: said };
  if (Object.hasOwn(two, key)) return { two: said, which: two[key] };
  if (land(key, zh)) return { many: said };
  if (zh) return null;
  return NAMED.test(said) && !NO_PLACE.test(said) && !/^[A-Z]{2,5}$/.test(said) && said.length <= 40 ? { unknown: said } : null;
}
/** "London, Paris and Tokyo" as three; "Paris, Texas" as one. */
function listOf(text) {
  if (lookUp(text, false)?.city) return [text];
  const parts = text.split(/,? (?:and|&) /i);
  const all = parts.length > 1 || (text.split(',').length > 2) ? parts.flatMap((p) => p.split(/, ?/)) : [text];
  const out = [];
  for (const item of all.map((x) => x.trim()).filter(Boolean)) {
    const joined = out.length && `${out.at(-1)}, ${item}`;
    if (joined && (lookUp(joined, false)?.city || (STATE.test(item) && !lookUp(item, false)?.city && text.includes(joined)))) out[out.length - 1] = joined;
    else out.push(item);
  }
  return out;
}

// ---- the words ------------------------------------------------------------------------------------
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], ZH_WEEK = '日一二三四五六';
const both = (names, zh) => (names.length < 2 ? names.join('') : zh ? names.join('、') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
/** What has to be said about names that are not shown. */
function notShown(bad, left, zh) {
  const lines = bad.map((b) => (b.two ? (zh ? `${b.two}可以是${b.which}，请说清楚` : `${b.two} can be ${b.which}: say which`)
    : b.many ? (zh ? `${b.many}有几个时区，请说一个城市` : `${b.many[0].toUpperCase()}${b.many.slice(1).replace(/\bus(?=a?$)/, 'US')} has several clocks: say a city`)
      : zh ? `我不知道${b.unknown}的时间，请说一个大城市` : `I do not know the clocks of ${b.unknown}`));
  if (left.length) lines.push(zh ? `最多三个城市，没有显示${both(left, zh)}` : `Three cities at most: left out ${both(left, zh)}`);
  return lines;
}

/** The one line above the bands: it has to name all of them. */
function headLine(bad, left, zh) {
  if (bad.length + left.length < 2) return notShown(bad, left, zh)[0] ?? '';
  const names = [...bad.map((b) => b.two ?? b.many ?? b.unknown), ...left];
  return zh ? `没有显示：${names.join('、')}` : `Not shown: ${names.join(', ')}`;
}

/** The names of one question, sorted out. null: this is not for the bands (a name is no name, or its
 *  clocks are old here): then nothing is said about any of it. */
function sortOut(names, zh, meant = false) {
  const cities = [], bad = [], left = [];
  const listed = zh && meant && names.length > 1 && names.some((n) => lookUp(n, zh)?.city);
  for (const said of names) {
    const hit = lookUp(said, zh) ?? (listed && zhPlaceMeant(said) ? { unknown: said } : null);
    if (!hit || hit.old) return null;
    if (!hit.city) bad.push(hit);
    else if (cities.some((c) => c.name === hit.name)) continue;
    else if (cities.length < MOST) cities.push(hit); else left.push(hit.name);
  }
  return cities.length || bad.length ? { cities, bad, left } : null;
}

/** What the glasses need (see glasses/zones.js). */
function tool(cities, ctx, more = {}) {
  const hour = Math.floor(ctx.now / HOUR) * HOUR, reach = [hour - 3 * DAY, hour + 9 * DAY];
  const at = (zone) => clocksOf(zone, ...reach);
  return { kind: 'zones', now: ctx.now, reach, places: [{ name: '', here: true, clocks: at(ctx.zone) }, ...cities.map((c) => ({ name: c.name, clocks: at(c.city.zone) }))], head: '', answer: '', ...more };
}

const clock = (place, ms, zh, short = true) => hourText(wall(place, ms).min, zh, short);
const span = (place, [a, b], zh) => `${clock(place, a, zh)}${zh ? '到' : ' to '}${clock(place, b, zh)}`;
/** "today", "tomorrow" or a weekday, as the day is where the wearer is. */
function dayName(here, ms, now, zh) {
  const day = wall(here, ms).day, off = day - wall(here, now).day;
  if (off === 0) return zh ? '今天' : 'today';
  if (off === 1) return zh ? '明天' : 'tomorrow';
  if (off === -1) return zh ? '昨天' : 'yesterday';
  return zh ? `周${ZH_WEEK[(day + 4) % 7]}` : WEEK[(day + 4) % 7];
}

// ---- what time is it ------------------------------------------------------------------------------
/** hit: what times.mjs answered to the same sentence, or null. withHere: "here and in Tokyo" was said. */
function timeAsked(names, ctx, zh, hit, withHere = false, meant = false) {
  const got = sortOut(names, zh, meant);
  if (!got) return null;
  const { cities, bad, left } = got;
  // one city that times.mjs has understood: its words stay, the bands come with them
  if (names.length === 1 && !(withHere && cities.length && !hit)) {
    if (cities.length) return hit ? { ...hit, zones: tool(cities, ctx, { answer: hit.text }) } : null;
    return hit || !bad.length || bad[0].many ? null : { text: notShown(bad, left, zh).join('\n'), plain: true };
  }
  if (!cities.length) return { text: notShown(bad, left, zh).join('\n'), plain: true };
  const it = tool(cities, ctx), notes = notShown(bad, left, zh);
  const rows = it.places.map((p) => { const w = wall(p, ctx.now); return `${p.here ? (zh ? '这里' : 'Here') : p.name}${zh ? '：' : ': '}${hourText(w.min, zh)}${zh ? `，周${ZH_WEEK[(w.day + 4) % 7]}` : `, ${WEEK[(w.day + 4) % 7]}`}`; });
  const text = [...rows, ...notes].join('\n');
  return { text, zones: { ...it, head: headLine(bad, left, zh), answer: text, listed: true, ...(notes.length ? { must: notes } : {}) } };
}

// ---- morning, evening ... -------------------------------------------------------------------------
const PARTS = { morning: [6, 12, '早上'], noon: [12, 12, '中午'], afternoon: [12, 18, '下午'], evening: [18, 22, '晚上'], night: [22, 6, '夜里'], midnight: [0, 0, '半夜'] };
const EN_PART = { midday: 'noon' }, ZH_PART = { 早上: 'morning', 早晨: 'morning', 上午: 'morning', 中午: 'noon', 下午: 'afternoon', 傍晚: 'evening', 晚上: 'evening', 夜里: 'night', 深夜: 'night', 半夜: 'midnight', 午夜: 'midnight' };
function partAsked(name, part, ctx, zh) {
  const got = sortOut([name], zh);
  if (!got) return null;
  if (!got.cities.length) return { text: notShown(got.bad, [], zh).join('\n'), plain: true };
  const it = tool(got.cities, ctx), [here, there] = it.places, [begin, end, zhName] = PARTS[part];
  const moment = begin === end, inside = (min) => (moment ? min >= begin * 60 && min < begin * 60 + 15 : begin < end ? min >= begin * 60 && min < end * 60 : min >= begin * 60 || min < end * 60);
  const next = stretches([there], ctx.now - DAY, ctx.now + 3 * DAY, inside).find(([from, to]) => (moment ? from : to) > ctx.now);
  if (!next) return null;                                                  // a clock change that skips it: the model can explain
  const [from, to] = next, now = !moment && from <= ctx.now, city = there.name, day = dayName(here, from, ctx.now, zh);
  const Name = part[0].toUpperCase() + part.slice(1), bare = part === 'noon' || part === 'midnight';
  let lines, head;
  if (moment) {
    head = zh ? `${city}的${zhName}是这里${day}${clock(here, from, zh)}` : `${Name} in ${city}: ${clock(here, from, zh)} here, ${day}`;
    lines = [head];
  } else if (now) {
    head = zh ? `${city}现在是${zhName}：${clock(there, ctx.now, zh, false)}` : `It is ${bare ? '' : `${part} `}in ${city} now: ${clock(there, ctx.now, zh, false)}`;
    lines = [head, zh ? `到那边${clock(there, to, zh)}，也就是这里${clock(here, to, zh)}` : `Until ${clock(there, to, zh)} there, ${clock(here, to, zh)} here`];
  } else {
    head = zh ? `${city}的${zhName}：这里${day}${span(here, next, zh)}` : `${Name} in ${city}: ${span(here, next, zh)} here, ${day}`;
    lines = zh ? [`${city}的${zhName}：${span(there, next, zh)}`, `这里：${day}${span(here, next, zh)}`] : [`${Name} in ${city}: ${span(there, next, zh)}`, `Here: ${span(here, next, zh)}, ${day}`];
  }
  const text = lines.join('\n');
  return { text, zones: { ...it, head, answer: text, ...(now ? { passing: true } : { at: from }) } };
}

// ---- when to call ---------------------------------------------------------------------------------
/** A person can stand where a city does ("When can I call Mum?"): only known names, and those two places go by. */
function callAsked(names, ctx, zh, isNow) {
  if (!names.every((n) => { const hit = lookUp(n, zh); return hit && (hit.city || hit.two || hit.many); })) return null;
  const got = sortOut(names, zh);
  if (!got) return null;
  const { cities, bad, left } = got, notes = notShown(bad, left, zh);
  if (!cities.length) return { text: notes.join('\n'), plain: true };
  const it = tool(cities, ctx), [here, ...there] = it.places, [first] = nextFair(it.places, ctx.now);
  const who = both(there.map((p) => p.name), zh), rule = `${hourText(FAIR[0], zh, true)}${zh ? '到' : ' to '}${hourText(FAIR[1], zh, true)}`;
  const fair = first && first[0] <= ctx.now, theirs = (times) => there.map((p) => `${p.name}${zh ? '' : ' '}${times(p)}`).join(zh ? '，' : ', ');
  let lines;
  if (!first) lines = zh ? [`和${who}没有都合适的时间`, `（各地都在${rule}之间）`] : [`No hour suits you and ${who}`, `(${rule} on every clock)`];
  else if (fair) lines = zh ? [`${isNow ? '可以：' : ''}现在适合给${who}打电话`, `到这里${clock(here, first[1], zh)}为止`, `那边现在：${theirs((p) => clock(p, ctx.now, zh, false))}`]
    : [`${isNow ? 'Yes: now' : 'Now'} is good to call ${who}`, `Until ${clock(here, first[1], zh)} here`, `There now: ${theirs((p) => clock(p, ctx.now, zh, false))}`];
  else {
    const day = dayName(here, first[0], ctx.now, zh);
    lines = zh ? [...(isNow ? [`现在不太合适：${theirs((p) => clock(p, ctx.now, zh, false))}`] : []), `适合给${who}打电话：这里${day}${span(here, first, zh)}`, `那边：${theirs((p) => span(p, first, zh))}`]
      : [...(isNow ? [`Not now: ${theirs((p) => clock(p, ctx.now, zh, false))}`] : []), `Call ${who}: ${span(here, first, zh)} here, ${day}`, `There: ${theirs((p) => span(p, first, zh))}`];
  }
  const text = [...lines, ...notes].join('\n');
  // what the line above the bands, or else the words alone, has to say: the yes or no to "can I call now", why no hour
  // suits, and what is not shown
  const must = [...(!first ? lines : isNow ? [lines[0]] : []), ...notes];
  return { text, zones: { ...it, head: headLine(bad, left, zh) || (first && !isNow ? '' : lines[0]), answer: text, ...(must.length ? { must } : {}), ...(first && !fair && !isNow ? { at: first[0] } : {}) } };
}

// ---- the sentences --------------------------------------------------------------------------------
const TIME = /^(?:what time is it|what's the time|what is the time|what time it is|what the time is|the time|the current time|current time|what is the current time|what's the current time|what is the local time|what's the local time|time)(?: right now| now| at the moment| currently| today)? (?:(?:over )?(?:in|at) |(?=here and ))(.+?)(?: right now| now| at the moment| currently| today)?$/i;
// a heading like "Time in Range" is not a question about a city that is not known
const BARE = /^(?:the )?(?:current )?time /i;
const PART = '(morning|noon|midday|afternoon|evening|night|midnight)';
const PART_ASKED = [
  new RegExp(`^(?:when|what time) (?:is it|will it be|does it get|it is|it's|it will be) (?:the )?${PART} (?:over )?(?:in|at) (.+)$`, 'i'),
  new RegExp(`^(?:when|what time) does (?:the )?${PART} (?:start|begin) (?:in|at) (.+)$`, 'i'),
];
const SOMEBODY = /^(?:(?:someone|somebody|people|a friend|my [a-z]+) (?:in|over in) )/i;
const CALL_ASKED = [
  /^(?:when|what time|what hour)(?: is|'s| would be)? (?:a |the )?(?:good|best|better) (?:time|hour) (?:to|for me to|for us to) (?:call|phone|ring) (.+)$/i,
  /^(?:what(?: is|'s)|when(?: is|'s)) (?:a |the )?(?:good|best|better) (?:time|hour) (?:to|for me to|for us to) (?:call|phone|ring) (.+)$/i,
  /^(?:when|what time) (?:can|should|could) (?:i|we) (?:call|phone|ring) (.+)$/i,
  /^(?:a )?(?:good|best) time to (?:call|phone|ring) (.+)$/i,
];
const CALL_NOW = /^is (?:it|now) (?:a )?(?:good|bad) (?:time|hour) (?:now )?to (?:call|phone|ring) (.+?)(?: now| right now)?$/i;
const CAN_CALL_NOW = /^(?:can|should|could) (?:i|we) (?:call|phone|ring) (.+?) (?:right )?now$/i;

/** An English sentence without its lead-in ("can you tell me"), as written. ctx: { now, zone }.
 *  { text, zones?, plain? } like an answer of workOut, or null. */
export function bandsEn(s, ctx, hit = null) {
  if (!reliable(ctx.zone)) return null;
  let m;
  for (const re of PART_ASKED) if ((m = s.match(re))) return partAsked(m[2].replace(/ (?:today|tomorrow)$/i, ''), EN_PART[m[1].toLowerCase()] ?? m[1].toLowerCase(), ctx, false);
  const called = (who) => listOf(who.replace(SOMEBODY, '').replace(/ (?:today|tomorrow|from here)$/i, ''));
  if ((m = s.match(CALL_NOW) ?? s.match(CAN_CALL_NOW))) return callAsked(called(m[1]), ctx, false, true);
  for (const re of CALL_ASKED) if ((m = s.match(re))) return callAsked(called(m[1]), ctx, false, false);
  if ((m = s.match(TIME))) {
    const names = listOf(m[1].replace(/^here and /i, '')).map((n) => n.replace(/^(?:in|at) /i, '')).filter((n) => !/^here$/i.test(n));
    if (BARE.test(s) && !names.some((n) => { const got = lookUp(n, false); return got && !got.unknown; })) return null;
    return names.length ? timeAsked(names, ctx, false, hit, /^here and /i.test(m[1])) : null;
  }
  // "Tokyo time": only with a name that times.mjs has understood
  if (hit && (m = s.match(/^(?:the )?(.+?) time$/i))) return timeAsked([m[1]], ctx, false, hit);
  return null;
}

const ZH_PARTS = '(早上|早晨|上午|中午|下午|傍晚|晚上|夜里|深夜|半夜|午夜)';
const ZH_PART_ASKED = [
  new RegExp(`^(?<p>.+?)(?:那边|那里)?(?:什么时候|几点)(?:是|才是|到|才到)?${ZH_PARTS}(?:了)?$`),
  new RegExp(`^(?:什么时候|几点)(?<p>.+?)(?:那边|那里)?(?:是|到)${ZH_PARTS}(?:了)?$`),
  new RegExp(`^(?<p>.+?)(?:那边)?的${ZH_PARTS}是?(?:这里|这边|我这里|我们这里)?(?:的)?(?:几点|什么时候)$`),
];
const ZH_CALL_ASKED = [
  /^(?:我|我们)?(?:什么时候|几点)(?:可以|能|适合|方便)?给(?<p>.+?)打电话(?:比较|最)?(?:合适|好|方便)?$/,
  /^(?:我|我们)?(?:什么时候|几点)(?:可以|能|适合|方便)?(?:打电话给|打给)(?<p>.+?)(?:比较|最)?(?:合适|好|方便)?$/,
  /^(?:我|我们)?给(?<p>.+?)打电话(?:什么时候|几点)(?:比较|最)?(?:合适|好|方便)?$/,
];
const ZH_CALL_NOW = /^现在(?:(?:适合|方便|可以)给(?<p>.+?)打电话吗?|给(?<q>.+?)打电话(?:合适|方便|好|可以|行)吗)$/;
const ZH_TIME = [
  /^(?:现在|此刻|目前)?(?:在)?(?<p>.+?)(?:现在)?(?:分别|各自)?(?:是)?(?:几点(?:钟|几分)?|什么时间|几时)(?:了)?$/,
  /^(?<p>.+?)现在(?:的)?时间(?:是多少)?$/,
  /^现在(?<p>.+?)(?:的)?时间(?:是多少)?$/,
];
const zhName = (s) => s.replace(/(?:现在)?(?:那边|那里|当地)?(?:的)?(?:人|同事|朋友)?(?:现在)?(?:的)?(?:时间)?$/, '').replace(/^(?:这里|这边)(?:和|跟)/, '');
const zhList = (s) => s.split(/和|跟|与|、|,|还有/).map(zhName).filter((n) => n && !/^(?:这里|这边|我这里)$/.test(n));

/** A Chinese sentence (simplified, without spaces). */
export function bandsZh(s, ctx, hit = null) {
  if (!reliable(ctx.zone)) return null;
  let m;
  for (const re of ZH_PART_ASKED) if ((m = s.match(re))) return partAsked(zhName(m.groups.p), ZH_PART[m[2]], ctx, true);
  if ((m = s.match(ZH_CALL_NOW))) return callAsked(zhList(m.groups.p ?? m.groups.q), ctx, true, true);
  for (const re of ZH_CALL_ASKED) if ((m = s.match(re))) return callAsked(zhList(m.groups.p), ctx, true, false);
  for (const re of ZH_TIME) {
    if (!(m = s.match(re))) continue;
    const names = zhList(m.groups.p);
    if (!names.length) return null;
    // only "X那边现在几点" says that X is a place: then one that is not known here is said
    const there = /^(?<x>[^我你他她它这那哪]{2,8})(?:那边|那里)(?:现在)?(?:是)?几点(?:钟)?(?:了)?$/.exec(s);
    if (there && names.length === 1 && !hit && !lookUp(names[0], true) && !ZH_SOMEBODY.test(names[0])) return { text: notShown([{ unknown: names[0] }], [], true).join('\n'), plain: true };
    return timeAsked(names, ctx, true, hit, /^(?:现在)?(?:这里|这边)(?:和|跟)/.test(m.groups.p), s.includes('现在'));
  }
  return null;
}
