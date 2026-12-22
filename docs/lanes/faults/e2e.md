# Faults found by the whole day (bridge/test/real-day.mjs)

On the development branch as merged into claude/lane-e2e, on Linux only. The day found no fault that
loses or leaks anything, stops the app or breaks a screen.

## Small: "Ask" with an empty box does nothing

Whose: the phone page (bridge/app.html, `askText`): lane d-phone for the screen, lane-repair-answers
for the logic.

Steps: open the phone page; press Ask (提问) without typing anything. Nothing moves and nothing is said.
A person could take the button for broken. Possible words: put the cursor in the box, or say
"Type a question first." (the computer already has that sentence, server.mjs, `ask-text`).
