# Twenty made-up people, a day each (lane-people)

Real app and real glasses page in Chromium, stand-in model and stand-in speech-to-text, lane-joined d668ade,
some replayed on lane-talk afbc360. Not seen in Even's simulator, not on glasses, no real model or speech.
Rig: `node docs/lanes/people-tools/run.mjs docs/lanes/people-tools/cook.txt` (one sentence a line, `!tap` `!double`
`!up` `!down`, `!api <route> <json>`).

## Round 1: 20 people, about 420 moments
Nurse, electrician, teacher, sales, cook, parent, student, lawyer, warehouse picker, carer, freelancer, manager,
tour guide, Mandarin shop owner, second-language speaker, hard of hearing, ADHD, runner, landlord, retired.
About one moment in three did what was meant on the first wording (lane-joined, without lane-talk).

| fault | seen on | whose | state |
|---|---|---|---|
| "Note for Henderson: ... the third of March, not the thirteenth" becomes a 2-line list, content lost | talk afbc360 | talk | sent |
| "quarter past twelve" reminder, "no wait, make that twelve" with a timer running: 12-minute countdown | talk afbc360 | talk | sent |
| corrections and fillers set a wrong time ("at three, no, four" = 3 PM; "ten, um, minutes" = 10 o'clock) | joined, talk | talk | sent; talk 59dbd5e, not re-tried |
| "how long left on <name>", "what reminders do I have", "cancel the X reminder, <remark>" go to the model | joined, talk | talk | sent; 59dbd5e not re-tried |
| "half two" gets "When?"; three reminders in one sentence get "When?" | joined, talk | talk | sent; 59dbd5e not re-tried |
| notes: "note X", "write down X", "note for X" not kept; "read back all my notes", "what are my notes on X" not found | joined, talk | talk | sent; 59dbd5e not re-tried |
| "shopping list, um, milk" makes "um" an item; "make the eggs one two more minutes" starts a new timer | talk | talk | sent |
| captions: "can you write down what people are saying", "turn the subtitles on", "subtitles off" not taken | joined, talk | talk | not sent yet |
| included app Last Time takes "remind me in ten minutes to take them" as a chore name | joined | keeping | sent |
| calendar: "my 1:1 with Sam", "how long till my next meeting", "what does tomorrow look like" go to the model | joined | connect-more | sent |
| assistant branch: a timer with commas answers "I could not work that out" (stand-in model) | assistant | assistant | sent |
| the model is not told it cannot set, cancel or send anything, so a real one may answer "done" (risk only) | joined | people | open |
| a timer on the glasses never says that hold speaks; a tap meant to talk pauses it | joined | people | open |
| "how long till quarter past eight" reaches the model with no clock | joined | people | repaired 5a2a795 |

Re-tried on lane-talk 374a996: the talk rows above are repaired, except "how long left on the blood pressure" (that
timer running, goes to the model). Captions by voice ("write down what people are saying", "subtitles off") still not
taken. The timer screen's missing "Hold: talk" and the system text are left to the main chat and lane-assistant.

## Wishes shared by five or more
Stopwatch or count-up (about 8); a reminder for another day that survives closing (about 7); "move it, make it
eight" for what was just set (about 6); a tally counter by voice (5); bigger writing by voice (5).

## Good
Sums, dates and conversions at once; big clear timers; "Keep this?" and finding the note again.

## Round 2 (new people; lane-joined 8cdb989 with talk's head beside it)
Pharmacist, delivery driver, hairdresser, farmer, journalist, wedding planner, night guard, gym coach (more to come).
First wording did what was meant: 39 of 127.

| fault | whose | state |
|---|---|---|
| "stop the steak timer" stops the one called "tea" (letters matched, not words) | people | repaired de238d6 |
| "give me a minute thirty rest timer" sets 1:00; "an hour twenty nap timer" sets 1 hour (talk head too) | talk | open |
| "how long's left on Mrs Kelly", "add five minutes to Mrs Kelly", "put a timer on for ..." set nothing | talk | sent |
| paused timer says "Tap: go on", but "go on" / "resume" / "unpause" go to the model | talk | open |
| inside an included app, "close this" or "set a timer for ten minutes" become content | keeping | open |
| "how do you spell, um, Siobhan" shows "um Siobhan" in large letters | talk | open |
| "remind me every hour" answers "When?" instead of saying it cannot repeat | talk | open |
| a "Keep this?" offer is dropped without a word if the person holds to ask something else | keeping | sent |
| "look at this letter", "take a picture, is this ivory or white": a model with no picture, no word that there is none | people | open |
