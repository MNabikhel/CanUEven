// A quiz: swipe to choose, tap to answer, and a score at the end.
import { cut, wrap, inLanguage, LINE_WIDTH } from './text.js';

const WORDS = {
  en: {
    question: 'Question', quizKeys: 'Swipe: move  Tap: answer  Double tap: close', right: 'Right!', wrong: 'Not quite. It is:', next: 'Tap: next',
    score: 'Your score', ended: 'The AI wrote this quiz and can be wrong.', quizEnd: 'Tap or double tap: close',
  },
  zh: {
    question: '问题', quizKeys: '滑动：选择  点一下：回答  点两下：关闭', right: '答对了！', wrong: '不对，答案是：', next: '点一下：下一题', score: '得分', ended: '题目由 AI 编写，可能有错。',
    quizEnd: '点一下或点两下：关闭',
  },
  'zh-Hant': {
    question: '問題', quizKeys: '滑動：選擇  點一下：回答  點兩下：關閉', right: '答對了！', wrong: '不對，答案是：', next: '點一下：下一題', score: '得分', ended: '題目由 AI 編寫，可能有錯。',
    quizEnd: '點一下或點兩下：關閉',
  },
};

export default {
  kind: 'quiz',
  create({ open, leave }) {
    let quiz = null, before = null;         // before: as it was when it was last tapped
    const over = () => quiz.n >= quiz.questions.length;
    const move = (by) => { if (!quiz.answered && !over()) quiz.at = Math.max(0, Math.min(quiz.questions[quiz.n].choices.length - 1, quiz.at + by)); };
    return {
      take(tool) { quiz = { lang: tool.lang, mark: tool.mark, title: tool.title, questions: tool.questions, n: 0, at: 0, answered: false, score: 0 }; return open(); },
      screen() {
        const t = inLanguage(WORDS, quiz.lang), total = quiz.questions.length;
        if (over()) return [cut(quiz.title), '', `${t.score}: ${quiz.score}/${total}`, quiz.mark || '', ...wrap(t.ended, LINE_WIDTH, 2), t.quizEnd];
        const q = quiz.questions[quiz.n], head = `${t.question} ${quiz.n + 1}/${total}`;
        if (quiz.answered) return [head, ...wrap(q.ask, LINE_WIDTH, 3), '', quiz.at === q.right ? t.right : t.wrong, cut(`${'ABCD'[q.right]}. ${q.choices[q.right]}`), '', t.next];
        return [head, ...wrap(q.ask, LINE_WIDTH, 3), ...q.choices.map((c, i) => `${i === quiz.at ? '>' : '  '} ${'ABCD'[i]}. ${cut(c, LINE_WIDTH - 6)}`), t.quizKeys];
      },
      tap() {
        before = { ...quiz };
        if (over()) { quiz = null; return leave(); }
        if (!quiz.answered) { quiz.answered = true; if (quiz.at === quiz.questions[quiz.n].right) quiz.score++; }
        else { quiz.n++; quiz.at = 0; quiz.answered = false; }
      },
      untap() { quiz = before; open(); },
      up: () => move(-1),
      down: () => move(1),
      close() { quiz = null; },
      keeps: () => (quiz ? quiz.title : ''),
      forget() { quiz = null; },
    };
  },
};
