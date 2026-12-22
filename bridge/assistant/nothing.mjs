// An order that no feature took goes to the model, which can only answer. A small model may still say "Done".
// So when the words are an order to do something, the display says first, in words of its own, that nothing was done.

// "add 2 and 3", "turn 5 miles into km", "book recommendations" are for the model: each verb asks for what follows it
const ASKS = /^(?:(?:hey|ok(?:ay)?|please|now|also|and)[ ,]+)*(?:(?:can|could|will|would) you (?:please )?)?(?:please )?/i;
const ORDER = new RegExp(`^(?:${[
  'set (?:(?:a|an|the|my|another) )?(?:\\w+[ -]){0,2}(?:timer|alarm|reminder)', 'set (?:up )?(?:a|an) (?:meeting|appointment|call)',
  'remind (?:me|us)', 'wake me', '(?:add|put) (?!\\d).+ (?:to|on|in) (?:my|the) .*(?:list|calendar|diary|notes?|to-?dos?|tasks?|agenda)',
  '(?:send|forward|reply to) (?:\\w+ )?(?:an? |the |my )?(?:\\w+ )?(?:e-?mail|message|text|invite|invitation|file|slides|report)', '(?:e-?mail|message|phone|ring) (?!etiquette|tips|templates?)[A-Z]\\w*', '(?:e-?mail|message|text|call|phone|ring) (?:my )?(?:mum|mom|dad|wife|husband|boss)\\b',
  '(?:delete|remove|cancel|clear|reschedule|move) (?:my|the) .*(?:list|calendar|meeting|appointment|reminder|alarm|timer|notes?|e-?mails?|tasks?|files?|event)', '(?:book|reserve) (?:me )?(?:a|an) (?:table|room|flight|taxi|cab|hotel|meeting|ticket)', 'order (?:me )?(?:a|an|some) ', '(?:buy|pay) (?:me )?(?!attention)(?:a|an|some|the) ',
  '(?:turn (?:on|off)|switch (?:on|off)|unlock|lock) (?:the|my) ', '(?:schedule|create) (?:a|an) (?:meeting|event|appointment|reminder|task)', 'post (?:this|it|that) ',
].join('|')})`, 'i');
const ORDER_ZH = /^(?:(?:请|請|麻烦|麻煩|帮我|幫我|帮忙|幫忙|给我|給我)\s*)*(?:(?:设|設|定|订|訂)(?![义義计計备備施])|提醒我|叫醒我|(?:发|發)(?:一?[个個条條封])?(?:邮件|郵件|短信|消息|訊息|信息)|[给給].{1,8}(?:发|發|打)|打电话|打電話|(?:删除|刪除|删掉|刪掉|取消).*(?:清单|清單|日历|日曆|会议|會議|提醒|闹钟|鬧鐘|邮件|郵件|任务|任務)|把.{1,16}[放加](?:到|进|進|入)|(?:打开|打開|关掉|關掉|关上|關上|解锁|解鎖|锁上|鎖上)(?:我的|那个|那個)?.{0,4}(?:灯|燈|门|門|空调|空調)|(?:预订|預訂|预定|預定|买|買|付))/u;
const TIMED = /remind|wake me|timer|alarm|提醒|叫醒|计时|計時|闹钟|鬧鐘/i;

/** What to say above the model's answer, in the language of the words; '' when they are a question. */
export function nothingDone(text) {
  const said = String(text ?? '').trim();
  const zh = /\p{Script=Han}/u.test(said);
  if (zh ? !ORDER_ZH.test(said) || /什么|什麼|怎么|怎麼|为什么|為什麼/u.test(said) || /[吗嗎么麼呢]\s*[?？]?$/u.test(said) : !ORDER.test(said.replace(ASKS, ''))) return '';
  if (zh) return TIMED.test(said) ? '什么都没有设置。可以这样说：九点提醒我给小王打电话。' : '什么都没有做。下面只是回答。';
  return TIMED.test(said) ? 'Nothing was set. Try: remind me at nine to call Sam.' : 'Nothing was done. This is only an answer.';
}
