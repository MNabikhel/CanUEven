// Our own tools for the assistant. Nothing is done here a second time: a sentence goes to the feature that
// already understands it (features/), one part at a time. RULES are those features; PHRASES are more ways to
// say the same, each with the sentence (`as`) that its feature takes. A phrase whose `as` no rule takes is a
// fault that a check finds.
import basics, { toolRequest } from '../features/basics.mjs';
import reminders from '../features/reminders.mjs';
import sure from '../features/sure.mjs';
import kept, { keptRequest, tried } from '../features/kept.mjs';
import papers, { papersWant } from '../features/papers.mjs';
import stepsFeature from '../features/steps.mjs';
import drawn from '../features/drawn.mjs';
import captions from '../features/captions.mjs';
import interpreter from '../features/interpreter.mjs';
import stage from '../features/stage.mjs';
import practice from '../features/practice.mjs';
import cards from '../features/cards.mjs';
import touch, { touchRequest } from '../features/touch.mjs';
import { connectedTodos } from '../features/connect.mjs';
import { means as onList } from '../talk/list.mjs';
import { loosen } from '../talk/words.mjs';
import glassapps, { glassApps, byName } from '../features/glassapps.mjs';
import { isNamed } from './apps.mjs';
import { saidAsTalk } from './said.mjs';
import { fits, fill, plain, simple } from './phrases.mjs';

const own = (id, name, zh) => ({ id: `own:${id}`, kind: 'own', name, zh });
const TIMERS = own('timers', 'Timers', '计时'), LISTS = own('lists', 'Checklists', '清单'), NOTES = own('notes', 'Notes', '笔记'), PAPERS = own('papers', 'Papers', '文件'), PLAIN = own('sums', 'CanUEven', 'CanUEven');
const QUIZ = own('quiz', 'Quiz', '测验'), STEPS = own('steps', 'Steps', '步骤'), DRAWN = own('drawn', 'Display', '显示'), CAPTIONS = own('captions', 'Captions', '字幕'), LANGUAGES = own('interpreter', 'Interpreter', '翻译');
const TALKS = own('talks', 'Talks', '演讲'), PRACTICE = own('practice', 'Practice', '练习'), CARDS = own('cards', 'Flash cards', '卡片'), HELP = own('help', 'CanUEven', 'CanUEven'), APPS = own('apps', 'Apps', '应用');

/** "open my push-up app" is the app Push-ups: said a little otherwise, but to be opened and an app. */
function openOf(text, ctx) {
  const m = /^(?:open|launch|show|start) (?:the |my )?(.{1,40}?)( app)?$/i.exec(plain(text)) ?? /^(?:打开|打開)(?:我的)?(.{1,20}?)(应用|應用)?$/u.exec(plain(text));
  const app = m && isNamed(m[1], glassApps(ctx).store.list().filter((a) => !a.broken));
  return app && (m[2] || /^(?:open|launch|打)/i.test(plain(text))) ? { do: 'open', app } : null;
}
/** "Take the milk off my list", as the order alone does it (talk/list.mjs): only while there is a list, and only lines
 *  that are named. Emptying a list stays an order of its own. */
function struck(t, ctx) {
  if (!/\blist\b|清单|清單/iu.test(t) || /\b(?:all|everything|clear|empty|wipe)\b|清空|全部|所有/iu.test(t) || connectedTodos.match(t, ctx)) return null;
  const got = onList({ ...loosen(t), raw: t }, { about: ctx.about, has: ctx.has ?? [], last: null, typed: ctx.typed });
  return got?.tool?.do === 'change' && Object.keys(got.tool).every((k) => ['kind', 'do', 'off'].includes(k)) && got.tool.off.length ? got : null;
}
/** The tool of basics.mjs that is asked for, when it is one of this kind. */
const tool = (kind, does) => (t) => { const a = toolRequest(t); return a?.kind === kind && (!does || does.includes(a.do)) ? a : null; };
/** Notes: what takes one away stays an order of its own. Switched off, it says so instead of leaving the whole order to the model. */
async function notes(t, ctx) {
  const what = keptRequest(t)?.do;
  if (!['keep', 'show', 'all'].includes(what)) return null;
  return await tried(() => kept.match(t, ctx)) ?? (what === 'all' && !kept.ready(ctx) ? { do: 'keep', on: false } : null);
}
const MY_PAPERS = '列出我的文件';
const named = (a, ctx) => (ctx.zh ? (a.name ? `${a.name}计时器` : '计时器') : a.name ? `the ${a.name} timer` : 'the timer');
/** What "it" is in the next part of the order. */
const aboutTimer = (a, ctx) => (a.do === 'start' ? a.label || a.timers?.map((t) => t.label).filter(Boolean).join(ctx.zh ? '和' : ' and ') : a.do === 'clock' ? a.label : ['show', 'pause', 'resume', 'restart', 'add'].includes(a.do) ? named(a, ctx) : '') || '';

/** [{ of, looks, opens, about(asked, ctx), match(text, ctx) -> asked | null, run(asked, ctx) }]: asked in this order; the first that takes a
 *  part has it. match has no lasting effect. opens (true, or asked by what was asked): it comes on the display after the result. */
export const RULES = [
  { of: (asked) => ({ id: `app:${(asked.app ?? asked.apps?.[0])?.id}`, kind: 'app', name: asked.app?.name ?? '', zh: asked.app?.zh?.name ?? '' }), opens: true, match: async (t, ctx) => { const a = await byName.match(t, ctx); return (a?.do === 'delete' ? null : a) ?? openOf(t, ctx); }, run: (a, ctx) => byName.run(a, ctx) },   // to delete one stays an order of its own
  { of: () => APPS, opens: true, match: async (t, ctx) => { const a = await glassapps.match(t, ctx); return a?.do === 'list' ? a : null; }, run: (a, ctx) => glassapps.run(a, ctx) },
  // a focus session and a breathing exercise count time: the switch of the timers is theirs too
  { of: (a) => (a.kind === 'steps' ? STEPS : TIMERS), opens: (a) => ['start', 'make', 'show'].includes(a.do), match: async (t, ctx) => { const a = await stepsFeature.match(t, ctx); return a?.do === 'go' ? null : a; }, run: (a, ctx) => stepsFeature.run(a, ctx) },
  // "... and remind me tomorrow at nine to call Sam": another day is the reminders', also beside another order
  { of: () => TIMERS, match: (t, ctx) => { const a = reminders.match(t, ctx); return ['set', 'today', 'none'].includes(a?.do) ? a : null; }, run: (a, ctx) => reminders.run(a, ctx) },
  { of: () => TIMERS, opens: (a) => a.do === 'show', about: aboutTimer, match: tool('timer'), run: (a, ctx) => basics.run(a, ctx) },
  // "my to-do list" is the connected one, when there is one
  { of: () => LISTS, opens: (a, t, ctx) => a.do === 'show' && !connectedTodos.match(t, ctx), about: (a, ctx) => (a.do === 'add' ? a.items.join(ctx.zh ? '和' : ' and ') : ctx.zh ? '清单' : 'my list'), match: tool('list', ['start', 'add', 'show', 'make']), run: (a, ctx) => basics.run(a, ctx) },
  { of: () => LISTS, match: struck, run: (a) => ({ reply: a.reply, tool: a.tool }) },
  { of: () => QUIZ, opens: true, match: tool('quiz'), run: (a, ctx) => basics.run(a, ctx) },
  ...[[DRAWN, drawn], [CAPTIONS, captions], [TALKS, stage], [PRACTICE, practice], [CARDS, cards]].map(([of, f]) => ({ of: () => of, opens: (a) => a.want !== 'stop', match: (t, ctx) => f.match(t, ctx), run: (a, ctx) => f.run(a, ctx) })),
  { of: () => PLAIN, looks: true, match: (t, ctx) => sure.match(t, ctx), run: (a, ctx) => sure.run(a, ctx) },
  { of: () => LANGUAGES, opens: true, match: (t) => interpreter.match(t), run: (a, ctx) => interpreter.run(a, ctx) },
  { of: () => PAPERS, looks: true, match: async (t, ctx) => await papersWant(t, ctx) ?? (t === MY_PAPERS ? { do: 'list' } : null), run: (a, ctx) => papers.run(a, ctx) },
  { of: () => NOTES, looks: true, match: notes, run: (a, ctx) => kept.run({ ...a, due: '' }, ctx) },
  // "forget everything" and a new conversation are orders of their own
  { of: () => HELP, opens: true, match: (t) => { const a = touchRequest(t, true); return ['help', 'guide', 'hold', 'model', 'leave'].includes(a?.do) ? a : null; }, run: (a, ctx) => touch.run(a, ctx) },
];

// ---- more ways to say it ------------------------------------------------------------------
const SPANS = [['{number} (minutes|minute|mins)', '{number} minutes'], ['{number} (hours|hour)', '{number} hours'], ['half an hour', '30 minutes'], ['an hour and a half', '90 minutes'], ['a quarter of an hour', '15 minutes']];
const ZH_SPANS = [['{number}分钟', '{number}分钟'], ['{number}[个](小时|钟头)', '{number}小时'], ['半[个](小时|钟头)', '30分钟'], ['一个半(小时|钟头)', '90分钟'], ['一刻钟', '15分钟']];
/** The same phrases for each way to say a length of time: S is how it is said, A how the timer takes it. */
const spans = (all, phrases) => all.flatMap(([say, as]) => phrases.map((p) => p.map((x) => x.replace('S', say).replace('A', as))));
// what time is given for. Any other word would make a timer of "给我五分钟的食谱"
const ZH_WORK = ['做', '写', '看', '读', '准备', '整理', '处理', '复习', '练习', '学习', '休息', '收拾', '打扫', '煮', '洗', '背', '改', '回', '完成'];
const NAMED = '[shopping|grocery|packing]', ZH_NAMED = '[购物|行李]';
/** The same phrases for each list that has a name: # is its name, and it stays in the order, or the shopping goes on the to-dos. */
const eachList = (names, phrases) => names.flatMap((n) => phrases.map((p) => p.map((x) => x.replace('#', n))));
/** Going somewhere: "go back to my timer", "take me to my list". */
const goTo = (what, as) => ['go [back] to', '(take|bring) me [back] to', 'back to', 'switch [back] to'].map((go) => [`${go} (my|the) ${what}`, as]);
const zhGoTo = (what, as) => [[`(回到|去|切换到|回)[我的]${what}`, as], [`(看一下|看下)[我的]${what}`, as]];

/** { of, near, looks?, menu?, flat?, en: [[phrase, as, as with a bare "it"]], zh: [...] }. near: a word that has to be there, so that most sentences cost
 *  nothing. menu: the model may pick from it. flat: no order when it is asked with a question mark ("ten minutes for a mile?"). */
export const PHRASES = [
  { of: TIMERS, near: /minute|\bmin|hour|分钟|小时|钟/, menu: true,
    en: [['give me {number} minutes for {text}', 'set a timer for {number} minutes for {text}', 'set a timer for {number} minutes'], ['give me {number} minutes', 'set a timer for {number} minutes'], ['start [a] {number} minute timer', 'set a timer for {number} minutes']],
    zh: [['给我{number}分钟做{text}', '{number}分钟后提醒我做{text}'], ['给我{number}分钟', '计时{number}分钟']] },
  { of: TIMERS, near: /minute|\bmin|hour/,
    en: spans(SPANS, [['give me S for {text}', 'set a timer for A for {text}', 'set a timer for A'], ['give me S to {text}', 'remind me in A to {text}'], ['give me S', 'set a timer for A'], ['time S for {text}', 'set a timer for A for {text}', 'set a timer for A'], ['time S', 'set a timer for A'],
      ['let me know in S to {text}', 'remind me in A to {text}'], ['(let me know|alert me|nudge me) in S', 'set a timer for A'], ['(let me know|tell me) when S (are|is) (up|over)', 'set a timer for A']]), zh: [] },
  { of: TIMERS, near: /minute|\bmin|hour/, flat: true, en: spans(SPANS, [['S for {text}', 'set a timer for A for {text}', 'set a timer for A']]), zh: [] },
  { of: TIMERS, near: /分钟|小时|钟/, en: [],
    zh: [...ZH_WORK.flatMap((w) => spans(ZH_SPANS, [[`(给我|留|用)S${w}{text}`, `A后提醒我${w}{text}`], [`给我S${w}`, `A后提醒我${w}`], [`S${w}{text}`, `A后提醒我${w}{text}`]])), ...spans(ZH_SPANS, [['给我S', '计时A'], ['S后(告诉|通知)我', '计时A']])] },
  { of: TIMERS, near: /timer|countdown|计时|定时|倒计时/, menu: true, en: [['stop my timer', 'stop the timer'], ['pause my timer', 'pause the timer'], ['how is my timer doing', 'show my timers'], ['my timers', 'show my timers'], ['(check on|look at) my (timers|timer)', 'show my timers'],
    ...goTo('(timers|timer|countdown)', 'show my timers'), ...goTo('{text} timer', 'show the {text} timer')],
  zh: [['停止我的计时', '停止计时'], ['我的(计时器|计时|定时器)', '显示计时器'], ...zhGoTo('(计时器|计时|定时器|倒计时)', '显示计时器'), ...zhGoTo('{text}计时器', '显示{text}计时器')] },
  // every timer is what runs by itself; what is on the display ends when something else takes it
  { of: TIMERS, near: /everything|all of|一切|所有|全部|都停/, en: [['(stop|cancel|end) everything', 'stop all timers and reminders'], ['turn everything off', 'stop all timers and reminders'], ['turn off everything', 'stop all timers and reminders'], ['pause everything', 'pause all timers']],
    zh: [['(停止|停掉|取消|结束|关掉)(一切|所有|全部)', '停止所有计时器和提醒'], ['[把](所有|全部)[都](停止|停掉|取消|关掉)', '停止所有计时器和提醒'], ['都(停掉|停止)', '停止所有计时器和提醒'], ['暂停(一切|所有|全部)', '暂停所有计时']] },
  { of: TIMERS, near: /focus|专注|番茄/, menu: true, en: [['start (focusing|focussing)', 'start a focus session'], ['stop (focusing|focussing)', 'stop the focus session'], ['(help me|let me) focus', 'start a focus session'], ['focus', 'start a focus session'], ...goTo('(focus session|focus)', 'show my focus session')],
    zh: [['(我要|我想|让我|进入)专注[模式|时段]', '开始专注'], ...zhGoTo('(专注|番茄钟)', '显示专注')] },
  // a list with a name comes first; the menu has them all in one line, below
  { of: LISTS, near: /shopping|grocery|packing|check|购物|行李/,
    en: eachList(['shopping', 'grocery', 'packing', 'check'], [['(put|add|write|note|jot|stick|throw) {text} [down] (on|onto|in|into|to) (my|the) # list', 'add {text} to my # list'], ['{text} (goes|belongs|should go) on (my|the) # list', 'add {text} to my # list'], ['(I need|I want|get) {text} on (my|the) # list', 'add {text} to my # list'], ...goTo('# list', 'show my # list')]),
    zh: eachList(['购物', '行李'], [['(加|添加){text}(到|进)[我的]#清单[里面|里|上]', '把{text}加到#清单'], ['把{text}(放进|写到|写进|写在|记到|记在|记进|加进|加在|列入|列到)[我的]#清单[里面|里|上]', '把{text}加到#清单'], ['(在|往|给)[我的]#清单(里|上)(加上|加|添上|添|写上|写|放){text}', '把{text}加到#清单'], ['#清单[里|上](加上|再加|加){text}', '把{text}加到#清单'], ...zhGoTo('#清单', '显示#清单')]) },
  { of: LISTS, near: /list|grocer|shopping|清单/, menu: true,
    en: [['(put|add|write|note|jot|stick|throw) {text} [down] (on|onto|in|into|to) (my|the) [shopping|grocery|packing|check] list', 'add {text} to my list'], ['add {text} to (my|the) (groceries|shopping)', 'add {text} to my shopping list'],
      ['{text} (goes|belongs|should go) on (my|the) [shopping|grocery|packing] list', 'add {text} to my list'], ['(I need|I want|get) {text} on (my|the) [shopping|grocery|packing] list', 'add {text} to my list']],
    zh: [['(加|添加){text}(到|进)[我的]' + ZH_NAMED + '清单[里面|里|上]', '把{text}加到清单'], ['把{text}(放进|写到|写进|写在|记到|记在|记进|加进|加在|列入|列到)[我的]' + ZH_NAMED + '清单[里面|里|上]', '把{text}加到清单'], ['(在|往|给)[我的]' + ZH_NAMED + '清单(里|上)(加上|加|添上|添|写上|写|放){text}', '把{text}加到清单'], [ZH_NAMED + '清单[里|上](加上|再加|加){text}', '把{text}加到清单']] },
  { of: LISTS, near: /list|清单/, menu: true, en: [[`my ${NAMED} list`, 'show my list'], [`(what is|what's) [still|left] on my ${NAMED} list`, 'show my list'], [`(pull up|look at|check) my ${NAMED} list`, 'show my list'], ...goTo(`${NAMED} list`, 'show my list')],
    zh: [[`我的${ZH_NAMED}清单`, '显示清单'], [`[我的]${ZH_NAMED}清单[里|上](有什么|还有什么|有哪些|还剩什么)`, '显示清单'], ...zhGoTo(`${ZH_NAMED}清单`, '显示清单')] },
  { of: CARDS, near: /card|practi[cs]e|卡片|练习/, menu: true, en: [['start my (practice|practise|cards)', 'practise my flash cards'], ['start my flash cards', 'practise my flash cards'], ['my [flash] cards', 'practise my flash cards'], ...goTo('[flash] cards', 'practise my flash cards')],
    zh: [['开始(我的练习|练习|复习卡片|我的卡片)', '复习我的卡片'], ['我的卡片', '复习我的卡片'], ...zhGoTo('卡片', '复习我的卡片')] },
  { of: TALKS, near: /talk|speech|演讲/, en: [...['take me back to', 'bring me back to', 'back to'].map((go) => [`${go} my (talk|speech)`, 'continue my talk'])], zh: [['回(我的演讲|演讲)', '继续我的演讲']] },
  { of: NOTES, near: /notes|笔记|记录/, looks: true, menu: true, en: [['my notes', 'show my notes'], ['(see|check|look at|pull up) my notes', 'show my notes'], ...goTo('notes', 'show my notes')], zh: [['我的笔记', '看看我的笔记'], ...zhGoTo('笔记', '看看我的笔记')] },
  { of: PAPERS, near: /papers|文件/, looks: true, menu: true, en: [['[open|see|check] my papers', 'show my papers'], ['(look at|pull up) my papers', 'show my papers'], ...goTo('papers', 'show my papers')], zh: [['[打开|看看|显示]我的文件', MY_PAPERS], ...zhGoTo('文件', MY_PAPERS)] },
];

export const HOLD_ON = /^(?:(?:hey|oh|um|and|hang on|ok(?:ay)?|wait|can you|could you|please|just)[ ,]+)*(?:give|gimme)(?: me| us)? (?:just )?(?:a|one) (?:minute|min|mo|sec(?:ond)?|moment)(?:[ ,]+please)?[\s.?!]*$|^(?:请|請)?[给給]我一(?:分[钟鐘]|秒[钟鐘]?)(?:吧|好[吗嗎]|行[吗嗎])?[\s.。!！?？]*$/iu;     // "hang on", as people say it: not a timer
const IT = /^(?:it|that|this|them|these|those|这个|那个|它)$/iu, NOW = /\s+(?:please|(?:starting |right |from )?now)$/i, ASKED = /[?？]\s*$/;
/** The sentences for a feature that these words are another way to say. before: what the part before it was about, for a bare "it". */
async function otherWays(part, ctx, before = '') {
  const lang = ctx.zh ? 'zh' : 'en', low = (await simple(plain(part))).toLowerCase(), out = [];
  if (HOLD_ON.test(low)) return out;
  for (const p of PHRASES) {
    if (!p[lang].length || !p.near.test(low) || (p.flat && ASKED.test(part))) continue;
    const got = await fits(part, p[lang].map(([say]) => say), lang, ctx.script);
    if (!got) continue;
    const [, as, bare] = p[lang].find(([say]) => say === got.say), { text } = got.values;
    if (text) got.values.text = text.replace(NOW, '');
    if (before && IT.test(got.values.text ?? '')) got.values.text = before;
    const it = IT.test(got.values.text ?? '');
    if (!it || bare) out.push(fill(it ? bare : as, got.values, lang));
  }
  return out;
}
const OPENS = /\s*(?:\(Opens on the glasses\.\)|（在眼镜上打开）)/gu;
/** What the feature answers, as one line of a result. What starts quietly beside it does not "open on the glasses". */
async function answer(rule, asked, part, c, opens) {
  const r = await rule.run(asked, c), said = plain(part);
  if (!r || opens) return r;
  if ((asked.kind === 'timer' && r.tool?.do !== asked.do && r.tool?.do !== 'start') || asked.do === 'tooLong' || asked.on === false) return { trouble: r.reply };       // "the glasses can't wake you"
  // "Timers: 25:00, report" is one line of the result
  const short = ['timer', 'list'].includes(r.tool?.kind) ? (t) => t.split('\n').map((l) => l.replace(/^- /, '')).join(c.zh ? '，' : ', ') : (t) => t.replace(/\n{2,}/g, '\n');
  return c.tools ? { ...r, reply: short(r.reply.replace(OPENS, '').trim()) || said.charAt(0).toUpperCase() + said.slice(1) } : r;
}
/** The step that our own tools offer for one part of an order, by rule. whole: it is the whole sentence, and the features themselves
 *  have passed on it; then what it opens comes on the display by itself, as with the feature. it: what the part before it was about. */
export async function byRule(part, ctx, may, { whole = false, it = '' } = {}) {
  const tryAll = async (texts) => {
    for (const text of new Set(texts.filter(Boolean))) for (const rule of RULES) {
      const c = { ...ctx, text, aside: true, talk: () => [], keepInTalk() {}, typed: true }, asked = await rule.match(text, c);
      if (!asked) continue;
      const of = rule.of(asked);
      if (!may(of.id)) return { off: true };
      // without a screen that opens tools there is only the text; an app that is opened is also what the next part is about
      const opens = of.kind === 'app' || (ctx.tools !== false && (whole || Boolean(typeof rule.opens === 'function' ? rule.opens(asked, text, c) : rule.opens)));
      return { of, looks: Boolean(rule.looks), opens, about: rule.about?.(asked, ctx) ?? '', shownOnly: of === NOTES, go: () => answer(rule, asked, part, c, opens) };
    }
    return null;
  };
  const got = (whole ? null : await tryAll([part.trim(), plain(part)])) ?? await tryAll(await otherWays(part, ctx, it));
  return got?.off ? null : got;
}
/** A part that an app also listens for and did not take, when it is a timer's, a list's or a reminder's as people talk. go() does it. */
export async function bySaid(part, ctx, may) {
  const got = await saidAsTalk(part, ctx), of = got?.kind === 'list' ? LISTS : TIMERS;
  return got && may(of.id) ? { of, looks: false, opens: false, about: '', shownOnly: false, go: () => answer({ run: got.run }, got.asked, part, got.c, false) } : null;
}
/** What of our own stands on the menu for the model: phrases that take() turns into a step. */
export const deeds = () => PHRASES.filter((p) => p.menu).flatMap((p) => ['en', 'zh'].flatMap((lang) => p[lang].map(([say]) => ({ of: p.of, say, lang, looks: Boolean(p.looks) }))));
export const theApps = (ctx) => glassApps(ctx);
