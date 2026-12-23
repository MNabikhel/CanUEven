# lane-everybody: the screens and the glasses for everybody

Everything below was tried in Chromium with a stand-in model, or with the modules and stand-ins.
**No real screen reader, phone, Windows contrast theme or glasses were used.** What a screen reader
hears was checked in the browser's accessibility tree and by recording what the page announces.

## What a person can do now

**Keyboard only (computer screens).** The keyboard stays where the person is after Save, Undo, Put
away, building, deleting notes and cards, choosing a service, and typing into an app. Escape closes a
delete question and the "Put away" question. An app's display shows its focus. A click or a tap is not
moved: the page does not jump and no phone keyboard opens.

**Screen reader.** A change in an app or tool on Try it is read out once (not a timer's seconds); a
delete question is read with its buttons; Flash cards says how many lines were left out; download
progress is read once, not at each percent; "Example" is part of an example card's name. On the phone
page: an ended recording is read out, a timer is read in words, a list line says whether it is ticked
and where it is, and nothing under the large letters can be reached.

**Large text, zoom, small windows.** The computer's screens follow the browser's text size. At 400%
the phone code fits in the window. Settings choices and example words are no longer cut at 320 px.

**The chat on the computer.** The keyboard is kept after a choice and Escape closes; a question for a
yes is read whole and once; it follows the text size; nothing is hidden behind it while tabbing.
One change of design to confirm: in a window 500 px high or less (a phone lying down, high zoom) the
chat stands at the end of the page instead of over it, so one scrolls to reach the field.

**Touch.** Targets on the computer screens and the phone page are 44 px on a touch screen (a link
inside a sentence may be smaller).

**High contrast (forced colours).** The glasses pictures stay green instead of black; focus, the
chosen tab, a button that is off and the interpreter's microphone dot can be told apart.

**Slow hands.** A tap on Talk just after a recording sent itself no longer stops the answer. "Done"
after a change stays 6 s instead of 3.

**Glasses.** A question no longer throws a flash-card round away. Holding the touchpad on "Do this?"
no longer cancels what was to be confirmed (double tap still says no).

**Stopping a build without speaking.** On the glasses a tap on the building screen asks "Stop building
this app?" and a second tap stops it; a double tap only hides the screen. On the phone page the button
says "Stop".

**Answering an app without speaking.** An app that is listening can be typed to on the phone page.

**An order and a question in one sentence, on Try it.** The page now takes both, as the phone does.

## Left, and why

- Some actions have only touch or only voice: "close", "go back", bare "stop" and "next" go to the
  model; no words remove a shopping list. Told to lane-talk, which owns the spoken rules.
- The chat box on the computer still loses the question in "set a timer for 10 minutes and what is
  basil": the timer starts and nothing is said about basil (bridge/chat/engine.mjs, seen in Chromium).
  Told to the main chat.
- Six faults in the joined screens (memory card under the chat, focus after Remember or No, among
  others) were sent to lane-joined-apps, whose files they are in; not rechecked here.
- A finished timer and focus redraw each second for a while (the only signal: there is no sound).
- "Asking..." is not read out while an answer is on its way (the page speaks only when a turn ends).
- On the phone page's "Do this?", the Talk button still asks a question, which counts as no.
- The talk delete question on My things has no group and no Escape.
- The chat: "Thinking..." and "Forget it now" are not read out; a list order is read twice in different
  words; "clear my list" goes to the model (chat's own logic, lane-chat's).
- With 32 px text in a 320 px window, typed words run past the field's edge.

## Checks

Full `npm test` on 7f93f2ca (lane-joined 2f2b18b0 and lane-joined-apps 94288f11 merged): 3264 passed, 0
failed, 3 skipped, on Linux, at 02:12 UTC on 23 December. No pull request, so no runs on GitHub. A second
reader who built none of it read and tried the first part of the work, before the chat page, the
build stop, the typed answers and the joins; its four faults are repaired. The rest had one reader.

## Not tried

Real screen readers, Safari, Firefox, Edge, real touch hardware, scanning the code at 400%, the glasses
simulator, real glasses, a real sign-in.

## Words for README.md, "What was tested, and what was not" (main chat's file)

"Keyboard-only use, large text and zoom, high-contrast colours and touch targets were checked in
Chromium with stand-ins. No real screen reader, Windows contrast theme or touch screen was tried."

docs/security.md: nothing to change.
