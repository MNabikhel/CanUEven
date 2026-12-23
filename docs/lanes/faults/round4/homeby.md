# Home By screen, round 4 (commit b8c3cf5b)

Tried with `docs/lanes/people-tools/rig.mjs` and stand-ins: no glasses, no simulator, no real model or
speech. Pictures are the rig's painting. All times below are London, about 6:50 to 6:58 in the morning.

## What the numbers seemed to mean, before reading any code
- Big time under "All done by": when the last task ends if I start now.
- "Leave 6:00 PM": the time I said I want to go. "9 h spare" / "46 min too long": leave time less the big time.
- "Now: Budget  45 min": the task to do now and its length.
- Timeline: blocks are tasks, the dotted line is leaving time, the small numbers are hours (10, 1, 4 have no am/pm).
- Not clear: the app is "Home By", but no screen says whether travel is counted. The big time is "All done by"
  on the main screen and "Home by" on the task screen, with the same value (9:00 both).

## Faults, worst first
1. **"Say: leave at six" leads to marking a task done.** The line sits above "Tap: change". Tap, speak, tap
   (how the app's other screens take speech) opens the first task with "Done" picked, and the second tap ticks
   it off. Seen: "Done: Budget" after trying to say "leave at 6". Holding works, but the line does not say hold.
2. **A task of "18 hours" is planned as 10 hours, with no word.** "migration 18 hours" at 6:57 AM showed
   All done by 4:57 PM. By hand, 18 h ends at 12:57 AM next day.
3. **Ordinary ways to give my own leaving time are not taken when held** (4 of 5): "I need to leave by 5:30",
   "I finish work at 5 pm", "home by 7", "I want to clock off at quarter to six". Each went to the assistant.
4. **A question drawn as if already set.** "leave at 6 is what Tom said" first showed "Leave at 6:00 PM?" with
   "Tap to see your home time" and "Tap: open  Up: undo". After a double tap it showed "Tap: yes  Swipe: no,
   it is a task". The first picture does not say that a yes is needed.
5. **"Home by" on the task screen** reads as arrival at home; it is the end of the work (see above). With
   "Done" picked it shows the time after that task is done (8:15 against 9:00) and does not say so.
6. **Sample day, first screen: the bottom line is cut off** at the right edge ("45 min, guess, no calenda").
7. **Empty screen text runs together:** "Tap, then say a task and how long No to-do list connected: say your
   tasks." (no full stop after "long").
8. **Holding to add a task does not add it** ("add task water the plants 18 hours" went to the assistant), and
   said after tapping, "add task call the supplier" became the task's name, "Add task" included.
9. **Chinese:** after Chinese tasks and "六点下班", the confirmation was Chinese but the main screen stayed
   "All done by / Leave / spare / Now: / 1 h, no calendar". The rig's language was not set to Chinese.

## Numbers checked by hand (all right)
| Given | Expected | Shown |
|---|---|---|
| 6:53, 45+20+60 min | 8:58 | 8:58 |
| Budget done at 6:54, 80 min left | 8:14 | 8:14 |
| 6:56, 60+20 min | 8:16 | 8:16 |
| leave 7:30, done 8:16 | 46 min too long | same |
| leave 7:00, done 8:16 | 1 h 16 min too long | same |
| leave 18:00, done 9:00 / 8:16 / 7:41 | 9 h / 9 h 44 / 10 h 19 spare | same |
| 6:56, 45 min | 7:41 | 7:41 |

Long names are shortened with "..." and do not overlap ("Prepare the quarterly...", Chinese too). With no
leaving time there is no "Now:" line at all; the question takes its place, so the current task is not named.

## Ten sentences (held, on the Home By screen)
| Sentence | Meant? | Result |
|---|---|---|
| leave at 6 | mine | set |
| I need to leave by 5:30 | mine | not taken |
| I finish work at 5 pm | mine | not taken |
| home by 7 | mine | not taken |
| I want to clock off at quarter to six | mine | not taken |
| my boss leaves at 4 | other | left alone |
| Sam is going home at 3 | other | left alone |
| the last train leaves at 11 | other | left alone |
| she has to be home by 2 | other | left alone |
| leave at 6 is what Tom said | other | asked |

Set right 1, asked 1, not taken 4 (mine), left alone 4 (others), set wrongly 0. "Not taken" and "left alone"
both mean the words went to the assistant. The tap-then-speak route was not tried with these.

## Not tested
- The rig's clock could not be moved, so these were not seen: a leaving time passing while the app is open,
  anything after midnight, running over a started task.
- Real glasses, the simulator, a real model, real speech. The clipped "Double tap: clo" at the foot of the
  rig's pictures is probably the rig's own font, so it is not listed.

## Second look (commit af2f7c11): bars and "Now:"
Rig with a set clock and stand-ins (no glasses, simulator, real model or speech). Rig painting, London time.

Faults seen, worst first: 1, 2 and 4 above are all still there.
- 1: "Say: leave at six", then tap and speak: the Email task opens with "Done" picked; the next tap ticks it off.
- 2: "migration 18 hours" at 6:57 AM shows All done by 4:57 PM (10 h), no word.
- 4: "leave at 6 is what Tom said", held: "Leave at 6:00 PM?", "Tap to see your home time", "Tap: open  Up: undo".
- Small: once the leaving time has passed, its dashed line sits at the left edge on top of the "now" mark,
  with no number on the axis (the words "Leave 5:00 PM, ... too long" are right).

Bars end at the big time (x = 16 + (end - axis start) / axis length x 544; boxes stop about 2 px short):
| State | Big time | Hand x | Seen |
|---|---|---|---|
| 9:00, 155 min, leave 6 PM | 11:35 | 148 | 146 |
| same, 150 s later | 11:37 | 150 | about 148 |
| Budget done | 10:52 | 112 | about 110 |
| 3:07 PM, 7 h, leave 5 PM | 10:07 PM | 560 | about 558 |
| reopened 6:30 PM, leave passed | 1:30 AM | 560 | about 558 |
| 5:00 PM, 20 min | 5:20 | 107 | 105 |
| 6:40 PM, leave passed, 20 then 50 min | 7:00, 7:30 | 107, 243 | 105, 241 |

"Now:" stays beside "You leave at 6:00 PM" and "Done: Budget"; long names end in "...". No text overlap or
cut-off seen apart from the rig's own clipped "Double tap". Not seen: a long Chinese name as the current task,
the clock passing the leaving time with the app left open, "Not taken" beside "Now:".
