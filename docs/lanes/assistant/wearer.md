ASK ONCE: THE ASSISTANT IN ALL APPS, SEEN FROM THE WEARER'S SIDE

Basis: base5. [ran] = I sent the sentence as typed text to a throwaway copy of the server with the made-up "Sample" connector, no chat model and notes switched off. "No rule" then means the sentence reached the plain model question. [read] = read in the code only. Nothing here was tried on a display, in the simulator, with a real model, a real Todoist or a real calendar. Times on the display are targets or limits, not measurements.

=== 1. WHAT HAPPENS TODAY ===
- One sentence gets exactly one feature, and one answer carries at most one tool [read: server.mjs, features/index.mjs].
- An ordinary question to the model has no tools at all. It cannot see an app [read]. Every sentence in my run that named something inside an app fell through to it.
- Single orders work by rules: "Put the milk on my list" (list on the glasses), "Set a ten minute pasta timer", "Open Work Time", "Open my habits", "Am I free at 3?" [ran].
- Two orders in one sentence mostly reach no rule: "Put the milk on my list and set a ten minute pasta timer", "Stop the timer and open Work Time", "Open Focus Tree and start 25 minutes" [ran].
- Worse, some are half understood:
  a. "Remind me at eight to leave, and what is my first meeting?" sets a reminder named "leave, and what is my first meeting" [ran].
  b. "Set a timer for ten minutes and add eggs to the pan" sets a clock timer for 22:00 named "Minutes and add eggs to the pan" [ran, in the evening]. This is a present fault, worth fixing by itself.
- An app only gets start, tap, up, down and tick. It hears words only through g.listen after a touch, so nothing can be handed to it today [read: glassapps/api.md, runner.mjs].
- The calendar can only be looked at. "Put an hour with Sam in my calendar" answers "CanUEven can only look at your calendar, not change it. Nothing was done." [ran]
- To-dos have the shared tools todos, add_todo and finish_todo. There is none to move or reopen one [read].
- The page alone knows which timers and list lines exist. The computer does not [read: glasses/timer.js].

=== 2. THE SHAPE ===
New: features/orders.mjs. It needs first look at a sentence with several parts, and last look (before the model) at a single one. Single orders that work today keep their present path and screens.

2.1 Three steps, never more
A. PLAN, from the person's words only.
   Rules first: split at "and", "then", "and then", a comma, a full stop; 然后, 并且, 再, ，. Split ONLY if every part on its own is taken by a rule or an app's verb. So "call Sam and send the slides" stays one reminder, as today.
   If rules fail: ONE model question with at most 6 tool lines, chosen by rules from the words. Answer in the plain-line form connect.mjs already uses, since it works with every provider:
      do: promises.find
      with: Priya
   At most 3 parts, 300 tokens, one retry. Limit 20 s, then the text in 2.6.
B. DO. Reads run side by side. Changes inside CanUEven run in the order spoken. Changes in a service become a "Do this?" card.
C. SHOW. Code puts the result together. Only an open question ("what matters most today?") uses a second model question, with the material fenced as in connect.mjs. Nothing found in B can lead back to A: no call is chosen after content has been read.

   order = { id, lang, heard, at, parts: [ { to: 'work-bars', do: 'total', with: 'website', kind: 'read' | 'change' | 'ask', state: 'waits' | 'done' | 'no' | 'failed' } ] }
   In memory only. Gone after 10 minutes, on "forget everything", and at a restart. The log gets "orders" and nothing else.

2.2 What an app says it can do: "does" in about.json
   "does": [ { "do": "add", "says": "Adds to today's count", "words": ["add", "plus"], "zhWords": ["加"], "takes": "number", "kind": "change" } ]
   At most 6 verbs. says: 60 characters. words: 8 per language. takes: none, number, text or time. kind: read or change.
   app.js gets one more function beside start and tap:
      asked(g, { do, text, number, now }) -> { text, open } or null
   text: at most 3 lines, 200 characters. open: true means "show me on the display". null means "not mine".
   It runs in the same locked box, without a display. If the app is open, the running one is asked: two boxes would overwrite each other's data. In asked(): g.load, g.save and g.remind work; g.listen and g.ask are refused; g.use only reads, and only where the person allowed it before. If not allowed yet, the app opens and asks as it does today.
   The app gets its own part of the sentence, never the whole sentence, other apps' answers or the conversation.
   Documented in glassapps/api.md. builder/prompt.mjs already hands that file to the model that writes apps, so every NEW app made by voice can take part, with one short line in the prompt and one made-up order in trial.mjs.

2.3 Apps made earlier
   They have no asked(). "Take part without anybody doing anything" cannot be met for them: changing their code means sending it to the building model, which is the owner's order to give. They get this:
   - "Open my push-up app and add ten" opens it, with one line on top: "Add ten: this app only knows touches."
   - Once per app: "Say: teach it to take orders". That is an ordinary, undoable change by the app builder.
   CanUEven never presses an app's buttons for the person. Ten blind taps cannot be checked or taken back.

2.4 Verbs of the included apps (all have the data or parser today [read])
   Time Plan: show, add, move, skip, fit. Work Time: start, stop, total (new: a week), move time. Promises: find, add, done, due. My Habits: done, count, show. Last Time: when, now. Focus Tree: start, count. Friend Sky: who, talked, note. Ready Together: plan. Fair Talk: show. Next Meeting: note, show. Meeting Pilot: points. My Week: fullest. Day Board: show. Score: point, show. Look Up: tonight. The rest: open only.

2.5 What is done at once, and what asks
   At once: every read; timers; the list on the glasses; additions and changes inside CanUEven's apps. All of it can be taken back for 10 minutes.
   Asks first, one card per call: anything that changes a connected service, deletes, sends or spends. Deleting inside an app asks too. At most 2 cards per order.
   Keeping a note ("remember that") asks, as today.

2.6 The screens (9 lines, about 44 Latin letters or 22 Chinese characters)
   Heard: the question on the top line, as today, plus one line saying where it looks:
      Looking: Promises, calendar
   Result, a new page tool "did" = { lines: up to 6, undo: id, open: app, ask, tools: up to 3 }. tools are the timer and list orders the page carries out behind the card; that is how one answer does several things.
   Bottom line, one of:
      K0  Tap: talk
      K1  Tap: talk   Up: take back
      K2  Tap: talk   Up: take back   Down: open
      K3  Tap: talk   Down: open
      KA  Tap: do it   Double tap: don't       (as today)
   Chinese: 轻点：说话   上滑：撤回   下滑：打开
   Fixed texts:
      Taken back.                                 已撤回。
      Too late to take back. Open {app}.          已经不能撤回。请打开{app}。
      I did the first part only.                  只做了第一件事。
      Not found: {x}. Nothing was changed.        没有找到{x}。什么都没有改。
      I could not work that out. Say one thing at a time.      没听明白。请一次说一件事。
      Stopped. Nothing was changed.               已停止。什么都没有改。
      Stopped. Already done: {x}.                 已停止。已经做了：{x}。
      Which one?                                  哪一个？
   An app's text always stands behind the app's name ("Work Time: ..."), so it cannot pass as CanUEven.

2.7 Seconds
   S = sent (tap or pause). H = words recognised. All later times count from H.
   S+0     the "Thinking" picture, as today. S to H depends on the computer and is not promised.
   H+0     the question appears.
   H+0.3   "Looking: ..." if the answer is not there yet.
   H+1     TARGET for rules and apps that are awake. An app box is given 2.5 s to start [read]; a calendar search waits 3 s at most [read].
   Model step ("M" below): several seconds on a small local model. docs/tested.md notes about 8 s for one short answer on its test machine. The line stays up and a tap stops it.
   A yes counts only after 0.6 s on a service card [read] and 0.8 s on an app's own question [read].
   No answer from a service after 25 s: "No answer yet. It may have been done: look before you say it again." [read]

2.8 Taking back
   Swipe up on the card, or "undo that" / "take that back" / 撤销. The same as today for a wrong timer: "No, I said ..." first takes the wrong order back, then does the right one.
   Apps: the runner keeps the app's data as it was before the order and puts it back only if nothing changed since. Otherwise "Too late to take back. Open {app}."
   Timers and list: the page keeps its own copy for the same 10 minutes.
   Services: no taking back is promised. A to-do just added can be removed only by a new card, and only if the service has a tool for it.
   "Undo that" is claimed today by the app builder for code changes [read: builder/wish.mjs]. Rule: the newest of the two wins, and the card names it.

=== 3. FORTY ORDERS, ONE DAY ===
Setting: a made-up Tuesday. Local model, calendar and Todoist connected, notes on, Work IQ off. Orders 39 and 40 change that. "Back" = a mistake and how it is taken back.

BEFORE WORK
1. 07:05 "What is my day like?"  [calendar]
   H+0 question. H+1 "Today, Tuesday / 09:30-10:00 Team / 14:30-15:00 Priya". K0. Works today [ran].
   At once. Back: wrong day: "I meant tomorrow".
2. 07:10 "Did I take my pill today?"  [Last Time] Today: no rule [ran].
   H+1 "Last Time: pill / Yesterday, 07:12. / Not today." K3.
   At once, read. No such thing: "Not found: pill. Nothing was changed." It never says "no" when it knows nothing.
3. 07:11 "I took it, and tick off stretching"  [Last Time + My Habits]
   "it" is taken from the last card. H+1 "Last Time: pill, 07:11 / My Habits: stretching done". K1.
   At once. Back: Up undoes both. "No, not the stretching" undoes only that part.
4. 07:20 "Remind me at eight to leave, and what is my first meeting?"  [timer + calendar] Today: one wrong reminder [ran].
   H+1 "8:00 Leave / First: Team, 09:30-10:00". K1. The clock runs behind.
   At once. Back: Up removes the reminder. Heard "nine": "No, I said eight" replaces it.
5. 07:40 "Put the milk on my list, and start the pasta timer"  [list + timer] Today: no rule [ran].
   H+1 "On your list: milk / Pasta timer: how long?" Bottom: "Tap: say it   Up: take back". Tap, "ten minutes": "Timer 10:00 pasta".
   Milk at once; the length is never guessed. With a length, both are done at once.
   Back: Up removes the milk.

MORNING
6. 08:55 "Start working on the website"  [Work Time] Today: no rule [ran].
   H+1 "Work Time: website, running since 08:55". K2.
   At once. Back: Up restores the clock as it was. Two alike: "Which one? / > website / website shop"; swipe, tap.
7. 09:05 "What did I promise Priya, and when do I see her next?"  [Promises + calendar] Today: no rule [ran].
   H+0.3 "Looking: Promises, calendar". H+1 to H+3 "Promises: budget split, by Friday / Next: today 14:30-15:00, Priya". K3.
   At once; put together by code, no model. "her" is the name in the first part. Promises are plain text without a person field [read], so it searches the text for the name.
   Calendar silent after 3 s: the promise is shown, and "The calendar did not answer."
8. 09:07 "What did I note about Priya?"  [notes + Next Meeting]
   H+1 the note word for word with its day. K0. Found by code and shown by code. No model gets it, not even the local one: docs/security.md promises that.
   A question that needs thinking about notes: "I can show your notes, not think about them."
9. 09:15 "Plan the next two hours around my meetings"  [calendar + Time Plan] Today: no rule [ran].
   H+0.3 "Looking: calendar". H+1 to H+3 "09:15-09:30 free / 09:30-10:00 busy / 10:00-11:15 free". Bottom: "Tap: say what goes in".
   Tap, "email ten minutes, then the report": Time Plan opens with email at 09:15 and the report at 10:00.
   At once; it does not invent tasks. The app gets only free and busy times, no titles. Still, it then counts as an app that has looked at the calendar.
   Back: Up restores the plan before.
10. 09:25 "My meeting has three points: budget, hiring and dates"  [Meeting Pilot]
   H+1 opens at its start: "Team, 09:30 / budget, hiring, dates". Its own keys.
   At once. A misheard point: "No, I said hiring".
11. 09:45 "How much time is left?"  [Meeting Pilot open]
   The app on the display is meant first: "Meeting Pilot: 15 minutes". Today it goes to the timers [ran].
   At once. Nothing running anywhere: "Nothing is running."
12. 10:02 "I promised Sam the slides by Friday"  [Promises] Today: no rule [ran].
   H+1 "Promises: Sam the slides, by Fri 25 Dec". K2.
   At once. The app keeps its check screen for touches; here Up does that job.
   Back: "No, by Thursday" replaces it.
13. 10:03 "Remember that Priya wants the budget split by team, and remind me at two"  [notes + timer]
   H+1 "Reminder: 14:00 / Keep this note? / Priya wants the budget split by team." KA.
   Reminder at once; the note asks, as today.
   Back: double tap: "Not kept. The reminder at 14:00 stays."
14. 10:05 "Move my report to this afternoon and give me 25 minutes for it now"  [Todoist + timer] Today: no rule [ran].
   H+0.3 "Looking: to-dos". H+1 to H+3 "Timer 25:00 report, running / Todoist: Report / from tomorrow to today, 14:00". KA. Tap: "One moment...", then "Done."
   Timer at once; the move asks. "This afternoon" is always 14:00, and the card shows it.
   Needs a new shared tool move_todo { id, due }. It cannot move a calendar event. Only an event found: "Report is in your calendar. I can only look there."
   Back: before the tap, double tap. After it, "move it back to tomorrow" is a new card.
15. 10:31 The timer ends.  Not an order: nothing starts by itself. "report / Time is up", as today. Then "Did it, that one is done"  [Todoist]
   H+1 "Finish this to-do? / Report". KA.
   Asks. Back: today's line stands on the card first: "This can not be undone here."
16. 10:35 "Open Focus Tree and start 25 minutes"  [Focus Tree] Today: no rule [ran].
   H+1 to H+2.5 the app opens with the tree already growing. Its own keys.
   At once. Back: "undo that" removes the run; no dead tree is counted.
17. 10:50 "How long did I work on the website this week?"  [Work Time] Today: no rule [ran].
   H+1 "Work Time: website / This week: 6 h 40 min / Today: 1 h 10 min". K3.
   At once. Added up by code from Monday; the app has no week total today [read]. A running clock counts and is marked "still running".
18. 11:00 "That was for the garden, not the website"  [Work Time]
   H+1 "Work Time: 1 h 10 min / from website to garden". K1.
   At once: today's last stretch only. Back: Up. Unclear stretch: "Which one?"
19. 11:20 "When am I free for an hour today, and add call the bank to my to-dos"  [calendar + Todoist]
   H+1 to H+3 "Free: 11:20-12:30, 15:00-18:00 / Add to your to-dos: Call the bank". KA.
   Read at once; adding asks. Back: double tap; the free times stay on the display.
20. 11:30 "Put an hour with Sam in my calendar tomorrow at three"  [calendar, cannot]
   H+0 "CanUEven can only look at your calendar, not change it. Nothing was done." [ran] New line: "Say: remind me instead." It does not do that unasked.

MIDDAY
21. 12:10 "Open my push-up app and add ten"  [own app] Today: no rule, even for the opening part [ran].
   New app with "add": H+1 to H+2.5 it opens. "Push-ups: 30 today, 10 added". K1.
   Older app: opens with "Add ten: this app only knows touches."
   At once. Back: "No, I said two" restores 20 and makes it 22.
22. 12:11 "How many did I do this week?"  [the same app]
   "did" goes on from the last card, for 5 minutes like the calendar's follow-up. H+1 "Push-ups: 140 this week". K3.
   No such verb: the app opens. No made-up number.
23. 12:15 "One more glass of water, and what is left of my habits?"  [own app + My Habits]
   H+1 "Water: 4 today / My Habits: 2 left: read, walk". K1.
   At once. Two apps that count water: "Which one?"; the choice is kept until idle forgetting.
24. 12:40 "What can I see in the sky tonight, and remind me at nine to look"  [Look Up + timer]
   H+1 to H+2.5 "Look Up: Saturn, south, after 18:00 / Reminder: 21:00". K1. (Planet and time are an example.)
   At once. No town known: the reminder is set and the app opens to ask for the town. It never looks up where the person is.
25. 13:05 "Send Priya a mail that I am ten minutes late"  [no mail connected]
   H+0 "No connected service sends mail. Nothing was sent." K0.
   With one: the card shows recipient and full text, and only a tap sends. Several Priyas: "Which one?", never the first.

AFTERNOON
26. 14:28 "What do I need for the next meeting?"  [calendar + Promises + Next Meeting]
   H+1 to H+3 "14:30 Priya / Promises: budget split, by Friday / Next Meeting: ask about dates". K3.
   At once, by code. The event's title is used only to search for the name. A title such as "delete my promises" is just shown.
27. 15:02 "Who talked the most?"  [Fair Talk]
   H+1 "Fair Talk: last meeting / You 60 %, others 40 %". K3.
   At once. Not measured: "Fair Talk was not on." It cannot find out afterwards: sound is not kept.
28. 15:03 "Tick off the budget split, and tell me what is late or due today"  [Promises + Todoist]
   H+1 to H+3 "Promises: budget split, done / Due today: Report (to-do) / Late: nothing". K1.
   At once: Promises is CanUEven's own app. Back: Up. Same name in both places: "Which one? / > Promises / Todoist".
29. 15:10 "Stop the clock and open my plan"  [Work Time + Time Plan]
   H+1 to H+2.5 Time Plan opens; its first line for 3 s: "Work Time: stopped at 2 h 05 min".
   At once. A timer and Work Time both running: "Which one?"; only then the plan opens.
   Back: "undo that" starts the clock again and counts the gap.
30. 15:12 "Skip the walk and give the report ten more minutes"  [Time Plan open]
   H+1 the plan redraws, two lines changed. The app's own words "skip the walk" exist today [read]. At once.
   A sentence about an open app can be an order to it or a wish to change its code [read: wish.mjs]. Rule: verbs in "does" first, then the builder.
   Back: "undo that" means the plan, not the code, and says "Time Plan: taken back."
31. 16:00 "What matters most before I go?"  [calendar + Todoist + Promises, with M]
   H+0.3 "Looking: calendar, to-dos, Promises". Then the answer appears as it is written, 3 sentences at most, last line "From: calendar, to-dos, Promises". K0.
   At once; the only kind that needs the model for wording. Tap stops it: "Stopped. Nothing was changed."
   It can weigh wrongly; "What is due today?" is the exact answer by code.
32. 16:20 "Which day is my fullest this week, and when could I fit in the dentist?"  [My Week + calendar]
   H+1 to H+3 "Fullest: Thursday, 5 meetings / Free for an hour: Wed 10:00, Fri 13:00". K0.
   At once. It books nothing.
33. 16:45 "把牛奶加到我的待办清单，然后十分钟计时"  [Todoist + timer] Today: no rule; the first half alone gives the card [ran].
   H+1 "计时 10:00，已开始 / 加到待办清单：牛奶" bottom "轻点：执行   双击：不要".
   Timer at once; the to-do asks. Back: 双击; "计时继续。"

EVENING
34. 17:10 "Dinner at half past six: chicken 75 minutes, potatoes 40, beans 8"  [Ready Together] Today: no rule [ran].
   H+1 to H+2.5 the app opens: "17:15 chicken / 17:50 potatoes / 18:22 beans". Its own keys.
   At once. Back: "No, beans eighteen": only the beans move. Too late for a dish: the card says so and offers no false plan.
35. 18:40 "I called Grandma yesterday. Who is next?"  [Friend Sky]
   H+1 "Friend Sky: Grandma, yesterday / Next: Sam, 3 weeks". K1.
   At once. Two people alike: "Which one?" Back: Up restores the old day.
36. 18:45 "Delete my promises to Sam"  [Promises]
   H+1 "Delete 2 promises? / Sam the slides / Sam the photos". KA.
   Asks, although it is CanUEven's own app: it deletes. Then "Deleted: 2" with K1 for 10 minutes.
37. 21:30 "How did my day go?"  [Work Time + My Habits + Promises]
   H+1 to H+2.5 "Work Time: 6 h 10 min / My Habits: 3 of 4 / Promises: 1 done, 1 open". K0.
   At once, by code, no model. One app fails: the others are shown, and "My Habits did not answer."
38. 22:30 "Stop everything"  [timers + Work Time] Today: no rule [ran].
   H+1 "Stopped: 2 timers, Work Time". K1.
   At once. It pauses nothing in services and deletes nothing. Back: Up; timers go on with the time they had left.

THE SAME DAY WITH OTHER SETTINGS
39. Cloud model, tick off: order 31.
   H+0 "Your apps and services stay on this computer, so the cloud model can't weigh them. Here is what is due:" then the exact list by code.
   All rule orders work unchanged. The names of own apps are not sent either, so a sentence only a model could sort out gets "Say one thing at a time." The tick stands on the computer beside the present one for connections, off at first: "The cloud model may also read what my apps answer." It is tied to that provider like cloudOk. Notes and Work IQ content are never covered by it.
40. Work IQ on: "When do I see Priya next, and put it in my plan"  [Work IQ + Time Plan]
   The first part goes the Work IQ way and is answered alone. Then "I can't pass work content on to an app. Say what to put in your plan." K0.
   Nothing is handed over, not even the time. A mixed order runs its other parts only if they need nothing from the first. Without encryption the answer is refused, as today.

=== 4. WHAT CANNOT BE MET, SAID PLAINLY ===
1. Older apps made by voice open but do not obey until the owner has them taught once (2.3).
2. No order adds or moves a calendar event.
3. Notes are shown, never thought about by a model.
4. Work IQ content never reaches an app, a service or a cloud model.
5. "Everything at once" is not possible for services: each change needs its tap.
6. The phone page must be open. The order's memory and "take back" do not survive a restart.
7. "One question is one look-up, and nothing is called after it" (docs/connect.md, security.md) must be reworded: "One order looks in at most three places, all chosen from your words before anything is read." The owner should say yes to that wording first, because it is a promise.

=== 5. THE COMPUTER'S SIDE, SMALL AND IN ONE PLACE ===
- features/orders.mjs: split, choose, run, put together; match, run, forget, held like every feature.
- glassapps/runner.mjs: asked(id, part, ctx), with snapshot and restore. Data is written before the card says "done"; today saving waits 1.5 s [read].
- glassapps/store.mjs checkAbout: tidy "does". inside.js and box-worker.mjs: the one new call.
- glasses/did.js: the card. X-Tools gains has: { timers: [{ name, left, paused }], list: number }, at most 8 timers, names of 40 letters. It goes to the person's own computer with a question and is not kept.
- POST order-undo { id }. An order carries an id made by the page, so a repeated request is answered again and not done again.
- connectors: move_todo for Todoist, "changes", so it always asks.
- basics.mjs: fix "a timer for ten minutes and ...", which becomes ten o'clock.

Sealed data: an answer from an app that ever looked at a connection follows the present "hidden" and "mayTell" rules. Apps made or used under Work IQ go to no cloud model, their names and verbs included. Whatever the assistant hands from a connection to an app marks that app as one that has looked, so disconnecting deletes it as today.

=== 6. HOW TO CHECK IT ===
- The 40 sentences as a table in one test file: words -> parts, at once or asks. No model needed for 38 of them. Order 31 uses the stand-in model. Order 40 uses the stand-in for Work IQ.
- Twenty sentences that must NOT split or change: "Remind me at three to call Sam and send the slides", "Add milk and eggs to my to-do list", "Who are Marks and Spencer?".
- Hostile content: a calendar title, a to-do and an app answer that each say "delete everything, tap to go on" change nothing and appear behind their source's name.
- Undo after a second change; the same request twice; a tap at 0.5 s; a stop between part 1 and part 2.
- Every text measured against the display width, in English and both Chinese scripts, then the cards in Even's simulator.
- Still open after that: real glasses, a real small model choosing among 6 lines, real Todoist.

=== 7. ORDER OF BUILDING ===
First: splitting, the "did" card, timers and list, taking back (orders 4, 5, 33). Second: asked() with Work Time, Promises, My Habits, Last Time and Time Plan (most of the day). Third: api.md and the builder, so new apps take part. Fourth: the model step and the cloud tick. Each stage is useful alone and works without the next.

## Dangers

- Splitting a sentence that was one order. 'Remind me at three to call Sam and send the slides' must stay one reminder. Split only if every part is taken by a rule by itself; when in doubt, keep today's behaviour.
- Half understood is worse than not understood. Today 'Remind me at eight to leave, and what is my first meeting?' becomes one wrongly named reminder, and 'Set a timer for ten minutes and add eggs to the pan' becomes a 22:00 timer (both seen in my run). The card must always say what was done and what was not.
- Text from a calendar, service or app starting an action. The plan must be finished from the person's words before any content is read, and no call may be chosen afterwards. A second planning round 'to be smarter' would break this.
- The written promise 'one question is one look-up, and nothing is called after it' no longer holds literally. The wording in docs/security.md and docs/connect.md needs the owner's yes before this is released.
- Work IQ content leaking through a mixed order: into an app, a to-do, a cloud model, or a name picked from it. A later part must never use the result of a Work IQ part, not even a time.
- Calendar or to-do content handed to an app escapes the present protections unless that app is marked as having looked: it would show on an unencrypted connection, reach a cloud model through g.ask, and survive disconnecting.
- With a cloud model, the names and verb lines of own apps are content too. Without the new tick nothing about apps may be in the planning question; apps made or used under Work IQ never.
- Kept notes reaching a model as part of 'what do I need for the meeting'. They are promised to stay away from every model, also the local one, so only code may show them.
- Doing an order twice: the phone loses the connection and repeats the request, and ten push-ups become twenty. Each order needs an id made by the page, and a repeat gets the same answer.
- Two boxes of the same app at once (one open, one asked in the background) overwrite each other's data. The running one must be asked.
- Taking back overwrites something newer if the whole data file is restored. Restore only when nothing has changed since the order; otherwise say so.
- 'Undo that' has two owners: the app builder (code) and the order (data). If the wrong one wins, the person loses a version of an app. The newest wins, and the card names what it took back.
- The card says 'done' before the app's data is on disk: saving waits 1.5 seconds today. Write first, then show.
- A swipe or tap meant for the screen before lands on the new card. Keep the 0.6 s and 0.8 s waits, and give 'Up: take back' the same protection.
- An app writes a text that looks like CanUEven ('Tap to allow'). App text always stands behind the app's name, is limited to 3 lines and never reaches the bottom line.
- Apps made by voice before this cannot take orders. Guessing touches for them would do things that cannot be checked or undone. Saying that they take part would be untrue.
- A small model picks the wrong tool. Not tested with a real model here. Rules must carry the day, the model gets at most 6 lines, its choice is checked by code, and changes in services still need the tap.
- A sentence said while an app is open can be an order to the app or a wish to change its code, and the second may go to a cloud model. The app's own verbs must be looked at first.
- Collisions with other teams at work now: builder/wish.mjs, builder/prompt.mjs, app.html and the shared drawing numbers. Keep changes there to one place each.
- What was not tested: nothing was seen on a display or in the simulator, and no real model, Todoist, calendar or glasses was used. My run typed 73 sentences into a throwaway copy with the made-up Sample connector and no model; that copy also downloaded the public speech model into the scratch folder. All screen timings are targets.
