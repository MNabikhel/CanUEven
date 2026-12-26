// Other everyday ways to say what a rule already knows: each is put into the plain words, which the feature then reads
// as if they had been said. Nothing is done here, and whatever asks for a tap still asks.
const TIME = /\b(?:at|in|by) (?:\d|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|half|a |an |noon|midnight)|\b(?:noon|midnight|tonight|tomorrow)\b|\d ?[ap]\.?m\b/i;
const WHEN = "(?:(?:at|in) [\\w:. ]{1,30}?|(?:tomorrow|tonight)(?: (?:morning|afternoon|evening|night))?(?: at [\\w:. ]{1,20}?)?)";
const LENGTH = '(?:\\d+|an?|one|two|three|four|five|ten|fifteen|twenty|thirty|forty|forty.five|ninety|half an?) (?:seconds?|secs?|minutes?|mins?|hours?)';
const re = (s) => new RegExp(s, 'i');
const NUDGE = re(`^(?:give|send) me a (?:nudge|shout|poke|buzz|ping|prod|heads.up) (${WHEN}) to (.+)$`);
const NUDGE_ME = re(`^(?:nudge|poke|prod) me (${WHEN}) to (.+)$`);
const NOTE_FIRST = re(`^(?:set )?(?:a )?reminder\\s*[:,-]\\s*(.+?)\\s*,\\s*(${WHEN}|\\d{1,2}(?::\\d\\d)? ?[ap]\\.?m\\.?)$`);
/** The part of the day as the timers read it behind the time: "this evening" is today's, also when it is still far away. */
const dayPart = (part) => (/^(?:tonight|this|in the)/i.test(part) ? part : `this ${part.replace(/^today in the /i, '')}`);
const TIME_FIRST = re(`^at (\\d{1,2}(?::\\d\\d)?)( ?[ap]\\.?m\\.?)? (tonight|(?:this |today in the |in the )?(?:morning|afternoon|evening)),? (?:please )?remind me (.+)$`);
const THEN = re(`^(${LENGTH})(?: from now)?,? (?:and )?then remind me to (.+)$`);
const PUT_BY = re('^remind me .{0,30}?(?:\\.{2,}|…|,? (?:no|actually|sorry|or rather|scratch that))[,. ]*(?:(?:actually|no|sorry|make it)[, ]+)*(at \\d.+)$');
const ZH_WHEN = '(?:(?:今天|今晚|明天|后天)?(?:早上|上午|中午|下午|晚上)?[\\d一二两三四五六七八九十]{1,3}点(?:半|[\\d一二三四五六七八九十]{1,3}分?)?|[\\d一二两三四五六七八九十半]{1,4}(?:个)?(?:分钟|小时)后|明天|今晚)';
const ZH_DONT_FORGET = new RegExp(`^(?:别|不要)(?:让我|叫我)?忘了?(?:要|在)?(?<when>${ZH_WHEN})(?:要)?(?<what>[^吗么呢？?]+)$`, 'u');
const ZH_DROP = /^(?:请|帮我)?(?:把)?(?<about>(?:(?!不|别|没|把)[^，,。？?]){1,14}?)(?:的)?那(?:个|条)提醒(?:给我)?(?:取消|删掉|删了|去掉)(?:掉|了)?(?:吧)?$/u;
// "you can drop that reminder, I already called her"
const DROP = /^(?:you can |we can |please |just )*(?:drop|scrap|cancel|delete|remove|kill) (that|the|my) reminder(?: now)?(?:\s*[,.;]\s*(?:i|we|it|she|he)(?:'ve| have)? (?:already |just )?[^,.;?]{2,40}(?: already)?)?$/i;
const FORGET_ONE = /^(?:(?:oh|no|actually)[, ]+)?(?:forget|drop|scrap)(?: about)? (?:the|that|my) ([\w' -]{2,30}?) one(?: please)?$/i;
const STOP_ONE = /^(?:please )?(?:stop|cancel|end|kill|delete|remove|turn off) (?:the|my) ([\w' -]{2,30}?) one(?: please)?$/i;
const NEVER_MIND = /^(?:(?:oh|no|actually)[, ]+)*(?:never ?mind|forget it)[,.]? (?:(?:just|please) )?((?:turn|switch|shut) (?:it|that) off|stop (?:it|that)|cancel (?:it|that))(?: please)?$/i;
const ALSO_ONE = re(`^(?:and |also )+(?:one|another(?: one)?) for (?:the )?([\\p{L} -]{2,30}?),? (?:for )?(${LENGTH})$`.replace('\\p{L}', 'a-z'));
const KEEP_REMINDER = /^(?:please )?(?:cancel|stop|delete|remove|clear) (?:the |my )?(timers?) (?:but|and) (?:keep|leave|not) (?:the |my )?reminders?(?: (?:alone|running|on|there))?(?: please)?$/i;
const NOT_WANTED = /^(?:那个)?(?<name>[^，,。不别的]{1,8}?)(?:那个|这个)(?:计时器?)?(?:我)?不(?:要|用)了(?:吧)?$/u;
const DONE_WITH = /^(?<head>(?:get rid of|delete|remove|uninstall) .{2,40}? app)\s*[,.;]\s*(?:i|we) (?:don't|do not|never) (?:really )?(?:use|need|want) (?:it|that one|that)(?: any ?more)?$/i;
const FROM_APPS = /^(?:please )?(?:remove|delete|take|get rid of) (?:the )?(.{2,30}?) (?:from|off|out of) (?:my|the) apps$/i;
const ZH_FOR_IT = /^(?:请|帮我)?给(?<name>(?![我你他她它们]|大家)\p{Script=Han}{1,6}?)(?:定|设|开)(?:一)?个(?<length>[\d一二两三四五六七八九十半]{1,4}(?:个)?(?:秒钟?|分钟|小时))的?(?:计时器?|定时器?|倒计时)$/u;
const ZH_APP = /^(?:请|帮我)?把(?<name>.{2,20}?)(?:给)?(?:删掉|删了|删除|卸载)(?:掉|了)?(?:吧)?$/u;

/** Is every word of the sentence used by one of these (so that it is not two orders)? */
export const saidWhole = (text) => { const t = String(text ?? '').trim().replace(/[.!。！\s]+$/u, ''); return [NUDGE, NUDGE_ME, NOTE_FIRST, TIME_FIRST, THEN, PUT_BY, DROP].some((r) => r.test(t)); };

// The same wordings for a reminder where they stand beside another order ("nudge me at 5 to feed the cat and set a
// timer for 3 minutes"): each clause that begins so is put into "remind me", and the sentence is then taken apart as
// one said with "remind me" is (assistant/whole.mjs).
const START = '(?<=^\\s*|[,;!?…]\\s*|\\.\\s+|\\b(?:and|then|also|plus)\\s+)';
const PLAINLY = [
  [re(`${START}(?:please )?(?:(?:give|send) me a (?:nudge|shout|poke|buzz|ping|prod|heads.up)|(?:nudge|poke|prod) me) (?=${WHEN} to )`), 'remind me '],
  [re(`${START}(?:please )?(?:don't|do not) let me forget (?=to )`), 'remind me '],
  [re(`${START}(?:set )?(?:a )?reminder\\s*[:,-]\\s*([^,;]+?)\\s*,\\s*(at )?(${WHEN}|\\d{1,2}(?::\\d\\d)? ?[ap]\\.?m\\.?)(?=\\s*(?:$|[,.;!]|\\b(?:and|then|also|plus)\\b))`), (all, what, at, when) => `remind me ${/^\d/.test(when) ? 'at ' : ''}${when} to ${what.replace(/^to /i, '')}`],
  [re(`${START}at (\\d{1,2}(?::\\d\\d)?)( ?[ap]\\.?m\\.?)? (tonight|(?:this |today in the |in the )?(?:morning|afternoon|evening)),? (?:please )?remind me `), (all, time, half, part) => `remind me at ${time}${half ?? ''} ${dayPart(part)} `],
  [re(`${START}(${LENGTH})(?: from now)?,? (?:and )?then remind me to `), 'remind me in $1 to '],
];
const ZH_PLAINLY = new RegExp(`(?<=^|[，,。；;！!]|然后|然後|并且|並且|再|顺便|順便|同时|同時)(?:别|別|不要)(?:让我|讓我|叫我)?忘了?(?:要|在)?(${ZH_WHEN})(?:要)?(?![^，,。；;]*[吗嗎么麼呢？?])`, 'gu');
export const asRemind = (text) => (/\p{Script=Han}/u.test(text) ? String(text).replace(ZH_PLAINLY, '$1提醒我')
  : PLAINLY.reduce((t, [was, is]) => t.replace(new RegExp(was.source, 'gi'), is), String(text).replace(/[’‘]/g, "'")));

export function means(said, now) {
  const t = said.raw.trim().replace(/[.!。！\s]+$/u, '');
  const as = (say) => ({ sure: true, whole: true, say });
  const timers = now.timers ?? [], has = now.has.includes('timer') || timers.length > 0;
  let m;
  if (said.zh) {
    if ((m = t.match(ZH_DONT_FORGET))) return as(`${m.groups.when}提醒我${m.groups.what}`);
    if ((m = t.match(ZH_DROP))) return as(`取消${m.groups.about.replace(/^(?:刚才|那个)/u, '')}的提醒`);
    // 给煮面定一个8分钟的计时器: the timer is called 煮面
    if ((m = t.match(ZH_FOR_IT))) return as(`定一个${m.groups.length}的${m.groups.name}计时器`);
    // 煮面那个: the timer called 煮面, or 面
    const meant = (m = t.match(NOT_WANTED)) ? timers.filter((x) => x.label && (x.label === m.groups.name || m.groups.name.replace(/^[煮蒸炖烤泡热]/u, '') === x.label)) : [];
    if (meant.length === 1) return as(`取消${meant[0].label}计时器`);
    if ((m = t.match(ZH_APP)) && now.apps.some((a) => a.name === m.groups.name || a.zh?.name === m.groups.name)) return as(`删除${m.groups.name}应用`);
    return null;
  }
  const s = t.replace(/^(?:(?:oh|ok|okay|hey|um+|so|please)[, ]+)+/i, '');
  if ((m = s.match(/^(?:please )?(?:don't|do not) let me forget (to .+)$/i)) && TIME.test(m[1])) return as(`remind me ${m[1]}`);
  if ((m = s.match(NUDGE) ?? s.match(NUDGE_ME))) return as(`remind me ${m[1]} to ${m[2]}`);
  if ((m = s.match(NOTE_FIRST))) return as(`remind me ${/^\d/.test(m[2]) ? 'at ' : ''}${m[2]} to ${m[1].replace(/^to /i, '')}`);
  if ((m = s.match(TIME_FIRST))) return as(`remind me at ${m[1]}${m[2] ?? ''} ${dayPart(m[3])} ${m[4]}`);
  if ((m = s.match(THEN))) return as(`remind me in ${m[1]} to ${m[2]}`);
  if ((m = s.match(PUT_BY))) return as(`remind me ${m[1]}`);
  if ((m = s.match(DROP))) return as(m[1].toLowerCase() === 'that' ? 'cancel that reminder' : 'cancel the reminder');
  if ((m = s.match(FORGET_ONE))) return as(`cancel the ${m[1]} reminder`);
  // "stop the egg one" with a timer called eggs: one or many of the word is the same timer
  if ((m = s.match(STOP_ONE))) {
    const one = (w) => String(w).toLowerCase().replace(/e?s$/, ''), meant = timers.filter((x) => x.label && one(x.label) === one(m[1]));
    if (meant.length === 1) return as(`stop the ${meant[0].label} timer`);
  }
  if (has && (m = s.match(NEVER_MIND))) return as(/^(?:turn|switch|shut)/i.test(m[1]) ? 'stop it' : m[1]);
  if (has && (m = s.match(ALSO_ONE))) return as(`set a timer for ${m[2]} for the ${m[1]}`);
  if ((m = s.match(KEEP_REMINDER))) {
    const plain = timers.filter((x) => !x.at && !x.remind);
    if (!plain.length) return { sure: true, whole: true, reply: 'No timer is running. Nothing was changed.' };
    if (plain.length > 1 && m[1].toLowerCase() === 'timer') return { sure: true, whole: true, reply: 'Which timer? Say, for example: stop the 5 minute timer. Nothing was changed.' };
    return { sure: true, whole: true, tool: { kind: 'timer', do: 'stop', all: true, only: true }, reply: '(Opens on the glasses.)' };
  }
  if ((m = s.match(DONE_WITH))) return as(m.groups.head.replace(/^(?:get rid of|remove|uninstall)/i, 'delete'));
  if ((m = s.match(FROM_APPS)) && now.apps.some((a) => a.name.toLowerCase() === m[1].toLowerCase().replace(/ app$/, ''))) return as(`delete the ${m[1].replace(/ app$/i, '')} app`);
  return null;
}
