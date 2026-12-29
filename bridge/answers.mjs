// What can be done with an answer that is already there: more of it, shorter, in plain words,
// in the other language; and a question that was misheard, put right. The words the model gets,
// how the wearer's own words are recognised, and how the reply is checked. Kept apart from
// server.mjs so that it can be checked without a model.
import { isChinese } from './lib.mjs';

export const AGAIN = ['more', 'shorter', 'simply', 'mandarin', 'english'];

// The instruction is written in the language the reply has to come in: asked in English for a
// Chinese text, a small model (Qwen 2.5 1.5B, Gemma 3 1B) tends to reply in English.
const REWRITE = {
  en: {
    system: 'You rewrite texts for a very small display. Reply with the new text only, in English, in plain text with no markdown or lists.',
    shorter: 'Say this answer again in one sentence of at most 12 words. Keep the names and numbers that matter.',
    simply: 'Explain this answer in plain everyday words, as you would to a ten-year-old, in at most 3 short sentences.',
    english: 'Translate this text into English. Reply with the translation only.',
    question: 'Question', answer: 'Answer',
  },
  zh: {
    system: '你为很小的显示屏改写文字。只回复改写后的文字，用中文，不用列表，不加说明。',
    shorter: '把这个回答压缩成一句话，不超过20个字，保留重要的名字和数字。',
    simply: '用日常的大白话解释这个回答，让十岁的孩子也能听懂，最多三句短句。',
    mandarin: '把这段文字翻译成中文。只回复译文。',
    question: '问题', answer: '回答',
  },
};
const OWN_LANGUAGE = {                     // an answer in neither English nor Chinese: keep to its language
  system: 'You rewrite texts for a very small display. Reply with the new text only, in the same language as the answer, in plain text with no markdown or lists.',
};
const MORE = {
  en: 'Tell me more about that, in at most 3 short sentences. Only facts you are sure of and have not given yet. Plain text, no lists.',
  zh: '请再多讲一些，最多三句短句，只讲你有把握、还没有说过的内容。不用列表。（请用中文回答）',
};

// An answer that ends in "..." was stopped, or ran out of room.
const GO_ON = {
  en: 'Your last answer was broken off. Go on exactly where it stopped, in at most 3 short sentences, without starting again or repeating anything. Plain text, no lists.',
  zh: '你上一个回答中断了。请从中断的地方接着说，最多三句短句，不要重新开始，也不要重复。不用列表。（请用中文回答）',
};

/** What to ask the model to change an answer: { system, want }, or for "more" { want }, which
 *  goes at the end of the conversation. */
export function askAgain(how, { question, answer }) {
  const chinese = isChinese(answer);
  if (how === 'english' && !chinese && ENGLISH.test(answer)) how = 'simply';          // "in English, please", about English: in plain words
  if (how === 'more') return { want: (answer.endsWith('...') ? GO_ON : MORE)[chinese ? 'zh' : 'en'] };
  const words = REWRITE[how === 'mandarin' || (chinese && how !== 'english') ? 'zh' : 'en'];
  const translating = how === 'mandarin' || how === 'english';
  const latin = /^[\u0000-\u024f\u2000-\u206f\u20a0-\u20cf]*$/.test(answer);
  const system = !translating && !chinese && !(latin && ENGLISH.test(answer)) ? OWN_LANGUAGE.system : words.system;
  return { system, want: translating ? `${words[how]}\n\n${answer}` : `${words.question}: ${question}\n${words.answer}: ${answer}\n\n${words[how]}` };
}
const ENGLISH = /\b(?:the|is|are|was|were|of|and|to|in|it|you|a|an|yes|no|for|with|by)\b/i;

/** Did the reply come in the language that was asked for? */
export const rightLanguage = (how, reply) => (how === 'mandarin' ? isChinese(reply) : how === 'english' ? !/[\u3400-\u9fff]/.test(reply) || !isChinese(reply) : true);

const bare = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
/** "More" without the sentences at its start that say again what the answer said. partial: it is
 *  still being written, so an unfinished sentence that may be one of those is held back. */
export function onlyNew(before, after, partial = false) {
  const was = bare(before);
  let rest = String(after ?? '').trim();
  for (;;) {
    const sentence = rest.match(/^[\s\S]*?(?:[.!?]["”’)]*\s+|[。！？]["”』」]*\s*|\n+)/)?.[0] ?? '', words = bare(sentence);
    if (words.length < (isChinese(sentence) ? 5 : 12) || !was.includes(words)) break;
    rest = rest.slice(sentence.length);
  }
  return partial && was.includes(bare(rest)) ? '' : rest;
}
/** True when a reply adds nothing: "more" that says the same again, "shorter" that is not. */
export function nothingNew(how, before, after) {
  const was = bare(before), now = bare(after);
  if (!now) return true;
  if (how === 'more') return was.includes(now);
  if (how === 'shorter') return now.length >= was.length;
  return false;
}

const NOTHING = {
  en: { more: 'That is all.', shorter: 'It is already short.', simply: 'The model could not put it more simply.', mandarin: 'The model could not say it in Mandarin.', english: 'The model could not say it in English.' },
  zh: { more: '没有更多了。', shorter: '已经很短了。', simply: '模型没能说得更简单。', mandarin: '模型没能用中文说。', english: '模型没能用英文说。' },
};
/** What the wearer is told when a change brought nothing. */
export const nothingText = (how, question) => NOTHING[isChinese(question) ? 'zh' : 'en'][how];

// ---- recognising what the wearer says about an answer -------------------------------------
// Narrow on purpose, and only used when there is an answer to change: whole sentences, not
// sentences that begin this way ("say that in English" but not "how do I say that in English").
const POLITE = /^(?:(?:please|ok|okay|hey|can you|could you|would you)[\s,]+)+/i;
const tidy = (s) => String(s ?? '').replace(/’/g, "'").trim().replace(/[\s.!?,。！？，、]+$/u, '').replace(/\s+/g, ' ');
const IT = "(?:it|that's|that|this|the answer|that answer|your answer)";
const SAID = [
  ['shorter', new RegExp(`^(?:(?:(?:make|say|keep) ${IT} )?(?:a (?:bit|little) |much )?(?:shorter|short|more briefly|briefer)|(?:say|put) ${IT} in (?:one sentence|a few words|fewer words)|shorten ${IT}|too long|(?:the )?short version)$`, 'i')],
  ['simply', new RegExp(`^(?:(?:explain|say|put) (?:${IT} )?(?:(?:more |a bit more )?simply|(?:in )?(?:a )?simpler(?: words| terms| way)?|in (?:simple|plain|easy) (?:words|terms|english|language))|(?:make ${IT} )?simpler|simplify(?: ${IT})?|explain ${IT} (?:to me )?like i(?:'?m| am) (?:five|5|ten|10|a child))$`, 'i')],
  ['mandarin', new RegExp(`^(?:(?:say|repeat|translate|give me|show me|put)?(?: ?${IT})?(?: again)? ?(?:in|into|to) (?:mandarin|chinese)(?: chinese)?)$`, 'i')],
  ['english', new RegExp(`^(?:(?:say|repeat|translate|give me|show me|put)?(?: ?${IT})?(?: again)? ?(?:in|into|to) english)$`, 'i')],
  ['more', /^(?:(?:tell|show|give) me more(?: about (?:it|that|this))?|say more(?: about (?:it|that|this))?|more(?: details?)?|more about (?:it|that|this)|go on|keep going|continue|and then)$/i],
  ['new', /^(?:(?:start |begin )?(?:a )?new conversation|start over|start again from the beginning|new topic|change (?:the )?(?:topic|subject)|forget what i(?: have|'ve)?(?: just)? (?:said|told you))$/i],
  ['wrong', /^(?:no[\s,]+)?(?:that'?s|that is|this is|it'?s) not what i (?:said|asked|meant)$|^(?:no[\s,]+)?i didn'?t (?:say|ask) (?:that|this)$|^you (?:misheard|heard) (?:me|that|me wrong|that wrong)$/i],
];
const ZH_SAID = [
  ['shorter', /^(?:再|说|說|讲|講)?(?:简短|簡短|短|简洁|簡潔)(?:一)?(?:点|點|些)$|^(?:长话短说|長話短說|太长了|太長了|一句话说|一句話說)$/u],
  ['simply', /^(?:(?:用)?(?:简单|簡單)(?:一)?(?:点|點|些)?(?:的话|的話)?(?:说|說|解释|解釋|讲|講)?(?:一下)?|(?:说|說|讲|講|解释|解釋)(?:得)?(?:简单|簡單)(?:一)?(?:点|點|些)?|通俗(?:一)?(?:点|點|些)?(?:说|說|解释|解釋)?)$/u],
  ['english', /^(?:翻译成|翻譯成|(?:请)?用|換成|换成)(?:英文|英语|英語)(?:再)?(?:说|說|讲|講|回答)?(?:一遍|一次)?$/u],
  ['mandarin', /^(?:翻译成|翻譯成|(?:请)?用|換成|换成)(?:中文|普通话|普通話|国语|國語|汉语|漢語)(?:再)?(?:说|說|讲|講|回答)?(?:一遍|一次)?$/u],
  ['more', /^(?:(?:再)?(?:多)?(?:说|說|讲|講)(?:一)?(?:点|點|些)|(?:说|說|讲|講)(?:得)?(?:详细|詳細)(?:一)?(?:点|點|些)|详细(?:一)?点|詳細(?:一)?點|继续|繼續|接着说|接著說|还有呢|還有呢)$/u],
  ['new', /^(?:(?:开始|開始|来|來)?(?:一)?(?:个|個)?新(?:的)?(?:对话|對話|话题|話題)|重新开始|重新開始|换个话题|換個話題)$/u],
  ['wrong', /^(?:不[是对對]?[，, ]*)?(?:我(?:说|說|问|問)的不是(?:这个|這個|这|這)|我(?:没|沒)(?:这么|這麼)?(?:说|說)(?:这个|這個)?|(?:你)?(?:听错|聽錯)(?:了)?)$/u],
];
/** New words that follow "Summarize this" or "Translate into English" are what is worked on, not the
 *  answer before: after a colon or in quotes anything that does not just say how. After a comma or a
 *  pause it is far more often a reason ("..., it is way too long"): only about ten words or more (twenty
 *  characters of Chinese) that do not talk about the request. Else the sentence is read as it always was. */
const LANGUAGE = '(?:english|chinese|mandarin|japanese|korean|french|german|spanish|italian|portuguese|russian|arabic)';
const REQUEST = `(?:(?:please|can you|could you) )*(?:summari[sz]e(?: (?:this|that|it))?|translate(?: (?:this|that|it))?(?: (?:in)?to ${LANGUAGE})?)`;
const REQUEST_ZH = '(?:请|請|帮我|幫我)?(?:把(?:这句|這句|这段|這段|它|这个|這個))?(?:(?:总结|總結)(?:一下|这段|這段)?|(?:翻译|翻譯)成?(?:[英中日法德韩韓俄]文|[日英](?:语|語)|西班牙(?:语|語))?)';
const NEW_WORDS = [
  new RegExp(`^${REQUEST} ?([:：,，.…—]| - )[\\s.…]*(\\S[\\s\\S]*)$`, 'i'),
  new RegExp(`^${REQUEST_ZH} ?([:：,，。…—])[\\s。…]*(\\S[\\s\\S]*)$`, 'u'),
];
const QUOTED = [
  new RegExp(`^(?:${REQUEST}|${REQUEST_ZH}) ?[:：,，]? ?["“「『][^"“”」』]*\\p{L}[^"“”」』]*["”」』][.。!！?？]?$`, 'iu'),
  new RegExp(`^(?:(?:please|can you|could you) )*translate ["“][^"“”]*\\p{L}[^"“”]*["”] (?:in)?to ${LANGUAGE}[.?]?$`, 'iu'),
];
const HOW = /^(?:and|but|also|make|keep|use|with|without|not|no|please|so|in|into|if|as|thank|for|again|shorter|longer|briefer|brief|shortly|quickly|now)\b|^(?:但|别|別|不要|不用|再|请(?!问)|請(?!問)|并|並|而且|用|更|然后|然後|谢|謝|麻烦|麻煩|快点|快點)/iu;
const ABOUT_REQUEST = /\b(?:it|that|this)(?: is|['’]s| was)?(?: \w+)? too\b|\bi (?:only|can['’]?t|cannot|can not|couldn['’]?t|could not|mean|meant|didn['’]?t (?:catch|get|understand|hear|follow)|don['’]?t (?:understand|get|follow|have time))\b|\bone sentence\b|\bshort(?:er)? version\b|\bmy [\w'’]+ (?:can['’]?t|cannot|can not|does ?n['’]?t|does not|won['’]?t)\b|太长|太長|一句|看不懂|看不完|听不懂|聽不懂/iu;
export function summarizesOwn(text) {
  const s = String(text ?? '').trim();
  if (QUOTED.some((r) => r.test(s))) return true;
  const [, mark, own = ''] = NEW_WORDS.map((r) => r.exec(s)).find(Boolean) ?? [];
  if (!own || HOW.test(own)) return false;
  if (/[:：]/.test(mark)) return true;
  if (ABOUT_REQUEST.test(own)) return false;
  return (own.match(/\p{Script=Han}/gu) ?? []).length >= 20 || (own.match(/(?!\p{Script=Han})[\p{L}\p{N}'’]+/gu) ?? []).length >= 10;
}

/** 'shorter', 'simply', 'mandarin', 'english', 'more', 'new' or 'wrong' when a sentence asks
 *  just that about the last answer; null for anything else. */
export function spokenAgain(text) {
  const s = tidy(text);
  if (!s || s.length > 60 || summarizesOwn(text)) return null;
  if (isChinese(s)) {
    // "能简单一点说吗" asks for it; "简单吗" (is it simple?) is a question of its own
    const asks = /^(?:请|請|麻烦|麻煩|帮我|幫我|给我|給我|你能|能不能|能|可以)+/u;
    const zh = s.replace(/[，, ]*(?:吧|好吗|好嗎|可以吗|可以嗎|行吗|行嗎)$/u, '').replace(asks, '').replace(asks.test(s) ? /[吗嗎]$/u : /$^/u, '');
    return ZH_SAID.find(([, r]) => r.test(zh))?.[0] ?? null;
  }
  const en = s.replace(POLITE, '').replace(/[\s,]+please$/i, '');
  return SAID.find(([, r]) => r.test(en))?.[0] ?? null;
}

// ---- "No, I said Australia" ----------------------------------------------------------------
/** How alike two words sound, 0 to 1. Speech is misheard by its sound, so vowels count for
 *  little and letters that sound alike are taken as one. */
export function alike(a, b) {
  const sound = (s) => bare(s).normalize('NFD').replace(/\p{M}/gu, '').replace(/ph/g, 'f').replace(/ck|[cq]/g, 'k').replace(/z/g, 's').replace(/(.)\1/g, '$1');
  const x = sound(a), y = sound(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  let row = Array.from({ length: y.length + 1 }, (_, i) => i);
  const vowel = (c) => /[aeiouy]/.test(c);
  for (let i = 1; i <= x.length; i++) {
    const next = [i];
    for (let j = 1; j <= y.length; j++) {
      const change = x[i - 1] === y[j - 1] ? 0 : vowel(x[i - 1]) && vowel(y[j - 1]) ? 0.4 : 1;
      next[j] = Math.min(row[j - 1] + change, row[j] + (vowel(x[i - 1]) ? 0.7 : 1), next[j - 1] + (vowel(y[j - 1]) ? 0.7 : 1));
    }
    row = next;
  }
  return 1 - row[y.length] / Math.max(x.length, y.length);
}
const SOUNDS_LIKE = 0.5;
const ASKS = /^(?:what|who|whom|whose|when|where|which|why|how|is|are|was|were|do|does|did|can|could|will|would|should|may|set|make|tell|show|give|start|quiz|translate|explain)\b/i;

// Numbers are heard wrong by their sound too ("30" for "13"), but written in digits they look
// nothing alike: they are compared as words, and only a number takes the place of a number.
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = '. . twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const NUMBER_WORD = new RegExp(`^(?:(?:${TENS.slice(2).join('|')})(?:-(?:${ONES.slice(1, 10).join('|')}))?|${ONES.join('|')}|hundred|thousand|million)$`, 'i');
const DIGITS = /^([$€£]?)(\d[\d.,:]*?)(%?)([.,!?;:]*)$/;
const UNIT = /^(?:sec|min|hour|day|week|month|year|percent|dollar|euro|pound|cent|degree|mile|kilomet|met(?:er|re)|centimet|feet|foot|inch|gram|kilo|lit(?:er|re)|cup|people|person|times)/i;
const spoken = (n) => (/^\d{1,2}$/.test(n) ? (n < 20 ? ONES[Number(n)] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`) : n);
const endOf = (word) => word.match(/[.,!?;:]*$/)[0];
/** The numbers among words, each as { i, n, sound, before, after }. */
function numbersIn(words) {
  const found = [];
  for (let i = 0; i < words.length; i++) {
    const d = words[i].match(DIGITS);
    if (d) { found.push({ i, n: 1, sound: spoken(d[2]), before: d[1], after: d[3], end: d[4] }); continue; }
    let n = 0;
    while (i + n < words.length && NUMBER_WORD.test(words[i + n].replace(/[.,!?;:]*$/, '')) && !(n && endOf(words[i + n - 1]))) n++;
    if (n) { found.push({ i, n, sound: words.slice(i, i + n).join(' '), before: '', after: '', end: endOf(words[i + n - 1]) }); i += n - 1; }
  }
  return found;
}
function rightNumber(question, meant) {
  const words = question.match(/\S+/g) ?? [], said = meant.split(' '), [number] = numbersIn(said);
  if (!number || number.i !== 0) return null;
  const unit = said.slice(number.n), kind = (x) => x.before + x.after;
  if (unit.length > 1 || (unit.length && !UNIT.test(unit[0]))) return null;
  const all = numbersIn(words), same = all.filter((x) => kind(x) === kind(number));
  const old = (kind(number) && same.length ? same : all).map((x) => ({ ...x, score: alike(x.sound, number.sound) })).sort((a, b) => b.score - a.score)[0];
  if (!old || old.sound.toLowerCase() === number.sound.toLowerCase()) return null;
  const next = words[old.i + old.n] ?? '', takes = unit.length && UNIT.test(next) ? 1 : 0;
  let put = said.slice(0, number.n).join(' ');
  if (!kind(number) && /^\d/.test(put)) put = old.before + put + old.after;
  if (unit.length) put += ` ${unit[0]}`;
  return [...words.slice(0, old.i), put + (takes ? endOf(next) : old.end), ...words.slice(old.i + old.n + takes)].join(' ');
}

const sounds = (words) => words.map((w) => { const d = w.replace(/[.,!?;:]*$/, '').toLowerCase(); return spoken(d); });
/** "fifty plus fifteen" for the thirty of "thirty plus fifteen?": what the question goes on with is not said twice. */
function withoutTwice(right, rest) {
  const words = right.split(' '), next = sounds(rest.trim().split(/\s+/));
  for (let n = 1; n < words.length; n++) if (sounds(words.slice(n)).every((w, i) => w === next[i])) return words.slice(0, n).join(' ');
  return right;
}
/** "not thirty, fifty" when the question has 30. */
function swapNumber(question, wrong, right) {
  const words = question.match(/\S+/g) ?? [], old = numbersIn(words).find((x) => x.sound.toLowerCase() === (numbersIn(wrong.split(' '))[0]?.sound ?? '').toLowerCase());
  if (!old) return null;
  const rest = words.slice(old.i + old.n);
  return [...words.slice(0, old.i), old.before + withoutTwice(right, rest.join(' ')) + old.after + old.end, ...rest].join(' ');
}

// "No, I said Anna" after "the slides on Thursday": "on" sounds like it, and an app would note it so. In a question it can be what was misheard ("in to minutes")
const LITTLE = /^(?:an?|the|on|in|at|to|of|for|and|or|by|is|i|my)$/i;
/** Puts the words that were meant in the place of those that sound most like them. */
function putRight(question, meant, enough, noted) {
  const words = question.match(/\S+/g) ?? [], size = meant.split(' ').length;
  let best = null;
  for (let n = Math.max(1, size - 1); n <= size + 2; n++) {
    for (let i = 0; i + n <= words.length; i++) {
      if (noted && n === 1 && LITTLE.test(words[i]) && !LITTLE.test(meant)) continue;
      const score = alike(words.slice(i, i + n).join(' '), meant);
      if (score > (best?.score ?? enough - 0.001)) best = { score, i, n };
    }
  }
  if (!best || best.score === 1) return null;
  const end = words[best.i + best.n - 1].match(/(?:'s)?[.,!?;:]*$/)[0];
  return [...words.slice(0, best.i), meant.replace(/(?:'s)?$/, '') + end, ...words.slice(best.i + best.n)].join(' ');
}

const KINDS = ['(?:mon|tues|wednes|thurs|fri|satur|sun)day', 'january|february|march|april|may|june|july|august|september|october|november|december', 'yesterday|today|tomorrow|tonight'];
// "No, Friday" after "... tomorrow": only of what an app noted. After "what day is tomorrow?" it is no other question, and "tonight at nine" would become nine in the morning
const NOTED_KINDS = [`${KINDS[0]}|${KINDS[2]}`, KINDS[1]];
/** Are there words in it that nobody said? correction() adds them for the model, when what was meant has no place in the question. No app gets them. */
export const unsaid = (text) => /\(I said: |（我[说說]的是：/u.test(String(text ?? ''));
const CHAT = /^(?:an?|the|so|yes|no|not|it|that|this|to|i|we|you|hi|hello|nothing|never|too|sorry|thanks?|please|ok|okay|stop|wait|forget|cancel|leave|close|enough|more|need|don't|that's)\b/i;

/** The question the wearer meant, when a sentence puts the last one right; else null.
 *  "No, I said Australia" after "What is the capital of Austria?" -> "What is the capital of Australia?"
 *  noted: an app noted that last sentence (features/hears.mjs), so it is no question. */
export function correction(text, last, noted = false) {
  const s = tidy(text).replace(/\b[A-Z][a-z]{1,3}(?:-[a-z]{1,4}){2,}\b/g, (w) => w.replaceAll('-', '')), was = String(last ?? '').replace(/’/g, "'").trim();
  if (!s || !was || s.length > 300) return null;
  if (isChinese(s)) return zhCorrection(s, was, noted);
  // a day takes the place of a day, a month of a month, and never that of a name that sounds like it
  const dated = s.match(/^(no[\s,.]+(?:no[\s,.]+)?)?(?:sorry[\s,.]+)?(?:i (?:said|meant)[\s,:]+)?([a-z]+)[.!]*$/i);
  const kind = dated && /\b(?:no|i)\b/i.test(s) && (noted ? NOTED_KINDS : KINDS).find((k) => new RegExp(`^(?:${k})$`, 'i').test(dated[2]));
  if (kind) {
    const there = [...was.matchAll(new RegExp(`\\b(?:${kind})\\b`, 'gi'))];
    if (there.length === 1 && there[0][0].toLowerCase() !== dated[2].toLowerCase()) {
      const [day] = there, front = was.slice(0, day.index);               // "on Friday" becomes "tomorrow", and not "on tomorrow"
      return (/^(?:yesterday|today|tomorrow|tonight)$/i.test(dated[2]) ? front.replace(/\b(?:on |(?:on )?(?:next|this|last) )$/i, '') : front) + dated[2] + was.slice(day.index + day[0].length);
    }
    return /\bi (?:said|meant)\b/i.test(s) && dated[1] ? `${was.replace(/[.?!\s]+$/, '')} (I said: ${dated[2]})` : null;
  }
  const swap = (wrong, right) => {
    // "not May, what about June?" is a new question
    if (ASKS.test(right) || /^(?:just|only|maybe|really|but|and)\b/i.test(right) || right.split(' ').length > wrong.split(' ').length + 2) return null;
    const at = was.toLowerCase().search(new RegExp(`(?<![\\p{L}\\p{N}])${wrong.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'u'));
    if (at === -1) return NUMBER_WORD.test(wrong) || DIGITS.test(wrong) ? swapNumber(was, wrong, right) : null;
    return was.slice(0, at) + withoutTwice(right, was.slice(at + wrong.length)) + was.slice(at + wrong.length);
  };
  // "not Austria, Australia" and "I said Australia, not Austria": only for words that were in the question
  const not = s.match(/^(?:no[\s,.]+)?(?:i (?:said|meant) )?not (.{1,60}?)(?:[,.;]\s*|\s+but\s+)(?:i (?:said|meant) )?(.{1,60})$/i);
  if (not) { const right = swap(not[1], not[2]); if (right) return right; }
  const said = s.match(/^(no[\s,.]+(?:no[\s,.]+)?)?(?:sorry[\s,.]+)?(?:that'?s not what i said[\s,.]+)?i (?:said|meant|was saying|was asking(?: about)?|asked(?: about)?)[\s,:]+(.+)$/i);
  if (!said) {                                                            // just "No, Australia": only for what sounds a lot like it
    const [, word] = s.match(/^(?:no[\s,.]+)+(.{1,40})$/i) ?? [];
    if (!word || /[,.;!?]/.test(word) || word.split(' ').length > 3 || ASKS.test(word) || CHAT.test(word)) return null;
    return rightNumber(was, word) ?? putRight(was, word, 0.6, noted);
  }
  const but = said[2].match(/^(.{1,60}?)[,.;]?\s+not\s+(.{1,60})$/i);
  if (but) { const right = swap(but[2], but[1]); if (right) return right; }
  const meant = said[2].replace(/^["“]|["”]$/g, '').replace(/^(?:about|the word) /i, '');
  const count = meant.split(' ').length, sure = Boolean(said[1]);
  // The whole question said again. Without "no" in front it has to sound like the last one:
  // "I said yes to the job, is that wise?" is a question of its own.
  if (count >= 4 && ASKS.test(meant) && (sure || alike(meant, was) >= SOUNDS_LIKE)) return meant.charAt(0).toUpperCase() + meant.slice(1) + (/\?$/.test(was) ? '?' : '');
  // without "no" in front, everyday talk ("I said a lot", "I said yes") is not a correction
  if (!sure && (count > 3 || CHAT.test(meant))) return null;
  if (count > 6) return sure && alike(meant, was) >= SOUNDS_LIKE ? meant : null;
  const first = meant.match(/^([^,.;!]+)[,.;!]/)?.[1], begins = first && first.split(' ').length <= 3 && putRight(was, first, SOUNDS_LIKE, noted);     // "Australia, you know, Sydney"
  if (begins) return begins;
  const right = rightNumber(was, meant) ?? putRight(was, meant, sure ? SOUNDS_LIKE : 0.6, noted);
  if (right) return right;
  // nothing in the question sounds like it: the model is told both
  return sure ? `${was.replace(/[.?!\s]+$/, '')} (I said: ${meant})` : null;
}
const ZH_NUMBER = /[零一二两兩三四五六七八九十百千\d]+/u;
const ZH_DAY = '大?[后後]天|昨天|今天|明天|(?:下?[周週]|下?(?:星期|[礼禮]拜))[一二三四五六日天]';
function zhCorrection(s, was, noted) {
  const day = noted && s.match(new RegExp(`^(?:不(?:[对對][，, ]*|是?[，, ]+)(?:(?:我(?:[说說]的)?)?是)?|我[说說]的是)[，,：: ]*(${ZH_DAY})[。！!]*$`, 'u'))?.[1];      // "不对，周五" after 明天: a day takes the place of the day. "不是周五" says which day it is not
  if (day) { const there = [...was.matchAll(new RegExp(ZH_DAY, 'gu'))]; if (there.length === 1 && there[0][0] !== day) return was.slice(0, there[0].index) + day + was.slice(there[0].index + there[0][0].length); }
  const swap = s.match(/^(?:不[对對]?[，, ]*)?(?:我(?:说|說|问|問)的)?不是(.{1,20}?)[，, ]+(?:我(?:说|說|问|問)的)?(?:而)?是(.{1,20})$/u) ;
  if (swap && was.includes(swap[1]) && !/[，,]/u.test(swap[2])) {
    // "五十加十五" for the 三十 of "三十加十五是多少": what the question goes on with is not said twice
    const at = was.indexOf(swap[1]), rest = was.slice(at + swap[1].length), twice = [...Array(swap[2].length).keys()].find((n) => n && rest.startsWith(swap[2].slice(n)));
    return was.slice(0, at) + swap[2].slice(0, twice) + rest;
  }
  const said = s.match(/^(不(?:是|对|對)?[，, ]*)?(?:我(?:说|說|问|問)的是|我是(?:说|說))[，,：: ]*(.{1,60})$/u);
  if (!said) return null;
  const meant = said[2], chars = [...meant], old = [...was];
  if (/[吗嗎呢什谁誰哪几幾多怎]/u.test(meant) && chars.length >= 5) return meant;
  const number = meant.match(ZH_NUMBER);
  if (number?.index === 0) {                                              // "十五" for "五十": a number takes the place of a number
    const share = (x) => [...x].filter((c) => number[0].includes(c)).length + [...x].filter((c, i) => c === number[0][i]).length * 1.5;       // 五十 is nearer to 三十 than to 十五
    const old = [...was.matchAll(new RegExp(ZH_NUMBER, 'gu'))].sort((a, b) => share(b[0]) - share(a[0]) || b[0].length - a[0].length)[0];
    const unit = meant.slice(number[0].length), rest = old && was.slice(old.index + old[0].length);
    if (old && old[0] !== number[0] && rest.startsWith(unit)) return was.slice(0, old.index) + meant + rest.slice(unit.length);
  }
  // the run of characters that shares most with what was meant; of equals, the one nearest in length, then the one with them in their places
  let best = null;
  for (let n = Math.max(1, chars.length - 2); n <= chars.length + 1; n++) {
    for (let i = 0; i + n <= old.length; i++) {
      const part = old.slice(i, i + n), same = chars.filter((c) => part.includes(c)).length / Math.max(chars.length, n);
      const inPlace = part.filter((c, k) => c === chars[k]).length;       // 小李 for the 小王 of 答应小王, not for its 应小
      const nearer = best && same === best.same && (Math.abs(n - chars.length) < Math.abs(best.n - chars.length) || (n === best.n && inPlace > best.inPlace));
      if ((nearer || same > (best?.same ?? 0.249)) && same < 1 && !/[的是了吗嗎在有？?，,]/u.test(part.join(''))) best = { same, i, n, inPlace };
    }
  }
  if (best) return [...old.slice(0, best.i), ...chars, ...old.slice(best.i + best.n)].join('');
  return said[1] ? `${was.replace(/[。？！?\s]+$/u, '')}（我说的是：${meant}）` : null;
}

/** Could these first words still turn out to be "Great question!" or "Here's the explanation:"?
 *  They are not shown until that is clear. */
export const opening = (sofar) => sofar.length < 60 && !/[!.:\n]\s*\S/.test(sofar)
  && /^(?:(?:oh|ah|well)[,!]?\s+)?(?:(?:that['’]?s|that is|what) an? )?(?:really |very )?(?:great|good|excellent|interesting|fantastic|wonderful)(?:$| q\w*[!.:,]?\s*$| $)|^here(?:['’]s| is| are) (?:the |an? |your )?(?:[a-z-]+ ){0,3}(?:explanation|answer|summary|version|translation)/i.test(sofar);

/** "Great question!" and "Okay, here's the explanation:" in front of an answer cost the wearer
 *  the first line: they are left out. */
export function straight(answer) {
  return String(answer ?? '')
    .replace(/^(?:(?:oh|ah|well)[,!]?\s+)?(?:(?:that'?s|that is|what) an? )?(?:really |very )?(?:great|good|excellent|interesting|fantastic|wonderful) question[!.,:]\s*/i, '')
    .replace(/^(?:(?:sure|certainly|of course|absolutely|okay|ok|alright)[!,.]\s+)?here(?:(?:['’]s| is| are) (?:the |an? |your |my )?(?:[a-z-]+ ){0,3}(?:explanation|answer|summary|version|translation|response|overview|breakdown|definition)|(?: it is|['’]s it))\b[^\n:]{0,40}:\s+(?=\S)/i, '')
    .replace(/^(?:这|這)?(?:真)?(?:是)?(?:一)?(?:个|個)?(?:很|非常)?好(?:的)?(?:问题|問題)[！!。，,]\s*/u, '');
}
