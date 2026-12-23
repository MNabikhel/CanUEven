# Round 2, tester f: a cook doing a lunch for 72, on the week-old computer

App: commit 4ec19dc9. Model and speech were stand-ins ("MODEL: ..." answers are the stand-in's).
No real glasses, no simulator: rig.mjs and Chromium. About 05:23 to 05:38 UK time on 23 December.

## Faults

1. **A lot.** A reminder set today is said not to exist.
   Said "remind me at seven to baste the turkey" (set, "in 1 h 33"), then "delete the reminder to baste
   the turkey" and "cancel the reminder about the turkey". Also "cancel the reminder about the trifle"
   while "Take the trifle out" was set for 5 PM.
   Expected: that one stopped, or a question which one.
   Saw: "There is no reminder like that. Your reminders:" with only the parcel and the garage from last
   week. It was still running among the timers. "cancel the trifle reminder" did stop it.

2. **A lot.** A named timer is meant, another one is removed.
   Eight timers, the last one set was "Trifle jelly" (in another try: "Custard"). Said "the halloumi's
   done, get rid of that timer".
   Expected: Halloumi stopped, or a question.
   Saw: only "Back as it was." The newest timer was gone and Halloumi still ran. Seen twice.
   A custard or jelly lost like this never rings.

3. **Somewhat.** Ready Together does not take hours said in words, on its own screen.
   "open ready together", then "turkey two and a half hours, roast potatoes fifty minutes, sprouts
   twelve, gravy twenty, eat at one o'clock".
   Saw: the sentence went to the model. "turkey 150, potatoes 50, sprouts 12, gravy 20, eat at one"
   worked. Also "dinner half an hour later" gave "I could not work that out"; "dinner 30 minutes later"
   worked. Which words in the long sentence stop it was not narrowed down.

4. **Somewhat.** Asking for reminders in other words misses them.
   "what reminders have I got coming" gave "No timer is running" with two reminders to come (before any
   timer was set). "do I have any reminders", "any reminders for tomorrow" went to the model, which is
   not given the reminders.

5. **Somewhat.** "cancel the eggs" and "cancel the eggs, I'm doing them later" with an egg timer running
   went to the model; the timer ran on and nothing says so. "stop the egg timer" worked.

6. **Little.** "gravy base twenty minutes, no, twenty five" (same with "apple sauce"): a 25 minute timer
   without the name, under "Not done: twenty five." although twenty five is what was done.

7. **Little.** "I threw the tomato soup out" and "take the tomato soup out of the fridge" went to the
   model; the soup stays in Fridge Shelf.

8. **Little.** "which table gets the nut free gravy", right after keeping that note, went to the model.
   "what table is the nut free gravy for" found it.

9. **Little.** "get rid of the halloumi timer" asked "Which one should stop?" although it was named.

## Worked

Last week's note and reminders were there; Fridge Shelf and Last Time were right to the minute. Several
named timers, the eight-timer limit, "take that back" after a stop, "no I said eighteen minutes", a ring
over the shopping list and over an answer, the shopping list, keeping a note, Fair Split with "46.50",
Ready Together's start time for the turkey.
