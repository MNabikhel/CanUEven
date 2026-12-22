// Tools the glasses run by themselves: a timer, a checklist, a quiz. The wearer says "set a
// timer for five minutes", "make a packing list for the beach" or "quiz me on the planets",
// and the answer is a tool on the display, not text about one.
//
// The tools themselves are CanUEven's own code (glasses/, on the page). The model only
// fills in words, such as the lines of a list; nothing it writes is ever run. What is asked for
// is recognised here by its wording, so a timer starts at once and needs no model at all.
import { isChinese } from '../lib.mjs';
import { lengthOfTime, POLITE, ZH_POLITE, tidy, short } from './said.mjs';
import { timerRequest, timerText } from './timers.mjs';
export { lengthOfTime };

export const MOST_ITEMS = 20;              // lines in a list

// ---- what was asked for ---------------------------------------------------------------
/** Things said one after another: "milk, eggs and bread" -> three lines. */
export function saidItems(text) {
  const zh = isChinese(text);
  const parts = String(text ?? '').split(zh ? /[，,、；;]|(?:还有|還有|以及|和)/u : /[,;]|\band then\b|\band\b|\bplus\b/i);
  return [...new Set(parts.map((p) => short(p.replace(/^\s*(?:some|an?|the)\s+/i, ''))).filter(Boolean))].slice(0, MOST_ITEMS);
}

/** What tool a sentence asks for, or null when it is an ordinary question. Narrow on purpose:
 *  "how long is a five minute timer" and "what is a checklist" are questions.
 *    { kind: 'timer', ... }  see timers.mjs
 *    { kind: 'list', do: 'make', topic } | { kind: 'list', do: 'start' | 'add', title, items } | { kind: 'list', do: 'show' }
 *    { kind: 'quiz', do: 'make', topic } */
export function toolRequest(text) {
  const whole = String(text ?? '').trim().replace(/[.!?。！？\s]+$/u, '');
  if (!whole || whole.length > 600) return null;
  return timerRequest(whole) ?? (isChinese(whole) ? zhRequest(whole) : enRequest(whole));
}

function enRequest(whole) {
  const s = whole.replace(POLITE, '');
  if (/^(?:show|open|see|go back to|bring up|read)(?: me)? (?:the |my )?(?:check|to-?do |shopping |packing |grocery )?\s?list$/i.test(s)) return { kind: 'list', do: 'show' };
  const add = s.match(/^(?:add|put)\s+(.+?)\s+(?:to|on)\s+(?:the |my )?(?:check|to-?do |shopping |packing |grocery )?\s?list$/i);
  if (add) return { kind: 'list', do: 'add', title: '', items: saidItems(add[1]) };
  const named = s.match(/^(?:(?:make|create|start|write|build|give|begin)(?: me| us)?\s+)?(?:an?\s+|my\s+|the\s+|new\s+)*((?:shopping|grocery|packing|to-?\s?do|check)\s?-?list)\s*(?:with|:|,|of)\s*(.+)$/i);
  if (named && saidItems(named[2]).length) return { kind: 'list', do: 'start', title: short(named[1].charAt(0).toUpperCase() + named[1].slice(1), 30), items: saidItems(named[2]) };
  const list = s.match(/^(?:make|create|write|build|give|start|prepare)(?: me| us)?\s+(?:an?\s+|my\s+|the\s+|new\s+)*((?:[\w'-]+\s+){0,4}?)(check\s?-?list|packing list|shopping list|grocery list|to-?\s?do list)(?:\s+(?:for|to|about|of|on)\s+(.+))?$/i);
  if (list && (tidy(list[1]) || list[3] || !/^check|^to/i.test(list[2]))) return { kind: 'list', do: 'make', topic: short(`${tidy(list[1])} ${list[2]}${list[3] ? ` for ${list[3]}` : ''}`, 200) };
  const quiz = s.match(/^(?:quiz|test) me(?:\s+(?:on|about|in|with)\s+(.+))?$/i)
    ?? s.match(/^(?:make|create|give|start|do)(?: me| us)?\s+(?:an?\s+|the\s+)?(?:short\s+|quick\s+|little\s+)?quiz(?:\s+(?:on|about|for|in)\s+(.+))?$/i);
  if (quiz) return { kind: 'quiz', do: 'make', topic: short(quiz[1] || '', 200) };
  return null;
}

function zhRequest(whole) {
  const s = whole.replace(ZH_POLITE, '').replace(/(?:吧|吗|嗎|好吗|好嗎|谢谢|謝謝)$/u, '');
  if (/^(?:看看?|显示|顯示|打开|打開)(?:我的)?(?:购物|購物|行李|待办|待辦|检查|檢查)?(?:清单|清單|列表)$/u.test(s)) return { kind: 'list', do: 'show' };
  const add = s.match(/^(?:把)?(.+?)(?:加到|加入|放到|添加到)(?:我的)?(?:购物|購物|行李|待办|待辦)?(?:清单|清單|列表)(?:里|裡|中|上)?$/u);
  if (add) return { kind: 'list', do: 'add', title: '', items: saidItems(add[1]) };
  const named = s.match(/^(?:做|列|写|寫|建|来|來)?(?:一)?(?:个|個|份|张|張)?((?:购物|購物|行李|待办|待辦|检查|檢查)(?:清单|清單))\s*[:：，,]\s*(.+)$/u);
  if (named) return { kind: 'list', do: 'start', title: named[1], items: saidItems(named[2]) };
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
export const QUIZ_QUESTIONS = 5;
export const QUIZ_RULES = `You write quizzes for a very small display. Write ${QUIZ_QUESTIONS} questions with 3 choices each, one of them right, about well-known facts you are sure of. `
  + 'Vary which choice is right. Keep every question under 15 words and every choice under 6 words. Reply in exactly this form and with nothing else:\n'
  + 'Q: What is the capital of France?\nA: Rome\nB: Paris\nC: Madrid\nRIGHT: B\n\nKeep the marks Q, A, B, C and RIGHT as they are; write the rest in the language of the request.';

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
export function toolText(tool, zh = false) {
  const onGlasses = zh ? '（在眼镜上打开）' : '(Opens on the glasses.)';
  if (tool.kind === 'timer') return timerText(tool, zh, onGlasses);
  if (tool.kind === 'list' && tool.items) return `${tool.title ? `${tool.title}\n` : ''}${tool.items.map((i) => `- ${i}`).join('\n')}\n${onGlasses}`;
  if (tool.kind === 'quiz') return `${tool.title}\n${tool.questions.map((q, i) => `${i + 1}. ${q.ask}\n${q.choices.map((c, n) => `   ${'ABCD'[n]}. ${c}`).join('\n')}`).join('\n')}\n${onGlasses}`;
  return onGlasses;
}

// ---- the feature, as features/index.mjs wants it ----------------------------------------
const title = (topic) => topic.charAt(0).toUpperCase() + topic.slice(1);
export default {
  name: 'basics',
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
    const about = asked.topic || (ctx.zh ? '常识' : 'general knowledge');
    const questions = readQuiz(await ctx.write({ system: QUIZ_RULES, want: ctx.zh ? `主题：${about}` : `The subject: ${about}`, enough: (t) => enough('quiz', t) }));
    if (questions.length) return done({ kind: 'quiz', do: 'start', title: title(asked.topic) || (ctx.zh ? '小测验' : 'Quiz'), questions, mark: ctx.mark });
    return { reply: ctx.zh ? '模型没有写出测验，请换个主题，或在电脑上换一个大一点的模型。' : 'The model could not write that quiz. Try another subject, or a bigger model on the computer.' };
  },
};
