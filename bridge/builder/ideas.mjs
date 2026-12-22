// A dozen ideas to start from, on the screen Apps: pressing one fills the field, and nothing is built
// before the button. needs: what has to be connected first, in plain words, or ''.
const idea = (en, zh, hant, needs = '') => ({ en, zh, 'zh-Hant': hant, needs });
// Most are for work and getting things done, and those come first: that is what the glasses are for. The last few are for fun.
export const IDEAS = [
  idea('My day at a glance: the next meeting, a countdown, and my three most important to-dos', '一眼看完今天：下一个会议、倒计时和三件最重要的待办', '一眼看完今天：下一個會議、倒數和三件最重要的待辦', 'calendar and to-dos'),
  idea('My to-do list, where a tap ticks something off and a bar fills up', '我的待办清单，轻点就勾掉，进度条慢慢填满', '我的待辦清單，輕點就勾掉，進度條慢慢填滿', 'to-dos'),
  idea('How long I work on each project today, drawn as bars', '今天在每个项目上花了多久，用条形图画出来', '今天在每個專案上花了多久，用長條圖畫出來'),
  idea('Before a meeting I say what I want from it, and afterwards I tick off what I got', '会议前我说出想达成什么，会后勾掉已经做到的', '會議前我說出想達成什麼，會後勾掉已經做到的'),
  idea('Fair speaking time in a meeting: a ring for each person', '会议里公平发言：每个人一个计时圆环', '會議裡公平發言：每個人一個計時圓環'),
  idea('The free gaps in my calendar this week, drawn as a picture', '把我这周日历里的空档画成一张图', '把我這週行事曆裡的空檔畫成一張圖', 'calendar'),
  idea('Decide between two options: I say what speaks for each, and a scale tips', '在两个选择之间做决定：我说出各自的理由，天平会倾斜', '在兩個選擇之間做決定：我說出各自的理由，天平會傾斜'),
  idea('My habits: tick off each day and see how many days in a row', '我的习惯：每天打勾，看连续了多少天', '我的習慣：每天打勾，看連續了多少天'),
  idea('Work out the tip and split the bill', '计算小费并平分账单', '計算小費並平分帳單'),
  idea('Say something in English and see it in polite Spanish', '说一句中文，看到礼貌的英文说法', '說一句中文，看到有禮貌的英文說法'),
  idea('Who has the next birthday in my calendar, and in how many days', '日历里接下来谁过生日，还有几天', '行事曆裡接下來誰過生日，還有幾天', 'calendar'),
  idea('An app that picks who pays tonight, with a bit of drama', '一个抽签决定今晚谁请客的应用，要有点戏剧性', '一個抽籤決定今晚誰請客的應用，要有點戲劇性'),
];
