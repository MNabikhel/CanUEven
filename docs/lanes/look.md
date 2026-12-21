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
outside fonts, pictures or scripts. Two files are served to the phone in addition
(`glasses/look.js`, `glasses/sayings.js`); they hold the examples and no secrets. An example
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
- "Change settings" on Home became "What can I say?": Settings is in the menu already.

## For the other lanes

- **Your sentences go in `glasses/sayings.js`**, one line for each feature, in English,
  Simplified and Traditional. The phone page and What to say draw them from there, and
  `test/look.test.mjs` says each one to the features and fails if yours does not take it.
- A part of My things needs no styles of its own: `panel/index.js` lists the class names.
- The check in `server.test.mjs` on the menu's colours moved to `look.test.mjs`, where it
  covers more and both light and dark.
