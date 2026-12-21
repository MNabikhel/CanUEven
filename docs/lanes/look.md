# The lane "look": what it looks like

## For the README

**The page on the phone** opens with the glasses' display, green on black, as it is on the
glasses. Below it are one large Talk button, a line to type in, and sentences to say: tap one
and it is asked. It follows the phone's light or dark setting.

**What to say**, a new screen on the computer, lists what the glasses understand, in English or
Mandarin. Press **Try** beside a sentence and **Try it** shows what the glasses would show. A
timer, a list and a quiz work there too, with buttons in place of the touchpad.

## For the security notes

Nothing new travels and nothing is kept. The pages still load everything from the bridge: no
outside fonts, pictures or scripts. Three files are served to the phone in addition
(`glasses/look.js`, `glasses/sayings.js`, `glasses/keyboard.js`); they hold no secrets. `health`
now also says whether Simplified or Traditional characters were chosen in Settings. An example
that is tapped is an ordinary question and goes where questions go, a cloud service included.

## What was decided

- Three directions were drawn and compared: the display as a black lens at the top of a quiet
  grey page; a printed quick-start card with very large blue type; a dark case with a round
  touchpad. The first was chosen, because the display is what is being bought. The large
  sentences of the second went into What to say.
- Pure black appears only where the glasses' display appears. Buttons are pills, places to
  type are not.
- All colours are names at the top of `panel.html`, `app.html` and `app/splash.html`, once for
  light and once for dark. `test/look.test.mjs` measures them and refuses other colours.
- On Home, the help for when the phone does not connect is folded under "If it does not work".
- What a swipe shows in a list or a quiz is now read out on the phone page and on Try it, as a
  tap's result already was.
- The buttons that stand for the touchpad carry its words: Swipe up, Tap, Swipe down, Double tap.
- A timer that rings while another screen is open puts "new" beside Try it in the menu.
- An example for Apps does not write over a description someone was typing.
- In a narrow window the code for the phone stays below the list of what is running. Moving it
  up with styles alone would make the Tab key jump about.
- "Change settings" on Home became "What can I say?": Settings is in the menu already.

## For the other lanes

- **Your sentences go in `glasses/sayings.js`**, one line for each feature, in English,
  Simplified and Traditional. The phone page and What to say draw them from there, and
  `test/look.test.mjs` says each one to the features and fails if yours does not take it.
- If a feature brings its sentences itself (`says` in `docs/lanes/PLAN.md`), keep one of the two
  lists when merging: either copy them into `glasses/sayings.js` or have it read `says`.
- Shared files touched outside styles and markup: `glasses/index.js` (one line, swipes are read
  out), `server.mjs` (`chinese` in `health`), `panel.js` (the new screen, the tools on Try it,
  Home says nothing before the first answer from the bridge), `app/main.cjs` (window colours).
- Not repaired here: after a timer is closed or has rung, the first screen in `app.html` can
  still show the time it had left when it was closed, until something else is drawn.
- A part of My things needs no styles of its own: `panel/index.js` lists the class names.
- The check in `server.test.mjs` on the menu's colours moved to `look.test.mjs`, where it
  covers more and both light and dark.

## What was tried, with what, and what was not

- `npm test`, on Linux. `test/look.test.mjs` is new: contrast in light and dark, every example in
  three kinds of writing, tools on Try it, what is read out.
- Every screen in Chromium, light and dark, at 320, 390 and 1280 pixels wide, with stand-ins for
  LM Studio, the answers and the parts of My things: no sideways scrolling, no errors on the
  page. Also a low window, a phone on its side, and a window zoomed to 200 and 400 percent.
- With the keyboard only: from the menu to What to say, Try, pause, close. Every stop showed a
  ring and none was hidden under the Save bar.
- Three helpers who had not written it reviewed it: one as a designer, one for faults, one for
  accessibility (with axe-core, forced colours, reduced motion and wider text spacing). What
  they found was fixed, except the order on Home above.
- Even's simulator: an earlier state of the page opened there and showed its first screen.
  Nothing was asked in it, and it was not opened again after the last changes.
- **Not tried:** real glasses, a real phone, Safari or Firefox, a real screen reader, Windows'
  own high contrast, the app's window on a Mac or Windows PC, a real model. No Mandarin speaker
  has read the Chinese sentences.
