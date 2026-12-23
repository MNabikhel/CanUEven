# lane-understands: the chosen model reads an order when no rule is sure

## Not joined: what the next person has to do

The main chat decided on 23 December at 03:07 UTC to keep the form **out** for now: it did better (30.7% to 36.3%,
fewer unasked deeds by the blind reader), but the look at what can reach the model found one way in, the
assistant's front end was being rebuilt at the same time, and the wait can be up to 5 seconds longer for those
6 points. To take it up again:

1. Merge the current development branch into `claude/lane-understands` and run `npm test`.
2. Measure again, both ways, on the same sentences (below). Let somebody who did not write the form judge the
   differences without being told which run is which.
3. Have one new reader look only at what can reach the form's request. It has to find nothing.

Branch `claude/lane-understands`. State at 01:55 UTC on 23 December: the full `npm test` (2980 passed, 0 failed,
13 skipped) and `node test/real-day.mjs` pass with the development branch of 00:55 merged in. A second reader
reviewed it and tried the yes-or-no screen in a browser, before the last changes to when the model is asked.
**All 426 sentences with the form were never measured** (two hours a run); half were.
Whether it joins is the main chat's decision. Full `npm test` on the last code: 2987 passed, 0 failed (13 skipped).

## What a person can do now

Say an order in their own words. When no rule is sure, the chosen model reads the sentence against a short fixed
list and fills in a small form. Code checks that every time, number, name and item in the form is in the
sentence. Then the same rules as ever carry it out, with the same "undo". Three things can happen instead:

- The glasses ask: "Timer, eggs, 6:30?  Tap: yes   Double tap: don't".
- The glasses say nothing was done, when the order is understood but cannot be done from the glasses.
- The sentence is a question, and is answered as before.

While the form is being written, the glasses show the kind ("Timer…").

## How it is built

`bridge/assistant/form.mjs` (the list, the prompt, the checks), `understood()` in `bridge/assistant/index.mjs`,
`bridge/glasses/askback.js`, and `format` (a JSON schema) through `providers.mjs` and `server.mjs`. A separate
short request was chosen over tools in the answering request, so that the conversation is not part of the
decision. **Tools in the answering request have not been measured.**

## A real model in a cloud session

`sh docs/lanes/understands-tools/real-model.sh <folder> qwen4b 1234` downloads a model from Hugging Face, builds
llama.cpp's server from the source in the `llama-cpp-python` package (PyPI), and serves it. Nothing needs a
sign-in. To measure with it: lane-people's `people-score.mjs` with `MODEL_URL=http://127.0.0.1:1234/v1`
`--people 1`.

Seen on this container (4 cores, no graphics card), Qwen3 4B Q4_K_M: it reads about 40 words a second and writes
about 6, so a form takes 3 to 4 seconds when the server still holds the fixed part, about 15 when it does not.
A person's computer with a graphics card will be many times faster; that was not measured.

## Numbers

Real Qwen3 4B Q4_K_M, lane-people's sentences and score script, 4 processor cores, no graphics card.

**All 426 without the form** (older code): 29.1% right the first time.

**The same 212 sentences (every 4th, two quarters) without and with the form**, commit ed92bf0:

| | right (script) | right among those that differed (blind reader) | unasked deeds (blind reader) |
|---|---|---|---|
| without | 65 (30.7%) | 2 | 7 |
| with | 77 (36.3%) | 11 | 4 |

A third quarter arrived after the decision (another lane's measurement, commit ed92bf0): 43 of 106 right and no
unasked changes with the form; its run without the form, on the slightly older 4af61c0, had 29 right.

Every 4th sentence drops the ones before it, so follow-ups often had nothing to follow. Sentences that did not
ask the form waited no longer. Those that did waited the same to 1.5 seconds longer at the median, a few much
longer; this was measured with two runs sharing one server, so it is rough.

The goal of 85% is far off. Much of what is left is not a matter of words: moving a reminder, a stopwatch, a
tally or a score, and questions about one's own notes, which a model answers by inventing.

Other models (Qwen3 1.7B, Qwen3.5 2B, Gemma 4 E2B and E4B) were downloaded and **not** measured.

## Afterwards: the assistant's next version, without the form

The same 212 sentences on lane-assistant's b612046f: 77 right (36.3%) against 65 (30.7%) on ed92bf0 without the
form. On the 28 sentences that differed, a blind reader counted 14 right against 5, and no new unasked deed. It
also found two "Not done" lines above a timer that was running, and two model answers that claimed something
which was not done. Both were sent to the main chat and lane-assistant.

## The number on sentences nobody had used

lane-assistant's 4904d01a, Qwen3 4B, without the form, 23 December about 05:00.

- **200 new sentences**, written before the run by four helpers who read no code, documents or old sentences (a
  parent cooking, a nurse on shift, a joiner, a student), and marked by four other readers: **68 right (34%)**,
  68 wrong, 52 said not done, 11 silent, 1 claimed done, 15 unasked or half-done changes.
- Second number, quarters 2 and 3 of the old sentences (214, marked by the script): 73 right (34.1%). Some had
  been read by lanes during the night, though not used for repairs as far as this lane knows.

The new set is not in the repository; it is in this session's scratch folder and goes when the session does.

## Where the failures are (the 200, counts only)

Of 132 not right, CanUEven had the feature for 90 and should have done it: follow-up without a noun 28, not
recognised as an order 22, a question answered wrongly or the answer withheld 14, other 13, a correction inside the
sentence 7, a time or number misread 4, one of several orders lost 2. The other 42 asked for something it lacks or
that was not set up (calendar and to-do among them): 17 were told so honestly, 25 were not.

The 34% may be slightly low: that version also swallowed some good answers, repaired since. **Nobody who changes the
code may see the 200 sentences**, so that they can be run once more on the final version.

## The final number (38e60a3d, 23 December, 08:10 UTC)

The same 200 sentences again, still unseen by anyone who changed the code except five that the main chat was sent
(left out below, with six more that rules made from them plainly apply to). Qwen3 4B, one run, four new blind readers.

| the 189 | before (4904d01a) | final (38e60a3d) |
|---|---|---|
| right | 66 (34.9%) | 65 (34.4%) |
| wrong answer or thing | 62 | 46 |
| said "not done" | 52 | 61 |
| silent | 9 | 15 |
| claimed done, was not | 0 | 2 |
| wrong or half-done changes | 8 | 7 |

All 200: 67 right (33.5%). The repairs did not make it right more often on new sentences; it is wrong less often
and says more often that it did nothing. **About one in three did what was meant the first time.**

## Candidate 3 (2ab02755, 23 December, 08:55 UTC)

The same 200, again four new blind readers. On the 189: **67 right (35.4%)**, 46 wrong, 64 said "not done", 10
silent, 2 claimed done, 7 wrong or half-done changes. All 200: 69 right (34.5%). The readers marked no answer as
useful where nothing was done. Flat against the first run (66) within noise: about one in three.

On 60 everyday requests in English and Chinese: 46 went to the model as ordinary answers and all 46 reached the
screen word for word; 14 were handled by the app itself (drafts, translations, sums) and not compared.

One thing to check, seen only in the test harness on af8c8e35: with a translation left on the screen, a following
question opened the two-language listening screen, and everything after it stayed there.

## Candidate 4 (98db0011, 23 December, 09:35 UTC)

The same 200, four new blind readers. On the 189: **69 right (36.5%)**, 49 wrong, 61 said "not done", 8 silent,
2 claimed done with no "Nothing was done" line above, 7 wrong or half-done changes (12 over all 200; none deleted or
sent anything).

The 60 everyday requests, closing the screen only after a translation: 39 model answers word for word, 1 translation
shown under "Nothing was done. This is only an answer:", 20 handled by the app itself. Two traps, seen in the test
harness only: tapping on the translation screen listens to the other person ("Tap: hear an answer"), and "I can't
decide between ... or ..." opens the decision helper, which then takes the next sentences as its answers.

## Candidate 5 (c1d8e053, 23 December, 10:34 UTC)

The same 200, four new blind readers. On the 189: **70 right (37.0%)**, 47 wrong, 62 said "not done", 9 silent, 1
claimed done with no "Nothing was done" line above (a request to move an appointment), 6 wrong or half-done changes
(11 over all 200; none deleted or sent anything).

Everyday requests, closing the screen only after a translation: the old 60 gave 47 model answers word for word and 13
handled by the app; 60 new ones nobody had seen gave 48 word for word, 11 handled by the app, and 1 where a
"you pick" answer was marked "Nothing was done. This is only an answer:".

Seen in the test setup, which has no built-in speech recognition: after a translation, a tap goes to the
interpreter, which answers that the recogniser is not ready; every further tap repeats that, and only a double tap
leaves. Whether a tap asks a new question on a computer that has the recogniser was not tried here.

## The tap after a translation, repaired (claude/lane-words-final 68be3fd6, 10:45 UTC)

The old 60 with no screen closed: the two-language screen no longer traps (0 of 60). 45 model answers word for word,
13 handled by the app, 2 changed: a "nervous about tomorrow" remark is marked "Nothing was done", and an
"I can't decide between ... or ..." question is answered only "I did not do that."

## Candidate 6 (3435ac16, 23 December, 11:15 UTC)

The same 200, four new blind readers. On the 189: **73 right (38.6%)**, 39 wrong, 64 said "not done", 10 silent, 3
claims with no "Nothing was done" line above ("I have done as requested", "I have forgotten the last request", "I will
check the weather"), 5 wrong or half-done changes (10 over all 200; none deleted or sent anything).

60 new everyday questions: 48 model answers word for word, 9 handled by the app, 3 laid out differently or changed.
One real fault: after "Summarize this, ..." a following "Give me the gist of this, <new text>" shows the first
summary again; the new text never reaches the model. The tap after a translation now asks the next question.

## Candidate 7 (42d6481d, 23 December, 11:32 UTC): the final figures

The same 200 never-seen sentences, Qwen3 4B on this computer, four new blind readers.

- Claims that something was done when it was not, with no "Nothing was done" line above: **2 of 200**.
- Wrong or half-done changes: **11 of 200**. None deleted or sent anything.
- What the person wanted, the first time: **66 of 189 (34.9%)**; 68 of all 200.

The readers are not exact. Candidate 6 scored 73 on the same sentences; on the 82 whose screen was the same in both
runs, the two sets of readers disagreed on 7. So the honest figure is **a bit over one in three (about 35 to 39%)**,
and the right count did not measurably change between candidates 4 and 7, or from the first run (66).

## Not tried

- Real glasses, LM Studio itself, a Mac or Windows PC.
- Calendar and to-do orders from the form against a connected service.
- Settings by name, and telling an app something, are not in the list; they go the old way.
- Words typed into the computer's own chat are not read by the form; they are answered there as before.
- The check that keeps questions from the model (`worthAsking`) was tuned on the sentences we had.

## Proposed words for docs/security.md (the main chat decides)

> When a sentence may be an order that no built-in rule recognises, your words and a fixed list of what the app
> can do are sent to the model once more, on their own, so that it can say which order was meant. This goes only
> to a model on this computer, never to a cloud service or another computer. Nothing else goes with them: no
> notes, no list names, nothing from a connected service, nothing overheard.
