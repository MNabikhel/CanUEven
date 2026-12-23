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
