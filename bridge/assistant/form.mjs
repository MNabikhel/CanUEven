// What a person means, when no rule is sure: the model that is chosen fills in a short form from the person's
// sentence, and code does the rest. The model gets the sentence and the fixed list below, nothing else: no
// conversation, no notes, no names of lists or apps, nothing from a service.
//
// Code decides. Every word the model puts in a gap must be in the sentence, lengths and times of day are worked out
// by code, and an order is carried out by writing it in the plain words that the rules already take (plainly), so
// that it goes through the same functions, with the same undo and the same tap. A form that does not pass is
// asked back ("Timer, eggs, 6:30?"), never guessed at.
import { lengthOfTime, number, zhNumber } from '../features/said.mjs';
import { timerRequest } from '../features/timers.mjs';
import { plain, simple, HAN } from './phrases.mjs';

// ---- the fixed list -------------------------------------------------------------------------------------
// of: whose switch under "What the assistant may use" it hangs on ('' for none). gaps: what the form may hold.
export const ACTIONS = [
  { do: 'timer', of: 'own:timers', gaps: ['time', 'name'], means: 'start a countdown of a length of time' },
  { do: 'reminder', of: 'own:timers', gaps: ['time', 'text'], means: 'remind them of something, after a while or at a time of day' },
  { do: 'stopwatch', of: 'own:timers', gaps: ['name'], means: 'time how long something takes (not counting things)' },
  { do: 'timer_stop', of: 'own:timers', gaps: ['name'], means: 'cancel or stop a timer or reminder that runs' },
  { do: 'timer_pause', of: 'own:timers', gaps: ['name'], means: 'pause a timer' },
  { do: 'timer_resume', of: 'own:timers', gaps: ['name'], means: 'let a paused timer go on ("carry on", "keep going")' },
  { do: 'timer_add', of: 'own:timers', gaps: ['time', 'name'], means: 'give a running timer more time' },
  { do: 'timer_left', of: 'own:timers', gaps: ['name'], means: 'how long is left or how long until one, or which timers and reminders there are' },
  { do: 'list_add', of: 'own:lists', gaps: ['items'], means: 'put things on their list or shopping' },
  { do: 'list_off', of: 'own:lists', gaps: ['items'], means: 'take things off the list, or they have them now' },
  { do: 'list_show', of: 'own:lists', gaps: [], means: 'see the list' },
  { do: 'note', of: 'own:notes', gaps: ['text'], means: 'keep a fact, a record or a measurement for later' },
  { do: 'note_find', of: 'own:notes', gaps: ['text'], means: 'ask for something they noted before; text: what it is about' },
  { do: 'todo_add', of: 'service:todos', gaps: ['text'], means: 'add a task to their to-dos' },
  { do: 'todo_show', of: 'service:todos', gaps: [], means: 'see their to-dos' },
  { do: 'calendar', of: 'service:calendar', gaps: ['time'], means: 'their meetings and appointments; time: which day' },
  { do: 'captions_on', of: 'own:captions', gaps: [], means: 'write down what people around are saying' },
  { do: 'captions_off', of: 'own:captions', gaps: [], means: 'stop writing down what is said' },
  { do: 'translate', of: 'own:interpreter', gaps: ['text'], means: 'interpret a conversation; text: the language' },
  { do: 'open', of: '', gaps: ['text'], means: 'open an app or a screen; text: its name' },
  { do: 'app', of: '', gaps: [], means: 'count, record or change something in one of their apps' },
  { do: 'undo', of: '', gaps: [], means: 'take back what was just done' },
  { do: 'other', of: '', gaps: ['text'], means: 'asks to have something done that nothing here does (send, call, buy, pay, book, control a device)' },
  { do: 'ask', of: '', gaps: [], means: 'anything else: a question, a sum, chat, advice' },
];

const EXAMPLES = [
  ['um set one for seven minutes, the rice', '{"orders":[{"do":"timer","time":"seven minutes","name":"rice"}]}'],
  ['remind me at half five to ring the vet and put stamps on the list', '{"orders":[{"do":"reminder","time":"at half five","text":"ring the vet"},{"do":"list_add","items":["stamps"]}]}'],
  ['the pizza is in, shout when twenty minutes are up', '{"orders":[{"do":"timer","time":"twenty minutes","name":"pizza"}]}'],
  ['flat two had another, er, twelve litres', '{"orders":[{"do":"note","text":"flat two had another, er, twelve litres"}]}'],
  ['got the bin bags', '{"orders":[{"do":"list_off","items":["bin bags"]}]}'],
  ['the gate code is 4471, don\'t let me forget', '{"orders":[{"do":"note","text":"the gate code is 4471"}]}'],
  ['how long do you boil an egg', '{"orders":[{"do":"ask"}]}'],
  ['nine hundred metres in six minutes, what speed is that', '{"orders":[{"do":"ask"}]}'],
  ['cable run, four millivolts a metre, ten amps, thirty metres', '{"orders":[{"do":"ask"}]}'],
  ['text my brother I am late', '{"orders":[{"do":"other","text":"text my brother"}]}'],
  ['过十分钟叫我收衣服', '{"orders":[{"do":"reminder","time":"过十分钟","text":"收衣服"}]}'],
];

export const system = (actions) => [
  'The wearer of smart glasses said one thing. Fill in the form: what they want, one entry for each thing they ask for.',
  'Copy the words in time, name, text and items exactly as they said them. Never add, translate or work anything out. Leave a gap out when they did not say it.',
  'A question about the world, a sum or chat is "ask". Telling something that happened, to be kept, is "note".',
  ...actions.map((a) => `${a.do}${a.gaps.length ? ` (${a.gaps.join(', ')})` : ''}: ${a.means}`),
  'Examples:',
  ...EXAMPLES.map(([s, f]) => `${s}\n${f}`),
].join('\n');

export const schema = (actions) => ({
  name: 'form',
  schema: {
    type: 'object', additionalProperties: false, required: ['orders'],
    properties: { orders: { type: 'array', minItems: 1, maxItems: 4, items: {
      type: 'object', additionalProperties: false, required: ['do'],
      properties: { do: { type: 'string', enum: actions.map((a) => a.do) }, time: { type: 'string', maxLength: 60 }, name: { type: 'string', maxLength: 60 }, text: { type: 'string', maxLength: 300 }, items: { type: 'array', maxItems: 12, items: { type: 'string', maxLength: 60 } } },
    } } },
  },
});

/** Asked only to look something up: when that does not pass, nothing is lost by an ordinary answer. */
export const onlyLooks = (entries) => entries.every((o) => LOOKS.has(o.do) || o.do === 'ask');
/** The model's reply as [{ do, time, name, text, items }]; null when it is no form. */
export function readForm(reply, actions = ACTIONS) {
  const raw = String(reply ?? '').replace(/^[\s\S]*<\/think(?:ing)?>/i, ''), from = raw.indexOf('{'), to = raw.lastIndexOf('}');
  if (from < 0 || to <= from) return null;
  let v;
  try { v = JSON.parse(raw.slice(from, to + 1)); } catch { return null; }
  const all = Array.isArray(v?.orders) ? v.orders : v?.do ? [v] : null;
  if (!all?.length || all.length > 4) return null;
  const str = (x) => (typeof x === 'string' || typeof x === 'number' ? String(x).trim().replace(/^["'“”‘’「『]+|["'“”‘’」』.,，。;；!！?？]+$/gu, '').trim() : '');
  const out = all.map((o) => ({
    do: str(o?.do), time: str(o?.time), name: str(o?.name), text: str(o?.text),
    items: (Array.isArray(o?.items) ? o.items : typeof o?.items === 'string' ? [o.items] : []).map(str).filter(Boolean),
  }));
  return out.every((o) => actions.some((a) => a.do === o.do)) ? out : null;
}

// ---- is it worth asking ---------------------------------------------------------------------------------
// The model is asked for its form only when something in the words could be an order, or a question about one's
// own things. A question about the world and plain talk are answered as they always were, with nothing before it.
const LEAD = "^(?:(?:so|and|but|um+|uh+|er+|oh|hey|okay|ok|please|right|actually|also|now|no|yeah|yes|just)[ ,.]+)*(?:(?:can|could|would|will) you (?:please )?|i (?:need|want)(?: you)? to |i'd like (?:you )?to |let's |let me )?(?:please )?";
const DOING = new RegExp(`${LEAD}(?:set|start|stop|cancel|pause|resume|add|put|stick|throw|chuck|note|write (?:down|that)|jot|remember|keep|save|make (?:a|that|it|the)|cross|tick|take|remove|delete|clear|scrap|open|close|show|turn|switch|send|text|call|phone|ring|message|e-?mail|buy|order|pay|book|count|log|mark|record|move|change|give (?:me|us|it|them)|wake|buzz|ping|nudge|time(?: this| that| me)?\\b|let me know|don't let me|got|bought|done|finished|carry on|go on|undo|forget|scratch|another|one more|point)\\b`, 'i');
const ABOUT = /\b(?:timers?|alarms?|remind\w*|stopwatch|countdown|lists?|note[ds]?|noting|calendar|diary|meetings?|appointments?|captions?|subtitles?|flash ?cards?|don't let me forget|meant to be|change it|interpreter|translat\w*|to-?dos?|tasks?)\b|\b(?:did|have|had) (?:i|we)\b|\bi(?:'ve| have| just)? (?:put|parked|left|gave|took|fed|paid|owe|did|finished|got|bought)\b|\bwhat did i\b|\bleft\b.*\?|\bhow (?:long|much) (?:is )?left\b|\bmy next\b|\b(?:\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|ninety|half an?) (?:and a half )?(?:more )?(?:seconds?|minutes?|mins?|hours?)\b/i;
const WRITING = new RegExp(`${LEAD}(?:write (?!down|that\\b|(?:it )?(?:on|to) )|explain|describe|tell me (?!when|how long)|give me (?:a|an|some|the|ideas)\\b(?! (?:\\w+ )?(?:minutes?|seconds?|hours?|timer|shout|buzz))|help|recommend|suggest|how (?:do|would|can|should)|what (?:should|would|could|is a|are some))\\b`, 'i');
// an order as it starts, or words that are about one's own lists, timers and notes wherever they stand
const ZH_DOING = /^(?:(?:嗯|呃|那个?|然后|哎|喂|请|麻烦|现在|先|再)[，,\s]*)*(?:帮我|给我|替我)?(?:提醒|叫我|定|设|计时|倒计时|记|加|添|写下|取消|停|暂停|继续|打开|关|删|划|翻译|发|撤销|开始|算了|再|买了|拿了|数|过|等)|提醒我|叫我|喊我|清单[里上]?|记[下住]|记一[下笔]|数一下|买了|拿了|加[到进上]|里加|[0-9一二两三四五六七八九十半]+(?:分钟|秒|个?小时|点)[半钟]?(?:后|以后|之后|提醒|叫)|闹钟|待办|字幕|删掉|划掉|[大小]一点/u;
// a question about the world or a text to be written, whatever words it has in it
const ASKS_WORLD = /^(?:(?:so|and|but|um+|uh+|er+|oh|hey|okay|ok|please|right)[ ,.]+)*(?:what(?!'s (?:on|left|next))|why|how(?! (?:long|much)(?: is| do i have| have i got)? (?:left|till|until|before))|who|where|which|is|are|was|were|does|do(?!n't)|can (?!you (?:set|start|add|remind|open|stop|cancel|put|show|take|write down|note|make|change|mark|move|give|wake|count|log|pause|send|text|call|turn|switch|keep|save|remember|clear|delete|cross|tick|let me know))|could (?!you (?:set|start|add|remind|open|stop|cancel|put|show|take|write down|note|make|change|mark|move|give|wake|count|log|pause|send|text|call|turn|switch|keep|save|remember|clear|delete|cross|tick|let me know))|should|would|will|has|have)\b/i;
const OWN_THING = /\b(?:my|our)\b.{0,30}\b(?:timers?|reminders?|lists?|notes?|calendar|meetings?|appointments?|to-?dos?|tasks?)\b|\b(?:timers?|reminders?|lists?|notes?|meetings?|appointments?)\b.{0,30}\b(?:do i have|have i got|left)\b|\b(?:did|have|had) i (?:note|say|tell|put|park|pay|feed|take|write|add|do)\b|\bwhat did i\b|\bmy next (?:meeting|appointment|class|thing|one)\b|\bhow (?:long|much)(?: longer)?(?: is| do i have| have i got)? left\b|\bleft (?:on|till|until)\b/i;
const ZH_ASKS_WORLD = /什么|哪|几(?=分|点|岁|种)|多[远长久少高大]|区别|准不准|够不够|对不对|好不好|还是|要不要|有什么|不对|老要|为什么|为何|怎么|怎样|如何|是什么|什么是|多少|[吗么]\s*[?？]?$|[?？]$|是不是|会不会|能不能|有没有|推荐|建议|写[一首篇封]|讲[一个]|解释/u;
const ZH_RECORD = /欠|[0-9一二两三四五六七八九十百]+(?:块|毫升|次|杯|号)|(?:又|刚).{0,6}了/u;
const ZH_OWN = /我的|我.{0,8}(?:清单|提醒|计时|记|会议|日程|待办)|还剩|还有多久|提醒我/u;
// something said to be kept or counted: a number, or a few words
const RECORD = /\b(?:done|too|as well|more|again|lap|point|tally|skip)\b|\b(?:moved|reads?|had|has had|gets?|got)\b.*|\boh and\b|\d|\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|hundred|double oh)\b/i;
const FEELS = /^(?:i'm|i am|i've been|i feel|i want to (?:learn|start|get)|i had an? (?:argument|fight|bad|long|rough)|my \w+ (?:hurts|is|has been)|that reminds|make that sentence|make it rhyme|make a case\b)/i;
export async function worthAsking(text) {
  const s = (await simple(plain(text))).replace(/[’‘]/g, "'");
  if (s.length > 300 || s.length < 2) return false;
  if (HAN.test(s)) return /为什么|怎么|老要|不对吧|会不会|什么好/u.test(s) && !/提醒我|清单|记[下住]/u.test(s) ? false : ZH_ASKS_WORLD.test(s) ? ZH_OWN.test(s) : ZH_DOING.test(s) || ZH_RECORD.test(s);
  if (/\bno idea (?:how|what)\b/i.test(s)) return false;
  if (FEELS.test(s) && !/\b(?:remind|timer|list|note)\b/i.test(s)) return false;
  if (ASKS_WORLD.test(s) || /\?\s*$/.test(String(text).trim()) && !DOING.test(s)) return OWN_THING.test(s);
  if (WRITING.test(s) && !/\bmy (?:\w+ )?(?:timer|list|notes?|calendar|meetings?)\b|\bremind me\b|\btimer\b|\bcaptions?\b/i.test(s)) return false;
  if (/\b(?:discussion|conversation|story|thank you note)\b|^(?:your|no, i meant|i don't get)\b/i.test(s)) return false;
  // a short thing said that is no question: an order in few words, or something to keep
  return DOING.test(s) || ABOUT.test(s) || (RECORD.test(s) && s.split(/\s+/).length <= 30);
}

// ---- only what the person said --------------------------------------------------------------------------
const SMALL = new Set(['the', 'a', 'an', 'my', 'your', 'our', 'some', 'to', 'of', 'on', 'for', 'and', 'with', 'in', 'at', 'just', 'please', 'is', 'it', 'that']);
const stem = (w) => w.toLowerCase().replace(/'s$/, '').replace(/ies$/, 'y').replace(/(?<=[^s])s$/, '').replace(/(?:ing|ed)$/, '') || w;
const wordsOf = (s) => String(s).toLowerCase().replace(/[’‘]/g, "'").match(/[\p{L}\p{N}]+(?:'[\p{L}]+)*/gu) ?? [];
const chars = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
/** Are these words there, in this order, with nothing but small words and hesitations between them? */
export function saidSo(value, low) {
  if (HAN.test(value)) return chars(low).includes(chars(value));
  const all = wordsOf(low), want = wordsOf(value).map(stem).filter((w, i, a) => !SMALL.has(w) || a.length === 1);
  if (!want.length) return false;
  for (let i = 0; i < all.length; i++) {
    let n = 0;
    for (let k = i; k < all.length && n < want.length; k++) {
      if (stem(all[k]) === want[n]) n++;
      else if (!n || !(SMALL.has(all[k]) || /^(?:um+|uh+|er+)$/.test(all[k]))) break;
    }
    if (n === want.length) return true;
  }
  return false;
}
const NUMBERS = /\d+(?:[.:]\d+)?|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|half|quarter)\b|[零〇一二两兩三四五六七八九十百千半]+/giu;
/** The numbers of the sentence that no gap holds: a sign that something was left out. "one" and 一 alone are mostly not numbers. */
export function unused(low, values) {
  const held = values.join(' ').toLowerCase(), heldWords = new Set(wordsOf(held));
  const figures = new Set(held.match(NUMBERS));
  return [...low.replace(/\b(?:the|that|this|another|which|no) one\b|\bone (?:of|more time)\b|一下|一个|一個|一次|一点/giu, ' ').matchAll(NUMBERS)].map((m) => m[0]).filter((n) => (HAN.test(n) ? !held.includes(n) : /^\d/.test(n) ? !figures.has(n) : !heldWords.has(n)));
}
const CUE = /\b(?:cancel|stop|delete|remove|clear|off|no more|scrap|forget|kill|end|finished|done|got|bought|packed|ticked?|cross(?:ed)?|drop|dismiss|don't need|sorted|have|had|enough)\b|取消|停|删|划掉|去掉|不要|不用|买了|買了|拿了|好了|完/i;
const TAKES_AWAY = new Set(['timer_stop', 'list_off']);
const STOPS = /\b(?:cancel|stop|delete|remove|clear|scrap|forget|kill|end|finished|done|drop|dismiss|abort|no more|no longer|don't (?:need|want)|never ?mind)\b|\b(?:turn|switch|shut)\b.{0,30}\boff\b|取消|停|删|划掉|去掉|关|不要|不用|算了|好了|完/i;
// "stop the music" is about no timer
const OF_TIME = /timer|alarm|reminder|countdown|stopwatch|\b(?:it|that|this|them|one|everything|all|both)\b|^\W*(?:please )?\w+\W*$|计|计時|定时|闹钟|提醒|秒表|它|那个|这个|都|^.{1,4}$/i;
const EVERY = /\b(?:all|both)(?: (?:of )?(?:the|my|these|those))?(?: [\w-]+)? (?:timers|reminders|alarms|countdowns)\b|\b(?:cancel|stop|end|clear|delete|remove|scrap|kill|pause)(?: them)? (?:all|both|everything|every (?:single )?(?:one|timer|reminder))\b|\b(?:them all|all of them|both of them|every timer|everything off)\b|所有|全部|都(?:停|取消|关|删)|(?:停|取消|关|删)[掉了]?一切/i;

// ---- what was said against it ---------------------------------------------------------------------------
// what changes nothing may be shown also when the sentence has a "not" in it
const LOOKS = new Set(['timer_left', 'list_show', 'note_find', 'todo_show', 'calendar']);
const NO_HARM = /\b(?:don't|do not) (?:let me )?forget(?: to| that)?\b|\b(?:don't|do not|no longer) (?=(?:need|want)\b(?!(?: \w+)? to\b))|\bwhy (?:don't|not)(?: you)?\b|\bnever ?mind\b|\bi (?:don't|do not) (?:know|mind)\b|\bdon't worry\b|^(?:(?:oh|um|uh) )*(?:no|nah)[,.]|别(?:让我)?忘[了记]?|不要忘[了记]?|(?:不要|不用)了|不要(?=[^取停删关划加设定提叫记]{1,8}了)|特别|别的|分别|没问题/g;
const NOT = /\b(?:not|never|cannot|nobody|without)\b|n't\b|\bdont\b|\bno\b(?! more\b)|别|不要|不用|不必|没|勿|甭/;
// they are short of it: nothing to take off the list
const SHORT_OF = /\bno more\b(?!.*\blist\b)|\bout of\b|\b(?:ran|running) (?:out|low)\b|\b(?:need|have|got) to (?:get|buy|pick)\b|\bneed (?:more|some)\b|用完|喝完|吃完|要买|得买/;
const QUOTED = /\b(?:he|she|they|someone|somebody|mum|mom|dad|boss|wife|husband)\b[^,.]{0,12}\b(?:said|says|told|asked|shouted)\b|(?:他|她|他们|有人|妈妈|爸爸|老板|老婆|老公)(?:刚才?)?(?:说|让|叫)/;
/** Is this order spoken against in the sentence: "don't cancel it", "I haven't got the milk", "she said stop"? */
function against(o, low, values) {
  if (LOOKS.has(o.do)) return false;
  let rest = low;
  for (const v of values) rest = rest.split(v.toLowerCase().replace(/[’‘]/g, "'")).join(' ');   // "remind me not to ring": the "not" is kept
  rest = rest.replace(NO_HARM, ' ');
  if (NOT.test(rest)) return true;
  if (o.do === 'list_off' && SHORT_OF.test(rest)) return true;
  return TAKES_AWAY.has(o.do) && QUOTED.test(rest);
}
// "cancel the pasta timer", and the form has no name: another timer could be the one that goes
const NAMES_ONE = /\b(?:the|my) (?!(?:running|current|same|other|only)\b)(?:[\w'-]+ ){1,3}?(?:timer|alarm|reminder|countdown)\b|\b(?:timer|alarm|reminder|countdown) (?:for|called|named) (?!(?:now|me|today)\b)/;
const namesOne = (low) => NAMES_ONE.test(low) || /(?:取消|停|继续|关)[^计定闹倒]{1,8}(?:计时|定时|闹钟|倒计时)/.test(low.replace(/停止|暂停|停下|关闭/g, '停').replace(/[掉了的我]|那个|这个|一下|所有|全部/g, ''));

// ---- the whole of a time --------------------------------------------------------------------------------
/** Every length of time in the sentence: "five minutes" out of "twenty five minutes" is none of them. */
function lengths(low) {
  const all = [];
  let rest = low.replace(/,?\s*\b(?:um+|uh+|er+)\b,?/g, '').replace(MORE_OF, '');
  for (let t = lengthOfTime(rest); t; rest = rest.slice(t.to), t = lengthOfTime(rest)) all.push(t.seconds);
  return all;
}
const WHEN = /\b(?:tomorrow|tonight|morning|afternoon|evening|night|noon|midnight|(?:mon|tues|wednes|thurs|fri|satur|sun)day|next week|weekend|[ap]\.?m(?![a-z]))|明天|明早|明晚|后天|今晚|早上|上午|中午|下午|晚上|凌晨|周[一二三四五六日末天]|星期|下周/g;
/** Is this time of day all of what they said: not "six" out of "half past six", and no "tomorrow" or "pm" left behind? */
function wholeClock(time, low, what) {
  const v = time.toLowerCase().replace(/[’‘]/g, "'"), held = `${v} ${what.toLowerCase()}`;
  if ((low.match(WHEN) ?? []).some((w) => !held.includes(w))) return false;
  const at = low.indexOf(v);
  if (at < 0) return true;
  return !/(?:\b(?:half|quarter|past|twenty|thirty|forty|fifty)|\d[:.]?)[\s-]*$/.test(low.slice(0, at))
    && !/^(?:[:.]\d|\s*(?:\d|(?:thirty|fifteen|forty|fifty|oh|seconds?|minutes?|mins?|hours?|days?|weeks?)\b)|半|刻|[零一二三四五六七八九十]|分|秒|小时|个)/.test(low.slice(at + v.length));
}
const SENDS = /^(?:(?:please|can you|could you|would you)[ ,]+)*(?:send|text|message|e-?mail|call|phone|ring|buy|order|pay|book|post|reply|forward|unlock|turn (?:on|off)|switch (?:on|off))\b/i;

// ---- in the plain words the rules take ------------------------------------------------------------------
const span = (seconds, zh) => {
  const h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60, s = seconds % 60;
  return (zh ? [h && `${h}小时`, m && `${m}分钟`, s && `${s}秒`] : [h && `${h} hour${h > 1 ? 's' : ''}`, m && `${m} minute${m > 1 ? 's' : ''}`, s && `${s} second${s > 1 ? 's' : ''}`]).filter(Boolean).join(zh ? '' : ' ');
};
const short = (seconds) => (seconds >= 3600 ? `${Math.floor(seconds / 3600)}:${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`);
const MORE_OF = /\bmore (?=(?:hour|minute|second)s?\b)/gi;                  // "five more minutes"
/** The length of time that the words for it say, when they say one and nothing else; 0 otherwise. */
export function secondsOf(time) {
  const s = String(time).replace(/^(?:in|for|after|过|再过)\s*/iu, '').replace(/\s*(?:from now|later|之后|以后|后)$/iu, '').replace(/^(?:another|a further|about|like|an extra)\s+/i, '').replace(MORE_OF, ''), t = lengthOfTime(s);
  if (!t) return 0;
  return /^[\s,]*(?:more|extra|钟|鐘)?[\s,.]*$/iu.test(s.slice(0, t.from) + s.slice(t.to)) ? t.seconds : 0;
}
const tidy = (s) => String(s).replace(/^(?:the|a|an|my)\s+/i, '').replace(/\s+(?:timer|reminder|alarm|countdown|one|thing)$/i, '').replace(/(?:的)?(?:计时器?|定时器?|提醒|闹钟)$/u, '').replace(/^(?:timer|reminder|alarm|countdown|one|the|it|that)$/i, '');
const upper = (s) => (/^[a-z]/.test(s) ? s[0].toUpperCase() + s.slice(1) : s);

/** One entry of the form, checked against the sentence: { canon, kind, line } or { fail } (why) or { line, canon, ask: true }.
 *  canon: the order in plain words. kind: what the rules must then make of it. line: how it is asked back. */
export function plainly(o, low, zh) {
  const t = (en, z) => (zh ? z : en), gaps = ACTIONS.find((a) => a.do === o.do)?.gaps ?? [];
  const has = (g) => gaps.includes(g);
  const values = [has('time') && o.time, has('name') && o.name, has('text') && o.text, ...(has('items') ? o.items : [])].filter(Boolean);
  for (const v of values) if (!saidSo(v, low)) return { fail: 'not-said', value: v };
  if (against(o, low, values)) return { fail: 'against' };
  // a name or a thing on a list that carries a correction, a "don't" or a second order was read wrong
  if ([o.name, ...o.items].some((v) => v && MIXED.test(v.toLowerCase()))) return { fail: 'mixed' };
  const asks = low.replace(/\b(?:don't|do not) (?:let me )?forget\b|别(?:让我)?忘[了记]?|不要忘[了记]?/g, ' ');   // that asks for nothing to be forgotten
  if (o.do === 'list_off' && !CUE.test(asks)) return { fail: 'no-cue' };
  if (o.do === 'timer_stop' && !STOPS.test(asks)) return { fail: 'no-cue' };
  const name = tidy(o.name), time = has('time') ? o.time : '', seconds = time ? secondsOf(time) : 0;
  if (/^timer_(?:stop|pause|resume)$/.test(o.do) && !name && !OF_TIME.test(low)) return { fail: 'no-cue' };
  if (/^timer_(?:stop|pause|resume|add)$/.test(o.do) && !name && !EVERY.test(low) && namesOne(low)) return { fail: 'name' };
  if (seconds && o.do !== 'calendar' && !lengths(low).includes(seconds)) return { fail: 'time' };
  const which = name ? t(` the ${name} timer`, `${name}计时`) : t(' the timer', '计时');
  const out = (canon, kind, line, more = {}) => ({ canon, kind, line, ...more });
  const named = (verb, z) => out(t(`${verb}${which}`, `${z}${which}`), `timer:${verb === 'how long left on' ? 'show' : verb === 'cancel' ? 'stop' : verb}`, t(`${upper(verb)}${which}`, `${z}${which}`));
  switch (o.do) {
    case 'timer': {
      if (!seconds) return { fail: 'time' };
      return out(t(`set a timer for ${span(seconds)}${name ? ` for ${name}` : ''}`, name ? `${span(seconds, true)}后提醒我${name}` : `计时${span(seconds, true)}`), 'timer:start', [t('Timer', '计时'), name, short(seconds)].filter(Boolean).join(t(', ', '，')));
    }
    case 'reminder': {
      const what = o.text.replace(/^(?:to|that|about)\s+/i, '');
      if (!what) return { fail: 'text' };
      if (!time) return out(t(`remind me to ${what}`, `提醒我${what}`), 'timer:when', [t('Reminder', '提醒'), what].join(t(', ', '，')));
      const line = [t('Reminder', '提醒'), what, time].join(t(', ', '，'));
      if (seconds) return out(t(`remind me in ${span(seconds)} to ${what}`, `${span(seconds, true)}后提醒我${what}`), 'timer:start', line);
      if (!wholeClock(time, low, what)) return { fail: 'time' };
      const at = /^(?:at|on|in|tonight|tomorrow|today|this|next|by|around|每|到)\b/i.test(time) || HAN.test(time) ? time : `at ${time}`;
      return out(t(`remind me ${at} to ${what}`, `${at}提醒我${what}`), 'timer:clock|far', line);
    }
    case 'timer_stop': return EVERY.test(low) && !name ? out(t('cancel all timers', '取消所有计时'), 'timer:stop', t('Cancel all timers', '取消所有计时')) : named('cancel', '取消');
    case 'timer_pause': return named('pause', '暂停');
    case 'timer_resume': return named('resume', '继续');
    case 'timer_left': return name ? out(t(`how long left on the ${name} timer`, `${name}计时还剩多久`), 'timer:show', t(`Time left on ${name}`, `${name}还剩多久`)) : out(t('show my timers', '显示计时器'), 'timer:show', t('Your timers', '计时器'));
    case 'timer_add': {
      if (!seconds) return { fail: 'time' };
      const less = /\b(?:less|minus|shorter|shorten|subtract|deduct|reduce)\b|\b(?:take|knock|shave|cut)\b.{0,40}\b(?:off|from)\b|\b(?:seconds?|minutes?|mins?|hours?) off\b|减|少/i.test(low);
      return out(less ? t(`take ${span(seconds)} off${which}`, `${name ? which : ''}减${span(seconds, true)}`) : t(`add ${span(seconds)} to${which}`, `${name ? which : ''}加${span(seconds, true)}`), 'timer:add', `${t(less ? 'Take off' : 'Add', less ? '减少' : '增加')} ${short(seconds)}${name ? `${t(', ', '，')}${name}` : ''}`);
    }
    case 'list_add': case 'list_off': {
      const items = o.items.filter((i) => !/^(?:list|it|them|that|清单)$/i.test(i));
      if (!items.length) return { fail: 'items' };
      const all = items.join(t(', ', '，')), line = `${t(o.do === 'list_add' ? 'Add to the list' : 'Take off the list', o.do === 'list_add' ? '加到清单' : '从清单划掉')}: ${all}`;
      if (o.do === 'list_add') return out(t(`add ${all} to my list`, `把${all}加到清单`), 'list:add|change', line);
      const got = /\b(?:got|have|bought|packed|done|tick|cross)\b|买|買|拿|划|好了/i.test(low);
      return out(got ? t(`cross ${all} off my list`, `清单里划掉${all}`) : t(`remove ${all} from my list`, `从清单删掉${all}`), 'list:change', line);
    }
    case 'list_show': return out(t('show my list', '显示清单'), 'list:show', t('Your list', '清单'));
    case 'note': {
      if (!o.text) return { fail: 'text' };
      const what = o.text.replace(/^(?:that|note that|remember that)\s+/i, '');
      return out(t(`remember that ${what}`, `记住${what}`), 'kept:keep', `${t('Note', '记下')}: ${what}`);
    }
    case 'note_find': { const about = o.text.replace(/^(?:for|about|on|of)\s+/i, ''); return about ? out(t(`what do I have about ${about}`, `我有什么关于${about}的东西`), 'wide', `${t('Look for', '查找')} ${about}`) : out(t('show my notes', '看看我的笔记'), 'kept', t('Your notes', '笔记')); }
    case 'todo_add': return o.text ? out(t(`add ${o.text} to my to-do list`, `把${o.text}加到待办清单`), 'any', `${t('To-do', '待办')}: ${o.text}`) : { fail: 'text' };
    case 'todo_show': return out(t('show my to-do list', '显示待办清单'), 'any', t('Your to-dos', '待办'));
    case 'calendar': {
      const DAY = /\b(?:the day after tomorrow|today|tonight|tomorrow|(?:next |this )?(?:week|weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b|大后天|今天|明天|后天|下周|这周/i;
      const day = DAY.exec(low);                                           // from the sentence: the form may leave the day out
      return out(day ? t(`what's on my calendar ${day[0]}`, `${day[0]}有什么安排`) : t("what's my next meeting", '我下一个会议是什么时候'), 'any', t('Your calendar', '日历'));
    }
    case 'captions_on': return out(t('start captions', '打开字幕'), 'captions', t('Captions on', '打开字幕'));
    // "keep the screen off" is no order about captions: the words have to be about them
    case 'captions_off': return !/caption|subtitle|listen|writing|transcri|record|字幕|记录|记了|听/.test(low) ? { fail: 'words', kind: '', canon: '', line: '' } : out(t('stop captions', '关掉字幕'), 'captions', t('Captions off', '关掉字幕'));
    case 'translate': return o.text ? out(t(`be my ${o.text} interpreter`, `${o.text}翻译`), 'interpreter', `${t('Interpret', '翻译')} ${o.text}`) : out(t('start the interpreter', '打开翻译'), 'interpreter', t('Interpreter', '翻译'));
    case 'open': return o.text ? out(t(`open ${o.text}`, `打开${o.text}`), 'any', `${t('Open', '打开')} ${o.text}`) : { fail: 'text' };
    case 'stopwatch': case 'undo': return { fail: 'nobody' };                // no rule takes it: said as not done
    default: return { fail: 'kind' };
  }
}

// "Did I feed the cat?" asks: a form that would keep or change something on the strength of it is wrong
const ASKS_WHETHER = /^(?:(?:so|and|but|um+|uh+|er+|oh|hey|okay|ok)[ ,.]+)*(?:(?:what|when|where|why|how|who|which) )?(?:did|do|does|have|has|had|is|are|was|were|am|should|shall) (?:i|we|you|it|there|he|she|they|that|this|the|my|our)\b/i;
const ZH_ASKS_WHETHER = /(?:[吗嗎]|了[没沒](?:有)?)\s*[?？。.]?$/;
const ZH_REQUEST = /(?:好|行|可以)[吗嗎]|能不能|帮|幫|请|請|提醒|叫我|记一?下|記一?下/;
const CORRECTED = /(?:\b(?:no,? wait|i mean|sorry,? i mean|scratch that|make that)\b|,\s*(?:no|sorry|actually)\s*,|不对|不對|不是)[,，]?\s*.{0,20}(?:\d|[一二两兩三四五六七八九十]|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|half)\b)/;
const MIXED = /\b(?:don'?t|do not|no,? wait|i mean|scratch that|and (?:then )?(?:set|add|put|remind|start|take|cancel|stop))\b|不要|别|然后/;
const whether = (low) => (HAN.test(low) ? ZH_ASKS_WHETHER.test(low) && !ZH_REQUEST.test(low) : ASKS_WHETHER.test(low));

/** The whole form. { do: 'run', orders: [...] } | { do: 'confirm', orders } | { do: 'cannot', what } | { do: 'ask' }
 *  | { do: 'app' } | { do: 'unclear' } (an order was read into it, and it does not pass) */
// the person's own words of the entries that did not pass, to say that they were left out
const leftWords = (list) => list.map((o) => [o.name, o.text, ...o.items].filter(Boolean).join(' ') || o.time).filter(Boolean).join(', ');
export async function checkForm(entries, text) {
  const low = (await simple(plain(text))).toLowerCase().replace(/[’‘]/g, "'"), zh = HAN.test(low);
  const real = entries.filter((o) => o.do !== 'ask');
  const cannot = real.filter((o) => o.do === 'other');
  // "call it the blue one" is no phone call: a thing that cannot be done counts when the words ask for it
  if (cannot.length && (SENDS.test(low) || (cannot[0].text && saidSo(cannot[0].text, low)))) {
    const others = real.filter((o) => o.do !== 'other' && o.do !== 'app'), read = others.map((o) => plainly(o, low, zh));
    return { do: 'cannot', what: cannot[0].text && saidSo(cannot[0].text, low) ? cannot[0].text : '', orders: read.filter((p) => !p.fail && p.canon), missed: leftWords(others.filter((o, i) => read[i].fail)) };
  }
  if (!real.length || (whether(low) && real.some((o) => !LOOKS.has(o.do) && o.do !== 'app' && o.do !== 'other'))) return { do: 'ask' };
  if (real.some((o) => o.do === 'app' || o.do === 'other')) return { do: 'app' };
  const orders = real.map((o) => plainly(o, low, zh));
  if (orders.some((p) => p.fail)) return { do: 'unclear', why: orders.find((p) => p.fail).fail, orders: orders.filter((p) => !p.fail), missed: leftWords(real.filter((o, i) => orders[i].fail)) };
  // a correction with a number after it ("ten minutes, no, twelve"): which one is meant is not for code to guess
  if (CORRECTED.test(low)) return { do: 'unclear', why: 'corrected', orders: [], missed: leftWords(real) };
  // a number that no gap holds: a time or an amount may have gone lost, so the person looks first
  const left = unused(low, real.flatMap((o) => [o.time, o.name, o.text, ...o.items]).filter(Boolean));
  const starts = orders.filter((p) => /^timer:(?:start|clock|add)/.test(p.kind) || p.kind === 'list:add|change' || p.kind === 'kept:keep');
  if (left.length && starts.length) return { do: 'confirm', orders };
  // two times with two names, in another order than they were said: they may have changed places
  const places = real.filter((o) => o.time && o.name).map((o) => [o.time, o.name].map((v) => low.indexOf(v.toLowerCase())));
  if (places.some(([t, n]) => places.some(([t2, n2]) => t < t2 && n > n2))) return { do: 'confirm', orders };
  if (orders.some((p) => p.kind === 'timer:show') && lengthOfTime(low)) return { do: 'unclear', why: 'time', orders: [] };      // "tell me when it's been forty minutes" asks for a timer
  return { do: 'run', orders };
}

/** Asks the model that is chosen: the entries of its form, or null (no model, too slow, no form). */
// The first sign on the glasses: what kind of order it is, shown as soon as the model has written that much
// (a second or so before the rest of the form). A question or an unknown order shows nothing.
const SIGNS = { timer: ['Timer', '计时器'], reminder: ['Reminder', '提醒'], stopwatch: ['Stopwatch', '秒表'], list_add: ['List', '清单'], list_off: ['List', '清单'], list_show: ['List', '清单'],
  note: ['Note', '笔记'], note_find: ['Notes', '笔记'], todo_add: ['To-do', '待办'], todo_show: ['To-do', '待办'], calendar: ['Calendar', '日历'], captions_on: ['Captions', '字幕'], translate: ['Translate', '翻译'] };
export const sign = (sofar, zh) => { const word = SIGNS[/"do"\s*:\s*"(\w+)"/.exec(sofar)?.[1]]; return word ? `${word[zh ? 1 : 0]}…` : ''; };
export async function fillForm(text, ctx, may) {
  const actions = ACTIONS.filter((a) => !a.of || may(a.of));
  const late = new AbortController(), timer = setTimeout(() => late.abort(), ctx.formMs ?? (Number(process.env.FORM_WAIT_MS) || 20000));
  try {
    const reply = await ctx.write({ system: system(actions), want: plain(text), most: 220, asIs: true, show: (sofar) => sign(sofar, ctx.zh), format: { type: 'json_schema', json_schema: schema(actions) }, unless: late.signal });
    return readForm(reply, actions);
  } catch (e) {
    if (ctx.cancel?.aborted) throw e;
    return null;
  } finally { clearTimeout(timer); }
}
