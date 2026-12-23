// The stopwatch ("start a stopwatch", "lap", "how long was that") and counting by voice ("count one",
// "take one off"). The computer only recognises the request; the time and the number are held by the
// page on the phone (glasses/stopwatch.js, glasses/counter.js).
//
//   { kind: 'stopwatch', do: 'start' | 'new' | 'stop' | 'resume' | 'lap' | 'reset' | 'show' }
//   { kind: 'counter', do: 'add', by: 1 | -1 } | { kind: 'counter', do: 'start' | 'reset' | 'show' | 'end' }
//
// Short words ("stop", "lap", "add one") are taken only while the stopwatch or the count is what the
// wearer is busy with; otherwise they stay what they were.
import { bare } from './said.mjs';
import { isChinese } from '../lib.mjs';

/** Is this kind what a short word is about: on the display, or behind a display that nothing else holds? */
function here(ctx, kind) {
  const about = ctx.about, last = about?.last;
  if (last?.did === 'rang') return false;                                  // a timer that rings comes first
  if (about?.kind) return about.kind === kind;
  return (ctx.has ?? []).includes(kind) && !ctx.last?.answered;
}

// Traditional characters of the sentences below, as Simplified ones
const PLAIN = new Map(Object.entries({ 錶: '表', 碼: '码', 數: '数', 個: '个', 開: '开', 啟: '启', 啓: '启', 動: '动', 計: '计', 時: '时', 暫: '暂', 歸: '归', 復: '复', 複: '复', 記: '记', 減: '减', 麼: '么', 幾: '几', 剛: '刚', 從: '从', 頭: '头', 繼: '继', 續: '续', 結: '结', 關: '关', 閉: '闭', 顯: '显', 這: '这', 長: '长', 間: '间', 總: '总', 裡: '里', 裏: '里', 請: '请', 幫: '帮', 給: '给', 錄: '录', 掉: '掉' }));
const zhPlain = (s) => [...s].map((c) => PLAIN.get(c) ?? c).join('').replace(/[\s，,。.!！?？、]/gu, '').replace(/^(?:请|麻烦你?|帮我|给我|帮忙)+/u, '').replace(/(?:吧|啊|呀|哦)+$/u, '');
const words = (text) => {
  const s = String(text ?? '').trim();
  if (!s || s.length > 60) return null;
  if (/[\u3400-\u9fff]/.test(s)) return isChinese(s) ? { zh: zhPlain(s) } : null;
  return { en: bare(s.replace(/[’‘]/g, "'")).replace(/\s+/g, ' ').replace(/^(?:and|now|then)[\s,]+/i, '').toLowerCase() };
};
const first = (list, s) => list.find(([, is]) => is.test(s))?.[0];

const SW = '(?:(?:the|a|my|this) )?(?:stop ?watch)';
// said at any time
const WATCH_EN = [
  ['new', new RegExp(`^(?:(?:(?:start|begin) )?(?:a )?new stop ?watch|restart ${SW})$`)],
  ['start', new RegExp(`^(?:(?:start|begin|run|set|open)(?: me)?(?: up)? ${SW}|stop ?watch|start timing(?: (?:me|this|it))?)$`)],
  ['stop', new RegExp(`^(?:(?:stop|pause|end|halt) ${SW}|stop timing(?: (?:me|this|it))?)$`)],
  ['resume', new RegExp(`^(?:(?:resume|continue|unpause|restart timing on) ${SW}|start ${SW} again)$`)],
  ['lap', new RegExp(`^(?:lap ${SW}|(?:take|mark|record|add) a lap|new lap)$`)],
  ['reset', new RegExp(`^(?:(?:reset|clear|zero) ${SW}|set ${SW} (?:back )?to zero)$`)],
  ['show', new RegExp(`^(?:(?:show|check|see)(?: me)? ${SW}|how long (?:is|has it been) on ${SW}|what(?:'s| is) on (?:the|my) stop ?watch|what does (?:the|my) stop ?watch say|what(?:'s| is) (?:the|my) stop ?watch (?:at|reading)|how long has ${SW} been (?:going|running))$`)],
];
// only while the stopwatch is what one is busy with
const WATCH_HERE_EN = [
  ['stop', /^(?:stop|stop it|pause|pause it)$/], ['resume', /^(?:resume|continue|go on|keep going)$/], ['lap', /^lap$/], ['reset', /^(?:reset|reset it|start over|zero)$/],
  ['show', /^(?:how long (?:was|is) (?:that|it)|how long did (?:that|it) take|how long has (?:that|it) been|how long(?: so far)?|what(?:'s| is) the time on it)$/],
];
const WATCH_ZH = [
  ['new', /^(?:重新开始秒表|(?:(?:开始|开|启动)(?:一?个)?)?新(?:的)?秒表)$/u],
  ['start', /^(?:(?:开始|开启|启动|打开|开|按)(?:一?个|一下)?秒表(?:计时)?|秒表(?:开始)?|开始计时|开始计秒)$/u],
  ['stop', /^(?:(?:停止|暂停|停掉|停下|结束)(?:这个)?秒表|秒表(?:停止|暂停|停下|停)|停止计时|停止计秒|停表|停一[下停]秒表|秒表停一[下停])$/u],
  ['resume', /^(?:继续秒表|秒表继续|继续计秒)$/u],
  ['lap', /^(?:(?:记|计|按)(?:一)?圈|秒表(?:记|计)(?:一)?圈)$/u],
  ['reset', /^(?:(?:把)?秒表(?:清零|归零|复位|重置)|(?:清零|归零|重置)秒表)$/u],
  ['show', /^(?:(?:显示|查看|看看|看一下)秒表|秒表(?:现在)?(?:是)?(?:多少|多久|多长时间)了?)$/u],
];
const WATCH_HERE_ZH = [
  ['stop', /^(?:停|停止|暂停|停下)$/u], ['resume', /^(?:继续|继续计时)$/u], ['lap', /^(?:分段|一圈)$/u], ['reset', /^(?:清零|归零|复位|重置|重新开始)$/u],
  ['show', /^(?:(?:刚才|这次)?(?:一共)?(?:用了|花了|过了|是)?(?:多久|多长时间)了?)$/u],
];

const ONE = '(?:one|1)';
const COUNT_EN = [
  ['add', new RegExp(`^(?:count ${ONE}(?: more)?|count another(?: one)?)$`)],
  ['start', /^(?:start (?:a )?(?:new )?(?:count|counter|tally)|start counting|(?:start|open) (?:a|the|my) (?:counter|tally))$/],
  ['reset', /^(?:start counting (?:again|over|from zero)|start the count(?:er)? (?:again|over)|(?:reset|clear|zero) (?:the |my )?(?:count|counter|tally)|count from (?:zero|the start) again)$/],
  ['end', /^(?:stop|end|finish) (?:the |my )?(?:count|counting|counter|tally)$/],
  ['show', /^(?:(?:show|check)(?: me)? (?:the |my )?(?:count|counter|tally))$/],
];
const COUNT_HERE_EN = [
  ['add', new RegExp(`^(?:add ${ONE}(?: more)?|plus ${ONE}|${ONE} more|another one|count)$`)],
  ['less', new RegExp(`^(?:(?:take|knock) ${ONE} (?:off|away)|take (?:off|away) ${ONE}|(?:minus|remove|subtract) ${ONE}|${ONE} (?:less|fewer))$`)],
  ['reset', /^(?:reset|reset it|start over|start again|back to zero)$/],
  ['show', /^(?:how many (?:is that|is it|so far|now|was that|have i (?:got|counted)|did i count)|what(?:'s| is) (?:the|my) (?:count|tally)(?: now)?|what are we (?:at|up to))$/],
];
const COUNT_ZH = [
  ['add', /^(?:数一个|数一下|计数(?:一个|加一)|记一个数)$/u],
  ['start', /^(?:开始(?:计数|数数|点数)|打开计数器)$/u],
  ['reset', /^(?:重新(?:开始)?(?:计数|数数|数)|从头(?:开始)?数|计数(?:器)?(?:清零|归零|重置))$/u],
  ['end', /^(?:停止|结束)(?:计数|数数)$/u],
  ['show', /^(?:显示计数器?|看看计数器?)$/u],
];
const COUNT_HERE_ZH = [
  ['add', /^(?:(?:再)?加(?:上)?(?:一|1)个?|(?:再)?数一个|再来一个)$/u],
  ['less', /^(?:减(?:掉|去)?(?:一|1)个?|去掉一个|少(?:算|数)?一个)$/u],
  ['reset', /^(?:清零|归零|重置|重新开始)$/u],
  ['show', /^(?:(?:现在)?(?:一共)?(?:是)?(?:多少|几)个?了?|(?:现在)?数(?:到|了)(?:多少|几)个?了?)$/u],
];

function asked(text, ctx, kind, any, only) {
  const s = words(text);
  if (!s) return null;
  const [all, near, said] = s.zh !== undefined ? [any[1], only[1], s.zh] : [any[0], only[0], s.en];
  return first(all, said) ?? (here(ctx, kind) ? first(near, said) : undefined) ?? null;
}
const reply = (ctx) => (ctx.zh ? '（在眼镜上打开）' : '(Opens on the glasses.)');
const feature = (name, request, says) => ({
  name, says, group: 'time',
  match: (text, ctx) => request(text, ctx),
  /** What the wearer looks at comes first: "stop" then asks no other feature. */
  onDisplay: (text, ctx) => ctx.about?.kind === name && Boolean(request(text, ctx)),
  run: async (tool, ctx) => ({ reply: reply(ctx), tool }),
});

export const stopwatch = feature('stopwatch', (text, ctx) => {
  const does = asked(text, ctx, 'stopwatch', [WATCH_EN, WATCH_ZH], [WATCH_HERE_EN, WATCH_HERE_ZH]);
  return does && { kind: 'stopwatch', do: does };
}, [{ en: 'Start a stopwatch', zh: '开始秒表', command: true, about: { en: 'A tap marks a lap, a swipe stops it.', zh: '轻点记一圈，滑动停止。' } }]);
export const counter = feature('counter', (text, ctx) => {
  const does = asked(text, ctx, 'counter', [COUNT_EN, COUNT_ZH], [COUNT_HERE_EN, COUNT_HERE_ZH]);
  return does && (does === 'add' || does === 'less' ? { kind: 'counter', do: 'add', by: does === 'add' ? 1 : -1 } : { kind: 'counter', do: does });
}, [{ en: 'Count one', zh: '数一个', command: true, about: { en: 'Counts things as you say them, or tap.', zh: '一边说一边计数，也可以轻点。' } }]);

/** "Resume", "start over", "继续" also change an answer (answers.mjs). Not when they are meant for the stopwatch or the count. */
export const countingTakes = (text, ctx) => Boolean(stopwatch.match(text, ctx) || counter.match(text, ctx));
