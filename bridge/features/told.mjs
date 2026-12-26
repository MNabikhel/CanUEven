// What is told and not ordered, in English and Chinese: what was done earlier, what somebody does as a habit,
// what somebody else or a packet says, and "no need to ...". Nothing is made, changed, opened or removed by it
// (features/index.mjs): the sentence goes to the model. An order in the same breath keeps it an order:
// "my mum says we are out of milk, add it", "I just put the eggs on, timer for 6 minutes". It is judged clause by
// clause: a later clause that opens with a verb, or that a feature takes as an order by itself (takes).
import { simplifier } from './chinese.mjs';
import { lengthOfTime } from './said.mjs';

const HAN = /[\u3400-\u9fff]/u;

// ---- English --------------------------------------------------------------------------
const BEFORE = /^(?:(?:oh|so|well|and|but|um+|uh+|actually|honestly|yeah|you know|no(?: thanks| thank you)?(?! (?:need|point|reason)\b)|nah|ok(?:ay)?|please)(?![\w'])[,.!\s]*)+/i;
const WHEN = '(?:(?:yesterday|last (?:night|week|month|year|time|\\w+day)|the other (?:day|night|week)|this (?:morning|afternoon)|earlier(?: today| on)?|once|back then|when i was [^,]{1,30}?|(?:an? (?:week|month|year)|\\w+ (?:days|weeks|years)) ago),? )';
// a person, or a thing that says something: never "I" where somebody else's words are meant
const OTHERS = "(?:he|she|they|someone|somebody|everyone|mum|mom|dad|grandma|grandpa|(?:my|the|this|his|her|our|their|a|an) [\\w'-]+(?: (?!(?:says?|said|told|tells|asked|asks|wants?|wanted)\\b)[\\w'-]+)?)";
const ANYBODY = `(?:i|we|you|${OTHERS})`;
const SO = "(?:(?:already|just|also|then|once|even|actually) )*";
const OFTEN = '(?:always|usually|normally|sometimes|often|never|generally|typically|only ever)';
const HABIT = new RegExp(`^${WHEN}?(?:(?:sometimes|usually|normally|often|generally|typically) ${ANYBODY}\\b|${ANYBODY} ${SO}(?:${OFTEN}|used to|tend(?:s|ed)? to|keep(?:s)? (?=\\w+ing\\b)|kept (?=\\w+ing\\b)|would always)(?![\\w']))`, 'i');
const DID = new RegExp(`^${WHEN}?${ANYBODY}(?:'ve| have| has| had)? ${SO}(?:set|added|put|started|cancell?ed|deleted|removed|stopped|opened|cleared)\\b(?! (?:to|up|off) )`, 'i');
const ABOUT_HERE = /\b(?:timers?|alarms?|countdowns?|reminders?|lists?|apps?|undo)\b/i;       // a habit or a deed counts only when it names one of these
const SAYS = new RegExp(`^${WHEN}?(?:according to [^,:]{1,40}[,:] )?(?:it|${OTHERS}) (?:also )?(?:says?|said|reads|tells? (?:me|us|you)|told (?:me|us|you)|asks? (?:me|us)|asked (?:me|us)|wants? (?:me|us) to|wanted (?:me|us) to|suggest(?:s|ed)|recommend(?:s|ed)|reckons?)(?![\\w'])`, 'i');
const NAMED_SAYS = /^[A-Z][a-z]+ (?:says|said|told (?:me|us)|asked (?:me|us)|wants (?:me|us) to)\b/;
// "no need to open it", "you don't have to remind me": turned down. "No need for milk" is about the milk: a list's own words
const DOING = '(?:set|start|put (?:on|up)|add|remind|open|launch|bring|show|stop|cancel|delete|remove|clear|undo|pause|resume|tick|run|time|make|create|write|wake|turn)';
const DECLINED = new RegExp(`^(?:(?:there(?:'s| is)|it(?:'s| is)|that(?:'s| is)) )?(?:(?:really|actually) )?(?:(?:no need(?: for you)?|not necessary|not needed|no point|no reason) (?:to (?:\\w+ly )?${DOING}(?![\\w'])|(?:in )?\\w+ing\\b|for (?:a |an )?(?:timer|alarm|reminder|countdown)\\b)|(?:you (?:(?:do not|don't) (?:need|have) to|needn't)|i (?:do not|don't) (?:need|want) you to|i(?:'d| would) rather (?:you (?:did not|didn't)|you not|we didn't)) (?:(?:\\w+ly) )?${DOING}(?![\\w'])|don't (?:bother|worry about) (?:setting|starting|adding|opening|stopping|cancell?ing|deleting|removing|clearing|reminding|(?:with )?(?:a |the )?(?:timer|alarm|reminder|countdown)))`, 'i');
const ORDER = /^(?:(?:so|and|then|but|also|now|please|just|oh|ok(?:ay)?|can you|could you|will you|would you)[, ]+)*(?:set|start|add|put|stop|cancel|delete|remove|clear|remind|give|make|open|tick|cross|mark|take|write|jot|wake|buzz|ping|show|pause|resume|undo|restart|time|tell me|let me know)\b/i;

// "can I cancel the tea timer?" asks whether one can; "can I get a timer" and "can you cancel it" ask for it
const MAY_I = /^(?:can|could|may|might) (?:i|we) (?!(?:(?:please|just) )?(?:have|get|see|hear|check)(?![\w']))|^(?:am i able to|is it (?:possible|ok|okay|all right) (?:for me )?to|would i be able to|how do i|do i need to)(?![\w'])/i;
const ZH_MAY_I = /^(?:请问)?我(?:们)?(?:现在)?(?:可以|能|能不能|可不可以|能否|是否可以)(?!看|听|要|有)[^，,。]*(?:[吗么]|不)[?？]*$|^(?:请问)?(?:我)?(?:可不可以|能不能)(?:取消|删|停|关|清)[^，,。]*[?？]+$/u;

// "can we start a timer for ten minutes" asks for that timer. Without a length, or with more that is asked about, it is a question
const TIMER_WISH = /^(?:can|could|may) (?:i|we) (?:(?:please|just|also|quickly|quick|real quick) )*(?:ask you to (?:(?:please|just|quickly) )*)?(?:(?:set(?: up)?|start|have|get|put) (?:(?:a|an|another|the|my|our|one|two|three)\b[^,.;?!]*?\btimers?\b|(?:a )?countdown\b)|add (?:a|an|another) (?:(?!(?:to|more)\b)[\w-]+ ){0,3}(?:timer|countdown)\b)/i;
const MORE_ASKED = /\b(?:or|without|while|if|when|whether|how|still|at the same time|more than|longer than)\b/i;
const ZH_TIMER_WISH = /^(?:请问)?我(?:们)?(?:现在)?(?:可以|能|能不能|可不可以)(?![^，,。]*(?:同时|还是|或者|超过))(?:请你?|帮我)?(?:(?:设|定|开)(?:置)?(?:一)?个?(?=[^，,。？?]*(?:计时|定时|倒计时))|(?=[0-9零一二两三四五六七八九十百半]+个?半?(?:秒钟?|分钟|小时|钟头)的?(?:计时|定时|倒计时)))/u;
const lengthy = (s) => Boolean(lengthOfTime(s)) && !ELSEWHERE.test(s);
// "can I add a timer to my slides?", "a shopping list in Excel": how something is done in another program or on another thing. Such a question is answered
const ELSEWHERE = /\b(?:in|on|to|into|onto|with|using) (?:(?:my|our|a|an|the|this) (?:[\w'-]+ ){0,2}?)?(?:slides?|slideshow|presentation|power ?point|deck|keynote|excel|word|outlook|teams|onenote|spreadsheets?|google|notion|spotify|youtube|netflix|siri|alexa|i?phone|i?pad|tablet|laptop|computer|mac|pc|watch|tv|oven|microwave|cooker|home ?screen|website|web ?page|video|workout|document|calendar)\b(?! (?:timer|countdown|alarm|reminder|list)\b)/i;

// ---- a later clause, as an order by itself ----------------------------------------------
const FILLER = /^(?:(?:and|so|but|just|about|around|maybe|like|for|大概|大约|差不多|就|也)\s*)+/iu;
const CARRIES_ON = /^(?:(?:not|or|nor)\b|不是|或者|还是)/iu;                  // "not the milk": it goes on with what was told
const THEN = /^(?:(?:and )?then\b|然后)/iu;                                     // and after a habit, "then ..." is the rest of the habit
const bareLength = (c) => { const rest = c.replace(FILLER, ''), got = lengthOfTime(rest); return got !== null && got.from === 0 && got.to === rest.length; };
// "ten minutes is nothing", 十分钟很快: it says something about it, and orders nothing
const STATES = /\b(?:is|are|was|were|isn't|aren't|wasn't|takes|took|has|had|did|does|didn't|doesn't|will|would)\b|\b(?:it|that)'s\b|而已|就够|很|太|了$/iu;
// Somebody else's words stay theirs: after a lead-in that only says who speaks ("my mum said, ...", 妈妈说，...) or that
// orders something itself, and a reminder for them ("提醒她"). After what they only tell ("饭快好了"), the rest is the wearer's.
const QUOTES = /(?:says?|said|told (?:me|us)|asked (?:me|us)|wrote|reads|goes|words were)$|^according to [^,]+$/i;
const ZH_QUOTES = /(?:说[过了]?|写着|写的是?|写了|讲了?|让我|叫我|要我|建议)$/u;
const NAMES_HERE = /\b(?:timers?|alarms?|countdown|reminders?|lists?|remind|apps?)\b|计时|定时|倒计时|闹钟|清单|提醒|应用/iu;
const FOR_THEM = /\b(?:remind|wake) (?:her|him|them)\b|(?<!(?:提醒|叫|告诉)我[^，,。]*)(?:提醒|叫|喊|通知|告诉)(?:一下)?[他她]/iu;
const GOES_ON = /^(?:(?:(?:and )?then|first)\b|然后|再|先)/iu;                  // the rest of what they said
// Each clause is read by itself and with all before it, so a sentence of very many holds the server for seconds. Such a
// one is not judged: it is left to the features, as before this file.
const MOST_CLAUSES = 20;
/** Is one of the later clauses an order to a feature? Never a length of time alone. */
async function ordered(clauses, { takes, reported, habit, told }) {
  if (clauses.length > MOST_CLAUSES) return true;
  for (let i = 1; takes && i < clauses.length; i++) {
    const before = clauses.slice(0, i), said = before.some((c) => reported.test(c));
    if (said && before.some((c) => QUOTES.test(c) || ZH_QUOTES.test(c) || (reported.test(c) && NAMES_HERE.test(c)))) return false;
    const c = clauses[i];
    if (CARRIES_ON.test(c) || STATES.test(c) || bareLength(c) || (habit && THEN.test(c)) || (said && (GOES_ON.test(c) || FOR_THEM.test(c))) || await told(c)) continue;
    if (await takes(c)) return true;
  }
  return false;
}
const REPORTED = new RegExp(`${SAYS.source}|${QUOTES.source}`, 'i');
const ZH_REPORTED = /说(?!明)|写着|写的|让我|叫我(?!起|醒)|要我|要求|建议/u;

// ---- no comma, as speech-to-text writes it: "the packet says 9 minutes set a timer" --------------------------------
const AN_ORDER = '(?=(?:set|start) (?:a|an|another|the) (?:[\\w-]+ ){0,3}(?:timer|countdown|alarm)\\b)';
const AFTER_WORDS = new RegExp(`(?<=\\b(?:seconds?|minutes?|mins?|hours?|forg[eo]t|forgetting))\\s+${AN_ORDER}`, 'i');
// "I put the kettle on a timer for 3 minutes", "I put the eggs on and set a timer": not of a habit, and not of the past
const AFTER_PUT = new RegExp(`(?<=\\b(?:on|in|off))\\s+(?=(?:a|an) (?:[\\w-]+ ){0,3}timer for\\b)|\\s+and\\s+${AN_ORDER}`, 'i');
const PAST = /\b(?:yesterday|last (?:night|week|month|year|time|\w+day)|ago|earlier|this (?:morning|afternoon)|when|once|added|started|cancell?ed|deleted|removed|stopped|opened|cleared|forgot|was|did|had)\b/i;
// "I put the eggs on and set a timer": heard as the comma sentence, so that the timer starts and is the eggs'
const PUT_AND = new RegExp(`^((?:i|we)(?:'ve| have)?(?: just)? put [^,.;]{1,40}? (?:on|in|in the oven|on the (?:stove|hob))),? and ${AN_ORDER}`, 'i');
export const unjoined = (text) => (PAST.test(text) ? text : text.replace(PUT_AND, '$1, '));
const runOn = (s, habit) => {
  const put = !habit && /^(?:i|we)\b/i.test(s) && !PAST.test(s);
  return s.split(AFTER_WORDS).flatMap((c) => (put ? c.split(AFTER_PUT) : [c])).map((c) => c.trim()).filter(Boolean);
};

async function english(text, takes) {
  const s = text.replace(/[’‘]/g, "'").trim().replace(BEFORE, '');
  if (MAY_I.test(s)) return !(TIMER_WISH.test(s) && lengthy(s) && !MORE_ASKED.test(s));
  const habit = HABIT.test(s);
  const clauses = s.split(/[.,;:!?…—]+(?=\s|$)|\s+(?=(?:so|but) )/).flatMap((c) => runOn(c.trim(), habit));
  // "the recipe says, set a timer": what follows a bare "says" is what it says
  const quoted = /(?:says?|said)$/i.test(clauses[0] ?? '');
  if (!quoted && clauses.slice(1).some((c) => ORDER.test(c))) return false;
  if (!(SAYS.test(s) || NAMED_SAYS.test(s) || DECLINED.test(s) || ((habit || DID.test(s)) && ABOUT_HERE.test(s)))) return false;
  return NAMED_SAYS.test(s) || !await ordered(clauses, { takes, reported: REPORTED, habit, told: (c) => english(c) });
}

// ---- Chinese --------------------------------------------------------------------------
const WHO = '(?:我们?|他们?|她们?|大家|妈妈|爸爸|老公|老婆|老板|老师|同事|朋友|孩子|小[\\u4e00-\\u9fff])';
const ZH_WHEN = '(?:昨天|昨晚|前天|上次|上周|上个?星期|上个月|那天|今天早上|早上|刚才|刚刚)';
const ZH_HABIT = '(?:以前|从前|过去|平时|平常|通常|一般|一直|总是|老是|经常|常常|每次|有时候?|向来|从来|每天)';
const ZH_TOLD = new RegExp(`^(?:${[
  // a habit: "以前我总是……", "他经常……". "每天早上8点提醒我" asks for something, so somebody has to stand with it
  `${ZH_HABIT}[，, ]?${WHO}`, `${WHO}${ZH_HABIT}`, `(?:以前|从前|平时|平常|通常|经常|常常)(?:我)?(?:总是|老是|会|都)`,
  `(?:${ZH_WHEN}[，, ]?)${WHO}[^，,。]*(?:了|过|忘)`, `${WHO}${ZH_WHEN}[^，,。]*(?:了|过|忘)`,
  // what somebody or something says
  `(?:菜谱|食谱|书|包装盒?|包装袋|说明书?|盒子|瓶子|网|视频|这里|上面|通知|短信)(?:上面?|里面?)?(?:写着|写的是?|写了|说的?是?|让|叫|要求|建议)`,
  `${WHO.replace('我们?|', '')}(?:${ZH_WHEN})?(?:说(?!的那)|让我|叫我(?!起|醒)|要我|要求|建议)`,
].join('|')})`, 'u');
const ZH_DECLINED = /^(?:现在|今天|这次|其实|那)?(?:就)?(?:不用|不必|没必要|没有必要|用不着|无需|犯不着|大可不必)(?:特意|专门|现在|再|帮我|给我|麻烦)*(?:(?:定|设|开|加|记|提醒|打开|关|停|取消|删|清|启动|撤)|把.*(?:删|去掉|关|停|取消|清))/u;
const ZH_ORDER = /^(?:(?:所以|那么?|然后|就|也|再|现在|请|麻烦你?|你)[，,]?)*(?:改(?=成|为|到|一下)|划(?=掉|了|去)|勾(?=掉|上)|从[^，,。]{0,10}(?:划|删|去|拿|勾)|帮|给我|提醒|设|定|开|打开|加|记|停|关|删|取消|清|撤|写|列|把)/u;
// "昨天我定的那个取消掉": it names an earlier thing in order to change it
const ZH_STILL = /请|帮我|麻烦|给我|吧[。！!]*$|的(?:那[个条])?[^，,。]{0,8}(?:删|取消|停|关|撤)(?:掉|了|一下)?[。！!]*$/u;

async function chinese(text, takes) {
  const s = text.trim().replace(/^(?:(?:那个|就是|对了|哦|啊|嗯+|呃+)[，,。\s]*)+/u, '');
  const clauses = s.split(/[，,。.；;！!？?：:…]+/u).map((c) => c.trim()).filter(Boolean);
  const quoted = /(?:说|写着)$/u.test(clauses[0] ?? '');
  if (!quoted && clauses.slice(1).some((c) => ZH_ORDER.test(c))) return false;
  // 不用提醒我喂猫了 calls a reminder off (features/reminders.mjs): that is an order
  if (ZH_MAY_I.test(s)) return !(ZH_TIMER_WISH.test(s) && lengthy(s));
  const declined = ZH_DECLINED.test(s) && !/^(?:现在|今天)?(?:就)?(?:不用|不必)(?:再)?提醒我.+了[吧啦]?[。！!]*$/u.test(s);
  if (!declined && !(ZH_TOLD.test(s) && !ZH_STILL.test(s))) return false;
  return !await ordered(clauses, { takes, reported: ZH_REPORTED, habit: new RegExp(ZH_HABIT, 'u').test(clauses[0] ?? ''), told: (c) => chinese(c) });
}

// ---- "can I add bread to my list?": asked, so nothing is made yet, and it is offered to be tapped -----------------
// Only an order that adds something (features/index.mjs looks at what it would do): never one that takes away
const MAY_ADD = /^(?:can|could|may) (?:i|we) (?:(?:please|just|also|quickly) )*((?:add|put|stick|make|create|start|set|write|jot|give|extend)\b[^?!]+?)(?: (?:too|as well|please))*[?.!\s]*$/i;
const ZH_MAY_ADD = /^(?:请问)?我(?:们)?(?:现在)?(?:可以|能|能不能|可不可以)(?:再)?((?:给[^，,。？?]{0,12}?加|添加|加|把|记|写|列|做|建|设|定|开始)[^。？?]+?)(?:吗|么)?[?？。\s]*$/u;
const NOT_ONE_THING = /\b(?:more than|multiple|several|many|anything|something|things?|items?|stuff|how|or|if|when|while|whether|without|still|at the same time|longer than)\b|东西|几个|多个|同时|还是|或者|超过|时候/iu;
// "can I add up these numbers", "add fractions with different denominators"
const SUMS = /^add (?:up|together)\b|^add .*\b(?:these|those|with|together|numbers?|fractions?)\b/i;
/** The order that is asked about, as it would be said, or ''. */
export function askedToAdd(text) {
  const s = String(text ?? '').replace(/[’‘]/g, "'").trim().replace(BEFORE, '');
  const zh = HAN.test(s);
  // a timer with a length is not asked about: it is an order (TIMER_WISH)
  if ((zh ? ZH_TIMER_WISH : TIMER_WISH).test(s) && lengthy(s) && !MORE_ASKED.test(s)) return '';
  const got = (zh ? ZH_MAY_ADD : MAY_ADD).exec(s);
  if (ELSEWHERE.test(s) || SUMS.test(got?.[1] ?? '')) return '';
  // 把牛奶加热五分钟, 做十分钟平板支撑: a length of time, and no timer named. "加五分钟" alone is one
  if (zh && got && (/加[热熱班油工速入盟湿濕湯汤]/u.test(got[1]) || (lengthOfTime(got[1]) && !/[计計][时時]|定[时時]|提醒|[闹鬧][钟鐘]|加[^，,]{0,2}[\d一二两兩三四五六七八九十半]/u.test(got[1])))) return '';
  return got && !NOT_ONE_THING.test(got[1]) ? got[1] : '';
}

// "my wife wants me to set a timer for ten minutes", 老婆让我定…: somebody else's wish, offered and never done unasked
const WISHED = new RegExp(`^(?:it|${OTHERS}|(?!(?:I|We|You)\\b)[A-Z][a-z]+) (?:wants?|wanted|asks|asked|tells|told) (?:me|us) to ([^,.;!?]+)[.!\\s]*$`, 'i');
const ZH_WISHED = new RegExp(`^(?:${WHO.replace('我们?|', '')}|小[\\u4e00-\\u9fff])(?:刚才|刚刚)?(?:让|叫|要)我(?!们)([^，,。？?；;]+?)[。！!\\s]*$`, 'u');
/** The order in somebody else's wish, or ''. */
export function wished(text) {
  const s = String(text ?? '').replace(/[’‘]/g, "'").trim().replace(BEFORE, '');
  const got = (HAN.test(s) ? ZH_WISHED : WISHED).exec(s);
  return got && !PAST.test(got[1]) ? got[1].trim() : '';
}

/** Is this only told, or turned down, so that nothing is to be done? takes(clause): is that an order by itself? */
export async function onlyTold(text, takes) {
  const s = String(text ?? '');
  return HAN.test(s) ? chinese((await simplifier())(s), takes) : english(s, takes);
}
// the features whose work a told sentence must not start: an app that listens (hears.mjs) still hears it
const ACTS = new Set(['basics', 'talk', 'reminders', 'app', 'glassapps', 'thread', 'takeback', 'older', 'assistant', 'stopwatch', 'counter', 'calledoff']);
export const acts = (feature) => ACTS.has(feature.name);
