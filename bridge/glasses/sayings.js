// What can be said to the glasses: the one list behind the examples on the phone page and on the
// screen Try it on the computer, and the one set of groups for these two and for help on the
// glasses. A feature that is asked for with words of its own has a line here. test/look.test.mjs says
// every sentence to the features, in each language, so an example that would not work is found before
// anyone reads it.
//
// A line is { id, group, by, words: { en, zh, 'zh-Hant' } }, and in each language { title, about, say }:
// title is what it is for, about one short sentence (or ''), say the sentences, the best first.
//   by      which feature it is for: its name in features/, 'apps' (an app is built), or ''
//           for an ordinary question
//   group   which of GROUPS it stands under; a group's lines stand together
//   needs   'workiq': only shown while Work IQ is on; 'no workiq': only while it is off. 'picture': only on
//           the computer, and without a button: a picture is taken on the phone page, which has one of its own
//   ai      what an AI has to be chosen for: true for all of its sentences, or the places of those in say. They are left out
//           while no AI is chosen; test/no-ai-sayings.test.mjs asks every sentence without one, and holds this to the truth
//   until   the hour from which the first sentence is left out: "at three" is not offered once three has passed, when it is asked which three

/** The groups, the best first: [title, one line about it] in each language, and the sign the glasses draw (paint.js). */
export const GROUPS = [
  { id: 'apps', icon: 'star', words: { en: ['Your apps', 'Open one, or have a new one built.'], zh: ['你的应用', '打开一个，或者做一个新的。'], 'zh-Hant': ['你的應用', '打開一個，或者做一個新的。'] } },
  { id: 'mine', icon: 'calendar', words: { en: ['Your own things', 'What you connected, kept or added.'], zh: ['你自己的东西', '你连接的、记下的和添加的。'], 'zh-Hant': ['你自己的東西', '你連接的、記下的和添加的。'] } },
  { id: 'ask', icon: 'speech', words: { en: ['Ask and work out', 'Any question, sums, times and dates.'], zh: ['提问和计算', '什么都可以问，也能算账、算日子。'], 'zh-Hant': ['提問和計算', '什麼都可以問，也能算帳、算日子。'] } },
  { id: 'time', icon: 'clock', words: { en: ['Time and lists', 'Timers, focus, the clock and lists to tick off.'], zh: ['时间和清单', '计时、专注、时钟和打勾的清单。'], 'zh-Hant': ['時間和清單', '計時、專注、時鐘和打勾的清單。'] } },
  { id: 'learn', icon: 'list', words: { en: ['Learn, step by step', 'Steps to follow, a quiz, cards and large pictures.'], zh: ['一步一步学', '跟着步骤做、测验、卡片和大图。'], 'zh-Hant': ['一步一步學', '跟著步驟做、測驗、卡片和大圖。'] } },
  { id: 'people', icon: 'people', words: { en: ['With other people', 'Other languages, captions, talks and practice.'], zh: ['和别人交流', '翻译、字幕、演讲和练习。'], 'zh-Hant': ['和別人交流', '翻譯、字幕、演講和練習。'] } },
  { id: 'about', icon: 'lock', words: { en: ['Help and privacy', 'The touchpad, what is kept, and how to forget it.'], zh: ['帮助和隐私', '触控板怎么用，保存了什么，怎么忘掉。'], 'zh-Hant': ['說明和隱私', '觸控板怎麼用，保存了什麼，怎麼忘掉。'] } },
];

export const SAYINGS = [
  {
    id: 'open', group: 'apps', by: 'app',
    words: {
      en: { title: 'Open an app', about: 'Say its name.', say: ['Open Time Plan', 'Show my apps'] },
      zh: { title: '打开应用', about: '说出它的名字。', say: ['打开两小时计划', '我有哪些应用？'] },
      'zh-Hant': { title: '打開應用', about: '說出它的名字。', say: ['打開兩小時計畫', '我有哪些應用？'] },
    },
  },
  {
    id: 'apps', group: 'apps', by: 'apps', ai: [0, 1, 2],
    words: {
      en: { title: 'Have an app built', about: 'Say what you wish for. In a few minutes it is on your glasses. To change it, open it and say how: "change this: bigger numbers".', say: ['Make me an app that tracks my time per project', 'Make me an app that shows my day at a glance', 'Make me an app that picks who pays tonight', 'Make me an app that counts my push-ups'] },
      zh: { title: '做一个应用', about: '说出你想要的，过几分钟它就在眼镜上了。想改的话，打开它再说，例如“改一下：数字大一点”。', say: ['给我做一个记录项目时间的应用', '给我做一个显示今天安排的应用', '给我做一个抽签决定谁请客的应用', '给我做一个数俯卧撑的应用'] },
      'zh-Hant': { title: '做一個應用', about: '說出你想要的，過幾分鐘它就在眼鏡上了。想改的話，打開它再說，例如「改一下：數字大一點」。', say: ['給我做一個記錄專案時間的應用', '給我做一個顯示今天安排的應用', '給我做一個抽籤決定誰請客的應用', '給我做一個數伏地挺身的應用'] },
    },
  },
  {
    id: 'calendar', group: 'mine', by: 'connect', needs: 'no workiq',
    words: {
      en: { title: 'Look at your calendar', about: 'Looked up in the calendar you connected, never changed.', say: ['What is on my calendar today?', 'When is my next appointment?', 'What meetings do I have tomorrow?'] },
      zh: { title: '看你的日历', about: '在你连接的日历里查看，不会修改。', say: ['我今天有什么安排？', '我的下一个安排是什么时候？'] },
      'zh-Hant': { title: '看你的行事曆', about: '在你連接的行事曆裡查看，不會修改。', say: ['我今天有什麼安排？', '我的下一個安排是什麼時候？'] },
    },
  },
  {
    id: 'todos', group: 'mine', by: 'connect', needs: 'no workiq',
    words: {
      en: { title: 'Look at your to-do list', about: 'You can add to it too, and tick things off.', say: ['What is on my to-do list?'] },
      zh: { title: '看你的待办清单', about: '也可以添加，或者勾掉一件。', say: ['我的待办清单里有什么？'] },
      'zh-Hant': { title: '看你的待辦清單', about: '也可以加入，或者勾掉一件。', say: ['我的待辦清單裡有什麼？'] },
    },
  },
  {
    id: 'free', group: 'mine', by: 'connect', needs: 'no workiq',
    words: {
      en: { title: 'Find a time to meet', about: 'Three free times out of your calendar. Then narrow it: "not on Friday", "only mornings".', say: ['Find an hour this week', 'When am I free tomorrow?', 'When can we meet next week?'] },
      zh: { title: '找见面的时间', about: '从你的日历里找出三个空档。还可以接着说：“不要周五”“只要上午”。', say: ['这周什么时候能空出一小时？', '我明天什么时候有空？', '我们下周什么时候能见面？'] },
      'zh-Hant': { title: '找見面的時間', about: '從你的行事曆裡找出三個空檔。還可以接著說：「不要週五」「只要上午」。', say: ['這週什麼時候能空出一小時？', '我明天什麼時候有空？', '我們下週什麼時候能見面？'] },
    },
  },
  {
    id: 'brief', group: 'mine', by: 'brief', needs: 'no workiq',
    words: {
      en: { title: 'Get ready for somebody', about: 'The next date, to-dos, notes and papers with that name in them, word for word. Without the AI.', say: ['Brief me', 'Brief me on Priya', 'Get me ready for my next meeting'] },
      zh: { title: '见面前先看一眼', about: '提到这个名字的日程、待办、笔记和文件，都是原句，不经过 AI。', say: ['帮我准备下一个会议', '说说小陈的事', '关于小陈我有什么？'] },
      'zh-Hant': { title: '見面前先看一眼', about: '提到這個名字的日程、待辦、筆記和文件，都是原句，不經過 AI。', say: ['幫我準備下一個會議', '說說小陳的事', '關於小陳我有什麼？'] },
    },
  },
  {
    id: 'workiq', group: 'mine', by: '', needs: 'workiq', ai: true,
    words: {
      en: { title: 'Ask about your work', about: 'Looked up in your Microsoft 365. Each answer says whether it came from there.', say: ['When is my next meeting?'] },
      zh: { title: '问工作上的事', about: '在你的 Microsoft 365 里查找。每个回答都会注明是否来自那里。', say: ['我的下一个会议是什么时候？'] },
      'zh-Hant': { title: '問工作上的事', about: '在你的 Microsoft 365 裡查找。每個回答都會註明是否來自那裡。', say: ['我的下一個會議是什麼時候？'] },
    },
  },
  {
    id: 'kept', group: 'mine', by: 'kept',
    words: {
      en: { title: 'Have something kept', about: 'It stays on your computer. See and delete it on My things.', say: ['Remember that I parked on level 3', 'Where did I park?'] },
      zh: { title: '记下一件事', about: '只留在你的电脑上。可以在“我的内容”里查看和删除。', say: ['记住我把车停在三楼', '我把车停在哪里了？'] },
      'zh-Hant': { title: '記下一件事', about: '只留在你的電腦上。可以在「我的內容」裡查看和刪除。', say: ['記住我把車停在三樓', '我把車停在哪裡了？'] },
    },
  },
  {
    id: 'hears', group: 'mine', by: 'hears',
    words: {
      en: { title: 'Say what you just did', about: 'The app for it notes it, without being opened. Swipe up to undo.', say: ['I just watered the plants', 'When did I last water the plants?'] },
      zh: { title: '说你刚做了什么', about: '不用打开应用，它会自己记下来。上滑可以撤回。', say: ['我刚浇了花', '我上次浇花是什么时候？'] },
      'zh-Hant': { title: '說你剛做了什麼', about: '不用打開應用，它會自己記下來。上滑可以撤回。', say: ['我剛澆了花', '我上次澆花是什麼時候？'] },
    },
  },
  {
    id: 'papers', group: 'mine', by: 'papers',
    words: {
      en: { title: 'Ask your papers', about: 'Shows the sentence from the papers you added on My things.', say: ['In my papers, when is the rent due?', 'What do my papers say about the deposit?', 'What papers do I have?'] },
      zh: { title: '问你的文件', about: '显示你在“我的内容”里添加的文件中的原句。', say: ['在我的文件里，通知期是多久？'] },
      'zh-Hant': { title: '問你的文件', about: '顯示你在「我的內容」裡添加的文件中的原句。', say: ['在我的文件裡，通知期是多久？'] },
    },
  },
  {
    id: 'desk', group: 'mine', by: 'desk', needs: 'no workiq', ai: [0, 1],
    words: {
      en: { title: 'Have a reply written', about: 'Read it here, then copy it on your computer. It is not sent.', say: ['Write a reply to Priya: yes, but only from March', 'Put that on my computer', 'Put on my computer: call the plumber about the kitchen'] },
      zh: { title: '写一个回复', about: '先在这里看，再到电脑上复制，不会发送。', say: ['给小李写个回复：可以，但要从三月开始', '放到我的电脑上', '放到我的电脑上：给水管工打电话，问厨房的事'] },
      'zh-Hant': { title: '寫一個回覆', about: '先在這裡看，再到電腦上複製，不會傳送。', say: ['給小李寫個回覆：可以，但要從三月開始', '放到我的電腦上', '放到我的電腦上：給水管工打電話，問廚房的事'] },
    },
  },
  {
    id: 'ask', group: 'ask', by: '', ai: true,
    words: {
      en: { title: 'Ask anything', about: 'A follow-up can lean on the answer before it.', say: ['Explain inflation in simple words', 'What goes well with roast fennel?', 'Why is that?'] },
      zh: { title: '随便问', about: '可以接着上一个回答继续问。', say: ['用简单的话解释通货膨胀', '烤茴香配什么好吃？', '为什么呢？'] },
      'zh-Hant': { title: '隨便問', about: '可以接著上一個回答繼續問。', say: ['用簡單的話解釋通貨膨脹', '烤茴香配什麼好吃？', '為什麼呢？'] },
    },
  },
  {
    id: 'sums', group: 'ask', by: 'sure',
    words: {
      en: { title: 'Sums, times and dates', about: 'Worked out, not guessed.', say: ['What time is it in Tokyo?', 'What is a 20% tip on $64?', 'How many days until Christmas?'] },
      zh: { title: '算账、时间和日期', about: '是算出来的，不是猜的。', say: ['东京现在几点？', '120块四个人平分每人多少钱？', '离春节还有几天？'] },
      'zh-Hant': { title: '算帳、時間和日期', about: '是算出來的，不是猜的。', say: ['東京現在幾點？', '120塊四個人平分每人多少錢？', '離春節還有幾天？'] },
    },
  },
  {
    id: 'decide', group: 'ask', by: 'practice', ai: true,
    words: {
      en: { title: 'Decide between two things', about: 'It asks you short questions. You decide.', say: ['Help me decide about the job offer'] },
      zh: { title: '做一个决定', about: '它问你几个简短的问题，由你来决定。', say: ['帮我决定要不要换工作'] },
      'zh-Hant': { title: '做一個決定', about: '它問你幾個簡短的問題，由你來決定。', say: ['幫我決定要不要換工作'] },
    },
  },
  {
    id: 'picture', group: 'ask', by: 'photo', needs: 'picture', ai: true,
    words: {
      en: { title: 'Ask about a picture', about: 'On the page on your phone, press "Picture" first. Then ask about it.', say: ['What does this sign say?', 'What am I looking at?'] },
      zh: { title: '问一张图片', about: '先在手机页面上按“图片”，然后提问。', say: ['这上面写了什么？'] },
      'zh-Hant': { title: '問一張圖片', about: '先在手機頁面上按「圖片」，然後提問。', say: ['這上面寫了什麼？'] },
    },
  },
  {
    id: 'timer', group: 'time', by: 'basics', until: 15,
    words: {
      en: { title: 'Time something', about: 'It runs on while you ask other questions, and comes back when time is up.', say: ['Remind me at three to call home', 'Set a timer for ten minutes', 'Remind me in an hour to call home', 'How much time is left on the timer?'] },
      zh: { title: '计时', about: '问别的问题时照常计时，时间到会提示。', say: ['三点提醒我打电话回家', '十分钟计时', '一小时后提醒我打电话回家', '计时还剩多久'] },
      'zh-Hant': { title: '計時', about: '問別的問題時照常計時，時間到會提示。', say: ['三點提醒我打電話回家', '十分鐘計時', '一小時後提醒我打電話回家', '計時還剩多久'] },
    },
  },
  {
    id: 'stopwatch', group: 'time', by: 'stopwatch',
    words: {
      en: { title: 'Stopwatch', about: 'A tap marks a lap. A swipe stops it. Then ask how long that was.', say: ['Start a stopwatch', 'Stop the stopwatch'] },
      zh: { title: '秒表', about: '轻点记一圈，滑动停止，再问用了多久。', say: ['开始秒表', '停止秒表'] },
      'zh-Hant': { title: '秒錶', about: '輕點記一圈，滑動停止，再問用了多久。', say: ['開始秒錶', '停止秒錶'] },
    },
  },
  {
    id: 'counter', group: 'time', by: 'counter',
    words: {
      en: { title: 'Count things', about: 'Then say "add one" or "take one off", or tap for one more.', say: ['Count one', 'Start counting'] },
      zh: { title: '计数', about: '然后说“加一”或“减一”，也可以轻点加一。', say: ['数一个', '开始计数'] },
      'zh-Hant': { title: '計數', about: '然後說「加一」或「減一」，也可以輕點加一。', say: ['數一個', '開始計數'] },
    },
  },
  {
    id: 'list', group: 'time', by: 'basics', ai: [1],
    words: {
      en: { title: 'Tick off a list', about: 'Name the things yourself, or let the AI write the list.', say: ['Shopping list with milk, eggs and bread', 'Make a packing list for a weekend at the beach', 'Add butter to the list'] },
      zh: { title: '清单打勾', about: '自己说要写什么，或者让 AI 来写。', say: ['购物清单，牛奶、鸡蛋和面包', '做一个海边周末的行李清单', '把黄油加到清单里'] },
      'zh-Hant': { title: '清單打勾', about: '自己說要寫什麼，或者讓 AI 來寫。', say: ['購物清單，牛奶、雞蛋和麵包', '做一個海邊週末的行李清單', '把奶油加到清單裡'] },
    },
  },
  {
    id: 'focus', group: 'time', by: 'steps',
    words: {
      en: { title: 'Focus, or breathe', about: 'Work and rest take turns, 25 and 5 minutes. Or breathe with a hill that rises and sinks.', say: ['Start a focus session', 'Start a breathing exercise'] },
      zh: { title: '专注，或者呼吸', about: '专注 25 分钟，休息 5 分钟，轮流进行。或者跟着起伏的小山呼吸。', say: ['开始专注', '开始呼吸练习'] },
      'zh-Hant': { title: '專注，或者呼吸', about: '專注 25 分鐘，休息 5 分鐘，輪流進行。或者跟著起伏的小山呼吸。', say: ['開始專注', '開始呼吸練習'] },
    },
  },
  {
    id: 'steps', group: 'learn', by: 'steps', ai: true,
    words: {
      en: { title: 'Do something step by step', about: 'One step at a time. Swipe to move, tap to ask about the step. The AI writes them and can be wrong.', say: ['Walk me through changing a tyre', 'How do I make pancakes, step by step'] },
      zh: { title: '一步一步来', about: '一次一步。滑动前后移动，轻点就这一步提问。步骤由 AI 编写，可能有错。', say: ['一步一步教我换轮胎'] },
      'zh-Hant': { title: '一步一步來', about: '一次一步。滑動前後移動，輕點就這一步提問。步驟由 AI 編寫，可能有錯。', say: ['一步一步教我換輪胎'] },
    },
  },
  {
    id: 'quiz', group: 'learn', by: 'basics', ai: true,
    words: {
      en: { title: 'Be quizzed', about: 'Up to five questions, one at a time. The AI writes them and can be wrong.', say: ['Quiz me on the planets', 'Test me on world capitals'] },
      zh: { title: '小测验', about: '最多五道题，一次一题。题目由 AI 编写，可能有错。', say: ['考考我行星的知识', '考考我世界各国的首都'] },
      'zh-Hant': { title: '小測驗', about: '最多五道題，一次一題。題目由 AI 編寫，可能有錯。', say: ['考考我行星的知識', '考考我世界各國的首都'] },
    },
  },
  {
    id: 'cards', group: 'learn', by: 'cards', ai: true,
    words: {
      en: { title: 'Learn with flash cards', about: 'The AI makes the cards and can be wrong. You can also write your own, on My things on your computer.', say: ['Teach me ten Spanish words', 'Practise my flash cards'] },
      zh: { title: '用卡片学习', about: '卡片由 AI 制作，可能有错。也可以在电脑上的“我的内容”里自己写。', say: ['教我十个西班牙语单词', '复习我的卡片'] },
      'zh-Hant': { title: '用卡片學習', about: '卡片由 AI 製作，可能有錯。也可以在電腦上的「我的內容」裡自己寫。', say: ['教我十個西班牙語單詞', '複習我的卡片'] },
    },
  },
  {
    id: 'shape', group: 'learn', by: 'shape', needs: 'no workiq', ai: true,
    words: {
      en: { title: 'See how something works', about: 'A picture that grows: how it works, its stages, its history. The AI writes it and can be wrong.', say: ['How does rain form?', 'What are the stages of buying a house?', 'The life cycle of a butterfly'] },
      zh: { title: '看懂一件事', about: '一张逐步展开的图：怎么工作、有哪些阶段、有什么历史。由 AI 编写，可能有错。', say: ['雨是怎么形成的？', '买房有哪些步骤？', '柏林的历史'] },
      'zh-Hant': { title: '看懂一件事', about: '一張逐步展開的圖：怎麼工作、有哪些階段、有什麼歷史。由 AI 編寫，可能有錯。', say: ['雨是怎麼形成的？', '買房有哪些步驟？', '柏林的歷史'] },
    },
  },
  {
    id: 'drawn', group: 'learn', by: 'drawn', ai: [1],
    words: {
      en: { title: 'See it large, or as bars', about: 'Chinese characters stroke by stroke, numbers side by side, a big clock.', say: ['How do you write thank you in Chinese?', 'Compare calories of rice and bread', 'Show the clock'] },
      zh: { title: '大字和条形图', about: '汉字一笔一笔写给你看，数字并排比较，还有大时钟。', say: ['谢谢怎么写？', '比较米饭和面包的热量', '显示时钟'] },
      'zh-Hant': { title: '大字和長條圖', about: '漢字一筆一筆寫給你看，數字並排比較，還有大時鐘。', say: ['謝謝怎麼寫？', '比較米飯和麵包的熱量', '顯示時鐘'] },
    },
  },
  {
    id: 'interpreter', group: 'people', by: 'interpreter', ai: true,
    words: {
      en: { title: 'Talk across two languages', about: 'You take turns. Their words come on the glasses, yours on the phone.', say: ['Interpret Spanish', 'How do I say in Mandarin: where is the station?'] },
      zh: { title: '两种语言对话', about: '两人轮流说。对方的话显示在眼镜上，你的话显示在手机上。', say: ['英语翻译', '用西班牙语怎么说：车站在哪里？'] },
      'zh-Hant': { title: '兩種語言對話', about: '兩人輪流說。對方的話顯示在眼鏡上，你的話顯示在手機上。', say: ['英語翻譯', '用西班牙語怎麼說：車站在哪裡？'] },
    },
  },
  {
    id: 'captions', group: 'people', by: 'captions',
    words: {
      en: { title: 'Read what people say', about: 'Shows speech around you as text. Ask them first.', say: ['Start captions', 'Listen along'] },
      zh: { title: '看别人说的话', about: '把周围的人说的话显示成文字。请先问他们。', say: ['开始字幕', '旁听'] },
      'zh-Hant': { title: '看別人說的話', about: '把周圍的人說的話顯示成文字。請先問他們。', say: ['開始字幕', '旁聽'] },
    },
  },
  {
    id: 'talk', group: 'people', by: 'stage',
    words: {
      en: { title: 'Speak without notes', about: 'Write your points or a script on My things on your computer. Points tick themselves off as you say them.', say: ['Open my talk', 'Rehearse my talk'] },
      zh: { title: '不用稿子演讲', about: '先在电脑上的“我的内容”里写好要点或讲稿。说到的要点会自动打勾。', say: ['打开我的演讲', '排练我的演讲'] },
      'zh-Hant': { title: '不用稿子演講', about: '先在電腦上的「我的內容」裡寫好要點或講稿。說到的要點會自動打勾。', say: ['打開我的演講', '排練我的演講'] },
    },
  },
  {
    id: 'practice', group: 'people', by: 'practice', ai: true,
    words: {
      en: { title: 'Practise a conversation', about: 'The AI plays the other person. You answer out loud.', say: ['Let me practise asking for a raise'] },
      zh: { title: '练习对话', about: 'AI 扮演对方，你开口回答。', say: ['陪我练习跟老板谈加薪'] },
      'zh-Hant': { title: '練習對話', about: 'AI 扮演對方，你開口回答。', say: ['陪我練習跟老闆談加薪'] },
    },
  },
  {
    id: 'help', group: 'about', by: 'touch', ai: [2],
    words: {
      en: { title: 'Ask about CanUEven itself', about: 'Answered at once, without the AI. "Forget everything" clears it all.', say: ['What can you do?', 'What do you know about me?', 'Which model is this?'] },
      zh: { title: '关于 CanUEven', about: '马上回答，不经过 AI。说“忘掉一切”就会全部清除。', say: ['你能做什么？', '你知道我什么？', '你是什么模型？'] },
      'zh-Hant': { title: '關於 CanUEven', about: '馬上回答，不經過 AI。說「忘掉一切」就會全部清除。', say: ['你能做什麼？', '你知道我什麼？', '你是什麼模型？'] },
    },
  },
];

/** What Try it on the computer shows first, the first sentence of each: the calendar takes the place of the sums once one is connected. */
export const FIRST = ['calendar', 'sums', 'timer', 'open', 'steps', 'list', 'apps'];
/** The first three on Home while no AI is chosen, in this order: a drawing that runs, an app of one's own, a list to tick. None needs an AI. */
export const TRY_FIRST = {
  en: ['Set a timer for ten minutes', 'Make me an app that counts my push-ups', 'Shopping list with milk and eggs'],
  zh: ['十分钟计时', '给我做一个数俯卧撑的应用', '购物清单，牛奶和鸡蛋'],
  'zh-Hant': ['十分鐘計時', '給我做一個數伏地挺身的應用', '購物清單，牛奶和雞蛋'],
};
/** The ideas under the field on Apps meanwhile: wishes that are made at once, without a model (builder/recipes.mjs). */
export const SIMPLE_IDEAS = [
  { en: 'A daily checklist: stretch, read, water', zh: '每日清单：拉伸、阅读、喝水', 'zh-Hant': '每日清單：拉伸、閱讀、喝水' },
  { en: 'A countdown to Christmas', zh: '圣诞节倒数日', 'zh-Hant': '聖誕節倒數日' },
  { en: 'Interval timer: 30 seconds work, 10 seconds rest, 8 rounds', zh: '间歇训练：运动30秒，休息10秒，8组', 'zh-Hant': '間歇訓練：運動30秒，休息10秒，8組' },
];

const fits = (s, health) => !/workiq/.test(s.needs ?? '') || (s.needs === 'workiq') === Boolean(health?.workIq?.on);
const isOff = (s, health) => Boolean(health?.off?.some((x) => x === s.by || x === s.id));
/** No AI is chosen yet: only what works without one. */
const withoutAi = (s) => {
  if (!s.ai) return s;
  const words = s.ai === true ? {} : Object.fromEntries(Object.entries(s.words).map(([lang, w]) => [lang, { ...w, say: w.say.filter((_, i) => !s.ai.includes(i)) }]));
  return Object.keys(words).length && Object.values(words).every((w) => w.say.length) ? { ...s, words } : null;
};
const stillToday = (s, hour) => (s.until > hour || !s.until ? s : { ...s, words: Object.fromEntries(Object.entries(s.words).map(([lang, w]) => [lang, { ...w, say: w.say.slice(1) }])) });
/** The examples these settings allow, and only for what is switched on and connected. health: what the computer said about itself.
 *  hour: the hour it is, where they are shown. */
export const sayingsFor = (health, hour = 0) => { const all = SAYINGS.filter((s) => fits(s, health) && !isOff(s, health)).map((s) => stillToday(s, hour)); return health?.llm?.none ? all.map(withoutAi).filter(Boolean) : all; };
/** Those that would work once something is connected or switched on. */
export const sayingsOff = (health) => SAYINGS.filter((s) => fits(s, health) && isOff(s, health));
/** The lines Try it begins with, of those sayingsFor allows. Without an AI a focus session stands where the steps do. */
export const firstOf = (some) => {
  const has = (id) => some.find((s) => s.id === id);
  return FIRST.filter((id) => id !== (has('calendar') ? 'sums' : 'calendar')).map((id) => has(id) ?? (id === 'steps' ? has('focus') : null)).filter(Boolean);
};

/** The language the examples are shown in. heard: what the computer listens for (['en', 'zh'], or
 *  empty for any); wanted: the languages the reader's browser asks for; chinese: the characters
 *  chosen in Settings. 'traditional' counts for more than the browser; 'simplified' is also what it starts with. */
export function sayingsLanguage(heard, wanted = [], chinese = '') {
  const has = (l) => !heard?.length || heard.includes(l), first = String(wanted[0] ?? '');
  if (!has('zh') || (has('en') && !/^zh\b/i.test(first))) return 'en';
  if (chinese === 'traditional') return 'zh-Hant';
  return /^zh-(?:hant|tw|hk|mo)\b/i.test(first) ? 'zh-Hant' : 'zh';
}
