# Handover: the assistant (branch claude/lane-assistant)

Written 2026-12-22, when this lane moved to a new chat. The contract is `bridge/assistant/api.md`; the three designs
are in `docs/lanes/assistant/`. `docs/lanes/assistant.md` (the final report) is not written yet.

## Done
- **The core**, `bridge/assistant/`: the plan is made from the person's words before anything is read, code runs it,
  changes are held back and done together, undo. `features/assistant.mjs` has three entries: `several` (early,
  only sentences with several parts or places), `everywhere` ("what do I have about ..."), `assistant` (late).
- **Own tools, connected services through one adapter, notes and papers, included apps.** Every deed is a line
  in the shape of `hears`. New apps declare `hears` when they are built.
- **Apps that hear sentences now:** Focus Tree, Ready Together, Look Up, Day Board, Time Plan, Next Meeting,
  Meeting Pilot, Speaking Time, and those lane-hears did. My Week keeps nothing and is left out.
- **The switches "What the assistant may use":** `assistant/allowed.mjs`, stored in `kept/assistant.json`,
  `GET` and `POST pc/assistant-may`, on the computer only. The screen itself is not built here.
- **The result card**, `glasses/did.js`: lines, quiet timers, lists and focus, undo, questions one by one, then the app.
- **The gate** (`pick.mjs`, `split.mjs`, `phrases.mjs`): when a model is asked for a plan, and how its reply is read.
- **Watched from outside**, `test/assistant-watched.test.mjs`, with `watch.mjs`, `watch-hook.mjs` and `marks.mjs`
  unchanged from claude/lane-promises.

## Half done
- **The gate** is joined, but only its own helper has reviewed it. It is tuned: on sentences it had not seen, 38 of 48 orders were
  reached and 7 of 70 tricky ordinary sentences wrongly asked the model. It was then tuned on those too, so its later, better numbers are
  not a fair measure. Fresh sentences are needed.
- **The result card** was joined and tested; its code was read once, not reviewed hard. Its pictures were looked at only by its
  maker. lane-talk's drawing `glasses/several.js` is to become its picture.
- **60 orders:** nothing is written. The helper was stopped before it saved a file.

## Left, in this order
1. When `choose()` in `pick.mjs` fails, `assistant/index.mjs` falls through to an ordinary answer, which could claim
   that something was done. It should say that nothing was done. (Reported by the gate's helper; not reproduced.)
2. Speed: `usable()` in `assistant/apps.mjs` reads every app from disk about three times for each question. Keep the result in a
   `WeakMap` keyed by `may`. In a trial copy, typical time fell from 3.3 to 1.5 ms, with 30 own apps from 6.2 to 2.7.
3. Time Plan's lines `plan {text}` and `skip {text}` are too wide: "Plan a trip to Rome" and "Skip the introduction"
   start its box twice (about 150 ms). With a plan running it might even take them; not tried. Its `app.js` has 17 characters left.
4. Merge claude/lane-hears and claude/peaceful-gates-7kx47g when they are newer, then `node test/make-traditional.mjs`.
   On a conflict in a sentence people read, keep the shorter new one.
5. 60 or more real orders, English and Chinese, through the real bridge, each with a good, a clumsy and a lying stand-in for the model.
   Include the owner's own three: "Move my report to this afternoon and give me 25 minutes for it now." / "What did I promise Priya, and
   when do I see her next?" / "Open my push-up app and add ten." Write down what a person expects before running.
6. The simulator with the real bridge (`test/run-simulator-test.sh`).
7. Measure: `git checkout origin/claude/lane-instant -- test/measure` (never commit that folder); `node test/measure/all.mjs --save before.json`
   on the state before this lane, `--against before.json` after it, with nothing else running. Requests to the model must stay 1 for ordinary questions.
8. A hard review by someone who built none of it, then the fixes.
9. `cd bridge && npm ci && npm test`, whole.
10. `docs/lanes/assistant.md`: what a person can now say, what is left, what was not tried. Then a short message to the main chat.

## Run, and not run
- On the state of this commit: assistant (all files), did, hears, steps, first-screen, server and orders tests: 250 pass, 1 skipped.
  The skipped one needs lane-talk's `test/fixtures/talk.jsonl` or `CANUEVEN_TALK=<file>`. With that file the gate's helper saw 0 of its 720
  ordinary questions cost an extra request. Its 400 held lines were run once, and the results not compared with `want`.
- Just before the gate was finished: tools, app, scenes, connect, kept and taps tests, 282 pass. On the commit before (d9f92aa):
  glassapps and all showcase tests, 301 pass.
- **Not run since the core was written:** the whole `npm test`. `builder.test.mjs` last passed on an earlier commit; it takes about 130 s on a busy computer.
- **Not run at all:** GitHub's checks for this branch, the measuring of lane-instant, Windows, Mac, a real model, real services, real speech, real glasses.
- The card was in Even's simulator with ready-made cards, not with the real bridge, and not since timers are corrected through it.
- In `assistant-watched.test.mjs` the checks for the cloud and for the switches were seen to fail on broken code. The one for Work IQ was not,
  and its word comes from the stand-in for the model, not from the one for Work IQ.

## Known faults
- "The plant stands in water" still names an app called Water. "我昨天见了鬼一样" still asks the model. "Give Anna a point" is not reached.
- "Set a timer for ten minutes and add eggs to the pan" becomes a reminder at ten o'clock (`timers.mjs`).
- "What is my first meeting?" without a day is not understood (`connect.mjs`).
- "Stop everything" stops timers, not a focus session.
- A corrected sentence takes back the timers of the card before, not its list lines or changes in apps.
- `connect.js` outside a card counts its 600 ms from arrival, not from when the question is shown.
- With Work IQ on, "what do I have about X" is answered from own notes and apps, marked "(not from Work IQ)".
- The simulator showed 6 texts free for a tool on one page, not the 7 that `draw.js` and `scenes.test.mjs` say. The card keeps to 6.

## Agreements
- **From the owner, passed on by the main chat** (`docs/lanes/board.md`): one question may look everywhere, all on at first, with switches;
  notes may be read by a model on this computer. Deleting, sending, spending and changes in a service need the person's tap. Content goes to a cloud model
  only after its tick. Work IQ content stays with the local model and goes to no app.
- An app made by a model gets words only when the person names it in that sentence or it is on the display. Names are worked out from the person's
  own words, never from a model's choice. Each change in a service is shown in full, with a tap of its own.
- `did` is the one shape for several orders. Order of features: `surely`, builder, `several`, byName, ... kept, hears, lostReminder, `talk`,
  aboutStep, `assistant`, photo. `put(title, items, lang)` in `glasses/list.js` is lane-talk's, taken as it is.
- `about()` for an open app is `{ kind: 'app', app: '<app id>' }` (lane-hears).
- Do not tune on lines of `talk.jsonl` with `held: true`.
- **"Plan the next two hours around my meetings" stays unbuilt until the owner decides.** Design: the calendar is settled from the words alone;
  the app gets only busy times, no titles, places or people; without a calendar it says so. The price: Time Plan then counts as having looked at the calendar, so
  with "only over an encrypted connection" ticked the whole plan is hidden on plain Wi-Fi.

## For lane-hears
- "Note for my next meeting: ask about dates" and "Plan email ten minutes, then the report" fit no line: a colon or comma may not stand before
  or inside a gap. Tried before 3917d60, not since.
- A last "now" is dropped before matching, so "move the call to now" can be no app's line.
- `features/hears.mjs` ignores `less`, the mark for a line that takes something away and should wait for a tap.
- "Teach Tea Log to hear ..." is not understood. Faults in the `hears` of a new app may cost up to two rounds of repair.

## Words for docs/security.md
The main chat changes that file, together with the code. **Points 1, 2, 3 and 5 widen what a model may read: they need the owner's yes.**

1. Row "Notes, flash cards, talks, your own words": "No model gets the files." becomes "No cloud service gets them. When you ask what you have about something,
   a model reads the notes that fit, but only if it runs on this computer."
2. "No model gets the notes, cards, talks and own words that you kept. ..." becomes "**No model gets the cards, talks and own words that you kept.** CanUEven's own
   code finds your notes and papers. What fits your question is given to a model only when it runs on this same computer. Otherwise it is only shown to you."
3. After "what your connected services answer, but only after a tick under Connectors" add: "what your apps hold, and their names, when you ask about them, but only
   after a tick of its own under What the assistant may use. An app that looked at a service needs both ticks. An app that heard Work IQ, or was made with it on, is never included."
4. "For other questions, the model that answers your questions picks what to look up ..." becomes "For a question to one service, the model picks what to look up,
   from your words alone. When you ask what you have about something, CanUEven searches each service for your own words, and no model picks. Then the model reads what was
   found. If that is a cloud service, nothing that was found goes to it until you tick that under Connectors; without the tick, CanUEven shows you what it found where it can."
   (The rest stays.)
5. After "Looking something up needs your question." add: "One question can look in several services, your notes, papers and apps. Under What the assistant may use you
   switch off what it should leave alone: that is then not looked in and not changed for a question, also not through an app that works with it."
6. "Adding, changing, sending or deleting needs a tap for each single time" becomes "Adding, changing, sending or deleting in a service needs a tap for each single time",
   and after that sentence: "Two changes in one sentence are two questions."
7. "It is treated as material, not as an order: one question is one look-up, and nothing is called after it." becomes "It is treated as material, not as an order:
   what is looked up, and where, is settled from your words before anything is read. Each service is asked once, and nothing is called because of what was found."
8. "What is kept", a new row: "`kept/assistant.json` | What you switched off under What the assistant may use, and the cloud service you ticked there | You change a
   switch or the tick | What the assistant may use: switch it on again".
9. "What the apps for work keep", Next Meeting: add "The start times of up to 40 coming meetings, with a number for each name and no titles. A line you said for your next
   meeting, until that meeting is there". Meeting Pilot is not in that table: it now keeps points said beforehand, for a meeting begun within 12 hours.
