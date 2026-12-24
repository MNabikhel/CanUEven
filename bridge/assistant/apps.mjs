// Apps for the assistant. An app says once what it hears (`hears` in about.json) and does it in said()
// (glassapps/api.md); runner.say runs that in the locked box and holds every change back.
//
// An app whose code a model wrote gets words only when the person names it in that very sentence, or when it is on
// the display. Never because one of its phrases happens to fit, and never because a model chose it: which apps are
// named is worked out once, from the person's own sentence, before any model is asked (namedApps).
import { glassApps, soundOf, lasting } from '../features/glassapps.mjs';
import { mayHear, hearsOf, whatFits } from '../glassapps/hears.mjs';
import { HAN, plain } from './phrases.mjs';
import { near, mayTellApps } from './allowed.mjs';
import { HOME, unclear, lineFor } from '../features/home-or-timer.mjs';

const ofApp = (a) => ({ id: `app:${a.id}`, kind: 'app', name: a.name, zh: a.zh?.name ?? '' });
const read = new WeakMap();                // may -> the apps, read once for a question: it is asked for them several times
/** May the assistant use this app now: switched on, and not one that works with something that is switched off. */
export function usable(ctx, may) {
  let apps = read.get(may);
  if (!apps) {
    const { store } = glassApps(ctx);
    read.set(may, apps = store.list().filter((a) => !a.broken && may(`app:${a.id}`) && !store.allowed(a.id).yes.some((y) => !may(`service:${y.connector}`))));
  }
  return apps;
}
/** The app that a part of a sentence names, and the rest: "add ten to Push-ups", "in Water, one more glass". */
export function namedIn(part, apps) {
  const s = plain(part), zh = HAN.test(s);
  const shapes = zh ? [/^(?:在|用|到)?[“"「]?(.{1,20}?)[”"」]?(?:应用|應用)?(?:里|裡|中|上)[，,]?\s*(.+)$/u, /^(.+?)(?:到|在)[“"「]?(.{1,20}?)[”"」]?(?:应用|應用)?(?:里|裡|中|上)?$/u]
    : [/^(?:in|on|with|using|tell|ask)\s+(?:the |my )?(.{1,40}?)(?: app)?(?:\s*[,:]\s*|\s+(?:to|that|if)\s+)(.+)$/i, /^(.+?)\s+(?:to|in|on|into|from|with)\s+(?:the |my )?(.{1,40}?)(?: app)?$/i];
  for (const [i, shape] of shapes.entries()) {
    const m = shape.exec(s);
    if (!m) continue;
    const said = i ? m[2] : m[1], app = isNamed(said, apps), rest = i ? m[1] : m[2];
    if (app) return { app, rest: rest.trim(), sure: unmistakable(s, said, !i) };
  }
  return null;
}
/** A name that is also an everyday word ("Water", "Today", 水, 茶) is said of an app only when the sentence shows it:
 *  "my Water app", "tell Water to ...", "in Water, ...". Else "I had aspirin with water" would hand that app the sentence. */
function unmistakable(s, said, leads) {
  const at = s.indexOf(said), around = s.slice(Math.max(0, at - 4), at + said.length + 4);
  if (HAN.test(said)) return [...said].length > 2 || /应用|應用|[“”"「」]/u.test(around) || (leads && /^(?:在|用)/u.test(s) && /^(?:里|裡|中)[，,]/u.test(s.slice(at + said.length)));
  if (/[\s-]/.test(said.trim()) || /\bapp\b|[“”"]/i.test(around) || /\bmy\s+$/i.test(s.slice(0, at))) return true;
  return leads && (/^(?:tell|ask)\b/i.test(s) || /^\s*[,:]/.test(s.slice(at + said.length)));
}
const loose = (n) => soundOf(n).replace(/s$/, '');
export const isNamed = (said, apps) => apps.find((a) => [a.name, a.zh?.name].filter(Boolean).some((n) => loose(n) && loose(n) === loose(said))) ?? null;

/** The ids of the apps that a person's own sentence speaks of as an app: "open Water", "my Water app", "“Water”", "in Water, ...",
 *  "... to Water". The word alone is not enough: "a water break" names no app. parts: the sentence, and the parts it was taken apart into. */
export function namedApps(parts, apps) {
  const ids = new Set(), take = (name) => { const app = name && isNamed(name, apps); if (app) ids.add(app.id); };
  if (!apps.length) return ids;
  for (const part of parts) {
    const s = plain(part);
    const at = namedIn(s, apps); if (at?.sure) ids.add(at.app.id);
    take(/^(?:open|launch|start|show|打开|打開|启动|啟動)\s*(?:the |my |我的)?(.{1,40}?)(?:\s+app|应用|應用)?$/iu.exec(s)?.[1]);
    for (const m of s.matchAll(/[“"「『]([^“”"「」『』]{1,40})[”"」』]/gu)) take(m[1]);
    for (const m of s.matchAll(/([^,.;:!?，。；：！？]{1,60}?)(?:\s+app\b|应用|應用)/giu)) {
      if (HAN.test(m[1])) { const all = [...m[1]]; for (let n = 1; n <= Math.min(12, all.length); n++) take(all.slice(-n).join('')); }
      else { const all = m[1].trim().split(/\s+/); for (let n = 1; n <= Math.min(5, all.length); n++) take(all.slice(-n).join(' ')); }
    }
  }
  return ids;
}

/** The steps that apps offer for one part: [{ of, go }]. app: only this one. named: the ids from namedApps. words: these are the
 *  person's own words, and not a sentence that was put together from what a model chose. onDisplay: the id of the one that is open. */
export async function byApp(part, ctx, { may, app = null, named: ids = new Set(), words: own = true, onDisplay = '' }) {
  const { runner } = glassApps(ctx), all = usable(ctx, may), isNamedApp = (a) => ids.has(a.id) || a.id === onDisplay;
  let asked = app ? [{ app, text: part, named: isNamedApp(app) }] : [];
  if (!app) {
    const named = own ? namedIn(part, all.filter((a) => ids.has(a.id))) : null;
    if (named) asked = [{ app: named.app, text: named.rest, named: true }, { app: named.app, text: plain(part), named: true }];
    asked.push(...all.filter((a) => mayHear(a, { named: isNamedApp(a) })).map((a) => ({ app: a, text: plain(part), named: isNamedApp(a) })));
  }
  const out = [], seen = new Set();
  for (const x of asked) {
    if (seen.has(x.app.id)) continue;
    const fit = await whatFits(x.text, x.app, { script: ctx.script, named: x.named });
    if (!fit) continue;
    // a thing and how long it takes, with Home By closed: not written into it unasked (features/home-or-timer.mjs)
    if (x.app.id === HOME && !x.named && onDisplay !== HOME && may('own:timers') && unclear(part, fit)) continue;
    seen.add(x.app.id);
    out.push(step(x.app, fit, ctx, runner, x.named));
  }
  return out;
}
/** A part that byApp keeps out of Home By: the line that says which two things it may be, or ''. */
export async function eitherWay(part, ctx, may) {
  const app = usable(ctx, may).find((a) => a.id === HOME), text = plain(part), fit = app && await whatFits(text, app, { script: ctx.script });
  return fit && may('own:timers') && unclear(text, fit) ? lineFor({ text, fit, app, runner: glassApps(ctx).runner }, ctx) : '';
}
function step(app, { words, found }, ctx, runner, named) {
  return { of: ofApp(app), app, named, about: found.name ?? found.text ?? '', looks: found.ask, async go() {
    let slow = false;
    const it = await runner.say(app.id, words, found, { lang: ctx.lang, hour12: ctx.hour12, ctx: lasting(ctx, ctx.lang), named, slow: () => { slow = true; } });
    if (!it && slow) throw Object.assign(new Error('slow'), { code: 'slow' });
    if (!it) return null;
    const text = unheaded(it.said || it.view.picture?.words || it.view.lines.slice(0, -1).filter(Boolean).join('\n'), app);
    return { reply: text, looked: looked(ctx, app), ...(it.sealed || !it.changes ? {} : { less: it.less === true, commit: () => it.commit(ctx), undo: () => it.undo(ctx) }) };
  } };
}
/** The card puts the app's name before its lines: a screen that begins with that name as its heading says it once. */
function unheaded(text, app) {
  const [first, ...rest] = text.split('\n'), more = rest.join('\n').trim();
  return more && isNamed(first.trim(), [app]) ? more : text;
}
const looked = (ctx, app) => { const { store } = glassApps(ctx); return store.allowed(app.id).looked || store.stays(app.id) || store.knowsWork(app.id); };
/** The phrases of the apps for the menu. For a cloud model without the tick: none. One that heard anything of Work IQ is never named to one. */
export function deeds(ctx, may, ids) {
  const { store } = glassApps(ctx), away = !near(ctx.cfg) || ctx.cfg?.builder?.questionsHere === false;
  if (!mayTellApps(ctx.cfg, ctx.folder)) return [];
  const all = usable(ctx, may).filter((a) => !(away && (store.stays(a.id) || store.knowsWork(a.id))));
  return all.flatMap((a) => { const named = ids.has(a.id); return hearsOf(a, { named }).map((l) => ({ of: ofApp(a), app: a, named, say: l.say, lang: l.lang, looks: l.ask })); });
}
export { ofApp };
