# Lane overheard: what was built

## What a person gets

In Listen along, one tap shows the question that was just asked. If a sentence in the person's own papers answers it, and
the model on this computer says that it does, the sentence stands under the question, word for word, with the paper's name
and page. Two papers that say two things are both shown. "What did I miss?" in Captions offers the same with a swipe down.
The display says MIC ON while the microphone is on, and it listens no longer than before. Nothing heard or shown is saved.
With the papers switched off under "What the assistant may use", nothing is looked for in them.

**Mostly the question stands alone**: when no paper answers, when the model says no, takes more than 6 seconds or fails,
when there is no model on this computer (a cloud model or one elsewhere on the network is never asked), and with Work IQ on.

## How a sentence is chosen

Rules that count words pick up to three nearby sentences and drop those they can see to be about something else
(`papers/overheard.mjs`). The model on this computer is asked about each, yes or no (`papers/confirm.mjs`). Only a plain
yes counts.

## The numbers

Made-up questions over made-up papers, half with an answer. "Right" is out of those with an answer. The model was
Qwen2.5 3B (4-bit), run here; **no other model was tried**, and one that says yes too readily would show wrong sentences.

Typed questions, as the code stands:

| set | right | wrong sentences | shown where no paper answers | counting words alone, before (right) |
|---|---|---|---|---|
| tuning, 100 + 100 | 37 | 1 | 0 | 26 |
| second, 80 + 80 | 13 | 0 | 0 | 10 |
| third, 80 + 80 | 11 | 0 | 0 | 3 |
| fourth, 80 + 80 | 10 | 1 | 0 | 1 |
| fifth, 80 + 80 | 3 | 0 | 0 | 1 |

The fifth set was written after the rules and the model's instructions, apart from one fix in how the question is put
(before the last change to the instructions). It is the fairest of the five, and 3 of 80 is little.

The questions read aloud by a synthetic voice and written out again, clean / noisy (before the last fixes from review,
which change no first sentence): tuning set SenseVoice 14 / 14, Whisper (default) 23 / 5; second set SenseVoice 5 / 5,
Whisper 4 / 2. No wrong sentence. On the tuning set SenseVoice finds fewer than counting words alone did (23 / 17),
because the old rules showed their sure finds without asking anyone.

A wrong one looks like this: "how long ahead must I tell the landlord?" brought up the landlord's 24 hours' notice before
a visit. The question and the paper's name stand beside the sentence, so it can be seen.

## Left

- Little is found, above all on the fairest set and in noisy Whisper.
- The check uses the same model, one request at a time: a question the wearer asks while it runs can wait up to 6 seconds,
  and while an answer is being written no sentence may come. Making the check give way needs a change in `server.mjs`.
- While the model looks, nothing on the display says that a sentence may still come.
- Talk in the same breath that names another thing can still bring up the wrong sentence.
- Two questions asked one right after the other can be taken as one, and then no sentence is found.
- Without a model on this computer there is no sentence at all.

## Not tried

Real glasses, a real meeting, a real microphone, real voices, LM Studio itself, any model but the one above, Windows, macOS,
other Node versions, GitHub's runs. Two helpers who built none of it reviewed and tried it (with stand-in models, in the
simulator); the last repairs after the second review have checks but were not read again by anyone else.

## Words for the main chat

- docs/security.md, under Captions: "After your tap, the question that was heard is looked for in your own papers. A few
  sentences that might answer it, with the question, go to the model on your computer, which says whether one does. They
  never go to a cloud service, to another computer, or anywhere while Work IQ is on. Nothing of it is saved."
- README, "What was tested": "What was I asked?" was checked with made-up questions over made-up papers, a small model and
  a synthetic voice, not in a real meeting, with LM Studio or with real glasses.

## Files of others that were touched

`bridge/features/papers.mjs` (bestPlaces), `bridge/glasses/scenes.js` (askedScene, one marked block),
`bridge/glasses/display.js` (a drawn screen's words are forgotten), `bridge/test/promises-reach.test.mjs`
(`captions-places` added to the list of the phone's addresses), the listening line in `captions.js` shortened at
lane-simpler's request. `bridge/assistant/allowed.mjs` is lane-assistant's file and `bridge/test/fixtures/watch*.mjs`,
`marks.mjs` are lane-promises'.

The speech fault noted here earlier (Whisper without `generation_config.json` said ready and wrote "Commission") was real,
also in the released version. It is repaired on `claude/lane-hearing-file`.
