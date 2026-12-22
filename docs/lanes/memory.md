# Memory (claude/lane-memory)

## The design (short)

- One memory: `bridge/kept/memory/` (`settings.json`, `lines-YYYY-MM.jsonl`), code in `bridge/memory/`. Notes ("remember that ...")
  stay in `kept/remembered.json`; one search (`memory/find.mjs`, with the word matching of `features/kept.mjs`) looks through both.
- What goes in: the person's own words with the time and what was answered or done, at the end of the three ask routes
  (`server.mjs`) and for what is spoken into an app (`g.listen`). Policy in one place, `memory/note.mjs`.
- Using it: `features/memory.mjs` answers questions about the memory by itself, with no model. For an ordinary question it
  may add up to three lines to the message for a model on this computer, and shows them as "You said on Tuesday: ...".
- Lines are never read by the parts that choose what to do (features, assistant): only by the model that writes the answer.
- Apps: `uses: [{ "connector": "memory", "tools": ["lines"], "about": [...], "why" }]`, asked and allowed like a connector.
- Switch "Remember what I say": `ON_FROM_THE_START` in `memory/store.mjs` is `false` until the owner decides.
