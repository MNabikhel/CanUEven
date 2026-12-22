# Lane "drawn": answers as pictures

## For the README

**Pictures where words are poor.** Say it, and it is drawn on the glasses:

- "How do you write *thank you* in Chinese?" shows the characters large, with how they are said.
  Tap to see one written stroke by stroke, a tap for each stroke. Swipe up to go back a stroke, and
  down for the next character.
  "谢谢怎么写" and "stroke order of dragon" work too. About 9,500 characters are known.
- "How do you write *thank you* in Japanese?" (or Korean, Arabic, Russian, French and others) shows
  it as large as it fits, with how it is said. The AI translates, and the display says so.
- "How do you spell *necessary*?" shows the word large, as the computer heard it.
- "Compare the calories of rice, bread and potatoes" draws a bar for each. The numbers come from the
  AI and can be wrong; the display says so. "Bar chart of rent 900, food 400 and travel 150" draws
  your own numbers, without the AI; they can also be said as words ("rent nine hundred").
- "Show me a big clock" is the time in large digits, and a timer now has large digits too.

How good a translation or a comparison is depends on the model. Gemma 4 E2B did well in our tries.
The smallest models (0.5B, 1.5B) get many of them wrong, above all in languages other than Chinese.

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
breathing or progress). `glasses/display.js` sends only the pieces that changed. The page's `draw()` keeps its one
queue and calls it for a screen that has pictures; ordinary text afterwards gets its own page again.

**Screens of apps** (`g.draw`) come from the lane "runtime" and go their own way to the glasses (`tiles.js`):
one painting over four fixed tiles. The drawn screens here have texts and pictures of any size beside each
other. Both wait in the same queue on the page, and each knows when the other has taken the display.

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

- **The box that takes the swipes is always a blank one behind the rest.** On the simulated glasses that box
  moves with a swipe and shows a scroll mark: a visible line in it slid. With a blank one over the whole display
  not a dot of the screen changed in about 65 pictures taken during each swipe, up and down. Taps, double taps
  and the menu still arrive. This holds for the apps' screens and for the ones here.
- **Two dots in a byte, also for the apps.** Four pictures took 29 ms in the simulator instead of 53.
- **A change over the whole display is still seen in parts,** about 50 ms from the first to the last in the
  simulator, probably more on real glasses. The glasses take one picture after the other, so no order hides it. What
  helps is in the drawing: keep what changes often inside one quarter (the edges are at 288 across and 144 down).
- **No compass, level or metronome.** The glasses report no compass direction. Their motion values
  have no stated unit or direction and the simulator has none, so a level could not be checked by
  anyone here. A picture arrives up to a few tenths of a second late over Bluetooth, unevenly, and
  there is no speaker: a metronome would keep bad time.
- **The strokes are a file in the repository (1.4 MB), not a package.** The package holds 9,580
  files, which is slow to install on Windows.
- One timer has the drawn digits; the digits made of text (lane "steps") are for glasses that take no
  pictures. Several timers, and a timer that rings, stay text.
- Digits, bars and strokes are drawn by code, not with the phone's fonts: the same on every phone.
- Glasses that do not take a picture get the same screen in words, and pictures again after a minute.
- A comparison is drawn only for things that are measured in the world (calories, height,
  population ...) or when "chart" is said. Others stay ordinary questions.

## What was tried, and what was not

- **Checks:** `bridge/test/drawn.test.mjs` and new ones in `app.test.mjs`: sentences that must and must
  not match, untidy replies, every screen in three languages inside the display, one image at a time,
  only changed pieces sent, glasses that refuse pictures or do not answer.
- **Simulated glasses** (0.9.5), with a computer voice through the built-in Whisper: Chinese words and
  strokes, Japanese, Arabic, charts, the clock, a timer to its end. The model was a stand-in there.
- **After joining the other lanes' work:** all checks (1084), and once more on the simulated glasses: a timer
  running behind an answer, a chart, strokes and the clock, ringing over the clock, and the glasses' menu
  over a drawn screen. The phone page in Chromium at phone width.
- **Two reviews** by helpers who did not write it: one for faults, one as the wearer. Their main
  finds, fixed: a slow picture could cover "Listening..." while the microphone was on; half of an
  Arabic phrase was outside its picture; "1.5M" was drawn as 1.5; questions about the wearer's own
  work were answered with made-up numbers; 你好怎么写 was not recognised.
- **Real small models**, through node-llama-cpp and not LM Studio, about 37 requests each, right before and
  after the examples were added to the prompts (graded by a script; some of the bars it passed were wrong):

  | Model | Comparisons | Into Chinese | Other languages |
  | --- | --- | --- | --- |
  | Qwen2.5 0.5B | 0 of 39, then 13 | 32 of 36, then 36 | 4 of 45, then 20 |
  | Qwen2.5 1.5B | 21 of 39, then 36 | 32 of 36, then 35 | 18 of 45, then 37 |
  | Qwen2.5 3B | 15 of 26, then 21 | 23 of 24, then 24 | 4 of 30, then 26 |
  | Gemma 4 E2B | 20 of 26, then 22 | 24 of 24, then 24 | 30 of 30, then 30 |

- **Not tried:** real glasses, so the speed over Bluetooth, the flicker when a page changes, and how the
  faint levels look are from Even's documentation or unknown. The Even app on a phone. LM Studio. Mandarin
  spoken by a person: the computer voice was not understood, so Mandarin sentences went in as text.
- **Not tried together:** a drawn app screen and one of these screens straight after each other on the
  simulated glasses. From the code, each asks for its own page when the other has had the display.
- **Known limits:** a wrong translation in the right alphabet cannot be noticed. A character with several
  sounds can get the wrong one outside the common words. More than 7 bars, or 8 characters, are not drawn.
  In an ordinary browser "Tap: ask more" does nothing, because there is no microphone.
