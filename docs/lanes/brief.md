Your day at a glance (the first screen of the glasses)

WHAT CANUEVEN IS. An assistant for Even Realities G2 glasses: a green one-colour display of 576 by 288 dots, a microphone, no camera, no speaker, touches (tap, double tap, swipe up, swipe down). It runs on the owner's own computer (Node.js, folder bridge/). A page on the phone (bridge/app.html) draws on the glasses. Read first: CLAUDE.md, docs/product.md, docs/design.md, docs/glasses.md ('The rules of a screen'), .claude/skills/verify/SKILL.md, bridge/glasses/lens.js. Start from origin/claude/lane-joined. Your branch: claude/lane-day. Push only there. Never open bridge/.env or bridge/.bridge-token.

WHY. Today the first screen (homeShapes in bridge/glasses/voice.js) is a clock, 'Local AI', up to two text lines and a hint such as 'Say: Open Time Plan'. The product's best picture, the day as one strip, is hidden behind saying 'open Home By'. The goal: the wearer looks up, has said and opened nothing, and knows in one second what is next and how long they have. No AI model has any part in it, so nothing can be misunderstood.

THE FIVE SCREENS. Plain code picks one from the clock, the calendar, reminders and timers. Use only sizes and lights from lens.js; scenes.test.mjs refuses others. The rows below are a proposal; adjust them after painting.
1. FREE. The clock stays large where it is today (size 96). Under it one line, size 24: 'Free until 10:30', or 'Next 10:30, Budget review'. Under that, one strip across the width from now to the end of the day: filled quiet blocks for meetings, the next one bright, small marks for reminders and for a running timer's end, a small house at the right end. Small hour numbers under it. As the day passes, the strip gets shorter.
2. SOON (something begins within 60 minutes). The large thing becomes the minutes: '24 min'. The clock moves small to the top right. Line: 'Budget review, Room 4'. Same strip.
3. IN A MEETING. Nearly dark: no large digits, no title. Only a thin bar with what is left, and small and quiet '25 min left' and the clock.
4. JUST FREE. For ten minutes after a meeting: clock large, 'Free until 14:00' or 'Free until home', strip.
5. DAY DONE. Clock large, empty strip, the house bright.
Overlapping meetings are one block. At most 8 pieces, then '+2'. All-day events never become blocks or 'next'. A long title is shortened; a time or the minutes never.

LINES OF RUNNING TOOLS. A timer or list already leaves a line on this screen, and a swipe down opens it only if the display really shows that line's text (does() in bridge/glasses/index.js). Keep that. With one such line, it takes the place of the hour numbers under the strip, with its arrow. With two, or with a line whose 'ends' is set, show today's screen without the strip. A ringing timer still takes the display. Tap, swipe and double tap keep today's meaning: change no touch.

TAKE AWAY. The rotating 'Say: ...' hints once there is a day to show, and the words 'Local AI' always. 'Cloud AI' and 'Work IQ' stay: they are warnings.

STAGE A: NO CALENDAR. The strip shows what CanUEven itself holds: reminders (readReminders in bridge/features/reminders.mjs) and timers on this page. With neither, the clock stands alone. Never made-up data; ignore the sample calendar (kind 'example'). This stage must be able to ship by itself.

STAGE B: THE CALENDAR. Separate commits, OFF by default. Reading the calendar regularly without a question is a new place to look, so docs/product.md needs the owner's yes before this is merged. Build it, say clearly in your report that it waits for that yes, and do not switch it on for anybody. The wearer switches it on by saying 'show my day on the first screen' (Chinese too): a card says what will be shown and that titles travel over the Wi-Fi to the phone; a tap is yes, a double tap no. Or with a tick on the computer under Connectors. 'Hide my day' switches it off at once.

HOW TO BUILD IT
- New bridge/glasses/day.js: a pure function (now, pieces, notes, language, 12 or 24 hours, how old the data is) -> { shapes, words, bottom }. For the strip's drawing look at strip() in bridge/glassapps/included/home-by/app.js. Do not change that app.
- New bridge/features/day.mjs: 'GET day' answers { pieces: [{ kind, title, start, end, where }], readAt, missing }. Read calendars as features/brief.mjs does (connectorsFor, a 3-second limit for each place), obey 'What the assistant may use' (assistant/allowed.mjs) and mayShow({ encrypted }). Ask for the whole day with 'from', otherwise finished meetings are missing. Write nothing to disk but the one yes. Leave out Work IQ and to-do services. Put nothing about titles in the log.
- bridge/connectors/index.mjs: every read through call() goes through remember(), which notes what the person was last SHOWN and guards changes after a yes; it also counts as a question. A background read must do neither. Add a quiet read for this and a check for it.
- bridge/app.html, homeDrawn, homeKeyOf, goHome and the once-a-second look: they already redraw only when the picture changed. Change the picture at most once a minute while idle. Ask 'do/day' at the start, every 5 minutes, and after a reminder changes.
- LOST CONNECTION: today the first screen turns into words when the computer cannot be reached, and lines of running tools disappear. For that one reason only (health is null), keep the day, the running timers and the lines of tools that live on the phone's page, with a quiet 'No connection' on top, and let a swipe down open the first line. All other 'Not ready' reasons stay as today. Another team (Take it along) relies on this.
- OLD DATA: after 15 minutes without an answer show 'as of 9:10'. After an hour, or past midnight, drop the calendar pieces.
- English, simplified and traditional Chinese.

YOUR FILES: glasses/day.js, features/day.mjs, glasses/voice.js, app.html, connectors/index.mjs, panel/connect.js (the tick), one line each in features/index.mjs and, if a tool is needed, glasses/index.js; docs/glasses.md and docs/security.md. Do not touch panel.html, panel.js, panel/look.js, panel/setup.js, glasses/sayings.js or glasses/stage.js.

ORDER AND TIME. Hours 1 and 2: the pure function and painted pictures of all five screens (node test/screens/render.mjs), looked at and corrected before anything is wired. Then stage A in app.html, lost connection, stage B, both languages. Stop adding at 08:45 UTC; then all checks, a reading of the whole change as a reviewer, the simulator. Finished by 10:30 UTC. If time is short, drop stage B, never the quality of the five pictures.

ASK YOURSELF at the start and at the end: would a wearer miss this if it were gone? If the painted pictures are not clearly better than today's clock, say so and stop.

DONE WHEN
1. Painted pictures of all five screens in English and both Chinese forms, with 12 and 24 hours, a long title and a full day; nothing outside the edges, no time cut.
2. A check plays ten made-up days minute by minute (empty, back to back, overlapping, all-day, past midnight, clock change, more than 8 pieces). At every minute the large number equals one worked out separately, and the picture changes at most once a minute while idle.
3. One-second test: two fresh helpers who have not seen the code get each picture and answer 'what is next, and how long?'. At least 11 of 12 right, compared with today's first screen. Say that these were helpers and not people.
4. Checks for: no calendar read before the yes and none after 'hide my day'; the encrypted-only tick; the assistant's switches; the sample calendar never shown; a background read changes neither what the person was last shown nor the count of questions; no title in the log or on disk.
5. Connection cut in the middle: the timer runs on, its line opens with a swipe, 'No connection' is shown, old data is marked and then dropped.
6. Tap, swipe down and double tap do exactly what they did. Existing checks are changed only where the removed words stood.
7. A day played in Even's simulator, with pictures. The whole check suite is green. The report says that nobody has seen it on real glasses, and that stage B waits for the owner's yes.

NOT IN IT
The note from the last meeting, the time to leave, connected to-do lists, Work IQ, joining Next Meeting and Meeting Pilot, a card that asks something after a meeting, new meanings for any touch, any use of an AI model, changes to Home By.