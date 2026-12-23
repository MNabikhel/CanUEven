# Round 1, lane-simpler: the first ten minutes

Head tested: `claude/lane-joined` 941d1a52, with stand-ins (no real model, key, phone or glasses).

## Counted: empty folder to first useful answer

| Part | Presses | Machine time |
| --- | --- | --- |
| Unpack, double-click the start file | not counted (the computer's own) | `real-start.mjs` on Linux: app up in 13 s, speech ready 7 s later, on a fast cloud network |
| ChatGPT: key field, paste, "I understand", "Use ChatGPT" | 4 | about 1 s |
| Then a typed question in the bottom bar (field, Enter) | 2, so 6 in all | 1 to 2 s with a stand-in |
| Or "Try it", then press a sentence | 2, so 6 in all | 1 s (a time question, answered without a model) |
| LM Studio running, no model: "Download Gemma" | 1 | not tried (6.3 GB) |
| Glasses: sign in, reopen Even app, Even Hub, Scan QR, scan | about 5, from the screen's words; no phone here | not tried |
| First question on the glasses: tap, speak, tap | 2 | 1.1 s after the second tap, stand-in |

## Faults

### 1. somewhat (commit 941d1a52): the way in without a "Scan QR" button is hidden
First-timer, Home, computer ready. Visible: two steps, "open Even Hub, tap Scan QR". Someone who has no such
button finds "Is there no Scan QR button? Sign in once at hub.evenrealities.com" and "New here? Scan the code with
the phone's camera first" only after opening "It does not connect", which does not sound like their problem.
Expected: one visible line for it.

### 2. little (commit 941d1a52): the answer about the firewall names no firewall step (Linux)
Home, press "Nothing happens after I scan". It opens "It does not connect" by itself, and the answer says "Home
says what to allow". On Linux the opened text says only that the firewall may be stopping it, and a port
number: nothing to allow is named. The Windows and Mac texts do name it, by the code; not run there.

### 3. somewhat (commit 941d1a52): "Try it" has no box of its own until something was pressed
Open "Try it". (`panel/chat-style.js` hides the box on purpose while it is empty and unfocused.) It says "Ask in your own words", with the glasses preview, but no box under it. The only box is
the bottom bar; a question typed there is answered in the bar's panel, not on the glasses preview. After pressing
a sentence, a second box with "Ask" appears under the preview, and then there are two.
Expected: one box, there from the start, answering on the preview.

### 4. little (commit 941d1a52): the app says "I"
Home, press "This is a company computer": "...I do not go around it." Everywhere else it is "CanUEven".

A second helper (Sonnet) repeated all four: 1, 3 and 4 as written; 2 only as it stands above.

## Only taking away (for whoever repairs screens)

- "Nothing happens after I scan" and "It does not connect" are the same door twice, on one screen. Keep one.
  Who would miss the other: nobody, if the one kept says it all.
- The three suggestions at the foot of Home are set as large as headings and compete with the screen's one
  task. Smaller, not gone: the privacy and company questions are wanted by someone.
- "Everything else works" (no model yet) opens to one line about hearing. It could be that line, or nothing.
- Kept: the "I understand" tick and its text before a key is used. It is a privacy promise.
