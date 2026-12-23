// "Add three hundred", "another one eighty": only a number or a measure. That is nothing to buy, so it never goes on a
// shopping list. An app, a count or a timer that is there hears its own numbers, and so does a list of numbers on the
// display; else it is asked what it is for.
import { meaning } from '../features/talk.mjs';

const WORD = '(?:\\d+(?:[.,]\\d+)?|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|point|and|a half)';
const UNIT = '(?:grams?|g|kilos?|kilograms?|kg|millilit(?:er|re)s?|ml|lit(?:er|re)s?|pounds?|lbs?|ounces?|oz|calories|kcal|steps|kilomet(?:er|re)s?|km|miles?|met(?:er|re)s?|dollars?|euros?|bucks)';
const AMOUNT = `${WORD}(?:[ -]${WORD})*(?: ?${UNIT})?`;
const BARE = new RegExp(`^(?:(?:and|now|then|oh)[, ]+)?(?:(?:add|plus)(?: another)? (${AMOUNT})|another (${AMOUNT}))(?: more)?(?: please)?[.!]?$`, 'i');
const ONE = '(?:\\d+(?:[.,]\\d+)?|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[ -](?:one|two|three|four|five|six|seven|eight|nine))?)';
const SUM = new RegExp(`^${ONE} and ${ONE}$`, 'i');
const NUMBERED = new RegExp(`^${AMOUNT}$`, 'i');

export default {
  name: 'bare',
  match(text, ctx) {
    const m = BARE.exec(String(text ?? '').trim()), amount = m?.[1] ?? m?.[2], has = ctx.has ?? [];
    // "add 15 and 8" is a sum: two numbers, where "three hundred and fifty" is one
    if (amount && SUM.test(amount)) return null;
    // "one more", "another one": the count's
    if (!amount || /^(?:one|1|a half|and)$/i.test(amount) || (ctx.about && ctx.about.kind !== 'list') || (!ctx.about && has.includes('counter'))) return null;
    if (has.includes('timer') && meaning(text, { about: ctx.about, has, timers: ctx.timers ?? [], last: ctx.last ?? null })?.tool?.kind === 'timer') return null;
    const lines = ctx.about?.items ?? [];
    if (lines.length && lines.every((l) => NUMBERED.test(String(l?.text ?? '')))) return null;
    return { amount };
  },
  run: async ({ amount }) => ({ reply: `Add ${amount} to what?` }),
};
