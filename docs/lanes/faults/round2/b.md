# Round 2, tester b (small shop, voice and touch, week-old computer)

Commit 4ec19dc9. Rig with stand-in model and stand-in speech; app clock started Wed 23 December 2026 08:40, London.
Not tried: real model, speech, glasses; the phone page and computer chat.

## A lot

1. "Tomorrow at half ..." gives a wrong time.
   - Said: "remind me tomorrow at half three to get the order ready". Expected Thu 24, 15:30.
     Saw: "Set this reminder? Thursday 24 December, 9:00 AM / At half three to get the order ready / Tap: set".
   - Same 9:00 AM for "tomorrow at half nine to ring Owen", "tomorrow at half ten ...", "tomorrow at half 3 ...",
     "on Thursday at half three ...", "on Monday at half ten to do the VAT" (expected 10:30).
   - A tap set it (9:00, six and a half hours early).
   - Right: "half past three", "three thirty", "quarter past three" tomorrow; "half three" and "half five" today.
2. Same words in another order are refused with a wrong reason.
   - Said: "remind me at half three tomorrow to lock up", "remind me to lock up tomorrow at half three".
   - Saw: "That is too far ahead for a reminder here: it is lost when CanUEven closes." It is tomorrow, and reminders
     five days ahead were listed from last week.
3. "Stop all the timers" with an exception stops them all.
   - Said: "stop all the timers, no, leave the soap"; also "stop all the timers, actually not the soap one",
     "stop all the timers, no wait, keep the soap going".
   - Expected: soap timer kept, or a question. Saw: "All timers stopped." ("take that back" brought them back.)
4. "Take that back" after a failed order stops the running timers and says "Back as it was".
   - Said: "stop all timers", "take that back" (timers back), "stop all the timers but not the soap"
     ("I could not work that out... Nothing was changed."), "take that back".
   - Expected: nothing to take back, timers still running. Saw: "Back as it was.", then "what timers are running":
     "No timer is running."  Seen twice. It seems to take back the earlier take-back.
     (The middle order reached the stand-in model; a real model may answer it differently.)

## Little

- "remind me at half nine to ring Owen about the oat delivery, no sorry, quarter to ten": "Nothing set. I could not tell
  which time you meant." A plain correction; it does not guess, so only an annoyance.
- "did I leave myself any reminders" went to the model, with two reminders waiting. "what reminders have I got" lists them.

## Worked

Last week's reminders (Thu 24 11:00, Mon 28 09:00) and remembered things were there and right. Keep, forget and remove
asked first. "Remind me ... in ten minutes, no, make that five" made a 5 minute "Flip the sign". Shopping list add,
take off and take back. Last Time logged the plants with the right earlier time.
