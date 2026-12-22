// What can be said to the glasses: the one list behind the examples on the phone page and the
// screen "What to say" on the computer. A feature that is asked for with words of its own has a
// line here. test/look.test.mjs says every sentence to the features, in each language, so an
// example that would not work is found before anyone reads it.
//
// A line is { id, by, words: { en, zh, 'zh-Hant' } }, and in each language { title, about, say }:
// title is what it is for, about one short sentence (or ''), say the sentences, the best first.
//   by      which feature it is for: its name in features/, 'apps' (an app is built), or ''
//           for an ordinary question
//   needs   'workiq': only shown while Work IQ is on
export const SAYINGS = [
  {
    id: 'ask', by: '',
    words: {
      en: { title: 'Ask anything', about: 'A follow-up can lean on the answer before it.', say: ['Explain inflation in simple words', 'What goes well with roast fennel?', 'Why is that?'] },
      zh: { title: '随便问', about: '可以接着上一个回答继续问。', say: ['用简单的话解释通货膨胀', '烤茴香配什么好吃？', '为什么呢？'] },
      'zh-Hant': { title: '隨便問', about: '可以接著上一個回答繼續問。', say: ['用簡單的話解釋通貨膨脹', '烤茴香配什麼好吃？', '為什麼呢？'] },
    },
  },
  {
    id: 'timer', by: 'basics',
    words: {
      en: { title: 'Time something', about: 'It runs on while you ask other questions, and comes back when time is up.', say: ['Set a timer for ten minutes', 'Remind me in an hour to call home', 'How much time is left on the timer?'] },
      zh: { title: '计时', about: '问别的问题时它继续走，时间到了会自己出现。', say: ['十分钟计时', '一小时后提醒我打电话回家', '计时还剩多久'] },
      'zh-Hant': { title: '計時', about: '問別的問題時它繼續走，時間到了會自己出現。', say: ['十分鐘計時', '一小時後提醒我打電話回家', '計時還剩多久'] },
    },
  },
  {
    id: 'steps', by: 'steps',
    words: {
      en: { title: 'Do something step by step', about: 'One step at a time. Swipe to move, tap to ask about the step. The AI writes them and can be wrong.', say: ['Walk me through changing a tyre', 'How do I make pancakes, step by step'] },
      zh: { title: '一步一步来', about: '一次一步。滑动前后移动，点一下就这一步提问。步骤由 AI 编写，可能有错。', say: ['一步一步教我换轮胎'] },
      'zh-Hant': { title: '一步一步來', about: '一次一步。滑動前後移動，點一下就這一步提問。步驟由 AI 編寫，可能有錯。', say: ['一步一步教我換輪胎'] },
    },
  },
  {
    id: 'focus', by: 'steps',
    words: {
      en: { title: 'Focus, or breathe', about: 'Work and rest take turns, 25 and 5 minutes. Or breathe with a hill that rises and sinks.', say: ['Start a focus session', 'Start a breathing exercise'] },
      zh: { title: '专注，或者呼吸', about: '专注 25 分钟，休息 5 分钟，轮流进行。或者跟着起伏的小山呼吸。', say: ['开始专注', '开始呼吸练习'] },
      'zh-Hant': { title: '專注，或者呼吸', about: '專注 25 分鐘，休息 5 分鐘，輪流進行。或者跟著起伏的小山呼吸。', say: ['開始專注', '開始呼吸練習'] },
    },
  },
  {
    id: 'list', by: 'basics',
    words: {
      en: { title: 'Tick off a list', about: 'Name the things yourself, or let the AI write the list.', say: ['Make a packing list for a weekend at the beach', 'Shopping list with milk, eggs and bread', 'Add butter to the list'] },
      zh: { title: '清单打勾', about: '自己说要写什么，或者让 AI 来写。', say: ['做一个海边周末的行李清单', '购物清单，牛奶、鸡蛋和面包', '把黄油加到清单里'] },
      'zh-Hant': { title: '清單打勾', about: '自己說要寫什麼，或者讓 AI 來寫。', say: ['做一個海邊週末的行李清單', '購物清單，牛奶、雞蛋和麵包', '把奶油加到清單裡'] },
    },
  },
  {
    id: 'quiz', by: 'basics',
    words: {
      en: { title: 'Be quizzed', about: 'Up to five questions, one at a time. The AI writes them and can be wrong.', say: ['Quiz me on the planets', 'Test me on world capitals'] },
      zh: { title: '小测验', about: '最多五道题，一次一题。题目由 AI 编写，可能有错。', say: ['考考我行星的知识', '考考我世界各国的首都'] },
      'zh-Hant': { title: '小測驗', about: '最多五道題，一次一題。題目由 AI 編寫，可能有錯。', say: ['考考我行星的知識', '考考我世界各國的首都'] },
    },
  },
  {
    id: 'drawn', by: 'drawn',
    words: {
      en: { title: 'See it large, or as bars', about: 'Chinese characters stroke by stroke, numbers side by side, a big clock.', say: ['How do you write thank you in Chinese?', 'Compare calories of rice and bread', 'Show the clock'] },
      zh: { title: '大字和条形图', about: '汉字一笔一笔写给你看，数字并排比较，还有大时钟。', say: ['谢谢怎么写？', '比较米饭和面包的热量', '显示时钟'] },
      'zh-Hant': { title: '大字和長條圖', about: '漢字一筆一筆寫給你看，數字並排比較，還有大時鐘。', say: ['謝謝怎麼寫？', '比較米飯和麵包的熱量', '顯示時鐘'] },
    },
  },
  {
    id: 'interpreter', by: 'interpreter',
    words: {
      en: { title: 'Talk across two languages', about: 'You take turns. Their words come on the glasses, yours on the phone.', say: ['Interpret Spanish', 'How do I say in Mandarin: where is the station?'] },
      zh: { title: '两种语言对话', about: '两人轮流说。对方的话显示在眼镜上，你的话显示在手机上。', say: ['英语翻译', '用西班牙语怎么说：车站在哪里？'] },
      'zh-Hant': { title: '兩種語言對話', about: '兩人輪流說。對方的話顯示在眼鏡上，你的話顯示在手機上。', say: ['英語翻譯', '用西班牙語怎麼說：車站在哪裡？'] },
    },
  },
  {
    id: 'talk', by: 'stage',
    words: {
      en: { title: 'Speak without notes', about: 'Write your points or a script on My things on your computer. Points tick themselves off as you say them.', say: ['Open my talk', 'Rehearse my talk'] },
      zh: { title: '不用稿子演讲', about: '先在电脑上的 My things 里写好要点或讲稿。说到的要点会自动打勾。', say: ['打开我的演讲', '排练我的演讲'] },
      'zh-Hant': { title: '不用稿子演講', about: '先在電腦上的 My things 裡寫好要點或講稿。說到的要點會自動打勾。', say: ['打開我的演講', '排練我的演講'] },
    },
  },
  {
    id: 'apps', by: 'apps',
    words: {
      en: { title: 'Have an app built', about: 'Say what you wish for. A minute or a few later it is on your glasses.', say: ['Make me an app that shows my day at a glance', 'Make me an app that tracks my time per project', 'Make me an app that picks who pays tonight'] },
      zh: { title: '做一个小程序', about: '说出你想要的，过几分钟它就在眼镜上了。', say: ['给我做一个显示今天安排的应用', '给我做一个记录项目时间的应用', '给我做一个抽签决定谁请客的应用'] },
      'zh-Hant': { title: '做一個小程式', about: '說出你想要的，過幾分鐘它就在眼鏡上了。', say: ['給我做一個顯示今天安排的應用', '給我做一個記錄專案時間的應用', '給我做一個抽籤決定誰請客的應用'] },
    },
  },
  {
    id: 'help', by: 'touch',
    words: {
      en: { title: 'Ask about CanUEven itself', about: 'Answered at once, without the AI. "Forget everything" clears it all.', say: ['What can you do?', 'What do you know about me?', 'Which model is this?'] },
      zh: { title: '问 CanUEven 自己', about: '马上回答，不经过 AI。说“忘掉一切”就会全部清除。', say: ['你能做什么？', '你知道我什么？', '你是什么模型？'] },
      'zh-Hant': { title: '問 CanUEven 自己', about: '馬上回答，不經過 AI。說「忘掉一切」就會全部清除。', say: ['你能做什麼？', '你知道我什麼？', '你是什麼模型？'] },
    },
  },
  {
    id: 'calendar', by: 'connect',
    words: {
      en: { title: 'Look at your calendar', about: 'Connect it first, on the screen Connectors on your computer.', say: ['What is on my calendar today?', 'When is my next appointment?', 'What meetings do I have tomorrow?'] },
      zh: { title: '看你的日历', about: '先在电脑上的 Connectors 页面里连接。', say: ['我今天有什么安排？', '我的下一个安排是什么时候？'] },
      'zh-Hant': { title: '看你的日曆', about: '先在電腦上的 Connectors 頁面裡連接。', say: ['我今天有什麼安排？', '我的下一個安排是什麼時候？'] },
    },
  },
  {
    id: 'workiq', by: '', needs: 'workiq',
    words: {
      en: { title: 'Ask about your work', about: 'Looked up in your Microsoft 365. Each answer says whether it came from there.', say: ['When is my next meeting?'] },
      zh: { title: '问工作上的事', about: '在你的 Microsoft 365 里查找。每个回答都会注明是否来自那里。', say: ['我的下一个会议是什么时候？'] },
      'zh-Hant': { title: '問工作上的事', about: '在你的 Microsoft 365 裡查找。每個回答都會註明是否來自那裡。', say: ['我的下一個會議是什麼時候？'] },
    },
  },
];

/** The language the examples are shown in. heard: what the computer listens for (['en', 'zh'], or
 *  empty for any); wanted: the languages the reader's browser asks for; chinese: the characters
 *  chosen in Settings ('simplified' or 'traditional'). */
export function sayingsLanguage(heard, wanted = [], chinese = '') {
  const has = (l) => !heard?.length || heard.includes(l), first = String(wanted[0] ?? '');
  if (!has('zh') || (has('en') && !/^zh\b/i.test(first))) return 'en';
  if (chinese) return chinese === 'traditional' ? 'zh-Hant' : 'zh';
  return /^zh-(?:hant|tw|hk|mo)\b/i.test(first) ? 'zh-Hant' : 'zh';
}
