// An order about a timer, a reminder or a list that no rule knows: the one request to the model also asks it to write
// the order again in a plain form that the rules do know. That line is never shown as an answer and never kept. It
// becomes a question to tap only when every time, number and thing in it is in the person's own sentence (or names a
// timer that runs), and the rules make a deed of it that changes something. Nothing happens without the tap.
import { plain, simple, HAN } from './phrases.mjs';
import { cleaned } from './whole.mjs';
import { isOrder } from './meant.mjs';
import { saidSo, lengthsIn } from './pick.mjs';
import { T, ZH_HOUR, clockOf, zhClockOf, halfPast, nextTime } from '../features/hours.mjs';
import { toolOff } from '../features/off.mjs';
import { switches } from '../features/reminders.mjs';
import { thing } from '../talk/things.mjs';

// ---- what the sentence is about -------------------------------------------------------------
const TIMER = /\b(?:timers?|count ?down|alarm|eggs?|pasta|rice|oven|boil\w*|bak\w+|brew|steep|simmer|nap|minutes?|mins?|hours?|seconds?)\b|计时|定时|倒数|闹钟|分钟|小时|秒|鸡蛋|煮|烤|焖|蒸/i;
const REMIND = /\b(?:remind\w*|nudge|ping|buzz|poke|prod|prompt me|alert|warn|tell me|forget|make sure|mustn'?t|must not|let me miss|o'? ?clock)\b|\b(?:at|by) (?:\d|one\b|two\b|three\b|four\b|five\b|six\b|seven\b|eight\b|nine\b|ten\b|eleven\b|twelve\b|half\b|quarter\b|noon\b)|提醒|叫我|喊我|催我|别忘|别让我忘|记得|记[着著]|[二两三四五六七八九十\d][点點]/i;
const LIST = /\b(?:list|shopping|groceries|grocery|buy|bought|milk|eggs|bread|ran out|run out|running (?:low|out)|out of|stock up|pick up|get (?:some )?more|buying|to buy|no [a-z]+ left|chores?|to-?dos?)\b|清单|买(?![房车])|购物|没了|用完|快没|采购|待办|要[办做]的事|记成.{0,4}事|\bthing to do\b/i;
// what the person wants done with it. Deleting is offered only for a sentence that says so
const AWAY = /\b(?:cancel\w*|stop(?! me)\w*|delete|remove|clear|kill|scrap|drop(?! of\b)|ditch|bin (?:the|that|it)|strike|lose the|get rid|no longer|don'?t need|do not need|not needed|turn off|switch off|quit (?:timing|counting|reminding|that|the)|forget (?:the|about)|take .{1,40}\boff|(?:is|can) go)\b|取消|删|停掉|停止|关掉|不要了|不用了|不用买|不买了|不用计|去掉|划掉|清空|撤[掉了销]|掐掉/i;
const HALT = /\b(?:pause|hold|freeze)\b|暂停|停一[停下会]|先停/i, AGAIN = /\b(?:resume|unpause|continue|carry on|go(?:ing)? on|restart)\b|继续/i;
const MORE = /\b(?:add|more|extra|another|longer|extend)\b|加|延长|续|多(?!少)/i;
const TICK = /\b(?:tick\w*|cross\w*|check(?:ed)? off|bought|done with|picked up|got (?:the|some|it|them|my))\b|勾|划[掉了]|买到|买好|买了/i;
const ALL = /\b(?:all|every|both|everything)\b|所有|全部|都/i;
const TODO = /to-?\s?do\b|\bthing to do\b|chores?|待办|要[办做]的事|记成.{0,4}事/i;
const NOT = /\b(?:don'?t|do not|never|no need to|needn'?t)\b(?!\s+(?:let|forget|need))|(?:不要|别|不用|不必)(?!忘)/i;
// told to leave it: nothing is taken away
const LEAVE_IT = /\b(?:don'?t|do not|never)\s+(?:quit|stop(?! me)|cancel|delete|remove|clear|kill|scrap|drop|ditch|turn off|switch off)\b|(?:别|不要|不用|不许)(?:把[^，,。]{0,10}?)?(?:撤|取消|删|停|关|划掉|去掉|清空)/i;
// "seven-ish minutes" says seven
const ISH = /\b(\d+|(?:twenty|thirty|forty|fifty)(?:[ -](?:one|two|three|four|five|six|seven|eight|nine))?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen)[ -]?ish\b/gi;
const read = async (text) => plain(await simple(cleaned(String(text ?? '').trim()))).replace(ISH, '$1').replace(/\b(till|until) half (?=(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b)/gi, '$1 half past ');
const REPEATS = /\b(?:every|each|daily|hourly|weekly)\b|每/i;

// a reminder to another time, and one line of a list for another
const MOVE = /\b(?:move|shift|bump|reschedule|change|push)\b (?:that|it|this|the [a-z' ]{2,30}?\b(?:one|reminder))\b|\b(?:move|shift|bump|reschedule|push)\b[^,.]{0,40}\b(?:to|till|until)\b|\bput (?:that|it|this) (?:back|off)\b|改到|改成|改为|挪|推迟|延后|往后|往前/i;
const SWAP = /\b(?:rather than|instead of|swap|replace|substitute)\b|\bmake (?:it|that)\b[^.]{0,40}\bnot\b|换成|改成|换做|换为/i;
const KEEP_AS_IS = /\b(?:don'?t|do not|never)\s+(?:swap|replace|change|switch)\b|(?:别|不要|不用)(?:把[^，,。]{0,10}?)?(?:换|改)/i;
/** Which words are the line there was and which the new one, by the words between them: the wrong way round is not offered. */
function swapped({ from, to }, s) {
  let old = '', fresh = '';
  const not = /\b(?:rather than|instead of|and not|not)\b/.exec(s), by = /\b(?:swap|replace|change|switch)\b(.+?)\b(?:for|with|to)\b(.+)/.exec(s), zh = /换成|改成|换做|换为/u.exec(s);
  if (by) [, old, fresh] = by;
  else if (zh) [old, fresh] = [s.slice(0, zh.index), s.slice(zh.index + zh[0].length)];
  else if (not) {
    [fresh, old] = [s.slice(0, not.index), s.slice(not.index + not[0].length)];
    if (!fresh.trim()) [old, fresh] = [old.split(',')[0], old.split(',').slice(1).join(',')];
  }
  return said(to, fresh) && said(from, old) && !said(to, old);
}

// Asked for, not only told. The forms make a small model take anything for an order, so talk ("we had eggs") never
// gets them: its question to the model stays as it was.
const ASKS = /\b(?:please|can you|could you|would you|will you|i need|we need|i want|i'd like|need(?:s)? (?:to|more|some|a|an|watching)|make sure|don'?t let|do not let|remind|nudge|ping|buzz|poke|prod|alert|warn me|tell me|keep (?:an eye|track|time)|watch|look after|sort (?:it|that|this|out|me)|deal with|see to|lose the|mustn'?t|must not|prompt me|let me miss|for me|run(?:ning)? (?:out|low)|ran out|nearly out|out of|could do with)\b|帮|提醒|叫我|喊我|催我|记(?!得小)|别忘|别让|要(?!是)|得(?:买|做|交)|没了|用完|快没|不够|设|给我|看着|盯|加|把|买点|买些/i;
// a verb that asks for something only where it opens the sentence or a part of it: not "she told me to set the table"
const TOLD = /(?:^|[,.;!] *(?:and |then |so |just )?)(?:hey |ok(?:ay)? |add-wise, )?(?:put(?! simply)|add|stick|jot|chuck|pop|get(?! well)|set(?! off)|start|give|stop(?! me)|strike|need)\b/i;
const TELLS_OF = /\b(?:yesterday|last (?:night|week)|was|were|had|spent|took|did|ago|used to|i (?:love|like|enjoy|hate|always|never|forgot))\b|昨天|很好|好吃|真|太.{0,6}了/i;
const POLITELY = /\b(?:mustn'?t|please|can you|could you|would you|will you|remind|make sure|for me|sort)\b|帮|提醒|叫我|记得/i;
const asked = (s) => AWAY.test(s) || HALT.test(s) || AGAIN.test(s) || ((ASKS.test(s) || TOLD.test(s) || MOVE.test(s) || SWAP.test(s)) && (!TELLS_OF.test(s) || POLITELY.test(s)));

// Not asked in so many words, but something to go by: a length of time, a time of day, something running out, or a
// timer that runs. Talk that tells of the past, a wish about how things are and a plain "it is ..." are left alone
const RUN_OUT_WORDS = /\b(?:nearly|almost) (?:gone|empty|finished)\b|\bnot (?:a|an|any|one) [^,.]{0,40}\bleft\b|\blow on\b|\b(?:better|should) buy\b|只剩|见了?底|顺便(?:带|买)|捎(?:两|点|些|一|个|上)|该买/i;
const DEALT_WORDS = /\b(?:done|sorted|finished|got (?:it|them)|in (?:my|the) (?:bag|basket|trolley|cart|cupboard|fridge))\b|已经|做完|搞定|买回|拎回|划了/i;
// "we need milk", "better get eggs", "got the bread": only with a thing one buys. "We need to talk" and "I got the job" are talk
const WITH_A_THING = (words) => new RegExp(`\\b(?:${words}) ((?:[\\w'-]+ ?){1,6})`, 'gi');
const NEEDS_IT = WITH_A_THING('we need|(?:better|should) (?:get|grab|pick up)'), GOT_IT = WITH_A_THING('got (?:the|our|my)');
const bought = (s, how) => [...s.matchAll(how)].some(([, rest]) => {
  const words = rest.trim().split(' ');
  return words[0] !== 'to' && words.some((w, i) => thing(w) >= 0 || (i + 1 < words.length && thing(`${w} ${words[i + 1]}`) >= 0));
});
const RUN_OUT = { test: (s) => RUN_OUT_WORDS.test(s) || bought(s, NEEDS_IT) }, DEALT = { test: (s) => DEALT_WORDS.test(s) || bought(s, GOT_IT) };
const CLOCKED = /\b(?:clock|counting|timing)\b|倒计|[那个的]表|盯/i;
const JUST_SAYS = /\b(?:minutes?|hours?) of [a-z]+ing\b|^(?:it'?s|it is|there(?:'s| is| are)|if|i wish)\b|要是|如果/i;
const hinted = (s, { running, listed }) => !TELLS_OF.test(s) && !JUST_SAYS.test(s) && !NOT.test(s) && !/\b(?:went|came|said|told)\b/i.test(s)
  && (lengthsIn(s.toLowerCase()).length > 0 || timesIn(s.toLowerCase()).length > 0 || RUN_OUT.test(s)
    || (running > 0 && CLOCKED.test(s)) || (listed && DEALT.test(s)));

// A part that refuses ("don't cancel that reminder"), keeps (保留提醒) or only tells what is over ("she called me at 5") is
// asked nothing about: the question to the model stays as it was, and is one. What stands beside it still counts
const STAYS = new RegExp(`${LEAVE_IT.source}|^(?:please |just |no )*(?:keep|leave) (?:(?:that|this|the|my|it|all) ?)+(?:[\\w-]+ ){0,3}?(?:reminders?|timers?|alarms?|lists?|it|that)(?: (?:alone|be|on|going|running|there|as (?:it|they) (?:is|are)|please|for now))*$|^(?:请|帮我|还是)*(?:保留|留[着住])[^，,]{0,12}$|(?:提醒|计时器?|闹钟|清单)(?:还是)?(?:保留|留[着住])[吧啊]?$`, 'i');
const OVER = /\b(?:met|rang|woke|slept|ate|drank|drove|ran(?! (?:out|low))|fell|stood|sat|left (?:at|after|around|before)|began|knew|i set (?:a|an|the|my) (?:[\w-]+ )*(?:timer|alarm)|(?!(?:need|bed|red|feed|seed|shred|speed|bleed|weed|breed|shed|sled|exceed|proceed|indeed|finished|sorted)\b)[a-z]{2,}ed|burnt)\b/i;
const NOT_OVER = /\b(?:needs?|has to|have to|must|should|due|wants?|takes?|will|is|are|am|let'?s|can|could|please|gotta|supposed|if)\b|'(?:s|re|m|ll)\b/i;
const ZH_OVER = /(?:定|设|吃|喝|睡|等|见|打|去|来|看|做|煮|烤|走|响|叫|起)(?:了|过)|来的$|到的|[\p{Script=Han}](?:了|过)(?:快|整整|大概|差不多|足足|好几?)?(?:[\d零一二两三四五六七八九十百]+个?半?|半个?)(?:小时|钟头|分钟|刻钟|秒)|(?:都|已经)[^，]{0,8}点(?:半|多|[\d一二三四五六七八九十]+分?)?了|把[^，]{1,12}换成[^，]{1,10}了$/u, ZH_NOT_OVER = /该|要|得(?!很)|还|再|快|没|剩|见了底|提醒我|帮/u;
const over = (part) => (HAN.test(part) ? ZH_OVER.test(part) && !ZH_NOT_OVER.test(part) : OVER.test(part) && !NOT_OVER.test(part) && !lengthsOnly(part));
// "boiled eggs, seven minutes": the words of a thing, with nobody who did it
const lengthsOnly = (part) => !/\b(?:i|we|you|he|she|they|it|the|my|our|his|her|and|[a-z]+ (?:at|for|after|me|us))\b/i.test(part);
const stillAsked = (s) => s.split(/[,.;!?，。；！？]+/u).map((p) => p.trim()).filter((p) => p && !STAYS.test(p) && !over(p)).join(', ');

// ---- what is added to the question ----------------------------------------------------------
// THING and NAME stand for the person's words: an example with a real thing in it gets copied by a small model
const FORMS = {
  timer: ['set a timer for 10 minutes for THING', '设一个10分钟的某某计时器'],
  stop: ['cancel the NAME timer', '取消某某计时器'],
  forget: ['cancel the NAME reminder', '取消某某的提醒'],
  halt: ['pause the NAME timer', '暂停某某计时器'],
  again: ['resume the NAME timer', '继续某某计时器'],
  more: ['add 5 minutes to the NAME timer', '给某某计时器加5分钟'],
  move: ['move the NAME reminder to 5 pm', '把某某的提醒改到下午5点'],
  swap: ['replace OLD with NEW on my shopping list', '把购物清单里的某某换成别的'],
  remind: ['remind me at 5 pm to THING" / "remind me in 20 minutes to THING', '下午5点提醒我关火”“20分钟后提醒我浇花'],
  add: ['add THING to my shopping list', '把某某加到购物清单'],
  todo: ['add THING to my to-do list', '把某某加到待办清单'],
  off: ['remove THING from my shopping list', '把某某从购物清单里删掉'],
  tick: ['tick off THING on my shopping list', '把某某从购物清单里划掉'],
};
/** The plain forms that could fit this sentence, or []. may(id): not switched off. running: how many timers there are. */
export async function formsOf(text, { may = () => true, running = 0, listed = false } = {}) {
  const s = await read(text);
  const open = stillAsked(s);
  // ("rather than any old milk" asks nothing)
  if (!s || s.length > 200 || !isOrder(s.replace(/\b(rather than|instead of) any\b/i, '$1'), 'order') || !open || !(asked(open) || hinted(open, { running, listed })) || REPEATS.test(s)) return [];
  const timers = may('own:timers'), lists = may('own:lists'), out = [];
  const add = (...names) => { for (const n of names) if (!out.includes(n)) out.push(n); };
  const low = s.toLowerCase(), clock = timesIn(low).length, long = lengthsIn(low).length;
  const t = TIMER.test(s) || long > 0 || (running > 0 && CLOCKED.test(s)), r = REMIND.test(s) || clock > 0;
  const l = LIST.test(s) || RUN_OUT.test(s), dealt = listed && DEALT.test(s) && !long && !clock;
  if (timers && clock && !long && MOVE.test(s) && !/\btimers?\b|计时/i.test(s)) add('move');
  else if (lists && listed && !clock && !long && SWAP.test(s) && !/\btimers?\b|计时/i.test(s)) add('swap');     // rice and eggs are on lists too
  else if (AWAY.test(s)) {
    if (timers && running && (t || !(r || l))) add('stop');
    if (/提醒|remind/i.test(s)) add('forget');
    if (lists && listed && l && !/\btimers?\b|计时/i.test(s)) add('off');
  } else if (HALT.test(s) || AGAIN.test(s)) {
    if (timers && running && t) add(HALT.test(s) ? 'halt' : 'again');
  } else {
    if (timers && running && t && MORE.test(s) && lengthsIn(s.toLowerCase()).length) add('more');
    if (timers && t && lengthsIn(s.toLowerCase()).length) add('timer');
    if (timers && r) add('remind');
    if (lists && listed && ((l && TICK.test(s)) || dealt)) add('tick');
    if (lists && l && !dealt) add(TODO.test(s) ? 'todo' : 'add');
  }
  return out.slice(0, 3);
}
/** The words added to the question: short, the same for everybody, and nothing of what is kept here. */
export function noteFor(forms, zh) {
  if (!forms.length) return '';
  if (zh) return `（如果是[order]，标签后只用中文把这个指令照下面一种句式重写，用我说的词和时间，不行就写none。${forms.map((f) => `“${FORMS[f][1]}”`).join('')}）`;
  return ` (If [order]: after the tag write only that order again as one of these, with my words and times, or none. ${forms.map((f) => `"${FORMS[f][0]}"`).join(' / ')})`;
}

/** The words of the short request that goes first, on this computer only. A small model calls most orders that are only
 *  told a question, and answers them; asked like this it does not. Its reply counts only when it is a line that may be
 *  offered, so that talk which it takes for an order is asked again as before. */
export function firstNoteFor(forms, zh) {
  if (zh) return `（这句话多半是要你做事：是的话用[order]开头，标签后只用中文照下面一种句式重写，用我说的词和时间。只是提问或闲聊才用[question]。${forms.map((f) => `“${FORMS[f][1]}”`).join('')}）`;
  return ` (This is probably something for you to do. If so start with [order], and after the tag write only that order again as one of these, with my words and times. Use [question] only if I ask to be told something or am just chatting. ${forms.map((f) => `"${FORMS[f][0]}"`).join(' / ')})`;
}

// ---- the line that came back ----------------------------------------------------------------
/** The first line of the reply, without quotes and the end mark. */
export const lineOf = (reply) => (String(reply ?? '').split('\n').map((x) => x.trim()).find(Boolean) ?? '')
  .replace(/^[\s:："'“”‘’「」*_`>-]+|[\s"'“”‘’「」*_`.。!！]+$/gu, '');
// how one of the forms begins: such a line is ours, and no answer, whatever tag stood before it
const SHAPE = /^(?:none$|set a .{0,40}timer\b|remind me (?:at|in|on|tomorrow|to)\b|cancel the .{0,40}(?:timer|reminder)$|move the .{0,40}reminder to\b|replace .{1,60} with .{1,60} on my .{0,20}list$|把.{0,20}提醒改到|把.{0,6}清单里?的?.{1,20}换成|pause the .{0,40}timer$|resume the .{0,40}timer$|add .{1,60} to (?:my|the) .{0,20}(?:list|timer)$|(?:remove|tick off) .{1,60} (?:from|on) my .{0,20}list$|设(?:一)?个.{0,20}计时器$|取消.{0,20}(?:计时器|提醒)$|(?:暂停|继续).{0,20}计时器$|.{0,20}提醒我.{0,30}$|把.{1,30}(?:加到|从).{0,6}清单|给.{0,12}计时器加)/i;
/** The first line is one of the forms, whatever follows it. */
export const startsLine = (reply) => SHAPE.test(lineOf(reply));
/** Is this reply the line that was asked for, and so never shown as an answer? said: the tag before it, or ''. A reply
 *  to a question is an answer whatever its words are like; only our own "none" is not one. */
export const isAsked = (said, reply) => said === 'order' || (said === 'question' ? /^none$/i.test(lineOf(reply)) && !String(reply).trim().includes('\n') : isLine(reply) || startsLine(reply));
/** While an answer to a question is still coming: it could turn out to be that "none". */
export const mayBeNone = (reply) => /^[\s"'“”*_`>-]*(?:n(?:o(?:ne?)?)?)?[\s"'“”*_`.。!！]*$/i.test(reply);
export const isLine = (reply) => { const all = String(reply ?? '').trim(); return !all.includes('\n') && all.length <= 80 && SHAPE.test(lineOf(all)); };

// ---- only what the person said --------------------------------------------------------------
const PARTS = /\bmorning|\d ?a\.?m(?![a-z])|\ba\.m\b|早|上午|凌晨/i, LATER = /\b(?:afternoon|evening|tonight|at night)|(?:\d ?|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) )p\.?m(?![a-z])|下午|晚|傍晚/i;
/** The times of day in a sentence: [{ h, m, half }]. A bare number is one only after "at" or "by", or with am or pm. */
export function timesIn(s) {
  const out = [];
  // ("只剩一点点" is a little, not one o'clock)
  if (HAN.test(s)) s = s.replace(/一[点點](?=[点點儿兒])./gu, '');
  if (HAN.test(s)) { for (const m of s.matchAll(new RegExp(ZH_HOUR, 'gu'))) { const at = zhClockOf(m.groups); if (at) out.push(at); } return out; }
  const said = halfPast(s);
  for (const m of said.matchAll(new RegExp(`(?<![\\w:.])${T}(?![\\w])`, 'gi'))) {
    const g = m.groups;
    if (!(g.strong || g.part || g.night || g.named || /\b(?:at|by|till|until|for|around|about) $/i.test(said.slice(0, m.index)))) continue;
    if (/^[ -]?(?:and a half )?(?:hours?|hrs?|minutes?|mins?|seconds?|secs?)\b/i.test(said.slice(m.index + m[0].length))) continue;
    const at = clockOf(g);
    if (at) out.push(at);
  }
  return out;
}
const sameTime = (line, said, s) => {
  const half = said.half || (LATER.test(s) ? 'pm' : PARTS.test(s) ? 'am' : '');
  if (line.m !== said.m || line.h % 12 !== said.h % 12) return false;
  if (line.half !== 'exact') return line.half === half;
  return line.h > 12 ? half === 'pm' || said.h === line.h : said.half === 'exact' || said.h === line.h;
};
const DAYS = /\b(?:yesterday|day after tomorrow|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekend|next (?:week|month)|january|february|march|april|june|july|august|september|october|november|december|\d{1,2}(?:st|nd|rd|th))\b|昨天|昨晚|前天|大后天|后天|明天|明早|明晚|(?:周|星期|礼拜)[一二三四五六日天末]|下周|下个月|[\d一二三四五六七八九十]+月[\d一二三四五六七八九十]+[日号]/gi;
const days = (s) => [...new Set((s.match(DAYS) ?? []).map((d) => d.toLowerCase().replace(/^(?:星期|礼拜)/u, '周').replace(/^明[早晚]$/u, '明天')))].sort().join();
/** am or pm, where the words around a time of day say it: "tomorrow morning, seven o'clock". */
export const halfSaid = (s) => (LATER.test(s) ? 'pm' : PARTS.test(s) ? 'am' : '');
/** The days named in a sentence, each once, as said. */
export const daysIn = (s) => [...new Set((s.toLowerCase().match(DAYS) ?? []))];
// words that may stand before a thing that was said: "the meds" comes back as "take the meds"
const LIGHT = /^(?:take|put|do|check|have|go|get|to)$/i;
const ZH_FILL = /[的个了去要把给我一下]/gu;
// "把窗帘拆一拆" and "地毯要吸一吸" say 拆窗帘 and 吸地毯: the verb stands after what it is done to. Only so: all of
// what stands after 把, or at the start of a part before 要/得/该, with the verb right behind it
const WHEN_ZH = /^(?:大后天|后天|明天|今天|今晚|周末|下?(?:个)?(?:周|星期|礼拜)[一二三四五六日天末]|早上|上午|下午|晚上)*/u;
function turned(item, s) {
  const when = item.match(WHEN_ZH)[0], rest = [...item.slice(when.length)], text = s.replace(/\s/g, '');
  if (when && !text.includes(when)) return false;
  return [1, 2].some((n) => {
    const verb = rest.slice(0, n).join(''), object = rest.slice(n).join('');
    if (!/^\p{Script=Han}+$/u.test(verb) || !/^\p{Script=Han}+$/u.test(object)) return false;
    return new RegExp(`(?:把${object}(?:要|得|该|需要|也|都|先|再|给)*|(?:^|[，,。！!；;])${when}${object}(?:要|得|该|需要)[也都先再]?)${verb}`, 'u').test(text);
  });
}
/** Is the thing named in the person's sentence, word for word (or close to it)? */
export function said(thing, s) {
  const it = String(thing).toLowerCase().trim();
  if (!it) return true;
  if (HAN.test(it)) return s.replace(ZH_FILL, '').replace(/\s/g, '').includes(it.replace(ZH_FILL, '').replace(/\s/g, '')) || turned(it.replace(/\s/g, ''), s);
  const words = (it.match(/[\p{L}\p{N}]+(?:['-][\p{L}\p{N}]+)*/gu) ?? []).filter((w) => !/^(?:the|a|an|my|your|our|some|of|on|for|and|at|in|with)$/.test(w));
  const kept = words.filter((w) => !LIGHT.test(w) || saidSo(w, s));
  return kept.length > 0 && kept.every((w) => saidSo(w, s));
}
const NOT_A_THING = /^(?:add|put|remove|delete|cancel|stick|chuck|pop|throw|jot|write|buy|get|加|买|记)\b|\b(?:list|timer|reminder)s?\b|清单|计时/i;
const sameSeconds = (a, b) => [...a].sort((x, y) => x - y).join() === [...b].sort((x, y) => x - y).join();

// "the milk is in my bag, the bread isn't": what is said not to be there is not ticked off
const NOT_THERE = /n't\b|\b(?:not|no|still|needs?|without|missing)\b|没|不|还(?:要|缺|差|得)|缺/iu;
const notThere = (x, s) => s.split(/[,;.!?，。；！？]+|\b(?:but|though|while)\b|但是?|可是/u).some((p) => said(x, p) && NOT_THERE.test(p));

/** Is this deed only what was said? deed: what the rules made of the line. */
function honest(deed, s, { timers, listed }) {
  const low = s.toLowerCase(), lengths = lengthsIn(low), times = timesIn(low);
  const distinct = [...new Map(times.map((t) => [`${t.h}:${t.m}`, t])).values()];
  const removes = ['stop', 'cancel'].includes(deed.do) || (deed.do === 'change' && !deed.tick?.length);
  if (REPEATS.test(low) || (removes ? LEAVE_IT : NOT).test(low)) return false;
  if (deed.kind === 'reminders' && deed.do === 'set') {
    return !AWAY.test(low) && !lengths.length && said(deed.label ?? '', low)
      && (deed.time ? distinct.length === 1 && sameTime(deed.time, distinct[0], low) : !distinct.length);
  }
  if (deed.kind === 'reminders' && deed.do === 'move') {
    if (AWAY.test(low) || !MOVE.test(low) || lengths.length || deed.found.length !== 1 || !deed.when.time) return false;
    // the time it is set for now may be named too: "shift it from 2 to half three"
    const [h, m] = String(deed.found[0].timer?.clock ?? '').split(':').map(Number);
    // ("from 2 to 5" is not "two to five")
    const other = timesIn(low.replace(/\bfrom [\w:]+(?: ?[ap]\.?m\.?)? to\b/, 'to')).filter((t) => !(t.m === m && t.h % 12 === h % 12));
    const named = deed.name ? said(deed.name, low) : /remind|提醒/i.test(low);
    return named && new Set(other.map((t) => `${t.h}:${t.m}`)).size === 1 && sameTime(deed.when.time, other[0], low);
  }
  // the reminders are not looked at here: offered only to somebody who spoke of one
  if (deed.kind === 'reminders' && deed.do === 'cancel') return AWAY.test(low) && /remind|提醒/i.test(low) && (deed.all ? ALL.test(low) : Boolean(deed.name) && said(deed.name, low));
  if (deed.kind === 'timer' && deed.do === 'clock') {
    return !AWAY.test(low) && !lengths.length && said(deed.label ?? '', low) && distinct.length === 1 && sameTime(deed, distinct[0], low);
  }
  if (deed.kind === 'timer' && deed.do === 'start') {
    const each = deed.timers ?? [deed];
    return !AWAY.test(low) && !distinct.length && sameSeconds(each.map((t) => t.seconds), lengths) && each.every((t) => said(t.label ?? '', low));
  }
  if (deed.kind === 'timer' && ['stop', 'pause', 'resume', 'add'].includes(deed.do)) {
    if (!({ stop: AWAY, pause: HALT, resume: AGAIN, add: MORE })[deed.do].test(low) || deed.instead) return false;
    if (deed.do === 'add' ? !(deed.seconds > 0 && sameSeconds([deed.seconds, ...(deed.length ? [deed.length] : [])], lengths)) : !sameSeconds(deed.length ? [deed.length] : [], lengths)) return false;
    if (deed.order || deed.clock) return false;
    if (/\b(?:both|all|every)\b|两个|都|所有|全部/i.test(low) && !deed.all) return false;       // one of them is not what was asked
    if (deed.all) return ALL.test(low) && timers.length > 0;
    if (deed.length) return timers.some((t) => t.seconds === deed.length);
    if (!deed.name) return timers.length > 0 && TIMER.test(low);
    const name = String(deed.name).toLowerCase(), there = timers.filter((t) => String(t.label ?? '').toLowerCase().includes(name));
    // a name that was not said is taken only when there is no other timer it could be
    return there.length > 0 && (said(name, low) || (timers.length === 1 && TIMER.test(low)));
  }
  if (deed.kind === 'list') {
    if (lengths.length || distinct.length) return false;
    if (deed.name === 'packing' && !/pack|行李/i.test(low)) return false;
    if (deed.name === 'todo' && /shop|grocer|购物|采购/i.test(low)) return false;
    if (deed.name === 'shopping' && /to-?\s?do|chores?|待办/i.test(low)) return false;
    const all = (list) => (list ?? []).every((x) => !NOT_A_THING.test(x) && said(x, low));
    if (deed.do === 'add') return !AWAY.test(low) && !TICK.test(low) && Boolean(deed.items?.length) && all(deed.items);
    if (deed.do !== 'change' || !listed || deed.add?.length || deed.on?.length || deed.rename) return false;
    if (deed.swap?.length) {
      if (deed.swap.length !== 1 || deed.off?.length || deed.tick?.length || (deed.name === 'todo' && !TODO.test(low))) return false;
      return SWAP.test(low) && !KEEP_AS_IS.test(low) && swapped(deed.swap[0], low) && !NOT_A_THING.test(deed.swap[0].to);
    }
    if (deed.clear) return /\b(?:clear|empty)\b|清空/i.test(low) && AWAY.test(low);
    if (deed.off?.length) return AWAY.test(low) && all(deed.off) && !deed.tick?.length;
    // ticking is also offered for a thing that is said to be dealt with: "the batteries are in my bag now"
    return (TICK.test(low) || AWAY.test(low) || DEALT.test(low)) && Boolean(deed.tick?.length) && all(deed.tick) && !deed.tick.some((x) => notThere(x, low));
  }
  return false;
}
const RULES = new Set(['basics', 'talk', 'reminders']);
/** What the rules make of a line, when that is one deed that changes something: { kind, do, ... } or null. */
function deedOf(got) {
  if (!got || !RULES.has(got.feature.name) || got.asked?.two) return null;
  const asked = got.asked?.tool ?? got.asked;
  if (got.feature.name === 'reminders') return asked?.do === 'set' && !asked.second && !asked.unread && asked.day && !asked.day.repeat && !asked.day.vague ? { ...asked, kind: 'reminders' } : ['cancel', 'move'].includes(asked?.do) ? { ...asked, kind: 'reminders' } : got.asked?.kind === 'timer' ? got.asked : null;
  return ['timer', 'list'].includes(asked?.kind) ? asked : null;
}
/** The line, as something to offer: [{ say }], or [] when it may not be. understand(line): what the rules make of it
 *  (featureFor), asking no model. ctx: the feature context of the person's sentence. holds(deed): for a line that was
 *  built out of checked fields (assistant/frame.mjs), instead of the check of the model's own words here. */
export async function offerOf(line, text, { understand, ctx, listed = false, holds = null }) {
  let say = lineOf(line);
  if (!say || /^none\b/i.test(say) || say === '无' || say.length > 80 || HAN.test(say) !== HAN.test(text)) return [];
  const s = await read(text);
  // am or pm that nobody said is left out: the next time the clock shows it is meant
  if (!holds && !PARTS.test(s) && !LATER.test(s) && !/中午/.test(s)) say = say.replace(/(\d)\s*[ap]\.?m\.?(?![a-z])/i, '$1').replace(/(?:早上|上午|中午|下午|傍晚|晚上)(?=[\d一二两三四五六七八九十]+[点:：])/u, '');
  const deed = deedOf(await understand(say).catch(() => null));
  if (!deed) return [];
  const low = await simple(say);
  // the rules must have read all of the line's day, and the day must be the one that was said
  // on a list the day is part of the line: "周末洗纱窗"
  const inItems = deed.kind === 'list' && deed.do === 'add' && days((deed.items ?? []).join(' ')) === days(low);
  if (!holds && (days(low) !== days(s) || (days(s) && !inItems && !(deed.kind === 'reminders' && deed.do === 'set')))) return [];
  const moves = deed.kind === 'reminders' && deed.do === 'move';
  if (toolOff(ctx, moves ? { kind: 'timer', do: 'move' } : deed)) return [];
  // a reminder for another day is kept here, and with notes off the tap would set nothing
  if (deed.kind === 'reminders' && (deed.do === 'set' || (moves && deed.found[0]?.item)) && (!switches(ctx.folder).on || switches(ctx.folder).unread)) return [];
  // a time of day too far off for the page's clock would be answered "too far": nothing to tap for
  if (deed.kind === 'timer' && deed.do === 'clock' && !nextTime(deed, { zone: ctx.zone }).at) return [];
  if (holds) return holds(deed) ? [{ say }] : [];
  return honest(await simplified(deed), s, { timers: ctx.about?.timers ?? ctx.timers ?? [], listed }) ? [{ say }] : [];
}
/** The deed with its words in simplified characters, as the sentence is read. */
async function simplified(value) {
  if (typeof value === 'string') return simple(value);
  if (Array.isArray(value)) return Promise.all(value.map(simplified));
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(await Promise.all(Object.entries(value).map(async ([k, v]) => [k, await simplified(v)])));
}
