# lane-screens: every glasses screen, as one design

## What a person sees now

- Every screen starts at the same left edge, and what a touch does is in the lowest line,
  in the same order: tap, swipe, double tap.
- The thing that matters is the biggest. A sign (tick, cross, dot) means the same on every
  screen, and a page number stands at the top right.
- Less is cut off: long remarks, timer names, recipe names and "and 2 more" lines are read
  further or are counted, and a line no longer begins with a comma or a full stop.
- Chinese years in a time line read as years ("100万年前" was "100").

The rules are in `docs/glasses.md`, "The rules of a screen".

Before and after: `docs/lanes/screens/sheet-1.png` and `sheet-2.png` (made-up data).

## How to look at all of them

    cd bridge && node test/screens/render.mjs /tmp/screens

It draws each kind of screen in English and Chinese, with short and long content, and lays
them out in sheets. `test/screen-layout.test.mjs` (part of `npm test`) checks that no text
box leaves the display and that no two boxes overlap.

## Not tried

- No real glasses. The pictures come from the app's own drawing code in a browser and from
  Even's simulator.
- No Chinese phone or Chinese system font.

## Left

- One remark from the computer ("could not say it in Mandarin") is longer than the lowest
  line and is still cut. It needs shorter words (`bridge/answers.mjs`).
- The same action has more than one word on some screens: "Tap: back" and "Up: back";
  "close", "end" and "leave"; "Swipe: more", "move" and "next".
- Screens that are plain text (steps) have no title line at the top.

## Words for README.md and docs/security.md

None. Nothing about what is kept, sent or logged changed. The pictures of the glasses in
README.md can be drawn again once this is joined.
