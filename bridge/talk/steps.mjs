// While a step is on the display people say how far they are and where they want to go: "right, that's in, what
// now?", "hang on, go back one", "刚才那步再说一遍". And before that, that they want to be led through something:
// "I've never ironed a shirt, take me through it one bit at a time". A question about the step stays one.
//
// Read a piece at a time (between commas). A move is a word that names it with only small words around it: "take me
// on down to number four" is one, "how long does number four take" is not, for "how long" is no small word.
import { loosen } from './words.mjs';
import { NUMBER, number, zhNumber, simplified } from '../features/said.mjs';

const only = (list, flags = 'i') => new RegExp(`^(?:${list})$`, flags);
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
const ORD = `${ORDINALS.join('|')}|\\d{1,2}(?:st|nd|rd|th)|(?:very )?last|final`, STEP = '(?:steps?|stage|part|bit|thing|instruction|number|one)';
const nth = (s) => (/last|final/.test(s) ? 'last' : parseInt(s, 10) || ORDINALS.indexOf(s) + 1);
const THESE = '(?:steps?|instructions?|walk-?through|guide|recipe|tutorial|lesson|procedure|directions)';
const DOING = '(?:cooking|baking|doing|making|reading|learning|working)';

// ---- on to another step: English --------------------------------------------------------
const SMALL = only("an?|the|this|that|it|me|us|my|i|we|you|to|of|on|at|in|with|and|then|so|just|now|only|again|please|go|going|get|take|bring|show|see|look|let|let's|have|give|tell|read|say|says|said|does|did|was|were|skip|jump|move|hop|head|switch|come|turn|scroll|flip|return|repeat|open|want|need|like|over|up|down|through|straight|right|directly|ahead|forward|here|there|steps?|stage|part|bit|thing|page|instruction|number|one|once|more|time|what|what's|whats|what'd|what're|is|comes?|do|should|quick(?:ly)?|real|actually|instead|la|lah|leh|can|or|not|for|be");
const ASKS = /^(?:how|why|which|when|where|who|is|are|am|do|does|did|was|were|has|have (?:i|we)|should|shall|will|would (?:it|that|this)|can (?:i|we|it|this|that|you use)|could (?:i|we|it)|may i|what|what's|if)\b/;
const small = (s) => s.split(/\s+/).filter(Boolean).every((w) => SMALL.test(w));
const around = (s, core) => { const m = s.match(core); return m && small(`${s.slice(0, m.index)} ${s.slice(m.index + m[0].length)}`) ? m : null; };
const NEXT = only(`(?:keep|get) (?:going|moving|it (?:going|coming))|(?:go|move|moving|carry|carrying|press|going) (?:on|ahead|forward)(?: (?:then|to the next.*|with it))?|proceed|continue|continuing|advance|onwards?|forward|let's go(?: on)?|(?:i'm |we're )?ready(?: (?:for (?:the )?(?:next|more)(?: ${STEP})?|to (?:go|move) on))?|(?:and )?(?:then|now) what|(?:so )?what now|and (?:then|after that)|after that|what (?:else )?comes (?:next|after(?: (?:this|that))?)|what(?:'s| is) (?:after|following) (?:this|that)(?: ${STEP})?|skip (?:it|(?:this|that)(?: ${STEP})?)|on (?:we|you) go|hit me|fire away`);
const DONE = only(`(?:(?:that|this|it|everything|that one|this one|this ${STEP}|that ${STEP})(?:'s| is| has been)|they're|they are|i'm|i am|we're|we are|i've|i have|we've|we have|i|we)?(?: (?:all|now|just|already|finally))* ?(?:done|finished|sorted|completed?|got|did|made|ready)(?: (?:it|that|this|so|them|with (?:that|(?:this|that) ${STEP})|(?:that|this) ${STEP}))?(?: (?:all|now|already|too))*|(?:that|this|it|they|everything)(?:'s| is|'re| are)(?: all)? (?:in|on)|(?:the )?[a-z]+(?: [a-z]+)?(?:'s| is| are) (?:all )?(?:in|done|ready|finished)|all (?:set|good|done|sorted)|good to go|(?:job|task) done|nailed it|check`);
const SAY = '(?:say|show|read|repeat|tell|give|see|have|go over|run (?:through|by)|hear)', OBJ = '(?:it|that|this|(?:the|this|that|same|current|the same|the current) (?:step|one|bit|part|last bit|instruction)|what (?:it|you) said)';
const SHOW = only(`(?:${SAY}(?: me| us)?(?: ${OBJ})?(?: (?:to|for) (?:me|us))? )?(?:again|once (?:more|again)|(?:one more|another|a second) time)(?: ${OBJ}| to me)?(?: la| lah| leh)?|(?:mind )?repeat(?:ing)?(?: ${OBJ})?(?: (?:to|for) (?:me|us))?(?: again| once(?: more)?)?|(?:show |see |give )?(?:me )?(?:this|the current|the same|same|current) (?:step|one)(?: again)?|(?:the|this|same) (?:step|one|thing) again|what (?:was|is) (?:that|this|it|the step)(?: again| now)?|what(?:'d| did| does|'s| do| was)? (?:it|it's|you|that|the step)(?: just)? (?:say|said|saying|tell me)(?: again| now| to do(?: now| again)?)?|what(?:'s| is| was)? (?:it |that )?(?:i |we )?(?:have to|had to|have|need to|needed to|was supposed to|was meant to|should) (?:be )?do(?:ing)?(?: again| now| here)?|what (?:am|are|was|were) (?:i|we) (?:supposed to|meant to|to) (?:be )?do(?:ing)?(?: again| now| here)?|what(?:'s| is) (?:the|this|the current|my) step(?: again)?|(?:what|which) step (?:am i|are we|is this|was i|were we)(?: (?:on|at))?|where (?:was i|were we|am i|are we)(?: again)?|come again|say what`);
const LOST = only("what|sorry|pardon(?: me)?|excuse me|huh|eh|(?:i |we )?(?:didn't|did not|couldn't|could not|haven't)(?: quite| really| fully)? (?:catch|caught|get|got|hear|heard|follow|read|see)(?: (?:it|that|this|any of (?:it|that)|all of (?:it|that)|(?:it|that|this) (?:to the end|properly)|the (?:end|last bit|last part)(?: of (?:it|that))?|you))?|(?:i |we )?(?:just )?missed (?:it|that|this)|(?:i |we )?(?:just )?(?:got distracted|wasn't (?:listening|looking)|forgot|lost (?:it|track|my place))(?: (?:it|that|what it said|the step))?");
const NOW = only('what (?:do|should|must|shall) (?:i|we)(?: have to| need to)? do(?: now| here)?');
const OVER = only('(?:(?:go |take (?:me |it |us )?|start |let\'s |back |all |right |straight |begin |over |again )+)?(?:over from|to|from|at) (?:the )?(?:very )?(?:start|beginning|top|scratch)(?: again)?|start(?:ing)? (?:all )?(?:over|again)(?: again)?|begin again|restart|(?:from )?the (?:top|beginning)');
const STOP = only(`(?:stop|end|quit|exit|close|shut|cancel|leave|drop|hide|clear|dismiss|discontinue|kill|scrap|ditch|bin|abandon|forget|remove|finish|(?:put|take|turn|switch) (?:away|off|down)|get rid of|get out of|i(?:'m| am)? quit)(?: with)?(?: (?:it|this|these|that|them|all this|all that|this one|here|there|(?:the |my |this |these |those |all the )?(?:rest of the )?${THESE}|${DOING}(?: this| it)?))?(?: (?:down|off|away|up|here|there|now|at that|already|entirely|completely|for (?:now|today)))*|(?:stop|quit) (?:showing|giving|telling)(?: me| us)? (?:it|this|these|that|the ${THESE})|(?:put|take|turn|switch|shut|pack) (?:it|this|these|that|the ${THESE}) (?:away|off|down|in|up)`
  + `|(?:(?:i'm |i am |we're |we are |i've |i |we )?(?:just |so |really )*(?:done|finished|tired|sick|bored|fed up|over|had enough|enough|no more)(?: (?:with|of))?) (?:it|this|these|all this|here|(?:the |these |this |my )?${THESE}|${DOING}(?: this| it)?|the whole thing)(?: (?:now|already|today|anymore|any more|for (?:now|today)))*|(?:that's |that is |that will be |that'll be |this is |it's )?(?:enough|all|plenty|more than enough)(?: (?:for (?:now|today|me|tonight)|i need|already|now|here|of (?:this|that|it)|thanks?))*|that's it for (?:now|today|tonight)|(?:the )?${THESE} (?:are|is) enough|(?:i'm |i am |i've )?had enough|no more|i give up|giving up|never ?mind|i'm out|i'm off|not now|(?:some |an)other (?:time|day)|call it (?:a day|quits)|(?:i'm |we're |i am |we are )?not (?:doing|making|cooking|going on with) (?:this|it|that)(?: (?:anymore|any more|now|today|after all))*`);
const LEAVE = only("that(?:'ll| will) (?:do|be (?:it|fine|enough))(?: (?:me|for (?:now|today|me)))?|(?:i|we)(?: think| guess)?(?: i| we)? ?(?:can|could|'ll|will) (?:just )?(?:manage|handle|do|take|finish|figure|work)(?: (?:it|this|the rest|out|things))*(?: (?:now|on my own|on our own|myself|ourselves|from here|by myself|alone|without (?:it|this|you|help)))+|(?:i |we )?(?:already )?(?:know|remember|got|have got|'ve got|i've got|can do)(?: how to do)? (?:the rest|it from here|this from here|the others)(?: (?:already|myself|now|of it))*|the rest i (?:know|can do|remember)(?: (?:already|myself|now))*|(?:i |we )?(?:don't|do not|won't|no longer) (?:want|need|wanna|feel like|care for)(?: to)?(?: (?:see|do|cook|make|bake|continue|go on|carry on|read|look at|hear|know|finish))?(?: (?:this|these|it|that|them|any more|the rest|(?:the |these |any |any more )?" + `${THESE}|your help))?(?: (?:anymore|any more|already|any longer|now|today|again|of (?:this|it|the ${THESE})))*|(?:i |we )?(?:can't|cannot|can not) be (?:bothered|arsed|fussed|asked)(?: (?:with|to do) (?:this|it|that))?(?: (?:anymore|any more|now|today))?`);
const START = /^(?:(?:wait|hang on|hold on|hold up|no|nah|nope|yes|yeah|yep|yup|okay|ok|right|alright|alrighty|cool|great|good|nice|perfect|lovely|thanks|thank you|one (?:sec(?:ond)?|moment|minute)|(?:just )?a (?:sec(?:ond)?|moment|minute)|sorry|so|and|then|now|well|um|just|how about|(?:you|we) (?:can|may)|i think|i guess|i said|let me)\b[\s,]*)+/;

/** One piece as a move: { do, by, to, weak }. weak: said by the way ("that's done"), another piece may say more. */
function enMove(piece) {
  let s = loosen(piece).s.replace(/\s+/g, ' ');
  const begins = piece.trim().toLowerCase(), may = /\b(?:can|could|may|might) (?:i|we)\b/.test(begins.slice(0, 24));
  const one = (t) => {
    if (OVER.test(t)) return { do: 'go', to: 1 };
    if (/^(?:(?:go|skip|jump|move|get|take me|bring me|right|straight) )*to the (?:very )?end$/.test(t)) return { do: 'go', to: 'last' };
    if (STOP.test(t)) return may && !new RegExp(THESE).test(t) ? null : { do: 'stop' };           // "can I leave it?" is about the pan
    if (/^(?:that|skip) (?:step|one)$/.test(t) && may) return null;
    if (NEXT.test(t)) return may && /^skip/.test(t) ? null : { do: 'go', by: 1 };                   // and so is "can I skip this one?"
    if (NOW.test(t)) return { do: 'show', vague: true, weak: true };
    if (SHOW.test(t)) return { do: 'show' };
    if (DONE.test(t)) return { do: 'go', by: 1, weak: true, done: true };
    if (LEAVE.test(t)) return { do: 'stop', weak: true };
    if (LOST.test(t)) return { do: 'show', weak: true, vague: true };
    if (/^(?:how|why|which|when|where|who|is|are|am|do|does|did|was|were|have|should|shall|not|for)\b|\bi need for\b/.test(t)) return null;
    let m = around(t, new RegExp(`\\b(?:step|number|part|stage)(?: (?:number|no\\.?))? (${NUMBER})\\b(?! (?:hours?|min|sec|times?)\\w*)`));
    if (m && !/^an?$/.test(m[1])) return { do: 'go', to: number(m[1]) };
    m = t.match(new RegExp(`^(?:(?:go|skip|jump|move|get) )?(?:back|ahead|forward|on)(?: by)? (${NUMBER})(?: steps?)?$`)) ?? t.match(new RegExp(`^(${NUMBER}) (?:steps? )?(?:back|ahead|forward)$`));
    if (m && number(m[1]) > 1) return { do: 'go', by: /back/.test(t) ? -number(m[1]) : number(m[1]) };
    if (/\b(?:back|before|was|did)\b/.test(t) && around(t.replace(/\bback\b/, ''), /\b(?:last|latest) (?:one|step|bit|part|thing)(?: before(?: (?:this|that|it))?)?\b/) && !/\bvery last\b/.test(t)) return { do: 'go', by: -1 };
    m = around(t, new RegExp(`\\b(${ORD})(?: ${STEP}\\b|$)`));
    if (m && /\b(?:the|step|one)\b/.test(t)) return { do: 'go', to: nth(m[1]) };
    if (around(t, /\b(?:(?:next|following)(?: up)?|(?:one|step) after(?: (?:this|that|it))?)\b/)) return { do: 'go', by: 1 };
    if (around(t, /\b(?:previous|prior|preceding|earlier|before (?:step|one)|(?:one|step|bit|thing|part|say|said|was|was it|was that) before|back(?:wards?)?|rewind)\b/) && !/\b(?:it|that|this|them) back\b/.test(t)) return { do: 'go', by: -1 };
    return null;
  };
  const found = one(begins.replace(/\s+/g, ' ').replace(/[?]+$/, '')) ?? one(s) ?? one(s = s.replace(START, ''));
  if (found || !s) return found ? [found] : [];
  // "that's in what's next": no comma was heard. Both halves have to be moves
  const words = s.split(' ');
  for (let i = 1; i < words.length && words.length <= 16; i++) { const a = one(words.slice(0, i).join(' ')), b = a && one(words.slice(i).join(' ').replace(START, '')); if (b && !b.done) return [a, b]; }
  return [];
}

// ---- the same in Chinese: what is left without the small words has to be nothing ----------
const MORE_SIMPLE = new Map([...'說講過嗎換條項結進聽讀現趕緊會沒還剛轉請讓邊總煩麵學對別領'].map((ch, i) => [ch, [...'说讲过吗换条项结进听读现赶紧会没还刚转请让边总烦面学对别领'][i]]));
const simple = (s) => [...simplified(s)].map((ch) => MORE_SIMPLE.get(ch) ?? ch).join('').toLowerCase();
const ZN = '[\\d一二两三四五六七八九十]{1,3}', EN_N = 'one|two|three|four|five|six|seven|eight|nine|ten';
const ZH_SMALL = /一?下子?|一?[遍次]|没(?:有)?(?:太|怎么|完全)?(?:看|听|跟|搞|弄|记|反应|follow)(?:得)?(?:清楚?|明白|懂|到|见|全|住|完|上|过来)?|麻烦|直接|刚[才刚]|现在|马上|赶紧|显示|内容|步骤?|这样|就是|能不能|可不可以|可否|哪个|是|什么|等等?|会儿|我们?|咱们?|[你您请帮给让把想要得该可以能就再又快跳转切换翻去到回退来看瞅瞧说讲读念听放过出的那这个条项啥吧啊呢嘛了好行呗走做开始重新倒返儿里嘞喽噻哈呀哦嗯诶欸往把从在一着面头提东西前后部分ok\s]/gu;
const ZH_THESE = '(?:步骤|教程|说明|菜谱|指导|这个|这些|那个|它|页面|后面的?|剩下的?)';
const ZH_DO = '(?:做|弄|看|教|学|搞|煮|烧|继续|来|说|讲|整|玩|听|干|织|修|换|折腾|需要|显示|往下|想)';
const ZH_STOP = new RegExp(`(?:不|别)(?:想|用|要|需要|必|打算)?(?:再)?(?:继续)?${ZH_DO}?${ZH_DO}?(?:下去)?${ZH_THESE}?了|算了|够了|(?:改天|下次|以后|回头)再[说来做弄看]|放弃|到此为止|(?:就)?到这(?:儿|里)?(?:为止)?$|(?:退出|关闭|关掉|关上|关了?|结束|停止|停下来?(?!一)|停了?(?!一?下)|拿开|拿走|收起来?|收掉|收了|取消|终止)`, 'gu');
const ZH_LEAVE = /(?:后面|剩下|接下来|其余|其他|余下).{0,6}(?:自己|会|知道|懂)|自己(?:来|能|可以|会|搞定|弄|做)/u;
const ZH_DONE = /^(?!.*[不没吗用别哪卖改])(?!完了$).{0,10}(?:[做弄搞放切洗装打加倒拧烧煮炒搅换安量备剪叠贴缝擦涂抹铺折绑系调磨揉摆剥拌腌看][好完]了|进去了|上去了|下来了|搞定了?|完成了?|完事儿?了?|妥了|done)$|^(?:我|这|那|个|一?步|都|全|也|已经|就|ok)*好了$/u;
const zhLeft = (s, core) => s.replace(core, '').replace(ZH_SMALL, '');
function zhMove(piece) {
  const s = simple(loosen(piece.replace(/能不能|可不可以|可否/u, '')).text).replace(new RegExp(`(?:step|number)\\s*(${EN_N}|${ZN})(?![a-z])`, 'gu'), (all, n) => `第${/^[a-z]/.test(n) ? number(n) : n}步`)
    .replace(/last step/gu, '最后一步').replace(/previous(?: one| step)?/gu, '上一步').replace(/next(?: one| step)?/gu, '下一步').replace(/repeat|again/gu, '再说一遍').replace(/steps?/gu, '步骤')
    .replace(/(?<=[这那一])[不部布](?=再|来|$)/gu, '步').replace(/\s+/gu, '');                   // 步 is often heard as 不
  const asks = /吗|吧？/u.test(s), look = /[看说讲去回跳到给退翻]/u.test(s), bareOf = (core) => { const left = zhLeft(s, core).replace(look ? /吗/gu : /$^/u, ''); return !left; };
  if (s.match(ZH_STOP) && !(asks || (/^(?:可以|能)/u.test(piece.trim()) && !/步骤|教程/u.test(s))) && !zhLeft(s, ZH_STOP).replace(/步骤|教程|说明|菜谱|指导|今天|以后|都|也|今晚|后面|剩下|不|自己|会|知道|掉|完|为止|它/gu, '')) return [{ do: 'stop' }];
  if (ZH_LEAVE.test(s) && !/吗|怎么|什么|多/u.test(s)) return [{ do: 'stop', weak: true }];
  const to = [...s.matchAll(new RegExp(`第(${ZN})(?:个|条|项)?(?:步骤?)?|步骤(${ZN})|(?<=到)(${ZN})步`, 'gu'))].at(-1);
  if (to && bareOf(/第[\d一二两三四五六七八九十]{1,3}|步骤[\d一二两三四五六七八九十]{1,3}|(?<=到)[\d一二两三四五六七八九十]{1,3}步|不是|不对|哦?不/gu)) return [{ do: 'go', to: zhNumber(to[1] ?? to[2] ?? to[3]) }];
  if (/最后(?:那|的)?(?:一)?(?:个|步|条|项)|[到看]最后$/u.test(s) && bareOf(/最后/gu)) return [{ do: 'go', to: 'last' }];
  if (/从头|重头|重新(?:开始|来)|重来|最开始|(?:回|到).{0,3}开头/u.test(s) && !/再?[说讲]/u.test(s.replace(/从头.*/u, '')) && bareOf(/从头|重头|重新|重来|最开始|开头/gu)) return [{ do: 'go', to: 1 }];
  if (/上一?[个步条页项]|上一$|前一?[个步条项]|前[头面]那?一?[个步]|刚[才刚](?:的)?那?一?[个步]|回去|往回|退回|倒回|后退|返回|倒退|退一?[步个下]|上面那?一?[个步]/u.test(s) && !/过去/u.test(s) && bareOf(/上一?|前[头面]|回去|往回|后退|倒退/gu)) return [{ do: 'go', by: -1 }];
  if (/跳过/u.test(s) && (asks || /可以|能/u.test(s))) return [];
  if (/下一?[个步条页项]|下一$|接下来|接着|然后|之后|往[下后]|继续|下面|跳过|后面(?:呢|是|做|要|$)|完了呢/u.test(s) && bareOf(/下一?|接下来|接着|然后|之后|继续|下面|后面|怎么[做弄办搞整]?|干[嘛什啥]么?|[做弄搞]完?|完了?|定/gu)) return [{ do: 'go', by: 1, vague: /怎么/u.test(s) || /^(?:然后|之后|接着)$/u.test(s) }];
  if (/^(?:现在|我|这会儿)*(?:该|要|应该|得|需要)*(?:我)?[做干]?(?:做什么|干什么|干嘛|干啥|做啥|怎么做|怎么弄)[了呢啊]?$/u.test(s)) return [{ do: 'show', vague: true, weak: true }];
  if (/^这一?[步个]是(?:什么|啥)|重复|再[说讲看来念读听给显放]|[说讲看来念读]一?[遍次]|来着$|刚[才刚][说讲]|[说讲](?:的)?(?:是)?(?:什么|啥)|(?:到|在)哪(?:一步|步|儿|里|了)/u.test(s) && bareOf(/重复|来着|哪|那个|应|[做干]/gu)) return [{ do: 'show' }];
  if (/^(?:什么|啥|啊|没(?:有)?(?:太|怎么)?(?:看|听|跟)(?:清楚?|明白|懂|到|见|全|上))$/u.test(s.replace(/^我|[啊呢了]$/gu, ''))) return [{ do: 'show', weak: true, vague: true }];
  return ZH_DONE.test(s) ? [{ do: 'go', by: 1, weak: true, done: true }] : [];
}

const PIECES = /[,.;:!…，。；：！、]+|(?<=[?？])|\s+(?=(?:because|'?cause|cos|but|and (?:go|show|then|next|close|stop|what)|sorry|no wait|i mean)\b)/giu;
const ZH_ASKS = /多少|多[久长大高热]|为什么|为啥|怎么|吗|哪|是不是|要不要|能不能|可不可以|什么时候|几/u;
const OTHERS = /\b(?:timers?|alarm|lists?|apps?|calendar|music|photo|picture)\b|计时|闹钟|清单|单子|日历|应用|照片/iu;
/** Where a sentence wants to go from the step on the display, or null: a question about it. */
// "I don't want to do step three" goes nowhere; what else is said with it still counts
const REFUSED = /\b(?:don't|do not|doesn't|won't) (?:\w+ )?(?:want|need|like|have)\b[^,.;!?]{0,25}\b(?:step|part|number)\b|(?:不想|不要|不用|不需要|别)(?:做|看|去|跳到|看到)?第[\d一二两三四五六七八九十]+步/i;
export function moveOf(raw) {
  const moves = [];
  let asks = false, other = '';                                          // other: the pieces that are no move
  for (const piece of String(raw).normalize('NFC').replace(/[’‘`]/g, "'").split(PIECES)) {
    const p = piece?.trim().replace(/^(?:sorry|no wait|i mean|because|but)(?=\s)\s*/i, ''), zh = /[\u3400-\u9fff]/u.test(p ?? '');
    if (!p || !/[\p{L}\p{N}]/u.test(p) || REFUSED.test(p)) continue;
    const got = zh ? zhMove(p) : enMove(p), corrected = !got.length && moves.at(-1)?.to && p.toLowerCase().match(only(`(?:no |number |wait )*(${NUMBER}|${ZN})`));
    if (corrected) got.push({ do: 'go', to: /^[a-z\d]/.test(corrected[1]) ? number(corrected[1]) : zhNumber(corrected[1]) });       // "step six, sorry, seven"
    if (!got.length || (got.every((m) => m.done) && /[?？]$/u.test(p) && !moves.length)) {                                           // "it's done?"
      if (zh ? simple(p).replace(ZH_SMALL, '') : p.toLowerCase().replace(START, '')) other += ` ${p}`;
      const plain = p.toLowerCase().replace(START, '');
      asks ||= zh ? ZH_ASKS.test(simple(p).replace(/^(?:好|行|可以|能)吗/u, '')) : ASKS.test(plain) || (/\?$/.test(p) && plain.split(' ').length > 2);
    }
    moves.push(...got);
  }
  const strong = moves.filter((m) => !m.weak), to = strong.filter((m) => m.do === 'go');
  // the last one counts: "next, no, the one before". "Go back, say it again" goes back all the same
  let move = strong.at(-1)?.do === 'show' && to.length ? to.at(-1) : strong.at(-1);
  move ??= moves.find((m) => m.do === 'stop') ?? moves.find((m) => m.done) ?? moves.at(-1);
  if (!move || (asks && !(move.do === 'go' && !move.weak && move.by !== 1))) return null;             // "done, how long does it rest?"
  // "sorry" and "what do I do?" mean the step only when nothing else is told; and "never mind, I don't need the timer" is not about the steps
  if (other && (move.vague || ((move.weak || move.do !== 'go') && OTHERS.test(simple(other))))) return null;
  return move;
}

// ---- to be led through something -----------------------------------------------------------
const UNIT = '(?:steps?|bit|thing|stage|part|piece|move|instruction)';
const BIT = new RegExp(`[\\s,]*(?:\\b(?:like|just|but|and|maybe|in|do it|go|taking it)\\b[\\s,]*)*(?:\\b(?:(?:just )?(?:one|a|1|each|single) (?:small |little |single )?${UNIT},? (?:at (?:a|the) time|(?:by|after|and|then) (?:one|another|the other|the next)(?: ${UNIT})?|(?:one|a|1) ${UNIT})|steps?[\\s-]*(?:by|after|for|to)[\\s-]*steps?|step[\\s-]?wise|(?:small|little|easy|single|simple) steps))\\b[\\s,]*`, 'i');
const SLOW = /[\s,]*\b(?:(?:nice and |very |really )?slowly(?:,? slowly)?|bit by bit|one by one|one at a time|piece by piece|little by little|one after (?:another|the other))\b[\s,]*/i;
const THROUGH = /\b(?:(?:walk|talk|guide|take|lead|coach|run|bring|step|see|help) (?:me|us)|hold my hand) (?:\w+ )?(?:through|thru)\b(?: with)?/i;
const LEADS = /\b(?:guide|coach|instruct|lead|teach|show|tell|explain(?: to)?|help|give) (?:me|us)\b|\bbreak (?:it|this|that) down\b|\bgo with me\b|\bdo (?:it|this) with me\b|\bexplain\b|\bi(?:'d like| want| would like|'m trying| need)? to learn\b|\b(?:instructions|procedure|directions|steps)\b/i;
const TO_DO = "(?:(?:the )?(?:whole )?(?:process|steps?|procedure|instructions|directions|method)(?: (?:of|for|to))?\\s+)?(?:(?:for|in|on|with|about|of)\\s+)?(?:how (?:to|i (?:can|should|could|would)|(?:i|you|we)'d|i|we|you|(?:do|can|should|would|could) (?:i|you|we|one))\\s+|to\\s+(?!(?:the|an?|my|your|me|us)\\b)|(?=[a-z]{2,}ing\\b))";
// words that end in -ing without being something to do
const NOT_DOING = /^(?:any|every|some|no)?thing\b|^(?:during|king|ring|spring|string|morning|evening|building|ceiling|wedding|meeting|marketing|housing|nursing|shipping|clothing|farming|gaming|accounting|pricing|banking|engineering|manufacturing|advertising|funding|staffing|training|earning|earnings|beijing|sterling|sibling|existing|following|upcoming|remaining|ongoing|being|having|according|interesting|amazing)\b/i;
export const doing = (s) => /^[a-z]{2,}ing\b/.test(s) && (!NOT_DOING.test(s) || (/^(?:building|training|painting|manufacturing|wiring|lighting) (?:an?|the|my|your|our|some)\b/.test(s)));
const VAGUE = /^(?:it|this|that|them|these|those|do (?:it|this|that|so)|(?:doing|making|cooking) (?:it|this|that)|the (?:thing|process)|)$/i;
const ING = { done: 'doing', made: 'making', built: 'building', cut: 'cutting', put: 'putting', hung: 'hanging', sewn: 'sewing', written: 'writing', driven: 'driving', grown: 'growing', drawn: 'drawing', set: 'setting', kept: 'keeping', ground: 'grinding', ridden: 'riding', cooked: 'cooking' };
const ing = (verb) => ING[verb.toLowerCase()] ?? (/ied$/i.test(verb) ? verb.replace(/ied$/i, 'ying') : /ed$/i.test(verb) ? verb.replace(/ed$/i, 'ing') : '');
const cutOff = (s) => s.split(/[.!?;]|,?\s+(?=(?:because|'?cause|cos|since|before (?:i|we)|but|so (?:i|we|just|can|could)|and (?:i|we|just|please|can|could|then you)|please|can or not|if you)\b)|,\s*(?=(?:i|i've|i'm|i'll|we|my|she|he|it's|and|as|you|thanks|okay|can|could|will|would|do|just|take|show|tell|teach|guide|walk|lead|not|never|don't|nothing|in \w+ we)\b)/i)[0]
  .replace(/,?\s*\b(?:sorry|no|i mean|um+|uh+|er+|like|you know)\s*,\s*/gi, ', ').replace(/^[\s,]+|[\s,]+$/g, '').replace(/\s+(?:please|for me|thanks|then|can|now)$/i, '');
/** What it is about when the sentence only says "take me through it". */
function before(s) {
  const never = s.match(/\bnever (?:ever |actually |really )?(?:done |tried |attempted )?([a-z]+)\s+((?!it\b|this\b|that\b|before\b)[^,.!?;]+)/i), verb = never && (/ing$/i.test(never[1]) ? never[1] : ing(never[1]));
  if (verb) return `${verb} ${cutOff(never[2]).replace(/\s+(?:before|in my life|myself)$/i, '')}`;
  const wish = s.match(/\bhow to\s+((?!do (?:it|this|that)\b)[^,.!?;]+)/i) ?? s.match(/\b(?:want|wants me|need|have|got|gotta|trying|like|going|supposed|must|asked me|told me|promised|wanna|gonna)\s+(?:to\s+(?:learn (?:how )?to\s+)?)?(?!to\b|a\b|an\b|the\b|my\b|no\b|never\b|not\b|some\b)([a-z]+ (?!me\b|us\b)[^,.!?;]+)/i) ?? s.match(/\b(?:we|i)(?:'d| would|'ll| will|'m| am|'re| are) ((?:do|make|making|doing|cook|cooking|bake|baking|fix|fixing|build|building|change|changing)\s+[^,.!?;]+)/i);
  return wish ? cutOff(wish[1]).replace(/^do(ing)?\b/i, (all, g) => (g ? 'making' : 'make')) : '';
}
function enMake(text) {
  const bit = BIT.test(text), slow = SLOW.test(text), s = text.replace(BIT, ' , ').replace(SLOW, ' , ').replace(/\s+/g, ' ').replace(/(?: ?, ?)+/g, ', ');
  const through = s.match(THROUGH), lead = through ?? ((bit || slow) && s.match(LEADS));
  if (/\b(?:how (?:did|does|do (?!i\b|you\b|we\b|one\b))|why|history of)\b/i.test(s) && !through) return '';
  const after = lead && s.slice(lead.index + lead[0].length).replace(/^[\s,]+(?:please[\s,]+)?/, ''), does = s.match(new RegExp(`(?:^|[\\s,])${TO_DO}([^]*)`, 'i'));
  if (!lead) { const how = bit && s.match(/\bhow (?:do|can|should|would) (?:i|you|we)\s+([^]+)/i) || (bit && s.match(/^(?:make|cook|bake|change|fix|build|replace|clean|repair)\s+[^]+/i)); return how ? cutOff(how[1] ?? how[0]) : ''; }
  const ok = (w) => !/^[a-z]+ing\b/i.test(w) || doing(w);                      // "housing prices" is nothing to do
  let what = cutOff(after ?? '');
  const to = what.match(new RegExp(`^(?:me )?${TO_DO}([^]+)`, 'i')), recipe = /\brecipe\b/i.test(what);
  if (to && ok(to[1]) && (bit || slow || !/^(?:me )?how (?:i|we|you)\b/i.test(what))) what = to[1]; else if (!recipe && !VAGUE.test(what)) what = '';
  if (what && !VAGUE.test(what)) {
    const it = what.match(/^(.+?) (?:it|this|that|them|these)$/i), thing = it && (s.slice(0, lead.index).match(/\b(?:got|have|bought|there's|with|need)\s+((?:an?|some|this|these|my|our) [a-z][^,.!?;]*?)(?=\s+(?:and|but|so|that)\b|[,.!?;]|$)/i) ?? s.match(/\b((?:my|our|the) [a-z]+(?: [a-z]+)?) (?:is|are|has|keeps|won't|broke|got|needs|just)\b/i));
    return thing ? `${it[1]} ${thing[1].replace(/^My\b/, 'my')}` : it && lead.index > 8 ? `${it[1]} it (${s.slice(0, lead.index).split(/[.,]/)[0].trim()})` : what;
  }
  if (what || !after || /^[,.!?;]/.test(after) || bit || slow) return before(s) || (does && ok(does[1]) && !VAGUE.test(cutOff(does[1])) && (bit || slow) ? cutOff(does[1]) : '');
  return '';
}

const ZH_BIT = /[，,、\s]*(?:一步[，,、\s]*(?:一|接一?|又一?)?步|一个?步骤一个?步骤|分步骤?|按步骤|手把手|逐步|step[\s-]*by[\s-]*step|一([样个点条项])(?:一|接一?)\1)(?:地|的)?(?:来|走)?[，,、\s]*/iu, ZH_SLOW = /慢慢(?:地|的|儿)?/u;
const ZH_LED = /(?:教教?|带着?|领着?|指导|引导|陪着?)(?:一下)?(?:我们?|咱们?|俺)|(?:跟|给|和)我(?:说|讲)|告诉我/u;
const ZH_NOTHING = /^(?:[我你您请吧吗呢啊嘛的地来做弄去好一下行不可以能怎么样在就想学会这那个它是要\s]|如何|怎样)*$/u;
const zhClean = (s) => s.replace(/^(?:一下|我?(?:从来)?(?:不会|没有?)|我?想要?学?|怎么样?|怎樣|怎样|如何|学|學|做一下|来|去|那个|那個|这个|，|,|\s)+/u, '').replace(/(?:可以吗|好吗|好嗎|行吗|吗|嗎|吧|啊|呀|呢|嘛|哦|来|來|给她|给他|谢谢|[，,。.！!？?\s])+$/u, '');
function zhMake(raw) {
  const s = simple(raw), bit = s.match(ZH_BIT), slow = ZH_SLOW.test(s), led = s.match(ZH_LED), how = /怎么|如何|怎样/u.test(s);
  if (!(bit || slow) || !(led || (bit && how)) || (slow && !bit && !/教|带/u.test(led?.[0] ?? ''))) return '';
  if (/是(?:怎么|如何|怎样)|(?:他|她|它|他们|人类)(?:是)?(?:怎么|如何)|为什么/u.test(s)) return '';
  // the same places in the sentence as it was said; without the hum in between
  const said = raw.replace(new RegExp(ZH_BIT.source, 'giu'), '，').replace(/慢慢(?:地|的|儿)?/gu, '').replace(/(?<=^|[，,。\s])(?:嗯+|呃+|那个|那個|就是|那什么|how do you say)[，,\s]+/giu, ''), t = said;
  const pieces = t.split(/[，,。.！!？?；;]+/u).map((p) => p.trim()).filter(Boolean);
  for (const p of pieces) { const m = simple(p).match(ZH_LED), rest = m && zhClean(p.slice(m.index + m[0].length)); if (rest && !ZH_NOTHING.test(simple(rest))) return rest; }
  const at = pieces.findIndex((p) => /怎么|如何|怎样/u.test(simple(p)));
  if (at >= 0) { const p = zhClean(pieces[at].replace(/怎么|怎麼|如何|怎样|怎樣/u, '')); return zhClean(p.length > 2 ? p : `${p}${pieces.slice(Math.max(0, at - 1), at).join('')}`); }
  for (const p of pieces) { const m = p.match(/(?:想要?|准备|打算|得|需要|[叫让喊要]我|必须|要)(?:自己|试试|试着|学着?|去|学习)*(.{2,})$/u), rest = m && zhClean(m[1]); if (rest && !ZH_NOTHING.test(simple(rest))) return rest; }
  return zhClean(pieces.filter((p) => !ZH_LED.test(simple(p)) && !ZH_NOTHING.test(simple(p)))[0] ?? '');
}

/** The thing a person wants to be led through, in a few words, or ''. For features/steps.mjs, which makes the steps:
 *  there the whole sentence still counts (is it about work, or the papers?), and the model gets all of it. */
export const leadThrough = (text) => (/[\u3400-\u9fff]/u.test(text) ? zhMake(text) : enMake(text.replace(/[’‘`]/g, "'").replace(/\b(?:u+m+|u+h+|er+m*|hm+)\b,?\s*/gi, '').trim()));

export function means(said, now) {
  const { zh } = said, there = now.about?.kind === 'steps' ? now.about : null;
  const wants = !there && !now.has?.includes('steps') ? null : moveOf(said.raw);
  // with something else on the display only what names the steps: "where were we with the steps?"
  if (wants && (there || (!wants.weak && /\bsteps?\b|步/iu.test(said.raw)))) {
    const { by, to } = wants;
    if (wants.do === 'stop') return { say: zh ? '关闭步骤' : 'Stop the steps' };
    if (wants.do === 'show') return { say: zh ? '看步骤' : 'Show my steps' };
    if (by === 1) return { say: zh ? '下一步' : 'Next step' };
    if (by === -1) return { say: zh ? '上一步' : 'Previous step' };
    const n = to === 'last' ? to : to ?? Math.max(1, Number(there?.at ?? 1) + by);
    return { say: n === 'last' ? 'Go to the last step' : zh ? `第${n}步` : `Go to step ${n}` };
  }
  return null;
}
