# Lane "drawn": answers as pictures

## For the README

**Pictures where words are poor.** Say it, and it is drawn on the glasses:

- "How do you write *thank you* in Chinese?" shows the characters large, with how they are said.
  Tap to see one written stroke by stroke, a tap for each stroke, and swipe to the next character.
  "谢谢怎么写" and "stroke order of dragon" work too. About 9,500 characters are known.
- "How do you write *thank you* in Japanese?" (or Korean, Arabic, Russian, French and others) shows
  it as large as it fits, with how it is said. The AI translates, and the display says so.
- "How do you spell *necessary*?" shows the word large, as the computer heard it.
- "Compare the calories of rice, bread and potatoes" draws a bar for each. The numbers come from the
  AI and can be wrong; the display says so. "Bar chart of rent 900, food 400 and travel 150" draws
  your own numbers, without the AI.
- "Show me a big clock" is the time in large digits, and a timer now has large digits too.

A double tap closes any of them. On the phone the page shows the same picture as the glasses.

## For the security notes

- Nothing new leaves the computer or is written to disk. A translation or a comparison is asked of
  the model chosen in Settings, like any question. Common phrases, the strokes, the sounds, the
  spelling, the clock and numbers that were said need no model at all.
- While Work IQ is on, "bar chart of ..." without numbers is left to it, and what the model made up
  is marked "(not from Work IQ)".
- A picture is made from numbers and points by CanUEven's own code. Nothing the model writes is run.
- `bridge/features/strokes/strokes.txt` is other people's work: strokes from "Make Me a Hanzi"
  (Arphic Public License, `ARPHICPL.TXT` beside it) and sounds from Unicode's Unihan. **The owner
  should know this before the release:** that one file stays under its own licence, which allows
  passing it on, changed too, as long as the licence and the notice at its top stay with it.

## For the other lanes: how to draw

`screen()` of a tool may answer `{ words, texts, pictures }` instead of lines; `glasses/draw.js` says
how, with the limits. `words` is the same screen as lines of text, for a screen reader and for
glasses that take no pictures. Ready to use: `bigTime("4:59", { top, bottom, words })`,
`bars(rows, { top, bottom, words })`, `character(...)`, `bigWords(text, w, h)`, and in
`glasses/raster.js` `makePicture(w, h)` with `line`, `box`, `dot` and `ring` (a part of a circle, for
breathing or progress). `glasses/display.js` sends only the pieces that changed.

## What images can do

| | Measured in simulator 0.9.5 | Even's documentation |
| --- | --- | --- |
| Largest image | 288 x 144; 289 or 145 is refused | 288 x 144 |
| Images on a page | 5 were accepted | at most 4 |
| Speed | 7 to 15 ms for 288 x 144; four in 37 ms | at least 100 ms apart; whole display about 800 ms |
| Levels | 16 accepted, 9 to 15 look the same | 16 |
| Form | 4 bits or 8 bits a pixel, both work | the same |
| With text | side by side works; black hides text behind it; swipes still arrive | the same |
| Motion sensor | not there at all | values without a unit or direction |

## Decided

- **No compass, level or metronome.** The glasses report no compass direction. Their motion values
  have no stated unit or direction and the simulator has none, so a level could not be checked by
  anyone here. A picture arrives up to a few tenths of a second late over Bluetooth, unevenly, and
  there is no speaker: a metronome would keep bad time.
- **The strokes are a file in the repository (1.4 MB), not a package.** The package holds 9,580
  files, which is slow to install on Windows.
- Digits, bars and strokes are drawn by code, not with the phone's fonts: the same on every phone.
- A comparison is drawn only for things that are measured in the world (calories, height,
  population ...) or when "chart" is said. Others stay ordinary questions.

## What was tried, and what was not

(see the end of this file, filled in after the reviews)
