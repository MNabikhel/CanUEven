// An order that no feature took goes to the model, which can only answer. A small model may still say "Done".
// So when the words are an order to do something, the display says first, in words of its own, that nothing was done.

// what people put in front of an order: "okay", "um", "no, I mean", "can you"
const LEAD = /^(?:(?:hey|ok(?:ay)?|right|so|oh|um+|uh|er|now|also|and|no|i mean|actually|scratch that|please|(?:can|could|will|would) you)\b[ ,.]*)+/i;
// Verbs that only act. What a model can do with words (write, tell, give, list, make, explain, translate) is not here,
// and neither is what goes on with an answer ("carry on", "continue").
const ORDER = new RegExp(`^(?:${[
  'cancel', 'delete', 'remove', 'tick off', 'cross off', 'check off', 'mark ', 'snooze', 'unlock', 'lock (?:the|my)', 'rename', 'reschedule', 'postpone',
  'stop (?:the (?:timer|clock|stopwatch|alarm|recording)|my|writing|recording|timing)', 'start (?:a|an|the|my|timing|counting|recording)\\b(?! (?:sentence|story|letter|email|poem|list of))', 'start \\w+ again',
  'add (?!\\d|up\\b).*\\b(?:to|on|in) (?:my|the|our)\\b', 'add (?:to )?(?:my|an? )(?:to-?dos?|action|task|reminder|event)', 'put (?!.*\\binto words\\b).*\\b(?:on|in) (?:my|the|our)\\b', 'put down ', 'take (?:.+ )?off\\b', 'move (?:the|my)\\b', 'change (?:it|that|my)\\b', 'clear (?:my|the)\\b',
  'set (?!out\\b|up a (?:\\w+ )?(?:agenda|plan|template))(?:(?:a|an|the|my|another) )?(?:[\\w-]+ ){0,3}(?:timer|alarm|reminder|meeting|appointment|call)', 'keep the screen', 'turn (?:on|off|the|my|yourself)\\b(?!.*\\binto\\b)', 'switch (?:on|off)\\b',
  'send (?!me\\b)', 'forward ', 'reply to ', '(?:e-?mail|message|text) (?!etiquette|tips|templates?|me\\b|message)(?:my )?\\w+', '(?:call|phone|ring) (?:my \\w+|mum|mom|dad)\\b',
  '(?:book|reserve) (?:me )?(?:a|an)\\b(?!.*recommend)', 'order (?!these\\b|the following|.*\\b(?:words|list)\\b)(?:me )?(?:a|an|some|\\d)', 'buy (?:me )?(?:a|an|some|the|more)\\b(?!.*\\?)', 'pay (?:the|my)\\b',
  'count (?:one|another|this|that|a)\\b', 'stop focus', 'log (?:this|that|a|an|my)\\b', 'note that ', 'make a note', 'make (?:the )?(?:words|letters|writing|text) (?:bigger|smaller)', 'i need to (?:e-?mail|call|text)',
  'remind (?:me|us)\\b(?! (?:what|who|how|why|where|which|of|the)\\b)', 'wake me',
].join('|')})`, 'i');
const LATER = /\b(?:tick (?:it|that|them) off|take (?:it|them|that) off|cross (?:it|that|them) off|don't let me forget|make a note of (?:that|this|it)|make (?:that|the (?:words|letters|writing|text)) (?:bigger|big|smaller)|turn yourself off)\b/i;
const LEAD_ZH = /^(?:(?:嗯+|啊|呃|好的?|那|请|請|麻烦|麻煩|帮我|幫我|帮忙|幫忙|给我|給我|再)[\s，,、]*)+/u;
const ORDER_ZH = /^(?:(?:设|設|定|订|訂)(?![义義计計备備施想])(?!.*计划|.*計劃)|提醒我(?!.*要点|.*要點)|叫醒我|记一下|記一下|(?:删|刪)(?:掉|除)(?!废话|廢話)|清空|取消(?!文化)|划掉|劃掉|(?:发|發)(?:一?[个個条條封])?(?:邮件|郵件|短信|消息|訊息|信息)|[给給].{1,8}(?:发|發|打)|打电话|打電話|把.{1,16}(?:[放加](?:到|进|進|入)|删|刪|划|劃)|(?:打开|打開|关掉|關掉|关上|關上|解锁|解鎖|锁上|鎖上)(?:我的|那个|那個)?.{0,4}(?:灯|燈|门|門|空调|空調)|(?:预订|預訂|预定|預定))/u;
const LATER_ZH = /(?:删掉|刪掉|划掉|劃掉)吧?[。.!！]?$/u;
// "call Sam" is an order, "call option meaning" is not: a person's name begins with a capital
const NAMED = /^(?:[Cc]all|[Pp]hone|[Rr]ing) (?!It\b|Me\b|This\b|That\b)[A-Z]\w*/;
const TIMED = /remind|wake me|timer|alarm|提醒|叫醒|计时|計時|闹钟|鬧鐘/i;

/** What to say above the model's answer, in the language of the words; '' when they are a question. */
export function nothingDone(text) {
  const said = String(text ?? '').trim(), zh = /\p{Script=Han}/u.test(said);
  if (zh) {
    if (/什么|什麼|怎么|怎麼|为什么|為什麼|[吗嗎]\s*[?？]?$|呢\s*[?？]$/u.test(said) || !(ORDER_ZH.test(said.replace(LEAD_ZH, '')) || LATER_ZH.test(said))) return '';
    return TIMED.test(said) ? '什么都没有设置。可以这样说：九点提醒我给小王打电话。' : '什么都没有做。下面只是回答。';
  }
  const bare = said.replace(LEAD, '');
  if (/\b(?:meaning|explained|tips|etiquette|vs|versus|first aid|humou?r)\b/i.test(bare)) return '';
  // "open my flying app and add milk to my list": the order can be the second thing said
  const later = /^(?:stop|open|show|set|start|add|put)\b/i.test(bare) && bare.split(/,|\b(?:and|then)\b/i).slice(1).some((p) => ORDER.test(p.replace(LEAD, '').trim()));
  if (!ORDER.test(bare) && !NAMED.test(bare) && !LATER.test(bare) && !later) return '';
  return TIMED.test(bare) ? 'Nothing was set. Try: remind me at nine to call Sam.' : 'Nothing was done. This is only an answer.';
}
