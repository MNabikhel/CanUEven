// Ways of saying, see ../chinese.mjs: checklists, the to-do list, notes, quiz and flash cards.
// Every rule reads a whole sentence from its first character to its last, so that a question or a
// story that only mentions a list stays one. What a person named is cut out of their own characters.

import { thing } from '../../talk/things.mjs';

/** s.match with the places of the named groups: { g: { name: simplified }, own(name): as said }, or null. */
function read(said, pattern) {
  const m = said.s.match(new RegExp(pattern, 'du'));
  return m && { g: m.groups ?? {}, own: (name) => (m.indices.groups[name] ? said.cut(...m.indices.groups[name]) : ''), at: (name) => m.indices.groups[name] };
}

const QUESTION = /吗|什么|啥|怎么|怎样|如何|哪|谁|多少|几时|为什么|好不好|要不要|能不能|是不是|有没有/u;
const PARTICLE = '(?:啊|呀|喔|哦|噢|啦|leh|lah|lor)';
const COMMA = '[，,：:、 ]';

/** The list an order names, kept by its kind, so that "clear the shopping list" finds that one and no other. */
const into = (words) => (/购物|买菜|采购|采买|年货|shopping/u.test(words) ? '购物清单' : /行李|打包|旅行|出差|packing/u.test(words) ? '行李清单' : '清单');

// ---- the to-do list ---------------------------------------------------------------------------
const TODO = '(?:待办(?:事项|清单)?|to[- ]?do(?:[- ]?list)?|提醒事项)';

function todo(said) {
  if (read(said, `^(?:(?:看看?|看一?下|查一?下?|打开|显示|show)(?:一下)?(?:我)?(?:的)?${TODO}|(?:我的)?${TODO}(?:上|里面?)?(?:还)?有(?:什么|啥|哪些)(?:事情?)?(?:没做|要做|没完成)?(?:的)?)$`)) return '看看我的待办事项';
  const day = read(said, `^(?:我)?(?<day>今天|明天)的?(?:我的)?${TODO}(?:还)?有(?:什么|啥|哪些)$`);
  if (day) return `看看我的${day.g.day}的待办事项`;
  const add = read(said, `^(?:在)?(?:我的)?${TODO}(?:里面?|上|中)?(?:再)?(?:新增|添加|加上|加|add)(?:多)?(?:一(?:条|个|项))?${COMMA}*(?<task>.+)$`)
    ?? read(said, `^(?:把)?(?<task>.+?)(?:这件?事(?:儿|情)?)?(?:也)?(?:放进|放到|加到|加进|添加到|记到|写进)(?:我的)?${TODO}(?:里面?|上|中)?(?:去)?$`)
    // "加一个任务给老板回邮件"
    ?? read(said, `^(?:帮我)?(?:添加|新增|新建|加上|加)(?:一)?(?:个|条|项)(?:新的?)?(?:任务|待办(?:事项)?)(?![栏列管功提清])${COMMA}*(?<task>(?!的).+)$`);
  if (!add || /^(?:了|过|什么|啥|哪)|吗$|怎么|如何/u.test(add.g.task)) return null;
  // "我不要把这个放进待办", "在待办里加上，算了"
  if (/^(?:不了|不上|不进|功能|算了)|把|^(?:我|你)?(?:不|别(?!墅)|没|先别|千万)/u.test(add.g.task)) return null;
  return `把${add.own('task')}加到待办清单`;
}

// going through a list that is there ("开始过清单", "我到超市了，开始买东西清单"): it is shown, never written anew
const AT_SHOP = '(?:我(?:们)?(?:现在|已经)?(?:到|在)了?(?:超市|商店|店里|市场|菜场|菜市场)(?:里)?了?[，,。 ]*)?';
function goThrough(said, ctx) {
  const each = '(?:逐项|逐一|逐个|一项一项|一项项|一个一个|一个个)', which = '(?:我的?)?(?<which>待办(?:事项)?|购物|买菜|买东西|行李|打包|检查)?的?(?:清单|单子|list)';
  const m = read(said, `^${AT_SHOP}(?:(?:开始|来)${each}?(?:过|念|唸|读|看)(?:一下|一遍)?|${each}(?:过|念|唸|读)(?:一下|一遍)?|(?:过|念|唸|读)一遍)${which}$`);
  if (m) return /^待办/u.test(m.g.which ?? '') ? '打开待办清单' : '打开清单';
  if (read(said, `^${AT_SHOP}开始(?:买东西|购物|买菜|采购)的?(?:清单|单子)$`) && !/开始(?:购物|买菜|采购)的?(?:清单|单子)$/u.test(said.s)) return '打开清单';
  // "开始购物" alone: only where a list is held
  return ctx?.has?.includes('list') && read(said, `^${AT_SHOP}开始(?:买东西|购物|买菜|采购)$`) ? '打开清单' : null;
}

// ---- checklists -------------------------------------------------------------------------------
const KIND = '(?:购物|买菜|行李|打包|装备|检查)';
const LIST = `(?:(?:shopping|packing) ?list|${KIND}?(?:清单|单子|checklist|list)|购物单)`;
const MINE = '(?:我(?:的|那个|刚[刚才](?:那个)?)?|那个|这个)?';
const titleOf = (words) => (/购物|买|shopping/u.test(words) ? '购物清单' : /行李|打包|packing/u.test(words) ? '行李清单' : '检查清单');

/** Lines said one after another, each as it was said, without "还有", "再来" and the like. */
function lines(said, [from, to]) {
  const text = said.s.slice(from, to), out = [];
  // "三粒番茄一条鱼半斤虾": nothing between the lines but the next number
  const and = '(?<=[^，,、；;和跟]{2})[和跟](?![牛服面风尚田局鞋屁])(?=[^，,、；;]{2})';   // "和牛", "高跟鞋" are one line
  const marks = `[，,、；;]|还有|以及|${and}`;
  const between = new RegExp(marks, 'u').test(text) ? new RegExp(marks, 'gu') : /(?<=[^一二两三四五六七八九十半\d])(?=[一二两三四五六七八九十半\d]+[个粒条斤包盒把瓶袋颗只根])/gu;
  let start = 0;
  const keep = (end) => {
    let a = from + start, b = from + end;
    const many = '(?=[一二两三四五六七八九十半\\d点些个])';
    const lead = said.s.slice(a, b).match(new RegExp(`^\\s*(?:然后|还有|里面?放(?![机])|里面?有(?![机效])|(?:再来|再加)(?=把|[一二两三四五六七八九十半\\d点些个])|(?:再|有|要|放)${many})*(?:一下(?!子)|一个|个(?![护人体税性])|把(?=小?葱|青菜|香菜))?\\s*`, 'u'))[0].length;
    a += lead;
    b -= said.s.slice(a, b).match(new RegExp(`${PARTICLE}*\\s*$`, 'u'))[0].length;
    if (b > a) out.push(said.cut(a, b));
  };
  for (const m of text.matchAll(between)) { keep(m.index); start = m.index + m[0].length; }
  keep(text.length);
  return out;
}
const isLine = (l) => [...l].length <= 14 && !QUESTION.test(l) && !/[我你他她]|然后|发给|[吗呢]$/u.test(l);

function start(said) {
  const head = `(?:(?:开|建|新建|列|做|弄|写|记|拉|来)(?:一)?(?:个|张|份)?)?(?:新的?)?(?<title>${LIST}|清单|单子)`;
  const m = read(said, `^${head}${PARTICLE}*(?<sep>${COMMA})\\s*(?<rest>.+)$`)
    ?? read(said, `^(?<title>list)一下(?<sep>${COMMA})(?<rest>.+)$`)
    ?? read(said, `^(?:记下|记一下|列一?下)(?:这些)?(?<title>要买的(?:东西)?)(?<sep>[：:，,])(?<rest>.+)$`);
  if (!m) return null;
  const items = lines(said, m.at('rest'));
  // "不要牛奶", "香蕉不要了", "先这样" are not lines
  if (items.some((i) => /^(?:不要|不用|别(?!墅))|(?:不要了|不买了|算了|不用了)$|^(?:先)?这样$|^不想|好[累烦]/u.test(i))) return null;
  if (!items.length || !items.every(isLine) || (items.length < 2 && !/[：:]/u.test(m.g.sep))) return null;
  return `${titleOf(m.g.title)}：${items.join('，')}`;
}

// no line of a list: a person, "一件事", a length of time or money to be added up, a remark, something to write in
const NOT_A_LINE = /^(?:[他她它你我]们?|.?件事.*|.*(?:分钟|小时|块钱|利息)|名字|答案|照片)$|很难|太[难贵长]|多少|^不/u;
function add(said) {
  const verb = '(?:添加|加上|加入|加进|加到|加|添|add)';
  const m = read(said, `^(?:把)?(?<item>[^，,。]+?)(?:也|都)?(?:加到|加进|加入|添加到|放到|放进|写进|写到|记到)(?:${MINE})${LIST}(?:里面?|中|上)?(?:去)?$`)
    ?? read(said, `^(?:${MINE})${LIST}(?:里面?|上)?(?:也|再|还要|还得)?(?:多)?${verb}(?:多(?=[一二两三四五六七八九十\\d点些]))?(?<item>[^，,。]+)$`)
    ?? read(said, `^(?:对${COMMA}*)?还有(?<item>[^，,。]{1,12})${COMMA}+(?:也|别忘了|记得)?(?:加上|加进去|加进来|${verb}(?:进去)?)(?:(?:${MINE})${LIST}(?:里面?)?)?$`);
  if (!m) return buyToo(said);
  let [a, b] = m.at('item');
  a += said.s.slice(a, b).match(/^(?:(?:再|也|多)(?=[一二两三四五六七八九十\d点些个买加]))?(?:一下(?!子))?(?:一个|个(?![护人体税性])|点(?![心钞播火读]))?/u)[0].length;
  b -= said.s.slice(a, b).match(/(?:也|都)?$/u)[0].length;
  const item = said.s.slice(a, b);
  // "清单上加了牛奶" tells, "清单加什么好" asks, "清单添加功能" is about the list
  if (!item || /^(?:了|过|班|油|功能)/u.test(item) || QUESTION.test(item) || /[吗呢没]$|比较|应该/u.test(item)) return null;
  if (NOT_A_LINE.test(item)) return null;
  return `把${said.cut(a, b)}加到${into(said.s.replace(item, ''))}里`;
}

// "还要买面包" with no list spoken of: only a thing that everybody buys, so "还要买车" and remarks stay as they are
function buyToo(said) {
  // "买点面包": 点 and 些 say "some", and are no part of the thing (点心 is one)
  const m = read(said, '^(?:还要|还得|还有要|再)多?买(?:一?点儿?(?!心)|一?些)?(?<item>[^，,。]{1,8})$');
  return m && thing(m.g.item.replace(/^(?:[一二两三四五六七八九十半\d]+|点些?|一?点)[个盒瓶包斤袋箱块罐条把些]?/u, '')) >= 0 ? `把${m.own('item')}加到购物清单里` : null;
}

function show(said) {
  const list = `(?:${MINE})${LIST}`, look = '(?:给我看(?:一下|看)?|看看?|看一下|查一下|打开来?(?:看看?)?|念一下|读一下|显示|show(?:一下)?(?:出来)?(?:看看?)?)';
  const hit = read(said, `^(?:把)?${list}(?:给我|拿出来|打开来?)?(?:看看|看一下|打开|show(?:出来)?)$`)
    ?? read(said, `^(?:把)?${list}(?:给我看看?|给我看一下|打开来看看?|给我(?:念|读)一下)$`)
    ?? read(said, `^(?:看看?|看一下)(?:一下)?${list}(?:上|里面?)(?:还)?(?:有|剩)(?:什么|啥|哪些)$`)
    ?? read(said, `^(?:给我看(?:一下|看)?|看看?|看一下|打开|显示|show)(?:一下)?(?:我(?=那个))?${list}(?:给我)?(?:看看|看一下)?$`)
    ?? read(said, `^(?:我(?:的|那个|刚[刚才](?:那个)?))${LIST}(?:(?:上|里面?)?(?:还)?有(?:什么|啥|哪些)|${look})?$`)
    ?? read(said, `^(?:${list})(?:上|里面?)(?:还)?(?:有|剩)(?:什么|啥|哪些)(?:东西)?(?:(?:没|要)(?:买|带|拿|做)(?:的)?)?$`);
  return hit ? `打开${into(said.s)}` : null;       // a list that is named is that one
}

function make(said) {
  const verb = '(?:开始(?:列|做|弄|写)?|列成|列出|列|做|弄|整|拉|开(?!始)|建|写|准备|生成)';
  const some = '(?:一下)?(?:一)?(?:个|张|份)?';
  const thing = '(?:清单|单子|checklist|list)';
  const help = '(?:(?:能不能|可以|可不可以)?(?:帮我|给我|帮忙|你帮我)?)';
  const before = `(?:(?<pre>[^，,。]{2,24})[，,。 ]\\s*)?`;
  const m = read(said, `^${before}${help}${verb}${some}(?<body>[^，,。]{0,30}?)(?<thing>${thing})(?:吗)?$`)
    ?? read(said, `^(?<pre>[^，,。]{2,24}?)的?${thing}[，,]\\s*${help}${verb}(?:一下|一个|一张|一份)(?<body>)(?<thing>)$`)
    ?? read(said, `^${before}${help}(?:列一下|列出|列)(?<body>要(?:买|带|准备)(?:什么|啥|哪些东西))(?<thing>)$`);
  if (!m) return null;
  const { pre = '', body } = m.g;
  if (/怎么|如何|为什么|吗$|如果|[他她]|老师|老板|记得|记住/u.test(pre) || /^了|了一|什么好|怎么|如何|逐|^[过念唸读看买]/u.test(body)) return null;
  if (!pre && !body) return null;                                          // "列个清单": of what?
  // what was said before the wish belongs to the subject: "我要搬家了，弄个打包清单"
  let lead = '';
  if (pre) {
    let [a, b] = m.at('pre');
    a += said.s.slice(a, b).match(/^(?:我(?:们)?(?:要|想|得|打算|准备)?)?/u)[0].length;
    b -= said.s.slice(a, b).match(/了?$/u)[0].length;
    lead = said.cut(a, b);
  }
  const rest = m.own('body');
  const topic = `${lead}${lead && rest ? '，' : ''}${rest}${/^要(?:买|带|准备)(?:什么|啥|哪些东西)$/u.test(body) ? '的' : ''}${m.g.thing === '清单' ? m.own('thing') : '清单'}`;
  return [...topic].length > 40 || /^清[单單]$/u.test(topic) ? null : `列一个${topic}`;
}

// ---- notes ------------------------------------------------------------------------------------
const FORGET = '(?:忘掉|忘了|忘记|删掉|删除|清掉|去掉|delete掉|删了)';
const NOTED = '(?:刚[刚才]|之前|上次)?(?:我)?(?:让你|叫你)?(?:帮我)?记(?:下|住|着|著)?的';

function forget(said) {
  if (QUESTION.test(said.s)) return null;
  const tail = `(?:可以)?(?:${FORGET}|不用记了|不用了)(?:了)?(?:吧)?(?:${COMMA}+(?:帮我)?${FORGET}(?:了)?)?`;
  // only the one kept last, when nothing is named
  if (read(said, `^(?:把)?(?:(?:${NOTED})(?:那个|那条|那件事)|(?:那件事|那个|那条|这件事)(?=(?:儿)?不用记))(?:事儿?)?${tail}$`)) return '忘掉这个';
  const m = read(said, `^(?:把)?${NOTED}(?:那个|那条|那件)?(?<about>[^，,。]{1,12}?)(?:那个|那条|这个|这条|那件事)?(?:的?事儿?)?${tail}$`)
    ?? read(said, `^(?:把)?(?<about>[^，,。]{2,12}?)(?:那个|那条)(?:记录|笔记)?不用记了(?:${COMMA}+(?:帮我)?${FORGET}(?:了)?)?$`)
    ?? read(said, `^把(?<about>[^，,。]{2,12}?)(?:那个|那条)(?:记录|笔记)?(?:给)?(?:忘掉|忘了)$`);
  if (!m || /^(?:一切|所有|全部)|全部|所有|^[他她你]|不|别|没/u.test(m.g.about)) return null;
  // "停车位那条" is about where the car is, however that was said when it was kept
  return `忘掉关于${/^停车(?:位置?|的?地方)?$/u.test(m.g.about) ? '停车' : m.own('about')}`;
}

function ask(said) {
  if (/应该|可以|比较|最好|怎么|如何/u.test(said.s)) return null;
  const when = '(?:刚[刚才]|之前|上次)?';
  if (read(said, `^(?:我)?${when}(?:让|叫)你(?:帮我)?记(?:下|住|着|著)?(?:了|的)?(?:(?:那个|那件)?(?:事儿?|东西)?(?:是)?)?(?:什么|啥)(?:来着|来著|事儿?)?$`)) return '我让你记了什么';
  const remember = '(?:[，, ]*(?:你)?(?:还)?记(?:得|不记得)(?:不|吗|么)?)?';
  const where = `(?:放|搁|收|藏|塞)(?:在|到)?(?:了)?(?:哪(?:里|儿)?|什么地方)(?:了)?(?:来着|来著)?${remember}$`;
  const m = read(said, `^(?<about>[^，,。我你他她]{2,10}?)我(?:给)?${where}`)
    ?? read(said, `^我(?:把|的)?(?<about>[^，,。我你他她]{2,10}?)(?:给)?${where}`)
    ?? read(said, `^(?:我)?${when}(?:让|叫)你(?:帮我)?记(?:下|住|着|著)?的(?<about>[^，,。]{2,12}?)是(?:什么|啥|多少|几号|哪一?天|几)(?:号)?(?:来着)?$`)
    ?? read(said, `^(?<about>[^，,。我]{2,12}?)是(?:什么时候|哪一?天|几号|多少)[，, ]*我(?:之前|以前|上次)?(?:有)?(?:跟你(?:讲|说)|告诉(?:过)?你)(?:过)?(?:的)?$`);
  return m && !/忘|想不起/u.test(m.g.about) ? `关于${m.own('about')}我记过什么` : null;
}

// said to a person, or no thing to keep: "下次别这样", "我只讲一次", "点时间", "不用记"
const NOT_TO_KEEP = /下次别|^(?:不|别)(?:用|要)?记|只[讲说]一|^点(?!心)|^(?:宝贝|亲爱的)$/u;
function keep(said) {
  const lead = '(?:你)?(?:帮我)?';
  // after these words something must stand between, or "记住别人名字的方法" would be kept
  const m = read(said, `^${lead}(?:记住|记下来?|记着|记著|记好|记一下|记一笔|记个事|记事|note down)(?:${PARTICLE}+${COMMA}*|${COMMA}+)(?<text>.+)$`)
    ?? read(said, `^(?:你帮我|你)(?:记住|记下|记着|记著|记一下)${COMMA}*(?<text>.+)$`);
  if (!m || /什么|啥|怎么|哪|[吗呢]$|为什么|多少$|^(?:你|用|回答|要买)/u.test(m.g.text) || NOT_TO_KEEP.test(m.g.text)) return null;
  return `记住：${m.own('text')}`;
}

// ---- quiz and flash cards ---------------------------------------------------------------------
function quiz(said) {
  if (/怎么|如何|为什么|吗$/u.test(said.s)) return null;
  const many = '(?:几|一些|[一二三四五六七八九十]|\\d{1,2})';
  const few = `${many}(?:道|个)?(?:题目?|问题)`;
  const about = '(?<topic>[^，,。]{0,24}?)';
  const m = read(said, `^(?:帮我)?(?:来|出|给我出)${few}(?:关于)?${about}(?:的(?:题目?|问题))?(?:来)?(?:考考?|测测?|测试)(?:一下)?我(?!们)(?:一下)?(?:的)?(?<more>[^，,。]{0,20})$`)
    ?? read(said, `^(?:(?<pre>[^，,。]{2,16})[，,]\\s*)?(?:帮我)?抽考(?:一下)?(?:我)?(?:一下)?(?:的)?${about}$`)
    ?? read(said, `^quiz(?:一下)?我(?!们)(?:一下)?(?:的)?${about}$`)
    ?? read(said, `^(?:我)?(?:想)?(?:练一?下?|复习一?下?)${about}[，,]\\s*(?:你)?出题(?:目)?(?:来)?(?:问|考考?)我$`);
  // "出三道数学题考考我": the subject stands between the number and the word for question
  const other = m ? null : read(said, `^(?:帮我)?(?:来|出|给我出)${many}道(?<topic>[^，,。]{1,16}?)(?:题目?|问题)(?:来)?(?:考考?|测测?|测试)(?:一下)?我(?!们)$`);
  if (other) return `考考我${other.own('topic')}`;
  if (!m || /^[他她]/u.test(m.g.pre ?? '')) return null;
  return `考考我${m.own('topic').replace(/的$/u, '')}${m.own('more')}`;
}

function cards(said) {
  const card = '(?:单[词字]卡片?|字卡|闪卡|抽认卡|生词卡|记忆卡片?|学习卡片?|flash ?cards?|cards)';
  if (read(said, `^(?:我(?:要|想))?(?:来)?(?:背|刷|练习?|复习|打开)(?:一下|一会儿?|会儿?)?(?:我的)?${card}$`)) return '复习我的卡片';
  const teach = read(said, `^教我(?<rest>(?:一些|几个|几张|[一二三四五六七八九十\\d]{1,3}个)?[^，,。]{0,6}(?:语|文)[^，,。]{0,8}(?:单[词字]|词|短语|句子))$`);
  return teach && !QUESTION.test(teach.g.rest) ? `教我${teach.g.rest.replace(/单字/u, '单词')}` : null;
}

// ---- rambling speech --------------------------------------------------------------------------
// The sentence in clauses. One clause carries the wish; the others must be a reason or a tag that goes
// with that kind of wish, or the sentence stays a question. A wish with no free words in it (show, open,
// look up) is read as a bag of words: every part of it must be there, in any order, and nothing else.
const LEAD = /^(?:(?:哦对了?|对了|另外|然后|那个(?=帮|给|我)|等一?下(?=帮|给)|麻烦你?|拜托|请|你?帮我|帮忙|给我(?=[做开列出念读看])|你(?=[出抽考来帮记])))+/u;
const TAG = /(?:啊|呀|喔|哦|噢|啦|吧|呗|嘛|leh|lah|lor|ah|hor|就好了?|就可以了?|好了|好不好|一下下|拜托)+$/u;

function clauses(said) {
  const out = [];
  for (const m of said.s.matchAll(/[^，,。；;！!？?]+/gu)) {
    let a = m.index, t = m[0];
    const gap = t.length - t.trimStart().length; a += gap; t = t.trim();
    const lead = t.match(LEAD)?.[0].length ?? 0; a += lead; t = t.slice(lead).trimStart();
    t = t.replace(TAG, '').trimEnd();
    if (t) out.push({ t, a: said.s.indexOf(t, a), b: said.s.indexOf(t, a) + t.length });
  }
  return out;
}
const own = (said, c) => said.cut(c.a, c.b);
/** Every pattern of need is in t, and what is left is all made of the words of may. */
function bag(t, need, may) {
  for (const n of need) { if (!n.test(t)) return false; t = t.replace(n, '\0'); }
  return /^[\0 的]*$/u.test(t.replace(may, '\0'));
}
/** The clause that fits, when every other one fits `also`: [the wish, the others] or null. */
function one(parts, fits, also) {
  for (const c of parts) { const got = fits(c.t), rest = parts.filter((x) => x !== c); if (got && rest.every((x) => also.test(x.t))) return [got, rest, c]; }
  return null;
}

const BACKLOG = /没(?:有)?(?:做完|做好|干完|弄完|弄好|处理完?|完成|搞定|做|干|弄)|(?:要|该|得|需要)(?:办|处理|完成|做|干|弄|搞定|settle)/u;
const WHICH = /什么|啥|哪些|哪几(?:样|件|个|项)/u;
const DOING = /我|今天|待办|代办|to[- ]?do(?:[- ]?list)?|tasks?/u;
const TODO_MAY = /我|待办(?:事项|清单)?|代办(?:事项|清单)?|to[- ]?do(?:[- ]?list)?|tasks?|还|都|有|剩下?|下|欠着|事情?儿?|活儿?|东西|是|今天|要|看看?|一下|列|呢|了/gu;
function backlog(said) {
  const t = said.s.replace(/[，,。 ]*(?=是我)/u, '');
  if (/什么(?:事)?(?:我)?都|(?:是什么|是啥)$/u.test(t)) return null;          // "什么都没做", "todo list是什么"
  const named = /(?:待办|代办|to[- ]?do)/u.test(t);
  if (!bag(t, [WHICH, BACKLOG, DOING], TODO_MAY) && !(named && bag(t, [WHICH, DOING], TODO_MAY))) return null;
  return /今天/u.test(t) ? '看看我的今天的待办事项' : '看看我的待办事项';
}

// a list by what it is for, "那张" of a kind of shopping, or just "清单"
const FOR = '(?:购物|买菜|采买|采购|年货|过年|cny|行李|打包|装备|检查|露营|旅行|出差|搬家|装修|shopping|packing) ?';
const THE_LIST = new RegExp(`(?:${FOR}的?)*(?:清单|单子|checklist|list|购物单)|(?:购物|买菜|采买|采购|年货)的?(?:那[张个份]|单)`, 'u');
const LOOK_AT = /看看?|show|秀|念|读|打开|拿出来|翻|(?:一项项|一个个|逐项|照着)?过(?:一遍|一下)?$|有(?:什么|啥|哪些)|剩(?:下)?(?:什么|啥|哪些)/u;
const LIST_MAY = /我们?|咱们?|那[个张份]|这[个张份]|[给帮]我?|来|听|一下|看看?|里面?|上面?|现在|目前|有什么|有啥|show|来|还|有|把|东西|出来|开始|照着|一项项|没买的?|要买的?/gu;
function looked(said) {
  return bag(said.s.replace(/[，, ]/gu, ''), [THE_LIST, LOOK_AT], LIST_MAY) ? `打开${into(said.s)}` : null;
}

const ADD_VERB = '(?:添加|加上|加进去?|加到|加|添|add|列上去?|列进去?|记到|记上|写上去?|放进去?)';
function added(said) {
  const parts = clauses(said), where = `(?:${FOR}的?)?(?:清单|单子|checklist|list|购物单)|(?:购物|买菜|采买|采购|年货)的?那个`;
  const inside = '(?:里面?头?|中|上)?';
  const cut = (m, c) => said.cut(c.a + m.indices.groups.item[0], c.a + m.indices.groups.item[1]);
  const plain = (item) => item && !NOT_A_LINE.test(item) && !/什么|啥|怎么|哪|[吗呢]|功能|^[了过]|我|他|她/u.test(item);
  // "还有生抽" and then where it goes
  if (parts.length === 2) {
    const a = parts[0].t.match(/^(?:还有|还要|再来|再加)(?<item>.{1,12})$/du);
    if (a && plain(a.groups.item) && new RegExp(`^(?:也|都)?${ADD_VERB}(?:在|到)?(?:${where})${inside}(?:去)?$`, 'u').test(parts[1].t)) return `把${cut(a, parts[0])}加到${into(parts[1].t)}里`;
  }
  if (parts.length !== 1) return null;
  const c = parts[0];
  const m = c.t.match(new RegExp(`^把(?<item>.{1,12}?)(?:也|都)?(?:列上去?|列进去|加上去|加进去|写上去)$`, 'du'))
    ?? c.t.match(new RegExp(`^(?:${FOR})+(?:清单|单子|list)${inside}(?:再|也)?(?:加|添|add)(?:多|上)?(?:一[个样]|个)?(?<item>.{1,12})$`, 'du'));
  return m && plain(m.groups.item) ? `把${cut(m, c)}加到${into(c.t.replace(m.groups.item, ''))}里` : null;
}

function made(said) {
  const parts = clauses(said);
  const wish = new RegExp(`^(?:我(?:要|想要?|得))?(?:新)?(?:开|建|做|列|弄|整|拉|写)(?:一)?(?:个|张|份)(?<topic>.{0,16}?)(?<thing>清单|单子|checklist|(?:采买|购物|年货)表)(?:给我)?$`, 'u');
  const about = /^(?:(?:就)?叫(?:做|作)?|名字叫|是)?(?<what>.{1,20}?(?:要(?:办|买|带|做|准备)的(?:东西|事情?)?))$/u;
  for (const c of parts) {
    const m = c.t.match(wish);
    if (!m) continue;
    const rest = parts.filter((x) => x !== c), extra = rest.length === 1 ? rest[0].t.match(about) : null;
    const { topic, thing } = m.groups;
    if (rest.length > 1 || (rest.length && !extra) || /什么|啥|怎么|哪|[吗呢了]/u.test(topic) || (!extra && !topic && !/表$/u.test(thing))) return null;
    const kind = /表$/u.test(thing) ? `${thing.slice(0, -1)}清单` : '清单';
    const words = extra ? extra.groups.what : said.cut(c.a + c.t.indexOf(topic), c.a + c.t.indexOf(topic) + topic.length);
    return `列一个${words}${kind}`;
  }
  return null;
}

const CARD = /(?:单[词字]|记忆|抽认|生词|学习|闪|字)卡片?|卡片|flash ?cards?/u;
const PRACTISE = /背|刷|练习?|复习|温习|打开|拿出来|翻(?:一翻|一下)?|开(?!始)/u;
const CARD_MAY = /我们?|[给帮]我?|来|一下|一?会儿?|拿出来|出来|复习|温习|模式|把|想|要|玩|看看?|看/gu;
function deck(said) {
  return bag(said.s.replace(/[，, ]/gu, ''), [CARD, PRACTISE], CARD_MAY) ? '复习我的卡片' : null;
}

function examine(said) {
  const wish = /^(?:来|你)?(?:(?:出(?:几|一些|[一二三四五六七八九十\d]+)?(?:道|个)?(?:题目?|问题)?)(?:来)?)?(?:抽考|考考?|quiz|问|测测?)(?:一下)?我(?:一下)?$/u;
  const why = /^我(?:今天|明天|后天|下周|下个?(?:礼拜|星期|月)|等下)?(?:要|得|想)?(?:考(?<what>[^什啥怎吗]{0,8}?)|有(?:个)?(?:考试|测验))了?$/u;
  const got = one(clauses(said), (t) => wish.test(t) && /题|考|quiz|测/u.test(t), why);
  if (!got || got[1].length > 1) return null;
  const what = got[1][0]?.t.match(why).groups.what ?? '';
  return `考考我${/^试?$/u.test(what) ? '' : what}`;
}

const DROP = '(?:忘掉|忘了|忘记|删掉|删除|删了|清掉|去掉|delete掉|不用记了|不用记着了|当(?:作)?没听过)';
function dropped(said) {
  const why = /^(?:(?:我的?)?车(?:子)?(?:已经)?开走了|(?:已经)?(?:还了|还清了|过期了|用不着了|用完了|办好了|没用了))$/u;
  const t = clauses(said).map((c) => c.t).filter((c) => !why.test(c)).join('');
  if (QUESTION.test(t)) return null;
  const m = t.match(new RegExp(`^(?:把)?(?<about>[^我你他她这那]{2,8}?)(?:的事情?(?=(?:你)?(?:可以|就|帮我|当))|(?:的)?(?:那个|那条)(?:记录|纪录|笔记)?|的(?:记录|纪录))(?:你)?(?:可以|就)?(?:帮我)?${DROP}(?:了)?(?:${DROP})?(?:了)?$`, 'du'));
  // "关于小美的记录删掉了" tells what was done
  if (!m || /的(?:记录|纪录)(?:删|清|去)掉?了$/u.test(t)) return null;
  const [a, b] = m.indices.groups.about, from = said.s.indexOf(m.groups.about);
  return `忘掉关于${/^(?:停车(?:位置?)?|parking|car ?park)$/u.test(m.groups.about) ? '停车' : said.cut(from, from + b - a)}`;
}

/** "小美对什么过敏，你有记吧": asked of what was kept, because the sentence says it was told. */
function recalled(said) {
  if (/应该|比较|最好|怎么|如何|为什么/u.test(said.s)) return null;
  const parts = clauses(said).map((c) => c.t);
  const told = /(?:你)?(?:有|还)?记(?:得|着)?(?:吧|吗|没有)?$|(?:帮我)?(?:查查?|看看?|找找?)(?:一下)?(?:我)?记的$/u;
  const before = /^(?:我)?(?:之前|上次)?(?:不是)?(?:有)?(?:跟你(?:说|讲)|告诉(?:过)?你|我(?:讲|说))(?:过)?/u;
  let t = parts.join(''), sure = false;
  const tag = /(?:你(?:有|还)(?:记|记得)(?:吧|吗|没有)?|(?:你)?(?:帮我)?(?:查查?|看看?|找找?)(?:一下)?(?:我)?记的)$/u;
  // 嘛 and 吧 are gone already; "你还记得吗" counts only after something that is asked
  if (tag.test(t) && told.test(t) && /什么|啥|哪|几|多少|谁|记的$/u.test(t)) { t = t.replace(tag, ''); sure = true; }
  if (before.test(t) && /哪|什么|几号|多少|谁/u.test(t)) { t = t.replace(before, ''); sure = true; }
  if (/(?:忘记了|忘了|想不起来了?)$/u.test(t) && /我|放|停|park|收|藏/u.test(t) && /哪|什么|几号|多少|谁/u.test(t)) { t = t.replace(/(?:忘记了|忘了|想不起来了?)$/u, ''); sure = true; }
  const place = t.match(/^(?<about>[^我你他她]{2,8}?)我(?:讲|说)(?:过)?(?=放|收|停|藏)/u);
  if (place) { t = place.groups.about; sure = true; }
  if (!sure) return null;
  if (/(?:车|摩托|机车).{0,4}(?:停|park)|(?:停|park).{0,3}(?:哪|什么)/u.test(t)) return '关于停车我记过什么';
  let about = t.replace(/(?:放|收|搁|藏)(?:在|到)?(?:了)?(?:哪(?:里|儿)?|什么地方)?(?:了)?|(?:是)?(?:对)?(?:什么时候|什么|哪一?天|哪里|哪儿|几号|多少|谁|哪)|来着|ah|[我的是了啊呀]/gu, '');
  about = about.replace(/^(?:忘记?了?|想不起来了?)/u, '');
  if (about.length < 2 || about.length > 8 || /忘|想不起|不|重要|个|事情/u.test(about)) return null;
  const at = said.s.indexOf(about);
  return `关于${at < 0 ? about : said.cut(at, at + about.length)}我记过什么`;
}

function told(said) {
  const parts = clauses(said);
  if (parts.length < 2 || /什么|啥|怎么|哪|[吗呢]|为什么|多少钱?$/u.test(said.s)) return null;
  const first = /^(?:note ?down|keep in mind)(?:一下)?$/u, last = /^(?:(?:你)?(?:要|得)记(?:得|住|着)|keep in mind|note ?down(?:一下)?|(?:帮我)?记(?:一下|下来|住|着))$/u;
  const lead = first.test(parts[0].t), body = lead ? parts.slice(1) : last.test(parts.at(-1).t) ? parts.slice(0, -1) : null;
  if (!body || /^(?:你|您|用|回答)/u.test(body[0].t) || body.some((c) => NOT_TO_KEEP.test(c.t))) return null;
  return `记住：${said.cut(body[0].a, body.at(-1).b)}`;
}

export function means(heard, ctx) {
  let s = heard.s;
  s = s.replace(/[，, ]*(?:拜托|麻烦了?)(?:你了?)?$/u, '');
  const said = { s, cut: heard.cut };
  const there = goThrough(said, ctx);
  if (there) return there;
  for (const rule of [todo, start, add, show, forget, ask, make, keep, quiz, cards, backlog, looked, added, made, deck, examine, dropped, recalled, told]) { const got = rule(said); if (got) return got; }
  return null;
}
