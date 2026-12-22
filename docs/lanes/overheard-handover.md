# Lane overheard: handover

Branch `claude/lane-overheard`, plan `docs/lanes/plans/overheard.md`. Handed over in the middle of the work, because
the main chat asked for it. Nothing here is finished until the list under "Left" is done.

## Done

- **Computer:** `bridge/papers/overheard.mjs` decides whether a sentence may be shown; `find.mjs` only got extra options
  (`why, enough, most, more`), and the reviewer found 400 of 400 ordinary lookups unchanged. `bestPlaces` in
  `features/papers.mjs`. In `features/captions.mjs`: `captions-asked` and `captions-missed` bring `places`, new
  `captions-places` when the papers take longer than 300 ms. With Work IQ on, nothing out of a paper goes over plain Wi-Fi.
- **Glasses:** `glasses/captions.js`, and `askedScene` with what it uses in one marked block at the end of `glasses/scenes.js`.
- **After a hard review** by an agent that built none of it (its verdict on the first version: not ready; about 38 of some
  290 new questions brought up a wrong or misleading sentence):
  - stricter rules: what happened once, the other party, paid in or out, another rate, "without", a naming word that is missing
  - `glasses/display.js` forgets the words and pictures of a drawn screen when it goes (check in `drawn.test.mjs`, failed before)
  - "What did I miss?": question on one line, so more of the summary fits; a line that does not fit is marked "..."
  - a place whose sentence is not text is ignored, and a line break in a paper's name does no harm
- **Questions without a question mark:** the speech models often write none (121 of 122 English ones in the noisy room). They
  are now found (`asksAloud`), and talk in the same breath is cut off before the lookup (`coresOf`).
- **Sets** in `bridge/test/fixtures`: `overheard-tune` (200 questions, 100 with an answer), `overheard-held` (160, 80 with an
  answer), `overheard-review` (the reviewer's). `*-heard.json` have the forms of **SenseVoice only**, not of Whisper.

## Numbers (tuning set; the second set has not been run)

| | right | wrong | question alone |
|---|---|---|---|
| typed, 100 with an answer | 28 | 0 | 72 |
| SenseVoice, clean sound | 26 | 0 | 74 |
| SenseVoice, noisy room | 18 | 0 | 82 |

- 100 without an answer: nothing shown in any of the three forms.
- Paper with the answer taken away, 100 typed: nothing shown. Not measured with the heard forms.
- Reviewer's questions: two still bring up a sentence, 主管的試用期是多久？ (doubtful) and 國定假日幾點開放？ (arguably right).
  They are listed as `arguable` in the fixture. The rules were changed after seeing these questions, so this is no second set.
- All three rows were measured on the code of this commit.
- The plan hoped for 24 of 30 found. This is far below. Letting one telling word be enough for short sentences gave one more
  right and one wrong (t039), and was taken out again.

## Half done, and where

- **Whisper's forms:** stopped, and it writes only at the end, so nothing of it is saved. Scripts in
  `docs/lanes/overheard-tools/speech` (`run.sh`, `run-held.sh`; about 40 minutes a set). The voices, sounds and models lived
  in the old chat's scratch folder and are gone: Piper voices and a Python environment have to be set up again.
- **Trial as a wearer in the simulator:** stopped before its report. Pictures of the question, the other paper, an empty
  answer and a computer that is gone were taken; I did not look at them and they are not saved. Scripts in `overheard-tools/wearer`.
- **Numbers tests** in `overheard.test.mjs` cover the typed tuning set, the missing paper and the reviewer's questions. The
  heard forms and the second set have no test yet.
- The scripts in `overheard-tools` (`eval.mjs`, `without.mjs`, `why.mjs`, `lost.mjs`, `review/`) have paths of the old
  scratch folder in them. The folder is for the work only: take it out when the lane is finished.

## Left, in order

1. Merge `claude/peaceful-gates-7kx47g`: it has moved to `9c663df` and is **not** merged here (last merged: `75eaef8`).
   `scenes.js` may conflict at the marked block. Then `node test/make-traditional.mjs` in `bridge`.
   Then the three failing checks under "Messages that came at the end".
2. Tests for the heard forms of the tuning set; Whisper's forms, if they are to be made.
3. The simulator trial, and a second read of what changed after the review (nobody but the builder has read it).
4. Run the second set once, typed and heard, and report it as it comes. If a rule changes after that, say so.
5. `npm ci && npm test` in `bridge`, and the lines for Windows, macOS and Node 20.17 to 26.
6. `docs/lanes/overheard.md` with the numbers, what is left and what was not tried, then a message to the main chat.

## Run and not run

- Run on this commit's code: `captions`, `overheard` and `drawn` tests, all pass. `scenes` and `screens` passed just before the
  last edits, which were to `test/captions.test.mjs` only.
- **Not run on this state:** the whole `npm test`, `papers`, `server` and the other files; Windows, macOS, other Node versions.
  The reviewer ran the earlier version on Node 20.17. GitHub runs checks for pull requests, and this lane opens none.
- Never tried: real glasses, a real meeting, a real microphone.

## Agreements

- From the brief: push only to `claude/lane-overheard`; no pull request, version change, CHANGELOG or real keys. The brief gave
  the two closing lines of the commit messages. README.md and docs/security.md belong to the main chat: words go into the report.
- From the brief: a weak match shows only the question; the microphone listens no longer than before; nothing is saved.
- `overheard-held.json` was kept unread by the one who tunes, and so were its results. Its SenseVoice forms were saved unread too.
- From the main chat: on a conflict in a sentence people read, keep the shorter new one. The owner decided on a later Settings list
  "What the assistant may use": `bestPlaces` has to respect its switch for papers once it exists.

## For the main chat

- Proposed for docs/security.md: "After your tap, the question that was heard is looked for in your own papers, on this computer
  and without a model."
- Proposed for README, "What was tested": made-up questions over made-up papers, spoken by a synthetic voice; no real meeting,
  microphone or glasses.
- **Suspected fault outside this lane, reported by a helper and not checked by me:** on a fresh start Whisper came without its
  `generation_config.json`; the app said it was ready and wrote "Commission" for nearly every recording. With the file it was
  right. `whisperFiles()` in `server.mjs` would notice, but is only asked when loading fails.
- Reviewer: 40 long papers held the server up for 386 ms at the first opening and 271 ms after. Not changed.

## Messages that came at the end (read after the handover, nothing of it done)

- **Three checks fail on this branch,** found by the joining team on `e6ac212` and seen again on `4b15466`: in
  `test/voice.test.mjs` "every bottom line has one style" ("Swipe: move   Tap: back": tap stands first) and "the same touch for
  the same thing has the same words" ("Tap: back   Swipe up: all words"); in `test/first-screen.test.mjs` "the touches have the
  words of menu.js" ("Up: all words"). Use the words of `glasses/menu.js`; add one to that check's list only if this tool alone needs it.
- **Proof that words stay where they belong:** the main chat asks to use `test/fixtures/watch.mjs` from `claude/lane-promises`
  (`bebbaa2`, with `watch-hook.mjs` and `marks.mjs`, all three unchanged) for what is overheard and for the sentence shown.
- **Papers switched off:** the joining team wants to have `bestPlaces()` ask `mayUse(folder)('own:papers')` from
  `assistant/allowed.mjs` when lane-assistant is in, and does it at the join unless this lane objects.
- `docs/lanes/overheard.md`, with the words for docs/security.md, and green full checks are the joining team's sign that this lane is finished.
