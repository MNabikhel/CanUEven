# Retest of the talk repairs (round 2)

Stand-in model and speech, rig.mjs in Chromium, no real glasses. Made-up data. Sentences said by hold.
The tree moved during the work: 9f195e95, 95f7ef59, 62f8854f, last 56613828. Short on time: not everything was
repeated on the last head.

## Still there
- a.md 1 (a lot), 56613828: timer, then "stop all the timers but not the soap" (refused), "take that back" ->
  "Back as it was.", timer gone. Same with "add gloves to the morning list" / "put it back". On 62f8854f also
  "push the soap one back a bit" / "no, change it back", "take the squid off..." / "actually no, put it back",
  "put the kettle one later" / "undo that please". Fine: after a plain question, the Chinese pair, after
  "stop all timers" + "take that back" + refused order.
- d.md 3 (a lot), 56613828: "remind me at eleven to ring Bev", timer, "stop all the timers" -> "All timers stopped.", then
  "what are my reminders" -> "No timer is running": the reminder of today is removed too, not said.
- d.md 2 (partly), 62f8854f: "..., change that to half seven" sets 7:00 pm with the correction in the name;
  "..., sorry, quarter past" sets 7:00 with it in the name. "actually half seven" and "or rather eight" set
  nothing and ask (safe).
- h.md 1 (partly), 56613828: "tomorrow mid afternoon", "Friday first thing", "明天下班前提醒我锁门" still offer
  9:00 AM. "tomorrow after work" / "after lunch tomorrow remind me" answer "When?" (no guess).
- h.md 3 (partly), 56613828: "cancel tomorrow's reminders" says "No timer is running".
- New, over-asking: at 9:47 pm "remind me at eleven ..." asks "11 AM or 11 PM?" (11 pm is 73 minutes off).

## Repaired (tried)
- "leave it", "no/just/nah/oh leave it", "leave that", "leave it be/alone/then/for now/running", "don't touch it",
  "leave the soap", "算了别动它": timer kept (they go to the model).
- "stop all ... but not/leave/keep the soap" (three wordings): nothing stopped, asks which.
- "make it half seven", "no, half seven", "make that half past", time-after-name order: right time.
- "at three", "quarter past two", "half three" at 9:47 pm: asks AM/PM.
- The octopus sentence: nothing changed, asks to say it in one go.
- f.md 1: "delete/cancel the reminder to/about ..." stops it (turkey, trifle).
- f.md 2: "the halloumi's done, get rid of that timer" stops Halloumi (8 and 3 timers).
- h.md 1: "after lunch", "before I leave", "before the train", "once I get home", "twenty past" ask for the time.
  head2 (4ec19dc9) repeats the fault (9:00 AM offered).
- "cancel the parcel reminder for tomorrow" asks to remove it (also with a timer running); head2 repeats the fault.

## Not tried
Most neighbours of "stop all", the night-time list, correction-in-new-timer and f.md neighbours: runs were cut
by time. Half-ten-another-day and 算了/说错了 left to the other helper.
