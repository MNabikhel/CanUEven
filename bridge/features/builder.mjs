// "Make me an app that ...", "make the text shorter", "undo that": apps for the glasses, asked for by
// voice. The work is done in builder/maker.mjs, in the background; the tool "builder" on the
// glasses (glasses/builder.js) asks how it goes and says when the app is ready.
import { companyFor } from '../builder/model.mjs';
import { inChinese } from '../glasses/copilot-words.js';
import { wrap, LINE_WIDTH } from '../glasses/text.js';
import { changedByVoice } from '../builder/howto.mjs';
import { lookFirst } from '../builder/stays.mjs';
import crypto from 'node:crypto';
import { wishFor, offerFor, changeFor, answerKind, notForBuilder, looksAsked, YES_ANSWER, stopFor, stopsNamed, deletes, whereFor, oneThing } from '../builder/wish.mjs';
import glassapps, { glassApps } from './glassapps.mjs';
import { appOff, offSaid } from './off.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import { ideasFor } from '../builder/ideas.mjs';
import { recipeFor } from '../builder/recipes.mjs';
import { together, ENDS, DISLIKES, CLOSES, HOW_LONG, IS_READY, shapes, mightShape, clearly, plainlyNot, FEEDBACK, IN_THE_ROOM, signOfApp, setsIt, adds, joined } from '../builder/together.mjs';
import { isChinese, othersWait, phonePage } from '../lib.mjs';

const THEN_ROWS = 3;                       // lines of the kept changes on the screen that offers them (glasses/builder.js)
const WORDS = {
  en: {
    building: (cloud) => `Building your app. It takes ${cloud ? 'a minute or two' : 'a few minutes'}, and the glasses say when it is ready.`, changing: (n) => `Changing "${n}". The glasses say when it is ready.`,
    atOnce: (n) => `"${n}" is ready.`, changedAtOnce: (n) => `"${n}" is changed.`, had: (n) => `You have it already: "${n}". For a second one, say: make me another app that ...`, hadShort: 'You have this app already.',
    toOpen: (n) => `To open it, say "open ${n}".`, notReady: 'It could not be built.', notChanged: 'It could not be changed. The app is as it was.', waitsThere: 'No app is being built right now. Your wish is on the computer, under Apps. Look there.', noneNow: 'No app is being built right now. To see yours, say "show my apps".', forComputer: 'Still being built, for the computer. It will be under Apps there.',
    going: 'Building it now.', finished: (n) => `It was already finished: ${n}`, already: () => 'It is already like that.', what: (n) => `What should change in "${n}"? Say it like this: change ${n} so that ...`, undone: (n) => `"${n}" is as it was before the last change. Say "redo that" to put the change back.`, redone: (n) => `"${n}" has the change again.`, copy: (n) => `Making your own version of "${n}". The one that came with CanUEven stays.`, stopped: 'Stopped. No app is built.', kept: (n) => `Stopped. ${n} is as it was.`, nothing: 'No app is being built right now.',
    offer: 'Build this as an app?', offerTo: (c) => `Send this to ${c} and build it?`, forApp: (n) => `For your app ${n}?`, sendFor: (c, n) => `Send to ${c} for ${n}?`, covers: 'Your words about it go there until you close it. It can take several paid requests.',
    kept1: 'Kept.', closed: (n) => `${n} is closed.`, keptAs: (n) => `Kept. Say "open ${n}" any time.`, noSend: 'All right, nothing was sent.', soFar: (t) => `Still being built, ${t} so far. I cannot say how long it takes.`, still: 'Your app is still being built. To stop it, say "stop building the app".', back: 'Put it back as it was', which: (n) => `Which app? Say its name, like: delete ${n}.`, then: (c) => `Then: ${c}. It is offered when the app is ready.`, thenShown: (c) => `Then: ${c}`, full: (c) => (c ? `That does not fit with the rest. Waiting: ${c}. Say it when the app is ready.` : 'That is too long to keep. Say it when the app is ready.'), goesOn: 'All right, it goes on.', first: 'Not taken back: there is no earlier version of this app.', underWay: 'Not taken back. To stop it, say: stop building the app.',
    here: 'It was made or changed while Work IQ was on, so the model on this computer does it.', stays: (n) => `"${n}" was made or changed while Work IQ was on. Only a model on this computer may change it. Choose "On this computer" on the screen Apps.`,
  },
  zh: {
    building: (cloud) => `正在制作应用。需要${cloud ? '一两分钟' : '几分钟'}，做好后眼镜会告诉你。`, changing: (n) => `正在修改“${n}”。改好后眼镜会告诉你。`,
    atOnce: (n) => `“${n}”做好了。`, changedAtOnce: (n) => `“${n}”改好了。`, had: (n) => `你已经有“${n}”了。想再要一个，请说：做另一个应用，……`, hadShort: '这个应用你已经有了。',
    toOpen: (n) => `要打开它，请说“打开${n}”。`, notReady: '没有做成。', notChanged: '没有改成。应用还是原来的样子。', waitsThere: '现在没有在制作应用。你的要求在电脑的“应用”页面，请到那里看看。', noneNow: '现在没有在制作应用。要看你的应用，请说“显示我的应用”。', forComputer: '还在制作，是在电脑上用的。做好后在电脑的“应用”页面。',
    going: '现在开始制作。', finished: (n) => `已经做好了：${n}`, already: () => '已经是这样了。', what: (n) => `“${n}”要改什么？可以说：把${n}改成……`, undone: (n) => `“${n}”已恢复到上次修改之前。说“恢复修改”可以改回来。`, redone: (n) => `“${n}”又改回来了。`, copy: (n) => `正在为你另做一个“${n}”。原来的那个不变。`, stopped: '已停止，没有制作应用。', kept: (n) => `已停止，“${n}”没有改动。`, nothing: '现在没有正在制作的应用。',
    offer: '要做成应用吗？', offerTo: (c) => `发给 ${c} 制作？`, forApp: (n) => `给你的应用“${n}”？`, sendFor: (c, n) => `为“${n}”发给 ${c}？`, covers: '关闭应用前，你说的相关内容也会发去。可能要发几次，每次都可能收费。',
    kept1: '已保留。', closed: (n) => `“${n}”已关闭。`, keptAs: (n) => `已保留。随时说“打开${n}”。`, noSend: '好的，什么都没有发送。', soFar: (t) => `还在制作，已经 ${t}。说不好还要多久。`, still: '应用还在制作中。要停止，请说“停止制作应用”。', back: '改回原来的样子', which: (n) => `哪个应用？请说出名字，例如：删掉${n}。`, then: (c) => `然后：${c}。应用做好后会问你。`, thenShown: (c) => `然后：${c}`, full: (c) => (c ? `这一句放不下了。已记下：${c}。应用做好后再说。` : '这一句太长，记不下。应用做好后再说。'), goesOn: '好的，继续制作。', first: '没有撤回：这个应用没有更早的版本。', underWay: '没有撤回。要停止，请说：停止制作应用。',
    here: '它是在 Work IQ 开着时制作或修改的，所以由这台电脑上的模型来改。', stays: (n) => `“${n}”是在 Work IQ 开着时制作或修改的，只能由这台电脑上的模型来改。请在“应用”页面选择“在这台电脑上”。`,
  },
  'zh-Hant': {
    building: (cloud) => `正在製作應用。需要${cloud ? '一兩分鐘' : '幾分鐘'}，做好後眼鏡會告訴你。`, changing: (n) => `正在修改「${n}」。改好後眼鏡會告訴你。`,
    atOnce: (n) => `「${n}」做好了。`, changedAtOnce: (n) => `「${n}」改好了。`, had: (n) => `你已經有「${n}」了。想再要一個，請說：做另一個應用，……`, hadShort: '這個應用你已經有了。',
    toOpen: (n) => `要打開它，請說「打開${n}」。`, notReady: '沒有做成。', notChanged: '沒有改成。應用還是原來的樣子。', waitsThere: '現在沒有在製作應用。你的要求在電腦的「應用」頁面，請到那裡看看。', noneNow: '現在沒有在製作應用。要看你的應用，請說「顯示我的應用」。', forComputer: '還在製作，是在電腦上用的。做好後在電腦的「應用」頁面。',
    going: '現在開始製作。', finished: (n) => `已經做好了：${n}`, already: () => '已經是這樣了。', what: (n) => `「${n}」要改什麼？可以說：把${n}改成……`, undone: (n) => `「${n}」已恢復到上次修改之前。說「恢復修改」可以改回來。`, redone: (n) => `「${n}」又改回來了。`, copy: (n) => `正在為你另做一個「${n}」。原來的那個不變。`, stopped: '已停止，沒有製作應用。', kept: (n) => `已停止，「${n}」沒有改動。`, nothing: '現在沒有正在製作的應用。',
    offer: '要做成應用嗎？', offerTo: (c) => `發給 ${c} 製作？`, forApp: (n) => `給你的應用「${n}」？`, sendFor: (c, n) => `為「${n}」發給 ${c}？`, covers: '關閉應用前，你說的相關內容也會發去。可能要發幾次，每次都可能收費。',
    kept1: '已保留。', closed: (n) => `「${n}」已關閉。`, keptAs: (n) => `已保留。隨時說「打開${n}」。`, noSend: '好的，什麼都沒有發送。', soFar: (t) => `還在製作，已經 ${t}。說不好還要多久。`, still: '應用還在製作中。要停止，請說「停止製作應用」。', back: '改回原來的樣子', which: (n) => `哪個應用？請說出名字，例如：刪掉${n}。`, then: (c) => `然後：${c}。應用做好後會問你。`, thenShown: (c) => `然後：${c}`, full: (c) => (c ? `這一句放不下了。已記下：${c}。應用做好後再說。` : '這一句太長，記不下。應用做好後再說。'), goesOn: '好的，繼續製作。', first: '沒有撤回：這個應用沒有更早的版本。', underWay: '沒有撤回。要停止，請說：停止製作應用。',
    here: '它是在 Work IQ 開著時製作或修改的，所以由這台電腦上的模型來改。', stays: (n) => `「${n}」是在 Work IQ 開著時製作或修改的，只能由這台電腦上的模型來改。請在「應用」頁面選擇「在這台電腦上」。`,
  },
};
const languageOf = (text, ctx) => (!isChinese(String(text ?? '')) ? 'en' : ctx.cfg.chinese === 'traditional' ? 'zh-Hant' : 'zh');
const SAID_YES = /^(?:(?:yes,? )?(?:please,? )?(?:send|use) (?:it|that)|yes(?:,? please| it is)?|yeah|yep|ok|okay|sure|好|好的|好啊|是|是的|对|對|要|可以)[.!。！]?$/i;
const SAID_NO = /^(?:(?:no,? )?(?:please )?(?:don['’]?t|do not) (?:send|use) (?:it|that)|leave it|no(?:,? thanks?(?: you)?)?|nope|nah|(?:no,? )?don['’]?t|never ?mind|cancel|不|不要|不要了|不用|不用了|不要发|不要發|别发|別發|别|別|否|取消|算了)[.!。！]?$/i;
// on "Stop building this app?": the tap and the swipe, said. A bare "ok" stops nothing
const STOP_YES = /^(?:yes(?:,? please)?|yeah|yep|是|是的|对|對)[.!。！]?$/i;
const GO_ON = /^(?:(?:no,? )?(?:keep (?:going|building|on|it)|go on|carry on|continue|don['’]?t stop)|继续|繼續|别停|別停|接着做|接著做)(?: please)?[.!。！]?$/i;
// said about a build that did not work, not a new wish
const SHRUG = /^(?:(?:oh|ah|well|ok(?:ay)?)[ ,.]+)*(?:thanks?(?: (?:you|anyway))*|oh well|well|never ?mind|(?:that(?:['’]?s| is) |what )?(?:a )?(?:shame|pity)|that(?:['’]?s| is) (?:too bad|sad|annoying|ok(?:ay)?|fine|all right)|too bad|bad luck|hmm+|好吧|[谢謝]{2}(?:你)?|算了|没事|沒事|真?可惜|唉+)[.!。！]*$/i;
/** Does the sentence name another app than this one, one's own or one that came along? A name of one common word
 *  ("score", "habits") counts only where it is said as a thing: "in my habits", "the score app". */
function namesAnother(ctx, text, id) {
  let zh = [];
  try { zh = glassApps(ctx).store.list(); } catch { /* the names alone */ }
  const apps = ctx.maker.names().map((a) => ({ ...a, zh: zh.find((x) => x.id === a.id)?.zh }));
  const low = String(text).toLowerCase(), mine = apps.find((a) => a.id === id);
  return apps.some((a) => a.id !== id && [a.name, a.zh?.name].filter(Boolean).some((name) => {
    const n = String(name).toLowerCase(), e = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (mine?.name?.toLowerCase().includes(n)) return false;
    if (/\p{Script=Han}/u.test(n)) return low.includes(n);
    return new RegExp(`${n.includes(' ') ? `\\b(?:in|into|to|on|with|using|my|the|open) (?:my |the )?${e}\\b` : `\\b(?:in|open) my ${e}\\b`}|\\b${e} app\\b`).test(low);
  }));
}
/** Is there an earlier version of that app to go back to? */
function canUndo(ctx, id) {
  if (ctx.maker.canUndo) return ctx.maker.canUndo(id);
  try { return Boolean(glassApps(ctx).store.list().find((a) => a.id === id)?.canUndo); } catch { return false; }
}
const TRY_AGAIN = /^(?:(?:please|ok(?:ay)?)[, ]+)?(?:try (?:it )?again|again|once more|再试一次|再試一次|再试试|再試試|重试|重試)(?: please)?[.!。！]?$/i;
const WAITS_MS = 5 * 60000;                // how long a tap on "Build this as an app?" is good for
const FIRST_FEW = 3;                       // own apps that are ready with "To change it, just say how" under them
const offers = new Map();                  // ticket -> { wish, lang, until }: nothing is built before the tap
let passOn = '';                           // a sentence the wearer sends on to the AI: it is not offered a second time
const sentOn = (text, ctx) => passOn === (ctx.unplain ?? text);      // also when Chinese is asked for in other words
const words = (ctx) => WORDS[ctx.lang] ?? WORDS.en;
/** The builder as it is chosen now, and the company a build would be sent to with it: '' while it is built here. */
const chosenIn = (ctx) => ctx.cameBuilder ?? ctx.cfg?.builder;
const companyOf = (ctx) => (chosenIn(ctx)?.provider.cloud && !ctx.cfg?.builder?.workIq ? companyFor(chosenIn(ctx)) : '');
/** "Build this as an app?" with the company's name, if the words would leave: nothing is sent before the tap. id: the
 *  app that is changed. covers: this tap also covers what is said about that app until it is closed.
 *  free: a new app that needs no AI (builder/recipes.mjs): nothing is sent for it, so the card names no company. */
function offered(ctx, wish, id, stays, ask, mayBeFree = true) {
  stays = stays || Boolean(id && ctx.maker?.marked?.(id));                  // such an app never leaves: no company is named
  for (const [t, o] of offers) if (o.until < Date.now()) offers.delete(t);
  const ticket = crypto.randomBytes(9).toString('base64url'), free = mayBeFree && !id && !stays && Boolean(companyOf(ctx) && recipeFor(wish, ctx.lang)), to = stays || free ? '' : companyOf(ctx), key = chosenIn(ctx)?.provider;
  const name = id ? ctx.maker?.names?.().find((a) => a.id === id)?.name ?? '' : '';
  const covers = Boolean(to) && !stays && ctx.tools !== false && !(id && together.allowed(id, to, key));
  const w = words(ctx), who = ctx.zh ? inChinese(to) : to, asks = name ? (to ? w.sendFor(who, name) : w.forApp(name)) : (to ? w.offerTo(who) : w.offer);
  offers.set(ticket, { wish, id, to, free, lang: ctx.lang, stays, ask, until: Date.now() + WAITS_MS, page: phonePage() });
  setTimeout(() => offers.delete(ticket), WAITS_MS).unref?.();             // the wish does not stay when nobody taps
  const tool = { kind: 'builder', do: 'offer', ticket, wish, to, name, covers, ask, lang: ctx.lang, ...(id ? { of: id } : {}) };
  offers.get(ticket).tool = tool;
  return { reply: [asks, wish, covers ? w.covers : ''].filter(Boolean).join('\n'), tool };
}
/** The app the page says is on its display, or ''. */
export const shownApp = (about) => (about?.kind === 'app' ? String(about.id ?? '') : '');
/** Is the session's app what the wearer has in front of them? Its own screen, or the app open under an answer. */
function inHand(ctx, id = together.id()) {
  if (!id) return false;
  // (its own screen, or a card about it that is still up)
  if (ctx.about?.kind === 'builder') return String((ctx.about.offer ? offers.get(String(ctx.about.offer))?.id : ctx.about.id) ?? '') === id;
  if (ctx.about && !['app', 'meant'].includes(ctx.about.kind)) return false;
  if (ctx.about?.kind === 'app' && ctx.about.id && String(ctx.about.id) !== id) return false;
  if (ctx.desk) return false;                                             // typed in the chat on the computer: not said to the glasses
  try { return (ctx.maker?.openHere?.() ?? glassApps(ctx).runner.openNow().map((o) => o.app)).at(-1) === id; } catch { return false; }
}
/** Is that app what the wearer looks at, with nothing over it? */
const onTop = (ctx) => inHand(ctx) && (ctx.about?.kind === 'builder' || !together.isAway());
/** What a misheard sentence meant for the app on the display, or ''. */
async function misheard(ctx, id, text) {
  const goal = /^(?:gold|go)[ ,]+(\d{1,5})[.!]*$/i.exec(text.trim());
  if (goal) return `goal ${goal[1]}`;
  try { return (await import('../builder/next.mjs')).nearMiss(glassApps(ctx).store.get(id).recipe, text); } catch { return ''; }
}
/** The one idea for an app that needed no model, as a line to show over it; '' for none. */
async function ideaFor(ctx, id) {
  const shown = together.ideasFor(id);
  if (!shown) return '';
  try {
    const { nextIdea } = await import('../builder/next.mjs'), app = glassApps(ctx).store.get(id);
    const line = app.recipe ? String(nextIdea({ ...app.recipe, name: app.name }, ctx.lang, shown) || '') : '';
    if (line) together.showed(id, line.replace(/^[^:：]*[:：]\s*/, ''));
    return line;
  } catch { return ''; }                                                   // no ideas in this version
}
/** What is said now as far as it is for an app that is being made, on the display or under an answer: what to do, or null.
 *  A change waits for that app (maker.later); nothing of it goes anywhere before the swipe on the ready screen. */
function forTheBuild(text, ctx) {
  if (!ctx.maker || sentOn(text, ctx)) return null;
  const about = ctx.about;
  if (about?.kind === 'builder' ? !about.id : about?.kind || ctx.desk) return null;
  const id = about?.kind === 'builder' ? String(about.id) : together.id();
  const job = id && ctx.maker.jobs?.().find((j) => j.id === id && j.state === 'building');
  if (!job) return null;
  if (about?.stops && !stopFor(text)) {
    if (STOP_YES.test(text.trim())) return { do: 'stop', id, name: job.name === job.request ? '' : job.name };
    if (GO_ON.test(text.trim()) || SAID_NO.test(text.trim())) return { do: 'goon', id };
  }
  return (setsIt(text) || adds(text)) && !notForBuilder(text) ? { do: 'then', id, change: text } : null;
}
// what stands on the app's first picture: what it should do, without "make me an app that", which would push the end off
const ASKING = /^(?:please )?(?:(?:make|build|create)(?: me)? )?(?:an? )?(?:(?:small |little |simple )?app(?: that| which| to)? )?|^(?:请|帮我|给我)?做一?个(?:小)?/i;
const heard = (said) => (String(said).replace(ASKING, '').trim() || String(said)).slice(0, 120);
/** An app that needed no model opens at once. said: the wearer's words, for a moment on its first picture. */
async function opened(made, ctx, said) {
  const w = words(ctx), off = made.had && appOff(ctx, made);              // one that was there can have been switched off since
  if (off) return offSaid(ctx, off);
  const { tool } = await glassapps.run({ do: 'open', app: { id: made.id, name: made.name } }, ctx);
  let idea = '';
  if (ctx.tools !== false) { together.start(made.id); if (!made.had) together.remember(made.id, said); idea = await ideaFor(ctx, made.id); }
  // same: nothing was made or changed, so "undo" has nothing to take back (backFor)
  return { reply: w[made.had ? 'had' : made.same ? 'already' : made.change ? 'changedAtOnce' : 'atOnce'](made.name), tool: { ...tool, said: made.had ? w.hadShort : heard(said), ...(made.same || made.had ? { same: true } : {}), ...(idea ? { idea } : {}) } };
}

/** For the computer's screen, and the chat there: { unbuilt: { none, text } } when nobody is there to build it. */
const not = async (ctx, id) => { const unbuilt = await ctx.maker.unbuilt?.(id); return unbuilt ? { unbuilt } : {}; };
/** What a wish gets that nobody can build now: said at once, and the glasses go on knowing which one it was ("try again"). null: it is being built. */
async function unbuilt(ctx, id, lang = ctx.lang) {
  const not = await ctx.maker.unbuilt?.(id);
  return not ? { reply: not.text, tool: { kind: 'builder', do: 'unbuilt', id, text: not.text, none: not.none, lang } } : null;
}

export default {
  name: 'builder',
  /** While an app is being shaped, a sentence that is surely about its screen is for the builder before anyone. */
  onDisplay: (text, ctx) => Boolean(ctx.maker && !sentOn(text, ctx) && ((shapes(text) && inHand(ctx)) || forTheBuild(text, ctx))),
  /** A question about the app on the display is not answered before it was looked at here: "can you show the week?" */
  keeps: (text, ctx) => Boolean(ctx.maker && !sentOn(text, ctx) && !plainlyNot(text) && onTop(ctx)),
  /** A question that goes straight to the model: it lies over the app now. */
  passed() { together.away(); },
  async match(text, ctx) {
    const { maker } = ctx;
    if (!maker) return null;
    const said = await this.finds(text, ctx);
    if (ctx.unplain === undefined) passOn = '';      // in plain Chinese words first: the sentence as it was said comes after
    if (!said) { maker.passed(); if (!ctx.desk) together.away(); }           // something else was talked about
    return said;
  },
  async finds(text, ctx) {
    const { maker } = ctx, asking = maker.answering(), onApp = shownApp(ctx.about);
    /** Would another feature take this sentence? */
    const others = async (names, but) => { for (const other of ctx.features ?? []) if (other.name !== 'builder' && other.name !== but && (!names || names.includes(other.name)) && await other.match?.(text, ctx)) return true; return false; };
    // "yes" and "no" said while an offer is on the display are its tap and its double tap
    const ticket = ctx.about?.kind === 'builder' ? String(ctx.about.offer ?? '') : '';
    if (ticket && offers.has(ticket) && SAID_YES.test(text.trim())) return ctx.about.unread ? { do: 'more', ticket, page: Number(ctx.about.page) || 1 } : { do: 'yes', ticket };
    if (ticket && offers.has(ticket) && SAID_NO.test(text.trim())) return { do: 'no', ticket };
    const now = forTheBuild(text, ctx);
    if (now) return now;
    const mine = together.id(), near = inHand(ctx, mine);
    // (an app that was only opened has nothing to keep: "done" stays its own word)
    if (mine && !together.onlyOpened() && ENDS.test(text.trim()) && (near || ticket || (!ctx.about && !ctx.desk))) return { do: 'end', id: mine };
    // "close the app", "go home": closed by voice it ends as with the double tap, and at once
    // ("close it" over a timer, a list or an answer is about that: what is on the display comes first)
    if (mine && CLOSES.test(text.trim()) && !ctx.desk && (onTop(ctx) || /\bapp\b|应用|應用/i.test(text))) return { do: 'end', id: mine, shut: true };
    // "Stop building the app" from anywhere; "stop" and "never mind" only while the screen that shows it is on the display
    const under = maker.jobs().filter((j) => j.state === 'building' || j.state === 'asking'), seen = ctx.about?.kind === 'builder' ? String(ctx.about.id) : '';
    const shown = under.find((j) => j.id === seen), stop = stopFor(text);
    if (stop && (shown || (stop.what === 'app' && (stop.building || !maker.current(onApp).open)))) {
      const job = shown ?? under.at(-1);
      if (job) return { do: 'stop', id: job.id, name: job.name === job.request ? '' : job.name };
      if (stop.building) return { do: 'idle' };
    }
    const making = under.filter((j) => j.state === 'building');
    if (making.length && HOW_LONG.test(text.trim()) && (shown || (mine && !ctx.about))) return { do: 'how', id: (shown ?? making.at(-1)).id };
    if (IS_READY.test(text.trim())) {
      // the one that is being made, or waits for an answer; else what came last: it did not work, or it is there
      const job = making.at(-1) ?? under.at(-1), last = maker.lastDone?.();
      // (not one of an app that is deleted, nor one from before an app that was made since)
      const failed = maker.jobs().filter((j) => j.state === 'failed' && (!j.change || maker.names().some((a) => a.id === j.id)) && !maker.list().some((a) => !a.included && a.id !== j.id && a.updated > j.startedAt)).at(-1);
      if (job) return { do: job.state === 'building' ? 'how' : 'state', id: job.id };
      if (failed && !ctx.pageBuilds?.()) return { do: 'state', id: failed.id };
      if (last && !ctx.pageBuilds?.()) return { do: 'state', id: last.id, name: last.name, change: last.change };
      if (ctx.pageBuilds?.() || ctx.pageWishes?.() || /\bmy\b|我的/i.test(text)) return { do: 'state', id: '' };      // else it can be anybody's app: a question
    }
    if (stop && !shown && mine && making.some((j) => j.id === mine) && !await others()) return { do: 'still' };
    const said = (under.length ? stopsNamed(text) : '').split(/[^\p{L}\p{N}]+/u).filter((x) => x && !/^(?:apps?|new|that|this)$/.test(x));
    const meant = said.length ? under.filter((j) => said.every((x) => `${j.name} ${j.request}`.toLowerCase().includes(x))).at(-1) : null;
    if (meant) return { do: 'stop', id: meant.id, name: meant.name === meant.request ? '' : meant.name };
    const waiting = asking || under.filter((j) => j.state === 'asking').at(-1)?.id;
    if (waiting && YES_ANSWER.test(text)) return { do: 'answer', id: waiting, text: text.replace(YES_ANSWER, '') };
    // While "Use this as the answer?" is up (glasses/meant.js), yes is that sentence and no puts it away: neither is the answer
    const card = waiting && ctx.about?.kind === 'meant' && typeof ctx.about.held === 'string' ? ctx.about.held : '';
    if (card && SAID_YES.test(text.trim())) return { do: 'answer', id: waiting, text: card };
    if (card && SAID_NO.test(text.trim())) return { do: 'keep', id: waiting };
    if (asking) {
      const kind = answerKind(text);
      if (kind === 'stop') return { do: 'stop', id: asking, name: '' };
      // "what time is it", "set a timer": the question stays, and comes back on the display
      if (kind === 'answer' && (maker.job(asking).open || !await others(['touch', 'basics', 'app']))) {
        // with a cloud builder, something private or meant for somebody in the room does not leave without a tap
        return { do: companyOf(ctx) && (notForBuilder(text) || (!maker.job(asking).open && looksAsked(text))) ? 'confirm' : 'answer', id: asking, text };
      }
    }
    const names = maker.names(), named = sentOn(text, ctx) ? null : changeFor(text, { names });
    if (named) return { do: 'change', ...named };
    let wish = sentOn(text, ctx) ? null : wishFor(text);        // sent on to the AI from a card: no card for it again
    // found in plain Chinese words: the card shows, and a company gets, the words as they were said
    const asSaid = wish && ctx.unplain ? wishFor(ctx.unplain) : null;
    if (asSaid && asSaid.where === wish.where && !asSaid.unclear === !wish.unclear) wish = asSaid;
    if (wish) return wish.where === 'glasses' ? { do: 'build', ...wish } : null;
    // said right after a build that failed, with that on the display: the wish again, in other words
    const failed = seen ? maker.jobs().find((j) => j.id === seen && j.state === 'failed') : null;
    // "try again" is the same wish again, never these words: through the same card as the first time
    if (failed?.request && !sentOn(text, ctx) && TRY_AGAIN.test(text.trim())) return names.some((a) => a.id === failed.id) ? { do: 'might', id: failed.id, change: failed.request } : { do: 'offer', wish: failed.request };
    // (where only the AI was missing, nothing was wrong with the words)
    if (failed && !failed.noModel && !sentOn(text, ctx) && !stop && !SHRUG.test(text.trim()) && !notForBuilder(text) && !looksAsked(text) && !SAID_YES.test(text.trim()) && !SAID_NO.test(text.trim()) && !await others()) {
      return names.some((a) => a.id === failed.id) ? { do: 'might', id: failed.id, change: text } : { do: 'offer', wish: text };
    }
    if (near && !sentOn(text, ctx) && names.some((a) => a.id === mine) && DISLIKES.test(text.trim()) && canUndo(ctx, mine)) return { do: 'dislike', id: mine };
    // said while an app is being made and on the display: the change waits until that app is ready
    // (only what clearly speaks of the app waits for it: "add the butter" is not for a screen)
    const building = shown?.state === 'building' && !sentOn(text, ctx) && !plainlyNot(text);
    const then = building && changeFor(text.replace(/^(?:and |also )+(?=make )/i, ''), { names, current: shown.id, open: true });
    const ofIt = /\bmake (?:it|that)\b|让它|讓它/i.test(text);       // "make it bigger" is the app, not the letters of answers
    if (then?.change && (ofIt || clearly(text, shown.name)) && !await others(null, ofIt ? 'size' : '')) return { do: 'then', id: shown.id, change: then.change };
    if (seen && maker.news(seen).state === 'ready' && names.some((a) => a.id === seen)) maker.look(seen);   // "... is ready." is on the display
    // the app being shaped stays the one meant, also with an answer over it
    const kept = near && names.some((a) => a.id === mine);
    const { id: current, open } = shown?.state === 'building' ? { id: '', open: false } : kept ? { id: mine, open: true } : maker.current(onApp), gone = deletes(text);   // the app under the screen is not meant
    if (gone === 'app') return current ? { do: 'delete', id: current } : { do: 'which' };
    if (gone) return open && !await others() ? { do: 'delete', id: current } : null;
    // "just answer" on a card: that sentence is for the AI, not a change
    const plain = sentOn(text, ctx) ? null : changeFor(text.replace(/^no[, ]+(?=(?:undo|redo)\b)/i, ''), { names, current, open }) ?? (open && maker.recipeChange?.(current, text) ? { id: current, change: text } : null);      // "goal 50"
    // Short sentences the speech model mishears ("gold 30" for "goal 30", "ad vitamins"): mended only with that app on
    // the display, and only the whole sentence.
    const heard = !sentOn(text, ctx) && ctx.about?.kind === 'app' && ctx.about.id === current ? await misheard(ctx, current, text) : '';
    const mended = heard && maker.recipeChange?.(current, heard) ? { id: current, change: heard } : null;
    const aside = plain && !plain.told && IN_THE_ROOM.test(text) && !clearly(text, names.find((a) => a.id === current)?.name);   // "add the butter"
    const change = mended ?? (aside || (plain && !plain.told && kept && namesAnother(ctx, text, mine)) ? null : plain);
    // "add butter to the list" said while an app is open is still about the list, "add a meeting" about the calendar
    // 恢复 alone, with nothing to go back to, is not about the app
    if (change?.undo && /^(?:恢复|恢復|还原|還原)/u.test(text.trim()) && !canUndo(ctx, change.id)) return null;
    if (change) return change.told || (near && shapes(text)) || !await others() ? { do: 'change', ...change } : null;
    const offer = sentOn(text, ctx) ? '' : offerFor(text);
    if (offer && (oneThing(text) || !await others())) return { do: 'offer', wish: offer };
    // With the app on the display a sentence is about it unless it plainly is not; with something over it, only what
    // surely sounds like it. One card asks, and nothing has left before its tap.
    const other = kept && namesAnother(ctx, text, mine);
    const about = !other && kept && shown?.state !== 'building' && !sentOn(text, ctx) && (onTop(ctx) ? !plainlyNot(text) && (mightShape(text) || signOfApp(text)) : mightShape(text));
    // (a sentence that is surely about the screen is not handed to another feature: "put the name on top")
    if (about && !notForBuilder(text) && (shapes(text) || !await others())) {
      // under the yes, what clearly speaks of the app needs no second card; short words about what was just made go at once
      const covered = companyOf(ctx) && together.allowed(mine, companyOf(ctx), chosenIn(ctx)?.provider) && clearly(text, names.find((a) => a.id === mine)?.name);
      return { do: covered || FEEDBACK.test(text.trim()) ? 'change' : 'might', id: mine, change: text };
    }
    return null;
  },
  /** For "undo" (takeback.mjs): over a card that waits it is a no; right after an order for here (just), that app's own last
   *  change, and never an older one of the app, a list or a timer. { do: 'same' } when that order changed nothing. */
  backFor(ctx, just) {
    const ticket = ctx.about?.kind === 'builder' ? String(ctx.about.offer ?? '') : '';
    if (ticket && offers.has(ticket)) return { do: 'no', ticket };
    if (!ctx.maker || just?.feature !== 'builder') return null;
    const tool = just.tools.find((t) => (t.kind === 'app' && t.do === 'run') || (t.kind === 'builder' && ['watch', 'changed', 'offer'].includes(t.do)) || (t.kind === 'meant' && t.id));
    if (!tool) return { do: 'same' };                                       // it only asks something: nothing was changed
    // (a new app that was offered and tapped has its id only on the display)
    const id = String((tool.kind === 'app' ? tool.app?.id ?? tool.app : tool.do === 'offer' ? tool.of : tool.id) || (ctx.about?.kind === 'app' || ctx.about?.kind === 'builder' ? ctx.about.id : '') || '');
    if (ctx.maker.jobs().some((j) => j.id === id && j.state === 'building')) return { do: 'say', what: 'underWay' };
    const app = glassApps(ctx).store.list().find((a) => a.id === id), after = (at) => app.updated >= at;
    if (!app || tool.same) return { do: 'same' };
    // The model takes its time: a change that failed, was stopped or was never tapped left the app as it was. One that brought only
    // words ("what else could it do?") leaves the change before it the last one, when nothing but this app was spoken of since
    if (['watch', 'offer'].includes(tool.do) && !after(just.at) && !(ctx.maker.news(id).say && after(just.since - 1000))) return { do: 'same' };
    return canUndo(ctx, id) ? { do: 'change', id, undo: true } : { do: 'say', what: 'first' };
  },
  forget(why) { passOn = ''; if (why !== 'idle') together.end(); if (why !== 'idle') for (const [t, o] of offers) if (why !== 'new' || !othersWait(o)) offers.delete(t); },
  /** For "what do you know about me?": wishes that are no app yet. "Forget everything" drops them (maker.forget). */
  held({ maker, pageWishes }, why) {
    const pages = pageWishes?.() ?? 0;
    if (!pages && !(maker?.jobs() ?? []).length && !maker?.waits?.() && together.held()) return { en: 'In memory: what you said about the app you are shaping, until you close it.', zh: '暂存中：你关于正在修改的应用说的话，关闭应用后清除。', memory: true };
    const jobs = maker?.jobs() ?? [], all = jobs.length + pages, n = (state) => jobs.filter((j) => j.state === state).length, asks = n('asking'), builds = n('building'), failed = n('failed');
    if (!all) return maker?.waits?.() ? { en: 'In memory: a change you asked for, for an app that is ready.', zh: '暂存中：你想对一个做好的应用做的修改。', memory: true } : null;
    const waits = maker.waits?.() ?? 0;
    const en = [asks && `${asks} waiting for your answer`, builds && `${builds} being built`, failed && `${failed} that did not work`, pages && `${pages} for the computer, not built`, waits && 'and a change you asked for'].filter(Boolean).join(', ');
    const zh = [asks && `${asks} 个在等你回答`, builds && `${builds} 个正在制作`, failed && `${failed} 个没有做成`, pages && `${pages} 个要在电脑上用，还没有做`, waits && '还有你想做的一处修改'].filter(Boolean).join('，');
    return { en: `In memory: what you asked for in ${all === 1 ? 'an app' : `${all} apps`} (${en}).`, zh: `暂存中：你要求制作的 ${all} 个应用（${zh}）。`, memory: true,
      ...(why === 'everything' ? { gone: { en: builds ? 'The app being built is stopped, and what you asked for is gone.' : 'What you asked for in an app that is not finished is gone.', zh: builds ? '正在制作的应用已停止，你的要求也清除了。' : '没有做完的应用，你的要求也清除了。' } } : {}) };
  },
  /** Is what was said about an app whose words stay out of the log? */
  secret: (asked, ctx) => Boolean(asked.id) && ctx.maker.marked(asked.id),
  async run(asked, ctx) {
    const { maker } = ctx, w = words(ctx), watch = (id) => ({ kind: 'builder', do: 'watch', id, lang: ctx.lang, change: Boolean(maker.job(id)?.change) });
    // an app that is switched off for the assistant is not changed or deleted by saying so; stopping what is being made goes on
    const at = ['change', 'delete', 'might'].includes(asked.do) && maker.names().find((a) => a.id === asked.id);
    if (at && appOff(ctx, at)) { if (together.of(at.id)) together.end(); return offSaid(ctx, appOff(ctx, at)); }
    if (asked.do === 'change' && ctx.tools !== false && !ctx.desk) changedByVoice(asked.id);       // no need to say how any more
    try {
      if (asked.do === 'stop') { const was = maker.stop(asked.id); return { reply: was.finished ? w.finished(was.name) : asked.name ? w.kept(asked.name) : w.stopped }; }
      if (asked.do === 'idle') return { reply: w.nothing };
      if (asked.do === 'end') {
        const name = maker.names().find((a) => a.id === asked.id)?.name; together.end();
        if (asked.shut) { const { runner } = glassApps(ctx); for (const s of runner.openNow()) if (s.app === asked.id) await runner.close(s.session); }
        // "close the app", with an answer over it, is told the same as with nothing over it
        return { reply: !name ? w.kept1 : asked.shut ? w.closed(name) : w.keptAs(name) };
      }
      if (asked.do === 'still') return { reply: w.still };
      if (asked.do === 'goon') return { reply: w.goesOn, tool: watch(asked.id) };
      if (asked.do === 'how') {
        const job = maker.jobs().find((j) => j.id === asked.id), s = Math.max(0, Math.floor((Date.now() - (job?.startedAt ?? Date.now())) / 1000));
        return { reply: w.soFar(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`), tool: watch(asked.id) };
      }
      if (asked.do === 'state') {                                       // "is my app ready yet?"
        const job = maker.job(asked.id);
        if (job?.state === 'asking') { maker.expect(asked.id); return { reply: job.question, tool: { kind: 'builder', do: 'ask', id: asked.id, question: job.question, open: job.open === true, lang: ctx.lang } }; }
        const on = ctx.desk ? {} : { tool: { ...watch(asked.id), change: Boolean(asked.change ?? job?.change) } };      // the glasses show its screen; the chat would wait for it
        if (job) return { reply: [w[job.change ? 'notChanged' : 'notReady'], !ctx.zh || isChinese(job.why ?? '') ? job.why : ''].filter(Boolean).join(' '), ...on };
        if (asked.id) return { reply: `${w[asked.change ? 'changedAtOnce' : 'atOnce'](asked.name)}${ctx.zh ? '' : ' '}${w.toOpen(asked.name)}`, ...on };
        return { reply: ctx.pageBuilds?.() ? w.forComputer : ctx.pageWishes?.() ? w.waitsThere : w.noneNow };
      }
      if (asked.do === 'dislike') return { reply: w.back, tool: { kind: 'meant', id: asked.id, lang: ctx.lang, offers: [{ say: ctx.lang === 'zh-Hant' ? '撤銷' : ctx.zh ? '撤销' : 'undo that', label: w.back }] } };
      if (asked.do === 'say') return { reply: w[asked.what] };
      if (asked.do === 'no') { offers.delete(asked.ticket); return { reply: w.noSend }; }
      if (asked.do === 'more') return { reply: ctx.zh ? '还有没显示完的内容。看完再说“好”。' : 'There is more to read. Say yes again when you have seen it.', tool: { ...offers.get(asked.ticket).tool, page: asked.page } };
      if (asked.do === 'yes') {
        const o = offers.get(asked.ticket), got = await this.phone['POST builder-start']({ ...ctx }, { body: { ticket: asked.ticket } });
        if (got.again) return { reply: got.again.wish, tool: got.again };
        if (got.unbuilt) return { reply: got.unbuilt.text, tool: got.unbuilt };
        if (got.late || got.why) return { reply: got.why ?? (ctx.zh ? '已经过时了。请再说一次。' : 'That was too long ago. Say it again.') };
        if (got.made) return await opened({ id: got.id, name: got.name, change: Boolean(o.id), had: got.had }, ctx, o.wish);
        return { reply: o.id ? w.changing(maker.names().find((a) => a.id === o.id)?.name ?? '') : w.building(Boolean(o.to)), tool: { ...watch(got.id), request: o.wish, change: Boolean(o.id) } };
      }
      if (asked.do === 'which') { const all = glassApps(ctx).store.list(), app = all.find((a) => !a.broken && !a.included) ?? all.find((a) => !a.broken); return { reply: w.which((ctx.zh && app?.zh?.name) || app?.name || 'Next Up') }; }
      if (asked.do === 'delete') return await glassapps.run({ do: 'delete', app: glassApps(ctx).store.get(asked.id) }, ctx);
      const to = companyOf(ctx), offer = (wish, id = '') => offered(ctx, wish, id, ctx.cfg?.builder?.workIq === true, ctx.text);
      if (asked.do === 'offer') return offer(asked.wish);
      if (asked.do === 'might') return offer(asked.change, asked.id);
      if (asked.do === 'keep') {                                        // nothing is being built: the question is put back on the display
        maker.expect(asked.id);
        const job = maker.job(asked.id), question = job?.question ?? '', reply = `${ctx.zh ? '好的，没有发送。' : 'All right, not sent.'} ${question}`;
        return { reply, tool: { kind: 'builder', do: 'ask', id: asked.id, question, open: job?.open === true, lang: ctx.lang } };
      }
      if (asked.do === 'confirm') {
        const yes = `${ctx.zh ? '回答：' : 'answer: '}${asked.text}`;
        maker.expect(asked.id);
        return { reply: ctx.zh ? `要把这句话当作回答吗？要的话请轻点，或输入“${yes}”。\n${asked.text}` : `Use this as the answer? Tap: yes, or type "${yes}".\n${asked.text}`, tool: { kind: 'meant', use: true, lang: ctx.lang, offers: [{ say: yes, label: asked.text }] } };
      }
      if (asked.do === 'answer') {
        const wish = maker.job(asked.id)?.open ? wishFor(asked.text) : null;  // "an app that counts laps", as the answer to "what should it do?"
        const what = wish && !wish.unclear ? wish.wish : asked.text, job = maker.job(asked.id), made = job?.open ? await maker.atOnce(what, { lang: ctx.lang, stays: job.stays }) : null;   // asked with Work IQ on: it stays
        if (made) { maker.drop(asked.id); return await opened(made, ctx, what); }
        // the question to a bare wish: nothing was pressed for yet, so the answer is offered like a wish, and that tap sends it
        if (companyOf(ctx) && job?.open) { maker.drop(asked.id); return offered(ctx, what, '', job.stays || ctx.cfg?.builder?.workIq === true, asked.text); }
        maker.answer(asked.id, what);
        const not = await unbuilt(ctx, asked.id);
        if (not) return not;
        return { reply: w.going, tool: watch(asked.id) };
      }
      if (asked.do === 'then') {
        // settings and "also show" said one after the other are all kept, as far as the screen that offers them can show
        // them: the swipe there does, and with a company sends, only what the wearer has read
        const before = maker.job(asked.id)?.then ?? '', change = joined(before, asked.change.replace(/[.。]$/, ''));
        if (wrap(w.thenShown(change), LINE_WIDTH, 9).length > THEN_ROWS) return { reply: w.full(before), tool: { ...watch(asked.id), ...(before ? { then: before } : {}) } };
        maker.later(asked.id, change, ctx.lang);
        return { reply: w.then(change.replace(/[.。]$/, '')), tool: { ...watch(asked.id), then: change } };
      }
      if (asked.do === 'build') {
        const made = asked.unclear ? null : await maker.atOnce(asked.wish, { lang: ctx.lang });
        if (made) return await opened(made, ctx, asked.wish);
        if (to && !asked.unclear) return offer(asked.wish);
        const job = maker.begin(asked.wish, { lang: ctx.lang, unclear: asked.unclear, from: 'glasses', then: ctx.cameBuilder }), not = await unbuilt(ctx, job.id);
        if (not) return not;
        if (job.state === 'asking') maker.expect(job.id);
        else if (ctx.tools !== false) { together.start(job.id); together.remember(job.id, asked.wish); }
        return { reply: job.question || w.building(ctx.cfg.builder?.provider.cloud), tool: watch(job.id) };
      }
      const name = maker.names().find((a) => a.id === asked.id)?.name ?? '';
      if (asked.undo || asked.redo) {
        maker[asked.undo ? 'putBack' : 'redo'](asked.id);
        const called = maker.names().find((a) => a.id === asked.id)?.name ?? name, text = w[asked.undo ? 'undone' : 'redone'](called);     // the change may have given it another name
        if (glassApps(ctx).store.get(asked.id).recipe) return { reply: text, tool: (await glassapps.run({ do: 'open', app: { id: asked.id, name: called } }, ctx)).tool };   // there at once: stay in the app
        return { reply: text, tool: { kind: 'builder', do: 'changed', id: asked.id, name: called, text } };
      }
      if (asked.unclear) return { reply: w.what(name) };
      const made = await maker.atOnce(asked.change, { id: asked.id, lang: ctx.lang });
      if (made) return await opened(made, ctx, asked.change);
      // one tap, or a yes, covers the changes to this app; what sounds private is asked about all the same
      const marked = maker.marked(asked.id), cloud = Boolean(to) && !marked;
      const covered = cloud && ctx.tools !== false && !notForBuilder(asked.change) && [asked.change, ctx.text || asked.change].some((s) => clearly(s, maker.names().find((a) => a.id === asked.id)?.name)) && together.allowed(asked.id, to, chosenIn(ctx)?.provider);
      if (cloud && !covered) return offer(asked.change, asked.id);
      const job = maker.begin(asked.change, { id: asked.id, lang: ctx.lang, from: 'glasses', then: ctx.cameBuilder, tapped: covered, earlier: together.earlier(asked.id, { cloud }) }), not = await unbuilt(ctx, job.id);
      if (not) return not;
      if (ctx.tools !== false) {
        if (job.id === asked.id) { together.start(job.id); together.remember(job.id, asked.change, { shared: covered }); }
        else { together.start(job.id); if (covered) together.allow(job.id, to, chosenIn(ctx).provider); together.remember(job.id, asked.change, { shared: covered }); }      // a copy of one that came with CanUEven
      }
      const said = w[job.id === asked.id ? 'changing' : 'copy'](name);
      return { reply: job.stays && ctx.cfg.builder?.provider.cloud ? `${said} ${w.here}` : said, tool: watch(job.id) };
    } catch (e) { if (e.code === 'stays') return { reply: w.stays(maker.names().find((a) => a.id === asked.id)?.name || maker.job(asked.id)?.wish || '') }; if (e.status) return { reply: e.message }; throw e; }
  },
  /** The screen Apps on the computer. */
  pc: {
    'GET own-apps': (ctx) => {
      let there = [], has = [];
      // a connections file that cannot be read is told under Connectors; it does not take the list of apps with it
      try { const all = connectorsFor(ctx.folder); there = all.list().map(({ id, name }) => ({ id, name })); has = ['calendar', 'todos'].filter((kind) => all.find(kind).length); } catch { /* as if nothing is connected */ }
      return { apps: ctx.maker.list(), jobs: ctx.maker.jobs(), putAway: glassApps(ctx).store.putAway().length, builder: ctx.builderView(), ideas: ideasFor(has), connectors: there, has };
    },
    /** The first screen of an app that is being made, as far as it is there: { sketch: { n, shapes, last } or null }. */
    'GET own-apps-sketch': (ctx, { query }) => ({ sketch: ctx.maker.sketch(String(query.get('id') ?? '')) }),
    /** How the apps that came with CanUEven look, by id. They do not change, so the screen asks once. */
    'GET own-apps-samples': (ctx) => { const { store } = glassApps(ctx); return { samples: Object.fromEntries(store.list().filter((a) => a.included).map(({ id }) => [id, store.sample(id)])) }; },
    // made: it needed no model and is there already
    'POST own-apps-build': async (ctx, { body }) => {
      const asked = wishFor(String(body?.request ?? ''));
      if (!body?.where && whereFor(String(body?.request ?? '')) === 'computer') return body?.free === true ? {} : { computer: true };   // Enter in the field: where such an app belongs
      const made = asked?.unclear ? null : await ctx.maker.atOnce(body?.request, { lang: languageOf(body?.request, ctx), stays: body?.stays === true });
      if (made) return { id: made.id, name: made.name, made: true, ...(made.had ? { had: true } : {}) };
      if (body?.free === true) return {};                                   // the chat asks for what needs no AI: a build would send the wish, and waits for the press
      const id = ctx.maker.begin(body?.request, { lang: languageOf(body?.request, ctx), unclear: asked?.unclear, stays: body?.stays === true, tapped: true, looked: lookFirst(body, body?.request) }).id;      // pressed on the screen
      return { id, ...await not(ctx, id) };
    },
    'POST own-apps-change': async (ctx, { body }) => {
      // stays: the words are ones that were asked with Work IQ on, filled in again by the screen after they failed
      const how = { id: String(body?.id), lang: languageOf(body?.request, ctx), stays: body?.stays === true }, made = await ctx.maker.atOnce(body?.request, how);
      if (made?.same) return { id: made.id, name: made.name, same: true };      // "goal 20" when it is 20: nothing was built
      if (made) return { id: made.id, made: true };
      if (body?.free === true) return {};
      const id = ctx.maker.begin(body?.request, { ...how, tapped: true, looked: lookFirst(body, body?.request) }).id;      // pressed on the screen
      return { id, ...await not(ctx, id) };
    },
    'POST own-apps-answer': async (ctx, { body }) => {
      const id = String(body?.id), job = ctx.maker.job(id), made = job?.open ? await ctx.maker.atOnce(body?.text, { lang: languageOf(body?.text, ctx), stays: job.stays }) : null;
      if (made) { ctx.maker.drop(id); return { id: made.id, name: made.name, made: true, ...(made.had ? { had: true } : {}) }; }
      const said = String(body?.text ?? '').trim();
      ctx.maker.answer(id, body?.text, Boolean(job && !job.stays && said) && lookFirst(body, body?.text)); return {};
    },
    'POST own-apps-repair': async (ctx, { body }) => { const { id } = ctx.maker.repair(String(body?.id), undefined, (words) => lookFirst(body, words)); return { id, ...await not(ctx, id) }; },
    'POST own-apps-redo': (ctx, { body }) => { ctx.maker.redo(String(body?.id)); },
    'POST own-apps-undo': (ctx, { body }) => { ctx.maker.undo(String(body?.id)); },
    'POST own-apps-drop': (ctx, { body }) => ctx.maker.stop(String(body?.id)),
    'POST own-apps-delete': (ctx, { body }) => { ctx.maker.remove(String(body?.id)); },
  },
  phone: {
    /** The change that was said while the app was made: start it, from a swipe on the ready screen; off: forget it. */
    'POST builder-then': (ctx, { body }) => {
      const id = String(body?.id);
      try { return { id: ctx.maker.goOn(id, body?.off !== true)?.id ?? '' }; } catch (e) {
        if (e.code === 'stays') e.message = (WORDS[body?.lang] ?? WORDS.en).stays(ctx.maker.names().find((a) => a.id === id)?.name ?? '');
        throw e;
      }
    },
    'GET builder-news': (ctx, { query }) => {
      const news = ctx.maker.news(String(query.get('id') ?? ''), { sketch: Number(query.get('sketch')) || 0 });
      return news.state === 'ready' && !news.change && ctx.maker.names().filter((a) => !a.included).length <= FIRST_FEW ? { ...news, hint: true } : news;
    },
    /** The tap on "Build this as an app?". What is built waits here; the page only names it. */
    'POST builder-start': async (ctx, { body }) => {
      const ticket = String(body?.ticket ?? ''), o = offers.get(ticket);
      offers.delete(ticket);
      if (!o || o.until < Date.now()) return { late: true };
      // another service was chosen since: the tap was for the name that stood there, so the new one is asked about first
      const to = o.stays || o.free ? '' : companyOf(ctx), key = chosenIn(ctx)?.provider;
      if (to && to !== o.to) return { again: offered({ ...ctx, lang: o.lang }, o.wish, o.id, o.stays, o.ask, false).tool };
      // it was switched off for the assistant since the card came up
      const app = o.id ? ctx.maker.names().find((a) => a.id === o.id) : null;
      if (app && appOff(ctx, app)) return { why: (await offSaid(ctx, appOff(ctx, app))).reply };
      // with a company, the first tap sends what its card shows: earlier sentences only under a yes that already held
      const cloud = Boolean(to), earlier = o.id && (!cloud || together.allowed(o.id, to, key)) ? together.earlier(o.id, { cloud }) : [];
      const how = { id: o.id, lang: o.lang, stays: o.stays };      // said while Work IQ was on: it stays, also if that is off by now
      /** The session is about this app now; with a company's name on the card, the tap covers what comes. */
      const mine = (id, had = false) => { if (to) together.allow(id, to, key); else together.start(id); if (!had) together.remember(id, o.wish, { shared: cloud }); };
      const made = await ctx.maker.atOnce(o.wish, how);
      // the app that is there already can have been switched off for the assistant
      if (made?.had && appOff(ctx, made)) return { why: (await offSaid(ctx, appOff(ctx, made))).reply };
      if (made) { mine(made.id, made.had); return { id: made.id, name: made.name, made: true, ...(made.had ? { had: true, said: words({ lang: o.lang }).hadShort } : {}) }; }
      if (o.free) return { again: offered({ ...ctx, lang: o.lang }, o.wish, '', false, o.ask, false).tool };      // it needs an AI after all: asked again, with the company's name
      try { const { id } = ctx.maker.begin(o.wish, { ...how, from: 'glasses', tapped: true, then: chosenIn(ctx), ...(earlier.length ? { earlier } : {}) }), none = await unbuilt(ctx, id, o.lang); if (none) return { unbuilt: none.tool }; mine(id); return { id }; } catch (e) { if (e.status) return { why: e.message }; throw e; }
    },
    /** Two taps on the building screen: the same as "stop", for somebody who does not speak. */
    'POST builder-stop': (ctx, { body }) => {
      const id = String(body?.id ?? '');
      if (ctx.maker.jobs().some((j) => j.id === id && (j.state === 'building' || j.state === 'asking'))) ctx.maker.drop(id);
      else if (ctx.maker.news(id).state === 'ready') return { ...ctx.maker.stop(id), ok: true };      // it was finished a moment before
      return { ok: true };
    },
    /** The idea under a ready app was taken: with a company it is asked about first, unless the tap covers it. */
    'POST builder-idea': async (ctx, { body }) => {
      const id = String(body?.id ?? ''), app = ctx.maker.names().find((a) => a.id === id);
      const said = app ? String(ctx.maker.news(id).idea || '') : '', words = app ? said || together.take(id) : '';
      if (!words || appOff(ctx, app)) return { late: true };
      if (said) together.take(id);
      const zh = isChinese(words), lang = languageOf(words, ctx), made = await ctx.maker.atOnce(words, { id, lang });
      if (made) { together.start(id); together.remember(id, words); return { made: true, id: made.id, name: made.name }; }
      const to = ctx.maker.marked(id) ? '' : companyOf(ctx), covered = Boolean(to) && together.allowed(id, to, chosenIn(ctx)?.provider);
      if (to && !covered) return { tool: offered({ ...ctx, lang, zh, tools: true }, words, id, ctx.cfg?.builder?.workIq === true, words).tool };
      try {
        const job = ctx.maker.begin(words, { id, lang, from: 'glasses', tapped: true, then: chosenIn(ctx), earlier: together.earlier(id, { cloud: Boolean(to) }) });
        together.start(job.id); together.remember(job.id, words, { shared: covered });
        return { id: job.id };
      } catch (e) { if (e.status) return { why: e.message }; throw e; }
    },
    /** "Just answer": the same sentence comes once more, for the AI this time. */
    'POST builder-ask': (ctx, { body }) => {
      // gone from here: the settings were changed since, and what was said while Work IQ was on goes to no other model by itself
      if (!offers.delete(String(body?.ticket ?? ''))) return { late: true };
      passOn = String(body?.text ?? ''); return { ok: true };
    },
    /** The question is on the display: the next thing said is its answer. off: it is not any more. */
    'POST builder-asked': (ctx, { body }) => ctx.maker.expect(String(body?.id), body?.off !== true),
    /** "You decide", from a double tap on the question. */
    'POST builder-decide': (ctx, { body }) => { ctx.maker.answer(String(body?.id), ''); return ctx.maker.news(String(body?.id)); },
  },
};
