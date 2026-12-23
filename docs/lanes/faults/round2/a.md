# Round 2, tester a: overnight aquarium keeper, new computer, voice on the glasses

Commit 4ec19dc9 (scratchpad/head2). Model and speech were stand-ins: a sentence the app hands to
the model comes back as "MODEL: <sentence>", so nothing here says what a real model would do with
it. Glasses through the rig in Chromium, not Even's simulator, not real glasses. The head's rig.mjs
has no `at`, so the clock was set with this branch's rig.mjs and REPO=head2. Made-up data.

## A lot

1. **A take-back after an order that changed nothing removes an older timer.** Clock 3:10 AM.
   "set a timer for twenty minutes for the sump"; "add gloves to the morning list" (shown: "I could
   not work that out... Nothing was changed."); "put it back". Expected: nothing to take back.
   Saw: "Back as it was." and the sump timer was gone ("No timer is running").
   Same after "push the sump one back a bit" then "no, change it back", after "move the eel feed to
   tomorrow" then "no, put it back how it was", and after "take the squid off the morning list" then
   "actually no, put it back" (there it removed a 15 minute reminder to look at the eels). In the
   last three the first sentence went to the model stand-in. After a plain question ("where do
   seahorses sleep") "put it back" and "undo" left the timer alone.
2. **A correction inside a new timer replaces the reminder already set.** Clock 9:47 PM.
   "remind me at eleven to check the pumps"; "in thirty five, no, make that forty minutes, the
   octopus needs feeding". Expected: two things, pumps at 11:00 PM and octopus at 10:27 PM.
   Saw: one 40 minute timer called "Check the pumps", up at 10:27 PM. The 11 PM reminder is gone and
   there is no octopus. Also with "and in thirty five..." and "..., tell me" at the end.
   "set a timer for five, no, make that ten minutes" and "give me twenty, no make that thirty
   minutes for the octopus" rightly added a second one.
3. **At night, "at three" is set for the afternoon, over twelve hours away.** Clock 9:47 PM.
   "remind me at three to call home": "in 17 h 13" (3 PM). "at quarter past two", "at 2 15":
   2:15 PM, "in 16 h 28". "at half three": 3:30 PM. At 11:50 PM "at five": 5 PM, "in 17 h 10".
   Expected the next time the clock shows it (3:00, 2:15, 3:30, 5:00 AM); docs/glasses.md says
   "at most twelve hours ahead". "at six", "at eleven", "at 2 am", "quarter past two tonight" were
   right, and at 12:30 AM "at three" was right (2 h 30).

## Somewhat

- "remind me in the morning at three to check the filter": "When? Say, for example: remind me at
  three to call home."
- "and in forty minutes, the octopus needs feeding, tell me" (a timer already running) went to the
  model: no timer set.
- A list named "morning": "whats on the morning list" and "show the morning list" went to the model;
  "put gloves on the morning list" got "I could not work that out". "add gloves to the list" worked.
- "cancel the eel one" (the eels timer running) went to the model; "cancel the eels reminder" worked.
- "no, make that half eleven" just after setting an 11 PM reminder went to the model.

## Little

- At 1:40 AM "what day is it tomorrow" says Friday 25 (right by the calendar); someone on nights may
  mean Thursday.

## Worked

Quarter of an hour, a reminder firing, sums, days till Christmas, shopping list take-off and put
back, "never mind", "cancel that", "undo" with nothing to undo, "what do you know about me",
"forget everything", captions asking first, "wake me" saying the glasses make no sound.
