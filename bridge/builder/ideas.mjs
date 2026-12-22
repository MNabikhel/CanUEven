// A dozen ideas to start from, on the screen Apps: pressing one fills the field, and nothing is built
// before the button. needs: what has to be connected first, in plain words, or ''.
const idea = (en, zh, hant, needs = '') => ({ en, zh, 'zh-Hant': hant, needs });
export const IDEAS = [
  idea('An app that shows my next two meetings and counts down to them', '一个显示接下来两个会议并倒计时的应用', '一個顯示接下來兩個會議並倒數的應用', 'calendar'),
  idea('My to-do list, where a tap ticks something off', '我的待办清单，点一下就勾掉', '我的待辦清單，點一下就勾掉', 'to-dos'),
  idea('A counter for push-ups that remembers each day', '一个俯卧撑计数器，记住每天的数量', '一個伏地挺身計數器，記住每天的數量'),
  idea('Work out the tip and split the bill', '计算小费并平分账单', '計算小費並平分帳單'),
  idea('Keep score for badminton', '给羽毛球比赛记分', '幫羽毛球比賽記分'),
  idea('A breathing exercise: in for four seconds, out for six', '呼吸练习：吸气四秒，呼气六秒', '呼吸練習：吸氣四秒，呼氣六秒'),
  idea('Ten questions on capital cities, with my best score', '十道各国首都的问题，记住我的最高分', '十道各國首都的問題，記住我的最高分'),
  idea('A diary of what I ate, that I speak into', '用说话来记录我吃了什么', '用說話來記錄我吃了什麼'),
  idea('Interval training: eight rounds of 40 seconds work and 20 seconds rest', '间歇训练：八轮，每轮运动40秒、休息20秒', '間歇訓練：八輪，每輪運動40秒、休息20秒'),
  idea('Say something in English and see it in polite Spanish', '说一句中文，看到礼貌的英文说法', '說一句中文，看到有禮貌的英文說法'),
  idea('The time in New York, London and Tokyo', '显示纽约、伦敦和东京的时间', '顯示紐約、倫敦和東京的時間'),
  idea('My habits: tick off each day and see how many days in a row', '我的习惯：每天打勾，看连续了多少天', '我的習慣：每天打勾，看連續了多少天'),
];
