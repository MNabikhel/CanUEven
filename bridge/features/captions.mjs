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
const POLITE = /^(?:(?:hey|ok|okay|alright|so|now|yes|um|uh|please|can you|could you|would you|will you|i want you to|i'd like you to|i want|i need|i'd like|let's|lets)[\s,.]+)*/i;
const CAPTIONS = '(?:live |real[- ]?time )?(?:captions|captioning|subtitles|caption mode)';
const EN = [
  [new RegExp(`^(?:(?:start|begin|open|show|run|launch|enable|turn on|switch on|put on|give)(?: me| up)?(?: the)? )?${CAPTIONS}(?: on| now| again| for (?:this|the) (?:meeting|conversation|talk))*$`, 'i'), 'captions'],
  [/^(?:start|turn on|switch on) (?:the |a )?(?:live )?caption(?: on| now)*$/i, 'captions'],
  [/^(?:turn|switch|put) (?:the )?(?:live )?(?:captions|subtitles) (?:back )?on(?: now| again)?$/i, 'captions'],
  [/^(?:show|write|give) me what (?:they|people|everyone|everybody|he|she|others|the others)(?: are|'re|'s| is) saying$/i, 'captions'],
  [/^caption (?:this|the) (?:conversation|meeting|talk)$/i, 'captions'],
  [/^(?:start |begin |keep |just |turn on )?(?:to )?listen(?:ing)?[ -](?:along|a long|alone|to long)(?: mode| with me| for me| now| again)*$/i, 'listen'],
  [/^listen to me$/i, 'listen'],                                              // how "listen along" was misheard; the first screen still asks
  [/^(?:stop|end|close|disable|turn off|switch off) (?:the |my )?(?:live )?(?:captions|captioning|subtitles|listening along)(?: now)?$/i, 'stop'],
  [/^(?:(?:captions|subtitles) off|(?:turn|switch) (?:the )?(?:live )?(?:captions|subtitles) off)(?: now)?$/i, 'stop'],
];
const ZH_POLITE = /^(?:好的?|现在|現在|你?能不能|你?可不可以|你?能|你?可以|请|請|麻烦|麻煩|帮我(?!听着)|幫我(?!聽著)|给我|給我|我要|我想)+/u;
const ZH = [
  [/^(?:(?:开始|開始|打开|打開|开启|開啟|显示|顯示|启动|啟動|开|開)(?:一下)?)?(?:实时|實時|即时|即時)?字幕(?:模式)?$/u, 'captions'],
  [/^把字幕(?:打开|打開|开启|開啟|开开|開開)$/u, 'captions'],
  [/^(?:显示|顯示)(?:他们|他們|大家|别人|別人)(?:在|正在)?(?:说|說)(?:的话|的話|什么|什麼)$/u, 'captions'],
  [/^(?:开始|開始|打开|打開|开启|開啟)?(?:旁听|旁聽)(?:模式|一下)?$/u, 'listen'],
  [/^(?:开始|開始)?(?:帮我听着|幫我聽著|跟着听|跟著聽|陪我(?:一起)?(?:听|聽)|(?:跟|和)我一起(?:听|聽))$/u, 'listen'],
  [/^(?:停止|关闭|關閉|关掉|關掉|结束|結束|关|關)(?:实时|實時|即时|即時)?(?:字幕|旁听|旁聽)$/u, 'stop'],
  [/^把(?:字幕|旁听|旁聽)(?:关掉|關掉|关闭|關閉|关了|關了|停掉)$/u, 'stop'],
];
const SIT_IN = /(?:我想|能不能|可不可以|可以|能).*(?:旁听|旁聽)/u;   // asking whether one may sit in on a class or in court

/** 'captions', 'listen' or 'stop', or null for an ordinary question. Only a whole sentence counts:
 *  "how do I turn on captions on YouTube" is a question. */
export function captionsRequest(text) {
  if (String(text ?? '').length > 100) return null;
  const zh = isChinese(text);
  let s = String(text ?? '').trim().replace(/[’‘]/g, "'").replace(/[.!?,。！？，\s]+$/u, '');
  if (zh) {
    if (SIT_IN.test(s)) return null;
    s = s.replace(/[\s，、]/gu, '').replace(ZH_POLITE, '').replace(/(?:吧|好吗|好嗎|谢谢|謝謝)$/u, '').replace(/(字幕|打开|打開)[吗嗎]$/u, '$1');
  } else s = s.replace(/,/g, '').replace(/\s+/g, ' ').replace(POLITE, '').replace(/(?: (?:please|for me))+$/i, '');
  return (zh ? ZH : EN).find(([says]) => says.test(s))?.[1] ?? null;
}

// ---- numbers, times and dates to hold on to ---------------------------------------------
const UNITS = 'one|two|three|four|five|six|seven|eight|nine', TEENS = 'ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen';
const TENTHS = 'twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety', SCALES = 'hundred|thousand|million|billion';
// a number in words is taken whole: "two hundred and fifty", never only its "fifty"
const NUM = `(?:(?:(?:a|${UNITS}) (?:${SCALES})|(?:${TENTHS})(?:[ -](?:${UNITS}))?|${TEENS}|${UNITS})(?: point(?: (?:zero|${UNITS})\\b)+)?(?:(?: and)? (?:${UNITS}|${TEENS}|${TENTHS}|${SCALES})\\b)*)`;
const DIGITS = '\\d+(?:,\\d{3})*(?:\\.\\d+)?';
const N = `(?:${DIGITS}|${NUM})`;
const MONTH = '(?:January|February|March|April|May|June|July|August|September|October|November|December|(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\\b\\.?)';
const NTH = '(?:(?:twenty|thirty)[ -])?(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth|sixteenth|seventeenth|eighteenth|nineteenth|twentieth|thirtieth)\\b';
const DAY = '(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day';
const NO_THING = 'and|but|for|from|with|that|this|then|than|the|are|was|were|have|has|had|you|they|she|not|now|just|because|when|where|which|who|will|would|can|could|all|out|per|left|please|here|there|yesterday|today|tomorrow|tonight|already|more|again|about|only|too';
const HOLD = [
  `(?:${DAY},? )?(?:the )?(?:\\d{1,2}(?:st|nd|rd|th)?|${NTH}) of ${MONTH}`, `(?:${DAY},? )?${MONTH} (?:the )?(?:\\d{1,2}(?:st|nd|rd|th)?(?:,? \\d{4})?\\b|${NTH})`,
  '\\d{1,2}[:.]\\d{2} ?(?:a\\.m\\.|p\\.m\\.|[ap]m\\b)', '\\d{1,2}:\\d{2}', '\\d{1,2} ?(?:a\\.m\\.|p\\.m\\.|[ap]m\\b)', `${N} o'?clock`, `(?:half past|(?:a )?quarter past|(?:a )?quarter to|(?:five|ten|twenty|twenty[ -]five) (?:past|to)) ${N}`,
  `at (?:${UNITS}|ten|eleven|twelve) (?:fifteen|thirty|forty[ -]five)`, `at (?:\\d{1,2}|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?=[.,!?]|$| (?:tomorrow|today|tonight|on|sharp|then)\\b)`, 'noon', 'midnight',
  `(?:next |this |on )?${DAY}(?: (?:morning|afternoon|evening|night))?`, 'the \\d{1,2}(?:st|nd|rd|th)',
  `[$£€¥]\\s?${DIGITS}(?: ?(?:thousand|million|billion|k|m|bn)\\b)?`, `${N}(?: (?:thousand|million|billion))? (?:dollars|euros?|pounds|cents|yuan|yen|percent|per cent)`, `${DIGITS} ?%`,
  '(?:room|gate|platform|flight|page|floor|level|extension|terminal|seat|row|bus|exit|unit|apartment|suite|chapter|track|line|number|code)(?: number)? (?:(?!(?:is|to|at|in|on|no|of|or|it|up|by|as|we|so) )[A-Z]{1,2}[ -]?)?\\d+[A-Z]?\\b',
  `(?:room|gate|platform|terminal|seat|row|exit) ${NUM}`,
  '\\+?\\d[\\d -]{6,}\\d', 'half an hour', `${N} (?:minutes?|hours?|days?|weeks?|months?|years?|miles?|kilomet(?:er|re)s?|met(?:er|re)s?|kilos?|people|degrees)`,
  `${DIGITS} (?:[a-z]+ ){1,2}(?:street|road|avenue|lane|drive|square)`, `${DIGITS} (?!(?:${NO_THING})\\b)[a-z]{3,12}`, `${DIGITS}`,
];
const EN_HOLD = new RegExp(`(?<![\\w.,$£€¥-])(?:${HOLD.map((h) => `(?:${h})`).join('|')})(?![\\w%])`, 'gi');
const ZHN = '零〇一二两兩三四五六七八九十百千万萬';
const ZN = `(?:\\d+(?:,\\d{3})*(?:\\.\\d+)?|(?<![${ZHN}])[${ZHN}]{1,12})`;
const ZH_HOLD = new RegExp([
  `(?:${ZN}年)?${ZN}月${ZN}[日号號]`, `差(?:[一两兩]刻|${ZN}分)${ZN}[点點]`, `(?:今天|明天|后天|後天)?(?:上午|下午|早上|晚上|中午|凌晨)?${ZN}[点點](?:半|整|[一三]刻|${ZN}分?|钟|鐘)?`, '\\d{1,2}[:：]\\d{2}',
  '(?:下|这|這)?(?:个|個)?(?:星期|周|週|礼拜|禮拜)[一二三四五六日天]', `百分之${ZN}(?:[点點][${ZHN}]+)?`, `${ZN}(?:块|塊)(?:[一二三四五六七八九](?![${ZHN}个個])|(?:钱|錢))?`, `${ZN}(?:元|美元|欧元|歐元|英镑|英鎊)`,
  `${ZN}(?:个|個)?(?:小时|小時)`, '半(?:个|個)?(?:小时|小時)', `${ZN}(?:分钟|分鐘|天|公里|米|楼|樓|层|層|号|號|%)`, '\\d{2,}(?:[.-]\\d+)*',
].join('|'), 'gu');
const MOST_HELD = 5;
/** "一点" and "两点" are times only when what stands after them says so ("我们两点见", not "我有一点累"). */
const loose = (s, after) => /^[一两兩][点點]$/u.test(s) && !/^(?:见|見|开|開|到|前|之前|出发|出發|集合|，|。|$)/u.test(after);

/** The numbers, times and dates in a text, in the order they were said, each once. A lone small
 *  number ("one of them", "2") says nothing by itself and is left out. */
export function worthHolding(text) {
  const all = String(text ?? '');
  const found = [...all.matchAll(isChinese(all) ? ZH_HOLD : EN_HOLD)].filter((m) => !loose(m[0], all.slice(m.index + m[0].length))).map((m) => m[0].trim().replace(/^on /i, ''))
    .filter((s) => !/^\d$/.test(s) && !/^(?:an?|one) (?:minute|day|hour|week|month|year)$/i.test(s) && !/^一(?:天|层|層|米|块|塊|号|號)$/u.test(s));
  return [...new Set(found)].slice(-MOST_HELD);
}

// ---- sound to text ----------------------------------------------------------------------
/** The same few words over and over are the speech model's way of filling noise. */
export function looped(text) {
  if (isChinese(text)) return overAndOver([...text.replace(/[\s\p{P}]/gu, '')], 9);
  const words = (between) => text.toLowerCase().replace(/[^\p{L}\p{N}\s']/gu, between).split(/\s+/).filter(Boolean);
  // "4-4-4-4-..." is one word when the hyphens go, and many when they part. It takes more of those: people laugh
  // "ha-ha-ha", and the longest telephone number, read out one by one, has 15
  return overAndOver(words(''), 9) || overAndOver(words(' '), 16);
}
function overAndOver(words, least) {
  if (words.length < least) return false;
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
const tidyLine = (l) => l.replace(/\*\*/g, '').replace(/^\s*(?:[-*•·–—]|\(?\d{1,2}[.):、](?!\d))\s*/u, '').replace(/\s+/g, ' ').trim();

const plain = (s) => s.replace(/[’‘]/g, "'").replace(/\s+/g, ' ');
const WRITTEN_HAN = /[\u3400-\u9fff]/;
// How a question begins. The speech models often write none of its question mark, least of all in a noisy room, and join it to
// the sentence before with a comma: "I'm booking for the fair, what's the limit for a hotel room, the cheap one is full."
const HELPS = "(?:is|are|was|were|do|does|did|can|could|will|would|should|shall|may|must|has|have|had)\\b(?:n't)?", OWNER = "(?:the|a|an|we|i|you|they|he|she|it|there|this|that|these|those|our|my|your|their|his|her|any|anyone|anybody|someone|somebody|everyone|all|\\p{Lu}\\p{Ll}+)\\b";
const WHICH = `(?:(?:up to|until|till|by|from|since|for|at|on|in|with) )?(?:(?:what|who|whom|when|where|why|how)(?:'s|'re|'ll|'d)\\b|(?:what|who|whom|when|where|why|how) (?!(?:i|we|you|he|she|it|they)\\b)(?:[a-z]+ )?${HELPS}|(?:what|which|whose) (?!(?:i|we|you|he|she|it|they|the|this|that)\\b)(?:[\\w-]+ ){1,3}${HELPS}|how (?:many|much|long|often|big|far|high|late|early|soon|old|large|quickly|fast|heavy)\\b(?! (?:i|we|you|he|she|it|they|the|this|that)\\b))`, WHETHER = `${HELPS} (?:even )?(?!(?:what|why|how|which|who)\\b)${OWNER}`;
const TALK = "(?:(?:so|and|but|okay|ok|well|sorry|hey|then|now|right|oh|um|uh|remind me|tell me)[, ]+)*";
const OPENS = { which: new RegExp(`^${TALK}${WHICH}`, 'iu'), whether: new RegExp(`^${TALK}(?:${WHETHER})`, 'iu') };
const OPENS_ZH = /多少|多久|多[大长長高重宽寬远遠快]|[几幾哪谁誰](?!乎)|什[么麼]|怎[么麼]|[为為]何|[吗嗎呢]$|能不能|可不可以|是不是|有[没沒]有|[会會]不[会會]|要不要/u;
/** Is a sentence a question, though it has no question mark? Not "What we need is time", "Which is fine" or "没什么". */
function asksAloud(sentence) {
  if (WRITTEN_HAN.test(sentence)) { return sentence.replace(/[。.!！\s]+$/u, '').split(/[，,]/u).some((c) => OPENS_ZH.test(c) && !/再(?:说|說|聊|看|定)|[他她][问問]我|[没沒](?:什[么麼]|多少|[几幾])|[几幾多什哪谁誰怎].{0,6}[都也]|不知道|不管|[无無][论論]|好[几幾]|有[几幾]个|有[几幾]個|多少有|[哪那][里裡]哪|[几幾]乎|十[几幾]|[几幾]十/u.test(c)); }
  return !/^\W*(?:so |and |but )?which (?:is|was) (?:why|what|how|where|when)\b/i.test(sentence) && !/^\W*(?:is|was) (?:that|this|it) (?:right|so|ok|okay|true|correct)\W*$/i.test(sentence) && clausesOf(plain(sentence).trim()).some((c) => OPENS.which.test(c) || OPENS.whether.test(c)) && !/!\s*$/.test(sentence);
}
const clausesOf = (s) => s.split(/[,;]\s+|\s(?=(?:then|so|and|but) (?:are|is|do|does|can|what|when|how|who|which) )/i);

// The numbers in a text, however they are written: "3:30", "half past three", "三点半". Used to tell a
// number the model made up from the same number in another form.
const VALUE = Object.fromEntries([
  ...`zero|${UNITS}|${TEENS}`.split('|').map((x, i) => [x, i]), ...TENTHS.split('|').map((x, i) => [x, 20 + 10 * i]),
  ...'zeroth|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth|sixteenth|seventeenth|eighteenth|nineteenth|twentieth'.split('|').map((x, i) => [x, i]), ['thirtieth', 30],
]);
const SCALE = { hundred: 100, thousand: 1e3, million: 1e6, billion: 1e9 };
const HAN = Object.fromEntries([...'零一二三四五六七八九'].map((c, i) => [c, i]).concat([['〇', 0], ['两', 2], ['兩', 2]]));
const HAN_SCALE = { 十: 10, 百: 100, 千: 1000, 万: 1e4, 萬: 1e4 };
/** All the values some words can stand for. strict: only what a reader would take them for (for the model's lines). */
function numbersIn(text, strict = false) {
  const t = String(text).toLowerCase().replace(/(\d),(?=\d{3})/g, '$1').replace(/百分之|万一|萬一|千万别|千萬別|十分(?![钟鐘])|一[起些定直样樣]/gu, ' '), out = new Set(), run = [];
  const add = (n) => out.add(n);
  // numbers said one after the other can be one number: "555 1234", "twenty twenty six"
  const endRun = () => { if (!strict) for (let i = 0; i < run.length; i++) for (let j = i + 1, all = run[i]; j < Math.min(run.length, i + 12); j++) add(Number(all += run[j])); run.length = 0; };
  let value = null, sum = 0, last = '', at = 0;                             // the number in words that is being read
  const endWord = () => { if (value !== null) { add(sum + value); run.push(String(sum + value)); } value = null; sum = 0; last = ''; };
  for (const m of t.matchAll(/\d+|[a-z]+|[零〇一二两兩三四五六七八九十百千万萬]+/gu)) {
    const x = m[0], between = t.slice(at, m.index); at = m.index + x.length;
    if (/[^\s-]/.test(between)) { endWord(); endRun(); }
    if (/^\d/.test(x)) { endWord(); add(Number(x)); run.push(x); last = 'digits'; value = null; sum = Number(x); continue; }
    if (SCALE[x]) {
      if (last === 'digits') { add(sum * SCALE[x]); sum = 0; last = ''; continue; }
      if (value === null) { if (/\ba $/.test(t.slice(0, m.index))) value = SCALE[x]; last = 'scale'; continue; }
      if (x === 'hundred') value *= 100; else { if (!strict) add(value); sum += value * SCALE[x]; value = 0; }
      last = 'scale'; continue;
    }
    if (x in VALUE) {
      const v = VALUE[x];
      if (value !== null && (last === 'scale' || (last === 'ten' && v > 0 && v < 10))) value += v;
      else { if (last === 'digits') { sum = 0; last = ''; } endWord(); value = v; }
      if (strict && v < 3 && last !== 'ten' && last !== 'scale') { value = null; last = ''; continue; }   // "one of the two"
      last = v >= 20 && v % 10 === 0 ? 'ten' : 'one'; continue;
    }
    if (x === 'and' && last === 'scale') continue;
    if (/^[a-z]/.test(x)) { if (last === 'digits') { sum = 0; last = ''; } if (x === 'point' && !strict && value !== null) add(value); endWord(); endRun(); if (x === 'dozen' || x === 'noon' || x === 'midnight') add(12); if (x === 'half') add(30); if (x === 'quarter') { add(15); add(45); } continue; }
    // Mandarin
    endWord(); let total = 0, part = 0, digit = null, unit = 0;
    if (![...x].some((c) => HAN_SCALE[c])) { const n = Number([...x].map((c) => HAN[c]).join('')); if (!strict || n > 2) add(n); if (!strict) for (const c of x) add(HAN[c]); continue; }
    for (const c of x) {
      const by = HAN_SCALE[c];
      if (!by) { digit = HAN[c]; if (!digit) unit = 0; continue; }
      if (by === 1e4) { total += (part + (digit ?? 0) || 1) * by; part = 0; } else part += (digit ?? 1) * by;
      digit = null; unit = by;
    }
    add(total + part + (digit ?? 0)); if (digit && unit > 10) add(total + part + digit * unit / 10);       // 一千二: 1200
  }
  if (last === 'digits') sum = 0;
  endWord(); endRun();
  if (/[点點]半|半(?:个|個)?(?:小时|小時)/u.test(t)) add(30);
  if (/[一三]刻/u.test(t)) { add(15); add(45); }
  if (strict) return out;
  for (const n of [...out]) {
    if (n >= 1 && n <= 12) { if (/\bto\b|差/u.test(t)) add(n === 1 ? 12 : n - 1); }                      // "quarter to six": 5:45
    if (n >= 5 && n < 30 && /\bto\b|差/u.test(t)) add(60 - n);
  }
  const late = /\bpm\b|p\.m\.|afternoon|evening|tonight|下午|晚上/u.test(t);
  for (const n of [...out]) { if (late && n < 12) add(n + 12); if (n > 12 && n < 24) add(n - 12); }
  return out;
}
/** Does a line hold a number that nobody said? A small model makes them up, and a wrong time is worse than none. */
export function madeUpNumber(line, said) {
  const heard = numbersIn(said);
  return [...numbersIn(line, true)].some((n) => n && !heard.has(n));
}
const CHATTER = /^(?:#|```|(?:sure|certainly|okay|ok|of course)[\s.!,]*$|here (?:is|are)\b|the following (?:is|was)\b|note:|let me know\b|好的|(?:nothing|none|没有|沒有|无|無)[\s.!。！]*$)|[:：]\s*(?:nothing|none|无|無|没有|沒有)[\s.!。！]*$|[:：]$/iu;
const bare = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** Is a line only what was said, copied out at length? That is no summary. */
const copied = (line, said) => (isChinese(line) ? [...line].length > 30 : line.split(' ').length > 14) && bare(said).includes(bare(line));
/** The lines of the model's reply that can be shown; [] when there are none. */
export function readMissed(reply, said) {
  const seen = new Set();
  return String(reply ?? '').split('\n').map((l) => tidyLine(l).replace(/^(?:sure|certainly|okay|ok|of course)\b[,.!]*\s*(?:so\b,?\s*)?(?=\S)/i, '').replace(/^(?:here (?:is|are)\b[^:]{0,60}:|summary:)\s*(?=\S)/i, ''))
    .filter((l) => { const same = l.toLowerCase().replace(/[\s.!。！]+$/u, ''); if (!same || seen.has(same)) return false; seen.add(same); return !CHATTER.test(l) && !copied(l, said) && !madeUpNumber(l, said); }).slice(0, 3)
    .map((l) => ([...l].length > 120 ? `${[...l].slice(0, 117).join('')}...` : l));
}
const TAG = /^(?:right|ok|okay|yeah|yes|no|you know|see|really|what|huh|isn't it|对吧|對吧|是吧|好吗|好嗎|是吗|是嗎)[?？]$/iu;
const TAGGED = /[,，]\s*(?:right|okay|ok|yeah|huh|you know|isn't it|对吧|對吧|是吧|对不对|對不對)[?？]$/iu;
const CALLED = "(?:(?:so|and|okay|ok|well|sorry|hey|just|then|\\w+,)[, ]+)*";
const ASKS = new RegExp([
  '[?？]$', '(?:吗|嗎|呢)[。.]?$', `^${CALLED}(?:can|could|would|will|do|did|are|have) you\\b`,
  `^${CALLED}(?:please|let me know|tell me|i need you to|i(?: was|'m| am) wondering if you|make sure you|don't forget|remember to)\\b`,
  '^(?:[\\u4e00-\\u9fff]{1,4}[，,])?(?:请|請|麻烦|麻煩|帮我|幫我|记得|記得|你能|能不能)',
].join('|'), 'iu');
/** The last thing that was asked, in the words it was said in, and the two sentences after it ("By Friday at
 *  three."): { words, after }, both '' when nothing was. Found without the model: a small one makes a question up. */
function findAsked(text) {
  const plain = String(text ?? '').replace(/\b([ap])\.m\.(?=\s+[A-Z]|\s*$)/g, '$1m.').replace(/\b([ap])\.m\./g, '$1m').replace(/’/g, "'");       // its full stops end no sentence
  const sentences = plain.match(/[^.!?。！？]+(?:[.](?=[^\s.!?])[^.!?。！？]*)*[.!?。！？]*/gu)?.map((s) => s.trim()).filter(Boolean) ?? [];
  const asked = (i) => (ASKS.test(sentences[i]) || asksAloud(sentences[i])) && !TAG.test(sentences[i]);
  let i = sentences.length - 1;
  while (i >= 0 && !(asked(i) && !TAGGED.test(sentences[i]))) i--;
  if (i < 0) { i = sentences.length - 1; while (i >= 0 && !asked(i)) i--; }                               // "You are coming, right?" when there is nothing better
  if (i < 0) return { words: '', after: '' };
  // "The report is due on Friday. Can you do that?" needs the sentence before it, and "For ten people? On Monday?" the one before that
  const zh = isChinese(sentences[i]), brief = (s) => (zh ? s.length < 7 : s.split(' ').length < 6);
  let all = sentences[i];
  for (let j = i - 1; j >= 0 && j >= i - 3; j--) {
    const more = `${sentences[j]}${zh ? '' : ' '}${all}`;
    if ([...more].length > (zh ? 90 : 180) || !(brief(sentences[j + 1]) || (/[?？]$/.test(sentences[j + 1]) && /[?？]$/.test(sentences[j]) && !TAG.test(sentences[j])))) break;
    all = more;
  }
  return { words: all, after: sentences.slice(i + 1, i + 3).join(zh ? '' : ' ') };
}
export const lastAsked = (text) => findAsked(text).words;
const NEWEST = 1500;                        // characters: a question older than this is over
const newest = (text) => (text.length > NEWEST ? text.slice(-NEWEST).replace(/^[^.!?。！？]*[.!?。！？]\s*/u, '') : text);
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
  group: 'people',
  says: [
    { en: 'Start captions', zh: '开始字幕', command: true, about: { en: 'Shows what people around you say, as text. Ask them first.', zh: '把周围的人说的话显示成文字。请先问他们。' } },
    { en: 'Listen along', zh: '旁听', command: true, about: { en: 'A tap then shows what you were asked. Ask them first.', zh: '轻点就能看别人问了你什么。请先问他们。' } },
  ],
  ready: ({ cfg }) => !speechGoesOut(cfg),
  match: (text) => { const want = captionsRequest(text); return want && { want }; },
  async run({ want }, ctx) {
    const say = (words) => words[ctx.zh ? 'zh' : 'en'];
    if (want === 'stop') return { reply: say(REPLY.stop) };
    if (speechGoesOut(ctx.cfg)) return { reply: say(NO_SPEECH) };
    return { reply: say(REPLY[want]), tool: { kind: 'captions', do: 'start', listen: want === 'listen', several: ctx.cfg.languages?.length !== 1 } };    // none named: any language
  },
  phone: {
    /** A sign that the computer is still there, while nobody speaks. */
    'GET captions': () => ({ ok: true }),
    /** One piece of sound -> { text, lang, held }. lang (query): the language the same phrase was in a moment ago. */
    async 'POST captions-hear'(ctx, { query, body }) {
      if (!Buffer.isBuffer(body) || !body.length || body.length > MOST_SOUND) throw Object.assign(new Error('Send up to 30 seconds of sound.'), { status: 400 });
      if (speechGoesOut(ctx.cfg)) throw Object.assign(new Error(NO_SPEECH.en), { status: 403 });
      const lang = query.get('lang');
      const { text, language } = await ctx.hear(body, /^[a-z]{2,3}$/.test(lang ?? '') ? [lang] : ctx.cfg.languages ?? []).catch(quietly);
      const said = cleanTranscript(text);
      return { text: looped(said) ? '' : said, lang: language ?? '', held: worthHolding(said) };
    },
    /** What was said -> { words } the last request as it was said, and { lines } from the model on this computer
     *  ([] when it has nothing to use). here: is there such a model? */
    async 'POST captions-missed'(ctx, { body }) {
      const text = textOf(body), here = modelIsHere(ctx.cfg), words = lastAsked(newest(text));
      if (!text) return { lines: [], words, here };
      const reply = await model(ctx, MISSED, text, (sofar) => sofar.split('\n').slice(0, -1).filter((l) => l.trim()).length >= 4);
      return { lines: readMissed(reply, text), words, here, mark: ctx.mark };
    },
    /** What was said -> { words, after }: the last request as it was said, and what followed it. '' when there is no plain one. */
    'POST captions-asked': (ctx, { body }) => findAsked(textOf(body)),
  },
};
