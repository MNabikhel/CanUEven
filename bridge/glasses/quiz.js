// A quiz: swipe to choose, tap to answer, and a score at the end, with the missed questions again
// or new ones.
import { cut, wrap, inLanguage, LINE_WIDTH } from './text.js';
import { makeMenu, MENU_KEYS, spaced } from './menu.js';

const WORDS = {
  en: {
    question: 'Question', quizKeys: 'Tap: answer   Swipe: move', right: 'Right!', wrong: 'Not quite. It is:', next: 'Tap: next', yours: 'You said:',
    score: 'Your score', all: 'All right, well done!', ended: 'The AI wrote this quiz and can be wrong.', missed: 'The missed ones again', more: 'New questions', close: 'Close', writing: 'Writing new questions...',
  },
  zh: {
    question: '问题', quizKeys: '轻点：回答   滑动：移动', right: '答对了！', wrong: '不对，答案是：', next: '轻点：下一题', yours: '你选了：',
    score: '得分', all: '全部答对，真棒！', ended: '题目由 AI 编写，可能有错。', missed: '再答错过的题', more: '出新题', close: '关闭', writing: '正在出新题……',
  },
  'zh-Hant': {
    question: '問題', quizKeys: '輕點：回答   滑動：移動', right: '答對了！', wrong: '不對，答案是：', next: '輕點：下一題', yours: '你選了：',
    score: '得分', all: '全部答對，真棒！', ended: '題目由 AI 編寫，可能有錯。', missed: '再答錯過的題', more: '出新題', close: '關閉', writing: '正在出新題……',
  },
};

/** The same questions in another order, and their answers too: it is not the letter that is to be learned. */
const shuffle = (list) => { const out = [...list]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; };
const mixed = (questions) => shuffle(questions).map((q) => { const order = shuffle(q.choices.map((_, i) => i)); return { ...q, choices: order.map((i) => q.choices[i]), right: order.indexOf(q.right) }; });

export default {
  kind: 'quiz',
  create({ open, leave, post, redraw, tell, isOpen }) {
    let quiz = null, before = null;         // before: as it was when it was last tapped
    const w = () => inLanguage(WORDS, quiz.lang);
    const over = () => quiz.n >= quiz.questions.length;
    const begin = (questions) => Object.assign(quiz, { questions, n: 0, at: 0, answered: false, score: 0, missed: [], menu: null, note: '' });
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
    async function more() {
      const mine = quiz;
      if (quiz.busy) return;
      quiz.busy = true;
      try {
        const { questions, over: old } = await post('quiz-more', { about: quiz.about, level: quiz.level, not: [...quiz.asked], lang: quiz.lang, since: quiz.since });
        if (old) {                                                       // the settings were changed: nothing was sent
          if (quiz === mine && isOpen()) { quiz = null; tell(old); return; }
          mine.note = old;                                               // a timer rings over it: said when the quiz is back on the display
        } else if (quiz === mine) { quiz.asked.push(...questions.map((q) => q.ask)); begin(questions); }
      } catch (e) { mine.note = String(e?.message ?? e); }
      mine.busy = false;
      if (quiz === mine) redraw();
    }
    const drop = () => { quiz = null; };
    function screen() {
      const t = w(), total = quiz.questions.length;
      if (quiz.busy) return [cut(quiz.title), '', t.writing];
      if (quiz.menu) return [cut(quiz.title), `${t.score}: ${quiz.score}/${total}`, ...wrap(quiz.note || (quiz.score === total ? t.all : t.ended), LINE_WIDTH, 2), ...(quiz.mark ? [quiz.mark] : []), ...quiz.menu.lines(), inLanguage(MENU_KEYS, quiz.lang)];
      const q = quiz.questions[quiz.n], head = `${t.question} ${quiz.n + 1}/${total}`, choice = (i) => cut(`${'ABCD'[i]}. ${q.choices[i]}`);
      if (quiz.answered) return [head, ...wrap(q.ask, LINE_WIDTH, 3), '', ...(quiz.at === q.right ? [t.right, choice(q.right)] : [`${t.wrong}`, choice(q.right), cut(`${t.yours} ${q.choices[quiz.at]}`)]), t.next];
      return [head, ...wrap(q.ask, LINE_WIDTH, 3), ...q.choices.map((c, i) => `${i === quiz.at ? '>' : '  '} ${'ABCD'[i]}. ${cut(c, LINE_WIDTH - 6)}`), t.quizKeys];
    }
    return {
      take(tool) {
        quiz = { lang: tool.lang, since: tool.since, mark: tool.mark, title: tool.title, about: tool.about ?? '', level: tool.level ?? '', asked: tool.questions.map((q) => q.ask), busy: false };
        begin(tool.questions);
        return open();
      },
      screen: () => spaced(screen()),
      tap() {
        before = { ...quiz, missed: [...quiz.missed] };
        if (quiz.busy) return;
        if (quiz.menu) { quiz.menu.tap(); return; }
        if (!quiz.answered) { quiz.answered = true; if (quiz.at === quiz.questions[quiz.n].right) quiz.score++; else quiz.missed.push(quiz.questions[quiz.n]); return; }
        quiz.n++; quiz.at = 0; quiz.answered = false;
        if (over()) end();
      },
      untap() { quiz = before; open(); },
      up: () => move(-1),
      down: () => move(1),
      keeps: () => (quiz ? quiz.title : ''),
      forget: drop, close: drop, away: drop,
    };
  },
};
