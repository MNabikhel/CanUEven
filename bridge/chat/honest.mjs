// An order that no feature took goes to the model, which can only answer. A small model may still say "Done".
// So when the words are an order to do something, the display says first, in words of its own, that nothing was done.

// what people put in front of an order: "okay", "um", "no, I mean", "can you"
const LEAD = /^(?:(?:hey|ok(?:ay)?|right|so|oh|um+|uh|er|now|also|and|no|i mean|actually|scratch that|please|(?:can|could|will|would) you)\b[ ,.]*)+/i;
// Verbs that only act. What a model can do with words (write, tell, give, list, make, explain, translate) is not here,
// and neither is what goes on with an answer ("carry on", "continue").
const ORDER = new RegExp(`^(?:${[
  'cancel', 'delete', 'remove', 'tick off', 'cross off', 'check off', 'mark ', 'snooze', 'unlock', 'lock (?:the|my)', 'rename', 'reschedule', 'postpone',
  'stop (?:the (?:timer|clock|stopwatch|alarm|recording)|my|writing|recording|timing)', 'start (?:a|an|the|my|timing|counting|recording)\\b(?! (?:sentence|story|letter|email|poem|list of))', 'start \\w+ again',
  'add (?!up\\b|more$)[a-z]+[.!]?$', 'add (?!\\d|up\\b).*\\b(?:to|on|in) (?:my|the|our)\\b', 'add (?:to )?(?:my|an? )(?:to-?dos?|action|task|reminder|event)', 'put (?!.*\\binto words\\b).*\\b(?:on|in) (?:my|the|our)\\b', 'put down ', '(?:stick|throw|chuck|pop|jot) .*\\b(?:on|in) (?:my|the|our)\\b.*\\blist\\b', 'take (?:.+ )?off\\b', 'move (?:the|my)\\b', 'change (?:it|that|my)\\b', 'clear (?:my|the)\\b',
  'set (?!out\\b|up a (?:\\w+ )?(?:agenda|plan|template))(?:(?:a|an|the|my|another) )?(?:[\\w-]+ ){0,3}(?:timer|alarm|reminder|meeting|appointment|call)', 'keep the screen', 'turn (?:on|off|the|my|yourself)\\b(?!.*\\binto\\b)', 'switch (?:on|off)\\b',
  'send (?!me\\b)', 'forward ', 'reply to ', '(?:e-?mail|message|text) (?!etiquette|tips|templates?|me\\b|message)(?:my )?\\w+', '(?:call|phone|ring) (?:my \\w+|mum|mom|dad)\\b',
  '(?:book|reserve) (?:me )?(?:a|an)\\b(?!.*recommend)', 'order (?!these\\b|the following|.*\\b(?:words|list)\\b)(?:me )?(?:a|an|some|\\d)', 'buy (?:me )?(?:a|an|some|the|more)\\b(?!.*\\?)', 'pay (?:the|my)\\b',
  'count (?:one|another|this|that|a)\\b', '(?:put|write|jot|take) (?:that|it|this) (?:down|in)\\b', 'stop focus', 'log (?:this|that|a|an|my)\\b', 'note that ', 'make a note', 'make (?:the )?(?:words|letters|writing|text) (?:bigger|smaller)', 'i need to (?:e-?mail|call|text)',
  'remind (?:me|us)\\b(?! (?:what|who|how|why|where|which|of|the)\\b)', 'wake me',
].join('|')})`, 'i');
import { lengthOfTime } from '../features/said.mjs';
import { cleaned } from '../assistant/whole.mjs';

const LATER = /\b(?:tick (?:it|that|them) off|take (?:it|them|that) off|cross (?:it|that|them) off|don't let me forget|make a note of (?:that|this|it)|make (?:that|the (?:words|letters|writing|text)) (?:bigger|big|smaller)|turn yourself off)\b/i;
const LEAD_ZH = /^(?:(?:嗯+|啊|呃|好的?|那|请|請|麻烦|麻煩|帮我|幫我|帮忙|幫忙|给我|給我|再)[\s，,、]*)+/u;
const ORDER_ZH = /^(?:(?:设|設|定|订|訂)(?![义義计計备備施想])(?!.*计划|.*計劃)|(?:昨天|前天)?提醒我(?!.*要点|.*要點)|叫醒我|记一下|記一下|(?:删|刪)(?:掉|除)(?!废话|廢話)|清空|取消(?!文化)|划掉|劃掉|(?:发|發)(?:一?[个個条條封])?(?:邮件|郵件|短信|消息|訊息|信息)|[给給].{1,8}(?:发|發|打)|打电话|打電話|把.{1,16}(?:[放加](?:到|进|進|入)|删|刪|划|劃)|(?:打开|打開|关掉|關掉|关上|關上|解锁|解鎖|锁上|鎖上)(?:我的|那个|那個)?.{0,4}(?:灯|燈|门|門|空调|空調)|(?:预订|預訂|预定|預定))/u;
const LATER_ZH = /(?:删掉|刪掉|划掉|劃掉)吧?[。.!！]?$/u;
// "call Sam" is an order, "call option meaning" is not: a person's name begins with a capital
const NAMED = /^(?:[Cc]all|[Pp]hone|[Rr]ing) (?!It\b|Me\b|This\b|That\b)[A-Z]\w*/;
const TIMED = /remind|wake me|timer|alarm|提醒|叫醒|计时|計時|闹钟|鬧鐘/i;

// ---- what was said and not used ----------------------------------------------------------
// One check at the end, whatever feature did the work: the words used are compared with the words said, and a part
// that asked for something and left no trace in what was done is named. No feature can drop a rest in silence.
const CUT = /[,;!?，。；！？]|\.(?!\d)|\b(?:and|then|plus|also)\b|然后|然後|接着|接著|并且|並且|顺便|順便|同时|同時|再(?=把|设|設|加|计|計|定|提醒|给|給|打开|打開)|(?<=.{3})(?=(?:昨天|前天)提醒)|(?<=[钟鐘秒时時])\s*(?=提醒|把|打开|打開|关掉|關掉|给|給|发|發)|(?<=.{3})(?<!\bto)[ ](?=(?:add|put|send|order|email|turn (?:on|off)|remind me yesterday)\b)/iu;
const SKIP = /^(?:(?:and|also|then|plus|please|ok(?:ay)?|now|oh|um+|uh)\b[ ]*)+/i;
const WISH = /^(?:set|start|add|put|stick|throw|chuck|pop|remind|wake|open|show|stop|cancel|pause|resume|clear|remove|delete|tick|cross|move|send|email|order|buy|call|text|book|pay|reply|forward|turn|switch|give me|tell (?!me\b)|schedule|make (?!it\b|that\b)|create|write|note|play|another)\b|^(?:\S+ (?:for|on) (?:the |my )?\S)/i;
const ZH_WISH = /^(?:(?:昨天|前天)提醒|设|設|定|加|添|把|提醒|计时|計時|打开|打開|停|取消|发|發|打电话|打電話|给|給|买|買|订|訂|删|刪|记|記|写|寫|放)/u;
const PLAIN = new Set(('set start add put stick throw chuck pop remind wake open show stop cancel pause resume clear remove delete tick cross move send make create write note play turn switch give tell schedule another '
  + 'a an the my our me to for on of in it its them that this please now too well some more one new with at is be timer timers alarm list lists shopping grocery groceries packing check todo to-do do '
  + 'minute minutes min mins hour hours second seconds half quarter two three four five six seven eight nine ten eleven twelve fifteen twenty thirty forty fifty sixty ninety').split(' '));
const ZH_PLAIN = /[设設定加添把提醒计計时時器分钟鐘秒小个個一二两兩三四五六七八九十半零的到清单單里裡上我你请請帮幫给給打开開停止取消放记記下再也和在\d\s]/gu;
const COUNT = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30 };

// A clause with no order of its own belongs to the order beside it: the reason, the name, "tell me when it has been
// forty minutes". A lead-in ("set a study timer, ...") belongs to the clause that gives only its length.
const ASKING = /^(?:what|when|where|who|why|how|which|is|are|do|does|did)\b|^(?:什么|什麼|怎么|怎麼|哪|谁|誰)/i;
const LEAD_IN = /^(?:(?:set|start|run|make|put on|give me) (?:(?:a|an|the|my|another|new) )?(?:[\p{L}'-]+ ){0,2}(?:timer|countdown|alarm)$|(?:设|設|定|开|開)(?:一)?(?:个|個)?.{0,6}(?:计时器|計時器|定时器|定時器)$)/iu;

export const inParts = (text) => String(text ?? '').split(CUT).filter((p) => p?.trim()).length > 1;
/** The words of the sentence that what was done has used: the names and lines it holds, a question passed on, and
 *  what a feature says itself (used). Never what the screen shows: that repeats the sentence, done or not. The
 *  lengths of time are claimed by the timers that run for that long. */
function claimed(result, tools) {
  return [result.ask, ...(result.used ?? []), ...tools.flatMap((t) => [t.label, t.name, t.title, ...(t.items ?? []), ...(t.off ?? []), ...(t.timers ?? []).map((x) => x.label)])]
    .filter((x) => typeof x === 'string').join('\n').toLowerCase();
}
/** The parts of the sentence that ask for something and that nothing done has claimed. result: { reply, tool, also, ask, used }. */
export function notUsed(text, result) {
  const tools = [result.tool, ...(result.also ?? []).map((a) => a.tool)].filter(Boolean);
  const timers = tools.filter((t) => t.kind === 'timer').flatMap((t) => t.timers ?? [t]), seconds = new Set(timers.map((t) => t.seconds));
  const used = claimed(result, tools);
  // every length of time as one mark, so that "one hour and twenty minutes" is not cut in two
  const lengths = [];
  let rest = String(text ?? ''), masked = '';
  for (let t = lengthOfTime(rest); t; t = lengthOfTime(rest)) { masked += `${rest.slice(0, t.from)} ~${lengths.length} `; lengths.push({ seconds: t.seconds, said: rest.slice(t.from, t.to) }); rest = rest.slice(t.to); }
  masked += rest;
  const zh = /\p{Script=Han}/u.test(masked), parts = masked.split(CUT).map((p) => p.trim().replace(SKIP, '')).filter(Boolean);
  if (parts.length < 2) return [];
  const left = [];
  let done = 0;
  // the clauses that are a length and no more
  const bare = parts.some((p) => /~\d/.test(p) && !(zh ? ZH_WISH : WISH).test(p.replace(/~\d+/g, ' ').trim()) && !(zh ? [...p.replace(/~\d+/g, ' ').replace(ZH_PLAIN, '')].some((c) => /\p{L}/u.test(c)) : (p.replace(/~\d+/g, ' ').toLowerCase().match(/[\p{L}][\p{L}'-]*/gu) ?? []).some((w) => !PLAIN.has(w))));
  for (const part of parts) {
    const length = [...part.matchAll(/~(\d+)/g)].map((m) => lengths[Number(m[1])]);
    const plain = part.replace(/~\d+/g, ' ').toLowerCase();
    const words = zh ? [...plain.replace(ZH_PLAIN, '')].filter((c) => /[\p{L}]/u.test(c)) : (plain.match(/[\p{L}][\p{L}'-]*/gu) ?? []).filter((w) => !PLAIN.has(w)).map((w) => w.replace(/(?<=..)s$/, ''));
    const count = COUNT[plain.trim().split(/\s+/)[0]];
    const found = words.some((w) => used.includes(w)) || (!words.length && (length.length ? length.some((l) => seconds.has(l.seconds)) || !seconds.size : !count || [60, 3600, 1].some((n) => seconds.has(count * n))));
    const order = (zh ? ZH_WISH : WISH).test(plain.trim());
    // not called "not done" unless it has an order of its own, or a length or a count that nothing done has
    const belongs = !order && length.length > 0 && length.every((l) => seconds.has(l.seconds)) && !ASKING.test(plain.trim());
    if (found || belongs || (bare && timers.length && !length.length && LEAD_IN.test(plain.trim()))) done++;
    else if (length.length || count || order) left.push(part.replace(/~(\d+)/g, (_, i) => lengths[Number(i)].said).replace(/\s+/g, ' ').trim());
  }
  return done ? left : left.slice(1);
}

/** What to say above the model's answer, in the language of the words; '' when they are a question. */
export function nothingDone(text) {
  const said = cleaned(String(text ?? '').trim()), zh = /\p{Script=Han}/u.test(said);
  if (zh) {
    if (/什么|什麼|怎么|怎麼|为什么|為什麼|[吗嗎]\s*[?？]?$|呢\s*[?？]$/u.test(said) || !(ORDER_ZH.test(said.replace(LEAD_ZH, '')) || LATER_ZH.test(said))) return '';
    return TIMED.test(said) && !/取消|删|刪|清空|停/.test(said) ? '什么都没有设置。可以这样说：九点提醒我给小王打电话。' : '什么都没有做。下面只是回答。';
  }
  const bare = said.replace(LEAD, '');
  if (/\b(?:meaning|explained|tips|etiquette|vs|versus|first aid|humou?r)\b/i.test(bare)) return '';
  // "open my flying app and add milk to my list": the order can be the second thing said
  const later = /^(?:stop|open|show|set|start|add|put)\b/i.test(bare) && bare.split(/,|\b(?:and|then)\b/i).slice(1).some((p) => ORDER.test(p.replace(LEAD, '').trim()));
  if (!ORDER.test(bare) && !NAMED.test(bare) && !LATER.test(bare) && !later) return '';
  return TIMED.test(bare) && !/^(?:cancel|stop|delete|remove|clear)\b/i.test(bare) ? 'Nothing was set. Try: remind me at nine to call Sam.' : 'Nothing was done. This is only an answer.';
}

// ---- the model says that it did something -------------------------------------------------
// It has no tools, so when no feature did anything such a sentence is untrue. What it says about CanUEven's own timers,
// reminders and lists, and what it promises, is not shown; any other claim stands under the line that nothing was done.
const DEED = '(?:cancell?ed|deleted|removed|erased|cleared|added|created|set|started|stopped|paused|resumed|reset|updated|changed|moved|sent|booked|ordered|scheduled|saved|marked|turned (?:on|off))';
const THING = '(?:timers?|alarms?|reminders?|countdown|interval|list)';
// about CanUEven's own things: untrue also in the answer to a question
const OWN = new RegExp(`\\bI(?:'ve|’ve| have)?(?: (?:now|also|already|just|successfully))* ${DEED}\\b[^.!?]*\\b${THING}\\b|\\b(?:your|the|all(?: the| your)?) (?:[\\w-]+ )?${THING} (?:(?:has|have)(?: now| already| successfully)* been|(?:is|are) now) ${DEED}\\b|\\byour (?:[\\w-]+ )?${THING} (?:is|are) ${DEED}\\b|(?:我已经?|我已經|已经?|已經)[^。！？]{0,8}(?:取消|删|刪|清空|添加|加入|加到|设置|設置|设定|設定|启动|啟動|开始|開始|停止)[^。！？]{0,8}(?:计时|計時|定时|定時|闹钟|鬧鐘|提醒|清单|清單)|(?:计时器?|計時器?|定时器|闹钟|鬧鐘|提醒|清单|清單)[^。！？]{0,6}(?:已经?|已經)(?:成功)?(?:取消|删除|刪除|清空|设置|設置|设定|設定|启动|啟動|停止|添加)`, 'i');
const ANY = new RegExp(`\\bI(?:'ve|’ve| have)?(?: (?:now|also|already|just|successfully|gone ahead and))* ${DEED}\\b|\\bI(?:'ll|’ll| will| am|'m|’m)(?: now)? (?:cancel|delete|remove|clear|add|set|start|stop|pause|send|book|order|schedule|cancell?ing|deleting|removing|clearing|adding|setting|starting|stopping)\\b|\\b(?:has|have) (?:now |already |just |successfully )*been ${DEED}\\b|^\\W*(?:(?:ok|okay|sure|yes|alright)[\\s,.!]+)?(?:done|all set|cancell?ing|${DEED})\\b|\\b(?:is|are) (?:now )?(?:all )?(?:done|set|cancell?ed)\\b|我(?:已经?|已經)?(?:帮你|幫你|帮您|幫您|为你|为您|替你)?(?:把.{1,20}?)?(?:取消|删|刪|清空|添加|加入|设置|設置|设定|設定|发送|發送|停止)|^[\\s好的，。,!！]*(?:完成了|搞定|(?:已经?|已經)(?:成功|为您|为你|帮你|帮您)?(?:取消|删|刪|清空|添加|加入|设置|設置|设定|設定|发送|發送|停止))`, 'i');
// and what it promises, or says it has taken down: nothing here will remind, start or keep anything
const PROMISE = new RegExp(`\\bI(?:'ll|’ll| will| shall|'m going to|’m going to| am going to|'m|’m| am)(?: (?:now|also|then|be sure to|make sure to))* (?:remind(?:ing)? you|tell(?:ing)? you (?:at|when|in|once)\\b|let(?:ting)? you know (?:at|when|in|once)\\b|put(?:ting)? (?:that|it|this) (?:down|on)\\b|mak(?:e|ing) a note|not(?:e|ing) (?:that|it|this)|keep(?:ing)? (?:that|it|this|track)(?!\s+(?:short|brief|simple|quick|light|concise))|remember(?:ing)? (?:that|it|this)|add(?:ing)? |set(?:ting)? (?!out\\b)|start(?:ing)? (?!with\\b|by\\b)|cancel|schedul|sav(?:e|ing) |record|log(?:ging)? |wake|alert|notify)|\\bI(?:'ve|’ve| have)?(?: (?:now|also|already|just))* (?:made a note|noted|(?:put|written|jotted) (?:that|it|this) down|logged|recorded)\\b|^\\W*(?:(?:ok|okay|sure|yes|alright|got it|right)[\\s,.!]+)?(?:noted\\b|(?:starting|setting|adding|cancell?ing|noting)\\b[^.!?]*(?:\\bnow\\b|\\b${THING}\\b)|(?:timer|reminder|alarm) (?:set|started)\\b|will do\\b)|我(?:会|會|将|將)[^。！？]{0,12}?(?:提醒|叫你|叫您|告诉你|告訴你|记下|記下|记住|記住|设置|設置|添加)|^[\\s好的，。,!！]*(?:记下了|記下了|记住了|記住了|已记下|已記下|已记录|已記錄)`, 'i');
const WRITING = /\b(?:write|draft|compose|reply|translate|rephrase|story|letter|e-?mail|message|how (?:do|would) (?:i|you) say)\b|写|寫|翻译|翻譯|回复|回覆|故事/i;

// A question is answered, and nothing in its answer is touched: no sentence of it is a claim worth a lost answer.
const ASKS = /^(?:why|what|how|who|where|when|which|is|are|was|were|am|does|did|do (?:i|you|we|they)\b|(?:has|have|had) (?:i|you|we|they|the|my)\b|can|could|would|will|should|shall|may|might|any|explain|give me|tell me(?! (?:at|in|when|once)\b))\b/i;
const REQUEST = /^(?:can|could|would|will) you\b(?!(?: please)? (?:tell me(?! (?:at|in|when|once)\b)|explain|help me understand))/i;
function asks(said) {
  if (/\p{Script=Han}/u.test(said)) return /什么|什麼|怎么|怎麼|怎样|怎樣|如何|为何|為何|为啥|多少|多久|哪|谁|誰|能不能|是不是|有没有|有沒有|[吗嗎呢]\s*[?？。]?$|[?？]\s*$/u.test(said);
  const s = said.replace(/^(?:(?:so|and|but|hey|ok(?:ay)?|um+|uh|well|now)\b[ ,]*)+/i, '');
  if (REQUEST.test(s) || /\b(?:remind|wake) me\b/i.test(s)) return false;
  return ASKS.test(s) || /\?\s*$/.test(s);
}
// words that ask for something to be done or held on to, though nothingDone does not know them as an order
const WANTS = /^(?:(?:(?:can|could|will|would) you |please )*(?:tell me (?:at|in|when|once)|note|remember|save|add|put|write|jot|take|set|start|run|change|make (?:it|that))\b|(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|forty|fifty|sixty|ninety) (?:minutes?|seconds?|hours?)\b)|\b(?:at|by) (?:half |(?:a )?quarter (?:past |to )?)?(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d{1,2})\b|\bintervals? please\b|[点點]|分[钟鐘]|记|記|提醒|清单|清單|计时|計時|闹钟|鬧鐘|取消/i;
// "I've added it to your calendar": untrue after anything that is not a question
const DIDIT = new RegExp(`\\bI(?:'ve|’ve| have)?(?: (?:now|also|already|just|successfully|gone ahead and))* (?:${DEED}|written|put|jotted|noted) (?:it|that|this|them)\\b`, 'i');
// an answer that only agrees: after an order it reads as done
const AGREES = /^(?:\W*(?:ok(?:ay)?|sure(?: thing)?|yes|yep|alright|all right|got it|no problem|will do|of course|absolutely|certainly|right|(?:i )?can do(?: that| this)?|i can do that)\b)+\W*$|^[\s。，,!！]*(?:(?:好的?|行|可以|没问题|沒問題|嗯|收到)[\s。，,!！]*)+$/i;
const ASK = ['Nothing was done. What would you like? For example: set a timer for six minutes.', '什么都没有做。你想要什么？可以这样说：设一个六分钟的计时器。'];

/** { note, reply }: the line to say above the model's answer ('' for none), and the answer. An answer is never taken
 *  away or replaced. Only after an order that was not carried out, and only when the answer claims the deed, is there
 *  a line; the claiming sentence is then left out, unless nothing else would remain. A question never gets the line. */
export function honest(text, reply) {
  const none = { note: '', reply };
  let note = nothingDone(text);
  const said = cleaned(String(text ?? '').trim()), zh = /\p{Script=Han}/u.test(said);
  if (!note && (asks(said) || WRITING.test(said) || !(WANTS.test(said.replace(LEAD, '')) || WANTS.test(said)))) return none;
  const whole = String(reply ?? '');
  const all = whole.split(/(?<=[.!?](?=\s|$)|[。！？\n])/u);
  const kept = all.filter((s) => { const t = s.trim(); return !(OWN.test(t) || DIDIT.test(t) || PROMISE.test(t) || ANY.test(t) || /^\W*noted\b/i.test(t)); });
  const rest = kept.join('').trim(), bare = AGREES.test(rest || whole.trim());
  if (kept.length === all.length && !bare) return none;
  const plain = !note || /This is only|下面只是/.test(note);
  if (!rest || bare) return { note: plain ? (bare ? ASK[zh ? 1 : 0] : zh ? '什么都没有做。' : 'Nothing was done.') : note, reply };
  return { note: note || (zh ? '什么都没有做。下面只是回答。' : 'Nothing was done. This is only an answer.'), reply: rest };
}
