// "I need 10 minutes for the pasta" fits what Home By listens for, and may as well be a wish for a timer. With Home By
// open on the glasses it is Home By's. With it closed, nothing is done: the two are offered to be tapped
// (glasses/meant.js). Each tap is a sentence of its own, asked as if it had been typed.
// Used by hears.mjs, and by assistant/apps.mjs so that no longer order writes it into Home By unasked.
import { lengthOfTime } from './said.mjs';
import { toolRequest } from './basics.mjs';

export const HOME = 'home-by';
// the lines of Home By's "hears" that only give a thing and how long it takes
const LINE = /^(?:I need |我需要)|\{text\}要花/u;
const LATER = /\btomorrow\b|明天|后天|後天/iu;                   // no timer is meant for another day
const SET_IT = /^(?:add (?:it )?to home ?by|(?:添加|加)到[“"「]?(?:几点下班|幾點下班)[”"」]?)\s*[:：,，]\s*(.+?)$/iu;
// refused, past, or somebody else's words: neither a timer nor a task
const NOT_NOW = /\b(?:yesterday|last (?:week|night|time))\W*$|,\s*(?:(?:he|she|they|my \w+) (?:said|says)|or not|not)\b|(?:不|没|沒|不用|不必)要?花|(?:昨天|前天|昨晚)(?!的)|上次|刚才|剛才|以前|本来|本來|不知道|听说|聽說|据说|據說|(?:他|她|他们|他們|她们|她們|老板|老闆|同事|妈妈|媽媽)(?:说|說)/iu;
const WORK = /\b(?:e-?mails?|reports?|meetings?|slides?|presentation|proposal|budget|invoices?|agenda|spreadsheet|contract|clients?|deadline)\b|邮件|郵件|报告|報告|会议|會議|开会|開會|周报|週報|幻灯片|簡報|简报|预算|預算|合同|合約|客户|客戶|文件|文档/iu;

/** "Add to Home By: I need ...", the tap on the second choice: the sentence for Home By, or ''. */
export const forHome = (text) => SET_IT.exec(String(text ?? '').trim().replace(/[.。!！]+$/u, ''))?.[1] ?? '';

/** Is this a sentence that may as well be a timer's? fit: what whatFits found in Home By's lines. */
export const unclear = (text, fit) => LINE.test(fit.found.say) && !LATER.test(text);
export const notNow = (text) => NOT_NOW.test(text);

/** Has Home By a day from today: something was put into it, finished, or it asked when to leave. */
export function usedToday(runner) {
  const day = runner.kept(HOME, 'day'), now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return Boolean(day) && (day.leaveDay === today || day.done === today || (day.askedOn ?? []).includes(today) || (day.own ?? []).some((t) => t.day === today));
}

const span = (s) => (s % 3600 === 0 ? [s / 3600, 'hour', 'hour', '小时'] : s % 60 === 0 ? [s / 60, 'minute', 'min', '分钟'] : [s, 'second', 'sec', '秒']);
/** The timer for it: { say, label } in the words of the sentence, or null when the timers would not take them. */
function timerFor(text, fit, zh) {
  const long = lengthOfTime(fit.words)?.seconds;
  if (!long) return null;
  const [n, unit, short, zhUnit] = span(long), thing = String(fit.found.text ?? '').trim();
  const bare = zh ? `设一个${n}${zhUnit}的计时器` : `set a ${n} ${unit} timer`;
  for (const say of [zh ? `设一个${n}${zhUnit}的${thing}计时器` : `${bare} for ${thing}`, bare]) {
    const got = toolRequest(say);
    if (got?.kind !== 'timer' || got.do !== 'start' || got.seconds !== long) continue;
    const name = got.label ?? '', head = zh ? `${n}${zhUnit}计时` : `${n} ${short} timer`;
    return { say, label: name ? `${head}${zh ? '：' : ': '}${name}` : head };
  }
  return null;
}

/** The same as one part of a longer order, where there is no card for it: a line that says both ways, or ''. */
export async function lineFor({ text, fit, app, runner }, ctx) {
  const two = !notNow(text) && await choices({ text, fit, app, runner }, ctx);
  if (!two) return '';
  const [a, b] = two.tool.offers.map((o) => o.say);
  return ctx.script(/\p{Script=Han}/u.test(fit.words) ? `还没做：“${fit.words}”。请说“${a}”，或“${b}”。` : `Not done yet: “${fit.words}”. Say “${a}”, or “${b}”.`);
}
/** What is shown instead of doing either: { reply, tool }, or null when no timer can be offered. */
export async function choices({ text, fit, app, runner }, ctx) {
  const zh = /\p{Script=Han}/u.test(fit.words), timer = timerFor(text, fit, zh);
  if (!timer) return null;
  const home = zh ? { say: `添加到${app.zh?.name ?? app.name}：${fit.words}`, label: `添加到${app.zh?.name ?? app.name}` } : { say: `Add to ${app.name}: ${fit.words}`, label: `Add to ${app.name}` };
  const both = WORK.test(text) && usedToday(runner) ? [home, timer] : [timer, home];
  const offers = await Promise.all(both.map(async (o) => ({ say: await ctx.script(o.say), label: await ctx.script(o.label) })));
  const reply = await ctx.script(zh ? `要哪一个？现在还什么都没做。请说“${offers[0].say}”，或“${offers[1].say}”。` : `Which one? Nothing is done yet. Say “${offers[0].say}”, or “${offers[1].say}”.`);
  return { reply, tool: { kind: 'meant', do: 'show', which: true, lang: ctx.lang, offers } };
}
