// "Put milk on my list and give me ten minutes for the pasta": the assistant (bridge/assistant/) as features.
// (and a third, for a question that looks everywhere, before the notes.)
// The first is asked early, and only takes a sentence with several orders in it when it surely understands each one.
// The second is asked last, before the model: for what no feature for one order wanted.
import { planEarly, planWide, planLate, run, undo, seen, forget } from '../assistant/index.mjs';
import { planNamed } from '../assistant/services.mjs';
import { rows, setUse, setCloudApps } from '../assistant/allowed.mjs';
import { words } from '../assistant/say.mjs';
import { glassApps, lasting } from './glassapps.mjs';

const BACK = /^(?:please )?(?:undo|undo (?:that|this|it)|take (?:that|it|this) back|no,? undo that)(?: please)?[.!]*$|^(?:撤销|撤銷|撤回|取消刚才的|取消剛才的)[。！]*$/iu;
const cloudOf = (ctx) => (ctx.cfg.provider.cloud ? ctx.cfg.provider.name : '');
const list = (ctx) => rows({ folder: ctx.folder, apps: glassApps(ctx).store.list(), cloud: cloudOf(ctx) });

export const several = {
  name: 'assistant', quiet: true, talks: true,                              // talks: talk.mjs does not ask it for half a sentence
  /** "Undo that" while a result is on the display means that result, and not the last change of an app's code. */
  onDisplay: (text, ctx) => ctx.about?.kind === 'did' && BACK.test(text.trim()),
  match: async (text, ctx) => (ctx.about?.kind === 'did' && BACK.test(text.trim()) ? { back: String(ctx.about.id ?? '') } : await planEarly(text, ctx) ?? planNamed(text, ctx)),
  async run(plan, ctx) {
    if (plan.back === undefined) { const { reply, tool } = await run(plan, ctx); return { reply, ...(ctx.tools && tool ? { tool } : {}) }; }
    const { ok, own } = await undo(plan.back, lasting(ctx, ctx.lang)), say = words(ctx);
    return { reply: ok ? say.undone : own ? say.partBack : say.tooLate, ...(ctx.tools ? { tool: { kind: 'did', do: 'undone', id: plan.back } } : {}) };
  },
  forget,
  phone: {
    /** A swipe up on the result. What the page itself started (a timer, lines of a list) it takes back itself. */
    'POST did-undo': (ctx, { body }) => undo(String(body?.id ?? ''), ctx),
    'POST did-seen': (ctx, { body }) => { seen(String(body?.id ?? '')); return {}; },
  },
  pc: {
    'GET assistant-may': (ctx) => list(ctx),
    'POST assistant-may': (ctx, { body }) => {
      if (typeof body?.cloudApps === 'boolean') setCloudApps(ctx.folder, body.cloudApps ? cloudOf(ctx) : '');
      else setUse(ctx.folder, String(body?.id ?? ''), body?.on === true);
      return list(ctx);
    },
  },
};
export const everywhere = { name: 'assistant', quiet: true, talks: true, match: planWide, run: several.run };
export default { name: 'assistant', quiet: true, talks: true, match: planLate, run: several.run };
