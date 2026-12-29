// A sentence no rule took, asked of the model on this computer in one short request: which deed is it, of what, how
// long or when. The reply is a filled-in form (a JSON schema holds the model to it), its first field the deed, so that
// "nothing" ends after a few words. Nothing of it is believed: every field is checked against the person's sentence or
// what runs here, and the plain line that is offered to be tapped is built HERE, out of the checked fields. The model
// never writes it. What does not hold: a second tap to choose from where it is only which one, else nothing at all.
// Before a line is offered the model says in one word whether the sentence was for the glasses at all (forUs): a small
// model fills in a form for any talk that names a length or a thing, and tells the two apart far better when that is
// all it is asked. The same word is asked before a rule acts on a sentence that is mostly talk (chatty).
import { plain, simple, HAN } from './phrases.mjs';
import { cleaned } from './whole.mjs';
import { asks } from './nothing.mjs';
import { saidSo, lengthsIn } from './pick.mjs';
import { said, timesIn, halfSaid, daysIn } from './reword.mjs';
import { number, zhNumber, NUMBER } from '../features/said.mjs';
import { nextTime, whichHalf, passedToday, minutesIn } from '../features/hours.mjs';
import { listType } from '../glasses/list.js';

const LONGEST = 200;                       // characters: a longer text is told, dictated or pasted, no order
// asked for politely, or of what comes last: "could we have eight more", "没怎么发起来，再加半小时"
const POLITE = /^\W*(?:(?:so|and|but|hey|ok(?:ay)?|oh|actually|please)\b[ ,]*)*(?:can|could|would|will|shall|may) (?:you|we|i)\b/i;
/** Is this sentence worth the request? Not a plain question: that is answered, and does not wait for this. */
export function worthAsking(text) {
  const s = cleaned(String(text ?? '').trim());
  if (s.length < 3 || s.length > LONGEST) return false;
  if (HAN.test(s)) return !/[?？]\s*$/u.test(s) && !asks(s.split(/[，,。；;！!]/u).filter((x) => x.trim()).pop() ?? s);
  return !asks(s) || POLITE.test(s);
}

// ---- asking, and what comes of it -----------------------------------------------------------
// By model: { times: replies in a row that were no form, at: the last one }. A server or a model that cannot do it is
// left alone after two, and asked once more after half an hour: it may have been a bad moment
const FAILS = new Map(), RESTS_MS = 30 * 60000;
const rests = (model) => { const f = FAILS.get(model); return f?.times >= 2 && Math.abs(Date.now() - f.at) < RESTS_MS; };
/** One request to the model on this computer: { frame, offers }, or null when it could not be asked so, and the sentence
 *  goes the way it went before. ask: the provider's; carried(line, holds): the line, when the rules do what it says. */
export async function framed(sentence, { ask, model = '', offerTo, kept = [], carried, zone = '', onProgress = null, cancel = null }) {
  if (!worthAsking(sentence) || rests(model)) return null;
  const now = await nowOf(sentence, { ...offerTo, kept });
  let frame = null, answered = '', counts = true;
  try {
    const { message, refused, model: by } = await ask({ system: SYSTEM, history: [{ role: 'user', content: wantFor(sentence, now) }], schema: { name: 'deed', schema: schemaFor(now) }, onProgress, cancel, needs: 1, think: false, exact: true, most: 70 });
    answered = by; frame = refused ? null : readFrame(message?.content);
  } catch (e) { if (!e?.noForm) throw e; counts = e.never; }      // the server takes no form: as before. Anything else is a failure like any other
  if (counts) FAILS.set(model, { times: frame ? 0 : (FAILS.get(model)?.times ?? 0) + 1, at: Date.now() });
  if (!frame) return null;
  const offers = [];
  for (const { line, ...want } of linesOf(frame, now, { zone })) offers.push(...await carried(line, (deed) => does(want, deed)));
  return { frame, offers: offers.length && await forUs(sentence, { ask, onProgress, cancel }) ? offers : [], model: answered };
}

// ---- is it for the glasses? -----------------------------------------------------------------
const WHO = {
  en: 'Someone wears smart glasses with an assistant that can only do this: run timers, remind at a time, keep lists. Decide if the sentence asks the assistant to do one of these now, directly or indirectly. Something on the list that is bought, done or not needed any more is also for the assistant. Talk, stories, habits, complaints, wishes, plans, questions and words to other people ask nothing of it. Answer yes or no.',
  zh: '有人戴着智能眼镜，眼镜里的助手只会做这些：计时、到点提醒、记清单。判断这句话是不是要助手现在做其中一件，直接说或委婉说都算。清单上的东西买到了、做完了、不需要了，也是说给助手听的。闲聊、讲事情、习惯、抱怨、许愿、打算、提问、对别人说的话，都不是在要助手做事。只回答yes或no。',
};
// always the same and in the same order, so that the model has read them already. As many no as yes
const LIKE = {
  en: [["Soup's on the hob, shout after 20 minutes", 1], ['Grandad naps for 20 minutes every single day', 0], ['Lena, be back by five please', 0], ['The rice is all gone, put that down', 1],
    ["One of these days I'll sort the loft", 0], ['Max is up already, so the nap one can go', 1], ["The film starts at eight, so they'll eat first", 0], ['Got the salt, two packs', 1],
    ['Hand me the pepper, love', 0], ["There's plenty of flour in", 1], ['The queue took an hour and I still came home without salt', 0], ["The stew's still tough, ten more", 1],
    ['Boys, ten minutes and the telly goes off', 0], ['The bank rings at three, make sure I hear it', 1], ['The post office closes at six', 0], ['I need to ring the vet, stick it with my chores', 1]],
  zh: [['汤炖上了，二十分钟后喊我', 1], ['爷爷每天中午都要睡二十分钟', 0], ['小丽，五点前要回家啊', 0], ['大米吃光了，写上吧', 1],
    ['哪天有空我把阁楼理一理', 0], ['乐乐自己醒了，午睡那个不用看了', 1], ['电影八点才开始，他们先吃饭', 0], ['盐拿了两包', 1],
    ['老婆，把胡椒递给我', 0], ['面粉家里多得是', 1], ['排了一个小时的队，盐还是没买到', 0], ['牛肉还硬着，再来十分钟', 1],
    ['孩子们，十分钟后关电视', 0], ['银行三点来电话，可别让我错过', 1], ['邮局六点就关门了', 0], ['得给兽医打个电话，跟别的事记一块儿', 1]],
};
/** What the model is asked: { system, history }. Every example is a turn of its own, as if it had been asked before. */
export function whoFor(sentence) {
  const lang = HAN.test(sentence) ? 'zh' : 'en', quoted = (s) => ({ role: 'user', content: `“${s}”` });
  return { system: WHO[lang], history: [...LIKE[lang].flatMap(([s, yes]) => [quoted(s), { role: 'assistant', content: yes ? 'yes' : 'no' }]), quoted(sentence)] };
}
/** Was the sentence for the glasses? true, false, or null for a reply that says neither. */
export const saidWho = (reply) => { const w = /^[^\p{L}]*(yes|no|是|不|否)/iu.exec(String(reply ?? ''))?.[1].toLowerCase(); return w ? w === 'yes' || w === '是' : null; };
async function forUs(sentence, { ask, onProgress = null, cancel = null }) {
  const { message, refused } = await ask({ ...whoFor(sentence), onProgress, cancel, needs: 1, think: false, exact: true, most: WHO_MOST });
  return !refused && saidWho(message?.content) === true;
}
export const WHO_MOST = 6;                 // one word, and room for a mark before it
// only a timer that starts or gets longer. "Okay, stop, thanks" is said while it rings and must not wait, and "hold the clock a sec,
// someone's at the door" is as urgent: a pause is seen on the glasses, and one tap takes it back
const DOES = ['start', 'add'];
const FILLS = /^(?:ok(?:ay)?|hey|hi|oh|um+|uh+|so|well|now|right|yes|please|pls|thanks|thank you|cheers|好的?|嗯+|哦|喂|那个|请|麻烦(?:你|了)?|谢谢你?)$/iu;
/** What a rule does to a timer after a sentence that has more than one part: { do, seconds, label }, else null. "再玩五分钟妈妈就来收玩具了" is
 *  told to a child, and the rules see five minutes in it. A plain order ("okay, ten minutes for the pasta, please") is done at once, as ever. */
export function chatty(sentence, wanted) {
  const it = wanted?.feature?.name === 'talk' ? wanted.asked?.tool ?? wanted.asked?.asked : null;
  if (it?.kind !== 'timer' || !DOES.includes(it.do) || it.timers || it.all || !(it.seconds > 0)) return null;
  return cleaned(String(sentence ?? '').trim()).split(/[,;:.!?，、；：。！？]+(?!\d)/u).filter((x) => /[\p{L}\p{N}]/u.test(x) && !FILLS.test(x.trim())).length > 1 ? { do: it.do, seconds: it.seconds, label: it.label ?? it.name ?? '' } : null;
}
/** The plain line for what is done to a timer that runs, in the language of the sentence. */
export function timerLine({ do: does, seconds: n, label = '' }, zh) {
  const it = zh ? `${label}计时器` : `the ${label ? `${label} ` : ''}timer`;
  if (does === 'add') return zh ? `给${it}加${span(n, true)}` : `add ${span(n)} to ${it}`;
  return zh ? `${{ pause: '暂停', resume: '继续', stop: '取消' }[does]}${it}` : `${{ pause: 'pause', resume: 'resume', stop: 'cancel' }[does]} ${it}`;
}

// ---- the request ----------------------------------------------------------------------------
// The same for everybody, so that the model has read it already. The examples are of both languages and of things
// nobody has on a list, and most of them are of what is NOT to be done: a small model takes anything for an order.
export const SYSTEM = `Smart glasses hear one sentence. Which deed does the wearer want from the glasses now? Answer in JSON. The glasses keep timers, reminders, a shopping list and a to-do list, nothing else.

nothing: no deed is wanted. Chat, news, complaints, plans, wishes, facts, questions, talk to another person in the room, or "leave it".
start_timer: watch a length of time from now. thing: what for, words: the length as said.
more_time: a running timer gets longer. name, words.
stop_timer: a running timer is not needed any more. pause_timer: it holds for a moment and goes on later. resume_timer: it goes on. name.
set_reminder: speak up at a time of day. thing: what for, words: the time as said.
cancel_reminder: name. move_reminder: name, words: the new time.
buy: put on the shopping list. to_do: put on the to-do list. take_off: no longer wanted on the list. tick_off: got it, or done. things.
swap: buy new instead of old.

Copy thing and words from the sentence, short, in its language. Something is said about a length or a time more often than anything is wanted: then it is nothing.

"Anna, wash your hands, we eat in five minutes" {"deed":"nothing"}
"The tent takes twenty minutes to put up, so let me know when that's over" {"deed":"start_timer","thing":"tent","words":"twenty minutes"}
"The paint needs two hours to dry, that's why I hate painting" {"deed":"nothing"}
"我等了一个小时，车还没来" {"deed":"nothing"}
"差一刻九点要交表，到时候说一声" {"deed":"set_reminder","thing":"交表","words":"差一刻九点"}
"他说八点来接我，你先睡吧" {"deed":"nothing"}
"We're out of candles and string, note that" {"deed":"buy","things":["candles","string"]}
"I should really paint that door one day" {"deed":"nothing"}
"灯泡家里还有，不用买了" {"deed":"take_off","things":["灯泡"]}
"The kettle one can go, tea's made" {"deed":"stop_timer","name":"kettle"}`;

const text = { type: 'string', maxLength: 60 }, object = (deed, more = {}) => ({ type: 'object', properties: { deed: { const: deed }, ...more }, required: ['deed', ...Object.keys(more)], additionalProperties: false });
const names = (all) => ({ name: { enum: [...new Set(all.map((x) => x.name))] } });
/** What a reply may look like: only the deeds that are possible, by what there is now and what the sentence holds. No
 *  timer without a length in it, no reminder without a time, and nothing is taken off that is not named and on the list. */
export function schemaFor(now) {
  const words = { words: text }, things = { things: { type: 'array', items: now.list.length ? { enum: now.list } : text, minItems: 1, maxItems: 5 } }, some = { things: { ...things.things, items: text } };
  const day = now.days.length ? { day: { enum: [...now.days, ''] } } : {}, off = now.list.length > 0 || (now.listed && !now.known), idle = (t) => t.said || !(now.long || now.clock), ends = now.timers.filter(idle), going = ends.filter((t) => !t.paused), held = now.timers.filter((t) => t.paused);
  // "push the dentist back to 2:15" does not call it off: a time that is not its own is where it goes to
  const ownOnes = now.reminders.filter((r) => !now.clock || now.at.some((at) => Number.isInteger(r.clock) && r.clock % 60 === at.m && Math.floor(r.clock / 60) % 12 === at.h % 12));
  return { anyOf: [object('nothing'),
    ...(now.long ? [object('start_timer', { thing: text, ...words })] : []),
    ...(now.long && now.timers.length ? [object('more_time', { ...names(now.timers), ...words })] : []),
    ...(ends.length ? [object('stop_timer', names(ends))] : []),
    ...(going.length ? [object('pause_timer', names(going))] : []), ...(held.length ? [object('resume_timer', names(held))] : []),
    ...(now.clock ? [object('set_reminder', { thing: text, ...day, ...words })] : []),
    ...(ownOnes.length ? [object('cancel_reminder', names(ownOnes))] : []), ...(now.reminders.length && now.clock ? [object('move_reminder', { ...names(now.reminders), ...words })] : []),
    object('buy', some), object('to_do', some),
    ...(off ? [object('take_off', things), object('tick_off', things), object('swap', { old: now.list.length ? { enum: now.list } : text, new: text })] : [])] };
}
/** Is some of this name in the sentence: a word of it, or two characters in a row? */
function partSaid(name, both) {
  const it = String(name ?? '').toLowerCase().replace(/\s+/g, ' ').trim(), zh = [...it].filter((c) => HAN.test(c));
  if (zh.length) return zh.length === 1 ? both.includes(zh[0]) : zh.some((c, i) => i && both.includes(zh[i - 1] + c));
  return it.split(/[^\p{L}\p{N}'-]+/u).some((w) => w.length > 2 && !/^(?:the|and|for|with|from)$/.test(w) && saidSo(w, both));
}
/** Those of the person's own words that are also in the words of a reminder: "dentist". A model is given these and no other
 *  word of a reminder (docs/security.md). '' where they only sound alike. */
function wordsShared(label, s) {
  const it = String(label ?? '').toLowerCase();
  if (HAN.test(it)) {
    const flat = it.replace(/\s/g, ''), own = [...s.replace(/[^\S\n]/g, '')], runs = own.flatMap((_, i) => { let n = 0; while (i + n < own.length && flat.includes(own.slice(i, i + n + 1).join(''))) n++; return n ? [own.slice(i, i + n).join('')] : []; });
    return runs.filter((r) => HAN.test(r)).sort((a, b) => b.length - a.length)[0] ?? '';
  }
  // the very words first: "rang" also counts as "call", and is no name for it
  const words = (x) => x.split(/[^\p{L}\p{N}'-]+/u).filter(Boolean), alike = [...new Set(words(s))].filter((w) => partSaid(w, it)), same = alike.filter((w) => words(it).includes(w));
  return (same.length ? same : alike).join(' ');
}
/** What there is now and what the sentence holds, for the request and for the check. kept: the reminders saved for later.
 *  may(id): what is switched off under "What the assistant may use" is named to no model. */
export async function nowOf(sentence, { ctx, listed: aList = false, kept = [], may = () => true }) {
  const lists = may('own:lists'), listed = aList && lists;
  const s = await readAs(sentence), both = `${s}\n${String(sentence).toLowerCase()}`, all = may('own:timers') ? ctx.about?.timers ?? ctx.timers ?? [] : [], known = lists && ctx.about?.kind === 'list' && !ctx.about.held;
  const timers = all.filter((t) => !t.at && !t.remind).map((t) => ({ ...t, name: t.label || `${Math.round(t.seconds / 6) / 10} ${HAN.test(s) ? '分钟' : 'minutes'}`, said: partSaid(t.label, both) }));
  // of the list and the reminders the model sees only what the sentence names: the rest leads a small one astray
  return { s, both, timers, reminders: [...all.filter((t) => (t.at || t.remind) && t.label), ...(may('own:timers') ? kept : []).map((r) => ({ ...r, saved: true }))].filter((t) => partSaid(t.label, both)).map((t) => ({ ...t, name: wordsShared(t.label, HAN.test(t.label) ? both : s), said: true })).filter((t) => t.name), listed, known,
    list: known ? [...new Set(ctx.about.items.filter((i) => !i.done && partSaid(i.text, both)).map((i) => i.text))].slice(0, 12) : [], other: known && listType(ctx.about.title) !== 'shopping', days: daysIn(s), at: clocks(s), long: seconds(s).length > 0 || Boolean(bareNumber(s)), clock: clocks(s).length > 0 || (!HAN.test(s) && (PAST_TO.test(s) || bareNumber(s)?.n <= 12)) };
}
export function wantFor(sentence, now) {
  const of = (what, all) => (all.length ? `${what}: ${all.join(', ')}\n` : '');
  return `${of('Running timers', now.timers.map((t) => `${t.name}${t.paused ? ' (paused)' : ''}`))}${of('Reminders', now.reminders.map((r) => r.name))}${of('On the list', now.list)}"${sentence}"`;
}
/** The form out of a reply, or null. */
export function readFrame(reply) {
  try { const got = JSON.parse(String(reply ?? '').slice(String(reply).indexOf('{')).trim()); return typeof got?.deed === 'string' ? got : null; } catch { return null; }
}

// ---- how long, and when: read by code, in the words the model points at ---------------------
// "俩钟头", "半个钟" said the way the rules' own reader takes them
const zhLengths = (s) => s.replace(/俩/gu, '两').replace(/仨/gu, '三').replace(/([个個])(半)?[钟鐘](?![头頭点點])/gu, '$1$2钟头').replace(/([一二两三四五六七八九十\d])[来來几幾多](?=分|秒|个|個)/gu, '$1');
// "an hour and ten", "one hour forty-five and ...": minutes, where nothing is counted after the number. "An hour and ten people" stays an hour
const AND_MINUTES = new RegExp(`\\b(hours?),? (?:and )?(${NUMBER})(?=\\s*(?:$|[,.;:!?\\n])| (?:and|but|so|then|before|until|till|from|for|on|in|to|or|if|when|now|left|please|it|i|that|the)\\b)`, 'gi');
const minutesAfter = (s) => s.replace(AND_MINUTES, (all, hour, n) => { const v = number(n); return Number.isInteger(v) && v >= 5 && v < 60 && !/^an?\b/i.test(n) ? `${hour} ${v} minutes` : all; });
const ZH_QUARTER = /([时時头頭])(?:零|又)?([一两三])刻[钟鐘]?/gu;
const seconds = (s) => lengthsIn(HAN.test(s) ? zhLengths(s).replace(ZH_QUARTER, (_, h, n) => `${h}${{ 一: 15, 两: 30, 三: 45 }[n]}分钟`) : minutesAfter(s));
// a time of day also without "at" before it
const PAST_TO = /\b(?:quarter|half|five|ten|twenty(?:[- ]five)?) (?:past|to) (?:\d|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|noon|midnight)/;
/** The times of day in a sentence, also after "to" and "make it" where nothing else is one: "push it back to 2:15". */
function clocks(s) {
  const all = timesIn(s);
  return all.length || HAN.test(s) || seconds(s).length ? all : timesIn(s.replace(/(?:\b(?:to|till|until|make (?:it|that)) )?(?=(?<![\d:])\d{1,2}:\d\d\b)|\b(?:to|till|until|make (?:it|that)) (?=(?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|noon|midnight)\b)/g, 'at '));
}
/** The only number in a sentence that names no unit: "ten on top", "再加五". Minutes, as everybody means it. */
function bareNumber(s) {
  if (seconds(s).length || timesIn(s).length || PAST_TO.test(s)) return null;
  const zh = HAN.test(s), all = [...s.matchAll(zh ? /\d+|[一二两三四五六七八九十]+/gu : new RegExp(`(?<![\\w.:'-])(?:${NUMBER})(?![\\w.:'-])`, 'gi'))].map(([word]) => ({ word, n: (zh ? zhNumber : number)(word) })).filter(({ word, n }) => n > 0 && n <= 180 && !/^(?:an?|one|一)$/i.test(word));
  return all.length === 1 ? all[0] : null;
}
/** The length the words name, in seconds, read by code alone; else 0. Of several in the sentence, the one pointed at. */
function lengthMeant(words, s) {
  const low = String(words ?? '').toLowerCase().trim(), all = [...new Set(seconds(s))];
  if (all.length === 1) return all[0];
  const here = seconds(low);
  if (all.length) return here.length === 1 && all.includes(here[0]) && s.includes(low) ? here[0] : 0;
  const bare = bareNumber(s);
  return bare && low.includes(bare.word) ? bare.n * 60 : 0;
}
/** The time of day: { h, m, half }, read by code alone; else null. Of several, the one pointed at. */
function timeMeant(words, s) {
  const low = String(words ?? '').toLowerCase().trim(), apart = (all) => [...new Map(all.map((t) => [`${t.h % 12}:${t.m}`, t])).values()];
  const all = apart(clocks(s)), here = !low || !s.includes(low) ? [] : apart(timesIn(HAN.test(s) ? low : `at ${low.replace(/^(?:at|by|around|about) /, '')}`));
  const it = all.length === 1 ? all[0] : here.length === 1 ? here[0] : null;
  return it && { ...it, half: it.half || halfSaid(low) || halfSaid(s) };
}

// ---- the plain line, out of what was checked ------------------------------------------------
const span = (n, zh) => { const [k, en, han] = n % 60 ? [n, 'second', '秒'] : [n / 60, 'minute', '分钟']; return zh ? `${k}${han}` : `${k} ${en}${k === 1 ? '' : 's'}`; };
const pad = (m) => String(m).padStart(2, '0');
function clockWords({ h, m, half }, zh) {
  const pm = half === 'pm' || (half === 'exact' && h >= 12), told = Boolean(half), k = h % 12 || 12;
  if (!zh) return `${k}${m ? `:${pad(m)}` : ''}${told ? (pm ? ' pm' : ' am') : ''}`;
  const part = !told ? '' : pm ? (k === 12 ? '中午' : k < 6 ? '下午' : '晚上') : k === 12 || k < 5 ? '凌晨' : '早上';
  return `${part}${k}点${m ? `${m}分` : ''}`;
}
/** without: the time and the day, which stand elsewhere in the line. */
const bareName = (x) => String(x ?? '').replace(/["“”「」]/gu, '').replace(/^(?:the|a|an|my|some|our) /i, '').replace(/[\s.,!。，！]+$/u, '').trim();
/** The thing in the person's words, or ''. A word nobody said is left out; of Chinese, every character was said. */
function own(thing, s, without = []) {
  let it = String(thing ?? '');
  for (const w of without) if (w) it = it.replace(new RegExp(`(?:\\b(?:at|on|by|in|for) )?${String(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i'), '');
  it = bareName(it);
  if (/^(?:(?:count ?down )?timers?|alarms?|reminders?|the time|time|计时器?|闹钟|提醒|时间)$/i.test(it)) return '';       // the tool, and no thing it is for
  if (!it || [...it].length > 40) return '';
  if (HAN.test(it)) { const flat = s.replace(/\s/g, ''); return [...it.toLowerCase().replace(/\s/g, '')].every((c) => flat.includes(c)) ? it : ''; }
  if (said(it, s)) return it;
  const kept = it.split(/\s+/).filter((w) => saidSo(w, s)).join(' ');
  return kept && said(kept, s) ? bareName(kept) : '';
}
/** What to offer for a form: [{ line, do, seconds, at, count }], at most two, or []. The rest says what the rules must
 *  make of the line (does): a line they read another way is not offered. */
export function linesOf(frame, now, { zone = '' } = {}) {
  const { s, both } = now, zh = HAN.test(s), say = (en, han) => (zh ? han : en), offer = (line, more) => ({ line, ...more });
  // which one: the one that was named, or the only one. Else it is asked: two of them, the model's first
  const which = (all) => { const it = all.find((x) => x.name === frame.name), alike = all.filter((x) => x.name === it?.name && x.label !== it.label); return !it ? [] : alike.length ? [it, alike[0]] : it.said || all.length === 1 ? [it] : [it, ...all.filter((x) => x !== it)].slice(0, 2); };
  const timer = (all, does, seconds = 0) => which(all).filter((t) => t.label || now.timers.length === 1).map((t) => offer(timerLine({ do: does, seconds, label: t.label }, zh), { does, ...(seconds ? { seconds } : {}) }));
  const longer = (all, n) => timer(all, 'add', n);
  const thing = own(frame.thing, both, [frame.words, frame.day]);
  if (frame.deed === 'start_timer') {
    const n = lengthMeant(frame.words, s), fresh = n && offer(thing ? say(`set a timer for ${span(n)} for ${thing}`, `设一个${span(n, true)}的${thing}计时器`) : say(`set a timer for ${span(n)}`, `设一个${span(n, true)}的计时器`), { does: 'start', seconds: n });
    // one that runs for the same thing: most likely that one is meant, and it is asked
    const same = n && thing ? now.timers.find((t) => t.said && partSaid(t.label, thing.toLowerCase())) : null;
    return !n ? [] : same ? [...longer([same].map((t) => ({ ...t, name: frame.name })), n), fresh] : [fresh];
  }
  if (frame.deed === 'more_time') { const n = lengthMeant(frame.words, s); return n ? longer(now.timers, n) : []; }
  // a small model takes one for the other ("wait, not while I'm out"): where it says stop, holding it is the second row
  if (frame.deed === 'stop_timer') { const all = timer(now.timers, 'stop'), held = now.timers.find((t) => t.name === frame.name)?.paused; return all.length === 1 && !held ? [...all, ...timer(now.timers, 'pause')] : all; }
  if (frame.deed === 'pause_timer') return timer(now.timers.filter((t) => !t.paused), 'pause');
  if (frame.deed === 'resume_timer') return timer(now.timers.filter((t) => t.paused), 'resume');
  if (frame.deed === 'cancel_reminder') return which(now.reminders).map((r) => offer(say(`cancel the ${r.label} reminder`, `取消${r.label}的提醒`), { does: 'cancel' }));
  if (frame.deed === 'set_reminder' || frame.deed === 'move_reminder') {
    const at = timeMeant(frame.words, s);
    // a day was said, and the form does not say which one is meant: a line without it would be about another day
    if (!at || (now.days.length && !frame.day && (frame.deed === 'set_reminder' || now.days.length > 1))) return [];
    const to = frame.day || now.days[0] || '';
    // one that runs on the glasses stays within today
    const moves = (r) => (to && !r.saved ? null : offer(say(`move the ${r.label} reminder to ${to ? `${to} at ` : ''}${clockWords(at)}`, `把${r.label}的提醒改到${to}${clockWords(at, true)}`), { does: 'move', at, day: Boolean(to) }));
    if (frame.deed === 'move_reminder') return which(now.reminders).map(moves).filter(Boolean);
    if (!thing) return [];
    // one that is there for the same thing: most likely that one is meant, and it is asked
    const same = now.reminders.find((r) => partSaid(r.label, thing.toLowerCase())), moved = same ? [moves(same)].filter(Boolean) : [];
    const verb = new RegExp(`\\b(?:to|and|must|should|gotta) ${thing.split(' ')[0].toLowerCase().replace(/[^\w'-]/g, '.')}\\b`).test(s);
    const line = (at, day) => offer(zh ? `${day}${clockWords(at, true)}提醒我${thing}` : `remind me ${day ? `${/^(?:mon|tues|wednes|thurs|fri|satur|sun)day$/i.test(day) ? 'on ' : ''}${day} ` : ''}at ${clockWords(at)} ${verb ? 'to' : 'about'} ${thing}`, { does: 'set', at });
    if (frame.day) return [...moved, line(at, frame.day)];
    // "at seven", said in the evening: the clock step would ask which one, so both are offered, the likelier one first
    const first = nextTime(at, { zone }), halves = whichHalf(at, first.at, { zone }) ? ['am', 'pm'].map((half) => ({ ...at, half })) : [at];
    if (halves.length > 1 && minutesIn(first.at, { zone }) >= 12 * 60) halves.reverse();
    // too far off for a clock on the glasses: later today or tomorrow, said so
    return [...moved, ...halves.map((t) => line(t, nextTime(t, { zone }).at ? '' : passedToday(t, { zone }) ? say('tomorrow', '明天') : say('today', '今天')))].slice(0, 3);
  }
  // on another list than the shopping list (what is to be done, what to pack) the line does not call it that
  const off = now.other ? say('my list', '清单') : say('my shopping list', '购物清单');
  if (frame.deed === 'swap') { const a = own(frame.old, both), b = own(frame.new, both); return a && b && a !== b ? [offer(say(`replace ${a} with ${b} on ${off}`, `把${off}里的${a}换成${b}`), { does: 'change' })] : []; }
  const given = [frame.things ?? []].flat(), things = [...new Set(given.map((x) => own(x, both)))].filter(Boolean), and = things.join(zh ? '和' : ' and ');
  if (!things.length || given.some((x) => !own(x, both))) return [];
  const todo = frame.deed === 'to_do', list = say(todo ? 'my to-do list' : 'my shopping list', todo ? '待办清单' : '购物清单');
  if (['buy', 'to_do'].includes(frame.deed)) return [offer(say(`add ${and} to ${list}`, `把${and}加到${list}`), { does: 'add', count: things.length })];
  if (frame.deed === 'take_off') return [offer(say(`remove ${and} from ${off}`, `把${and}从${off}里删掉`), { does: 'change' })];
  if (frame.deed === 'tick_off') return [offer(say(`tick off ${and} on ${off}`, `把${and}从${off}里划掉`), { does: 'change' })];
  return [];
}
/** Did the rules read the line as it was meant? deed: what they made of it. */
export function does(want, deed) {
  const at = deed.time ?? deed.when?.time ?? deed, later = ({ h, half }) => (half === 'exact' ? h >= 12 : half ? half === 'pm' : null);
  if (want.at && later(want.at) !== null && later(at) !== null && later(want.at) !== later(at)) return false;
  if (want.at ? !(at.h % 12 === want.at.h % 12 && at.m === want.at.m) : want.seconds && deed.seconds !== want.seconds) return false;
  if (want.day !== undefined && want.day !== Boolean(deed.when?.day)) return false;
  return want.does === 'set' ? ['set', 'clock'].includes(deed.do) : want.does === 'cancel' ? ['cancel', 'stop'].includes(deed.do) : deed.do === want.does && (!want.count || deed.items?.length === want.count);
}
/** The sentence as the checks read it. */
export const readAs = async (sentence) => plain(await simple(cleaned(String(sentence ?? '').trim()))).toLowerCase();
