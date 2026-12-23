# Faults the hunt found (lane-hunt), 2026-12-22

Each was found by one helper and repeated by a second from the description alone. "Sent" means
the lane that owns the file has it; look there before repairing.

## Round 1, sent to owners

- Timers (lane-talk, repaired in afbc360 on claude/lane-talk): "set a timer for five minutes
  from now", "for 1 day", "for one thousand seconds" became a clock alarm hours away;
  "ten to midnight" set 10:00; 定一个一小时二十的计时器 lost the 20 minutes; "set a timer for about
  five minutes" reached the model. No general catch for an unread "set a timer" yet.
- To-do list connected, kept/connectors.json unreadable: list sentences go to the model
  (lane-connect-more, repaired in 11bc980).
- Full disk: a glasses app shows "Done today", nothing is saved, the glasses say nothing
  (lane-repair-keeping). glassapps/runner.mjs writeData: a soft problem on the open screen.
- Unreadable kept/connectors.json: the Apps list answers 500 and no app can be built
  (lane-repair-keeping). features/builder.mjs 'GET own-apps', server.mjs looksUp/connected().
- Ready Together drops the ninth dish without a word; said last, the longest dish is missed and
  the dinner time is wrong (lane-repair-keeping). included/ready-together/app.js take().
- Promises: "by the 31st" said in a 30-day month is kept with no day (lane-repair-keeping).
  included/promises/app.js ofMonth().
- For whoever joins lane-instant-apps (2b45813): builder/recipes.mjs ZH_RENAME renames an open
  app to junk ("改名称为晨练" -> "称为晨练"; "改名了没有" -> "了没有"). Use 改名(?:称|稱)?(?:为|叫|成).
  And NOT_AN_EVENT misses "ahead of".

## Round 1 and 2, repaired here (claude/lane-hunt)

- A reminder made on the computer never rang on a phone page that was already open (e783773).
- Drawn answers: wrong years and lost BC over a history line, a BC-to-AD time sorted by its end,
  long names beside the wrong bars, grams under "kg", "1 hour 30 minutes" drawn as 30 (b4175c0).
- Phone page: a screen reader heard the screen before the tap; the keyboard jumped to the top after
  Shorter and the like; Tab went behind the interpreter's large words; an old error stayed (f1b4682).
- "Stop the timer" over a ringing timer stopped another one that was running (c5e4f00).
- Two starts while an update waits: the second said it was not installed (356b376).

## Sent to owners, after the first list

- lane-repair-keeping: the same app open on two pages, the second save wipes the first's; Work Time
  "I stopped working" asks for a tap when a day older than four weeks is tidied, and then does nothing.
- lane-repair-answers: a stream that ends early is shown as the whole answer; Anthropic's "stream
  ended without producing a Message" reaches the person; a model's refusal becomes a list; the
  reason in a 200 {"error"} is lost.
- lane-connect-more: over 100 Todoist tasks, "Nothing is due" although something is; dated adds and
  "next weekend" go to the model; "next appointment" denies an all-day one; an event marked free
  blocks "am I free"; another time zone, no word of it.
- lane-talk: "forget everything I told you" and "delete my notes" go to the model; 记住…方法有哪些 is
  taken as a note; "remember the gate code 4471" keeps nothing; 给我加一分 goes to the timer.

## The talk's timers (repaired, on claude/lane-hunt)

A timer or reminder due during a talk is now a line at the edge of the notes; the whole message
comes at the pause or the end. Checked in `test/stage.test.mjs` and in a browser (English only).
A focus session's work and rest change on time behind the talk, with the same line. Known: a
reminder waiting behind a talk is lost if CanUEven is closed first.

## Round 3 (running from 22:55 UTC)

Looked at: the chat, connecting services, the computer's screens, two windows and two phones,
cards, papers and steps, the assistant.

### Round 3, repaired here (on claude/lane-hunt)

- A walkthrough dropped what a step said after an empty line (amounts, waits, warnings).
  `features/steps.mjs`.
- "add that to my to-do list" offered a to-do called "That"; ticking off on "my to-do list" went to
  the chat model, which said "Done."; "make it shorter" after a calendar answer rewrote an older one.
  `features/connect.mjs`, `features/basics.mjs`, `server.mjs`.
- Two starts that both found a left-over update turn could both take it. `update.mjs`.

### Round 3, open (each with how to repeat it)

Spoken orders that still reach the chat model, which says "Done." (Sample to-do list connected):
"clear my to-do list"; "the first one" then "tick it off"; "remove milk from my shopping list".
"add that task to my to-do list" offers "That task". `features/connect.mjs`.

Connectors (repeated; lane-connect-more is repairing them):
- A second "Another service" or program gets the same name as the first; "in Tasks, find milk"
  only reaches the first. `connectors/index.mjs`, `add()` and `rename()`.
- After one 403 a calendar's row keeps saying to disconnect it, though it works again.
  `panel/connect.js`, `change()`.

The chat on the computer, on claude/lane-chat (repeated; told the main chat):
- "use deepseek" with a long model name saves a name cut to 40 characters; then no AI.
  `chat/state.mjs`.
- "Do you mean this?" does not say which value a yes would set. `chat/engine.mjs`.
- "thinking on?" changes the setting. `chat/understand.mjs`.
- With a cloud service, "reload the model" says there is no AI. `chat/actions.mjs`.
- A typed "yes" or "undo" goes to the model, and nothing is done. `chat/engine.mjs`.
- "cancel the update" with nothing downloaded says it will not be installed. `chat/actions.mjs`.

Papers: the "AI:" line accepts a wrong number that stood in the question (`features/papers.mjs`,
`numbersAgree`; seen at function level only).

"Delete all cards" sends "all" and takes sets added in another window too; deleting one talk, set or
note that was changed in another window drops the newer words without saying so (read in the code).

### Repaired after that (on claude/lane-hunt)

- Two windows: an older one saved over a newer talk or card set; a second undo lost the newest app
  version; "Delete everything" deleted notes it had not shown.
- The computer's screen dropped half-typed cards and notes without asking, lost a talk on reload
  with no warning, and removed an API key on one click.
- After another app had the glasses, the phone's buttons could not start the microphone.
- The large-letters buttons were crushed with the keyboard up.

### Rounds 4 and 5

Looked at: the apps menu, free times and the brief, photo, captions, interpreter, the phone page's
new look, model loading states, the included apps, the new screens by keyboard, start and update.
Nothing that hurts in the apps menu, free times, the brief, or updating from 0.5.0.

Small, left: at 320 and 360 wide a tool's tenth line is half hidden in the phone page's black
display (`app.html`, `body[data-view="tool"] #lens` minimum sizes). After an update, apps built
before are under a closed line at the bottom of Apps (as designed).

### Round 6 (on claude/lane-hunt)

Repaired: a change to an app for the computer replaced a working one with broken code or a sentence;
a glasses app waiting for an answer was called "being changed"; Home lost the reason a model
download failed; a computer too small for any model was told to install LM Studio; a recording
whose question was given up was still listened to.

Sent to the memory lane (`features/kept.mjs`): "忘记…了" ("I forgot where...") offers to delete the
note; "记得我护照放哪了" offers to keep the question; "forget my locker code" goes to the model, which
says it forgot; "where did I park?" lists other notes first.

For the main chat: README.md says pages are kept with up to ten earlier versions; an app for the
computer keeps one.

### Round 7 (on claude/lane-hunt)

Repaired: a briefly locked file of assistant switches was written over with everything on; a
question called off while the computer listened along was still asked; Ready Together replaced a
dish on "5 more minutes" and "delete this one"; meeting points said the evening before were thrown
away; "a week from Friday" was kept as this Friday; Escape inside a Chinese input method threw typed
words away.

With their lanes: chat (two orders done in words only; a failed "Do this" says nothing changed;
praise rebuilds an app; typed "undo" takes back an older thing), lane-assistant (a switched-off app
is still read and written from the glasses; "jot milk down" with Checklists off; "give me 5 minutes"
with Timers off), lane-talk (ordinary remarks stop a running timer; 加油 is added to the list;
"Remove the lid first, then what?" is taken as a list order; remarks about subtitles open captions;
半分钟; "and in 2 hours?" after another city's time).

## Not looked at, or not tried

- Real glasses, Even's simulator, a real model, real services, Windows and macOS.
