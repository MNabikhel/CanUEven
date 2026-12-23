# Round 2, second tester: every "a lot" repeated

Own run and own scripts (scratchpad/second/), with the rig, stand-in model and speech, and for g a stand-in
OpenAI. head = 4ec19dc9 (scratchpad/head2), old = 0c02a36a (scratchpad/wt-test). No real glasses, model,
speech-to-text or OpenAI.

| Finding | Repeated on head | On old |
|---|---|---|
| e1 "half six / half 8 / half three ... in the afternoon" on another day set for 9:00 | yes | yes (old fault) |
| e2 same-day reminder typed in the computer chat is lost on reload | yes (see note) | yes (old fault) |
| c1 算了 ignored, first time set | yes | yes (old fault) |
| c2 说错了 ignored, first time set | yes | yes (old fault) |
| c3 "actually never mind" / "or actually make it" set the first time; "no, six" says "Not done: six." | yes | yes (old fault) |
| g1 private-note wordings go to OpenAI with ChatGPT chosen (all nine) | yes | yes (old fault) |

Notes on these:

- e1: seen for "tomorrow at half six (in the evening)", "tomorrow at half 8", "on Monday at half three in the
  afternoon" (all 9:00, and a tap sets it). "half past six" and "6:30 pm" are right. One form did not give
  9:00: "at half eleven on Friday to ring Pat" gave "That is too far ahead for a reminder here".
- e2: after reload the screen's timers are gone and "what reminders have I got" says "No timer is running".
  The replies never say the page must stay open. There is one sign: behind "Earlier" the old lines now read
  "Not done: remind me at seven to give mum her drops." That is itself untrue (it was set).
- g1: each of the nine sentences left the app in a request to api.openai.com. "remember Aidan failed the drug
  test" asked "Keep this?" and sent nothing. Difference on screen only: old put "Nothing was done. This is only
  an answer." above four of them; head adds it only when the model's answer claims the deed (nothing.mjs), and
  the stand-in's answer claims nothing.
