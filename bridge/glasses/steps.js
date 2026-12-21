// Walk me through it: one step at a time. A swipe moves, a tap asks about the step on the display,
// and the answer goes back to that step. A step with a time in it offers a timer on the way to
// the next one. The first steps are shown while the model still writes the others.
import { cut, wrap, clock, page, widthOf, inLanguage, LINE_WIDTH, LINES } from './text.js';

const WORDS = {
  en: {
    of: '{n} of {k}', step: 'Step {n}', need: 'You need:', caution: 'The AI wrote these steps and can be wrong.',
    urgent: 'In an emergency, call for help first (112, 911 or your local number).', keys: 'Swipe: next, back   Tap: ask about it', firstKeys: 'Swipe down: start   Tap: ask',
    writing: 'Step {n} is still being written...', broken: 'The rest of the steps did not arrive.\nAsk for them again.',
    then: 'Swipe down: {t} timer, or go on', offer: 'A timer for this step?', offerKeys: 'Tap: start it   Swipe down: no, go on', runs: 'Timer: {t} left', over: 'Timer: done', full: 'Too many timers are running.',
    done: 'That was the last step.', doneKeys: 'Tap: close   Swipe up: back', back: 'Tap: back to step {n}', backStart: 'Tap: back to the steps', pages: 'Swipe: page {n} of {k}   ',
    none: 'There are no steps yet.\nSay "walk me through changing a tyre".', off: 'The steps are closed.', noStep: 'There is no step {n}.', noTime: 'There is no time in this step.\nSay "set a timer for five minutes".', note: '{n}: step {k}. Say "back to the steps".',
  },
  zh: {
    of: '第 {n} 步，共 {k} 步', step: '第 {n} 步', need: '需要：', caution: '步骤由 AI 编写，可能有错。',
    urgent: '紧急情况请先打急救电话（120、112 或当地号码）。', keys: '滑动：前后移动   点一下：提问', firstKeys: '下滑：开始   点一下：提问',
    writing: '第 {n} 步还在写……', broken: '后面的步骤没有收到。\n请再说一次。',
    then: '下滑：{t} 计时，或下一步', offer: '为这一步计时吗？', offerKeys: '点一下：开始计时   下滑：不用', runs: '计时：还剩 {t}', over: '计时：时间到', full: '计时太多了。',
    done: '这是最后一步，完成了。', doneKeys: '点一下：关闭   上滑：返回', back: '点一下：回到第 {n} 步', backStart: '点一下：回到步骤', pages: '滑动：第 {n}/{k} 页   ',
    none: '还没有步骤。\n可以说“一步一步教我换轮胎”。', off: '步骤已关闭。', noStep: '没有第 {n} 步。', noTime: '这一步没有写时间。\n可以说“五分钟计时”。', note: '{n}：第 {k} 步。说“回到步骤”继续。',
  },
  'zh-Hant': {
    of: '第 {n} 步，共 {k} 步', step: '第 {n} 步', need: '需要：', caution: '步驟由 AI 編寫，可能有錯。',
    urgent: '緊急情況請先打急救電話（119、112 或當地號碼）。', keys: '滑動：前後移動   點一下：提問', firstKeys: '下滑：開始   點一下：提問',
    writing: '第 {n} 步還在寫……', broken: '後面的步驟沒有收到。\n請再說一次。',
    then: '下滑：{t} 計時，或下一步', offer: '為這一步計時嗎？', offerKeys: '點一下：開始計時   下滑：不用', runs: '計時：還剩 {t}', over: '計時：時間到', full: '計時太多了。',
    done: '這是最後一步，完成了。', doneKeys: '點一下：關閉   上滑：返回', back: '點一下：回到第 {n} 步', backStart: '點一下：回到步驟', pages: '滑動：第 {n}/{k} 頁   ',
    none: '還沒有步驟。\n可以說「一步一步教我換輪胎」。', off: '步驟已關閉。', noStep: '沒有第 {n} 步。', noTime: '這一步沒有寫時間。\n可以說「五分鐘計時」。', note: '{n}：第 {k} 步。說「回到步驟」繼續。',
  },
};
const fill = (s, values) => s.replace(/\{(\w)\}/g, (all, name) => values[name] ?? all);
const NOTE_FOR = 30 * 60 * 1000;           // how long the first screen mentions steps that were left

export default {
  kind: 'steps',
  create({ now, open, leave, tell, get, other, redraw }) {
    // at: 0 is the first screen (what is needed), 1 the first step, one past the last the end
    let it = null, asking = false;
    const w = () => inLanguage(WORDS, it?.lang);
    const step = () => it.steps[it.at - 1];
    const last = () => it.steps.length + 1;
    /** The first screen says what is needed; with nothing to say there, the steps begin at once. */
    const first = () => (it.need.length || it.urgent ? 0 : 1);
    const go = (n) => { it.at = Math.max(first(), Math.min(last(), n)); it.offer = false; it.answer = null; };
    const timerOf = () => it.timers[it.at];                                // the number of the timer started for this step
    const offers = () => Boolean(step()?.seconds) && !timerOf();
    function startTimer() {
      const id = other('timer').start(step().seconds, `${fill(w().step, { n: it.at })}: ${step().text}`, it.lang);
      it.offer = false;
      if (id) it.timers[it.at] = id; else it.said = w().full;
    }
    /** The steps that were not written yet when the first ones were shown. */
    async function more() {
      if (!it?.writing || asking) return;
      const mine = it;
      asking = true;
      try {
        const got = await get(`steps-more?id=${encodeURIComponent(mine.id)}`);
        mine.steps = got.steps?.length >= mine.steps.length ? got.steps : mine.steps;
        mine.writing = !got.done; mine.broken = Boolean(got.broken); mine.misses = 0;
      } catch { if (++mine.misses >= 5) { mine.writing = false; mine.broken = true; } }
      finally { asking = false; }
      if (mine === it) redraw();
    }
    const pagesOf = (answer) => {
      const lines = String(answer).split('\n').flatMap((l) => wrap(l, LINE_WIDTH, 60)), room = LINES - 3, pages = [];
      for (let i = 0; i < lines.length; i += room) pages.push(lines.slice(i, i + room));
      return pages.length ? pages : [['']];
    };

    return {
      take(tool) {
        const words = inLanguage(WORDS, tool.lang);
        if (tool.do === 'start') {
          it = { lang: tool.lang, mark: tool.mark || '', title: tool.title, urgent: tool.urgent, need: tool.need ?? [], steps: tool.steps, id: tool.id, writing: Boolean(tool.id), broken: false, misses: 0,
            at: 0, offer: false, answer: null, timers: {}, asked: null, used: now() };
          it.at = first();
          return open();
        }
        if (!it) return tell(words.none);
        it.used = now();
        if (tool.do === 'stop') { it = null; return tell(words.off); }
        if (tool.do === 'answer') { it.answer = { ask: tool.ask, pages: pagesOf(tool.answer), at: 0, mark: tool.mark || '' }; it.asked = { q: String(tool.ask).slice(0, 200), a: String(tool.answer).slice(0, 400) }; return open(); }
        it.lang = tool.lang ?? it.lang;
        it.answer = null;
        if (tool.do === 'timer') { if (!step()?.seconds) return tell(words.noTime); if (offers()) startTimer(); return open(); }
        if (tool.by) go(it.at + tool.by);
        else if (tool.to === 'last') go(it.steps.length);
        else if (tool.to !== undefined) { if (tool.to > it.steps.length) return tell(fill(words.noStep, { n: tool.to })); go(tool.to); }
        return open();
      },
      screen() {
        const t = w(), many = it.steps.length;
        if (it.answer) {
          const { ask, pages, at, mark } = it.answer;
          const back = (pages.length > 1 ? fill(t.pages, { n: at + 1, k: pages.length }) : '') + (it.at ? fill(t.back, { n: it.at }) : t.backStart);
          return page([cut(`Q: ${ask}`), ...pages[at]], [...(mark ? [mark] : []), back]);
        }
        if (it.at === 0) {
          const foot = [...(it.mark ? [it.mark] : []), t.caution, t.firstKeys];
          const room = LINES - 2 - foot.length - (it.urgent ? 2 : 0);
          return page([cut(it.title), ...(it.urgent ? wrap(t.urgent, LINE_WIDTH, 2) : []), '', ...(it.need.length ? wrap(`${t.need} ${it.need.join(it.lang === 'en' ? ', ' : '、')}`, LINE_WIDTH, room) : [])], foot);
        }
        if (it.at > many) {
          if (it.writing) return page([cut(it.title), '', '', fill(t.writing, { n: it.at })], [t.keys]);
          if (it.broken) return page([cut(it.title), '', '', ...t.broken.split('\n')], [t.doneKeys]);
          return page([cut(it.title), '', '', t.done], [t.doneKeys]);
        }
        const count = it.writing ? fill(t.step, { n: it.at }) : fill(t.of, { n: it.at, k: many }), head = `${count}   ${cut(it.title, LINE_WIDTH - widthOf(count) - 3)}`;
        if (it.offer) return page([head, '', t.offer, '', clock(step().seconds)], [t.offerKeys]);
        const id = timerOf(), left = id ? other('timer').leftOf(id) : null;
        const line = it.said ?? (id ? (left === null ? t.over : fill(t.runs, { t: clock(left) })) : step().seconds ? fill(t.then, { t: clock(step().seconds) }) : '');
        const foot = [...(it.mark ? [it.mark] : []), ...(it.at === 1 && first() === 1 ? [t.caution] : []), ...(line ? [line] : []), t.keys];
        const text = wrap(step().text, LINE_WIDTH, LINES - 1 - foot.length);
        return page([head, ...(text.length < LINES - 1 - foot.length ? [''] : []), ...text], foot);
      },
      /** Closed at the end; everywhere else a tap asks. */
      tap() {
        it.used = now();
        if (it.answer) { it.answer = null; return undefined; }
        if (it.offer) { startTimer(); return undefined; }
        if (it.at > it.steps.length && !it.writing) { it = null; return leave(); }
        return 'pass';
      },
      down() {
        it.used = now(); it.said = undefined;
        if (it.answer) { it.answer.at = Math.min(it.answer.pages.length - 1, it.answer.at + 1); return; }
        if (offers() && !it.offer) it.offer = true; else go(it.at + 1);
      },
      up() {
        it.used = now(); it.said = undefined;
        if (it.answer) { it.answer.at = Math.max(0, it.answer.at - 1); return; }
        if (it.offer) it.offer = false; else go(it.at - 1);
      },
      /** Left halfway, the steps can be asked for again; left at the end, they are gone. */
      close() { it.answer = null; it.offer = false; if (it.at > it.steps.length && !it.writing) it = null; },
      comesBack: () => Boolean(it),
      // it travels in a header, which has room for about 16,000 letters
      about: () => (it && it.at <= it.steps.length ? { kind: 'steps', title: it.title, need: [it.need.join(', ').slice(0, 300)].filter(Boolean), steps: it.steps.map((s) => s.text), at: it.at, before: it.asked } : null),
      note: () => (it && now() - it.used < NOTE_FOR ? cut(fill(w().note, { n: cut(it.title, 14), k: Math.max(1, it.at) }), LINE_WIDTH + 4) : ''),
      tick() { more(); },
    };
  },
};
