// Is a sentence about this program? With an AI ready, written set-up help answers only such a sentence: a
// question that merely shares a word with it ("the key to a good risotto", "the server in tennis") is the AI's.
import { simplified } from './understand.mjs';

const OURS = new RegExp([
  "can ?u ?even|lm ?studio|work ?iq|glasses|\\bg2\\b|even (?:app|hub|realities)|\\bphone\\b|qr|(?:the|this|my) code\\b(?! of)|tailscale|(?:the|my) wi-?fi|\\bvpn\\b|firewall|(?:the|my|this) (?:microphone|mic)\\b(?! made)",
  "glases|start file|shortcut|newest version|update button|api ?key|(?:my|the|a|an) key\\b(?! (?:to|of|for a|in the song|fob)\\b)|claude|chat ?gpt|open ?ai|anthropic|\\bai\\b|\\bmodels?\\b(?! (?:train|car|plane|citizen))|connectors?\\b|my (?:calendar|to-?do|notes)|settings",
  "(?:this|the) (?:app|program|thing|computer|chat)\\b|\\b(?:it|this)\\b.{0,20}\\b(?:work|start|open|connect|install|set ?up|answer|hear|listen|load|run|cost)|\\bset(?:ting)? (?:it |this )?up\\b|\\bset ?up\\b|(?:install|download|updat)\\w* (?:it|this)\\b|get(?:ting)? started|where do i (?:start|begin)(?! with)|what (?:do i do|now|next)\\b",
  "眼镜|手机|电脑|密钥|模型|二维码|扫码|设置|连接|这个(?:应用|程序|东西|软件)|怎么开始|下一步|安装|下载|更新|麦克风|它(?:不|没|为什么|怎么)|听不",
].join('|'), 'iu');

export const ours = (text) => OURS.test(simplified(String(text ?? '').normalize('NFKC').toLowerCase()).replace(/’/g, "'"));
