# Lane stepbystep: finished

Two pieces on `claude/lane-stepbystep`: your own instructions one step at a time, and world clocks as bands.

## What a person can do now

**Walk through a paper or note of their own**
- "Walk me through closing the shop", "Walk me through my closing checklist", "带我一步一步做打烊检查".
- One step at a time, cut from the paper word for word, with "from: closing.docx" to be seen. A warning stands with
  its step. A long step takes several screens. A step with a time offers its timer.
- "Where was I?" and "continue with my closing checklist" go on where they were, while CanUEven runs.
- Where the steps cannot be told surely, the passage is shown and it is said why. A model on this computer may then
  say at which line each step begins; it writes none of the words.

**World clocks**
- "What time is it in Tokyo?", "东京现在几点", "What time is it here and in Tokyo?"
- "When is it morning in New York?", "What is a good time to call London?", "And in Paris?"
- Bands of day and night for here and at most three cities, now marked on all; a swipe slides them an hour.
  An unknown name, or one that means two places, is said and not replaced.

## Checked

- Full `npm test` with the development branch merged (at 28afab1): 1736 passed, none failed, 3 skipped.
- `test/cut.test.mjs`: every made-up paper, and 4,000 mixed ones: nothing added, lost or put in another order. A
  header, footer or page number repeated on a later page is left out.
- Each piece reviewed and tried as a wearer in Even's simulator by a helper that built none of it, with a stand-in
  model and typed questions. Clock-change nights were looked at in headless Chrome only.
- World clocks against the computer's zone data around the 2027 clock changes: no differences.

## Left

- Walk: a numbered list that only looks like instructions is walked when asked for by name. A paper with an opening
  and a closing list, asked for as "my closing checklist", is walked whole. "Continue closing the shop" without
  "my" or "the" goes to the model. With Traditional characters set, the reply in words on the phone is converted
  with the paper's words in it (`server.mjs` converts every reply); the glasses show them as written.
- Bands: "When is it morning in London and Tokyo?", "When can I call Tokyo or London?", "What time do they have in
  Tokyo?", 东京时间 and an unknown name in small letters go to the model. "What time is it in Python?" answers that
  it does not know the clocks of Python. A swipe stops 2 days back and 8 days ahead. With eight names and no
  pictures the words run one line over.
- `glasses/steps.js` and `glasses/scenes.js` have small changes that the team redrawing the steps will meet.

## Not tried

Real glasses, a real model, speech, Windows, macOS, Node other than 22, a PDF or a kept note through the running
app, and GitHub's runs.

## Proposed words

README.md:

> **Your own instructions, step by step.** Add them on My things, then say "Walk me through closing the shop" or
> 带我一步一步做打烊检查. Each step is shown word for word, with any warning beside it, and "Where was I?" takes you
> back. Where CanUEven cannot tell surely where a step begins, it shows you the passage instead.
>
> **World clocks.** Ask "What time is it in Tokyo?" and see day and night where you are and in Tokyo, with now marked
> on both. Swipe to slide them an hour and find a good time to call. Up to three cities. If it does not know a city,
> or the name could mean two places, it says so.

docs/security.md:

> Walking through your own paper: the steps are found by rules on your computer. Only a model on this computer may
> be asked where a step begins, and it writes none of the words. Your place is remembered in memory as numbers, not
> as words, until CanUEven is closed. World clocks are worked out from your computer's own time zone data, with no
> AI and no internet, and nothing about them is saved.
