# Lane "instant": handover

Branch `claude/lane-instant`, from the development branch at e0c6e9e. **Not ready to merge:
10 of 1691 checks fail** (full run, Linux, 288 s; 1678 pass, 3 skipped). All helpers have stopped.
The final report `docs/lanes/instant.md` is not written yet.

The job: everything feels instant. Measure, repair what a person really waits for, measure again.
Checks hold the behaviour, not a time. Nothing keeps sound, questions or answers longer than now,
nothing is sent before the person has finished, and the microphone is never on without the display
saying so.

## How to measure

One measurement at a time, with nothing else running.
`node test/measure/all.mjs` (about a minute) gives one table; `--save f` and `--against f` compare.
`ask.mjs`, `answer.mjs`, `touches.mjs`, `calls.mjs`, `pages.mjs`, `start.mjs`, `idle.mjs` do one area each.
Spoken questions need `espeak-ng` and `ffmpeg`. `MEASURE_MODELS` names a folder with the speech models.
The model is a stand-in, and the way to the glasses is a guess (40 ms a call + 30 kB/s).

"Before" on 27f064e, in ms:

| What | Before |
|---|---|
| Page answers / all ready after a start | 199 / 2174 |
| Phone page ready | 1009 |
| Hearing, standard model | 2501 |
| Way to the model | 72 |
| Model's first word to the display | 408 |
| Last spoken word to first word of the answer | 3776 |
| Back to first screen: first change / all there | 74 / 531 (9511 B) |
| Timer | 74 / 540 (7525 B) |
| Score opened | 73 / 792 (14692 B) |
| Score tapped | 50 / 482 (7817 B) |
| List asked | 72 / 408 (5835 B) |
| List swiped | 50 / 290 (2377 B) |

There is no "after" on this base yet. The "after" numbers below are from the older base 4f31a8d.

## Half done: one commit for each part, so each can be undone alone

1. **Hearing, 47d5d13** (`bridge/server.mjs`: `whisper`, `readOnce`, `withNames`, `languageGuess`; `bridge/lib.mjs`: `whisperFeatures`).
   The first half of the standard model ran twice for each question and now runs once.
   - Questions of 0.9 to 5 s: 1866-2405 ms before, 882-1401 ms after. English only: 1427 to 1334. 12 s: 2908 to 1897. Over 30 s: no gain. One run each, always the old version first.
   - 33 recordings of a computer voice gave the same text, language and certainty. In 10 short ones (up to 2.3 s) the numbers the model reads differ very slightly.
   - It uses two inner parts of the pinned library 4.3.2.
   - Not compared: silence, noise, German, French, Chinese only, real voices.
2. **First word of an answer, fc526a4** (`bridge/app.html`, the sending part; `overtake`, `HEARD_MS`, `onLens.tool`).
   The first words no longer wait for the Thinking sign.
   - Model's first word to the display: typed 389 to 71 ms, spoken 441 to 72 ms. End of a typed answer: 45 to 60 ms, a little worse.
   - No checks written. Another team is rebuilding this page; a conflict in `draw` was settled by hand and should be read again.
3. **Pictures, b759f74** (`bridge/glasses/display.js`). A text wholly behind a picture is not sent, and large words go first.
   - Effect not measured. Its three new checks pass, but were not shown to fail without the change.
   - It relies on black hiding the text behind it. Look at that in Even's simulator.
4. **Pages, 320aeab** (`bridge/pages.mjs`, `bridge/server.mjs`). Scripts go out packed and are kept by version.
   - Phone page, first time: 1356 to 1082-1164 ms, 700 to 273 kB. Again: 1133 to 783-800 ms, 35 kB.
   - Naming the scripts ahead is not proven to help. Try `MEASURE_LATENCY=80` with and without it, and take it out if it does not.
   - **For the owner to decide before a merge:** the browser then keeps public script files under an address that contains the bridge key; today it keeps nothing. To undo only this, replace `mine ? KEEP : {}` with `{}` in `pages.mjs` (opening again then takes about 1050 ms).
   - README's table of files does not name `pages.mjs` yet.

Measuring tools never run in their present form: `screen.mjs` (needs `onAnswer` and `until` in `rig.mjs`),
`warm.mjs`, `day.mjs` (never finished a proper run), `hearing-same.mjs`, `hearing-better.mjs`,
`hearing-features.mjs`, `calls.mjs`, and `idle.mjs` with its new 25 s wait.

## Checks that fail

- `speech.test.mjs` 242, `captions.test.mjs` 408, `hearing.test.mjs` 441, 451, 486, 503, 523. Expected from part 1: the stand-in `test/fixtures/fake-transformers.mjs` lacks the new calls. Not looked into one by one.
- `server.test.mjs` 175: a new check of part 4, on its first run. Check or code may be wrong.
- `app.test.mjs` 1722 and `taps.test.mjs` 419: cause unknown, part 2 suspected. The full checks were never run on 27f064e without our changes, so run these two there first.

## Left, in order

1. **Hearing** (most to win). Let `whisperFeatures` work out at least 800 frames, and see with `hearing-features.mjs` and `hearing-same.mjs` that short recordings match exactly. If not, drop that piece and keep the single reading. Teach the stand-in the new calls. Check to write: one reading for each question, also with two languages and with My words.
2. **First word.** Find the two failures above. Checks to write: first words before a further sign; an unsent sign is dropped; a tool right after the question draws no question text; the last screen is always the newest; "Listening" stays while the microphone is on.
3. **First start on Windows.** Nothing changed yet, `windows-start.bat` included. The main chat wants this pushed by itself once `real-start.mjs` passes on Linux, and then runs it on Windows and Mac.
   - Count on Linux: 8,595 files made, 639 MB written, 39,700 looks at files, 22,900 calls to make folders, 7 s. That the many small files are what is slow on Windows is not proven.
   - Repair (`fetchAgain` in `parts.mjs`) fetches everything for one damaged file. Fetch only the damaged parts, put each file in place by one rename, and fall back to the full fetch. It must still find files of the right size with wrong content.
   - Update (`partsNeeded` in `update.mjs`) skips the parts when only the version differs, but any other change in the lock's root entry fetches all. `real-start.mjs` uses that, so its "update" time is a full fetch.
   - A separate commit, to take or leave: leave out `onnxruntime-web` (704 files, 145 MB, seems unused) and fetch `@anthropic-ai/sdk` (4,004 files) only when Claude is chosen. That changes what works offline.
4. **Pages.** Repair the failing check, show the checks fail without the change, open both pages in a real browser.
5. **Pictures.** Measure with `calls.mjs`, then `touches.mjs`.
6. **Start.** While the speech model loads or hears, the bridge answers nobody (read in the code). `health()` asks LM Studio before it starts the speech model, and `start.mjs` can wait 2.5 s for a silent LM Studio. The standard model's warm-up takes 1100-1400 ms; it also finds a model that cannot run, and that must stay.
7. **Apps.** Opening a locked box takes 110-130 ms; one kept ready, empty and used once, might take about 15 (an estimate). Day Board and Next Meeting send 9 pictures; Day Board because its waiting screen is replaced at once (`runner.mjs`, `open`). Finding an app among 60 takes 0.1-1.4 ms: nothing to do.
8. **Idle and memory.** The bridge at rest uses about 0.8 s of processor time an hour and 1080-1150 MB. Suspected, not proven: after a change of speech model in Settings the old one stays in memory (`speechModels`).
9. **First question after a start** costs about 290 ms more (recognisers 151, Chinese converter 136).
10. Merge the newest development branch, run `node test/make-traditional.mjs` in `bridge/`, measure all again alone, run `npm ci && npm test`, look in Even's simulator, have it read by someone who did not write it, write `instant.md`, tell the main chat.

## Tried and not kept

- Brotli instead of gzip: little smaller. Other thread counts for both speech models: no better.
- Choosing the four pictures to fit what is painted: 98 pictures became 92 on 30 screens, for more code and a flicker.
- Writing strokes in more pieces: slower. The Thinking sign in two: saves 1 kB every 2 s but costs a call.
- An engine compiled ahead for the locked boxes: 58-62 ms against 61-74.
- Asking LM Studio for its models less often: 1.3-3.9 ms with the stand-in, not worth it.

## For the teams that own the screens (found, not repaired)

- First screen: "10:42" spills 5 dots into a second picture; slightly smaller digits save a call.
- First example line (y 136) crosses the cut at y 144 and costs two extra pictures; 8 dots higher avoids it.
- Timer: a tap to pause seems to build a new page, because the digits change width.
- Talk: the time's text box sticks out 8 dots past its picture, so it is sent on each change.
- Spin It sends 40 pictures (170 kB) in 8.3 s.
- The minute change is sent also while the glasses are in their case. Do not stop it when the app is merely in the background.
- `panel.js` asks the computer every 3 and 6 s also while hidden; in Settings LM Studio gets 1800 requests an hour.

## Agreements

- Push only to `claude/lane-instant`; no pull request, version or CHANGELOG change.
- Do not repair the computer's screens, the phone page or the glasses' drawing; report with numbers. Part 2 touches the sending part of `app.html`: tell the main chat when it is ready.
- `fetch-parts.mjs`, `parts.mjs`, `update.mjs` and the start files are this lane's until the first-start work is done. lane-firstday changes words and steps around them and is told to come here first. Tell the main chat when they are free.
- `bridge/assistant/*` adds a step before the answer. Its progress notes must not go out as `answer`: that counts as the first word and ends "Thinking".
- `docs/lanes/plans/instant.md` belongs to another lane.

## Not run, not known

`real-start.mjs` and Even's simulator were not run. Nothing was tried on Windows, a Mac, a phone, with
LM Studio or on real glasses. The real speed of the way to the glasses is not known.
