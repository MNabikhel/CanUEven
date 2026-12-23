# Instant apps and the sketch: what there is (lane-instant-apps, 2026-12-22)

## What a person can do now

- Wish for one of five kinds and have it about a second later, with no AI: a count (tap for each, optional goal), rounds
  of work and rest, a daily checklist, a countdown to a day, a picker. In English and both Chinese scripts. Change it by
  saying so ("goal 50", "add water", "call it Morning"), undo it, and stay in the app.
- An app is made at once only when the **whole** wish is understood. Where a person can say anything (the thing counted,
  a line, a choice, the name of the day) the words have to be known (`builder/recipes-words.mjs`), or the sentence has to
  make the place plain (two or more lines of a daily list; choices under "who pays" or "at random"; a name before a
  date). Everything else goes to the builder.
- While a model writes a new app, its first screen draws itself. A change said meanwhile waits for a swipe down.

## Measured

Sentences written by a helper that never saw the rules.

| | first version | now |
| --- | --- | --- |
| look-alikes taken, of the 277 found by the first review | 129 | 0 (tuned on) |
| look-alikes taken, of 400 nobody had tuned on, measured before looking | | **2 (0.5 %)** |
| plain wishes understood, of the earlier sets (228) | | all (tuned on) |
| plain wishes understood, of 200 new ones | | **about half** (before it was tuned on them: 40 of 200, then widened to 100) |

So the price of "surely" is that about half of ordinary ways of asking take the builder instead. Those 100 were not all
tuned in: the figure for wishes nobody has seen is likely a little lower than half. The times measured earlier (0.4 to
1.1 s from the sentence as text to the finished picture, simulator) have not been measured again.

## Reviewed

A helper who built none of it tried it as a wearer (Even's simulator, English and Simplified Chinese, a stand-in model and
stand-in speech) and read the change: 11 faults, all but one repaired. Among them wrong apps the 400 look-alikes had not
found ("the day before my wedding", "90 seconds between sets"), so expect more of that kind from real people.

## Left

- "Make me a countdown to Christmas", without the word "app", is not taken for a wish at all and goes to the AI
  (`builder/wish.mjs`, lane-talk's file). The only one of the 11 not repaired.
- More plain wishes understood: counting things said as "times I ...", round timers with other words, countdowns with
  the day in the middle. Each addition needs look-alikes that nobody has tuned on.
- "Undo that" after an ordinary answer and a tap back to the app goes to the AI (`maker.passed`; cause only read).
- Picker: the cards go round clockwise, so an added name seems to stand before the last one.
- The sketch: "delete this app" while another is being made may mean the app opened last (it asks first). Only the first
  SKETCH block is taken out. Error texts of the builder are English on Chinese glasses.
- `sketch.mjs` needs a drawing for lane-wishes' fourth example (Wine Points) when both are in: a check fails until then.

## Not tried

Real glasses, real speech, a real model writing a sketch, Windows, macOS, Node 20.17 and 26.

## Proposed words

### README.md, where building an app is described

Five kinds of app are there at once, without AI: a count, a round timer, a daily checklist, a countdown and a picker.
CanUEven makes one only when it understands every word of the wish; anything else is written by the AI, which takes
longer. While the AI writes a new app, its first screen draws itself on the glasses, dim. If you think of something
meanwhile, say it: it is kept, and a swipe down makes that change when the app is ready. It never starts by itself.

### README.md, "What was tested, and what was not"

Apps made at once and the sketch of an app being made: checked with made-up sentences and stand-ins, and in Even's
simulator with a stand-in for the model (the sketch before the latest changes). No real model has written a sketch, and
nobody has tried either on real glasses or with real speech.

### docs/security.md

An app that is one of the five kinds is made on this computer: nothing of the wish goes to a model or a service, also
when a cloud service is chosen. An app made while Work IQ is on is marked like any other. The sketch is a part of the
same answer to the same request: nothing more is sent, its lines are only painted, never run, and at most 12 shapes. The
sketch, and a change said while an app is made, are held in memory only; the change also goes after ten minutes, with a
new conversation and with "forget everything".
