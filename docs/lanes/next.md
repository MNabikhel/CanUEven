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

## Plan B's known faults: which have a repair here

The list is `docs/lanes/faults/open-tonight.md` on `claude/lane-people` (tonight's version,
`5320acff`). "Repair here" means a commit on this branch is meant to mend it and the checks
pass. **None of these sentences was typed or spoken again by the joining lane.**

**Repair here:** "cancel all timers" leaves reminders; "we are out of butter"; "make that
two" and "actually two"; "cancel the first one"; "stop" with two timers; "unpause it";
"move my meeting" with an app open; 新建一个旅行清单; 清空购物清单 beside a to-do list; "oh and
we need lemons too"; 还要买面包; 定个半小时; 取消提醒 with only a kitchen timer; swipe up after
Work IQ is off; "take the eggs off" twice, then "undo"; "put the eggs back"; "cancel the
reminder to call the client"; "the potato timer"; 加五分钟; spoken "Summarize this: …".

**Not repaired:** "cancel that" after a reminder leaves it (removing by these words was
taken out on purpose); the two app switch faults (an app's times reach the model as raw
milliseconds with no date for today; an app that holds nothing only answers "Nothing was
sent").

**Not checked, so treat as open:** every other line of that list, among them: a reminder
lost when Work IQ is switched off or ChatGPT chosen; the "note the difference between …"
lists; "add bread" from the home screen; the ChatGPT out-of-credit and app-wish dead ends;
the no-AI dead ends.

Round ten's own list (`docs/lanes/faults/round10.md`, run on `42d6481d`) is covered above
and under "Still open".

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
