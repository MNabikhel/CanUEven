// Ways of saying, see ../chinese.mjs. Timers: start ("十分钟，煮面", "过俩小时叫我吃药"), stop, pause, go on, how
// long is left, more time. The sentence is taken apart at its commas (and before "到时候"), and every part has to be
// a known one, in any order: an order, a length of time, a name for the timer, or something said along with it (why
// it is wanted, what is going on: "我怕忘了", "面还硬着呢"). One part that is none of these, and the whole sentence
// is left to the model.
import { zhNumber } from '../said.mjs';
import { namesIn } from '../../talk/timer.mjs';

// ---- lengths of time --------------------------------------------------------------------
const N = '(?:\\d+(?:\\.\\d+)?|[零一二两三四五六七八九十百]+|俩|仨)';
// "定个半小时" is one half hour (个 is the measure word); "个半小时" with nothing before it, and 個半鐘, are an hour and a half; so is one right after a word for stopping
const H = `(?:${N}个?半?(?:小时|钟头)半?|${N}个半?钟头?半?|半个?(?:小时|钟头)|半个钟|个半(?:钟头|钟)|(?:^|(?<=取消|停止|停掉|关掉|关闭|删掉|删除|去掉|结束|cancel))个半小时)`;
const M = `(?:${N}刻钟|半分钟|${N}分半钟?|${N}分钟半?|${N}分)`;
const S = `(?:${N}秒钟?)`;
const LENGTH = new RegExp(`(?:${H}(?:零|又)?(?:${M})?(?:零)?(?:${S})?|${M}(?:零)?(?:${S})?|${S})`, 'gu');
const SOUND = /^(?:\d+(?:\.\d+)?|俩|仨|[一二两三四五六七八九]?十[一二三四五六七八九]?|[零一二两三四五六七八九]|[一二两三]百(?:零?[一二三四五六七八九十]{1,3})?)$/u;
const count = (n) => (n === '俩' ? 2 : n === '仨' ? 3 : SOUND.test(n) ? zhNumber(n) : NaN);

function seconds(said) {
  let total = /^个半/u.test(said) ? 5400 : 0;
  for (const [, n, half1, unit, half2] of said.replace(/^个半(?:小时|钟头|钟)/u, '').matchAll(new RegExp(`(?:(${N})个?(半)?|半个?)(小时|钟头|钟|刻钟|分钟|分|秒钟|秒)(半)?钟?`, 'gu'))) {
    const per = unit === '刻钟' ? 900 : /^(?:小时|钟头|钟)$/u.test(unit) ? 3600 : unit.startsWith('分') ? 60 : 1;
    total += n ? count(n) * per + (half1 || half2 ? per / 2 : 0) : per / 2;
  }
  return total;
}
/** 90 as "1分钟30秒": the plain words for a length. */
const plain = (t) => [[Math.floor(t / 3600), '小时'], [Math.floor(t / 60) % 60, '分钟'], [t % 60, '秒']].filter(([n]) => n).map(([n, u]) => `${n}${u}`).join('');

// ---- the parts of a sentence ------------------------------------------------------------
const FRONT = /^(?:那个(?=[，,]|帮|麻烦|$)|欸|诶|嗯|呃|好了|好啦|行了|麻烦(?:你)?|请|拜托|(?:可不可以|能不能|可以|能否)(?=帮|给|暂停|继续)|帮(?:我|忙)|给忙|给我(?=设|定|开|放|上|来|弄|搞|计|掐|倒|做|起|记|算|整|加|启动|看|查|暂停|继续|停|取消|关|删)|帮(?=计|掐|定|设))+/u;
const BACK = /(?:啊|呀|啦|喔|哦|噢|呗|咯|囉|喽|吧|呢|(?<![干幹])嘛|leh|lor|lah)+$/u;
const CORRECTED = /^(?:不对|不是|错了|说错了|讲错了|不不|不不对|啊不|不对不对|改一下)$/u;

/** The parts between the commas, each with its lengths of time as "~". from[i]: where m[i] stands in s. */
function parts(s) {
  const out = [];
  for (const got of s.matchAll(/(?:(?:说|讲)?错了|不对|[^，,。；;！!？?、：:…~]+?(?=(?:说|讲)?错了|不对|(?:你|(?<!你))到时候?(?:记得|要)?(?:提醒|叫|喊|招呼|跟我|告诉|吱)|[，,。；;！!？?、：:…~]|$))/gu)) {
    let text = got[0], a = got.index;
    const lead = text.match(/^\s*/u)[0].length; text = text.slice(lead).trimEnd(); a += lead;
    const front = text.match(FRONT)?.[0].length ?? 0; text = text.slice(front).replace(BACK, ''); a += front;
    const gap = text.match(/^\s*/u)[0].length; text = text.slice(gap).trimEnd(); a += gap;
    if (!text) continue;
    let m = '', at = 0; const from = [], times = [];
    const keep = (to) => { for (; at < to; at++) { from.push(a + at); m += text[at]; } };
    for (const t of text.matchAll(LENGTH)) {
      const before = text[t.index - 1] ?? '', n = seconds(t[0]);
      if (/[几第每点零一二两三四五六七八九十百\d.]/u.test(before) || /[几第每]个$/u.test(text.slice(0, t.index)) || !(n > 0)) continue;   // "十几分钟", "三点十分", "每个半小时"
      keep(t.index); from.push(a + at); m += '~'; at += t[0].length; times.push({ seconds: Math.round(n), said: t[0] });
    }
    keep(text.length); from.push(a + text.length);
    out.push({ m, from, times });
  }
  return out;
}
/** Group n of a match on a part, as the person said it. */
const named = (said, p, got, n) => (got?.[n] ? said.cut(p.from[got.indices[n][0]], p.from[got.indices[n][1] - 1] + 1) : '');
const re = (source) => new RegExp(source, 'du');

// ---- starting one -----------------------------------------------------------------------
const TW = '(?:计时器|定时器|倒数计时器?|倒计时器?|倒数|计时|定时|闹钟|闹铃|timer|countdown)';
const FOOD = '(?:泡面|方便面|面条|面包|面|鸡蛋|蛋糕|蛋|鱼|汤|米饭|饭|粥|肉|排骨|菜|包子|饺子|馒头|玉米|红薯|茶)';
const ACT = '(?:(?:煮|蒸|炖|泡(?!澡堂)|烤|煎|焖|熬|炸|热(?!不)|敷|卤|焯|腌|醒)(?:一下)?[^~的吗不要多几什怎]{0,4}|面膜|午睡|小睡|休息|眯一下|眯一会儿?|做运动|拉伸|看火|平板支撑|深蹲|俯卧撑|拉筋|冥想|跳绳)';
// a part that asks for a timer by itself
const ORDER = [
  `^(?:set|start|设定|设置|设|定|开始|开|来|启动|弄|搞|整|上|放|做|加|起|记|算|on)?(?:一)?(?:个|下)?\\s*(?:~的?)?\\s*${TW}(?:一下)?\\s*(?:~)?(?:吗)?$`,
  '^(?:掐|按|计)(?:一)?(?:个|下)?(?:表|时)(?:间)?(?:~)?(?:吗)?$',
  '^~(?:的)?(?:计时|倒数|倒计时|timer)(?:一下|开始)?$',
  '^(?:定|设|设定|设置)(?:一)?(?:个|下)?\\s*~$',                                              // "定五分钟"
  '^(?:再)?(?:定|设|设定|设置)(?:一)?个\\s*~的$',                                             // "定个五分钟的": one more
].map(re);
const SETS = re('^(?:set|start|来|弄|开)(?:一)?(?:个|下)?\\s*(?:~)?$');                        // "开个五分钟": only with a correction
const WATCH = re('^(?:你)?(?:看着点儿?|看着|看着时间|看(?:一下|下)?时间|盯着(?:点儿?|时间)?|记(?:一下|着)?时间|掐(?:一下|个)?表|计(?:一下)?时|计时(?:一下)?|(?:count|数)(?:一下|着)?)$');
const AROUND = re('^(?:快+(?:点)?|谢谢(?:你|啦)?|对|好|行|等一下|一下|赶紧)$');
const NAMES = [re(`^(?:我(?:要|在|想|先|去|来|准备)?)?(${ACT})$`), re(`^(?:我(?:要|在|想|先|去|来|准备)?)?(${FOOD})$`)];
const WITH = [re(`^(${ACT})(?:要)?~$`), re(`^(${FOOD})(?:要)?(?:煮|蒸|炖|泡|烤|焖|煎|热)~$`), re(`^~(?:的)?(${ACT})$`)];
// the words for "tell me when": to call, to shout, to say a word
const TELL = '(?:(?:提醒|叫醒|叫|喊|通知|招呼|告诉|知会|call|remind|wake|挖|摇醒)(?:一下|一声)?(?:我|me)(?:一下|一声)?|跟我(?:说|讲)(?:一声|一下)?|(?:跟我)?吱(?:一)?声)';
const REMIND = re(`^(?:(?:再)?(过|等)(?:个)?)?~(?:钟)?(?:左右)?(后|之后|以后|过后)?(?:的时候)?(?:记得|要)?${TELL}(?!一次)(.*)$`);
const NOT_A_NAME = /^(?:一声)?(?:哥|姐|爸|妈|爷|奶|爹|老[王李张陈刘公婆]|阿|小[王李张陈明]|名字|干[嘛吗啥]|声|们|什么|啥)/u;
// "到时候吱一声": the length is said in another part
const THEN = re(`^(?:你)?(?:到时候?|到点儿?)(?:记得|要)?${TELL}$`);
const NEEDS = re('^(?![他她])[^~说]{0,10}?(?:要|得|需要)~$');

// ---- said along with it -------------------------------------------------------------------
// Why it is wanted and what is going on, by their shape. Only ever next to a part that is an order.
const SIDE = [
  '(?:不然|要不然|否则|免得|省得|别(?![设响开定放叫提吵]))[^~]{1,10}', '(?:我)?怕(?:我)?(?:会)?(?:忘记?|过头|糊)了?',
  '(?:不然)?我?(?:很|老是?|总是?|经常|又)(?:容易|会)?忘[^~]{0,6}', '(?:今天)?来不及了',
  '(?![他她])[^~不算取]{1,8}?(?:快)?要(?!不)[^~]{1,3}了', '[^~]{0,6}(?:还没(?:好|熟|弄完)|还[^~没]{1,3}着呢?)',
  '[^~不]{1,5}(?:已经)?(?:好|熟)了', '[^~]{1,5}要[^~]{1,5}(?:熟|点)的', '我不[^~]{1,3}了', '我回来了',
  '(?:有人)?(?:敲门|按门铃)了?', '我(?:要|得|先)?去(?:开|接|拿|回|上|看)[^~]{0,5}', '我(?:要|得|先|去)?(?:接|回|打)(?:个|一个|一下)?电话',
  '我(?:要|先)?(?:走开|离开)(?:一下)?', '我(?:想|要|先)?(?:躺|眯|睡|歇|休息)(?:一)?(?:下+|会儿?)?', '吵死了?', '快+(?:点)?', '对', '好',
].join('|');
const BECAUSE = re(`^(?:${SIDE}|我(?:要|先|想)?.{0,4}(?:一下|一会儿?|电话))$`);
// "只是两分钟罢了": the length once more
const AGAIN = re('^(?:只是|就是|就)~(?:罢了|而已|就好|就行)?$');

// a named timer is a reminder only when a reminder was asked for: "取消所有计时器" leaves reminders
const REMINDED = /提醒|叫我|喊我|记得|記得|别忘|別忘|告诉我|告訴我|催/u, COUNTED = /计时|計時|定时|定時|timer/iu;
const start = (s, name, raw) => (!name ? `设一个${plain(s)}的计时器` : COUNTED.test(raw) && !REMINDED.test(raw) ? `设一个${plain(s)}的${name}计时器` : `${plain(s)}后提醒我${name}`);

/** { seconds, name } when these parts ask for one timer, else null. corrected: "定五分钟" is enough. */
function asks(said, list, corrected) {
  if (list.some((p) => p.times.length && !AGAIN.test(p.m))) list = list.filter((p) => !AGAIN.test(p.m));
  const times = list.flatMap((p) => p.times);
  if (times.length !== 1) return null;
  // "衣服要一个半钟头，你到时候吱一声": the asking and the length in two parts
  if (list.some((p) => THEN.test(p.m)) && list.every((p) => THEN.test(p.m) || p.m === '~' || NEEDS.test(p.m) || BECAUSE.test(p.m) || AROUND.test(p.m)) && list.some((p) => p.m === '~' || NEEDS.test(p.m))) return { seconds: times[0].seconds, name: '' };
  let order = false, watch = false, alone = false, name = '', bare = false;
  for (const [i, p] of list.entries()) {
    const remind = p.m.match(REMIND);
    if (remind && (remind[1] || remind[2]) && !/(?:吗|么)$/u.test(remind[3])) {
      if (!list.slice(i + 1).every((q) => BECAUSE.test(q.m) || AROUND.test(q.m))) return null;
      if (!list.slice(0, i).every((q) => BECAUSE.test(q.m) || AROUND.test(q.m) || NAMES.some((r) => r.test(q.m)))) return null;
      // "叫我一声哥", "喊我妈", "跟我说声对不起": who to call somebody, not what to be told of
      if (NOT_A_NAME.test(remind[3])) return null;
      return { seconds: times[0].seconds, name: /^(?:起来|起床|up)?$/u.test(remind[3]) ? '' : named(said, p, remind, 3) };
    }
    if (ORDER.some((r) => r.test(p.m)) || (corrected && SETS.test(p.m))) { order = true; continue; }
    if (WATCH.test(p.m)) { watch = true; continue; }
    if (p.m === '~') { alone = true; continue; }
    if (AROUND.test(p.m)) continue;
    if (BECAUSE.test(p.m) && !NAMES.some((r) => r.test(p.m))) continue;
    let got = null;
    const shape = [...WITH, ...NAMES].find((r) => (got = p.m.match(r)));
    if (!shape || name) return null;
    name = named(said, p, got, 1);
    if (WITH.includes(shape)) bare = true;
  }
  if (!list.some((p) => p.times.length)) return null;
  // "十分钟，煮面": a length by itself and what it is for. "蒸鱼八分钟" needs somebody to be asked to watch
  if (!(order || (watch && (bare || alone || name)) || (alone && name) || (corrected && alone))) return null;
  return { seconds: times[0].seconds, name };
}

function starting(said, list) {
  const last = list.findLastIndex((p) => CORRECTED.test(p.m));
  if (last < 0) { const got = asks(said, list, false); return got && start(got.seconds, got.name, said.raw); }
  const left = (some) => some.filter((p) => !CORRECTED.test(p.m) && !/^(?:不是|不要)~(?:的)?(?:timer)?$/u.test(p.m)).map((p) => {
    const cut = p.m.match(/^(?:是|要|应该是|改成|改为|换成)(?=(?:设|定)?~)/u)?.[0].length ?? 0;
    return cut ? { m: p.m.slice(cut), from: p.from.slice(cut), times: p.times } : p;
  });
  const after = left(list.slice(last + 1)), before = left(list.slice(0, last));
  const got = asks(said, after, true), first = before.length ? asks(said, before, true) : null;
  if (!got || (before.length && !first)) return null;
  return start(got.seconds, got.name || first?.name, said.raw);
}

// ---- the ones that run ------------------------------------------------------------------
const DET = '(?:(?:我那个|这个|那个|我的|刚(?:刚|才)?(?:设的|定的|开的|那个|的)?|那|我)(?:那个)?的?)?';
const NAME = '(?:(~)的|((?:煮|蒸|泡|炖|烤|煎|焖|熬|炸|敷)[^~]{0,3}?|泡面|面膜|鸡蛋|面|蛋|汤|饭)(?:的)?)?';
const REF = `(?:(所有|全部)(?:的)?|${DET})${NAME}\\s*${TW}`;                       // groups: all, length, name
const which = (said, p, got) => (got[1] ? '所有' : got[2] ? `${plain(p.times[0].seconds)}的` : got[3] ? `${named(said, p, got, 3)}的` : '');

const STOP = '(?:停止|取消|关掉|关闭|停掉|结束|删掉|删除|去掉|按掉|cancel掉?|stop掉?|off掉?|关)+';
const PAUSE = '(?:暂停|pause|停住|卡住|停一下|停一停|hold住?)';
const GO = '(?:继续|接着|接下去|恢复|resume)';
const shapes = (before, after) => [re(`^(?:把)?${before}\\s*(?:掉|了)?\\s*${REF}(?:一下|了)?$`), re(`^(?:把)?\\s*${REF}\\s*(?:给我|帮我|都)?\\s*${after}$`)];
const DOES = [
  ['停止', [...shapes(STOP, `(?:${STOP}|关了|停了|不要了|不用了|可以停了)\\s*(?:掉|了)?`),
    re(`^(?:不用|不要|别)(?:再)?${REF}(?:了)$`)], re('^别(?:再)?响了$')],
  ['暂停', shapes(`(?:先)?${PAUSE}(?:一下|一会儿?)?`, `(?:先)?${PAUSE}(?:一下|一会儿?)?(?:先)?`), null],
  ['继续', shapes(`(?:可以)?${GO}(?:走|跑|数)?`, `(?:可以)?${GO}(?:走|跑|计时|数|倒数)?(?:了)?`), null],
];
// "把十分钟那个停掉": a timer called by its length alone
const BY_LENGTH = '(?:那个~(?:钟)?的?(?:那个)?|~(?:钟)?(?:的那个|那个|的))';
const STOPS = [re(`^(?:把)?${STOP}(?:掉|了)?\\s*${BY_LENGTH}(?:吧)?$`), re(`^(?:把)?${BY_LENGTH}\\s*(?:给我|帮我|给|都)?(?:${STOP}|关了|停了|不要了|不用了|可以停了)(?:掉|了)?$`)];
// with no timer named: only when nothing else is on the glasses
const BARE = [
  ['停止', /^(?:cancel|stop)掉?(?:它|他)$/u],
  ['暂停', /^(?:先)?(?:pause|暂停|卡住)(?:一下)?(?:先)?$/u],
  ['继续', /^(?:刚刚?才?)(?:暂停|停)(?:了)?的?那个(?:可以)?(?:继续|接着|接下去)(?:走起?|跑|计时|数|倒数)?(?:了)?$/u],
  ['继续', /^(?:继续|接着|接下去)(?:计时|倒数|倒计时|数)$/u],
];
const ALONG = re(`^(?:${SIDE}|不用(?:算|数|计)?了|不要了|等一下|等等|暂停|停)$`);
const WHAT = '(?:多久|多长时间|多少时间|多少分钟|几分钟|多少秒|几秒钟?)';
const LOOK = '(?:(?:帮我)?(?:看看|看一下|看下|看|查一下|查下))?';
const SHOW = [
  `^${LOOK}(?:(?:${REF}|${DET}))?(?:现在)?(?:还(?:剩下?|有|差)|剩下?)${WHAT}(?:了)?$`,
  `^${LOOK}${REF}(?:现在)?还(?:剩下?|有)多少$`,
  `^${LOOK}${REF}(?:现在)?(?:到哪(?:儿|里)?了|到几(?:分|秒)了|走到哪(?:儿|里)?了)$`,
  `^(?:我的)?(?:泡面|面|鸡蛋|蛋|鱼|汤|饭|粥|肉|排骨|蛋糕|面包|包子|饺子)还(?:要|得|需要)(?:再)?(?:煮|蒸|等|泡|炖|烤|焖)?${WHAT}(?:啊)?$`,
].map(re);
const MORE = re(`^(?:把|给)?(${DET}(?:${TW})?(?:的时间)?)(再|多|还)?(?:给我|帮我)?(再|多)?(?:要)?(加多|多加|增加|加|延长|续|extend|给我|给)(?:上|多|个|了)?~(?:好了|的时间|时间)?$`);
const SHORT = re('^时间不够了?$');

/** The one part that is an order, when all the others are only said along with it. */
function only(list, match, along = ALONG) {
  let found = null;
  for (const p of list) {
    const got = match(p);
    if (got) { if (found && found !== got) return null; found = got; } else if (!along.test(p.m)) return null;
  }
  return found;
}

export function means(said, ctx) {
  const { s } = said;
  if (/什么|怎么|怎样|如何|为何|为什|哪(?![儿里]?了)|谁|是不是|有没有|难道|如果|要是|的话|昨天|明天|每天|手机/u.test(s)) return null;
  if (/[用花等跑睡煮蒸走做坐]了[^，,。]{0,3}?(?:分|小时|钟头|秒)/u.test(s)) return null;    // it says how long something took
  // "别忘了二十分钟后叫我关火" is a timer, not something to note
  const lead = s.match(/^(?:记得|记住|别忘了?|别忘记|不要忘了|不要忘记)(?:要)?[，, ]*(?=[^，。]{1,10}?(?:分钟?|小时|钟头|秒钟?)钟?(?:以后|之后|后)(?:记得|要)?(?:提醒|叫|喊)(?:一下)?我)/u)?.[0].length;
  if (lead) return means({ raw: said.raw.slice(lead), s: s.slice(lead), cut: (a, b) => said.cut(a + lead, b + lead) }, ctx);
  const list = parts(s);
  if (!list.length) return null;
  const free = !ctx?.about || ctx.about.kind === 'timer';
  const begun = starting(said, list);
  if (begun) return begun;
  // "吵死了，停": a bare "停" only with the noise it is about
  if (free && list.length === 2 && /^吵死了?$/u.test(list[0].m) && /^停+$/u.test(list[1].m)) return '停止计时器';
  if (free || ctx.has?.includes('timer')) {
    const one = only(list, (p) => (p.times.length === 1 && STOPS.some((r) => r.test(p.m)) ? `停止${plain(p.times[0].seconds)}的计时器` : null));
    if (one) return one;
  }
  for (const [word, forms, alone] of DOES) {
    const got = only(list, (p) => {
      for (const form of forms) { const m = p.m.match(form); if (m) return `${word}${which(said, p, m)}计时器`; }
      if (free && (alone?.test(p.m) || BARE.some(([w, r]) => w === word && r.test(p.m)))) return `${word}计时器`;
      return null;
    });
    if (got) return got;
  }
  // 煮面那个还没好，再加五分钟 with several timers: which one is told by the name (talk/timer.mjs)
  const running = ctx?.about?.timers ?? ctx?.timers ?? [], whose = running.length > 1 ? namesIn(s, running) : null;
  const one = whose?.named.length === 1 && !whose.out.length ? whose.named[0] : '';
  const more = !one && (whose?.named.length || whose?.out.length) ? null : only(list, (p) => {
    const m = p.m.match(MORE);
    if (!m || p.times.length !== 1 || /分$/u.test(p.times[0].said)) return null;    // "加五分" is points
    if (m[4].startsWith('给') && !m[2] && !m[3]) return null;                        // "给我三分钟" asks a person
    if (m[4] === '加' && !m[1] && !m[2] && !m[3] && !free) return null;
    return `${one && `给${one}`}再加${plain(p.times[0].seconds)}`;
  }, re(`${ALONG.source}|${SHORT.source}`));
  if (more) return more;
  return only(list, (p) => (free && SHOW.some((r) => r.test(p.m)) ? '计时器还剩多久' : null));
}
