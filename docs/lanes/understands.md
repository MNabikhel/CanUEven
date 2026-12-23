# lane-understands: the chosen model reads an order when no rule is sure

Branch `claude/lane-understands`. State at 00:35 UTC on 23 December: working, being measured with a real model;
**not yet ready to join** (the numbers are not in, and the second review is running).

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

In progress.

## Not tried

- Real glasses, LM Studio itself, a Mac or Windows PC.
- Calendar and to-do orders from the form against a connected service.
- Settings by name, and telling an app something, are not in the list; they go the old way.
- Words typed into the computer's own chat are not read by the form; they are answered there as before.
- The check that keeps questions from the model (`worthAsking`) was tuned on the sentences we had.

## Proposed words for docs/security.md (the main chat decides)

> When a sentence may be an order that no built-in rule recognises, your words and a fixed list of what the app
> can do are sent to the model once more, on their own, so that it can say which order was meant. Nothing else
> goes with them: no notes, no list names, nothing from a connected service, nothing overheard. With a cloud
> service chosen, this goes to that service, as your question does. With Work IQ on, it goes to the model on
> your computer only.
