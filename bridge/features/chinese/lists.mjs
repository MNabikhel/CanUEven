// Ways of saying, see ../chinese.mjs: checklists, the to-do list, notes, quiz and flash cards.
// Every rule reads a whole sentence from its first character to its last, so that a question or a
// story that only mentions a list stays one. What a person named is cut out of their own characters.

/** s.match with the places of the named groups: { g: { name: simplified }, own(name): as said }, or null. */
function read(said, pattern) {
  const m = said.s.match(new RegExp(pattern, 'du'));
  return m && { g: m.groups ?? {}, own: (name) => (m.indices.groups[name] ? said.cut(...m.indices.groups[name]) : ''), at: (name) => m.indices.groups[name] };
}

const QUESTION = /吗|什么|啥|怎么|怎样|如何|哪|谁|多少|几时|为什么|好不好|要不要|能不能|是不是|有没有/u;
const PARTICLE = '(?:啊|呀|喔|哦|噢|啦|leh|lah|lor)';
const COMMA = '[，,：:、 ]';

// ---- the to-do list ---------------------------------------------------------------------------
const TODO = '(?:待办(?:事项|清单)?|to[- ]?do(?:[- ]?list)?|提醒事项)';

function todo(said) {
  if (read(said, `^(?:(?:看看?|看一?下|查一?下?|打开|显示|show)(?:一下)?(?:我)?(?:的)?${TODO}|(?:我的)?${TODO}(?:上|里面?)?(?:还)?有(?:什么|啥|哪些)(?:事情?)?(?:没做|要做|没完成)?(?:的)?)$`)) return '看看我的待办事项';
  const day = read(said, `^(?:我)?(?<day>今天|明天)的?(?:我的)?${TODO}(?:还)?有(?:什么|啥|哪些)$`);
  if (day) return `看看我的${day.g.day}的待办事项`;
  const add = read(said, `^(?:在)?(?:我的)?${TODO}(?:里面?|上|中)?(?:再)?(?:新增|添加|加上|加|add)(?:多)?(?:一(?:条|个|项))?${COMMA}*(?<task>.+)$`)
    ?? read(said, `^(?:把)?(?<task>.+?)(?:这件?事(?:儿|情)?)?(?:也)?(?:放进|放到|加到|加进|添加到|记到|写进)(?:我的)?${TODO}(?:里面?|上|中)?(?:去)?$`);
  if (!add || /^(?:了|过|什么|啥|哪)|吗$|怎么|如何/u.test(add.g.task)) return null;
  return `把${add.own('task')}加到待办清单`;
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
  const between = /[，,、；;]|还有|以及|和(?!牛)|跟(?=.)/u.test(text) ? /[，,、；;]|还有|以及|和(?!牛)|跟/gu : /(?<=[^一二两三四五六七八九十半\d])(?=[一二两三四五六七八九十半\d]+[个粒条斤包盒把瓶袋颗只根])/gu;
  let start = 0;
  const keep = (end) => {
    let a = from + start, b = from + end;
    const lead = said.s.slice(a, b).match(/^\s*(?:(?:然后|还有|再来|再加|再|里面?放|里面?有|有|要|放)(?![机子效]))*(?:一下|一个|个|把(?=小?葱|青菜|香菜))?\s*/u)[0].length;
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
  if (!items.length || !items.every(isLine) || (items.length < 2 && !/[：:]/u.test(m.g.sep))) return null;
  return `${titleOf(m.g.title)}：${items.join('，')}`;
}

function add(said) {
  const verb = '(?:添加|加上|加入|加进|加到|加|添|add)';
  const m = read(said, `^(?:把)?(?<item>[^，,。]+?)(?:也|都)?(?:加到|加进|加入|添加到|放到|放进|写进|写到|记到)(?:${MINE})${LIST}(?:里面?|中|上)?(?:去)?$`)
    ?? read(said, `^(?:${MINE})${LIST}(?:里面?|上)?(?:也|再|还要|还得)?(?:多)?${verb}(?:多)?(?<item>[^，,。]+)$`)
    ?? read(said, `^(?:对${COMMA}*)?还有(?<item>[^，,。]{1,12})${COMMA}+(?:也|别忘了|记得)?(?:加上|加进去|加进来|${verb}(?:进去)?)(?:(?:${MINE})${LIST}(?:里面?)?)?$`);
  if (!m) return null;
  let [a, b] = m.at('item');
  a += said.s.slice(a, b).match(/^(?:(?:再|也|多)?(?:一下)?(?:一个|个|点(?!心))?)/u)[0].length;
  b -= said.s.slice(a, b).match(/(?:也|都)?$/u)[0].length;
  const item = said.s.slice(a, b);
  // "清单上加了牛奶" tells, "清单加什么好" asks, "清单添加功能" is about the list
  if (!item || /^(?:了|过|班|油|功能)/u.test(item) || QUESTION.test(item) || /[吗呢没]$|比较|应该/u.test(item)) return null;
  return `把${said.cut(a, b)}加到清单里`;
}

function show(said) {
  const list = `(?:${MINE})${LIST}`, look = '(?:给我看(?:一下|看)?|看看?|看一下|查一下|打开来?(?:看看?)?|念一下|读一下|显示|show(?:一下)?(?:出来)?(?:看看?)?)';
  const hit = read(said, `^(?:把)?${list}(?:给我|拿出来|打开来?)?(?:看看|看一下|打开|show(?:出来)?)$`)
    ?? read(said, `^(?:把)?${list}(?:给我看看?|给我看一下|打开来看看?|给我(?:念|读)一下)$`)
    ?? read(said, `^(?:看看?|看一下)(?:一下)?${list}(?:上|里面?)(?:还)?(?:有|剩)(?:什么|啥|哪些)$`)
    ?? read(said, `^(?:给我看(?:一下|看)?|看看?|看一下|打开|显示|show)(?:一下)?(?:我(?=那个))?${list}(?:给我)?(?:看看|看一下)?$`)
    ?? read(said, `^(?:我(?:的|那个|刚[刚才](?:那个)?))${LIST}(?:(?:上|里面?)?(?:还)?有(?:什么|啥|哪些)|${look})?$`)
    ?? read(said, `^(?:${list})(?:上|里面?)(?:还)?(?:有|剩)(?:什么|啥|哪些)(?:东西)?(?:(?:没|要)(?:买|带|拿|做)(?:的)?)?$`);
  return hit ? '打开清单' : null;
}

function make(said) {
  const verb = '(?:列成|列出|列|做|弄|整|拉|开|建|写|准备|生成)';
  const some = '(?:一下)?(?:一)?(?:个|张|份)?';
  const thing = '(?:清单|单子|checklist|list)';
  const help = '(?:(?:能不能|可以|可不可以)?(?:帮我|给我|帮忙|你帮我)?)';
  const before = `(?:(?<pre>[^，,。]{2,24})[，,。 ]\\s*)?`;
  const m = read(said, `^${before}${help}${verb}${some}(?<body>[^，,。]{0,30}?)(?<thing>${thing})(?:吗)?$`)
    ?? read(said, `^(?<pre>[^，,。]{2,24}?)的?${thing}[，,]\\s*${help}${verb}(?:一下|一个|一张|一份)(?<body>)(?<thing>)$`)
    ?? read(said, `^${before}${help}(?:列一下|列出|列)(?<body>要(?:买|带|准备)(?:什么|啥|哪些东西))(?<thing>)$`);
  if (!m) return null;
  const { pre = '', body } = m.g;
  if (/怎么|如何|为什么|吗$|如果|[他她]|老师|老板|记得|记住/u.test(pre) || /^了|了一|什么好|怎么|如何/u.test(body)) return null;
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
  if (!m || /^(?:一切|所有|全部)|全部|所有|^[他她你]/u.test(m.g.about)) return null;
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
  return m ? `关于${m.own('about')}我记过什么` : null;
}

function keep(said) {
  const lead = '(?:你)?(?:帮我)?';
  // after these words something must stand between, or "记住别人名字的方法" would be kept
  const m = read(said, `^${lead}(?:记住|记下来?|记着|记著|记好|记一下|记一笔|记个事|记事|note down)(?:${PARTICLE}+${COMMA}*|${COMMA}+)(?<text>.+)$`)
    ?? read(said, `^(?:你帮我|你)(?:记住|记下|记着|记著|记一下)${COMMA}*(?<text>.+)$`);
  if (!m || /什么|啥|怎么|哪|[吗呢]$|为什么|多少$|^(?:你|用|回答|要买)/u.test(m.g.text)) return null;
  return `记住：${m.own('text')}`;
}

// ---- quiz and flash cards ---------------------------------------------------------------------
function quiz(said) {
  if (/怎么|如何|为什么|吗$/u.test(said.s)) return null;
  const many = '(?:几|一些|[一二三四五六七八九十]|\\d{1,2})';
  const few = `${many}(?:道|个)?(?:题目?|问题)`;
  const about = '(?<topic>[^，,。]{0,24}?)';
  const m = read(said, `^(?:帮我)?(?:来|出|给我出)${few}(?:关于)?${about}(?:的(?:题目?|问题))?(?:来)?(?:考考?|测测?|测试)(?:一下)?我(?:一下)?(?:的)?(?<more>[^，,。]{0,20})$`)
    ?? read(said, `^(?:(?<pre>[^，,。]{2,16})[，,]\\s*)?(?:帮我)?抽考(?:一下)?(?:我)?(?:一下)?(?:的)?${about}$`)
    ?? read(said, `^quiz(?:一下)?我(?:一下)?(?:的)?${about}$`)
    ?? read(said, `^(?:我)?(?:想)?(?:练一?下?|复习一?下?)${about}[，,]\\s*(?:你)?出题(?:目)?(?:来)?(?:问|考考?)我$`);
  // "出三道数学题考考我": the subject stands between the number and the word for question
  const other = m ? null : read(said, `^(?:帮我)?(?:来|出|给我出)${many}道(?<topic>[^，,。]{1,16}?)(?:题目?|问题)(?:来)?(?:考考?|测测?|测试)(?:一下)?我$`);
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

export function means(heard) {
  let s = heard.s;
  s = s.replace(/[，, ]*(?:拜托|麻烦了?)(?:你了?)?$/u, '');
  const said = { s, cut: heard.cut };
  for (const rule of [todo, start, add, show, forget, ask, make, keep, quiz, cards]) { const got = rule(said); if (got) return got; }
  return null;
}
