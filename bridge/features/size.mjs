// "Bigger letters", "I can't read that", "normal letters". Only answers can be written bigger
// (glasses/big.js): the glasses have one size for their own text. The reply says so, and the AI
// never gets to claim it did something it did not.
import { bare, simplified, ZH_POLITE } from './said.mjs';

const LETTERS = '(?:letters|text|font|writing|words|print)';
const THE = '(?:(?:the|your|those|these) )?';
const MORE = '(?:(?:a (?:bit|little) |much )?(?:bigger|larger))';
const LESS = '(?:(?:a (?:bit|little) |much )?smaller)';
const exactly = (parts) => new RegExp(`^(?:${parts.join('|')})$`, 'i');
const BIGGER = exactly([`(?:(?:make|write|show) )?${THE}(?:${LETTERS} )?${MORE} ${LETTERS}`, `(?:make|write|show) ${THE}(?:${LETTERS}|it|this|that) ${MORE}`,
  `${THE}${LETTERS} (?:is|are) (?:too|very|so) (?:small|tiny)`, `(?:big|large) (?:letters|text|font|print)`, `${MORE} ${LETTERS}`]);
const UNREAD = /^(?:i )?(?:can't|cannot|can not) (?:really )?read (?:that|this|it|the (?:letters|text|screen|display))(?: (?:at all|it's too small))?$/i;
const SMALLER = exactly([`(?:(?:make|write|show) )?${THE}${LESS} ${LETTERS}`, `(?:make|write|show) ${THE}(?:${LETTERS}|it|this|that) ${LESS}`, `${THE}${LETTERS} (?:is|are) too (?:big|large)`]);
const NORMAL = exactly([`(?:(?:go )?back to |(?:make|write|show|use) )?(?:the )?(?:normal|regular|ordinary) (?:size )?(?:${LETTERS}|size)(?: again)?`, `${THE}${LETTERS} (?:back )?to normal`]);

const ZH_BIGGER = /^(?:把)?(?:(?:字体?|文字)(?:再)?(?:放大|调大|弄大|变大|大)(?:一?点儿?|一些)?|(?:放大|调大|加大)(?:一下)?(?:字体?|文字)|(?:再)?大一?点儿?的字(?:体)?|大字(?:体|模式)?|(?:字|字体)太小了?|我?(?:看不清楚?|看不清楚?字|看不清楚?这个))$/u;
const ZH_SMALLER = /^(?:把)?(?:(?:字体?|文字)(?:再)?(?:缩小|调小|弄小|变小|小)(?:一?点儿?|一些)?|(?:缩小|调小)(?:一下)?(?:字体?|文字)|(?:再)?小一?点儿?的字(?:体)?|小字(?:体)?|(?:字|字体)太大了?)$/u;
const ZH_NORMAL = /^(?:(?:恢复|换回|改回|用)(?:到)?)?(?:正常|普通|默认|原来)(?:大小)?(?:的)?(?:字体?|文字|大小)$/u;
const TRADITIONAL = { 體: '体', 調: '调', 點: '点', 兒: '儿', 縮: '缩', 這: '这', 個: '个', 復: '复', 換: '换', 認: '认', 來: '来', 變: '变' };

// "I can't read that" wants the same answer again, large; a wish about the size is told where the setting is.
/** { big: true | false, unread }, or null when the sentence is about something else. */
export function sizeRequest(text) {
  const said = bare(String(text ?? '').replace(/’/g, "'"));
  const unread = UNREAD.test(said);
  if (unread || BIGGER.test(said)) return { big: true, unread };
  if (SMALLER.test(said) || NORMAL.test(said)) return { big: false };
  const zh = [...simplified(said)].map((ch) => TRADITIONAL[ch] ?? ch).join('').replace(ZH_POLITE, '').replace(/(?:吧|好吗|谢谢)$/u, '');
  if (ZH_BIGGER.test(zh)) return { big: true, unread: zh.includes('看不清') };
  return ZH_SMALLER.test(zh) || ZH_NORMAL.test(zh) ? { big: false } : null;
}

const SAY = {
  big: ['Answers on the glasses are now in bigger letters. There is no button for this: say "normal letters" to change back. Other screens stay as they are, as the glasses have only one size for their own text.',
    '回答现在用大字显示。这个设置没有按钮：说“正常字体”就改回来。其他画面不变，因为眼镜自带的文字只有一种大小。'],
  normal: ['Answers are in the normal letters, which are the smallest the glasses have. There is no button for this: say "bigger letters" to make them large.', '回答用的是普通大小的字，这是眼镜上最小的字。这个设置没有按钮：说“放大字体”就变大。'],
  phone: ['Only the glasses can show answers in bigger letters, and this screen is not connected to them.', '只有眼镜能用大字显示回答，这个画面没有连接眼镜。'],
};

// said when they are big already: only the page knows that (app.html, letterSize)
const MOST = ['These are the biggest letters.', '这已经是最大的字了。'];

export default {
  name: 'size',
  match(text, ctx) {
    const asked = sizeRequest(text), over = ctx.maker?.current?.().open ? 'app' : ctx.about?.kind;
    // "make it bigger" with an app open is a change to the app; "I can't read this" with a picture is about the picture
    if (!asked || (over === 'app' && !asked.unread) || (over === 'photo' && asked.unread)) return null;
    return asked;
  },
  async run({ big, unread }, ctx) {
    const [en, zh] = SAY[!ctx.tools ? 'phone' : big ? 'big' : 'normal'];
    const reply = ctx.zh ? await ctx.script(zh) : en;
    return { reply, still: true, ...(ctx.tools ? { tool: { kind: 'letters', big, ...(big ? { most: ctx.zh ? await ctx.script(MOST[1]) : MOST[0] } : {}), ...(unread ? { again: true } : {}) } } : {}) };
  },
};
