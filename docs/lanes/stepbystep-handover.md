# Lane stepbystep: handover

Branch `claude/lane-stepbystep`, begun from `claude/peaceful-gates-7kx47g` at 7239fad.
**The app does not start on this commit**: `bridge/features/walk.mjs` imports `bridge/papers/cut.mjs`, and
that file was never written. Do not merge before it is there and the checks pass.

The task has two pieces, one after the other, each committed and pushed:

1. "Walk me through closing the shop" / "带我一步一步做打烊检查": the wearer's own paper or kept note, one step at a
   time in the steps tool, word for word, with "from: closing.docx".
2. "What time is it in Tokyo?": bands of day and night for here and at most three cities, now marked on all of
   them, a swipe slides an hour. "When is it morning in New York?". The answer in words stays.

## State

| What | Where | State |
|---|---|---|
| Asking for a walk, finding the paper or note and its part, screens, the place, the passage | `features/walk.mjs` | written, never run |
| Finding where the steps begin | `papers/cut.mjs`, `test/cut.test.mjs` | **not begun**, contract below |
| Made-up papers: 40 in `PAPERS`, 32 sentences in `NOT_WALKS` | `test/fixtures/instructions.mjs` | done; its own order check passed |
| Checks for the walk | `test/walk.test.mjs` | written, never run |
| Questions about a step, steps up to 99 | `features/steps.mjs` | written, never run |
| Lookup in one paper by rules, two exports | `features/papers.mjs` (`textOf`, `inSimplified`, `placesIn`) | written, never run |
| `walk` in the list, before `steps` | `features/index.mjs` | written |
| Steps of a walk on the glasses | `glasses/steps.js`, `stepScene` in `glasses/scenes.js` | written, never run |
| "I cannot tell where each step begins" above a passage | `glasses/papers.js` (`note`) | written, never run |
| Drawing and swipes of the bands | `glasses/zones.js` | first version, never run, nobody has seen a picture of it |
| Sentences, moments and tool of the bands | `features/sure/bands.mjs`, `test/zones.test.mjs` | **not begun** |
| Bands wired in | `glasses/index.js`, `features/sure.mjs` | **not begun** |

(All paths are under `bridge/`.)

## What was run

- `npm ci`, and the full `npm test` on the untouched base: 1685 checks, 1682 passed, none failed, 3 skipped.
- `node --check` on `walk.mjs`, `steps.mjs`, `glasses/steps.js`, `glasses/zones.js`, `test/walk.test.mjs`: they parse. That is all.
- Not run: every check on the new code, the simulator, a browser, a real model, real glasses, a real .docx.

## Contract of papers/cut.mjs (walk.mjs is written against it)

Pure, no AI, no network. Offsets count in the text of the paper.

- `sectionsOf(text)` -> `[{ head, from, to, open }]`. First the whole paper (`head: ''`), then one for each heading,
  from the heading's first character to where its section ends (numbered 1 / 1.1: the next of the same or a higher
  level; others: the next heading). `open: true`: the end cannot be known.
- `cutSteps(text, { from, to })` -> `{ how, sure, title, before, steps, after }`.
  `how`: numbered, bullets, headings, lines, then, or ''. `steps`: `[{ text, n, mark, repeats }]`, n counts from 1.
  `mark` is taken off the text only when it says the same as n or is only a bullet; another number of the paper's
  own ("4." as the first, a gap) stays in `text`. Sub-lines stay in `text` on lines of their own.
  `repeats`: '' or the warning that is also shown with the step before.
- `unitsOf(text, { from, to })` -> `[{ from, to }]`: lines, long ones by sentence.
- `cutAt(text, { from, to }, starts)` -> the shape of `cutSteps`, `how: 'model'`; anything invalid -> null.

To be held by a check on every made-up paper and on random mixes: title + before + steps (with mark, without
repeats) + after, without spaces, are the section's own characters in order.

- Lists in the marks "1.", "Step 1", 第一步, 一、; bullets and checkboxes; headings as steps when there is no list;
  short plain lines that say what to do; prose with first/then/next/finally, 先/然后/接着/最后, also inside one spoken sentence.
- "You need" lists and introductions go to `before`. A list may run over a page break.
- A warning on a line of its own is never a step. It stands with the nearer step; when both are equally near, with
  the step before and again with the next.
- "10. minutes", "2.5 bar", a date and the clause of a contract make no step. A contract, a story or a mixed text: `sure: false`.
  In doubt `sure` is false.
- Only expressions that stay fast: a paper can have 2,000,000 characters.
- `isHeading` and `ITEM` in `papers/find.mjs` may be exported for it.

The made-up papers were written without seeing any cutter. Doubtful in them: "Alarm code: 4471" goes with "Set the alarm";
1.1 and 1.2 of the pool list stay under 1; the opening words of a spoken note ("to close the shop") are not in its first step;
the roof garden is advice, so no steps.

## What walk.mjs does

- A walk asked for anew begins at the beginning. "Where was I?" and "continue with my closing checklist" go on.
- Two papers that fit equally well: it asks which. "My ... checklist" that is nowhere: it says so and makes nothing
  up. Anything else that no paper fits goes on to the steps the AI writes, as before.
- The place is kept in memory as numbers and a print of the text, never as words. The paper is read again each time;
  one that was deleted or changed is not gone on with. "Forget everything" clears the places.
- Only a model on this very computer (`modelIsHere`) may read the text, and it may only answer with line numbers.
  With any other model the paper is looked through by rules, and a question it does not answer goes the
  ordinary way without a word of the paper. Answers about a step are marked as the AI's.
- Notes that may only be shown over an encrypted connection stay so.
- A long step takes several screens ("1/2", "Down: rest of it"); its timer is offered on the last one.

Look at these first when it runs: `noOf` and `placeOf` in `glasses/steps.js` for the screens before and after the
steps, and the first screen of an urgent walk, which has no list of what is needed.

## What zones.js expects from the computer

`{ kind: 'zones', lang, now, at, reach: [from, to], places: [{ name, here, clocks: [[from, minutes ahead of UTC], ...] }], head, answer }`,
times in ms. `at` is left out for now; `head` and `answer` are the first words, until a swipe. The page never uses
the phone's own time zone data. Fair hours for a call: 8 in the morning to 9 in the evening on every clock.

Decided for `bands.mjs`: all from the computer's time zone data, with `reliable()` in `features/sure/times.mjs` in
force; at most three cities, more is said; an unknown city, or one that means two things, is said and never replaced;
"What is a good time to call Tokyo?" is answered too; the words in `test/sure.test.mjs` stay as they are. Checks use
fixed moments and long-settled rules, because older Node versions carry older zone data.

## Left, in order

1. Write `papers/cut.mjs` and `test/cut.test.mjs`; run them on the made-up papers.
2. Run `test/walk.test.mjs`, then steps, scenes, papers, tools; mend. Add `cut` and `walk` to the "test" line of `bridge/package.json`.
3. Compare with the ordinary questions of `claude/lane-talk` (`bridge/test/fixtures/talk.jsonl`, `"s": "question"`). `walk.test.mjs`
   reads that file only when it is in this branch.
4. Try a real .docx through My things. `node test/make-traditional.mjs`. Commit and push piece 1.
5. Bands: `features/sure/bands.mjs`, the places in `sure.mjs` and `glasses/index.js`, `test/zones.test.mjs`, pictures looked at. Commit and push piece 2.
6. A try as a wearer for each piece in the simulator, and a hard review by someone who built none of it.
7. Merge the newest development branch, `npm test` in full, then `docs/lanes/stepbystep.md`: what a person can say, what
   is left, what was not tried, and proposed words for README.md and docs/security.md.

## Agreements with other lanes

- README.md and docs/security.md belong to the main chat: only proposed words, in the report.
- d-lens changes how `glasses/steps.js` is drawn: changes there stay small.
- lane-talk (`features/talk.mjs`), lane-assistant and lane-overheard change places near ours in `papers.mjs` and
  `scenes.js`. Nothing was arranged with them beyond keeping our changes there small.
- No pull request, no version change, no CHANGELOG entry from this lane.
