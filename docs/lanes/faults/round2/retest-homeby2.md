# Home By, retest of bc12bf28

Stand-in model and speech, clock 5 January 2027, 10:30 PM, Europe/London. No glasses, real model or
speech-to-text. "Tap" is Home By's own microphone, "held" is hold, speak, let go. Exact steps ran in the
rig (real app and page); the neighbours ran in the test fixture, with a few repeated in the rig.
Times by hand: "six" at 10:30 PM is 6:00 AM on the 6th (home by 11:00 PM plus any task), "seven" is 7:00 AM.

## Still there: A LOT

**Many doubt words still set the leaving time without asking, and invent a 30 minute task.**
The claim "any doubt word asks" is not so: only the words on a list in `home-by/app.js` ask.

- Set, with a task named after the doubt word (tap): "I may leave at six" (task "I may"; seen in the rig:
  "You leave at 6:00 AM", home 11:00 PM), "I may be leaving at six", "possibly leaving at six",
  "I guess I leave at six", "I think I leave at six", "hopefully leave at six", "I hope to leave at six",
  "I'm supposed to leave at six", "ideally I leave at six", "I plan to leave at six".
- The same in Chinese, tap: 或许六点下班, 或許六點下班, 应该六点下班, 估计六点下班, 说不定六点下班, 没准六点下班,
  希望六点下班, 差不多六点下班, 不一定六点下班, 看情况六点下班, 我不确定六点下班, 要是顺利六点下班 (task "是顺利"),
  争取六点下班, 尽量六点下班, 打算六点下班, 好像六点下班.
- All of those Chinese ones except 应该 also do it **held** (说不定 seen in the rig). At 115f84ba a held one
  was not heard by Home By, so holding now writes a time and a task that it did not before. **New.**
- Set without asking, no task: "I want to leave at six", "I'd like to leave at six", "I should leave at six",
  "leave at six?" (all as before).

## Half

- Held or tapped with a word in front, a task is made from that word: 我们六点下班 (task "我们"),
  好的六点下班 (task "好"), 那我六点下班 by tap (task "那"). The time is set rightly. By tap this is as before;
  held it is new, since before nothing was written.

## Gone (the exact steps)

- "I might leave at six", "maybe I will leave at six", "我可能六点下班" (tap): "Tap: yes / Swipe: no, it is a
  task", 6:00 AM waiting, nothing set, no task.
- Held over the open app: 六点下班 and 我六点下班 set 6:00 AM; 七点下班 asks about 7:00 AM (more than 8 hours
  off and tomorrow, as "leave at seven" does). The model was not asked.
- Also asked rightly: perhaps, probably, could, if, don't, not sure, "I suppose", "at about six", "six or seven",
  也许, 也許, 大概, 可能会, 可能七点走, 如果, 我想, 我怕是.
- Plain forms still set without asking: "leave at six", "I leave at six", "I'm leaving at six",
  "I will leave at six", "off at six", 六点下班, 今天/早上六点下班, 6点下班, 六点钟下班, 六点半下班 (6:30), 六點下班,
  六点就下班, 我要六点下班, 六点走.

## Little

- Ordinary sentences now caught (asked, where before it was set): "Might and Magic review 30 minutes, leave at
  six", "I might call mum for ten minutes, leave at six".
- Held 我老板六点下班 now asks "leave at 6:00 AM?" over the boss's time; before, Home By did nothing. **New.**
- Not caught, rightly: "maybe email Sam twenty minutes", "might need slides thirty minutes",
  可能的风险评估三十分钟, 写大概方案三十分钟, "check the May report one hour".
- Unchanged: "I might finish at six" and "my manager leaves at six" answer "6:00 PM is already past today";
  明早六点下班 is refused ("only kept for today"); "leave at sixish" becomes a task.
- Not covered by the claim and not heard when held: "I might leave at six" and most English doubt sentences
  (Home By does not take them; tried in the fixture only).

## Retest of a593091d (tree re-flag4)

Test fixture only (not the rig), stand-ins, no glasses.

### 40 new sentences (20 meant as leaving, 20 not), tap, clock 3:00 PM

**Set right 15, asked 8, set wrongly 14, nothing changed 3.** Zero wrongly is not met.

- Set right (15): off at half five, heading home, clock off 5:30, shift ends at seven, quarter past six, finish work
  tonight, home by seven, leave at 5:45, 我五点半下班, 加班到八点, 我六点走人, 晚上七点回家, 改成六点半, 我得六点走, 五点四十五下班.
- Asked (8): "out of here at six", "working until eight", 我打算六点下班了; not meant: "does the bus leave at six",
  "Tom is going home at four", 小王五点下班, 他们七点回家, 我同事六点走.
- Wrongly, a task nobody asked for (14, each a guessed 30 minutes, all but the last at the said time): the train,
  "Sam leaves at five", the shop, "my wife gets home", the kids, "her flight", the meeting, the last bus, "we left
  the office at six last night" (put on today), the parcel, 火车六点开, 超市九点关门, 孩子四点放学; and
  "today I finish at half past five" sets 5:30 rightly but adds a task "Today".
- Nothing (3): "I'm done at six", "I left at six yesterday", 昨天我六点下班.
- **No sentence that was not meant set the leaving time.** Held: no wrong write at all (heard only the plain ones,
  and asked for 小王 and 我同事).
- The tap tasks are not new: the six tried at 115f84ba made the same tasks.

### The doubt-word list again (clock 10:30 PM)

- Gone: every doubt word BEFORE the time that made a task now asks (I may, I think, I guess, possibly, hopefully,
  I plan, ideally; 或许, 应该, 估计, 说不定, 没准, 不一定, 争取, 打算 and the rest). 我们/好的/那我六点下班 make no
  task. Task with length before the time and 写报告六点下班 set the time and keep the task.
- **Still there, A LOT:** a doubt AFTER the time sets it and invents a task: "leave at six, possibly" / "we'll see" /
  "inshallah" (tap and held); 六点下班，可能 / 也许 / 不一定 / 看情况 / 大概吧 / 我猜 (tap).
- Still set without asking: "I should leave at six", "I want to leave at six", "leave at six?", 六点下班吧?.
- Little: "okay / so / well I leave at six" by tap add a task "Okay" / "So" / "Well" (held does not).
  开会六点下班 and "budget review leave at six" ask (no length).
- Plain forms: all still set (七点 asks, as before).

## Retest of 81cf310a ("anything left over beside a leaving time is asked")

Test fixture only, stand-ins, no rig, no glasses.

### 40 more new sentences (20 meant, 20 not), tap, 3:00 PM

**Set right 15, asked 10, set wrongly 14, nothing changed 1.**

- Meant: 15 set right, 4 asked ("I knock off at five", "I'm heading off at half six", 五点一刻下班, 我要五点半走),
  1 wrong ("clocking out at six" becomes a task, the leaving time is not set).
- Not meant: 13 make a task nobody asked for (ferry, "my daughter finishes at five", library, dinner, match, sun,
  地铁十一点停运, 我妈六点到家, 客户五点来取狗, 快递六点前到, 会议五点结束, 银行四点半关门; "when does the gym close,
  six" makes two), 6 ask (Priya, the dog, the van, "I never leave at six", 上周我七点下班, 她八点走), 1 nothing.
- No unmeant sentence set the leaving time, and held speech wrote nothing wrong.

### Doubts after the time (10:30 PM)

- Gone: possibly, we'll see, inshallah, fingers crossed, or later, I hope; 六点下班，可能 / 也许 / 不一定 / 看情况 /
  大概吧 / 我猜. All ask, with no task. "if the groom is done" changes nothing.
- Still set without asking: "I should leave at six", "I want to leave at six", "leave at six?", 六点下班吧(?).
- By tap, "okay / so I leave at six" now ask (held sets). No "Okay" task any more.

### The four A LOT of homeby-60 (6 January, 1:10 PM)

- #14 我老公七点才下班: gone (asks, no task).
- #54 小李五点走，我六点走: gone (asks 6:00 PM, no task).
- #23 "quarter past five, no, quarter to": **half.** No task and nothing set, but it asks about 5:15, the time
  taken back, not 4:45.
- #21 "maybe a de-shed, half an hour, or maybe not": **still there, A LOT.** By tap it adds "Maybe a de shed" 30
  and "Or maybe not" 30 (guess). Held, Home By does not take it.

## Retest of 0dcf5f5e ("no task from a bare clock time unless ordered or your own errand")

Test fixture only, stand-ins, no rig, no glasses.

### 40 more new sentences (20 meant as leaving, 20 errands and other people), tap, 3:00 PM

**Set right 20 (9 leaving times, 11 errands of my own), asked 9, set wrongly 0, nothing changed 11.**

- Asked: "I'm leaving at six sharp", "head out at half five", "time to leave at five thirty", "leaving by six",
  "leaving work at 5:20", 六点一刻就下班, 我得五点走, "my flatmate is home by six", 老王六点下班.
- Nothing changed, but meant as leaving (4, the glasses say "Nothing added"): "I'm off home at quarter to seven",
  "I get off work at six", "I shut up shop at six", 我六点撤.
- Nothing changed, but my own errand (4, said so): "collect the kids at three", 五点去取快递, 四点半给客户打电话,
  牙医五点半. Others of the same shape are added ("pick up the parcel at five", 六点接孩子).
- Nothing changed, rightly (3): the plumber, 药店八点关门, 电影七点开始.
- Held: no wrong write.

### Earlier failures

- Gone: the train, "Sam leaves at five", the ferry (no task); "today I finish at half past five" (no "Today" task);
  "I should / want to leave at six", "leave at six?", 六点下班吧? (ask); doubts after the time (ask); #14, #54.
- **Still there, A LOT:** "maybe a de-shed, half an hour, or maybe not" (tap) adds two tasks, one "Or maybe not".
- Still there: "when does the gym close, six" (tap) adds two tasks, "When does the gym close" and "Six".
- Half: "quarter past five, no, quarter to" asks 5:15, the time taken back. "clocking out at six" no longer makes a
  task, but sets and asks nothing.
- Plain forms: all still set (七点 asks); 写报告六点下班 asks.
