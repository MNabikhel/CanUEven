# Lane "instant": report

Branch `claude/lane-instant`. The handover (`instant-handover.md`) is from an earlier point; this file replaces it.

## What a person notices

- **A spoken question is answered sooner.** The standard speech model read each question twice; now once. A short question is heard
  in about 1.1 to 1.5 s instead of 2.1 to 2.5 s, with the same text, language and certainty as before.
- **The first words appear sooner** once the model starts to answer: they no longer wait for the "Thinking" sign.
- **Some screens need fewer pictures** (timer, list of apps, going back).
- **Pages open faster:** scripts go out packed. The browser keeps none of them.
- **A repair or an update is much quicker:** whole parts are used again, compared by content, and only the rest is fetched.
- **A first start writes 145 MB less** (a browser runtime that nothing loads is left out; `DEPS` 5).
- The start window's download lines are in Chinese on a Chinese computer, and the start files say more when something fails.

## Before and after

One Linux cloud computer, stand-in model (first word after 0.35 s), stand-in way to the glasses (40 ms a call + 30 kB/s), one
measurement at a time. `node test/measure/all.mjs`. "Before" is the development branch at f871a62, which already has the start work.

| ms (bytes) | Before | After |
|---|---|---|
| Last spoken word to first word of the answer | 3939 | 2386 |
| Hearing | 2796 | 1526 |
| Model's first word to the display | 407 | 77 |
| Timer asked for: all there | 562 (7525 B) | 431 (5154 B) |
| List of apps asked for: all there | 410 (5835 B) | 288 (3464 B) |
| Back to the first screen: all there | 558 (10050 B) | 521 (9147 B) |
| Start until all ready | 2943 | 2562 |
| Phone page ready | 1030 | 1076 |
| App opened, app tapped, list swiped | 792, 488, 294 | 794, 480, 291 |

Start files, on this computer: repair from about 9 s (a full fetch) to 3 to 5 s, update with unchanged parts to about 1 s.
Windows and Mac are measured by the main chat.

## What each gain costs

- A list of the parts now notes each file's content (about 0.4 s once here, not measured on Windows).
- A copy installed by an earlier version has no such notes: its next fetch is a full one.
- Hearing uses two inner parts of the pinned speech library 4.3.2. A new version of the library needs `test/measure/hearing-same.mjs` again.
- A file of the right size with wrong bytes, with nothing else damaged, is still not noticed (as before).

## Checked

Full `npm test` on Linux with the development branch merged. `test/real-start.mjs` on Linux. A second worker reviewed the hearing,
first-word, picture and page changes and tried them with the real speech model, both pages in Chromium and Even's simulator: no fault from
this branch. Two repairs, two updates and one of each at once left every file identical.

## Not tried

Real glasses, a phone or the Even app, LM Studio, a human voice, the other speech models for timing, Windows and Mac by this lane,
ARM processors. The display now does not send a text that lies wholly behind a picture: this relies on black in a picture hiding it, which
holds in the simulator; on real glasses nobody has looked.

## Tried and not kept

Brotli instead of gzip; other thread counts for the speech models; choosing the four pictures to fit what is painted; writing strokes in
more pieces; an engine compiled ahead for the locked boxes; asking LM Studio for its models less often. Letting the browser keep scripts
was built and taken out again (the address holds the bridge key, and the owner has not decided it).

## Left

- While the speech model loads or hears, the bridge answers nobody (read in the code).
- About 290 ms extra on the first question after a start. Opening a locked box takes about 120 ms.
- Memory 1.1 GB at rest; suspected: an earlier speech model stays in memory after a change in Settings.
- A first start on Windows: most files written are still the two libraries (`@anthropic-ai/sdk` 4,000 files, `onnxruntime-node` with every
  system's programs). Fetching the first only when Claude is chosen, or calling Claude without it, would be the next step.

## Found, not this lane's

- `test/run-simulator-test.sh` step 6 expects a double tap on an answer to close the app; it goes back to the first screen now.
- A double tap can be ignored on a slow link while the answer is still being drawn (the same on the development branch).

## Words for README.md (the main chat's)

- Table of files: `pages.mjs` | Sends the two pages and their scripts, packed.
- "What was tested": the speed of hearing and of the display was measured with stand-ins on one Linux computer, not on glasses.

Nothing for `docs/security.md`: no promise changes.
