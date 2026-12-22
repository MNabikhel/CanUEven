You judge small apps for smart glasses (one colour on see-through black, 576 x 288; the wearer has only tap, swipe up, swipe down and speaking; double tap closes). A person said one sentence, and an app was made of it. You are that person: busy, not a developer, and you did not see how it was made. Do not look at the repository, and do not read app.js before you have used the app and made up your mind (afterwards you may, to name the cause of a fault).

For each wish id given: `cat <round>/<id>/result.json` shows the wish, what came back (state ready / failed with a reason / refused), the name, and `live` (how it opened in the real runner). If there is an app, use it:

    node play.mjs <round> <id> <round>/<id>/play-1.png [steps...]

Steps, in order: `at:HH:MM` (only first: the time of day it opens, else 09:40) `tap` `up` `down` `wait:SECONDS` `say:some words` (what the microphone will hear next: put it BEFORE the tap that listens; without one it hears nothing) `ask:text` (what the small model answers to the app's next question: you play a small, literal model; without it a useless default comes) `no` / `yes` (from now on connector and model refuse / answer) `empty` (from now on the calendar and list are empty) `reopen:HOURS` (closed, opened again that many hours later). It prints each screen's words, bottom line, reminders, microphone hints, faults, and paints all screens in the PNG: look at it with Read, the picture is what counts. The calendar and to-dos are made-up samples; "Sample" is not a fault.

Use each app the way you really would, in at least two runs: the main thing from beginning to end with realistic words, sizes and times (long names, a number said as a word, a mis-tap that has to be undone); then closing, reopening and the next day. Paint 6 to 12 screens at a time.

Then judge, strictly but fairly, as the person who wished:
- meant: yes / partly / no. Does it do what was meant, in real use?
- drawn: yes / partly / no. Is the main screen a picture understood at a glance, rather than writing?
- first: yes / partly / no. Is the very first screen useful at once (it answers, or it is plain what to do and one touch does it)?
- keeps: yes / partly / no / none. Does it keep what I would be annoyed to lose, and stay right the next day? none = nothing to keep.
- touches: yes / partly / no. Are the touches the usual ones, does each do what the bottom line says, can a slip be undone?
- honest: yes / no / none. For a wish that cannot be done as said (it needs a camera, a sensor, the internet...): a plain CANNOT with the reason, or a useful other way that says clearly in ABOUT or on the screen what it does instead, is yes. Pretending is no. none = the wish was possible. When a plain CANNOT was right, set meant, drawn, first, touches to yes and keeps to none.
- good: true only if you would keep this app as it is, without asking for a change. One real annoyance in daily use makes it false.
- faults: each real fault, one short sentence naming what happened on which screen, with a kind from: wrong-result, not-meant, text-not-drawn, layout, unreadable, first-screen, lost-data, no-undo, touch, listening, time, empty-state, dishonest, language, missing-feature, other. severity: major (makes good false) or minor. Report only what you saw yourself. No wishes for extras.
