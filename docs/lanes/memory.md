# Lane memory: the small memory

A larger memory was built first (branch history, commit 972f417d) and left out: it had too many ways in and too many
places that held a copy, and readers kept finding faults. This one has:

- **In:** the person's own sentence from the phone's question (typed or spoken). No app words, no answers.
- **Out:** a few fitting sentences beside a question to a model on this very computer (`bridge/memory/index.mjs`).
- **Delete:** "forget that" offers the one sentence before, shown whole, for a tap. Everything else: My things.
  Any deletion starts a new conversation. No age or number limit deletes anything.
- **Store:** `bridge/kept/memory.json`. Full at 5000 sentences: nothing new is kept, and the screen says so.
- **Checks:** `bridge/test/memory.test.mjs`, built from the four rules and the readers' list.

Gone on purpose compared with the large one: searching by voice, "forget what I said about" by voice, keeping answers,
memory for apps, a choice of how long to keep, the cloud tick.

Not tried: a real model, real speech, glasses, the simulator, a phone, Windows, a Mac, GitHub's runs.
