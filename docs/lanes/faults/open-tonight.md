# Known faults of the version of 23 December 2026, evening

Checked on commit 033da78f by running the sentences through the real server and the real glasses code (a few on the computer page in a browser), with a stand-in model and made-up data. No real glasses and no real model were used, so what a real model does with a sentence that reaches it is not known.

## Wrong deed or data lost (worst first)
- "oh and we need lemons too": the list gets "we need lemons".
- "clear my shopping list" or 清空购物清单 with to-dos too: it is one list, and a yes empties both (it asks first and says how many).
- 新建一个旅行清单 with a list open: the AI's new list takes its place on the screen (撤销 brings the old one back).

## Untrue words
- "that is not what I said", then "undo that": "Nothing was changed just now.", the wrong item stays.
- "scratch that" says "To take it back, say: undo.", then "undo" says "Nothing was changed just now."
- "take the eggs off" twice, then "undo": "That cannot be taken back."

## Dead ends
- "another timer for five minutes": "How long for the five minutes?", no timer.
- "pause the potato timer" with a timer "Potatoes": there is no "potato timer".
- "delete the push-up app" or "open my push-up app" with an app "Push-Up Counter": there is no app "push-up".
- "add bread" or "remove milk" with no list yet: "I did not do that."

## Everyday sentences not understood (the AI gets them, or nothing happens)
- "cancel the reminder to call the client": the reminder stays.
- "move the call mum reminder to 9 pm", 把关火的提醒改到晚上十一点: the reminder is not moved.
- "actually make that ten o'clock" after a reminder: asks AM or PM, or goes to the AI; not moved.
- 加一个任务给老板回邮件: nothing added, also with the to-do list shown.
- 交电费做完了: nothing ticked.
- 我有哪些计时器 with a timer running: goes to the AI.
- "pause the pasta" with two timers, or "pasta" to "Which one should stop?": goes to the AI.
- 把拍嗝那个关掉 with a timer 拍嗝: goes to the AI.
- "put the eggs back on the list": only shows the list.
- 不清了，撤销 after emptying a list: not brought back (撤销 alone does).
- 煮面八分钟 (no 计时) is a reminder, so 取消所有计时器 leaves it (the answer says so).

- "cancel my alarm for 930" with a timer "catch bus 930" running: not stopped.
- "cancel all my timers, and my reminders" with a comma, or with "thanks" at the end: only the timers stop (the answer says so).
- The app builder has asked something and timers run: "cancel both" or "stop everything" goes to the builder as the answer, the timers stay.
- "cancel everything" leaves reminders saved for another day and does not say so.

## After switching Work IQ off
- List kept from before: "delete the first one", "the eggs are done", "got eggs" do nothing there ("we need bread" now adds).
- Paused timer kept from before: "resume" or "continue" alone do not resume it ("resume the timer" does).

## ChatGPT out of credit (computer page)
- 怎么添加日历 and 怎么加日历: only the credit message (the English question is answered).
- "how do I connect my phone", when a phone cannot reach the computer: "Home says why", but Home shows the credit fault instead.
- "how do I add credit?": only the credit message, none of the set-up steps.
- "can you help me write a sick note": the built-in help offers unrelated things ("where are my notes", "an app for shopping").

## Making an app by talking
- With the yes given to a cloud service, a private sentence that sounds like a change ("add my blood pressure numbers") is sent without asking again. docs/security.md says so.
- Not understood as a change: "say it more simply", 说简单一点, 恢复, 能加一行提醒吗, "get rid of it"; on the next day an opened app is not yet the subject.
- With an answer shown over the app, "close the app" says "Kept. ..." instead of "... is closed" (it does close).
- The picture shown while an app is being changed can show 0 for something it could only partly read; the saved count is not touched.
- The checks in together-bytes.test.mjs can fail on a very busy computer and pass alone.
- On a very slow connection (answers 0.4 seconds late), one of two quick taps on an app was not counted, once; not looked into.

## Timers and lists
- "Stop it." closes the open app, also when it was said to somebody in the room.
- "cancel the potato timer" said twice can stop "potato salad" the second time (alone, it is taken at once).
- After "add reading to my to-dos and take email off", "undo" can say that it cannot be taken back, when a minute of the clock passed in between.
- After "delete" on the screen before ChatGPT or Claude, timers and lists stay on the glasses for up to 30 seconds.

## Privacy and smaller things
- A private-looking app wish is only spotted by a word list: "I have diabetes", answering the builder's question, goes to the chosen company.
- With an app open that asks to be talked to, a line typed in the computer chat on Try it (for example "write a poem about the sea") goes to that app.
- "why is that?" after an app answer reaches the AI without that answer, and the screen does not say so.
- Home By's permission card says "sent on to todos" where the service is called "To-do" elsewhere (found by a tester, not run again).

## Not checked
- Money Tank "only the newest" sending the oldest entries (needs about 50 spends).
- "add one glass of water" with the water counter app open (no real water counter app was at hand).
