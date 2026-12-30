// What people say about the answer on the display: "that's way too long, mate", "in plain words please",
// "no no, the one with the kangaroos", and that nothing is wanted at all: "oh, sorry, tapped by accident".
// A sentence is looked at part by part, for people wrap a wish in others: "Man, that's a whole book, I got a
// pan on fire here, just give me the main thing." One part has to be the wish and nothing else; the others may
// only be courtesies, or tell something. As soon as one of them asks or wants something, the sentence is not
// for here: "never mind the price, which one is better?" goes to the model whole.
import { loosen } from './words.mjs';
import { alike, correction, summarizesOwn } from '../answers.mjs';
import { isChinese } from '../lib.mjs';
import { zhNumber } from '../features/said.mjs';

const HAN = /[\u3400-\u9fff]/u;
const parts = (raw) => loosenAll(String(raw).replace(/(\w{2}in)['’](?!\w)/g, '$1g').replace(/能不能|可不可以|能否/g, '').replace(/\b([a-z]+)(?:[ ]+\1\b)+/gi, '$1').replace(/\bt[. ]*l[.; ]*d[. ]*r\b/gi, 'tldr').split(/[.,;:!?…—，。；：！？、\n]+|\s-+\s|\b(?:and|but|because)\b/i));
const loosenAll = (all) => all.map((p) => ({ whole: loosen(p).s && p.trim().replace(/[’‘]/g, "'").toLowerCase(), s: loosen(p).s })).filter((p) => p.s);

// ---- English: a part is a wish when it is one of these from its first word to its last ----
const LEAD = "(?:(?:oh|ah|no|nah|naw|nope|yeah|yes|yep|cool|fine|great|perfect|right|alright|okay|ok|man|wow|wah|was|jeez|gosh|god|dude|just|please|maybe|sorry|actually|honestly|uh|ai|eh|hey|then|so|now|kindly|really|seriously|thanks|thank you|you know what|i think|i guess|i'm afraid|i said|i mean|you (?:can|may|could)|it's|that's|that is|it is|that was|it was|this is|this|give me|gimme|let's|let me|have) )*";
const TRAIL = "(?: (?:would (?:do|be (?:good|better|nice|fine|great|enough))|please|thanks|thank you|for me|to me|now|already|then|la+h?|leh|lor|law|sia|can|mate|love|man|dude|bro|okay|ok|sorry|again|any ?more|for now|today|tonight|really|actually|though|here|there|at all|after all|only|instead|myself|this time|a bit|a little|a lot|once more|right now|if possible|you know|innit|yeah))*";
const en = (...cores) => new RegExp(`^${LEAD}(?:${cores.join('|')})${TRAIL}$`);
const IT = "(?:it|that|this|these|them|(?:the|this|that|your) (?:(?:last|whole) )?(?:answer|text|thing|one|message|explanation|reply|response|stuff|page|words|writing)|all (?:of )?(?:it|that|this)|what you (?:said|wrote|just said))";
const VERY = "(?:(?:way|far|much|a|bit|little|lot|too|so|very|really|quite|rather|pretty|more|even|kind of|kinda|waaay) )*";
const PUT = "(?:make|say|keep|put|explain|tell|give|write|repeat|rephrase|describe|do|try|have|get|rewrite|phrase|word)";
const FEW = "(?:just |only |about |maybe |max(?:imum)? )?(?:one|a|an|a single|two|three|a couple(?: of)?|a few|few|fewer|less|1|2|3|five|six|ten|twelve|fifteen|twenty|5|10|20|one or two|two or three)(?: (?:short|simple|quick))? (?:sentences?|words?|lines?)";
const SMALL = "(?:my|a|an|the|your|some|one of my)(?: \\w+)? ?(?:\\w+ )?(?:(?:normal|regular|ordinary) (?:person|people|human)|kids?|child|children|toddler|grand\\w+|gran|nan|nana|granny|mum|mom|mother|mama|dad|son|daughter|graders?|(?:five|six|seven|eight|nine|ten|\\d+)[ -]years?[ -]olds?|\\w+-year-old|beginner|dummy|idiot|non-?expert|layman|newbie|student|pupils?|school ?(?:kid|child))";
const I_AM = "(?:i(?:'m| am| was| were)|im) (?:(?:a|an|only|just|about|really|like) )*(?:five|six|seven|eight|ten|twelve|\\d+|kid|child|idiot|dummy|stupid|(?:normal|regular|ordinary)(?: person| human)?|beginner|slow|little)(?: (?:years?(?: old)?|kid|child))?";
const EASY = "(?:simple|simpler|easy|easier|plain|normal|everyday|basic|common|human|ordinary|layman'?s?|non-?technical|clear|clearer|regular|straightforward)";
const AGAIN_EN = [
  ['wrong', en("you(?:'ve| have)? ?(?:must have |may have |probably |completely )?(?:misheard|misunderstood|mishear|misunderstand)(?: me| that| my question| what i said)?", "you(?:'ve| have| did| just)? ?(?:hear|heard|got|get|understood|understand)(?: me| it| that| my question)? (?:wrong|wrongly|incorrectly)", "you (?:didn't|did not) (?:hear|understand) (?:me|my question|what i said)(?: right| correctly| properly| well)?",
    "(?:not )?(?:what|the question|the thing) i (?:didn't|did not) (?:ask|say)", "(?:that|this|it)?(?:'s| is| was)? ?(?:not|isn't|wasn't) (?:what|the question|the thing) i(?: have|'ve)? (?:said|asked|meant|wanted(?: to know)?)(?: about| for)?", "(?:(?:that|this|it) )?(?:not|isn't|wasn't) (?:what i(?: have|'ve)? (?:said|asked|meant|wanted(?: to know)?)|my question)(?: about| for)?", "i (?:didn't|did not|never) (?:say|ask|said|asked)(?: you)?(?: about| for)? (?:that|this|it)", "i (?:said|asked|meant) something (?:else|different)")],
  ['simply', en(`(?:i(?:'m| am)? )?(?:(?:really|still|just|honestly|also) )*(?:don't|didn't|do not|did not|can't|cannot|can not|couldn't|not|no) (?:(?:really|quite|even|fully|able to|entirely) )*(?:understand|understood|get|got|follow|following|make sense of|know what (?:${IT}) means)(?: (?:it|this|that|any|any of (?:it|that|this)|a (?:single )?(?:word|thing)(?: (?:of (?:it|that|this)|you said))?|anything|nothing|much|one bit|you|what (?:you (?:mean|said|wrote|are saying)|that (?:is|means)|this (?:is|means))|${IT}))?`,
    "(?:i(?:'m| am) )?(?:not able|unable) to (?:follow|understand)(?: (?:it|this|that))?", "(?:i think )?you(?:'ve)? (?:completely |totally )?lost me(?: there)?", `(?:i(?:'m| am) )?${VERY}(?:lost|confused)`, "(?:it|that|this)?(?: |^)?(?:makes?|made) no sense(?: to me)?", "(?:it |that |this )?(?:doesn't|didn't) make (?:any )?sense(?: to me)?", "(?:went |goes |that went |that's )?(?:right |way )?over my head", "cheem", "(?:it|that|this)?(?: is|'s)? ?difficult (?:for me|to understand|to follow)", "(?:it's |that's )?(?:all )?(?:greek|chinese|gibberish) to me",
    `(?:it is |this is |the (?:answer|text|words?) (?:is|are) |the (?:answer|text)'s |sounds? )?(?:way |far |much |all |a bit |a little |bit |quite |just |so |very |really )*(?:too|so|very|bit|bit too|quite) (?:technical|complicated|hard|difficult|complex|scientific|confusing|advanced|academic|abstract|fancy|clever|deep)(?: (?:for (?:me|my \\w+)|to (?:understand|follow|read|get)|even for me|words?|language|english))*`,
    `(?:can (?:i|we) (?:have|get) )?(?:(?:${PUT}|use|speak|talk|try)(?: to me)? )?(?:${IT} )?(?:to me |for me )?(?:again )?(?:(?:but|in|with|using|the|a|some|only|use|more|much|very|really|way|bit|little|something) )*${EASY}(?: (?:and|easy|simple|plain|simpler|easier))*(?: (?:words?|terms|english|language|way|version|explanation|one|vocabulary|sentences?|talk|speech|manner))?(?: (?:again|for me|to me|to understand|to read|to follow))*`,
    `(?:${PUT} )?(?:${IT} )?(?:to me |for me )?(?:${VERY}simply|in (?:a )?${VERY}${EASY} way)`, `(?:dumb|break|water|tone|bring) (?:${IT} )?down(?: ${IT})?(?: (?:for|to) (?:me|us|\\w+ level|my level))?`, `simplify(?: ${IT})?`, 'eli ?(?:five|5)',
    `(?:(?:${PUT}|say|talk|speak) )?(?:${IT} )?(?:to me |for me )?(?:again )?(?:like|as if|as though|as|the way|how|so|so that|for|to|such that)(?: also| even)?(?: you(?:'d| would|'re| are| were)?)?(?: (?:do|explain|say|tell|talk|talking|speak|speaking|explaining|telling)(?: ${IT})?)?(?: (?:to|for|with))?(?: like)? ?(?:${SMALL}|${I_AM})(?: (?:would |can |could |will )?(?:understands?|gets?|follows?|also)(?: ${IT})?)?`,
    `(?:${PUT}|speak|talk)?(?: to me| ${IT})* ?(?:better|(?:more )?(?:clearly|plainly|slowly)|differently|(?:in )?(?:another|a different) way)`, "(?:hard|difficult|tough) (?:for me|to (?:understand|follow|get))", `what (?:does|did|is|do)(?: all)?(?: of)? (?:${IT}|you)(?: (?:even|actually|really))?(?: mean| say)? (?:in|for|to) (?:${EASY} (?:words?|terms|english|language)|${SMALL})`, "(?:i (?:have|'ve got|got) )?no (?:clue|idea) what (?:(?:you|that|this|it|any of (?:it|that|this)|all (?:of )?(?:that|this))(?:'re| are|'s)? ?(?:just |even )?(?:said|means?|meant|wrote|talking about|saying|about|is)?)",
    '(?:way )?too (?:much|many) (?:jargon|(?:big|technical|difficult|hard|fancy|long|foreign|complicated) (?:words?|terms|language))', 'big words', "you(?:'re| are) confusing me", `(?:${PUT} )?(?:${IT} )?(?:be |with )?(?:a (?:bit|little) )?(?:less|not so|more) (?:technical|complicated|difficult|complex|scientific|understandable|comprehensible|clear|academic)`, '(?:but |say it |explain it )?without (?:(?:all|the|any|so much|that) )*(?:jargon|(?:big|technical|difficult|hard|fancy) (?:words?|terms|language|stuff))', `(?:${PUT} )?(?:${IT} )?(?:to me )?in a way (?:that )?(?:i|we|people|anyone|even i|${SMALL}) (?:can |could |will |would |might )?(?:actually )?(?:understands?|gets?|follows?)(?: ${IT})?`, `(?:pretend|imagine|assume) (?:that )?${I_AM}`,
    '(?:so|so that) (?:even )?(?:i|we|anyone|everyone|people|my \\w+) (?:can |could |will )?(?:understands?|gets?|follows?)(?: it| that)?')],
  ['shorter', en(`(?:(?:the|this|that|your) (?:answer|text|message)(?:'s| is)? )?${VERY}(?:too|so|very|bit|much|quite|rather|way|pretty) (?:long|lengthy|wordy|verbose|long-winded|long winded)(?: (?:for me|to read|an answer|text|answer|for (?:this|the|my) (?:display|screen|glasses)|didn't read|while \\w+))*`, "(?:i(?:'m| am) )?not (?:gonna |going to )?read(?:ing)? (?:all )?(?:of )?(?:that|this|it)", `${VERY}(?:too|so|very) much for me(?: to read)?`, `(?:there's |there is |what )?(?:way |far |much |a bit )?(?:too|so|very) (?:much|many)(?: \\w+)? ?(?:text|words|to read|information|info|detail|details|writing|reading|letters|stuff)(?: to read)?`, "bit much(?: that| this)?",
    "(?:a |an )?(?:whole |entire |bloody |fucking |whole damn |massive |huge |great )*(?:book|novel|essay|bible|wall of text|lot of (?:text|words|reading|information)|(?:great )?deal (?:to read|of text)|lot to read|speech|lecture|encyclop\\w+)", "i (?:can't|cannot|(?:don't have|haven't got|have no|haven't) (?:the )?time to|won't|am not going to|'m not gonna|'m not going to) read (?:all )?(?:of )?(?:it|this|that|so much|all that)(?: text)?", "(?:i (?:have|got) )?no time (?:for|to read) (?:this|that|it|all that|all this)",
    `(?:(?:can (?:i|we) (?:have|get)|(?:is|do) (?:there|you have)|what(?:'s| is)|${PUT}|cut|show me) )?(?:${IT} )?(?:to me |for me )?(?:down )?(?:(?:a|an|the|just|but|again|only|something|some|try|bit|little|even|much|lot|more|be|very|real|super|way|to be|and|also) )*(?:shorter|short|brief|briefer|briefly|concise|concisely|compact|condensed|abridged|crisp|snappy|quick (?=version|answer|summary|one|recap|overview))(?: (?:version|answer|summary|one|form|text|explanation|recap|overview|sentences?|and (?:sweet|simple|crisp)|short))?(?: (?:of|for) ${IT})?`,
    `(?:what(?:'s| is) |(?:i )?(?:just |only )?(?:want|need|tell me|give me|show me|say|get|read me) )?(?:just |only )?(?:the )?(?:most important$|main|key|important|essential|most important|big|core|basic)(?: |$)(?:$|thing|things|point|points|part|parts|idea|ideas|bit|bits|stuff|facts?|message|takeaway|info|information|number|name|date|figure|price|answer)s?`, `(?:${PUT} )?(?:${IT} )?half (?:as long|the (?:length|size))`, "(?:what(?:'s| is) |tell me |show me )?(?:just |only )?(?:the )?(?:bottom line|gist(?: of (?:it|that|this))?|essence|essentials|result|number|answer|conclusion|headline|headlines|summary|takeaway|basics|short of it|highlights|(?:cliff'?s?|spark) ?notes|bare minimum)", "(?:a |quick |the )*(?:summary|recap)(?: of (?:it|that|this))?", 'tldr(?: version)?', 'in (?:a nutshell|brief|short|summary|essence)', 'long story short',
    `(?:summari[sz]e|sum|shorten|condense|compress|trim|squeeze|resume|abbreviate|cut|reduce|boil|recap|abridge|resum\\w*)(?: (?:up|down|short|short can))?(?: ${IT})?(?: (?:up|down|short|shorter))?(?: (?:for me|a bit|a little|a lot|some more))*(?: (?:to|in|into|down to|by) (?:${FEW}|half|the (?:main|key|important) \\w+|the essentials))?`,
    `(?:(?:${PUT}|say|answer)(?: me)? )?(?:${IT} )?(?:(?:for|to) me )?(?:again )?(?:in |to |into |with |using |use )?(?:like |maybe )?${FEW}(?: max(?:imum)?| or less| or so)?`, '(?:just |only )?(?:a )?(?:simple )?yes or no(?: answer)?', "(?:that's|it's|this is) (?:long|a lot|much)", 'you (?:talk|write|say|speak) (?:too|so|way too) much', `(?:${PUT} )?(?:the )?smaller text`, '(?:get|come|cut|skip|go) (?:straight |right )?to the (?:point|chase|end|important \\w+)', 'skip the (?:details?|rest|waffle|chatter|fluff)', "(?:with )?(?:(?:a )?(?:bit|lot|little) )?(?:less|fewer) (?:words|text|details?|information|talk|waffle|blah)", 'spare me the details?', 'actually one', 'cut short')],
  ['more', en(`(?:(?:can|could) you )?(?:(?:tell|show|give|teach) me |say |explain |know |hear |learn |read |see |write )?(?:(?:some|a|bit|little|lot|even|any|much|the) )*(?:more|further)(?: (?:detail|details|information|info|depth|context|background|stuff|on (?:it|that|this)|about (?:it|that|this|the subject|the topic)|than that))*`, `(?:elaborate|expand|go deeper|go into (?:more |greater )?(?:detail|depth)|carry on|keep going|go on|continue|dig deeper|flesh ${IT} out)(?: (?:on|into|with) ${IT})?(?: (?:a bit|please))?`, `(?:${PUT} )?(?:${IT} )?(?:in )?(?:(?:a|the|bit|little|much|more|greater) )*(?:longer|detailed|in detail|depth)(?: (?:version|answer|explanation|one))?`, "(?:way |much |a bit )?too (?:short|brief|vague)(?: for me)?", "(?:that )?(?:sounds |is )?interesting (?:tell me more|go on)")],
  ...[['mandarin', '(?:mandarin|chinese|putonghua)(?: chinese)?'], ['english', 'english']].map(([how, name]) =>
    [how, en(`(?:(?:can (?:i|we) (?:have|get|see|read)|i(?:'d)? (?:prefer|rather (?:have|read|see|hear)|understand)|(?:rather )?(?:read|see|have|hear)|${PUT}|translate|switch|change|show(?: me)?|speak|turn|use|answer|reply|rather read|rather have|what(?:'s| is))(?: me)? )?(?:${IT} )?(?:for me |to me )?(?:again )?(?:better |back )?(?:(?:but|in|into|to) )*${name}(?: (?:version|translation|better))?`)]),
];
// ---- the same in Chinese: nothing may be left of a part once the wish and the small words are taken out --------
const zh = (r) => new RegExp(r, 'gu');
const AGAIN_ZH = [
  ['wrong', zh('(?:你)?(?:是不是)?(?:听|理解|搞|弄)错|你?没(?:有)?听(?:清楚?|对|懂我)|(?:我)?(?:不是|没(?:有)?)(?:在)?(?:问|说)的?(?:这个|这些|这|那个)(?:问题)?|(?:我)?(?:问|说|讲)的不是(?:这个|这些|这|那个)(?:问题)?|不是我(?:要|想)?(?:问|说)的')],
  ['simply', zh('(?:完全|根本|还是|都|真的|实在|有点)*(?:看|听|读|搞|弄|理解|get)?(?:不|没有?)(?:太|是很|大|怎么|能|完全)?(?:看|听|读|搞|弄)?(?:懂|明白?|清楚|理解|get)(?:到|啊)?|(?:太|好|有点儿?|很|这么|过于)(?:难|复杂|深奥|深|专业|绕|抽象|学术|高深|technical|难懂|cheem)(?:懂|理解)?|[说讲]人话|(?:大)?白话(?:文)?|通俗(?:易懂)?|浅显|(?:更|再)?简单(?:一?[点些]儿?)?(?:明了|易懂)?|容易(?:一?[点些]儿?)?|(?<!看|听|不)好懂(?:一?[点些]儿?)?|(?:让|用|连)?(?:小学生|小孩子?|小朋友|孩子|老人|老人家|奶奶|外婆|外行|外行人|普通人|[三五六七八九十\\d]+岁(?:的)?(?:小孩|孩子|小朋友)?|我(?:妈|奶奶|外婆|爸))(?:都|也)?能?[听看]?得?[懂明]白?|(?:像|好像|就像|当)(?:你)?(?:是)?(?:在)?(?:跟|给|对|和|教)?(?:一?个)?(?:我(?:妈|奶奶|外婆|爸|女儿|儿子|孩子)?|小学生|小孩子?|小朋友|孩子|老人|外行|[三五六七八九十\\d]+岁(?:的)?(?:小孩|孩子|小朋友)?)(?:是)?(?:小孩子?|小学生|[三五六七八九十\\d]+岁)?|我?[三五六七八九十\\d]+岁的?(?:小孩|孩子|儿子|女儿|小朋友)|(?:讲|说|解释)?得?(?:明白|清楚)(?:一?[点些]儿?)|(?<!你)(?:[听看]得|能)懂|打个比方|换(?:个|种)(?:说法|方式|讲法)|simpler|simple|easier|easy|plain')],
  ['shorter', zh('谁(?:看|读)得(?:完|下去?)|(?:看|读)不(?:完|过来|下去)|太多(?:字|了|内容|文字)|(?:太|好|这么|那么|有点儿?|很)(?:长|啰嗦|罗嗦|多(?:的)?(?:字|内容|东西|文字)?)|(?:讲|说|挑|抓|捡|看|要|给)*重点|长话短说|(?:一|两|三|几)(?:两)?(?:句话?|个字)|(?:更|再)?简(?:短|洁|要|略|练|明)(?:一?[点些]儿?)?|(?:简单|快速)?(?:地|的)?(?:概括|总结|归纳)|缩[短写]|精简|浓缩|压缩|(?:更|再)?(?:短|少)(?:一?[点些]儿?)?|tldr|shorter|short|结论|摘要|大意|summary|summari[sz]e|cut|(?:别|不(?:用|要|必))(?:讲|说|写)?[那这]么多|(?:直接)?最?(?:重要|要紧|关键)的|告诉我(?:答案|结论|结果|重点)|[一二两三四五六七八九十\\d]+个?字(?:以内)?')],
  ['more', zh('(?:更|再)?(?:详细|具体|深入)(?:一?[点些]儿?)?|再?多(?:说|讲|告诉我|来|介绍|解释|写)(?:一?[点些]儿?)?|展开|继续|接着|往下|更多|还有(?:吗|呢)|太短|more|detail')],
  ['mandarin', zh('(?:中文|普通话|国语|汉语|华语|chinese)(?:版)?')], ['english', zh('(?:英文|英语|english)(?:版)?')],
];
const SMALL_ZH = /挑|清楚|字数|什么鬼|有没有|知道|这是?(?:什么|啥)|词语?|单词|语言|\b(?:i|lah|leh|lor|explain|say|tell|me|it|this|that|the|can|answer|text)\b|一样|不对|没(?:空|时间|耐心)|所以|因为|不好意思|对不起|抱歉|谢谢你?|麻烦你?|能不能|可不可以|可以|什么意思|的话|意思|说法|部分|版本|文字|内容|答案|回答|解释|翻译成?|转成|换成?|写成|改成?|sorry|please|can you|words?|ok(?:ay)?|for me|一[遍次下些点]|这[个些]|那个|刚才|刚刚|现在|真的|我们|直接|[我你它您这那个把给请帮让能会行要想用以说讲写看听读来再又重新就都也只是有在得地的了吧吗啊呀嘛哈哦噢啦哎诶嗯呢呗咯喽咧儿者嘞点些字话太好先版来成掉下一，\s]/gu;
const CHATTY = /^(?:(?:will|would|can|could) you|if you (?:can|could|please)|what (?:was i (?:going to )?(?:ask|say)(?:ing)?|did i want)|(?:what|huh|hm)(?: (?:the hell|did you say|are you on about|do you mean|does (?:that|this|it) (?:even )?mean|is (?:that|this|all (?:that|this))))?|(?:(?:can|could) you )?(?:possibly )?(?:say|repeat|tell me|explain)(?: (?:it|that|this|the same(?: thing)?))? ?(?:again)?|(?:i(?:'m| am) )?(?:so |very |really )?sorry(?: about (?:that|this|it))?|pardon(?: me)?|excuse me|wow|man|please|no|yes|yeah|ok(?:ay)?|oh|thanks?(?: you)?(?: (?:so |very )?much| a lot)?|cheers|love|mate|hey|hang on|wait|hold on|nope|nah|yep|so|well|a|uh|right|alright|good|great)$/;

// A part that asks or wants something of its own
const ASKS = /^(?:what|who|whom|whose|when|where|which|why|how|is|are|was|were|do|does|did|can|could|will|would|should|shall|may|has|have|am|if|tell|show|give|find|write|make|explain|set|start|open|add|put|translate|remind|remember|play|search|look|call|send|read|list|describe|compare|help|let|suggest|recommend|say|talk|name|calculate|count|check)\b|\b(?:(?:want|need)(?! to (?:see|read|focus|go|concentrate|drive|look|watch|think|work|cook|sleep|listen|run|get)\b)|wanna|said|says|told|tells|asked|asks|thinks|timer|alarm|list|steps?|apps?|calendar)\b/;
const ASKS_ZH = /什么|怎么|为何|如何|谁|哪(?!有.{0,2}这)|多少|几|多[久长远大高]|是不是|有没有|要不要|该不该|[吗么]$|告诉|帮我|给我|写[一个篇首封]|查|找|推荐|介绍|翻译|他说|她说|说了?算|计时|闹钟|分钟|清单|步骤|应用|日历|会议|(?:想|需)要|\bapps?\b|timer/u;
const asks = (p) => (HAN.test(p.s) ? ASKS_ZH.test(p.s) : ASKS.test(p.whole) || ASKS.test(p.s));
const LONGEST_TALE = 60;                    // characters: what is told besides the wish is short
const nothingLeft = (p, r) => { const less = p.s.replace(r, '\u0000'); return less !== p.s && !less.replaceAll('\u0000', '').replace(SMALL_ZH, '').trim(); };
const small = (p) => (HAN.test(p.s) ? !p.s.replace(SMALL_ZH, '').trim() : CHATTY.test(p.s) || CHATTY.test(p.whole));
const sortOf = (p, english, chinese) => (p.whole.length > 120 ? null : HAN.test(p.s) ? chinese.find(([, r]) => nothingLeft(p, r)) : english.find(([, r]) => r.test(p.s) || r.test(p.whole)))?.[0] ?? null;

/** Another way to say "shorter", "more simply" ...: 'shorter' | 'simply' | 'more' | 'mandarin' | 'english' | 'wrong', or null. Asked only when an answer is there. */
export function again(said, now) {
  if (summarizesOwn(said.raw)) return null;                             // new words are worked on, not the answer before
  if (now?.about || /\bno more\b/i.test(said.raw)) return null;                                            // "shorter" is then about the timer, the list ...
  let how = null, tale = false;
  for (const p of parts(said.raw)) {
    const is = sortOf(p, AGAIN_EN, AGAIN_ZH);
    if (is) { if (!(how && is === 'more')) how = is; }                    // of two, the last: "too long ... and I don't get it"
    else if (small(p)) continue;
    else if (asks(p) || p.s.length > LONGEST_TALE) return null;
    else tale = true;
  }
  if (how === 'more' && parts(said.raw).some((p) => ['never', 'nothing', 'accident'].includes(sortOf(p, LEAVE_EN, LEAVE_ZH)))) return null;      // "nothing, go on"
  return how === 'wrong' && tale ? null : how;                            // what was meant may be in there: putRight looks
}

/** A remark that wants nothing: after an answer it is about the answer, and not about what runs on behind it. */
const THANKS = '(?:(?:many )?thanks(?: a lot| so much)?|thank you(?: (?:so|very) much)?|cheers)';
export const REMARK = new RegExp(`^(?:(?:oh|ok|okay|no|nah|yeah|${THANKS})[,.!\\s]+)*(?:never ?mind|forget (?:it|that)|cancel that|scratch that|no thanks?(?: you)?|i['’]?m good|(?:that['’]?s )?enough|that['’]?s (?:all|it)|算了|不用了|不要了|没事了|够了)(?:[,.!\\s]+${THANKS})?[吧啦了]?[.!。！\\s]*$`, 'iu');
/** The same, but only what somebody says who has got what was asked for: right after a timer was set it runs on. */
export const ALL_SAID = new RegExp(`^(?:(?:oh|ok|okay|no|nah|yeah|great|perfect|${THANKS})[,.!\\s]+)*(?:never ?mind|that(?:'?s| is) (?:all|it))(?:[,.!\\s]+(?:for now|${THANKS}))*[.!\\s]*$`, 'i');
// ---- nothing is wanted ---------------------------------------------------------------------------
const THING = `(?:${IT}|(?:(?:the|this|my|that) )?(?:display|screen|lens|lenses|view|window|glasses|glass))`;
const PRESS = '(?:tap|touch|press|hit|push|click|bump|brush|activate|trigger|open|start|knock|pressing|touching|tapping)(?:ed|d|ped)?';
const AT = '(?: (?:it|this|that|you|on it|something|here|the (?:button|thing|glasses|screen|touchpad|side|frame|temple|wrong (?:thing|button)|pad)|my (?:glasses|ear|temple|frames?)))?';
const LEAVE_EN = [
  ['accident', en(`(?:i |we )?(?:(?:just|only|have|must have|must've|probably|might have|'ve) )*${PRESS}${AT} (?:by (?:accident|mistake)|accidentally|wrong(?:ly)?|unintentionally|in error)`, `(?:by|my) (?:accident|mistake)(?: i(?: have|'ve)? ${PRESS}${AT})?`, `(?:i |anyhow |i just |i must have |i have )*(?:accidentally|mistakenly|anyhow|unintentionally|accidental)(?: ${PRESS}${AT})?`, `(?:an |just an |a |just a )?(?:accident|mistake|mis-?tap|slip|wrong tap|wrong touch|wrong button)`, "(?:my|the) \\w+ (?:slipped|(?:touched|pressed|hit|bumped|tapped|brushed)(?: (?:it|that|this|the \\w+|against it))?)", `(?:i )?(?:just |only )*${PRESS} the wrong (?:thing|button|one|spot|place|side)`, "(?:i was |i'm |i am )?(?:just |only )*(?:scratching|fixing|adjusting|cleaning|moving|pushing|wiping|putting on|taking off) (?:up )?(?:my|the) (?:head|glasses|hair|ear|nose|face|frames?|lens(?:es)?|hat)",
    `(?:i )?(?:didn't|did not|don't|wasn't|not) (?:mean|meaning|want|trying|intend|meant|call|ask) (?:to|to (?:${PRESS}|do|ask|say|speak|talk|turn|wake|call|bother|disturb)(?: \\w+){0,3}|it|that|anything|you)`, "(?:i(?:'m| am| was)? ?)?(?:wasn't|was not|not|isn't|weren't|'m not) (?:(?:talking|speaking|asking|meant|calling) )?(?:to|with|for|at)? ?you", 'ignore (?:me|that|this|it)', "(?:don't|do not|never|pay no) (?:mind|attention to) me", '(?:please )?(?:disregard|pay no attention)(?: (?:that|it|this|me))?', '(?:i was |i\'m |i am )?(?:just |only )(?:checking|testing|playing|looking)(?: (?:around|the time|with (?:it|this)|at (?:it|this|the time)|it|this|something))?', '(?:it|this|that) (?:just )?(?:went|came|turned|started|switched|opened|popped|activated)(?: (?:on|up|itself))* (?:by itself|on its own|alone|itself)', 'false alarm', 'as you were', "(?:i )?(?:didn't|did not|wasn't) (?:ask|say|asking|saying) anything"),],
  ['nothing', en('(?:nothing|nothin|nuthin|nada)(?: (?:nothing|important|really|for you|to ask|to say|i need|needed|else|wrong|happened|much|special|serious))*', "(?:i )?(?:don't|do not) (?:have a question|have any questions?|want anything|need anything|need any help)", 'no questions?', "(?:i )?(?:forgot|forget|(?:don't|can't) remember) (?:my question|what i (?:wanted|was going|was about) to (?:ask|say)|what it was)")],
  ['never', en(`(?:never|nevar|na?ver) ?mind(?: (?:that|it|this|about (?:it|that)|me))?`, 'nvm', '(?:just )?forget(?: about)? (?:it|that|this|i (?:asked|said (?:anything|that|it))|what i (?:asked|said))', "(?:don't|do not) (?:bother|worry)(?: about (?:it|that|this)| answering| with (?:it|that))?", 'no (?:need|worries|matter)(?: (?:for (?:it|that)|to answer|to reply|to worry))?', "(?:i )?(?:don't|do not|no longer) (?:need|want)(?: to know| to see| to read)? (?:it|that|this|you|help|your help)", '(?:scratch|scrap|strike|cancel|skip|drop) (?:that|it|this)', 'cancel', "(?:it |that )?(?:doesn't|does not|don't) matter", '(?:i(?:\'ve| have)? )?changed my mind', 'on second thoughts? (?:no|never mind)')],
  ['weak', en("(?:it's |that's |it is |we're |i'm )?(?:all )?(?:okay|ok|fine|good|grand|sorted|settled|cool)", "(?:it )?(?:has |have |'s )?(?:already )?(?:settled|sorted|solved|resolved|saddle|fixed)(?: itself)?(?: out)?", "i(?:'ve| have)? (?:already )?(?:have|got|know|found|remember|remembered|figured|worked|sorted) (?:it|that)(?: out)?", "(?:i'll|i will|let me|i can|i'd rather) (?:just )?(?:google|look|check|figure|find|manage|ask|do|search|handle|sort)(?: (?:it|that|this|up|out|someone|somebody|else|for it|later|myself|on my phone))*", 'leave it(?: (?:be|alone|there))?', '(?:it\'s |that\'s )?(?:not (?:needed|important|necessary|now)|unimportant)', 'maybe later', 'another time', "(?:i(?:'m| am| have|'ve)? )?(?:done|finished|through)(?: (?:reading|with (?:it|this|that)))?", "(?:i |i've |i have )?(?:already )?(?:finish(?:ed)? )?(?:read|reading|seen)(?: (?:it|this|that|enough|everything|all of it))?", "that'?ll do(?: it)?", 'that will (?:do|be all)', '(?:that\'s |that is )?all(?: i (?:need|needed|wanted)(?: to know)?)?', "i(?:'m| am) good")],
  ['stop', en('off', '(?:you can |off you )go', "got (?:what|all|everything) i (?:need|needed|wanted)", '(?:no|not any) more(?: (?:of (?:this|that|it)|text|words))?', `stop(?: (?:it|that|this|there|stop|talking|reading|showing|everything|displaying|with (?:it|this|that)|showing me (?:this|that)|the (?:text|answer)))*`, `(?:i've had |i have |quite |more than |had )?enough(?: (?:enough|of (?:this|that|it)|information|info|for (?:me|today)|reading|text|thanks))*`, `(?:close|shut|hide|remove|clear|dismiss|exit|quit|end|kill|clean|blank|lose|minimi[sz]e|empty)(?: (?:up|down|off|out))?(?: ${THING})?(?: (?:up|down|off|away|out))?(?: (?:from|off|out of) (?:my|the) (?:display|screen|view|vision|sight|glasses|lens|lenses|face|eyes|way))?`, `(?:turn|switch|shut) (?:off ${THING}|${THING} off)`,
    `(?:take|put|get|move|throw|pull|swipe)(?: ${THING})? (?:away|off|down|out|outta|out of|from|aside|gone|back)(?: ${THING})?(?: (?:from|off|of|out of|outta) )?(?: ?(?:from |of |off )?(?:my|the) (?:face|eyes?|view|sight|way|screen|display|glasses|lens))?`, `get rid of ${THING}`, `make ${THING} (?:go away|disappear|vanish|go)`, `(?:i )?(?:don't|do not) (?:want|need) to (?:see|read) ${THING}`, 'go away', 'get lost', '(?:be )?(?:quiet|silent)', 'shut up', 'hush', "(?:go |get )?(?:back )?(?:to )?(?:the )?(?:home|start|first|main) screen")],
  ['thanks', /^(?:(?:oh|ok|okay|yeah|yes|no|right|great|perfect|cool|alright|ah|nice|lovely|brilliant|good|fine|many) )*(?:got it|gotcha|understood|i (?:understand|get it|see)(?: now)?|makes sense|that makes sense|good to know|thanks?(?: you)?(?: (?:so|very) much| a lot| a million| loads| for (?:that|the (?:help|info|information|answer|explanation)))?|cheers|ta|bye(?: bye)?|goodbye|see you|(?:that(?:'s| is|'s very| is very| was)|very) (?:helpful|useful|what i (?:needed|wanted)(?: to know)?))$/],
];
const LEAVE_ZH = [
  ['accident', zh('(?:一?不小心|无意中?|误)(?:就)?(?:点|按|碰|触|摸|撞|打开|启动|开)(?:到|着|了|开|的|错|倒)*|(?:按|点|碰|摸|触)错(?:了|的)?|手滑|(?:碰|按|点|摸)(?:着|到|倒)了?|不是故意|(?:我)?(?:不是|没(?:有)?)(?:在)?(?:要)?(?:跟|和|对|叫|喊|问|找|说)你(?:说话?|讲话?)?|别(?:理|管)我|不用(?:理|管)我|我没(?:有)?(?:在)?(?:说|讲)话|随便(?:点|按|碰|看|试|玩)+|[点按]着玩|怎么(?:自己|突然)?(?:开|亮|启动)了|(?:当|就当)我没(?:说|问)过?|anyhow press(?: only)?')],
  ['nothing', zh('没(?:有)?(?:什么|啥)?[得德]?(?:大)?[事势](?:儿|情)?|没(?:有)?(?:什么|啥)(?:问题|要问的)?|没有?问题(?!要)|没(?:有)?问题要问|(?:没有)+$|nothing')],
  ['never', zh('算(?:了|啦|$)|不(?:用|要|必|需要|想)(?:麻烦)?(?:问|回答|答|知道|管)?了|不问了|取消|无所谓|不重要|不用(?:麻烦|回答)|忘了?(?:我)?(?:刚才)?(?:要|想)?(?:问|说)(?:什么|啥)了?|别(?:问|管|麻烦)了?|never ?mind|cancel|forget it')],
  ['stop', zh('停(?:下来?|止|住|掉)?|够了|关(?:掉|闭|上|了)*|close|stop|clear|enough|清(?:屏|掉|除|空|理|干净)?|拿(?:开|走|掉)|收(?:起来|掉|起|走|了)|(?:别|不(?:用|要|想))再?(?:显示|说|讲|念|看|放)(?:了|下去)*|消失|隐藏|去掉|移(?:开|除|走)|撤(?:掉|了|走)|退出去?|闭嘴|退下|安静|不看了|别?挡(?:着|住|到)?(?:我|的|视线|眼睛|路)+|回(?:到)?(?:主页|首页|主屏幕?)')],
  ['weak', zh('(?:看|读|用|听)(?:完|好|过)了|(?:行|好|得|可以|成|对)了|没关系|就这样|不(?:需要|用|必)|改天|下次|(?:已经)?(?:搞定|解决|想起来|找到|弄好)了|我自己(?:来|查|找|看|想)')],
  ['thanks', zh('(?:我)?(?:知道|明白|懂|了解|清楚|看到|收到|get)(?:到)?了?|谢谢|多谢|感谢|谢啦|谢了|拜拜|再见|thanks?(?: you)?|要得')],
];
const SMALL_LEAVE = /手指?|袖子|头发|这?[一]?段|屏幕|画面|眼镜|页面|眼前|前面|文字|本来|全部看|(?:我)?(?:本来|刚)?(?:想|要)问(?:那个|个|的|一下)?/gu;
const ONLY_ASKED = /^(?:i (?:was|am|'m) (?:just )?(?:going|about) to (?:ask|say)(?: (?:you )?(?:something|that))?|i (?:wanted|was) to ask(?: (?:you )?something)?|i have pressed|it's nothing)$/;
const HERE = /\bthat was (?:just |only )?(?:me|my \w+)$|\bi (?:just |only )?(?:touched|pressed|tapped|bumped|hit) (?:it|that|something|my \w+|the \w+)\b|\b(?:i was|i'm|i am) (?:just )?(?:talking|speaking|chatting) (?:to|with) (?!you\b)/;                 // "sorry, I was talking with my friend"
// "close the app", "go back": the display goes to the first screen. Nothing is stopped or deleted, so no tap is asked
const AWAY = /^(?:(?:close|shut|exit|quit|leave|hide|dismiss|get out of)(?: down)? (?:the|this|that|my) (app|list|quiz|screen|display)|go back)$/;
const ZH_AWAY = /^(?:(?:关闭|关掉|关了|退出|收起)(?:这个)?(应用|清单|列表|测验|问答|屏幕)|把(?:这个)?(应用|清单|列表|测验|问答)(?:关掉|关闭|关了|收起来)|返回)$/u;
function away(said, now) {
  const got = said.s.match(said.zh ? ZH_AWAY : AWAY), kind = now?.about?.kind, what = got?.[1] ?? got?.[2];
  // an open app and the steps have their own words for this; with nothing there it is for the model
  if (!got || (kind && !['list', 'timer', 'quiz'].includes(kind)) || (!kind && (!now?.has?.length || (!what && now.last?.answered)))) return null;
  const list = /^(?:list|清单|列表)$/.test(what ?? '') || (!what && kind === 'list');
  return { sure: true, leave: true, reply: said.zh ? (list ? '好的，清单还在。' : '好的。') : list ? 'OK. The list is still there.' : 'OK.' };
}
/** "Forget what I asked", also "no, sorry, forget what I said" and "算了，忘掉刚才的问题", is an order to forget and no "never mind": the
 *  conversation goes (features/touch.mjs). "What I just said" is not here: right after a note was kept, that note is meant (features/kept.mjs). */
const FORGETS = en("(?:forget(?: about)?|delete|erase|clear|wipe) (?:what i(?: have|'ve)?(?: said|(?: just)? (?:asked|told you))(?: earlier| before)?|(?:that|the|this) question|(?:that )?i(?: just)? (?:said|asked) (?:that|it)|(?:all )?(?:of )?my (?:last )?questions?|the last question)");
const FORGETS_ZH = /^(?:(?:忘掉|[删刪]掉|[删刪]除|清除)(?:我)?(?:的)?(?:[刚剛]才|[刚剛]{2})?(?:的)?(?:所有|全部)?(?:的)?(?:[那这這][个個])?[问問][题題]|(?:忘掉|忘[记記]|忘了)(?:我)?(?:[刚剛]才|[刚剛]{2})(?:[问問]的(?:[问問][题題]|[话話])?|的[问問][题題])|(?:忘掉|忘[记記]|忘了)我[说說](?:[过過])?的(?:[话話])?|把(?:我(?:[刚剛]才|[刚剛]{2})?[说說问問](?:[过過])?的(?:[话話]|[问問][题題])?|(?:[刚剛]才|[刚剛]{2})的[问問][题題]|我的[问問][题題])(?:都|全)?(?:忘掉|忘了|忘[记記]|[删刪]掉|[删刪]除|[删刪]了))$/u;
export function forgetsAsked(text) {
  let found = false;
  for (const p of parts(loosen(text).text)) {                             // without "actually," and the like in front
    if (HAN.test(p.s) ? FORGETS_ZH.test(p.s) : FORGETS.test(p.s) || FORGETS.test(p.whole)) found = true;
    else if (!small(p) && !sortOf(p, LEAVE_EN, LEAVE_ZH)) return false;      // "forget what I said, I meant Paris"
  }
  return found;
}
export function means(said, now) {
  const shut = away(said, now);
  if (shut) return shut;
  // "forget what I said" is done by features/touch.mjs: "OK." alone would leave it with the model
  if (forgetsAsked(said.raw)) return null;
  // "remove it from my computer" is not about the display
  if (/\bfrom (?:my|the|this) (?:computer|pc|mac|laptop|phone)\b/i.test(said.raw)) return null;
  // with nothing there "I changed my mind" is told to the model
  if (!now?.about?.kind && !now?.has?.length && !now?.last && /^(?:i(?:'ve| have)? )?changed my mind[.!]*$/i.test(said.raw.trim())) return null;
  const all = parts(said.raw.replace(/\bpeace and quiet\b/gi, 'peace')), found = new Set();      // not told to be quiet
  // after an answer, "never mind" is about the answer, whatever timer waits behind it
  const about = now?.last?.answered && [undefined, 'timer'].includes(now.about?.kind) && REMARK.test(said.raw.trim()) ? null : now?.about;
  let tale = false, asked = false;
  if (/^(?:ok(?:ay)?|fine|good|great|cool|right|all right)$/.test(said.s) || /没事儿?[吧吗]/u.test(said.raw)) return null;                       // "okay" may be the answer to what the model asked
  for (const p of all) {
    const less = HAN.test(p.s) ? { ...p, s: p.s.replace(SMALL_LEAVE, '') } : p, is = sortOf(p, LEAVE_EN, LEAVE_ZH) ?? (less.s ? sortOf(less, LEAVE_EN, LEAVE_ZH) : null);
    if (is) found.add(is);
    else if (!less.s || small(less) || ONLY_ASKED.test(p.whole)) continue;
    else if (asks(p) || p.s.length > LONGEST_TALE) asked = true;
    else tale = true;
  }
  if (HERE.test(said.raw.toLowerCase().replace(/[.!\s]+$/, '')) && /sorry|oops|excuse/i.test(said.raw)) found.add('accident');
  if (asked && !(found.has('accident') && !/\?|？/.test(said.raw) && all.length > 1 && !all.some((p) => /^(?:what|who|when|where|which|why|how)\b/.test(p.s) || ASKS_ZH.test(p.s)))) return null;
  const has = (...kinds) => kinds.some((k) => found.has(k));
  // "remove it from my computer" is about CanUEven, not about what is on the display
  if (/\bfrom (?:my |this |the )?(?:computer|laptop|pc|mac|phone)\b/i.test(said.raw) && !has('accident')) return null;
  // with nothing on the display "forget it" is an ordinary sentence, as it was (features/photo.mjs, kept.mjs)
  if (!about && all.every((p) => /^(?:please |just |oh |ok |okay )?(?:forget(?: about)? (?:it|that|this)|忘[掉了]?它?[吧啦]?)(?: please)?$/u.test(p.s))) return null;
  // "can you put that down", with nothing on the display, asks for it to be written down: a bare "OK." would sound as if it were
  if (!about && /\bput (?:that|it|this) down\b/i.test(said.raw)) return null;
  const clear = has('accident') || (has('nothing') && about?.kind !== 'app' && !tale);
  // with a tool on the display the others know what "stop" and "never mind" are for, and so when a timer was only just asked for
  const leave = about || (now?.last?.timers && !now.last.ordered && !has('stop')) ? clear : clear || has('nothing', 'never', 'stop') || (!tale && (has('weak') || (has('thanks') && now?.last?.answered)));
  // a timer and steps have their own words for "I don't want it": they stop
  // timers kept from before Work IQ went off are only counted here: a bare stop is the page's to carry out
  const bare = said.raw.trim().match(/^(?:(?:stop|turn it off)( everything)?|stop it|停止|停下)[.!。！]*$/iu);
  if (leave && bare && now?.older?.timers && !(now.timers ?? []).length) return { sure: true, tool: { kind: 'timer', do: 'stop', ...(bare[1] ? { all: true } : {}) }, reply: said.zh ? '（在眼镜上打开）' : '(Opens on the glasses.)' };
  return leave && !['timer', 'steps'].includes(about?.kind) ? { leave: true, reply: isChinese(said.raw) || said.zh ? '好的。' : 'OK.' } : null;
}

// ---- "No no, the one with the kangaroos, Australia" ---------------------------------------------
const MISHEARD = /\b(?:mishear|misheard|misunderst\w+|misspoke|mispronounc\w*|you (?:\w+ )?(?:heard|hear|got|get) (?:me |it |that )?wrong|(?:my|the) (?:pronunciation|pronounce|accent|english)|said it wrong|my (?:mistake|bad|fault)|not what i (?:said|asked|meant))\b/;
const I_SAID = /^(?:.*\b)?(?:i|we)(?= |'m) ?(?:(?:actually|really|clearly|just|have|had|did) )*(?:said|say|mean|meant|asked|want(?:ed)?|(?:was|am|'m) (?:asking|talking|saying|thinking))(?: to (?:ask|say|know))?(?: (?:about|of|for|the word))? (.+)$|^(?:.*\b)?(?:my|the) question (?:was|is)(?: about)? (.+)$/;
const NOT_A_NAME = /^(?:oops|whoops|ah|oh|hey|hmm?|no|nah|naw|nope|not|sorry|pardon|please|wrong|wait|yes|ok|okay|i|you|we|it|it's|that|that's|this|he|she|they|my|with|the|a|an|for|from|because|and|or|so|to|in|on|there|here)\b/;
const trimmed = (s) => s.replace(/^(?:the )?(?:(?:word|country|city|number|name) )?/, '').replace(/ (?:with|the (?:one|country|city|place|kangaroo)|down under|like in|as in|where|which)\b.*$/, '').replace(new RegExp(`${TRAIL}$`), '').trim();

/** "No, I said Australia" in other words: the question as it was meant, or ''. was: the question as it was heard. */
export function putRight(said, was) {
  if (HAN.test(said.raw)) return zhRight(said, was);
  if (said.raw.length > 200) return '';
  const all = String(said.raw).replace(/[’‘]/g, "'").split(/[.,;:!?…—]+|\s-+\s/).map((s) => s.trim()).filter(Boolean), low = all.map((s) => s.toLowerCase());
  if (low.some((s) => ['never', 'nothing', 'stop'].includes(sortOf({ s: loosen(s).s, whole: s }, LEAVE_EN, [])))) return '';
  const same = (i, part) => { const at = low[i].lastIndexOf(part); return at < 0 ? part : all[i].slice(at, at + part.length); };   // as it was written: "Australia"
  const no = /^(?:(?:oh|sorry|uh|um|well|wait) )*(?:no|nah|naw|nope|wrong)\b/.test(low[0]), misheard = low.some((s) => MISHEARD.test(s));
  const after = low.findIndex((s, i) => i && /^no\b/.test(s) && holds(was, low[i - 1])) > 0;         // "Austria? No, Australia"
  let wrong = '', meant = '', other = '', whole = '';
  low.forEach((s, i) => {
    const not = s.match(/^(.*?)\bnot (.+)$/), told = (not ? not[1].trim() : s).match(I_SAID), word = trimmed(told?.slice(1).find(Boolean) ?? '');
    if (not && !wrong && holds(was, trimmed(not[2]))) { wrong = trimmed(not[2]); if (not[1].trim()) other ||= same(i, trimmed(word || not[1].trim())); }
    if (word && !meant && !/^(?:that|this|it|yes|no|so|what|a lot|hello|(?:it|that|this) wrong|(?:other|different|second)(?: one)?|one)$/.test(word)) meant = same(i, word);
    const plain = trimmed(s.replace(/^(?:(?:no|nah|naw|nope|but|and|oh|sorry|it's|it is|it was|it should be|should be) )+/, ''));
    if (!not && !told && !MISHEARD.test(s) && plain && !NOT_A_NAME.test(plain) && plain.split(' ').length <= 5) other = other && holds(other, plain) ? other : closest(was, [other, same(i, plain)]);
    if ((misheard || (no && i && alike(s, was) >= 0.7)) && !MISHEARD.test(s) && /^(?:what|who|when|where|which|why|how|is|are|does|do|did|can)\b.* .* /.test(s)) whole = all[i];
  });
  if (whole) return `${whole[0].toUpperCase()}${whole.slice(1)}?`;
  const right = meant || other;
  if (!right) return '';
  const placed = (...tries) => tries.map((t) => correction(t, was)).find((q) => q && !q.includes('(I said: ')) ?? '';      // a place for it was found in the question
  if (wrong) return placed(`not ${wrong}, ${right}`, `not ${wrong}, ${lastName(right)}`);
  // a question in it, or neither "no" nor "I meant": then it is a sentence of its own
  if (low.some((s) => /^(?:what|who|when|where|which|why|how|is|are|does|do|did|can)\b/.test(s))) return '';
  if (misheard) return placed(`No, I said ${right}`) || (meant ? correction(`No, I said ${meant}`, was) ?? '' : '');    // else the model is told both
  if (meant) return placed(/\bi(?:'m| am| was)? (?:mean|meant|asking)\b|question (?:was|is)|(?:asking|asked) about/.test(low.join(' ')) || no || after ? `No, I said ${meant}` : `I said ${meant}`);
  return no || after ? placed(`No, ${right}`) : '';
}
const holds = (text, part) => Boolean(part) && correction(`not ${part}, xyz`, text) !== null;
const lastName = (s) => s.split(' ').at(-1);
/** Of two, the one that can stand in the question: the one a correction finds a place for. */
const closest = (was, [a, b]) => (a && correction(`No, ${a}`, was) ? a : a && !correction(`No, ${b}`, was) ? a : b);

const N = '[零一二两三四五六七八九十百千\\d]+', ONE_NUMBER = new RegExp(`^${N}$`, 'u'), SUM = new RegExp(`(${N})\\s*([加减乘除+x×*/-](?:以|上|去)?)\\s*(${N})`, 'u');
const ZH_CUE = /^不+[，,]|听成|^(?:就|应该)?是(?=.*[加减乘除])|不是|不对|我(?:刚才|刚刚|刚|想)?[说讲问]的?(?:其实)?是|我是[说讲问]|[听说搞弄讲]错|错了|没[有]?说清|发音|口音/u;
const value = (n) => (/^\d+$/.test(n) ? Number(n) : zhNumber(n));
function zhRight(said, was) {
  const s = loosen(said.raw).s, w = loosen(was).s;
  if (!ZH_CUE.test(s) || s.length > 60) return '';
  const tidy = (x) => x?.replace(/^(?:我(?:刚才|刚刚)?(?:[说讲问]的?|想?要的?)|的|第.{1,2}个?数字?)?是?|(?:[哦啊呀啦嘛哈吧呢的]|那个|而已)+$/gu, '').trim();
  const bits = s.split(/[，。！？、,.!?]+/u).map((b) => b.trim()).filter(Boolean);
  let wrong = '', right = '', sure = /^(?:就|应该)?是/u.test(bits[0]);
  for (const bit of bits) {
    const not = (bit.match(/^(.*?)不是(.+?)(?:而?是(.+))?$/u) ?? bit.match(/^(?:你)?()听成(.+?)了?$/u)), told = bit.match(/我(?:刚才|刚刚|刚|想)?(?:[说讲问]的?(?:其实)?是|是[说讲问]|[说讲问]的(?=[\d一二三四五六七八九十]))(?:的是)?(.+)$/u);
    if (told) { right = tidy(told[1].replace(/不是.*$/u, '')) || right; sure = true; }
    if (not) { wrong ||= tidy(not[2]); right ||= tidy(not[3]) || tidy(not[1]); } else if (!told && !right && !/错|不对|不是|清楚|抱歉|口音|发音/u.test(bit) && bit.length <= 12) right = tidy(bit);
  }
  const known = wrong && (w.includes(wrong) || [...w.matchAll(new RegExp(N, 'gu'))].some((m) => ONE_NUMBER.test(wrong) && value(m[0]) === value(wrong)));
  // "六分钟，错了，七分钟" puts itself right, and not the question before it
  if (!sure && known && (ASKS_ZH.test(s.replace(/计时|分钟/gu, '')) || !/不是|听成/.test(bits.slice(0, 3).join('')))) return '';
  if (!known && !sure && !/^(?:不|.{0,4}错|抱歉)/u.test(bits[0])) return '';
  // the sum said again takes the place of the sum: "不是三十，五十加十五"
  const old = w.match(SUM), sum = [...s.matchAll(new RegExp(SUM, 'gu'))].filter((m) => m[0] !== old?.[0]).at(-1);
  if (old && sum) return was.replace(new RegExp(SUM, 'u'), () => `${unstuttered(sum[1], old[1])}${sum[2]}${sum[3]}`);
  if (!right || right === wrong || /^(?:这个?|那个?|这样)$/u.test(right)) return '';
  if (sure && /什么|怎么|为什么|[谁哪几]|多少/u.test(right) && right.length >= 5) return right;
  if (known && ONE_NUMBER.test(wrong) && ONE_NUMBER.test(right)) return was.replace(new RegExp(N, 'gu'), (n) => (value(n) === value(wrong) ? right : n));
  const placed = known ? correction(`不是${wrong}，是${right}`, was) : sure || (ONE_NUMBER.test(right) && /[说听讲]错|错了/u.test(s)) ? correction(`不对，我说的是${right}`, was) : '';
  return placed && !placed.includes('（我说的是') ? placed : '';
}
/** "五十，五十加十五" is heard as 550加15 or 5050加15: the number said twice, when the old one had two digits. */
const unstuttered = (n, old) => { const long = /^\d{2,}$/.test(old) ? old.length : 2, end = n.slice(-long); return /^\d+$/.test(n) && n.length > long && end.startsWith(n.slice(0, -long)) ? end : n; };
