# Tester d, round 2: drives between jobs, little patience (commit 4ec19dc9, week-old computer)

Stand-in model and stand-in speech-to-text. Wed 23 Dec 2026, about 05:19 to 05:35 London. "MODEL:" means
no rule took the sentence and it went to the stand-in model.

## A lot

1. "leave it" STOPS the running timer or reminder. Said: "no leave it", "leave it", "just leave it", "leave that",
   "nah leave it", with one thing running. Expected: nothing touched. Saw: "10:00 timer: stopped." or
   "Ring the depot: stopped." (a reminder gone). No question first. "take that back" straight after restores it.
   Also: on "Forget this? Priya takes oat milk", hold and say "no leave it": the note stayed, the running
   10 minute timer was stopped instead.
2. A correction to a reminder's time is swallowed into its words and the old time is set.
   - "remind me at seven to ring the wife, make it half seven" -> 7:00, "Ring the wife, make it half seven". Expected 7:30.
   - "remind me at seven to ring the wife, no, half seven" -> 7:00, "Ring the wife, no, half seven".
   - "remind me at eleven to ring Bev make that half past" -> 11:00, "Ring Bev make that half past". Expected 11:30.
3. "stop all the timers" also removes today's reminders (depot, lock the van ...), saying only "All timers stopped."
   "take that back" / "undo" at once brings them back. But after one sentence it does not know
   ("put them back" -> MODEL), "undo that" answers "There is nothing to take back." and they are gone.

## Somewhat

4. "any reminders" -> MODEL, which is sent none of them ("what reminders have I got" works). Two were set.
5. "timer twenty minutes glue": the name is dropped ("20 min timer"), so "cancel the glue timer" says there is none.
6. "remind me to ring Mrs Okafor at quarter to eleven, no, make that half eleven" -> "When? Say, for example ...".
   "remind me to ring the wife at seven, make it half seven" -> the same.
7. "remind me friday, no thursday, at two to invoice Kowalski" -> "Nothing set. ... sounds like a second reminder".
8. "no I didnt" after "just fed the cat" (held) -> MODEL, then "take that back" -> "There is nothing to take back."

## Little

- "remind me to get diesel at six, no, seven" sets 7:00 (right) under "Not done: seven."; "timer ten minutes, make it
  fifteen" sets 15 (right) under "Not done: timer ten minutes."
- "bin the Bev one", "cancel the van one, no not that, the wife one" -> MODEL, nothing done.
- "cancel all my reminders for tomorrow" -> 'There is no "tomorrow timer".'
- "8 timers at once is the most" counts today's reminders, so a ninth is refused.
- "when did I feed the cat" -> MODEL ("when did I last water the plants" is answered).
