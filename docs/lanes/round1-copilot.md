# Confirmed faults of round 1, for the lane copilot (read only; this branch is never merged)

(3) "The potato timer needs five more minutes" starts a second, nameless timer
where: bridge/talk/timer.mjs, byName() and NAMED_ADD (line 87)
proof: "set a potato timer for twenty minutes", then "the potato timer needs five more minutes" and, in a second round, "the potatoes need five more minutes": both times "2 timers / > 5:00 5:00 timer / 20:00 Potato", potato unchanged. "add five minutes to the potato timer" works. The person sees two timers, so it is not silent, but the potatoes ring five minutes early. File v1.txt, out-v-whole.txt.
repair: In byName: when a running timer has that name, take "@ needs / wants / gets ~" as adding, if the sentence also says more, another, extra or longer. The word "more" is already gone from the shortened sentence, so it must be looked for in the full one. Also accept -s / -es after the name. Tried in my copy: 20 becomes 25, then 30 minutes. "the soup needs five more minutes" without a soup timer stays as today. talk (80), talk-said (2) and second-reading-timers (4) still pass.

(5) With a potato timer running, "how much longer do the potatoes need" goes to the AI instead of the timer
where: bridge/talk/timer.mjs, NAMED_LEFT (line 86)
proof: With a "potatoes" timer: "how much longer do the potatoes need", "how long do the potatoes have left" and "how long are the potatoes going to take" went to the model. "how much longer for the potatoes" and "how long is left on the potato timer" opened the timer. The answer text came from the stand-in; a real model has no word about the timer either, so it can only guess.
repair: Add to NAMED_LEFT "how long / how much longer do @ need / have / take (left)" and "how long until @ are done / ready", only for the name of a running timer, singular or plural. Tried in my copy: three such wordings open the timer, and "how long do potatoes need to boil" still goes to the model. One side effect: "how long do potatoes need" opens the timer too, so ask for "the", "my" or "left" if that is unwanted.

(12) A timer loses its name when the time is corrected, or when CanUEven had to ask how long
where: bridge/talk/timer.mjs (the 'A no B minutes' correction); bridge/features/thread.mjs line 162 ('How long for the ...?')
proof: c2.txt, c2-whole.out. 'set a potato timer for twenty no thirty minutes', '... potato soup timer for an hour no fifty minutes', 'start a ten no fifteen minute gravy timer' and 'start a pie timer for ten i mean twenty minutes' give the right time but no name. 'set a timer for the cake', 'How long for the cake?', 'thirty five minutes' gives 'Timer 35:00' without 'cake'. The name is kept in 'a carrot timer for ten minute
repair: Keep the name found in the first half when the time is put right, and hand the name that the question 'How long for the cake?' holds to the timer the answer starts. Not built by me.

(13) The glasses say 'Not done' about a timer that is running
where: bridge/features/several.mjs and the 'did' screen
proof: c2-whole.out. 'Set a potato timer for twenty, no, thirty minutes.' shows 'Not done: Set a potato timer for twenty. / Timer 30:00, running'. 'set three timers potatoes twenty minutes rice twelve minutes and beans eight minutes' shows 'Not done: set three timers potatoes twenty minutes rice twelve minutes. / Timer 20:00, running / Timer 12:00, running / Timer 8:00 beans, running'. With good punctuation the potatoes are
repair: Do not list a piece under 'Not done' when its time was used for a timer or replaced by the correction. Names out of 'NAME TIME NAME TIME' are a larger job and can wait. Not built by me.

(4) After a timer that was corrected in mid-sentence, "no, I said fifteen" sets the old time again
where: bridge/server.mjs line 2360, which gives correction() in bridge/answers.mjs the words of the last sentence
proof: "set a leek timer for ten minutes no make that twelve", then "no i said fifteen": again 12:00. The same with "pea ... ten minutes no twelve" and with "no fifteen". After a plain ten-minute timer it gives 15:00, and "make it fifteen" gives 15:00 also after the self-corrected one. Called directly, correction() returns "set a leek timer for fifteen minutes no make that twelve": it swaps the first number, and the "twelve
repair: When the last sentence set exactly one timer, hand correction() a clean sentence made from what was understood ("Set a leek timer for 12 minutes") instead of the spoken one. Not tried.

(10) 'Set a timer for ten minutes never mind' and 'no, don't' start the timer anyway
where: bridge/features/calledoff.mjs, calledOffOrder() and EN_WORD
proof: c1.txt, c1-whole.out. Without a comma, 'never mind', 'actually never mind', 'no wait don't', 'oh forget it', 'no stop', 'actually no' and 'no no don't do that' all leave a running timer. Punctuation does not help for 'Set a timer for ten minutes. No, don't.' or '..., no, don't.', and '..., actually no.' even starts a timer named 'actually no'. I tried to refute it by saying the built-in speech model writes the comma.
repair: One more pattern in calledOffOrder: a timer order that ends in its time, then (oh/no/wait/actually)* and never mind / forget it / don't (do that) / stop / actually no. I tried it in a copy: all these sentences answer 'OK, nothing was set.' and the calledoff checks stay green. A reminder without a comma ('... to call mom never mind') is still set by that pattern; leave it, because the words can belong to the reminder.

(14) "Add rice and set a timer for ten minutes" does not add the rice, even with the shopping list open
where: bridge/assistant (split.mjs, pick.mjs): the half "add rice" is judged without the open list
proof: List just made and on the display. "add sugar" alone: "Added: sugar." "add rice and add beans": both added. "add rice and set a timer for ten minutes" and "add rice then set a ten minute timer": "Timer 10:00, running / Not done: add rice." "add cream to the list and set a timer ..." does both. File z3.txt.
repair: When a list is on the display, let the "add X" half go through the reading that it gets when it stands alone. Not tried; I did not find a one-line place for it.

(26) 'Repeat that step' in a recipe answers 'There is no paper or note of yours about that'
where: bridge/features/steps.mjs line 335 (the sentence itself comes from features/walk.mjs)
proof: Real page (p2.mjs) and server run (cw/k.txt). On step 1 of the AI's pancakes, 'repeat that step', 'repeat this step', 'read that step again' and 'what does it say again' give that sentence in place of the step. 'repeat the step', 'repeat that' and 'say that again' show the step. A swipe down brings the step back.
repair: In that pattern allow 'the/that/this step' after repeat or read, an 'again' behind it, and 'what does it say again'. I put this in a copy: the steps checks stay green. I did not say the sentences to the copy.