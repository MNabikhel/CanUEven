// Tools the glasses run by themselves: a timer, a checklist, a quiz. The wearer says "set a
// timer for five minutes", "make a packing list for the beach" or "quiz me on the planets",
// and the answer is a tool on the display, not text about one.
//
// The tools themselves are CanUEven's own code (glasses/, on the page). The model only
// fills in words, such as the lines of a list; nothing it writes is ever run. What is asked for
// is recognised here by its wording, so a timer starts at once and needs no model at all.
import { isChinese } from '../lib.mjs';

export const MOST_ITEMS = 20;              // lines in a list
const LONGEST_ITEM = 80;                   // characters in one line
const LONGEST_TIMER = 24 * 3600;           // seconds

// ---- numbers and times as people say them ---------------------------------------------
const UNITS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11,
  twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const WORD = `(?:${[...Object.keys(TENS)].join('|')})(?:[ -](?:one|two|three|four|five|six|seven|eight|nine))?|${Object.keys(UNITS).sort((a, b) => b.length - a.length).join('|')}`;
export const NUMBER = `(?:\\d+(?:[.,]\\d+)?|${WORD}|an?|a couple of|a few)`;

export function number(text) {
  const s = String(text).toLowerCase().trim();
  if (/^\d/.test(s)) return Number(s.replace(',', '.'));
  if (s === 'a' || s === 'an') return 1;
  if (s === 'a couple of') return 2;
  if (s === 'a few') return 3;
  const [tens, ones] = s.split(/[ -]/);
  return tens in TENS ? TENS[tens] + (UNITS[ones] ?? 0) : UNITS[s] ?? NaN;
}
const DIGITS = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
export function zhNumber(text) {
  if (/^\d/.test(text)) return Number(text);
  let total = 0, digit = 0;
  for (const ch of text) {
    if (ch === '百') { total += (digit || 1) * 100; digit = 0; }
    else if (ch === '十') { total += (digit || 1) * 10; digit = 0; }
    else digit = DIGITS[ch] ?? NaN;
  }
  return total + digit;
}
const PER = { h: 3600, m: 60, s: 1 };

/** The first length of time in a sentence: { seconds, from, to } (its place), or null.
 *  "5 minutes", "an hour and a half", "one hour twenty", "ninety seconds", "一个半小时". */
export function lengthOfTime(text) {
  const s = String(text ?? '');
  const zhPart = '(?:\\d+(?:\\.\\d+)?|[零〇一二两兩三四五六七八九十百]+)';
  const zh = s.match(new RegExp(`(?:半个?小时|半個?小時|半个钟头|半個鐘頭|${zhPart}\\s*(?:个|個)?半?\\s*(?:小时|小時|钟头|鐘頭|分钟|分鐘|分半钟|分半鐘|分|秒钟|秒鐘|秒)(?:半)?)(?:\\s*(?:零|又)?\\s*${zhPart}\\s*(?:分钟|分鐘|分|秒钟|秒鐘|秒))*`));
  if (zh) {
    let seconds = 0;
    for (const [part, n = '', half1 = '', unit = '', half2 = ''] of zh[0].matchAll(new RegExp(`半[个個]?(?:小时|小時|钟头|鐘頭)|(${zhPart})\\s*[个個]?(半)?\\s*(小时|小時|钟头|鐘頭|分钟|分鐘|分半钟|分半鐘|分|秒钟|秒鐘|秒)(半)?`, 'g'))) {
      if (!n) { seconds += 1800; continue; }
      const per = /[时時头頭]/.test(unit) ? 3600 : unit.startsWith('秒') ? 1 : 60;
      seconds += zhNumber(n) * per + (half1 || half2 || unit.includes('半') ? per / 2 : 0);
      void part;
    }
    return Number.isFinite(seconds) && seconds > 0 ? { seconds: Math.round(seconds), from: zh.index, to: zh.index + zh[0].length } : null;
  }
  const unit = '(hours?|hrs?|minutes?|mins?|seconds?|secs?)';
  const half = s.match(/\b(?:a\s+)?half(?:\s+an?|-an)?[\s-]+(hour|minute)\b/i);
  const first = s.match(new RegExp(`\\b(${NUMBER})(\\s+and a half)?[\\s-]*${unit}\\b(\\s+and a half\\b)?`, 'i'));
  if (half && (!first || half.index <= first.index)) {
    return { seconds: half[1].toLowerCase() === 'hour' ? 1800 : 30, from: half.index, to: half.index + half[0].length };
  }
  if (!first) return null;
  const of = (u) => PER[u[0].toLowerCase()];
  let seconds = number(first[1]) * of(first[3]) + (first[2] || first[4] ? of(first[3]) / 2 : 0);
  let to = first.index + first[0].length, last = of(first[3]);
  for (;;) {                                                             // "... and twenty minutes", "one hour twenty"
    const next = s.slice(to).match(new RegExp(`^(?:\\s*,)?\\s*(?:and\\s+)?(${NUMBER})[\\s-]*${unit}\\b`, 'i'));
    if (next && of(next[2]) < last) { seconds += number(next[1]) * of(next[2]); last = of(next[2]); to += next[0].length; continue; }
    const bare = last > 1 && s.slice(to).match(new RegExp(`^\\s+(\\d{1,2}|${WORD})(?=\\s*(?:$|[.,!?]|timer\\b|for\\b))`, 'i'));
    if (bare) { seconds += number(bare[1]) * (last / 60); to += bare[0].length; }
    break;
  }
  return Number.isFinite(seconds) && seconds > 0 ? { seconds: Math.round(seconds), from: first.index, to } : null;
}

// ---- what was asked for ---------------------------------------------------------------
const POLITE = /^(?:(?:hey|ok|okay|please|can you|could you|would you|will you|i want you to|i'd like you to|i want|i need|i'd like|let's)[\s,]+)*/i;
const ZH_POLITE = /^(?:请|請|麻烦|麻煩|帮我|幫我|给我|給我|帮忙|幫忙|你能|能不能|可以|可不可以|我要|我想)+\s*/u;
const tidy = (s) => String(s ?? '').replace(/\s+/g, ' ').replace(/^[\s,.:：，。;-]+|[\s,.:：，。!！?？;-]+$/gu, '').trim();
const short = (s, most = LONGEST_ITEM) => { const chars = [...tidy(s)]; return chars.length > most ? `${chars.slice(0, most - 3).join('').trimEnd()}...` : chars.join(''); };

/** Things said one after another: "milk, eggs and bread" -> three lines. */
export function saidItems(text) {
  const zh = isChinese(text);
  const parts = String(text ?? '').split(zh ? /[，,、；;]|(?:还有|還有|以及|和)/u : /[,;]|\band then\b|\band\b|\bplus\b/i);
  return [...new Set(parts.map((p) => short(p.replace(/^\s*(?:some|an?|the)\s+/i, ''))).filter(Boolean))].slice(0, MOST_ITEMS);
}

/** What tool a sentence asks for, or null when it is an ordinary question. Narrow on purpose:
 *  "how long is a five minute timer" and "what is a checklist" are questions.
 *    { kind: 'timer', do: 'start', seconds, label } | { kind: 'timer', do: 'show' | 'stop' }
 *    { kind: 'list', do: 'make', topic } | { kind: 'list', do: 'start' | 'add', title, items } | { kind: 'list', do: 'show' }
 *    { kind: 'quiz', do: 'make', topic } */
export function toolRequest(text) {
  const whole = String(text ?? '').trim().replace(/[.!?。！？\s]+$/u, '');
  if (!whole || whole.length > 600) return null;
  return isChinese(whole) ? zhRequest(whole) : enRequest(whole);
}

function timer(time, label) {
  if (time.seconds > LONGEST_TIMER) return { kind: 'timer', do: 'tooLong' };
  return { kind: 'timer', do: 'start', seconds: time.seconds, label: short(label, 40) };
}

function enRequest(whole) {
  const s = whole.replace(POLITE, '');
  if (/^(?:show|open|see|check)(?: me)? (?:the |my )?(?:timer|countdown)$/i.test(s) || /^how (?:much|long)\b.*\b(?:left|remains?|remaining)\b.*\btimer$/i.test(s)
    || /^how (?:much|long)\b.*\btimer\b.*\b(?:left|go|remaining)$/i.test(s)) return { kind: 'timer', do: 'show' };
  if (/^(?:stop|cancel|end|clear|delete|turn off) (?:the |my )?(?:timer|countdown)$/i.test(s)) return { kind: 'timer', do: 'stop' };
  if (/^(?:show|open|see|go back to|bring up|read)(?: me)? (?:the |my )?(?:check|to-?do |shopping |packing |grocery )?\s?list$/i.test(s)) return { kind: 'list', do: 'show' };
  const time = lengthOfTime(s);
  if (time) {
    const without = `${s.slice(0, time.from)}~${s.slice(time.to)}`;
    // "set a timer for ~", "start a ~ timer", "~ timer", "timer for ~", with what it is for after it
    const set = without.match(/^(?:(?:set|start|give|make|begin|create|run|do|put)(?: me| up| on)?\s+)?(?:an?\s+|the\s+|another\s+)?(?:~[\s-]*)?(?:timer|countdown|alarm)(?:\s*(?:for|of|in|to|at)?\s*~)?(?:\s*(?:for|to|called|named|,)\s*(.+))?$/i);
    if (set && without.includes('~') && !(set[1] ?? '').includes('~')) return timer(time, set[1]);
    // "set a pasta timer for ~", "start a tea timer ~"
    const kind = without.match(/^(?:set|start)(?: me)?\s+(?:an?\s+|the\s+)((?!~)[\w' -]{2,30}?)\s+(?:timer|alarm)\s*(?:for|of|to)?\s*~$/i);
    if (kind) return timer(time, kind[1]);
    const labelled = without.match(/^(?:set|start)\s+(?:an?\s+|the\s+)?(?:timer|alarm)\s+(?:for|to|called)\s+(.+?)\s+(?:for|in|of)\s+~$/i);
    if (labelled) return timer(time, labelled[1]);
    const remind = without.match(/^remind me (?:in ~\s*(?:to|about|that)?\s*(.*)|(?:to|about)\s+(.+?)\s+in ~)$/i);
    if (remind) return timer(time, remind[1] ?? remind[2]);
    const count = without.match(/^count down(?: from)? ~$/i);
    if (count) return timer(time, '');
  }
  const add = s.match(/^(?:add|put)\s+(.+?)\s+(?:to|on)\s+(?:the |my )?(?:check|to-?do |shopping |packing |grocery )?\s?list$/i);
  if (add) return { kind: 'list', do: 'add', title: '', items: saidItems(add[1]) };
  const named = s.match(/^(?:(?:make|create|start|write|build|give|begin)(?: me| us)?\s+)?(?:an?\s+|my\s+|the\s+|new\s+)*((?:shopping|grocery|packing|to-?\s?do|check)\s?-?list)\s*(?:with|:|,|of)\s*(.+)$/i);
  if (named && saidItems(named[2]).length) return { kind: 'list', do: 'start', title: short(named[1].charAt(0).toUpperCase() + named[1].slice(1), 30), items: saidItems(named[2]) };
  const list = s.match(/^(?:make|create|write|build|give|start|prepare)(?: me| us)?\s+(?:an?\s+|my\s+|the\s+|new\s+)*((?:[\w'-]+\s+){0,4}?)(check\s?-?list|packing list|shopping list|grocery list|to-?\s?do list)(?:\s+(?:for|to|about|of|on)\s+(.+))?$/i);
  if (list && (tidy(list[1]) || list[3] || !/^check|^to/i.test(list[2]))) return { kind: 'list', do: 'make', topic: short(`${tidy(list[1])} ${list[2]}${list[3] ? ` for ${list[3]}` : ''}`, 200) };
  const quiz = s.match(/^(?:quiz|test) me()(?:\s+(?:on|about|in|with)\s+(.+))?$/i)
    ?? s.match(/^(?:make|create|give|start|do)(?: me| us)?\s+(?:an?\s+|the\s+)?((?:(?:short|quick|little|hard|harder|difficult|tough|easy|easier|simple)\s+)*)quiz(?:\s+(?:on|about|for|in)\s+(.+))?$/i);
  // "quiz me on my Spanish cards" means the cards (features/cards.mjs)
  if (quiz && !/\b(?:flash ?-?cards|my (?:.+ )?cards)$|^(?:class|school)$|^(?:class|school) (?:today|tomorrow)$|\b(?:tomorrow|tonight|next week)$/i.test(` ${quiz[2] ?? ''}`.trim())) return { kind: 'quiz', do: 'make', topic: short(quiz[2] || '', 200), ...(/hard|difficult|tough/i.test(quiz[1]) ? { level: 'hard' } : /eas|simple/i.test(quiz[1]) ? { level: 'easy' } : {}) };
  return null;
}

function zhRequest(whole) {
  const s = whole.replace(ZH_POLITE, '').replace(/(?:吧|吗|嗎|好吗|好嗎|谢谢|謝謝)$/u, '');
  const TIMER = '(?:计时器|計時器|计时|計時|倒计时|倒計時|倒数计时|倒數計時|定时器|定時器|闹钟|鬧鐘)';
  if (new RegExp(`^(?:看看?|显示|顯示|打开|打開)(?:我的)?${TIMER}$`, 'u').test(s) || new RegExp(`^${TIMER}?(?:还剩|還剩|还有|還有)多(?:久|少时间|少時間)$`, 'u').test(s)) return { kind: 'timer', do: 'show' };
  if (new RegExp(`^(?:停止|取消|关掉|關掉|关闭|關閉|停掉)(?:我的)?${TIMER}$`, 'u').test(s)) return { kind: 'timer', do: 'stop' };
  if (/^(?:看看?|显示|顯示|打开|打開)(?:我的)?(?:购物|購物|行李|待办|待辦|检查|檢查)?(?:清单|清單|列表)$/u.test(s)) return { kind: 'list', do: 'show' };
  const time = lengthOfTime(s);
  if (time) {
    const without = `${s.slice(0, time.from)}~${s.slice(time.to)}`;
    const remind = without.match(/^~\s*(?:后|後|之后|之後|以后|以後)\s*(?:提醒|叫)我?\s*(.*)$/u);
    if (remind) return timer(time, remind[1]);
    if (new RegExp(`^(?:设置?|設置?|设定|設定|开始|開始|定|来|來|启动|啟動|开|開)?(?:一)?(?:个|個)?\\s*~?\\s*(?:的|钟|鐘)?\\s*${TIMER}\\s*~?$`, 'u').test(without)) return timer(time, '');
  }
  const add = s.match(/^(?:把)?(.+?)(?:加到|加入|放到|添加到)(?:我的)?(?:购物|購物|行李|待办|待辦)?(?:清单|清單|列表)(?:里|裡|中|上)?$/u);
  if (add) return { kind: 'list', do: 'add', title: '', items: saidItems(add[1]) };
  const named = s.match(/^(?:做|列|写|寫|建|来|來)?(?:一)?(?:个|個|份|张|張)?((?:购物|購物|行李|待办|待辦|检查|檢查)(?:清单|清單))\s*[:：，,]\s*(.+)$/u);
  if (named) return { kind: 'list', do: 'start', title: named[1], items: saidItems(named[2]) };
  const list = s.match(/^(?:做|列出?|写|寫|建|准备|準備|生成)(?:一)?(?:个|個|份|张|張)?(.{0,40}?(?:清单|清單))$/u);
  if (list && !/^(?:检查|檢查)?(?:清单|清單)$/u.test(list[1])) return { kind: 'list', do: 'make', topic: list[1] };
  const quiz = s.match(/^(?:考考?|测试|測試)我(?:一下)?(?!的(?!.*(?:知识|知識|水平)))的?(.*)$/u) ?? s.match(/^(?:出|做|来|來)(?:一)?(?:个|個|份)?(?:关于|關於)?(.{0,40}?)的?(?:小测验|小測驗|测验|測驗|问答|問答)$/u);
  if (quiz) return { kind: 'quiz', do: 'make', topic: tidy(quiz[1].replace(/^(?:关于|關於)/u, '').replace(/的?(?:知识|知識)$|的$/u, '')) };
  return null;
}

// ---- what the model is asked to write, and how its reply is read ------------------------
// Plain lines, not JSON: a 1B model keeps to lines, and one odd line costs one line.
export const LIST_RULES = 'You write checklists for a very small display. Reply with the list only: 4 to 12 short lines, one thing to do or bring on each line, '
  + 'the most important first, at most 6 words a line. No title, no numbers, no explanation before or after. Use the language of the request.';
export const QUIZ_QUESTIONS = 5;
const SPARE = 1;                           // one more is written, because some do not pass the second look (sure, below)
// The right answer comes first and code puts the answers in a new order: a small model that has to
// name the letter of the right one names the wrong letter, or always the same one.
export const QUIZ_RULES = `You write quizzes for a very small display. Write exactly ${QUIZ_QUESTIONS + SPARE} different questions about well-known facts you are sure of. `
  + 'For each question give the right answer and then two wrong ones. Keep every question under 15 words and every answer under 6 words. Reply in exactly this form and with nothing else:\n\n'
  + 'Q1: What is the capital of France?\nRIGHT: Paris\nWRONG: Rome\nWRONG: Madrid\n\nQ2: How many legs does a spider have?\nRIGHT: Eight\nWRONG: Six\nWRONG: Ten\n\n'
  + `and so on to Q${QUIZ_QUESTIONS + SPARE}. Keep the marks Q1, RIGHT and WRONG as they are; write the rest in the language of the request.`;

const BULLET = /^\s*(?:[-*•·–—]|\[[ xX]?\]|☐|□|\(?\d{1,2}[.):、]|[a-z][.)])\s*/u;
/** The lines of a list out of the model's reply; [] if there are none to use. */
export function readList(reply) {
  const lines = String(reply ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
  const marked = lines.filter((l) => BULLET.test(l));
  // where the model marks its lines, those without a mark are its introduction and goodbye
  const use = marked.length >= 2 ? marked : lines.filter((l) => !/[:：]$/u.test(l) && [...l].length <= 90);
  const items = use.map((l) => { let was; do { was = l; l = l.replace(BULLET, ''); } while (l !== was); return short(l.replace(/\*\*/g, '')); });
  return [...new Set(items.filter(Boolean))].slice(0, MOST_ITEMS);
}

const SMALL = /\b(?:what|which|who|is|are|was|were|the|an?|of|known|for|having|has|have|does|do|called|named)\b/g;      // "Which planet has the most moons" is "What planet is known for having the most moons"
/** The questions out of the model's reply: [{ ask, choices: [two to four], right: 0..3 }], the
 *  answers in a new order. Choices marked A, B, C with the letter of the right one are read too, and
 *  stay in their order. A question without its choices or its right answer is left out, and so is
 *  one that was there already (also in `not`, what was asked before). */
/** Two asterisks around words are the model's bold type; in "2**3" they are not. */
export const unbold = (s) => String(s ?? '').replace(/(?<![\p{L}\p{N}])\*\*(?=\S)([^*\n]+?)(?<=\S)\*\*(?![\p{L}\p{N}])/gu, '$1');
// An answer keeps what makes it another one: "-5", ".5", "C++". Only what closes a sentence goes.
const answer = (s) => { const t = [...String(s).replace(/\s+/g, ' ').trim().replace(/[\s,;.!?。，；！？]+$/u, '')]; return t.length > 40 ? `${t.slice(0, 37).join('').trimEnd()}...` : t.join(''); };
const alike = (s) => answer(s).toLowerCase().replace(/[\s"'“”‘’]/gu, '');

export function readQuiz(reply, { random = Math.random, not = [] } = {}) {
  const out = [], same = (q) => q.toLowerCase().replace(SMALL, ' ').replace(/[^\p{L}\p{N}]/gu, ''), seen = new Set(not.map(same));
  let now = null;
  const keep = () => {
    const q = now;
    now = null;
    if (!q?.ask || seen.has(same(q.ask))) return;
    let { choices, right } = q;
    if (!choices.length && q.answer && q.wrong.length) {
      const wrong = [...new Map(q.wrong.map((w) => [alike(w), w])).values()].filter((w) => alike(w) !== alike(q.answer)).slice(0, 2);
      right = Math.floor(random() * (wrong.length + 1));
      choices = wrong.length ? wrong.toSpliced(right, 0, q.answer) : [];
    } else if (right < 0 && q.answer) right = choices.findIndex((c) => alike(c) === alike(q.answer));
    if (choices.length < 2 || right < 0 || right >= choices.length || new Set(choices).size !== choices.length) return;
    seen.add(same(q.ask)); out.push({ ask: q.ask, choices, right });
  };
  for (const raw of unbold(reply).split('\n')) {
    const line = raw.trim();
    const ask = line.match(/^(?:Q(?:uestion)?|问题?|問題?)\s*\d*\s*[:：.)]\s*(.+)$/iu);
    if (ask) { keep(); now = { ask: short(ask[1], 140) + (/[?？]\s*$/.exec(ask[1])?.[0].trim() ?? ''), choices: [], right: -1, answer: '', wrong: [] }; continue; }
    if (!now) continue;
    const wrong = line.match(/^(?:WRONG|incorrect|错误(?:答案)?|錯誤(?:答案)?)\s*\d*\s*[:：]\s*(.+)$/iu);
    if (wrong) { now.wrong.push(answer(wrong[1])); continue; }
    const right = line.match(/^(?:RIGHT|(?:correct )?answer|correct|正确(?:答案)?|正確(?:答案)?|答案)\s*[:：]\s*(.+)$/iu);
    if (right) {
      const letter = now.choices.length ? right[1].match(/^\(?([A-D])(?:[).:：\s]|$)/i) : null;
      if (letter) now.right = letter[1].toUpperCase().charCodeAt(0) - 65; else now.answer = answer(right[1]);
      continue;
    }
    const choice = line.match(/^\(?([A-D])\s*[:：.)]\s*(.+)$/iu);
    if (choice && choice[1].toUpperCase().charCodeAt(0) - 65 === now.choices.length) now.choices.push(answer(choice[2]));
  }
  keep();
  return out.slice(0, QUIZ_QUESTIONS + SPARE);
}

/** Is what has arrived so far all that is needed? A small model often does not stop by itself
 *  and repeats lines until its limit; the wearer should not wait for that. Only whole lines count. */
export function enough(kind, sofar, not = []) {
  const whole = String(sofar ?? '').split('\n').slice(0, -1);
  if (kind === 'quiz') {
    // the last question is whole only when its second wrong answer, or the letter of the right one, has arrived
    const last = whole.join('\n').split(/^\W*Q/im).at(-1), done = (last.match(/^\W*WRONG/gim)?.length ?? 0) >= 2 || (!/^\W*WRONG/im.test(last) && /[:：]\s*\(?[A-D]\)?\s*$/i.test(last));
    return (done && readQuiz(whole.join('\n'), { not }).length >= QUIZ_QUESTIONS + SPARE) || whole.length > 60;
  }
  return readList(whole.join('\n')).length >= 12 || whole.filter((l) => l.trim()).length > 25;
}

// ---- the same thing as plain text ------------------------------------------------------
// For a screen without the tools (Try it on the computer), and for a screen reader.
const clock = (s) => (s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}` : String(Math.floor(s / 60))) + `:${String(s % 60).padStart(2, '0')}`;
export function toolText(tool, zh = false) {
  const onGlasses = zh ? '（在眼镜上打开）' : '(Opens on the glasses.)';
  if (tool.kind === 'timer') {
    if (tool.do === 'tooLong') return zh ? '计时最长 24 小时。' : 'A timer can run for 24 hours at most.';
    if (tool.do !== 'start') return onGlasses;
    return `${zh ? '计时' : 'Timer'} ${clock(tool.seconds)}${tool.label ? `\n${tool.label}` : ''}\n${onGlasses}`;
  }
  if (tool.kind === 'list' && tool.items) return `${tool.title ? `${tool.title}\n` : ''}${tool.items.map((i) => `- ${i}`).join('\n')}\n${onGlasses}`;
  if (tool.kind === 'quiz') return `${tool.title}\n${tool.questions.map((q, i) => `${i + 1}. ${q.ask}\n${q.choices.map((c, n) => `   ${'ABCD'[n]}. ${c}`).join('\n')}`).join('\n')}\n${onGlasses}`;
  return onGlasses;
}

// ---- the feature, as features/index.mjs wants it ----------------------------------------
const title = (topic) => topic.charAt(0).toUpperCase() + topic.slice(1);
const LEVELS = { hard: [' Make the questions difficult, for somebody who knows the subject well.', '。题目要难一些'], easy: [' Make the questions easy, for a beginner.', '。题目要简单'] };
async function writeQuiz(ctx, { about, level = '', not = [], zh }) {
  const [en, cn] = LEVELS[level] ?? ['', ''], used = not.slice(-15);
  const want = zh ? `主题：${about}${cn}${used.length ? `\n不要再问这些问题：\n${used.join('\n')}` : ''}` : `The subject: ${about}.${en}${used.length ? `\nAsk other questions than these:\n${used.join('\n')}` : ''}`;
  const questions = readQuiz(await ctx.write({ system: QUIZ_RULES, want, enough: (t) => enough('quiz', t, used) }), { not: used });
  if (ctx.cfg?.provider?.cloud) return questions.slice(0, QUIZ_QUESTIONS);
  const good = [];
  for (const q of questions) if (good.length < QUIZ_QUESTIONS && await sure(ctx, q)) good.push(q);
  return good.length ? good : questions.slice(0, QUIZ_QUESTIONS);
}
/** Asked its own question, does the model still give the answer it called right? Measured with a
 *  1.5B model: of 30 questions 5 did not pass, 4 of them wrong or unclear, in a quarter of a second each. */
async function sure(ctx, { ask, choices, right }) {
  const said = alike((await ctx.write({ system: 'Answer the question with one of the given answers. Reply with that answer only.', want: `${ask}\n${choices.map((c) => `- ${c}`).join('\n')}`, most: 30 })
    .catch((e) => { if (ctx.cancel?.aborted) throw e; return ''; })).trim().replace(/^[-*•]\s+/u, ''));
  // only a clear other answer counts against a question
  const named = choices.findIndex((c) => alike(c) === said), inside = choices.flatMap((c, i) => (alike(c) && said.includes(alike(c)) ? [i] : []));
  return named !== -1 ? named === right : inside.length !== 1 || inside[0] === right;
}
const text = (s, most) => [...(typeof s === 'string' ? s : '')].slice(0, most).join('').trim();
export default {
  name: 'basics',
  phone: {
    /** "Five new questions" at the end of a quiz. not: what was asked already. */
    'POST quiz-more': async (ctx, { body }) => {
      const zh = /^zh/.test(body?.lang), not = (Array.isArray(body?.not) ? body.not : []).slice(-15).map((q) => text(q, 200)).filter(Boolean);
      const questions = await writeQuiz(ctx, { about: text(body?.about, 200) || (zh ? '常识' : 'general knowledge'), level: text(body?.level, 10), not, zh });
      if (!questions.length) throw new Error(zh ? '模型没有写出新题目。' : 'The model did not come up with new questions.');
      return { questions };
    },
  },
  match: (text) => toolRequest(text),
  says: [
    { en: 'Set a timer for five minutes', zh: '五分钟计时', command: true, about: { en: 'It runs on behind other screens, and shows when time is up.', zh: '在后台继续走，时间到了会显示出来。' } },
    { en: 'Make a packing list for a weekend', zh: '做一个周末行李清单', command: true, about: { en: 'A list to tick off, line by line.', zh: '一份可以逐项打勾的清单。' } },
    { en: 'Quiz me on the planets', zh: '考考我太阳系', command: true, about: { en: 'Five questions. Answer with a tap.', zh: '五道题，点一下回答。' } },
  ],
  async run(asked, ctx) {
    const done = (tool) => ({ reply: toolText(tool, ctx.zh), tool });
    if (asked.do !== 'make') return done(asked);
    if (asked.kind === 'list') {
      const items = readList(await ctx.write({ system: LIST_RULES, want: ctx.text, enough: (t) => enough('list', t) }));
      if (items.length) return done({ kind: 'list', do: 'start', title: title(asked.topic), items, mark: ctx.mark });
      return { reply: ctx.zh ? '模型没有写出清单，请换个说法再试一次。' : 'The model did not come up with a list. Say it another way and try again.' };
    }
    const about = asked.topic || (ctx.zh ? '常识' : 'general knowledge'), level = asked.level ?? '';
    const questions = await writeQuiz(ctx, { about, level, zh: ctx.zh });
    if (questions.length) return done({ kind: 'quiz', do: 'start', title: title(asked.topic) || (ctx.zh ? '小测验' : 'Quiz'), about, level, questions, mark: ctx.mark });
    return { reply: ctx.zh ? '模型没有写出测验，请换个主题，或在电脑上换一个大一点的模型。' : 'The model could not write that quiz. Try another subject, or a bigger model on the computer.' };
  },
};
