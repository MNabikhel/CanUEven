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

## Retest of 072ceac4 (23 December, stand-ins, sentences by hold, clock 9:00 unless said)

### STILL THERE
1. Take-back deletes what was not just made (worst). "set a soap timer..." then any question the model or a rule
   answers ("tell me about squid", "what time is it", "push the soap one back a bit", "take the squid off the list"),
   then "actually no, put it back" / "no, change it back" / "no, put it back" -> "Back as it was.", soap timer gone.
   Same with only "remind me at eleven to ring Bev" set: the reminder is gone.
2. "stop all timers and reminders" and "cancel all my timers and reminders" (the first is what the app tells the
   person to say) -> "There is no \"all timers and timer\"", nothing stopped.
3. "remind me at eight to call Jo, change that to half seven" / "..., sorry, quarter past": set for 8 pm with the
   correction left in the name.
4. "明天下班前提醒我锁门" (notes on) offers 9:00 AM.

### Also seen
- "stop the soap timer", "put it back" -> "Nothing was changed just now.", the timer stays stopped.
  ("take that back" and "undo" do bring it back.)
- With a reminder for today running, "stop all the timers" / "cancel all timers" / "delete every timer" stop nothing,
  the plain timers included, and name the sentence in item 2. With no reminder, "stop all the timers" works.
- "make it half eleven" after a reminder for today goes to the model; the reminder is unchanged (after one for
  tomorrow it moves it).

### Held (tried)
- "take that back" / "put it back" / "undo" after: "stop all ... but not the soap", "add gloves to the morning list",
  "put the kettle one later", a refused "stop all", Chinese 撤销 / 撤回: timer and reminder kept.
- Ordinary: take back a new timer (the older one stays), a new reminder, a reminder correction, stop, "stop all",
  pause, a list add.
- "cancel my reminders" (one reminder), "cancel the reminder to ring Bev", "cancel tomorrow's reminders" (lists them).
- "tomorrow mid afternoon", "Friday first thing" ask the time. "at eleven" at 9:47 pm sets 11 PM; "at three" asks.
- "actually half eleven" inside the order sets nothing and asks.

### Not tried
"after work" with notes on, "stop all timers and reminders" other wordings, take-backs after a ringing timer.

## Retest of a5590772 (23 December, stand-ins, sentences by hold, clock 9:00)

### STILL THERE
1. (worst) Some take-back wording still removes a timer or reminder after a sentence that changed nothing.
   "tell me about squid" then "scrap that" / "bin that" / "remove that" / "delete that" / "no, delete that" ->
   "Soap: stopped." With only the reminder set, "scrap that" -> "Ring Bev: stopped." Also "take the squid off the
   list" then "scrap that". It is not every time: a few "delete that" / "scrap that" cases went to the model.
   "cancel that" and "forget that" are refused safely ("Nothing was changed..."). Not compared with 072ceac4.
2. (neighbour) "can you stop all timers and reminders", "stop all timers and reminders now" ->
   "There is no \"all timers and timer\"", nothing stopped.
3. (neighbour) "remind me at eight to call Jo, actually quarter past" / "..., sorry, ten past" / "..., or rather
   half past": a reminder is set with the correction (or "or rather") left in its name.

### Repaired (tried)
- "actually no, put it back", "no, change it back", "no, put it back", "undo", "take that back", "put it back"
  after a question, a list sentence, a missing-timer stop: soap timer and reminder kept. Chinese 撤销 / 撤回 too.
- "stop all timers and reminders", "cancel all my ...", "delete all reminders and timers", "stop all the timers
  and reminders", "please ... please", 停止所有计时器和提醒: both stopped. "don't ..." and "... but not the soap"
  stop nothing; "stop all the timers" with a reminder stops nothing and says what to say.
- "change that to half seven", "change it to half seven": 7:30 pm, name "Call Jo". "sorry, quarter past",
  "no, quarter to", "no wait, make that quarter past", "sorry half past": nothing set, asks again.
- "明天下班前" / "明天下班后提醒我锁门" with notes on: asks the time, no 9:00.

### Not tried
Other 下班前 neighbours with notes on; "stop every timer and reminder", "turn off all ..." with something running.
