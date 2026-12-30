// Is a sentence about this program? With an AI ready, written set-up help answers only such a sentence: a
// question that merely shares a word with it ("the key to a good risotto", "the server in tennis") is the AI's.
import { simplified } from './understand.mjs';
import { MAP } from './map.mjs';

const OURS = new RegExp([
  "can ?u ?even|lm ?studio|work ?iq|glasses|\\bg2\\b|even (?:app|hub|realities)|\\bphone\\b|qr|^\\s*i (?:need|have) to scan (?:it )?again(?: please| now)?[\\s.!?]*$|(?:the|this|my) code\\b(?! of)|tailscale|(?:the|my) wi-?fi|\\bvpn\\b|firewall|(?:the|my|this) (?:microphone|mic)\\b(?! made)",
  "glases|start file|shortcut|newest version|update button|api ?key|(?:my|the|a|an) key\\b(?! (?:to|of|for a|in the song|fob)\\b)|claude|chat ?gpt|open ?ai|anthropic|\\bai\\b|\\bmodels?\\b(?! (?:air|train|car|plane|citizen|ship|rocket|house))|connectors?\\b|my (?:calendar|to-?do|notes)|settings",
  "(?:this|the) (?:app|program|thing|computer|chat)\\b|^this is (?:a|my) (?:company|work) (?:computer|laptop|pc|mac)[\\s.!]*$|\\b(?:it|this)\\b.{0,20}\\b(?:work|start|open|connect|install|set ?up|answer|hear|listen|load|run|cost(?!\\w* to (?!use|run)))|\\bset(?:ting)? (?:it |this )?up\\b|\\bset ?up\\b|(?:install|download|updat)\\w* (?:it|this)\\b|get(?:ting)? started|where do i (?:start|begin)(?! with)|what (?:do i do|now|next)\\b",
  "^(?:why (?:are|do) )?(?:the|your|all(?: the)?) answers? (?:(?:is|are|looks?|sounds?|makes?|seems?) )?(?:so |very |all |just |really |a bit )?(?:strange|weird|odd|gibberish|nonsense|garbage|no sense)\\b.{0,12}$|^(?:你的|它的|为什么)?(?:回答|答案).{0,4}(?:奇怪|乱码|看不懂)",
  "眼镜|手机|电脑|密钥|模型|二维码|扫码|设置|连接|这个(?:应用|程序|东西|软件)|怎么开始|下一步|安装|下载|更新|麦克风|它(?:不|没|为什么|怎么)|听不",
].join('|'), 'iu');

export const ours = (text) => OURS.test(simplified(String(text ?? '').normalize('NFKC').toLowerCase()).replace(/’/g, "'"));

// ---- the strict sense: may a screen be opened, or "I can't" be said, without asking the AI? ----
const NAMED = /can ?u ?even|\bg2\b|\bglasses\b|\bthis (?:app|screen|program|page)\b|(?<!over )(?<!out )\bhere\b|眼镜|这个(?:应用|页面|程序|屏幕)/u;
const PHRASES = new Set(MAP.flatMap((e) => [...e.en, ...e.zh]).map((p) => p.toLowerCase().replace(/’/g, "'")));
const PEEL = [
  /^(?:please|pls|can you|could you|i want to|i'd like to|let me|where is|where's|where are|where do i|how do i|show me|take me to|go to)\s+/,
  /^(?:open|show|find|see|set|change|turn on|turn off|switch on|switch off|switch|use|add|check|start|stop|close|delete|remove|put away|edit|paste)\s+/,
  /^(?:the|my|a|an|your)\s+/, /\s+(?:screen|page|settings?|button|switch|please|on|off)$/,
  /^(?:请|帮我|我想|我要)/u, /^(?:打开|关闭|关掉|显示|设置|更改|换|找|看看|进入|删除)/u, /^(?:我的|这个)/u, /(?:页面|设置|按钮|开关|吧)$/u,
];

/** Names this program or its glasses, or is a control's name with a plain verb and nothing left over. */
export function aboutUs(text) {
  const said = simplified(String(text ?? '').normalize('NFKC').toLowerCase()).replace(/’/g, "'").replace(/[\s.!?。？！]+$/, '').trim();
  if (NAMED.test(said)) return true;
  const seen = new Set([said]);
  for (const s of seen) {
    if (PHRASES.has(s)) return true;
    for (const re of PEEL) { const less = s.replace(re, '').trim(); if (less) seen.add(less); }
  }
  return false;
}
