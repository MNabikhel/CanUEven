// Captions ("start captions") and listening along ("listen along"): what other people say, as text
// on the glasses. The glasses' part is glasses/captions.js. This part recognises the request, turns
// the pieces of sound the page sends into text, picks out the numbers, times and dates worth
// holding on to, and asks the model what was missed or asked.
//
// What is overheard belongs to other people. It is never written to disk or to the log, and none
// of it goes to a model or a speech service on the internet, whatever the settings say: the
// wearer agreed to send their own questions there, not what others say.
import { isChinese, isLocalUrl, cleanTranscript } from '../lib.mjs';

const MOST_SOUND = 32000 * 30;             // the speech model takes 30 seconds at most
const MOST_TEXT = 6000;                    // characters of what was said that the model gets: the newest

// ---- what is asked for ----------------------------------------------------------------
const POLITE = /^(?:(?:hey|ok|okay|please|can you|could you|would you|will you|i want you to|i'd like you to|i want|i need|i'd like|let's)[\s,]+)*/i;
const CAPTIONS = '(?:live |real[- ]?time )?(?:captions|captioning|subtitles|caption mode)';
const EN = [
  [new RegExp(`^(?:(?:start|begin|open|show|run|launch|turn on|switch on|put on|give)(?: me| up)?(?: the| my| some)? )?${CAPTIONS}(?: on| now| again)*$`, 'i'), 'captions'],
  [/^(?:start|turn on|switch on) (?:the |a )?(?:live )?caption(?: on| now)*$/i, 'captions'],
  [/^turn (?:the )?(?:live )?(?:captions|subtitles) (?:back )?on$/i, 'captions'],
  [/^(?:show|write|give) me what (?:they|people|everyone|everybody|he|she|others|the others)(?: are|'re|'s| is) saying$/i, 'captions'],
  [/^caption (?:this|the)(?: conversation| meeting| talk)?$/i, 'captions'],
  [/^(?:start |begin |keep |just )?(?:to )?listen(?:ing)? along(?: with me| for me| now| again)*$/i, 'listen'],
  [/^(?:stop|end|close|turn off|switch off) (?:the |my )?(?:live )?(?:captions|captioning|subtitles|listening along)$/i, 'stop'],
  [/^(?:(?:captions|subtitles) off|turn (?:the )?(?:captions|subtitles) off)$/i, 'stop'],
];
const ZH_POLITE = /^(?:请|請|麻烦|麻煩|帮我|幫我|给我|給我|我要|我想)+/u;
const ZH = [
  [/^(?:(?:开始|開始|打开|打開|开启|開啟|显示|顯示|启动|啟動|开|開)(?:一下)?)?(?:实时|實時|即时|即時)?字幕(?:模式)?$/u, 'captions'],
  [/^(?:显示|顯示)(?:他们|他們|大家|别人|別人)(?:在|正在)?(?:说|說)(?:的话|的話|什么|什麼)$/u, 'captions'],
  [/^(?:开始|開始)?(?:旁听|旁聽|跟着听|跟著聽|陪我(?:一起)?(?:听|聽)|(?:跟|和)我一起(?:听|聽))$/u, 'listen'],
  [/^(?:停止|关闭|關閉|关掉|關掉|结束|結束)(?:实时|實時|即时|即時)?(?:字幕|旁听|旁聽)$/u, 'stop'],
];

/** 'captions', 'listen' or 'stop', or null for an ordinary question. Only a whole sentence counts:
 *  "how do I turn on captions on YouTube" is a question. */
export function captionsRequest(text) {
  const zh = isChinese(text);
  let s = String(text ?? '').trim().replace(/[’‘]/g, "'").replace(/[.!?,。！？，\s]+$/u, '').replace(/,/g, '').replace(/\s+/g, ' ');
  s = zh ? s.replace(ZH_POLITE, '').replace(/(?:吧|谢谢|謝謝)$/u, '') : s.replace(POLITE, '').replace(/ (?:please|for me)$/i, '');
  return (zh ? ZH : EN).find(([says]) => says.test(s))?.[1] ?? null;
}

// ---- numbers, times and dates to hold on to ---------------------------------------------
const NUM = '(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen'
  + '|(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[ -](?:one|two|three|four|five|six|seven|eight|nine))?|(?:a|one|two|three|four|five|six|seven|eight|nine) (?:hundred|thousand|million))';
const DIGITS = '\\d+(?:,\\d{3})*(?:\\.\\d+)?';
const N = `(?:${DIGITS}|${NUM})`;
const MONTH = '(?:January|February|March|April|May|June|July|August|September|October|November|December)';
const DAY = '(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day';
const HOLD = [
  `(?:${DAY},? )?(?:the )?\\d{1,2}(?:st|nd|rd|th)? of ${MONTH}`, `(?:${DAY},? )?${MONTH} (?:the )?\\d{1,2}(?:st|nd|rd|th)?(?:,? \\d{4})?\\b`,
  '\\d{1,2}[:.]\\d{2} ?(?:a\\.m\\.|p\\.m\\.|[ap]m\\b)', '\\d{1,2}:\\d{2}', '\\d{1,2} ?(?:a\\.m\\.|p\\.m\\.|[ap]m\\b)', `${N} o'?clock`, `(?:half past|quarter past|quarter to) ${N}`,
  `(?:next |this |on )?${DAY}(?: (?:morning|afternoon|evening|night))?`, 'the \\d{1,2}(?:st|nd|rd|th)',
  `[$£€¥]\\s?${DIGITS}(?: ?(?:thousand|million|billion|k|m|bn)\\b)?`, `${N}(?: (?:thousand|million|billion))? (?:dollars|euros?|pounds|cents|yuan|yen|percent|per cent)`, `${DIGITS} ?%`,
  '(?:room|gate|platform|flight|page|floor|level|extension|terminal|seat|row|bus|exit|unit|apartment|suite|chapter|track|line|number|code)(?: number)? (?:[A-Z]{1,2}-?)?\\d+[A-Z]?\\b',
  '\\+?\\d[\\d -]{6,}\\d', `${N} (?:minutes?|hours?|days?|weeks?|months?|years?|miles?|kilomet(?:er|re)s?|met(?:er|re)s?|kilos?|people|degrees)`,
  `${DIGITS} (?!(?:and|but|for|from|with|that|this|then|than|the|are|was|were|have|has|had|you|they|she|not|now|just|because|when|where|which|who|will|would|can|could|all|out|per)\\b)[a-z]{3,12}`, `${DIGITS}`,
];
const EN_HOLD = new RegExp(`(?<![\\w.,$£€¥-])(?:${HOLD.map((h) => `(?:${h})`).join('|')})(?![\\w%])`, 'gi');
const ZN = '(?:\\d+(?:\\.\\d+)?|[零〇一二两兩三四五六七八九十百千万萬]+)';
const ZH_HOLD = new RegExp([
  `(?:${ZN}年)?${ZN}月${ZN}[日号號]`, `(?:上午|下午|早上|晚上|中午|凌晨)?${ZN}[点點](?:半|整|${ZN}分?|钟|鐘)?`, '\\d{1,2}[:：]\\d{2}',
  '(?:下|这|這)?(?:个|個)?(?:星期|周|週|礼拜|禮拜)[一二三四五六日天]', `百分之${ZN}`, `${ZN}(?:块|塊|元|美元|欧元|歐元|英镑|英鎊)(?:钱|錢)?`,
  `${ZN}(?:分钟|分鐘|小时|小時|天|公里|米|楼|樓|层|層|号|號|%)`, '\\d{2,}(?:[.-]\\d+)*',
].join('|'), 'gu');
const MOST_HELD = 5;

/** The numbers, times and dates in a text, in the order they were said, each once. A lone small
 *  number ("one of them", "2") says nothing by itself and is left out. */
export function worthHolding(text) {
  const found = [...String(text ?? '').matchAll(isChinese(text) ? ZH_HOLD : EN_HOLD)].map((m) => m[0].trim().replace(/^on /i, ''))
    .filter((s) => !/^\d$/.test(s) && !/^(?:an?|one) (?:minute|day|hour|week|month|year)$/i.test(s) && !/^[一两兩][点點]$/u.test(s));
  return [...new Set(found)].slice(-MOST_HELD);
}

// ---- sound to text ----------------------------------------------------------------------
/** The same few words over and over are the speech model's way of filling noise. */
export function looped(text) {
  const words = isChinese(text) ? [...text.replace(/[\s\p{P}]/gu, '')] : text.toLowerCase().replace(/[^\p{L}\p{N}\s']/gu, '').split(/\s+/).filter(Boolean);
  if (words.length < 9) return false;
  for (let size = 1; size <= Math.min(12, Math.floor(words.length / 3)); size++) {
    let same = 0;
    for (let i = size; i < words.length; i++) if (words[i] === words[i - size]) same++;
    if (same / (words.length - size) > 0.8) return true;
  }
  return false;
}

/** Why speech or text may not go out, or ''. Asked at every step: the settings can change meanwhile. */
const speechGoesOut = (cfg) => Boolean(cfg.sttUrl) && !isLocalUrl(cfg.sttUrl);
const modelIsHere = (cfg) => !cfg.provider.cloud && isLocalUrl(cfg.llmUrl);
const NO_SPEECH = {
  en: 'Speech is set to be turned into text by a service on the internet. What other people say is not sent there, so captions are off.',
  zh: '现在的设置会把语音发到互联网上的服务来转成文字。别人说的话不会发到那里，所以不能用字幕。',
};
/** An error that may repeat what was said: the asker gets it, the log does not (see server.mjs). */
const quietly = (e) => { throw Object.assign(e, { question: true }); };

// ---- what was missed, what was asked ------------------------------------------------------
const MISSED = {
  en: 'You tell somebody who was not listening what was just said around them. You get the words as a machine heard them, so some are wrong. '
    + 'Reply with 1 to 3 short lines, the most important first: what was decided, asked or announced. Keep names, numbers and times exactly as they were said. '
    + 'At most 12 words a line. Say only what was said, add nothing, and write no introduction.',
  zh: '你要告诉一个刚才没在听的人，周围的人说了什么。文字是机器听写的，可能有错。只写一到三行短句，最重要的在前：决定了什么、问了什么、通知了什么。'
    + '人名、数字和时间照原话写。每行不超过二十个字。只写说过的内容，不要补充，不要开场白。',
};
const ASKED = {
  en: 'You hear what people just said to somebody. You get the words as a machine heard them, so some are wrong. '
    + 'In one line of at most 15 words, say what the others want from that person, starting with "They ask". If they want nothing, reply only NOTHING.',
  zh: '下面是别人刚才对一个人说的话，由机器听写，可能有错。用一行不超过二十五个字的话说明别人要这个人回答什么或做什么，以“他们问”或“他们要你”开头。如果没有，只回答：没有。',
};
const tidyLine = (l) => l.replace(/\*\*/g, '').replace(/^\s*(?:[-*•·–—]|\(?\d{1,2}[.):、](?!\d))\s*/u, '').replace(/\s+/g, ' ').trim();
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const inWords = (n) => (n < 20 ? ONES[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : '') : null);
/** Does a line hold a number that nobody said? A small model makes them up, and a wrong time is worse than none. */
export function madeUpNumber(line, said) {
  const heard = said.toLowerCase().replace(/(\d),(?=\d{3})/g, '$1').replace(/-/g, ' ');
  return (line.replace(/(\d),(?=\d{3})/g, '$1').match(/\d+/g) ?? []).some((n) => {
    if (new RegExp(`(?<!\\d)${n}(?!\\d)`).test(heard)) return false;
    const words = inWords(Number(n));
    return !(words && new RegExp(`\\b${words}\\b`).test(heard)) && !isChinese(said);
  });
}
/** The lines of the model's reply that can be shown; [] when there are none. */
export function readMissed(reply, said) {
  return [...new Set(String(reply ?? '').split('\n').map(tidyLine))]
    .filter((l) => l && !/[:：]$/u.test(l) && !/^(?:sure|here (?:is|are)|okay)\b/i.test(l) && !madeUpNumber(l, said)).slice(0, 3)
    .map((l) => ([...l].length > 120 ? `${[...l].slice(0, 117).join('')}...` : l));
}
const TAG = /^(?:right|ok|okay|yeah|yes|no|you know|see|really|what|huh|isn't it|对吧|對吧|是吧|好吗|好嗎|是吗|是嗎)[?？]$/iu;
const ASKS = /[?？]$|(?:吗|嗎|呢)[。.]?$|^(?:(?:so|and|okay|ok|well|sorry|hey|\w+,)[, ]+)?(?:can|could|would|will) you\b|^please\b|^let me know\b|^tell me\b|^(?:请|請|麻烦|麻煩)你?/iu;
/** The last thing that was asked, in the words it was said in, or ''. Found without the model. */
export function lastAsked(text) {
  const sentences = String(text ?? '').match(/[^.!?。！？]+(?:[.](?=\d)[^.!?。！？]*)*[.!?。！？]*/gu)?.map((s) => s.trim()).filter(Boolean) ?? [];
  for (let i = sentences.length - 1; i >= 0; i--) {
    if (!ASKS.test(sentences[i]) || TAG.test(sentences[i])) continue;
    // "The report is due on Friday. Can you do that?" needs the sentence before it
    const short = isChinese(sentences[i]) ? sentences[i].length < 7 : sentences[i].split(' ').length < 6;
    return short && i ? `${sentences[i - 1]} ${sentences[i]}` : sentences[i];
  }
  return '';
}

const textOf = (body) => String(body?.text ?? '').slice(-MOST_TEXT).trim();
/** Asks the model on this computer. '' when there is none, or when it fails: the wearer then gets the words themselves. */
async function model(ctx, rules, text, enough) {
  if (!modelIsHere(ctx.cfg)) return '';
  const zh = isChinese(text);
  return ctx.write({ system: zh ? rules.zh : rules.en, want: `${zh ? '说的话：' : 'What was said:'}\n${text}`, enough, most: 300 }).catch(() => '');
}

const REPLY = {
  captions: { en: 'Captions open on the glasses.', zh: '字幕会在眼镜上打开。' },
  listen: { en: 'Listening along opens on the glasses.', zh: '旁听会在眼镜上打开。' },
  stop: { en: 'Captions are off. The microphone is off.', zh: '字幕已关闭，麦克风已关闭。' },
};
export default {
  name: 'captions',
  match: (text) => { const want = captionsRequest(text); return want && { want }; },
  async run({ want }, ctx) {
    const say = (words) => words[ctx.zh ? 'zh' : 'en'];
    if (want === 'stop') return { reply: say(REPLY.stop) };
    if (speechGoesOut(ctx.cfg)) return { reply: say(NO_SPEECH) };
    return { reply: say(REPLY[want]), tool: { kind: 'captions', do: 'start', listen: want === 'listen' } };
  },
  phone: {
    /** A sign that the computer is still there, while nobody speaks. */
    'GET captions': () => ({ ok: true }),
    /** One piece of sound -> { text, lang, held }. lang (query): the language the same phrase was in a moment ago. */
    async 'POST captions-hear'(ctx, { query, body }) {
      if (!Buffer.isBuffer(body) || !body.length || body.length > MOST_SOUND) throw Object.assign(new Error('Send up to 30 seconds of sound.'), { status: 400 });
      if (speechGoesOut(ctx.cfg)) throw Object.assign(new Error(NO_SPEECH.en), { status: 403 });
      const lang = query.get('lang');
      const { text, language } = await ctx.hear(body, /^[a-z]{2,3}$/.test(lang ?? '') ? lang : '').catch(quietly);
      const said = cleanTranscript(text);
      return { text: looped(said) ? '' : said, lang: language ?? '', held: worthHolding(said) };
    },
    /** What was said -> { lines } from the model on this computer, or { lines: [] } when it has nothing to use. */
    async 'POST captions-missed'(ctx, { body }) {
      const text = textOf(body);
      if (!text) return { lines: [], here: modelIsHere(ctx.cfg) };
      const reply = await model(ctx, MISSED, text, (sofar) => sofar.split('\n').slice(0, -1).filter((l) => l.trim()).length >= 4);
      return { lines: readMissed(reply, text), here: modelIsHere(ctx.cfg), mark: ctx.mark };
    },
    /** What was said -> { words } the last question as it was said. Only when there is none, { line }: what the
     *  model makes of it. (A small model said "they ask for nothing" above a plain question.) Both can be ''. */
    async 'POST captions-asked'(ctx, { body }) {
      const text = textOf(body), words = lastAsked(text);
      if (!text || words) return { words, line: '' };
      const reply = await model(ctx, ASKED, text, (sofar) => /\S\s*\n/.test(sofar));
      const line = tidyLine(reply.split('\n').find((l) => l.trim()) ?? '');
      return { words, line: /\bnothing\b|\bno(?:t| one|body) ask|没有|沒有/iu.test(line) || madeUpNumber(line, text) ? '' : line.slice(0, 160), mark: ctx.mark };
    },
  },
};
