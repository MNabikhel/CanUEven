# Lane wishes: report, 2026-12-22

The job: whoever says a wish gets an app that is good the first time. No real model was used. Sonnet helpers
at medium effort played the model that writes apps, and other helpers used each app and judged it as the
person who wished.

## What a person can do now

- Say what an app should keep in their own words more often. Fewer things are misread: a number inside a
  name (五号电池, 9 volt), "eight fifteen am", "nine oh five", "one hundred and twenty thousand", "by Friday",
  下周五, a time that has already been.
- Say "Okafor said yes" and have the right entry found, without its full name.
- Have a wrong or stray entry taken back. New apps do this far more often than before.
- See 上午 and 下午 in a Chinese app, not AM and PM.
- Get large drawn words for a short message, and working apps that were thrown away before for a comment or a
  variable called `window`.

Six of the best apps: `docs/lanes/wishes/` (trip money, packing list, standup timer, door round, jet lag,
haggling).

## Numbers: the instructions before and after

Both trials gave old and new instructions to new helpers of the same kind, with the same code otherwise.

First trial, 30 wishes (old against the first new instructions):

| | Old | New |
| --- | --- | --- |
| Good apps | 15 | 18 |
| Average score of 10 | 6.7 | 7.3 |
| Serious / small faults | 18 / 55 | 19 / 47 |

Judged higher 17 times, lower 7, the same 6.

Second trial, 16 wishes that nothing was tuned on (old against the mended instructions, a50de7d):

| | Old | Mended |
| --- | --- | --- |
| Good apps | 10 | 13 |
| Average score of 10 | 6.9 | 7.6 |
| Serious / small faults | 9 / 30 | 6 / 22 |

Judged higher 8 times, lower once, the same 7.

On the 30 first wishes the mended instructions did not beat the first new ones: 16 good against 22. The same
22 apps had been judged 18 good the first time, so one round of judging is only good to about 4 apps. Two
real mistakes showed there and were put right afterwards: a rule that made a lifting app keep only the last
set of a day, and "one hundred and twenty thousand" read as two numbers.

Verdict: the new instructions are better than the old ones and stay.

## What still goes wrong

- Apps that must understand a whole free sentence (who does what, where a thing is, a correction in other
  words) still misfile or refuse some. `g.parts` helps with numbers, times and days only.
- Long names and long notes are cut with "…".
- Now and then words run into each other in a picture.
- An app that needs two or more of something in one sentence (two prices) sometimes takes one.

## Not tried

- The changes made after the second trial (the review's ten faults in `g.parts` and `g.find`, the reworded
  rule) have checks, but no third trial.
- The short instructions for a model on this computer were not measured. No real model, cloud or local.
- No glasses and no simulator: apps ran in the real app box and were painted with the real painter.
- Whether models put each action in one named function was not counted (lane-assistant asked).

## Files outside this lane's own

`server.mjs`, `glasses/paint.js` (drawing on the glasses is d-lens's), `glassapps/box-worker.mjs`,
`glassapps/inside.js`, `glassapps/picture.mjs`, `glassapps/store.mjs`, `glassapps/api.md`.
New for apps: `g.parts(said, 'past')`, its `day`, and `g.find(said, names)`.

## Words for README.md, "What was tested, and what was not"

Apps made from a sentence were tried with other AI helpers standing in for the model that writes them and for
the person using them, not with a real model, a local model or glasses.

## For docs/security.md

Nothing: nothing new leaves the computer or is kept.
