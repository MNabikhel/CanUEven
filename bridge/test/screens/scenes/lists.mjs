// The checklist, the walk-through, the quiz and the flash cards (glasses/list.js, steps.js, quiz.js, cards.js),
// driven with what features/ sends. "-plain" is the same screen as lines of text, as it is where no pictures can be painted.
import { makeScreen } from '../capture.mjs';
import { homePicture } from '../../../glasses/voice.js';
import { spaced } from '../../../glasses/menu.js';

const settle = () => new Promise((ok) => setTimeout(ok, 0));
const never = () => new Promise(() => {});
const START = new Date(2026, 11, 23, 10, 59).getTime();

const DATA = {
  en: {
    mark: '(not from Work IQ)', listTitle: 'Shopping list', items: ['milk', 'eggs', 'bread', 'coffee beans', 'bananas', 'olive oil', 'tomatoes', 'rice'],
    longTitle: 'Packing for two weeks in the mountains', long: 'a warm waterproof jacket with a hood for walking in the evening rain',
    many: Array.from({ length: 20 }, (_, i) => `thing number ${i + 1} to take along`),
    stepsTitle: 'Make pancakes', need: ['flour', 'milk', 'two eggs', 'a pan'],
    steps: ['Mix the flour, milk and eggs until smooth.', 'Let the batter rest for 10 minutes.', 'Heat the pan and cook each side for 2 minutes.', 'Serve with syrup.'],
    stepsLongTitle: 'Change a flat tyre on the side of a busy road without damaging the car',
    needLong: ['a spare tyre with enough air', 'the car jack', 'a wheel wrench', 'a warning triangle', 'a high visibility vest', 'gloves', 'a torch', 'a piece of flat wood', 'the locking wheel nut key', 'the owner manual'],
    longStep: 'Loosen each wheel nut by half a turn while the wheel is still on the ground, then place the jack under the marked point behind the wheel and raise the car until the tyre is just clear.',
    tooLongStep: 'Loosen each wheel nut by half a turn while the wheel is still on the ground, then place the jack under the marked point behind the wheel. '.repeat(4),
    ask: 'How hot should the pan be?', answer: 'Medium heat. A drop of water should sizzle but not jump.', longAsk: 'What can I use instead of eggs if somebody at the table is not able to eat them at all?', longAnswer: 'A ripe banana, mashed, works for one egg. So does a quarter cup of apple sauce, or ground flax seed stirred into water. '.repeat(7),
    off: 'The settings were changed, or CanUEven was started again. Start this again.',
    quiz: 'Planets',
    q: [{ ask: 'Which planet is the largest?', choices: ['Mars', 'Jupiter', 'Saturn'], right: 1 }, { ask: 'Which planet is closest to the Sun?', choices: ['Mercury', 'Venus', 'Earth'], right: 0 }],
    qTwo: { ask: 'Is the Sun a star?', choices: ['Yes', 'No'], right: 0 },
    qLong: { ask: 'Which of these large outer planets of our solar system is known above all for the bright and very wide rings of ice around it, seen even in small telescopes?', choices: ['Jupiter, the largest of them all', 'Saturn, the sixth from the Sun', 'Uranus, which rolls on its side', 'Neptune, the windy blue one far out'], right: 1 },
    quizError: 'The model did not come up with new questions.',
    cards: 'Spanish words', deck: [['gato', 'cat'], ['perro', 'dog'], ['pez', 'fish']],
    longCards: 'Words for the human body and what each part does', longDeck: [['What is the part of a cell that makes most of its energy called, again?', 'The mitochondrion: it turns food and oxygen into a small molecule that the rest of the cell can spend as energy.']],
    huge: 'A very long answer that goes on and on about the same thing. '.repeat(8),
    keepError: 'The file with these cards cannot be opened: C:\\Users\\sam\\AppData\\Local\\CanUEven\\cards\\0123456789ab.json. Close other programs that use it, then try again.',
    notKept: 'While Work IQ is on, nothing from an answer is kept.',
  },
  zh: {
    mark: '（未使用 Work IQ）', listTitle: '购物清单', items: ['牛奶', '鸡蛋', '面包', '咖啡豆', '香蕉', '橄榄油', '西红柿', '大米'],
    longTitle: '去山里住两个星期要带的全部行李清单', long: '一件带帽子的又暖和又防水的外套，晚上下雨散步的时候穿',
    many: Array.from({ length: 20 }, (_, i) => `要带的第 ${i + 1} 样东西`),
    stepsTitle: '做煎饼', need: ['面粉', '牛奶', '两个鸡蛋', '平底锅'],
    steps: ['把面粉、牛奶和鸡蛋搅拌均匀。', '让面糊静置 10 分钟。', '热锅，每面煎 2 分钟。', '淋上糖浆即可。'],
    stepsLongTitle: '在车流很多的路边更换瘪掉的轮胎而且不损坏汽车',
    needLong: ['气压足够的备胎', '千斤顶', '轮胎扳手', '三角警示牌', '反光背心', '手套', '手电筒', '一块平整的木板', '防盗螺母钥匙', '车主手册'],
    longStep: '趁车轮还在地上时，先把每个轮胎螺母拧松半圈，然后把千斤顶放在车轮后面标记好的支撑点下面，慢慢把车顶起来，直到轮胎刚刚离开地面为止，不要顶得太高，也不要把身体伸到车下面去。',
    tooLongStep: '趁车轮还在地上时，先把每个轮胎螺母拧松半圈，然后把千斤顶放在车轮后面标记好的支撑点下面。'.repeat(5),
    ask: '锅要多热？', answer: '中火。滴一滴水会滋滋响但不乱跳就可以了。', longAsk: '如果桌上有人完全不能吃鸡蛋，可以用什么东西来代替它做煎饼呢？', longAnswer: '一根熟香蕉压成泥可以代替一个鸡蛋。四分之一杯苹果泥也行，或者把亚麻籽粉加水搅拌。'.repeat(9),
    off: 'CanUEven 的设置改了，或者重新启动过。请重新开始。',
    quiz: '行星',
    q: [{ ask: '哪颗行星最大？', choices: ['火星', '木星', '土星'], right: 1 }, { ask: '哪颗行星离太阳最近？', choices: ['水星', '金星', '地球'], right: 0 }],
    qTwo: { ask: '太阳是恒星吗？', choices: ['是', '不是'], right: 0 },
    qLong: { ask: '在我们太阳系外侧的这几颗大行星里，哪一颗最出名的地方是它周围那一圈又亮又宽、用小望远镜就能看到的由冰块组成的光环？', choices: ['木星，它是其中最大的一颗行星', '土星，从太阳数起的第六颗行星', '天王星，它是躺着自转的那一颗', '海王星，很远处刮大风的蓝色行星'], right: 1 },
    quizError: '模型没有写出新题目。',
    cards: '西班牙语单词', deck: [['gato', '猫'], ['perro', '狗'], ['pez', '鱼']],
    longCards: '关于人体各个部分以及它们各自有什么作用的单词卡片', longDeck: [['细胞里面负责产生大部分能量的那个部分叫什么名字？请再说一遍。', '线粒体：它把食物和氧气变成一种小分子，细胞的其他部分可以把它当作能量来使用。']],
    huge: '一个很长很长的答案，一直在说同一件事情。'.repeat(14),
    keepError: '无法打开这些卡片的文件：C:\\Users\\sam\\AppData\\Local\\CanUEven\\cards\\0123456789ab.json。请关闭正在使用它的其他程序，然后再试一次。',
    notKept: 'Work IQ 打开时，不会保存任何回答内容。',
  },
};

export default async function ({ add }) {
  for (const lang of ['en', 'zh']) {
    const d = DATA[lang], zh = lang === 'zh';
    const make = (more = {}) => {
      const clock = { at: START };
      const s = makeScreen({ lang, now: () => clock.at, ...more });
      const take = (tool) => s.tools.take({ lang, ...tool });
      return { ...s, take, later: (seconds) => { clock.at += seconds * 1000; s.tools.tick(); } };
    };
    const shot = (id, s, note = '') => add(id, lang, s.frame(), note);
    const plain = (id, s) => { const f = s.frame(); add(`${id}-plain`, lang, f?.drawn ? { text: spaced(f.drawn.words).join('\n') } : f, 'the same as lines of text'); };
    const home = (id, s, note) => add(id, lang, { picture: homePicture({ lang, time: '10:59', notes: s.tools.notes, words: '' }) }, note);

    // ---- the checklist ----------------------------------------------------------------
    {
      const list = (items = d.items, more = {}) => { const s = make(); s.take({ kind: 'list', do: 'start', title: d.listTitle, items, ...more }); return s; };
      let s = list(); shot('list-start', s); plain('list-start', s);
      s.tools.tap(); shot('list-ticked', s, 'one ticked, on to the next');
      s.tools.down(); s.tools.down(); shot('list-middle', s);
      for (let i = 0; i < 9; i++) s.tools.down(); shot('list-last-line', s);
      s = list(d.items.slice(0, 3)); shot('list-three', s);
      s = list(d.items.slice(0, 1)); shot('list-one', s);
      s = list(d.items.slice(0, 3), { mark: d.mark }); shot('list-mark', s);
      s.tools.tap(); s.tools.tap(); s.tools.tap(); shot('list-all-done-mark', s, 'all ticked: the mark stands where "All done!" would');
      home('list-home-done', (s.tools.close(), s), 'first screen: all done');
      s = list(d.items.slice(0, 3)); s.tools.tap(); s.tools.tap(); s.tools.tap(); shot('list-all-done', s); plain('list-all-done', s);
      s = list(); s.tools.close(); home('list-home-left', s, 'first screen: n left');
      s = list(d.items.slice(0, 2), { title: d.longTitle }); s.tools.close(); home('list-home-long', s, 'first screen: long title');
      s = make(); s.take({ kind: 'list', do: 'start', title: '', items: d.items.slice(0, 3) }); shot('list-untitled', s);
      s = list([d.long, ...d.items.slice(0, 2), d.long, d.long]); shot('list-long-chosen', s); plain('list-long-chosen', s);
      s.tools.down(); shot('list-long-neighbours', s);
      s = list(d.many, { title: d.longTitle, mark: d.mark }); shot('list-many-long-title', s);
      for (let i = 0; i < 10; i++) s.tools.down(); s.tools.tap(); shot('list-many-middle', s);
      // the line at the top about what was just said
      s = list(); s.take({ kind: 'list', do: 'change', off: [zh ? '奶酪' : 'cheese'] }); shot('list-no-such', s); plain('list-no-such', s);
      s = list(); s.take({ kind: 'list', do: 'change', off: zh ? ['奶酪', '蜂蜜', '酸奶', '巧克力饼干', '洗洁精', '卫生纸', '苹果汁'] : ['cheese', 'honey', 'yoghurt', 'chocolate biscuits', 'washing up liquid'] }); shot('list-no-such-long', s);
      s = list(); s.take({ kind: 'list', do: 'add', items: [d.items[1]] }); shot('list-already', s);
      s = list(); s.take({ kind: 'list', do: 'add', items: [zh ? '奶酪' : 'cheese'] }); shot('list-added', s);
      s.take({ kind: 'list', do: 'undo' }); shot('list-back', s, 'after "undo"');
      s = list(d.items.slice(0, 1)); s.take({ kind: 'list', do: 'change', off: [d.items[0]] }); shot('list-empty', s);
      s.take({ kind: 'list', do: 'undo' }); shot('list-empty-back', s);
      s = list(); s.take({ kind: 'list', do: 'undo' }); shot('list-gone', s, 'undo of the start');
      s = make(); s.take({ kind: 'list', do: 'undo' }); shot('list-nothing-to-undo', s);
      s = make(); s.take({ kind: 'list', do: 'show' }); shot('list-none', s);
    }

    // ---- walk me through it -------------------------------------------------------------
    {
      const all = d.steps.map((text, i) => ({ text, seconds: [0, 600, 120, 0][i] }));
      const start = (over = {}, more = {}) => { const s = make(more); s.take({ kind: 'steps', do: 'start', title: d.stepsTitle, need: d.need, steps: all, ...over }); return s; };
      const go = (s, to) => { s.take({ kind: 'steps', do: 'go', to }); return s; };
      let s = start(); shot('steps-first', s);
      s = start({ urgent: true, mark: d.mark }); shot('steps-first-urgent-mark', s);
      s = start({ urgent: true, need: [] }); shot('steps-first-urgent-only', s);
      s = start({ title: d.stepsLongTitle, need: d.needLong, urgent: true, mark: d.mark }); shot('steps-first-full', s);
      s = start({ need: [] }); shot('steps-1-no-need', s, 'begins at step 1, with the caution'); plain('steps-1-no-need', s);
      s = start(); go(s, 1); shot('steps-1', s, 'no "Up: back" after the first screen?');
      go(s, 2); shot('steps-2-timed', s); plain('steps-2-timed', s);
      s.tools.down(); shot('steps-offer', s);
      s.tools.tap(); shot('steps-timer-runs', s);
      go(s, 3); shot('steps-other-timer', s);
      s.tools.down(); s.tools.tap(); go(s, 4); shot('steps-4-other-timers', s, 'two run: the next to be up is named');
      s = start(); go(s, 4); shot('steps-4-finish', s);
      s.tools.down(); shot('steps-done', s);
      home('steps-home-done', (s.tools.away(), s), 'first screen: at the end');
      s = start(); go(s, 2); s.tools.close(); home('steps-home', s, 'first screen: steps left halfway');
      s = start({ title: d.stepsLongTitle }); go(s, 2); s.tools.close(); home('steps-home-long', s);
      s = start(); go(s, 2); s.tools.down(); s.tools.tap(); s.later(601); s.tools.tap(); shot('steps-timer-done', s);
      s = make(); for (let i = 0; i < 8; i++) s.take({ kind: 'timer', do: 'start', seconds: 3600, label: '' });
      s.take({ kind: 'steps', do: 'start', title: d.stepsTitle, need: [], steps: all }); go(s, 2); s.tools.down(); s.tools.tap(); shot('steps-timers-full', s);
      s = start({ steps: [{ text: d.steps[1], seconds: 4530 }, ...all] }); go(s, 1); shot('steps-long-time', s); s.tools.down(); shot('steps-offer-long-time', s);
      s = start({ title: d.stepsLongTitle, mark: d.mark, steps: [{ text: d.longStep, seconds: 0 }, { text: d.longStep, seconds: 600 }, ...all] }); go(s, 2); shot('steps-long', s); plain('steps-long', s);
      s.tools.down(); s.tools.tap(); go(s, 1); shot('steps-long-hints', s, 'long step with a timer of another step');
      s = start({ title: d.stepsLongTitle, mark: d.mark, need: [], steps: [{ text: d.tooLongStep, seconds: 600 }, ...all] }); shot('steps-too-long', s, 'longer than the computer sends: lines of text');
      s = start({ steps: Array.from({ length: 15 }, (_, i) => ({ text: d.steps[i % 4], seconds: 0 })) }); go(s, 12); shot('steps-12-of-15', s);
      // still being written
      s = start({ id: 'j1', steps: all.slice(0, 1) }, { get: never }); go(s, 1); shot('steps-writing-count', s, 'the total is not known yet');
      s.tools.down(); shot('steps-writing-next', s);
      s = start({ id: 'j1', steps: all.slice(0, 2) }, { get: async () => ({ need: [], steps: all.slice(0, 2), done: true, broken: true }) }); s.tools.tick(); await settle(); go(s, 2); shot('steps-2-broken-last', s, 'last one that arrived');
      s.take({ kind: 'steps', do: 'go', by: 1 }); shot('steps-broken', s);
      // a question about the step
      s = start(); go(s, 2); s.take({ kind: 'steps', do: 'answer', ask: d.ask, answer: d.answer }); shot('steps-answer', s);
      s = start(); go(s, 2); s.take({ kind: 'steps', do: 'answer', ask: d.longAsk, answer: d.longAnswer, mark: d.mark }); shot('steps-answer-long-1', s);
      for (let i = 0; i < 9; i++) s.tools.down(); shot('steps-answer-long-last', s);
      s = start(); s.take({ kind: 'steps', do: 'answer', ask: d.ask, answer: d.answer }); shot('steps-answer-at-start', s, 'asked on the first screen');
      s = start(); s.take({ kind: 'steps', do: 'go', to: 9 }); shot('steps-no-step', s);
      s = start(); go(s, 1); s.take({ kind: 'steps', do: 'timer' }); shot('steps-no-time', s);
      s = start(); s.take({ kind: 'steps', do: 'stop' }); shot('steps-closed', s);
      s = start(); s.take({ kind: 'steps', do: 'stop', text: d.off }); shot('steps-let-go', s, 'settings changed');
      s = make(); s.take({ kind: 'steps', do: 'show' }); shot('steps-none', s);
    }

    // ---- the quiz ------------------------------------------------------------------------
    {
      const quiz = (questions = d.q, over = {}, more = {}) => { const s = make(more); s.take({ kind: 'quiz', do: 'start', title: d.quiz, about: d.quiz, level: '', questions, ...over }); return s; };
      let s = quiz(); shot('quiz-question', s); plain('quiz-question', s);
      s.tools.down(); shot('quiz-question-second', s);
      s.tools.tap(); shot('quiz-right', s); plain('quiz-right', s);
      s = quiz(); s.tools.tap(); shot('quiz-wrong', s); plain('quiz-wrong', s);
      s = quiz([d.qTwo]); shot('quiz-two-choices', s);
      s = quiz([d.qLong], { title: d.quiz, mark: d.mark }); shot('quiz-long', s); plain('quiz-long', s);
      s.tools.down(); s.tools.tap(); shot('quiz-long-right', s);
      s = quiz([d.qLong]); s.tools.down(); s.tools.down(); s.tools.tap(); shot('quiz-long-wrong', s); plain('quiz-long-wrong', s);
      // the end
      const play = (s, choices) => { for (const at of choices) { for (let i = 0; i < at; i++) s.tools.down(); s.tools.tap(); s.tools.tap(); } return s; };
      s = play(quiz(), [1, 0]); shot('quiz-end-all-right', s); plain('quiz-end-all-right', s);
      s = play(quiz(), [0, 0]); shot('quiz-end-missed', s); plain('quiz-end-missed', s);
      s.tools.down(); shot('quiz-end-missed-second', s);
      s = play(quiz(d.q, { mark: d.mark }), [0, 1]); shot('quiz-end-mark', s);
      s = play(quiz(d.q, { about: '' }), [0, 1]); shot('quiz-end-no-new', s, 'a quiz about a picture: no new questions');
      // new questions
      // the ring beside these words reaches capture.mjs as its `talks`, so this draw() takes it as app.html does
      const waiting = () => { let last; return { more: { post: never, draw: (text, full, picture, drawn, voice) => { last = voice ? { text, voice } : { text, full }; } }, frame: () => last }; };
      let w = waiting(); s = play(quiz(d.q, {}, w.more), [1, 0]); s.tools.tap(); add('quiz-writing-new', lang, w.frame());
      s = play(quiz(d.q, {}, { post: async () => { throw new Error(d.quizError); } }), [1, 0]); s.tools.tap(); await settle(); shot('quiz-end-error', s);
      s = play(quiz(d.q, {}, { post: async () => ({ over: d.off }) }), [1, 0]); s.tools.tap(); await settle(); shot('quiz-let-go', s, 'settings changed');
      // the first question is there, the others are still written
      s = quiz(d.q.slice(0, 1), { of: 5 }, { post: never }); shot('quiz-question-of-5', s);
      w = waiting(); s = quiz(d.q.slice(0, 1), { of: 5 }, w.more); s.tools.down(); s.tools.tap(); s.tools.tap(); add('quiz-coming', lang, w.frame());
    }

    // ---- flash cards ---------------------------------------------------------------------
    {
      const deck = (over = {}, more = {}) => { const s = make(more); s.take({ kind: 'cards', do: 'start', title: d.cards, cards: d.deck, keep: true, ...over }); return s; };
      const all = (s, knew) => { for (const k of knew) { s.tools.tap(); if (k) s.tools.up(); else s.tools.down(); } return s; };
      let s = deck(); shot('cards-front', s); plain('cards-front', s);
      s.tools.tap(); shot('cards-back', s); plain('cards-back', s);
      s.tools.up(); shot('cards-front-1-known', s);
      s = deck({ mark: d.mark, wanted: 10 }); shot('cards-front-mark', s, 'Work IQ mark, and fewer than asked for: only the mark is drawn');
      s.tools.tap(); shot('cards-back-mark', s);
      s = deck({ wanted: 10 }); shot('cards-front-fewer', s); plain('cards-front-fewer', s);
      s = deck({ id: '0123456789ab', early: true }); shot('cards-front-early', s);
      s = deck({ title: d.longCards, cards: d.longDeck, mark: d.mark }); shot('cards-front-long', s);
      s.tools.tap(); shot('cards-back-long', s); plain('cards-back-long', s);
      s = deck({ cards: [[d.cards, d.huge]] }); s.tools.tap(); shot('cards-back-too-long', s, 'longer than the computer sends: lines of text');
      // the end
      s = all(deck(), [true, true, true]); shot('cards-end-all-known', s, 'can be kept'); plain('cards-end-all-known', s);
      s.tools.down(); s.tools.down(); s.tools.down(); shot('cards-end-close-chosen', s);
      s = all(deck(), [false, true, true, true]); shot('cards-end-missed', s); plain('cards-end-missed', s);
      s = all(deck({ keep: false }), [true, true, true]); shot('cards-end-no-keep', s, 'Work IQ on: cannot be kept');
      s = all(deck({ keep: false }), [false, false, true, true, true]); shot('cards-end-no-keep-missed', s);
      s = all(deck({ id: '0123456789ab', keep: false }), [false, true, true, true]); shot('cards-end-kept-set', s, 'a set from the computer');
      s = all(deck(), [true, true, true]); s.tools.tap(); shot('cards-swapped-front', s, 'the other way round'); s.tools.tap(); shot('cards-swapped-back', s);
      const keep = async (post) => { const t = all(deck({}, { post }), [true, true, true]); t.tools.down(); t.tools.down(); t.tools.tap(); await settle(); return t; };
      s = await keep(never); shot('cards-keeping', s, 'being saved: the menu still offers to keep');
      s = await keep(async () => ({ id: '0123456789ab' })); shot('cards-kept', s); plain('cards-kept', s);
      s = await keep(async () => { throw new Error(d.notKept); }); shot('cards-not-kept', s);
      s = await keep(async () => { throw new Error(d.keepError); }); shot('cards-keep-error-long', s);
    }
  }
}
