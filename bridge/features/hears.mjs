// "I just watered the plants", with no app open: the app that listens for such a sentence does it, shows its
// picture for a moment and goes away again (glasses/app.js). Which sentences: "hears" in the about.json of an
// app; what the app does with it: said() in its code (glassapps/api.md, "hears"). No model has a part in it.
//
// match() only looks which apps would take it. Nothing is written before run(), or, when two apps fit, before
// the tap on one of them. A sentence that takes something away (less, runner.say) is written only after a tap,
// as it is inside a longer order. What waits for a tap, and what can still be taken back, is in memory only.
import crypto from 'node:crypto';
import { appWish, glassApps, lasting } from './glassapps.mjs';
import { mayHear, whatFits } from '../glassapps/hears.mjs';
import { namedIn } from '../assistant/apps.mjs';
import { appOff, offSaid, OFF } from './off.mjs';
import { mayUse } from '../assistant/allowed.mjs';
import { namedApps } from '../assistant/apps.mjs';
import { saidAsTalk } from '../assistant/said.mjs';
import { unsaid } from '../answers.mjs';
import { phonePage } from '../lib.mjs';
import { HOME, forHome, unclear, notNow, usedToday, choices } from './home-or-timer.mjs';

const WAIT_MS = 5 * 60000, UNDO_MS = 10 * 60000, MOST_HELD = 40, AT_ONCE = 2;
const held = new Map();                    // ticket -> { it, app, again, order, timer }: again() asks the app once more
let latest = null;                         // the last sentence an app was given: { page, app, ticket }: the phone it came from, and what it changed, once it has
/** That sentence, for "No, Friday" right after it (server.mjs, ctx.noted): the note then takes the place of the one before. */
export const lastHeard = () => latest;
function hold(what, ms) {
  const ticket = crypto.randomBytes(9).toString('base64url'), timer = setTimeout(() => held.delete(ticket), ms);
  timer.unref?.();
  while (held.size >= MOST_HELD) drop(held.keys().next().value);
  held.set(ticket, { ...what, timer });
  return ticket;
}
function drop(ticket) { clearTimeout(held.get(ticket)?.timer); held.delete(ticket); }
/** What this app kept is deleted: nothing of it stays here either. */
export function dropHeard(app) { for (const [t, h] of held) if (h.app === app) drop(t); }

const need = (body) => (body && typeof body === 'object' && !Buffer.isBuffer(body) ? body : {});
const langOf = (v) => (['zh', 'zh-Hant'].includes(v) ? v : 'en');
const SAY = {
  en: { which: 'Which one?', ask: '{app}: this takes something away, so nothing is changed yet. Tap to do it.', late: 'That took too long. Say it again.', still: 'Nothing was changed in {app}. To do that, say: open {app}.', slow: '{app} took too long. Say it again.', failed: '{app} did not note that. Say it again.', notSaved: '{app}: not saved, so nothing was noted. The computer could not write the file (the disk may be full). Then say it again.' },
  zh: { which: '是哪一个？', ask: '“{app}”：这会删掉一些内容，所以还没有改动。轻点才执行。', late: '时间太久了，请再说一次。', still: '“{app}”里什么都没有改。要改，请说：打开{app}。', slow: '“{app}”花的时间太长，请再说一次。', failed: '“{app}”没有记下来。请再说一次。', notSaved: '“{app}”：没有保存，什么也没有记下。电脑写不进这个文件（磁盘可能已满）。处理好后请再说一次。' },
};

// "Done", said to the reminder of an app: a bare "OK." would sound as if it were ticked off
const DONE = /^(?:(?:ok(?:ay)?|yes|yeah|yep|oh|great|right|all right)[, ]+)*(?:(?:(?:it|that|this)(?:'s| is| was)? |i(?:'m| am) )?(?:(?:all|already|just) )*(?:done|finished|completed?|sorted|dealt with|taken care of)(?: with (?:it|that|this))?|(?:i(?:'ve| have)? )?(?:(?:just|already) )*(?:(?:did|done|finished|completed|sorted|sent|kept) (?:it|that|this)|did)|(?:mark|tick|check|cross) (?:it|that|this) (?:off|(?:as )?done))(?: (?:already|now|today))?(?:[, ]+(?:thanks|thank you))?$/i;
const ZH_DONE = /^(?:(?:好的?|嗯+|哦|是的?)[，, ]*)*我?(?:这个|這個|这件事|這件事|它)?(?:已经|已經|都|刚刚?|剛剛?|已)*(?:(?:完成|做完|搞定|弄好|弄完|做好|做到|办好|辦好|办完|辦完)[了啦]?|好了|(?:帮我|幫我)?把?(?:它|这个|這個)?(?:勾|划|劃)掉)(?:[，, ]*(?:谢谢|謝謝))?$/u;
/** Is the whole sentence that it is done? */
export function saysDone(text) {
  const s = String(text ?? '').replace(/[’‘]/g, "'").trim().replace(/[\s.!?。！？]+$/u, '');
  return DONE.test(s) || ZH_DONE.test(s);
}
/** Promises takes the one its reminder names off its list, after a tap; the other apps are not told. */
async function doneWith({ app: id, text: due }, text, ctx) {
  const { store, runner } = glassApps(ctx), app = store.list().find((a) => a.id === id && !a.broken);
  if (!app) return null;
  if (appOff(ctx, app)) return { off: app };
  const again = async () => (id === 'promises' ? runner.say(id, text, { ask: false, say: 'done', text: due }, { lang: ctx.lang, hour12: ctx.hour12, ctx: lasting(ctx, ctx.lang) }).catch(() => null) : null), it = await again();
  return it?.less ? { waits: [{ it, app: id, about: app, again, due }] } : { still: app };
}

/** Shows what would be, and does it at the tap. That tap covers only what was shown. */
async function ask(waits, it, ctx) {
  const ticket = hold({ it, app: it.app.id, again: waits.again, order: waits.order, shown: { ...waits, it } }, WAIT_MS);
  return { reply: await ctx.script(SAY[ctx.lang === 'en' ? 'en' : 'zh'].ask.replace('{app}', it.app.name)), tool: { kind: 'app', do: 'visit', lang: ctx.lang, app: it.app, view: it.view, ticket, asks: true, ...(waits.due ? { due: waits.due } : {}) } };
}

/** For "take that back" (takeback.mjs), said after a sentence an app was given: what "Up: undo" does.
 *  onlyWaiting: drop what waits for a tap and undo nothing.
 *  { nothing: true } when nothing was changed, and then nothing waits for a tap any more; { ok: false } when it can't
 *  be done; else { ok: true, app, view }. */
export async function takeHeard(ctx, onlyWaiting = false) {
  const order = latest;
  for (const [t, h] of [...held]) if (h.again && order && h.order === order) drop(t);
  if (onlyWaiting || !order?.ticket) return { nothing: true };
  const h = held.get(order.ticket), r = h && await h.it.undo(lasting(ctx, ctx.lang));
  return r?.ok ? { ok: true, app: h.it.app, view: r.view } : { ok: false };
}

/** "When did I last water the plants?" with a note that the plants need water: does an app have the answer? Asked are only the two that
 *  say no when they have none (found.known, api.md); then the note is still the better answer (kept.mjs). So is one that tells of the
 *  thing itself, "I took my pill at nine": it may be newer than what the app has. */
export async function appKnows(text, notes, ctx) {
  const { store, runner } = glassApps(ctx);
  for (const app of store.list().filter((a) => ['last-time', 'meeting-pilot'].includes(a.id) && mayHear(a) && !appOff(ctx, a))) {
    const f = await whatFits(text, app, { script: ctx.script }), it = f?.found.ask && await runner.say(app.id, f.words, { ...f.found, known: true }, { lang: ctx.lang, hour12: ctx.hour12, ctx: lasting(ctx, ctx.lang) }).catch(() => null);
    if (it && !it.sealed && !(await Promise.all(notes.map((n) => whatFits(n, app, { script: ctx.script })))).some((n) => n && !n.found.ask)) return true;
  }
  return false;
}

/** "I'm leaving at seven" is Home By's when it has a day from today, and Door Run's otherwise. */
function oneOfTheLeavers(mine, runner) {
  if (!['home-by', 'door-run'].every((id) => mine.some((w) => w.app === id))) return mine;
  const has = usedToday(runner);
  return mine.filter((w) => w.app !== (has ? 'door-run' : 'home-by')).map((w) => ({ ...w, chosen: true }));
}

/** Does what waits: { reply, tool }, the visit for the page. The app may have kept something else in between: then it is asked once more.
 *  yes: the person has tapped on what it would do. */
async function visit(waits, ctx, yes = false) {
  const zh = ctx.lang !== 'en', t = SAY[zh ? 'zh' : 'en'];
  let { it } = waits, done = null;
  if (it.less && !yes) return ask(waits, it, ctx);
  try {
    if (!it.sealed) done = await it.commit(ctx);
    if (done && !done.ok) {
      it = await waits.again();
      if (it?.less) return ask(waits, it, ctx);                            // it is not what was shown any more
      done = it && !it.sealed ? await it.commit(ctx) : null;
    }
  } catch { return { reply: await ctx.script(t.notSaved.replace('{app}', waits.it.app.name)) }; }
  if (!it || (done ? !done.ok : !it.sealed)) return { reply: await ctx.script(t.failed.replace('{app}', waits.it.app.name)) };
  const view = done?.view ?? it.view, ticket = it.changes ? hold({ it, app: it.app.id }, UNDO_MS) : '';
  if (waits.order) Object.assign(waits.order, { ticket, app: it.app.id });
  const took = waits.chosen ? await ctx.script(zh ? `交给了“${it.app.name}”。` : `${it.app.name} took it.`) : '';
  return { reply: (took ? `${took}\n` : '') + (it.said || (view.picture?.words ?? view.lines.slice(0, -1).filter(Boolean).join('\n'))), tool: { kind: 'app', do: 'visit', lang: ctx.lang, app: it.app, view, ticket, ...(it.asked && !it.sealed ? { asked: it.asked } : {}), ...(waits.due ? { due: waits.due } : {}) } };
}

export default {
  name: 'hears', group: 'apps', quiet: true,
  // the examples are for Last Time, which can be put away
  says: (ctx) => (glassApps(ctx).store.list().some((a) => a.id === 'last-time' && mayHear(a) && a.hears) ? [
    { en: 'I just watered the plants', zh: '我刚浇了花', command: true, about: { en: 'An app notes it without being opened. Swipe up to undo.', zh: '不用打开应用，它会记下来。上滑可以撤回。' } },
    { en: 'When did I last water the plants?', zh: '我上次浇花是什么时候？', command: true, about: { en: 'The app shows it for a moment. Nothing is changed.', zh: '应用会显示一会儿，不会改动什么。' } },
  ] : []),
  async match(text, ctx) {
    if (!text || text.length > 200) return null;
    // "No, I said banana" after "... the slides on Thursday": it is not known what to change
    const kept = ctx.noted?.ticket && unsaid(text) && glassApps(ctx).store.list().find((a) => a.id === ctx.noted.app);
    if (kept) return { still: kept };
    if (ctx.due && saysDone(text)) return doneWith(ctx.due, text, ctx);
    const { store, runner } = glassApps(ctx), fits = [], sentence = text;
    const all = store.list(), off = all.filter((a) => !a.broken && appOff(ctx, a));
    // "could you stop the focus tree app" is "stop Focus Tree"
    const ends = /\bstop\b/i.test(text) ? appWish(text, all, { heard: !ctx.typed }) : null;
    if (ends?.do === 'close') text = `stop ${ends.app.name}`;
    const told = forHome(text), heard = all.filter((a) => !off.includes(a)).filter(mayHear);
    if (told) {                                                        // the tap on "Add to Home By", or the same said
      if (off.some((a) => a.id === HOME)) return { off: off.find((a) => a.id === HOME) };
      const app = heard.find((a) => a.id === HOME), f = app && await whatFits(told, app, { script: ctx.script });
      if (f) fits.push({ app, ...f });
    } else {
      for (const app of heard) { const f = await whatFits(text, app, { script: ctx.script }); if (f) fits.push({ app, ...f }); }
    }
    // a thing and how long it takes, with Home By closed: a timer or a task? Nothing is done before the tap
    const home = !told && fits.find((f) => f.app.id === HOME && unclear(text, f));
    const shown = home && ctx.about?.kind === 'app' && ctx.about.app === HOME && runner.openNow().some((o) => o.app === HOME);
    if (home && !shown && !namedApps([text], heard).has(HOME)) {
      // refused, or about another time: said here, for the timers' looser rules would start one for "... yesterday"
      if (notNow(text) && fits.length === 1) return { two: { reply: await ctx.script(ctx.zh ? '什么都没有改。' : 'Nothing was changed.') } };
      if (notNow(text)) fits.splice(fits.indexOf(home), 1);
      else if (fits.length === 1 && (!ctx.folder || mayUse(ctx.folder)('own:timers'))) {
        const two = await choices({ text, fit: home, app: home.app, runner }, ctx);
        if (two) return { two };
      }
    }
    if (!fits.length) {
      // the sentence was for an app that is switched off (it says which, or the app listens for it): said, and nothing is asked of it
      const called = off.length ? namedIn(text, off) : null;
      if (called?.sure) return { off: called.app };
      for (const app of off.filter(mayHear)) if (await whatFits(text, app, { script: ctx.script })) return { off: app };
      return null;
    }
    const c = lasting(ctx, ctx.lang), waits = [];
    // "No, Friday" after "I promised Tom the slides on Thursday": this app's note from before makes way in the same write. When it cannot
    // (the app kept something else since), nothing is noted: twice in the list would be wrong, and it is said where to change it
    const { ticket, app: put } = ctx.noted ?? {}, wrong = ticket && fits.find((f) => f.app.id === put && !f.found.ask), was = async () => held.get(ticket)?.it.was(c) ?? null;
    if (wrong && await was() === null) return { still: wrong.app };
    let slow = null;                       // an app that ran out of time: the sentence was for it, and goes nowhere else
    const ask = async ({ app, words, found }) => {
      const instead = app === wrong?.app && await was();
      return instead === null ? null : runner.say(app.id, words, found, { lang: ctx.lang, hour12: ctx.hour12, ctx: c, sentence, instead: instead || null, slow: () => { slow = app; } }).catch(() => null);   // its file is held: it hears nothing
    };
    for (let i = 0; i < fits.length; i += AT_ONCE) waits.push(...await Promise.all(fits.slice(i, i + AT_ONCE).map(async (f) => ({ it: await ask(f), app: f.app.id, about: f.app, again: () => ask(f) }))));
    const fixed = wrong && !slow && waits.find((w) => w.app === put).it;
    if (wrong && !slow && !fixed?.changes && (fixed || !waits.some((w) => w.it))) return { still: wrong.app };
    const mine = oneOfTheLeavers(waits.filter((w) => w.it), runner), open = mine.filter((w) => !w.it.sealed);
    if (mine.length) return { waits: open.length ? open : mine.slice(0, 1) };
    // "put the kettle on a five minute timer" fits a line of the app that was too slow, and is a timer's: talk.mjs has it next
    return slow && !await saidAsTalk(text, ctx) ? { slow } : null;
  },
  async run({ waits, off, two, slow, still }, ctx) {
    latest = { page: phonePage() };
    if (still) return { reply: await ctx.script(SAY[ctx.zh ? 'zh' : 'en'].still.replaceAll('{app}', ctx.zh ? still.zh?.name ?? still.name : still.name)) };
    if (two) return two;
    if (slow) return { reply: await ctx.script(SAY[ctx.zh ? 'zh' : 'en'].slow.replace('{app}', ctx.zh ? slow.zh?.name ?? slow.name : slow.name)) };
    if (off) return offSaid(ctx, { en: off.name, zh: off.zh?.name ?? off.name });
    waits = waits.map((w) => ({ ...w, order: latest }));
    if (waits.length === 1) return visit(waits[0], ctx);
    const note = await ctx.script(SAY[ctx.zh ? 'zh' : 'en'].which);
    const apps = waits.map((w) => ({ id: w.app, name: w.it.app.name, about: w.it.app.about, ticket: hold(w, WAIT_MS) }));
    return { reply: `${note}\n${apps.map((a) => a.name).join('\n')}`, tool: { kind: 'app', do: 'list', note, apps } };
  },
  forget(why) { if (why !== 'idle') { latest = null; for (const t of [...held.keys()]) drop(t); } },
  phone: {
    /** The one of several apps that was tapped: { tool }, or { reply } when it can't be done any more. Asked twice: done once. */
    'POST app-said': async (ctx, { body }) => {
      const { ticket, lang } = need(body), h = held.get(ticket), l = langOf(lang), c = lasting(ctx, l);
      if (!h?.again) return { reply: await c.script(SAY[l === 'en' ? 'en' : 'zh'].late) };
      const app = glassApps(ctx).store.list().find((a) => a.id === h.app), off = app && appOff(ctx, app);      // switched off since it was asked
      if (off) return { reply: l === 'en' ? OFF.en(off.en) : await c.script(OFF.zh(off.zh)) };
      return h.visit ??= visit(h.shown ?? h, { ...c, lang: l }, Boolean(h.shown));
    },
    /** "Up: undo" under the picture: { ok, view }. Asked twice: done once, and answered the same. */
    'POST app-undo': async (ctx, { body }) => { const h = held.get(need(body).ticket); return h && !h.again ? h.it.undo(lasting(ctx, langOf(need(body).lang))) : { ok: false }; },
  },
};
