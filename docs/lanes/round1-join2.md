# Confirmed faults of round 1, for the lane join2 (read only; this branch is never merged)

(1) After a paused timer is removed with a double tap, the next timer or reminder shows for one second and vanishes, and the one after it does not ring
where: bridge/glasses/timer.js, tick() (line 496 to 498)
proof: Real server and real glasses code with a clock that I moved. Two reminders (10 and 20 minutes) plus a tea timer; tap (open), tap (pause), double tap (removed), double tap (close). When the first reminder was up, the ringing screen was there at one tick and the first screen was back at the next. The second reminder never appeared. Control without the removal: it rings and stays. Cause: the ringing view copies the old 
repair: One change: `view = { ...view, gone: undefined, back }` in tick(). Tried in my own copy: both reminders then ring and stay. tools.test.mjs (29) and glassapps.test.mjs (108) still pass there. Add a check that removes a paused timer, lets another run out and ticks a few times.

(2) A saved reminder that falls due during a talk is not shown at the bottom of the notes, though the guide says so
where: bridge/glasses/reminders.js has no due(), which stage.js dueLine() asks every tool for; the promise is in docs/glasses.md lines 244 to 246
proof: Real server and page in Chromium (o.mjs). An 11:00 reminder typed on the computer and saved, an 11:05 one spoken on the glasses, talk started. In 25 s of watching from 10:59:58 the lowest line stayed "Tap: tick   Hold: talk ...". At 11:05:00 it became "11:05 AM Leave". The 11:00 one came only after the pause ("Reminder, today 11:00 AM, Call the client"). It is late, not lost.
repair: Add due() to reminders.js: the waiting items as { id, text: time and label }, with the "hidden" words where the label may not be shown. Tried in my copy: "11:00 AM Call the client" appeared at 11:00:09, and both reminders shared the line at 11:05. reminders.test.mjs still passes (20).

(27) A timer that ends while the AI is thinking shows nothing until the answer is there
where: bridge/app.html, free() (line 822)
proof: p2.mjs, real page. Egg timer of 5 s, then a question with a model that takes 20 s: only 'Thinking...' at 4, 8, 12, 16 and 20 s, then 'Time's up / Egg / 0:15 ago'. The code says it is meant so ('never over the microphone or a question').
repair: Smallest: one sentence in docs/glasses.md, which now says that a timer 'takes the display when time is up'. Better: say that the time is up in the bottom line under 'Thinking...', which is already redrawn every few seconds. Not built by me.

(29) With the laptop closed during a question the glasses go on saying 'still working'
where: bridge/app.html, waited() (line 1047) and upToDate()
proof: p2.mjs, server frozen with SIGSTOP during a question, looked at for 90 s. In this version the display stayed on 'Thinking...', and a double tap then showed 'No connection to the computer.' at once. In 0.6.0 I also read the bottom line: 'still working, 8 s', 28, 48, 68, 88 s with 'Tap: stop', then 'Not ready: Can't reach the computer.' The limit of 330 s is from the code, not waited for.
repair: In waited(): when the last sign of life failed (health is null), say 'No answer from the computer' in place of 'still working, n s'. The question need not be stopped. Not built by me.