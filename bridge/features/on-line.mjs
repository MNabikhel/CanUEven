// An app that comes with CanUEven is on the display, and its lowest line says "Tap: pause   Up: 5 min more". Whoever says
// "pause" or "five more minutes" means just that: it is that touch, carried out in the app that is open. Nothing else is
// read into the words, so an ordinary question stays one, and the app gets nothing that a finger could not give it. The touch
// stays as it was: this comes beside it, for whoever has no hand free.
import { openRunner, glassApps, lasting } from './glassapps.mjs';
import { simplifier } from './chinese.mjs';
import { appOff } from './off.mjs';

const ASKS_THE_AI = 'three-cards';          // a touch there can send the cards to the chosen service: it stays a touch
const LONGEST = 60;                        // a longer sentence says more than a line does
const NUMBER = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30 };
const ZH_NUMBER = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 十五: 15, 二十: 20, 三十: 30 };
const POLITE = /^(?:(?:ok|okay|please|hey|now|and|just|can you|could you|let's|lets|let us|i want to|i'd like to|we can) )+|(?: (?:please|now|thanks|thank you|then))+$/g;
const ZH_POLITE = /^(?:请|那|那就|就|帮我|麻烦|我要|我想|我们|可以)+|(?:一下|吧|了|啊|呀|谢谢)+$/gu;
const EMPTY = new Set(['the', 'a', 'an', 'it', 'that', 'this', 'me', 'us', 'my', 'our', 'i', "i'm", 'im', "we're", 'are', 'am', 'with', 'to', 'by', 'bit', 'little', 'give', 'here']);

// Words that ask for the same touch, in both languages, so that an app in English also takes them in Chinese
const SAME = Object.entries({
  next: ['next', 'next one', 'move on', '下一个', '下一個', '下一项', '下一項', '下一步', '下一张', '下一張', '下一位'],
  done: ['done', 'finished', 'all done', 'finish', 'done one', 'finished one', '完成', '做完', '做好', '搞定'],
  on: ['go on', 'continue', 'resume', 'carry on', 'keep going', '继续', '繼續', '接着来', '接著來'],
  pause: ['pause', '暂停', '暫停', '停一停'],
  stop: ['stop', 'stop here', '停', '停下', '到此为止', '到此為止'],
  again: ['again', 'once more', 'spin once more', '再转一次', '再轉一次', '再转', '再轉', 'one more time', 'do again', '再来一次', '再來一次', '再来', '再來'],
  back: ['back', 'go back', '返回', '回去', '退回'],
  more: ['more', 'show more', '更多'],
  longer: ['longer', 'more time', '延长', '延長', '加长', '加長', '长一点', '長一點'],
  shorter: ['shorter', 'less time', '缩短', '縮短', '短一点', '短一點'],
  later: ['later', '晚一点', '晚一點', '推迟', '推遲'],
  earlier: ['earlier', '早一点', '早一點', '提前'],
  undo: ['undo', 'take back', '撤回', '撤销', '撤銷'],
  start: ['start', 'begin', 'go', 'start now', '开始', '開始'],
  skip: ['skip', 'skip one', '跳过', '跳過'],
  spin: ['spin', 'spin wheel', '转', '轉', '转一次', '轉一次'],
  ok: ['good', '好', '好的'],
  no: ['no', 'nope', '不', '不是', '不要', '不用'],
}).reduce((all, [one, words]) => { for (const w of words) all.set(w, `=${one}`); return all; }, new Map());

const isHan = (s) => /\p{Script=Han}/u.test(s);
let simple = (s) => s;                     // the other Chinese script, once its table is there (comesNext)

/** The words as they are compared: no politeness, numbers as digits, in no order; '' when nothing is left. */
function plain(words) {
  let s = String(words ?? '').normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/ +/g, ' ').trim();
  if (SAME.has(s)) return SAME.get(s);
  if (isHan(s)) {
    s = simple(s).replace(/ /g, ''); s = s.replace(ZH_POLITE, '') || s;       // 我们 can be all there is
    if (SAME.has(s)) return SAME.get(s);
    return s.replace(/(?:再给|再加|再来|延长|多加|多给|加|多)(?:我)?(?=[\d一二两三四五六七八九十]+分钟$)/u, '加').replace(/[一二两三四五六七八九十]+(?=分钟)/u, (n) => ZH_NUMBER[n] ?? n);
  }
  s = s.replace(POLITE, '');
  if (SAME.has(s)) return SAME.get(s);
  const left = s.split(' ').filter((w) => !EMPTY.has(w)).map((w) => (w === 'minutes' || w === 'minute' || w === 'mins' ? 'min' : NUMBER[w] ?? w));
  const bare = left.join(' ').replace(/^1 (?=\p{L}+$)/u, '').replace(/ 1$/, '');            // "one done", "skip this one"
  if (SAME.has(bare)) return SAME.get(bare);
  if (left.includes('min')) return left.map((w) => (['add', 'another', 'extra', 'extend'].includes(w) ? 'more' : w)).sort().join(' ');
  return bare;
}

const TOUCH = { tap: ['tap'], up: ['up'], down: ['down'], swipe: ['down'], 轻点: ['tap'], 輕點: ['tap'], 上滑: ['up'], 下滑: ['down'], 滑动: ['down'], 滑動: ['down'] };
const TALKS = /^(?:talk|say|speak|double)\b|^[请請]?[说說]|^(?:重新?|再)[说說]/iu;        // that opens the microphone: who speaks already has it
// Words heard wrongly must cost nothing: what deletes, ends, pays, begins anew or says yes to a question stays a touch
const TOUCH_ONLY = /^(?:yes|delete|remove|take (?:out|it off)|let it go|all|only that time|stop|end|finish|paid|spend|sort|do it|start over|again|a?\s?new|choose|pick|next meeting|another day)\b(?! here)|^(?:undo or)|^(?:是|对|對)(?![方])|^(?:删|刪|只删|只刪|全删|全刪|移除|放下|停止|结束|結束|付清|记支出|記支出|确定|確定|整理|重来|重來|再来|再來|重新|新|撤回或|选择|選擇|选定|選定|选这个|選這個|挑选|挑選|下一个会议|下一個會議|换日期|換日期)/iu;
/** What each touch is called on an app's lowest line: [{ what, words }]. */
export function touchesOf(line) {
  const found = [];
  for (const part of String(line ?? '').split(/ {2,}/)) {
    const [, by, words] = /^(tap|up|down|swipe|轻点|輕點|上滑|下滑|滑动|滑動) ?[:：] ?(.+)$/iu.exec(part.trim()) ?? [];
    if (!by || TALKS.test(words) || TOUCH_ONLY.test(words)) continue;
    const what = TOUCH[by.toLowerCase()][0], both = /^(?:swipe|滑)/i.test(by) ? words.split(/, |[,，、]/) : [];
    if (what === 'tap' && /^(?:undo\b|撤)/i.test(words)) continue;            // a card that says "Take back?": what goes there is gone
    if (both.length === 2) found.push({ what: 'up', words: both[0] }, { what: 'down', words: both[1] }); else found.push({ what, words });      // "Swipe: now, later": up is now
  }
  return found;
}

/** The touch a sentence names, or null: also when two of them could be meant. */
export function touchSaid(text, line) {
  const said = String(text ?? '').trim();
  if (!said || said.length > LONGEST || (/[?？]$|[吗嗎呢]$/u.test(said) && !/^(?:please )?(?:can|could) you /i.test(said))) return null;
  const want = plain(said.replace(/[.!?。！…]+$/u, ''));
  if (!want) return null;
  const all = touchesOf(line).map((t) => ({ ...t, names: [t.words, ...t.words.split(/[,，]/)].map(plain).filter(Boolean) }));
  const one = (list) => (new Set(list.map((t) => t.what)).size === 1 ? list[0].what : null);
  const same = all.filter((t) => t.names.includes(want));
  if (same.length) return one(same);
  // "next" for "next meeting", "again" for "spin again": the rest of the name is what the wearer is looking at
  if (want === '=next') return one(all.filter((t) => /^next\b|^下一/iu.test(t.words)));
  if (want === '=again') return one(all.filter((t) => / again$|^再/iu.test(t.words)));
  return null;
}

/** The touch on the app that is on the display: { session, what, n, app }, or null. */
function wanted(text, about) {
  const runner = about?.kind === 'app' && about.last?.did !== 'rang' && typeof about.run === 'string' ? openRunner() : null;
  const now = runner?.lowest(about.run);
  if (!now || now.app !== String(about.id) || now.app === ASKS_THE_AI) return null;
  const what = touchSaid(text, now.line);
  return what && (what === 'tap' || !now.turns) ? { session: about.run, what, n: now.n, app: now.app } : null;
}
/** Is it said to the app on the display, and not to the last answer ("go on")? For thread.mjs. */
export const toTheApp = (text, about) => Boolean(wanted(text, about));

export const onLine = {
  name: 'onLine', quiet: true,
  comesNext(text) { if (isHan(text)) simplifier().then((s) => { simple = s; }).catch(() => {}); },
  match(text, ctx) {
    if (!ctx.tools || ctx.card || ctx.maker?.answering?.()) return null;
    const asked = wanted(text, ctx.about);
    if (!asked) return null;
    const app = glassApps(ctx).store.list().find((a) => a.id === asked.app);
    // an app of one's own is talked about to change it (builder/); one that is switched off for the assistant hears no sentence
    if (!app?.included || appOff(ctx, app)) return null;
    // "undo" right after an order is about that order (takeback.mjs); right after something in the app, it is the app's own
    if (ctx.lastDeed?.kinds?.some((k) => k !== 'app') && plain(text) === '=undo') return null;
    return { do: 'touch', ...asked };
  },
  onDisplay: (text, ctx) => Boolean(onLine.match(text, ctx)),
  async run({ session, what, n, app }, ctx) {
    const { runner } = glassApps(ctx), view = await runner.touch(session, { what, n }, lasting(ctx, ctx.lang));
    if (view.gone || view.closed) return { reply: await ctx.script(ctx.zh ? '这个应用已经关闭了。' : 'That app is closed already.') };
    return { reply: view.lines.join('\n'), tool: { kind: 'app', do: 'run', lang: ctx.lang, app: { id: app, name: ctx.about.name }, view } };
  },
};
