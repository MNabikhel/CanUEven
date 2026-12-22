# Lane overheard: what was built

## What a person can do now

In Listen along, one tap shows the question that was just asked. When a sentence in the person's own papers surely answers
it, that sentence stands under it, with the paper's name and page. "What did I miss?" in Captions shows the sentence beside
its question too. The display says MIC ON while the microphone is on, and it listens no longer than before. Nothing heard
or shown is saved. With the papers switched off under "What the assistant may use", nothing is looked for in them.

**Mostly the question stands alone.** The rules were made strict on purpose: a wrong sentence is worse than none.

## The numbers

Made-up questions over made-up papers, half with an answer. "Right" is out of those with an answer. No set shows a wrong
sentence, or a sentence where no paper answers, with the final rules.

| set | typed | SenseVoice clean / noisy | Whisper (default) clean / noisy |
|---|---|---|---|
| tuning, 100 with an answer | 26 | 23 / 17 | 17 / 4 |
| second, 80 | 10 | 5 / 6 | 4 / 1 |
| third, 80 (written blind) | 3 | not made | not made |
| fourth, 80 (written blind) | 1 | not made | not made |

What they were when first run, before the rules were changed on seeing them (the honest measure of unseen questions):

| set | right | wrong sentences | shown where no paper answers |
|---|---|---|---|
| second, typed (80 + 80) | 11 | 1 | 1 |
| third, typed (80 + 80) | 4 | 1, and a wrong second one | 2 |
| fourth, typed (80 + 80) | 2 | 0 | 1 |

A review by a helper who built none of it asked 195 questions of its own: 24 clearly wrong sentences and 5 doubtful ones.
Its faults were repaired; 10 of those questions still show a sentence, some of them wrong (for example 门窗是房东修吗？ brings up
the sentence about roof and outer walls). **Expect a wrong sentence now and then.** The question and the paper's name stand
beside it, so it can be seen.

## Left

- Very little is found, above all with Whisper and in Chinese. Better matching needs more than counting words; a small model
  on this computer that only judges "does this sentence answer this question?" is the next thing to try.
- Talk in the same breath that names another thing without saying so ("Sarah handles the parking spaces, how much notice...")
  still brings up the lease's sentence.
- Long papers hold the computer up for about 0.4 s the first time (seen by an earlier reviewer). Not changed.

## Not tried

Real glasses, a real meeting, a real microphone, real voices (speech was made by a synthetic voice), Windows, macOS, other
Node versions than the one here. The review repairs were not read again by a second reviewer.

## Words for the main chat

- docs/security.md, under Captions: "After your tap, the question that was heard is looked for in your own papers, on this
  computer and without a model."
- README, "What was tested": "What was I asked?" was checked with made-up questions over made-up papers and with a synthetic
  voice, not in a real meeting or with real glasses.

## Files of others that were touched

`bridge/features/papers.mjs` (bestPlaces), `bridge/glasses/scenes.js` (askedScene, one marked block), `glasses/display.js`
(a drawn screen's words are forgotten). `bridge/assistant/allowed.mjs` is lane-assistant's file and
`bridge/test/fixtures/watch*.mjs`, `marks.mjs` are lane-promises', all unchanged.

A suspected fault outside this lane, from the earlier chat and not checked: on a fresh start Whisper once came without
`generation_config.json`, the app said it was ready and wrote "Commission" for nearly every recording.
