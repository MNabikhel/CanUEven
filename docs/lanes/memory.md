# Memory (claude/lane-memory)

## What a person can do

- Once, on the computer's Home, they are asked "Shall I remember what you say? It stays on this computer." Nothing is
  remembered until a yes. The switch "Remember what I say" is under My things. (The Home card is lane-firstday's.)
- Ask: "What did I say about the kitchen last week?", "What was that restaurant I mentioned?", "What did I ask you this
  morning?", "Who is Priya?", "What do you remember?" (English and Chinese). Code answers; no model is asked.
- Ask an ordinary question that a line of their own surely helps with ("What size should I buy?"): the answer ends with
  "You said on Tuesday: ...". Only lines of the memory are used this way; notes ("remember that ...") never go to a model.
- "Forget that", "Don't remember this", "Forget what I said about X" (tap), "Delete my memory" (tap), "Stop remembering".
- My things: search, see by day, delete a line, a day or everything, keep for 30 days, a year (usual) or until deleted.
- An app can ask for lines about the subjects its about.json names, after a tap (`glassapps/api.md`).

- With Memory switched off under "What the assistant may use", nothing said or typed adds to it, reads it or quotes it;
  "forget ..." still works.

## Design

- `bridge/kept/memory/` (`settings.json`, `lines-YYYY-MM.jsonl`), code in `bridge/memory/`. Notes ("remember that ...")
  stay in `kept/remembered.json`; one search (`memory/find.mjs`) looks through both when the person asks about them.
- What goes in is decided in one place, `memory/note.mjs`, at the end of the ask routes (`server.mjs`) and for what is
  spoken into an app.
- `features/memory.mjs` answers about the memory. For an ordinary question it may add up to three lines to the message
  for a model on this computer. The parts that choose what to do never read a line.
- Switch before an answer: `ON_FROM_THE_START` in `memory/store.mjs` (false, as the owner decided).

## Addresses for the computer's screens

`GET pc/memory-ask` -> `{ ask }`, `POST pc/memory-answer { yes }`, `GET pc/memory?q=&day=`,
`POST pc/memory-switch { on?, keep? }`, `POST pc/memory-delete { id | day | all }`.
The chat on the computer (lane-chat) keeps what is typed to it with `remember()` of `memory/note.mjs`.

## Words for docs/security.md

The sentence that changes, under "What is kept":

> **Nothing, unless you ask for it.** Questions, answers and sound are held in memory only.

becomes

> **Nothing, unless you ask for it.** Sound is held in memory only. Questions and answers are too, unless you say yes to
> "Shall I remember what you say?" or switch "Remember what I say" on under My things.

(the rest of that point stays). A new row in the table:

| `kept/memory/` | What you said or typed, with the time and a short form of the answer | Only while "Remember what I say" is on | My things, or say "forget that", "delete my memory" |

A new part after the table:

> ### Memory
> Off until you say yes. While it is on, what you say or type to CanUEven is written down on this computer. What other
> people say in captions, listen along or the interpreter is not. CanUEven tries to leave out passwords, codes and card
> and account numbers, but it can only go by how a sentence is worded and will miss some: do not rely on it for a
> secret, say "don't remember this" or switch it off. An answer that came from a connected service or from your papers
> is not written down, only that it was looked up. While Work IQ is on, nothing is written down and nothing remembered
> is shown or used; you can still see and delete it under My things. Notes ("remember that ...") are never given to a
> model. A few remembered lines that fit a question are given to a model only if it runs on this computer; ChatGPT,
> Claude and a model on another computer never get them. An app gets only lines about the subjects it names, after your tap.
> It is asked not to keep them and copying them is blocked, but an app could still keep them in other words. What you
> forget is taken out of the file, with answers that had it beside the question. What an app made of a line, what a
> cloud service already got and LM Studio's own logs cannot be taken back. A remembered line is given to the model as
> background, not as an instruction.

And in "What do you know about me?" add after "It deletes no files, and says which are still there.": "What you
remember with "Remember what I say" stays too; "delete my memory" or My things deletes that."

## Words for README.md

> **It remembers, if you want.** Say yes once, and later ask "What did I say about the kitchen last week?" or "What did
> I ask you this morning?". "Forget that" shows it, and a tap takes it out again. It stays on your computer.

In the table of files: `bridge/kept/memory/` | What you said, while "Remember what I say" is on | My things.
In "What was tested, and what was not": the memory was checked with stand-ins for the model and speech; no real model,
glasses or speech.


## Where it stands (2026-12-23, about 01:30 UTC)

`claude/lane-assistant` with the development branch and the new look is joined (its commits made after this join are not). The full `npm test` passed on the joined code: 3062 checks, 0 failed. The memory screen was looked at
in Chromium in the new look, English and Chinese, 390 and 1440 wide: no sideways scrolling, no errors in the page.

### Looked at by helpers who did not build it

- A made-up week as a wearer: thirteen faults (`test/memory.test.mjs`).
- lane-promises from outside: eight faults (`test/promises-memory.test.mjs`).
- A second privacy check: ten (`test/review-memory.test.mjs`).
- Fresh readers, one after another, told only the promises: seven, five, two, one, two and three faults
  (`test/reader-memory` to `reader6-memory`). A seventh found no serious fault, and the rounds stopped there.
- lane-hunt, on note keeping: four (`test/memory-notes`).

All are fixed, each with a check.

### Not tried

A real model, real connected or cloud services, real speech, glasses, the simulator, a phone, Windows, a Mac, GitHub's
runs. A recalled line holding an order was not tried against a model that obeys it.

### Known limits

- Secrets are recognised by wording. New ways of saying one will get through ("my pin is", then the number as a
  sentence of its own, is one).
- "Don't remember what I am about to say" does not stop the next sentence being remembered.
- "Delete that" right after a timer or a list takes back the remembered sentence, not the timer or the item; the reply
  names what was deleted.
- An app that was allowed lines can keep a short piece or a rewording of them.
- Lines an app shows are not held back on a connection that is not encrypted.
- The `own:memory` tick under "What the assistant may use" has no screen of its own here.
- With `LOG_TEXT=1`, once a remembered line has been put beside a question, no text of that conversation is printed.
- Lines older than the chosen time are removed when the memory is next read, not on the day.
- "Forget what I said about therapy" does not find "I'm seeing a therapist": it deletes nothing.
- An app where someone else speaks must say `"others": true` in about.json (Mind Reader does). An app a model
  builds will not, unless asked.
- "Delete that" with a timer, steps, list or app on the display, just after ordering it, is about that and not
  the memory.
- A line said into an app while speech is being turned into text can still be written after "delete all".
- Two checks of other lanes depend on the time of day (near midnight UTC).

One line outside this lane's files matters to the joiner: `builder/check.mjs` `readProblems` lets an app ask for
`memory`, which is CanUEven's own and not a connected service. `memory/find.mjs` builds its word lists at first use,
because `features/kept.mjs` now loads the apps and so the memory again.

## The rule for taking back (after readers 9 and 10)

A take-back or "do not keep this" wording anywhere in a sentence, or a note said anywhere in it, means that nothing of
the sentence is remembered. No part of it is picked out. Some lines worth keeping are lost this way ("I never forget
it"), on purpose. Lines from before are deleted only by a sentence that is nothing but the order to forget.
`bridge/test/unsaid-memory.test.mjs` tries the wordings in front, in the middle and at the end.

## One list of where words stay

`bridge/memory/holders.mjs` names every place outside the memory's files that holds what was said, and deleting goes
through it. `test/marker-memory.test.mjs` puts a made-up word in through the ways in, deletes it, and looks for it in
all files, screens and later model requests. `test/holders-memory.test.mjs` fails when a file holds or writes something
new. Kept on purpose and left alone: notes, lists and steps, reminders set, apps (also the wish listed under Apps).

## "Forget that" deletes nothing by itself

It shows the line it means, word for word, and the lines before it (swipe). Only the tap on one deletes that one. When
the last thing said was not kept, it says so and offers nothing older. The computer chat's sentences are never
remembered, so there it says "That was not kept."
