// "Put milk on my list and give me ten minutes for the pasta": the assistant (bridge/assistant/) as features.
// (and a third, for a question that looks everywhere, before the notes.)
// The first is asked early, and only takes a sentence with several orders in it when it surely understands each one.
// The second is asked last, before the model: for what no feature for one order wanted.
import { STOPPED_OFF } from '../builder/maker.mjs';
import { together } from '../builder/together.mjs';
import crypto from 'node:crypto';
import { isChinese } from '../lib.mjs';
import takeback, { wantsBack } from './takeback.mjs';
import { planEarly, planWide, planLate, run, undo, seen, forget } from '../assistant/index.mjs';
import { planNamed, byService } from '../assistant/services.mjs';
import { rows, setUse, mayUse } from '../assistant/allowed.mjs';
import { sightOn, setSight, whereTo } from '../assistant/sight.mjs';
import { ways } from '../assistant/split.mjs';
import { byRule } from '../assistant/own.mjs';
import { isOff, offSaid, toolOff } from './off.mjs';
import { toolRequest } from './basics.mjs';
import { words } from '../assistant/say.mjs';
import { reminderRequest } from './reminders.mjs';
import { takenBack } from '../assistant/whole.mjs';
import { glassApps, lasting } from './glassapps.mjs';

const BACK = /^(?:please )?(?:undo|undo (?:that|this|it)|take (?:that|it|this) back|no,? undo that)(?: please)?[.!]*$|^(?:撤销|撤銷|撤回|收回|复原|復原|取消刚才的|取消剛才的)[。！]*$/iu;
const backs = (text) => BACK.test(text.trim()) || wantsBack(text);           // "never mind" takes nothing back (takeback.mjs)
// cloud: the service the switch would name, or none (a model of one's own needs no switch)
const list = (ctx) => ({ ...rows({ folder: ctx.folder, apps: glassApps(ctx).store.list() }), ...(whereTo(ctx.cfg?.provider) ? { cloud: ctx.cfg.provider.name, appsSeen: sightOn(ctx.folder, ctx.cfg) } : {}) });

// "提醒我下午两点和四点喝水" is two reminders (several.mjs): never cut in two, where an app could take "四点喝水" for itself
// "cancel all my timers and my reminders" is one order: cut in two, only the timers went
const bothAtOnce = (text) => { if (!/\breminders\b|提醒/i.test(text)) return false; try { return toolRequest(text)?.both === true; } catch { return false; } };
const twoTimes = (text) => isChinese(text) && toolRequest(text)?.do === 'several';
export const several = {
  name: 'assistant', quiet: true, talks: true,                              // talks: talk.mjs does not ask it for half a sentence
  /** "Undo that" while a result is on the display means that result, and not the last change of an app's code. */
  onDisplay: (text, ctx) => ctx.about?.kind === 'did' && backs(text),
  match: async (text, ctx) => (ctx.about?.kind === 'did' && backs(text) ? { back: String(ctx.about.id ?? '') } : reminderRequest(text)?.second || twoTimes(text) || bothAtOnce(text) ? null : await planEarly(text, ctx) ?? planNamed(text, ctx)),     // two reminders, one for another day: reminders.mjs sets neither and says so
  async run(plan, ctx) {
    if (plan.back === undefined) { const { reply, tool } = await run(plan, ctx); return { reply, ...(ctx.tools && tool ? { tool } : {}) }; }
    const { ok, own, again } = await undo(plan.back, lasting(ctx, ctx.lang)), say = words(ctx);
    if (again) return { reply: await ctx.script(say.notBack), ...(ctx.tools ? { tool: { kind: 'did', do: 'again', id: plan.back } } : {}) };
    return { reply: ok ? say.undone : own ? say.partBack : say.tooLate, ...(ctx.tools ? { tool: { kind: 'did', do: 'undone', id: plan.back, ...(ok ? {} : { late: true }) } } : {}) };
  },
  forget,
  phone: {
    /** A swipe up on the result. What the page itself started (a timer, lines of a list) it takes back itself. */
    'POST did-undo': (ctx, { body }) => undo(String(body?.id ?? ''), ctx),
    'POST did-seen': (ctx, { body }) => { seen(String(body?.id ?? '')); return {}; },
    /** The tap on "Send" or "Don't" under "Send what your app holds?" (assistant/sight.mjs). Never a sentence. */
    'POST sight-send': (ctx, { body }) => ctx.sendSight(body),
  },
  pc: {
    'GET assistant-may': (ctx) => list(ctx),
    'POST assistant-may': (ctx, { body }) => {
      if (typeof body?.appsSeen === 'boolean') setSight(ctx.folder, ctx.cfg, body.appsSeen, body.company);
      else {
        const id = String(body?.id ?? '');
        setUse(ctx.folder, id, body?.on === true);
        // off means off: a change of that app under way stops too, and with all own apps off every build
        if (body?.on !== true) ctx.maker?.halt?.((job) => id === 'own:apps' || [`app:${job.id}`, `app:${job.base}`].includes(id), () => STOPPED_OFF);
        // switched off, the app being shaped is not the subject any more, also if it is switched on again at once
        if (body?.on !== true && (together.of(id.replace(/^app:/, '')) || id === 'own:apps')) together.end();
      }
      return list(ctx);
    },
  },
};
/** "... for ten minutes, no, twelve, and add milk": done as it was meant, or not at all. */
export const wholly = {
  name: 'assistant', quiet: true, talks: true,
  match: (text, ctx) => (ctx.maker?.answering?.() ? null : takenBack(text)),
  async run(plan, ctx) {
    const no = words(ctx)[plan.dont ? 'saidDont' : 'takenBack'];
    if (plan.ask) return { reply: await ctx.script(no) };
    const its = { ...ctx, text: plan.fixed };
    for (const feature of (ctx.features ?? []).filter((f) => f !== wholly)) { const asked = await feature.match?.(plan.fixed, its); if (asked) return feature.run(asked, its); }
    return { reply: await ctx.script(no) };
  },
};
// "Put rice on my list and give me ten minutes" with the timers off: what may be done is done, and the other part is
// named as not done, with the reason.
export const partOff = {
  name: 'assistant', quiet: true,
  async match(text, ctx) {
    const parts = ctx.maker?.answering?.() ? null : ways(text)[0];
    if (!parts) return null;
    const offs = [];
    for (const part of parts) offs.push(await offPart(part, ctx));
    if (!offs.some(Boolean) || offs.every(Boolean)) return null;
    const rest = parts.filter((_, i) => !offs[i]).join(ctx.zh ? '，' : ' and '), its = { ...ctx, text: rest };
    for (const feature of (ctx.features ?? []).filter((f) => ![partOff, wholly, takeback].includes(f))) {
      const asked = await feature.match?.(rest, its);
      if (asked) return { feature, asked, its, left: parts.map((part, i) => ({ part, off: offs[i] })).filter((l) => l.off) };
    }
    return null;
  },
  async run({ feature, asked, its, left }, ctx) {
    const got = await feature.run(asked, its), lines = [];
    for (const { part, off } of left) lines.push(await ctx.script(`${words(ctx).left(part.replace(/[\s,.，。]+$/u, ''))}${ctx.zh ? '' : ' '}${(await offSaid({ ...ctx, script: async (t) => t }, off)).reply}`));
    const reply = [got.reply, ...lines].filter(Boolean).join('\n'), tool = got.tool, no = lines.map((text) => ({ from: '', text, no: true }));
    if (!ctx.tools || !tool) return { ...got, reply };
    return { ...got, reply, tool: tool.kind === 'did' ? { ...tool, lines: [...tool.lines, ...no] } : { kind: 'did', id: crypto.randomUUID(), lines: no, also: [tool], next: [], open: null, undo: true } };
  },
};
export const everywhere = { name: 'assistant', quiet: true, talks: true, match: planWide, run: several.run };
// An order of several parts, or one said another way, for something that is switched off: planLate finds no way to do
// it, and the model must not be left to say that it was done. Matching by rule has no effect.
async function offAsked(text, ctx) {
  if (!text || text.length > 300) return null;
  for (const parts of [...ways(text), [text]]) {
    const got = [];
    for (const part of parts) got.push(await byRule(part, { ...ctx, text: part }, () => true, { whole: parts.length === 1 }));
    if (!got.every(Boolean)) continue;
    const off = got.find((g) => isOff(ctx, g.of.id));
    return off ? { off: off.of } : null;
  }
  return null;
}
// "Add eggs to my list and set a timer": one of the wishes is for something that is switched off. features/index.mjs asks
// this for every sentence no feature knows word for word, so that it is said, and no model is left to claim it. Nothing is done here.
export async function offPart(text, ctx) {
  if (!text || text.length > 300 || !ctx.folder) return null;
  for (const parts of [...ways(text), [text]]) {
    for (const part of parts) {
      const tool = toolRequest(part), off = tool && toolOff(ctx, tool);
      if (off) return off;
      const got = await byRule(part, { ...ctx, text: part }, () => true, { whole: parts.length === 1 });
      if (got && isOff(ctx, got.of.id)) return { en: got.of.name, zh: got.of.zh || got.of.name };
      const calendar = await calendarOff(part, ctx);
      if (calendar) return calendar;
    }
  }
  return null;
}
/** "What is on my calendar tomorrow", and the calendar is switched off: there is a step for it only with everything on. */
async function calendarOff(part, ctx) {
  if (!/calendar|日历|日曆/iu.test(part)) return null;
  const its = { ...ctx, text: part }, step = await byService(part, its, () => true);
  return step && !await byService(part, its, mayUse(ctx.folder)) ? { en: step.of.name, zh: step.of.zh || step.of.name } : null;
}
/** What a feature that takes a sentence apart answers, with the switched-off wish said. */
export function withOff(feature, off) {
  return {
    ...feature,
    async run(asked, ctx) {
      const got = await feature.run(asked, ctx), { reply: said } = await offSaid(ctx, off);
      if (asked.unclear || asked.off) return { reply: `${said}\n${await ctx.script(ctx.zh ? '什么都没有改。' : 'Nothing was changed.')}` };
      if (got.reply?.includes(said)) return got;
      const { ask, ...rest } = got, tool = got.tool?.kind === 'did' ? { ...got.tool, lines: [...got.tool.lines, { from: '', text: said, no: true }] } : got.tool;
      return { ...rest, ...(ask && !await offPart(ask, ctx) ? { ask } : {}), ...(tool ? { tool } : {}), reply: [got.reply, said].filter(Boolean).join('\n') };
    },
  };
}
export const switchedOff = { name: 'assistant', quiet: true, talks: true, run: (off, ctx) => offSaid(ctx, off) };
export default {
  name: 'assistant', quiet: true, talks: true,
  match: async (text, ctx) => await offAsked(text, ctx) ?? planLate(text, ctx),
  async run(plan, ctx) {
    if (!plan.off) return several.run(plan, ctx);
    const { reply } = await offSaid(ctx, { en: plan.off.name, zh: plan.off.zh || plan.off.name });
    return { reply: `${reply}\n${await ctx.script(ctx.zh ? '什么都没有改。' : 'Nothing was changed.')}` };
  },
};
