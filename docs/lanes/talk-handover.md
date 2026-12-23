# Handover: talk (branch claude/lane-talk), 2026-12-22

People do not learn commands, they talk. The rules are in `bridge/talk/`, a file for each area; how a rule works is at the top of `bridge/features/talk.mjs`. The job itself is on the board and in `docs/lanes/plans/one-breath.md` and `change-it.md`.

**The last commit is unfinished on purpose.** All eight areas are merged, but the last four (timer, list, apps, several wishes) were merged minutes before the handover. After that merge only talk, several, orders and tools were run (39 passed). `npm test` has not been run in full since this lane began.

## Done
- Rules for: the last answer (`answers`), steps, calendar, focus/captions/interpreter (`more`), timers (`timer`, `times`), lists (`list`, `on-list`, `things`), apps by name and sound (`apps`, `glassapps/heard-names.mjs`), filler words (`words`), several wishes (`two`).
- "Three" said in the evening is not three at night: the reply names both times (`features/hours.mjs`, `timers.mjs`). 开发一个手机应用大概要花多少钱 builds nothing.
- The seven faults of `docs/lanes/faults/talk.md` are repaired. builder-1, builder-2, tools-4, 6 and 7 are checked in `test/talk.test.mjs`, tools-2 and 5 in `test/tools.test.mjs`.
- "stop" / "never mind" with nothing on the display: a short OK. With an app being built it adds that this goes on.
- change-it: length changed from the start, less, the other one, undo (timer, list); add, take off, tick, swap (list).
- `glasses/several.js` with `severalScene`, `hand()` in `glasses/index.js`, `put()` in timer and list, `step()` in `glasses/connect.js`; checked in `test/several.test.mjs`.

## Half done
- **`several.js` is not connected.** `features/talk.mjs` still answers `{ reply, tool, also, under }`. To do: answer `{ kind: 'several', rows: [{ part, reply, tool, failed }] }` when every reply without a tool is one short line; keep `also`/`under` for longer ones. Remove what is left of `question` in talk.mjs, server.mjs and app.html.
- **Order of the areas.** `answers` is asked before `timer` and `steps`: with a timer on the display "no don't want it" does not stop it; with steps on the display it must answer null to "say that again", "enough", "never mind".
- `test/steps.test.mjs:181` expects `tools.about` to be null and now gets `{ last }`: that follows from `didLast`, so the check should look at `about?.kind`. Expected to fail until then.
- `server.mjs` takes "继续" and "keep going" as "more" before any rule: a paused timer does not go on.
- A sentence with a question for the AI in it ("set a timer and why is the sky blue") can lose the question, because one area then does its half. None of the parts may be done then: it needs a veto.
- Not built from change-it: "That can't be undone here" for other things; a reminder at an hour changed by its hour.
- `simplified()` in `features/said.mjs` lacks many Traditional characters; steps, timer, things and apps each carry a small list of their own. Better once, in said.mjs.

## Numbers so far
Working set: 800 sentences of four made-up people. Each area was measured alone, in its own copy, and tuned on these sentences, so expect less on new ones (about 70 to 85 % at first try).

| | before | after |
|---|---|---|
| answers | 30 of 120 | 118 of 120 |
| steps | 39 of 140 | 140 of 140 |
| calendar | 17 of 80 | 80 of 80 |
| focus, captions, interpreter | 2 of 60 | 58 of 60 |
| timers | 13 of 180 | 180 of 180 |
| lists | 0 of 120 | 118 of 120 |
| two wishes (all areas together) | 0 of 20 | 4 right, 13 half, 3 missed |
| apps | not reported: its helper was stopped | |

- All 800 before: 106 right. Held back (`"held":true` in `test/fixtures/talk.jsonl`, 400 sentences): 53 right before; **after: not measured, and nobody has tuned on them. Use them once, for the final number.**
- 720 ordinary questions: none was taken for an order with answers, steps, calendar and more merged. **Not run again since the last four areas came in: do that first.**

## Left, in this order
1. The 720 questions and the 800 sentences on this commit; the checks of steps, server, answers, connect, glassapps, builder, look, taps, app; then `npm test` in full.
2. The half done points above.
3. Checks from `docs/lanes/talk/examples/*.json` (`yes`: sentence, what is on the display, the plain words; `no`: must be left alone) and the 720 questions, quick ones, in `test/talk.test.mjs`; checks for undo and changes of timers and lists (none in `test/` yet).
4. The held-back sentences; the heard ones.
5. The simulator: rows, take back, "Do this?", then the app; change and undo.
6. `docs/lanes/talk.md` with the numbers, proposed words for README and docs/security.md, then the message to the main chat.

## Measuring: docs/lanes/talk/
Tools used for this work, not part of the product. The paths at the top of `t.sh` and in `trial.mjs` point to a folder that is gone: set them first. `trial.mjs` takes files of lines like those in `talk.jsonl`. `often.mjs` lifts the limit of 30 calendar calls a minute, for measuring only: without it right answers count as wrong. Judge faults known: "milk → oat milk" counts as wrong; a calendar answer that waits under an app is not seen. `heard.jsonl`: `spoken` is what a computer voice said with noise, `say` what the speech model wrote. The better model did all 780. The default one did 311 of 400 and 47 of 200, and none of the 180 questions: it was stopped for the handover. The sound itself is gone.

## Not tried
Real glasses, a real microphone, real people's voices (the people are played by a model, the voices are a computer's), the simulator, a browser, a real LM Studio.

## Agreements and open questions with other lanes
- Order of settling: rules, then the assistant, then an ordinary answer. Not sure: let it through.
- **Open, for the main chat:** lane-joined (session_01QPFq2JJUjPeuByFX7h44dB) reports that `surely`/`twoWishes` takes sentences that lane-assistant's `several` takes too. They propose that two orders are the assistant's, and ours only an order plus a question. The main chat had given two plain orders to this lane, and `two.mjs` and `several.js` are written for that. Not decided, not answered in substance.
- `hears.match()` runs an app's code: skip `f.name === 'hears'` where `kept` is skipped in `features/talk.mjs`. Not done yet. Order when joined: surely, builder, several, byName, ... kept, hears, lostReminder, talk, aboutStep, assistant, photo.
- Touched outside this lane's files: server.mjs, app.html, features/connect.mjs, features/basics.mjs, features/steps.mjs, features/languages.mjs, answers.mjs, glasses/connect.js (`step`), glasses/scenes.js (`severalScene`), and in the checks: two lines of server.test.mjs (a real question instead of "never mind"), orders.test.mjs ("stop" and "never mind" get an OK; a bare "three" in the afternoon is not the night).
- After a merge of the development branch: `node test/make-traditional.mjs`.
