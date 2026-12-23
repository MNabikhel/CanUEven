# Round 9 recheck: round 8's list on head9 (3435ac16), beside head8 and head7 (98db0011)

Rig (`people-tools/rig.mjs`), stand-in model, speech, Work IQ and ChatGPT, made-up data, Linux, spoken on
the glasses unless "chat". No real model, speech, glasses, phone or account, so what a real model would
have answered is not judged. Script and logs: scratchpad `r9/all.mjs`, `r9/out/`.

## Regressions (worst first)

1. **Mandarin: with a to-do list on top, the shopping list cannot be shown or emptied.**
   "把牛奶加到购物清单", "待办事项里加上洗车", then "显示购物清单" / "打开购物清单" /
   "购物清单上有什么" / "我的购物清单上有什么": all show 待办清单 (洗车). "清空购物清单": "什么都没删：
   这不是购物清单。请先说“显示购物清单”。", which does what was just shown not to work. Adding or deleting an
   item by name brings the shopping list back. head7 and head8 had one combined list, so it could be shown
   and emptied. The English sentences work.
2. **Ordinary "did I ... ?" questions are answered as list questions.** With no list: "did I add salt",
   "did I add salt to the dough", "did I add enough water?", "have I written to Sam already", "did I put the
   bins out already", "did i add you on linkedin", "have I got the job already" all say "There is no list
   yet." With a list: "did I add bleach to the laundry", "did i add the right postcode", "have I got enough
   petrol already" just show the shopping list. head7 and head8 asked the model.
3. **Mandarin: "把雨伞加到旅行清单" adds 雨伞 to the shopping list** (with milk on it, or just emptied).
   head7 and head8 did not understand it and changed nothing.
4. **Notes off: asking to move a reminder says something untrue.** "move the call mum reminder to 6",
   "把取快递的提醒改到四点" with today's reminder running: "Your reminders are not shown, and do not ring,
   while notes are switched off." The reminder is shown straight after. head7 and head8 asked the model.
5. **Chat with an AI chosen: "what next for the economy?" gives the four setup steps.** head7 and head8 asked
   the model.

## Round 8's rows

| row | head9 | tried, and other wording |
|---|---|---|
| Work IQ off / ChatGPT: reminders, list, "cancel my reminder" show `.finally` | yes | both routes, five sentences, no program error. "cancel my reminder" and "stop the timer" answer "1 older timer runs on the glasses. Swipe to see it.", so it cannot be stopped by saying so |
| apps switch: Money Tank sends the oldest | yes | 60 spends: "The newest 37 of 64 entries.", items 28 to 60 sent after the tap, budget too |
| long saved text keeps its start | yes | function only: a 30-entry text keeps 9 to 30 |
| "Cancel the first one." | yes | also "stop the first one", "delete the first timer" |
| 半小时 | yes | 过个半小时叫我, 定个半钟头的计时器 30:00; 一个半 1:30, 两个半 2:30 |
| 清空购物清单 empties both | to-do is kept | but see regression 1 |
| reminder time cannot be changed | part | tomorrow's (notes on): moved, English and Chinese, after a tap. Today's: "a timer running today cannot be moved"; notes off: regression 4. "reschedule the ... reminder", "move my reminder to five minutes later": model |
| 加一个任务 | yes | 添加一个任务买电池 too; 添加任务买牛奶 goes to the model |
| chat "make it shorter" after a draft | yes | "make it friendlier" also gets the draft |
| "cancel that" after a reminder | **no** | also "scratch that", "forget that": talks of a timer |
| push-up app not found | yes for open and delete | "open my push-up counter", "get rid of the push-ups counter", "delete my push up app". **No**: "add one push-up"; "open the water app", "delete the water app" for Glasses of Water |
| Try it promises a box that is not there | yes | the words are gone on a fresh load, no AI |
| no AI: "remove milk" tells how to delete CanUEven | yes | also the milk, eggs, 删掉牛奶; "remove CanUEven" is still not acted on |
| no AI: list and next-step sentences | mostly | list sentences and "what next?" answered. **No**: "cancel my reminder to call mum", "I bought the milk" |
| bare "Stop." takes the new timer | **no** | 2 and 5 minute, pasta and egg: still "Back as it was.", nothing named (commit 65032b7b says it names it) |
| "Undo." after a question | no (on purpose) | "There is nothing to take back." |
| "how long left?" after a question | yes | also "how much time is left", "Cancel it." |
| README "reminders never go along" | yes | README now says an app's own copy can hold such words (read, not run) |
| "note that the word ..." becomes a note | no | same |
| "unpause it" pauses | yes | running, paused, two timers |
| "note the differences between ..." makes a list | yes | |
| 加五分钟 | yes | 再来两分钟, 给计时器加五分钟, 延长两分钟: no error (times not read off the drawn screen) |
| 新建一个旅行清单 | **no** | also 帮我建一个旅行清单: an empty 旅行清单 takes the screen and 购物清单上有什么 shows it |
| spoken "Summarize this, ..." | yes | "Translate into English, ..." too; "Make it shorter, please" still works on the answer |
| "actually two" | yes | "make that two" too |
| snooze | yes | at a rung timer |
| "delete the push-up app" | yes | |
| "don't forget to tell me in twenty minutes ..." | yes | "don't let me forget in ten minutes to call mum" too |
| "delete the reminder about calling the client" | yes | |
| "put the pasta on for eight minutes", "set a potato timer", "continue the pasta" | yes | |

## Not run

"stop the beeping", "start the rice for", "a second timer", "make that 15", macaroni and cheese, 再做一个装箱清单,
删掉旅行清单里的雨伞, 还要买点西红柿, 恢复刚才的计时器; `npm test`; the Settings screens.
