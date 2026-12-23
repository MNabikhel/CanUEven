# Round 1, lane-steady: a long day (tested claude/lane-joined 941d1a52)

Stand-ins for the model and speech, Chromium. Not tried: real glasses, a phone, a real model. "repeated: yes" means a
second tester saw it with their own run. Script paths are on the test computer, so the steps are what to follow.

## a lot: "cancel them all" stops only one timer (941d1a52)
Steps: set pasta 10 min, egg 12, rice 20; say "cancel them all"; "show my timers".
Expected: none left. Seen: "Back as it was."; pasta and egg still run. ("cancel all timers", "cancel everything" work.)
Cause: talk/timer.mjs, the "right after a start it is that one" rule is used without looking at "all". repeated: yes

## a lot: "take it back" after stopping a rung timer deletes a different, running timer (941d1a52)
Steps: tea timer 1 min; egg timer 10 min; wait for "Time's up"; tap; say "take it back"; "show my timers".
Expected: tea back, or nothing changed. Seen: "Back as it was.", then "No timer is running." Egg deleted, not named.
Cause: glasses/timer.js, over() clears the undo record only when it includes the rung timer. repeated: yes

## a lot: stopping a timer by name matches inside a word (941d1a52)
Steps: tea timer; "stop the steak timer". Seen: "Tea: stopped." Also price stops rice, shampoo stops ham,
取消炒饭计时 stops 饭. Cause: meant() in glasses/timer.js, wanted.includes(label). repeated: yes

## a lot: "take that back" or "undo" after an answer removes a list line, or the whole list (941d1a52)
Steps: "add milk to my shopping list"; "add eggs to my shopping list"; "what is the capital of France"; "take that back".
Expected: nothing changed (the words are about the answer). Seen: "Back as it was: eggs 0/1". With one line only, the
whole list goes. 撤回 and 撤销 are right; 撤销刚才的 removes the list too.
Cause: features/takeback.mjs, PHRASE lacks the English words and the longer Chinese ones. repeated: yes

## somewhat: a running stopwatch left open redraws about twice a second and never rests (941d1a52)
Steps: "start a stopwatch"; touch nothing. Seen: 43 sends, 523 KB in 20 s, the same hours later (about 95 MB an hour,
worked out, not measured for an hour). In the case nothing is sent. repeated: yes

## somewhat: several ways of speaking about all timers do nothing (941d1a52)
"stop all of them", "stop them both", "cancel both of them" go to the model. So do "what are my timers", "do I have any
timers", "what have I got running", 我有哪些计时器. "cancel both pasta timers" asks "Which one should stop?". repeated: no

## somewhat: timers and lists vanish on a phone page reload and nothing says so (941d1a52)
README.md says they stop; the glasses do not. repeated: no

## little: "undo" with nothing to undo asks the model, whose words become the answer (941d1a52)
A real model could claim it undid something. "take that back" and 撤销 are answered by rule. repeated: yes

## little: the 201st reminder is offered and refused only at the tap (941d1a52)
repeated: yes

## little: a reminder with no subject is called "30:00 timer" beside its "30 min" countdown (941d1a52)
repeated: no

## Tried and found nothing
2,000 mixed turns twice: memory flat (server heap 97-99 MB), no slowing, nothing lost or asked twice. 200 app openings
and 100 timers on the phone page: steady. Apps left open an hour: 0 to 4 sends. A new user's first screen: none. Lists,
notes, reminders, the "may use" switches and Home By's task survive a killed and restarted computer program (not
killed in the middle of a save).
