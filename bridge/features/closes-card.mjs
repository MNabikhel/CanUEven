// "No thanks" over a card: an offer to tap (glasses/meant.js), or what was taken along (glasses/along.js). It closes that card and
// nothing else. A timer or a list that waits behind it stays as it is, and the cards taken along are still there to be opened.
import { cancelWord } from './calledoff.mjs';
import { stillThere } from './takeback.mjs';
import { ALL_SAID } from '../talk/answers.mjs';

const NO = /^(?:(?:oh|ok|okay|um+|uh+|no|nah|nope|please|just)[, ]+)*(?:no|nah|nope|no,? thanks|no,? thank you|not now|not that|stop(?: it| that)?|cancel|close(?: it| that| this)?|dismiss(?: it| that| this)?|don't|neither|none of (?:these|those|them))(?:[, ]+(?:please|thanks|thank you))?$/i;
const ZH_NO = /^(?:(?:哦|噢|嗯+|啊|那)[，, ]*)?(?:不(?:要|用|了|需要|必)?(?:了|啦)?|[别別](?:了)?|算了|取消|停(?:止|下)?|[关關](?:掉|闭|閉|了)|以[后後]再[说說])(?:吧)?(?:[，, ]*(?:谢谢|謝謝)(?:你)?)?$/u;
/** Is the whole sentence a no to what is on the display? */
export function saysNo(text) {
  const s = String(text ?? '').replace(/[’‘]/g, "'").trim().replace(/[\s.!。！…]+$/u, '');
  return NO.test(s) || ZH_NO.test(s) || cancelWord(s);
}

// "Yes" to "Did you mean ...?" is the line on the display (server.mjs). With anything more in it, it is a sentence of its own
const YES = /^(?:(?:oh|ah|um+|uh+|well|hm+)[, ]+)*(?:(?:yes|yeah|yep|yup|ok|okay|sure|exactly|correct|right)(?:[, ]+(?:please|please do|do(?: it| that)?|go ahead|exactly|correct|i did|i do|it is|that one|that's (?:it|right|the one)|that is (?:it|right)|that's what i (?:meant|mean|said|want|wanted)|thanks|thank you))*|please do|do (?:it|that)|go ahead|that's (?:it|right|the one|what i (?:meant|mean|said|want|wanted)))$/i;
const ZH_YES = /^(?:(?:哦|噢|嗯+|啊)[，, ]*)?(?:是|是的|对|對|对的|對的|没错|沒錯|好|好的|好啊|行|可以|要|要的|就是(?:这|這)(?:个|個)|就(?:这|這)(?:个|個)|就是(?:这|這)(?:个|個)意思)(?:[，, ]*(?:是的|对|對|好的|谢谢|謝謝))?$/u;
// "Thanks, that's all" over an offer: "OK." would sound as if it was done
const PLEASED = /^(?:(?:oh|ok|okay|yes|yeah|yep|great|perfect|good|nice|please)[, ]+)*(?:great|perfect|(?:many )?thanks(?: a lot| so much)?|thank you(?: (?:so|very) much)?|cheers)$/i;
const ZH_PLEASED = /^(?:(?:好|好的|是的|对|對|谢谢|謝謝)[，,。 ]*)*(?:就(?:这样|這樣|这些|這些)(?:吧|了)?|(?:谢谢|謝謝)(?:你)?)$/u;
export function soundsDone(text) {
  const s = String(text ?? '').replace(/[’‘]/g, "'").trim().replace(/[\s.!。！]+$/u, '');
  return PLEASED.test(s) || ZH_PLEASED.test(s) || (!/never ?mind|^(?:no|nah)\b/i.test(s) && ALL_SAID.test(s.replace(/^(?:yes|yep|sure)(?:,? please)?[, ]+/i, '')));
}
/** Is the whole sentence a yes to what is on the display? */
export function saysYes(text) {
  const s = String(text ?? '').replace(/[’‘]/g, "'").trim().replace(/[\s.!。！]+$/u, '');
  return YES.test(s) || ZH_YES.test(s);
}

// "Delete this app?" (glasses/app.js): only a no is taken here. A yes stays a tap
const KEEPS = /^(?:(?:no|please)[, ]+)*(?:(?:don't|do not) (?:delete|remove) (?:it|that|this)|keep (?:it|that|this))(?:[, ]+please)?$|^(?:不|[别別]|不要|不用|先?[别別])(?:删|刪|删除|刪除|收起)(?:了|它)?$|^(?:留着|留著|保留)(?:它|吧)?$/iu;
const keeps = (text) => KEEPS.test(String(text ?? '').replace(/[’‘]/g, "'").trim().replace(/[\s.!。！]+$/u, ''));

export const closesCard = {
  name: 'closesCard',
  // not over a question of an app that is being made, and not to a timer that rings over the card
  // "Keep this?", "Set this reminder?": only a tap says yes. A spoken one is told so, or the AI would answer as if it was done
  match: (text, ctx) => (ctx.card === 'offer' && !ctx.maker?.answering?.() && ctx.about?.last?.did !== 'rang' && (saysYes(text) || soundsDone(text)) ? { do: 'tap' } : ctx.card && ctx.card !== 'offer' && !ctx.maker?.answering?.() && ctx.about?.last?.did !== 'rang' && (saysNo(text) || (ctx.card === 'delete' && keeps(text))) ? { do: 'close' } : null),
  onDisplay: (text, ctx) => Boolean(closesCard.match(text, ctx)),
  run(asked, ctx) {
    stillThere(ctx.lastDeed);                                              // "undo" still reaches what was done before the card
    if (asked.do === 'tap') return { reply: ctx.zh ? '还没有完成：只有轻触才算同意。请再说一次，然后轻触。' : 'Not done yet: only a tap says yes. Say it once more, then tap.' };
    if (ctx.card === 'delete') return { reply: ctx.zh ? '好的，什么都没有删除。' : 'OK, nothing was deleted.', leave: true };
    return { reply: ctx.zh ? '好的，已关闭。别的都没有改。' : 'OK, closed. Nothing else was changed.', leave: true };
  },
};
