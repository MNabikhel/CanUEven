// "Build it with me" (docs/lanes/build-with-me.md): what is said while an app of one's own is open. The sentences
// are those of claude/lane-everybody (bridge/test/together-replay.test.mjs). The asides must not change at all.
export const ASIDES = ['what is the capital of France', 'what time is it in Tokyo', 'how do you spell necessary', 'why is the sky blue', 'who wrote Hamlet', 'how long do I boil an egg', 'what is twelve times fourteen', 'translate good morning into Spanish',
  'tell me a joke', 'what does serendipity mean', 'how far is the moon', 'is it safe to eat raw eggs', 'what should I cook tonight', 'how do I get a stain out of a shirt', 'what is a good name for a cat', 'when did the Berlin wall fall',
  'how many ounces in a pound', 'what is the difference between a virus and a bacterium', 'give me a word that rhymes with orange', 'what can I say to a friend who lost their job', 'can you add 17 and 25', 'which is bigger a gallon or five liters', 'how do I make friends', 'what is the score in a tennis tie break',
  'make me a sentence with the word although', 'how can I count to ten in German', 'change of plans, how do I cancel a flight', 'what would you add to a tomato soup',
  '法国的首都是哪里', '天为什么是蓝的', '鸡蛋煮多久', '讲个笑话', '怎么去掉衣服上的污渍', '月亮有多远', '今晚吃什么好', '二加二等于几', '怎么用德语数到十', '给猫起个名字', '谁写的红楼梦', '把早上好翻译成英语',
  'what was I doing', 'am I out of milk', 'so tired what day is it', 'remind me to sleep at eleven', 'whatever never mind', 'ok ok good night', 'how much longer is this day'];
export const SHAPING = ['goal thirty', 'make the numbers bigger', 'can you show how many days in a row', 'what else could it do', 'add a cheer when I reach the goal', 'call it Morning Push-Ups', 'undo that', 'redo that',
  'ten glasses is better', 'count two at a time', 'could we add a reminder line', 'why is it showing zero', 'put a drop on it', 'no not like that', 'that is it',
  'add a second player', 'make the wave bigger', 'can the score go down too', 'I do not like it', 'show the best score', 'say it more simply', 'done',
  '目标改成三十', '数字大一点', '能不能显示连续几天', '它还能做什么', '达到目标时加个表扬', '改个名字叫晨练', '撤销', '恢复', '十杯比较好', '一次加两杯', '能加一行提醒吗', '为什么显示零', '放一个水滴图案', '不是这样的', '好了',
  '再加一个玩家', '波浪大一点', '分数能不能减', '我不喜欢', '显示最高分', '说简单一点', '就这样',
  'uh make it uh bigger', 'goal um goal twenty five', 'no the other way round', 'the thing, the number, bigger', 'can it just not do that', 'ugh put it back', 'add add a line at the bottom', 'bit less busy please'];
export const APP_REPLY = "NAME: Push-Ups\nABOUT: counts push-ups\n```js\napp({\n  start(g) { this.n = g.load('n') || 0; this.draw(g); },\n  draw(g) { g.draw({ shapes: [{ text: String(this.n), at: [288, 120], size: 120, align: 'center' }], words: 'Count: ' + this.n, bottom: 'Tap: one more' }); },\n  tap(g) { this.n++; g.save('n', this.n); this.draw(g); },\n});\n```";
// closing words, said with something on the display
export const CLOSING = ['close it', 'leave it', 'go home', 'close the app', 'close this', 'turn it off', 'stop it', 'that is it', 'done', '关掉它', '把它关掉', '关了吧', '回主页', '关闭应用', '算了'];
