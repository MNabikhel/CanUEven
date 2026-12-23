# Round 7: repeats of the "a lot" findings

Own runs through `people-tools/rig.mjs`, stand-in model, made-up data. NEW = head7 differs from head6 (2ab02755).

## Tester 2 (2.md)

### 2.1 A new request with its own text is taken as "change the last answer": reproduced, old
- Steps: ask "What is the capital of France", then "Summarize this: the meeting moved to Friday because the room was taken". Reply "It is already short."; the model is asked to shorten the France answer, the new text is not sent.
- Same result: "Translate into English: ...", "Translate this into English: ...", "Translate to English: ...", "Translate into Chinese: see you soon", "翻译成英文：我很想你", "用英文写：明天见", "Make it shorter: ...", "Weather patterns, explain them simply".
- Also SPOKEN on the glasses (2.md tried typed only): "Summarize this, the meeting moved to Friday", "Translate into English, je voudrais un cafe" (head7 run; spoken not run on head6).
- Fine: "Translate into French / to French ...", "How do you say ... in Chinese", "Fix the grammar: ...", "Make this more polite: ...", and the chat line.
- head6 typed output is identical. Common: YES ("Summarize this: ...", "Translate into English: ..." are everyday). A lot agreed.

### 2.2 "Note the difference between affect and effect" makes a list: reproduced, old
- Steps: type or say it once (ask box, chat line, glasses). List with "difference between affect" and "effect"; model not asked.
- "Note down the difference ..." is a note; "Note the time difference between London and New York" reaches the model.
- Common: NO. "Note the difference ..." is not how people usually ask. I rate it SOME.

## Tester 6 (6.md), computer only, no AI (run through the computer page, replies read from the routes)

### 6.1 Nothing can be taken off a list: only PARTLY reproduced, old
- "take milk off my list", "remove apples from my shopping list" (chat line): "I did not do that. No AI is chosen...". Reproduced; head6 same.
- NOT reproduced: "cross off milk" -> "Ticked: milk.", "I got the bananas" -> "Ticked: bananas.", "clear my shopping list" -> asks "Delete the whole list? 3 things." These run on the drawn glasses; the chat box under them still shows the previous "I did not do that" line, which is likely what was read. That stale line under a newer result is itself confusing (SOME).
- Rating: "take/remove X off my list" is common; rate A LOT only for those two wordings (check with a model below).

### 6.2 "Here is the code for the phone" and no code: reproduced, old
- Steps: no AI, computer Home, type "connect my phone" (also "how do I connect my phone?", "show me the QR code"). Page stays on "Choose your AI", line "That is not on the screen just now." head6 same replies.
- Seen under the rig (this computer only). Common: yes for a first-time user. A lot agreed, limited to before an AI is chosen.

### 6.3 "cancel all timers" removes the reminder too: reproduced in the computer's chat line only, old
- Steps: computer page Home, chat line "set a 10 minute timer", Home, "remind me at 3 to call home", Home, "cancel all timers". Drawn glasses: "All timers stopped." Then "what reminders do I have?": "No timer is running." Nothing says the reminder went. head6 same.
- Spoken on the glasses and in the ask box it is refused: "Nothing was changed: that would remove your reminders too...". So the chat line is the odd one out.
- Common: yes ("cancel all timers" is everyday); having a reminder set at the same time, on the computer page, less so. A lot agreed (a silent loss).

## Tester 3 (3.md)

### 3.1 Work IQ -> ChatGPT loses own reminders and to-do list: REPRODUCED, old, and the reminder never rings
- Stand-in Work IQ and ChatGPT, made-up key. Work IQ on: "remind me at 3 to send the deck", "add milk to my to do list", switch to ChatGPT in settings. "what are my reminders": "You have no reminders." "what's on my to do list": "No to-do list yet".
- Ring check: same with "in one minute". With the Work IQ switch it did not ring in 90 s (screen went to the home screen within 10 s). Control, same switch with Work IQ off: "Time's up, Send the deck" at about +50 s.
- With Work IQ off both reminder and list stay. head6 same.
- Common: the switch is a settings action, done rarely, and needs Work IQ. But the loss is silent and the reminder does not ring: A LOT.

### 3.2 A reminder cannot be cancelled by its name: reproduced, old
- "remind me in twenty minutes to call the client", then "cancel the reminder to call the client" or "delete the reminder about calling the client": goes to the model; the timer stays. head7 puts "Nothing was done. This is only an answer:" above it (head6 did not).
- "cancel the call the client reminder" works ("Call the client: stopped.").
- Common: YES, "cancel the reminder to ..." is the natural wording. A lot agreed.

## Tester 1 (1.md)

### 1.1 "delete the push-up app": reproduced, old
- "make me an app that counts my push-ups", tap, double tap, "delete the push-up app": 'There is no app called "push-up".' with Push-Ups listed. "delete the push up app", "delete my push-up app" fail too; "delete the push ups app" asks to delete. head6 same.
- Common: yes for anyone with that app (the README's own example). The list is on screen and nothing is lost: A LOT by the tester's measure, I would say SOME to A LOT (the obvious sentence fails, with a way out).

## Tester 4 (4.md), Chinese, spoken stand-in

All four old (head6 same).
- 4.1 "新建一个旅行清单" after "购物清单加牛奶和鸡蛋": asked of the model, its answer replaces the shopping list (screen says 说“撤销”找回清单). After adding to the travel list, "购物清单上有什么" shows the travel list: milk and eggs gone. Common: yes, a second list is ordinary. A lot.
- 4.2 "再加五分钟" / "加五分钟" / "把计时器延长五分钟": 没有"计时器 计时", nothing added. Common: YES. A lot.
- 4.3 "我有哪些计时器" / "现在有几个计时器" with a timer running: sent to the model. Common: yes. A lot.
- 洗衣服: "再定一个二十分钟的洗衣服计时器" makes "20分钟计时", name lost; "把洗衣服的计时器改成半个小时" says there is none. Needs 再 and a name: SOME to A LOT, narrower.

## Tester 5 (5.md), spoken on the glasses

All old (head6 same).
- 5.1 Timer sentences: reproduced. "pause the pasta" (two timers), after "Which one should stop?" the answers "pasta", "the pasta one", "egg timer", and at a ringing timer "stop the beeping" and "snooze", all go to the model; "start the rice for twelve minutes", "put the rice on for twelve minutes", "set a pasta timer", "give the eggs another minute": "I could not work that out." ("pause the pasta timer" works.) Common: answering "which one" with "pasta", "pause the pasta", "snooze" and "set a pasta timer" are COMMON: a lot. "give the eggs another minute", "put the rice on": less so.
- 5.2 "and" foods: reproduced. "add half and half" -> "1/2 + 1/2 = 1"; "add half and half to the list" adds "half"; "add mac and cheese to the list" adds "mac" and "cheese". Common: US foods, not everyday for most; SOME (nothing is lost, the list shows it).
- 5.3 "set a timer for ten minuets": reproduced, a reminder "Minuets" at ten o'clock. It depends on speech-to-text writing "minuets", which is unlikely from a real engine; rare: SOME.
- "another timer for five minutes": reproduced, "How long for the five minutes?", no timer. Common enough while cooking: A LOT.

## Seen while repeating (not in a tester's report): old
- Computer page: with a 3 o'clock reminder set, after any answer is on the drawn glasses (the refused "cancel all timers", or an error), "what reminders do I have?" in the ask box says "You have no reminders.", while "show my timers" right after lists the reminder. head6 same (error case run). Reproduced three times on the computer page; on the glasses (spoken, after the refusal) the list showed it. A false "no reminders": A LOT, though the computer page is a try-out place.
