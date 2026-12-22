# Faults found by the whole day (bridge/test/real-day.mjs)

On the development branch and claude/lane-joined, on Linux only. The day found no fault that loses or
leaks anything, stops the app or breaks a screen.

## Small, repaired on the development branch since: "Ask" with an empty box did nothing

On the phone page, pressing Ask (提问) without typing anything moved nothing and said nothing. On the
development branch at 86bd502 it now puts the cursor in the box. Nothing left to do there.
