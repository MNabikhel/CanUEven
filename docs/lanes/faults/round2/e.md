# Round 2, tester e (first set-up, computer chat and phone page)

Commit 4ec19dc9 (scratchpad/head2). Model and speech were stand-ins: a sentence that "went to the model" got an
echo back, so what a real model would say there was not seen. Real browser pages, no real glasses or phone.
Person: Dilys, never used such a thing. Clock: Wednesday 23 December 2026, about 05:15, Europe/London.

## A lot

1. **Wrong time for a reminder on another day.** Said or typed "remind me tomorrow at half six in the evening to
   put the bins out" (notes on). Expected Thursday 24 December, 18:30, or a question. Saw "Set this reminder?
   Thursday 24 December, 9:00", text "At half six in the evening to put the bins out"; on the glasses page a tap
   set it for 9:00 AM. Same for "tomorrow at half six", "at half eleven on Friday", "tomorrow at half 8",
   "Monday ... at half two", "at half three in the afternoon": all 9:00. "half past six", "quarter to nine",
   "quarter past four" and "6:30 pm" are right.
2. **A reminder set in the computer chat is lost when the page is reloaded, with no warning.** Typed "can you
   remind me to ring the surgery at half eight" and later "remind me at seven to give mum her drops". Saw only
   "8:30, Ring the surgery" / "7:00, Give mum her drops" (nothing about having to stay open). After a reload,
   "what reminders have I got" answered "No timer is running. Say \"set a timer for five minutes\"."

## Somewhat

3. With the task before the day, "half ..." is refused as if the day could not be done: "remind me to put the bins
   out tomorrow at half six (in the evening)" or "on Friday at half six in the evening" gave "That is too far ahead
   for a reminder here: it is lost when CanUEven closes." Notes were on, and "tomorrow at 6:30 pm" works. With notes
   off the computer chat gave the same dead end and did not say to switch notes on.
4. Corrections in ordinary words go to the model and change nothing: "oh no sorry, make that quarter to nine"
   (computer chat, the reminder stays 8:30), "actually not the cat food" (computer and glasses, cat food stays),
   "no, I meant half six in the evening" (glasses, the 9:00 reminder stays). Expected the change or a question.
   ("make that quarter to eleven" by voice straight after setting did work.)
5. A first-time user's own words in the computer chat ("I haven't a clue, what am I supposed to do now?", "does it
   send what I say off anywhere?") went to the model, whose instruction says nothing about CanUEven. The offered
   button "Does anything leave this computer?" gives a proper answer.

## Little

- "what reminders have I got" in the computer chat answers only "(Opens on the glasses.)", with no glasses connected.
- With no reminders, "what reminders have I got" and "cancel the tomato reminder" talk about timers.

## Worked

Home page set-up with the code to scan; same-day reminders at the right times; a tap asked before keeping a note or
setting a dated reminder; switching notes on; "how do I get it onto my phone then?".
