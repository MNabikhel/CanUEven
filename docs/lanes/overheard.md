# Lane overheard: what was built

## The sentence out of your papers is NOT in

The main chat's decision, 2026-12-23: wrong 1 time in 6 shown is too often in the middle of a conversation.

**What it needs to come in: at most 1 wrong in 20 sentences shown, on question sets nobody tuned on.**

It is taken out, not switched off: no rules, no model check, no route, no screens. The whole work with its measuring sets
is at commit `276fee0` on `claude/lane-overheard` (the measuring script at `da6d6b6`); reverting the commit "Overheard:
take the sentence out of your papers out of the app" brings it back, and the development branch's later changes then need
merging by hand where they touch the same screens. It included: `papers/overheard.mjs` (rules), `papers/confirm.mjs` (the
model check), a priority in `server.mjs` that stops such a check the moment the wearer asks anything, and the screens.

An attempt at 1 in 20 (show a sentence only when two independent checks agree and it holds the question's rare words) was
begun on 2026-12-23 and stopped for other work before it had a result. Nothing is known about whether it can work.

## What a person gets

In Listen along, one tap writes out the last things said, and the question that was asked follows by itself, in their words,
drawn large. No model is used and nothing of it is kept. Swipe up for all the words, down for the question again, tap to go
back. The question is found by the development branch's finder, unchanged. A looser one of this lane (questions without a question
mark) is out too: a reviewer showed it takes plain statements ("May is a busy month for us.", "几个朋友来了。") for questions.
It is in the history with the sentence.
The wearer's own question comes first as before: nothing here asks the model.

Also kept from the lane: what a drawn screen held is forgotten when the screen goes (`glasses/display.js`), and the
listening line is shorter (lane-simpler's request).

## The numbers, for when the sentence is tried again

### With Qwen3 4B: about 1 shown sentence in 6 is wrong

Qwen3 4B (Q4_K_M, on llama.cpp, thinking off), typed questions, the four sets the rules were not tuned on:

| set | right | wrong sentence | shown where no paper answers | wrong second sentence | silent, of 80 with an answer |
|---|---|---|---|---|---|
| second | 20 | 1 | 2 | 0 | 59 |
| third | 14 | 0 | 2 | 0 | 66 |
| fourth | 12 | 3 | 0 | 0 | 65 |
| fifth | 5 | 0 | 2 | 1 | 75 |

That is far more than 1 wrong in 100 shown, even marked "Perhaps:". The bigger model finds more than the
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

## Words for the main chat

docs/security.md: **no change.** Its words about captions and listening along are still true: nothing is sent until the tap,
the tap that shows the question uses no model, and after "what did I miss?" your own model gets the text.

README, "What was tested": finding the question was checked with made-up typed and synthetic-voice questions, not in a real
meeting or with real glasses.

## Not tried

Real glasses, a real meeting, a real microphone, real voices, LM Studio, Windows, macOS, other Node versions, GitHub's runs.
The finder of questions is rules: it can pick the wrong sentence or miss a question.

## Files of others that were touched

`bridge/glasses/scenes.js` (askedScene, one marked block), `bridge/glasses/display.js`, `docs/glasses.md` (the Listen along
paragraph), the listening line in `captions.js`.

The speech fault noted here earlier (Whisper without `generation_config.json` said ready and wrote "Commission") was real,
also in the released version. It is repaired on `claude/lane-hearing-file`.
