# Round 8 recheck: round 7 list on head8 (compared with head7)

Rig with stand-ins, made-up data, Linux, glasses spoken. No real model, speech, glasses or phone.

## Regressions (worst first)

1. **After Work IQ then ChatGPT, asking about your own reminders or list shows a program error.**
   Env WORK_IQ=1 with the fake Work IQ program; "remind me in two minutes to send the deck",
   "remind me at 3 to call home", "add milk to my to do list", switch to ChatGPT (stand-in).
   "what are my reminders", "what's on my to do list", "cancel the reminder to call home" each show
   "wanted.feature.run(...).finally is not a function / Tap to try again." head7 said "You have no
   reminders." Cause: `bridge/features/older.mjs` `run()` is not async; `server.mjs` line 2288
   (and 751) calls `.finally` on what it returns.
2. **"unpause it" PAUSES a running timer** (pictures looked at). One 10 minute Pasta timer, "unpause it":
   9:55, paused. With pasta and egg: "pause the pasta", "pause the egg", "resume the pasta", "unpause it"
   pauses the pasta again and the egg stays paused. head7 asked "egg timer or the last answer?" there.
   With a single running timer head7
   pauses it too (old); "unpause the timer" leaves a running timer alone.
3. "note the differences between a crocodile and an alligator" (plural) now makes a list; head7 asked
   the model. (Singular "note the difference between ..." is repaired; on head7 it made a list.)

## Not repaired

("same on head7" where said; the rest were also seen as faults in round 7.)

- Chinese 加五分钟, 再加五分钟, 延长两分钟, 给计时器加五分钟, 多加两分钟, 再来两分钟: 没有“计时器 计时” (same on head7).
- Chinese 新建一个旅行清单 / 帮我建一个旅行清单: the model is no longer asked, but the shopping list is
  still replaced by an empty 旅行清单; 购物清单上有什么 then shows the travel list. Only 撤销 at once brings it back.
- "actually two" after "add five minutes": 24:55 becomes 1:50, unsaid (same on head7).
- Spoken "Summarize this, the meeting moved to Friday" and "Translate into English, je voudrais un cafe"
  still change the last answer (typed is repaired). Typed "Weather patterns, explain them simply" too.
- "delete the reminder about calling the client": goes to the model ("cancel the reminder to ..." works).
- "delete the push-up app", "delete my push up app": 'There is no app called ...'.
- "snooze", "stop the beeping" at a ringing timer; "hold the pasta", "continue the egg": model.
- "start the rice for twelve minutes", "put the pasta on for ...", "set a potato timer", "give the eggs
  another minute": "I could not work that out." "put on the eggs for six minutes": same.
- "don't forget to tell me in twenty minutes to turn off the stove", "don't let me forget in ten minutes
  to call mum": "Not kept: notes are switched off."
- No AI, chat line: "take milk off my list", "remove apples from my shopping list", "cross off milk",
  "clear my shopping list": "I did not do that".

Also not repaired, or old: 删掉旅行清单里的雨伞 / 把雨伞从旅行清单里删掉; changing a reminder's time in Chinese;
还要买点西红柿 adds 买点西红柿; 恢复刚才的计时器; "remove the eggs" with the list closed; "whats on my list";
"make that three" after a list add; "what did I put on the list", "is milk on the list"; "no the pasta is
12 minutes", "make that 15"; "time the soup for six minutes", "a second timer for three minutes"; "add
macaroni and cheese and salt ..." splits macaroni and cheese. 再做一个装箱清单 adds the item 做一个装箱.

## Repaired on head8

| row | checked |
|---|---|
| "make that two" after adding time | "Nothing was changed. For 2 minutes in all, say: make it 2 minutes." Also "no make that three", "make that two instead". But see "actually two". |
| "cancel all timers" keeps reminders | chat line (computer page), glasses, "stop all timers": "1 reminder stays." |
| own reminders after Work IQ then ChatGPT | the reminder stays and rings ("Time's up, Send the deck"). But see regression 1. |
| typed "Summarize this: ...", "Translate into English: ...", "Make it shorter: ..." | sent as new requests; also 翻译成英文：..., 用英文写：... |
| "Note the difference between affect and effect" | model asked. But see regression 3. |
| "pause the pasta", "pause the egg", "pasta"/"the pasta one"/"the second one" to "Which one?" | done |
| "another timer for five minutes", "one more timer for two minutes" | new timer |
| "cancel the reminder to call the client / water the plants" | stopped |
| "add half and half", "mac and cheese", "peanut butter and jelly", "fish and chips" | one item each |
| "ten minuets" | a timer |
| no AI: "connect my phone", sky, capital, what should I do next, 我有什么/哪些计时器 (chat line) | says so / shows timers |
| "scratch that" then "undo" | takes the item off |
| "right, the fish is up, stop the fish timer please" | "Fish: stopped." |
| Chinese 我有哪些计时器, 现在有几个计时器; 洗衣服 timer name with 再 | shown; name kept |
| "cancel culture" and other how-tos in the chat line | no "Nothing was done" heading |

## Near the repairs, same as head7

"add five minutes", "another two minutes" after add, make it shorter / in Chinese after a spoken answer,
list add, tick, rename, clear, "put it back", Chinese pause/resume/cancel/undo, Chinese list clear. Seen on
both and not understood: "another five minutes" with 10, 5 and 2 minute timers left the 2 minute one at 3:55.

## Not run

Action list cut, Work IQ refusal, "forget everything" wording, the phone page rows, the computer page's
ask box after an error (the chat line listed the reminder).
