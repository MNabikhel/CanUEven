# Still open in candidate 10b (46019cd0), from lane-people, 2026-12-23 20:57

FREEZE: none of these is a leak or a crash. Stand-ins only. The list further down is about 5320acff.

- Wrong deed: "Stop it." said to somebody else closes the open app.
- Wrong deed: after "cancel the potato timer", saying it again stops the potato SALAD timer.
- Wrong deed (10a, not re-checked beyond the same transcripts): with an app open and ChatGPT, a sentence about another
  app ("Track that I spent 4 pounds on coffee in my money tank") gets a yes card to change the open one.
- "goal ten", an aside, double tap, "undo that": "Nothing was changed just now." ("I don't like it" still offers it.)
- No AI chosen: holding does not start the microphone, so not even a timer can be said (old).
- Chinese 贪睡 and 别响了 on a ringing timer go to the model.
- After "Clear my shopping list" asks, "Undo" says "That cannot be taken back" (nothing is lost). "Delete List? 1 things."
- "we are out of butter" with a recipe checklist that has butter: "Already on the list"; no shopping list gets it.
- Typed "how do I add credit?" while out of credit loses the setup-help lines.

---

# Serious faults still in tonight's version (plan B, 5320acff)

Known "a lot" faults from rounds 7 to 10 that are also in tonight's version, worst first. Those that
only existed in the later versions are left out. Each was run once, on 2026-12-23, with stand-ins for
the model, speech, Work IQ and ChatGPT and with made-up data. Nothing was tried on real glasses or with
a real model, so what a real model does with a sentence that reaches it is not known.

A first evening with a local model found nothing that works worse than in 98db0011 (planb/1.md).

## Data lost or wrong deed
- Work IQ on, set a reminder, then switch Work IQ off or choose ChatGPT: the reminder is gone and never rings (waited 90 s for a one-minute one; with no switch it is listed).
- Type "cancel all timers" on the computer page with a 3 pm reminder set: the reminder is removed too; it says only "All timers stopped."
- Say "we are out of butter" with "we need lemons" on the list: the lemons are removed, butter is not added, nothing is said.
- Set a 25 minute timer, "add five minutes", then "make that two": the 30 minute timer becomes 2 minutes, nothing said. "actually two" does the same.
- Set 2 and 5 minute timers, "cancel the first one": "Back as it was.", and the 5 minute timer is gone.
- With two named timers say "stop": "Back as it was.", one timer is gone and not named.
- Say "unpause it" with one running timer: the timer is paused.
- Time Plan opened earlier, a to-do list, "Move my meeting with Dana to four o'clock": the model is asked to change the Time Plan app.
- 新建一个旅行清单 with a shopping list: the model's answer replaces the list on the screen (says 说"撤销"找回清单).
- 清空购物清单 with a to-do item too: asks to delete one list holding both (2 things; not confirmed with a tap).
- Say "oh and we need lemons too": the list gets "we need lemons".
- 还要买面包: saves "买面包".
- 定个半小时的计时器: sets 1:30:00.
- 取消提醒 with only a kitchen timer running: stops the timer (it says so).
- "note the differences between a crocodile and an alligator", "note the difference between affect and effect": each makes a list.

## Privacy
- Switch Work IQ off, then swipe up: the whole earlier answer marked "(from Work IQ)" is shown again.

## False claim
- "that is not what I said", then "undo that": "Nothing was changed just now.", the wrong item stays.
- "take the eggs off" twice, then "undo": "That cannot be taken back."
- "scratch that" answers "say: undo", and undo then says "Nothing was changed just now."
- Work IQ on, a timer and a to-do item, switch Work IQ off, "show my to-do list": "There is no list yet." (seen once).
- Type "cancel that" on the computer page after a reminder: "OK.", the reminder stays. Spoken, it answers about stopping a timer and keeps the reminder.
- "Remind me at eight tonight": says "Rings at 7:59 PM."

## Dead end
- ChatGPT out of credit, computer page: it says to ask again under Try it; asked again after the credit is back, the same message and "That is not on the screen just now." (On the glasses a tap does try again.)
- ChatGPT chosen, type an app wish in the computer's bottom line: "Press the button to start", and the wish box is empty.
- No AI, a timer on the drawn glasses, type "take eggs off my shopping list": "I did not do that."
- No AI, type "remove milk": answers how to delete CanUEven.
- No AI, type "take milk off my list": "I did not do that."
- No AI, type "connect my phone": "Here is the code for the phone." (whether a code is shown was not looked at this time).

## Everyday sentence ignored
- "add bread" from the home screen: "I did not do that.", nothing added.
- "put the eggs back on the list": nothing happens, no words.
- "cancel the reminder to call the client": only a model answer, the reminder stays.
- "delete the push-up app": 'There is no app called "push-up".'
- "pause the pasta" with two timers, "pasta" to "Which one should stop?", "snooze" (tried with no timer ringing): only a model answer.
- "another timer for five minutes": "How long for the five minutes?", no timer.
- "pause the potato timer" with a timer "Potatoes": there is no "potato timer".
- Spoken "Summarize this: ..." or "Translate into English, ..." after an answer: taken as changing that answer.
- 加五分钟, 再加五分钟, 给计时器加五分钟: 没有"计时器 计时", nothing added.
- 我有哪些计时器 with a timer running (spoken): goes to the model.
- 交电费做完了: nothing ticked, goes to the model.
- "move the call mum reminder to 6", 把关火的提醒改到四点: only a model answer.
- 加一个任务给老板回邮件: goes to the model, nothing added.
- Time Plan open, type its own example line on the computer: goes to ChatGPT, "Nothing was done". (Spoken on the glasses it works.)
- No AI, type "why is the sky blue?": setup steps, nothing says no AI is chosen.

## Not tried on this version
- Money Tank "only the newest" sending the oldest entries (needs about 50 spends).
- "add one glass of water" with the water counter open (without it: says no AI is chosen).
- "open my push-up app", "add one push-up".
- "stop the beeping" and "snooze" at a ringing timer.
- "Try it" says "Ask in your own words" with no box on a fresh load.
- "clear the shopping list" from home without "Delete?".

## The new switch (planb/2.md), with ChatGPT and a stand-in cloud
Held: nothing from an app left before the tap; one request per tap, with only that app's lines; no list,
reminder, timer or other app went along; "Sent to OpenAI: …" was shown.
- False or misleading: the times in an app's lines reach the model as raw numbers (milliseconds) with no
  date for today, so "when did I water the plant?" is likely answered wrongly (not tried with a real model).
- Worse than 98db0011: with the switch on, asking about an app that holds nothing says only "Nothing was
  sent. Your … app holds nothing that may go to OpenAI." where 98db0011 answered the question.
- Smaller: "why is that?" after an app answer goes to the model without the answer, and the screen does not say so.
