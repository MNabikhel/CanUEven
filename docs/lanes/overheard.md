# Lane overheard: what was built

## What a person gets

In Listen along, one tap shows the question that was just asked. If a sentence in the person's own papers answers it, and
the model on this computer says that it does, the sentence stands under the question, word for word, with the paper's name
and page, marked **Perhaps:** because it is sometimes the wrong one. Two papers that say two things are both shown. "What did I miss?" in Captions offers the same with a swipe down.
The display says MIC ON while the microphone is on, and it listens no longer than before. Nothing heard or shown is saved.
With the papers switched off under "What the assistant may use", nothing is looked for in them.

**Mostly the question stands alone**: when no paper answers, when the model says no, takes more than 6 seconds or fails,
when there is no model on this computer (a cloud model or one elsewhere on the network is never asked), and with Work IQ on.

## How a sentence is chosen

Rules that count words pick up to three nearby sentences and drop those they can see to be about something else
(`papers/overheard.mjs`). The model on this computer is asked about each, yes or no (`papers/confirm.mjs`). Only a plain
yes counts.

## The numbers

### With Qwen3 4B: about 1 shown sentence in 6 is wrong

Qwen3 4B (Q4_K_M, on llama.cpp, thinking off), typed questions, the four sets the rules were not tuned on:

| set | right | wrong sentence | shown where no paper answers | wrong second sentence | silent, of 80 with an answer |
|---|---|---|---|---|---|
| second | 20 | 1 | 2 | 0 | 59 |
| third | 14 | 0 | 2 | 0 | 66 |
| fourth | 12 | 3 | 0 | 0 | 65 |
| fifth | 5 | 0 | 2 | 1 | 75 |

That is far more than 1 wrong in 100 shown, so every sentence is marked "Perhaps:". The bigger model finds more than the
3B one below and is also more ready to say yes. LM Studio itself was not tried.

### With the 3B model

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
- The check gives way to the wearer: it is stopped, and its request ended, the moment anything of theirs wants the model,
  and it never stands in front of it (`inTurn` and `onTheSide` in `server.mjs`). So while an answer is being written, or
  when the wearer asks during the check, no sentence comes. Tried with a stand-in model, not with LM Studio.
- While the model looks, nothing on the display says that a sentence may still come.
- Talk in the same breath that names another thing can still bring up the wrong sentence.
- Two questions asked one right after the other can be taken as one, and then no sentence is found.
- Without a model on this computer there is no sentence at all.

## Not tried

Real glasses, a real meeting, a real microphone, real voices, LM Studio itself, other models than the two above, Windows, macOS,
other Node versions, GitHub's runs. Two helpers who built none of it reviewed and tried it (with stand-in models, in the
simulator); the last repairs, the giving way and "Perhaps:" have checks but were not read again by anyone else, nor seen on a screen.

## Words for the main chat

docs/security.md, under "What others say". Old:

> What others say never goes to a cloud model or to a speech service on the internet. After a tap on "what did I miss?" your
> own model gets the text, and LM Studio may write it to its log files.

New:

> What others say never goes to a cloud model or to a speech service on the internet. After a tap on "what did I miss?" your
> own model gets the text. After a tap that shows a question you were asked, that question and a few sentences of your own
> papers may go to the model on this computer, to check whether a sentence answers it: never to another computer, never to
> a cloud service and not while Work IQ is on. CanUEven does not keep them. LM Studio may write them to its log files.

"On this computer only" is true of the sentence check, not of the "what did I miss?" summary: your own model may be on
another computer in your network, as before.

Checked with stand-ins: with a cloud service chosen, a model elsewhere or Work IQ on, the check is not made (`overheard.test.mjs`,
"no model that may confirm"); what was heard and the sentence are written nowhere and go to no other address (the watched
test there; a helper also ran it with `LOG_TEXT=1` and found no words in the log).

README, "What was tested": "What was I asked?" was checked with made-up questions over made-up papers, two small models
(3B and 4B, not in LM Studio) and a synthetic voice, not in a real meeting or with real glasses.

## Files of others that were touched

`bridge/features/papers.mjs` (bestPlaces), `bridge/glasses/scenes.js` (askedScene, one marked block),
`bridge/glasses/display.js` (a drawn screen's words are forgotten), `bridge/test/promises-reach.test.mjs`
(`captions-places` added to the list of the phone's addresses), the listening line in `captions.js` shortened at
lane-simpler's request. `bridge/assistant/allowed.mjs` is lane-assistant's file and `bridge/test/fixtures/watch*.mjs`,
`marks.mjs` are lane-promises'.

The speech fault noted here earlier (Whisper without `generation_config.json` said ready and wrote "Commission") was real,
also in the released version. It is repaired on `claude/lane-hearing-file`.
