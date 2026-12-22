# Handover: lane-repair-answers (2026-12-22)

Task: repair the 17 faults in docs/lanes/faults/answers.md, each with a check that fails before
and passes after; then a reviewer who wrote none of it; then hunts with fresh eyes until a round
finds nothing that hurts; end with docs/lanes/repair-answers.md. Handed over in the first step.
Branch: claude/lane-repair-answers, from 3afe1a6. The base branch has moved on since; not merged yet.

**This branch is red: do not merge it.** Whole check run on 644d515, Linux: 1692 passed, 7 failed,
3 skipped (before the lane: 1682 passed, 0 failed, 3 skipped). The 7 failures are under "Half done".

## Done (each check was seen failing before and passing after)

| Fault | Commit | What it does now | Check in |
| --- | --- | --- | --- |
| answers-2, 3 | b02cedd | What Claude declines is told, stays out of the conversation, never replaces an answer. write(), which the tools use, throws "Claude declined to answer that."; practice then shows an error instead of a stock line (open to judgement) | cloud |
| answers-4 | b1f2df2 | 2**8 stays. Cost: bold inside a Latin word keeps its stars | lib |
| answers-5 | db9c453 | Server errors as a sentence, no brackets | providers |
| answers-6 | 31d0642 | Claude's answer is tidied while written and after a stop | cloud |
| hearing-1 | 56b3e82 | A lost connection ends captions only after 3 tries and 12 s. Recognised by the wording of three sentences in app.html: change both together | captions |
| hearing-3 | 8af62a1 | Several languages (also auto): phrases 900 ms or more apart are never joined | captions |
| hearing-4 | 77064f8 | Repeats joined by hyphens are noticed, from 16 parts on, so ha-ha-ha and phone numbers stay | captions |
| hearing-5 | 5ecc4ca | Practice takes "Thank you" and "Bye" | practice |
| hearing-6 | dbe9f88 | Starting again within a minute keeps the text; ten minutes count from when it was said; closing forgets it | captions |

## Half done

- **hearing-2** (788e978): works, its own check passes. A failed interpreter turn waits for a swipe up.
  Red: first-screen.test.mjs, "the touches have the words of menu.js on every screen": "Up: send again"
  (`上滑：再发一次`, `上滑：再傳一次`) is missing in glasses/menu.js or in that check's list.
- **answers-1** (5ecd60e; providers.mjs `asFits()`, server.mjs, glasses/phone.js): written, never seen working.
  It leaves out the oldest turn and asks again until the rest fits. `needs` is how many last messages must
  stay (question 1, More 3, other changes 1, write() 1; app builders pass nothing). `left` comes back and
  server.mjs drops that many. Nothing is asked again once answer text arrived. Red: all 5 new checks in
  providers.test.mjs (from "when the conversation is too long for the model" to "with Work IQ, too"). The
  first two stop with "Cannot read properties of undefined (reading 'slice')", the others in an assertion; not
  looked into further: it can be the code or the checks. The new checks were not run on the old code.
  Doubtful in them: a `.catch` that swallows 404 in the second, an unanswered request in the "stopped" one.
  An error that quotes a question containing "context window" would be taken for "too long". The
  refusal wordings are from memory, not from a real LM Studio.
- photo.test.mjs 51, "a model that cannot see is named before anything is sent", is red too. It passed before
  the lane. Cause: it expects the server's own words ("5000 tokens"), and answers-1 now shows its plain sentence
  instead. Decide which is better for a picture, then change the check or the code.

## Not started

- **answers-7**, design: a silent model still stops at 180 s. Past that it goes on only while pieces (thinking
  counts) arrive with gaps under timeoutMs / 6; overall limit 260 s, as the page's 330 s also covers up to 60 s
  of speech; app builds keep 15 minutes. Mark the error `slow: true` and treat it like `e.tooLong` in the three
  `cut` places of server.mjs, so the text stays with "...". Limits settable; an environment name goes into
  SETTING_NAMES in test/helpers.mjs.
- **phone-1 to phone-4** (app.html): nothing written. Designs, from reading only:
  - phone-4: number the health checks and drop an answer or failure older than the last one accepted; keep the
    answer local until accepted. At most two out: the patient one (60 s) and, after STUCK_MS = 9000, a quick one
    whose own time-out means nothing. This replaces `rechecking`.
  - phone-1: one function after every accepted check, used by both timers, judging by what is on the display.
    Nothing while listening, starting, busy, closed, leaving or with a tool open. It replaces only CanUEven's own
    not-ready texts, and draws only when the reason changed. "Ready." only when a not-ready text goes, or
    "Answered." is overwritten every 30 s. app.test.mjs expects exactly 2 health requests for needsEncryption
    and matches the source text `was.startsWith('...') && !now?.llm?.starting`.
  - phone-2: put() keeps one record of the newest screen and whether it was lost; foreground enter, and the
    glasses connecting again, draw it when it is still the newest and no tool is open; never a "Listening" screen
    with the microphone off. A tap meant for the old "Tap: stop" must not start the microphone. drawTool can
    lose a screen in the same way.
  - phone-3: forget the page (onLens = null) only after a time-out, not after a refusal, in all three branches of
    draw(); also a text that timed out. A late confirmation after a newer page: forget and redraw, never in the
    middle of a run().
  - test/page.mjs needs: aliveMs, stuckMs and giveUp settable (now bare numbers in app.html), a hook for health
    answers (lost, hanging), and a display that keeps its real lines.

## Left, in order

1. Make the branch green: the seven failures above. Then checks for answers-1 through the bridge (long questions
   then short ones, More, Shorter, an answer cut midway), for Claude's "prompt is too long", and for a picture.
2. phone-1, phone-2, answers-7, phone-3, phone-4.
3. Merge claude/peaceful-gates-7kx47g. The reviewer, then the hunts (long talks, bad connections, two phones,
   stopping at every moment, slow computers, mixed languages).
4. All checks green, docs/lanes/repair-answers.md, message to the main chat.

Seen by reading only, not repaired: OpenAI refusals (`message.refusal`, `content_filter`) are not known to the
code; the builder for computer apps calls a Claude refusal "not an app"; touch-hear in features/touch.mjs drops
"thank you" as practice did; the interpreter's unlooped() leaves "4-4-4-4" alone. On a slow computer with
several languages captions can lag; at most 60 s of speech waits, and what is dropped is said.

## Not tried

Real Whisper, LM Studio or cloud services, a real Wi-Fi gap, a browser, Even's simulator, glasses, Windows, macOS.
No review by a second person has been done.

## Agreements with other lanes

None made beyond board.md. Touched outside the listed files: glasses/phone.js (d-phone), only sentences for a
declined change and a question that is too long, in English and Chinese.
