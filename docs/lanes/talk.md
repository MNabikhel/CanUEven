# Talk: spoken orders (branch claude/lane-talk)

For the main chat. The older notes are in `talk-handover.md`.

## Third round (c0a98af5)

- "Undo", "take that back", 撤销, 撤回 right after an order take back that order only. "Never mind", "cancel that", 不用了, 算了 drop only what waits for its tap (changed when the lanes were joined).
- "Close" closes the answer and keeps the timer; remarks ("I'm good, thanks", "Done, that was easy") no longer stop it.
- Note corrections replace the matching words or change nothing; a replaced shopping list can be brought back.
- A second reminder for another day in one sentence sets nothing and says so; correcting a reminder leaves timers alone.
- More timer and reminder wording (lane-people's working set, timers and reminders: 55 to 71 of 132 right; tuned on those sentences).
- `npm test`: 2839 pass, 0 fail. Simulator run was made before these fixes. Not tried on glasses, with a real model or with voices.

## Second round (the main chat's list, after lane-people's 420 moments)

- A dictated note stays whole; a list for something else no longer loses the shopping list ("undo" brings it back, until the next change).
- Spoken corrections ("no wait, make that twelve", "move it to four", "no, make it oat milk"): only right after the sentence that set it.
- Reminders for another day: need the notes switch and a tap, survive a restart, show as missed; ring only while the app is open; no repeats; not listed on the computer.
- Stopwatch, counting, several reminders in one sentence, "close"/"go back", questions about a timer by its name.
- Bigger letters: answers only (the glasses' text has one size).
- `npm test` at 3e28bb7 with accb13a merged: 2823 pass, 0 fail, 3 skipped, 10 todo. Not tried in the simulator or on glasses; the second round has not had a wearer-style review.
- docs/security.md was edited for the reminders (main chat to check). README not updated.

The sections below describe the first round; where they differ, this one is newer.

## What a person can do now

Say it the way people talk, in English or Chinese. No model is asked for these.

- **Timers:** start ("pasta, eight minutes please"), ask how long is left, pause, go on, change ("no, make that twenty"), take off time, "the other one", undo.
- **Lists:** make one by saying the things, add, take off, tick, swap ("oat milk, not milk"), undo, show.
- **Steps:** next, back, again, "step three", stop, "walk me through it one step at a time".
- **The last answer:** shorter, more simply, more, in Chinese or English, "no, I said Australia", "never mind".
- **Calendar, captions, interpreter, focus, apps by name or sound.**
- "Make me a countdown to Christmas" asks "Build this as an app?" and builds only after a tap (asked for by lane-instant-apps).
- **An order and a question in one breath** ("five minute timer, and why is the sky blue"): the timer starts, only the question goes to the model, and the answer comes under it.
- "Remind me at three" said in the evening is three in the afternoon tomorrow; the reply says so and how to get tonight's.

## Numbers

Made-up speakers, through the real bridge and the real glasses tools, with stand-ins for the model.

| | before | now |
|---|---|---|
| 720 ordinary questions taken for an order | 0 | 0 |
| 800 working sentences done right | 106 | 772 |
| 400 held-back sentences done right | 53 | 322 |

- The rules were tuned on the 800, so the held-back number is the honest one: about four in five.
- The held-back 400 were run **once**, before the last two rounds of repairs, and nobody has tuned on them.
- Before the last repairs, of the 26 not right in the 800: 18 are two orders in one sentence (the assistant's), 6 are faults of the measuring script (it finds "milk" inside "buttermilk"; "Wednesday" was tomorrow that day), 2 are real misses (a note with notes switched off, a Chinese country correction).
- `npm test` with the development branch at a5367bd merged: two checks fail (builder.test "drawn screens: the four examples…", connectors.test "nothing is connected until the owner connects it…"), and both fail on the development branch by itself. All others pass; 3 are skipped.
- 720 of 720 and 772 of 800, last run before that last merge.

## Since the first report

- From lane-hunt and lane-people: timer lengths and times that were read wrongly ("three, no, four", "ten, um, minutes", "half two"), "forget everything I told you", "delete my notes" (says where to do it), a gate code, a point in a game taken for a minute, notes starting "note the…".
- The new screens of the development branch are merged in: the spoken follow-ups on timers and lists are drawn the new way. A try as a wearer found eight faults ("stop" while one rings stopped another, "undo" could stop a running timer, a Chinese change hit the wrong timer…); all eight are repaired.

## 23 December, repairs from the main chat and lane-people

- **Undo** takes back only what the sentence just before did; otherwise it says "Nothing was changed just now." After a change made by tapping the glasses, saying "undo" no longer takes it back.
- A whole list is deleted only after a tap. Lines taken off a moment earlier are offered back by a tap.
- A due reminder shown without its words (not encrypted) is no longer deleted by the tap.
- "Cancel all the timers, no wait, just the bath one", a half-said "stop the" and "forget the bins" no longer do something else than was meant.
- A check (`test/said-back.test.mjs`) says every sentence these rules tell the wearer to say.
- Still wrong: after a corrected time, "cancel it" can bring the old reminder back; speaking with the Timer screen up only pauses or resumes; a bare "twenty" after "When?" goes to the model.
- The new question before a list is deleted was checked with a stand-in only, not in the simulator.

## Not done, or still misunderstood

- Several reminders in one sentence are not carried out; "how long left on the blood pressure" goes to the model; "close the list" and "go back" are not words yet (asked for by lane-everybody).
- A point said in a game ("给我加一分") goes to the model, not to the score.
- **Two orders in one sentence** are not carried out here. They go to the model whole until lane-assistant is in. `glasses/several.js` (`severalScene`) is redrawn to fit the glasses and is ready as the picture of `did`; **nothing calls it yet**: `glasses/did.js` (lane-assistant's, not on the development branch when this was written) needs that one call.
- With steps open, "next step and why is the sky blue" goes whole to the model, which answers about the step and does not move.
- Held-back areas that were weak: a list said in one breath (2 of 10), "am I free" (5 of 10), adding to a list (6), correcting a list (4), translate and focus (6 each).
- "单子上给我添个醋" with no list yet is not understood.
- Already so before this branch: "十分钟计时，牛奶加到清单上" makes a list holding both halves; "start a Dr. Smith timer" gets no name.
- From the older plan: "That can't be undone here" for other things, and moving a reminder by its hour.

## Checked, and not checked

- Nobody has looked a second time at the repairs listed under "Since the first report". The drawn screens were checked with a stand-in for the canvas only.
- A helper that built none of it tried it as a wearer and found eight faults. A second one then found five places where the repairs refused ordinary orders. All thirteen are repaired and are in `test/talk.test.mjs`; nobody has looked a third time.
- **Not tried:** real glasses, Even's simulator, a real LM Studio model, real voices (only a computer voice with noise, earlier), the phone page in a browser, a Mac or Windows PC. `test/fixtures/watch.mjs` was not used: these rules keep and connect nothing new.

## Files of others that were touched

`server.mjs` (the question half of a sentence is asked after the order; a correction only rewrites a question that was answered), `app.html` (a comment), `features/timers.mjs` and `hours.mjs` (the three o'clock rule, no timer named after a second order), `glasses/index.js`, `list.js`, `timer.js`, `connect.js`, `scenes.js`, `package.json` (the list of checks), and checks in `test/`.

## Words proposed for README.md

> **Talk the way you talk.** Timers, lists, steps and the last answer understand everyday sentences in English and Chinese, such as "no, make that twenty" or "got the milk". You can give an order and ask a question in one breath. It does not catch everything: what it does not take for an order goes to the AI as a question, so say it again in shorter words.

For "What was tested, and what was not":

> Spoken orders were checked with made-up sentences and stand-ins for the AI. About four in five new sentences were understood. They have not been tried with real glasses or with many real voices.

## Words proposed for docs/security.md

> The rules that understand spoken orders run on your computer; no AI is asked for them. When one sentence holds an order and a question, only the question goes to the AI model.

No promise on that page is changed.

## 23 December, last state (07:33 UTC)

Code: 2887ae6e. Full run there: 3882 pass, 1 fail; the real-day run was fine. The one that failed is
"Look Up: the sky" in `bridge/test/assistant-kit.test.mjs`: it depends on the time of day. 90a5b417
adds only one check (the take-back words after a timer, a reminder and a list line).

This replaces what is said above where the two differ.

Still open:

- After a question, "put it back" and "undo" say that nothing was changed. The older change is not
  offered by name.
- The list still has its own undo rule.
- "Take that back" after an app's note, with the app not on the display, says "OK." and changes nothing.
- A reminder for another day that was removed is not brought back: say it again.
- The take-back table covers timers, today's reminders and list lines. Apps, the assistant, notes and
  recipe steps could not be tried with the stand-ins.

Not tried: real glasses, a real model, real voices, and the two tap questions about a list in the simulator.
