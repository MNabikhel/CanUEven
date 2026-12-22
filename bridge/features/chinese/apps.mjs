// Ways of saying, see ../chinese.mjs. Here: opening an app by its name, listing the apps, asking for a new
// one, captions, the interpreter, focus, breathing and the wearer's own talk.
//
// Every pattern takes a whole clause. Around the clause that asks may stand a short reason ("我们打羽毛球"),
// never a second wish or a question.
import { glassApps } from '../glassapps.mjs';
import { ZH_NAMES, codeOf, simplify } from '../languages.mjs';

// ---- clauses ------------------------------------------------------------------------------------
const REASON = /^(?:我|咱|他|她|对方|让它|让他|大家|开会了?$|要开会|决定|中午|晚上|今晚|早上|下午|等下|等一下要|有点|好紧张|太)/u;
const NOT_A_REASON = /吗|怎么|怎样|如何|为什么|为啥|意思|别|不要|不想|不用|然后|顺便|还有|再帮|帮我|取消|关/u;
/** The one clause that asks, as `find` reads it: what find returns, or null. The other clauses are reasons. */
function order(s, find) {
  const clauses = s.split(/[，,。；;！!]+/u).map((c) => c.trim()).filter(Boolean);
  const found = clauses.map(find), at = found.findIndex(Boolean);
  if (at < 0 || found.filter(Boolean).length > 1) return null;
  return clauses.every((c, i) => i === at || (c.length <= 16 && REASON.test(c) && !NOT_A_REASON.test(c))) ? found[at] : null;
}

// said before the verb: "我想", "帮我", "我们来"
const PRE = String.raw`(?:(?:可不可以|能不能|可以)?(?:帮我|帮忙|给我|替我)|麻烦|请|我想要?|我要|我们来|我们|咱们来|咱们|咱|大家来|来(?=玩)|现在|快点|快)*\s*`;
const re = (source) => new RegExp(`^${source}$`, 'u');

// ---- an app by its name -------------------------------------------------------------------------
const APP = String.raw`(?:app|应用程序|应用程式|应用|小程序|小程式|游戏|程序)`;
const THAT = String.raw`(?:\s*(?:那个|这个)?\s*${APP}|\s*那个|\s*这个)`;
const OPENS = String.raw`(?:打开|开启|启动|运行|点开|调出|切到|进入|进一下|进|开一下|开下|开开|开个|开|玩一下|玩一玩|玩玩|玩一局|玩|来玩|来一?个|来一?局|open|launch|start)`;
const OPENED = String.raw`(?:打开一下|打开|开一下|开下|开开|开起来|点开|调出来|调出|启动|玩一下|玩玩|open)`;
const LOOK = String.raw`(?:看一下|看看|看一眼|看|显示一下|显示|show me)`;
const AFTER = String.raw`(?:\s*(?:玩玩|玩一下|玩一局|看看|看一眼|看一下|一下|出来))?`;
const MAYBE_OPEN = new RegExp(`${OPENS}|${OPENED}|${LOOK}`, 'u');

const escaped = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, String.raw`\s*`);

/** The app whose name is said in a clause that asks for it, or null. */
function appNamed(said, ctx) {
  if (!MAYBE_OPEN.test(said.s)) return null;
  const names = new Map();                  // a way the name can stand in the sentence -> the app
  for (const app of glassApps(ctx).store.list()) {
    if (app.broken) continue;
    for (const name of [app.zh?.name, app.name]) {
      if (!name) continue;
      for (const way of [name.toLowerCase(), simplify(name.toLowerCase())]) if (way.length > 1) names.set(way, app);
    }
  }
  if (!names.size) return null;
  const NAME = `(${[...names.keys()].sort((a, b) => b.length - a.length).map(escaped).join('|')})`;
  const mine = String.raw`(?:\s*(?:我的|那个|这个))?\s*`;
  const ways = [
    re(`${PRE}(?:把)?${OPENS}(?:一下)?${mine}${NAME}${THAT}?${AFTER}`),
    re(`${PRE}(?:把)?${mine}${NAME}${THAT}?\\s*${OPENED}(?:\\s*(?:看一眼|看看|看一下))?`),
    re(`${PRE}${LOOK}(?:一下)?${mine}${NAME}${THAT}${AFTER}`),          // "看" alone may mean the calendar: "那个" or "app" is needed
  ];
  return order(said.s, (clause) => {
    for (const way of ways) {
      const name = clause.match(way)?.[1];
      if (name) return [...names].find(([n]) => re(escaped(n)).test(name))?.[1] ?? null;
    }
    return null;
  });
}

// ---- the list of apps ---------------------------------------------------------------------------
const APPS = String.raw`(?:app|应用程序|应用程式|应用|小程序|小程式)`;
const LIST = [
  String.raw`(?:我(?:现在)?(?:都)?(?:装了|安装了|下了|有)(?:哪些|什么|啥)\s*${APPS}(?:可以用|能用)?)`,
  String.raw`(?:(?:现在)?(?:我)?(?:有)(?:什么|哪些|啥)\s*${APPS}(?:是)?(?:我)?(?:可以|能)(?:用|开|打开|玩))`,
  String.raw`${PRE}(?:把)?(?:我的)?\s*${APPS}(?:的)?(?:列表|清单)(?:调出来|打开|开一下|给我看|看一下|看看)`,
  String.raw`${PRE}(?:打开|开一下|调出|看一下|看看|显示)(?:一下)?(?:我的)?\s*${APPS}(?:的)?(?:列表|清单)`,
  String.raw`${PRE}(?:列出|显示|给我看|show me|list|看看|看一下)(?:一下)?\s*(?:我)?(?:的)?(?:所有|全部)(?:的)?\s*${APPS}`,
].map(re);

// ---- a new app ----------------------------------------------------------------------------------
const MAKE = String.raw`(?:(?:可不可以|能不能|可以)?(?:帮我|给我|帮忙)|请|麻烦|我想要你|我要你)?(?:新)?(?:做|弄|开发|制作|创建|写|make|build)(?:一)?个\s*(?:新的?|小)?`;
const WANTED = String.raw`(?:我)?(?:想要|需要|要)(?:一)?个\s*(?:新的?|小)?`;
const THING = String.raw`(?:app|应用程序|应用程式|应用|小程序|小程式)`;
const SEP = String.raw`(?:\s*(?:给我|给我用)?\s*[，,、：:。]\s*|\s*给我\s*)`;
const DOES = String.raw`((?:可以|能|用来|专门|帮|记|算|数|提醒|追踪|随机|显示|统计).{1,120})`;
const BUILDS = [
  // "帮我新做个app，可以随机点名的那种", "我想要个新应用，专门数深蹲"
  new RegExp(`^(?:${MAKE}|${WANTED})${THING}${SEP}${DOES}$`, 'du'),
  // "程序" and "程式" are also code to be written for somebody: only for counting and keeping track
  new RegExp(`^${MAKE}(?:程序|程式)${SEP}((?:记|算|数|提醒|追踪)(?!.*(?:代码|函数|数组|排序|python|java)).{1,80}的)$`, 'du'),
];
// "做个倒数纪念日的app，结婚纪念日老忘"
const NAMED_BUILD = new RegExp(`^${MAKE}([^，,。？?]{2,24}的)\\s*${THING}(?:给我用用|给我)?[呗吧啊呀啦]?([，,。].{1,40})?$`, 'du');
const BARE_BUILD = re(String.raw`(?:(?:帮我|给我)(?:新)?|新)(?:做|弄|开发)(?:一)?个\s*(?:新的?|小)?app`);
const ASKING = /多少钱|怎么|如何|怎样|难不难|难吗|吗$|多久|要多少|什么意思|觉得|[?？]/u;

function build(said) {
  const { s, cut } = said;
  if (BARE_BUILD.test(s)) return '做一个应用';
  let m = s.match(NAMED_BUILD);
  if (m && !ASKING.test(s)) return `做一个${cut(...m.indices[1])}应用${m[2] ? cut(...m.indices[2]) : ''}`;
  for (const way of BUILDS) {
    m = s.match(way);
    if (m && !ASKING.test(m[1])) return `做一个应用，${cut(...m.indices[1])}`;
  }
  return null;
}

// ---- captions -----------------------------------------------------------------------------------
const SUBTITLES = String.raw`(?:(?:实时|即时)?字幕|(?:live )?captions?)`;
const CAPTIONS = re(`${PRE}(?:(?:打开|开启|启动|开一下|开个|开|上个|上一下|来个|加个)(?:一下)?\\s*${SUBTITLES}(?:模式)?|${SUBTITLES}(?:打开|开一下|开起来))`);
const WRITE_IT = re(`${PRE}(?:开始听|听着)?(?:把)?(?:他们?|她们?|对方|大家|别人)(?:讲|说)(?:的)?(?:话)?(?:打成字|打出来|写出来|转成文字|变成文字)(?:给我看)?`);
const NO_CAPTIONS = re(`${PRE}(?:关一下|关掉一下|停一下)\\s*${SUBTITLES}`);
/** "帮我听着，把他们讲的打出来": the first clause belongs to the second. */
const writing = (s) => s.replace(/^((?:帮我)?(?:开始)?听着?)[，,]\s*(?=把)/u, '');

// ---- the interpreter ----------------------------------------------------------------------------
const PARTY = String.raw`(?:对面(?:这位|那位|的人)?|对方|他们?|她们?|这位|那位|这个\s*(?:uncle|auntie|人)|那个\s*(?:uncle|auntie|人))`;
const INTERPRET = [
  re(`${PRE}(?:翻译|口译)(?:一下)?\\s*${PARTY}(?:在)?(?:讲|说)(?:的话|的|什么|啥)?`),
  re(`${PRE}(?:开个|开一下|开|开始|打开|来个)?(?:即时|实时|同声)(?:口译|传译|翻译)(?:一下)?`),
  re(`${PRE}(?:帮我)?翻译`),                                              // only beside a clause that says who or which language
];
const THEY_SPEAK = re(`(?:${PARTY}(?:讲|说)(?:的)?(?:是)?(${ZH_NAMES})|(${ZH_NAMES})的)`);

function interpret(s) {
  const clauses = s.split(/[，,。；;！!]+/u).map((c) => c.trim()).filter(Boolean);
  if (!clauses.length || clauses.length > 3) return null;
  const at = clauses.findIndex((c) => INTERPRET.some((way) => way.test(c)));
  if (at < 0) return null;
  let language = '', party = !INTERPRET[2].test(clauses[at]);
  for (const [i, c] of clauses.entries()) {
    if (i === at) continue;
    const m = c.match(THEY_SPEAK);
    if (!m) return null;
    language = m[1] ?? m[2]; party = true;
  }
  if (!party) return null;                                                 // "帮我翻译" alone can mean the last answer
  return language && codeOf(language) !== 'zh' ? `开始${language}翻译` : '开始翻译';
}

/** "“几时放工”用英文怎样讲": the interpreter knows 怎么说. */
function howToSay(said) {
  const m = said.s.match(new RegExp(`^(.{1,200}?)[，,\\s]*(?:用)?(${ZH_NAMES})(?:要)?怎样(?:讲|说)$`, 'du'));
  return m && /^["“「『']/u.test(m[1]) ? `${said.cut(...m.indices[1])}用${m[2]}怎么说` : null;
}

// ---- focus and breathing ------------------------------------------------------------------------
const FOCUS = [
  re(`${PRE}(?:开始|开启|启动|进入|开一下|开个|开)(?:一下)?(?:一?个)?\\s*(?:番茄钟那种)?(?:专注|focus)\\s*(?:模式|时间)?`),
  re(`${PRE}(?:开始|启动|开一下|开个|开)(?:一下)?(?:一?个)?番茄钟`),
];
const BREATHE = re(`(?:请)?(?:带我|陪我|跟我一起)(?:做|来)?(?:几下|几个|几次|一下|个)?深呼吸(?:几下|几次|一下)?`);

// ---- the wearer's own talk ----------------------------------------------------------------------
const NOTES = String.raw`(?:演讲稿|讲稿|发言稿)`;
const REHEARSE = [
  re(`(?:下午|等下|今晚)?${PRE}(?:陪我|带我)(?:排练|练习|练|过)(?:一下|一遍)?(?:我的)?(?:演讲稿?|讲稿|发言稿?)`),
  re(`${PRE}(?:排练|练习|练|过)(?:一下|一遍)?我的(?:${NOTES}|发言)`),
];
const OPEN_NOTES = re(`${PRE}(?:打开|开一下|调出)(?:一下)?我的${NOTES}(?:打开)?`);

function talk(s) {
  if (order(s, (c) => REHEARSE.some((way) => way.test(c)))) return '排练我的演讲';
  if (!order(s, (c) => OPEN_NOTES.test(c))) return null;
  return /我(?:要|想)(?:排练|练习|练)/u.test(s) ? '排练我的演讲' : '打开我的演讲';
}

export function means(heard, ctx) {
  const said = heard, { s } = said;
  const app = appNamed(said, ctx);
  if (app) { const name = app.zh?.name ?? app.name; return /\p{Script=Han}/u.test(name) ? `打开${name}` : `open ${name}`; }
  if (order(s, (c) => LIST.some((way) => way.test(c)))) return '我有哪些应用';
  if (order(writing(s), (c) => CAPTIONS.test(c) || WRITE_IT.test(c))) return '打开字幕';
  if (order(s, (c) => NO_CAPTIONS.test(c))) return '关闭字幕';
  if (order(s, (c) => FOCUS.some((way) => way.test(c)))) return '开始专注';
  if (order(s, (c) => BREATHE.test(c))) return '开始呼吸练习';
  return build(said) ?? interpret(s) ?? howToSay(said) ?? talk(s);
}
