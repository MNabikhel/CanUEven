// What is switched off under "What the assistant may use" (assistant/allowed.mjs) is left alone by everything that is
// said or typed, a direct order too: not read, recorded, changed or started. The answer is one sentence that never says
// what is in there. What a person opens by hand is not the assistant. One thing goes on: a timer that runs can be stopped.
import { mayUse, OWN } from '../assistant/allowed.mjs';

export const OFF = {
  en: (n) => `${n} is switched off for the assistant. You can switch it on in Settings on the computer, under "What the assistant may use".`,
  zh: (n) => `“${n}”已对助手关闭。可以在电脑上的“设置”里，在“助手可以使用的内容”中打开。`,
};
export const isOff = (ctx, id) => Boolean(ctx?.folder) && !mayUse(ctx.folder)(id);
/** Each of these is { en, zh }, the name of what is off, or null. */
export const ownOff = (ctx, id) => (isOff(ctx, id) ? OWN.find((o) => o.id === id) : null);
export const appOff = (ctx, app) => (isOff(ctx, `app:${app.id}`) ? { en: app.name, zh: app.zh?.name ?? app.name } : null);
/** For something that runs on the glasses ({ kind, do }): the switch of the timers is that of focus and breathing too. */
export function toolOff(ctx, tool) {
  if (tool?.kind === 'list') return ownOff(ctx, 'own:lists');
  return ['timer', 'focus', 'breathe'].includes(tool?.kind) && tool.do !== 'stop' ? ownOff(ctx, 'own:timers') : null;
}
export async function offSaid(ctx, thing) {
  return { reply: ctx.zh ? await ctx.script(OFF.zh(thing.zh)) : OFF.en(thing.en) };
}
