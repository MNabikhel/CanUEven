# Round 8, one list (lane-people), candidate 5 = c1d8e053

Six new people (round8/1-6.md), a second agent (round8/second.md), round 7's rows (round8/recheck.md).
Strict rating, stand-ins only. **Not a clean round.**

## A lot, NEW since candidate 4

| fault | who |
|---|---|
| Work IQ off or ChatGPT chosen: "what reminders do I have" / to-do / "cancel my reminder" show "…finally is not a function" | lane-promises: says repaired (8fa246fe) |
| apps switch: from 48 spends on, Money Tank sends the OLDEST and drops the newest (screen says "only the newest") | main |

## A lot, old, common

| fault | who |
|---|---|
| "Cancel the first one." stops the other timer | lane-talk: says repaired (2483270f) |
| 定个半小时的计时器 sets 1:30:00 | lane-chinese |
| 清空购物清单 empties both lists; a reminder's time cannot be changed; 加一个任务 adds nothing | lane-chinese |
| chat "make it shorter" after a draft: the model gets no draft | main |
| "cancel that" after a reminder: talks of a timer, reminder stays | lane-talk |
| "open / add one / delete my push-up app" does not find Push-Ups | main |
| Try it says "Ask in your own words" with no box on a fresh load | main |
| no AI: "remove milk" tells how to delete CanUEven; list and next-step sentences get no answer | chat |

## Some, or on purpose

"Stop." takes a new timer back, "Undo." after a question removes nothing (lane-talk: on purpose);
"how long left?" after a question (lane-talk: repaired 7793ab17); README "reminders never go along"
(an app can hold their words); one long saved text keeps its start; "note that the word…" becomes a note.

## From the recheck of round 7's rows (round8/recheck.md, one tester)

Regressions since 98db0011: "unpause it" pauses the running timer; "note the differences between…"
makes a list; the .finally error (above). Still not repaired: 加五分钟; 新建一个旅行清单 (leaves the
shopping list empty); spoken "Summarize this, …"; "actually two" cuts 24:55 to 1:50; snooze;
"delete the push-up app"; "don't forget to tell me in twenty minutes" says notes are off.
