// The calendar and connecting one, see ../chinese.mjs. A sentence is taken apart into the day, the hour and what
// is left; what is left must be, whole, one of the ways of asking below. Anything more stays a question.
// Said again for ../connect.mjs: "我明天有什么安排", "我周五上午10点有空吗", "下一个会议是什么时候", "连接日历".
import { slotsRequest } from '../connect-slots.mjs';

const NUM = '[一二三四五六七八九十\\d]{1,3}';
const PART = '早上|早晨|上午|中午|下午|傍晚|晚上|凌晨';
// 上周, 下下周 and 下周末 are not matched whole, so what is left of them spoils the sentence
const DAY = new RegExp(`(?<today>今天|今日|今儿个?|today)|(?<tomorrow>明天|明日|明儿个?|tomorrow|tmr)|(?<night>[今明]晚)|(?<after>(?<!大)后天)`
  + `|(?<which>这个?|下个?)?(?:周|星期|礼拜)(?<weekday>[一二三四五六日天])|(?<weekend>(?:这个?)?(?:周末|weekend))|(?<week>(?:这个?|本|下个?)(?:周|星期|礼拜)(?!末))`
  + `|(?<month>[这下]个月)|(?<english>(?:mon|tues|wednes|thurs|fri|satur|sun)day)|(?<date>(?:${NUM}月)?${NUM}[号日](?!线))`, 'gu');
const dayWords = (g) => (g.today ? '今天' : g.tomorrow ? '明天' : g.night ?? g.after ?? (g.weekday ? `${g.which ? g.which[0] : ''}周${g.weekday}`
  : g.weekend ? '这周末' : g.week ? (g.week[0] === '下' ? '下周' : '这周') : g.month ?? (g.english ? `周${'一二三四五六日'[['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'].indexOf(g.english.slice(0, 2))]}` : g.date)));

const HOUR = `(?:\\d{1,2}|[一二两三四五六七八九十]{1,3})(?:[:：]\\d\\d|点(?:半|整|钟|[一三]刻|[\\d一二三四五六七八九十]{1,3}分)?)`;
const BARE = '(?:\\d{1,2}|[一二两三四五六七八九十]{1,3})';
const TIME = new RegExp(`(?<part>${PART})?(?:(?<from>${HOUR}|${BARE}(?=(?:到|至|-)${BARE}点))(?:到|至|-|~)(?<to>(?:${PART})?${HOUR})(?:之间|中间)?|(?<at>${HOUR}))(?:左右|前后|那个时间段|这个时间段|那个时间|那段时间|那会儿?|的时候)?`, 'gu');

/** { day, part, at, to, rest } or null when two days or two hours were named. */
function apart(text) {
  const times = [...text.matchAll(TIME)];
  if (times.length > 1) return null;
  const t = times[0]?.groups ?? {};
  let rest = text.replace(TIME, '');
  const days = [...rest.matchAll(DAY)];
  if (days.length > 1) return null;
  rest = rest.replace(DAY, '');
  const parts = rest.match(new RegExp(PART, 'gu')) ?? [];
  if (parts.length + (t.part ? 1 : 0) > 1) return null;
  rest = rest.replace(new RegExp(`(?:${PART})(?:的时候|那个时间段|那会儿?)?`, 'u'), '');
  const from = t.at ?? (t.from && (/[点:：]/.test(t.from) ? t.from : `${t.from}点`));
  return { day: days[0] ? dayWords(days[0].groups) : '', part: t.part ?? parts[0] ?? '', at: from ?? '', to: t.to ?? '', rest: rest.replace(/^的|的$/g, '') };
}

// said around it: "帮我看一下…", "…给我过一遍", "…来着"
const LOOK = '(?:看看|看一看|看一下|看下|查看|查一下|查查|查下|瞧瞧|过一遍|过一下|念一下|念一遍|说一下|说说|讲一下|报一下|check一下|check下)';
const BEFORE = new RegExp(`^(?:(?:帮|给|跟|替)我|告诉我)?(?:${LOOK})?`, 'u');
const AFTER = new RegExp(`(?:来着|(?:(?:帮|给|跟)我)?${LOOK}|告诉我)$`, 'u');
// what somebody wants the time for: "有空的话我要约人", "能不能约个人喝咖啡". Not "帮我约": that is an order.
const WHY = /[，,。；;](?:(?:如果|要是)?(?:有空|没事|没空)的话)?我?(?:能不能|可不可以|可以|想要?|要|打算)?(?:跟人|和人|找人)?约(?:一?个)?(?:人|朋友|同事|客户)?(?:喝(?:个|杯)?(?:咖啡|茶)|吃(?:个)?(?:饭|午饭|晚饭)|开会|见面|聊聊)?(?:吗)?$/u;
const ON_CALENDAR = /[，,。 ]+(?:我的?)?(?:日历|行事历|calendar)(?:上面?|里面?)的?(?:那种|事情?)?$/u;

const CAL = '(?:日历|行事历|calendar)';
const MEETING = '(?:会议|会|meeting|appointment)';
const PLAN = `(?:安排|行程|日程|schedule|约会|${MEETING})`;
const ASK = '(?:吗|么|嘛|没有|没|不)';
const WHENABOUT = '(?:什么时候|什么时间|几点钟?|几时|哪个时间|哪些时间|哪段时间)';

const DAYS = [
  `(?:我)?(?:都|还)?(?:要)?忙(?:些|点)?(?:什么|啥)`,
  `(?:我)?(?:的)?(?:都|还)?(?:有|要开)(?:什么|啥|哪些|几个|哪几个)(?:${PLAN})(?:要开)?(?:吗)?`,
  `我(?:都|还)?有(?:什么|啥|哪些)(?:事情?|活动)(?:要做)?`,
  `(?:我)?(?:都|还)?有没有(?:要开的?)?(?:${PLAN})(?:要开)?`,
  `(?:我)?(?:都|还)?(?:有(?:${PLAN})|要开会)${ASK}`,
  `(?:我)?(?:有没有|有)排(?:了)?(?:什么|啥|东西|事情?|${MEETING})(?:吗|没有|没)?`,
  `(?:我)?(?:的)?(?:${CAL}(?:上面?|里面?)?(?:的)?)?(?:安排|行程|日程|schedule)(?:表)?(?:是什么|是啥|有什么|有哪些|怎么样|如何)?`,
  `(?:我)?(?:的)?${CAL}(?:上面?|里面?)?(?:(?:有(?:什么|啥|哪些)|是什么)(?:事情?|${PLAN})?)?`,
  `(?:我)?(?:有(?:什么|啥|哪些))(?:事情?|${PLAN})?(?:在)?${CAL}(?:上面?|里面?)`,
].map((p) => new RegExp(`^${p}$`, 'u'));
const FREE = new RegExp(`^(?:我)?(?:(?:有没有|有)(?:空档?|时间|事情?|约|被排(?:了)?(?:事情?|会议?|东西))${ASK}|有没有(?:空档?|时间|事情?|约|被排(?:了)?(?:事情?|会议?|东西))`
  + `|(?:得空|得闲|空着|是空的|空闲)${ASK}|空吗|空不空|忙不忙|忙不|忙吗|会不会忙|会忙吗|(?:free|available|busy)(?:${ASK}|不(?:free|available|busy))|free不free)$`, 'u');
const FREE_WHEN = new RegExp(`^(?:我)?(?:${WHENABOUT}(?:我)?(?:有空|得空|有时间|是空|空着|空|free|available)|(?:有空|空着|free)的时间是${WHENABOUT}|(?:哪一?天|几点到几点|什么时间)(?:我)?(?:比较|最)?(?:有空|得空|空闲|闲|空着|是空的?|空的|free))$`, 'u');
const NEXT = [
  `(?:我)?(?:的)?(?:下一?(?:个|场|次)|next(?:个|一个)?)的?(?:开会|${PLAN})(?:是|在)?(?:什么时候|几点钟?|几时|什么|啥|哪里|哪儿|哪间(?:房间?|会议室)?)?(?:开始|开)?`,
  `接下来(?:的)?(?:我)?(?:是|有|要开)?(?:什么|啥|哪个)${PLAN}(?:要开)?`,
  `接下来(?:我)?(?:要|得)?(?:去|在)?(?:哪里|哪儿|哪间(?:房间?|会议室)?|几点|几时|什么时候)开(?:会|meeting)`,
  `(?:下一场)(?:是)?(?:什么时候|几点钟?|几时)(?:开始)?`,
  `(?:我)?(?:的)?下一?(?:个|场)(?:开会|${PLAN})(?:是)?跟(?:谁|什么人)(?:什么时候|几点钟?|几时)?`,
  `(?:等一?下|等等|待会儿?)(?:我)?(?:接着)?(?:是|到)什么了`,
  `(?:等一?下|等等|待会儿?|接下来)?我(?:接着)?(?:要|得)(?:赶|去|开)(?:哪|什么)(?:个|场)?(?:约|会|meeting|appointment)`,
  `(?:接下来|接着)我(?:要|得)(?:去|赶去)(?:哪里|哪儿|哪)`,
].map((p) => new RegExp(`^${p}$`, 'u'));
// only with the calendar named: "接下来要干嘛" in a recipe is not about it
const NEXT_ON_CALENDAR = /^接下来(?:我)?(?:要|该|得|有)?(?:干嘛|干什么|干啥|做什么|做啥|什么事情?|什么)$/u;

const SERVICE = '(?:todoist|ticktick|any\\.?do|notion|fastmail|linear|clickup|sunsama|morgen|granola|evernote|capacities|attio|intercom|everhour|homeassistant)';
const MAKER = '(?:google|谷歌|outlook|microsoft|微软|苹果|apple|icloud)';
const THING = '(?:日历|行事历|calendar|待办(?:清单|事项)?|to-?do(?:list)?)';
const ACCOUNT = '(?:账号|帐号|账户|帐户|服务|account|app|应用)';
const WHAT = `(?:我的?)?(?:${MAKER}(?:的)?(?:那个)?(?:${THING}(?:的)?(?:那个)?${ACCOUNT}?|${ACCOUNT})|(?:工作|家里)?(?:的)?(?:${THING}|${SERVICE}|outlook)(?:的)?(?:那个)?${ACCOUNT}?)`;
const JOIN = '(?:连接|连上|连起来|链接|绑定|绑上|接入|接上来?|接进来|关联|串接|串起来|串上|串|同步|connect|link|sync)';
const WANT = '(?:(?:我)?(?:要|想要?|需要)|(?:可不可以|能不能|可以|能否)(?:帮我)?|怎么|如何)?';
const LINK = new RegExp(`^${WANT}(?:(?:帮我)?${JOIN}(?:一下)?${WHAT}|把${WHAT}(?:给)?${JOIN}(?:一下)?)(?:吗|一下)?$`, 'u');

// "怎么又断了，重新连上": nothing named but the computer, and at most a word that the line is down
const DOWN = /^(?:怎么)?(?:好像)?(?:又)?(?:断了|断线了|掉线了|disconnect了|(?:还)?没(?:有)?(?:接|连)(?:上|到))(?:好像)?$/u;
const AGAIN = /^(?<how>(?:(?:帮|给)我|重新|再)*)(?:连接|连线|连上|接上|重连|connect|link)(?<once>一下)?(?:(?:去|到)?(?:我的?)?(?<to>电脑|computer))?(?:啦|吧)?$/u;
function again(s) {
  const parts = s.split(/[，,。！!？?]+/u).map((c) => c.replace(/\s+/g, '').replace(/(?:啊|呀|啦|吧|喔|哦)+$/u, '')).filter(Boolean);
  const wish = parts.filter((c) => !DOWN.test(c)), m = wish.length === 1 && wish[0].match(AGAIN);
  return !!m && !!(m.groups.how || m.groups.once || m.groups.to || parts.length > 1);
}

export function means({ s }) {
  let t = s.replace(/\s+/g, '');
  if (LINK.test(t) || again(s)) return '连接日历';
  const named = ON_CALENDAR.test(t);
  t = t.replace(ON_CALENDAR, '').replace(WHY, '').replace(/[，,。；;、]/g, '').replace(BEFORE, '').replace(AFTER, '').replace(/(?:啊|呀|呢)$/u, '')
    .replace(/(?<![\d:：])(1[0-2]|[1-9])(?:[:：]([0-5]\d))?([ap])\.?m\.?/g, (_, h, m, a) => `${a === 'a' ? '上午' : '下午'}${h}点${m ? `${m}分` : ''}`);
  const got = apart(t);
  if (!got) return null;
  const { day, part, at, to, rest } = got, timed = day || part || at;
  if (NEXT.some((p) => p.test(rest)) || (named && NEXT_ON_CALENDAR.test(rest))) return !part && !at && (!day || day === '今天') ? '下一个会议是什么时候' : null;
  // the parts of a day that connect.mjs knows after a day; the others only stand before an hour
  const known = part === '早晨' ? '早上' : part === '傍晚' ? '晚上' : part === '凌晨' ? '' : part;
  const on = day || '今天';
  const when = /晚$/.test(on) ? on : `${on}${known}`;
  // "今天有事吗", "有约吗" with no "我" are asked of the person spoken to
  if (/^有(?:事情?|约)(?:吗|么|嘛|没有|没|不)$/u.test(rest) && !/帮我|看|查|日历/u.test(s)) return null;
  if (timed && FREE.test(rest)) {
    if (at) return `我${day}${part}${at}${to ? `到${to}` : ''}有空吗`;
    return part === '凌晨' ? null : `我${when}有空吗`;
  }
  if (at || part === '凌晨') return null;
  // "要干嘛" is about the calendar only when it is said of oneself or asked to be looked up
  const mine = /^(?:我(?:要|得)?|要)(?:干嘛?|干什么|干啥|做什么|做啥)$/u.test(rest) && (rest.startsWith('我') || /帮我|看/u.test(s));
  const whole = /周末|这周|下周|个月/u.test(on) ? on : when;                                     // connect.mjs knows no part of a week
  if ((day || part) && FREE_WHEN.test(rest) && slotsRequest(s)) return null;                    // free times: connect-slots.mjs takes it as said
  if ((day || part) && (mine || FREE_WHEN.test(rest) || DAYS.some((p) => p.test(rest)))) return `我${whole}有什么安排`;
  return null;
}
