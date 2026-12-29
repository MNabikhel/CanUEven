// The calendar: "how does Wednesday look?", "where do I need to be next", "周三忙不忙". The day is taken out of the
// sentence first, wherever it stands, and what is left has to be a question about the wearer's own time, from its
// first word to its last: "what do I have" is one, "what do I have to pay" is not. Then it is said again in the plain
// words of features/connect.mjs, which looks after Work IQ and after no calendar being there. For a sentence without
// "meeting" or "calendar" in it these are words that connect.mjs leaves to the model when none is connected.
import { WHEN, ZH_WHEN, daysOf } from '../features/connect.mjs';

const words = (list) => `(?:${list.join('|')})`;
// a correction between two days: the later one is meant
const CORRECTS = /\b(?:no|nope|sorry|wait|mean|meant|rather|not|actually|oops|make that|or no)\b|不对|不是|不，|应该|说错|错了|我是说/u;

// ---- English --------------------------------------------------------------------------------
const PARTS = { morning: 'morning', forenoon: 'morning', afternoon: 'afternoon', lunchtime: 'afternoon', 'lunch time': 'afternoon', lunch: 'afternoon', noon: 'afternoon', midday: 'afternoon', arvo: 'afternoon', evening: 'evening', night: 'evening', 'after work': 'evening' };
const PART = words(Object.keys(PARTS)), WEEKDAY = '(?:mon|tues|wednes|thurs|fri|satur|sun)day';
const NTHS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth'];
const NTH = `(?:(twenty|thirty)[ -])?(${NTHS.join('|')}|thirtieth)`, MONTH = '(?:january|february|march|april|may|june|july|august|september|october|november|december)';
const nth = (ten, one) => `${({ twenty: 20, thirty: 30 }[ten] ?? 0) + (one === 'thirtieth' ? 30 : NTHS.indexOf(one) + 1)}th`;
const PLAIN = [
  [/\b(what|when|where|who|how|that|it|there|time)'s\b/g, '$1 is'], [/\b(what|when|where|who|i|we)'ve\b/g, '$1 have'], [/\bi'm\b/g, 'i am'], [/\b(what|who|when)'re\b/g, '$1 are'], [/\bwhatcha\b/g, 'what do i'],
  [/\b(\w+in)'(?!\w)/g, '$1g'], [/\b(?:gotta|got to)\b/g, 'have to'], [/\bgonna\b/g, 'going to'], [/\bdo i got\b/g, 'do i have'], [/\bhave it got\b/g, 'have i got'], [/([a-z])'s\b/g, '$1'], [/\bo'clock\b/g, ''],
  [/\b(?:tmrw?|tomorow|tommorow|tomorrows)\b/g, 'tomorrow'], [/\b(?:the |on )*(?:day )?after tomorrow\b/g, 'the day after tomorrow'],
  [new RegExp(`\\bnext week(?: on)? (${WEEKDAY})\\b|\\b(${WEEKDAY}) (?:of |in )?next week\\b`, 'g'), (m, a, b) => `${a ?? b} next week`],
  [/\b(?:this |the |my )?(?:next|coming|upcoming) weekend\b/g, 'this weekend'], [/\b(?:this |the )?(?:coming|upcoming) (?=\w+day\b)/g, ''], [/\b(?:later|the rest of|rest of) this week\b/g, 'this week'],
  [new RegExp(`\\b(${MONTH}) (?:the )?${NTH}\\b`, 'g'), (m, month, ten, one) => `${month} ${nth(ten, one)}`], [new RegExp(`\\bthe ${NTH}(?= of ${MONTH})`, 'g'), (m, ten, one) => `the ${nth(ten, one)}`],
  [/\b(?:before|after) (?:lunch|work|dinner|breakfast|school)\b(?=.)/g, ''],
  [new RegExp(`\\bon the ${NTH}\\b(?! \\w+ing)`, 'g'), (m, ten, one) => `on the ${nth(ten, one)}`],
  [/\bany chance(?: that)? (i|we) (am|are|have)\b/g, (m, i, b) => (b === 'have' ? `do ${i} have` : `${b} ${i}`)],
  // asked in the middle of another sentence: "check whether I am free"
  [/\b(check(?:ing)?|see|know|tell|look|find out|wonder|wondering)( me)?(?: whether| if) (i|we) (am|are|have)\b/g, (m, v, me, i, b) => (b === 'have' ? `, do ${i} have` : `, ${b} ${i}`)],
];
const NUM = '(?:\\d{1,2}(?:[:.]\\d\\d)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?: (?:thirty|fifteen|forty[- ]five))?(?: ?(?:[ap]\\.? ?m\\b\\.?))?';
const CLOCK = new RegExp(`\\b(?:between|from|at|around|after|before|about|by|like) (?:about |around )?${NUM}(?: ?(?:and|to|till|until|-) ?${NUM})?(?![\\w:])(?! (?:hours?|minutes?|days?|weeks?|people|years?))`, 'g');
const DAY = new RegExp(`(?<!\\b(?:last|past|every|each|before|by|until|till|since|than|good|black|after) (?:the )?)\\b(?:(?:on|for|in|at|during|over|of|my|our|the|whole|entire|all) )*(${WHEN})\\b(?:,?(?: in| at| during| over| for)?(?: the)?(?: early| late)? (${PART})\\b)?`, 'gi');
const CAL = '(?:calendar|agenda|schedule|diary|planner|itinerary)', MEET = '(?:meetings?|appointments?|calls?|commitments?|engagements?|bookings?|obligations?)';
const VISIT = '(?:dentist|doctor|gp|vet|hairdresser|barber|class|lesson|lunch|dinner|party|date|interview|exam|flight|training|rehearsal)', FULL = '(?:free|busy|available|full|empty|clear|packed|booked(?: up| out| in| solid)?|occupied|taken|blocked|open|quiet|light|off)';
const TIME = '(?:time|space|room|gaps?|slots?|openings?|windows?|availability|capacity)';
const whole = (...p) => new RegExp(`^(?:${p.join('|')})$`);
/** The words such a question is made of. With any other word in it, it is about something else: "what do I have to pay in March". */
const OUR_WORD = whole(words([CAL, MEET, VISIT, FULL, TIME, 'what', 'which', 'when', 'where', 'who', 'whom', 'how', 'many', 'much', 'is', 'are', 'am', 'was', 'do', 'does', 'did', 'will', 'would', 'have', 'has', 'got', 'having', 'i', 'we', 'my', 'our', 'me', 'us', 'there', 'it', 'that', 'the', 'an?', 'any', 'some', 'anything', 'something', 'nothing', 'anywhere', 'somewhere', 'anyone', 'anybody', 'someone', 'important', 'else', 'more', 'other', 'others', 'another', 'plans?', 'planned', 'scheduled', 'arranged',
  'lined', 'set', 'double', 'things?', 'stuff', 'lots?', 'loads', 'of', 'books?', 'cards', 'plate', 'on', 'in', 'at', 'for', 'with', 'up', 'to', 'be', 'being', 'been', 'go', 'going', 'doing', 'happening', 'coming', 'look', 'looks', 'looking', 'like', 'seeing', 'meeting', 'attend', 'supposed', 'meant', 'expected', 'due', 'need', 'all', 'around', 'about', 'or', 'not', 'left', 'spare', 'whole', 'day', 'week', 'first', 'last', 'start', 'starts', 'end', 'finish', 'begin', 'completely', 'totally', 'still', 'pretty', 'very', 'bit', 'kind', 'and', 'solid', 'out']));
const ours = (p) => p !== '' && p.split(' ').every((w) => OUR_WORD.test(w));
const OF_MINE = new RegExp(`\\b(?:i|we|my|our|me|us|${CAL}|meetings?|appointments?)\\b`), CLEAR = new RegExp(`\\b(?:${CAL}|meetings?|appointments?)\\b`);
const TOPIC = new RegExp(`\\b(?:have|has|got|having|on|plans?|planned|scheduled|arranged|doing|up to|going|happening|looks?|looking|about|around|to be|seeing|start|finish|begin|${CAL}|${MEET}|${VISIT}|${FULL}|${TIME})\\b`);
const ASKING = new RegExp(`^(?:(?:i|we) (?:got|have) any(?:thing)?|what|which|when|where|who|whom|how|is|are|am|do|does|did|has|will|would|any|anything|(?:have|got) (?:i|we|any|anything|something|plans|stuff|an?|lots|loads)|(?:my |our |the )?(?:whole |full )?(?:${CAL}|${MEET}|plans?|availability)$)|\\b(?:what|which ${MEET}|or not|or)$`);
// made of the same words, and yet: "how do I plan my week", "what do I have to do" (that is a to-do list), "how do I look", "how much do I have left", "what day is it"
const NOT = new RegExp(`^how (?:do|does|did|would|will) (?:i|we)\\b|^what (?:do i|i|do we) (?:have|need|got) to do\\b|^what is there.* to do$|\\bi look\\b|\\bhow much (?!${TIME})|\\bwhat day\\b|\\bday is\\b|\\btime is it$|^have an?\\b|^(?:who|what|how) (?:am|are) (?:i|we)$|\\bi be\\b|\\bhave for ${VISIT}|^what do (?:i|we) do\\b|^how was\\b`);
const NOBODYS = whole(`(?:what|anything|is anything|is there anything|is there something|nothing)(?: else)?(?: is)?(?: ${words(['on', 'planned', 'scheduled', 'booked', 'arranged', 'the plan', 'or not'])})+`, `anything important`, `(?:got )?any (?:plans?|calls?)(?: ${words(['on', 'planned', 'at all', 'yet'])})*`, `got (?:an? lot|lots|loads|much|anything|something|stuff)(?: ${words(['on', 'planned', 'going on', 'happening'])})*`, `is an? ${FULL} (?:day|week)`,
  `(?:is|will|would)(?: my)?(?: ${words(['still', 'completely', 'totally', 'pretty', 'looking', 'the', 'whole', 'day', 'be'])})* ${FULL}(?: or(?: not| ${FULL}| )?)?`, `(?:how|what) (?:does|do|is) (?:it )?(?:look|looks|looking)(?: like)?`, `how (?:${FULL}) is`);
// said in a part of its own, about the day that was named before
const THEN = /^(?:have i(?: got)?|do i have) (?:something|anything)(?: on| planned)*$|^what have i(?: got)$|^any (?:meetings|appointments|plans)$/;
const FREETIME = `(?:(?:am i|are we)(?: (?:completely|totally|still|all|even|double))* (?:${FULL}|about|around|tied up|doing (?:anything|something)|up to (?:anything|something))|i free(?= or)|(?:do|would|will) (?:i|we) (?:have|got)(?: got)?(?: (?:any|some|enough|an?|free|spare|open|empty|bit of))* ${TIME}|have i(?: got)?(?: (?:any|some|enough|an?|free|spare|open|empty))* ${TIME})`;
// and what may follow: "do I have time for a coffee"
const SPARE_END = new RegExp(`(?:^| )${FREETIME}(?: (?:free|open|left|at all|that day|or(?: not)?))*(?: or (?!not)[\\w' ]{2,50}| (?:for|to) (?!be\\b)[\\w' ]{2,50})?$`), ABOUT_WORDS = /\b(?:how|what|why|says?|said|mean|means|translate|write|spell|reply|answer)\b/;
const FIT = /^(?:squeeze|fit) (?:in [\w ]{2,40}|[\w ]{2,30} in)$/;
// "does that work for me?": loosen() took the "for me" away
const SUITS = /^(?:does|do|would|will|is)(?: (?:that|it))? (?:work|suit|fit|ok|okay|good|fine|possible|convenient)(?:(?: for)? me)?$/;
// the next one: the same words and these
const NEXT_WORDS = /\b(?:next|soon|then|coming|after|this|long|until|till|before|starts?|begins?|leave|see|meet|talking|one|stop|headed|heading|off|must|should|comes)\b/g;
const isNext = (p) => {
  if (!/\bnext\b|\bcoming up\b|\bsoon\b|\b(?:be|leave)(?: somewhere)?$/.test(p) || NOT.test(p) || /\b(?:do|go) next\b/.test(p.replace(/\b(?:need|have|supposed|meant|expected|due) (?:to )?go next\b/, '')) || (/\bshould\b/.test(p) && !/\bbe\b/.test(p))) return false;
  const rest = p.replace(NEXT_WORDS, ' ').replace(/ {2,}/g, ' ').trim();
  if (rest && !ours(rest)) return false;
  if (new RegExp(`\\bnext ${MEET}\\b|\\b${MEET}\\b.*\\b(?:next|coming up|soon)$|\\bnext\\b.*\\b${CAL}\\b`).test(p) || /\bnext thing (?:for me|i|that i)\b|\bmy next (?:thing|stop)\b|^what is (?:the )?next thing$|^what is coming up next$/.test(p)) return !/^i\b/.test(p);
  return /\b(?:i|we|me)\b/.test(p) && !/^(?:i|we)\b/.test(p) && /\bnext\b|\bcoming up\b|\bsomewhere\b|\bsoon\b|\bleave$/.test(p) && /\b(?:be|go|going|headed|heading|off|see|seeing|meet|meeting|talking|have|got|having|on|due|doing|leave|for me|coming)\b/.test(p);
};
const NOISE = /\b(?:actually|really|exactly|again|just|already|also|then|so|and|but|well|maybe|please|even|by any chance|currently|basically|ok|okay|honestly|now|yes|no|sorry|wait|thanks|thank you|hey|quickly|ah|leh|lah|lor|eh|like (?=what))\b/g;
const LOOK = /^(?:(?:can|could|would) you |i (?:want|need) to |let me )?(?:(?:tell|show|give|read|check|see|look (?:up|at|in|into)|have a (?:quick )?look(?: at)?|know|pull up|open|find out|view|remind|go through|run|walk|talk|take)(?: me| out| up)?(?: (?:through|know|to me|about))*) (?=\w)/;
const tidy = (p) => p.replace(NOISE, ' ').replace(/ {2,}/g, ' ').trim().replace(LOOK, '').trim();
const MORE = /^(?:(?:and|or|then|now|so|ok|okay|what|how|about|is|for|it|like|too|instead|also|again|does|do|look|looking|show|check|see|me|anything|on|same|happening|the|whole|day|lay|leh|please|thanks|next|any|better|worse|as|well|perhaps|let|us|busy|free|full)(?: |$))*$/;

/** The days in a sentence: { s: the sentence with @ for each, days: [{ when, at }], }. */
function daysIn(s) {
  const days = [];
  const out = s.replace(DAY, (m, when, part, at) => { days.push({ when: `${when.replace(/^(?:on|at) /, '')}${part && !new RegExp(PART).test(when) ? ` ${PARTS[part]}` : ''}`, at, to: at + m.length }); return ` @ `; });
  return { s: out, days };
}
function theDay(s, days) {
  const meant = days.filter((d) => !/(?:\bnot |不是|不要)$/u.test(s.slice(0, d.at)));                   // "not today, tomorrow evening"
  if (meant.length && meant.length < days.length) return meant.at(-1).when;
  if (days.length < 2) return days[0]?.when ?? '';
  for (let i = days.length - 1; i > 0; i--) if (CORRECTS.test(s.slice(days[i - 1].to, days[i].at))) return days[i].when;
  return days[0].when;
}
/** "The day after" and "in the evening", said after an answer about a day; '' when it is neither. */
function besides(s, zh, was = '') {
  const part = zh ? s.match(/^(?:那|那么|和|那天)*(早上|上午|中午|下午|晚上)呢?$/u)?.[1] : s.match(new RegExp(`^(?:(?:and|what about|how about|then) )*(?:(?:in|at) )?(?:the |that )?(${PART})$`))?.[1];
  const { from, days } = daysOf(was) ?? { days: 1 }, one = days === 1;
  if (part && one) { const day = was.replace(new RegExp(` ${PART}$|(?:早上|上午|中午|下午|晚上)$`, 'u'), '').replace(/^(?:tonight|this \w+|今晚)$/, ''); return zh ? `${day || '今天'}${part}` : `${day || 'today'}`.replace(/^(?:later )?today$/, 'this') + ` ${PARTS[part]}`; }
  if (!zh && /^(?:(?:and|what about|how about|then) )*the (?:following week|week after(?: that)?)$/.test(s)) return /next week/.test(was) ? 'the week after next' : 'next week';
  if (!(zh ? /^(?:那)?(?:再)?(?:后一|后面一|下一|第二|之后一|再后一)天呢?$/u : /^(?:(?:and|what about|how about|then|on) )*(?:the )?(?:day after(?: that)?|next day|following day)$/).test(s) || !one) return '';
  const d = from ? new Date(`${from}T12:00`) : new Date(); d.setDate(d.getDate() + 1);
  return zh ? `${d.getMonth() + 1}月${d.getDate()}日` : `${d.toLocaleString('en', { month: 'long' }).toLowerCase()} ${d.getDate()}th`;
}
const DAYS = (when) => `${new RegExp(`^${WEEKDAY}|^${MONTH}|^\\d|^the \\d`).test(when) ? 'on ' : ''}${when}`;
const asDay = (when, clear) => (daysOf(when) ? { say: clear ? `What is on my calendar ${DAYS(when)}?` : `What do I have ${DAYS(when)}?` } : null);
const asNext = (clear) => ({ say: clear ? 'When is my next appointment?' : 'What do I have next?' });

function english(said, now) {
  let t = said.s;
  for (const [from, to] of PLAIN) t = t.replace(from, to);
  const clock = t.search(CLOCK) >= 0;
  t = t.replace(CLOCK, ' ').replace(/ {2,}/g, ' ').trim();
  if (now.calendar || now.day) { const when = besides(t.replace(/[,.;!?]/g, ''), false, now.day); if (when) return asDay(when, now.calendar); }
  let { s, days } = daysIn(t), when = theDay(t, days);
  const same = t.match(new RegExp(`\\bthat (${PART})\\b`));
  if (when && same && daysOf(when)?.days === 1 && !new RegExp(PART).test(when)) when += ` ${PARTS[same[1]]}`;
  if (!when) {                                                            // "my week", "am I free at three?"
    const week = /(?:\b(?:my|the|all|the whole|my whole)|(?<=\ba (?:busy|full|free|quiet|packed|light|easy))) (week|day)(?: ahead)?\b(?! (?:after|before|of|in))/;
    if (week.test(s) && /\bmy\b|\b(?:look|looking|i)\b/.test(s)) { when = s.match(week)[1] === 'week' ? 'this week' : 'today'; s = s.replace(week, ' @ '); }
    else if (new RegExp(`\\bmy ${PART}\\b`).test(s)) { when = `this ${PARTS[s.match(new RegExp(`\\bmy (${PART})\\b`))[1]]}`; s = s.replace(new RegExp(`\\bmy ${PART}\\b`), ' my @ '); }
    else if (clock || /\blater(?: on)?\b/.test(s)) { when = 'today'; s = s.replace(/\blater(?: on)?\b/, ' @ '); }
  }
  const own = /\b(?:my|our)\b/.test(t), asked = /\?\s*$/.test(said.raw) || /\bright\W*$/.test(said.raw);
  const all = s.split(/[,.;:!?]+|(?<= )-(?= )/).map((p) => p.trim()).filter(Boolean), parts = all.map((p) => ({ here: p.includes('@'), p: tidy(p.replace(/@/g, ' ')), then: /\b(?:that day|then)$|^(?:do|have|am|would) .*\bthen\b|\bi (?:got|have) .*\bthen\b/.test(p), bare: tidy(p.replace(/@/g, ' ')) === '' && p.includes('@') }));
  const joined = tidy(s.replace(/@/g, ' ').replace(/[,.;:!?]+/g, ' ')), beside = parts.some((x) => x.bare), clear = CLEAR.test(s);
  // the next one, whatever day it is on
  if (!when || /^(?:later )?today$/.test(when)) for (const p of [joined, ...parts.map((x) => x.p)]) {
    if (isNext(p.replace(/^.{1,60} (?=(?:what|when|where|who) my next )/, ''))) return asNext(/my next/.test(p) || clear);
    // two words that can be about anything: only with nothing else there, or right after the calendar
    if ((/^what is (?:up )?next$|^next up$|^where to next$/.test(p) || (now.calendar && /^(?:the )?next(?: one)?$/.test(p))) && (when || now.calendar || (!now.about && !now.last && p === joined))) return asNext(false);
  }
  if (!when) return own && CLEAR.test(joined) && new RegExp(CAL).test(joined) && ours(joined) && ASKING.test(joined) && !NOT.test(joined) ? asDay('today', true) : null;
  // "tell me about my week", "how's my Thursday"
  if (own && /^(?:(?:tell|show|give|read|check|see|walk|take|run|talk|guide|go)(?: me| us| through| about| to| over)*|through|about|(?:how|what) is(?: like| going)?)?$/.test(joined)) return asDay(when, now.calendar);
  if (now.calendar && MORE.test(joined) && !/\bday is\b/.test(joined)) return asDay(when, true);
  if (/^what is on$/.test(joined) && /tonight/.test(when) && !now.calendar) return null;                   // on television
  const meal = t.match(/\b(breakfast|brunch|lunch|dinner|supper)\b/)?.[1], free = () => asDay(meal && daysOf(when)?.days === 1 && !/morning|afternoon|evening|night/.test(when) ? `${when.replace(/^today$/, 'this')} ${{ breakfast: 'morning', dinner: 'evening', supper: 'evening' }[meal] ?? 'afternoon'}` : when, true);
  const reports = (p) => /\bask(?:s|ed|ing)?\b/.test(p) && p !== joined && p !== parts.at(-1).p;                 // "my boss asked am I free on Saturday, is that legal?"
  for (const { p, here, then } of [{ p: joined, here: true }, ...parts]) {
    if (SPARE_END.test(p) && !ABOUT_WORDS.test(p) && !reports(p) || FIT.test(p)) return free();
    if ((SUITS.test(p) && /\bme\b/i.test(said.raw)) || (p === 'is' && /\bok(?:ay)? (?:for|with) me\b/i.test(said.raw))) return asDay(when, false);
    if (!here && !beside && !then && !THEN.test(p) && !new RegExp(CAL).test(p)) continue;
    const q = p.replace(/ (?:that day|then)$| or am i (?:good|okay|fine)$/, '').replace(new RegExp(`(\\b(?:${MEET}|anything|something|${VISIT}))(?: with| at| about) (?!who)[\\w ]{2,30}$`), '$1'), bare = own ? q.replace(new RegExp(`\\bmy (?:[a-z]+ ){1,2}(?=${MEET})`), 'my ') : q;
    if (NOBODYS.test(q)) return asDay(when, clear);
    if (ours(bare) && !NOT.test(bare) && TOPIC.test(bare) && (own || OF_MINE.test(bare)) && (ASKING.test(bare) || (asked && p === joined))) return asDay(when, clear);
    if (now.calendar && here && MORE.test(p) && !/\bday is\b/.test(p)) return asDay(when, true);
  }
  // "nothing on Sunday, right?", "can I do Tuesday?"
  if ((asked && /^(?:nothing(?: on| planned)*|free|busy)$/.test(joined)) || (/^(?:do|make|manage)(?: it)?$/.test(joined) && /\b(?:can|could) (?:i|we)\b/i.test(said.raw))) return asDay(when, false);
  const at = joined.match(SPARE_END)?.index ?? -1;                          // "my friend asks me to dinner on Friday do I have time"
  return at >= 0 && !ABOUT_WORDS.test(joined.slice(0, at)) ? free() : null;
}

// ---- Mandarin, also with English words in it -----------------------------------------------------
const ZH_DAY = { monday: '周一', tuesday: '周二', wednesday: '周三', thursday: '周四', friday: '周五', saturday: '周六', sunday: '周日' };
const ZH_PLAIN = [
  [/\b(this |next )?((?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/g, (m, which, day) => `${which === 'next ' ? '下' : ''}${ZH_DAY[day]}`],
  [/\bthe day after tomorrow\b/g, '后天'], [/\btomorrow\b|\btmrw?\b/g, '明天'], [/\btoday\b/g, '今天'], [/\btonight\b/g, '今晚'], [/\b(?:this |next )?weekend\b/g, '周末'], [/\bnext week\b/g, '下周'], [/\bthis week\b/g, '这周'], [/\bmorning\b/g, '上午'], [/\bafternoon\b/g, '下午'], [/\b(?:evening|night)\b/g, '晚上'],
  [/\b(?:am )?i (?:am )?free(?: or not)?\b/g, '我有空吗'], [/\b(?:have|got) (?:free )?time\b/g, '有时间'], [/有?\s*\bfree\b(?: time)?/g, '有空'], [/\bbusy\b/g, '忙'], [/\bslots?\b/g, '空档'], [/\b(?:schedule|agenda|plans?)\b/g, '日程'], [/\bcalendar\b/g, '日历'], [/\b(?:meetings?|calls?)\b/g, '会议'], [/\b(?:appointments?|events?)\b/g, '预约'], [/\bnext\b/g, '下一个'],
  [/\s+/g, ''], [/今儿个?|今日/g, '今天'], [/明儿个?|明日|听日/g, '明天'], [/后儿个?|后日/g, '后天'], [/([今明后])早(?!上|晨)/g, '$1天早上'], [/后晚/g, '后天晚上'], [/(这|本|下)一?个?(?:周|星期|礼拜)/g, (m, w) => `${w === '下' ? '下' : '这'}周`], [/下(?:个)?下周/g, '下下周'], [/(?:星期|礼拜)(?=[一二三四五六日天])/g, '周'],
  [/周([1-6])(?!\d)/g, (m, d) => `周${'一二三四五六'[d - 1]}`], [/早晨|清早|一早|一大早/g, '早上'], [/午饭(?:时间|的时候)?|午休/g, '中午'], [/傍晚|夜里|夜晚|下班(?:以?后|之后)/g, '晚上'], [/((?:[今明后]天|周[一二三四五六日天])的?)晚(?!上|饭|点|餐|会)/g, '$1晚上'], [/(天|周[一二三四五六日天])的(?=早上|上午|中午|下午|晚上)/g, '$1'],
  [/几点钟/g, '几点'], [/日历上(?=周|星期|礼拜)/g, '日历'], [/接着|马上/g, '接下来'], [/最近的?一?个?(?=会|安排|预约|日程)/g, '下一个'], [/什么地方|啥地方/g, '哪'], [/啥子?|甚么|哪样/g, '什么'], [/什么时间|什麽时候|啥时候/g, '什么时候'], [/事儿/g, '事'], [/干嘛|干$/g, '做什么'], [/有[些点](?=什么)/g, '有'], [/空儿/g, '空'], [/没[得德]|冇|木有/g, '没有'], [/周y/g, '周一'], [/(?<=[有要])没有(?=空|事|时间|安排)/g, '没有'], [/哪儿|哪里/g, '哪'], [/哪个(?=约)/g, '谁'], [/一会儿?|待会儿?|等一?下|等会儿?|呆会儿?/g, '接下来'], [/怎么样|怎样|咋样|如何/g, '怎样'],
];
const ZH_DAYS = new RegExp(`(?<![上每逢]|上个)(${ZH_WHEN})`, 'gu');
// 上午两点到四点, 三点半
const ZH_CLOCK = /(?:从|在)?[一二两三四五六七八九十\d]{1,3}(?:点半?钟?|:\d\d)(?:[一二三四五十\d]{1,3}分?)?(?:[到至和](?:[一二两三四五六七八九十\d]{1,3}(?:点半?钟?|:\d\d)))?(?:之间|左右|以后|之后|以前|之前|的时候)?/gu;
const SOFT = /念|报|听|^(?:行|好|对)(?!程)|我们?|咱们?|俺|你|您|帮忙?|麻烦|看看|看一?[下眼]|看|查一?下|查|瞧瞧|告诉|想?知道|请问|请|一下|那天|那么|那|呢|呀|啊|哦|嘛|哈|诶|都|还|也|到底|来着|具体|的|了|在|里|想|问问?|给|把|打开|显示|吧|伐|咯|呗|和|然后|现在|到时候|剩下|剩余|一?整天|全天|再|换成|换到|会不会|是不是|@/gu;
// the words such a question is made of: with any other in it, it is about something else ("周五晚上有什么电影")
const ZH_WORDS = /饭?局|哪几?天|关于|有没有|没有|有|没|吗|么|不|什么时候|什么样?|哪些|哪|几点|几|个|场|多少|多久|多|少|别的?|其他|任何|特别|重要|一|安排|事情?|日[程常]|行程|日历|计划表?|会议|开会|开始|开|结束|会|活动|约会|预约|约|人|谁|跟|见面?|去|要|得|该|打算|准备|忙|空闲|空[档挡]|档期|空|闲|时间|满|排|紧张|紧|松|是|到|怎样|成|干|做|些|第一|最后一?|头一|上课|上|课|被|用|需|离|表|长/gu;
const ZH_NEXT = /下一?(?:个|场|次|件|位|趟|站)|接下来|下面/u;
const ZH_TOPIC = /局|安排|事|日程|日常$|行程|日历|会议|开会|[有开个场几次什么]会|^会|会(?=是|几|吗|$)|预约|约|忙|满|空|闲/u, ZH_MINE = /活动|计划|课|班|时间|见|去哪|[做干]些?什么/u;
const ASKED = /吗|么$|什么|几|哪|谁|多|怎样|有没有|没有?$|不$|(.)不\1|伐/u;
// "我今天做了什么", "周末有空去哪", "我有事不去"
const ZH_NOT = /[了过]什么|会怎样|会有什么(?!会)|(?:空|时间).*(?:去哪|做什么|干什么)/u;
const ZH_SPARE = /(?:(?:有没有|有没|有|(?:能不能|能否|能)?(?:抽得?出|腾得?出|挤得?出))(?:什么|一?点|一?个|段)*(?:空闲|空档|空挡|档期|时间|空|闲)(?:时间)?(?:吗|不|没有?|么|伐)*|忙不忙|忙吗?|空不空|空着吗?|空吗|闲着吗?|闲不闲|得闲(?:吗|不)?|走得开(?:吗|不)?|走不走得开|(?:抽|脱)得开身(?:吗|不)?|约满了?吗?|排满了?吗?|满不满|方便吗|有约了?吗)$/u;
const ofWords = (left) => left !== '' && left.replace(ZH_WORDS, '') === '';

function mandarin(said, now) {
  let t = said.s;
  for (const [from, to] of ZH_PLAIN) t = t.replace(from, to);
  t = t.replace(ZH_CLOCK, '');
  if (/还有多久.{0,3}(?:开会|有会)$/u.test(t)) return { say: '我的下一个安排是什么时候？' };
  if (/我/u.test(t) && !new RegExp(ZH_WHEN, 'u').test(t)) t = t.replace(/(?:早上|上午|中午|下午|晚上)/u, '今天$&');         // "我下午有空吗"
  const plainEnd = t.replace(/[，,。.！!？?、；;：:]+/gu, '');
  if (now.calendar || now.day) { const when = besides(plainEnd, true, now.day); if (when) return { say: `我${when}有什么${now.calendar ? '安排' : '事'}？` }; }
  const days = [], s = t.replace(ZH_DAYS, (m, when, at) => { days.push({ when, at, to: at + m.length }); return '@'; }), when = theDay(t, days);
  const sure = /日程|日历|行程|安排|会议|开会|预约|约会/u.test(t), day = (clear) => (daysOf(when) ? { say: `我${when}有什么${clear ? '安排' : '事'}？` } : null);
  const mine = /[我咱俺]/u.test(s), yours = /你/u.test(s) && !mine, asks = /[？?]\s*$/u.test(said.raw) || /看|查/u.test(s);
  const parts = s.split(/[，,。.！!？?、；;：:]+/u).filter(Boolean), soft = (p) => p.replace(SOFT, ''), joined = s.replace(/[，,。.！!？?、；;：:]+/gu, '');
  if (!when || when === '今天') for (const p of [joined, ...parts]) {
    const left = soft(p), rest = left.replace(ZH_NEXT, '');
    if (!ZH_NEXT.test(left) || ZH_NOT.test(p) || !(ASKED.test(p) || asks || /^(?:会议?|安排|日程|行程|预约)$/u.test(rest)) || (rest && !ofWords(rest))) continue;
    if (ZH_TOPIC.test(rest) || /^离.*会|见.*谁/u.test(rest) || (mine && (ZH_MINE.test(rest) || /几点|什么时候|谁|哪/u.test(rest)))) return { say: sure ? '我的下一个安排是什么时候？' : '我接下来有什么事？' };
  }
  if (!when) return mine && ofWords(soft(joined)) && ASKED.test(joined) && /几点(?:有|要|开).*会|日程|行程|日历/u.test(joined) ? { say: '我今天有什么安排？' } : null;
  if (yours && !/[帮看查]/u.test(s)) return null;                          // "你明天有空吗" is not about the wearer
  for (const p of [joined, ...parts]) {
    const left = soft(p), here = p.includes('@') || p.includes('那天') || parts.some((x) => x !== p && x.includes('@') && !soft(x));
    if (now.calendar && p.includes('@') && /^(?:怎样|有)?$/u.test(left)) return day(true);
    if (here && ofWords(left) && !ZH_NOT.test(p) && (ASKED.test(p.replace(/@/gu, '')) || asks || /是不是/u.test(p) || /^(?:日[程常]|行程|安排|日历|计划)表?$/u.test(left)) && (ZH_TOPIC.test(left) ? mine || !/活动|计划|课/u.test(left) : mine && ZH_MINE.test(left))) return day(sure);
    if (here && mine && /[吧吗？?]\s*$/u.test(said.raw) && /^没有?什么(?:安排|事情?|会议?)$/u.test(left)) return day(sure);
    if (/问我/u.test(p) && p !== joined && p !== parts.at(-1) && !/看|查/u.test(s)) return null;           // "老板周末问我有没有空，这算加班吗"
    const free = left.match(ZH_SPARE);
    if (free && (mine || (here && !free.index)) && !/怎|为什么|才能|他|她|别人/u.test(left.slice(0, free.index)) && (ASKED.test(free[0]) || /[伐嘛不没]$/u.test(p) || /会不会|是不是|能不能/u.test(p) || asks)) return day(true);
  }
  return null;
}
export function means(said, now) {
  const got = said.zh ? mandarin(said, now) : english(said, now);
  // "walk me through my day" are the words for step by step instructions too
  return got && /^(?:walk|take|talk|run|guide) me through my /.test(said.s) ? { ...got, sure: true } : got;
}
