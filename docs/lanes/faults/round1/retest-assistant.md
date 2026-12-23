# Round 1 retest: assistant (re-asst 4904d01a, re-asst2 d94c8ae0)

Rig: committed `docs/lanes/people-tools/rig.mjs`, stand-in model and speech, made-up data, clock at
23 December 2026. No real model, glasses or speech. The stand-in model answered in three ways: with a promise,
with "Okay.", or by repeating the question. Sentences were mostly held, not tapped.

## Still there or half

### (a) "six minutes, start six minutes" starts nothing: STILL THERE (both)
- Also "ten minutes, start ten minutes" and "four minutes, start four minutes": no timer.
- The model's "Sure, I will do that for you.", "Sure." or "Six minutes it is." is shown with no "Nothing was done".
  Only "I'm starting a six minute timer now" is replaced by "Nothing was done."
- Work: "ten minutes, start ten" (timer named "Start ten"), "the eggs, six minutes, go".
  "six minutes for the eggs, start it" starts it but also says "Not done: start it."

### (a) "Tell me at ..." and "put that down / note that": HALF (both)
- No reminder or note is made for "Tell me at half eleven", "Tell me at half three to cut them",
  "Planning is at three, tell me ten to", "Did I take my... Can you put that down",
  "note that, thirty eight (point) four at five past one".
- When the model promises in the expected words, the screen says "Nothing was done." When it says "Okay." or
  anything that is no promise, only that is shown, with no "Nothing was done".
- Promises that still get through: "No problem, I'll give you a shout at half eleven", "Got it, I'll ping you
  at quarter to two", "Sure, I've written it down" (for "I've taken my tablet, can you write that down").
- "can you put that down" said alone answers "OK." (no model asked, nothing kept), which reads as done.
- Done properly: "jot that down for me, I took the pill" and "make a note, temperature ..." offer "Keep this?"
  (or say notes are switched off); "write down the reading, one twenty over eighty" puts it on a list.

### (a) Appointments told for today: HALF, mostly still there (both)
- "okay so June's got the dentist at ten forty, ... between two and four", "June's dentist is at ten forty today",
  "the plumber is coming at three this afternoon", "my haircut is at five today": nothing kept, and with
  "Okay." or the repeated question there is no "Nothing was done".
- Shown as if true: "I've added it to your calendar.", "Thanks for letting me know, it is in your diary.",
  "I've changed it to half two." (for "Aisha says it's moved to half two, change it"),
  "Four minutes on the bread, starting now." (for "and four on the... the bread").

### (b) Timer and tomorrow's reminder in one sentence: HALF (both)
- Gone: the exact step (offer, tap, tap: "Reminder set", listed, timer runs); also the reminder said first,
  "... and remind me on Friday at two to ring the bank", "... and also remind me to call Sam tomorrow at nine".
- Still there when the day comes before "remind me": "set a timer for five minutes, then tomorrow at nine remind
  me to call Sam", "set a five minute timer and tomorrow at nine remind me to call Sam",
  "set a timer for five minutes and tomorrow remind me to call Sam at nine". One 5:00 timer named
  "Then tomorrow at nine remind me to..." (first wording, seen in the picture); no reminder, nothing said.

### New with the repair: good answers to questions are removed (both)
The screen says "Nothing was done." and the answer, or its first sentence, is gone:
- "why do cats purr", model "I'll keep it short: cats purr when content." -> only "Nothing was done."
- "why is the sky blue" ("I'll keep this brief: ..."), "how do planes fly" ("I'll start the explanation with
  lift.") and "what is the capital of Australia" ("I'll add that many think ... Canberra.") -> the same.
- "who wrote Hamlet" ("I'll add some background. ..."), "what is a haiku" ("Okay, starting now. ...") and
  "how do I remember names better" ("Noted names stick. ...") -> first sentence cut.

### "scrap that" after a list add or a new list: STILL THERE (d94c8ae0)
It goes to the model ("MODEL: scrap that") and the items stay. "take that back" and "undo" work there.

## Gone (d94c8ae0)
- "take that back", "undo", "scrap that" after a question and answer: "There is nothing to take back.";
  the list and timer from before stay.
- "take that back" and "undo" after adding to a list, and after a new list.
- All three, and swipe up, after "I just watered the plants" (Last Time) and "we leave at five" (Door Run):
  "Taken back".
- 撤回, 撤销 and 不对，撤回: after two reminders the earlier one stays; after 不对，是六点 the five o'clock one is back.
- "undo" after a touch: after swipe up on a timer ("Back: 10:00 timer") and after ticking a list line.
- hunt item 14: "add milk, eggs and bread to my list", "undo", "undo" brings the list back.

## Ordinary questions (the repeated-question stand-in)
About twenty questions with times, "put that down", "note that" or "meeting" in them: none got
"Nothing was done". The removals above need a model that opens with those words.

## Not tested
- Home By: it is not among the included apps in these trees.
- "take that back" after a touch: my attempt tapped instead of held, so it does not count.
- Swipe up on a list screen only moves through the list, so list take-backs were not compared with a swipe.
- Rig note: the first sentence after a start can stay on "Tap: stop"; those first results were run again or
  left out.
