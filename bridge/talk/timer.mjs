import { ALL_TIMERS } from '../features/basics.mjs';
// What people say about timers: "pasta, eight minutes please", "no, make that twenty", "how are we doing on time?".
// features/timers.mjs knows the plain sentences and glasses/timer.js the timers. A new one is said again in
// plain words; what is about a timer that runs goes to the page, for "that" is settled there (it: true).
import { lostReminder, namesClock, timerRequest } from '../features/timers.mjs';
import { reminderCard, reminderRequest } from '../features/reminders.mjs';
import { isChinese } from '../lib.mjs';
import { loosen } from './words.mjs';
import { REMARK } from './answers.mjs';
import { measured, putRight, inWords } from './times.mjs';
import { NUMBER, number, zhNumber, lengthOfTime } from '../features/said.mjs';

const LET_RUN = /\b(?:let|leave) (?:it|them|the timer) (?:run|go on|finish|running|going)\b|让[它他她]?(?:们)?(?:走|跑|继续)/u;      // "leave it, let it run" holds nothing
// "whatever is counting down for the soup, hold it": one part points at a timer by its name, and the order in another
// says "it". The name, when exactly one of the timers that run is pointed at so and none is set aside
const SET_ASIDE = /\b(?:not|except|but|keep|leave|besides)\b|不是|[别別]|除了|留[着著]|不(?:用|要)(?:动|動|管|停)|先?不(?:管|动|動)|先放/u;
export function pointedAt(sentence, timers) {
  if (SET_ASIDE.test(sentence)) return '';
  const got = timers.filter((t) => {
    const name = String(t.label ?? '').toLowerCase().replace(/^(?:the|my) /, '').replace(/[^\p{L}\p{N}' -]/gu, '').trim();
    if (!name) return false;
    return (/\p{Script=Han}/u.test(name) ? new RegExp(`${name}(?:的)?(?:那个|那一个|计时|定时|倒计时|倒数)`, 'u')
      : new RegExp(`(?:^|[,.;!] *|\\b(?:my|our|that|this|stop|cancel|scrap|kill|delete|remove|drop|pause|resume) )${name} (?:timer|countdown)\\b|\\b(?:timer|countdown|clock|one|counting(?: down)?|timing) (?:for|on) (?:the |my )?${name}\\b|\\bthe ${name} (?:one|timer|countdown)\\b`, 'u')).test(sentence);
  });
  return got.length === 1 ? got[0].label : '';
}

/** "The pasta isn't done, five more minutes": the timers whose names stand anywhere in the sentence, and those that are named to be
 *  left out ("not for the bath"). "Potatoes" is the potato timer; "sweet potato" is that one, and not the potato as well. */
export function namesIn(sentence, timers) {
  const s = String(sentence).toLowerCase(), all = [];
  for (const { label } of timers) {
    const zh = /\p{Script=Han}/u.test(label ?? ''), name = (zh ? loosen(label).s : String(label ?? '')).toLowerCase().replace(/^(?:the|my) /, '').replace(/[^\p{L}\p{N}' -]/gu, '').trim();      // 煮麵 as 煮面, like the sentence
    if (!name) continue;
    const one = zh ? name : `(?<![\\p{L}\\p{N}'-])${name.replace(/(?<=(?:tat|mat)o)es$|(?<=[a-z]{2}[^s])s$/, '')}(?:e?s)?(?![\\p{L}\\p{N}-])`, at = s.search(new RegExp(one, 'u'));
    if (at >= 0) all.push({ label, name, out: new RegExp(zh ? `(?:不是|[别別](?:动|動|管)?|除了)(?:给|給)?${one}` : `\\b(?:not|except|but not)(?: for| on| to)?(?: the| my)? ${one}`, 'u').test(s) });
  }
  const own = all.filter((a) => !all.some((b) => b !== a && b.name.length > a.name.length && b.name.includes(a.name)));
  return { named: own.filter((a) => !a.out).map((a) => a.label), out: own.filter((a) => a.out).map((a) => a.label) };
}

/** With an app open, lengths are for the app ("budget 45 minutes, email 20") unless a timer is asked for in words. */
export const TIMER_WORD = /\b(?:timers?|countdowns?|count(?:ing)? down|alarms?|remind|wake|buzz|ping|beep|tell me|let me know)\b|计时|計時|定时|定時|倒数|倒數|提醒|闹钟|鬧鐘|叫我/i;
const LONGEST = 24 * 3600;                 // seconds, as in features/timers.mjs
const rx = (s, flags = 'u') => new RegExp(s, flags);

// ---- is it a question, and what is said besides ----------------------------------------
const ASKS = /^(?:but |and |so )*(?:what|why|when|where|who|which|whose|how|is|isn't|are|was|were|does|do(?= (?:you|i|we|they|people|eggs|all|most))|did|has|have (?:i|you|we)|should (?:i|we|you|the|my|people)|shall|am i|will|would|could|can|if|tell me (?:about|how|why|what|a|the|more|something)|explain|i wonder)\b/;
const ZH_ASKS = /什么|为何|怎么|多少|几(?=分|个|点|秒|小时|次)|哪|谁|会不会|是不是|够不够|有没有|要不要|多[久长远大]|准不准|能不能|有用|为啥|咋|如果|呢$|[吗么]$/u;
const KIND = /^(?:.*?[,.] ?)?(?:can|could|would|will|may) (?:you|i|we)\b|\b(?:can|please|okay|ok|right|yeah|lah|ah|there)\s*\?$|可以|能(?!量)|好吗|行吗|好不好|行不行|帮/u;
/** A real question somewhere in it: then nothing is started. */
function asks(said, clauses, marked = true) {
  const mark = marked && /[?？]\s*$/u.test(said.raw) && !KIND.test(said.raw.toLowerCase());
  return mark || clauses.some((c) => ASKS.test(c)) || (said.zh && ZH_ASKS.test(KIND.test(said.raw) ? said.s.replace(/[吗么]$/u, '') : said.s));
}
/** The parts between the commas, each without its own "um" and "please". */
const parts = (m) => m.replace(/^(?:\w+ )?you know what\b/, '').split(/[.,;!?，。；！？、…]+| (?:and|then|so) (?=(?:stop|kill|cancel|turn|switch|pause|hold|set|give|gimme|put|start|add|make|buzz)\b)/u).map((c) => loosen(c).s.trim().replace(/^(?:(?:you (?:may|can|could)|just|and|then|but|so|that you|thanks|thank you|(?:no|nah)(?= (?:i|don't|it|that|stop|cancel|please|wait|sorry|the|forget|just)\b)) )+/, '')).filter(Boolean);

// ---- a new one ---------------------------------------------------------------------------
const NO_NAME = "(?!(?:i|i'm|you|he|she|it|we|they|it's|that|this|there|here|and|or|but|the|a|an|my|in|on|at|to|of|for|by|with|from|than|as|no|not|only|just|about|after|before|within|until|since|every|each|per|last|next|first|is|are|was|were|be|been|take|takes|took|has|have|had|ago|late|later|early|earlier|left|away|old|long|longer|more|less|max|walk|drive|flight|delay|delayed|already|enough|too|fine|ok|okay|total|apart|another|again|add|extend|maybe|what|how|why|when|who|break even|don't|doesn't|didn't|won't)(?![\\w'-]))";
const NAME = `(${NO_NAME}[a-z][\\w'-]*(?: ${NO_NAME}[a-z][\\w'-]*){0,2})`, THE = '(?:the |my |some |our |a |an )?';
const TAIL = `(?: (?:on|for|from) (?:that|it|this|them|me|${THE}${NAME})| there| now| please| only| up| starting now| from now| countdown| okay| can)*$`;
const TIMER = '(?:timers?|countdowns?|alarms?)', ZH_TIMER = '(?:计时器?|定时器?|倒计时|倒数|timers?|countdown|闹钟)';
const STARTS = [
  `^(?:set|send|sid|put|start|give|gimme|run|begin|do|pop|stick|time|clock|count(?: down)?(?: from)?|start counting(?: down)?(?: from)?|need|want)(?: (?:me|us|it|one|that|this|up|down|on|in|out|a|for|our|the|another|get|to))* ~${TAIL}`, `^(?:set|start|run|put)(?: me)? (?:the|a|my) (?:clock|time|stopwatch)[\\s,]*(?:for |to |at |with )?~$`,      // give me ~ on that
  `^(?:buzz|ping|beep|nudge|inform|advise|shout|yell|call|tell|alert|warn|notify|poke|tap|ring|wake|remind|holler|let|give|bing|bus|buzzed)(?: at)? (?:me|us)(?: know| up| back| again| (?:a|an) (?:\\w+)| (?:heads|heads-) ?up)* (?:in|after|when)(?: like)? ~(?: (?:is|are|has|have))?(?: (?:up|over|gone|done|passed|been|from now))*(?: (?!(?:about|what|how|why|who|where|the|a)\\b)[\\w'-]+){0,8}$`, `^(?:tell|buzz|ping|nudge|let) me(?: know)? when (?:it's|it has|its) been ~$`,
  `^(?:buzz|ping|beep|nudge|ring|wake|remind)(?: me)?(?: up)? (?:in|after) ~(?: (?!(?:what|how|why|who|where)\\b)[\\w'-]+){0,8}$`, `^(?:(?:i'm |we're |i am |we are )?(?:gonna |going to )?(?:cook|boil|bake?|steam|fry|grill|roast|brew|make?|do|poach|simmer|heat|soak|marinat|charg|wash)(?:ing)? ${THE}${NAME},?(?: so| and)?) ~$`,
  `^(?:in|after) ~ (?:please )?(?:buzz|ping|beep|nudge|shout|call|tell|alert|warn|notify|poke|tap|ring|wake|remind|let) (?:at )?me(?: know| up)?(?: (?:to|that|for|when) [\\w' -]{1,60})?$`,
  `^~ (?:for|on) (?:the |my |some |our )${NAME}${TAIL}`, `^~ (?:from now|starting now|countdown|on the clock|starting from now)$`, `^(?:the |my )?${NAME} (?:needs?|gets?|wants?) ~$`,
].map((s) => rx(s));
/** Nothing more than what it is for and how long: "pasta, ~", "~ for tea". */
const BITS = [`^${THE}${NAME},? (?:for )?~$`, `^~,? (?:for )?${THE}${NAME}$`, '^~(?: only| starting now)?$', `^(?:for )${THE}${NAME},? ~$`,  // "the lasagna is in, ~"; "the laundry is done in ~, remind me"
  `^${THE}${NAME}(?:'s| is| are| went| goes) (?:in|on)(?: the \\w+)?, ~$`, `~, (?:please )?(?:remind|tell|buzz|ping|wake|call|beep|let) me(?: know)?$`].map((s) => rx(s));
const BESIDE = [/\b(?:keep an eye on|watch|mind|keep track of) (?:the|my) (?:time|clock)\b.*~/, /\b(?:set|start|run) (?:me )?(?:the|a|my) (?:clock|time|stopwatch)[\s,]+(?:for |to |at |with )?~/, rx(`\\b${TIMER}\\b(?:[\\s,:.]+[\\w'-]+){0,6}[\\s,:.]*~`), rx(`~.*\\b(?:set|start|put|run)(?: me)? (?:a|the|an|one) ${TIMER}$`), rx(`~[\\s-]*(?:long )?(?:(?!ago|later)[\\w'-]+ ){0,2}${TIMER}\\b`)];
const NO_START = rx(`\\b(?:ago|went off|goes off|going off|was|were|ran out|broke|apps?|didn't|again and again|every|if|each|${TIMER} (?:said|says|say|is|takes|means|shows|reads|only|just|which|that|lasted|ran|runs out))\\b`);
const LABELS = [`~ for ((?:take|call|ring|check|give|turn) [\\w' ]{2,40})$`, `\\bi(?:'ve| have) got ~ (?:of )?${NAME}$`, `~ to (?!${TIMER})([a-z][\\w' -]{2,40})$`, `~[\\s,]*(?:timer )?(?:for|on) (?:the |my |some |our |a )?${NAME}`, `\\bfor (?:the |my |some |our )?${NAME},? (?:for )?~`, `\\b(?:got|put|have) (?:the|my|some|a|an) ${NAME} (?:in|on)\\b`, `^(?:hey |yo )?,? ?(?:the |my )?${NAME}(?: ah)?, ?(?:uh, ?)?~`, `~, ?${NAME}$`, `^${NAME} ~$`, `^~ ${NAME}$`].map((s) => rx(s));
const NOT_A_LABEL = rx(`^(?:clock|me|us|that|this|it|them|please|sorry|hey|yo|look|listen|kindly|set|start|give|gimme|put|need|want|now|wait|well|right|lah?|only|one|two|both|${TIMER}|.*\\b${TIMER})$`);

const ZH_NAME = '((?:(?![我你他她它前后再每又了过吗呢的个把要给为只花等到离差有在是不没被错改换加减早晚迟]|计时|定时|以|左右|开始|还|已经|多久|应该)[\\u3400-\\u9fffA-Za-z -]){1,8}?)';
/** Said for the quiet hour of focus.js, which counts by itself. */
const FOCUS = /\b(?:focus|concentrat\w*|interrupt\w*|disturb\w*|distract\w*|deep work)\b|专注|集中精力|打扰|勿扰/;
// "路上要四十分钟" says how long something takes; only of what is on the stove or in the wash is it an order
const ZH_TAKES = /(?:路上|路程|车程|开车|坐车|打车|走路|走过去|过去|通勤|地铁|公交|高铁|飞机)[^~，,]{0,6}~|^(?![^~]*(?:煮|蒸|炖|烤|泡|焖|煎|熬|炸|煲|卤|腌|热|洗|烘|面|蛋|饭|汤|粥|肉|鱼|菜|茶|衣))[^~，,]+(?:要|得)~[。.！!]*$/u;
const ZH_STARTS = [
  /^我?(?:正?在|刚)?(?:煮|炖|蒸|烤|炒|泡|煲|焖|卤|腌|洗|炸|煎|熬|烧)[^~，,]{0,8}[，,\s]+~$/u,
  rx(`${ZH_TIMER}|(?:计|定|记|掐)(?:个|一?下)?[时表]|提醒|叫(?:我|一下|醒)|喊(?:我|一下|一声)|[看盯](?:着|到|好|下)?点?儿?(?:时间)?|(?:通知|告诉|震|响|吱)(?:我|一下|一声)|说一声`),
  /^[^~，,]{1,8}(?:上|好|下锅|进烤箱|里|开始)了[，,\s]+~$/u,
  rx(`^(?:再|另外|重新)?(?:给我|来|定|设|开|搞|整|弄|做|数|set|start)+(?:上|个|一个|一下)?\\s*~`),
];
const ZH_BITS = rx(`^(?:${ZH_NAME}[，,\\s]*(?:要|得|用)?)?(?:来|给我)?(?:一个|个)?~[，,\\s]*(?:的)?${ZH_NAME}?[，,。\\s]*$`);
const ZH_NO_START = /推迟|推后|延后|提醒晚|以前|之前|前(?!面)|每(?:[天次周日个隔半\d一两二三四五六七八九十]|小[时時]|分[钟鐘])|(?:用|花|等|过|走|跑|睡|迟到|晚|聊|玩|响)了|~(?:了|以内|左右的|的(?:路|车|课|视频|会|演讲|电影|自我))|只有|没响|不响/u;
const ZH_ON_THE_STOVE = /[，,](?:我)?(?:正?在)?(?:煮|炖|蒸|烤|泡|煲|焖|卤|热)着[^，,。什几怎哪吗么多]{1,8}呢$/u;
const ZH_LABELS = [rx(`~(?:的)?(?:后|之后|以后)?(?:提醒|叫|喊)?我?[，,\\s]*(?:用来|给|为了我的|为了)?${ZH_NAME}(?:用)?的?(?=$|[，,。])`), rx(`(?:^|[，,。\\s])(?:我的|那个|给)?${ZH_NAME}[，,\\s]*(?:要|得|用)?~`)];
const label = (all, zh) => {
  for (const r of zh ? ZH_LABELS : LABELS) {
    const got = all.m.match(rx(r.source, 'du')), name = got?.slice(1).findIndex(Boolean) + 1;
    if (!name || (zh ? rx(`${ZH_TIMER}|^(?:定|设|开|来|请|好|对|吧|啊|哈|谢|帮|时间|一|两|给|盯|看)`).test(got[name]) : NOT_A_LABEL.test(got[name]))) continue;
    return all.text.slice(...got.indices[name]).trim();
  }
  return '';
};
// ---- one that runs, called by its name: "how long left on the blood pressure" ----------------
const NAMED_LEFT = /^how (?:long|much(?: time| longer)?)(?:'s| is| has| does)?(?: there| it)?(?: still)? (?:(?:left|to go|remaining)(?: (?:on|for))? @|on @|@(?: got| have)? (?:left|to go))(?: (?:left|to go))?$|^how long (?:till|until) @$|^@,? how long(?: left| to go)?$|^how(?:'s| is| are) @ (?:doing|getting on|looking)$/;
const NAMED_ADD = /^(?:(?:add|put) (?:another |an extra )?~(?: more)? (?:to|on|onto) @|give @ (?:another |an extra )?~(?: more| extra| longer)?)$/, NAMED_LESS = /^(?:take|knock) ~ off (?:of )?@$/;
// "the potatoes need five more minutes", "how much longer do the potatoes need": said of the thing itself, not of its timer
const NAMED_NEEDS = /^@ (?:needs?|wants?|gets?) (?:another |an extra )?~(?: more| extra| longer)?$/, SAYS_MORE = /\b(?:more|another|extra|longer)\b/;
const THING_LEFT = /^how (?:long|much (?:longer|more time|time)) (?:do|does) @ (?:still )?(?:need|have)(?: left| to go)?$|^how much longer (?:do|does|will) @ take$|^how (?:long|much longer) (?:is|are) @ going to (?:take|need|be)$|^how (?:long|much longer) (?:till|until|before) @ (?:is|are) (?:done|ready|finished|cooked)$/;
const ZH_NAMED_LEFT = /^(?:@(?:的)?(?:计时器?|那个)?还(?:有|剩下?|要|得)?多(?:久|长时间|少时间)|还(?:有|剩)多(?:久|长时间|少时间)@)$/u;
const ZH_NAMED_ADD = /^(?:给|帮)?@(?:的)?(?:计时器?)?(?:再)?(?:多?加|延长)~$/u, ZH_NAMED_LESS = /^(?:给|从)?@(?:的)?(?:计时器?)?(?:再)?(?:减(?:去|掉|少)?|少)~$/u;
// "cancel the blood pressure one, I've done it": what follows may only say why
const CANCEL = /^(?:cancel|stop|delete|remove) (?:the |my |that )?([\w' -]{3,40}?)( (?:timer|reminder|one|thing))?(?:[,.] (?:i|i've|he|he's|she|she's|they|they've|her|his|it's|that's|we|we've)\b(?!.*\b(?:not|but|wait|don't|also|add|set|start|timer|reminder)\b)[^?]*)?$/;
const NO_ONE = /^(?:one|first|second|third|last|next|other|that|this|same|new|all|everything)(?: one)?$/;
/** One that runs, called off by its name. Without "one" or "timer" after it, the whole name has to be said. */
function calledOff(said, timers, last) {
  // "cancel the reminder to baste the turkey" for one of today's; and "the rice is done, get rid of that timer" is the rice's
  const of = !said.zh && said.s.match(/^(?:cancel|delete|remove|stop|clear) (?:the |my |that )?reminder (?:to|about|for) (.+)$/);
  // whole words of what it is for, however it was set ("in twenty minutes" too); the very words before a part of them
  const words = of && of[1].replace(/^(?:the|my) /, '').replace(/[^\w' -]/g, '');
  const reminders_ = words ? timers.filter((t) => (t.at || t.remind) && t.label && rx(`(?:^| )${words}(?=$| |,)`).test(t.label.toLowerCase())) : [];
  const named = of ? (reminders_.filter((t) => t.label.toLowerCase() === of[1]).length === 1 ? reminders_.filter((t) => t.label.toLowerCase() === of[1]) : reminders_)
    : !said.zh && /\b(?:get rid of|stop|cancel|delete|remove|clear|kill) (?:that|the|this|its) timer\b/.test(said.s) ? timers.filter((t) => t.label && rx(`(?:^| )${t.label.toLowerCase().replace(/[^\w' -]/g, '')}(?:'s)?(?=$| |,)`).test(said.s)) : [];
  if (named.length === 1) return { sure: true, tool: { kind: 'timer', do: 'stop', name: named[0].label }, reply: `${named[0].label}: stopped.` };
  const got = !said.zh && said.s.match(CANCEL);
  if (!got || NO_ONE.test(got[1])) return null;
  const plain = (t) => loosen(t).s.replace(/^(?:the|my) /, ''), has = rx(`(?:^| )${got[1].replace(/[^\w' -]/g, '')}(?:'s)?(?: |$)`);
  const found = timers.filter((t) => t.label && (got[2] ? has.test(plain(t.label)) : plain(t.label) === got[1]));
  if (found.length !== 1) return null;
  // found by a part of its name: stopped only when the name begins so, and it is the one timer or two words were said
  const [one] = found, its = plain(one.label), some = (s) => s.replace(/(?<=..)s$/, '');
  // "cancel the potato timer", said twice: that one is stopped already, and "potato salad" is another one
  const gone = last?.kind === 'timer' && last.did === 'stop' && Boolean(last.label) && some(plain(last.label)) === some(got[1]);
  if (got[2] && !/^\d+$/.test(got[1]) && some(its) !== some(got[1]) && (gone || !((timers.length === 1 || got[1].includes(' ')) && its.startsWith(`${got[1]} `)))) return { sure: true, tool: { kind: 'timer', do: 'stop', name: got[1] }, reply: gone ? '(Opens on the glasses.)' : 'Which one should stop? Look at the glasses.' };
  return { sure: true, tool: { kind: 'timer', do: 'stop', name: one.label }, reply: `${one.label}: stopped.` };
}
// ---- a timer called by its name, without the word "timer" --------------------------------------
// "pause the pasta", 把拍嗝那个关掉, and "pasta" alone to "Which one should stop?". Always the whole name of a timer
// that runs. 关掉 alone is said to a machine ("把烤箱关掉"): for a timer it takes 那个. "Stop the pasta" is calledOff's.
const ORDER_NAMED = /^(?:(?:can|could|would|will) you )?(pause|resume|unpause|continue|restart) (?:the |my |that )?(.+?)(?: one)?$/;
const ZH_VERB = '(关掉|关了|停掉|停止|取消|删掉|删除|暂停|继续|恢复)', ZH_DOES = { 暂停: 'pause', 继续: 'resume', 恢复: 'resume' };
// ---- the answer to "When?" ----------------------------------------------------------------------
// "Remind me to call Anna" waits for its time. A next sentence that is nothing but a time or a day is said again with it, and
// read as any whole sentence is. A part of a day ("tonight", "after lunch") has no hour yet: that is asked, and the wish stays.
const N_WORD = 'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty', DAY_WORD = 'monday|tuesday|wednesday|thursday|friday|saturday|sunday';
const MONTH_WORD = 'january|february|march|april|may|june|july|august|september|october|november|december';
const TIME_WORDS = new RegExp(`(?:in|at|on|by|around|about|this|next|every|the|an?|and|of|to|past|half|quarter|noon|midday|midnight|today|tonight|tomorrow|day after|morning|afternoon|evening|night|minutes?|mins?|hours?|days?|weeks?|o'? ?clock|[ap]\\.?m\\.?|${N_WORD}|${DAY_WORD}|${MONTH_WORD}|\\d{1,2}(?:[:.]\\d\\d)?(?:[ap]m|st|nd|rd|th)?|\\d{3})(?:[ ,-]+|$)`, 'g');
// taken out one after the other: as one pattern for the whole sentence, a long row of numbers held up the program for minutes
const nothingBut = (words, s) => s !== '' && s.replace(words, '') === '';
const NAMES_ONE = new RegExp(`\\d|\\b(?:${N_WORD}|${DAY_WORD}|half|quarter|noon|midday|midnight|tomorrow|morning|minute|hour|day|week)`);
const NO_HOUR = /^(?:(?:after|before|at|during) (?:lunch(?:time)?|dinner|breakfast|work|school)|lunchtime|later(?: today| on)?|soon|(today|tonight|this (?:morning|afternoon|evening))|in the (afternoon|evening)|(at night))$/;
const LONG = new RegExp(`^(?:(?:an?|half|and|\\d{1,3}|${N_WORD})[ -])+(?:minutes?|mins?|hours?|days?|weeks?)(?: and a half)?$`), HOUR = new RegExp(`^(?:\\d|half past|(?:a )?quarter (?:past|to)|noon|midday|midnight|(?:${N_WORD})\\b)`);
const DATE = new RegExp(`^(?:the )?\\d{1,2}(?:st|nd|rd|th| (?:${MONTH_WORD}))\\b`);
// a part of today in the wish, and an answer that has a day or a length of its own: "remind me tonight to call Anna", "tomorrow"
const PART = / (?:today|tonight|this (?:morning|afternoon|evening))(?= to |$)/, OWN_DAY = new RegExp(`\\b(?:today|tonight|tomorrow|this|morning|afternoon|evening|night|minutes?|mins?|hours?|days?|weeks?|${DAY_WORD}|${MONTH_WORD}|\\d+(?:st|nd|rd|th))\\b`);
const ZH_N = '[\\d一二两三四五六七八九十]', ZH_DAY = /(?:下个?|这个?)?(?:周|星期|礼拜)([一二三四五六日天])/u;
const ZH_TIME_WORDS = new RegExp(`今天|明天|大?后天|今晚|明晚|早上|上午|中午|下午|傍晚|晚上|${ZH_DAY.source}|[\\d一二两三四五六七八九十:：月日号天]|点钟?|半个?|分钟?|一?刻|个半?|小时|钟头|以后|之后|后`, 'gu');
const ZH_NO_HOUR = /^(?:(今天|今晚|早上|上午|中午|下午|傍晚|晚上)|(?:吃?(?:午|晚|早)饭|下班|放学)(?:之?后|以后|之?前|以前)?|等一?下|晚点|待会儿?|一会儿?)$/u, ZH_PART = /^(?:今天|今晚|早上|上午|中午|下午|傍晚|晚上)/u;
let wish = null;                           // { said, turn, text, before, at, week }: the wish as it stands after the sentence said, for the next one only (turn: the same words said again later are another sentence); at: an hour that waits for its day; week: the wish before its day of next week; in memory only
/** Reset (features/thread.mjs). */
export function forgetWish() { wish = null; }
/** "on Thursday at nine", said after "When?": the reminder with it, for "no, Friday" (server.mjs). One of next week keeps its short answer: whenSaid. */
export const wholeWish = (text, turn) => (wish && !wish.week && wish.turn === turn && wish.said === String(text ?? '').trim().replace(/[.!?。！？\s]+$/u, '') ? wish.text : text);
/** What a reminder still waits for: 'time', 'day' (of next week), or ''. */
const lacks = (text) => { const day = reminderRequest(text)?.day; return day?.vague ? 'day' : !day && !timerRequest(text) && lostReminder.match(text)?.do === 'when' ? 'time' : ''; };
function whenSaid(heard, now) {
  if (!now.last?.text || now.last.ordered || now.about?.kind === 'reminders' || now.about?.last?.did === 'rang' || /[?？]\s*$/u.test(heard.raw)) return null;      // "six?" is a question
  const tidy = (t) => t.trim().replace(/[.!?。！？\s]+$/u, ''), said = tidy(now.unplain ?? heard.raw);
  const old = [wish, wish?.before].find((it) => it && it.turn === now.last.turn && it.said === tidy(now.last.text));      // before: asked twice about one sentence
  // "no, Thursday" after "Friday at nine" of next week is a day of next week too
  const text = (now.corrected && old?.week) || (old?.text ?? tidy(now.last.text)), ofNextWeek = (whole) => { const again = keep(whole); wish.week = text; return again; };
  // where still no time comes out ("a half"), the wish stays as it was and is asked about again
  const set = now.last.timers?.length || reminderCard(now.last.turn);      // a reminder that was set, or stands on its card, is moved by other rules
  // "cancel it" after our question is about the reminder that was asked about, and no timer that runs
  if (!set && /^(?:(?:no|ok|okay|actually)[, ]+)*(?:cancel|forget|delete|remove|drop|scrap) (?:it|that|the reminder)(?: please)?$|^(?:取消|删掉|删除|刪除|刪掉)(?:它|这个|這個|吧|提醒)*$/iu.test(said) && (lacks(text) || timerRequest(text)?.do === 'clock')) return { reply: heard.zh ? '好的，没有设置提醒。' : 'OK. No reminder was set.' };
  const keep = (whole, more) => { const as = !more && lacks(whole) === 'time' ? text : whole; wish = { said, turn: now.turn, text: as, before: old && { ...old, before: null } }; return more ?? { say: as }; };
  if (/\p{Script=Han}/u.test(said) !== isChinese(text)) return null;      // "remind me to call 妈妈" is English
  if (heard.zh) {
    const s = [...said].map((c) => ({ 點: '点', 兩: '两', 鐘: '钟', 後: '后', 個: '个', 週: '周', 這: '这', 禮: '礼', 飯: '饭', 會: '会', 兒: '儿', 號: '号' })[c] ?? HAN.get(c) ?? c).join('').replace(/^(?:(?:不对|不是|不|说?错了|我是说|改成|应该是|在|就|那就?)[，, ]*)+/u, '').replace(/吧$/u, '');
    const lack = lacks(text), day = lack === 'day' && ZH_DAY.exec(s), clock = !lack && !set && timerRequest(text), time = clock?.do === 'clock' && clock.label;
    if (time && /^(?:上午|早上|下午|晚上)$/u.test(s) && !clock.half) return keep(`${s}${clock.h}点${clock.m ? `${clock.m}分` : ''}提醒我${time}`);
    // a day alone keeps the hour that was said
    if (time && nothingBut(ZH_TIME_WORDS, s) && !new RegExp(`^${ZH_N}+$`, 'u').test(s)) {
      const hour = /点|[:：]|分|小时|钟头|刻/u.test(s) ? '' : `${/[早上下]午?|晚/u.test(s.replace(/下个?(?=周|星期|礼拜)/u, '')) ? '' : { am: '上午', pm: '下午' }[clock.half] ?? ''}${clock.h}点${clock.m ? `${clock.m}分` : ''}`;
      return keep(`${s}${hour}提醒我${time}`);
    }
    if (!lack) return null;
    if (lack === 'time' && /^下个?(?:周|星期|礼拜)$/u.test(s)) return keep(`下周${text}`);
    if (lack === 'time' && ZH_NO_HOUR.test(s)) return keep(`${ZH_NO_HOUR.exec(s)[1] ?? ''}${text.replace(ZH_PART, (part) => (ZH_NO_HOUR.exec(s)[1] ? '' : part))}`, { reply: '几点？例如：八点。' });
    if (!nothingBut(ZH_TIME_WORDS, s) || new RegExp(`^${ZH_N}+$`, 'u').test(s)) return null;
    if (lack === 'day') return day ? ofNextWeek(`${dayOfNextWeek('一二三四五六日'.indexOf(day[1].replace('天', '日')), now.zone, true)}${s.replace(day[0], '')}${text.replace(/下[个個]?(?:周|週|星期|[礼禮]拜)/u, '')}`) : null;
    const long = new RegExp(`(?:分钟?|小时|钟头|${ZH_N}天)$`, 'u').test(s) && !/点/u.test(s), own = long || /后$|天|周|星期|礼拜|[月日号]|今晚|明晚/u.test(s);
    return keep(text.replace(ZH_PART, (part) => (own ? '' : part)).replace(/^(?:今天|今晚|早上|上午|中午|下午|傍晚|晚上)?/u, (part) => `${part}${s}${long ? '后' : ''}`));
  }
  const s = said.toLowerCase().replace(/^(?:(?:oh|um+|uh+|ok|okay|maybe|and|say|let's say|no|nah|nope|sorry|wait|actually|i meant?|make (?:it|that)|change (?:it|that) to)[, ]+)+/, '').replace(/[, ]+please$/, '').replace(/,/g, '').replace(/^((?:at|in) )?(?:around|about) /, '$1');
  // "11 AM or 11 PM?"
  const half = /^(?:(am|pm|a\.m\.?|p\.m\.?)|(?:in the|this) (morning|afternoon|evening)|at night|tonight)$/.exec(s), clock = half && !set && timerRequest(text);
  if (clock?.do === 'clock' && !clock.half && clock.label) return keep(`remind me to ${clock.label} at ${clock.h}:${String(clock.m).padStart(2, '0')} ${/^a\.?m|morning/.test(s) ? 'am' : 'pm'}`);
  const spoken = !nothingBut(TIME_WORDS, s) || !NAMES_ONE.test(s) ? '' : /^in [\w-]+$/.test(s) ? `${s} minutes` : LONG.test(s) ? `in ${s}` : DATE.test(s) ? `on ${s}` : HOUR.test(s) ? `at ${s}` : s.replace(/^in the morning/, 'tomorrow morning');
  const lack = lacks(text), refused = !lack && !set && spoken && timerRequest(text);
  // "no, at nine" after a reminder that was not set is about that reminder, and never about a timer that runs
  if (refused?.do === 'clock' && refused.label) {
    // a day alone keeps the hour that was said
    const hour = /\bat |\b(?:noon|midday|midnight|minutes?|mins?|hours?)\b/.test(spoken) ? '' : ` at ${refused.h}:${String(refused.m).padStart(2, '0')}${/morning|afternoon|evening|night/.test(spoken) || refused.half === 'exact' ? '' : refused.half}`;
    return keep(`remind me to ${refused.label} ${spoken}${hour}`);
  }
  if (!lack) return null;
  const wished = OWN_DAY.test(s) ? text.replace(PART, '') : text;
  if (lack === 'time' && s === 'next week') return keep(`${wished} next week`);
  if (lack === 'time' && NO_HOUR.test(s)) { const [, part, its, night] = NO_HOUR.exec(s); return keep(`${wished}${part || its || night ? ` ${part ?? (its ? `this ${its}` : 'tonight')}` : ''}`, { reply: 'At what time? For example: at eight.' }); }
  // "at tree", "in too minutes": misheard. features/timers.mjs knows some of them; for the others it asks again, and the wish stays
  if (!spoken) return lack === 'time' && /^(?:at|in) [a-z]+(?: (?:thirty|fifteen))?(?: (?:minutes?|mins?|hours?))?$/.test(s) ? keep(`${wished} ${s}`) : null;
  if (lack === 'time') return keep(`${wished} ${spoken}`);
  // "remind me next week to pay the rent", "Which day?": the one of next week, by its date
  const day = new RegExp(`\\b(?:(?:on|next) )*(${DAY_WORD})\\b`).exec(s), rest = day && (s.replace(day[0], '').trim() || old?.at?.replace(/^at /, ''));
  // the time first: it waits for its day
  if (!day) { const again = keep(text); wish.at = spoken; return again; }
  return ofNextWeek(`${text.replace(/,? ?\bnext week\b,?/i, '')} on ${dayOfNextWeek(DAY_WORD.split('|').indexOf(day[1]), now.zone)}${rest ? ` ${HOUR.test(rest) ? 'at ' : ''}${rest}` : ''}`);
}
/** That day of the week after this one, where the person is: "January 8", 1月8日. n: 0 is Monday. */
function dayOfNextWeek(n, zone, zh) {
  let today; try { today = new Date(new Date().toLocaleString('en-US', { timeZone: zone || undefined })); } catch { today = new Date(); }
  today.setDate(today.getDate() + 7 - ((today.getDay() + 6) % 7) + n);
  return zh ? `${today.getMonth() + 1}月${today.getDate()}日` : today.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
}

/** The answer to "Which one should stop?" by its row or its length: "the first one", "ten minutes", "both". It never starts another. */
const ROW = { first: 1, '1st': 1, second: 2, '2nd': 2, third: 3, '3rd': 3, fourth: 4, last: -1, 一: 1, 二: 2, 三: 3, 四: 4 };
const ONE_ROW = /^(?:the )?(first|1st|second|2nd|third|3rd|fourth|last)(?: (?:one|timer|reminder))?$|^(?:第([一二三四])|最后一?)个?(?:计时器|定时器|提醒)?$/u;
const EVERY_ROW = /^(?:(?:them )?both|all|all of them|both of them|(?:两个|全部|所有)(?:都)?(?:要)?|都要?)$/u;
const ITS_LENGTH = /^(?:(?:the|my) )?((?:[\w-]+[ -]){1,4}?(?:minute|min|hour|second)s?)(?: (?:one|timer|reminder))?$/, ZH_ITS_LENGTH = /^(?:那个|这个)?([\d一二两三四五六七八九十半个]+(?:分钟|小时|秒钟?))(?:的|那个|这个)*\s*(?:计时器|定时器|提醒|timer|那个)?$/u;
function ofTheList(said, now) {
  if (!now.about?.choosing) return null;
  for (const words of [said.raw, now.unplain]) {                            // unplain: before 十分钟的计时器 was put into plain words
    const s = [...String(words ?? '').trim().toLowerCase()].map((c) => ({ 鐘: '钟', 個: '个', 兩: '两', 這: '这' })[c] ?? HAN.get(c) ?? c).join('').replace(/[.!。！\s]+$/u, '').replace(/[, ]+please$/, '');
    const row = ONE_ROW.exec(s), long = ITS_LENGTH.exec(s)?.[1].replace(/-/g, ' '), zhLong = ZH_ITS_LENGTH.exec(s)?.[1];
    const length = long || zhLong ? timerRequest(long ? `set a timer for ${long}` : `定一个${zhLong}的计时器`)?.seconds : 0;
    const which = row ? { order: ROW[row[1] ?? row[2]] ?? -1 } : EVERY_ROW.test(s) ? { all: true } : length ? { length } : null;
    if (which) return { sure: true, tool: { kind: 'timer', do: 'chosen', ...which }, reply: said.zh ? '（在眼镜上打开）' : '(Opens on the glasses.)' };
  }
  return null;
}
function byItsName(said, now) {
  const timers = now.about?.timers ?? now.timers ?? [];
  if (!timers.some((t) => t.label)) return null;
  const hans = (t) => [...String(t).toLowerCase()].map((c) => HAN.get(c) ?? c).join('');
  const one = (t) => hans(t).replace(/^(?:the|my) /, '').replace(/(?<=(?:tat|mat)o)es$/, '').replace(/(?<=[a-z]{2})s$/, '').trim();
  const called = (words) => { const got = timers.filter((t) => t.label && one(t.label) === one(words)); return got.length ? got[0].label : ''; };
  const whole = hans(said.raw.trim()).replace(/[.!。！\s]+$/u, ''), tool = (what, name) => ({ sure: true, tool: { kind: 'timer', do: what, name }, reply: said.zh ? '（在眼镜上打开）' : '(Opens on the glasses.)' });
  if (now.about?.choosing && !/[?？]$/u.test(whole)) {
    const words = said.zh ? whole.replace(/^(?:那个|这个)/u, '').replace(/(?:的)?(?:那个|计时器|定时器|提醒)$/u, '').replace(/的$/u, '')
      : said.s.replace(/[.!\s]+$/u, '').replace(/(?: (?:one|timer|reminder))?(?: please)?$/, '');
    if (called(words)) return tool('chosen', called(words));
  }
  if (!said.zh) {
    const got = said.s.replace(/[.!\s]+$/u, '').match(ORDER_NAMED);
    return got && called(got[2]) ? tool({ unpause: 'resume', continue: 'resume' }[got[1]] ?? got[1], called(got[2])) : null;
  }
  const lead = '^(?:请|帮我|给我)?', first = whole.match(rx(`${lead}(?:把)?(.+?)(的?那个)?(?:先|给我)?${ZH_VERB}(?:掉|了|吧|一下)*$`));
  const last = first ? null : whole.match(rx(`${lead}${ZH_VERB}(?:掉)?(.+?)(的?那个)?(?:吧|一下)?$`));
  const [name, that, verb] = first ? first.slice(1) : last ? [last[2], last[3], last[1]] : [];
  const label = name && timers.find((t) => t.label && hans(t.label) === name)?.label;
  return label && (that || !verb.startsWith('关')) ? tool(ZH_DOES[verb] ?? 'stop', label) : null;
}

// 我有哪些计时器, 现在有几个闹钟, 计时器有哪些: asked of one's own, and nothing else in the sentence
const ZH_THEM = '(?:计时器|定时器|倒计时|闹钟)';
const ZH_WHICH = new RegExp(`^(?:请|帮我|给我)?(?:看看|看一下|查看|查一下|告诉我)?(?:我)?(?:现在|目前)?(?:(?:还|都)?(?:有|设了|定了|开了)(?:哪些|哪几个|什么|几个|多少个?)${ZH_THEM}|(?:的)?${ZH_THEM}(?:都)?有(?:哪些|几个)|(?<=(?:看看|看一下|查看|查一下|告诉我)我?)(?:的)?${ZH_THEM})(?:啊|呢)?[?？。！!]*$`, 'u');

// ---- more time, less time or another length for a timer that is spoken of as one -----------------
// "make the pasta timer two minutes shorter", "cut the timer to five minutes", 把煮面计时器缩短两分钟: never a new one. With no
// timer of that name, or none at all, the glasses say so. "Set a pasta timer for two minutes" is not among them: it has "a".
const ONE_TIMER = rx("\\b(?:the|my|that|this|our) ((?:[\\w'-]+ ){0,3}?)(?:timer|countdown)\\b", 'du');
const ZH_ONE_TIMER = rx('(?<=^|把|将|將|给|让|延长|缩短)(?:我的|那个|这个|我)?((?:(?!把|将|將|给|让|再|延长|缩短|定|设|开|停|别|不|我|那|这)[\\u3400-\\u9fff]){0,8}?)的?(?:计时器|定时器|倒计时)(?:的时间)?', 'du');
const TIME = {
  more: /^(?:(?:(?:make|set|i want) )?@ ~ (?:longer|more)|make @ longer by ~|extend @ (?:by )?~)$/, less: /^(?:(?:(?:make|set|i want) )?@ ~ (?:shorter|less)|make @ shorter by ~|(?:shorten|reduce|cut|decrease|lower) @ (?:by )?~|~ less (?:on|for|off) @)$/,
  to: /^(?:(?:shorten|reduce|cut|decrease|lower|extend|increase|change) @ (?:down |up )?to|make @(?: to)?) ~$/,
};
const TWO_MORE = /^(?:@ needs ~|~ (?:on|for) @)$/;        // only with the word: "two more minutes on the pasta timer"
const ZH_TIME = {
  more: /^(?:(?:再)?(?:把|将|將|给|让))?@(?:要)?(?:再)?(?:延长|加长|调长|增加|加|长|多)~$|^延长@~$/u, less: /^(?:(?:再)?(?:把|将|將|给|让))?@(?:要)?(?:再)?(?:缩短|缩减|减少|调短|减掉|减去|减|少|短)~$|^缩短@~$/u,
  to: /^[把将將]?@(?:缩短|缩减|减少|调短|延长|增加|加长|调长|缩|减|加|改|调|换|设)(?:到|成|为|至)~$/u,
};
const reminds = (t) => Boolean(t.at || t.remind);
/** The timers that "the pasta timer" can mean, found as the glasses find them; "the timer" is none of the reminders while a timer runs. */
function meantBy(name, timers) {
  if (!name) return timers.some((t) => !reminds(t)) ? timers.filter((t) => !reminds(t)) : timers;
  const plain = (t) => loosen(String(t ?? '')).s.toLowerCase().replace(/^(?:the|my) /, ''), own = plain(name), exact = timers.filter((t) => plain(t.label) === own);
  const within = (a, b) => (/\p{Script=Han}/u.test(a) ? a.includes(b) : ` ${a.replace(/(?<=..)s\b/g, '')} `.includes(` ${b.replace(/(?<=..)s\b/g, '')} `));
  return exact.length ? exact : timers.filter((t) => t.label && (within(plain(t.label), own) || within(own, plain(t.label))));
}
function otherLength(said, timers, here, rang = false) {
  const { zh } = said, nothing = { sure: true, whole: true, reply: zh ? '什么都没有改。' : 'Nothing was changed.' };
  if (zh && /^(?:请)?(?:不要|别)(?:再)?(?:改|动|碰|调)[^，,。]{0,8}(?:计时器|定时器|倒计时)了?$/u.test(said.s.trim())) return nothing;      // 不要改煮面计时器 stops nothing either
  const read = measured(said), one = read.times.length === 1 && read.m.match(zh ? ZH_ONE_TIMER : ONE_TIMER);
  if (!one) return null;
  const m = (read.m.slice(0, one.index) + '@' + read.m.slice(one.index + one[0].length)).trim().replace(/^(?:(?:no|oh|actually|sorry|wait)[, ]+)+(?=\w)/, '');
  const not = (zh ? /^(?:请)?(?:不要|别|不用|不必)(?=把|将|將|给|让|延长|缩短)/u : /^(?:don't|do not|never|no need to) /).exec(m), c = not ? m.slice(not[0].length) : m, way = zh ? ZH_TIME : TIME;
  const less = way.less.test(c), to = way.to.test(c);
  if (!less && !to && !way.more.test(c) && !(!zh && TWO_MORE.test(c) && SAYS_MORE.test(said.s))) return null;
  if (not) return nothing;
  const { seconds } = read.times[0], name = read.text.slice(...one.indices[1]).trim(), t = zh ? inWords(seconds, true) : inWords(seconds).replace(/^1 minutes/, '1 minute');
  const mine = meantBy(name, timers), sole = mine.length === 1 && !(rang && !name), opens = zh ? '（在眼镜上打开）' : '(Opens on the glasses.)';
  if (to && !mine.length && c.startsWith('make ')) return null;        // "make the tea timer five minutes", with none: it is started
  if (to && seconds > LONGEST) return start(seconds, '', zh);
  // a time of day is not made into a length: its time would be gone. And "buy pasta" at five is not the pasta timer
  if (!(rang && !name) && mine.some((it) => it.at) && (to || (name && !namesIn(said.s, mine).named.length))) return { sure: true, whole: true, reply: zh ? '什么都没改。请把提醒连同日期和时间再完整说一遍。' : 'Nothing was changed. Say the whole reminder again, with its day and time.' };
  // several timers: in Chinese it is asked which. ("The timer" that has just rung is meant, and the glasses know it)
  const which = name ? { name } : here && !zh ? { it: true } : {};
  if (to) return { sure: true, tool: { kind: 'timer', do: 'set', seconds, ...which }, reply: !sole ? opens : zh ? `已改成${t}。` : `Changed to ${t}.` };
  if (name) return { sure: true, say: zh ? `给${name}计时器${less ? '减' : '加'}${t}` : `${less ? 'Take' : 'Add'} ${t} ${less ? 'off' : 'to'} the ${name} timer` };
  return { sure: true, tool: { kind: 'timer', do: 'add', seconds: less ? -seconds : seconds, ...which }, reply: !sole ? opens : zh ? `${less ? '减' : '加'}${t}。` : `${t} ${less ? 'less' : 'more'}.` };
}
// "Turn the ten minute timer off" is "stop the ten minute timer", and so for "the first" and "the kitchen": it takes no other one away
const TURN_OFF = /^(?:please )?(?:turn|switch|shut) (?:the|my|that) ((?:[\w'-]+ ){1,3})timer off(?: please)?$/;
// "Turn the egg timer off", 米饭计时器停掉, with only the pasta running: the name that is said and that no timer has. It is
// kept in the order, so that the glasses say that there is none, and the pasta goes on. A timer without a name can be any.
const NOT_ITS_NAME = /\b(?:stop|cancel|end|finish|kill|quit|bin|scrap|drop|ditch|dismiss|silence|forget|close|clear|delete|remove|pause|hold|freeze|halt|resume|continue|restart|reset|start|turn|switch|shut|put|off)\b|^(?:kitchen|cooking|other|current|running|active|main|only|last|whole|little|old|new|first|second|third|thanks|quick|annoying|damn|stupid|bloody|~)\b|取消|结束|谢|还是|马上|立刻|赶紧/u;
const ANY_NAME = rx(`(?:^(?=.*(?:timer|countdown) )|\\b(?:the|my|that|your|no|more|with) )${NAME} (?:timer|countdown)\\b`);
const ZH_ANY_NAME = rx('^(?:请|帮我|给我|把|将|先|取消|停止|停掉|关掉|关闭|删掉|删除|暂停|继续|恢复|重新开始|结束|不要|不用|不需要)*((?:(?![停关删不别这那我你刚第所全几两一个现都先就请帮给把再了新旧上下前暂继恢重开定设好算撤用想厨])[\\u3400-\\u9fff]){1,6}?)的?(?:计时器|定时器|倒计时)', 'du');
function strangeName(said, timers) {
  const got = said.s.match(said.zh ? ZH_ANY_NAME : ANY_NAME);
  if (!got || !timers.some((t) => t.label) || NOT_ITS_NAME.test(got[1]) || namesIn(said.s, timers).named.length || namesIn(said.s, timers).out.length) return '';
  return said.zh && said.text.length === said.s.length ? said.text.slice(...got.indices[1]) : got[1];
}

// "The timer" is never a reminder, whatever is to be done with it and however the reminder was set: the glasses are told that it
// was said (timer: true), and they know what runs and what has just rung (glasses/timer.js). "Stop", "cancel it" and "the
// reminder" can still mean one.
const THE_TIMER = /\b(?:the|my|that|this|our) (?:(?:[\w-]+[ -]){1,3}(?:minute|hour|second)s? )?(?:timer|countdown)\b|\p{Script=Han}.*\btimer\b|^(?:\w+ ){1,2}timer$|^timer off\b|计时|定时器|倒数/u, OF_REMINDERS = /\b(?:alarms?|clock|remind\w*|all|both|timers)\b|闹钟|闹铃|提醒|所有|全部|都/u;
const DONE_TO_ONE = new Set(['stop', 'pause', 'resume', 'restart', 'add', 'set', 'show']);
function noReminder(got, heard, now) {
  const timers = now.about?.timers ?? now.timers ?? [], last = now.about?.last, said = now.unplain ? { ...loosen(now.unplain), raw: now.unplain } : heard;
  const s = [...said.s.trim()].map((c) => HAN.get(c) ?? c).join('').replace(/[.!。！\s]+$/u, '');
  if (!timers.some(reminds) || !THE_TIMER.test(s) || OF_REMINDERS.test(s) || [said, heard].some((it) => namesIn(it.s, timers).named.length)) return got;
  // "stop the timer" right after a reminder was set takes no reminder back; and "cancel the ten minute timer" starts none
  const guess = got?.say ? timerRequest(got.say) : null;
  const asked = got?.tool && got.tool.do !== 'undo' ? got.tool : got && !got.say && !got.tool ? null : guess && guess.do !== 'start' ? guess : timerRequest(heard.raw);
  if (!asked || !DONE_TO_ONE.has(asked.do) || ['name', 'order', 'clock', 'all', 'reminder'].some((k) => asked[k])) return got;
  // "set a timer for 5 pm for the pasta" is kept as a reminder is: just after it, "the timer" is that one
  if (timers.every(reminds) && last?.did === 'start' && last.label === timers[0].label && /\btimer\b/i.test(now.last?.text ?? '') && timerRequest(now.last.text)?.do === 'clock') return got;
  const sole = timers.filter((t) => !reminds(t)).length === 1;
  return { sure: true, ...(got?.whole ? { whole: true } : {}), tool: { ...asked, kind: 'timer', timer: true }, reply: (sole && got?.tool?.do === asked.do && got.reply) || (heard.zh ? '（在眼镜上打开）' : '(Opens on the glasses.)') };
}

/** Only the whole sentence, and only with the name of a timer that runs: otherwise "how long left on the lease" is a question. */
function byName(said, timers) {
  const dots = (t) => t.replace(/\b(mrs?|ms|dr)\./g, '$1'), read = measured(said);
  for (const { label } of [...timers].sort((a, b) => (b.label?.length ?? 0) - (a.label?.length ?? 0))) {
    const whole = label && dots(loosen(label).s);
    if (!whole) continue;
    const short = whole.split(' for ')[0], name = dots(said.s).includes(whole) ? whole : short;      // "the antibiotic" of "antibiotic for Mrs Patel"
    const at = (t) => dots(t).replace(name, '@').replace(/\b(?:the |my )?@(?: (?:timer|one)\b)?/, '@').trim(), m = at(read.m);
    const to = (what, more, reply) => ({ sure: true, tool: { kind: 'timer', do: what, name: label, ...more }, reply });
    if ((said.zh ? ZH_NAMED_LEFT : NAMED_LEFT).test(at(said.s))) return to('show', {}, said.zh ? '（在眼镜上打开）' : '(Opens on the glasses.)');
    // the thing itself, one or many ("potatoes" for the potato timer). "How long do potatoes need" without "the" asks about cooking
    const one = short.toLowerCase().replace(/^(?:the|my) /, '').replace(/[^\w' -]/g, '').replace(/(?<=(?:tat|mat)o)es$|(?<=[a-z]{2}[^s])s$/, ''), its = one && rx(`\\b(the |my )?${one}(?:e?s)?(?: timer| one)?(?![\\w'-])`);
    const ofIt = (t) => (its ? dots(t).replace(its, '@').trim() : '');
    if (its && !said.zh && (its.exec(said.s)?.[1] || /\b(?:longer|left)\b/.test(said.s)) && THING_LEFT.test(ofIt(said.s))) return to('show', {}, '(Opens on the glasses.)');
    const less = (said.zh ? ZH_NAMED_LESS : NAMED_LESS).test(m);
    const more = !said.zh && NAMED_NEEDS.test(ofIt(read.m)) && SAYS_MORE.test(said.s);
    if (read.times.length !== 1 || !(less || more || (said.zh ? ZH_NAMED_ADD : NAMED_ADD).test(m))) continue;
    const { seconds } = read.times[0], t = said.zh ? inWords(seconds, true) : inWords(seconds).replace(/^1 minutes/, '1 minute');
    return to('add', { seconds: less ? -seconds : seconds }, said.zh ? `${less ? '减' : '加'}${t}。` : `${t} ${less ? 'less' : 'more'}.`);
  }
  return null;
}

const start = (seconds, name, zh, raw = '') => (seconds > LONGEST ? { tool: { kind: 'timer', do: 'tooLong' }, reply: zh ? '计时最长 24 小时。' : 'A timer can run for 24 hours at most.' }
  : { say: zh ? (!name ? `${inWords(seconds, true)}计时` : /计时|計時|定时|定時|timer/iu.test(raw) && !/提醒|叫我|喊我|记得|記得|别忘|別忘|告诉我|告訴我|催/u.test(raw) ? `设一个${inWords(seconds, true)}的${name}计时器` : `${inWords(seconds, true)}后提醒我${name}`) : `Set a timer for ${inWords(seconds)}${name ? ` for ${name}` : ''}` });

function starts(said, now) {
  const loose = measured(said, { bare: true }), right = loose.times.length > 1 ? putRight(loose, [], /\b(?:oops|whoops)\b/i.test(said.raw)) : null, sure = right ? { sure: true } : {};
  let all = right ?? measured(said);
  const short = !all.times.length && /\b(?:in|after|for|timer(?:[,.]? please)?)[,.]? ~$/.test(loose.m) && loose.times.length === 1;
  if (short) { all = loose; sure.sure = true; }              // "buzz me in 20"
  // "fifty, not thirty" alone is about a sum
  if (all.times.length !== 1 || (right && loose.times.every((t) => t.bare) && !rx(`${TIMER}|${ZH_TIMER}`, 'iu').test(said.s))) return null;
  if (/~ (?:to|or|till) ~/.test(loose.m)) return null;                      // "four to five minutes": which one?
  const { m } = all, each = parts(m), { seconds } = all.times[0];
  const name = label(all, said.zh) || (right ? label({ ...loose, m: loose.m.trim() }, said.zh) : '');
  // "煮着茶叶蛋呢" says what is on the stove: its 呢 asks nothing
  const cooking = said.zh ? said.s.match(ZH_ON_THE_STOVE) : null;
  if (asks(cooking ? { ...said, s: said.s.slice(0, -1), raw: said.raw.replace(/呢[。.！!]*$/u, '') } : said, cooking ? parts(m.replace(/呢$/u, '')) : each)) return null;
  if (said.zh) {
    if (ZH_NO_START.test(m) || (ZH_TAKES.test(m) && !rx(ZH_TIMER, 'iu').test(m) && !/提醒|叫|喊/u.test(m)) || (/讲|写|读|故事|文章|作文|笑话|推荐|想学|视频/u.test(m) && !rx(ZH_TIMER, 'iu').test(m))) return null;
    if (!ZH_STARTS.some((r) => r.test(m) || each.some((c) => r.source[0] === '^' && r.test(c))) && !ZH_BITS.test(m)) return null;
    return { ...start(seconds, name || (cooking ? all.text.slice(cooking.index).match(/着(.+?)呢/u)?.[1] ?? '' : ''), true, said.raw), ...sure, ...(/记(?:一?下)?时间[，,\s]*~$/u.test(m) ? { sure: true } : {}) };     // or it would be a note
  }
  if (NO_START.test(m)) return null;
  const whole = each.filter((c) => !/^(?:yo|hey|excuse me|you|oh|ah|ai|eh|a|wait|sorry|no|nah|can|there|ready|go|a an)$/.test(c)).join(', ').replace(/ (?:ah|can|lah|leh)(?=,|$)/g, '');
  const strong = BESIDE.some((r) => r.test(m)) || each.some((c) => STARTS.some((r) => r.test(c)));
  // with an app or a quiz open, "pasta, ten minutes" can be for that
  if (!strong && (!BITS.some((r) => r.test(whole)) || now.about?.kind === 'app')) return null;
  return { ...start(seconds, name, false, said.raw), ...sure };
}

// ---- two or more ---------------------------------------------------------------------------
const TWO = rx(`\\b(?:two|2|three|3|both|couple of|separate)\\b[^~]*\\b${TIMER}\\b|\\b(?:two|three|both) (?:at|of them)|\\btimers\\b|at the same time|\\bone\\b[^~]*~.*\\b(?:other|another|one|second)\\b[^~]*~|~[^~]*\\btimer\\b[^~]*\\b(?:and|plus)\\b[^~]*~(?: long)? one\\b|~.*\\b(?:and|plus) (?:another )?one (?:for|of|with)\\b[^~]*~`);
const ZH_TWO = /[两2三3二]个?[^~]{0,6}(?:计时|定时|timer|表|闹钟|倒计时|一起|同时)|两个都|同时|(?:一个|第一)[^~]*~.*(?:一个|第二|另)|~[^~]{0,3}一个.*~[^~]{0,3}一个|^[两三]个/iu, ZH_PAIR = rx(`^(?:${ZH_NAME}[，,\\s]*(?:要|得)?~[，,、和\\s]*){2,}$`);
/** Home By is open and a day's lengths were held to the computer: it has added nothing, and says so. */
const heldForIt = (said) => (several(said)?.reply ? { reply: said.zh ? '什么也没添加。请在“几点下班”里轻点，再说一次。' : 'Nothing added. Tap in Home By, then say it again.' } : null);
const ASKS_TIMERS = /\b(?:timers?|timing|countdown|count(?:ing)? down|set|start|alarms?|remind|wake|buzz|give|put|need)\b|计时|定时|倒计时|提醒|闹钟|定|设|开始|叫我/i;
function several(said) {
  const all = measured(said, { bare: true }), { m, text, times } = all, n = times.length;
  if (n < 2 || n > 8 || times.every((t) => t.bare) || asks(said, parts(m)) || putRight(all)) return null;
  const pieces = `, ?(?:and )?|,? and `, plain = rx(`^(?:(?:the |my )?${NAME},? (?:for )?~|~ for (?:the |my )?${NAME})(?:(?:${pieces})(?:(?:the |my )?${NAME},? (?:for )?~|~ for (?:the |my )?${NAME}))+$`);
  if (!(said.zh ? (ZH_TWO.test(m) || ZH_PAIR.test(m)) && !ZH_NO_START.test(m) : (TWO.test(m) && !NO_START.test(m)) || plain.test(m))) return null;
  // "three timers: potatoes ~ rice ~ and beans ~": the names stand before their times, without a comma between them
  const row = !said.zh && rx(`\\btimers[,:]? ${NAME} ~(?:,? (?:and )?${NAME} ~)+$`).test(m.replace(/:/g, '').replace(/ {2,}/g, ' ').trim());
  let at = 0;
  const names = times.map((t, i) => {                                      // what stands round this one, up to the next
    const here = m.indexOf('~', at), next = m.indexOf('~', here + 1), to = next < 0 ? m.length : next, cut = (a, b) => ({ m: m.slice(a, b), text: text.slice(a, b) });
    const after = cut(here, to), before = cut(at, here + 1), found = after.m.match(said.zh ? rx(`^~(?:的)?(?:给|用来)?${ZH_NAME}(?=[，,。]|$)`, 'du') : rx(`^~,? (?:for|on|is for) ${THE}${NAME}`, 'du'))
      ?? before.m.match(said.zh ? rx(`${ZH_NAME}(?:要|得)?~$`, 'du') : row ? rx(`(?:^|\\btimers)[,:]? *(?:and )?${NAME} ~$`, 'du') : rx(`(?:^|, |and |for )(?:the |my )?${NAME},? (?:is |for |that's gonna be |needs )?~$`, 'du'));
    const from = found?.[0][0] === '~' ? after : before, name = found && from.text.slice(...found.indices[1]).trim();
    at = here + 1;
    return name && !NOT_A_LABEL.test(name.toLowerCase()) && !rx(ZH_TIMER, 'iu').test(name) && !/^(?:另外|第|两|一|然后|请|乖)/u.test(name) ? name.replace(/ (?:and|one)$/i, '') : '';
  });
  const say = said.zh ? `设${'两两两三四五六七八'[n] ?? '两'}个计时器：${times.map((t, i) => inWords(t.seconds, true) + names[i]).join('，')}`
    : `Set timers for ${times.map((t, i) => `${inWords(t.seconds)}${names[i] ? ` for ${names[i]}` : ''}`).join(' and ')}`;
  // "budget 45 minutes, email 20" may be a plan for the day: lengths beside things start nothing unasked
  if (names.every(Boolean) && !ASKS_TIMERS.test(said.s)) return { sure: true, reply: said.zh ? `没有开始计时。要计时，请说：${say}。要安排今天，请说：打开几点下班。` : `Nothing was started. For timers, say: ${say[0].toLowerCase()}${say.slice(1)}. For your day, say: open Home By.` };
  return { say };
}

// ---- one that runs -------------------------------------------------------------------------
const clock = (s) => (s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:` : `${Math.floor(s / 60)}:`) + String(s % 60).padStart(2, '0');
const MORE = /\b(?:more|another|extra|extend|extended|add|push|prolong|have|additional|plus|on top|longer|increase|(?:stick|bung|bum|chuck|throw|whack|tack|pop|put|slap|take|give)\b[^~]*~[^~]*\b(?:on|onto|long)(?: (?:it|that|there|top))?$)\b/;
const LESS = /~ (?:less|shorter|off|sooner|earlier)\b|\b(?:less|minus|shorter) (?:by )?~|\b(?:take|knock|shave|cut|drop)(?: off)?(?: it| that)?(?: (?:by|down by|off))? ~|\b(?:reduce|shorten|decrease|lower)\b[^~]* by ~|(?:[少减]|短(?!了))[^，,。~]{0,3}~|提前~/u;
const ZH_MORE = /加|[再多][^，,。~]{0,6}~|延|续|~(?:更多|多)|extend|\bmore\b|久一点~|家~/iu;
const ADDS = '(?:please|kindly|just|need|needs|i|we|it|it\'s|her|him|them|you|me|us|on|to|by|for|the|that|this|there|here|of|a|an|and|add|extend|extended|prolong|give|gimme|put|stick|bung|bum|chuck|throw|whack|tack|pop|slap|take|let|let\'s|let me|have|want|another|extra|more|additional|plus|top|longer|long|timer|clock|time|increase|at|in|with|only|maybe|think|will|would|could|might|okay|less|off|minus|push|back|knock|cut|shave|reduce|shorten|decrease|lower|drop|down|from|it by|shorter|sooner|earlier|now|go|going|run|cook|boil|bake|simmer|keep|stay|again|leh|lah|lay|not|enough|still|little|bit)';
const ADD_LINE = rx(`^(?:${ADDS} )*~(?: ${ADDS})*$`);
const CHANGE = '(?:think|guess|no|nah|nope|not|wait|sorry|actually|i|i\'m|we|it|it\'s|its|that|that\'s|this|the|a|an|my|bad|mean|meant|said|say|wanted|want|wanting|was|need|needs|needed|asked|should|should\'ve|have|has|been|be|supposed|to|must|make|makes|set|change|changed|correct|switch|put|for|at|of|rather|just|only|correction|better|instead|timer|please|oh|well|up|down|in|is|as|like|lah|try|go|do|let|let\'s|then|hmm|with|would|had)';
const CHANGED = '(?: (?:minutes|total|in total|altogether|all in all|overall|instead|only|not|please|timer|is correct|is right|was right|that i wanted|i wanted|i said|i meant|is what i (?:said|meant|wanted)|rather|then|lah|better|is better|now|on it|on that|for (?:it|this|that)|actually))*$';
const CHANGE_LINE = rx(`^((?:${CHANGE} )*)~${CHANGED}`);
/** These say it by themselves, with any few words between. */
const SAYS_IT = [`\\b(?:make|change|set|up|bump|turn|switch|bring|put|move|adjust|correct) (?:it|that|this|the timer)(?: (?!by\\b)[\\w']+){0,4} ~${CHANGED}`, `\\b(?:i|you) (?:just |only |actually )?(?:meant|said|wanted|asked for)(?: [\\w']+){0,3} ~${CHANGED}`,
  `\\b(?:it|that|this|which)(?:'s| is| was| should| must| needs| has| ought|'ll| will)(?: (?:be|to|been|actually|really|just|supposed|meant|have|only|more like|a|for|in|fact|closer))* ~${CHANGED}`, `^~ (?:would|is|was|will|should)(?: [\\w']+){0,4}$`].map((s) => rx(s));
const PUTS_RIGHT = /\b(?:no|nah|nope|not|sorry|actually|mean|meant|said|wanted|wanting|should|should've|supposed|must|make|change|changed|switch|correction|instead|rather|wrong|mistake|bad|oops|correct|in total|wait|better)\b/;
const ZH_CHANGE = /(?:改|换|调|设|定|变|应该|该|说的?是|是|要|不是|不对|错了?|想说|我说|成|make|set|actually|sorry|不好意思|对不起|抱歉|no|wait)(?:一下|成|为|到|是|做|要|的|说|，|,|。|\s|change|make|to|it|个)*~|(?:短|长|少|多|不够)了.*~|~.{0,3}(?:才对|才行|才得行|才是)|^把.*~/iu;

// "I've put the wash on, it's an hour and ten" is about the wash, and not about the timer that runs. A time that is only told ("it's ~",
// "~ more", 要~) changes a timer when all the rest puts something right or names that very timer. A clear order ("make it ~", "add ~", 改成~) counts by itself
const NUMBER_SAID = '(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|(?:thir|four|fif|six|seven|eigh|nine)teen|(?:twen|thir|for|fif|six|seven|eigh|nine)ty(?:[- ](?:one|two|three|four|five|six|seven|eight|nine))?|\\d+)';
const ASIDE_WORD = rx(`^(?:${CHANGE}|${ADDS}|${NUMBER_SAID}|yes|yeah|yep|ah|aw|ai|aiyo|uh|um|er|hey|naw|shoot|hang|hold|sec|second|oops|whoops|wrong|mistake|misspoke|made|you|can|dear|believe|know|changed|mind|too|short|much|minutes?|don't|didn't|isn't|yet|raw|done|finished|ready|cooked|right|heard|hear|got|fix|thought|countdown|thanks|thank)$`), aside = (c) => c.split(' ').every((w) => !w || ASIDE_WORD.test(w));
const ORDERS = [`\\b(?:make|change|set|bump|turn|switch|bring|move|adjust) (?:it|that|this|the timer)(?: (?!by\\b)[\\w']+){0,4} ~`, `\\b(?:add|give|put|stick|extend|prolong|take|knock|shave|cut)\\b[^~]*~`].map((r) => rx(r));
const ZH_ASIDE = /不对|不是|不行|不够|不好意思|对不起|抱歉|说错|搞错|弄错|记错|设错|定错|听错|听成|错|等一?下|等等?|哎呀?|欸|哦|噢|啊|嗯|呃|那个|这个|那|这|应该|该|其实|还是|还|没|熟|就|是|要|得|需要|想|说|讲|意思|我|你|帮我|给我|请|麻烦|把|给|它|的|地|了|吧|呢|吗|呀|哈|啦|嘛|好|才对|才行|才|对|不|太|短|长|少|多|更|久|个|一?点儿?|一些|刚才|刚刚|现在|时间|计时器?|定时器?|倒计时|闹钟|改|换|调|设|定|变|弄|成|为|到|过来|做|再|加|减|延|续|提前|缩|增|提醒|一下|可以|[零一二两三四五六七八九十半]|只|一共|总共|谢谢|sorry|no|uh|wait|actually|make|set|change|extend|timer|more|it|to|ok|[\s~]/giu;
// "do not make it an hour"; "don't make it an hour, make it two" is a change
const NOT_A_CHANGE = /^[^~]*\b(?:don't|do not|never|no need to) (?:you )?(?:dare )?(?:make|change|set|turn|switch|move|put|bump) (?:it|that|this|the timer)\b[^~]*~[^~]*$/;
const ZH_ORDER = /[改换调设加减延]|extend|再(?:多)?给|给它/iu;
// "the rice isn't done, five more minutes", 饭还没好，再五分钟
const NOT_DONE = /\b(?:not|isn't|aren't|still|nearly|almost)\b.*\b(?:done|ready|cooked|finished|soft|raw|hard|brown)$|没(?:有)?(?:煮|做|烤|炖|写|洗|弄)?(?:好|熟|完|软)(?:呢|啊|呀|嘛)?$/u;
function meansThis(m, timers, more = false) {
  const zh = /\p{Script=Han}/u.test(m), names = timers.map((t) => t.label?.toLowerCase()).filter(Boolean), each = parts(m);
  const free = (c) => (names.some((n) => c.includes(n)) ? names.reduce((all, n) => all.replace(n, ' '), c).replace(/ {2,}/g, ' ').trim() : c);
  const lead = (c) => c.slice(0, Math.min(...[...SAYS_IT, ...ORDERS].map((r) => c.search(r)).filter((i) => i >= 0), c.indexOf('~'))).trim();       // what stands before "it's ~"
  const right = (c) => (zh ? !free(c).replace(ZH_ASIDE, '') && !/~.*到/u.test(c) : aside(c.includes('~') ? lead(free(c)) : free(c)));
  if (each.some((c) => (zh ? c.includes('~') && ZH_ORDER.test(c) : ORDERS.some((r) => r.test(c)) || /\b(?:give|add)\b.*\b(?:another|more)$/.test(c)) && right(c))) return true;
  return each.every((c) => right(c) || (!c.includes('~') && (free(c) !== c || (more && NOT_DONE.test(c)))));
}

// ---- is it still running, and one that may not be there ---------------------------------
const GOING = /^(?:is (?:the|my|that) (?:([\w'-]+(?: [\w'-]+)?) )??(?:timer|countdown) (?:still )?(?:running|going|on|counting(?: down)?|ticking|there)|(?:did|has) (?:the|my|that) (?:([\w'-]+(?: [\w'-]+)?) )??(?:timer|countdown) (?:stop|stopped|finished|finish|gone off|go off)(?: yet)?)$/;
const ON_NAMED = /^how (?:much(?: time)?|long)(?: longer)?(?: is| have i got| do i have)?(?: there)?(?: still)?(?: left| to go)? on (?:the|my|that) (?:([\w'-]+(?: [\w'-]+)?) )??timer$/;
const ZH_GOING = /^(?:我的|那个|这个)?([^，,。的]{0,6}?)的?(?:计时器?|定时器?|倒计时)(?:停了(?:[吗么]|没有?)|还在(?:走|跑|计时|响)(?:[吗么])?|还开着[吗么])$/u;
/** Only asks: the glasses show the timer, or say that there is none of that name and list what runs. */
function still(said, timers) {
  const got = said.zh ? said.s.match(ZH_GOING) : measured(said).m.match(GOING) ?? measured(said).m.match(ON_NAMED);
  if (!got || !timers) return null;
  const name = got[1] ?? got[2];
  return { tool: { kind: 'timer', do: 'show', ...(name ? { name } : {}) }, reply: said.zh ? '（在眼镜上打开）' : '(Opens on the glasses.)' };
}
// "close" is about what is on the display: it never cancels a timer
const SHUT = /^(?:(?:ok|okay|now|just|please|and|then) )*(?:close|shut)(?: (?:it|that|this|down|now|please))*$/, ZH_SHUT = /^(?:帮我|请|把它|把这个|现在|先|就)*(?:关闭|关上|close)(?:它|这个|那个|了|吧)*$/u;

const BARE_STOP = /^(?:okay |ok )?(?:stop|enough)(?: it| that| now| please)*$/, ABOUT_DONE = /\b(?:done|finished|finish|ready|cooked|timer|alarm|beeping|ringing|counting|need|want|thanks|thank you|enough|off|cancel|out of the oven)\b/;
/** Is every part of the sentence about this, or nothing but a "well" or a "thanks"? */
const FILLER = /^(?:okay|ok|oh|ah|no|nah|yes|yeah|actually|sorry|please|thanks?|thank you|lah|好了|行了|好的?|嗯|不|哎|谢谢.{0,2})$/u;
const meantWhole = (each, { far, here }) => { const is = (c) => [...far, ...here].some((r) => r.test(c)); return is(each.join(' ')) || each.every((c) => FILLER.test(c) || is(c)); };

// "what is 15 plus 8", answered, then "make it 20": that is the sum's, and no timer's
const SUM = /\b(?:plus|minus|times|multiplied|divided|percent)\b|\d\s*(?:[+*×÷/%]|[-x]\s*\d)|[加减乘]|除以|百分之/i;

// 会议提前十分钟吧 moves a meeting, and no timer. 提前 is a timer's when nothing else is named, or the reminder that runs
function otherThing(s, timers) {
  let rest = s.replace(/提前(?:了)?[\d.一二两兩三四五六七八九十半几]+(?:个|個)?(?:半)?(?:分钟|分鐘|分|秒钟|秒|小时|小時|钟头)?(?:半)?|提前一(?:点|會|会)(?:儿)?/u, '')
    .replace(/计时器?|定时器?|倒计时|闹钟/gu, '');
  if (/提醒/u.test(rest)) for (const t of timers) if ((t.at || t.remind) && t.label) rest = rest.replace(t.label, '');
  return !/^(?:那个|那個|这个|這個|那|就|请|帮我|给我|把|它|的|我|叫|喊|提醒|时间|吧|啊|呀|一下|再|得|要|可以|改成?|调|设|[，,。！!\s])*$/u.test(rest);
}

/** Everything said to a timer that is there. here: it is what the sentence is about, on the display or just now changed. */
function running(said, now, here) {
  // 缩短到五分钟 and 加到半小时 set it to that: only without 到 is it taken off or added
  if (said.zh && /(?:不要|别|不用)把?[^，,。]{0,8}(?:缩短|缩减|减少|调短|延长|增加|改成)/u.test(said.s)) return null;          // that one is refused
  const upTo = /(?:缩短|缩减|减少|调短|调低|延长|增加|加长|调长|缩|减|加)(?:到|成|为|至)(?=[\d一二两兩三四五六七八九十半])/u;
  if (said.zh && upTo.test(said.s)) {
    // 会议时间缩短到八分钟 is about a meeting: with another thing named, no timer is set
    let rest = said.s.replace(upTo, '').replace(/[\d.一二两兩三四五六七八九十半]+(?:个|個)?(?:半)?(?:分钟|分鐘|分|秒钟|秒|小时|小時|钟头)(?:半)?/u, '').replace(/计时器?|定时器?|倒计时|时间|時間/gu, '');
    for (const t of now.about?.timers ?? now.timers ?? []) if (t.label) rest = rest.replace(t.label, '');
    if (!/^(?:那个|那個|这个|這個|那|就|请|帮我|给我|把|它|的|吧|啊|呀|一下|再|[，,。！!\s])*$/u.test(rest)) return null;
    said = { ...said, s: said.s.replace(upTo, '改成'), raw: said.raw.replace(upTo, '改成') };
  }
  const { zh } = said, last = now.about?.last, timers = now.about?.timers ?? now.timers ?? [], was = timers.map((t) => t.seconds);
  const to = (what, more, reply, sure = false) => ({ ...(sure ? { sure } : {}), tool: { kind: 'timer', do: what, ...more, ...(here && !more.name ? { it: true } : {}) }, reply });
  // a number without its unit is in minutes, for a timer of seconds or of hours in those
  const first = was.length === 1 ? was[0] : 600, unit = first < 60 || (first % 60 && first < 120) ? 1 : first % 3600 === 0 ? 3600 : 60;
  const read = measured(said, { bare: here }), scale = (t) => (t.bare && unit !== 60 && (unit === 1 || t.seconds <= 720) ? t.seconds / 60 * unit : t.seconds);
  if (read.times.some((t) => !t.bare) || !read.times.length) { /* the unit is said */ } else read.times = read.times.map((t) => ({ ...t, seconds: scale(t) }));
  // a reminder at three o'clock: "make it four" is an hour, and not four minutes
  if ((timers[0]?.at || last?.clock) && read.times.length && read.times.every((t) => t.bare)) return null;
  if (now.last?.answered && SUM.test(now.last.text ?? '') && read.times.length && read.times.every((t) => t.bare)) return null;
  if (zh && /提前/u.test(said.s) && otherThing(said.s, timers)) return null;
  const each = parts(read.m), adds = (m) => (zh ? ZH_MORE : MORE).test(m) || (!zh && /\bmore\b/.test(said.s));
  const weak = /^(?:wait|hang on|hold on|(?:just )?(?:one|a) (?:sec|second|minute|moment)|等一?下|等等)$/u;
  const got = (list) => list.some((r) => each.some((c) => r.test(c)));
  const pointed = pointedAt(said.s.toLowerCase(), timers) || (last?.did === 'rang' ? '' : strangeName(said, timers)), its = (en, cn) => (zh ? `${cn}${pointed}计时器` : `${en} the ${pointed ? `${pointed} ` : ''}timer`);
  // a change of time for the one that is named; for "not the bath" and for two names nothing is changed unasked
  const { named: says, out } = namesIn(said.s, timers), its1 = timers.length > 1 && says.length === 1 && !out.length ? { name: says[0] } : null, other = timers.find((t) => t.label && !out.includes(t.label))?.label;
  const unclear = (t) => (!out.length && says.length < 2 ? null : { sure: true, reply: !other ? (zh ? '什么都没有改。没有别的计时器。' : 'Nothing was changed. No other timer is running.') : zh ? `什么都没有改。要改哪一个？可以说：给${other}加${t}。` : `Nothing was changed. Which one? Say, for example: add ${t} to the ${other} timer.` });
  if (here && last?.did !== 'rang' && each.length && each.every((c) => (zh ? ZH_SHUT : SHUT).test(c))) return { leave: true, reply: zh ? '好的。计时器还在。' : 'OK. The timer is still there.' };
  const talk = zh ? ZH_SAYS : SAYS, does = (what) => got(talk[what].far) || (here && got(talk[what].here));
  if (here && !zh && read.times.length === 1 && read.times[0].seconds <= 60 && !/\bmore|another|extra|add\b/.test(said.s) && does('pause')) return { say: its('Pause', '暂停') };     // "wait a sec"
  // A bare number can be about anything ("make that forty five" portions): it changes a timer only right after that one
  // was set, changed or rang, or was shown, and never after an answer, unless the word "timer" is said
  const word = rx(`${TIMER}|${ZH_TIMER}`, 'iu'), bare = read.times.every((t) => t.bare);
  const shown = now.about?.kind === 'timer' && (word.test(now.last?.text ?? '') || timers.some((t) => t.seconds - t.left < 180));
  const itsOwn = !bare || word.test(said.s) || ((Boolean(last) || shown) && !(now.last?.answered && !now.last.ordered));
  if (read.times.length && itsOwn) {
    const one = read.times.length === 1 ? read : adds(read.m) ? putRight(read, [], true) : putRight(read, was);
    const politely = zh && here && /[吗么]/u.test(said.s.at(-1)) && /[再多]/u.test(said.s);                                    // 嘛 is written as 吗
    if (one && !(asks(said, each) && !politely)) {
      const mine = parts(one.m), sum = one.times[0].seconds, less = LESS.test(one.m), more = !less && adds(one.m) && !/另|\btimers?\b.*\btimers?\b/u.test(one.m);
      const fits = zh ? one.m.length < 40 && !/(?:再|另)(?:外)?(?:定|设|开|计|来(?=[^~]{0,2}个))/u.test(one.m) : mine.some((c) => ADD_LINE.test(c) && (!one.times[0].bare || read.times.length > 1 && here && !/ and /.test(read.m) || adds(c) || less));
      if ((less || more) && fits && meansThis(read.m, timers, true) && !/\b(?:another|new|second)(?: ~)?[\s-]*timer\b/.test(one.m)) {
        const t = zh ? inWords(sum, true) : inWords(sum).replace(/^1 minutes/, '1 minute');
        return unclear(t) ?? to('add', { seconds: less ? -sum : sum, ...its1 }, zh ? `${its1 ? `给${its1.name}` : ''}${less ? '减' : '加'}${t}。` : its1 ? `${less ? `${t} less` : t.replace(' ', ' more ')} for ${its1.name}.` : `${t} ${less ? 'less' : 'more'}.`, !zh && /\btimer\b/.test(said.s));
      }
      const named = one.m.match(zh ? /^把?(?!那个|这个|我的)([^，。,~]{1,8}?)的?(?:计时器?|定时器?|倒计时)(?:的时间)?(?:改|调|换|设)(?:成|为|到)?~$/u : rx(`^(?:.*[,.] ?)?(?:make|change|set|adjust|switch) (?:the|my|that) (?:${NAME} )?timer (?:to |be |into )?~$`));
      const there = named?.[1] && (now.about?.timers ?? []).some((t) => t.label?.toLowerCase() === named[1].toLowerCase());   // "set the egg timer to 8": it is there already
      const again = !zh && (mine.some((c) => SAYS_IT.some((r) => r.test(c))) || mine.some((c) => CHANGE_LINE.test(c))) && (!read.times.at(-1).bare || parts(read.m).every((c) => !c.includes('~') || CHANGE_LINE.test(c) || SAYS_IT.some((r) => r.test(c)))) && (PUTS_RIGHT.test(said.raw.toLowerCase()) || read.times.length > 1 || mine.some((c) => SAYS_IT.some((r) => r.test(c))));
      // "two minutes on the step, no, I mean, time out, two minutes" says its own length again: nothing that runs is changed
      if (!zh && here && NOT_A_CHANGE.test(read.m)) return { sure: true, whole: true, reply: 'All right. Nothing was changed.' };
      const own = !zh && read.times.length > 1 && read.times.every((t) => t.seconds === sum) && !mine.some((c) => SAYS_IT.some((r) => r.test(c)));
      if (!own && !(zh && ZH_NOT_A_CHANGE.test(read.m)) && ((here && meansThis(read.m, timers) && (again || (zh && ZH_CHANGE.test(read.m) && read.m.length < 40 && !/再|另/u.test(read.m)))) || (named && (there || !/\bset\b/.test(one.m))))) {
        if (sum > LONGEST) return start(sum, '', zh);
        // "no, at ten" is a time of day, and no length. After a reminder's card features/reminders.mjs is asked first: only what is not sure goes there
        if (/^(?:(?:no|nah|nope|sorry|wait|actually|oops|i meant?)[,. ]+)+at [\w:]+(?: o'?clock)?[.!]*$/i.test(said.raw.trim())) return { sure: !reminderCard(now.last?.turn), whole: true, reply: 'Nothing was changed. Say how long, for example: ten minutes.' };
        const whose = named?.[1] ? { name: named[1] } : its1, meant = whose ? timers.find((t) => t.label?.toLowerCase() === whose.name.toLowerCase()) : timers[0];
        // a reminder for half past eleven is not made into a timer of seventy minutes: its time would be gone
        // ("timer, twenty, no, thirty minutes" is a new one beside it)
        if (meant?.at || (!whose && last?.clock)) return (zh ? /计时|定时|^(?:帮我|请|给我)*[定设]|\btimer\b/iu : /^(?:please )?(?:set|start|put)\b(?! (?:it|that|this|the)\b)|^(?:a )?timer\b/).test(said.s) && !/改|\bthe timer\b/u.test(said.s) ? null : { sure: true, whole: true, reply: zh ? '什么都没改。请把提醒连同日期和时间再完整说一遍。' : 'Nothing was changed. Say the whole reminder again, with its day and time.' };
        return (named?.[1] ? null : unclear(inWords(5 * 60, zh))) ?? to('set', { seconds: Math.round(sum), ...whose }, zh ? `已改成${inWords(sum, true)}。` : its1 && !named?.[1] ? `Changed ${its1.name} to ${inWords(sum)}.` : `Changed to ${inWords(sum)}.`, Boolean(named));
      }
    }
  }
  if (does('left')) return { say: zh ? '计时器还剩多久' : 'How much time is left on the timer?' };
  if (asks(said, each, !here) || read.times.some((t) => !t.bare && t.seconds > 60)) return null;
  // "clear the list. No. Wait." takes back what was said about something else: the timer goes on
  if (does('pause') && !LET_RUN.test(said.s) && !(each.some((c) => /^(?:clear|delete|remove|erase|forget)\b/.test(c)) && each.some((c) => weak.test(c))) && !(does('stop') && !each.some((c) => !weak.test(c) && [...talk.pause.far, ...talk.pause.here].some((r) => r.test(c))))) return { say: its('Pause', '暂停') };
  if (does('restart') || (here && timers.some((t) => !t.paused) && !timers.some((t) => t.paused) && got([/^(?:start|go) again$/]))) return { say: its('Restart', '重新开始') };
  // a paused one that waits behind the first screen: "unpause" can only be meant for it
  const waits = !now.about?.kind && !now.has.includes('steps') && timers.some((t) => t.paused) && got([zh ? talk.resume.here[0] : /^(?:resume|continue|unpause|un-pause|carry on|go on|keep going)(?: it| that)?$/]);
  if (waits || (does('resume') && (!here || timers.some((t) => t.paused)))) return { say: its('Resume', '继续') };
  // "stop, I'm serious" is said to a person: a bare "stop" with something else beside it has to be about being done
  const elsewise = !zh && each.some((c) => BARE_STOP.test(c)) && !each.every((c) => BARE_STOP.test(c) || THIS.test(c) || weak.test(c) || ABOUT_DONE.test(c) || [...talk.stop.far, ...talk.stop.here].some((r) => r.test(c)));
  // "cancel" to "Which one should stop?" (or pause, or add to) calls the asking off: it takes nothing back
  if (now.about?.choosing && /^(?:(?:no|oh)[, ]+)?cancel(?: (?:it|that))?[.!]*$/i.test(said.raw.trim())) return { sure: true, leave: true, reply: 'OK.' };
  if (does('stop') && !elsewise && (got(talk.stop.far) || meantWhole(each, talk.stop))) {
    // after an answer, "never mind" is about the answer: the timer behind it stays
    if (now.last?.answered && last?.did !== 'rang' && REMARK.test(said.raw.trim())) return null;
    // "cancel them all" means every one, also right after one was started
    if (timers.length > 1 && (zh ? ZH_ALL : ALL).test(said.s) && timers.some((t) => t.at) && !/remind|提醒/i.test(said.s) && NAMES_TIMERS.test(said.raw) && !ALL_TIMERS.test(said.raw.trim())) return { reply: zh ? '什么都没有改：这样会把提醒也删掉。要全删，请说“取消所有计时器和提醒”。' : 'Nothing was changed: that would remove your reminders too. To remove everything, say: stop all timers and reminders.' };
    // "cancel both", "cancel everything": words that do not name timers take the reminders too
    if (timers.length > 1 && (zh ? ZH_ALL : ALL).test(said.s) && timers.some((t) => t.at || t.remind) && !NAMES_TIMERS.test(said.raw) && !/remind|提醒/i.test(said.raw)) return { sure: true, tool: { kind: 'timer', do: 'stop', all: true, both: true }, reply: zh ? '（在眼镜上打开）' : '(Opens on the glasses.)' };
    if (timers.length > 1 && (zh ? ZH_ALL : ALL).test(said.s)) return { say: zh ? '取消所有计时器' : 'Stop all timers' };
    // right after a second one was started, it is that one
    // a bare "stop" or "the first one" does not say which: asked, not the new one taken in silence
    if (last?.kind === 'timer' && last.did === 'start' && timers.length > 1 && /^(?:(?:please )?stop|(?:please )?(?:stop|cancel|delete|remove) the (?:first|second) (?:one|timer)|停止?|停掉)[.!。！]*$/iu.test(said.raw.trim())) return { tool: { kind: 'timer', do: 'stop' }, reply: zh ? '要停止哪一个？' : 'Which one should stop?' };
    // (unless another one is named: "scrap the rice countdown" is not about the bath, started after it)
    if (last?.kind === 'timer' && last.did === 'start' && timers.length > 1 && !pointed && !says.length && !out.length) return to('undo', {}, zh ? '已撤回。' : 'Back as it was.');
    return { say: its('Stop', '停止') };
  }
  if (here && !zh && got([/^(?:give it |it needs |needs |need |just |add |let |go |cook |make |extend |stretch |it |this |that |by |for )*(?:a (?:little|bit|little bit|tiny bit|touch)(?: bit)?)(?: longer| more(?: time)?| extra)$|^(?:add|extend|lengthen|prolong)(?: it| that| this| the timer)?(?: by)? a (?:little|bit|little bit)(?: longer| more)?$/])) return to('add', { seconds: 60 }, '1 minute more.');
  if (here && zh && got([/^(?:再)?(?:加|多|延长?)(?:一?点儿?|一会儿?)(?:时间)?$/u, /^再久一?点儿?$/u])) return to('add', { seconds: 60 }, '加1分钟。');
  return null;
}
// words to stop one, or to set one more, give no other length to the one that runs
const ZH_NOT_A_CHANGE = /停|取消|关掉|关了|删|去掉|不要了|不用了|^(?:再)?(?:给我|帮我)?(?:定|设)(?:一)?个/u;
const ALL = /\b(?:them|both|timers|countdowns|alarms)\b|\b(?:stop|cancel|clear|kill|delete|remove|scrap|drop|end|turn off|switch off) (?:all|everything)\b/;
const NAMES_TIMERS = /\b(?:timers?|countdowns?|alarms?)\b|计时|計時|定时|定時|倒数|倒數|闹钟|鬧鐘/i;
const ZH_ALL = /全部|全都|所有|它们|都(?:取消|停|关|删|不要)/u;
const IT = "(?: (?:both|it|that|this|them|the|my|this|that|clock|timer|countdown|alarm|one|thing|up|off|please|now|first|here|there|again|already|all|about|lah|ah|after all|anymore|any more|more))*";
const T = `(?:(?:the|that|this|my|your|a) )?(?:[\\w'-]+ ){0,2}?(?:timers?|countdown|alarm|clock)`, SEC = '(?: (?:for )?(?:~|a|one|just|real|quick|quickly|sec|second|minute|moment|bit|little|little bit|while|shortly|briefly|please))*';
const LEFT = "(?:is|'s|are|do|does|have|has|had|i|we|it|got|i've|we've|still|more|longer|much|time|minutes?|seconds?|the|on|of|my|our|that|this|timer|clock|countdown|for|now|there|until|till|before|it's|done|exactly|going|go|to|be|remain|remains|remaining|left|missing|gonna|will|need|needs|say|run|up|ah|ready|yet|in|total)";
const SAYS = {
  left: { far: [rx(`^(?:exactly |so |still got |tell me |check |see )*(?:how (?:much|long|many|long's|much's)|what(?:'s| is)(?: the)? time)(?: ${LEFT})* (?:left|remain|remains|remaining|to go|missing)(?: ${LEFT})*(?: (?:for|on) (?:the|my|that) [\\w'-]+)?$`),
    rx(`^(?:how (?:much|many|long))(?: ${LEFT})* (?:timer|countdown)$`), /^(?:(?:show|tell|give) me |what |is there |how's )*(?:the |much |any |my )?time (?:is |still |is still )?(?:left|remaining|to go)$/, /^(?:what(?:'s| is)|where(?:'s| is)|how(?:'s| is)) (?:the|my|that) (?:timer|countdown)(?: (?:at|on|now|saying|say|doing|looking))*$/, rx(`^(?:is|when (?:is|does|will)) (?:the|my) (?:timer|countdown)(?: (?:be|nearly|almost|about|going|to|gonna|done|up|over|finish(?:ed)?|end|ring|go|off|ready|yet|soon))+$`), /^what does (?:the|my) timer say$/, /^(?:have (?:i|we) got|do (?:i|we) have|is there) (?:long|much|a lot|any)(?: time)? left$/, /^(?:check|show|see|look at)(?: me| on)? (?:the|my|that) (?:timer|clock|countdown)$/, /^how (?:much|many) (?:more )?(?:minutes?|time) (?:still )?(?:have|left|is left|got)$/],
  here: [rx(`^(?:still got |still |exactly )*how (?:much|long|many|long's)(?: ${LEFT})*(?: (?:for|on|until|till) (?:the|my|that) [\\w'-]+)?$`), /^how(?:'s| is| are|'re)? (?:we|it|that|things)(?: (?:doin'?|doing|going|looking))(?: (?:on|for|with) (?:the |that |my )?[\w'-]+)?$/,
    /^how (?:long|much time) (?:have|do) they (?:got |have )?left$/, /^(?:is (?:it|that)|are we|will it be) (?:nearly |almost |about )?(?:done|ready|up|there|over|finished)(?: yet| soon)?$/, /^(?:when (?:is|will) (?:it|that|the [\w'-]+)(?: be)?) (?:done|ready|up|over|finished)$/, /^(?:nearly|almost) (?:done|there|ready)$/, /^(?:where are we(?: (?:on|with) (?:the |my |that )?[\w'-]+)?|how far (?:along|off|in)?(?: (?:is|are) (?:it|we|that))?|time check|how(?: are|'re) we (?:doing )?(?:on|for) time|how(?:'s| is) (?:the|my|our) time(?: doing| looking)?|what's left|what is left|what are we at|what's it at|what does it say)(?: at| now)?$/] },
  pause: { far: [rx(`^(?:wait |just |and )*(?:pause|hold|freeze|halt|pose|paws) ${T}${SEC}$`), rx(`^(?:stop|hold) ${T} (?:for )?(?:~|(?:a|one|just) (?:sec|second|minute|moment|bit|while)|shortly|briefly)$`), rx(`^(?:stop|hold) ${T} (?:for(?: now)?|a while)$`), rx(`^${T} (?:on (?:hold|pause)|pause|also|too)$`), rx(`^put ${T} on (?:hold|pause)$`), rx(`^stop ${T} (?:but|and) .*(?:continue|resume|back)`)],
    here: [rx(`^(?:wait |just |and |let's |please )*(?:pause|hold|freeze|halt|wait|hang|pose|paws)(?: (?:it|that|this|on|up|there|everything|first|ah))*${SEC}$`), rx(`^(?:put (?:it|that) on (?:hold|pause)|stop (?:it )?(?:for )?(?:~|a (?:sec|second|minute|moment|bit|while))|time ?out|take a break|not now)$`), rx(`^(?:one|just a|just one|a) (?:sec|second|minute|moment|mo)$`)] },
  restart: { far: [rx(`^(?:restart|reset|start over) ${T}$`), rx(`^(?:start|run|begin) ${T} (?:again|over|from the (?:start|beginning|top)|from scratch)(?: again)?$`)], here: [/^(?:restart|reset|start over|start (?:it |that )?(?:all )?over(?: again)?|(?:start |go |begin |again )?(?:it )?(?:again )?from (?:the (?:start|beginning|top)|scratch|zero)|back to the (?:start|beginning))(?: it| that)?$/] },
  resume: { far: [rx(`^(?:resume|continue|unpause|un-pause|restart) ${T}$`), rx(`^(?:start|let) ${T} (?:again|run|go on|continue)$`)], here: [/^(?:resume|continue|unpause|un-pause|carry on|go on|keep going|go|go ahead|start (?:it |that )?(?:up )?again|start|start it|i'm back|back again|let it run|on we go|play)(?: it| that)?$/] },
  stop: { far: [rx(`^(?:you (?:may|can|could) |just |please |and |then )*(?:stop|cancel|kill|bin|been|scrap|ditch|drop|lose|end|finish|close|clear|delete|remove|off|turn off|switch off|shut off|shut|forget|silence|dismiss|quit|done with|i'm done with|we're done with|finished with|get rid of|no need for|no more|no) ${T}(?: (?:off|now|please|down|already|after all|anymore|any more|again|lah|it (?:is|'s) (?:finish(?:ed)?|done)))*$`),
    rx(`^(?:let's not|not) (?:do |have |use |set )?${T}$`), rx(`^(?:turn|switch|shut|take) ${T} (?:off|down|away)(?: now| already| again)*$`), rx(`^${T} (?:(?:is|isn't|not|no longer|no|off|done|finished|required|needed|necessary|stop|over|can|go|be|away|stopped|cancelled|canceled) ?)+(?:now|anymore|any more)?$`),
    rx(`^(?:i |we |you )?(?:do not|don't|dont|didn't|no longer|won't)(?: (?:really|actually|even))? (?:need|want|require|bother with|set)(?: to set)? ${T}(?: (?:any ?more|now|after all|already|at all))*$`)],
    here: [rx(`^(?:you (?:may|can|could) |just |and |then |actually |no |nah )*(?:stop|cancel|kill|bin|scrap|ditch|drop|end|finish|close|clear|delete|remove|turn off|switch off|forget|forgett|scratch|skip|allow|abort|get rid of|quit|turn it|switch it|shut it)${IT}$`), /^(?:turn|switch|shut|take) (?:it|that|this|the thing) (?:off|down|away)(?: (?:now|again|already))*$/,
      /^(?:(?:oh|ah|no|nah|actually|ain't) )*(?:never ?mind|forget it) (?:i'll|we'll) [\w' -]{2,60}$/, /^(?:stop|cancel|enough)(?: it| that| please)? (?:i'm|i am|i've|it's|it is|we're|we are|we've|the food is|dinner is|dinner's) (?:(?:all|got it) )?(?:done|finished|ready|cooked|good|fine|here|served|eating)(?: (?:cooking|now|already|it))*$/, /^(?:okay )?enough (?:of|with) (?:it|that|this)$/, /^let's not(?: do (?:it|that|this))?$/, /^stop (?:it )?(?:counting|timing|running|beeping|ringing|now)$/,
      /^(?:(?:oh|ah|no|nah|actually|ain't) )*never ?mind(?: (?:it|that|lah|law|then|about (?:it|that|the timer)))*$/, /^(?:no |it's |that's |is )*(?:no longer (?:needed|required|necessary)|not (?:needed|required|necessary)|no need|unnecessary)(?: (?:any ?more|now|already|for (?:it|that)))*$/,
      /^(?:i |we )?(?:do not|don't|dont|no longer|didn't) (?:need|want|bother|mean)(?: (?:it|that|this|to|do|say|start|set|one|with it))*(?: (?:any ?more|now|after all|already|more))*$/, /^(?:no )?(?:that's|that is|it's|it is|i'm|i am|we're|all|okay|enough|that'll)(?: (?:enough|it|all|done|ready|finished|out|cooked|do|already|now|set))+$/, /^(?:done|enough|no thanks|no thank you|changed my mind|i changed my mind|i've changed my mind|my mistake|by mistake|that was (?:a mistake|an accident|by accident)|wrong button|call it off|done already)$/] },
};
const ZT = '(?:计时器?|定时器?|倒计时|timers?|tear|闹钟|表|时间)';
const ZH_SAYS = {
  left: { far: [rx(`^(?:现在|我是说|看看|看一下|告诉我|我的|那个|这个|到底|${ZT}|的|\\s)*(?:还|剩)(?:剩|有|下|要|得|差|\\s)*(?:多(?:久|少|长|会儿?)|几分|几秒|好久)(?:时间|分钟|minutes?|钟|\\s|了|呢|啊|嘛|呀)*$`), rx(`^(?:多少|几)(?:分钟|时间)(?:还有|剩|剩下|还剩)$`), rx(`^${ZT}(?:到|走到|现在到)?(?:哪|多少)(?:里|儿)?了?$`), rx(`^(?:看|查|看看|看一下|显示)(?:一下)?(?:我的|那个)?(?:计时器?|倒计时|timer)$`)],
    here: [/^(?!.*(?:电影|比赛|[飞火地汽公]|高铁|[过跨]年|春节|假|会议|[上下]班|[上下]课|天[黑亮]))(?:[^离距到，。]{0,6})(?:还|剩)(?:剩|有|下|要|得|差|需|等|\s)*(?:多(?:久|少|长|会儿?)|几分|几秒|好久)(?:时间|分钟|钟|\s|minutes?|呢|啊|嘛|才?[好完熟到]了?|结束|能好)*$/u, /^(?:现在)?(?:到(?:哪|点)|(?:时间)?(?:快)?(?:到|好)了)(?:里|儿)?[了吗没]*(?:没有|没|吗)$/u, /^(?:现在)?到哪(?:里|儿)?了$/u, /^(?:好了|到了|完了|熟了|到时间了|时间到了|到点了)(?:没有?|吗|没)$/u, /^还没?(?:好|到|完|熟)?(?:吗|啊|呢)?$/u, /^(?:多久|几分钟)了?$/u] },
  pause: { far: [rx(`(?:暂停|停一下|停一会|pause|hold|先停|等一下).{0,5}${ZT}$`), rx(`^(?:先)?(?:把)?(?:那个|这个)?${ZT}(?:先)?(?:暂停|停一下|停一会|pause|hold).{0,3}$`), /^(?:pause|暂停).{0,3}(?:timer|计时).{0,2}$/u],
    here: [/^(?:先|你|帮我|给我|就|我|\s)*(?:暂停|停一[下会]|pause|hold|停一停|(?:稍|再|你)?等(?:我)?一?[下会等]|等等|停(?=先)|等一哈|莫走|别走|别动|打住|缓一缓|定住|卡住)(?:一?下|儿|哈|先|住|一会|一|\s|哈儿|它|pause)*$/u, /^是?停一?下(?:吧|啊|儿|先)?$/u] },
  restart: { far: [rx(`^(?:重新|重)(?:开始|来|启动)?${ZT}$`), rx(`^${ZT}(?:重新|重)(?:开始|来|计).{0,2}$`)], here: [/^(?:重新|从头|重头|从新)(?:再)?(?:开始|来|计时?|算|数|走)?(?:一?[遍次下])?$/u, /^重来(?:一?[遍次])?$/u] },
  resume: { far: [rx(`^(?:继续|恢复|接着)${ZT}$`), rx(`^${ZT}(?:继续|恢复|接着).{0,2}$`)], here: [/^(?:可以|我回来了|好了|接着|\s)*(?:继续|接着|恢复|resume|go on)(?:走|计|计时|数|吧|了|来)*$/iu, /^我回来了$/u, /^(?:开始|走)$/u] },
  stop: { far: [rx(`(?:关|停|取消|不要|不用|别|删|结束|cancel|stop|不需要|用不着|去掉|撤|算了|不想).{0,4}(?:计时器?|定时器?|倒计时|timers?|闹钟)(?:了|器|现在|掉|啦|\\s)*$`, 'iu'), rx(`(?:计时器?|定时器?|倒计时|timers?|tear|闹钟)(?:我|可以|就|也|给我|帮我|都|已经|\\s)*(?:关|停|取消|不要|不用|不需要|删|结束|cancel|stop|off|撤|算了|没用|别).{0,4}$`, 'iu')],
    here: [/^(?:算了|好了|行了|搞错了|我|你|那|就|都|可以|这个|那个|现在|啊|先|帮我|把它|给我|全部|全都|全|都|\s)*(?:停|停止|停下|停了|停掉|取消|关掉|关了?|关闭|不要|不用|不需要|用不着|算了|别|删掉|结束|cancel|never ?mind|stop|forget it|撤掉|不必|作罢|不弄|不搞)(?:它|这个|那个|了|吧|掉|定|计|数|记|弄|管|设|算了|麻烦|提醒|我|时|\s|现在|it|吵|响|啦)*$/iu, /^(?:行了|可以了|够了|搞定了?|熟了|已经好了)+$/u] },
};

// ---- the last change ----------------------------------------------------------------------
export const UNDO = /^(?:(?:no|wait|oops|sorry|please|just|actually) )*(?:undo|un-do|and do|on do|revert|take (?:that|it) back|(?:put|bring|get|give) (?:it|that|them|those|the [\w'-]+(?: timer)?|my timers?)(?: me)? back|change (?:it|that) back|go back to (?:how|what) it was|(?:put|leave) it (?:how|the way|as) it was)(?: (?:it|that|this|the last (?:one|thing|change|bit)|how it was|the way it was|to how it was|again|what (?:i|you) (?:just )?did))*$/;
export const ZH_UNDO = /^(?:把?它?|刚才的|还是|给我|帮我|\s)*(?:撤销|撤消|撤回|收回|复原|还原|恢复原样|恢复|undo|退回去?|[改变调放弄]回[去来]|回到刚才)(?:一?下|刚才的?|上一?步|它|那个|\s|操作|计时器?|原来的?样子?|吧|了)*$/iu;
const OTHER = /^(?:(?:no|nah|not|that|this|one|it|sorry|wait|i|mean|meant|said|wanted|was) )*(?:the )?other (?:one|timer)(?: (?:please|i meant|i mean|instead))*$/, ZH_OTHER = /^(?:不是|不对|错了|不|这个|那个|我|说的?|要|是|\s)*(?:另外?一?个|另一个|别的那个)(?:计时器?|才对|啦|\s)*$/u;
// after more time was added, this takes back that and leaves the timer
const OFF_AGAIN = /^(?:(?:no|nah|oh|actually|wait|sorry|oops)[, ]+)*(?:please )?take (?:it|that|them|those) off(?: again)?(?: please)?[.!]*$/;
// about a timer that was just set: it is to be left as it is
const LEAVE_NEW = /^(?:不是[^，,。]{0,8}(?:计时器?|計時器?|定时器?|定時器?)[，,。\s]*)?(?:别动[它他]|別動[它他]|不用管[它他]|别管[它他]|別管[它他])(?:了|啊)?[。.！!]*$/u;
const THIS = /^(?:not (?:that|this)(?: one)?|no|nah|wrong one|sorry|wait|oops|不是|不对|错了|不|哎|不是(?:这|那)个)$/u;

const PAUSE_AFTER_ALL = /\b(?:stop|cancel)\b[^,.]*[,.] ?(?:no,? wait|no|wait|actually|sorry|i mean)[,.]? (?:just )?pause(?: it| that| the timer)?(?=$|[,.])/;
/** Traditional characters that the rules above need and said.mjs does not turn into Simplified ones. */
const HAN = new Map([...'銷錯應該換對過減長時間總結醒響關閉謝煩飯燒雞餅湯調變縮暫繼續復恢刪別沒'].map((c, i) => [c, [...'销错应该换对过减长时间总结醒响关闭谢烦饭烧鸡饼汤调变缩暂继续复恢删别没'][i]]));
// "别停计时器" keeps it running
// ... and "我没有取消" says that it was not done, which is no order to do it
const ZH_KEEP = /(?:(?:别|不要|不用|不能|不准|不许|甭)[^，,。；;！!了]{0,6}?|(?:[没沒]有?|未)(?:要|想|叫你|让你)?(?:把[^，,。；;！!了]{0,8}?)?)(?:停|取消|关|删|清)/u;
// "别加五分钟", "不用重新计时", "我没说加五分钟": what is not to be done to a timer. "不要计时了" ends one, and is left as an order
const ZH_REFUSED = /^(?:(?:请|你)?(?:不要|别|不用|甭|不必)|(?:我)?(?:没|没有)(?:说|让你|叫你)(?:要)?)(?:再|给我|帮我|把它)?(?:(?:重新|继续|恢复)(?:开始)?(?:计时|定时|倒计时)|(?:(?:加|增加|多加|减|延长|缩短|改|调|换)[^，,。；;！!]{0,4}?)?[一二两三四五六七八九十\d半]+个?(?:分钟|小时|秒钟?)(?![^]*了[。！!]*$))/u;
// "汤不要再一刻钟了": no more of it, whatever is named first
const ZH_NO_MORE = /(?:不要|不用|别|甭|不必)再(?:给[^，,。]{0,6}?)?(?:加|多加|延长)?[\d一二两三四五六七八九十半]+个?(?:刻钟|分钟|小时|秒钟?)/u;
const refusedZh = (p) => { const s = [...p.trim()].map((c) => HAN.get(c) ?? c).join('').replace(/別/gu, '别').replace(/鐘/gu, '钟').replace(/說/gu, '说').replace(/讓/gu, '让').replace(/沒/gu, '没'); return ZH_REFUSED.test(s) || ZH_NO_MORE.test(s); };
// the same in English: "no need for five more minutes", "I don't want any more minutes"
const REFUSED = /^(?:(?:no|oh|um)[, ]+)?(?:(?:i|we) (?:do not|don't|dont) (?:need|want)|(?:there's )?no need (?:for|to add)|not|no more) (?:(?:a|an|any|the) )?(?:(?:[\w-]+ ){1,2})?(?:more )?(?:minutes?|hours?|seconds?)(?: more| longer)?(?: timer)?(?:[, ]+(?:now|thanks))?[.!]*$/i;
const UNWANTED = /^(?:(?:no|oh|um|actually)[, ]+)?(?:i|we) (?:do not|don't|dont|no longer) (?:need|want) (?:the|that|this|my|our) ((?:[\w'-]+ ){0,3}?)timer(?: (?:any ?more|now|thanks|after all))*[.!]*$/i;
// two orders about timers in one breath: one of them would be lost, so it goes on whole
const TWO_HERE = /\b(?:and|then|plus)\b[^.?!]*\b(?:(?:a|an|another|new) (?:[\w-]+ ){0,2}(?:timer|countdown|alarm)\b|another one\b)|\b(?:stop|cancel|clear|kill|delete|remove)\b.*\b(?:and|then)\b.*(?:\b(?:start|set|make)\b.*\b(?:timer|countdown|alarm|one|minutes?|seconds?|hours?)\b|\b(?:another|new) one\b)|(?:取消|停掉?|关掉|删掉?).*(?:重新计时|(?:再|另)(?:计时|定|设|开))/u;

// "set a timer for twenty minutes... no wait, ten": a new one with its length put right, never a change to one that runs
const A_NEW_ONE = /(?<!\b(?:stop|cancel|pause|delete|remove|to|on) )\b(?:a|an|another) (?:(?!(?:on|to|off|from|of|more) )[\w-]+ ){0,3}(?:timer|countdown)\b|^(?:timer|countdown) (?:for|of)\b|^(?:帮我|请)?(?:定|设置?|开)(?:一)?个[^，,。]{0,12}(?:计时|定时|倒计时|闹钟)/i;
const CHANGES_ONE = /\b(?:instead|again|over|make (?:it|that)|change|restart)\b|重新|改/i;
// said before the wish itself, taken off here for all the rules below
const OPENERS = /^(?:(?:ok|okay|um+|uh+|erm?|hey|please|now|right|can you|could you|would you|will you|let'?s)\b[,. ]*)+/i;
// "… for twenty minutes, no wait, ten": the last length counts, and the words before it are gone
const TAKEN_BACK = new RegExp(`\\b(${NUMBER})([ -](?:hours?|minutes?|mins?|seconds?|secs?))(?:\\.{3}|[,.…])? *(?:no,? wait|no|i mean|sorry|actually)[,.]? +(?:make (?:it|that) )?(${NUMBER})([ -](?:hours?|minutes?|mins?|seconds?|secs?))?(?: instead| please)?[.!]*$`, 'i');
// only where the name would otherwise be lost; the others are settled by the rules for lengths (times.mjs)
const NAMED_ONE = /\b(?:a|an|another) (?!timer\b|countdown\b)[\w'-]+ (?:timer|countdown)\b/i;
// “鸡蛋计时二十分钟，不对，十分钟”: the name stays, and the last length takes the first one's place
const ZH_LENGTH = '(?:[\\d一二两三四五六七八九十]{1,3}|半)个?(?:小时|钟头|分钟|秒钟?)';
const ZH_BACK = new RegExp(`^(.*?)(${ZH_LENGTH})(的?(?:计时器?|定时器?|倒计时|闹钟)?)[，,。 ]*(?:不对|不是|错了|改成|应该是|我是说|不)[，,。 ]*(${ZH_LENGTH})[。！!]*$`, 'u');
const SAID_BY_OTHERS = /^(?:(?:the|my|this) )?(?:recipe|packet|box|instructions|label|book|chef|teacher|doctor|video|he|she|they) (?:says?|said|tells? (?:me|us))\b/i;
const NEEDS_MORE = new RegExp(`^(?:the |my )?([\\w' -]{2,30}?) (?:needs|wants) (?:another )?(${NUMBER}) (?:more )?(minutes?|seconds?)(?: more| longer)?[.!]*$`, 'i');
// the first group: it began as a putting right ("no", "sorry") or was said twice
const WAIT = /^((?:(?:no|oh|sorry|actually|um+|uh+|er+m?)[,. ]+)+|(?=(?:wait|hang on|hold on)[,. ]+(?:wait|hang on|hold on)))?(?:(?:wait|hang on|hold on|hold up|(?:just )?(?:one|a) (?:sec|second|minute|moment|mo))(?: (?:a|one) (?:sec|second|minute|moment|mo|bit))?[,. ]*)+[.!…]*$/i;
const ZH_WAIT = /^((?:(?:不对|不|哎)[，, ]*)+)?(?:(?:等一?下|等等|等一会儿?)[，, ]*)+[。！…]*$/u;
// with nothing but reminders running, "timer for ten minutes" is a new one and never changes a reminder
const TIMER_FOR = /^(?:(?:ok|okay|hey|please|can you|now) )*(?:set |start |put on )?(?:a |the |another )?(?:timer|countdown) (?:for|of)\b/i;
// Said about something else, or by somebody else: nothing is started, changed or stopped for it
/** "set a timer, we have ten minutes": the order, the word "timer" and one length are an order, whatever stands beside them. */
function plainOrder(text) {
  if (/\b(?:don'?t|not|never|no need)\b|不|别/i.test(text)) return null;
  const en = /^(?:please )?(?:set|start|put)(?: on)?(?: me)? (?:a |the )?timer(?: on)?(?=[, ])(?!.*\b(?:and|then|for the|called)\b)/i.test(text) && [...text.matchAll(/\b(\d{1,3}|[a-z]+(?:-[a-z]+)?) (minute|hour|second)s?\b/gi)];
  const zh = /^(?:请|帮我)?给?([\u4e00-\u9fff]{0,4}?)定时([\d一二两三四五六七八九十]+)(分钟|小时|秒钟?)[。！!]*$/u.exec(text);
  let n = 0, unit = 0, label = '';
  if (en && en.length === 1) { n = /^\d+$/.test(en[0][1]) ? Number(en[0][1]) : number(en[0][1].toLowerCase()); unit = { minute: 60, hour: 3600, second: 1 }[en[0][2].toLowerCase()]; }
  else if (zh) { n = /^\d+$/.test(zh[2]) ? Number(zh[2]) : zhNumber(zh[2]); unit = zh[3] === '分钟' ? 60 : zh[3] === '小时' ? 3600 : 1; label = zh[1]; }
  if (!(n > 0 && n * unit <= 86400)) return null;
  const said = `${n} ${zh ? zh[3] : `${{ 60: 'minute', 3600: 'hour', 1: 'second' }[unit]}${n === 1 ? '' : 's'}`}`;
  return { sure: true, whole: true, tool: { kind: 'timer', do: 'start', seconds: n * unit, ...(label ? { label } : {}) }, reply: zh ? `${label}计时${said.replace(' ', '')}。` : `Timer: ${said}.` };
}

const NOT_AN_ORDER = [/^都不要了[。！!\s]*$/u, 
  /^(?:(?:please|oh|no),? )?(?:don't|do not|never|there's no need to|no need to) (?:set|start|put on|run)\b/i,
  /^(?:(?:he|she|they|tom|mum|mom|dad|my [\w-]+|the [\w-]+) (?:told|asked) me to|(?:i|he|she|they) (?:set|started) (?:a|the|my|his|her) (?:[\w-]+ )?(?:timer|alarm|countdown)\b|(?:read|tell) me the part\b|write\b|i (?:love|like|hate)\b|is it possible to\b)/i,
  /\bit(?:'s| has) been\b[^,]*(?:minutes?|hours?)|\bwe (?:only )?(?:have|'ve got) [\w-]+ (?:minutes?|hours?)\b|(?:minutes?|hours?) (?:is|are|would be) (?:too (?:long|short)|plenty)\b|\bis plenty[.!]*$|(?:minutes?|hours?) should do(?: it)?[.!]*$|\b(?:minutes?|hours?),? then add\b|^(?:stop|quit) (?!the\b|my\b)\w+ing\b.*\bfor (?:a|one) (?:minute|second)\b|^take (?:five|ten)[.!]*$/i,
  /^(?:请|你)?(?:不要|别|不用)(?:再)?(?:定|设|开)(?!掉)(?![^]*了[。！!]*$)/u,
  /^(?:他|她|他们|妈妈|爸爸|老板|老师|菜谱|书上|包装上|孩子)们?(?:说|让我|叫我)|我(?:刚才|刚刚|之前)(?:定|设|开)了/u,
  /(?:空调|电视|电脑|手机|风扇|洗衣机|热水器|音乐)(?:的)?(?:定时|计时|闹钟)|三分钟热度|分钟的(?:油钱|车费|话费|钱)|(?:会议|上课|比赛|节目)[^，,]{0,4}延长|分钟(?:解释|我就走|让我)/u,
];
// asks a person to wait: no timer is started for it
const JUST_WAITING = /^(?:(?:wait|hang on|hold on|oh)[,. ]+)?(?:(?:just |wait )?(?:a|one|two) (?:sec|second|moment|mo)s?|(?:just|wait) (?:a|one) minute|one minute|give me [\w-]+ (?:minutes?|seconds?|mins?|secs?))[.!…]*$/i;
// "in thirty five, no, make that forty minutes, the octopus needs feeding" is a new one: it changes nothing that runs
const NEW_AFTER_ALL = /^in [\w -]{1,30}?,? (?:no,? |sorry,? |or )?make (?:that|it) ([\w -]{1,20}?) (minutes?|hours?)[,.] *\S+/i;
// "stop all the timers, but not the soap": one is to stay, so nothing is stopped and it asks which
const ALL_BUT_ONE = /\b(?:stop|cancel|clear|kill|delete|end|turn off)\b[^.]*\b(?:all|every(?:thing| timer)?|them|timers)\b.*\b(?:but|except|not (?:the|my|that)|leave|keep|apart from|other than|besides)\b|(?:全部|所有|都)[^。]*(?:除了|别停|不要停|别删|别关|留着|留下)|除了[^。]*(?:都|全部)(?:停|取消|删|关)/i;
export const means = (heard, now) => noReminder(read(heard, now), heard, now);
function read(heard, now) {
  // the question on the glasses ("Delete the list?", "Bring it back?") is answered in words too
  if (now.about?.asking) {
    const said = heard.raw.trim().replace(/[.!。！]+$/u, '');
    const yes = /^(?:yes|yeah|yep|ok|okay)(?:[, ]+(?:please|do it))?$|^(?:好的?|是的?|确定)$/i.test(said);
    const back = /^(?:(?:no|oh|wait|actually)[, ]+)?(?:put (?:it|them) back|undo(?: (?:that|it))?|恢复|放回去|撤销|撤回)$/iu.test(said);
    const no = /^(?:no|nope|don'?t|cancel|never ?mind|(?:no[, ]+)?(?:keep (?:it|them)|leave (?:it|them)))$|^(?:不用?了?|不要|算了|取消)$/i.test(said);
    // "do not clear it, undo", 不清了，撤销: a no in full, and no order to undo what was done before the question
    const notThat = /^(?:(?:no|oh|wait|actually|sorry)[, ]+)*(?:do not|don'?t) (?:clear|empty|delete|wipe|remove) (?:it|that|them|(?:the|my) (?:[\w-]+ )?list)(?:[, ]+(?:please|undo(?: (?:that|it))?|keep (?:it|them)))*$|^(?:(?:算了|等等|不对|不對|哦不)[，,\s]*)*(?:不清空?了?|(?:别|別|不要)(?:清空?|[删刪]掉?|[删刪]除)了?|不[删刪]掉?了)(?:[，,\s]*(?:撤[销銷回]|恢[复復]|算了))*$/iu.test(said);
    if (yes || back || no || notThat) { const answer = yes || (back && now.about.asking === 'undo') ? 'yes' : 'no';
      return { sure: true, whole: true, tool: { kind: 'list', do: answer }, reply: heard.zh ? '好的。' : 'OK.' }; }
  }
  const told = heard.raw.trim(), stoppedNow = now.about?.last?.did === 'stop' || now.about?.last?.did === 'off';
  // one is ringing, or rang as holding to talk took it off the display
  if (now.about?.last?.kind === 'timer' && now.about.last.did === 'rang') {
    const snooze = told.match(/^(?:(?:ok|okay|please)[, ]+)?snooze(?: (?:(?:the|that) (?:timer|alarm|reminder)|it|that))?(?: (?:for )?(?:another )?(\d{1,2}|[a-z]+) (?:more )?minutes?)?(?: please)?[.!]*$/i);
    const n = !snooze ? 0 : !snooze[1] ? 5 : /^\d+$/.test(snooze[1]) ? Number(snooze[1]) : number(snooze[1].toLowerCase());
    if (n > 0) return { sure: true, whole: true, tool: { kind: 'timer', do: 'add', seconds: n * 60, it: true, snooze: true }, reply: `${n} ${n === 1 ? 'minute' : 'minutes'} more.` };
    if (/^(?:please )?(?:stop|turn off|silence) (?:the |that )?(?:beeping|beep|ringing|noise)(?: please)?[.!]*$/i.test(told)) return { sure: true, whole: true, tool: { kind: 'timer', do: 'stop' }, reply: '(Opens on the glasses.)' };
  }
  // "不用了，谢谢你" turns down an offer, not the timer that runs
  if (/^(?:(?:不用了|不要了)[，,\s]*(?:谢谢|謝謝|多谢|多謝)(?:你|您)?(?:啦|啊|了|哈)?|(?:谢谢|謝謝|多谢|多謝)(?:你|您)?(?:啊)?[，,\s]*(?:不用了|不要了))[。！!.\s]*$/u.test(told) && now.about?.last?.did !== 'rang' && (!now.about?.kind || now.about.kind === 'timer') && (now.about?.timers ?? now.timers ?? []).length) return { sure: true, leave: true, reply: '好的。' };
  // "no, keep them" right after a cancel is that cancel taken back
  if (stoppedNow && !now.last?.answered && /^(?:(?:no|oh|wait|actually)[, ]+)*(?:keep (?:it|them|that)|don'?t cancel(?: (?:it|them|that))?)[.!]*$/i.test(told)) return { sure: true, say: 'undo' };
  // "make that two instead" may mean the second one: a bare number that would cut a timer to under a third is not done
  const bare = /^(?:(?:no|oh|actually)[, ]+)?make (?:it|that) (\d{1,3}|[a-z]+)(?: instead)?[.!]*$/i.exec(told);
  const less = bare ? (/^\d+$/.test(bare[1]) ? Number(bare[1]) : number(bare[1].toLowerCase())) : 0;
  // after "add five minutes", "make that two" or "actually two" may mean the five: nothing is changed
  const amended = /^(?:(?:no|oh|actually|sorry)[, ]+)?(?:make that|actually) ([a-z]+|\d{1,3})(?: instead)?[.!]*$/i.exec(told)?.[1];
  const meantN = amended ? (/^\d+$/.test(amended) ? Number(amended) : number(amended.toLowerCase())) : 0;
  if (meantN > 0 && now.about?.last?.kind === 'timer' && now.about.last.did === 'add' && (now.about?.timers ?? now.timers ?? []).length) return { sure: true, whole: true, reply: `Nothing was changed. For ${meantN} ${meantN === 1 ? 'minute' : 'minutes'} in all, say: make it ${meantN} ${meantN === 1 ? 'minute' : 'minutes'}.` };
  // "set a fish timer for eight": eight minutes, and it keeps its name
  const named8 = /^(?:set|start|put on) (?:a|an) ([a-z]+) timer for (\d{1,3}|[a-z]+)[.!]*$/i.exec(told);
  if (named8 && !/^(?:new|second|another|little|quick|short|long)$/i.test(named8[1]) && (/^\d+$/.test(named8[2]) || number(named8[2].toLowerCase()) > 0)) return { sure: true, say: `set a ${named8[1]} timer for ${named8[2]} minutes` };
  // only after a sentence that was about a timer: "no, make it two" after a list or an answer is about that
  if (less > 0 && now.last?.timers?.length && (now.about?.timers ?? now.timers ?? []).some((t) => !t.at && t.left > 0 && less * 60 < t.seconds / 3)) return { sure: true, whole: true, reply: `Nothing was changed. For ${less} ${less === 1 ? 'minute' : 'minutes'}, say: make it ${less} ${less === 1 ? 'minute' : 'minutes'}.` };
  // "Fish is up, kill the fish timer": the news before the order is not part of it
  const news = /^[^,.!?]{1,30}(?:\b(?:is|are)|'s|'re) (?:up|done|ready|out|cooked)(?:[,.!]+ +(?:(?:so|and|then)[, ]+)?| +(?:so|and|then) +)((?:please )?(?:kill|stop|cancel|clear|delete|remove|end|turn off)\b.+\btimer\b.*)$/i.exec(heard.raw.trim());
  if (news) return { sure: true, say: news[1] };
  const afresh = !heard.zh && heard.raw.trim().match(NEW_AFTER_ALL);
  if (afresh) return { sure: true, reply: `Nothing was changed. Say it in one go, for example: remind me in ${afresh[1]} ${afresh[2]} to feed the cat.` };
  if (ALL_BUT_ONE.test(heard.raw) && (now.has.includes('timer') || now.about?.kind === 'timer')) return { sure: true, reply: heard.zh ? '什么都没有改。要停哪一个？例如：停止煮面的计时器。' : 'Nothing was changed. Say which one to stop, for example: stop the pasta timer.' };
  // said twice in a row, "undo" puts it forward again; after anything else in between, nothing comes back by it
  if (/,\s*(?:(?:no|sorry|wait|actually|or rather|i mean|change (?:that|it) to|make (?:it|that))[, ]+)+(?:a )?(?:quarter|half|five|ten|twenty|twenty[- ]five) (?:past|to)[.!]*$/i.test(heard.raw)) return { sure: true, reply: 'Nothing was set. Say it all again with the new time.' };
  // the sentence the app tells people to say, before "和" makes two orders of it
  if (heard.zh && /^(?:请|請|帮我|幫我)?(?:取消|停止|删除|刪除|删掉|关掉)(?:所有|全部)的?(?:计时器?和提醒|計時器?和提醒|提醒和计时器?)(?:吧)?[。！!]*$/u.test(heard.raw.trim())) return { sure: true, whole: true, tool: { kind: 'timer', do: 'stop', all: true, both: true }, reply: '（在眼镜上打开）' };
  // "cancel all the timers, no wait, just the bath one": which one is meant is asked, never all of them
  if (/\b(?:stop|cancel|clear|delete|remove|kill)\b[^.]*\b(?:all|every)\b[^.]*\btimers?\b.*(?:,|\.\.\.|…)\s*(?:(?:no|wait|sorry|actually|i mean)[, ]+)*(?:just|only|not) /i.test(heard.raw) || /(?:停|取消|删|关)[^。]*(?:所有|全部)[^。]*(?:计时|定时)[^。]*(?:不对|不是|等等|算了)[^。]*只/u.test(heard.raw)) return { sure: true, whole: true, reply: heard.zh ? '什么都没有改。要停哪一个？例如：停止煮面的计时器。' : 'Nothing was changed. Say which one to stop, for example: stop the pasta timer.' };
  // "start another one, five minutes, for tea" is a new timer, never more time on the old one
  const more = /^(?:(?:and|then|please|ok(?:ay)?)[, ]+)*(?:start|set|put on) another(?: one| timer)?(?:[, ]+for)?[, ]+(\d{1,3}|[a-z]+(?:-[a-z]+)?)[ -](minutes?|hours?|seconds?)(?:[, ]+for (?:the )?([\w' ]{2,20}?))?[.!]*$/i.exec(heard.raw.trim());
  if (more) {
    const n = /^\d+$/.test(more[1]) ? Number(more[1]) : number(more[1].toLowerCase()), seconds = n * (/^h/i.test(more[2]) ? 3600 : /^s/i.test(more[2]) ? 1 : 60);
    if (seconds > 0 && seconds <= 86400) return { sure: true, whole: true, tool: { kind: 'timer', do: 'start', seconds, ...(more[3] ? { label: more[3] } : {}) }, reply: `Timer: ${n} ${more[2].toLowerCase().replace(/s?$/, n === 1 ? '' : 's')}${more[3] ? ` for ${more[3]}` : ''}.` };
  }
  // half said: nothing is picked for the rest of it
  if (now.has.includes('timer') && /^(?:please )?(?:stop|delete|cancel|remove|clear|pause) the(?:[ ,]+(?:um+|uh+|er+))?[\s.…,-]*$/i.test(heard.raw.trim())) return { sure: true, whole: true, reply: 'Nothing was changed. Say the whole sentence, for example: stop the pasta timer.' };
  // "forget it" after half a reminder is about that reminder, not the timer that runs
  if (now.last?.text && !now.last.ordered && /^remind me(?: to| about)?\b(?!.*\b(?:at|in) )/i.test(now.last.text) && /^(?:(?:oh|no|actually)[, ]+)?(?:forget (?:it|that|about it)|never ?mind|leave it|don'?t bother)[.!]*$/i.test(heard.raw.trim())) return { sure: true, whole: true, reply: 'OK.' };
  if (/(?:停|取消|删|关)/u.test(heard.raw) && /(?:所有|全部|都)/u.test(heard.raw) && /计时|定时/u.test(heard.raw) && /[，,].{0,8}只/u.test(heard.raw)) return { sure: true, whole: true, reply: '什么都没有改。要停哪一个？例如：停止煮面的计时器。' };
  // "forget it" alone never stops a timer that runs: only one that rings
  if (now.about?.kind === 'timer' && now.about.last?.did !== 'rang' && (now.about.timers ?? now.timers ?? []).some((t) => t.left > 0) && /^(?:(?:oh|no|actually)[, ]+)?forget (?:it|about it)[.!]*$/i.test(heard.raw.trim())) return { sure: true, whole: true, reply: 'Nothing was changed. To stop the timer, say: stop the timer.' };
  // "add five minutes to the 40 minute timer", "make the 40 minute timer thirty minutes": the length beside "timer" only names it
  const its = !heard.zh && /^(?:(?:please|can you|could you|ok(?:ay)?)[, ]+)*(add|put|give|take|make|change)\b.*?\bthe ((?:\d{1,3}|[a-z]+(?:[- ][a-z]+)?)[- ](?:minute|min|hour|second))[- ](?:timer|one)\b/i.exec(told), which = its && lengthOfTime(its[2])?.seconds;
  const by = which && (now.about?.timers ?? now.timers ?? []).some((t) => t.seconds === which) ? lengthOfTime(told.replace(its[2], ''))?.seconds : 0;
  if (by > 0 && by <= LONGEST) {
    const less = /^take$/i.test(its[1]) || /\b(?:shorter|less)\b/i.test(told), set = !less && /^(?:make|change)$/i.test(its[1]) && !/\b(?:longer|more)\b/i.test(told);
    return { sure: true, whole: true, tool: { kind: 'timer', do: set ? 'set' : 'add', seconds: less ? -by : by, length: which }, reply: set ? `Changed to ${inWords(by)}.` : `${by === 60 ? '1 minute' : inWords(by)} ${less ? 'less' : 'more'}.` };
  }
  // the answer to "How long?": a bare number is minutes, and the answer says so
  const order = !heard.zh && now.last?.text && !now.last.ordered ? now.last.text.trim().replace(OPENERS, '') : '';
  const short = order && (/^(?:(?:set|start|put on) )?(?:a |the )?(?:([a-z]+) )?timer(?: please)?[.!?]*$/i.exec(order) ?? (now.last.timers?.length ? null : /^(?:set|start|run)(?: me)? (?:a|another) (?:new )?timer (?:for|on) (?:the |my )?(?!(?:noon|midnight|today|tonight|tomorrow)\b)([a-z][a-z ]{0,28}?)(?: please)?[.!?]*$/i.exec(order)));
  const many = short && /^(?:make it |for )?(\d{1,3}|[a-z]+(?:[- ][a-z]+)?)(?: (?:minutes?|mins?))?[.!]*$/i.exec(heard.raw.trim());
  // "half an hour", "an hour and ten minutes": a whole length and nothing else
  const alone = short && heard.raw.trim().replace(/^(?:make it|for) /i, '').replace(/[.!]+$/, ''), long = alone && lengthOfTime(alone), full = Boolean(long) && !long.from && long.to === alone.length;
  if (many || full) {
    const seconds = full ? long.seconds : 60 * (/^\d+$/.test(many[1]) ? Number(many[1]) : number(many[1].toLowerCase())), n = seconds / 60, name = /^(?:new|another|my)$/i.test(short[1] ?? '') ? '' : short[1] ?? '';
    if (seconds > 0 && seconds <= LONGEST) return { sure: true, whole: true, tool: { kind: 'timer', do: 'start', seconds, ...(name ? { label: name } : {}) }, reply: `${n === 1 ? '1 minute' : inWords(seconds)}${name ? ` for ${name}` : ''}.` };
  }
  // the answer to "When?": said with the reminder that was asked about
  const waits = now.last?.text && !now.last.ordered ? now.last.text.replace(/[.!?。！？\s]+$/u, '') : '', whole = whenSaid(heard, now);
  if (whole) return { sure: true, whole: true, ...whole };
  // a Chinese time said to an English "When?"
  const zhWhen = heard.zh && /^remind me (?:to |about |the )/i.test(waits) && /^(明天)?(早上|上午|下午|晚上)?([\d一二两三四五六七八九十]{1,3})点(半)?[。！!]*$/u.exec(heard.raw.trim());
  if (zhWhen) {
    const h = /^\d+$/.test(zhWhen[3]) ? Number(zhWhen[3]) : zhNumber(zhWhen[3]);
    if (h >= 1 && h <= 23) return { sure: true, whole: true, say: `${waits}${zhWhen[1] ? ' tomorrow' : ''} at ${h > 12 ? h - 12 : h}${zhWhen[4] ? ':30' : ''}${zhWhen[2] ? (/下午|晚上/u.test(zhWhen[2]) || h > 12 ? 'pm' : 'am') : ''}` };
  }
  const undoes = (t) => (heard.zh ? ZH_UNDO : UNDO).test(String(t ?? '').toLowerCase().replace(/[.!?。！？\s]+$/u, ''));
  if (now.about?.last?.kind === 'timer' && now.about.last.did === 'undo' && now.last?.text && !undoes(now.last.text) && undoes(heard.s)) return { reply: heard.zh ? '什么都没有改。' : 'Nothing was changed.' };
  // a name after "not", "keep", "before" or "except" is never the one to stop: which one is asked
  const named = (now.about?.timers ?? now.timers ?? []).map((t) => t.label?.toLowerCase()).filter(Boolean), low = heard.raw.toLowerCase();
  if (/\b(?:stop|cancel|clear|delete|remove|kill|end|turn off)\b|停|取消|删|关/.test(low) && named.some((l) => { const at = low.indexOf(l); return at > 0 && /(?:\bnot|\bkeep|\bbefore|\bexcept|\bbut|\bleave|\bbesides|不是|别停|留着|保留|除了)(?: (?:the|my))?\s*$/.test(low.slice(0, at)); })) return { sure: true, whole: true, reply: heard.zh ? '什么都没有改。要停哪一个？例如：停止煮面的计时器。' : 'Nothing was changed. Which one? Say, for example: stop the pasta timer.' };
  if (namesClock(heard.s)) return null;               // "half past seven" is when, not how long: the timers' own, or the model's
  if (NOT_AN_ORDER.some((r) => r.test(heard.raw.trim()))) return plainOrder(heard.raw.trim());
  const zhBack = heard.zh ? heard.raw.trim().match(ZH_BACK) : null;
  if (zhBack && /计时|定时|倒计时/u.test(zhBack[1] + zhBack[3]) && !CHANGES_ONE.test(zhBack[1]) && !/提醒/u.test(zhBack[1])) return { sure: true, say: (zhBack[1] + zhBack[4] + zhBack[3]).replace(/^给(.{1,6}?)(?:定|设|开)(?:一)?个(.+?)的(计时器?|定时器?|倒计时|闹钟)$/u, '定个$2的$1$3') };
  if (!heard.zh) {
    const wish = heard.raw.trim().replace(OPENERS, ''), back = wish.match(TAKEN_BACK);
    if (SAID_BY_OTHERS.test(wish) && !/\b(?:timer|remind|set|start)\b/i.test(wish)) return null;
    if (back && NAMED_ONE.test(wish) && A_NEW_ONE.test(wish) && !CHANGES_ONE.test(wish.slice(0, back.index))) return { sure: true, say: wish.slice(0, back.index) + back[3] + (back[4] ?? back[2]).replace(/^-/, ' ') };
    const more = wish.match(NEEDS_MORE), one = more && (now.about?.timers ?? now.timers ?? []).find((t) => t.label && t.label.toLowerCase() === more[1].toLowerCase());
    if (one) { const n = /^\d+$/.test(more[2]) ? Number(more[2]) : number(more[2].toLowerCase()), seconds = n * (/^s/i.test(more[3]) ? 1 : 60); if (n > 0) return { tool: { kind: 'timer', do: 'add', seconds, name: one.label }, reply: `${n} more ${more[3].toLowerCase()} for ${one.label}.` }; }
  }
  // "给我一分钟" asks a person to wait, and "得一分还是两分" asks about points: neither starts a timer
  if (/^给我一分钟[。.！!]*$|[得给扣][一二两三四五六七八九十\d]+分还是/u.test(heard.raw.trim())) return null;
  // "give me a minute (to think)" asks a person to wait as well
  if (/^(?:(?:just|please|hang on|wait)[, ]+)*(?:give|gimme)(?: me| us)? (?:just )?(?:a|one) (?:minute|moment|second|sec)\b(?!,? (?:for|on)\b)/i.test(heard.raw.trim())) return null;
  // what is to be kept running is left out; "不要停，加五分钟" still adds
  let all = heard;
  // "I don't need the tea timer" is "stop the tea timer": it takes back no start and starts none
  const unwanted = !heard.zh && UNWANTED.exec(heard.raw.trim()), running_ = (now.about?.timers ?? now.timers ?? []).length;
  if (unwanted) {
    if (!running_) return { sure: true, whole: true, reply: 'Nothing was changed.' };
    if (unwanted[1]) return { sure: true, say: `stop the ${unwanted[1].trim()} timer` };
    return { sure: true, whole: true, tool: { kind: 'timer', do: 'stop' }, reply: running_ > 1 ? 'Which one should stop?' : '(Opens on the glasses.)' };
  }
  if (!heard.zh && running_ > 1 && /^(?:(?:no|oh|um)[, ]+)?no more timers?(?: (?:now|thanks))?[.!]*$/i.test(heard.raw.trim())) return { sure: true, whole: true, reply: 'Nothing was changed. Say which one to stop, for example: stop the pasta timer.' };
  if (!heard.zh && REFUSED.test(heard.raw.trim())) return { sure: true, whole: true, reply: 'Nothing was changed.' };
  const clauses = heard.s.split(/[，,。；;！!]+/u).filter((p) => p.trim()), refused = heard.zh && clauses.some(refusedZh);
  const keeps = (p) => ZH_KEEP.test([...p].map((c) => HAN.get(c) ?? c).join(''));      // 別刪計時器 too
  if (refused || keeps(heard.s)) {
    const rest = clauses.filter((p) => !keeps(p) && !(heard.zh && refusedZh(p))).join('，');
    if (!rest) return refused && now.has.includes('timer') ? { sure: true, whole: true, reply: '什么都没有改。' } : null;
    all = { ...heard, s: rest, text: rest, raw: rest };
  }
  const said = all.zh ? { ...all, s: [...all.s].map((c) => HAN.get(c) ?? c).join('') } : all;
  // "give me a minute" asks somebody to wait, and "one point or two" is a question: neither wants a timer
  if (/^\s*(?:(?:hey|oh|um|and|ok(?:ay)?|wait|can you|could you|please|just)[ ,]+)*(?:give|gimme)(?: me| us)? (?:just )?(?:a|one) (?:minute|min|mo|sec(?:ond)?|moment)(?:[ ,]+please)?[\s.?!]*$|^\s*(?:请|請)?[给給]我一(?:分[钟鐘]|秒[钟鐘]?)(?:吧|好[吗嗎]|行[吗嗎])?[\s.。!！?？]*$/iu.test(said.raw ?? said.s) || /[一二两兩三四五六七八九十\d]分[还還]是/u.test(said.s)) return null;
  const last = now.about?.last?.kind === 'timer' ? now.about.last : null, kind = now.about?.kind;
  const here = kind === 'timer' || (last && !kind && (last.did === 'rang' || now.has.includes('timer'))), runs = here || now.has.includes('timer');
  // only minutes just put on the timer that is meant: with the list or the stopwatch in view, "it" is something of theirs
  if (here && last?.did === 'add' && OFF_AGAIN.test(said.s.trim())) {
    // after time was taken off there is nothing to take off again, and the words must not reach the rules that stop a timer
    return last.how > 0 ? { sure: true, whole: true, tool: { kind: 'timer', do: 'undo' }, reply: 'Back as it was.' } : { sure: true, whole: true, reply: 'Nothing was changed. To stop the timer, say: stop the timer.' };
  }
  if (last?.did === 'start' && LEAVE_NEW.test(heard.raw.trim())) return { sure: true, whole: true, reply: '什么都没有改。' };
  if (/^(?:打开|启动|开启|open|launch)/i.test(said.s) && !rx(`${TIMER}|${ZH_TIMER}`, 'iu').test(said.s)) return null;      // 打开两小时计划 is an app
  if (FOCUS.test(said.s) && !rx(`${TIMER}|${ZH_TIMER}`, 'iu').test(said.s)) return null;
  if (TWO_HERE.test(said.s)) return null;
  // "another one, eggs, six minutes" may be a new timer or more time: the model's form reads it, nothing is guessed
  if (/^(?:and |plus )?another one\b(?!,? (?:more )?(?:minutes?|hours?|seconds?|min|sec)\b)/i.test(said.s)) return null;
  // after an answer, "undo" does not take a timer away that was only just started
  const each = parts(said.s), only = each.filter((c) => !THIS.test(c));
  const asksBack = [said.s, ...(only.length === 1 ? only : [])].some((c) => (said.zh ? ZH_UNDO : UNDO).test(c));       // "no, put it back" too
  if (last?.did === 'start' && now.last?.answered && !now.last.ordered && asksBack) return null;
  // "no wait", "sorry, wait wait" are somebody about to put something right; with a reminder there, no word of waiting pauses anything, so that it still rings
  const waiting = runs && (said.zh ? ZH_WAIT : WAIT).exec(said.raw.trim());
  if (waiting && (waiting[1] || (now.about?.timers ?? now.timers ?? []).some((t) => t.at))) return { reply: said.zh ? '什么都没有改。' : 'Nothing was changed.' };
  // undo belongs to the last sentence: if that one did nothing, nothing older is touched
  // the same after a sentence about a list: "put it back" is not for the timer behind it
  if (now.last?.text && asksBack && now.about?.last?.kind === 'timer' && ((now.last.answered && !now.last.ordered) || (now.about.last.did === 'start' && /\blist\b|清单/i.test(now.last.text)))) return { reply: said.zh ? '刚才什么都没有改。' : 'Nothing was changed just now.' };
  if (only.length === 1 && last?.did === 'rang' && (said.zh ? ZH_UNDO : UNDO).test(only[0])) return { reply: said.zh ? '什么都没有改。' : 'Nothing was changed.' };
  if (only.length === 1) {
    const [c] = only, tool = (what, reply) => ({ tool: { kind: 'timer', do: what }, reply });
    if ((last || here) && (said.zh ? ZH_UNDO : UNDO).test(c)) return tool('undo', !said.zh ? 'Back as it was.' : last?.did === 'start' ? '已撤回。' : '已恢复。');
    if ((last && !['start', 'rang'].includes(last.did)) || (kind === 'timer' && now.about.timers?.length > 1)) if ((said.zh ? ZH_OTHER : OTHER).test(c)) return tool('other', said.zh ? '换成另一个。' : 'The other one.');
  }
  if (/\b(?:stop|cancel|clear|kill|delete|remove|end)\b[^.]*\b(?:all|every)\b[^.]*\btimers?\b|(?:停|取消|删|关)[^。]*(?:所有|全部)[^。]*(?:计时|定时)|(?:所有|全部)[^。]*(?:计时|定时)[^。]*(?:停|取消|删|关)/i.test(said.s) && !/remind|提醒/i.test(said.s) && !ALL_TIMERS.test(said.raw.trim()) && (now.about?.timers ?? now.timers ?? []).some((t) => t.at)) return { sure: true, reply: said.zh ? '什么都没有改：这样会把提醒也删掉。要全删，请说“取消所有计时器和提醒”。' : 'Nothing was changed: that would remove your reminders too. To remove everything, say: stop all timers and reminders.' };
  // "stop the timer, no wait, pause it": the last word holds, and nothing is ended
  if (runs && PAUSE_AFTER_ALL.test(said.s)) return { sure: true, say: 'Pause the timer' };
  if (runs && /^(?:stop|cancel|clear) everything,? (?:all )?(?:the|my) timers(?:,? i mean)?$/.test(said.s)) return { say: 'Stop all timers' };
  if (said.zh && ZH_WHICH.test(said.s.trim())) return { sure: true, tool: { kind: 'timer', do: 'show' }, reply: '（在眼镜上打开）' };
  const those = now.about?.timers ?? now.timers ?? [], off = !said.zh && now.about?.last?.did !== 'rang' && said.s.match(TURN_OFF);
  if (off && (those.length > 1 || (those.length && measured(said).times.length))) return { sure: true, say: `Stop the ${off[1]}timer` };
  // "stop the first reminder": counted among the reminders, as "the first timer" is among the timers (glasses/timer.js)
  const nth = /\b(?:first|second|third|fourth) reminder\b/.test(said.s) && those.length ? timerRequest(said.raw) : null;
  if (nth?.order) return { sure: true, tool: { kind: 'timer', ...nth, reminder: true }, reply: '(Opens on the glasses.)' };
  // "remove pasta" with the list on the display and pasta on it is about the list, also while a pasta timer runs
  const taken = now.about?.kind === 'list' && !TIMER_WORD.test(said.s) && said.s.match(/^(?:(?:remove|delete) (?:the |my )?|删掉|删除|去掉)(.+?)[.。!！]*$/u), line = taken && now.about.items?.some((it) => loosen(it.text).s === taken[1]);
  return (line ? null : ofTheList(said, now) ?? byItsName(said, now) ?? calledOff(said, those, now.about?.last)) ?? byName(said, those) ?? otherLength(said, those, Boolean(here), now.about?.last?.did === 'rang') ?? (runs ? still(said, those.length) : null) ?? (runs && !(A_NEW_ONE.test(said.s.replace(OPENERS, '')) && !CHANGES_ONE.test(said.s)) && !(TIMER_FOR.test(said.s) && those.every((t) => t.at)) ? running(said, now, Boolean(here)) : null) ?? (now.about?.kind === 'app' && !TIMER_WORD.test(said.s) ? (now.about.id === 'home-by' ? heldForIt(said) : null) : JUST_WAITING.test(said.raw.trim()) ? null : several(said) ?? starts(said, now));
}
