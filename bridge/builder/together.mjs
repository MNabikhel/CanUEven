// "Build it with me": the app that is being made and shaped by talking stays the subject until it is
// closed. One tap (or a spoken yes) at the start covers the changes asked for in that app. All of it
// is in memory only, and ends by itself.

export const QUIET_MS = 10 * 60000;        // after this long without a word about it, the app is not the subject any more
const KEPT = 6;                            // the last sentences said about it
const REOPEN_MS = 5000;                    // closed and opened again at once (a new version): that is not closing it

/** now(): the clock. One session at a time: the app looked after last. */
export function makeTogether({ now = Date.now } = {}) {
  let s = null;
  const live = () => {
    if (s && (now() - s.at >= QUIET_MS || (s.closedAt && now() - s.closedAt >= REOPEN_MS))) s = null;
    return s;
  };
  const end = () => { s = null; };
  return {
    end,
    /** The app that is the subject: its id, or ''. An app that was just closed is not. */
    id: () => (live() && !s.closedAt ? s.id : ''),
    /** Is it this app's session, also one that was closed a moment ago? (switching it off ends that one too) */
    of: (id) => live()?.id === id,
    /** Something else is over the app; and it is on the display again (the page looks at it, or touches it). */
    away() { if (s) s.away = true; },
    back(id) { if (s?.id === id) s.away = false; },
    isAway: () => Boolean(s?.away),
    /** An app is built or changed from the glasses, or said something about. The same one: it goes on. */
    start(id) {
      if (live()?.id !== id) s = { id, at: now(), consent: null, said: [], ideas: [], idea: '', ignored: 0, closedAt: 0, away: false };
      s.at = now(); s.closedAt = 0; s.away = false; s.looked = false;
    },
    /** It was opened: the subject when no app is. No yes comes with it, and another app's session stays. */
    look(id) { if (!live()) { this.start(id); s.looked = true; } },
    /** Only opened: nothing was built or said about it. */
    onlyOpened: () => Boolean(live()?.looked),
    /** The tap, or the yes: changes to this app may go to this company, with this key, until the session ends. */
    allow(id, company, key) {
      this.start(id);
      // what was said for another company or key does not go to this one
      if (s.consent && (s.consent.company !== company || s.consent.key !== key)) for (const x of s.said) x.shared = false;
      s.consent = { company, key };
    },
    allowed: (id, company, key) => Boolean(live() && !s.closedAt && s.id === id && s.consent && s.consent.company === company && s.consent.key === key),
    /** A sentence about the app. shared: it was said under the consent, so it may go to a cloud service later. */
    remember(id, text, { shared = false } = {}) {
      if (live()?.id !== id) return;
      s.at = now(); s.looked = false;
      s.said = [...s.said, { text: String(text), shared }].slice(-KEPT);
    },
    /** The sentences said before, for the model that makes the change. cloud: only the ones that may go. */
    earlier: (id, { cloud = false } = {}) => (live()?.id === id ? s.said.filter((x) => !cloud || x.shared).map((x) => x.text) : []),
    closed(id) { if (live()?.id === id) s.closedAt = now(); },
    opened(id) { if (live()?.id === id && s.closedAt) s.closedAt = 0; },
    // ---- the one idea ----
    /** May an idea be shown? After two that were not taken, no more. */
    ideasFor: (id) => (live()?.id === id && s.ignored < 2 ? [...s.ideas] : null),
    showed(id, idea) {
      if (live()?.id !== id || !idea || s.ideas.includes(idea)) return;
      if (s.idea) s.ignored += 1;                                              // the one before it was left
      s.ideas.push(idea); s.idea = idea;
    },
    /** It was taken: its words, once; '' for none. */
    take(id) { if (live()?.id !== id || !s.idea) return ''; const idea = s.idea; s.idea = ''; return idea; },
    /** What is held, for "what do you know about me?": how many sentences. */
    held: () => (live() ? s.said.length : 0),
  };
}

/** The one session: the glasses are one person's. */
export const together = makeTogether();

// ---- what is said about the app, beyond the changes the builder already knows ----
/** "that's it": the app is kept as it is, and is not the subject any more. */
export const ENDS = /^(?:ok(?:ay)?[,. ]+)?(?:that(?:['’]?s| is) (?:it|all)|done|i['’]?m done|好了|就这样|就這樣|完成了)[.!。！]?$/i;
/** Words that close what is open, without its name: the yes ends at once, if the app is what is on the display. */
export const CLOSES = /^(?:(?:ok(?:ay)?|please|now)[,. ]+)*(?:(?:close|quit|exit|leave)(?: (?:it|this|that|(?:the |this )?app))?|go (?:back )?(?:to (?:the )?)?home(?: screen)?)(?: please)?[.!]?$|^(?:请|請|帮我|幫我)*(?:(?:关闭|關閉|关掉|關掉|退出)(?:它|这个|這個)?(?:应用|應用)?|回(?:到)?(?:主页|主頁|首页|首頁|主屏幕))[。！]?$/i;
export const DISLIKES = /^(?:(?:no|ugh),? )?(?:(?:i )?(?:do not|don['’]?t) like (?:it|that)|not like that|that['’]?s (?:not right|wrong|worse)|put it back|(?:this is|that(?:['’]?s| is)) (?:rubbish|garbage|terrible|awful)|i hate (?:it|this|that)|go back|我不喜欢|我不喜歡|不是这样的?|不是這樣的?|不要这样|不要這樣)[.!。！]?$/i;
export const HOW_LONG = /^(?:how long(?: (?:will|does|is) (?:it|this)(?: going to)?(?: take)?| left| now)?|is it (?:ready|done)(?: yet)?|还要多久|還要多久|要多久|好了吗|好了嗎)[?.!。！？]?$/i;
/** "Is my app ready yet?": with the word app in it, so it is not about dinner. */
export const IS_READY = /^(?:(?:so|hey|ok(?:ay)?)[, ]+)?is (?:my|the|that) (?:new )?app (?:ready|done|finished|built)(?: yet| now)?[?.!]*$|^(?:我的|那个|那個|这个|這個)?新?(?:应用(?:程序)?|應用(?:程式)?)(?:已经|已經)?(?:做|制作|製作)?(?:好了|完了|完成了)(?:吗|嗎|没有?|沒有?)[?？。]*$/iu;
// what only the app on the display can be meant by; lists, timers and the calendar keep their own words
const ELSEWHERE = /\b(?:lists?|timers?|alarms?|calendar|meetings?|reminders?|remind|shopping|notes?|messages?|e-?mails?)\b|清单|清單|计时|計時|闹钟|鬧鐘|日历|日曆|会议|會議|提醒|笔记|筆記|邮件|郵件/i;
const SHAPES = /\b(?:make|move|put|show)\b.{0,30}\b(?:names?|title|numbers?|buttons?)\b|^no,? the other one[.!]?$|\bwhat (?:else )?(?:could|can|should) (?:we|it) (?:add|do|show)\b|\bwhy is it (?:blank|empty|showing)\b|^(?:把)?(?:标题|標題|数字|數字)(?:放|大|小|改)|还能(?:加|做)什么|還能(?:加|做)什麼|^(?:为什么|為什麼)显?示?顯?示?零|^(?:能不能|能)(?:显示|顯示)(?:连续|連續)|(?:字|数字|數字|标题|標題|图|圖|波浪|它).{0,2}(?:大|小)一[点點]|^(?:说|說)(?:得)?(?:简单|簡單)一[点點]|^say it (?:more simply|simpler)[.!]?$/i;
// ---- said while an app is being made ----
// A setting said bare: the app's name, how long something takes, how many there are. A timer is asked for with its
// own word, and is not one of these.
const NUM = String.raw`(?:\d{1,4}|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|forty|fifty|sixty|ninety|a hundred)`;
const TIME = `${NUM}[ -]?(?:seconds?|secs?|minutes?|mins?)`;
const ZN = String.raw`[\d一二两兩三四五六七八九十百半]+`, ZT = `${ZN}(?:秒(?:钟|鐘)?|分(?:钟|鐘)?)`;
const SET_SAID = [
  ['name', /^(?:call it|name it|rename it(?: to)?|(?:the |its )?name (?:is|should be)) (?!a (?:day|night|week)\b|quits\b|off\b|even\b)\S.{0,39}$/i],
  ['name', /^(?:把?(?:它的)?名字(?:改成|改为|改為|换成|換成|叫)|改名(?:为|為|叫|成)|(?:把它)?改叫(?:它|做|作)?|叫它(?:做|作)?)(?!.*(?:什么|什麼|[吗嗎呢]$))[\p{L}\d ·-]{1,20}$/u],
  ['each', new RegExp(`^(?:${TIME} (?:each|apiece|(?:a|per) (?:person|turn|speaker|round|player)|for (?:each|every) (?:one|person|speaker))|(?:each|every) (?:one|person|speaker|turn|round|player) (?:gets? |has |is )?${TIME})$`, 'i')],
  ['each', new RegExp(`^每(?:个|個)?(?:人|轮|輪|组|組|次)${ZT}$`, 'u')],
  ['rest', new RegExp(`^(?:rest(?: (?:for|is|of))? ${TIME}(?: (?:each|between (?:them|turns|rounds|sets)))?|${TIME} (?:of )?rest)$`, 'i')],
  ['rest', new RegExp(`^(?:休息(?:时间|時間)?(?:改成|改为|改為)?${ZT}|${ZT}休息)$`, 'u')],
  ['work', new RegExp(`^(?:work(?: (?:for|is|of))? ${TIME}(?: each)?|${TIME} (?:of )?work)$`, 'i')],
  ['work', new RegExp(`^(?:练|練|运动|運動|工作|发言|發言)(?:时间|時間)?(?:改成|改为|改為)?${ZT}$`, 'u')],
  ['rounds', new RegExp(`^(?:${NUM} (?:rounds|sets)|${ZN}(?:轮|輪|组|組))$`, 'iu')],
  ['goal', new RegExp(`^(?:(?:goal|target)(?: of| is)? ${NUM}|(?:目标|目標)${ZN})$`, 'iu')],
];
const BEFORE = /^(?:(?:and|also|oh|now|then|please|ok(?:ay)?)[, ]+)+|^(?:还有|還有|另外|然后|然後|请|請)[，, ]*/i;
/** What a bare sentence sets: 'name', 'each', 'rest', 'work', 'rounds' or 'goal'; '' for none. */
export function setsIt(text) {
  const t = String(text).trim().replace(BEFORE, '').replace(/(?: please)?[.!。！]+$/, '');
  return SET_SAID.find(([, is]) => is.test(t))?.[0] ?? '';
}
/** "also show which hour was worst": one more thing for the screen in front of the wearer. */
const MORE_OF_IT = /^(?:(?:and|oh|ok(?:ay)?|please|now|then)[, ]+)*also (?:show|add|display|count|include)\b(?! me\b)|^(?:另外|顺便|順便)?(?:也|还要|還要|同时|同時)(?:要)?(?:显示|顯示)(?!.*[吗嗎][？?]?$)/i;
export const adds = (text) => MORE_OF_IT.test(String(text).trim()) && !ELSEWHERE.test(text) && !IN_THE_ROOM.test(text) && !/\bhow to\b/i.test(text);
// a new name asked for, in the words of a longer wish
// Only the app's own name: "add a button called Clear" and "rename the button" name something else.
const IT = String.raw`(?:it|this|that|(?:the |this |my )?app)`, NOT_OF_ANOTHER = String.raw`(?! (?:to|in|on|of|for) (?!it\b|(?:the |this )?app\b))`;
const RENAMES = new RegExp([String.raw`\bre-?name ${IT}\b`, String.raw`\bre-?name (?:to|as)\b`, String.raw`\bcall ${IT}\b`, String.raw`\bname ${IT}\b`,
  String.raw`\b(?:be|have (?:it|the app)|make (?:it|the app)|it(?:['’]s| is)?|app(?: is)?) called\b(?! it\b)`,
  String.raw`\b(?:new|different|another|better|shorter|longer) (?:name|title)\b${NOT_OF_ANOTHER}`,
  String.raw`\bchange (?:the |its |this )?(?:app(?:['’]s|s)? )?(?:name|title)\b${NOT_OF_ANOTHER}`,
  String.raw`(?:^|\b(?:its|the|app(?:['’]s)?) )(?:name|title) (?:to|should be|is)\b`].join('|'), 'i');
const ZH_RENAMES = /改名|名字(?:改|换|換|叫)|(?:改|换|換)(?:个|個)?名|叫(?:它|做|作)|(?:标题|標題)(?:改[成为為]|换成|換成)/;
const ZH_ANOTHER = /按钮|按鈕|列表|清单|清單|一行|那行|这行|這行|添加|增加|新增|加(?:上)?(?:一)?[个個]/, ZH_ITS = /(?:应用|應用|它)的?名字/;
const ADDED = /\b(?:add|put|create|show)\b.*\band (?:call|name) (?:it|that|this)\b/i;
/** Is a new name asked for in it? The forms that are kept while an app is made (setsIt) count, and the ones above. */
export const renames = (wish) => String(wish).split(/[;；] ?/).some((part) => setsIt(part) === 'name'
  || (RENAMES.test(part) && !ADDED.test(part)) || (ZH_RENAMES.test(part) && (ZH_ITS.test(part) || !ZH_ANOTHER.test(part))));
/** The change that waits, with one more: settings and "also show" are added to it, and the same setting again takes its
 *  place. Anything else: the newest alone, as before. */
export function joined(waiting, change) {
  const kind = setsIt(change), keeps = (x) => Boolean(setsIt(x)) || adds(x), before = String(waiting ?? '').split(/[;；] ?/).filter(Boolean);
  if (!keeps(change) || !before.length || !before.every(keeps)) return change;
  return [...before.filter((x) => x !== change && !(kind && setsIt(x) === kind)), change].join(/\p{Script=Han}/u.test(change) ? '；' : '; ');
}
/** Surely about the screen: the builder is asked before the other features. */
export const shapes = (text) => SHAPES.test(text) && !ELSEWHERE.test(text);
const ORDER = /^(?:(?:and|also|now|then|please|ok|okay)[, ]+)*(?:(?:can|could|would) you (?:please )?)?(?:make|turn|put|show|add|remove|move|change|hide|use|keep|count)\b/i;
const OF_IT = /\b(?:it|this|that|one|app|screen|numbers?|title|goal|bigger|smaller|instead)\b/i;
const WOULD = /\b(?:could|can|should) it\b|\b(?:can|could|should) we (?:add|show|have|make|count|put)\b|\b(?:what if|how about) (?:it|we)\b|^it (?:should|could|needs?|is (?:blank|empty|wrong|too)|looks? (?:wrong|odd|bad))\b/i;
const ASKS = /^(?:which|is|are|how|what|why|who|where|when|do|does|did)\b/i;
const ZH_PART = /应用|應用|屏幕上|螢幕上|标题|標題|数字|數字|(?<!其)它/, ZH_DO = /加|放|改|换|換|去掉|删|刪|显示|顯示|大|小/, ZH_ASKS = /什么|什麼|怎么|怎麼|多少|哪|吗|嗎/;
const ZH_ORDER = /^(?:再)?(?:加上|加一个|加一個|去掉)/;
/** Only perhaps about it: one card asks. A question, a wish to know how, and everyday talk are not. */
export function mightShape(text) {
  const t = String(text).trim().replace(/\b(?:um+|uh+|er+)\b[, ]*/gi, '');
  if (shapes(t) || adds(t)) return true;
  if (ASKS.test(t) || /\bhow to\b/i.test(t)) return false;
  if (/\p{Script=Han}/u.test(t)) return (!ZH_ASKS.test(t) && (ZH_ORDER.test(t) || (ZH_PART.test(t) && ZH_DO.test(t)))) || (!ZH_WHAT.test(t) && ZH_WANTS.test(t));
  if (MORE.test(t)) return true;
  return (ORDER.test(t) && OF_IT.test(t)) || /^(?:add|show|hide|remove) \S/i.test(t) || WOULD.test(t);
}
// the ways people shape what is on the display without naming it
const MORE = /^(?:(?:and|also|add)[, ]+)*(?:can|could|would) (?:you|we|the \w+) (?:please )?(?:make|show|add|put|count|call|go|drop)\b(?<=^(?=.*\b(?:it|that|one|goal|bigger|smaller|days|streak|score|line|wave|player|total|count|two)\b).*)|^(?:call|name|rename) it\b|^count\b.*\bat a time\b|^(?:one|two|three|five|ten|twelve|twenty|\d+) \w+ (?:is|would be) better\b|\b(?:a )?bit (?:less|more) \w+|\bgoal\b.{0,12}\bgoal\b|\b(?:numbers?|title|name|text),? (?:bigger|smaller)\b|^(?:add )+a\b|\bthe other way (?:round|around)\b/i;
const ZH_WANTS = /^(?:能不能|能)?(?:再)?(?:加|放|显示|顯示|去掉|改|换|換)(?:一|个|個|上|连|連|最)|(?:分数|分數|天|行|玩家|图案|圖案|目标|目標).{0,6}(?:加|放|改|大|小|减|減|显示|顯示)|(?:加|放|改|减|減|显示|顯示).{0,6}(?:分数|分數|玩家|图案|圖案|目标|目標|天)|^[一二两兩三四五六七八九十]+\S{0,3}(?:比较好|比較好|更好)|^一次加/;
const ZH_WHAT = /什么|什麼|怎么|怎麼|多少|哪|几点|幾點|天气|天氣|明天|衣服/;
// With the app on the display a sentence is about it unless it plainly is not. This is the list of what is not.
const HI = /^(?:hi|hello|hey|thanks?|thank you|good (?:morning|night|evening|afternoon)|good ?bye|bye|see you|sorry|cool|nice|great|wow|whatever|never ?mind|oh well|what a pity|hmm+|(?:ok(?:ay)?[ ,]*)+(?:good night|bye|thanks)?|yes|yeah|no thanks?|no thank you)\b[\s.,!]*(?:never ?mind)?[.!]?$/i;
const WORLD = /^(?:so tired,? )?(?:who|whos|what|whats|when|where|why|which|how|is|are|am|was|were|do|does|did|will|would|has|have|should i|can i|could i|may i)\b/i;
const OF_THE_APP = /\b(?:could|can|should|does|did|will|would) (?:it|we|this|the app)\b|\bwhy (?:is |does |is not )?(?:it|this|the app|the screen)\b|^is (?:it|this) (?:showing|blank|empty|broken|wrong)\b|\bwhat (?:else )?(?:could|can|should|does) (?:it|we|this)\b/i;
const TO_SOMEBODY = /^(?:honey|mom|mum|dad|sweetie|guys)\b|^(?:(?:can|could|will|would) you )?(?:please )?(?:pass|grab|get|bring|hand me|open the|close the|turn (?:on|off)|help me|wait|come|look at|listen|hold on)\b|^(?:maybe we|can we (?:get|go|eat|have|leave)|we (?:should|have to|need to)|let me|let us|let's (?:go|get|eat|leave)|i need (?:a|some|to)|i have to|i(?:'ll| will)\b|i(?:'m| am) (?!not)|give it to me|i (?:can'?t|cannot) believe|it looks like (?:rain|snow)|see\b|tell (?:me|him|her|them)|translate|give me|explain|define|spell|remind|call (?!it\b)|text |email |send |search|google|play |talk to)\b|\bhow (?:do|can|to)\b|\bfor (?:dinner|lunch|breakfast)\b|\bmake me a (?:sentence|poem|joke|list)\b|\binto (?:spanish|french|german|chinese|english)\b/i;
const ZH_NOT = /什么|什麼|怎么|怎麼|怎样|多少|多久|多远|多遠|哪|谁|誰|为什么|為什麼|几点|幾點|等于|[吗嗎呢][？?]?$|^(?:谢谢|謝謝|你好|早上好|晚安|好的|好啊|算了|没事|沒事|哦|嗯|讲|講|说个|說個|给.{0,4}起|帮我把|幫我把|把.{0,8}翻译|翻译|翻譯|提醒我|打电话|发消息|我们走|我們走)|天气|天氣|明天|衣服|闹钟|鬧鐘|[灯燈窗门門]/;
// 能加一行提醒吗 asks for a line on the screen, question mark and all. Not an alarm or a timer: those are CanUEven's
const ZH_CAN = /^(?:能不能|可不可以|能|可以)(?:帮我|幫我)?(?:再)?(?:加上?|显示|顯示)(?:一)?(?:行|个目标|個目標)(?!.{0,8}(?:闹钟|鬧鐘|计时|計時|清单|清單|日历|日曆))/u;
const SIGH = /^(?:(?:oh|ah|well)[ ,]+)?(?:that(?:['’]?s| is) (?:(?:a )?shame|too bad)|what a shame|too bad|真?可惜|好吧)[.!。！]*$/i;
// what says that a sentence may be about the app on the display, when nothing else does
const SIGN = /\b(?:it|this|that one|app|screen|instead|best|simpler|bigger|smaller|reminder)\b|\bbit (?:less|more)\b|\b(?:don['’]?t|do not) like\b|它|不喜欢|不喜歡|不是这样|不是這樣|不要这样|不要這樣|大|小|改|加|标题|標題|简单|簡單|连续|連續/i;
export const signOfApp = (text) => shapes(text) || SIGN.test(text) || PARTS.test(text) || FEEDBACK.test(String(text).trim()) || WHAT_ELSE.test(text);
// said to somebody in the room, or about food and shopping: a name of endearment, "your ...", "no more"
export const IN_THE_ROOM = /\b(?:sweetie|sweetheart|honey|darling|buddy)\b|\byour (?!app\b)\w+|\bno more[.!]?$|\b(?:eggs?|butter|milk|bread|flour|sugar|groceries)\b/i;
export function plainlyNot(text) {
  const t = String(text).trim().replace(/\b(?:um+|uh+|er+)\b[, ]*/gi, '');
  if (shapes(t) || ZH_CAN.test(t) || adds(t)) return false;
  if (!t || SIGH.test(t) || IN_THE_ROOM.test(t) || HI.test(t) || (t.match(/\S+/g) ?? []).length > 16) return true;
  if (/\p{Script=Han}/u.test(t)) return ZH_NOT.test(t) || t.length > 24;
  return TO_SOMEBODY.test(t) || (WORLD.test(t) && !OF_THE_APP.test(t));
}
/** Short words about what was just made or changed. */
export const FEEDBACK = /^(?:(?:a )?(?:bit |little )?(?:smaller|bigger)|(?:the )?other way (?:round|around)|swap (?:them|those|those two))(?: please)?[.!]?$/i;
const WHAT_ELSE = /\bwhat (?:else )?(?:could|can|should) (?:it|we)\b|\b(?:could|can|should) (?:it|we) (?:also |else )?(?:do|add|show|have|count|put|make)\b|\bthe app\b|它还能|它還能|还能(?:加|做)什么|還能(?:加|做)什麼/i;
// what an app is made of: a change that names one of these clearly speaks of the app
const PARTS = /\b(?:app|screen|display|numbers?|digits?|title|name|buttons?|colou?rs?|font|text|letters?|goal|score|count(?:er)?|total|picture|icon|lines?|tap|swipe|days?|streak)\b|^(?:please )?make (?:it|that) (?:bigger|smaller)\b|应用|應用|屏幕|螢幕|数字|數字|标题|標題|名字|按钮|按鈕|颜色|顏色|字|目标|目標|分数|分數|次数|次數|总数|總數|图|圖|天数|天數/i;
// Under the yes a sentence goes with no card only if it is an order about something the app is made of. In doubt, the card.
const AIMED = /^(?:(?:and|also|now|then|please|ok|okay)[, ]+)*(?:(?:can|could|would) you (?:please )?)?(?:make|turn|put|show|add|remove|move|change|hide|use|keep|count)\b|^(?:请|請|帮我|幫我|再)?(?:把|加|放|改|换|換|去掉|删|刪|显示|顯示)/i;
const THE_APP = /\bthe (?:app|screen)\b|应用|應用|屏幕|螢幕/i;
// one's own affairs, a day to come, somebody's name after "from": these are asked about, whatever else they say
const DOUBT = /\b(?:secret|until|till|password|him|her|them|phone)\b|\bfrom [A-Z]/;
/** Does the tap that was made cover this sentence? Only when it clearly speaks of the app; else one card asks again. */
export function clearly(text, name = '') {
  const t = String(text).trim();
  if (FEEDBACK.test(t)) return true;
  if (DOUBT.test(t) || ELSEWHERE.test(t)) return false;
  if (WHAT_ELSE.test(t) || THE_APP.test(t) || (name && t.toLowerCase().includes(String(name).toLowerCase()))) return true;
  const aimed = AIMED.exec(t);
  return Boolean(aimed) && PARTS.test(t.slice(aimed[0].length));
}
