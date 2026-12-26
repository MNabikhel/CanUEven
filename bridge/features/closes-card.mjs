// "No thanks" over a card: an offer to tap (glasses/meant.js), or what was taken along (glasses/along.js). It closes that card and
// nothing else. A timer or a list that waits behind it stays as it is, and the cards taken along are still there to be opened.
import { cancelWord } from './calledoff.mjs';
import { stillThere } from './takeback.mjs';

const NO = /^(?:(?:oh|ok|okay|um+|uh+|no|nah|nope|please|just)[, ]+)*(?:no|nah|nope|no,? thanks|no,? thank you|not now|not that|stop(?: it| that)?|cancel|close(?: it| that| this)?|dismiss(?: it| that| this)?|don't|neither|none of (?:these|those|them))(?:[, ]+(?:please|thanks|thank you))?$/i;
const ZH_NO = /^(?:(?:哦|噢|嗯+|啊|那)[，, ]*)?(?:不(?:要|用|了|需要|必)?(?:了|啦)?|[别別](?:了)?|算了|取消|停(?:止|下)?|[关關](?:掉|闭|閉|了)|以[后後]再[说說])(?:吧)?(?:[，, ]*(?:谢谢|謝謝)(?:你)?)?$/u;
/** Is the whole sentence a no to what is on the display? */
export function saysNo(text) {
  const s = String(text ?? '').replace(/[’‘]/g, "'").trim().replace(/[\s.!。！…]+$/u, '');
  return NO.test(s) || ZH_NO.test(s) || cancelWord(s);
}

export const closesCard = {
  name: 'closesCard',
  // not over a question of an app that is being made, and not to a timer that rings over the card
  match: (text, ctx) => (ctx.card && !ctx.maker?.answering?.() && ctx.about?.last?.did !== 'rang' && saysNo(text) ? { do: 'close' } : null),
  onDisplay: (text, ctx) => Boolean(closesCard.match(text, ctx)),
  run(asked, ctx) {
    stillThere(ctx.lastDeed);                                              // "undo" still reaches what was done before the card
    return { reply: ctx.zh ? '好的，已关闭。别的都没有改。' : 'OK, closed. Nothing else was changed.', leave: true };
  },
};
