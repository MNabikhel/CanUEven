# Confirmed faults of round 1, for the lane day (read only; this branch is never merged)

(7) A reminder set or removed on the computer reaches the glasses' first screen only minutes later; a removed one keeps counting down
where: bridge/app.html, askDay()/dayIsOver() (DAY_MS = 5 min); bridge/features/reminders.mjs 'GET reminders-due'; bridge/glasses/reminders.js look()
proof: Real server and real page in Chromium (rv-work/check-a/p1.mjs). At 10:50 I set 'Remind me at 11 am to call the client' in Try it and pressed 'Do this'. The glasses still said only 'Local AI ready. Tap to talk.' after 3, 43 and 103 s. It appeared only once the clock had moved more than 5 minutes. After removing it on the computer ('cancel the client reminder', 'Do this'), the glasses went on with '5 min', '4 min', '3 
repair: The page already asks 'reminders-due' again and again while it is open. Add a small mark of the reminders file (count and last change, no words) to that answer, and call askDay() when the mark changes. One line on the computer, two in the page, and one check. Not built or tried by me.

(8) With a card taken along, any timer or second reminder pushes the next reminder off the first screen, even 5 minutes before it is due
where: bridge/glasses/day.js, dayPicture(): `if (notes.length > 1 || ...) return null`; bridge/glasses/along.js note()
proof: p1.mjs, real page. Reminder alone: '5 min | 11:00 AM Call the client'. With a card: the same plus 'With you: 1'. With card and 40 min timer: '40 min timer: up at 11:35 AM | With you: 1', and no word of 11:00. With card and a reminder said on the glasses: 'Leave: up at 11:15 AM | With you: 1', so the later one is named and the nearer one is not. After 'Done with these' the 11:00 is back at once. docs/glasses.md descri
repair: In dayPicture(), when a day is known, leave the cards' line out of the count and out of the picture if another line runs. The notes need their kind for that: glasses/index.js drops it in `get notes`. The cards stay reachable by 'Show what I took along'. Change the one sentence in docs/glasses.md. Not built by me.

(25) 'What are my reminders today?' and 'When is my next reminder?' go to the AI, which is not told of them
where: bridge/features/reminders.mjs line 286
proof: p1.mjs with a reminder kept for 11:00. 'What are my reminders?', 'What reminders do I have today?', 'Show my reminders for today' and 我今天有什么提醒？ are answered by CanUEven. 'What are my reminders today?', '... for today?', 'Do I have any reminders today?', 'When is my next reminder?' and 'What's my next reminder?' went to the stand-in model, and the request held nothing of the reminder.
repair: Allow '(for) today' behind the sentences of line 286 and add 'when is / what is my next reminder'. Tried in a copy with a kept reminder: three of them (today, and both 'next' forms) then show the list, and the reminders checks stay green. With no reminder at all, bridge/features/timers.mjs line 291 answers and needs the same words.