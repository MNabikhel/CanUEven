// The tools that stand by themselves, said the way people talk: a focus session ("half an hour, nobody
// bother me"), captions ("I can't hear them, write down what they're saying"), the interpreter ("she only
// speaks Spanish, help me talk to her"), a breathing exercise, a quiz, and help.
//
// Each needs two things in the sentence: what it is about, and a sign that it is wanted here and now.
// Captions and the interpreter open on a screen where a tap starts the microphone, never before.
import { lengthOfTime, NUMBER, number, zhNumber } from '../features/said.mjs';
import { languagesIn, languageOf } from '../features/languages.mjs';

// ---- what makes it a question, or a wish for something else ------------------------------
const ASKS = /(?:^|[,.;:?!] *)(?:(?:and|but|so|or|then|also) )?(?:how|why|when|where|who|which|is|isn't|are|was|were|does|did|do (?:(?:some|other|most|all) )?(?:i|you|we|they|people)|should|shall|has|what(?:'s| is| are| was| do| does| did| would| should| can| could| kind| if)?(?! ?ever))\b/;
const OTHER = /^(?:add|remind|remember|note|save|play|find|recommend|suggest|define|explain|describe|summari[sz]e|compare|rewrite|rephrase|tell (?:me|him|her|them)|say|give (?:me )?(?:some |an? )?(?:tips?|advice|ideas?|examples?)|(?:write|make|create|build|draft|compose)(?: me| us)? (?:an?|some|something|the) )\b|\b(?:tips?|advice|recommend\w*|ideas for|mean(?:s|ing)?|playlist|poem|essay about|an app)\b/;
const ZH_ASKS = /怎么|怎样|如何|为什么|为啥|多少|多久|哪(?!个(?:来|都|也))|几点|谁(?!也|都)|是不是|会不会|该不该|要不要|有没有|有用吗|意思|建议|推荐|办法|方法|技巧|区别|解释|介绍|讲讲|造句|写(?:一|首|封|篇|个)|做(?:一)?个应用|(?:^|[，,。])(?:什么|啥)|(?:是|有|用|做|干|听|吃|看)(?:点|些)?(?:什么|啥)/u;

// ---- a focus session -----------------------------------------------------------------------
const BOTHER = "(?:bother|disturb|interrupt|distract|bug|annoy)";
// said like this it is wanted, with a time or without one
const LEFT_ALONE = new RegExp(`\\b(?:no|zero|without(?: any)?)(?: more)? (?:interrupt\\w*|distract\\w*|disturb\\w*)|\\b(?:do not|don't|dont|never) (?:let|allow) .{1,30}\\b${BOTHER}|\\b(?:do not|don't|dont) ${BOTHER} me\\b(?! (?:when|with|like|if|about|by|again)\\b)|^(?:do not|don't) disturb(?: me| mode| for .*| until .*)?(?=$|[,.])|\\b(?:no ?body|no[- ]one) (?:should |can |may |must |is to |to )?(?:${BOTHER}|talk to|speak to|call|come near) me\\b|\\b(?:so|where|when|sure|see|ensure|want|need)(?: that| to it that)? (?:no ?body|no[- ]one) ${BOTHER}(?:s|ing) me\\b|\\bwithout .{1,20}\\b(?:bother|disturb|interrupt|distract|bugg|annoy)ing me\\b|\\b(?:sure|so|that) i(?:'m| am) not ${BOTHER}(?:ed|d|ted)\\b|\\b(?:not|don't) (?:want |wish |like )?(?:to )?be(?:ing)? (?:disturbed|interrupted|bothered|distracted)\\b`);
// and like this only with a time
const QUIET = /\b(?:undisturbed|un-?interrupted|un-?distracted|in (?:peace|quiet|silence)|peace and quiet|(?:some|bit of|be|keep|stay|need|want) (?:peace|quiet)|quiet (?:time|work|hour)|^quiet(?=,| please| now)|(?:knuckle|buckle|hunker) down|(?:get|put|keep)(?:ting)? (?:my |the )?head down|get down to (?:it|work|business)|of (?:\w+ )?(?:silence|quiet)|on task|peace for|hush|with (?:no ?body|no one) \w+ing|no (?:calls|chat\w*|messages|phone|notifications|talking|noise)|let (?:nobody|no one)|heads?[- ]down|deep work|leave me (?:alone|be|in peace)|be left alone|to myself|keep .{1,30} (?:away|off my back|out)|lock(?:ed)? in(?= for|,|$| now)|in the zone|without (?:being|getting) \w+(?:ed|led)|focus(?:ing)?|(?:stay|be|keep|^)(?:ing)? ?focused|focused (?:work|time)|concentrat(?:e|ing|ion)|(?:very|really|fully) concentrated|(?:study|work|writing|reading|revision|homework|focus) (?:session|time|block|sprint))\b/;
const FOCUSES = /^(?:focus|do not disturb) mode(?: on)?$|(?:^|[,.;!] *)(?:(?:help|let) me(?: to)? |i (?:must|should|really need to|need to|have to|want to) |(?:it's )?time to |to |really |properly |start )*(?:focus(?:ing)?|concentrat(?:e|ing))(?: myself| me)?(?: now| properly| a bit| a while| for a (?:bit|while))*(?=$|[,.])|\b(?:start|begin|do|run|set|enter|go into|get into|into|in|switch to) (?:an?|the|my|another|some)?\s?(?:focus|deep work|concentration|do not disturb|pomodoro)(?: session| mode| time| block)?\b|\bkeep (?:me|us) focus\w*|\bhelp me(?: to)? (?:focus|concentrate|stay focus\w*)\b/;
const NOT_NOW = /^(?:he|she|they|it)\b|\bthat's (?:what|why|how)\b|\bi (?:asked|said|meant|like|love|hate)\b|\b(?:took|takes|drops?|yesterday|ago|every|each|usually|always|often|sometimes|used to|per|than|(?:a|per) (?:day|week)|if (?:i|he|she|we|they|it)|was|were|(?:had|been|have been|kept|keeps|managed|tried)|(?:can't|cannot|can not|couldn't|could not|unable to|hard to|trouble|struggl\w+ to|difficult to|never) (?:seem to |really |even )?(?:focus\w*|concentrat\w*|stay|keep|work)|(?:take|taking|have|having) a nap|to sleep|(?:my|the) (?:son|daughter|kids?|child|children|students?|team|dog|husband|wife) (?:can|can't|has|needs?|won't|only|never))\b/;
const ZH_NO = '(?:别|不要|不许|不准|不想|不能|莫|勿|甭)(?:再)?', ZH_BOTHER = '(?:打扰|打搅|打断|烦|吵|影响|干扰|搅)';
const ZH_ALONE = new RegExp(`${ZH_NO}[^，,。]{0,9}?${ZH_BOTHER}(?:到|着)?我(?!心|的|们)|${ZH_NO}(?:让|叫|给|被|有)[^，,。]{0,8}?(?:打扰|打搅|打断|烦|吵|干扰|搅)(?!你|他|她|别人)|谁[^，,。]{0,4}别[^，,。]{0,3}(?:打扰|打搅|吵|烦)|免打扰|勿扰|勿打扰|(?:不被|不受)[^，,。]{0,4}(?:打扰|干扰)|没(?:有)?(?:任何)?人?(?:打扰|干扰|吵)`, 'u');
const ZH_QUIET = /静一静|屏蔽(?:一切|所有)?干扰|安安?静静?|(?<![冷平动寂镇])静静|清静|静下心|静心|专心|专注|集中(?:精神|精力|注意力)|埋头|闭关|focus|concentrate|deep work|(?:谁[都也]|别|不要)[^，,。]{0,6}找我/iu;
const ZH_NOT_NOW = /昨天|刚才|以前|每天|每次|每周|平时|总是|老是|经常|从来|曾经|不了|没法|无法|很难|难以|不进去|一天|如果|(?:告诉|提醒|转告).{1,6}(?:别|不要)|很(?:舒服|好|美|帅|棒)|好处|睡/u;
const ZH_WANTED = /^(?:让我|我)?(?:要|想|得|需要|想要|准备|打算)?(?:好好|再)?(?:地)?(?:安安?静静?|静静|静下心|静心|专心|专注|集中|埋头|闭关|focus|进入?|开始|开|来)|(?:我(?:现在)?(?:要|想|得|需要)|让我|接下来)[^，,。]{0,12}(?:安安?静静?|静静|清静|静下心|静心|专心|专注|集中|埋头|闭关|focus|concentrate|deep work)|(?:进|开|启动|来).{0,3}focus/iu;

/** The seconds a sentence asks for: of "fifty minutes, no, fifty-five" the last. "In ten minutes" and "the last hour" are no lengths. 0: none. */
function timeWanted(said, zh) {
  // how Whisper writes 一个小时请不要; "the next hour" and "a solid hour" are an hour
  const s = zh ? said.replace(/个小事情?(?=[，,]?(?:请|不|别|莫))/u, '个小时').replace(/整个小时/u, '个小时') : said.replace(/\b(?:an?|the|this|one) (?:next |full |whole |entire |solid |good |quick )+(?=hour\b)/, 'an ').replace(/\b(an?) (?:full|solid|good|quick|whole) (?=half)/, '$1 ');
  const all = [];
  let rest = s, gone = 0;
  for (let t = lengthOfTime(rest); t && all.length < 4; t = lengthOfTime(rest)) {
    const before = rest.slice(0, t.from), after = rest.slice(t.to);
    if (!/\b(?:in|within|after|last|first|every|past)\s*$|(?:过|再过|前)$/u.test(before) && !/^\s*(?:ago|before|late|old|后|之后|以后|前|之前)/u.test(after)) all.push({ seconds: t.seconds, from: gone + t.from, to: gone + t.to });
    gone += t.to; rest = after;
  }
  if (!all.length) return 0;
  const last = all.at(-1), tail = s.slice(last.to);
  const fixed = zh ? tail.match(/(?:不对|不是|不|改成|还是)[，,\s]*(?:改成|是|要)?\s*([\d一二两三四五六七八九十]+)(?=$|[，,。吧])/u) : tail.match(new RegExp(`\\b(?:no(?! one\\b)|sorry|i mean|actually|rather|make (?:it|that))[\\s,.]+(?:(?:no|make (?:it|that)|better|rather|say)[\\s,.]+)*(?!an?\\b)(${NUMBER})(?=$|[\\s,.])`));
  const n = fixed ? (zh ? zhNumber(fixed[1]) : number(fixed[1])) : 0;
  if (n > 0) return n * (last.seconds >= 3600 && n < 5 ? 3600 : 60);
  const put = all.length > 1 && /\b(?:no|sorry|i mean|actually|rather|make (?:it|that)|wait)\b|不对|不是|改成|还是|算了/u.test(s.slice(all[0].to, last.from));
  return (put ? last : all[0]).seconds;
}
function focus({ s, zh, raw }) {
  if (zh ? ZH_NOT_NOW.test(s) || (ZH_ASKS.test(s) && !ZH_ALONE.test(s)) || /怎么|如何|为什么|意思|什么|建议|方法/u.test(s) : ASKS.test(s) || OTHER.test(s) || NOT_NOW.test(s) || /^(?:can|could|do|will) you (?:work|focus|concentrate|study|read|write)\b/i.test(raw.trim())) return null;
  const seconds = timeWanted(s, zh), mine = zh || /\b(?:i|i'm|i've|i'll|me|my|let)\b|^(?:block|reserve|for |about |the next |an? |\d|\w+(?:-\w+)? (?:minutes?|hours?))|\b(?:minutes?|hours?) of\b/.test(`${s} ${raw.toLowerCase()}`);
  // "focus on the last ten minutes of the film" is about an answer, "focus on my essay for forty minutes" is not
  const about = !zh && /\b(?:focus|concentrate) (?:more |only |just )?on\b/.test(s) && !/\bfor (?:the next |about |around |like |just |maybe |at least )*(?:\d|an?\b|half|\w+(?:-\w+)? (?:min|hour))/.test(s);
  const wanted = zh ? ZH_ALONE.test(s) || (ZH_QUIET.test(s) && (seconds ? (/我|咱|\bme\b|现在|接下来/u.test(raw) && !/孩子|儿子|女儿|学生|他|她/u.test(s)) || ZH_WANTED.test(s) : ZH_WANTED.test(s) && /会儿|一会|一阵|一下|工作|学习|看书|读书|做事|写|模式|mode|时间/iu.test(s)))
    : LEFT_ALONE.test(s) || (!about && (FOCUSES.test(s) || (seconds && QUIET.test(s) && (mine || QUIET.exec(s).index === 0))));
  if (!wanted) return null;
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (zh) return { say: seconds ? `专注${minutes}分钟` : '开始专注' };
  return { say: seconds ? `Focus for ${minutes} minutes` : 'Start a focus session' };
}

// ---- captions ---------------------------------------------------------------------------
// what is said about something, or said in something that is no person here
const MEDIA = /\b(?:youtube|netflix|videos?|movies?|films?|tv|series|show called|episode|podcast|clip|photos?|pictures?|instagram|tiktok|post|recordings?|voice ?mail|voice (?:memo|message|note)|songs?|lyrics|quote|emails?|letter|article|book|bible|online|while|always|how to|says? (?:at|when|if|before|after|every)|into an? (?!text)|news|reports?|papers?|some ?day|say(?:ing|s)? (?:about|on|is|are|was)|what language)\b/;
const CAPTION = /\b(?:(?:live |closed |real[- ]?time )?(?:captions|captioning|subtitles|subtitling|live transcri\w+)|live caption|subtitle(?= for (?:the |these |this )?(?:people|person|man|guy|conversation|talk)))\b/;
const TURNS_ON = /\bdo (?:some |the )?(?:live )?captioning\b|\b(?:turn|switch|put|start|open|give|get|show|have|need|want|activate|enable|see|use|display|bring)\b|\bmake (?:live )?(?:captions|subtitles)(?=,|$| (?:for|of) (?:me|the (?:people|others)|this|these|them|him|her)\b)|\bfor (?:this|the|these|that|him|her|them|what|everyone|people|me)\b|\baround\b|\bplease\b|[,.] (?:live )?(?:captions|subtitles)$|^(?:the )?(?:live |real[- ]?time )?(?:captions|subtitles)(?: (?:on|now|mode))?(?=$|[,.!])/;
const AS_TEXT = '(?:make (?:text|words)|write|writing|show|display|put|type|typing|transcribe|print|turn|convert|caption|subtitle|note down|jot down)';
// what somebody here is saying; what I or you say is something else
const PERSON = "(?:he|she|they|them|people|folks|everyone|everybody|somebody|someone|others|guys?|man|woman|lady|speaker|lecturer|teacher|professor|presenter|boss|doctor|colleagues?|friends?|guests?|table|room|around me)";
const THEY_SAY = `(?:what(?:ever)?|everything|all)(?: it is)?(?: that)? (?!(?:i|i'm|i am|you|you're|we|we're|it|it's|this|that|that's|happens|if|to) )(?:(?:[\\w'-]+ ){0,7}?(?:(?:is |are |being )?(?:saying|sayin'?|talking|talkin'?|telling|speaking)|on about)|(?:[\\w'-]+ ){0,6}?${PERSON} (?:says?|tells?|talks?|speaks?))\\b(?! (?:he|she|they|i|to|first|yes|no)\\b)`;
const WRITE_IT = new RegExp(`\\b${AS_TEXT}\\b.{0,50}?\\b${THEY_SAY}`), SAYS = new RegExp(THEY_SAY);
const VERB = /(?:^|[,.?!] |\b(?:please|just|like|you|to|and|can)[ ,]+)(?:subtitle|caption|transcribe) (?!(?:the|this|that) (?:words?|sentence|phrase|number)\b)(?:this|that|the|these|those|what|him|her|them|everyone|everybody|people|my|our|it)\b/;
const HARD = /\btalking (?:at once|over each other|at the same time|all together)\b|\b(?:can't|cannot|can not|couldn't|can hardly|can barely|don't|do not|not|hard to|difficult to) (?:really |quite |properly |even )?(?:hear|make out|catch|follow)\b|\bmy (?:hearing|ears)\b|\b(?:deaf|hard of hearing|mumbl\w+|noisy|loud|whispering)\b|\b(?:talk\w*|speak\w*|english|accents?)\b.{0,30}\b(?:fast|quick\w*|quiet\w*|soft\w*|low|strong|thick)\b/;
const READABLE = new RegExp(`\\b${AS_TEXT}\\b.{0,40}\\b(?:(?:as|in|into|to) (?:the |a )?(?:text|words|writing|letters)|(?:the|their|his|her|every) words?|on (?:the|my) (?:screen|display|glasses|lenses)|(?:so|for me) .{0,12}read|down|out|read (?:it|them|along))\\b`);
const READS = new RegExp(`^(?:i (?:need|want|have) to |let me )?read (?:${THEY_SAY}|along (?:with|to|as) .{0,20}\\b(?:${PERSON}|talk|lecture))`);
const TALK_AS_TEXT = /\bwrite (?:their|this) conversation\b|\b(?:see|show|read) (?:me |please )*the words (?:of|from) (?:this|these|those|the) (?:people|man|woman|person|speaker)\b|\b(?:transcribe|write (?:down|out)|type (?:out|up|down)|caption|subtitle) (?:\w+ ){0,3}(?:conversation|meeting|lecture|talk|discussion)(?=$|[,.]| (?:so|for me|live|now|as)\b)|\b(?:put|turn|convert|show|display|make) .{0,30}\b(?:conversation|meeting|lecture|talk|discussion|speech)\b.{0,30}\b(?:in|into|to|as) .{0,8}(?:text|words|writing)\b/;
const ZH_MEDIA = /软件|应用|app(?!le)|视频|电影|电视|剧|youtube|netflix|抖音|b站|录音|歌|播客|直播|照片|图片|文章|书里|新闻|剪辑|加(?:上)?字幕|邮件/iu;
const ZH_THEY = '(?:他们?|她们?|大家|别人|人家|旁人|人们?|周围|旁边|身边|对方|对面|客人|客户|老师|教授|医生|老板|同事|讲者|speaker|lecturer|这位|那位|这个|那个)';
const ZH_SAID = `${ZH_THEY}[^，,。我]{0,10}?(?:说|讲|聊|谈|念)(?:的|什么|啥|了什么|话)`, ZH_TEXT = '(?:打(?:成|出|在|到|下|个)?字?|写(?:成|出|下|在|给)?|显示|变成?|转成?|转换成?|记(?:下|成|录)|文字|字幕|caption|subtitle|transcribe|上屏)';
const ZH_CAPTIONS = new RegExp(`${ZH_SAID}.{0,16}?${ZH_TEXT}|(?:显示|写出来?|打出来?|看看?|字幕|听写).{0,10}?${ZH_SAID}|${ZH_THEY}[^，,。我]{0,8}(?:说|讲)的字(?=$|[，,。])|(?:发言|会议|对话|谈话|讨论|声音|讲话|讲课)(?:的)?(?:内容)?.{0,6}(?:转|变|显示|打)(?:换)?(?:成|为).{0,3}(?:文字|字幕|字)`, 'iu');
const ZH_HARD = /听不(?:清|见|到|太清|大清|懂|明白)|耳朵(?:不|背|有)|听力|太吵|好吵|很吵|太小声|(?:说|讲)(?:话|得|的)?.{0,4}(?:太|好|很)(?:快|小|轻)|口音/u;
const ZH_ON = /(?:开|打开|开启|启动|要|来|给|显示|看|有|加个|上|需要|帮|想).{0,8}(?:字幕|captions?|subtitles?)|(?:字幕|captions?|subtitles?).{0,6}(?:打开|开开|开一下|开起来|给我看|显示)|^(?:实时)?(?:字幕|captions?|subtitles?)$/iu;

function captions({ s, zh }, now) {
  if (zh) {
    if (ZH_MEDIA.test(s) || /翻译|怎么|如何|为什么|意思|区别|推荐|是什么|不(?:想|要|用|需要|看)|的时候/u.test(s)) return null;
    const says = ZH_CAPTIONS.test(s);
    if (!says && !ZH_ON.test(s) && !(ZH_HARD.test(s) && /(?:写|打|显示|变成|转成).{0,6}(?:出来|下来|给我看|字)/u.test(s) && !/写(?:一|首|封|篇)/u.test(s))) return null;
    return { say: '开始字幕', ...(says && /文字|打成?字|字幕|写(?:出|下)|显示/u.test(s) ? { sure: true } : {}) };   // or it is taken for an app to be made
  }
  // "I can't hear them, what are they saying?" asks for it too; the other questions do not
  if (/^do (?!not|the|some|live|caption)\w+ .*\b(?:have|exist|work|need|get)\b/.test(s)) return null;
  const hard = HARD.test(s), q = hard ? s.replace(/\bwhat(?:'s| is| are|'re) (he|she|they|everyone|everybody|people|the \w+|this \w+|that \w+)( all)? (?=say|talk)/g, 'show whatever $1 ') : s;
  if (MEDIA.test(s) || /\btranslat|\binterpret/.test(s) || ASKS.test(q.replace(/\bwhat(?:ever)? (?=(?:they|he|she|people|everyone|everybody|folks|the|this|that|these|those|my|others|is being)\b)/g, 'whatever ')) || OTHER.test(s)) return null;
  const cannotHear = new RegExp(`\\b(?:can't|cannot|can not|can hardly|can barely|couldn't) (?:really |quite |even |properly )?(?:hear|make out|catch) (?:a (?:word|thing) (?:of )?)?${THEY_SAY}`).test(s) && !now.last?.answered && !/\b(?:when|because|always|every|if)\b/.test(s);
  return (CAPTION.test(s) && TURNS_ON.test(s)) || WRITE_IT.test(q) || VERB.test(s) || TALK_AS_TEXT.test(s) || cannotHear || (hard && (READABLE.test(q) || (SAYS.test(q) && /\b(?:read|text|words|writing)\b/.test(q)))) || new RegExp(`${THEY_SAY} (?:(?:in|as) (?:text|writing|words)|written)`).test(q) || READS.test(q) || (SAYS.test(q) && /\b(?:readable|as (?:a )?text|in writing|written (?:down|out))\b/.test(q)) ? { say: 'Start captions' } : null;
}

// ---- the interpreter ----------------------------------------------------------------------
const THEM = "(?:him|her|them|each other|one another|this|that|the|these|those|an?|my|our|some(?:one|body)|people)";
const TALK_TO = new RegExp(`\\bhelp us (?:both |to )*(?:talk|speak|chat)\\b|\\bask (?:him|her|them|this|that|the) .{0,30}something\\b|\\b(?:talk|speak|chat|communicate|converse|deal|have a (?:chat|talk|word|conversation)) (?:to|with) ${THEM}\\b|\\bunderstand (?:${THEM}|what (?:he|she|they|this|that|the))\\b|\\b(?:conversation|converse|communicate|understand each other)\\b`);
const HELPS = /\b(?:help\w*|assist|let (?:me|us)|translat\w*|interpret\w*)\b/, WANTS = /\b(?:gotta|wanna) (?:talk|speak|chat)\b|\b(?:need|want|have|got|gotta|like|trying|must|wanna|going) to (?:talk|speak|chat|communicate|understand|have a)\b/;
const TRANSLATES = /\b(?:talk|speak|explain) .{0,20}to (?:this|that|the|him|her|them)\b.{0,30} for (?:me|us)\b|\binterpretation (?:for|with|between)\b|\b(?:translate|interpret|translating|interpreting|translation)(?:$|[,.?!]| (?:for|between) (?:us|me|him|her|them|this|the|both|my)\b| (?:him|her|them|us|everything|please|now|here)\b| what (?:he|she|they|this|that|the)\b)|\b(?:need|want|get|be|act as|have|as|start|open)\b.{0,16}\b(?:interpreter|translator)\b(?! app)|^an? (?:[\w-]+ )?(?:interpreter|translator) (?:for|with|between|please|here)\b/;
const SOMEBODY = /\b(?:he|she|he's|she's|they|they're|him|her|them|us|man|woman|guy|bloke|lady|girl|boy|kid|person|people|gentleman|someone|somebody|client|customer|colleague|supplier|patient|landlord|landlady|neighbou?r|driver|waiter|waitress|doctor|nurse|tourist|visitor|guest|uncle|aunt\w*|grand\w+|mother\w*|father\w*|mum|mom|dad|friend|speakers?|here|\w+keeper|cashier|staff|witness|worker|host|family|couple|chef|seller|vendor|officer)\b/;
const NO_WORDS = /\b(?:doesn't|does not|don't|do not|can't|cannot|not|no|barely|hardly|without) (?:really |even )?(?:speak(?:ing)?|talk|know|understand|share|have)? ?(?:any |much |a word of |a |the )*(?:english|same language|common language|language)|\bforeign\w*\b/;
const PAPER = /\b(?:certificate|documents?|letter|emails?|contract|website|books?|job|career|become|cost|menu|sign|(?:this|the|that) (?:word|sentence|text|phrase|page|article)|practi[cs]\w*|learn\w*|improve|exam|homework|course|class|teacher|tutor|lessons?|fluent\w*|pronounc\w*|embassy|history|culture|revolution|politics|government|food|with you|to you)\b/;
const ZH_WHO = /人|客户|客人|顾客|妈|爸|爷|奶|先生|女士|太太|阿姨|大叔|大姐|师傅|司机|老板|他|她|对面|对方|房东|同事|医生|病人|婿|媳|这位|那位|朋友|邻居|老外|学生|游客|我们|我俩|两个|店员|服务员|landlord|client|customer|witness|patient|guy|lady|neighbou?r|colleague|friend|teacher|speaks/iu;
const ZH_HELP = /(?:帮|替|给|为)(?:我|我们|咱们?|一下|忙)?.{0,10}(?:翻|传译|口译|translate|interpret|沟通|交流|对话|说话|讲话|聊|谈|龙门阵|(?:跟|和|同|与).{1,12}(?:说|讲))|翻(?:译)?(?:一下|翻译|一翻)|(?:当|做).{0,4}翻译|(?:你|请|能|可以)(?:来)?翻译|(?:语言不通|听不懂|不会|不懂|只会?(?:说|讲)).{0,24}帮|(?:需要|要|找)(?:一|个|位).{1,8}翻译|help (?:me|us).{0,20}(?:沟通|交流|说|聊|谈|翻)|(?:要|想|得|需要)(?:跟|和|同|与)(?!你).{1,14}(?:说话|讲话|谈(?!恋爱)|聊|沟通|交流|对话)/iu;
const ZH_PAPER = /想想|[聊谈](?:些|点)?什么|这(?:句|段|个词|个字|封|份|篇|本)|那(?:句|段|封)|句子|单词|邮件|信|文章|合同|文件|菜单|歌|成[^，,。]{0,4}(?:语|文)|学(?:习|好|会)|练习|考试|老师教|作业|工作|写/u;

/** The language of the one who is talked with, out of all that are named. mine: the wearer's own, as a code. */
function theirs(s, zh) {
  const mine = zh ? 'zh' : 'en', all = languagesIn(s).filter((l) => l.code !== mine);
  // "I know only Hindi", "he doesn't speak French": not that one, unless it is the only one there is ("I don't speak Italian")
  const mineToo = (l) => /\b(?:i|we)(?:'m| am| are)?(?: only| just| also)? (?:speak|know|talk|speaking|knowing)\w*(?: only| just)?(?: [\w]+(?:,| and| or))*\s*$/.test(s.slice(0, l.from)) || /我(?:只|就)?(?:会|能|懂)(?:说|讲)?[^，,。]{0,6}$/u.test(s.slice(0, l.from));
  const never = (l) => /\b(?:doesn't|does not|don't|do not|can't|cannot|not|no)(?: really)?(?: speak| know| understand| talk)?(?: any| much| a word of)?\s*$|(?:不|没)(?:太|怎么|大)?(?:会|讲|说|懂|是)(?:说|讲)?\s*$/u.test(s.slice(0, l.from));
  const them = all.filter((l) => !mineToo(l) && !never(l)), from = them.length ? them : all.filter((l) => !mineToo(l) || never(l));
  const put = from.length > 1 && /\b(?:no|sorry|i mean|actually|rather|wait)\b|不对|不是|应该是|哦是/u.test(s.slice(from[0].to, from.at(-1).from)), speaks = from.find((l) => /(?:speak\w*|talk\w*|only|in|just|讲|说|会)\s*$/u.test(s.slice(0, l.from)));
  return put ? from.at(-1) : speaks ?? from[0] ?? null;
}
function interpreter({ s, zh, raw }) {
  if (zh) {
    if (ZH_ASKS.test(s) || ZH_PAPER.test(s) || !ZH_WHO.test(s)) return null;
    const them = theirs(s, zh);
    if (!ZH_HELP.test(raw.toLowerCase()) && !ZH_HELP.test(s)) return null;
    if (them) return { say: `${languageOf(them.code)?.zh ?? them.name}翻译` };
    return /外国|老外|听不懂|语言不通|不(?:会|懂|讲|说)(?:说|讲)?(?:中文|汉语|普通话)|(?:我们|我俩|两个).{0,8}翻译/u.test(s) ? { say: '打开翻译' } : null;
  }
  if (ASKS.test(s.replace(/\bwhat (?=(?:this|that|the|he|she|they)\b.*\btranslat)/, '')) || PAPER.test(s) || OTHER.test(s) || MEDIA.test(s)) return null;
  const them = theirs(s, zh), low = raw.toLowerCase().replace(/’/g, "'"), help = HELPS.test(low), talks = TALK_TO.test(s) && (SOMEBODY.test(s) || !them || /\b(?:to|with) (?:an?|the|this|that|these|those|some|my|our) (?:\w+ )?$/.test(s.slice(0, them.from))), only = /\b(?:speak\w*|talks|(?:only|just) talk|knows?|understand\w*)\b/.test(s);
  const translates = TRANSLATES.test(s) && (SOMEBODY.test(s) || /interpret|translator/.test(s)) && !/: ?\S/.test(s);
  const wanted = translates || (talks && (help || (only && /^(?:talk|speak) (?:to|with) /.test(s)))) || (help && only && SOMEBODY.test(s) && them) || (talks && them && !/\bpeople in $/.test(s.slice(0, them.from)) && (WANTS.test(low) || help));
  if (!wanted) return null;
  if (them) return / about\b/.test(s) && !translates && !only && !NO_WORDS.test(s) && /\bmy\b/.test(s) ? null : { say: `Interpret ${languageOf(them.code)?.en ?? them.name}` };
  return NO_WORDS.test(s) || (talks && help && /\bspeak\w* only\b|\bonly (?:speak|talk)/.test(s)) || (translates && /\b(?:for|between) (?:us|them|him|her|this|the|both)\b|\bbetween me\b|\bwhat (?:he|she|they|this|that|the)\b|\b(?:interpreter|translator)\b/.test(s)) ? { say: 'Start the interpreter' } : null;
}

// ---- breathing, a quiz, help ------------------------------------------------------------------
const UNWELL = /\b(?:can't|cannot|can not|hard to|trouble|difficulty|short of|unable to) (?:breath\w*)|\b(?:chok\w*|asthma|chest|inhaler|baby|smoke)\b|(?:不能|无法|没法|难|不上|不过来)(?:呼吸|气)|呼吸(?:困难|不|急促)|胸|哮喘|喘/u;
function breathing({ s, zh }) {
  if (UNWELL.test(s)) return null;
  const time = lengthOfTime(s)?.seconds, minutes = Math.round((time ?? 0) / 60);
  if (zh) return !ZH_ASKS.test(s) && /呼吸/u.test(s) && /(?:陪|带|跟|和|帮|教|领)着?(?:我|你).{0,8}呼吸|一起.{0,6}呼吸|(?:要|想|需要|来|做).{0,6}(?:深)?呼吸|(?:冷静|平静|放松|紧张|焦虑|压力).{0,16}呼吸|呼吸.{0,10}(?:冷静|平静|放松)/u.test(s) ? { say: minutes ? `${minutes}分钟呼吸练习` : '呼吸练习' } : null;
  if (ASKS.test(s) || OTHER.test(s) || !/\bbreath(?:e|s|ing)?\b/.test(s)) return null;
  const upset = /\b(?:calm\w*|stress\w*|anxious|anxiety|nervous|panic\w*|relax\w*|wound up|overwhelmed|tense|angry|slow(?:ly)? down|worked up)\b/.test(s);
  return /\bbreath(?:e|s|ing)?(?: \w+){0,2} (?:with me|together|along)\b|\b(?:help|guide|lead|talk|walk|coach|take|get) (?:me|us)\b.{0,25}\b(?:slow|deep|few|calm\w*|some) breath/.test(s) || (upset && /\b(?:help|need|let's|guide|do|take|start|some|give|want|with me)\b/.test(s)) ? { say: minutes ? `Breathe with me for ${minutes} minutes` : 'Breathe with me' } : null;
}
function quiz({ text, s, zh }) {
  const m = zh ? s.match(/^(?:来|出|做|玩|给我)?(?:点|个|几个|几道|一些|一个)?(?:关于)?(.{1,20}?)的?(?:小测验|测验|问答|知识竞赛)(?:考考?我)?$|(?:考考?|测测?|测试(?=.*(?:知识|了解|题)))(?:一下)?我(?:一下)?(?:的)?(?:关于|对)?(.{1,20}?)(?:的(?:知识|了解|题目?)|知识)?(?:怎么样|记得牢不牢)?$/u)
    : s.match(/\b(?:quiz|test|examine) (?:me|us|my knowledge)(?: a (?:bit|little)| again| now)? (?:on|about|in|of|with)(?: some)? (.{2,60})$|^(?:let's |do |play |have |give (?:me|us) |some |an? |quick |little |short |fun )*(?:quiz|trivia)(?: game| questions?)? (?:on|about|with) (.{2,60})$/);
  const topic = m?.[1] ?? m?.[2];
  if (zh && /^(?:停止|停掉|结束|关闭|关掉|关了|退出|取消|忘掉|删掉|删除)|(?:昨天|今天|明天|学校).{0,6}有/u.test(s)) return null;     // an order to end one, or news of one at school
  if (!topic || (zh ? /怎么|什么|吗|如何/u.test(s) : ASKS.test(s) || /\b(?:blood|covid|at school|tomorrow)\b/.test(s))) return null;
  const at = s.lastIndexOf(topic), own = text.slice(at, at + topic.length).replace(/[\s,.，。]+$/u, '');
  return { say: zh ? `考考我${own}` : `Quiz me on ${own}` };
}
const GLASSES = "(?:this thing|these things|these glasses|the glasses|my glasses|this gadget|this device|these|you)";
const LOST = new RegExp(`(?:\\b(?:don't|do not|no|not|haven't|any) (?:really |even |have )?(?:know|idea|clue|sure|understand|get|a clue)(?: of)? |\\b(?:tell|show|teach) me |^)(?:what (?:else |all )?(?:(?:i|we) (?:can|could|should) (?:do|say|ask)|(?:to do|to say|to ask)|can (?:i|we) do) (?:with |to )?${GLASSES}|how (?:to use|(?:i|we) (?:can |should )?use|to work|to talk to|(?:i|we) (?:can |should )?talk to) (?:these glasses|the glasses|my glasses|you|this gadget)|what (?:all |else )?(?:${GLASSES} can do|can (?:this thing|this gadget|these things) do))$`);
const ZH_LOST = /^(?:我)?(?:不知道|不清楚|不晓得|不懂|搞不懂|不会|告诉我|教教?我|说说)?(?:这个?|你|这副)?(?:眼镜|东西|玩意儿?)?(?:到底|究竟|都|还)?(?:(?:能|可以|会)(?:用来|帮我)?(?:做|干)(?:些|点)?(?:什么|啥|嘛|吗)|能干嘛?|怎么用(?:这个?|这副)?眼镜|会(?:些)?(?:什么|啥)|有(?:什么|啥|哪些)(?:用|功能|本事))$/u;
function help({ s, zh }, now) {
  if (now.last?.answered || now.about) return null;                       // then "this thing" is what they talk about
  return zh ? (ZH_LOST.test(s) && /眼镜|东西|玩意|你|这/u.test(s) ? { say: '你能做什么' } : null) : LOST.test(s) ? { say: 'What can you do?' } : null;
}

export function means(said, now) {
  for (const rule of [breathing, captions, interpreter, focus, quiz, help]) { const got = rule(said, now); if (got) return got; }
  return null;
}
