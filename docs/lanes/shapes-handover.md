# lane-shapes: handover (2026-12-22)

Branch `claude/lane-shapes`. Plan: `docs/lanes/plans/shapes.md`. `claude/peaceful-gates-7kx47g` is merged up to 3afe1a6.

## Done
- "How does rain form?", "history of Berlin", "stages of ...", "life cycle of ...", "draw that" and the Chinese forms open a picture that
  grows: a chain, a line of years, or a circle. `bridge/features/shape.mjs` (who takes a sentence, the prompt, reading, the job),
  `bridge/glasses/shape.js` (the screen), `bridge/glasses/signs.js` (more signs), `bridge/test/shape.test.mjs`,
  `bridge/test/fixtures/shape-questions.json` (80 to draw, 80 that stay words).
- A reply that is no picture becomes ordinary words; nothing usable: the question is asked once more in the ordinary way.
- Repaired after a hard review by a helper who built none of it: another question no longer waits for a picture (it did, up to 30 s),
  the picture has its place in the conversation from when it opens, a misheard one goes, a closed one stays, a broken-off one says so,
  "forget everything" ends one that has not opened yet, "shorter" and "continue" over a picture are about the picture.
- Of the 80 to draw, 5 stay ordinary answers; they are listed in the check. Health, medicine, drugs and one's own things stay words.

## Checked, and with what
- Full `npm test` in three parts on Linux, Node 22, on this code: 1715 pass, 0 fail. The shape checks passed on Node 20.17.0 on an earlier version.
- Helpers in the place of a model. A good one: 76 replies, 74 came through whole; what was lost is repaired, but not counted again.
  A clumsy one: 76 replies, now 60 pictures, 12 in their own words, 4 by the second question (5 of the 76 were forced through,
  because the app would not have drawn them).
- A small real model (Qwen2.5 1.5B, 4-bit, 3 processor threads, not LM Studio): 24 of 24 questions became a picture, open after about
  3.5 to 6 s, whole after 5.5 to 15 s. Its facts were often wrong (dates of the war, for example). That was before the later repairs of reading.
- Even's simulator, on commit 14c5833 only: every shape opened, moved and closed. It showed that the picture did not grow and that a
  broken-off one looked whole. Both are repaired and have checks, but were not tried in the simulator again.
- The newest pictures were painted in Chromium and looked at (16 cases): nothing touches.

## Half done
- Docs: nothing is written yet in `docs/glasses.md` (a row in the table) and `docs/tested.md`; `docs/lanes/shapes.md` (the final report) is missing.

## Left, in order
1. Try the current code in the simulator again, above all growing, a broken-off picture, and a question asked while a picture is written.
2. Look at the whole change once more: the repairs after the review were read by nobody else.
3. Small faults known and left: an English picture for a Chinese question is not noticed; a list of tips (speed, range, security) is drawn as
   steps; a model that copies the example back is believed; one sign for "up" and "down" is gone, such stations show a dot.
4. Write the docs above, merge the newest `claude/peaceful-gates-7kx47g`, run everything, report to the main chat.

## Not run
- Qwen3 4B: started, stopped for this handover, no result. Windows and macOS. Node 26. Real glasses, LM Studio, a cloud model, speech.
- GitHub's checks for this branch were not looked at.

## Agreements others need
- `features/index.mjs`: a feature may have `comesNext(text, about)`: a new question came in, end what still writes for an earlier one.
- `ctx.keepInTalk(...)` answers a function that puts more words in the answer's place while it is being written.
- `ctx.write({ show })` may be a function that says which words may be shown meanwhile.
- A drawn screen is drawn again only when its words change (`glasses/index.js`, `show`): put what changes into `words` too.
- "By the AI, can be wrong" stands on every station. Light 4 for what is not current, as in the design.

## Touched outside its own files, in small places
`server.mjs` (COMES_BACK, show, keepInTalk, comesNext, "shorter" over a picture), `features/index.mjs`, `features/drawn.mjs` (exports SOMEBODY),
`glasses/index.js`, `glasses/paint.js` (finds the new signs), `glasses/sayings.js`, `package.json` (the check in `npm test`).

## Words proposed for README.md
"Ask how something works, how it forms, or for its history, and the answer grows as a small picture. Swipe to move, tap to ask about the
part you are looking at. The AI writes it, so it can be wrong."

The helpers' scripts, replies and simulator runs were in the old chat's temporary folder and are gone with it. The checks hold the cases that mattered.
