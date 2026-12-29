// Walk me through it: one step at a time. A swipe moves, a tap asks about the step on the display,
// and the answer goes back to that step. A step with a time in it offers a timer on the way to
// the next one. The first steps are shown while the model still writes the others.
import { stepScene } from './scenes.js';
import { canPaint } from './pick.js';
import { cut, wrap, clock, timeText, page, STAY, widthOf, inLanguage, LINE_WIDTH, LINES } from './text.js';
import { labelled } from './language.js';

/** A title short enough for a timer's name: it ends between two words where the language has spaces, never inside one. */
const shortName = (title) => { const short = cut(title, 24), end = short.lastIndexOf(' '); return short !== title && end > 8 ? `${short.slice(0, end)}...` : short; };

const WORDS = {
  en: {
    of: '{n}/{k}', step: 'Step {n}', need: 'You need:', caution: 'The AI wrote these steps and can be wrong.',
    urgent: 'In an emergency, call for help first (112, 911 or your local number).', next: 'Down: next', finish: 'Down: finish', timed: 'Down: {t} timer', upBack: 'Up: back', ask: 'Tap: ask', firstKeys: 'Tap: ask   Down: start',
    writing: 'Step {n} is still being written...', broken: 'The rest of the steps did not arrive.\nAsk for them again.',
    offer: 'Start a timer for {t}?', offerKeys: 'Tap: yes   Down: no, next step', runs: 'Timer: {t} left', others: 'Step {n} timer: {t} left', named: '{n}, step {k}', h: 'h', m: 'min', s: 'sec', over: 'Timer: done', full: 'Too many timers are running.',
    done: 'That was the last step.', doneKeys: 'Tap: close   Up: back', back: 'Tap: back to step {n}', backStart: 'Tap: back to the steps', pages: '   Swipe: page {n} of {k}',
    none: 'There are no steps yet.\nSay "walk me through changing a tyre".', off: 'The steps are closed.\nSay "back to the steps" to open them again.', gone: 'The steps are closed.', timersStay: 'Timers you started here stay.', noStep: 'There is no step {n}.', noTime: 'There is no time in this step.\nSay "set a timer for five minutes".', note: '{n}: step {k}',
    before: 'Before step 1', after: 'After the last step', rest: 'Down: rest of it',
  },
  zh: {
    of: '{n}/{k}', step: '第 {n} 步', need: '需要：', caution: '步骤由 AI 编写，可能有错。',
    urgent: '紧急情况请先打急救电话（120、112 或当地号码）。', next: '下滑：下一步', finish: '下滑：完成', timed: '下滑：{t}计时', upBack: '上滑：上一步', ask: '轻点：提问', firstKeys: '轻点：提问   下滑：开始',
    writing: '第 {n} 步还在写……', broken: '后面的步骤没有收到。\n请再说一次。',
    offer: '开始{t}计时吗？', offerKeys: '轻点：开始   下滑：不用，下一步', runs: '计时：还剩 {t}', others: '第 {n} 步计时：还剩 {t}', named: '{n}，第 {k} 步', h: '小时', m: '分钟', s: '秒', over: '计时：时间到', full: '计时太多了。',
    done: '这是最后一步，完成了。', doneKeys: '轻点：关闭   上滑：返回', back: '轻点：回到第 {n} 步', backStart: '轻点：回到步骤', pages: '   滑动：第 {n}/{k} 页',
    none: '还没有步骤。\n可以说“一步一步教我换轮胎”。', off: '步骤已关闭。\n想再打开，请说“回到步骤”。', gone: '步骤已关闭。', timersStay: '在这里开始的计时还在。', noStep: '没有第 {n} 步。', noTime: '这一步没有写时间。\n可以说“五分钟计时”。', note: '{n}：第 {k} 步',
    before: '第 1 步之前', after: '最后一步之后', rest: '下滑：这一步还有',
  },
  'zh-Hant': {
    of: '{n}/{k}', step: '第 {n} 步', need: '需要：', caution: '步驟由 AI 編寫，可能有錯。',
    urgent: '緊急情況請先打急救電話（119、112 或當地號碼）。', next: '下滑：下一步', finish: '下滑：完成', timed: '下滑：{t}計時', upBack: '上滑：上一步', ask: '輕點：提問', firstKeys: '輕點：提問   下滑：開始',
    writing: '第 {n} 步還在寫……', broken: '後面的步驟沒有收到。\n請再說一次。',
    offer: '開始{t}計時嗎？', offerKeys: '輕點：開始   下滑：不用，下一步', runs: '計時：還剩 {t}', others: '第 {n} 步計時：還剩 {t}', named: '{n}，第 {k} 步', h: '小時', m: '分鐘', s: '秒', over: '計時：時間到', full: '計時太多了。',
    done: '這是最後一步，完成了。', doneKeys: '輕點：關閉   上滑：返回', back: '輕點：回到第 {n} 步', backStart: '輕點：回到步驟', pages: '   滑動：第 {n}/{k} 頁',
    none: '還沒有步驟。\n可以說「一步一步教我換輪胎」。', off: '步驟已關閉。\n想再打開，請說「回到步驟」。', gone: '步驟已關閉。', timersStay: '在這裡開始的計時還在。', noStep: '沒有第 {n} 步。', noTime: '這一步沒有寫時間。\n可以說「五分鐘計時」。', note: '{n}：第 {k} 步',
    before: '第 1 步之前', after: '最後一步之後', rest: '下滑：這一步還有',
  },
};
const fill = (s, values) => s.replace(/\{(\w)\}/g, (all, name) => values[name] ?? all);
const NOTE_FOR = 30 * 60 * 1000;           // how long the first screen mentions steps that were left

export default {
  kind: 'steps',
  create({ now, open, leave, tell, get, post, other, redraw }) {
    // at: 0 is the first screen (what is needed), 1 the first step, one past the last the end
    let it = null, asking = false, back = null;   // back: takes the last tap back
    let aside = null;                             // closed with "stop": "back to the steps" opens them where they were. Never sent, never saved
    const w = () => inLanguage(WORDS, it?.lang);
    const step = () => it.steps[it.at - 1];
    const last = () => it.steps.length + 1;
    /** The first screen says what is needed; with nothing to say there, the steps begin at once. */
    const first = () => (it.need.length || it.urgent ? 0 : 1);
    // Steps out of a paper of the wearer's own (features/walk.mjs) come with it.walk. A long one takes several screens, and what
    // stands before and behind the steps has screens too: n is the step's number, part says "2/3", where 'before' or 'after'
    const noOf = (i) => (it.walk ? it.steps[i - 1]?.n ?? (i > 1 ? it.of : 1) : i);
    const placeOf = (n) => (it.walk ? it.steps.findIndex((s) => s.n === n) + 1 : n);
    const stay = () => { if (it.walk) post('walk-at', { walk: it.walk, at: it.at, done: it.at > it.steps.length })?.catch?.(() => {}); };   // so that "where was I?" is known
    const go = (n) => { it.at = Math.max(first(), Math.min(last(), n)); it.offer = false; it.answer = null; stay(); };
    /** The number of the timer started for this step. One that was stopped before it ran out is offered again. */
    const timerOf = () => { const id = it.timers[it.at]; if (id && other('timer').leftOf(id) === null && !other('timer').ranOut(id)) delete it.timers[it.at]; return it.timers[it.at]; };
    const offers = () => Boolean(step()?.seconds) && !timerOf();
    /** "8 min", "1 h 15 min": a length, which "8:00" could also be a time of day. */
    const long = (seconds) => { const t = w(), h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60, s = seconds % 60, gap = it.lang === 'en' ? ' ' : ''; return [h && `${h}${gap}${t.h}`, m && `${m}${gap}${t.m}`, s && `${s}${gap}${t.s}`].filter(Boolean).join(gap); };
    /** The timer of this step, and the next one to be up that was started in another step. */
    function timerLines() {
      const t = w(), mine = timerOf(), left = mine && other('timer').leftOf(mine), out = [];
      if (it.said) out.push(it.said);
      const others = Object.entries(it.timers).filter(([n]) => Number(n) !== it.at).map(([n, id]) => ({ n, left: other('timer').leftOf(id) })).filter((o) => o.left !== null).sort((a, b) => a.left - b.left);
      if (others.length) out.push(fill(t.others, { n: noOf(Number(others[0].n)), t: clock(others[0].left) }));
      if (mine) out.push(left === null ? t.over : fill(t.runs, { t: clock(left) }));
      return out;
    }
    function startTimer() {
      const id = other('timer').start(step().seconds, fill(w().named, { n: shortName(it.title), k: noOf(it.at) }), it.lang, step().text);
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
        if (got.need?.length) mine.need = got.need;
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
      empty: () => !it,
      take(tool) {
        const words = inLanguage(WORDS, tool.lang);
        if (tool.do === 'again' && it?.walk === tool.walk) return open();     // the page still has it, with its timers
        // "where was I?" with steps of the AI's still here and not at their end: they are newer than the paper's
        if (tool.where && it && !it.walk && (it.writing || it.at <= it.steps.length)) return open();
        // the paper these were cut from is gone or was changed: they go, and no other steps with them
        if (tool.do === 'stop' && tool.walk) { if (it?.walk === tool.walk) it = null; if (aside?.walk === tool.walk) aside = null; return tell(tool.text); }
        if (tool.do === 'start' || tool.do === 'again') {
          aside = null;
          it = { walk: tool.walk, of: tool.of, lang: tool.lang, since: tool.since, mark: tool.mark || '', title: tool.title, urgent: tool.urgent, need: tool.need ?? [], steps: tool.steps, id: tool.id, writing: Boolean(tool.id), broken: Boolean(tool.broken), misses: 0,
            at: 0, offer: false, answer: null, timers: {}, asked: null, used: now() };
          if (tool.at) go(tool.at); else it.at = first();
          return open();
        }
        if (tool.do === 'stop' && tool.forget) aside = null;
        if (!it && aside && tool.do === 'show') { it = aside; aside = null; }
        if (!it) return tell(aside ? words.off : words.none);
        it.used = now();
        if (tool.do === 'stop') {
          const stay = Object.values(it.timers).some((id) => other('timer').leftOf(id) !== null) ? `\n${words.timersStay}` : '';
          aside = tool.text || tool.forget ? null : it; it = null;
          return tell(tool.text || (aside ? words.off : words.gone) + stay);
        }
        if (tool.do === 'answer') { it.answer = { ask: tool.ask, pages: pagesOf(tool.answer), at: 0, mark: tool.mark || '' }; it.asked = { q: String(tool.ask).slice(0, 100), a: String(tool.answer).slice(0, 150) }; return open(); }
        it.lang = tool.lang ?? it.lang;
        it.answer = null;
        if (tool.do === 'timer') { if (!step()?.seconds) return tell(words.noTime); if (offers()) startTimer(); return open(); }
        if (tool.by) go(it.at + tool.by);
        else if (tool.to === 'last') go(it.walk ? placeOf(it.of) : it.steps.length);
        else if (tool.to !== undefined) { if (tool.to > (it.of ?? it.steps.length)) return tell(fill(words.noStep, { n: tool.to })); go(tool.to && placeOf(tool.to)); }
        return open();
      },
      screen() {
        const t = w(), many = it.steps.length;
        if (it.answer) {
          const { ask, pages, at, mark } = it.answer;
          const n = it.at && (it.walk ? step()?.n : it.at);      // out of a paper, a screen is not a step: the screens before and after have no number
          const back = (n ? fill(t.back, { n }) : t.backStart) + (pages.length > 1 ? fill(t.pages, { n: at + 1, k: pages.length }) : '');
          return page([cut(`Q: ${ask}`), ...pages[at]], [...(mark ? [mark] : []), back]);
        }
        if (it.at === 0) {
          const foot = [...(it.mark ? [it.mark] : []), ...(it.walk ? [] : [t.caution]), t.firstKeys];
          const room = LINES - 2 - foot.length - (it.urgent ? 2 : 0);
          return page([cut(it.title), ...(it.urgent ? wrap(t.urgent, LINE_WIDTH, 2) : []), '', ...(it.need.length ? wrap(labelled(t.need, it.need.join(it.lang === 'en' ? ', ' : '、')), LINE_WIDTH, room) : [])], foot);
        }
        if (it.at > many) {
          if (it.writing) return page([cut(it.title), '', '', fill(t.writing, { n: it.at })], [`${t.ask}   ${t.upBack}`]);
          if (it.broken) return page([cut(it.title), '', '', ...t.broken.split('\n')], [t.doneKeys]);
          return page([cut(it.title), '', '', t.done], [t.doneKeys]);
        }
        const { n = it.at, part, more, where } = it.walk ? step() : {};
        const open = it.writing || it.broken, count = (open ? fill(t.step, { n }) : where ? t[where] : fill(t.of, { n, k: it.of ?? many })) + (part ? ` (${part})` : ''), head = `${count}   ${cut(it.title, LINE_WIDTH - widthOf(count) - 3)}`;
        // nobody knows how many dots there are while they are being written, or when the rest did not arrive
        const drawn = (text, foot, words, name = n) => (canPaint() && !where && stepScene({ at: n, of: open ? 0 : it.of ?? many, title: part ? `${it.title} (${part})` : it.title, clock: timeText(now(), { lang: it.lang }), step: text, page: name, foot, words })) || words;
        if (it.offer) { const ask = fill(t.offer, { t: long(step().seconds) }); return drawn(ask, [t.offerKeys], page([head, '', ask], [t.offerKeys]), `${n} timer`); }      // in the place of the step: a swipe down says no here
        const down = more ? t.rest : offers() ? fill(t.timed, { t: long(step().seconds) }) : it.at === many && !it.writing && !it.broken ? t.finish : t.next;
        const keys = [t.ask, ...(it.at > first() ? [t.upBack] : []), down].join('   ');
        // the step itself comes first: a long one takes the room of the hints
        const wrapped = (most) => String(step().text ?? '').split('\n').flatMap((l) => wrap(l, LINE_WIDTH, LINES)).slice(0, most), tall = wrapped(LINES).length, hints = [...(it.at === 1 && first() === 1 && !it.walk ? [t.caution] : []), ...timerLines(), ...(it.broken && it.at === many ? [t.broken.split('\n')[0]] : [])];
        while (hints.length && tall > LINES - 2 - hints.length - (it.mark ? 1 : 0)) hints.shift();
        const foot = [...(it.mark ? [it.mark] : []), ...hints, keys];
        const text = it.walk ? wrapped(LINES - 1 - foot.length) : wrap(step().text, LINE_WIDTH, LINES - 1 - foot.length);
        const words = page([head, ...(text.length < LINES - 1 - foot.length ? [''] : []), ...text], foot);
        return drawn(step().text, foot, words);
      },
      /** Closed at the end; everywhere else a tap asks. */
      tap() {
        const was = it, { answer, at } = it;
        back = null; it.used = now();
        if (it.answer) { it.answer = null; back = () => { was.answer = answer; }; return undefined; }
        if (it.offer) { startTimer(); back = () => { other('timer').drop(was.timers[at]); delete was.timers[at]; was.said = undefined; was.offer = true; }; return undefined; }
        if (it.at > it.steps.length && !it.writing) { it = null; back = () => { it = was; open(); }; return leave(); }
        return 'pass';
      },
      untap() { back?.(); back = null; },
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
      /** A double tap on an answer or on the question about a timer goes back to the step.
       *  Left halfway, the steps can be asked for again; left at the end, they are gone. */
      close() { if (it.answer || it.offer) { it.answer = null; it.offer = false; return STAY; } if (it.at > it.steps.length && !it.writing) it = null; return undefined; },
      engaged: () => Boolean(it?.offer),
      comesBack: () => Boolean(it),
      // it travels in a header, so it is kept under 8,000 letters
      about: () => (it && (it.at <= it.steps.length || it.writing) ? { kind: 'steps', since: it.since, title: String(it.title).slice(0, 60), need: [it.need.join(', ').slice(0, 100)].filter(Boolean), ...(it.walk ? { walk: it.walk } : {}), steps: it.walk ? [] : it.steps.map((s) => s.text), at: Math.min(it.at, it.steps.length), before: it.asked } : null),
      note: () => (it && now() - it.used < NOTE_FOR ? cut(fill(w().note, { n: cut(it.title, 26), k: Math.max(1, it.walk ? noOf(it.at) : it.writing ? it.at : Math.min(it.at, it.steps.length)) }), LINE_WIDTH + 4) : ''),
      swipes: () => Boolean(it),
      // what is kept aside is told and forgotten with the rest; for "which tools hold something?" (has) it is closed
      keeps: (forgetting) => { const held = it ?? (forgetting === undefined ? null : aside); return held ? `${held.title} (${held.of ?? held.steps.length})` : ''; },
      forget() { it = aside = null; },
      tick() { more(); },
    };
  },
};
