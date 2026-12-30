# What CanUEven is for, and how it decides

These rules settle what CanUEven should do when there is a choice. They describe decisions the owner
made and behaviour the program already has. Change one only with the owner's yes. The promises about
your data are in [security.md](security.md); how screens look is in [design.md](design.md); the rules
for working on the project are in [CLAUDE.md](../CLAUDE.md).

## What it is

- **Work first.** Time, meetings, lists, notes, reminders and study come before anything else. There
  are a few apps for doing things with other people, such as sharing costs, and only a few.
- **Pictures rather than text on the glasses.** A time, a ring, a bar or a count is read in one
  second while walking. Text is for what a picture cannot say.
- **One assistant.** You say what you want, and the right apps, tools and connected services do it.
  It reaches all of them by default, and Settings, **What the assistant may use**, can switch any of
  them off. Off means not looked in, not named to a model and not changed
  ([assistant/allowed.mjs](../bridge/assistant/allowed.mjs)). An app that a model wrote gets your
  words only when you name it, or when it is on the display.
- **For people who are not developers.** Everything works in plain words. Every screen, start window
  and error says what happened and what to do next.

## What a sentence may do

- **Unsure means ask or offer, never guess.** A missing length, day or name is asked for. Two people
  or timers that fit are offered to choose from. A thing CanUEven does not know is said to be unknown.
- **A question never changes anything.** It is answered
  ([assistant/whole.mjs](../bridge/assistant/whole.mjs)). "Can you ..." and "could you ..." before an order
  are a polite order, not a question: "can you cancel the timer?" stops it.
- **A refusal never changes anything.** "Don't add milk" and "I don't need five more minutes" add,
  start and lengthen nothing. When it cannot be told which part you took back, nothing in the sentence
  is done. One case is a clear order instead: "I don't need the tea timer" names a timer that is
  running, and stops that one and no other.
- **With an app open, a tap talks to the app and holding talks to CanUEven.** Letting some apps pass on a
  timer said after a tap was tried and left out: it was safe in only 7 of the 28 included apps, and nobody
  would remember in which.
- **Every part of a sentence ends in one of three ways:** done, "Not done: ..." in your own words, or
  a question back to you. No part is dropped in silence.
- **An answer never claims a deed that was not done.** A model can only answer, so an order that
  nothing carried out says first that nothing was done
  ([assistant/nothing.mjs](../bridge/assistant/nothing.mjs)). "Done" is shown after the change is saved.

## What needs your say

- **Deleting, sending, spending and changing something in a connected service need a tap.** So does
  anything else that cannot be undone. Nothing found in a file, an app or a service counts as your
  yes, or adds a step to what you asked for.
- **"Forget everything" is the exception to know about.** The words themselves are the order: it
  clears at once, reminders for other days included, and then says what is still kept.
- **The last deed can be undone.** "Undo" or "take that back" puts back a timer, a list, a stopwatch
  or a count, and the card after several orders can take them back
  ([features/takeback.mjs](../bridge/features/takeback.mjs)). It does not reach further back. "Never
  mind" only drops what still waits for your tap. What needed a tap may not be undoable.

## Privacy, in product terms

- **Full privacy is promised with LM Studio only**, a model on your own computer. With ChatGPT,
  Claude, GitHub Copilot or any service on the internet, assume nothing is private. CanUEven says so and asks before
  it switches, and LM Studio stays the default.
- **What goes further needs a new yes.** If a change would let a model or a company read more, or
  look in more places, the owner decides first. In use, the person at the computer ticks or taps.
- **Work IQ content stays with the model on your computer.** It goes to no cloud AI, no app and no
  connected service. See [work-iq.md](work-iq.md).
- **Company computers are respected.** A block is reported, never worked around.

## LM Studio is the person's own program

- **CanUEven talks to it only through its server and its `lms` command,** and never reads or changes its files.
- **One exception, decided by the owner on 2026-12-29:** CanUEven may start LM Studio's own program the way
  a person does, so that its window opens. Started through `lms` alone it runs hidden, and the owner could then
  not open it. The window is the default, and taking the tick away in Settings starts it
  without one.
- **What the exception does not cover:** ending LM Studio, installing or downloading it, and getting around
  a block. LM Studio stays open when CanUEven closes ([lmstudio.mjs](../bridge/lmstudio.mjs)).

## Being honest about the product

- **Real glasses have not been tried.** Screens are checked with drawing code and Even's simulator.
  Say so wherever the product is shown.
- What was tried, and what only with stand-ins, is written down in [tested.md](tested.md) and the
  [README](../README.md).
- A model can be wrong. Do not present a model's guess, or an idea it suggests, as a promise.

## Testing a new idea against these rules

1. Can a person say it in their own words, and see the result at a glance?
2. What happens when the words are unclear, a question, or a "don't"?
3. What happens to the second half of the sentence?
4. What would be lost or sent if it were wrong? If it cannot be put back, where is the tap?
5. Where do the words go, with LM Studio and with a cloud service?
