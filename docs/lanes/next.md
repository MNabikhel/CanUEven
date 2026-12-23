# Start here next time (written 2026-12-23 by the joining lane)

## Where things stand

- **Tonight's version is Plan B**, the main chat's choice: `claude/peaceful-gates-7kx47g`
  at `5320acff` (candidate 4 and the app switch, with check repairs).
- **`claude/lane-joined` is the start for the next one.** It holds Plan B and everything
  that was ready from the lanes. It was not named as a candidate and is not a release.

## What is in on top of Plan B

The joined work of candidates 5 to 7 (chat, assistant, talk, words, Chinese, promises,
first day, flagship, steady), and then:

- talk: "cancel that" and "forget that" remove nothing again; a saved reminder is never
  said to be none; round ten's list sentences
- words: the interpreter's "not ready, tap again" way out is gone; "gist of this, …"
- screens: an app asked for in the chat stands in the "Build it" box
- first day: only the meeting repair (the other two were left out for tonight)
- Chinese: emptying another list than the one shown deletes nothing; "还要买面包" adds 面包;
  取消提醒 leaves a kitchen timer
- promises: with Work IQ off, swipe up no longer shows the Work IQ answer
- chat: it is told what the page's glasses hold (timers)

## Checks

Full `npm test` on `b338f030` (the code this note sits on), Linux: 4315 checks, 4309 pass,
1 fail, 5 skipped. `test/real-day.mjs` on the same commit: all of it worked.

The one red check depends on the time of day: `first-day-zh.test.mjs`, "lengths of time
and clock times are read right". It says "call me at 11:45" and failed when run a few
minutes after 11:45 by the computer's clock; with the clock reading an hour earlier it
passes. It will do the same after 23:45. Not repaired.

## Found broken by readers, repaired here, each needs a second look

- "don't cancel that" deleted things (talk)
- a saved reminder was said to be none (talk). **With notes on, the saved case was never
  tried from end to end.**
- the interpreter got stuck (words)
- an empty "Build it" box (screens)
- timers asked about in the computer's chat (chat)
- round ten's list: `docs/lanes/faults/round10.md` on `claude/lane-people`

## Still open

- After a one-sentence translation, the other person's turn that is heard as English is
  asked as a question.
- "…my Packing List app" sends the bare question before the tap.
- A question without "?" under the builder's question goes to the cloud builder.
- False claims in answer to "did I add bread?" and "I have read you…".
- From round ten, not known to be repaired: "undo that" after "that is not what I said"
  leaves the item; "add bread" with the list off the screen adds nothing; with no AI an
  item cannot be taken off once a timer or app is on the glasses; "out of credit" sends
  you to a box on Try it that is not there; 交电费做完了 ticks nothing; Time Plan's own
  example line, typed in the chat, goes to ChatGPT.

Round ten was cut short: each evening is one person's find. It was not a clean round.

## For the owner before any merge

- `docs/security.md` says new things about the app switch (also how much of an app's
  saved lists is kept and shown). Read those sentences.
- The approvals for the app switch and the proxy reached the joining lane only through
  the main chat.

## Rule for next time (from the main chat)

No new wordings. Only removals and repairs, each with two readers.

## Not tried by the joining lane

Real glasses, the simulator, Windows, macOS, a real model, a real cloud service or proxy,
and no run on GitHub. All runs were on Linux with stand-ins.
