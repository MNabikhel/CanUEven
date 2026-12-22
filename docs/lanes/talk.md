# Talk: spoken orders (branch claude/lane-talk)

For the main chat. The older notes are in `talk-handover.md`.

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
| 800 working sentences done right | 106 | 774 |
| 400 held-back sentences done right | 53 | 322 |

- The rules were tuned on the 800, so the held-back number is the honest one: about four in five.
- The held-back 400 were run **once**, before the last two rounds of repairs, and nobody has tuned on them.
- Of the 26 not right in the 800: 18 are two orders in one sentence (the assistant's), 6 are faults of the measuring script (it finds "milk" inside "buttermilk"; "Wednesday" was tomorrow that day), 2 are real misses (a note with notes switched off, a Chinese country correction).
- `npm test`: 1754 pass, 0 fail, 3 skipped, with the development branch up to 309de8a merged.
- Run again on that code: 720 of 720, and 774 of 800.

## Not done, or still misunderstood

- **Two orders in one sentence** are not carried out here. They go to the model whole until lane-assistant is in. `glasses/several.js` (`severalScene`) is redrawn to fit the glasses and is ready as the picture of `did`; **nothing calls it yet**: `glasses/did.js` (lane-assistant's, not on the development branch when this was written) needs that one call.
- With steps open, "next step and why is the sky blue" goes whole to the model, which answers about the step and does not move.
- Held-back areas that were weak: a list said in one breath (2 of 10), "am I free" (5 of 10), adding to a list (6), correcting a list (4), translate and focus (6 each).
- "单子上给我添个醋" with no list yet is not understood.
- Already so before this branch: "十分钟计时，牛奶加到清单上" makes a list holding both halves; "start a Dr. Smith timer" gets no name.
- From the older plan: "That can't be undone here" for other things, and moving a reminder by its hour.

## Checked, and not checked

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
