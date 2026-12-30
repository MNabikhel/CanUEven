// From what a person says to what is to be built: is it a wish for an app, is the app one for the
// glasses or a page on this computer, is the wish clear enough to start, and is a sentence a change
// to the app they are looking at ("make the text shorter")? Rules only, no model: it is quick, it
// costs nothing, and an ordinary question stays one.
import { appRequest, MAX_REQUEST } from '../apps.mjs';
import { recipeFor } from './recipes.mjs';

const tidy = (text) => String(text ?? '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
const bare = (text) => tidy(text).replace(/[.!。！\s]+$/u, '');

// Other ways to ask for one than "make me an app that ..." (apps.mjs, appRequest). An app has to be
// named, and what it does has to follow: "I need an app" alone could be the start of anything.
// "Application" alone is also a form to fill in, and a tool or a game is mostly a real one.
const WANT = /^(?:(?:hey|ok|okay|please)[\s,]+)*(?:i(?:'d| would)? (?:want|need|like)(?: to have)?|give me|i wish (?:i had|there was|for)) (?:an?|another|my own)\s+((?:[\w'-]+\s+){0,5}?(?:app\s+(?:that|which|where|to|for|on my glasses|with|called)\b.+|application\s+(?:that|which|where|on my glasses)\b.+|(?:tool|widget|game)\s+(?:for|on) (?:my|the) glasses\b.*))$/i;
const FOR_GLASSES = /^(?:(?:hey|ok|okay|please|can you|could you)[\s,]+)*(?:create|make|build)\s+(?:me\s+)?((?:something|a thing|a (?:little |small )?(?:screen|program))\s+(?:(?:for|on) (?:my|the) glasses\s+(?:that|which|to|where)\b.+|(?:that|which) (?:shows|counts(?! (?:as|for|towards?)\b)|tells|reminds(?! me of\b)|tracks|keeps track|lists|times|quizzes|remembers)\b.+))$/i;
// "An app that counts my push-ups", "make something to track my water": nobody means a talk about one. Not "an app that I liked", nor something to show to people:
// "something to show" and "something to list" can be a picture or an answer as well, so they are asked first (OFFER)
const ONE_THAT = /^(?:(?:hey|ok|okay|please)[\s,]+)*(?:an?|another|my own)\s+((?:[\w'-]+\s+){0,3}?app\s+(?:(?:that|which)\s+(?!(?:i|we|you|he|she|they)\s+(?!can|could)|(?:everyone|everybody|people|nobody|was|were|crashed|keeps crashing|is (?:good|great|best|popular|free|called|like))\b)|(?:to|for)\s+(?!(?:that|this|it|my phone)$)).+)$/i;
const SOMETHING = /^(?:(?:hey|ok|okay|please|can you|could you|would you|i want you to)[\s,]+)*(?:create|make|build)\s+(?:me\s+)?(something\s+(?:(?:to|that|which)\s+(?:(?:helps?|lets?)\s+me\s+)?(?:(?:keeps?\s+)?tracks?|counts?(?!\s+(?:as|for|towards?)\b)|reminds?\s+me(?!\s+of\b)|times?)|(?:that|which)\s+(?:shows|lists))\s+.+)$/i;
const BARE = /^(?:(?:hey|ok|okay|please|can you|could you)[\s,]+)*(?:create|make|build)\s+(?:me\s+)?(?:an?|another|my own|a new)\s+(?:(?:new|small|little|simple|personal|glasses)\s+)*(app|application|tool)(?:\s+(?:for|on)\s+(?:me|(?:my|the) glasses|work|home|the house))?(?:\s+please)?$/i;
// 开发一个手机应用大概要花多少钱, 做一个应用难吗: about apps, not for one. 做一个应用，告诉我还剩多少天 is for one
const ZH_ABOUT_APPS = /^[^，,：:]*(?:应用程序|應用程式|应用|應用|小程序|小程式)(?:大概|大约|大約|一般|通常|到底|真的)*(?:(?:要|需要|得|能|会|會|可以)*(?:花|用|学|學|赚|賺)?(?:多少|多久|多长|多長|几|幾|什么|什麼|哪)|(?:很|会|會)?(?:难|難|贵|貴)(?:不|吗|嗎|$))/u;
// 应用程序员, 应用开发工程师: a person's job, as in a résumé, and no app
const ZH_JOB = '[员員]|[开開][发發](?:工程|人员|人員|者|岗|崗)|工程师|工程師|设计师|設計師|[经經]理';
// "应用程序数俯卧撑" counts with the app: only after the bare 应用 do 数, 文, 题 make another word of it
const ZH_APP = `(?:(?:应用程序|應用程式|小程序|小程式)(?!${ZH_JOB})|(?:应用|應用)(?![题題文数數]|程|${ZH_JOB})|眼镜[^？?。]{0,6}工具(?!${ZH_JOB})|眼鏡[^？?。]{0,6}工具(?!${ZH_JOB}))`;
const ZH_WANT = new RegExp(`^(?:我)?(?:想要|需要|要)(?:有)?(?:一个|一個|个|個)([^？?。]{0,40}?${ZH_APP}[^？?。]{0,80}|(?:能|可以|会|會)[^？?。]{2,80}(?:应用程序|應用程式|应用|應用|小程序|小程式))$`, 'u');
// 做一个应用，显示我接下来的两个会议: what it does comes after the word for it, with or without a comma
const ZH_MAKE = new RegExp(`^(?:请|請|麻烦|麻煩|帮我|幫我|给我|給我|你能|能不能|可以)*(?:做|创建|創建|建立|生成|写|寫|制作|製作|开发|開發)(?:一下)?(?:一个|一個|一款|个|個)([^？?]{0,40}?${ZH_APP}[，,、：:]?[^？?]{2,300})$`, 'u');
const ZH_ONE_THAT = /^(?:一个|一個|一款)(?!很|非常|好|不错|不錯|最|更|新|旧|舊|老|有名|著名|有趣|免费|免費|流行|常用|[我你他她](?!的)|大家)([^？?，,。]{2,60}的小?(?:应用|應用|小程序|小程式))$/u;
const ZH_SOMETHING = /^(?:请|請|麻烦|麻煩|你能|能不能)*(?:帮我|幫我|给我|給我)?(?:做|弄)(?:一个|一個|个|個|点|點)?小?(?:东西|東西)(?:来|來)?[，, ]*((?:帮我|幫我|给我|給我|能|可以|用来|用來)*(?:记|記|数|數|提醒|统计|統計).{1,200})$/u;
const ZH_BARE = /^(?:请|請|帮我|幫我|给我|給我)*(?:做|创建|創建|制作|製作)(?:一个|一個|个|個)?(?:眼镜|眼鏡)?(?:上的)?(?:小)?(?:应用程序|應用程式|应用|應用|小程序|小程式|工具)(?:吧)?$/u;

// Ways to start before anybody knows what it should do: "let's make an app together", "can we make something for my
// plants?". Only with the word app, or "something" for a thing an app can keep an eye on: not dinner, not a birthday.
const KEPT = String.raw`(?:plants|garden|workouts?|gym|training|runs|running|exercise|reading|study|studying|homework|habits|chores|practice|routine|mornings|evenings|budget|spending|savings)`;
const OPEN = new RegExp(String.raw`^(?:(?:hey|ok|okay|so|please)[\s,]+)*(?:let(?:'s| us)|(?:can|could|shall|should) we|help me(?: to)?|(?:can|could|will) you help me(?: to)?|i(?: want| would like|'d like| need) to)\s+(?:make|build|create)\s+`
  + String.raw`(?:(?:an?|another|my own|a new)\s+(?:(?:new|small|little|simple|personal|glasses)\s+)*app(?:\s+(?:for|on) (?:my|the) glasses)?|something (?:together )?(?:for|to help with) (?:my|our) ${KEPT})(?:\s+together| with me)?[?]?$`, 'i');
const ZH_OPEN = /^(?:(?:我们|我們|咱们|咱們|咱)(?:来|來)?(?:一起)?|一起|(?:帮|幫)我(?:一起)?|(?:我)?想(?:要)?(?:一起)?|(?:能不能|可以)(?:帮我|幫我)?(?:一起)?)(?:来|來)?(?:做|制作|製作|创建|創建|开发|開發)(?:一下)?(?:一个|一個|个|個|一款)?小?(?:应用程序|應用程式|应用|應用|小程序|小程式)(?:吧|吗|嗎)?[?？]?$/u;
const ZH_KEPT = '(?:植物|花园|花園|花草|锻炼|鍛煉|运动|運動|健身|读书|讀書|阅读|閱讀|学习|學習|习惯|習慣|家务|家務)';
const ZH_OPEN_FOR = new RegExp(`^(?:我们|我們|咱们|咱們)(?:一起)?(?:给|給|为|為)(?:我的)?${ZH_KEPT}(?:做|弄)(?:点|點|个|個)?(?:什么|什麼|东西|東西)(?:吧)?$`, 'u');

// "Make me a timer with four rounds of 25 minutes": nobody says "app", and all of it fits one of the proven kinds
// (recipes.mjs). It is offered, and the tap builds it at once with no model. A plain timer or list fits none.
const MAKE_ME = /^(?:(?:(?:hey|ok|okay|please|can you|could you)[\s,]+)*(?:make|build|create)\s+(?:me\s+|us\s+)?(?:an?|another|my)\s|(?:请|請|麻烦|麻煩|帮我|幫我|给我|給我)+(?:做|制作|製作)(?:一个|一個|个|個))/i;

// ---- where it runs ----
const ON_COMPUTER = /\b(?:on|for|in) (?:my|the|this) (?:computer|laptop|pc|mac|desktop|browser|big screen|screen of (?:my|the) computer)\b|\b(?:web ?page|web ?site|web app|desktop app|in (?:a|the) browser)\b|(?:电脑|電腦|浏览器|瀏覽器|网页|網頁)/iu;
const ON_GLASSES = /\b(?:on|for|in) (?:my|the|these) (?:smart )?glasses\b|\bglasses app\b|眼镜|眼鏡/iu;
// The glasses show lines of text and know four touches. What lives from pictures, drawing, a keyboard or
// something that moves many times a second is a page on the computer.
const NEEDS_A_SCREEN = /\b(?:ping ?pong|pong|tetris|snake|pac-?man|breakout|asteroids|space (?:shooter|invaders)|flappy|platform(?:er| game)|racing|race car|shooter|shooting|pinball|air hockey|minesweeper|solitaire|chess|checkers|sudoku|2048|bricks?|arcade|jump(?:ing)? game|draw(?:ing)?|paint(?:ing)?|sketch|whiteboard|canvas|photo|picture|image|piano|drum|synth|music maker|animation|animated|3d|map|spreadsheet|calculator with buttons|mouse|keyboard|typing)\b|乒乓|贪吃蛇|貪吃蛇|俄罗斯方块|俄羅斯方塊|赛车|賽車|射击|射擊|打砖块|打磚塊|扫雷|掃雷|象棋|数独|數獨|画画|畫畫|绘图|繪圖|画板|畫板|钢琴|鋼琴|动画|動畫|太空/iu;
// A wish that begins with noting, counting, reminding or practising is about the wearer's day: "piano" and "picture" in it
// name what is practised or noted, not what the screen has to show
const EVERYDAY = /^(?:(?:an? )?app (?:that|which|to) )?(?:help me (?:to )?)?(?:(?:log|track|count|remind)s?|practi[cs]es?)\b|^(?:(?:应用|應用)[，,]? ?)?(?:帮我|幫我)?(?:记录|記錄|提醒)/iu;
const ITS_THING = /\b(?:piano|photo|picture|image|typing breaks?)\b|钢琴|鋼琴/giu;
const GAME = /\bgames?\b|游戏|遊戲/iu;
const WORD_GAME = /\b(?:word|text|trivia|quiz|riddles?|guess(?:ing)?|twenty questions|20 questions|hangman|adventure|story|would you rather|truth or dare|charades|number|memory|dice|coin|spelling|rhym\w*|vocabulary|rock,? paper,? scissors|tic[ -]?tac[ -]?toe|noughts)\b|猜|谜|謎|文字|成语|成語|故事|冒险|冒險|问答|問答|骰子|记忆|記憶|石头剪刀布|石頭剪刀布|单词|單詞/iu;

// What only the internet knows. An app has none, so a wish for it is answered at once, before a
// model writes something that can only make it up. Not when the wearer says or keeps it themselves
// ("a diary for the weather", "keep the score of our game", "guess the price").
const OWN = /\b(?:keep|keeps|keeping|count|counts|counting|track|tracks|log|logs|note|notes|write down|writes down|remember|remembers|record|records|diary|journal|quiz|learn|words?|games?|guess|compare|compares|add up|adds up|i (?:say|tell|type|enter|paid|pay|saw|set|choose|pick|add|give)|splits?|divides?|packing|checklist|flash ?cards?|practi[cs]e|per person|my own|our)\b|我自己|记|記|日记|日記|猜|测验|測驗|单词|單詞|學|学|游戏|遊戲|比较|比較|我说|我說/iu;
const SPORT = String.raw`(?:football|soccer|basketball|baseball|hockey|cricket|rugby|tennis|sports?|nba|nfl|mlb|nhl|f1|formula 1|(?:premier|champions) league|bundesliga|world cup|olympics?)`;
const LIVE = String.raw`(?:live|latest|newest|current|real[- ]?time|today'?s|up[- ]to[- ]date)`;
const OUTSIDE = [
  ['weather', /(?<!\b(?:cold|hot|warm|wet|bad|any) )\bweather\b|(?<!\b(?:sales|cash|revenue|budget|savings|burndown|pipeline|demand) )\bforecast\b|\b(?:chance of rain|temperature outside|(?:will|if) it(?:'ll| will)? rains?)\b|天气|天氣|气温|氣溫|下不下雨|会不会下雨|會不會下雨/iu],
  ['scores', new RegExp(String.raw`\blive (?:[\w-]+ ){0,2}(?:scores?|results?)\b|\b(?:${LIVE} (?:[\w-]+ ){0,2})?${SPORT} (?:[\w-]+ )?(?:scores|results)\b|\b(?:scores|results) (?:of|from|for|in) (?:the |all |today'?s )*(?:[\w-]+ )?${SPORT}\b|(?:实时|實時|即时|即時|直播|最新|今天的?)[^，。]{0,6}(?:比分|赛果|賽果)|(?:足球|篮球|籃球|网球|網球|棒球|球赛|球賽|联赛|聯賽|世界杯|世界盃)[^，。]{0,5}(?:比分|赛果|賽果)`, 'iu')],
  ['prices', new RegExp(String.raw`\b${LIVE} (?:[\w-]+ ){0,3}(?:prices?|rates?|quotes?)\b|\b(?:stocks?|shares?|bitcoin|crypto(?:currency)?|gold|silver|oil|petrol|gas|fuel|currency|exchange|flight|ticket) (?:market )?(?:prices?|rates?|quotes?|market)\b|\bprices? of (?:[\w-]+ )?(?:stocks?|shares|bitcoin|gold|silver|oil|petrol|gas|fuel)\b|(?:实时|實時|即时|即時|最新|今天的?)[^，。]{0,6}(?:价格|價格|价钱|價錢)|股价|股價|股市|股票行情|金价|金價|油价|油價|汇率|匯率|币价|幣價`, 'iu')],
];
/** What a wish needs from the internet: 'weather', 'scores', 'prices', or ''. */
export const needsInternet = (wish) => (OWN.test(tidy(wish)) ? '' : OUTSIDE.find(([, is]) => is.test(tidy(wish)))?.[0] ?? '');

/** 'glasses' or 'computer'. What the person says themselves comes first. */
export function whereFor(wish) {
  const s = tidy(wish);
  if (ON_GLASSES.test(s)) return 'glasses';
  if (ON_COMPUTER.test(s)) return 'computer';
  if (GAME.test(s)) return WORD_GAME.test(s) && !NEEDS_A_SCREEN.test(s) ? 'glasses' : 'computer';
  return NEEDS_A_SCREEN.test(EVERYDAY.test(s) ? s.replace(ITS_THING, '') : s) ? 'computer' : 'glasses';
}

/** What a sentence asks to have built: { wish, where: 'glasses' | 'computer', unclear }, or null for an
 *  ordinary question. unclear: an app is wanted, but not what it should do. */
// "Make me an app that, um, no, never mind": taken back before it was finished. Nothing is built, and nothing is offered.
const TAKEN_BACK = /(?:(?:[,;.…—-]|\bno|\bactually)\s*(?:never ?mind|forget (?:it|that|about it)|scrap that)|\bthat,? never ?mind|(?:[，,。、…]|还是|還是)\s*算了吧?|应用算了|應用算了)[.!。！]*$/i;

export function wishFor(text) {
  const s = bare(text)?.replace(/\b(app|application|tool) that['’]s\b/i, '$1 that is');
  if (!s || s.length > MAX_REQUEST || TAKEN_BACK.test(s)) return null;
  if (BARE.test(s) || ZH_BARE.test(s) || OPEN.test(s) || ZH_OPEN.test(s) || ZH_OPEN_FOR.test(s)) return { wish: s, where: 'glasses', unclear: true };
  if (ZH_ABOUT_APPS.test(s)) return null;
  const wish = appRequest(s) ?? (/[?？]$/.test(s) ? null
    : (s.match(WANT) ?? s.match(FOR_GLASSES) ?? s.match(ONE_THAT) ?? s.match(SOMETHING) ?? s.match(ZH_MAKE) ?? s.match(ZH_WANT) ?? s.match(ZH_ONE_THAT) ?? s.match(ZH_SOMETHING))?.[1]?.trim()) ?? null;
  return wish ? { wish, where: whereFor(wish), unclear: false } : null;
}

// "Build me a habit tracker": most likely an app, but nobody said the word, and building one can cost money. It is asked first.
const OFFER = /^(?:(?:hey|ok|okay|please|can you|could you|would you|will you)[\s,]+)*(?:create|make|build)\s+(?:me\s+|us\s+)?((?:an?|my own|another)\s+(?!(?:bigger|smaller|larger|better|shorter|longer)\b)(?:[\w'-]+\s+){0,3}?(?:tracker|counter|calculator|planner|dashboard|scoreboard|logger|picker|countdown)(?:\s+(?:for|to|until|till|that|which|of)\s+.+)?|something\s+to\s+(?:show|list)(?!\s+(?:to\s+)?(?:my|the|our)\s+(?:boss|friends?|kids?|children|family|parents?|mom|mum|dad|wife|husband|partner|colleagues?|team|class|teacher|guests?|clients?|customers?)\b)\s+(?!(?:at|in|on|to|off)\b).+)(?:\s+please)?$/i;
const ZH_OFFER = /^(?:请|請|麻烦|麻煩|帮我|幫我|给我|給我|你能|能不能|可以)*(?:做|弄|制作|製作)(?:一个|一個|个|個)([^，,。？?]{0,40}(?:记录器|記錄器|计数器|計數器|计算器|計算器|計算機|记分板|記分板|看板|倒计时|倒計時|倒数日|倒數日))(?:吧)?$/u;
// "I want something for my plants": it may be an app, and it is asked first
const SOME_FOR = new RegExp(String.raw`^(?:(?:hey|ok|okay|so)[\s,]+)*i(?: want| need| would like|'d like) (something (?:for|to help with) my ${KEPT})$`, 'i');
const ZH_SOME_FOR = new RegExp(`^(?:我)?(?:想要|需要|要)((?:一个|一個|个|個|点|點)?(?:能)?(?:给|給|为|為|管|帮|幫)?(?:我的)?${ZH_KEPT}(?:用)?的?(?:东西|東西))$`, 'u');
// Loose orders: "make me a little thing that counts ...", "can you make me something to keep score for cards". What
// the thing does has to be one an app does (counts, tracks, keeps score, reminds): not a sandwich, a plan or a poem.
const DOES = String.raw`(?:keeps? (?:track|count|score|a tally)|(?:counts?(?! (?:as|for|on|towards?)\b)|tracks?(?! down\b)|tally|tallies|logs?|scores?)|reminds? me (?:to|about|when|every|if|before))`;
const LOOSE = new RegExp(String.raw`^(?:(?:hey|ok|okay|so|please|can you|could you|would you|will you)[\s,]+)*(?:create|make|build)\s+(?:me\s+|us\s+)?`
  + String.raw`((?:something|(?:an?|another) (?:(?:little|small|simple|quick|tiny) )*(?:thing|thingy|gadget|widget|counter|tracker))\s+`
  + String.raw`(?:(?:to|that|which)\s+(?:(?:helps?|lets?) me\s+)?${DOES}|(?:for|that is for)\s+(?:counting|tracking|logging|scoring|keeping (?:track|count|score|a tally)))(?![\w-]).*?)(?:\s+please)?$`, 'i');
// "Help me keep track of my push ups": only for things that are counted or noted down, not a talk or a temper
const COUNTED = String.raw`(?:push[- ]?ups?|sit[- ]?ups?|pull[- ]?ups?|squats|lunges|reps|sets|laps|steps|runs|workouts?|exercise|water|(?:glasses|cups) of (?:water|coffee|tea)|coffees?|drinks|calories|cigarettes|pills|medication|medicine|meds|habits|reading|study(?:ing)? (?:hours|time)|spending|expenses|budget|points|chores|mood|weight|sleep|plants)`;
const HELP = new RegExp(String.raw`^(?:(?:hey|ok|okay|so|please|can you|could you|would you|will you)[\s,]+)*help me\s+(?:to\s+)?`
  + String.raw`((?:keep(?:ing)? (?:(?:track|count|a tally) (?:of )?|score)|count |track |log |tally )`
  + String.raw`(?:(?:(?:my|our|the|how many) )?(?:daily )?${COUNTED}|(?<=score)(?=$| (?:for|at|of|in) ))`
  + String.raw`(?: (?:today|tonight|this (?:week|month)|(?:each|every) day|daily|at (?:the )?(?:gym|work|home)|i (?:drink|do|take|smoke|read|spend)|(?:for|at|of|in) (?:the |our |my )?(?:cards?|game|match|darts|tennis|golf|chess|scrabble|uno)))*)(?:\s+please)?$`, 'i');
const ZH_DOES = '(?:(?:打牌|打球|比赛|比賽|下棋|游戏|遊戲)?(?:记分|記分|计分|計分)|记(?!得|者|忆|性|住)|記(?!得|者|憶|性|住)|数(?!学|字)|數(?!學|字)|统计|統計|计(?!划|算)|計(?!劃|算)|跟踪|追踪|打卡|提醒)';
const ZH_LOOSE = new RegExp(`^(?:请|請|麻烦|麻煩|帮我|幫我|给我|給我|你能|能不能|可以)*(?:做|弄|制作|製作)(?:一个|一個|个|個|点|點)?(小?${ZH_DOES}[^，,。？?]{1,30}?)的?小?(?:东西|東西|玩意儿?|玩意兒?|工具)(?:吧)?$`, 'u');
const ZH_HELP = new RegExp('^(?:请|請|麻烦|麻煩|你能|能不能)*(?:帮我|幫我)((?:数|數|记录|記錄|统计|統計|计|計|跟踪|追踪)(?:一下)?(?:我的|我)?'
  + '(?:俯卧撑|俯臥撐|仰卧起坐|仰臥起坐|深蹲|引体向上|引體向上|喝水|喝的水|喝咖啡|步数|步數|跑步|体重|體重|吃药|吃藥|分数|分數|比分|圈数|圈數|个数|個數|开销|開銷|花销|花銷))(?:吧)?$', 'u');
// Named timers for study and training, and a list to tick whose lines are said with it: most likely an app, asked first.
const TIMED = /^(?:(?:hey|ok|okay|please|can you|could you)[\s,]+)*(?:create|make|build)\s+(?:me\s+|us\s+)?((?:an?|my own)\s+(?:pomodoro|interval|study|workout|tabata)\s+timer(?:\s+(?:for|with|that)\s+.+)?)$/i;
const ZH_TIMED = /^(?:请|請|麻烦|麻煩|帮我|幫我|给我|給我)*(?:做|弄|制作|製作)(?:一个|一個|个|個)((?:番茄钟|番茄鐘|间歇计时器|間歇計時器|(?:考试|考試)(?:倒计时|倒計時))(?:[，,].+)?)$/u;
/** A checklist with its lines. */
const LISTED = /^(?:(?:hey|ok|okay|please|can you|could you)[\s,]+)*(?:create|make|build)\s+(?:me\s+|us\s+)?((?:an?|my own)\s+(?:[\w'-]+\s+){0,2}?check ?list(?:\s+(?:for|to)\s+[^:]{1,40})?:\s*[^,]+(?:,|\s+and\s+).+)$|^(?:请|請|帮我|幫我|给我|給我)*(?:做|弄|制作|製作)(?:一个|一個|个|個)([^，,。？?：:]{0,8}(?:打卡|打勾|打钩)(?:清单|清單)[：:].+[、和，,].+)$/iu;

const fits = (s) => MAKE_ME.test(s) && Boolean(recipeFor(s));
/** Said whole it is one thing to build, also with "and" in it: it is not taken apart into several orders. */
export const oneThing = (text) => LISTED.test(bare(text)) || fits(bare(text));

/** What could be built, when a sentence only sounds like a wish for an app: the words for it, or ''. */
export function offerFor(text) {
  const whole = bare(text), s = /^(?:can|could|would|will) you\b/i.test(whole) ? whole.replace(/\?$/, '') : whole;
  if (!s || s.length > MAX_REQUEST || TAKEN_BACK.test(s) || wishFor(s)) return '';
  if (fits(s)) return s.replace(/^.*?(?=(?:an?|another|my)\s)|^(?:请|請|麻烦|麻煩|帮我|幫我|给我|給我)+(?:做|制作|製作)(?:一个|一個|个|個)/i, '');
  const listed = s.match(LISTED);
  if (listed) return listed[1] ?? listed[2];
  return (s.match(TIMED) ?? s.match(ZH_TIMED) ?? s.match(OFFER) ?? s.match(ZH_OFFER) ?? s.match(SOME_FOR) ?? s.match(ZH_SOME_FOR) ?? s.match(LOOSE) ?? s.match(HELP) ?? s.match(ZH_LOOSE) ?? s.match(ZH_HELP))?.[1]?.trim().replace(/ for (?:me|us)$/i, '') ?? '';
}

// ---- the answer to the one question ----
const NEVER = /^(?:never ?mind|cancel(?: (?:it|that|this|the app))?|stop(?: (?:it|that|this))?|forget (?:it|that|about it)|no,? thanks?(?: you)?|not now|don't (?:build|make) (?:it|that|one)|算了(?:吧)?|取消|不用了|不要了|不做了|不要做了|别做了|別做了|别制作了|別製作了|停(?:下|下来|下來|止)?(?:吧)?)$/i;
const ASKS = /[?？吗嗎呢]$|^(?:what(?:'s| is| are| was| time| day)?|who|whose|when|where|why|how|is|are|does|did|can you|could you|tell me)\b|^(?:什么|什麼|为什么|為什麼|怎么|怎麼|谁|誰|几点|幾點|现在几点|現在幾點)/iu;
// "How many glasses I drink" says what to count; "how many glasses did I drink" asks
const TELLS = /^(?:(?:what|where|when|who)|how(?: (?:many|much|long|often|far)(?: (?!(?:is|are|was|were|do|does|did|can|could|will|would|shall|should|may|might|must|have|has|had)\b)[\w'-]+){0,3})?) (?:i|we)\b[^?？]*$/i;
// Plainly no answer to a question about an app: something private, or "what about my ...". Short on purpose.
const PRIVATE = /(?:\d[ -]?){13,19}|\bpin(?: code| number)?(?: is\b| ?:| (?=\d{4}))|\b(?:(?:password|passcode|pass ?word)(?!s? (?:generator|manager|maker|app)\b)|social security|(?:account|card|credit card|phone|passport) number)\b|^(?:(?:and|so|ok|okay)[\s,]+)?(?:how|what) about (?:my|our)\b|(?:密码|密碼)(?!生成|产生|產生|管理)|卡号|卡號|账号|帳號|身份证|身分證/i;
export const notForBuilder = (text) => PRIVATE.test(tidy(text));
// In the form of a question: it may be meant for somebody else in the room
const ASKED = /[?？]$|^(?:(?:and|so|ok|okay|hey)[\s,]+)?(?:should|would|will|can|could|shall|may|might|am|was|were|which)\b|^(?:do|does|did|have|has) (?:i|you|we|they|he|she|it)\b|^i wonder\b|^(?:能不能|可不可以|要不要|是不是)/i;
export const looksAsked = (text) => { const s = tidy(text); return !TELLS.test(s) && ASKED.test(bare(s).length ? s : ''); };
/** The tap on "Use this as the answer?" says this, and it can be typed. */
export const YES_ANSWER = /^(?:answer|回答)\s*[:：]\s*/i;

/** What is said while an app's question is on the display: 'stop', 'answer', or 'other': a question of its own. */
export function answerKind(text) {
  const s = tidy(text);
  return NEVER.test(bare(s)) ? 'stop' : TELLS.test(s) ? 'answer' : ASKS.test(s) ? 'other' : 'answer';
}

// ---- an end to it: to one that is being made, or to one that is there ----
const STOPS = /^(?:(?:stop|cancel|quit)(?: (building|making|creating|changing|working on))?(?: (?:the|this|that|my) (?:new )?(app|build))|(?:stop|cancel) (building|making|changing)(?: (?:it|that))?|(?:don't|do not) (build|make|change) (?:the|this|that) app)(?: please)?$/i;
const ZH_STOPS = /^(?:停止|取消|停|别|別|不要)(?:再)?(?:(制作|製作|修改|做|改)(?:了)?)?(?:这个|這個|那个|那個)?(?:应用|應用)(?:了|吧)*$|^(?:停止|取消)(制作|製作|修改)$/u;
/** "Stop building the habit tracker": the words after it, or ''. */
export const stopsNamed = (text) => bare(text).replace(POLITE, '').match(/^(?:stop|cancel) (?:building|making|changing) (?:the |my )?(.+)$/i)?.[1]?.toLowerCase() ?? '';
/** Is what is being made to stop? 'app': it names it ("stop building the app"), and building says that nothing else can be meant;
 *  'it': only "stop", "cancel", "never mind", which is about whatever is on the display. */
export function stopFor(text) {
  const s = bare(text).replace(POLITE, ''), m = s.match(STOPS) ?? s.match(ZH_STOPS);
  return m ? { what: 'app', building: Boolean(m[1] ?? m[3] ?? m[4]) || /^(?:build|制作|製作)$/i.test(m[2] ?? '') } : NEVER.test(s.replace(/,? (?:please|now)$/i, '')) || NEVER.test(bare(text)) ? { what: 'it' } : null;
}
const DELETES = /^(?:i(?: want|'d like) to )?(?:delete|remove|uninstall|get rid of) (?:(?:this|that|my|the) app|(it|this|that))(?: (?:from|on) (?:my|the) glasses)?(?: (?:please|again|now))?$/i;
const ZH_GONE = '(?:删掉|刪掉|删除|刪除|删了|刪了|去掉|卸载|卸載)', ZH_THAT = '(?:(?:这个|這個|那个|那個|我的)(?:小)?(?:应用|應用|小程序|小程式)|(它|这个|這個))';
const ZH_DELETES = new RegExp(`^(?:${ZH_GONE}${ZH_THAT}|(?:把)?${ZH_THAT}(?:给|給)?${ZH_GONE}|不要${ZH_THAT}了)(?:吧|了)?$`, 'u');
/** Is a whole app to go? 'app': "delete this app"; 'it': "delete it", which counts only right after an app was on the display; ''. */
export function deletes(text) {
  const all = bare(text), told = (all.match(TOLD) ?? all.match(ZH_TOLD))?.[1];      // "change this: delete it"
  const s = bare(told ?? all).replace(/[?？]$/, '').replace(POLITE, ''), m = s.match(DELETES) ?? s.match(ZH_DELETES);
  return !m ? '' : m.slice(1).some(Boolean) ? 'it' : 'app';
}

// ---- changes to an app ----
// A sentence that is taken for a change goes to the model that builds, which can be a cloud service. So it has to
// be about the app: it names it, or names what is on its screen. "Make it shorter" counts only right after the app was
// on the display. Everything else stays an ordinary question.
const POLITE = /^(?:(?:hey|ok|okay|please|now|and|so|can you|could you|would you|i want you to|i'd like you to|请|請|麻烦|麻煩)(?=[\s,，]|[\u3400-\u9fff])[\s,，]*)+/i;
const SURE_THING = String.raw`(?:app|application|text|font|letters|title|heading|top|bottom|lines?|screen|display|tap|taps|swipes?|buttons?|counter|countdown)`;
const ANY_THING = String.raw`(?:${SURE_THING}|words|menu|timer|clock|numbers?|names?|times?|dates?|list|page|total|questions?|cards?)(?! (?:of|in|from|for|between)\b| \d)`;     // "the list of planets" is not on the screen
const THE = String.raw`(?:the|this|that|my|its|each|every|all|all the|both)`;
const VERB = String.raw`(?:make|let|change|fix|improve|update|rename|(?:also )?(?:add|show)|hide|remove|leave out|take (?:out|away)|get rid of|don't show|do not show|stop showing|put|move|swap|sort|shorten|use)`;
const onScreen = (THING, THE) => new RegExp(String.raw`^(?:${VERB} ${THE} (?:[\w'-]+ ){0,2}${THING}\b|(?:use|show) (?:a )?(?:bigger|smaller|shorter|longer|fewer|more|larger|plain) (?:[\w'-]+ )?${THING}\b|${THE} (?:[\w'-]+ ){0,2}${THING} (?:should|needs? to|must|has to|have to|(?:is|are) (?:too|not)|isn't|aren't|doesn't|don't|does not|shouldn't)\b)`, 'i');
const ON_SCREEN = onScreen(SURE_THING, String.raw`(?:the|its|each|every|all|all the|both)`), ON_IT_NOW = onScreen(ANY_THING, THE);
const THIS_APP = /\b(?:this|that|my) app\b/i;
const JUST_NOW = new RegExp(String.raw`^(?:(?:make|let) (?:it|this|them) (?!be$|go$|alone$|happen$|snow$|rain$|so$|quick$)\w+|(?:change|rename) it (?:to|so)\b|(?:fix|improve|simplify|shorten) it$|call it (?!a day$|quits$|off$|even$|a night$)\w+(?: \w+){0,3}$|(?:also |and )?(?:add|show|include|remove|leave out|take out|hide|get rid of|don't show|do not show|stop showing|sort|swap|move|put) (?:also |only |just )?(?:an?|the|my|another|all|each|every)\b(?!.*\b(?:from|to|on|in) (?:a|an|my) \w+)|it (?:should|needs to|must|has to)\b|it(?:'s| is) too (?:long|short|big|small|slow|fast|much|wordy|crowded|full)\b)`, 'i');
// A drawn app is changed by saying what to draw where: "draw a little fish in the glass". Only with a word for drawing or
// putting, and never at a place in the real world or on a list: "put the kettle on the stove" is not about the app.
const ELSEWHERE = new RegExp(String.raw`\b(?:in|into|inside|on|onto|under|to|from|at|by|near) (?:the|my|our|a) (?:[\w'-]+ )?(?:lists?|calendar|notes?|diary|agenda|reminders?|phone|oven|stove|hob|fridge|freezer|microwave|table|desk|floor|sofa|bed|door|car|bus|train|bag|box|bin|kitchen|bathroom|garden|garage|house|home|office|shop|store|bank|city|town|street|world|internet|web|website|email|mail|report|contract|document|presentation|meeting|bill|cart|basket|order|future|past|morning|afternoon|evening|weekend|meantime|way)\b`, 'i');
const DRAWS = new RegExp(String.raw`^(?:(?:draw|paint) (?:an?|some|two|three|little|small)\b(?:[\w'-]+ | ){1,8}(?:in|into|inside|on|onto|under|below|above|over|beside|next to|behind|around)|(?:put|add) (?!(?:the|my|your|this|that) )(?:[\w'-]+ ){1,7}(?:in|into|inside|on|onto|under|below|above|over|beside|next to|behind|around)) (?:the|it)\b`, 'i');
// "Make the glass a bit wider", "draw a star instead of the microphone": how something drawn looks, only right after it was on the display.
// Not the lamps and rooms at home: "make the lights a bit brighter" is never about the app
const LOOKS = new RegExp(String.raw`^(?!.*\b(?:rooms?|bedroom|bathroom|kitchen|hall(?:way)?|house|home|lights?|lamps?|lighting|blinds|curtains|tv|television|music|volume|radio)\b)(?:make the (?:[\w'-]+ ){1,3}?(?:(?:a )?(?:bit|little|lot|much) )?(?:bigger|larger|smaller|wider|narrower|taller|thicker|thinner|brighter|darker|rounder)|(?:draw|show|use) an? (?:[\w'-]+ ){1,3}instead of (?:the|an?) [\w'-]+(?: (?:when|if|once|at|after) .+)?)[?]?$`, 'i');
// "I want it to go up to ten", "start at 20", "count down instead", "bigger numbers": said to what was on the display a moment ago
const WISHES = new RegExp(String.raw`^(?!.*\b(?:rooms?|bedroom|bathroom|kitchen|house|home|lights?|lamps?|lighting|blinds|curtains|tv|television|music|volume|radio)\b)(?:(?:i want|i'd like|i would like|i need) it to (?!be (?:over|true|fair|friday|summer|winter|warm|cold)\b|stop(?! (?:at|when|after|if) )\b|rain|snow|end\b|work out)\w+.*|(?:start|begin|count(?: up| down)?|stop|end)(?: counting)? (?:at|from) (?:\d+|zero|one|two|three|four|five|six|ten|twelve|fifteen|twenty|thirty|fifty|a hundred|one hundred)|(?:count|show|use|start|sort) (?:[\w'-]+ ){1,5}instead|(?:reset|clear|restart|empty) it (?:every|each|at|when|after|on)\b.*|(?:(?:a )?(?:bit|little|lot|much) )?(?:bigger|larger|smaller|fewer|more|shorter|longer) (?:[\w'-]+ )?(?:${ANY_THING})(?: please)?)$`, 'i');
const TOLD = /^change (?:this|it|this app|the app)\s*[:,]\s*(?!(?:please|now|then|okay|ok|thanks)$)(\S.*)$/i, ZH_TOLD = /^(?:改一下|修改一下|改|修改)(?:这个|這個)?(?:应用|應用)?\s*[：:，,]\s*(\S.*)$/u;
const ZH_WISHES = /^(?!.*(?:灯|燈|房间|房間|客厅|客廳|卧室|臥室|电视|電視|音乐|音樂|音量|空调|空調))(?:我(?:想|要|希望)(?:让|讓|要)?它.+|(?:从|從)[\d一二两兩三四五六七八九十百]+(?:开始|開始).{0,6}|每(?:天|日|周|週|晚|个?小时|個?小時)(?:早上|晚上|早晨|零点|零點)?(?:都|自动|自動)?(?:清零|归零|歸零|重置|重新开始|重新開始)|(?:数字|數字|文字|字体|字體|字|标题|標題|按钮|按鈕)(?:再|要)?(?:大|小|粗|少|多|短|长|長|亮)(?:一)?(?:点|點|些)(?:儿|兒)?)$/u;
const ZH_DRAWS = /^(?!.*(?:清单|清單|列表|日历|日曆|行事曆|备忘|備忘|冰箱|桌|家里|家裡|公司|锅|鍋|车|車|包里|包裡))(?:.{0,10}[，,后後时時])?(?:请|請)?(?:在|往).{1,8}(?:里|裡|上|下|旁边|旁邊|中间|中間)(?:面)?(?:再)?(?:(?:画|畫).|(?:放|加|添)(?:上)?[一两兩三几幾](?:个|個|条|條|只|隻|颗|顆|朵|棵|道))/u;
const ZH_SURE = String.raw`(?:文字|字体|字體|字(?!典)|标题|標題|屏幕|螢幕|画面|畫面|应用|應用|倒计时|倒計時|按钮|按鈕|第[一二三四五六七八九十\d]+行|每行)`;
const ZH_ANY = String.raw`(?:${ZH_SURE}|数字|數字|列表|清单|清單|提示|页面|頁面|时间|時間|名字)`;
const zhOnScreen = (THING) => new RegExp(`^(?:(?:把|让|讓|改|修改|加|加上|增加|去掉|删掉|刪掉|不要显示|不要顯示|只显示|只顯示|也显示|也顯示|还要显示|還要顯示|换|換).{0,12}${THING}|.{0,6}${THING}(?:太(?!晚|早)|应该|應該|再))`, 'u');
const ZH_ON_SCREEN = zhOnScreen(ZH_SURE), ZH_ON_IT_NOW = zhOnScreen(ZH_ANY);
const ZH_JUST_NOW = /^(?:让它|讓它|把它|它应该|它應該|它要|改成|改短|改大|改小|短一点|短一點|加一个|加一個|加个|加個|去掉|删掉|刪掉|不要显示|不要顯示|只显示|只顯示|也显示|也顯示|还要显示|還要顯示)/u;
const ZH_ASKS = /什么|什麼|怎么|怎麼|多少|为什么|為什麼|吗|嗎|呢$|哪|几|幾|方法|翻译|翻譯/u;
const UNDO = new RegExp(String.raw`^(?:undo(?: (?:it|that|this|the (?:last )?change|the last one))?|(?:change|put|take|switch) it back(?: (?:to )?(?:how|the way|what) it was(?: before)?)?|(?:go|change it|put it|take it|switch) back to (?:the (?:version|way it was) before|the (?:last|earlier|previous|old) (?:one|version)|how it was|what it was)|(?:i )?liked? it better before|(?:the )?(?:previous|earlier|last) version(?: please)?)$`, 'i');
const ZH_UNDO = /^(?:撤销|撤銷|撤回|取消(?:刚才的|剛才的)?(?:修改|更改)|(?:改|换|換)回去|(?:恢复|恢復|回到|改回|退回)(?:到)?(?:上一个|上一個|上个|上個|之前的?|原来的?|原來的?)(?:版本|样子|樣子)?|还是之前的好|還是之前的好)$/u;
const ZH_BACK = /^(?:恢复|恢復|还原|還原)(?:一下)?$/u;
const REDO = /^(?:redo(?: (?:it|that|this|the (?:last )?change))?|put the (?:last )?change back|undo the undo|重做|(?:恢复|恢復)(?:刚才的|剛才的)?(?:修改|更改)|把(?:修改|更改)(?:加|改)回(?:来|來))$/iu;
const escaped = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const about = (s, near) => {
  if (deletes(s)) return false;                                            // the whole app: that is no change to it
  if (/[:：]\s*\S/.test(s)) return false;                                  // "fix the text: me and him goes home"
  if (ELSEWHERE.test(s) && !ON_SCREEN.test(s)) return false;
  if (/^(?:add|show) .* in [A-Z]/i.test(s) && / in [A-Z]/.test(s)) return false;      // "show the time in Tokyo"
  if (/[\u3400-\u9fff]/u.test(s)) return !ZH_ASKS.test(s) && (near ? ZH_ON_IT_NOW.test(s) || ZH_JUST_NOW.test(s) || ZH_WISHES.test(s) || ZH_DRAWS.test(s) : ZH_ON_SCREEN.test(s));
  return ON_SCREEN.test(s) || (THIS_APP.test(s) && ON_IT_NOW.test(s)) || (near && (ON_IT_NOW.test(s) || JUST_NOW.test(s) || WISHES.test(s) || DRAWS.test(s) || LOOKS.test(s)));
};

// A meeting in their diary that is moved or called off, not a line on the app's screen ("move the meeting list to the top")
const DIARY = String.raw`(?:meeting|appointment|call|lunch|dinner|flight|reservation)(?! (?:list|title|line|text|button|icon|count|reminder|times?\b))`;
const WHEN = String.raw`(?:\d{1,2}(?::\d\d)?(?: ?[ap]\.?m\.?)?|(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?: o'?clock| thirty| fifteen| [ap]m)?|noon|midnight|today|tonight|tomorrow|next week|(?:next )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b(?!(?:'s)? (?:lines?|rows?|columns?)\b)`;
const DIARY_MOVED = new RegExp(String.raw`^(?:(?:can|could|would) you )?(?:(?:move|reschedule|push(?: back)?|put off|postpone|shift)\b.*\b${DIARY}\b.*\b(?:to|until|till) ${WHEN}|(?:cancel|reschedule|postpone|put off) (?:my|the|that|our) (?:[\w':]+ ){0,4}?${DIARY}(?: (?:with [\p{L} ]{1,30}|today|tomorrow|tonight))?$)`
  + String.raw`|(?:会议|會議|开会|開會|预约|預約)[^，,]{0,6}(?:改到|挪到|推迟到|推遲到|提前到)(?=明|后天|後天|今|周|週|星期|礼拜|禮拜|下(?:周|週|个|個|午|星期)|上午|中午|晚上|[\d一二两兩三四五六七八九十]+(?:点|點|号|號|月|:))|^(?:请|請|帮我|幫我)?取消[^，,]{0,8}(?:会议|會議|预约|預約)$`, 'iu');

/** Is this sentence about an app that is there? names: [{ id, name }] of all glasses apps; current: the
 *  id of the one looked at last, or ''; open: it is on the display, or was a moment ago.
 *  { id, undo } or { id, redo } or { id, change }, or null. told: "change this: ...", which can mean nothing else. */
export function changeFor(text, { names = [], current = '', open = false } = {}) {
  const whole = bare(text);
  if (!whole || whole.length > MAX_REQUEST) return null;
  const s = whole.replace(POLITE, '');
  if (/[?？]$/.test(tidy(text)) && !(open && /^(?:can|could|would) you /i.test(whole) && (DRAWS.test(s) || LOOKS.test(s)))) return null;     // "Can you put a fish in the glass?" asks for one
  // Named: "change Next Up so that it shows three", "in Next Up, make the text shorter", "undo the change to Next Up"
  for (const { id, name } of [...names].sort((a, b) => b.name.length - a.name.length)) {
    const n = escaped(bare(name));
    if (!n) continue;
    // A name of one word is also just a word ("Score", "Promises"): it needs "app" beside it, or "so that" behind it
    const sure = String.raw`(?:(?:the |my )?${n} app|the app ${n})`, oneWord = /^[\w'-]+$/.test(bare(name)) && id !== current;
    const app = oneWord ? sure : String.raw`(?:${sure}|(?:the |my )?${n})`;
    if (new RegExp(`^(?:undo (?:the )?(?:last )?changes? (?:to|in|of) (?:${app}|${n})|(?:撤销|撤銷)(?:对|對)?${n}(?:的)?(?:修改|更改)?|(?:恢复|恢復)${n}(?:的)?(?:上一个版本|上一個版本))$`, 'iu').test(s)) return { id, undo: true };
    const said = s.match(new RegExp(`^(?:change|fix|improve|update) ${app}(?:$|[\\s,:]+(.+)$)`, 'iu')) ?? s.match(new RegExp(`^(?:change|fix|improve|update) (?:the )?${n},? (so (?:that )?.+)$`, 'iu'))
      ?? s.match(new RegExp(`^(?:修改|改一下)${n}(?:$|[\\s，,：:]*(.+)$)`, 'iu')) ?? s.match(new RegExp(`^把${n}(?:里|裡|这个应用|這個應用)?[\\s，,：:]*((?:的|改|变|變|换|換|做|加|减|減|修|里|裡).+)$`, 'iu'));
    if (said) {
      const change = (said[1] ?? '').replace(/^(?:so (?:that )?|to |and )/i, '').trim();
      return change ? { id, change } : { id, change: '', unclear: true };
    }
    const inside = s.match(new RegExp(`^(?:in|for) (?:${sure}|(?:the |my )?${n})[\\s,:]+(.+)$`, 'iu')) ?? s.match(new RegExp(`^在${n}(?:里|裡|这个应用里|這個應用裡)?[\\s，,：:]*(.+)$`, 'iu'));
    if (inside && about(inside[1], true)) return { id, change: inside[1] };
    if (new RegExp(`^(?:make|let|have) ${app} `, 'iu').test(s)) return { id, change: s };
  }
  if (!current) return null;
  if (DIARY_MOVED.test(s)) return null;
  const told = (s.match(TOLD) ?? s.match(ZH_TOLD))?.[1];
  if (told) return { id: current, change: told, told: true };
  // 恢复 alone also starts a stopped timer again: the app's only while it is on the display
  // "No, put it back": the no is about the change just made
  const plain = s.replace(/^(?:(?:no|nope|oh)\b[,. ]*)+|^(?:不对|不對|不|算了)[，,、 ]+/i, '');
  if (UNDO.test(plain) || ZH_UNDO.test(plain) || (open && ZH_BACK.test(plain))) return { id: current, undo: true };
  if (REDO.test(s)) return { id: current, redo: true };
  return about(s, open) ? { id: current, change: s } : null;
}
