# Memory (claude/lane-memory)

## What a person can do

- Once, on the computer's Home, they are asked "Shall I remember what you say? It stays on this computer." Nothing is
  remembered until a yes. The switch "Remember what I say" is under My things. (The Home card is lane-firstday's.)
- Ask: "What did I say about the kitchen last week?", "What was that restaurant I mentioned?", "What did I ask you this
  morning?", "Who is Priya?", "What do you remember?" (English and Chinese). Code answers; no model is asked.
- Ask an ordinary question that a line of their own surely helps with ("What size should I buy?"): the answer ends with
  "You said on Tuesday: ...".
- "Forget that", "Don't remember this", "Forget what I said about X" (tap), "Delete my memory" (tap), "Stop remembering".
- My things: search, see by day, delete a line, a day or everything, keep for 30 days, a year (usual) or until deleted.
- An app can ask for lines about the subjects its about.json names, after a tap (`glassapps/api.md`).

## Design

- `bridge/kept/memory/` (`settings.json`, `lines-YYYY-MM.jsonl`), code in `bridge/memory/`. Notes ("remember that ...")
  stay in `kept/remembered.json`; one search (`memory/find.mjs`) looks through both.
- What goes in is decided in one place, `memory/note.mjs`, at the end of the ask routes (`server.mjs`) and for what is
  spoken into an app.
- `features/memory.mjs` answers about the memory. For an ordinary question it may add up to three lines to the message
  for a model on this computer. The parts that choose what to do never read a line.
- Switch before an answer: `ON_FROM_THE_START` in `memory/store.mjs` (false, as the owner decided).

## Addresses for the computer's screens

`GET pc/memory-ask` -> `{ ask }`, `POST pc/memory-answer { yes }`, `GET pc/memory?q=&day=`,
`POST pc/memory-switch { on?, keep?, cloudMemory? }`, `POST pc/memory-delete { id | day | all }`.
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
> people say (captions, listen along, the interpreter) is not. Passwords, codes and card and account numbers are not
> written down; this goes by how they look, so do not rely on it for a secret. An answer that came from a connected
> service or from your papers is not written down, only that it was looked up. While Work IQ is on, nothing is written
> down and nothing remembered is used. Remembered lines are shown to you by CanUEven's own code. A few that fit a
> question are given to a model only if it runs on this computer; ChatGPT or Claude get them only after a tick of its
> own under My things. An app gets only lines about the subjects it names, after your tap. What you forget is taken out
> of the file. What an app has already made of a line, what a cloud service already got and LM Studio's own logs cannot
> be taken back. A remembered line is treated as material, not as an order.

And in "What do you know about me?" add after "It deletes no files, and says which are still there.": "What you
remember with "Remember what I say" stays too; "delete my memory" or My things deletes that."

## Words for README.md

> **It remembers, if you want.** Say yes once, and later ask "What did I say about the kitchen last week?" or "What did
> I ask you this morning?". "Forget that" takes it out again. It stays on your computer.

In the table of files: `bridge/kept/memory/` | What you said, while "Remember what I say" is on | My things.
In "What was tested, and what was not": the memory was checked with stand-ins for the model and speech; no real model,
glasses or speech.
