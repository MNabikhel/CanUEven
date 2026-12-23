# Test round 1: the new glasses screens (lane-screens)

Head **941d1a52**, in the live rig with stand-ins and in the painted pictures, English and Chinese.
"repeated: yes" means a second agent did it again. Not tried: Even's simulator, real glasses, a
connected calendar's confirmation, Traditional Chinese on the rig, reminders actually ringing in English.
**Nothing rated "a lot".** All data made up.

## 1. somewhat: with the model away, a timer is refused too
941d1a52. Model server unreachable (at start, or closed later); say "set a timer for ten minutes".
Expected: what needs no AI still works. Seen: "Not ready: … Nothing was recorded." When the server
closed after start it says "No AI is chosen yet" (may depend on the rig having saved no choice).
repeated: yes

## 2. somewhat: error and not-ready screens: a wall of small text, nothing on the lowest line
941d1a52. Model down; speech command failing; model answering 500; painted scene `messages`.
Expected: one short large thing, and on the lowest line what a touch does. Seen: up to 11 equal lines;
"Tap to try again." in mid-screen; "The speech-to-text command failed (exit code 1)."; "The model server
answered 500: Internal server error". In Chinese the first sentence stays English.
repeated: yes (Chinese seen for the speech failure; other sentences painted only)

## 3. somewhat: taking back says "restored" and often names nothing
941d1a52. a) list, add 香蕉, 撤销 → "已恢复：香蕉" while 香蕉 was removed (English "Back as it was: milk").
b) set any new timer or reminder, "undo" / 撤销 → the whole screen is "Back as it was." / "已恢复。".
Expected: says what was taken back. The same act is elsewhere "Taken back." with a large tick, and 撤回.
repeated: yes

## 4. somewhat: "cancel the reminder" also offers plain timers
941d1a52. A 5-minute timer and a reminder "water plants"; "cancel the reminder" / 取消那个提醒.
Seen: "Which one should stop? 1/2" with the plain timer first. Expected: the only reminder.
repeated: yes

## 5. somewhat: a long answer's lowest line does not say that a tap talks
941d1a52. A 5-page answer, page 1: "1/5   Swipe: move". A tap starts the microphone.
repeated: yes

## 6. somewhat: stop and cancel confirmations are one small line with no way shown
941d1a52. "cancel the timer" (choose one) or "cancel all timers": only "5:00 timer: stopped." /
"All timers stopped.", no tick, no lowest line, stays until touched.
Expected: like the "Taken back." card. repeated: yes

## 7. somewhat: "start the stopwatch" on a stopped one does nothing and says nothing
941d1a52. "start the stopwatch", swipe down, double tap, say it again: stopped, "Tap: go on …".
May be meant (comment in glasses/stopwatch.js). repeated: yes

## 8. somewhat: a second push-up counter is made without saying one exists
941d1a52. "make me a push-up counter", build, count 2, close, "make me an app that counts my push-ups".
Seen: a new one at 0, listed first; the old one still holds 2 (nothing lost). repeated: yes

## 9. somewhat: one failed order shows as two crossed lines
941d1a52. "set a timer for ten minutes and remind me to call Bob": "When? Say, for example: …" and
"Not done: remind me to call Bob." repeated: yes

## 10. little: an order joined with a question has no "Up: take back"
941d1a52. "set a timer for ten minutes and what is the capital of France". repeated: yes

## 11. little: lowest lines that leave out a touch that works
941d1a52. Time-up: "Tap: stop   Up: +1 min", double tap also closes. First screen with a last answer:
no "Double tap: leave". repeated: yes. Home By: no "Double tap: close". repeated: no

## 12. little: "Which one should stop? 1/1" stays with one choice
941d1a52. The other timer rang while asked and was stopped. repeated: yes

## Seen once, not repeated (little)
- 清空购物清单, 清空清单, "clear the shopping list" go to the model ("Nothing was done. This is only an answer.").
- A restored list keeps the header "已恢复：…" after focus was started in between, items joined by ", ".
- A kept note breaks as "…level 3, row / F" (painted).
- "Please wait" stands mid-screen, not on the lowest line (painted, rule 11).
- `node test/screens/render.mjs <out> apps` paints nothing (features/off.mjs imports node modules), and
  stopwatch, counter and Home By have no painted scene: these screens go unchecked.
