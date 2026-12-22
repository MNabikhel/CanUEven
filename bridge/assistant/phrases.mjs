// Phrases with gaps: "I [just] (watered|fed) {text}". The one shape in which everything the assistant can use
// says what it hears: the field `hears` of an app and our own tools (own.mjs). Reading a phrase and fitting a
// sentence to it is glassapps/hears.mjs; here is only what the assistant needs around it.
import { whatFits, sentenceOf } from '../glassapps/hears.mjs';

export const HAN = /\p{Script=Han}/u;
const LEAD = /^(?:(?:and|then|also|but|so|now|hey|ok|okay|please|can you|could you|would you|will you|i want you to|i'd like you to|let's)[\s,]+)*/i;
const ZH_LEAD = /^(?:(?:请|請|麻烦|麻煩|帮我|幫我|然后|然後|并且|並且|还有|還有|顺便|順便|再)\s*)+/u;
/** Without the joining and polite words before it and the end mark. */
export function plain(text) {
  const s = String(text ?? '').normalize('NFC').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim().replace(/[.!。！…\s]+$/u, '');
  return (HAN.test(s) ? s.replace(ZH_LEAD, '') : s.replace(LEAD, '')).replace(/[\s,]+(?:please|thanks|thank you)(?=\??$)/i, '').trim();
}
let turned = null;
/** Traditional characters as simplified ones, for comparing only. */
export async function simple(text) {
  const s = String(text ?? '');
  if (!HAN.test(s)) return s;
  try { turned ??= (await import('opencc-js')).Converter({ from: 't', to: 'cn' }); } catch { turned = (t) => t; }
  return turned(s);
}
export const gapsOf = (say) => [...String(say).matchAll(/\{(text|name|number)\}/g)].map((m) => m[1]);
/** The first of these phrases that the sentence fits: { say, values }, or null. */
export async function fits(text, says, lang, script) {
  const got = await whatFits(plain(text), { included: true, hears: { [lang]: says.map((say) => ({ say, ask: true })) } }, { script });
  return got && { say: got.found.say, values: Object.fromEntries(gapsOf(got.found.say).filter((g) => got.found[g] !== undefined).map((g) => [g, got.found[g]])) };
}
/** The shortest sentence for a phrase with its gaps filled, or '' when one is missing. */
export const fill = (say, values, lang) => sentenceOf({ say, lang }, values);
/** For the menu: every choice at its first word, the gaps left open: "I watered {text}". */
export const shown = (say) => String(say).replace(/\[[^\]]*\]/g, ' ').replace(/\(([^|)]*)[^)]*\)/g, '$1').replace(/\s+/g, ' ').trim();
const EVERY = new Set('i me my mine you your it its the a an to of in on at for with from and or is are was were be do does did have has had what when where who which how much many just this that up out'.split(' '));
/** The words of a phrase that tell it from others. */
export const telling = (say) => String(say).replace(/\{\w+\}/g, ' ').toLowerCase().match(/\p{Script=Han}+|[\p{L}\p{N}']+/gu)?.filter((w) => !EVERY.has(w)) ?? [];
