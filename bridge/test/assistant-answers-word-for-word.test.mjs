// A model's answer to an ordinary question is shown word for word, with no line above it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isOrder } from '../assistant/meant.mjs';
import { watched } from './fixtures/watch.mjs';

const QUESTIONS = `why do cats purr
why do cats knead blankets
how long do cats sleep
is chocolate bad for cats
what does a cat's tail tell you
can cats see in the dark
why does my cat bring me mice
who first tamed cats
how do I boil an egg
what can I cook with rice and eggs
how long should pasta cook
is it safe to reheat rice
what is a good sauce for fish
how do you make bread rise
can you tell me how to poach an egg
why does onion make you cry
what temperature should I roast chicken at
how much salt goes in soup
should I rest a steak after cooking
what goes well with lamb
who built the pyramids
when did the Roman empire fall
who was Ada Lovelace
why did the dinosaurs die out
what started the first world war
when was the printing press invented
who discovered penicillin
how old is the universe
did the Vikings reach America
where was paper first made
what is seven times eight
what is 15 percent of 80
how many minutes are in a week
what is the square root of 144
is 97 a prime number
how do I work out a percentage
what is half of three quarters
how many days until New Year
can you explain how to add fractions
what is 6 plus 6
should I change jobs
how can I sleep better
what should I say at a job interview
how do I set boundaries with a friend
is it better to study in the morning
what would you do if you were late
how do I remember names
should I set an alarm every day
why can't I concentrate
how do I stop procrastinating
what is a variable in code
how do I sort a list in Python
why is my loop never ending
what does git rebase do
can you explain recursion
is JavaScript the same as Java
how do I add an item to an array
what is a timer interrupt
how do I set a timer in JavaScript
why do we write tests
why do I get hiccups
how much water should I drink
what helps with a sore throat
is it normal to feel tired after lunch
how long does a cold last
why do muscles ache after running
should I see a doctor about a cough
what is a healthy resting heart rate
how do you treat a small burn
can stress cause headaches
how are you
what's your favourite colour
did you have a good day
can you tell me a joke
are you still there
为什么猫会打呼噜
猫一天睡多久
猫能吃巧克力吗
猫为什么喜欢纸箱
猫的胡须有什么用
猫能在黑暗中看见东西吗
怎么煮鸡蛋
米饭可以重新加热吗
面条要煮多长时间
鸡肉要烤到多少度
用鸡蛋和西红柿能做什么菜
怎样发面
切洋葱为什么会流眼泪
牛排煎好后要不要放一放
红烧肉怎么做
汤里放多少盐合适
谁建造了金字塔
罗马帝国什么时候灭亡
秦始皇是谁
恐龙为什么灭绝了
第一次世界大战是怎么开始的
印刷术是什么时候发明的
谁发现了青霉素
宇宙有多少岁
造纸术是在哪里发明的
七乘八等于多少
八十的百分之十五是多少
一个星期有多少分钟
一百四十四的平方根是多少
九十七是质数吗
百分比怎么算
分数怎么相加
离新年还有多少天
三加三等于几呢
我应该换工作吗
怎样才能睡得更好
面试的时候应该说什么
怎么记住别人的名字
每天都要设闹钟吗
为什么我总是无法集中注意力
怎样改掉拖延的毛病
早上学习是不是更好
迟到了该怎么办呢
代码里的变量是什么
怎么给列表排序
我的循环为什么停不下来
什么是递归
怎么在程序里设置计时器
为什么要写测试
数组里怎么添加一项
为什么会打嗝
每天应该喝多少水
嗓子疼怎么办
午饭后犯困正常吗
感冒一般多久能好
跑步后为什么肌肉酸痛
咳嗽需要看医生吗
静息心率多少算正常
小面积烫伤怎么处理
压力会引起头痛吗
你好吗
你最喜欢什么颜色
今天过得怎么样
能给我讲个笑话吗
你还在吗
天空为什么是蓝色的
海水为什么是咸的
月亮为什么有圆缺
什么是光合作用
彩虹是怎么形成的
冰为什么浮在水上
打雷和闪电哪个先
世界上最长的河是哪条
最高的山是什么山
鲸鱼是鱼吗
why is the sky blue
why is the sea salty
how does a rainbow form
why does ice float
what is the longest river
is a whale a fish
what is the tallest mountain
how do planes fly`.split('\n');
const REPLY = "I've added a note. Sure, done. They do it when content.";

test('150 ordinary questions: the answer whole, under the line when it claims a deed', async (t) => {
  assert.ok(QUESTIONS.length >= 150, `${QUESTIONS.length}`);
  for (const q of QUESTIONS) for (const text of [q, `${q}?`]) for (const said of ['order', 'question', '']) assert.equal(isOrder(text, said), false, `${text} ${said}`);
  const w = await watched(t, { answer: `[order] ${REPLY}` });
  let asked = 0;
  for (const q of QUESTIONS) {
    const before = w.model.asked.length, got = await w.ask(q);
    if (w.model.asked.length === before) continue;                        // a feature answered it
    asked++; assert.ok(got.reply.endsWith(REPLY), `${q}: ${got.reply}`); assert.equal(got.tool, undefined, q);
  }
  assert.ok(asked >= 140, `${asked}`);
});
