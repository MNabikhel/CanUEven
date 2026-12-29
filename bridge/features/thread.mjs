// A sentence without its own noun: "make it five minutes longer", "and one for the rice", "is it done yet",
// "take it off", "停了吧". One place for all of them: what was last spoken of is kept here, in memory only, for three
// minutes or until something else is spoken of. Such a sentence is said again in full words ("add 5 minutes to the
// pasta timer") and goes to the feature that owns the thing, which does what it always does, with its own checks and taps.
// Where it fits nothing surely, the two likeliest are asked about and nothing is done.
//
// Only the person's own words are remembered (the name of a timer, what they put on a list, what a reminder is about),
// never anything from an answer, from Work IQ or from a connected service, and none of it reaches a model: what is
// said again in full words is offered to features only.
import { thing } from '../talk/things.mjs';
import { things } from '../talk/on-list.mjs';
import { forgetWish } from '../talk/timer.mjs';
import { reminderRequest } from './reminders.mjs';
import { toolOff, offSaid } from './off.mjs';
import { glassApps } from './glassapps.mjs';

export const HOLDS_MS = 3 * 60000;
let top = null, prior = null;              // { kind, at, ... }: what was last spoken of, and the thing before it
let asked = null;                          // a question of ours that the next sentence may answer: { at, take(s) }

const fresh = (t) => (t && Date.now() - t.at <= HOLDS_MS ? t : null);
export function forgetThread() { top = prior = asked = null; forgetWish(); }

/** After every sentence (takeback.mjs, which server.mjs tells). done: { feature, tools } of an order, or null for an answer. */
export function noteThing(done, ctx) {
  if (done?.feature === 'thread') return;                                  // our own question changes nothing
  asked = null;
  if (!ctx) return;
  const next = { ...thingOf(done, ctx), at: Date.now() };
  if (top && top.kind !== next.kind) prior = top;
  top = next;
}
function thingOf(done, ctx) {
  if (!done) return { kind: 'answer' };
  const tools = done.tools ?? [], of = (kind) => tools.find((t) => t.kind === kind);
  const timer = of('timer'), list = of('list'), app = of('app') ?? of('glassapp');
  if (timer) {
    const all = timer.timers?.length > 1 && timer.do === 'start' ? timer.timers : null;
    return { kind: 'timer', label: all ? null : String((timer.do === 'start' ? timer.label : timer.name) ?? ''), seconds: timer.do === 'start' ? timer.seconds : timer.length };
  }
  // a list of a connected service is not ours to remember: only what the glasses' own list was given in these words
  if (list && done.feature !== 'connect') return { kind: 'list', items: list.do === 'add' || (list.do === 'start' && !list.title) ? list.items ?? [] : list.do === 'change' ? list.add ?? [] : [] };
  if (of('reminders')) return { kind: 'reminder', label: reminderRequest(ctx.text)?.label ?? '' };
  if (of('kept')) return { kind: 'note' };
  if (app?.app) return { kind: 'app', id: String(app.app) };
  return { kind: 'other' };
}

const BUSY = ['steps', 'practice', 'interpreter', 'builder', 'did', 'shape', 'quiz'];      // on the display: what is said is for them
const tidy = (text) => String(text ?? '').trim().toLowerCase().replace(/[.!?。！？\s]+$/u, '')
  .replace(/^(?:(?:oh|ok|okay|so|um+|uh+|actually|hey|please|can you|could you)[,\s]+)+/u, '').replace(/[,\s]+please$/u, '')
  .replace(/^(?:(?:那个?|那個)[，,\s]+|(?:嗯|哦|对了|請|请|帮我|幫我)[，,\s]*)/u, '');
const N = '(\\d{1,3}|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty)', U = '(minutes?|mins?|seconds?|hours?)';
const ZN = '([\\d一二两兩三四五六七八九十]{1,3})', ZU = '(分钟|分鐘|秒钟|秒鐘|秒|小时|小時)';
const LONGER = [
  new RegExp(`^(?:make|give) (?:it|that)(?: another)? ${N} (?:more ${U}|${U} (?:longer|more))$`), new RegExp(`^(?:give it |and )?(?:another|an extra) ${N} ${U}(?: (?:on|to) (?:it|that))?$`),
  new RegExp(`^(?:and )?${N} more ${U}(?: (?:on|to) (?:it|that))?$`), new RegExp(`^add (?:another )?${N} (?:more )?${U}(?: (?:on|to) (?:it|that))?$`),
  new RegExp(`^(?:再|多)?(?:给它|給它|把它)?(?:再|多)?(?:加|延长|延長)(?:上)?${ZN}${ZU}$`, 'u'), new RegExp(`^再(?:来|來)?${ZN}${ZU}$`, 'u'),
];
const SHORTER = [new RegExp(`^(?:make (?:it|that) )?${N} ${U} (?:shorter|less)$`), new RegExp(`^take ${N} ${U} off(?: (?:it|that))?$`), new RegExp(`^(?:给它|給它|把它)?(?:减|減|少|缩短|縮短)(?:掉|去)?${ZN}${ZU}$`, 'u')];
// the answer to "By how much?": a length and nothing else
const HOW_MUCH = new RegExp(`^(?:by )?((?:(?:\\d{1,3}|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|half|and|couple|of)[ -])+${U})$`);
const MINUTES = new RegExp(`^(?:by )?(?!an?$)${N}$`), NOT_AT_ALL = /^(?:(?:no|oh)[, ]+)?(?:cancel(?: (?:it|that))?|never ?mind|forget (?:it|that)|no|取消|算了|不用了?|不了)$/u;
// "make the pasta timer longer", "extend the timer": which one is said with it
const LONGER_ONE = /^(?:make (?:the|my) (?:([\p{L}\d' -]{2,30}) )?timer (?:a (?:bit|little) )?(?:longer|shorter)|(?:extend|shorten) (?:the|my) (?:([\p{L}\d' -]{2,30}) )?timer|[把将將]?(?:([^把将將的]{1,12})的?)?(?:计时器|計時器|定时器|定時器)(?:延长|延長|缩短|縮短|(?:弄|调|調)?[长長短]一?[点點])(?:一下)?)$/u;
const ZH_HOW_MUCH = /^((?:\d{1,3}|[一二两兩三四五六七八九十]{1,4})个?半?(?:分钟|分鐘|秒钟|秒鐘|秒|小时|小時)|半个?(?:小时|小時))$/u;
const VAGUE = /^(?:(?:make it |a (?:bit|little) )*(?:longer|shorter)|(?:(?:can|could) you )?make (?:it|that|(?:the|my) timer) (?:a (?:bit|little) )?(?:longer|shorter)|再?(?:长|長|短|久)一?[点點些](?:儿|兒)?|(?:加|延)长一?[点點下])$/u;
const DONE = /^(?:is (?:it|that)(?: one)? (?:done|ready|up|finished)(?: yet)?|how (?:long|much)(?: (?:time|longer))?(?: (?:is )?(?:left|to go))?(?: (?:on|for) (?:it|that))?(?: now)?|how(?:'s| is) it (?:going|doing)|(?:好了|到了|完了|熟了)(?:没有?|沒有?|吗|嗎|么)|(?:好|到)了(?:没|沒)|还?(?:要|有|剩)(?:下)?多(?:久|长时间|長時間)(?:啊|呀|了)?|還?(?:要|有|剩)多(?:久|長時間)(?:啊|呀|了)?)$/u;
const STOP = /^(?:(stop|cancel|end|kill) (?:it|that|that one|this one)|(pause|hold) (?:it|that)|(resume|continue|unpause|restart) (?:it|that)|(?:把它)?(停了?|停掉|取消掉?|关掉|關掉|暂停|暫停|继续|繼續)(?:它)?(?:吧)?)$/u;
const OTHER = /^(?:(?:and |what about |how about )?the other (?:one|timer)(?: then)?|(stop|cancel|pause) the other(?: one)?|(?:那)?另(?:外)?(?:一)?(?:个|個)(?:呢)?|(停|取消|停掉)(?:另(?:外)?(?:一)?(?:个|個)))$/u;
// "one for the rice" alone, and with a length
const ONE_FOR = [/^(?:and )?(?:one|another(?: one| timer)?|a second one)(?: for (?:the )?(?!(?:me|you|us|luck)$)(?![\p{L} -]*(?<!\p{L})(?:seconds?|secs?|minutes?|mins?|hours?)(?!\p{L}))([\p{L} -]{2,30}?))?$/u, /^(?:再|还|還)?(?:给|給)?((?:(?![再还還帮幫给給我你])\p{Script=Han}){1,8}?)也?(?:来|來|设|設|定)(?:一)?(?:个|個)$/u];
const ONE_FOR_LONG = [new RegExp(`^and (?:one for (?:the )?([\\p{L} -]{2,30}?),? (?:for )?${N} ${U}|(?:another(?: one)?|one) (?:for )?${N} ${U}(?: for (?:the )?([\\p{L} -]{2,30}))?|${N} ${U} for (?:the )?([\\p{L} -]{2,30}))$`, 'u')];
const PUT_THAT = /^(?:(?:and )?(?:put|add|stick|chuck) (?:that|this|it|those|them)(?: one)?(?: (?:on|to) (?:there|it|the list|my list))?(?: (?:too|as well))?|(?:把)?(?:那个|那個|这个|這個|它)也?(?:加|放|记|記)(?:上|进去|進去)?(?:吧)?)$/u;
const TAKE_OFF = /^(?:(?:take|cross|tick) (?:it|that|that one) off(?: again)?|(?:remove|delete) (?:it|that|that one)(?: again)?|(?:把)?(?:它|那个|那個)?(?:删掉|刪掉|删了|刪了|去掉|划掉|劃掉))$/u;
const READ = /^(?:read (?:it|that)(?: (?:back|out))?(?: to me)?|what(?:'s| is) on (?:there|it)(?: now)?|念(?:一下|给我听)?|(?:里面|裡面|上面)有(?:什么|什麼))$/u;
const AGAIN = /^(?:open (?:it|that)(?: again| back up)?|(?:再|重新)(?:打开|打開|开|開)(?:它)?(?:一下)?)$/u;
const WHEN = /^(?:when (?:is (?:it|that)(?: again)?|was (?:it|that))|(?:是)?(?:什么时候|什麼時候|几点|幾點)(?:来着|來著)?)$/u;
// "and bread too", "还要鸡蛋": what is added is said, the list is not
const AND_TOO = [
  /^(?:(?:oh|ok|okay|so)[, ]+)*(?:and |also )(?:also )?(.{2,60}?),? (?:too|as well)(?:,? please)?$/u,
  /^(?:oh|also)[, ]+([\p{L}\d' -]{2,30}?)(?:,? (?:too|as well))?$/u,
  /^(?:(?:那|哦|噢|对了|對了|另外)[，,\s]*)*(?:我们|我們|咱们|咱們)?(?:再加|还要|還要|还有|還有|还需要|還需要)(?!.*(?:别|別|其他|多|就|等|几|幾|谢|謝|吗|嗎|呢|么|麼|什|分|秒|小时|小時|钟|鐘|一[点點下]|它|那|这|這|我|你|他|她|们|們))([\p{Script=Han}\d]{1,10}?)(?:也要|也)?$/u,
];
// what stands before the thing in "and we need lemons too"; any other sentence with a subject or a verb of its own is talk
const WANTS = /^(?:(?:(?:we|i)(?:'ll|'d| will| would| are| am|'re|'m)? (?:(?:also|still|really|just) )*(?:(?:need|want|could do with|going to need)(?: (?:to )?(?:get|buy|grab|pick up))?|(?:should|must|have to|got to|need to) (?:get|buy|grab|pick up))|get|buy|grab|pick up|don't forget|do not forget) )(?:(?:some|an?|the|more) )?(.+)$/;
const TALK = /\b(?:we|i|you|he|she|they|it|us|me|him|her|them|is|are|am|was|were|did|do|does|had|saw|got|bought|went|said|that|this|there|not|no|never|love|thank|thanks|good|bye|sorry|luck|so|then|now|today|tonight|tomorrow|what|how|why|when)\b|n't\b|'(?:s|re|ve|ll|m|d)\b/;
const NO_LINE = /^(?:(?:the|my|our) )?(?:kids?|children|baby|mum|mom|dad|dog|cat|wife|husband|boys?|girls?|family|others?|rest|break|holiday|chat|word|hand|moment|minute|hug)$/;
/** The line in what follows "and", or null when it is talk and no line. */
function bare(line, asked) {
  if (/[\u3400-\u9fff]/u.test(line)) {
    if (!things(line)) return null;
    const zh = /^多?[买買](?:一?[点點]儿?|些)?(.+)$/u.exec(line)?.[1];       // only what everybody buys: 买车 can be the thing to do
    return zh && thing(zh.replace(/^(?:[一二两兩三四五六七八九十半\d]+)[个個盒瓶包斤袋箱块塊罐条條把]/u, '')) >= 0 ? zh : line;
  }
  const wanted = WANTS.exec(line), it = (wanted?.[1] ?? line).replace(/^(?:some|more) /, ''), all = things(it);
  if (/^(?:add|put|remove|delete|remind|set|start|cancel|show|open) /.test(it) || NO_LINE.test(it) || TALK.test(it) || /^to /.test(it) || (wanted && !all)) return null;
  // "oh mum", with no "and" and no "too": only what everybody buys
  if (asked && !all?.every((x) => thing(x) >= 0)) return null;
  // "get the car washed" is a thing to do, as it stands
  return wanted && /^(?:get|buy|grab|pick up|don't|do not) /.test(line) && !all.every((x) => thing(x) >= 0) ? line : it;
}
const first = (res, s) => { for (const r of res) { const got = r.exec(s); if (got) return got.slice(1).filter((x) => x !== undefined); } return null; };

/** The name of a thing, to ask about it. */
function called(t, ctx) {
  const zh = ctx.zh;
  if (t.kind === 'timer') return t.label ? (zh ? `${t.label}计时器` : `the ${t.label} timer`) : (zh ? '计时器' : 'the timer');
  if (t.kind === 'list') return zh ? '清单' : 'your list';
  if (t.kind === 'reminder') return t.label ? (zh ? `“${t.label}”的提醒` : `the reminder about ${t.label}`) : (zh ? '提醒' : 'the reminder');
  if (t.kind === 'note') return zh ? '笔记' : 'your note';
  if (t.kind === 'app') return appName(t, ctx) || (zh ? '应用' : 'the app');
  if (t.kind === 'answer') return zh ? '上一个回答' : 'the last answer';
  return '';
}
function appName(t, ctx) { try { const a = glassApps(ctx).store.list().find((x) => x.id === t.id); return a ? (ctx.zh && a.zh?.name) || a.name : ''; } catch { return ''; } }
/** Is the answer to "A or B?" this one? Its name and nothing else: a new sentence that holds the word is not an answer. */
const names = (r, ...words) => words.some((w) => w && new RegExp(`^(?:the )?${w.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?: (?:one|timer|reminder)|的?(?:那个|那個|计时器|計時器|提醒))?$`, 'u').test(r));
const which = (ctx, a, b) => (ctx.zh ? `你是说${a}还是${b}？什么都没有改。` : `Do you mean ${a} or ${b}? Nothing was changed.`);

/** How a timer is told from the others: by its name, else by its length. */
function ref(t, all, zh) {
  const label = t?.label ?? '';
  if (t?.at || t?.remind) return zh ? `${label}提醒` : label ? `the ${label} reminder` : 'the reminder';
  if (label) return zh ? `${label}计时器` : `the ${label} timer`;
  const m = t?.seconds / 60;
  if (all.length > 1 && Number.isInteger(m)) return zh ? `${m}分钟计时器` : `the ${m} minute timer`;
  return zh ? '计时器' : 'the timer';
}

/** What a sentence without its noun means here: { say } in full words, { ask } a question back, or null: not ours. */
export function follow(text, ctx) {
  const about = ctx.about?.kind, s = tidy(text), zh = Boolean(ctx.zh ?? /\p{Script=Han}/u.test(String(text)));
  if (!s || s.length > 80 || BUSY.includes(about) || ctx.maker?.answering?.() || ctx.about?.last?.did === 'rang') return null;
  const here = { ...ctx, zh }, waiting = fresh(asked);
  if (waiting) { const got = waiting.take(s, here); if (got) return got; }
  const t = fresh(top), running = ctx.about?.timers ?? ctx.timers ?? [], was = fresh(prior);
  // "By how much?": a bare length said next is for the timer that was asked about, and starts no other
  const byHowMuch = (one) => {
    const less = /short|短/u.test(s), label = (one ?? t).label;
    asked = { at: Date.now(), take: (r, now) => {
      if (NOT_AT_ALL.test(r)) { asked = null; return { ask: zh ? '好。什么都没有改。' : 'OK. Nothing was changed.' }; }
      const much = (HOW_MUCH.exec(r) ?? ZH_HOW_MUCH.exec(r))?.[1] ?? (MINUTES.test(r) ? `${MINUTES.exec(r)[1]} minutes` : ''), all = now.about?.timers ?? now.timers ?? [], han = /\p{Script=Han}/u.test(much);
      const it = all.find((x) => x.label === label && Boolean(x.at || x.remind) === Boolean(one?.at || one?.remind) && (!one || x.seconds === one.seconds));   // two without a name: by their length
      if (!much || !it) return null;                                       // it has ended since
      // "the timer" is never a reminder (talk/timer.mjs says so)
      const name = /timer|计时|計時|定时|定時/u.test(s) && (it.at || it.remind) ? (han ? '计时器' : 'the timer') : one ? ref(it, all, han) : han ? '计时器' : 'the timer';
      return { say: han ? `给${name}${less ? '减' : '加'}${much}` : less ? `take ${much} off ${name}` : `add ${much} to ${name}` };
    } };
    return { ask: zh ? `要${less ? '减' : '加'}多久？例如“${less ? '减' : '再加'}两分钟”。` : `By how much? Say, for example, "two ${less ? 'minutes less' : 'more minutes'}".` };
  };
  const its = LONGER_ONE.exec(s), own = running.filter((x) => !x.at && !x.remind), itsName = its?.slice(1).find(Boolean);
  const meantOne = its && (itsName ? own.find((x) => x.label.toLowerCase() === itsName) : own.length === 1 && own[0]);
  if (meantOne) return byHowMuch(meantOne);
  if (!t) return null;
  // something else is on the display, opened by a tap: "stop it" is said to that
  if (about && !['timer', 'list'].includes(about) && about !== ({ reminder: 'reminders', note: 'kept' }[t.kind] ?? t.kind)) return null;
  // the timer spoken of: the one with that name, or the only one
  const spoken = () => (t.label ? running.find((x) => x.label === t.label) ?? t : running.length === 1 ? running[0] : running.find((x) => x.seconds === t.seconds) ?? (running.length ? null : t));
  const askWhich = (make, list) => {
    const [a, b] = list.slice(0, 2).map((x) => ref(x, list, zh));
    asked = { at: Date.now(), take: (r) => { const hit = list.slice(0, 2).find((x) => names(r, x.label)) ?? (/^(?:the )?first|第一/u.test(r) ? list[0] : /^(?:the )?second|第二/u.test(r) ? list[1] : null); return hit ? { say: make(ref(hit, list, zh)) } : null; } };
    return { ask: which(here, a, b) };
  };
  // a sentence for a timer (or a list), when something else was spoken of since
  const notThis = (kind, make) => {
    const other = t.kind === kind ? null : t, its = was?.kind === kind ? was : kind === 'timer' && running.length ? { kind, label: running[0].label } : null;
    if (!other || !its || !called(other, here)) return null;
    // one that was asked for as a reminder is called one, never a timer
    const rang = kind === 'timer' && running.find((x) => x.label === its.label && (x.at || x.remind));
    asked = { at: Date.now(), take: (r) => (names(r, ...(rang ? ['reminder', '提醒'] : []), ...(kind === 'timer' ? ['timer', '计时器', '計時器', its.label] : ['list', '清单', '清單'])) ? { say: make(its) } : null) };
    return { ask: which(here, rang ? called({ kind: 'reminder', label: its.label }, here) : called(its, here), called(other, here)) };
  };
  const onTimer = (make) => {
    if (t.kind !== 'timer') return notThis('timer', (it) => make(ref(it, running, zh)));
    const one = spoken();
    if (one) return { say: make(ref(one, running, zh)) };
    return running.length > 1 ? askWhich(make, running) : null;
  };
  const howLong = (label) => {
    asked = { at: Date.now(), take: (r) => {
      const got = new RegExp(`^(?:for )?${N} ${U}$`).exec(r) ?? new RegExp(`^${ZN}${ZU}$`, 'u').exec(r);
      return got ? { say: zh ? `${got[1]}${got[2]}的${label}计时器` : `set a timer for ${got[1]} ${got[2]}${label ? ` for the ${label}` : ''}` } : null;
    } };
    return { ask: zh ? `${label}要计时多久？` : `How long${label ? ` for the ${label}` : ''}?` };
  };
  let got;
  if ((got = first(LONGER, s))) {
    const [n, u] = got;
    return onTimer((it) => (zh ? `给${it}加${n}${u}` : `add ${n} ${u} to ${it}`));
  }
  if ((got = first(SHORTER, s))) {
    const [n, u] = got;
    return onTimer((it) => (zh ? `把${it}减${n}${u}` : `take ${n} ${u} off ${it}`));
  }
  if (VAGUE.test(s)) return t.kind === 'timer' ? byHowMuch(spoken()) : t.kind === 'answer' ? null : notThis('timer', (it) => (zh ? `${ref(it, running, zh)}还有多久` : `how long is left on ${ref(it, running, zh)}`));
  if (DONE.test(s)) return onTimer((it) => (zh ? `${it}还有多久` : `how long is left on ${it}`));
  if ((got = STOP.exec(s))) {
    const word = got[1] ?? got[2] ?? got[3] ?? got[4] ?? '';
    const does = /resume|continue|unpause|继续|繼續/u.test(word) ? ['resume', '继续'] : /pause|hold|暂停|暫停/u.test(word) ? ['pause', '暂停'] : /restart/u.test(word) ? ['restart', '重置'] : ['stop', '停止'];
    if (t.kind === 'timer') return onTimer((it) => (zh ? `${does[1]}${it}` : `${does[0]} ${it}`));
    if (t.kind === 'reminder' && does[0] === 'stop' && t.label) return { say: zh ? `取消提醒${t.label}` : `cancel the reminder about ${t.label}` };   // that asks for its tap
    return t.kind === 'other' || t.kind === 'app' ? null : notThis('timer', (it) => (zh ? `${does[1]}${ref(it, running, zh)}` : `${does[0]} ${ref(it, running, zh)}`));
  }
  if ((got = OTHER.exec(s))) {
    const word = got[1] ?? got[2], make = (it) => (!word ? (zh ? `${it}还有多久` : `how long is left on ${it}`) : word === 'pause' ? (zh ? `暂停${it}` : `pause ${it}`) : (zh ? `停止${it}` : `stop ${it}`));
    if (t.kind !== 'timer') return notThis('timer', (it) => make(ref(it, running, zh)));
    const one = spoken(), rest = running.filter((x) => x !== one);
    if (one && rest.length === 1) return { say: make(ref(rest[0], running, zh)) };
    return rest.length > 1 ? askWhich(make, rest) : null;
  }
  if (t.kind === 'timer' || was?.kind === 'timer') {
    if ((got = first(ONE_FOR_LONG, s))) {
      const all = ONE_FOR_LONG[0].exec(s), label = all[1] ?? all[6] ?? all[9] ?? '', n = all[2] ?? all[4] ?? all[7], u = all[3] ?? all[5] ?? all[8];
      return t.kind === 'timer' ? { say: `set a timer for ${n} ${u}${label ? ` for the ${label}` : ''}` } : null;
    }
    if (t.kind === 'timer' && (got = first(ONE_FOR, s))) return howLong(got[0] ?? '');
  }
  if (PUT_THAT.test(s)) {
    if (t.kind !== 'list' && was?.kind !== 'list') return null;
    // only asked: a next sentence of any kind must never land on the list
    return { ask: zh ? '要把什么加到清单里？请说“把某某加到清单里”。' : 'What should go on your list? Say, for example: add bread to my list.' };
  }
  if (TAKE_OFF.test(s)) {
    if (t.kind === 'reminder') return t.label ? { say: zh ? `取消提醒${t.label}` : `cancel the reminder about ${t.label}` } : null;
    if (t.kind !== 'list') return t.kind === 'timer' ? { ask: zh ? `要停止${called(t, here)}吗？请说“停止计时器”。` : `To stop it, say: stop ${called(t, here)}. Nothing was changed.` } : null;
    const off = (item) => (zh ? `把${item}从清单里删掉` : `remove ${item} from my list`);
    if (t.items.length === 1) return { say: off(t.items[0]) };
    if (!t.items.length) return { ask: zh ? '要删掉哪一项？请说出名称。' : 'Which line? Say its name.' };
    const [a, b] = t.items.slice(-2);
    asked = { at: Date.now(), take: (r) => { const hit = t.items.find((i) => names(r, i)); return hit ? { say: off(hit) } : null; } };
    return { ask: which(here, a, b) };
  }
  if (READ.test(s)) return t.kind === 'list' ? { say: zh ? '显示清单' : 'show my list' } : null;
  // tidy() takes a leading "oh" away, which is what tells "oh lemons too" from talk
  const spoken_ = String(text).trim().toLowerCase().replace(/[.!。！\s]+$/u, '');
  if (t.kind === 'list' && (got = first(AND_TOO, s) ?? first([AND_TOO[1]], spoken_))) {
    const line = bare(got[0], !AND_TOO[0].test(s) && !AND_TOO[2].test(s));
    if (line) return { say: zh ? `把${line}加到清单里` : `add ${line} to my list` };
  }
  if (AGAIN.test(s) && t.kind === 'app') { const name = appName(t, here); return name ? { say: zh ? `打开${name}` : `open ${name}` } : null; }
  if (WHEN.test(s) && t.kind === 'reminder') return { say: zh ? '我有哪些提醒' : 'what are my reminders' };
  return null;
}

/** Does the sentence belong to the thing last spoken of, and not to the last answer? For server.mjs. */
export function ofAThing(text, ctx) {
  if (!fresh(top) || top.kind === 'answer') return false;
  const was = asked, got = follow(text, ctx);                              // only looked: what waits for an answer stays
  asked = was;
  return Boolean(got);
}

/** The feature that knows the full words: { feature, asked, ctx }, or null. */
async function doer(say, ctx) {
  const plain = { ...ctx, text: say, zh: /\p{Script=Han}/u.test(say), typed: true, there: undefined };      // talk.mjs looks again
  // never a guess at an app, nor the assistant's choosing: a feature that knows these very words, or nobody
  for (const feature of (ctx.features ?? []).filter((f) => !['builder', 'thread', 'hears', 'takeback', 'assistant'].includes(f.name))) {
    const got = await feature.match?.(say, plain);
    if (got) return { feature, asked: got, ctx: plain };
  }
  return null;
}

export default {
  name: 'thread', quiet: true,
  async match(text, ctx) {
    if (!ctx.tools) return null;
    const got = follow(text, ctx);
    if (!got) return null;
    return got.ask ? { ask2: got.ask } : doer(got.say, ctx);
  },
  async run(it, ctx) {
    if (it.ask2) return { reply: await ctx.script(it.ask2) };            // not "ask": server.mjs takes that for a question for the model
    const off = toolOff(it.ctx, it.asked);
    return off ? offSaid(it.ctx, off) : it.feature.run(it.asked, it.ctx);
  },
  forget: forgetThread,
};
