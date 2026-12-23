# Round 8, second run of the "a lot" findings

Own runs on 2026-12-23, scratchpad `head8` against `head7`, with `rig.mjs`, stand-in model, speech,
Work IQ and ChatGPT, made-up data. No real model, glasses or account. Scripts and logs:
`/tmp/claude-0/s/112167964314/scratchpad/second8/`.

All reproduced. NEW since head7: the apps switch (run 2) and the `.finally` error (run 3). The rest is old.

## Run 2: the apps switch (NEW: head7 has no switch)

No everyday sentence makes a growing log without a real builder model (the no-model recipes keep
little). Tried with the included app **Money Tank**, filled by speech and typed sentences.

1. **Newest left out: yes, and worse than reported.** Switch on, budget said, 60 times "spent N on
   itemN", then "what did I spend last, going by my Money Tank app", tap Send. The question said
   "1 line, only the newest." The request held items 1 to 45 and part of 46: the **oldest**. 47 to 60
   did not go. The AI was told "(only the newest part)", and the budget lines were dropped. So the
   program states the opposite of what it sends. Starts at 48 spends (a few weeks of use): **common**.
   The report's own data shape also reproduces (no "newest" wording there, `cut` false).
   A list saved at the top level is cut correctly. It is a list inside an object that fails.
2. **Long text keeps the start: yes** (entries 1 to 23 of 30 went, "1 line"). No included app found
   that saves such a diary: **rare** (only app code written that way).
3. **README wording: yes.** "I promised Sam I would send the Zebrafinch report on Friday", tap to
   keep, ask going by my Promises app, Send: the words went. README says reminders never go along;
   docs/security.md says an app's own copy can. A wording matter.

## Run 3

1. **`.finally is not a function`: yes, NEW.** Work IQ on; "remind me in ten minutes to send the
   invoice"; "add book the venue to my to-do list"; switch to ChatGPT **or just switch Work IQ off**;
   ask "what reminders do I have", "What is on my to-do list", "cancel my reminder" or "delete my
   reminder": all four show the code error. head7 answers "You have no reminders." / "No timer is
   running." Every Work IQ user who switches it off with a timer or list kept: **common for them**
   (the owner uses Work IQ), nobody else.
2. **Chat "make it shorter" after a draft: yes, old.** The model gets only "make it shorter".
   **Common.**

## Run 4 (Mandarin, all old)

1. **半小时: yes.** "定个半小时的计时器" / "定个半小时的闹钟" / "过个半小时叫我", then "停止计时器":
   "1:30:00". "定个半个小时的计时器" gives 30:00; "定一个半小时" rightly 1:30. **Common** way of saying it.
2. **Clearing one list clears both: yes.** Milk on shopping, 洗车 on to-do, "清空购物清单", tap: both
   empty. The question names no list. **Common** for anyone with both (undo brings them back).
3. **Reminder time cannot be changed by saying: yes.** Goes to the model, time unchanged. **Common.**
4. **"加一个任务给老板回邮件": yes,** goes to the model, nothing added. **Common.**

## Run 5 (all old, identical on head7)

1. **Timer removal: yes.** "set a 2 minute timer", "set a 5 minute timer", "Cancel the first one." ->
   "Back as it was."; the 5 minute one is gone. "pasta timer 8 minutes", "egg timer 6 minutes",
   "Stop." -> "Back as it was."; egg is gone (only Pasta left to stop). Nothing names what went.
   "Stop." is **common**, and the loss is of a running kitchen timer.
2. **"how long left?" after another answer: yes.** Timer, any question, "how long left?" -> "Do you
   mean the timer or the last answer?". Same for "Cancel it." **Common.**
3. **"Undo" after a question: yes.** "add milk to the shopping list", "add flour", a question, "Undo."
   -> "There is nothing to take back." Flour stays. **Common** enough.

## Run 6, computer page (all old)

1. **"remove milk" answers how to delete CanUEven: yes, but only with no AI chosen.** One sentence on
   such a computer, with or without a list; also "remove the milk", "delete eggs", "删掉牛奶". With an
   AI chosen it says "Nothing was done... Did you mean: show my list?" and the list is not changed.
   So **rare** (before setup is finished), though alarming when met. Nothing is deleted by it.
2. **List and next-step sentences get no answer in chat (no AI): yes.** "take milk off the list",
   "delete milk from my shopping list", "clear my list", "cancel my reminder to call mum" ->
   "I did not do that"; "I bought the milk" -> the four setup steps. Also **rare** for the same reason.
3. **Try it has no box on a fresh load: yes,** with and without an AI. Only the chat line at the
   bottom. "Type a question" appears after pressing a sentence, and "Remove milk" works there.
   Every first visit: **common**.

## Run 1 (old)

1. **App not found by everyday names: yes.** After "make me an app that counts my push-ups": "open my
   push-up counter", "add one push-up", "get rid of the push-ups counter" go to the model; "delete my
   push-up app" says there is no app "push-up". **Common.**
2. **"cancel that" after a reminder: yes.** "remind me to call mum at 5", double tap, "cancel that" ->
   "Nothing was changed. To stop the timer, say: stop the timer." The reminder stays. **Common.**

Not repeated: run 1 number 3 ("take the eggs off") on its own, and the "also seen" items.
