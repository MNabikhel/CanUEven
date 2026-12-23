// Ways of saying, see ../chinese.mjs. Here: opening an app by its name, listing the apps, asking for a new
// one, captions, the interpreter, focus, breathing and the wearer's own talk.
//
// Speech rambles: lead-ins, a reason before or after the wish, a tag at the end, the app's name before or
// after the verb. So a sentence is cut into clauses, exactly one of which has to be the wish as a whole. The
// others may be anything short that is no question, no story and no second wish (see `aside`).
import { glassApps } from '../glassapps.mjs';
import { ZH_NAMES, codeOf, simplify } from '../languages.mjs';

// ---- clauses ------------------------------------------------------------------------------------
const clausesOf = (s) => s.split(/[，,。；;！!、]+/u).map((c) => c.trim()).filter(Boolean);
const QUESTION = /吗|怎么|怎样|如何|为什么|为啥|咋|意思|是不是|会不会|难不难|多少|[?？]/u;
const SECOND = /然后|顺便|还有|另外|帮|给|提醒|记得|记下|记一|叫我|叫他|取消|关掉|关闭|删|停掉|暂停|设|定个|订|放(?!工)|播|查|发给|买|开(?!会|工|心|始上)|别(?!吵|打扰|让)|不要(?!吵|打扰)|不想|不用|再(?![过练])/u;
const STORY = /昨|前天|上次|上回|以前|小时候|刚才|刚刚|如果|要是|的话|[说讲问道]的?$|[说讲]过/u;
/** A clause that takes the wish back, puts it off, says it was somebody else's, or says who it is said to. */
const NOT_NOW = /算了|不用了|不要了|开玩笑|免了|才怪|不(?:对|行|可以|许|是现在)|别了|^别$|先别|别急|没[讲说]|喊的$|歌名|价钱|是什么|下次|明天|后天|以后|来了|的时候$|^等|晚点|待会|再说|想想|还是|做不到|太难|听得懂|^(?:爸爸?|妈妈?|老公|老婆|老师(?:[讲说])?|同学们|大家|孩子们|宝贝|小(?![心声])[\u3400-\u9fff])$|叫我$/u;
/** A clause that may stand beside the wish. */
const aside = (c) => c.length <= 18 && !QUESTION.test(c) && !SECOND.test(c) && !STORY.test(c) && !NOT_NOW.test(c);
/** "讲来听听", "列给我瞧瞧": said after a wish, part of it. */
const TAG = /^(?:(?:列|讲|说|念)(?:出)?(?:来)?)?(?:给我|让我|给大家)?(?:看看|看一下|瞧瞧|听听)$/u;
/** The one clause that asks, as `find` reads it: what find returns, or null. */
function order(s, find) {
  const clauses = clausesOf(s).filter((c, i) => !i || !TAG.test(c));
  const found = clauses.map(find), at = found.findIndex(Boolean);
  if (at < 0 || found.filter(Boolean).length > 1) return null;
  return clauses.every((c, i) => i === at || aside(c)) ? found[at] : null;
}

// said before the verb: "我想", "帮我", "那我们来", "你给我"
const PRE = String.raw`(?:(?:可不可以|能不能|可以)?(?:帮我|帮忙|给我|替我)|麻烦|请|你|那就?|就|我想要?|我要|想要?|我们来|我们|咱们来|咱们|咱|大家来|大家|一起|来(?=玩)|现在|等一下|等下|快点|快|先)*\s*`;
// said after it: "开字幕先", "打开给我", "点开我看看"
const END = String.raw`(?:\s*(?:先|给我|我|一下|看看|看一下|看一眼|瞧瞧|看|出来|玩玩|玩一下|玩一局))*`;
const re = (source) => new RegExp(`^${source}$`, 'u');
const asks = (ways) => (c) => ways.some((way) => way.test(c));

// ---- an app by its name -------------------------------------------------------------------------
const APP = String.raw`(?:app|应用程序|应用程式|应用|小程序|小程式|游戏|程序|程式)`;
const THAT = String.raw`(?:\s*(?:那个|这个)?\s*${APP}|\s*那个|\s*这个)`;
// said before the name
const OPENS = String.raw`(?:打开|开启|启动|运行|点开|点进去?|叫出|调出|切到|跳到|进入|进一下|进|开一下|开下|开一开|开开|开个|开|玩一下|玩一玩|玩玩|玩一局|玩下|玩|用一下|用|来玩|来一?个|来一?局|来|open|launch|start)`;
// said after it
const OPENED = String.raw`(?:打开一下|打开|开一下|开下|开一开|开开|开起来|开出来|开给我看|点开|点出来|调出来|调出|叫出来|启动|玩一下|玩玩|open|开)`;
const LOOK = String.raw`(?:看一下|看看|看一眼|看|显示一下|显示|show me)`;
const MAYBE_OPEN = new RegExp(`${OPENS}|${OPENED}|${LOOK}`, 'u');

const escaped = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, String.raw`\s*`);

/** The app whose name is said in a clause that asks for it, or null. */
function appNamed(said, ctx) {
  const s = said.s.replace(/计画/gu, '计划');                   // 計畫 is what Taiwan writes for 计划
  if (!MAYBE_OPEN.test(s)) return null;
  const names = new Map();                  // a way the name can stand in the sentence -> the app
  for (const app of glassApps(ctx).store.list()) {
    if (app.broken) continue;
    for (const name of [app.zh?.name, app.name]) {
      if (!name) continue;
      for (const way of [name.toLowerCase(), simplify(name.toLowerCase())]) if (way.length > 1) names.set(way, app);
    }
  }
  if (!names.size) return null;
  const NAME = `(?<name>${[...names.keys()].sort((a, b) => b.length - a.length).map(escaped).join('|')})`;
  const mine = String.raw`(?:\s*(?:我的|那个|这个))?\s*`;
  const appOf = (said_) => [...names].find(([n]) => re(escaped(n)).test(said_))?.[1];
  const ways = [
    re(`${PRE}(?:把)?${OPENS}(?:一下)?${mine}${NAME}${THAT}?${END}`),
    re(`${PRE}(?:把)?${mine}${NAME}${THAT}?\\s*(?:帮我|给我)?\\s*${OPENED}${END}`),
    re(`${PRE}${LOOK}(?:一下)?${mine}${NAME}${THAT}${END}`),            // "看" alone may mean the calendar: "那个" or "app" is needed,
  ];
  const wishToSee = re(String.raw`(?:我)?想看(?:一下)?${mine}${NAME}`);    // and "我想看" only an app that reads nothing of the wearer's
  return order(s, (clause) => {
    for (const way of ways) {
      const name = clause.match(way)?.groups.name;
      if (name) return appOf(name) ?? null;
    }
    const seen = appOf(clause.match(wishToSee)?.groups.name ?? '');
    return seen && !seen.uses?.length ? seen : null;
  });
}

// ---- the list of apps ---------------------------------------------------------------------------
const APPS = String.raw`(?:app|应用程序|应用程式|应用|小程序|小程式)`;
const CAN = String.raw`(?:(?:是)?(?:我)?(?:可以|能)(?:用|开|打开|玩)(?:的)?)`;
const SHOWN = String.raw`(?:\s*(?:给我|让我)?(?:看看|看一下|瞧瞧|听听|给我))?`;
const LIST = [
  String.raw`(?:你)?(?:我(?:现在)?(?:都)?(?:装了|安装了|下了|有)(?:哪些|什么|啥)\s*${APPS}(?:可以用|能用)?)`,
  String.raw`(?:(?:现在)?(?:我|这里)?有(?:什么|哪些|啥)\s*${APPS}${CAN}?)`,
  String.raw`你(?:会|能|可以)(?:开|打开)(?:什么|哪些|啥)\s*(?:${APPS}|程式|程序)`,
  String.raw`${PRE}(?:把)?(?:我的)?\s*${APPS}(?:的)?(?:列表|清单)(?:调出来|打开|开一下|给我看|看一下|看看)`,
  String.raw`${PRE}(?:打开|开一下|调出|看一下|看看|显示)(?:一下)?(?:我的)?\s*${APPS}(?:的)?(?:列表|清单)`,
  String.raw`${PRE}(?:(?:列出来?|list\s*出?|显示|给我看|show me|看看|看一下)(?:一下)?)\s*(?:我)?(?:的)?(?:所有|全部)(?:的)?(?:我)?${CAN}?\s*${APPS}`,
  String.raw`${PRE}(?:我的)?(?:所有|全部)(?:的)?\s*${APPS}(?:都)?(?:列出来|列一下|list一下)`,
].map((way) => re(way + SHOWN));

// ---- a new app ----------------------------------------------------------------------------------
const ASK = String.raw`(?:(?:你)?(?:可不可以|能不能|可以)?(?:帮我|给我|帮忙|帮)|请|麻烦|我想要你|我要你|可不可以|能不能|可以|你)?`;
const MAKE = String.raw`${ASK}(?:新)?(?:做|弄|开发|制作|创建|写|捣鼓|搞|整|设计|make|build)(?:(?:一)?个|一下)\s*(?:新的?)?`;
const WANTED = String.raw`(?:我)?(?:想要|需要|要)(?:一)?个\s*(?:新的?|小)?`;
const THING = String.raw`(?:小)?(?:app|应用程序|应用程式|应用|小程序|小程式)`;
const PLAY = String.raw`(?:小\s*(?:game|游戏)|game)`;
const SEP = String.raw`(?:\s*(?:给我|给我用)?\s*[，,、：:。]\s*|\s*给我\s*)`;
const DOES = String.raw`((?:可以|能|用来|专门|帮|记|算|数|提醒|追踪|随机|显示|统计).{1,120})`;
const OUT = String.raw`(?:给我用用|给我用|给我|出来)*[呗吧啊呀啦吗]?`;
const BUILDS = [
  // "帮我新做个app，可以随机点名的那种", "我想要个新应用，专门数深蹲"
  new RegExp(`^(?:${MAKE}|${WANTED})${THING}${SEP}${DOES}$`, 'du'),
  // "程序" and "程式" are also code to be written for somebody: only for counting and keeping track
  new RegExp(`^${MAKE}(?:程序|程式)${SEP}((?:记|算|数|提醒|追踪)(?!.*(?:代码|函数|数组|排序|python|java)).{1,80}的)$`, 'du'),
];
/** "工具" is also a thing to hold: it counts only when what it does is something a program does. */
const DONE_BY_TOOL = /^(?:抽|记|算|数|提醒|追踪|随机|显示|统计|点名|分)/u;
// "做个倒数纪念日的app，结婚纪念日老忘", "做个记浇水的app给我", "捣鼓个抽签的工具出来"
const NAMED_BUILD = new RegExp(`^${MAKE}(?<does>[^，,。？?]{2,24}的)\\s*(?:${THING}|${PLAY}|(?<tool>小?工具))${OUT}(?<more>[，,。].{1,40})?$`, 'du');
// "做一个小game给我的孩子认字"
const FOR_BUILD = new RegExp(`^${MAKE}(?:${PLAY}|${THING})\\s*(给[^，,。？?吗]{2,30}?)吗?$`, 'du');
const BARE_BUILD = re(String.raw`(?:(?:帮我|给我)(?:新)?|新)(?:做|弄|开发)(?:一)?个\s*(?:新的?|小)?app`);
const ASKING = /多少|怎么|如何|怎样|难不难|难吗|吗|多久|什么|哪|觉得|[?？]/u;

/** The words from the clause that asks to the end, with where they start; what comes before is only a reason. */
function fromTheWish(s) {
  const marks = /[，,。；;！!]+\s*/gu, starts = [0, ...[...s.matchAll(marks)].map((m) => m.index + m[0].length)];
  const at = starts.findIndex((from) => new RegExp(`^(?:${MAKE}|${WANTED})`, 'u').test(s.slice(from)));
  return at >= 0 && clausesOf(s.slice(0, starts[at])).every(aside) ? [s.slice(starts[at]), starts[at]] : null;
}

function build(said) {
  const { cut } = said;
  if (BARE_BUILD.test(said.s)) return '做一个应用';
  const wish = fromTheWish(said.s);
  if (!wish) return null;
  const [s, from] = wish, own = (m, n) => cut(from + m.indices[n][0], from + m.indices[n][1]);
  let m = s.match(NAMED_BUILD);
  if (m && !ASKING.test(m.groups.does + (m.groups.more ?? '')) && !clausesOf(m.groups.more ?? '').some((c) => NOT_NOW.test(c) || STORY.test(c)) && (!m.groups.tool || DONE_BY_TOOL.test(m.groups.does))) {
    const part = (name) => cut(from + m.indices.groups[name][0], from + m.indices.groups[name][1]);
    return `做一个${part('does')}应用${m.groups.more ? part('more') : ''}`;
  }
  m = s.match(FOR_BUILD);
  if (m && !ASKING.test(m[1])) return `做一个应用，${own(m, 1)}`;
  for (const way of BUILDS) {
    m = s.match(way);
    if (m && !ASKING.test(m[1])) return `做一个应用，${own(m, 1)}`;
  }
  return null;
}

// ---- captions -----------------------------------------------------------------------------------
const SUBTITLES = String.raw`(?:(?:实时|即时)?字幕|(?:live )?captions?)`;
const CAPTIONS = [
  re(`${PRE}(?:打开|开启|启动|开一下|开下|开个|开|上个|上一下|上|来个|加个)(?:一下)?\\s*${SUBTITLES}(?:模式)?${END}`),
  re(`${PRE}(?:把)?${SUBTITLES}(?:模式)?\\s*(?:帮我|给我)?\\s*(?:打开|开一下|开下|开起来|开出来|开)${END}`),
  re(`${PRE}(?:开始听|听着)?(?:把)?(?:他们?|她们?|对方|大家|别人)(?:讲|说)(?:的)?(?:话)?(?:打成字|打出来|写出来|转成文字|变成文字)(?:给我看)?`),
];
const NO_CAPTIONS = re(`${PRE}(?:关一下|关掉一下|停一下)\\s*${SUBTITLES}`);
/** "帮我听着，把他们讲的打出来": the first clause belongs to the second. */
const writing = (s) => s.replace(/^((?:帮我)?(?:开始)?听着?)[，,]\s*(?=把)/u, '');

// ---- the interpreter ----------------------------------------------------------------------------
const PARTY = String.raw`(?:(?:这个?|那个?|这位|那位)?\s*(?:老外|外国人|uncle|auntie)|对面(?:这位|那位|的人)?|对方|他们?|她们?|这位|那位|这个人|那个人)`;
const TRANSLATE = String.raw`(?:翻译|口译|传译|翻)(?:一下)?`;
const LIVE = String.raw`(?:即时|实时|同声)(?:口译|传译|翻译)`;
// enough on its own
const INTERPRET = [
  re(`${PRE}(?:翻译|口译|翻)(?:一下)?\\s*${PARTY}(?:在)?(?:讲|说)(?:的话|的|什么|啥)?`),
  re(`${PRE}(?:开个|开一下|开下|开|开始|打开|启动|来个)?(?:一下)?${LIVE}(?:一下)?`),
  re(`${PRE}(?:开个|开一下|开下|开|开始|打开|启动)(?:一下)?(?:翻译|口译)(?:模式|功能)?${END}`),
];
// only beside a clause that says who or which language
const HELP = re(`${PRE}(?:(?:当|做)(?:我的|一下)?翻译|${TRANSLATE}(?:成(?:中文|华语|国语))?)`);
const NATION = { 日本: '日语', 韩国: '韩语', 法国: '法语', 德国: '德语', 西班牙: '西班牙语', 泰国: '泰语', 越南: '越南语' };
const WHO = [
  re(`(?:${PARTY}(?:在)?(?:讲|说)(?:的)?(?:是)?)?(?<lang>${ZH_NAMES})(?:的)?`),
  re(`${PARTY}(?:在)?(?:讲|说)(?:什么|啥)呢?`),
  re(`(?:我)?(?:要|想要?|得)?(?:跟|和)(?:一个|一位)?(?:(?<nation>${Object.keys(NATION).join('|')})|外国)(?:的)?(?:人|客人|客户|朋友|同事)(?:讲话|说话|聊天|聊|开会|谈)`),
];

function interpret(s) {
  const clauses = clausesOf(s);
  if (!clauses.length || clauses.length > 3) return null;
  const at = clauses.findIndex((c) => HELP.test(c) || INTERPRET.some((way) => way.test(c)));
  if (at < 0) return null;
  let language = '', party = INTERPRET.some((way) => way.test(clauses[at]));
  for (const [i, c] of clauses.entries()) {
    if (i === at) continue;
    const m = WHO.map((way) => c.match(way)).find(Boolean);
    if (!m) { if (aside(c)) continue; return null; }
    language = m.groups?.lang ?? NATION[m.groups?.nation] ?? language; party = true;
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
const FOCUSING = String.raw`(?:专注|专心|focus)`;
const HOW_LONG = String.raw`(?:\s*(?:半|[一二两三四五\d]+)\s*个?(?:半)?(?:小时|钟头)(?:那种)?)?`;
const FOCUS = [
  re(`${PRE}(?:开始|开启|启动|进入|开一下|开下|开个|开)(?:一下)?(?:一?个)?\\s*(?:番茄钟那种)?${FOCUSING}\\s*(?:模式|时间)?${END}`),
  re(`${PRE}(?:开始|启动|开一下|开个|开)(?:一下)?(?:一?个)?番茄钟`),
  re(`(?:我要|我想|帮我)?\\s*${FOCUSING}\\s*(?:模式)(?:打开|开一下|开起来|开)?`),
  re(`(?:我要|我得)\\s*(?:focus|专注)了?`),
  re(`${PRE}${FOCUSING}${HOW_LONG}(?:那种)`),
];
const GUIDE = String.raw`(?:请)?(?:你)?(?:带我|带着我|陪我|跟我一起|跟着你|跟你)`;
const BREATHE = [
  re(`${GUIDE}(?:一起)?(?:做|来)?(?:几下|几个|几次|一下|个|那个)?(?:深呼吸|呼吸练习|吸气吐气|吸气呼气|喘(?:一)?口气)(?:几下|几次|一下)?`),
  re(`${PRE}(?:开始|开一下|开个|开|打开)(?:一下)?(?:深呼吸|呼吸练习)`),
];

// ---- the wearer's own talk ----------------------------------------------------------------------
const NOTES = String.raw`(?:演讲稿|讲稿|发言稿)`;
const REHEARSE = [
  re(`(?:下午|等下|今晚)?${PRE}(?:陪我|带我)(?:排练|练习|练|过)(?:一下|一遍)?(?:我的)?(?:演讲稿?|讲稿|发言稿?)`),
  re(`${PRE}(?:排练|练习|练|过)(?:一下|一遍)?我的(?:${NOTES}|发言)`),
];
const OPEN_NOTES = [re(`${PRE}(?:打开|开一下|调出)(?:一下)?我的${NOTES}(?:打开)?`), re(`${PRE}(?:把)?我的${NOTES}(?:打开|开一下|调出来)${END}`)];

function talk(s) {
  if (order(s, asks(REHEARSE))) return '排练我的演讲';
  if (!order(s, asks(OPEN_NOTES))) return null;
  return /我(?:要|想)(?:排练|练习|练)/u.test(s) ? '排练我的演讲' : '打开我的演讲';
}

export function means(heard, ctx) {
  const said = heard, { s } = said;
  const app = appNamed(said, ctx);
  if (app) { const name = app.zh?.name ?? app.name; return /\p{Script=Han}/u.test(name) ? `打开${name}` : `open ${name}`; }
  if (order(s, asks(LIST))) return '我有哪些应用';
  if (order(writing(s), asks(CAPTIONS))) return '打开字幕';
  if (order(s, (c) => NO_CAPTIONS.test(c))) return '关闭字幕';
  if (order(s, asks(FOCUS))) return '开始专注';
  if (order(s, asks(BREATHE))) return '开始呼吸练习';
  return build(said) ?? interpret(s) ?? howToSay(said) ?? talk(s);
}
