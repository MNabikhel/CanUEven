// The drawn answers (write.js, bars.js, shape.js, words.js, clock.js), Help, "what do you hold?" and "forget
// everything", and the first steps (touch.js).
import { makeScreen } from '../capture.mjs';
import { makeFirst } from '../../../glasses/touch.js';
import { GROUPS } from '../../../glasses/sayings.js';
import { newCard, cardScreen } from '../../../glasses/card.js';
import { shortPicture, listenScreen, startScreen, homePicture } from '../../../glasses/voice.js';

/** A drawn screen painted at once: a tool's draw() reads what the tool holds at the moment it is asked (a stroke). */
const now = (drawn) => ({ ...drawn, pictures: drawn.pictures.map((p) => { const made = p.draw(); return { ...p, draw: () => made }; }) });
function screen(more = {}) {
  let last = null;
  const draw = (text, full = true, picture = null, drawn = null) => { last = picture ? { text, picture: { ...picture } } : drawn ? { text, drawn: now(drawn) } : { text, full }; };
  const s = makeScreen({ draw, ...more });
  s.frame = () => last;
  return s;
}
const later = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0)); };

// The groups of Help, written the way features/touch.mjs (helpGroups) builds them: that file needs the computer.
const item = (say, about, more = {}) => ({ say, about, ...more });
const HELP = {
  en: {
    apps: [item('Open My Week', 'Your next seven days as columns filled by busy hours, so you see which days are full'), item('Show my apps', 'Your apps for the glasses, to open with a tap.'), item('Make me an app that ...', 'Say what you wish for, and get an app on your glasses.', { start: 'Make me an app that ...', like: 'counts my push-ups' })],
    ask: [item('Why is the sky blue?', 'Ask anything. The model on your computer answers.'), item('法国的首都是哪里？', 'Mandarin works too. Just speak it.'), item('What is a 20% tip on $64?', 'Worked out, not guessed. Units too.'), item('What time is it in Tokyo?', 'The time and the date, here and elsewhere.'), item('How many days until Christmas?', 'Weekdays of dates work as well.'), item('Help me decide about the job offer', 'It asks you short questions. You decide.'), item('What does this say?', 'Take a picture with the phone. It stays with your own computer.'), item('Forget the picture', 'Questions are no longer about it.')],
    about: [item('How to use the touchpad', 'Tap, hold and swipe.', { heading: true, lines: ['Tap: talk. Tap again: send.', 'Hold: talk, and let go to send.', 'Swipe: move. "Up", "Down" are swipes too.', 'Double tap: close or go back. With nothing open, leave the app.'] }), item('Your own calendar and to-dos', 'Connect them first, on the computer.', { heading: true, lines: ['On the computer, open CanUEven and go to Connectors. Add your calendar or another service there.', 'Then ask here: "What is on my calendar tomorrow?" Or say "connect my calendar".'] }), item('What do you know about me?', 'What is saved or remembered right now.'), item('Forget everything', 'Clears questions, timers and lists. Only a new subject? Say "new conversation".', { start: '' })],
    lines: ['Saved on your computer: what 2 apps have kept, 1 note. On the computer: Apps and Notes.', 'Your last 3 questions and answers are remembered for 30 minutes.', 'Questions go only to the model on your computer.'],
    more: ['The microphone is on only while the display says so.', 'Your voice becomes text on your computer. CanUEven does not keep it.', 'LM Studio keeps its own log. It can hold your questions.', 'Say "forget everything" to clear questions, timers and lists here.', '3 apps under Apps, with the words you asked for them in.'],
    fresh: ['A new conversation. Nothing said before is used any more.'], gone: ['Your questions and answers are forgotten.', 'What is saved on the computer stays: notes, papers, apps. Delete them there.'],
    guide: 'On the glasses: tap the touchpad, say your question, tap again to send.', model: 'The model is qwen3-8b-instruct, on your own computer.', leave: 'Double tap on the first screen. The glasses ask first.',
  },
  zh: {
    apps: [item('打开我的一周', '未来七天按忙碌时间画成柱子，一眼看出哪几天排满了'), item('我有哪些应用', '眼镜上的应用，轻点就打开。'), item('给我做一个……的应用', '说出你想要的，就能做成眼镜上的应用。', { start: '给我做一个……的应用', like: '数俯卧撑' })],
    ask: [item('天空为什么是蓝色的？', '什么都可以问，由你电脑上的模型回答。'), item('What is the capital of France?', '也可以说英语，直接说就行。'), item('120块四个人平分每人多少钱？', '算账、小费、单位换算：是算出来的，不是猜的。'), item('东京现在几点？', '这里和别处的时间、日期。'), item('离春节还有几天？', '数日子，也知道某天是星期几。'), item('帮我决定要不要换工作', '它问你几个简短的问题，由你来决定。'), item('这上面写了什么？', '用手机拍一张图片，只交给你自己的电脑。'), item('忘掉这张图片', '之后的问题就和它无关了。')],
    about: [item('触控板怎么用', '点、按住、滑动。', { heading: true, lines: ['轻点：开始说话。再轻点：发送。', '按住：按着说话，松开就发送。', '滑动：在清单和页面里移动。', '点两下：关闭或返回。没有打开什么时，离开应用。'] }), item('用上你自己的日历和待办', '先在电脑上连接。', { heading: true, lines: ['在电脑上打开 CanUEven，进入“连接”，添加你的日历或别的服务。', '然后就可以在这里问：“我明天有什么安排？”也可以说“连接我的日历”。'] }), item('你保存了什么？', '现在保存了什么，记住了什么。'), item('忘掉一切', '清除对话、计时和清单。只想换个话题？说“新对话”。', { start: '' })],
    lines: ['保存在电脑上：2 个应用保存的内容、1 条笔记。在电脑的“应用”和“笔记”里查看。', '最近 3 个问题和回答会记住 30 分钟。', '问题只交给你电脑上的模型。'],
    more: ['只有画面上写着时，麦克风才开着。', '声音在你的电脑上变成文字，CanUEven 不保存声音。', 'LM Studio 有自己的日志，里面可能有你的问题。', '说“忘掉一切”就会清除这里的问题、计时和清单。', '“应用”里有 3 个应用，以及你要求时说的话。'],
    fresh: ['开始新对话。之前说过的不再使用。'], gone: ['你的问题和回答已忘掉。', '保存在电脑上的还在：笔记、文件、应用。请在电脑上删除。'],
    guide: '在眼镜上：轻点触控板，说出问题，再轻点一下发送。', model: '模型是 qwen3-8b-instruct，在你自己的电脑上。', leave: '在首页点两下触控板，眼镜会先问你是否退出。',
  },
};

export default async function ({ add }) {
  const strokes = new Map((await (await fetch('/features/strokes/strokes.txt')).text()).split(/\r?\n/).map((l) => l.split('\t')).filter((x) => x[2]).map(([ch, say, s]) => [ch, { say, strokes: s }]));
  const chars = (word) => [...word].map((ch) => ({ ch, say: strokes.get(ch)?.say ?? '', strokes: strokes.get(ch)?.strokes ?? '' }));

  for (const lang of ['en', 'zh']) {
    const en = lang === 'en', L = (a, b) => (en ? a : b);
    const mark = L('(not from Work IQ)', '（未使用 Work IQ）');
    const draw = (tool, more = {}) => { const s = screen({ lang, ...more }); s.tools.take({ lang, ...tool }); return s; };

    // ---- Chinese characters ----
    const write = (word, over = {}) => draw({ kind: 'write', meaning: L('Thank you', '感谢'), byAi: false, mark: '', chars: chars(word), ...over });
    add('write-one', lang, write('猫', { meaning: L('Cat', '猫') }).frame());
    add('write-two', lang, write('谢谢').frame());
    add('write-four', lang, write('一路顺风', { meaning: L('Have a good trip', '一路顺风') }).frame());
    add('write-eight', lang, write('欢迎光临恭喜发财', { meaning: L('Welcome, and may you prosper in the new year and every year after', '欢迎光临，恭喜发财，年年有余') }).frame());
    add('write-by-ai', lang, write('图书馆', { meaning: L('The public library near the central station', '中央车站附近的公共图书馆'), byAi: true, mark }).frame());
    add('write-no-strokes', lang, write('AB', { meaning: L('Letters without strokes', '没有笔顺的字母') }).frame());
    { const s = write('谢谢'); s.tools.tap(); add('write-stroke-first', lang, s.frame()); for (let i = 0; i < 5; i++) s.tools.tap(); add('write-stroke-mid', lang, s.frame()); for (let i = 0; i < 6; i++) s.tools.tap(); add('write-stroke-last', lang, s.frame(), 'last stroke of the first'); for (let i = 0; i < 12; i++) s.tools.tap(); add('write-stroke-end', lang, s.frame(), 'last stroke of the last'); }
    { const s = write('猫', { meaning: L('Cat', '猫') }); s.tools.tap(); add('write-one-stroke', lang, s.frame(), 'one character: no swipe to the next'); }

    // ---- bars ----
    const rows = (list) => list.map(([name, value, text]) => ({ name, value, text: text ?? String(value) }));
    add('bars-ai', lang, draw({ kind: 'bars', title: L('Calories per 100 g', '每100克热量'), byAi: true, mark: '', rows: rows([[L('Rice', '米饭'), 130, '130 kcal'], [L('Bread', '面包'), 265, '265 kcal'], [L('Potatoes', '土豆'), 77, '77 kcal']]) }).frame());
    add('bars-mine', lang, draw({ kind: 'bars', title: L('Your numbers', '你说的数字'), byAi: false, mark: '', rows: rows([['Anna', 12], ['Ben', 30], ['Carla', 7]]) }).frame());
    add('bars-long', lang, draw({ kind: 'bars', title: L('Comparison of the energy used by household appliances per year (kWh)', '各类家用电器每年耗电量的详细比较和说明（千瓦时）'), byAi: true, mark, rows: rows([[L('Refrigerator with freezer', '带冷冻室的大型电冰箱'), 450, '450 kWh a year'], [L('Washing machine', '洗衣机'), 220, '220 kWh'], [L('Dishwasher', '洗碗机'), 290, '290 kWh'], [L('Tumble dryer', '烘干机'), 560, 'about 560 kWh'], [L('Oven', '烤箱'), 150], [L('Kettle', '电热水壶'), 40], [L('Phone charger', '手机充电器'), 3]]) }).frame(), 'seven bars, long');
    add('bars-negative', lang, draw({ kind: 'bars', title: L('Temperature in January (°C)', '一月气温（°C）'), byAi: true, mark: '', rows: rows([[L('Oslo', '奥斯陆'), -4], [L('Rome', '罗马'), 8], [L('Moscow', '莫斯科'), -10]]) }).frame());

    // ---- large words ----
    const words = (over) => draw({ kind: 'words', title: L('Good evening in Japanese', '晚上好（日语）'), text: 'こんばんは', say: 'konbanwa', byAi: true, mark: '', ...over });
    add('words', lang, words({}).frame());
    add('words-spell', lang, words({ title: L('Spelling', '拼写'), text: 'necessary', say: '', byAi: false, heard: true }).frame());
    add('words-typed', lang, words({ title: L('Spelling', '拼写'), text: 'necessary', say: '', byAi: false }).frame());
    add('words-long', lang, words({ title: L('Where is the nearest train station that is open at night? in French', '请问离这里最近的、晚上还开门的火车站在哪里？（法语）'), text: 'Où est la gare la plus proche qui est ouverte la nuit ?', say: 'oo eh la gar la plu prosh kee eh oo-vert la nwee', mark }).frame());
    add('words-rtl', lang, words({ title: L('Thank you very much in Arabic', '非常感谢（阿拉伯语）'), text: 'شكرا جزيلا', say: 'shukran jazilan' }).frame());

    // ---- the clock ----
    const noon = () => new Date(2026, 11, 23, 14, 5).getTime();
    add('clock', lang, draw({ kind: 'clock' }, { now: noon }).frame());
    { const s = screen({ lang, now: noon, post: async () => ({}) }); s.tools.behind({ kind: 'timer', do: 'start', lang, ms: 300000, seconds: 300, name: L('pasta', '意面') }); s.tools.take({ kind: 'clock', lang }); add('clock-with-timer', lang, s.frame()); }

    // ---- an answer as a picture that grows ----
    const st = (name, text, year = '', icon = '') => ({ name, text, year, icon });
    const rain = en ? [st('Sun warms water', 'The sun warms seas and lakes, and some water turns into vapour.', '', 'sun'), st('Vapour rises', 'Warm, wet air is light and climbs high above the ground.', '', 'up'), st('Clouds form', 'High up it is cold, so the vapour turns into tiny drops.', '', 'cloud'), st('Rain falls', 'The drops join until they are too heavy to stay up.', '', 'drop')]
      : [st('太阳加热水面', '太阳把海洋和湖泊晒暖，一部分水变成水蒸气。', '', 'sun'), st('水汽上升', '温暖潮湿的空气比较轻，升到高空。', '', 'up'), st('形成云', '高空很冷，水汽凝结成很小的水滴。', '', 'cloud'), st('下雨', '小水滴不断合并，重到托不住时就落下来。', '', 'drop')];
    const seven = Array.from({ length: 7 }, (_, i) => st(L(`A rather long station name number ${i + 1} that goes on`, `第 ${i + 1} 个名字相当长的阶段和它的补充说明`), L('A long sentence about what happens here, with every detail that could be thought of, so that it runs over the lines there are and has to be cut somewhere. '.repeat(2), '这里讲这个阶段发生了什么，把能想到的细节全部写进去，让它超过可以显示的行数，不得不在某个地方被截断。'.repeat(3))));
    const history = en ? [st('Printing press', 'Gutenberg prints with movable type.', 'around 1440', 'pencil'), st('Telegraph', 'Messages cross countries in minutes.', '1837-1844', 'bolt'), st('Telephone', 'Voices travel over wires.', 'March 10, 1876', 'speech'), st('Web', 'Pages link to each other across the world.', '1991', 'people')]
      : [st('印刷术', '古登堡用活字印刷。', '约1440年', 'pencil'), st('电报', '消息几分钟就能传遍各国。', '1837年至1844年', 'bolt'), st('电话', '声音顺着电线传送。', '1876年3月10日', 'speech'), st('万维网', '全世界的网页互相链接。', '1991年', 'people')];
    const early = [st(L('Fire', '用火'), L('People learn to keep a fire.', '人类学会保存火种。'), L('1 million years ago', '约100万年前')), st(L('Speech', '语言'), L('Language spreads.', '语言传播开来。'), L('70,000 years ago', '约7万年前')), st(L('Farming', '农业'), L('Fields are sown.', '开始耕种。'), L('10,000 BC', '公元前10000年')), st(L('Writing', '文字'), L('The first signs on clay.', '最早的泥板符号。'), L('3200 BC', '公元前3200年'))];
    const shape = (kind, stations, over = {}) => draw({ kind: 'shape', since: 's', id: '', title: L('How rain forms', '雨是怎么形成的'), shape: kind, of: stations.length, stations, ...over }, { get: () => new Promise(() => {}) });
    for (const [id, kind, stations, over] of [['chain', 'chain', rain], ['circle', 'circle', rain], ['line', 'line', history, { title: L('How messages got faster', '消息是怎么越来越快的') }], ['line-ancient', 'line', early, { title: L('Early steps of people', '人类早期的几步') }], ['chain-long', 'chain', seven, { title: L('A very long title for a picture that explains a great many things at once', '一张同时解释很多很多事情的图的非常非常长的标题') }], ['circle-long', 'circle', seven], ['no-icons', 'chain', rain.map((s) => ({ ...s, icon: '' }))]]) {
      const s = shape(kind, stations, over); add(`shape-${id}-1`, lang, s.frame());
      s.tools.down(); add(`shape-${id}-2`, lang, s.frame());
      for (let i = 0; i < 10; i++) s.tools.down(); add(`shape-${id}-all`, lang, s.frame(), 'the last swipe: all of it');
    }
    for (const kind of ['chain', 'circle', 'line']) { const s = shape(kind, (kind === 'line' ? history : rain).slice(0, 2), { id: 'j', of: 4 }); add(`shape-writing-${kind}`, lang, s.frame(), 'still being written'); }
    add('shape-writing-last', lang, (() => { const s = shape('chain', rain.slice(0, 2), { id: 'j', of: 4 }); s.tools.down(); return s.frame(); })());
    add('shape-broken', lang, shape('chain', rain.slice(0, 2), { broken: true }).frame());
    add('shape-more', lang, shape('chain', seven, { more: true }).frame());
    add('shape-words-only', lang, { text: shape('chain', rain).frame().drawn.words.join('\n') }, 'where no pictures');
    { const s = shape('chain', rain); for (let i = 0; i < 8; i++) s.tools.down(); add('shape-words-only-all', lang, { text: s.frame().drawn.words.join('\n') }); }
    { const s = shape('chain', rain); s.tools.take({ kind: 'shape', do: 'stop', lang }); add('shape-closed', lang, s.frame()); }

    // ---- Help ----
    const h = HELP[lang], groups = GROUPS.map(({ id, icon, words: w }) => ({ id, icon, title: w[lang][0], about: w[lang][1], items: h[id] ?? h.ask.slice(2, 5) }));
    const help = () => draw({ kind: 'touch', do: 'help', groups });
    for (let i = 0; i < groups.length; i++) { const s = help(); for (let k = 0; k < i; k++) s.tools.down(); add(`help-group-${groups[i].id}`, lang, s.frame()); }
    add('help-words-only', lang, { text: help().frame().drawn.words.join('\n') }, 'where no pictures');
    { const s = help(); s.tools.tap(); add('help-apps-1', lang, s.frame()); s.tools.down(); s.tools.down(); add('help-apps-start', lang, s.frame(), 'a sentence to finish'); }
    { const s = help(); s.tools.down(); s.tools.down(); s.tools.tap(); for (let i = 0; i < 9; i++) s.tools.down(); add('help-ask-last', lang, s.frame()); }
    { const s = help(); for (let i = 0; i < 6; i++) s.tools.down(); s.tools.tap(); add('help-about-1', lang, s.frame()); s.tools.tap(); add('help-touchpad', lang, s.frame()); s.tools.close(); s.tools.down(); s.tools.tap(); add('help-calendar', lang, s.frame()); }

    // ---- what do you hold, forget, new, short messages ----
    { const s = draw({ kind: 'touch', do: 'hold', lines: h.lines, more: h.more }); add('hold-1', lang, s.frame()); for (let i = 2, was = s.frame().text; i <= 4; i++) { s.tools.down(); if (s.frame().text === was) break; was = s.frame().text; add(`hold-${i}`, lang, s.frame()); } }
    add('forgotten', lang, draw({ kind: 'touch', do: 'forget', lines: h.gone }).frame());
    add('new-conversation', lang, draw({ kind: 'touch', do: 'new', lines: h.fresh }).frame());
    for (const id of ['guide', 'model', 'leave']) add(`tell-${id}`, lang, draw({ kind: 'touch', do: id === 'guide' ? 'guide' : 'tell', text: h[id] }).frame());

    // ---- the first steps ----
    const first = makeFirst({ load: () => '' });
    await first.start();
    const ready = L('Local AI ready.', '本地 AI 已就绪。');
    add('first-steps-words', lang, { text: first.ready(ready, lang), full: false }, 'first screen where no pictures');
    for (const [id, make] of [['first-starting', startScreen], ['first-listening', listenScreen]]) {
      const hint = first.listening(0, lang).split('\n').slice(1).join('\n');
      add(id, lang, { voice: make(lang, hint, ...(make === startScreen ? [] : []), 'send', 'cancel') }, 'the first question');
    }
    await later();
    add('silent-twice', lang, (first.silent(lang), { picture: shortPicture({ lang, which: 'nothing', hint: first.silent(lang), words: '' }) }), 'second time nothing heard');
    const q = L('Why is the sky blue?', '天空为什么是蓝色的？'), a = L('Sunlight is scattered by the air, and blue light is scattered most.', '阳光被空气散射，蓝光散射得最多。');
    for (const name of ['hold', 'help', 'leave']) {
      const tip = first.answered(a, { lang });
      add(`tip-${name}`, lang, { card: cardScreen(newCard(q, { lang, writing: false, parts: [a], turn: 't', tip })) });
    }
    add('home-ready-words', lang, { text: `${first.ready(ready, lang)}`, full: false }, 'after the first question');
    add('home-idea', lang, { picture: homePicture({ lang, time: '14:47', notes: [], words: '', nth: 1 }) });
  }
}
