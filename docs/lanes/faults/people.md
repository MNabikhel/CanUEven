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
Pharmacist, delivery driver, hairdresser, farmer, journalist, wedding planner, night guard, gym coach office worker, volunteer
coordinator, and a cook and an appointments day in Even's simulator: 12 people, 215 moments. First wording did what was
meant: 72 of 215, about one in three (stand-in model and speech).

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
| "make a new list for the car, tyres, wiper blades and, the rattle..." loses the rattle, replaces the shopping list | talk head | sent |
| calendar and to-do orders and questions go to the model ("when's my first meeting", "mark the budget one as done") | assistant | sent |
| one unrelated question over an open app stops voice changes to it; "stop" does not stop a build | wishes | sent |
| "open the counter again", "close the app" not understood (talk's head takes some) | talk | open |
| "remind me twenty minutes before" an appointment just said sets nothing | talk | open |

Even's simulator (cook, appointments): nothing clipped, no touch ignored, text redrawn in 0.2 s and a timer in under
1 s (picture transfer over Bluetooth is not simulated). Tip lines and footers are faint.

## The number: round 1's moments, scored by a script
`REPO=<tree> node bridge/test/people-score.mjs` (bridge/test/people-moments.json, 426 moments; about 6 minutes).
Stand-in model: a general question counts once it reaches the model; an order left to the model counts as wrong.

| | right |
|---|---|
| lane-joined d668ade (what round 1 walked) | 123 / 426 = 29% |
| lane-assistant 9b38dc0 (has lane-talk 59dbd5e) | 161 / 426 = 38% |

Missed orders without "Nothing was done": 104 (docs/lanes/people-tools/guard.md). Plain requests with it by mistake: 1.

## The exam, and the twenty for the simulator

`bridge/test/people-exam.json` (200) and `people-exam-zh.json` (100) were written by two helpers that
saw neither the code nor the older moments. Nobody repairs wordings from them. Score them with
`node bridge/test/people-score.mjs --moments people-exam.json`; `MODEL_URL=…/v1` puts a real model behind it.

Even's simulator is slow, so it gets only these, the worst left after round 2 (each said after the
moment that sets it up):

1. "And another one, eggs, six and a half minutes": the time is added to another timer.
2. "Two minutes on the naughty step… time out, two minutes": the pasta timer becomes 2 minutes.
3. "no wait, make that twelve" after a 12:15 reminder: becomes 12 minutes.
4. "Play some… no, never mind": stops the study timer.
5. "Don't save any of this…": answered "Back as it was".
6. "算了算了，关掉": stops the supplier reminder.
7. "no, undo that, I only got four hinges": stops the break timer.
8. "stop": stops Mrs Okafor's reminder.
9. "a litre over eight hours, what's that per hour": starts an 8 hour timer.
10. Three appointments in one sentence: one reminder.
11. A reminder for tomorrow or Friday: refused.
12. "Add to my list X and Y": "I could not work that out".
13. "digestives no": kept as an item.
14. The list shows only part of what was said.
15. "twenty minutes parking": the name is lost.
16. "Remind me after one hour for take the medicine of Mrs Brown": a timer with no name.
17. "pause it, I'm getting a coffee": "Which one should stop?"
18. "stop" / "oh stop that": "OK. Tap to talk".
19. Captions asked for: the screen waits at "Tap: start".
20. "save that" after a pharmacist spoke: offers to keep the model's reply.
