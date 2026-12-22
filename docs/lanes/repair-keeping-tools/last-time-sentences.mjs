import { open } from '../../../bridge/test/fixtures/glassapp.mjs';
const l = open('last-time', { inside: ['understand'] }).inside, now = +new Date(2026,11,22,17);
for (const s of `took the pill at a quarter to
Took the pill at eight tonight
fed the dog at seven this evening
fed the dog at 5 this evening
I had my last coffee at 3
took my 8 o'clock pill
at one point I fed the dog
took one at eight
took two at ten
gave him 5 ml at half past two
gave him 2.5 ml 20 minutes ago
gave him 2.5 ml at 2.30
I had two beers last night
watered plants on Sunday morning
changed the bed on Saturday the 19th
changed oil in March
changed oil in march 2025
fed the baby around half past
Fed the baby just now
fed the baby five minutes back
fed baby at like eight
fed baby at approximately 3
fed the baby 3:15 p.m.
fed the baby at 3:15 p.m. today
fed the baby 3 hours, 5 minutes ago
Fed the baby 10 to 15 minutes ago
Fed the baby 10, 15 minutes ago
fed the baby two or three hours ago
fed the baby more than an hour ago
fed the baby not long ago
took the pill at 6 in the morning today
At noon I took the pill
at half past eight this morning I took the pill
Took the pill eight hours ago
took a nap for 20 minutes an hour ago
took a nap for 20 minutes at two
washed car a week ago today
washed the car a week ago on Sunday
took the pill at 13 o'clock
took the pill at quarter past
met Tom at Two Brewers
walked May the dog
called May at 3
Fed the baby at 5 to 3
Fed the baby at five to
took the pill at the usual time
drove at 50
drove at sixty
did 20 push ups at 9
Took the pill at 1700
took the pill at 17:00
took the pill at 17:01
took it at 24:00
washed hair monday
Wrote to Monday club
took pill first thing this morning
took pill earlier today
took the pill this afternoon at two
took the pill at two this afternoon
took the pill at two o'clock yesterday
took the pill at 10 at night
took the pill at 10 last night
我刚才吃了药
今天吃了药
我今天八点半吃的药
我是昨天晚上八点吃的药
昨晚八点二十分给宝宝喂了奶
晚上8点吃了药
早上7:30吃了药
吃了药，八点
吃了药八点二十
宝宝八点二十吃了奶
下午三点四十五分给宝宝喂了一百二十毫升奶
八点喂了一百二十毫升奶
八点二十喂了一百二十毫升奶
八点喂了奶粉二十克
八点二十毫升
吃了两片药
八点吃了两片药
八点一片药
昨天吃了三片药
一点半吃了药
十二点一刻吃了药
下午1点吃了药
一点钟吃了药
晚上十点多吃了药
上周末洗了车
上星期洗了车
周日洗了车
星期天下午洗了车
本周一洗了车
这个星期一上午洗了车
两天前的晚上洗了车
昨天半夜吃了药
昨天凌晨三点吃了药
今天凌晨三点吃了药
今天下午吃了药
二十四点吃了药
三天前八点吃了药
八时二十分吃了药
早点吃了药
早一点吃了药
差不多八点吃了药
大约两个小时前吃了药
一个多小时前吃了药
两个小时多前吃了药
一小时前和两小时前都吃了药
刚刚喂了宝宝
刚才八点吃了药
吃了午饭
给奶奶打了三个电话
给三爷爷打了电话
三点钟方向
百分之五十的作业做完了
跑了十公里
八点跑了十公里
跑了八点五公里
看了七点的新闻
七点看了新闻
年前洗了车
睡前吃了药
饭前吃了药
饭后半小时吃了药
饭后吃了药
吃完饭两个小时后吃了药
五一出门了
十一点十一分吃了药
八點鐘吃了藥
下午兩點半餵了狗
前天夜裡十一點餵了狗`.split('\n')) { const u = l.understand(s, now); console.log(s.padEnd(46), '|', u.not ? 'not' : u.name, '|', u.time === -1 ? '?' : u.time ? new Date(u.time).toLocaleString('sv').slice(5, 16) : 'now'); }
