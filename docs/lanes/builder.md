# Lane "builder": say a wish, get an app on your glasses

## For the README

### Make your own apps, by saying what you want

Say to the glasses: "Make me an app that shows my next two meetings and counts down to them." You can
go on asking other things. A minute or a few later the display says:

    "Next Up" is ready.

    Tap: open   Double tap: later

After that, "open Next Up" opens it at any time. Apps built by a frontier model draw their screens: a ring
that empties, one large number, bars for the week, instead of lines of text. If the app wants to look at a calendar or a to-do
list that you connected, the glasses ask you first.

- **Change it by voice.** While the app is open, hold the touchpad and say "make the text shorter" or
  "count to 3 August instead". What the app has kept for you stays.
- **Not better?** Say "undo that".
- **A question back.** If your wish can mean quite different apps, the glasses ask one short question. Tap
  and answer, or double tap for "you decide".
- **Some wishes cannot be met.** An app on the glasses has no live weather, news or prices, and
  cannot show photos or react faster than about once a second. Then you are told so, instead of getting an app that makes things up.
- **Games that move** ("create a ping pong game") are built as pages that you play on the computer.

On the computer, the screen **Apps** does the same with the keyboard. It has a dozen ideas to start from,
shows pictures of each new app's first screens, and lets you change, undo and delete.

### Which AI builds the apps

Apps are only as good as the model that writes them. For the best ones, choose **a frontier model from
Anthropic or OpenAI** on the screen Apps, under "The model that builds". You need an API key from that
company, and it charges you for each app (the screen shows roughly how much).

- What goes to the company: your description of the app, the app's code, what went wrong in a trial run
  with made-up data, and the names of what your connectors can do. Never what is in your calendar, mail
  or notes.
- Your questions do not go there. They stay with the model you chose for questions.
- You can leave it as it is: the model in LM Studio builds apps too, for free and without the internet.
  A small model manages simple apps, and more often fails at others.
- If you use Work IQ: while it is on, only the model on your computer builds. An app made or changed in that time may
  hold company words, so it is never sent to a cloud company later either, also not after you switch Work IQ off.

## For the security notes

- **Who writes an app, and what they learn.** The model for questions writes apps too, unless the owner
  chooses a cloud service for building on the computer's own screen, with a key and a ticked box. That model
  gets: the wish, the answer to its question, the code of the app being changed, what a trial run with made-up
  data found, and the names, descriptions and fields of the tools of the connectors that are switched on. It
  never gets a connector's answers, what an app has kept, or the conversation.
- **After a mistake in real use** ("Have it repaired") it gets the kind of mistake and the line of code. It does
  not get the message, because that can quote what a connector sent.
- **While Work IQ is on, no cloud service builds.** This is looked at again before every request, so
  switching Work IQ on stops a build that is under way from sending more. This holds for pages on the computer too.
- **What was made or changed while Work IQ was on stays on this computer, also after it is off.** Its wish and code can
  hold company words. The app is marked on disk, and only a model on this very computer may change or repair it; without
  one, the glasses and the screen Apps say so and nothing is sent. The mark never goes away: not by a change, an undo
  or putting a change back. While such an app runs, it asks
  only a model on this very computer. The same goes for an app that was only used while Work IQ was on, until
  its kept data is deleted: what was said into it then can hold company words. Its wish is not printed in the
  log, also not with LOG_TEXT=1.
- **Not known counts as marked** for apps on the glasses. For pages from before this version it does once Work IQ is on,
  or when a setting of it is left. One gap: a page made with an older version, with Work IQ switched off again before
  the update and no such setting left, cannot be told apart from any other and is not marked.
- **What the mark cannot see:** company words that the owner says or types themselves into a new wish after Work IQ is off.
- **A model's code is not trusted.** It is tried and used only in the locked box (see the runtime's notes).
  The trial uses made-up touches and answers, and reaches no connector and no storage.
- **Not in the log:** wishes, code and the model's words. The log has the name of the model, the length and the time.
- **On the disk:** an app is saved with the words it was asked for in, under `apps`. Delete removes both.
- Only the computer's own screen can choose the service or enter the key.

## What was decided

- **Where a wish goes.** Glasses first. Moving games, drawing and anything with a keyboard become a page on the
  computer. What the person says ("on my glasses", "on the computer") wins. The screen Apps has a button for each.
- **One question at most**, and none when the model can decide for itself. A wish without content
  ("make me an app") gets a fixed question without a model.
- **One build at a time**, in the same queue as questions, three waiting at most.
- **Trial runs.** The app goes through a normal run, five long random walks, one with nothing found and one where
  everything is refused. Errors, unreadable text, touches that do nothing, code that is never reached, and changes
  made before the first touch go back to the model, three times at most. The best version is kept. The app is saved as soon as it passes; Apps then shows up to
  three painted screens, and Undo is there for one that does not please.
- **A fourth reviewer read the Work IQ mark** and got company words past the first version in five ways: a save that stopped
  half way, an answer said just before Work IQ was switched off, a second press on "Build", an old name asked as a
  question, and an app of unknown origin that asks a model. All are closed, each with a check that fails without it.
- **The wait is drawn.** A ring in three parts (writing, trying out, correcting) with the time in it, the wish, and lines
  that grow with the code; a new picture at most once a second. "Is ready" shows the app's first screen beside it, with
  made-up data. A question and bad news stay text, and so does everything where the glasses take no pictures.
- **A touch that seems dead is tried again slowly.** The taps of a trial are quicker than a person's, so an app that rightly
  ignores a second quick tap was sent back for nothing. Now the same screen is reached again, with three seconds
  between the touches. What the model is told is in words: the screen, its bottom line, and the touches that led there.
- **The first version of this check was wrong for every drawn app with a tap** (up to c99268b): it sent back ten of ten
  correct ways to write a water counter. Five of them are now a check of their own. A repair message names the touches
  and what the glasses showed; it does not give the clock.
- **Round 6**, eight fresh wishes with the changed instructions: 7 of 8 ran without a remark the first time, all eight
  after `name && { ... }` with an empty name was no longer counted as a broken shape. Helper agents played the model.
- **Round 7**, twelve new wishes, one fresh helper each, playing the model with only the request in hand: 10 of 12 ran
  without a remark the first time (7 useful, 5 playful, 3 in Chinese, 3 with a connector; 30 to 130 seconds each, a real
  model will differ). One stopped at the limit for g.remind, which these very instructions had led it into; one was
  refused as "a game of reflexes". No repair rounds were played: the instructions were changed, and the five weakest were
  written anew by fresh helpers, all five without a remark. Then two changes each, said in a sentence, to four of the
  apps: 8 of 8 the first time. The first versions are in the history of the branch (1aadf6d).
- What round 7 changed: the instructions say what happens to text that is too wide, which way a swipe goes, that a unit
  belongs to its number, that a card gets a picture, that waiting is drawn too, and to offer a game that works in place
  of one that needs quick reactions. The most and the least a connector's number may be are told to the model, and the
  check holds the app to them (the birthday app asked for 366 days, the calendar took 62; it takes 366 now). An app may
  call g.remind 300 times in ten minutes, not 60; ten can wait as before. Two tools of one connector: the question
  before the yes shows both reasons, not only the first.
- **What a change may sound like without the app's name** stays narrow, because the sentence can go to a cloud service:
  "never pick the same person twice" needs "change Who Pays so that ..." in front. New, right after the app was on the
  display: "make the glass a bit wider", "draw a star instead of the microphone".
- The ideas on the screen Apps stand open until something was built (the apps that came along do not count). Three of
  them come from round 7: who pays tonight, the next birthday, truth or dare.
- Tried on the simulated glasses with a stand-in for the model that answers with the helpers' apps: "Make me an app that
  picks who pays tonight", open it, draw lots, "Make it more dramatic at the end", "Undo the last change". The computer
  voice's "Undo that" was heard as "A new act".
- **The model may answer "NO FAULT"** and is believed, once, if the app runs without an error.
- **No complaint is sent twice the same way.** If the app works and only the same small fault is left, the build ends; if
  the app is broken, the model is told that its correction changed nothing and to write that part anew.
- **A drawn app is changed by saying what goes where** ("put a little fish in the glass when it is full"), only while the
  app is open. Tried by voice on the simulated glasses with a stand-in for the model, which wrote what I had prepared.
- **Drawn screens.** A cloud model gets three complete drawn examples, and is asked once more for a drawing when the
  first try is only text. A model on this computer gets one example and is never sent back for that. The check works
  out what the model cannot see: text too small, over an edge, covered, too close in brightness or too dim, and large bright
  areas. It measures letters roughly, so it misses some of these.
- **"Make the text shorter"** means the app that was opened, built or changed last: for about 90 seconds after a touch
  while nothing else was asked, or for 3 minutes right after a build or change. An answer in between takes the
  sentence for itself.
- **Putting an undone change back** works until CanUEven is closed.
- **The whole name of an app wins.** "Open Tea Timer" is the app, "show the timer" is the timer.
- **An included app is not changed.** Its button says "Make it my own". The change is saved as an app of the owner's own.
- **One text about frontier models**, `ADVICE` in `bridge/builder/model.mjs`. Nothing is switched on by itself.
  Claude Opus 5.6 is marked as recommended at Anthropic and GPT-6.3 Astra at OpenAI, and only when the key can use
  them. Prices are from the two companies' published pages on 2026-12-22; they age, so the screen says "about".
- The computer's screen for apps moved from My things to Apps (`bridge/panel/glassapps.js` is gone; its buttons are
  in `bridge/panel/builder.js`).

## What was tried, with what, and what was not

**The instructions, with helper agents in the place of a frontier model.** They got exactly what the model gets, had
one attempt, and their apps were run in the locked box. "Right" means an app that passes the check, or an honest no
where the wish cannot be met.

| Round | Right the first time | |
| --- | --- | --- |
| 1: 24 wishes, text screens | 23 | the check was adjusted on these |
| 2: 24 new wishes | 23 | nothing adjusted in between |
| 3: 10 new wishes, connectors by kind | 10 | |
| 4: 24 new wishes, drawn screens | 17 | six of the seven others were faults of the check, corrected since; run again: 23 |
| 5: 12 new wishes, drawn screens | 12 | nothing adjusted in between |
| 8 changes to apps that exist | 8 | |
| 8: 10 new wishes for work, drawn screens | 10 | one of them only after a false alarm of the check was corrected (an app may have a function of its own called fetch). Two showed their answer badly, one hid its bars in a corner: these three were written anew with changed instructions, 3 of 3 |

The check cannot tell whether an app is pleasant or its facts are right (star positions and grams of protein came
from the helpers' memory). The painted screens of rounds 4 and 5 were looked at.

**Round 8 was judged as a busy person who looks for two seconds.** New in the instructions: the screen after opening
answers the wish without a touch, one thing is the largest and brightest, a length of time is one text ("1 h 30"),
bars and blocks that are the answer are not dim, and more than three things to do become choices with a frame. The
calendar's description now says that 1 day is only today and when a whole day ends. The calendar was a made-up full
working week. No repair round was played.

**Four of the wishes for work became included apps**: Time Plan (`two-hour-plan`), My Week, Speaking Time (`fair-talk`)
and Work Time (`work-bars`). A helper each wrote them anew, with English, Simplified and Traditional Chinese; another
helper, who wrote none of it, read every line and played working days with them, twice. The first look found 20 faults and 4 screens that are easily misread,
the second nine more, some of them made by the first corrections. All are corrected, most with a check in
`bridge/test/showcase-plan.test.mjs`. That helper looked twice more, and found
  no minute or meeting lost at the end; the very last four corrections of Time Plan were not looked at again.
- **The names are the ones that are heard.** A first try with a rough computer voice had already changed three: Fair Talk is
  Speaking Time, Work Bars is Work Time, Time Blocks ("Time Blossom" on the simulated glasses) is Time Plan.
  Then all 19 apps were tried: "Open ..." and "Show my ...", 打开 and 显示, four voices for each language (for Mandarin three,
  one of them twice, also slow), quiet and with somebody talking behind it, both speech models: 730 recordings.
  - Before: in quiet, 打开 opened 6 of the 19 in at least three of four with the standard model, 11 with the other one, and
    显示 never opened any. Digits (打开2小时计划) and characters that sound alike (专注书 for 专注树) were the reason.
  - Now `bridge/glassapps/heard-names.mjs` compares by ear, and only after "open" or 打开/显示, with the names that are there. The same
    sounds open the app; one sound apart asks with a tap; anything else stays a question. After "the" or "a" only the exact name
    counts ("open the last tin" is not Last Time).
  - Two Mandarin names were changed: 会议领航, never understood by the standard model, is 会议管家; 记分 is 记分板.
  - In quiet every name is now opened or asked about in at least three of four, in both languages and with both models.
  - What stays: with somebody talking behind it, some names fail more often (Spin It, Look Up, Draw This, 专注树, 抬头看, 三张牌);
    "Show my ..." is worse than "Open ..." because "Show" itself is misheard ("Joe my day board"). And "open thyme plants" opens Time Plan.
- **What they keep on the computer:** the plan; the projects and four weeks of times; the first names of the last meeting
  for up to 15 days (deleted when the app is next opened after that), their times only until Finish. Nothing of the calendar.
- Speaking Time cannot tell voices apart and says so. In Time Plan a rare correction ("make the walk longer", without minutes) becomes a block, to
  be taken off with a tap; nothing that was said is lost. "Buy milk, report" is two blocks, "buy milk, bread and eggs" one.

**A real small model.** Qwen2.5-Coder 7B, on this computer's processor: 3 of 8 simple wishes gave a usable app the
first time. That was before the drawn screens; it was not tried with them.

**In Chromium, with a stand-in model:** building, the question back, change, undo, put back, delete, the choice of the
model with its prices, the painted previews, phone width, dark colours, and the same by typing on Try it.

**On Even's simulator, with real speech recognition and a stand-in model:** build by voice, open with a tap, change
with a hold, undo, question and answer, a refused wish, and a drawn timer that starts and counts.

**Reviews.** Three helpers who did not write it found 13, 15 and 8 faults. All are corrected, each serious one with a
check, except one: a wish in Traditional Chinese gets Simplified screens until Traditional is chosen in Settings.

**Not tried:** real glasses, a real cloud service or key (so also not the real prices of a build or its time), Windows
and Mac, LM Studio itself, and a real calendar.
