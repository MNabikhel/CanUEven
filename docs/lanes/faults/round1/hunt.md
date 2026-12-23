# Round 1, lane-hunt: seams between two parts

Tested `claude/lane-joined` at **941d1a52** with stand-ins (no real model, glasses or speech).
All words are spoken on the glasses unless noted. "Again" = a second reader repeated it.

## A lot

1. **Home By counts time marked "free" as a meeting.** Calendar 17:00-18:00 marked free; Home By, say "email 20, leave at five". Shows 6:00 PM, should stay 5:00. `home-by/app.js` drops the event's `open` flag. 941d1a52. Again: yes.
2. **"take it back" answers "OK." and keeps the added time.** Home By closed, "something came up for 30 minutes", then "take it back". A swipe up does work. 941d1a52. Again: yes.
3. **A timer or reminder said inside Home By becomes a task.** "+" then "set a timer for twenty minutes" (20-minute task, no timer); "remind me at four to call the bank" (appointment, no reminder). 941d1a52. Again: yes.
4. **Leaving time said outside Home By goes elsewhere.** "I'm leaving at seven today" opens Door Run (shows 7:00 AM or PM); "I'll leave at six today" goes to the model. 941d1a52. Again: yes (without first setting a time in Home By).
5. **"make it 20" after a sum changes the timer.** "set a timer for ten minutes", "what is 15 percent of 80", "make it 20": the timer is now 20 minutes. 941d1a52. Again: yes.
6. **"remind me before my next meeting" only shows the calendar.** Nothing is set and nothing says so. 941d1a52. Again: yes.
7. **A plain Chinese statement starts a countdown.** "路上要四十分钟", "开会要半小时" (`talk/timer.mjs`, the "name 要 length" pattern). English goes to the model. 941d1a52. Again: yes.
8. **"我有哪些提醒" goes to the model**, with a reminder set or none; "看看我的提醒" works. 941d1a52. Again: yes.
9. **"今天晚上十点提醒我锁门" at 04:00 is refused** (over 12 hours), but the same moment as "12月23日晚上十点" is offered when keeping is on. English "at 11pm" is refused alike. 941d1a52. Again: yes.
14. **A new list is lost, and the promised way back does nothing.** "add milk, eggs and bread to my list", "undo" ("The list is gone again. Say \"undo\" to get it back"), "undo": "Nothing was changed", the list is gone. `features/takeback.mjs`. 941d1a52. Again: yes.
15. **"undo" after a touch answers "OK." and takes nothing back.** "show my timers", swipe up (+1 min), "undo"; or "show my list", tap to tick, "undo". Minute and tick stay. 941d1a52. Again: yes.
16. **Timer and tomorrow's reminder in one sentence: the reminder is refused** as "too far ahead" and lost; said alone it is offered. "set a timer for five minutes and remind me tomorrow at nine to call Sam" (notes on). 941d1a52. Again: yes.

## Somewhat

10. **Computer chat says "Opens on the glasses" for lists, timers and reminders that never go there** (keeping them apart is intended, docs/lanes/chat.md; the words are wrong). "cancel the timer" there says "No timer is running" while the glasses have one. 941d1a52. Again: yes.
11. **"turn off timers for the assistant"** (typed in the chat) is read as stopping a timer called "assistant". 941d1a52. Again: yes.
12. **"cancel the reminder to call Sam"** says "Nothing was set" and the reminder runs on; "cancel the call Sam reminder" works. 941d1a52. Again: yes.
17. **A tap as the timer's ring screen appears silences it**, with no trace (meant to tick a list line). `glasses/timer.js` has no early-tap guard; `reminders.js` has `EARLY_MS`. 941d1a52. Again: yes.

## Little

13. "set a timer", "start timing", "stop timing", "stop it": the stopwatch opens and the timer runs on; the home screen does show both. 941d1a52. Again: second reader calls it right behaviour.
18. Computer "Try it": type "add eggs to my list", say "show my list" on the glasses, type "undo": "OK.", the eggs stay. The second reader saw that even without the glasses step "undo" does not take them back ("nothing here to take back"). 941d1a52. Again: yes, cause unclear.

## Seen once, not repeated (not counted)

"add eggs too" after a timer goes to the model; "and tomorrow" no longer means the calendar after a timer; a reminder offer is dropped by a timer and "no, make it Saturday" goes to the model; "time the standup for fifteen minutes" goes to the model without "Nothing was done".
