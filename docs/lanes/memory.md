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

## Result: not ready, and not to be released

Two rounds of four readers, one per rule. All four rules broke in both rounds. The second round's findings are **not
repaired**: the main chat's rule was to leave a way in or out away instead of patching it a second time, and that
leaves no memory. Open at the last code commit:

- **Kept without a yes:** ordinary take-back and private wordings ("forget I ever said that", "that is very
  confidential", 这个不用存) and some codes are kept. A misheard sentence stays after it is put right. A sentence
  finished from a Help start is kept with the program's words in it. Wording lists cannot close this.
- **Survives deletion:** with `LOG_TEXT=1` a recalled answer can be printed (reset or deletion while it is written).
  The glasses and the phone page keep drawing a recalled answer after "Delete everything".
- **Another computer:** with Node's proxy setting and two different no-proxy values, a recalled line goes to the proxy.
  A stopped "more" answer is not marked as quoting.
- **Tap and "forget that":** "That was not kept." is said wrongly after a silent recording or a second "forget that";
  a list behind the answer blocks the offer; an older note can be offered instead.

Also seen, in the notes' own "Forget this?" card (not the memory, and on the base branch too, by reading): a tap on
page 1 deletes a whole long note; a tap on "Tap: try again" after a failure deletes without showing the words; a tap
deletes when the card never reached the glasses.

If it is taken up again: keep only what the person says to remember, on purpose (the notes already do that), and do
not put remembered words into the model's conversation.

## What notes already give (lane-joined 521d3836, stand-in model, about 30 sentences, 2026-12-23)

| Tried | Result |
|---|---|
| Notes off, as they start | does not: "Not kept: notes are switched off" |
| "Remember that ..." and like wordings, English and Chinese, then a tap | works |
| "Put in my notes that ...", "hold on to this" | does not |
| Saying something without asking to remember it | does not (by design) |
| "Keep that" for an answer | works |
| Asked later in close words, or by a name | works, with the exact words and date, no model |
| Asked in other words, or in the other language | does not: the model is not given the note |
| Another day, and after a restart | works |
| With calendar and to-dos ("what have I got tomorrow and what did I tell you about Priya") | works; one Chinese wording dropped the note half without saying so |
| "Plan my day around what I told you", a note put into a to-do | does not |
| An app for the glasses asks for the notes | does not: there is no permission to give |
| Other ways to apps or agents (read from code, not run) | none seen |

A local model is given notes in one place only: when search-everywhere words its answer. The comment at the top of
`bridge/features/kept.mjs` says the model never sees what is kept, which is not so there.

Run with a test bridge: the taps were sent as the phone's requests. No glasses, no real model, no real speech.
