// A quiz: swipe to choose, tap to answer, and a score at the end, with the missed questions again
// or new ones.
import { questionScene, answerScene, scoreScene } from './scenes.js';
import { canPaint } from './pick.js';
import { thinkShapes, voiceWords } from './voice.js';
import { cut, wrap, wrapDots, inLanguage, LINE_WIDTH, LINES } from './text.js';
import { makeMenu, MENU_KEYS, spaced } from './menu.js';
import { failure } from './phone.js';
import { labelled } from './language.js';

const WORDS = {
  en: {
    question: 'Question', quizKeys: 'Tap: answer   Swipe: move', right: 'Right!', wrong: 'Not quite. It is:', next: 'Tap: next', yours: 'You said:',
    score: 'Your score', all: 'All correct, well done!', ended: 'The AI wrote this quiz and can be wrong.', missed: 'The missed ones again', more: 'New questions', close: 'Close', writing: 'Writing new questions...', coming: 'Writing question {n} of {k}', shut: 'Double tap: close',
  },
  zh: {
    question: '问题', quizKeys: '轻点：回答   滑动：移动', right: '答对了！', wrong: '不对，答案是：', next: '轻点：下一题', yours: '你选了：',
    score: '得分', all: '全部答对，真棒！', ended: '题目由 AI 编写，可能有错。', missed: '重做错题', more: '出新题', close: '关闭', writing: '正在出新题……', coming: '正在出第 {n} 题，共 {k} 题', shut: '点两下：关闭',
  },
  'zh-Hant': {
    question: '問題', quizKeys: '輕點：回答   滑動：移動', right: '答對了！', wrong: '不對，答案是：', next: '輕點：下一題', yours: '你選了：',
    score: '得分', all: '全部答對，真棒！', ended: '題目由 AI 編寫，可能有錯。', missed: '重做錯題', more: '出新題', close: '關閉', writing: '正在出新題……', coming: '正在出第 {n} 題，共 {k} 題', shut: '點兩下：關閉',
  },
};

/** The same questions in another order, and their answers too: it is not the letter that is to be learned. */
const shuffle = (list) => { const out = [...list]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; };
const mixed = (questions) => shuffle(questions).map((q) => { const order = shuffle(q.choices.map((_, i) => i)); return { ...q, choices: order.map((i) => q.choices[i]), right: order.indexOf(q.right) }; });

export default {
  kind: 'quiz',
  create({ now, open, leave, post, redraw, tell, isOpen }) {
    // before: as it was when it was last tapped. rest: { of, coming }, how many there will be, and are the others still being written
    let quiz = null, before = null;
    const w = () => inLanguage(WORDS, quiz.lang);
    const over = () => quiz.n >= quiz.questions.length;
    const begin = (questions, of = questions.length) => Object.assign(quiz, { questions, rest: { of, coming: of > questions.length }, n: 0, at: 0, answered: false, score: 0, missed: [], menu: null, note: '' });
    const move = (by) => {
      if (quiz.menu) { if (by < 0) quiz.menu.up(); else quiz.menu.down(); }
      else if (!quiz.answered && !over()) quiz.at = Math.max(0, Math.min(quiz.questions[quiz.n].choices.length - 1, quiz.at + by));
    };
    function end() {
      const t = w(), { missed } = quiz;
      quiz.menu = makeMenu([
        missed.length ? { text: `${t.missed} (${missed.length})`, do: () => begin(mixed(missed)) } : null,
        quiz.about ? { text: t.more, do: more } : null, { text: t.close, do: () => { quiz = null; leave(); } },
      ]);
    }
    /** The first question is on the display; the others are written meanwhile. The model does one thing at a
     *  time: when the wearer asks something else or closes the quiz this is called off (halt), so that they
     *  do not wait for it, and it goes on when the quiz is back. */
    async function others() {
      const { rest, questions, about, level, asked, lang, since } = quiz, { signal } = rest.stop = new AbortController();
      try {
        const got = await post('quiz-more', { about, level, not: [...asked], most: rest.of - questions.length, lang, since }, signal);
        if (signal.aborted) return;
        if (got.over) {                                                  // the settings were changed: nothing was sent, and the quiz is let go
          rest.coming = false; rest.of = questions.length;
          if (quiz?.rest !== rest) return;
          if (isOpen()) { quiz = null; tell(got.over); return; }
          quiz.note = got.over; if (over() && !quiz.menu) end();         // a timer rings over it: said when the quiz is back on the display
          return;
        }
        questions.push(...got.questions.slice(0, rest.of - questions.length)); asked.push(...got.questions.map((q) => q.ask));
      } catch { if (signal.aborted) return; /* else the quiz is as long as what there is */ }
      rest.coming = false; rest.of = questions.length;
      if (quiz?.rest !== rest) return;
      if (over() && !quiz.menu) end();
      redraw();
    }
    async function more() {
      const mine = quiz;
      if (quiz.busy) return;
      quiz.busy = true;
      const { signal } = quiz.stop = new AbortController();
      try {
        const { questions, over: old } = await post('quiz-more', { about: quiz.about, level: quiz.level, not: [...quiz.asked], lang: quiz.lang, since: quiz.since }, signal);
        if (old) {                                                       // the settings were changed: nothing was sent
          if (quiz === mine && isOpen()) { quiz = null; tell(old); return; }
          mine.note = old;                                               // a timer rings over it: said when the quiz is back on the display
        } else if (quiz === mine && !signal.aborted) { quiz.asked.push(...questions.map((q) => q.ask)); begin(questions); }
      } catch (e) { if (!signal.aborted) mine.note = String(e?.message ?? e); }
      mine.busy = false;
      if (quiz === mine) redraw();
    }
    const halt = () => { if (quiz?.rest.coming) quiz.rest.stop.abort(); quiz?.stop?.abort(); };
    const drop = () => { halt(); quiz = null; };
    /** What the wearer waits for, or ''. */
    const writes = () => (!quiz ? '' : quiz.busy ? w().writing : !quiz.menu && over() ? w().coming.replace('{n}', quiz.n + 1).replace('{k}', quiz.rest.of) : '');
    function screen() {
      const t = w(), total = quiz.rest.of, paint = canPaint();
      if (writes()) return [cut(quiz.title), '', writes(), '', t.shut];
      if (quiz.menu) {
        // a reason has every line that the menu leaves free
        const menu = quiz.menu.lines(), room = quiz.note ? Math.max(2, LINES - 3 - menu.length - (quiz.mark ? 1 : 0)) : 2;
        const words = [cut(quiz.title), `${t.score}: ${quiz.score}/${total}`, ...wrap(failure(quiz.lang, quiz.note) || (quiz.score === total ? t.all : t.ended), LINE_WIDTH, room), ...(quiz.mark ? [quiz.mark] : []), ...quiz.menu.lines(), inLanguage(MENU_KEYS, quiz.lang)];
        // why there are no new questions is read to the end: beside the ring there are three lines for it
        if (!paint || wrapDots(failure(quiz.lang, quiz.note) ?? '', 318, Infinity).length > 3) return words;
        return scoreScene({ title: quiz.title, score: quiz.score, of: total, keys: words.at(-1), words, lines: [...wrapDots(failure(quiz.lang, quiz.note) || (quiz.score === total ? t.all : t.ended), 318, 3), ...(quiz.mark ? [quiz.mark] : []), '', ...quiz.menu.lines()] });
      }
      const q = quiz.questions[quiz.n], head = `${t.question} ${quiz.n + 1}/${total}`, choice = (i) => cut(`${'ABCD'[i]}. ${q.choices[i]}`);
      if (quiz.answered) {
        const right = quiz.at === q.right, words = [head, ...wrap(q.ask, LINE_WIDTH, 3), '', ...(quiz.at === q.right ? [t.right, choice(q.right)] : [`${t.wrong}`, choice(q.right), cut(labelled(t.yours, q.choices[quiz.at]))]), t.next];
        return paint ? answerScene({ title: quiz.title, count: `${quiz.n + 1}/${total}`, ask: q.ask, right, said: right ? t.right : t.wrong, answer: q.choices[q.right], yours: right ? '' : labelled(t.yours, q.choices[quiz.at]), keys: t.next, page: `${quiz.n} answer`, words }) : words;
      }
      const words = [head, ...wrap(q.ask, LINE_WIDTH, 3), ...q.choices.map((c, i) => `${i === quiz.at ? '>' : '  '} ${'ABCD'[i]}. ${cut(c, LINE_WIDTH - 6)}`), t.quizKeys];
      return paint ? questionScene({ title: quiz.title, count: `${quiz.n + 1}/${total}`, ask: q.ask, choices: q.choices, at: quiz.at, keys: t.quizKeys, page: quiz.n, words }) : words;
    }
    return {
      take(tool) {
        drop();
        quiz = { lang: tool.lang, since: tool.since, mark: tool.mark, title: tool.title, about: tool.about ?? '', level: tool.level ?? '', asked: tool.questions.map((q) => q.ask), busy: false };
        begin([...tool.questions], tool.about && tool.of > tool.questions.length ? tool.of : undefined);
        if (quiz.rest.coming) others();
        return open();
      },
      /** While questions are written: the same ring as after a question. */
      voice: () => { const wait = writes(); return wait && canPaint() ? { shapes: thinkShapes(voiceWords(quiz.lang).thinking, Math.floor(now() / 2000)), main: wait, bottom: w().shut } : null; },
      screen: () => { const s = screen(); return Array.isArray(s) ? spaced(s) : s; },
      tap() {
        before = { ...quiz, missed: [...quiz.missed] };
        if (quiz.busy || (over() && !quiz.menu)) return;                   // being written
        if (quiz.menu) { quiz.menu.tap(); return; }
        if (!quiz.answered) { quiz.answered = true; if (quiz.at === quiz.questions[quiz.n].right) quiz.score++; else quiz.missed.push(quiz.questions[quiz.n]); return; }
        quiz.n++; quiz.at = 0; quiz.answered = false;
        if (over() && !quiz.rest.coming) end();
      },
      untap() { quiz = before; open(); },
      up: () => move(-1),
      down: () => move(1),
      keeps: () => (quiz ? quiz.title : ''),
      comesBack: () => Boolean(quiz),
      away: halt, comesUp() { if (quiz?.rest.coming && quiz.rest.stop.signal.aborted) others(); },
      forget: drop, close: drop,
    };
  },
};
