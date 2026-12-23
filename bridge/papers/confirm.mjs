// The last word on a sentence that would be shown to a question somebody else asked (features/captions.mjs): the model
// on this computer says whether it answers the question. Counting words (overheard.mjs) only proposes. Nothing but a
// plain yes counts: no model, another answer, a model that thinks too long or fails, and the question stands alone.

export const CONFIRM_MS = 6000;             // for all the sentences of one question together
// the examples matter: without them a small model (tried: a 3 billion one) refuses most right sentences. They are made up.
const RULES = 'You check whether a sentence answers a question that somebody was just asked. The question was heard aloud, so words of it may be wrong. Reply with one word: YES or NO.\n'
  + 'YES: the sentence gives the thing asked for, even in other words.\n'
  + 'NO: it is about another person, thing, time or case, or it does not give what is asked for, or you are not certain.\n'
  + 'Examples:\n'
  + 'Sentence: Visitors must leave the building by 8 pm. Question: How late can guests stay? YES\n'
  + 'Sentence: The annual fee is 60 euros for adults. Question: What do children pay a year? NO\n'
  + 'Sentence: Members may borrow up to six books for three weeks. Question: How long can we keep a book? YES\n'
  + 'Sentence: Payment is due within 14 days of the invoice. Question: When will the goods be delivered? NO\n'
  + 'Sentence: 押金两千元，退房时退还。 Question: 押金是多少钱？ YES\n'
  + 'Sentence: 周一至周五九点开门。 Question: 周末几点开门？ NO';
const yes = (reply) => /^[\s\p{P}\p{S}]*(?:yes|是|是的)[\s\p{P}\p{S}]*$/iu.test(String(reply));     // "不是" is no yes

/** Those of places ({ name, key, ... }) that the model confirms for the question: at most two, the second out of another
 *  paper (an older lease can say something else, and the wearer has to see both). write: ctx.write of a
 *  feature. It is only ever called for a model on this computer: the caller sees to that. */
export async function confirmed(write, question, places, ms = CONFIRM_MS) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), ms), late = stop.signal, out = [];
  const over = new Promise((done) => { late.addEventListener('abort', () => done(''), { once: true }); });
  try {
    for (const place of places) {
      if (late.aborted || out.length === 2) break;
      if (out.length && place.name === out[0].name) continue;
      // the sentence first, the question after it and no name of the paper: put otherwise, a small model says NO to everything
      const want = `Sentence: ${place.key}\nQuestion: ${question}\nDoes the sentence answer the question? Answer YES or NO.`;
      const said = Promise.resolve().then(() => write({ system: RULES, want, most: 400, asIs: true, aside: true, unless: late })).catch(() => '');
      if (yes(await Promise.race([said, over]))) out.push(place);
    }
  } finally { clearTimeout(timer); }
  return out;
}
