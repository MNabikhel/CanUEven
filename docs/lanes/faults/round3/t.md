# Tester t: the phone page only

Phone page in Chromium as an iPhone 13 (touch), app from the `head3` copy, stand-in model, typed
messages. "Stand-in answer about: ..." means the words went to the model, so no rule acted on them.
Not tried: speaking (this browser showed no Talk button once ready), a real model, a real phone,
glasses. Picture: only that the file chooser opens.

## Worst three

1. **"whats my timers" with a timer running** (a lot). Expected the timers. Saw "I could not work
   that out. Say one thing at a time. Nothing was changed." Seen twice. "what's my timers" and "any
   timers?" go to the model, which is told nothing about the timers. "how long left" and "what are
   my reminders" work.
2. **Answering the app's own "When?"** (a lot). "remind me to take meds" -> "When? Say, for example:
   remind me at three to call home." Then "at 9" (also "in 20", "9pm take meds"). Expected the
   reminder. Saw the model answer; no reminder is set, and nothing says so. With a real model the
   answer could read as if it were. "How long for the timer?" followed by "5 min" does work.
3. **"delete the last one" on a list of two or three things** (a lot). Expected the last item to go.
   Saw "There is no last one on this list." with the items right under it. Seen twice. "remove the
   second one" goes to the model.

## Others

- "clear the list", "actually no", "no", "undo": "There is nothing to take back." and the list stays
  empty. "undo" straight after clearing works, and in one run "put it back" still did. (somewhat;
  near the known item on taking back, but here the order did something)
- Reloading the page loses the list without a word: "There is no list yet." Timers and reminders go
  too (the reminder half is known). The README says they stop with the Even app; the phone page
  itself says so only on a single reminder's screen. (somewhat)
- "take that back" on a list screen, after an undo: "Nothing was changed. To stop the timer, say:
  stop the timer." No timer was the subject. "cancel that" right after a reminder was refused as too
  far ahead gets the same line. (somewhat)
- "actually keep it" (meaning the item just taken off): "Not kept: notes are switched off. On the
  computer, open My things and switch them on." Confusing, and nothing I can do from the phone.
  (somewhat)
- "remind me in an hour": makes a reminder shown as "1:00:00 timer" in "2 timers", without asking
  what for; "laundry" typed next goes to the model. (little)
- "tea timer 3" makes "3:00 timer", the name Tea is lost ("3 min tea" keeps it). (little)
- "set a timer for" (unfinished): "I could not work that out. Say one thing at a time." instead of
  "How long for the timer?", which "set a timer" gets. (little)
- "note car is in B2" then "where did i park": both go to the model; only "remember ..." says that
  notes are off. (little)
- The list of reminders and timers is headed "3 timers" even when some are reminders. (little)

## The screens

- With a timer or list open, the typing box is gone; the only way to type is a small underlined
  "Ask something else", about 20 px tall to the eye, far from the thumb. (somewhat)
- The buttons "Tap", "Swipe up", "Swipe down", "Double tap" and the lines "Tap: pause Swipe: 1 min
  more or less Double tap: close" speak of a touchpad; on a phone it is not clear that "Double tap"
  (one press) means close. (somewhat)
- A reminder's screen says "Up: +1 min" without saying what Up is. (little)
- After the connection comes back, "Can't reach the computer..." stays on the page until the next
  message. The typed text is kept in the box, which is good. (little)
- In Chinese, the status under the buttons stayed "Local AI ready." in English. (little)
- No cut off text or tiny main buttons seen. Timer ringing, "5 more minutes", adding, ticking and
  taking off list items, and pausing by button worked.

Note: my first request went by mistake to another tester's driver on port 47613 (one screenshot and
a read of its page; nothing changed). I then used a socket of my own.
