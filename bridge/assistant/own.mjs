// Our own tools for the assistant. Nothing is done here a second time: a sentence goes to the feature that
// already understands it (features/), one part at a time. RULES are those features; PHRASES are more ways to
// say the same, each with the sentence (`as`) that its feature takes. A phrase whose `as` no rule takes is a
// fault that a check finds.
import basics, { toolRequest } from '../features/basics.mjs';
import sure from '../features/sure.mjs';
import kept, { keptRequest } from '../features/kept.mjs';
import papers from '../features/papers.mjs';
import stepsFeature, { stepsRequest } from '../features/steps.mjs';
import { glassApps, byName } from '../features/glassapps.mjs';
import { isNamed } from './apps.mjs';
import { fits, fill, plain } from './phrases.mjs';

const TIMERS = { id: 'own:timers', kind: 'own', name: 'Timers', zh: '计时' }, LISTS = { id: 'own:lists', kind: 'own', name: 'Checklists', zh: '清单' };
const NOTES = { id: 'own:notes', kind: 'own', name: 'Notes', zh: '笔记' }, PAPERS = { id: 'own:papers', kind: 'own', name: 'Papers', zh: '文件' }, PLAIN = { id: 'own:sums', kind: 'own', name: 'CanUEven', zh: 'CanUEven' };

/** "open my push-up app" is the app Push-ups: said a little otherwise, but to be opened and an app. */
function openOf(text, ctx) {
  const m = /^(?:open|launch|show|start) (?:the |my )?(.{1,40}?)( app)?$/i.exec(plain(text)) ?? /^(?:打开|打開)(?:我的)?(.{1,20}?)(应用|應用)?$/u.exec(plain(text));
  const app = m && isNamed(m[1], glassApps(ctx).store.list().filter((a) => !a.broken));
  return app && (m[2] || /^(?:open|launch|打)/i.test(plain(text))) ? { do: 'open', app } : null;
}

/** [{ of, looks, match(text, ctx) -> asked | null, run(asked, ctx) }]: asked in this order; the first that takes a part has it. match has no lasting effect. */
export const RULES = [
  { of: (asked) => ({ id: `app:${(asked.app ?? asked.apps?.[0])?.id}`, kind: 'app', name: asked.app?.name ?? '', zh: asked.app?.zh?.name ?? '' }), opens: true, match: async (t, ctx) => await byName.match(t, ctx) ?? openOf(t, ctx), run: (a, ctx) => byName.run(a, ctx) },
  { of: () => TIMERS, match: (t) => { const a = toolRequest(t); return a?.kind === 'timer' ? a : null; }, run: (a, ctx) => basics.run(a, ctx) },
  // a list to write needs the model and the whole display: that stays an order of its own
  { of: () => LISTS, match: (t) => { const a = toolRequest(t); return a?.kind === 'list' && ['start', 'add', 'show'].includes(a.do) ? a : null; }, run: (a, ctx) => basics.run(a, ctx) },
  { of: () => TIMERS, opens: true, match: (t) => { const a = stepsRequest(t); return a?.kind === 'focus' && a.do === 'start' ? a : null; }, run: (a, ctx) => stepsFeature.run(a, ctx) },
  { of: () => PLAIN, looks: true, match: (t, ctx) => sure.match(t, ctx), run: (a, ctx) => sure.run(a, ctx) },
  { of: () => NOTES, looks: true, match: async (t, ctx) => (['keep', 'show', 'all'].includes(keptRequest(t)?.do) ? kept.match(t, ctx) : null), run: (a, ctx) => kept.run(a, ctx) },
  { of: () => PAPERS, looks: true, match: async (t, ctx) => (/\bpapers?\b|文件/iu.test(t) ? papers.match(t, ctx) : null), run: (a, ctx) => papers.run(a, ctx) },
];

/** More ways to say it: { of, looks?, en: [[phrase, as]], zh: [[phrase, as]] }. */
export const PHRASES = [
  { of: TIMERS, en: [['give me {number} minutes for {text}', 'set a {text} timer for {number} minutes'], ['give me {number} minutes', 'set a timer for {number} minutes'], ['start [a] {number} minute timer', 'set a timer for {number} minutes']],
    zh: [['给我{number}分钟(做|写){text}', '{number}分钟{text}计时'], ['给我{number}分钟', '{number}分钟计时']] },
];

/** The step that our own tools offer for one part of an order, by rule. whole: it is the whole sentence, and the features themselves have passed on it. */
export async function byRule(part, ctx, may, { whole = false } = {}) {
  const said = plain(part), texts = whole ? [] : [part.trim(), said];
  for (const p of PHRASES) {
    const lang = ctx.zh ? 'zh' : 'en', got = await fits(part, p[lang].map(([say]) => say), lang, ctx.script);
    if (got) { const as = p[lang].find(([say]) => say === got.say)[1]; texts.push(fill(as, got.values, lang)); }
  }
  for (const text of new Set(texts.filter(Boolean))) for (const rule of RULES) {
    const c = { ...ctx, text, aside: true, talk: () => [], keepInTalk() {}, typed: true }, asked = await rule.match(text, c);
    if (!asked) continue;
    const of = rule.of(asked);
    if (!may(of.id)) return null;
    return { of, looks: Boolean(rule.looks), opens: Boolean(rule.opens), shownOnly: of.id === 'own:notes', go: () => rule.run(asked, c) };
  }
  return null;
}
/** What of our own stands on the menu for the model: phrases that take() turns into a step. */
export const deeds = () => PHRASES.flatMap((p) => ['en', 'zh'].flatMap((lang) => p[lang].map(([say]) => ({ of: p.of, say, lang, looks: Boolean(p.looks) }))));
export const theApps = (ctx) => glassApps(ctx);
