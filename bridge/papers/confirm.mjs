// The last word on a sentence that would be shown to a question somebody else asked (features/captions.mjs): the model
// on this computer says whether it answers the question. Counting words (overheard.mjs) only proposes. Nothing but a
// plain yes counts: no model, another answer, a model that thinks too long or fails, and the question stands alone.

export const CONFIRM_MS = 6000;             // for all the sentences of one question together
const RULES = 'You check a sentence before it is shown to somebody who was just asked a question. The question was heard aloud, so words of it may be wrong. '
  + 'Reply with one word: YES or NO.\n'
  + 'YES only if the sentence itself states the thing that is asked, about the same person, thing, place, period and case.\n'
  + 'NO if it is about another party, item, date or case, if it only mentions the subject, if the question is unclear, or if you are not certain.';
const yes = (reply) => /^[\s\p{P}\p{S}]*(?:yes|是|是的)[\s\p{P}\p{S}]*$/iu.test(String(reply));     // "不是" is no yes

/** Those of places ({ name, key, ... }) that the model confirms for the question, in their order. write: ctx.write of a
 *  feature. It is only ever called for a model on this computer: the caller sees to that. */
export async function confirmed(write, question, places, ms = CONFIRM_MS) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), ms), late = stop.signal, out = [];
  const over = new Promise((done) => { late.addEventListener('abort', () => done(''), { once: true }); });
  try {
    for (const place of places) {
      if (late.aborted) break;
      // the sentence first and the question after it: put the other way round, a small model says NO to everything
      const want = `Paper: ${place.name}\nSentence: ${place.key}\nQuestion: ${question}\nDoes the sentence answer the question? Answer YES or NO.`;
      const said = Promise.resolve().then(() => write({ system: RULES, want, most: 400, asIs: true, unless: late })).catch(() => '');
      if (yes(await Promise.race([said, over]))) out.push(place);
    }
  } finally { clearTimeout(timer); }
  return out;
}
