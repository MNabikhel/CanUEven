// Several reminders or timers in one sentence: "remind me at two to call Sam and at four to lock up",
// "remind me I've got Henderson at nine fifteen and Kapoor at eleven". Each part is read by timers.mjs as if
// it had been said by itself (one). All are set, or none, and then the part that was not understood is named.
//
//   { kind: 'timer', do: 'several', items: [{ part, asked }] }    asked: what one() made of that part
//   { kind: 'timer', do: 'unclear', part }
//
// A reminder whose words merely hold "and" or a number stays one: a new one starts only where the next
// part has a time of its own.
import { isChinese } from '../lib.mjs';
import { lengthOfTime, tidy, bare, bareZh, NUMBER } from './said.mjs';
import { T, ZH_HOUR } from './hours.mjs';

const unclear = (part) => ({ kind: 'timer', do: 'unclear', part: tidy(part) });
/** Every part through one(): all of them, or the first that is not understood. */
function all(parts, one) {
  const items = [];
  for (const { part, as } of parts) {
    const asked = as && one(as);
    if (!asked || !['clock', 'start', 'far'].includes(asked.do) || asked.timers) return unclear(part);
    items.push({ part: tidy(part), asked });
  }
  return { kind: 'timer', do: 'several', items };
}

// ---- English --------------------------------------------------------------------------
const AT = `(?:at|by) (?:${T.replace(/\?<\w+>/g, '?:')})(?![\\w'])(?! (?:of|point|stage|go)\\b)`;
const IN = `in (?:about )?(?:${NUMBER})(?: and a (?:half|quarter))?(?:[ -](?:hours?|hrs?|minutes?|mins?|seconds?|secs?))?(?: and a (?:half|quarter))?(?![\\w'])`;
// a time nobody can set a clock by: it starts a part all the same, so that the part is named
const VAGUE = '(?:(?:at )?(?:lunch(?: ?time)?|tea ?time|closing(?: time)?)|after (?:lunch|tea|work)|in a (?:bit|while)|later)(?=,? (?:to)\\b|$)';
const WHEN = `(?:${AT}|${IN}|${VAGUE})`;
const BETWEEN = '(?:\\s*[,;.]\\s*(?:(?:and|then|also|plus)\\b[\\s,]*)*|\\s+(?:(?:and|then|also|plus)\\b[\\s,]*)+)';
const HEAD = /^(?:remind me|(?:set|make|add|create)(?: me)?(?: up)?(?: (?:two|three|four|some|a|another|the))? reminders?(?: for)?)\b[\s,:]*/i;
const rx = (s) => new RegExp(s, 'i');
// "... the shop opens at nine and closes at five" is one thing to be told
const GOES_ON = /^(?:(?:it |he |she |they )?(?:opens|closes|ends|finishes|starts|leaves|is|are|was|runs)\b|(?:again|back)\b)/i;
// "to take my tablets at 1 pm and again at 9 pm" is to be told twice; "the shop opens at nine and again at two" once
const TWICE = rx(`^again,? (?=${WHEN}$)`), OF_ITSELF = /\b(?:opens|closes|ends|finishes|starts|leaves|is|are|was|runs|goes|comes|rings|if|whether|that|when)\b/i;
// "at 1 pm, 5 pm and 9 pm": every one is a time to be told at. Only where the sentence begins or ends with them: "to book the 4 pm and 6 pm slots" is what to be told
const PM = '\\d{1,2}(?:[:.]\\d\\d)? ?[ap]\\.?m\\b\\.?', TIMES = `(?:at|by) ${PM}(?:(?: and|,(?: and)?) (?:again )?(?:at |by )?${PM})+`;
// in front, "and" stands before the last one: in "at 6 pm, 7 pm dinner with Anna" the second time belongs to what is to be told
const TIMES_FIRST = `(?:at|by) ${PM}(?:(?: and|,(?: and)?) (?:again )?(?:at |by )?${PM})*,? and (?:again )?(?:at |by )?${PM}`;
const everyAt = (times) => times.replace(/(?: and|,(?: and)?) (?=\d)/gi, ' and at ');
const named = (s) => tidy(s).replace(/^(?:that )?(?:(?:i've|i have|we've|we have)(?: got)?|there's|there is) /i, '').replace(/^(?:to|about) /i, '');

/** "in twenty", after "in ten minutes": minutes as well. */
function inUnit(when, before) {
  if (!/^in /i.test(when) || lengthOfTime(when)) return when;
  const unit = before.match(/(hour|hr|minute|min|second|sec)s?\b/i)?.[1];
  return unit ? `${when} ${unit}s` : when;
}
const sentence = (when, what) => `remind me ${when}${what ? ` to ${what}` : ''}`;

function reminders(s, one) {
  const front = s.match(rx(`^(${AT}|${IN}),? (?:please )?remind me\\b[\\s,]*`));
  const head = front ? null : s.match(HEAD);
  if (!front && !head) return null;
  const rest = front ? `${front[1]} ${s.slice(front[0].length)}` : s.slice(head[0].length);
  if (/^(?:what|why|how|who|where|which|if|whether)\b/i.test(rest)) return null;
  return rx(`^(?:(?:today|tonight|tomorrow)[ ,]+)?${WHEN}`).test(rest) ? timeFirst(rest.replace(rx(`^(?:(?:today|tonight|tomorrow)[ ,]+)?${TIMES_FIRST}`), everyAt), one) : timeLast(rest, one);
}
/** "at two to call Sam and at four to lock up" */
function timeFirst(rest, one) {
  const pieces = rest.split(rx(`${BETWEEN}(?:remind me (?:again )?)?(?:again )?(?=${WHEN})`));
  if (pieces.length < 2) return null;
  let unit = '', day = '';
  const read = pieces.map((piece) => {
    const got = piece.match(rx(`^((?:(?:today|tonight|tomorrow)[ ,]+)?)(${WHEN})[\\s,]*(?:(?:please )?remind me )?(?:(?:to|about)\\b)?[\\s,]*(.*)$`));
    const when = inUnit(got[2], unit);
    if (lengthOfTime(when)) unit = when;
    // "tomorrow at 1 pm and 9 pm": both are tomorrow, none rings tonight
    day = got[1] || (/^tomorrow/i.test(day) ? day : '');
    return { part: piece, day, when, what: tidy(got[3]) };
  });
  // "at two and at four to take the tablets": the words are for both
  for (let i = read.length - 2; i >= 0; i--) read[i].what ||= read[i + 1].what;
  // "at three to take my pills and again at nine": the same once more
  for (let i = 1; i < read.length; i++) read[i].what ||= read[i - 1].what;
  return all(read.map((r) => ({ part: r.part, as: /^(?:or|and)\b/i.test(r.what) ? '' : sentence(`${r.day}${r.when}`, r.what) })), one);
}
/** "I've got Henderson at nine fifteen, Kapoor at eleven and the Blue Anchor at half one" */
function timeLast(rest, one) {
  const twice = /^to /i.test(rest) && !OF_ITSELF.test(rest);
  const pieces = (twice ? rest.replace(rx(`${TIMES}$`), everyAt) : rest).split(rx(`(?<=\\b${WHEN})${BETWEEN}`)).map((p) => (twice ? p.replace(TWICE, '') : p));
  if (pieces.length < 2 || pieces.slice(1).some((p) => GOES_ON.test(p))) return null;
  let unit = '', what = '';
  const read = pieces.map((piece) => {
    const got = piece.match(rx(`^(.*?)(?:^|[\\s,]+)(${WHEN})$`));
    if (!got) return { part: piece, as: '' };
    const when = inUnit(got[2], unit);
    if (lengthOfTime(when)) unit = when;
    what = named(got[1]) || what;
    // a time of day keeps the words before it: timers.mjs takes it off the end
    return { part: piece, as: /^in /i.test(when) ? sentence(when, what) : `remind me ${what} ${when}` };
  });
  // one time, and then more words: that is one reminder
  return read.length === 2 && !read[1].as ? null : all(read, one);
}

/** "timers for pasta nine minutes and eggs": where the whole sentence is understood, talk/timer.mjs does it. */
function timersShort(s) {
  const got = s.match(/^(?:(?:set|start|run|give me|make)(?: me)? )?(?:(?:two|three|four) )?timers[\s,:]+(?:for )?(.+)$/i);
  if (!got) return null;
  const pieces = got[1].split(/\s*(?:,\s*and\b|,|\band\b|\bplus\b)\s*/i).map(tidy).filter(Boolean);
  const numbered = (p) => Boolean(lengthOfTime(p)) || rx(`\\b(?:${NUMBER.replace('|an?|', '|')})(?![\\w'])`).test(p);
  const first = pieces.findIndex(numbered);
  if (pieces.length < 2 || first < 0) return null;
  // "pasta, nine minutes": the name, then its length
  const bad = pieces.find((p, i) => i > first && !numbered(p) && !(i + 1 < pieces.length && lengthOfTime(pieces[i + 1])?.from === 0));
  return bad ? unclear(bad) : null;
}

// ---- Chinese --------------------------------------------------------------------------
const ZH_AT = `(?:今天|今晚)?(?:${ZH_HOUR.replace(/\?<\w+>/g, '?:')})`;
const ZH_IN = '(?:过)?(?:半个?|[\\d一二两三四五六七八九十]{1,3}个?半?)(?:小时|钟头|分钟|秒钟?)(?:半)?(?:后|之后|以后)';
// 一点 is also "a bit"
const ZH_WHEN = `(?!一点(?![钟半一三去开打给接拿取交买做看回到上下提叫锁关]))(?:${ZH_AT}|${ZH_IN})`;
const ZH_BETWEEN = '(?:\\s*[，,、；;。]\\s*(?:(?:然后|还有|另外|并且?|再)[，,]?)*|\\s*(?:然后|还有|另外|并且|和|再))';
const ZH_REMIND = '(?:(?:再)?(?:提醒|叫)我(?:一下)?)';

function zhReminders(said, one) {
  // "下午两点和四点提醒我喝水": the times before the verb
  const s = said.replace(new RegExp(`^(${ZH_WHEN}(?:和${ZH_WHEN})+)(${ZH_REMIND})`, 'u'), '$2$1');
  const head = s.match(new RegExp(`^(?:(?:记得|别忘了)[，,]?)?(?:${ZH_REMIND}|(?=${ZH_WHEN}${ZH_REMIND}))[，,:：\\s]*`, 'u'));
  if (!head) return null;
  const rest = s.slice(head[0].length);
  if (new RegExp(`^${ZH_WHEN}`, 'u').test(rest)) {
    const pieces = rest.split(new RegExp(`${ZH_BETWEEN}(?=${ZH_REMIND}?${ZH_WHEN})`, 'u'));
    if (pieces.length < 2) return null;
    const read = pieces.map((piece) => {
      const got = piece.match(new RegExp(`^${ZH_REMIND}?(${ZH_WHEN})${ZH_REMIND}?(.*)$`, 'u'));
      return { part: piece, when: got[1], what: tidy(got[2]) };
    });
    for (let i = read.length - 2; i >= 0; i--) read[i].what ||= read[i + 1].what;
    // "下午两点和四点": both in the afternoon
    for (let i = 1; i < read.length; i++) if (read[i - 1].when.startsWith('下午') && /^[\d一二两三四五六七八九十]/u.test(read[i].when)) read[i].when = `下午${read[i].when}`;
    return all(read.map((r) => ({ part: r.part, as: `提醒我${r.when}${r.what}` })), one);
  }
  const pieces = rest.split(new RegExp(`(?<=${ZH_AT})${ZH_BETWEEN}`, 'u'));
  if (pieces.length < 2) return null;
  const read = pieces.map((piece) => {
    const got = piece.match(new RegExp(`^(.*?)(${ZH_AT})$`, 'u'));
    return { part: piece, as: got && tidy(got[1]) ? `提醒我${got[2]}${tidy(got[1])}` : '' };
  });
  return read.length === 2 && !read[1].as ? null : all(read, one);
}

/** "计时器：煮面九分钟，煮蛋六分钟", "面九分钟，蛋六分钟计时" */
function zhTimers(s) {
  const word = '(?:计时器?|定时器?|倒计时)';
  const got = s.match(new RegExp(`^(?:(?:设定|设置?|定|开|来|开始)?(?:[两二三四几]个)?${word}[，,:：\\s]*)(.+)$`, 'u')) ?? s.match(new RegExp(`^(.+?)[，,\\s]*(?:分别)?${word}$`, 'u'));
  if (!got) return null;
  const pieces = got[1].split(/\s*(?:[，,、；;]|然后|还有|和)\s*/u).filter(Boolean);
  if (pieces.length < 2) return null;
  const minutes = pieces.some((p) => /分/u.test(p));
  const read = pieces.map((piece) => {
    let p = piece, t = lengthOfTime(p);
    // "蛋六", after "面九分钟"
    if (!t && minutes && /[\d一二两三四五六七八九十]$/u.test(p)) { p = `${p}分钟`; t = lengthOfTime(p); }
    if (!t) return { part: piece };
    const name = tidy(`${p.slice(0, t.from)}${p.slice(t.to)}`.replace(/^一个|^的|的$/gu, ''));
    return { part: piece, seconds: t.seconds, label: name };
  });
  if (!read.some((r) => r.seconds)) return null;
  const bad = read.find((r) => !r.seconds || [...r.label].length > 10);
  return bad ? unclear(bad.part) : { kind: 'timer', do: 'start', timers: read.map(({ seconds, label }) => ({ seconds, label })) };
}

/** Several in one sentence, or null. said: without the "um"s (timers.mjs). one(sentence): what timers.mjs makes of it. */
export function severalRequest(said, one) {
  if (isChinese(said)) { const { s } = bareZh(said); return zhReminders(s, one) ?? zhTimers(s); }
  const s = bare(said).replace(/^(?:don't forget to|remember to) (?=remind me\b)/i, '');
  return reminders(s, one) ?? timersShort(s);
}
