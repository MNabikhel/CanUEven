# Lane wishes: handover, 2026-12-22

Branch `claude/lane-wishes`, unfinished. The job: whoever says a wish gets an app that is good the
first time. No key and no real model: helpers play the model, other helpers judge the apps.

## Done, and committed

- **The five faults of `docs/lanes/faults/wishes.md`** (builder-3 to builder-7), each with a check that
  failed before the repair: `builder/check.mjs`, `builder/maker.mjs`, `glassapps/store.mjs`,
  `server.mjs`; checks in `test/builder.test.mjs`, `test/lmstudio.test.mjs`, `test/cloud.test.mjs`.
- **`g.parts(said)`** for apps, in `glassapps/spoken.mjs`:
  `{ words, numbers, units, money, minutes, times, instead }`, English and Chinese.
- **A few words of `g.show` are drawn large** in an app that draws (`fewWords` in `glassapps/picture.mjs`),
  and a long text with `room` shrinks a little before it is cut (`glasses/paint.js`).
- **The instructions** in `builder/prompt.mjs` are written anew in short parts (screen, touches, speaking,
  what stays, time, connectors): undo for every stray touch, corrections, long names, the next day.
- **A fourth example, Wine Points**, in `builder/examples.md`: it listens, corrects and undoes. A model on
  this computer gets one example: Wine Points for a wish to tell or note something, else Tea Timer
  (`instructions({ short, wish })`). Its instructions are 23,700 to 25,000 characters (24,400 before).

## Numbers before the changes

Counted by the judging helpers. h08 and h11 are left out: they fit the five kinds made without a model.

| Helper stood in for | Wishes | Good | Serious faults | Small faults |
| --- | --- | --- | --- | --- |
| a strong model, w | 40 | 37 | 4 | 50 |
| a strong model, h (set aside) | 18 | 18 | 0 | 25 |
| a strong model, n (harder; 11 of 16 judged) | 11 | 10 | 1 | 20 |
| a small model, w and h | 30 | 7 | 43 | 54 |

**There are no numbers after the changes.** That round was stopped before its first answer, so it is not
known whether the new instructions help.

What small models got wrong most: spoken amounts misread, a wrong entry that cannot be corrected or
removed, one stray touch that loses what was there, long words cut with no way to read the rest.

## Left, in order

1. Run the whole suite. Merge the newest `claude/peaceful-gates-7kx47g` (3 commits were waiting), then
   `node test/make-traditional.mjs`.
2. The round after the changes, with new helpers: small on the 30 ids of `results/before-sa.json`, strong on
   n, h and w02 to w40 (even numbers). Judge n06 to n10 of the old code too, or leave them out on both sides.
3. Compare, mend what still goes wrong, and measure again. The single faults of h and n were kept
   unread so that nothing is tuned on them: use `sum.mjs`, which shows words only for w.
4. Count whether models do each action in one named function (lane-assistant asked).
5. Write `docs/lanes/wishes.md`: before and after, what still fails, what was not tried. Tell the main chat.

## The bench: `docs/lanes/wishes-bench/`

Copy it to a scratch folder and work there; delete it from the repository when the lane ends.

- `node mk.mjs <round> <absolute path of a bridge folder> [ids]` writes the requests (`SMALL=1` for the
  short instructions). Use a copy of the bridge, so that a round is not changed by work going on.
- `round.js` is the script for the helpers: arguments `{ dir, per: 5, jobs: [{ round, model?, ids }] }`.
- `run.mjs` puts an answer through the real builder; `play.mjs` uses the app and paints its screens.
- `node sum.mjs <journal.jsonl of the run> [round]` counts. Use neutral round names: judges must not
  know which code they see. `results/` holds the judgements before the changes.
- The old code is commit 6844e10.

## Not run, not tried

- The whole suite has not been run to its end since the changes. It was stopped part way: 201 checks had
  passed and none had failed. Whole files that passed: `lmstudio` (30) and `cloud` (17 in all, the new one
  on its own first). `builder` passed (72) before the instructions and the fourth example; after them only
  the checks on examples and instructions were run by themselves.
- No real cloud or local model, no simulator, no glasses. A small helper is only a stand-in for a small
  local model. Helpers may also have seen CLAUDE.md, which a model does not get.

## Agreements

- Push only to this branch: no pull request, version or CHANGELOG.
- Not ours: `panel*`, `app.html`, `builder/wish.mjs`, `builder/ideas.mjs`, `glasses/voice.js`, README,
  `docs/security.md`. The drawing on the glasses belongs to d-lens: tell them about `glasses/paint.js`.
- lane-instant-apps makes five kinds without a model (counter, rounds, daily ticks, countdown, picker): no
  more effort on those. Its `sketch.mjs` hangs on the names Tea Timer, Day Left and Book Shelf, and needs a
  sketch for Wine Points. The main chat was told.
- Models keep data under plain names ('stock', 'trip', 'calls').
