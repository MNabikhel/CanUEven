# Known faults of version 0.6.0

These are things we know go wrong. They were found by trying sentences on the app's own code and on the
screens of the glasses as the code draws them (a few on the computer's page in a web browser), with a
stand-in for the AI and made-up data. A "stand-in" is a small program that answers in place of the real
thing. No real glasses and no real AI model were used, so what a real AI does with a sentence that reaches
it is not known. The list was made on December 23, 2026. There can be faults that are not on it.

**What helps most:** look at the screen after you ask for a change. Where "undo" does not bring something
back, say or type the change again.

## The wrong thing is done, or something is replaced

- "Oh and we need lemons too": the list gets "we need lemons". Say "add lemons" instead.
- "Clear my shopping list" (or 清空购物清单) when you also have to-dos: they are one list, and a yes empties
  both. It asks first and says how many things there are.
- 新建一个旅行清单 ("make a new travel list") with a list open: the AI's new list takes its place on the
  screen. 撤销 ("undo") brings the old one back.

## The screen says something that is not so

- "That is not what I said", then "undo that": it says "Nothing was changed just now." and the wrong item
  stays. Take the item off by its name.
- "Scratch that" says "To take it back, say: undo.", then "undo" says "Nothing was changed just now."
- "Take the eggs off" twice, then "undo": it says "That cannot be taken back."

## Dead ends

- "Another timer for five minutes": it asks "How long for the five minutes?" and no timer starts. Say
  "set a timer for five minutes".
- "Set two timers ten minutes rice twenty minutes pasta", heard without a comma: both run, but without their
  names. Say each name before its time: "set two timers rice ten minutes and pasta twenty minutes".
- "Pause the potato timer" when the timer is called "Potatoes": it says there is no "potato timer". Use the
  timer's own name.
- "Delete the push-up app" or "open my push-up app" when the app is called "Push-Up Counter": it says there
  is no app "push-up". Use the app's full name.
- "Add bread" or "remove milk" before there is any list: it says "I did not do that."

## Everyday sentences it does not understand

The sentence goes to the AI instead, or nothing happens.

- "Cancel the reminder to call the client": the reminder stays.
- "Move the call mum reminder to 9 pm" or 把关火的提醒改到晚上十一点 ("move the turn-off-the-stove reminder to
  eleven at night"): the reminder is not moved.
- "Actually make that ten o'clock" after a reminder: it asks whether you mean AM or PM, or the sentence goes
  to the AI. The reminder is not moved.
- 加一个任务给老板回邮件 ("add a task: answer the boss's mail"): nothing is added, also with the to-do list on
  the screen.
- 交电费做完了 ("paying the electricity bill is done"): nothing is ticked.
- 我有哪些计时器 ("which timers do I have") with a timer running: goes to the AI.
- "Pause the pasta" when two timers run, or answering "pasta" to "Which one should stop?": goes to the AI.
- 把拍嗝那个关掉 ("turn off the burping one") with a timer called 拍嗝: goes to the AI.
- "Put the eggs back on the list": it only shows the list.
- 不清了，撤销 ("don't clear it, undo") after a list was emptied: the list does not come back. 撤销 alone does
  bring it back.
- 煮面八分钟 ("noodles, eight minutes", without the word for timing) makes a reminder, not a timer, so
  "cancel all timers" leaves it. The answer says so.
- "Cancel my alarm for 930" with a timer called "catch bus 930" running: it is not stopped.
- "Cancel all my timers, and my reminders", said with a comma or with "thanks" at the end: only the timers
  stop. The answer says so.
- When the app maker has asked you something and timers are running, "cancel both" or "stop everything" is
  taken as your answer to the app maker, and the timers stay.
- "Cancel everything" leaves reminders saved for another day, and does not say so.

In your own words it offers a line to tap more often than before, but not always the right one:

- With two lengths in one sentence ("the parking is paid for two hours, so nudge me after an hour forty-five")
  it may offer the wrong one. Read the line before you tap.
- 排骨那个续上一刻钟 ("a quarter of an hour more for the ribs") with two timers running can lengthen the other
  timer, and the answer does not say which. "Undo" takes it back.
- Asked "my reminder for the parents' evening, was that half six or seven", it offered to cancel the reminder.
- "My brother always sets a timer for his tea, two minutes exactly" starts a timer.
- "Wait, hold the varnish one, someone is at the door": where there is more in the sentence than the order, it may
  ask for a tap before it pauses a timer.
- The AI sometimes writes "I will remind you at noon" when no reminder was made. A real one is shown as a reminder.

## After you switch Work IQ off

- On a list kept from before, "delete the first one", "the eggs are done" and "got eggs" do nothing. "We
  need bread" does add.
- A timer that was paused before stays paused when you say only "resume" or "continue". "Resume the timer"
  works.

## When your ChatGPT account has no credit left (computer's page)

- 怎么添加日历 and 怎么加日历 ("how do I add a calendar"): you get only the message about credit. The same
  question in English is answered.
- "How do I connect my phone", when a phone cannot reach the computer: the answer says "Home says why", but
  Home shows the credit problem instead.
- "How do I add credit?": you get only the credit message, with none of the steps.
- "Can you help me write a sick note": the built-in help offers things that have nothing to do with it
  ("where are my notes", "an app for shopping").

## Making an app by talking

- Once you have said yes to a cloud service, a private sentence that sounds like a change ("add my blood
  pressure numbers") is sent without asking again. [security.md](security.md) says so.
- These are not understood as a change: "say it more simply", 说简单一点 (the same), 恢复 ("restore"),
  能加一行提醒吗 ("can you add a reminder line") and "get rid of it". An app you open the next day is not yet
  taken to be what you are talking about.
- With an answer shown over the app, "close the app" says "Kept. ..." and not that the app is closed. The
  app does close.
- While an app is being changed, the picture shown of it can show 0 for something it could only partly read.
  The saved count is not touched.
- On a very slow connection: if you tap an app twice quickly and then, within a fraction of a second, say a
  change to it, one of the two taps can seem to be missed. The screen then shows the number that is really
  kept.

## Timers and lists

- A double tap on a paused timer takes it away (the screen says "Double tap: remove"). A tap on the next
  screen brings it back, but saying "undo" does not.
- "Can I cancel the tea timer?" stops it, like "can you cancel it?".
- "Stop it." closes the open app, also when you said it to somebody else in the room.
- Saying "cancel the potato timer" twice can stop a "potato salad" timer the second time. Said once, the
  right one stops at once.
- After "add reading to my to-dos and take email off", "undo" can say that it cannot be taken back, when the
  clock moved on to the next minute in between.
- After you choose to delete on the warning screen before ChatGPT or Claude, timers and lists can stay on the
  glasses for up to 30 seconds.

## Privacy and smaller things

- A wish for an app with something private in it is noticed only by a list of words. "I have diabetes", said
  in answer to the app maker's question, goes to the company you chose.
- With an app open that asks to be talked to, a line typed on the computer's page under **Try it** (for
  example "write a poem about the sea") goes to that app.
- "Why is that?" after an app's answer reaches the AI without that answer, and the screen does not say so.
- The app **Home By** says "sent on to todos" on its permission screen, where the rest of CanUEven says
  "To-do". One tester saw this; it was not tried again.

## Not checked

- Whether the app **Money Tank**, asked to send "only the newest", sends the oldest entries (it would take
  about 50 entries to see).
- "Add one glass of water" with a water counter app open (no real water counter app was at hand).

For developers: the checks in `bridge/test/together-bytes.test.mjs` can fail on a very busy computer and
pass when run alone.
