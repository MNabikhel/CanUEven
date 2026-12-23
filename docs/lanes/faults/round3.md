# Round 3, one list (lane-people, 06:20)

Five new testers on lane-joined 91219fe7: p double shift, q bedtime in two languages, r the README's promises,
s the computer's chat only, t the phone page only. Every "a lot" run again by a second agent: all reproduced
(round3/second.md). Stand-in model and speech; no real glasses, phone or model. r found no broken promise.
"Repairer says" means pushed, not yet retested by us.

| how much | fault | new since 0c02a36a | who | state |
|---|---|---|---|---|
| a lot | "cancel all the timers, no wait, just the bath one" (also Mandarin) stops every timer | **new** | lane-talk | repairer says repaired |
| a lot | "remind me at 11pm to order gloves" (also "to email Sam") adds a false "Not done: … to." | **new** | lane-assistant | sent |
| a lot | "delete the list", then another sentence, then "undo that": "nothing to take back"; the list is gone | **new** | lane-talk | not done |
| a lot | "delete the list" wipes it with no question | old | lane-talk | not done |
| a lot | half-said "stop the" removes a timer | old | lane-talk | repairer says repaired |
| a lot | "forget it" (never mind) stops the running timer | old | lane-talk | repairer says repaired |
| a lot | "cancel the bins" / "forget the bins": reminder stays, sentence goes to the model | old | lane-talk | not done |
| a lot | after "How long?" / "When?" the answer is not taken | old | lane-talk | mostly; a bare "twenty" not |
| a lot | "…, just the ten minute one" starts a new timer | old | lane-talk | repairer says repaired |
| a lot | phone page, typed: "whats my timers" answers "I could not work that out" | old | lane-talk | repairer says repaired |
| a lot | "delete the last one" on a list: "There is no last one" | old | lane-talk | repairer says repaired |
| a lot | a look-up typed in the chat ("whats on the shopping list") goes to the model, which is told nothing | old | lane-chat | open |
| a lot | "add to notes …" opens Notes with the words nowhere (tried with notes off) | old | lane-chat | open |
| somewhat | Timer screen up: a tap pauses and the words are dropped (the footer says "Tap: pause") | old | main chat | stays: the footer says it |
| somewhat | chat-typed timers, reminders and lists live only on that page; the reply says "Opens on the glasses" | old | lane-simpler | README does not say |

Voice repairs a5590772, retested (round2/retest-talk.md): "scrap that", "bin that", "delete that" after a
sentence that changed nothing can still stop a timer (intermittent): sent to lane-talk.
