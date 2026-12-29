// Own apps on the glasses: "open Next Up", "show my apps", "delete the app Next Up". An app is written
// by a model or by hand and runs in a locked box on this computer (glassapps/); the phone gets lines
// of text and sends touches (glasses/app.js). What an app can do: glassapps/api.md.
import crypto from 'node:crypto';
import { makeGlassStore, inWords } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
import hears, { dropHeard } from './hears.mjs';
import { appOff, offSaid } from './off.mjs';
import { together } from '../builder/together.mjs';
import { howTo } from '../builder/howto.mjs';
import { mayUse } from '../assistant/allowed.mjs';
import { meantLine } from '../assistant/meant.mjs';
import { zoneLine } from './connect.mjs';
import { simplifiedNow } from './chinese.mjs';
import { digits, namesIn, soundsApart } from '../glassapps/heard-names.mjs';

const MOST_OFFERED = 5;                    // lines to choose from on one screen (glasses/meant.js)
const MOST_SOUND = 32000 * 31;             // 30 seconds of 16 kHz 16-bit sound, and one to spare

let store = null, runner = null, connectors = null;
/** The apps and what runs them, made at the first use: { store, runner }. */
export function glassApps(ctx) {
  if (!store) {
    store = makeGlassStore(ctx.appsFolder);
    // the part connectors/ is looked for once an app wants it; it may not be there
    const bring = () => import('../connectors/index.mjs').then((m) => m.connectorsFor(ctx.folder), (e) => { if (e.code !== 'ERR_MODULE_NOT_FOUND') console.log(`Connectors could not be used: ${e.message}`); return null; });
    runner = makeRunner({ store, may: (id) => !ctx.folder || mayUse(ctx.folder)(id), connectors: () => (connectors ??= bring()), log: (line) => console.log(line) });
    process.on('exit', () => runner.flush());
    runner.watchSources().catch((e) => console.log(`Connectors could not be used: ${e.message}`));
  }
  return { store, runner };
}

// ---- what a sentence asks for ------------------------------------------------------------------
const POLITE = /^(?:(?:hey|ok|okay|please|can you|could you|would you|will you|i want (?:you )?to|i'd like (?:you )?to|let's|now)[\s,]+)*/i;
const tidy = (text) => String(text ?? '').normalize('NFKC').trim().replace(/[’]/g, "'").replace(/[.!?。！？…\s]+$/u, '').replace(POLITE, '').replace(/[\s,]+(?:please|now|for me|on my glasses|on the glasses)$/i, '');
const LIST = /^(?:(?:show|list|open|see|give)(?: me)? (?:all )?(?:my|the) (?:own )?(?:glasses )?app(?:s|lications?)?(?: list)?|(?:what|which) (?:glasses )?app(?:s|lications) (?:do i have|have i got|are there|can i open)|my (?:glasses )?app(?:s|lications))$/i;
const LIST_ZH = /^(?:请|請)?(?:(?:打开|打開|显示|顯示|看看|列出)(?:一下)?我的(?:所有)?(?:应用程序|應用程式|应用程式|应用|應用|小程序|小程式)(?:列表)?|我(?:都)?有(?:哪些|什么|什麼)(?:应用程序|應用程式|应用程式|应用|應用|小程序|小程式)|我的(?:应用程序|應用程式|应用程式|应用|應用|小程序|小程式))$/u;
const OPEN = /^(?:open|launch|start|run|show|play|go to|bring up)(?: me| up)?,? (.{1,60})$/i;
const OPEN_ZH = /^(?:请|請|帮我|幫我|麻烦|麻煩|我们|我們|我想|我要)*(?:打开|打開|启动|啟動|开启|開啟|运行|運行|显示|顯示)(?:一下)?(.{1,30})$/u;
const DELETE = /^(?:(?:delete|remove|uninstall|get rid of|put away) (.{1,60})|put (.{1,60}) away)$/i;
const DELETE_ZH = /^(?:请|請|帮我|幫我|麻烦|麻煩)*(?:(?:删除|刪除|删掉|刪掉|卸载|卸載|收起来|收起來|收起)(.{1,30})|把(.{1,30}?)(?:删除|刪除|删掉|刪掉|卸载|卸載|收起来|收起來|收起)(?:了|吧)?)$/u;
const CLOSE = /^(?:close|quit|exit|stop) (.{1,60})$/i;
const CLOSE_ZH = /^(?:请|請|帮我|幫我)*(?:关闭|關閉|关掉|關掉|退出)(.{1,30})$/u;
// "the Next Up app", "the app Next Up", "Next Up应用": the word "app" says that an app is meant
const APP_WORD = /^(?:(?:the|my) )?app(?: called| named)? (.+)$|^(.+?) app$|^(?:应用程序|應用程式|应用程式|应用|應用|小程序|小程式)(.+)$|^(.+?)(?:这个|這個)?(?:应用程序|應用程式|应用程式|应用|應用|小程序|小程式)$/iu;

const WHICH = /^(?:which app|哪个应用|哪個應用)[:：] ?(.+)$/iu;

const NUMBERS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
/** A name as it sounds, more or less: no case, spaces, marks or "the", numbers as digits. */
export const soundOf = (name) => String(name).normalize('NFKC').toLowerCase().replace(/&/g, ' and ').replace(/\b(?:the|my|a)\b/g, ' ').replace(/\p{L}+/gu, (w) => NUMBERS[w] ?? digits(w)).replace(/[^\p{L}\p{N}]+/gu, '');
function apart(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
/** An app answers to its name in both languages. */
const sounds = (a) => [a.name, a.zh?.name].filter(Boolean).map(soundOf);
const alike = (apps, app) => apps.filter((a) => sounds(a).some((n) => sounds(app).includes(n)));
/** The app that was named, or null. typed: letter by letter, heard: a slip or two in a longer name is forgiven,
 *  and one more after "open" (sure) when it starts alike: "open friends guy" is the app Friend Sky. */
export function named(apps, said, { heard = false, sure = false } = {}) {
  const want = soundOf(said);
  if (!want) return null;
  const same = apps.find((a) => sounds(a).includes(want));
  if (same || !heard) return same ?? null;
  const most = (name) => (name.length < 8 ? 0 : name.length < 12 ? 1 : 2) + (sure && name.length > 5 && want.slice(0, name.length < 8 ? 2 : 4) === name.slice(0, name.length < 8 ? 2 : 4) ? 1 : 0);
  const near = apps.map((a) => ({ a, ...sounds(a).map((n) => ({ d: apart(n, want), most: most(n) })).sort((x, y) => (x.d - x.most) - (y.d - y.most))[0] })).filter((x) => x.d <= x.most).sort((x, y) => x.d - y.d);
  if (near.length) return near.length === 1 || near[0].d < near[1].d ? near[0].a : null;
  const ear = sure ? byEar(apps, said, 0) : [];        // written otherwise, but the same to the ear: "focus 3", 专注书
  return ear.length === 1 ? ear[0] : null;
}
/** The apps whose name sounds like this, but for so many sounds. */
const byEar = (apps, said, most) => apps.filter((a) => [a.name, a.zh?.name].some((n) => n && soundsApart(n, said) <= most));
// words that say which app without naming one: "the last app", "the new app", 这个应用
const NO_NAME = /^(?:first|last|next|new|old|other|another|same|right|wrong|best|good|main|little|small|more|whole|only|this|that|web|phone|mobile|free|daily|store|game|all|any|one|two|fun|own|its|our|the)$|^(?:一|这|這|那|新|旧|舊|其他|别|別|手机|手機|网页|網頁|所有|什么|什麼)/iu;
/** "push-up" and "Push-Ups" are one; "news" is not the word "new". */
const single = (sound) => { const one = sound.replace(/(?<=[a-z]{2}[^s\W\d])s$/, ''); return NO_NAME.test(one) ? sound : one; };
/** "the push-up app" for Push-Up Counter and for Push-Ups. holds: the apps with these words, whole and in a row, somewhere in a longer
 *  name (of Chinese, these characters); begins: those whose name starts with them. Only for what is said with the word "app". */
function partly(apps, said) {
  const part = said.replace(/^(?:(?:the|my|our) |我的)/i, '').trim(), want = single(soundOf(part)), han = /\p{Script=Han}/u.test(part);
  if (NO_NAME.test(part) || want.length < (han ? 2 : 3)) return { begins: [], holds: [] };
  // where in the name they stand: 0 at its start, above 0 further on, -1 nowhere
  const at = (name) => {
    if (han) return /\p{Script=Han}/u.test(name) && soundOf(name) !== want ? soundOf(name).indexOf(want) : -1;
    const words = name.split(/\s+/);
    for (let from = 0; from < words.length; from++) for (let to = from + 1; to <= words.length; to++) if (single(soundOf(words.slice(from, to).join(' '))) === want) return from;
    return -1;
  };
  const where = apps.map((app) => ({ app, at: [app.name, app.zh?.name].filter(Boolean).map(at).filter((n) => n >= 0) })).filter((x) => x.at.length);
  return { begins: where.filter((x) => x.at.includes(0)).map((x) => x.app), holds: where.map((x) => x.app) };
}
/** What is asked for: { do: 'list' }, { do: 'open' | 'delete' | 'close', app }, { do: 'none', said }, or null. */
export function appWish(text, apps, { heard = false } = {}) {
  if (String(text).length > 200) return null;
  const s = tidy(text);
  if (!s || s.length > 90) return null;
  if (LIST.test(s) || LIST_ZH.test(s)) return { do: 'list' };
  // "Which app: Score / Promises": how talk/apps.mjs says that it is one of these
  const which = s.match(WHICH)?.[1].split(' / ').map((n) => named(apps, n)).filter(Boolean);
  if (which?.length) return { do: 'several', what: 'near', apps: which };
  for (const [what, ...ways] of [['open', OPEN, OPEN_ZH], ['delete', DELETE, DELETE_ZH], ['close', CLOSE, CLOSE_ZH]]) {
    for (const way of ways) {
      const m = s.match(way), said = m && (m[1] ?? m[2])?.trim();
      if (!said) continue;
      // Deleting takes the name as it is, and so does "open the last tin", which is hardly the app Last Time; and two apps of one name are for the wearer to tell apart.
      const how = { heard: heard && what !== 'delete' && !/^(?:the|a|an) /i.test(said), sure: what === 'open' && (way === OPEN_ZH || /^(?:open|launch)[ ,]/i.test(s)) }, found = (app) => (alike(apps, app).length > 1 && what !== 'close' ? { do: 'several', what, apps: alike(apps, app) } : { do: what, app });
      const whole = named(apps, said, how);
      if (whole) return found(whole);
      const w = said.match(APP_WORD), inner = w && (w[1] ?? w[2] ?? w[3] ?? w[4])?.trim();
      // "open store", "open dead board": a name heard with one letter or one sound wrong is offered, not opened
      if (!inner && how.heard && how.sure && !/^(?:显|顯)/.test(s) && !/^(?:(?:my|our) |我的)/i.test(said)) { const slip = apps.filter((a) => sounds(a).some((n) => /^[a-z]{5}/.test(n) && apart(n, soundOf(said)) === 1)), close = slip.length ? slip : byEar(apps, said, 1); if (close.length) return { do: 'several', what: 'near', apps: close }; }
      // 删掉俯卧撑, without the word for an app: three characters or more that begin the name of one app of one's own. Offered, not done
      const own = !inner && what !== 'close' && /^\p{Script=Han}{3,}$/u.test(said) ? partly(apps, said) : null;
      if (own?.begins.length === 1 && own.holds.length === 1 && !own.begins[0].included) return { do: 'several', what: what === 'open' ? 'near' : 'part', apps: own.begins };
      if (!inner) continue;
      // "the note app" is Notes, also beside Tea Notes
      const alone = apps.filter((a) => sounds(a).some((n) => single(n) === single(soundOf(inner)))), app = named(apps, inner, how) ?? (alone.length === 1 ? alone[0] : null);
      if (app) return found(app);
      // the first words of one app's name, and of no other's: that one (a deletion still asks, with the whole name). Of several,
      // or further on in a name ("the counter app"): offered to choose from
      const { begins, holds } = partly(apps, inner);
      if (begins.length === 1 && holds.length === 1) return found(begins[0]);
      if (holds.length && what === 'open') return { do: 'several', what: 'near', apps: holds };
      if (holds.length && holds.length <= MOST_OFFERED && what === 'delete') return { do: 'several', what: 'part', apps: holds };
      // "open the Promise app": nearly the name, and the word "app"
      const bareName = inner.replace(/^(?:the|my) /i, ''), like = what === 'open' && how.sure ? namesIn(bareName.toLowerCase(), apps).filter((m) => m.to - m.from === bareName.length) : [];
      if (like.length === 1) return found(like[0].app);
      // "open the pizza app": surely an app, but none of these. "start an app business" is a question.
      if (what !== 'close' && (/^(?:open|launch|delete|remove|uninstall) (?:the|my) /i.test(s) || /^(?:打|启|啟|开|開|删|刪|卸)/.test(s)) && !/^(?:the |my )?(?:(?:app )?store|.*\b(?:mobile|phone|web|new|other|first|last|same|right|wrong))$|^(?:一个|一個|一下|个|個|手机|手機|新|其他|别的|別的|这个|這個|那个|那個|所有|网页|網頁)/iu.test(inner) && /^(?:(?:the|my) )?[\p{L}\p{N}' -]{2,30}$/iu.test(inner)) return { do: 'none', said: inner.replace(/^(?:the|my) /i, '') };
    }
  }
  return null;
}

// ---- answers --------------------------------------------------------------------------------------
const deletions = new Map();               // ticket -> { id, until }: a tap on "Delete ...?" is the yes for that one
const opened = new Map();                  // id -> its turn, since CanUEven started (never written to disk): the last used comes first in the list
let turns = 0;
const used = (id) => opened.set(id, ++turns);
/** The apps for the list on the glasses. used: 1 for the one opened last, then 2, 3 ... ; own: made by the person. */
async function listed(apps, ctx) {
  const all = (await Promise.all(apps.filter((a) => !a.broken).map((a) => inWords(a, ctx.lang, ctx.script)))).sort((a, b) => Boolean(a.fun) - Boolean(b.fun) || (opened.get(b.id) ?? 0) - (opened.get(a.id) ?? 0));
  const last = all.filter((a) => opened.has(a.id)).map((a) => a.id).sort((a, b) => opened.get(b) - opened.get(a));
  return all.map(({ id, name, about, fun, included }) => ({ id, name, about, ...(fun ? { fun: true } : {}), ...(included === false ? { own: true } : {}), ...(last.includes(id) ? { used: last.indexOf(id) + 1 } : {}) }));
}
const need = (body) => (body && typeof body === 'object' && !Buffer.isBuffer(body) ? body : {});
const langOf = (v) => (['zh', 'zh-Hant'].includes(v) ? v : 'en');
/** What an app works with stays when the request that opened it is over, and has the settings as they are now.
 *  An app keeps to this computer's time of day: zoneLine says so when the phone's clock shows another. */
export const lasting = (ctx, lang) => {
  const kept = ctx.later({ text: lang === 'en' ? 'open' : '打开', typed: true });
  return Object.assign(kept, { zoneLine: zoneLine({ zone: ctx.zone, zh: kept.zh }) });
};

/** An app of one's own that is opened is the one that is talked about, also on another day (build-with-me). */
function subject(ctx, id) {
  if (glassApps(ctx).store.list().some((a) => a.id === id && !a.included)) together.look(id);
}

const NAMES_ONE = /\b(?:open|launch|start|run|show|play|go to|bring up|delete|remove|uninstall|get rid|away|close|quit|exit|stop|apps?)\b|应用|應用|小程|打开|打開|启动|啟動|开启|開啟|运行|運行|删|刪|卸|收起|关|關|退出|显示|顯示/i;
/** Which app is meant, of those that are there. */
async function wished(text, ctx) {
  const { store: apps } = glassApps(ctx);
  // "put the score away" with it on the display: it is closed, as by "put this away" (talk/apps.mjs), and what it kept stays
  const shut = (wish) => (wish?.do === 'delete' && ctx.about?.kind === 'app' && ctx.about.id === wish.app.id && /\baway\b|收起/i.test(text) ? { do: 'close', app: wish.app } : wish);
  if (!/\p{Script=Han}/u.test(text)) {
    const wish = shut(appWish(text, apps.list(), { heard: !ctx.typed }));
    // "stop the focus tree": an app that listens for that ends what it runs, after a tap (hears.mjs). "Close" leaves it running
    return wish?.do === 'close' && /\bstop\b/i.test(text) && (await hears.match(text, ctx))?.waits ? null : wish;
  }
  // both in the same Chinese script: 喝水记录 is the app 喝水記錄
  const all = apps.list(), script = async (t) => (await ctx.script?.(t.replace(/計畫/g, '計劃'))) ?? t;
  const same = await Promise.all(all.map(async (a) => ({ ...a, name: await script(a.name), ...(a.zh ? { zh: { name: await script(a.zh.name) } } : {}) }))), wish = shut(appWish(await script(text), same, { heard: !ctx.typed }));
  const own = (a) => all.find((x) => x.id === a.id);
  return wish && { ...wish, ...(wish.app ? { app: own(wish.app) } : {}), ...(wish.apps ? { apps: wish.apps.map(own) } : {}) };
}

const glassapps = {
  name: 'app', group: 'apps',
  says: (ctx) => {
    const all = glassApps(ctx).store.list(), app = all.find((a) => !a.included && !a.broken) ?? all.find((a) => !a.uses?.length && !a.broken);   // one that works before anything is connected
    return app ? [
      { en: `Open ${app.name}`, zh: `打开${app.zh?.name ?? app.name}`, command: true, about: { en: app.about || 'One of your apps.', zh: app.zh?.about || '你的一个应用。' } },
      { en: 'Show my apps', zh: '我有哪些应用', command: true, about: { en: 'Your apps for the glasses, to open with a tap.', zh: '眼镜上的应用，轻点就打开。' } },
    ] : [];
  },
  async match(text, ctx) {
    if (!NAMES_ONE.test(text)) return null;
    const wish = await wished(text, ctx);
    if (wish && wish.do !== 'none') return wish;
    // "open Mind Reader" after it was put away: where to bring it back, and not a guess of the AI
    const { store: apps } = glassApps(ctx), away = apps.putAway().map((id) => { try { return apps.get(id, []); } catch { return null; } }).filter(Boolean);
    const gone = away.length ? appWish(simplifiedNow(text), away) : null;
    return gone?.do === 'open' ? { do: 'away', gone: gone.app } : wish;
  },
  async run(asked, ctx) {
    const { store: apps, runner: run } = glassApps(ctx), zh = ctx.zh;
    // switched off for the assistant: saying so neither opens nor deletes it (the list of apps, and a tap there, are by hand)
    if (asked.do === 'away') {
      const { name } = await inWords(asked.gone, ctx.lang, ctx.script);
      return { reply: zh ? `你把“${name}”收起来了。想用它，请在电脑上打开“应用”，按最下面的“找回收起来的应用”。` : `You put "${name}" away. To have it back, open Apps on the computer and press "Bring back the ones you put away", at the end.` };
    }
    if (asked.app && asked.do !== 'close' && appOff(ctx, asked.app)) return offSaid(ctx, appOff(ctx, asked.app));
    if (asked.do === 'several') {
      const on = asked.apps.filter((a) => !appOff(ctx, a));
      if (!on.length) return offSaid(ctx, appOff(ctx, asked.apps[0]));
      asked = { ...asked, apps: on };
    }
    if (asked.app) asked = { ...asked, app: await inWords(asked.app, ctx.lang, ctx.script) };
    if (asked.do === 'open') {
      used(asked.app.id);
      if (ctx.tools !== false && !ctx.desk) subject(ctx, asked.app.id);
      const { app, view } = await run.open(asked.app.id, { lang: ctx.lang, hour12: ctx.hour12, ctx: lasting(ctx, ctx.lang) });
      const hint = ctx.tools !== false && !view.closed ? howTo(apps, asked.app.id, ctx.lang) : '';
      return { reply: view.closed ? asked.app.name : view.lines.join('\n'), tool: { kind: 'app', do: 'run', app, view: hint ? { ...view, hint } : view } };
    }
    if (asked.do === 'delete') {
      const ticket = crypto.randomBytes(9).toString('base64url');
      for (const [t, v] of deletions) if (v.until < Date.now()) deletions.delete(t);
      deletions.set(ticket, { id: asked.app.id, until: Date.now() + 5 * 60000 });
      return { reply: zh ? `要${asked.app.included ? `把“${asked.app.name}”收起来` : `删除“${asked.app.name}”`}吗？请在眼镜上轻点。` : `${asked.app.included ? `Put "${asked.app.name}" away` : `Delete "${asked.app.name}"`}? Tap on the glasses to do it.`, tool: { kind: 'app', do: 'delete', ticket, name: asked.app.name, included: asked.app.included } };
    }
    if (asked.do === 'close') {
      for (const s of run.openNow()) if (s.app === asked.app.id) run.close(s.session);
      if (together.of(asked.app.id)) together.end();           // said, not a new version: it ends at once
      if (run.runsOn(asked.app.id)) return { reply: zh ? `“${asked.app.name}”已关闭，但它的提醒还会来。要停止，请打开这个应用。` : `${asked.app.name} is closed, but its reminder still comes. To stop that, open the app.` };
      return { reply: zh ? `“${asked.app.name}”已关闭。` : `${asked.app.name} is closed.` };
    }
    if (asked.do === 'several' && asked.what === 'part') {                  // a tap in the list of apps opens: what to delete is chosen on a card, and then asked about
      const offers = await Promise.all((await listed(asked.apps, ctx)).map(async ({ name }) => ({ say: zh ? `删除应用${name}` : `Delete the app ${name}`, label: await ctx.script(zh ? `删除应用“${name}”` : `Delete "${name}"`) })));
      const which = offers.length > 1, lines = offers.map((o) => `“${o.say}”`);
      const reply = !which ? meantLine(zh ? '删' : '', offers) : zh ? `要哪一个？现在还什么都没做。请说${lines.join('，或')}。` : `Which one? Nothing is done yet. Say ${lines.join(', or ')}.`;
      return { reply: await ctx.script(reply), tool: { kind: 'meant', do: 'show', ...(which ? { which } : {}), lang: ctx.lang, offers } };
    }
    if (asked.do === 'several') {
      const note = asked.what === 'delete' ? (zh ? '有几个应用同名。请在电脑上的“应用”里删除。' : 'Two have that name. Delete under Apps.') : asked.what === 'near' ? (zh ? '是这个吗？' : 'Did you mean this?') : (zh ? '有几个应用同名：' : 'Which one?');
      return { reply: note, tool: { kind: 'app', do: 'list', note: (await ctx.script?.(note)) ?? note, apps: await listed(asked.apps, ctx) } };
    }
    const all = await listed(apps.list(), ctx), said = asked.do === 'none' ? (zh ? `没有叫“${asked.said}”的应用。` : `There is no app called "${asked.said}".`) : '';
    const none = said && ((await ctx.script?.(said)) ?? said);      // the glasses show the note as it is: in the wearer's script
    if (!all.length) return { reply: `${none ? `${none}\n` : ''}${zh ? '你还没有应用。' : 'You have no apps yet.'}` };
    return { reply: `${none ? `${none}\n` : ''}${all.map((a) => a.name).join('\n')}`, tool: { kind: 'app', do: 'list', note: none, apps: all } };
  },
  held: (ctx) => {
    const { store: apps, runner: run } = glassApps(ctx), n = apps.list().filter((a) => apps.keptSize(a.id)).length, r = run.reminders().length;
    return n || r ? { en: [n ? `What ${n} of your apps ${n === 1 ? 'has' : 'have'} kept. On the computer: Apps.` : '', r ? `${r} ${r === 1 ? 'reminder' : 'reminders'} from your apps.` : ''].filter(Boolean).join(' '), zh: [n ? `你的 ${n} 个应用保存的内容。在电脑上的“应用”里查看。` : '', r ? `应用设的 ${r} 个提醒。` : ''].join(''),
      ...(n ? { few: { en: `what ${n} ${n === 1 ? 'app has' : 'apps have'} kept`, zh: `${n} 个应用保存的内容`, at: 'Apps' } } : {}) } : null;
  },

  /** The page asks for this too, but only after the answer, and that can get lost. */
  forget(why) { if (why === 'everything') { opened.clear(); runner?.forgetReminders(); } },

  phone: {
    'POST app-open': async (ctx, { body }) => {
      const { runner: run } = glassApps(ctx), { id, lang, hour12, zone, asked } = need(body), l = langOf(lang);
      used(String(id));
      subject(ctx, String(id));
      together.opened(String(id)); together.back(String(id));
      const got = await run.open(String(id), { lang: l, hour12, asked, ctx: lasting(Object.assign(ctx, { zone: String(zone ?? '').slice(0, 64) }), l) });
      const hint = got?.view && !got.view.closed ? howTo(glassApps(ctx).store, String(id), l) : '';
      return hint ? { ...got, view: { ...got.view, hint } } : got;
    },
    'GET app-look': async (ctx, { query }) => {
      const { runner: run } = glassApps(ctx), app = run.openNow().find((o) => o.session === query.get('s'))?.app;
      if (app) together.back(app);                                             // it is on the display
      return run.look(query.get('s'), query.get('n'), lasting(ctx, langOf(query.get('lang'))), ctx.cancel);
    },
    'POST app-touch': async (ctx, { body }) => { const b = need(body); together.back(glassApps(ctx).runner.openNow().find((o) => o.session === b.s)?.app); return glassApps(ctx).runner.touch(b.s, b, lasting(ctx, langOf(b.lang))); },
    'POST app-sound': async (ctx, { body }) => {
      const b = need(body), sound = typeof b.sound === 'string' && b.sound ? Buffer.from(b.sound, 'base64') : null;
      if (sound && sound.length > MOST_SOUND) throw Object.assign(new Error('That recording is longer than 30 seconds.'), { status: 413 });
      return glassApps(ctx).runner.sound(b.s, { hear: b.hear, sound, words: b.words, why: b.why }, lasting(ctx, langOf(b.lang)));
    },
    // closed by the person: it is not the subject any more (a new version opens again at once, and that is no close)
    'POST app-close': async (ctx, { body }) => {
      const { runner: run } = glassApps(ctx), s = need(body).s, app = run.openNow().find((o) => o.session === s)?.app;
      const answer = await run.close(s);
      // a new version opens before the old screen is closed: the app is closed only when no screen of it is left
      if (app && !run.openNow().some((o) => o.app === app)) together.closed(app);
      return answer;
    },
    'GET app-reminders': async (ctx) => ({ reminders: glassApps(ctx).runner.reminders().map((r) => ({ ...r, in: r.at - Date.now() })), home: await glassApps(ctx).runner.home(ctx) }),
    'POST app-due': async (ctx, { body }) => glassApps(ctx).runner.due(need(body).id, ctx),
    'POST app-forget': async (ctx) => { glassApps(ctx).runner.forgetReminders(); return {}; },         // "forget everything"; what apps keep has its own button
    'POST app-delete': async (ctx, { body }) => {
      const { ticket } = need(body), d = deletions.get(ticket), { store: apps, runner: run } = glassApps(ctx);
      if (!d || d.until < Date.now()) { deletions.delete(ticket); return { gone: true }; }
      apps.remove(d.id); run.drop(d.id); dropHeard(d.id); deletions.delete(ticket);          // it can refuse: then nothing is lost, and the tap can be made again
      return { ok: true };
    },
  },
  pc: {
    'GET glassapps': async (ctx) => {
      const { store: apps, runner: run } = glassApps(ctx);
      return {
        putAway: apps.putAway().length,
        apps: apps.list().map((a) => ({ id: a.id, name: a.name, about: a.about, included: a.included, canUndo: a.canUndo, broken: Boolean(a.broken), updated: a.updated, kept: apps.keptSize(a.id), fault: run.fault(a.id), allowed: apps.mayUse(a.id) })),
      };
    },
    'POST glassapp-delete': async (ctx, { body }) => { const { store: apps, runner: run } = glassApps(ctx), id = need(body).id; apps.remove(id); run.drop(id); dropHeard(id); return {}; },
    'POST glassapp-forget': async (ctx, { body }) => { const { store: apps, runner: run } = glassApps(ctx), id = need(body).id; apps.get(id); run.drop(id, { anew: true }); dropHeard(id); apps.forgetKept(id); return {}; },
    'POST glassapp-deny': async (ctx, { body }) => {
      const { store: apps, runner: run } = glassApps(ctx), { id, connector } = need(body), a = apps.allowed(id);
      apps.get(id); run.drop(id, { anew: true }); dropHeard(id); apps.allow(id, { ...a, from: [...(a.from ?? []), ...a.yes], yes: a.yes.filter((y) => y.connector !== connector) });   // a yes from before `from` was written counts too
      return {};
    },
    'POST glassapps-back': async (ctx) => { glassApps(ctx).store.bringBack(); return {}; },
  },
};

/** How many reminders apps have set: "forget everything" takes them. */
export const appReminderCount = () => runner?.reminderCount() ?? 0;

export default glassapps;

/** The name of an app is said in full: asked before the features that would take the word "timer" in "open the Tea Timer"
 *  for theirs. A name of one plain word ("Timer") wins only after "open", so that "show the timer" stays the timer. */
export const byName = {
  name: 'app',
  async match(text, ctx) {
    const asked = await glassapps.match(text, { ...ctx, typed: true });      // typed: to the letter, no near names
    // "delete the app Tea Timer" is the app too, not the timer called tea: the word "app" says so
    if (asked?.do === 'delete' && /\bapp\b|应用|應用|小程/i.test(text)) return asked;
    if (asked?.do !== 'open' && !(asked?.do === 'several' && asked.what === 'open')) return null;
    const { name } = asked.app ?? asked.apps[0], one = !/\p{Script=Han}/u.test(name) && !/[\s-]/.test(name.trim());
    return one && !/\b(?:open|launch|app)\b/i.test(text) ? null : asked;
  },
  run: (asked, ctx) => glassapps.run(asked, ctx),
};
