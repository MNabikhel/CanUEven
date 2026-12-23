# lane-shapes: report (2026-12-22)

## What a person can do now
Ask how something works or forms, for its history, stages or life cycle, in English or Chinese
("How does rain form?", "柏林的历史"), or say "draw that" after an answer. The answer grows as a picture
of three to seven stations: a row of signs, a line of years, or a circle. Swipe moves, the last swipe
shows all of it, tap asks about the station in view, "close the picture" closes it. A reply that is no
picture is shown as ordinary words. Health, medicine, emergencies and one's own things stay words.

## Done since the handover
- Looked at again by a helper who built none of it, who also drove it as a wearer with a stand-in
  model. Six faults, all repaired, with checks: a new question waited for a growing picture; a last
  sentence ending in "..." lost its station; Chinese words before a colon were read as headings; two
  real stations were dropped as chatter; some health and emergency words still drew; "close" and
  "repeat" went to the model. The repairs themselves were read by nobody else.
- Even's simulator, with a stand-in model and a computer voice: all three shapes, growing, swipes, the
  whole view, a reply cut off at its longest length, a question asked while the picture grew.
- docs/glasses.md and docs/tested.md have their lines.

## The look, made to read at a glance
The station you are at is now nearly twice the size of the others, the arrow out of it is lit, the
other arrows are faint, and a history's line is filled up to the year you are at.

![before and after](shapes-pics/before-after.png)

Before on the left, after on the right. Painted from the glasses' drawing code in Chromium, with a
plain font for the display's words. The new look was also seen in Even's simulator, never on glasses:
how faint the faint arrows are on real lenses is not known.

## Checked
Full `npm test` on Linux, Node 22: 1719 pass, 0 fail, 3 skipped.

## Left
- An English picture for a Chinese question is not noticed. A list of tips is drawn as steps. A model
  that copies the example back is believed. Stations saying "up" or "down" show a dot, not an arrow.
- For lane-repair-answers: a reply stream that ends with neither "finish_reason" nor [DONE] is taken
  as whole (lib.mjs). For a picture that looks like a shorter picture, not a broken one.

## Not tried
Real glasses, LM Studio, a cloud model, Windows, macOS, Node 26, Chinese in the simulator, a larger
local model. A small one (Qwen2.5 1.5B) was tried before the last repairs: pictures every time, facts
often wrong.

## Touched outside its own files
`server.mjs` (COMES_BACK, show, keepInTalk, comesNext, "shorter" over a picture, `ranOut` on
`ctx.write`), `features/index.mjs`, `features/drawn.mjs` (exports SOMEBODY), `glasses/index.js`,
`glasses/paint.js`, `glasses/sayings.js`, `package.json`.

## Contracts others need
- A feature may have `comesNext(text, about)`: a new question came in.
- `ctx.keepInTalk(...)` returns a function that replaces the answer's words while they are written.
- `ctx.write({ show, ranOut })`: `ranOut()` is called when the longest length cut the reply off.
- A drawn screen is drawn again only when its `words` change.

## Words proposed
README.md: "Ask how something works, how it forms, or for its history, and the answer grows as a small
picture. Swipe to move, tap to ask about the part you are looking at. The AI writes it, so it can be
wrong."
docs/security.md: nothing new. The question goes to the model that would have answered it anyway;
nothing is looked up or saved.
