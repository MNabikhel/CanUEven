# Tester p: off a double shift, mumbles orders and takes them back (glasses)

Rig with a stand-in model and stand-in speech, made-up data, clock at 23:10. "MODEL: ..." on the screen
means no rule took the sentence and it went to the AI; what a real model would say was not tried.
Real glasses were not tried.

## Worst three

### 1. A half-said "stop the" removes a timer. With two, it picks one and says "Back as it was." (a lot)
- Said: "start a pasta timer for eight minutes", "start a rice timer for twelve minutes", then "stop the".
- Expected: "Which one, pasta or rice?" Nothing removed.
- Saw: "Back as it was." The rice timer was gone ("show my timers" showed one; "put it back" showed "Back: Rice").
  The words say nothing was lost and do not name the timer.
- Same with "delete the" (egg and rice: rice removed), and "stop the um" (ten minute and egg: egg removed).
- With one timer, "stop the" and "cancel the" stop it at once ("10:00 timer: stopped.").

### 2. "forget it" meaning "never mind" stops the running timer (a lot)
- Said: "set a timer for ten minutes", "remind me to" (app: "When? ..."), "forget it".
- Expected: the half-made reminder is dropped, the timer runs on.
- Saw: "10:00 timer: stopped." Also with nothing in between. "never mind" is handled rightly ("OK.").

### 3. "delete the list" wipes the whole shopping list at once, with no way back (a lot)
- Said: "shopping list milk bread eggs", "delete the list".
- Expected: a tap to confirm, or a way to take it back.
- Saw: "Nothing is on the list. Say "add milk"." It does not say that three things were removed.
  "no wait put it back" went to the AI. "undo that" answered "There is nothing to take back."

## Others

| Said | Expected | Saw | Matters |
| --- | --- | --- | --- |
| "set a timer", app asks "How long for the timer?", then "twenty" | a twenty minute timer, or "minutes?" | went to the AI; no timer | a lot |
| "remind me the bins", app asks "When? ...", then "at seven" | reminder for the bins at seven, or ask again | went to the AI; no reminder | a lot |
| after "remind me at seven to do the bins": "forget the bins", "cancel the bins", "no forget the bins" | reminder removed, or "Remove it?" | all went to the AI; the reminder stays (a real model could say it was removed) | a lot |
| same, then "actually eight" | moved to eight, or asked | went to the AI; still seven | somewhat (same-day corrections are being repaired) |
| timer running: "make that twelve" (also "make it, no, leave it") | asked which change, or "nothing changed" | went to the AI | somewhat |
| "what timers" | the timers | went to the AI, which cannot know them ("show my timers" works) | somewhat |
| list exists: "shopping list" | the list | went to the AI, also just after the list was closed | somewhat |
| list open: "take off the", "remove bread no leave it", "clear it", then "put it back" | asked what, or "nothing changed" | went to the AI; list unchanged | somewhat |
| no list yet: "add milk and, no, not milk, oat milk" | offers to start a list | went to the AI; no list | somewhat |
| timer on screen: tap, to talk again | talking | the timer pauses; only a hold talks. The bottom line does say "Tap: pause" | somewhat |
| "set a timer for uh" | "How long?" | "How long for the uh?" | little |
| "remind me at seven to do the bins" | time of day shown | "in 7 h 50", no "7:00" on the card | little |

## What worked
- "set a timer for ten minutes" then "never mind": the timer kept running.
- "remind me to call mum tomorrow" with notes off, and "remember I left the car on": said plainly that nothing was kept.
- "wake me at six": said the glasses cannot wake you.
- "cancel that" with a timer: nothing changed, and said how to stop it.
- After "cancel the", "put it back" brought the timer back.
