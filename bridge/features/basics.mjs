// Tools the glasses run by themselves: a timer, a checklist, a quiz. The wearer says "set a
// timer for five minutes", "make a packing list for the beach" or "quiz me on the planets",
// and the answer is a tool on the display, not text about one.
//
// The tools themselves are CanUEven's own code (glasses/, on the page). The model only
// fills in words, such as the lines of a list; nothing it writes is ever run. What is asked for
// is recognised here by its wording, so a timer starts at once and needs no model at all.
import { isChinese } from '../lib.mjs';
import { pictureHeld, pointsAt, pointsAtPicture, withPicture } from './photo.mjs';

export const MOST_ITEMS = 20;              // lines in a list
const LONGEST_ITEM = 80;                   // characters in one line
const LONGEST_TIMER = 24 * 3600;           // seconds

// ---- numbers and times as people say them ---------------------------------------------
const UNITS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11,
  twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const WORD = `(?:${[...Object.keys(TENS)].join('|')})(?:[ -](?:one|two|three|four|five|six|seven|eight|nine))?|${Object.keys(UNITS).sort((a, b) => b.length - a.length).join('|')}`;
const NUMBER = `(?:\\d+(?:[.,]\\d+)?|${WORD}|an?|a couple of|a few)`;

function number(text) {
  const s = String(text).toLowerCase().trim();
  if (/^\d/.test(s)) return Number(s.replace(',', '.'));
  if (s === 'a' || s === 'an') return 1;
  if (s === 'a couple of') return 2;
  if (s === 'a few') return 3;
  const [tens, ones] = s.split(/[ -]/);
  return tens in TENS ? TENS[tens] + (UNITS[ones] ?? 0) : UNITS[s] ?? NaN;
}
const DIGITS = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
function zhNumber(text) {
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

/** Words that name nothing by themselves: no line for a list. */
const ONLY_POINTS = /^(?:(?:all (?:of )?)?(?:this|that|it|these|those|them)(?: all)?(?: (?:ones?|things?|items?|stuff|ingredients?))?(?: (?:here|too|as well))?|[这這那它](?:个|個|些|个东西|個東西|些东西|些東西)?|[这這那](?:些|个|個|种|種)?(?:材料|食材|配料)|它们|它們)$/iu;
/** With a picture held, is a list or a quiz about what is in it ("quiz me on this page")? */
function aboutPicture({ kind, topic }) {
  const it = kind === 'quiz' ? topic : isChinese(topic) ? topic.replace(/的?(?:购物|購物|采购|採購|行李|待办|待辦|检查|檢查)?(?:清单|清單)$/u, '') : topic.match(/list for (.+)$/i)?.[1] ?? '';
  return ONLY_POINTS.test(it) || pointsAtPicture(it);
}

/** Things said one after another: "milk, eggs and bread" -> three lines. */
export function saidItems(text) {
  const zh = isChinese(text);
  const parts = String(text ?? '').split(zh ? /[，,、；;]|(?:还有|還有|以及|和)/u : /[,;]|\band then\b|\band\b|\bplus\b/i);
  return [...new Set(parts.map((p) => short(p.replace(/^\s*(?:some|an?|the)\s+/i, ''))).filter(Boolean))].slice(0, MOST_ITEMS);
}

const withItems = (tool) => (tool.items.some((i) => ONLY_POINTS.test(i) || pointsAt(i) === 'this') ? { kind: 'list', do: 'unnamed' } : tool);
/** With a picture held, "a checklist of this page" is one to write from it, as "a checklist for this page" is. */
function fromPicture(said) {
  const s = said.replace(/^(.*?list) (?:of|with) (?=\S)/i, '$1 for '), asked = toolRequest(s);
  if (asked?.do === 'make' && aboutPicture(asked)) return { ...asked, picture: true };
  return toolRequest(said);
}

/** What tool a sentence asks for, or null when it is an ordinary question. Narrow on purpose:
 *  "how long is a five minute timer" and "what is a checklist" are questions.
 *    { kind: 'timer', do: 'start', seconds, label } | { kind: 'timer', do: 'show' | 'stop' }
 *    { kind: 'list', do: 'make', topic } | { kind: 'list', do: 'start' | 'add', title, items } | { kind: 'list', do: 'show' }
 *    { kind: 'list', do: 'unnamed' } for "add this to the list"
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
  if (/^(?:stop|cancel|end|clear|delete|turn off) (?:the |my )?(?:timer|countdown)$|^forget(?: about)? (?:the |my |that |this )?(?:timers?|countdown|alarms?)(?:[\s,]+(?:now|please))*$/i.test(s)) return { kind: 'timer', do: 'stop' };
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
  if (add) return withItems({ kind: 'list', do: 'add', title: '', items: saidItems(add[1]) });
  const named = s.match(/^(?:(?:make|create|start|write|build|give|begin)(?: me| us)?\s+)?(?:an?\s+|my\s+|the\s+|new\s+)*((?:shopping|grocery|packing|to-?\s?do|check)\s?-?list)\s*(?:with|:|,|of)\s*(.+)$/i);
  if (named && saidItems(named[2]).length) return withItems({ kind: 'list', do: 'start', title: short(named[1].charAt(0).toUpperCase() + named[1].slice(1), 30), items: saidItems(named[2]) });
  const list = s.match(/^(?:make|create|write|build|give|start|prepare)(?: me| us)?\s+(?:an?\s+|my\s+|the\s+|new\s+)*((?:[\w'-]+\s+){0,4}?)(check\s?-?list|packing list|shopping list|grocery list|to-?\s?do list)(?:\s+(?:for|to|about|of|on)\s+(.+))?$/i);
  if (list && (tidy(list[1]) || list[3] || !/^check|^to/i.test(list[2]))) return { kind: 'list', do: 'make', topic: short(`${tidy(list[1])} ${list[2]}${list[3] ? ` for ${list[3]}` : ''}`, 200) };
  const quiz = s.match(/^(?:quiz|test) me(?:\s+(?:on|about|in|with)\s+(.+))?$/i)
    ?? s.match(/^(?:make|create|give|start|do)(?: me| us)?\s+(?:an?\s+|the\s+)?(?:short\s+|quick\s+|little\s+)?quiz(?:\s+(?:on|about|for|in)\s+(.+))?$/i);
  if (quiz) return { kind: 'quiz', do: 'make', topic: short(quiz[1] || '', 200) };
  return null;
}

function zhRequest(whole) {
  const s = whole.replace(ZH_POLITE, '').replace(/(?:吧|吗|嗎|好吗|好嗎|谢谢|謝謝)$/u, '');
  const TIMER = '(?:计时器|計時器|计时|計時|倒计时|倒計時|倒数计时|倒數計時|定时器|定時器|闹钟|鬧鐘)';
  if (new RegExp(`^(?:看看?|显示|顯示|打开|打開)(?:我的)?${TIMER}$`, 'u').test(s) || new RegExp(`^${TIMER}?(?:还剩|還剩|还有|還有)多(?:久|少时间|少時間)$`, 'u').test(s)) return { kind: 'timer', do: 'show' };
  if (new RegExp(`^(?:停止|取消|关掉|關掉|关闭|關閉|停掉|忘掉|忘了|忘记|忘記)(?:我的|这个|這個|那个|那個)?${TIMER}$`, 'u').test(s)) return { kind: 'timer', do: 'stop' };
  if (/^(?:看看?|显示|顯示|打开|打開)(?:我的)?(?:购物|購物|行李|待办|待辦|检查|檢查)?(?:清单|清單|列表)$/u.test(s)) return { kind: 'list', do: 'show' };
  const time = lengthOfTime(s);
  if (time) {
    const without = `${s.slice(0, time.from)}~${s.slice(time.to)}`;
    const remind = without.match(/^~\s*(?:后|後|之后|之後|以后|以後)\s*(?:提醒|叫)我?\s*(.*)$/u);
    if (remind) return timer(time, remind[1]);
    if (new RegExp(`^(?:设置?|設置?|设定|設定|开始|開始|定|来|來|启动|啟動|开|開)?(?:一)?(?:个|個)?\\s*~?\\s*(?:的|钟|鐘)?\\s*${TIMER}\\s*~?$`, 'u').test(without)) return timer(time, '');
  }
  const add = s.match(/^(?:把)?(.+?)(?:加到|加入|放到|添加到)(?:我的)?(?:购物|購物|行李|待办|待辦)?(?:清单|清單|列表)(?:里|裡|中|上)?$/u);
  if (add) return withItems({ kind: 'list', do: 'add', title: '', items: saidItems(add[1]) });
  const named = s.match(/^(?:做|列|写|寫|建|来|來)?(?:一)?(?:个|個|份|张|張)?((?:购物|購物|行李|待办|待辦|检查|檢查)(?:清单|清單))\s*[:：，,]\s*(.+)$/u);
  if (named) return withItems({ kind: 'list', do: 'start', title: named[1], items: saidItems(named[2]) });
  const list = s.match(/^(?:做|列出?|写|寫|建|准备|準備|生成)(?:一)?(?:个|個|份|张|張)?(.{0,40}?(?:清单|清單))$/u);
  if (list && !/^(?:检查|檢查)?(?:清单|清單)$/u.test(list[1])) return { kind: 'list', do: 'make', topic: list[1] };
  const quiz = s.match(/^(?:考考?|测试|測試)我(?:一下)?(.*)$/u) ?? s.match(/^(?:出|做|来|來)(?:一)?(?:个|個|份)?(?:关于|關於)?(.{0,40}?)的?(?:小测验|小測驗|测验|測驗|问答|問答)$/u);
  if (quiz) return { kind: 'quiz', do: 'make', topic: tidy(quiz[1].replace(/^(?:关于|關於)/u, '').replace(/的?(?:知识|知識)$|的$/u, '')) };
  return null;
}

// ---- what the model is asked to write, and how its reply is read ------------------------
// Plain lines, not JSON: a 1B model keeps to lines, and one odd line costs one line.
export const LIST_RULES = 'You write checklists for a very small display. Reply with the list only: 4 to 12 short lines, one thing to do or bring on each line, '
  + 'the most important first, at most 6 words a line. No title, no numbers, no explanation before or after. Use the language of the request.';
const LIST_SEEN = ' The user has just taken the picture. Write the list from what it shows, and copy names and amounts exactly as they stand in it.';
export const QUIZ_QUESTIONS = 5;
export const QUIZ_RULES = `You write quizzes for a very small display. Write ${QUIZ_QUESTIONS} questions with 3 choices each, one of them right, about well-known facts you are sure of. `
  + 'Vary which choice is right. Keep every question under 15 words and every choice under 6 words. Reply in exactly this form and with nothing else:\n'
  + 'Q: What is the capital of France?\nA: Rome\nB: Paris\nC: Madrid\nRIGHT: B\n\nKeep the marks Q, A, B, C and RIGHT as they are; write the rest in the language of the request.';

const QUIZ_SEEN = `${QUIZ_RULES.replace('about well-known facts you are sure of', 'only about what the picture shows')} The user has just taken the picture. If it cannot be read, write no questions.`;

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

/** The questions out of the model's reply: [{ ask, choices: [three], right: 0..2 }].
 *  A question without its choices or its right answer is left out. */
export function readQuiz(reply) {
  const out = [];
  let now = null;
  const keep = () => { if (now?.ask && now.choices.length >= 2 && now.right >= 0 && now.right < now.choices.length && new Set(now.choices).size === now.choices.length) out.push(now); now = null; };
  for (const raw of String(reply ?? '').replace(/\*\*/g, '').split('\n')) {
    const line = raw.trim();
    const ask = line.match(/^(?:Q(?:uestion)?|问题?|問題?)\s*\d*\s*[:：.)]\s*(.+)$/iu);
    if (ask) { keep(); now = { ask: short(ask[1], 140), choices: [], right: -1 }; continue; }
    if (!now) continue;
    const right = line.match(/^(?:RIGHT|(?:correct )?answer|correct|正确(?:答案)?|正確(?:答案)?|答案)\s*[:：]\s*\(?([A-D])\b/iu);
    if (right) { now.right = right[1].toUpperCase().charCodeAt(0) - 65; continue; }
    const choice = line.match(/^\(?([A-D])\s*[:：.)]\s*(.+)$/iu);
    if (choice && choice[1].toUpperCase().charCodeAt(0) - 65 === now.choices.length) now.choices.push(short(choice[2], 40));
  }
  keep();
  return out.slice(0, QUIZ_QUESTIONS);
}

/** Is what has arrived so far all that is needed? A small model often does not stop by itself
 *  and repeats lines until its limit; the wearer should not wait for that. Only whole lines count. */
export function enough(kind, sofar) {
  const whole = String(sofar ?? '').split('\n').slice(0, -1);
  if (kind === 'quiz') return readQuiz(whole.join('\n')).length >= QUIZ_QUESTIONS || whole.length > 60;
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
export default {
  name: 'basics',
  match(text) {
    return pictureHeld() ? fromPicture(String(text ?? '')) : toolRequest(text);
  },
  says: [
    { en: 'Set a timer for five minutes', zh: '五分钟计时', command: true, about: { en: 'It runs on behind other screens, and shows when time is up.', zh: '在后台继续走，时间到了会显示出来。' } },
    { en: 'Make a packing list for a weekend', zh: '做一个周末行李清单', command: true, about: { en: 'A list to tick off, line by line.', zh: '一份可以逐项打勾的清单。' } },
    { en: 'Quiz me on the planets', zh: '考考我太阳系', command: true, about: { en: 'Five questions. Answer with a tap.', zh: '五道题，点一下回答。' } },
  ],
  async run(asked, ctx) {
    const done = (tool) => ({ reply: toolText(tool, ctx.zh), tool });
    if (asked.do === 'unnamed') return { reply: ctx.zh ? '请说出要加什么，例如“把牛奶加到清单里”。' : 'Name what to add, for example "add milk to the list".' };
    if (asked.do !== 'make') return done(asked);
    // about the picture in use: it goes along, and what comes out says that it can be misread
    const write = async (p) => (asked.picture ? withPicture(ctx, (it) => ctx.write({ ...p, ...it })) : { raw: await ctx.write(p) });
    const made = (tool, check) => { const all = done({ ...tool, mark: check || ctx.mark }); return check ? { ...all, reply: `${all.reply}\n${check}` } : all; };
    if (asked.kind === 'list') {
      const { reply, raw, check } = await write({ system: LIST_RULES + (asked.picture ? LIST_SEEN : ''), want: ctx.text, enough: (t) => enough('list', t) });
      if (reply) return { reply };
      const items = readList(raw);
      if (items.length) return made({ kind: 'list', do: 'start', title: title(asked.topic), items }, check);
      return { reply: ctx.zh ? '模型没有写出清单，请换个说法再试一次。' : 'The model did not come up with a list. Say it another way and try again.' };
    }
    const about = asked.picture ? (ctx.zh ? '图片里的内容' : 'what the picture shows') : asked.topic || (ctx.zh ? '常识' : 'general knowledge');
    const { reply, raw, check } = await write({ system: asked.picture ? QUIZ_SEEN : QUIZ_RULES, want: ctx.zh ? `主题：${about}` : `The subject: ${about}`, enough: (t) => enough('quiz', t) });
    if (reply) return { reply };
    const questions = readQuiz(raw);
    if (questions.length) return made({ kind: 'quiz', do: 'start', title: (!asked.picture && title(asked.topic)) || (ctx.zh ? '小测验' : 'Quiz'), questions }, check);
    return { reply: ctx.zh ? '模型没有写出测验，请换个主题，或在电脑上换一个大一点的模型。' : 'The model could not write that quiz. Try another subject, or a bigger model on the computer.' };
  },
};
