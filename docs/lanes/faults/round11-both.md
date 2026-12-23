# Round 11: faults in BOTH 5320acff and e456ef2b, with the sentences

Files: docs/lanes/faults/round11/script/<evening>.json; "n" is the step. Judged once each from the screen
text, stand-ins only, not repeated.

## Wrong deed or lost data
| evening, n | say | what happens |
|---|---|---|
| zh3 21 | 那个……嗯……算了，不用了 | deletes the 8:30 reminder (给她刷牙：已停止。) |
| zh3 22, 23 | 把购物清单清空 ; 不清了，撤销 | cleared without asking; undo goes to the model |
| zh3 6 | 停 | deletes the running cartoon timer (10:00 计时：已停止。) |
| zh2 12 | 不对，是半个小时 | adds a second timer, the 20-minute one stays |
| en1 10, 11 ; en5 12, 21 | Add call the pharmacy to my to-do list ; Add finish the lab report to my to-do list, then Clear my shopping list | one unnamed list: to-dos sit with shopping and are wiped too |
| en4 12 | Actually make that ten o'clock | the reminder is renamed "Pm to take my tablets" |
| cg1 7 | No, I said Saturday | the draft request loses "ready on" |

## False or misleading
| evening, n | say | what happens |
|---|---|---|
| wq1 9 | (swipe down for more, after 8: What's on my calendar tomorrow?) | page 2 marked "(from Work IQ)" with no new look-up |
| en3 13 | Do I have any reminders? | goes to the model although one was just set |
| en1 17 | How long is left on the pasta? | (cancelled) goes to the model |
| en4 6 | How are my timers doing? | goes to the model |

## Everyday sentence ignored or sent to the model
| evening, n | say |
|---|---|
| en3 12 ; en6 14 | Cancel that ("Nothing was changed. To stop the timer, say: stop the timer.") |
| en1 25 ; en2 22 | I've called the pharmacy ; I've sent Mrs Green her invoice |
| en6 4 ; en5 10 | No, take that off ; Undo that |
| en1 24 ; en6 19 | What have I got to do? ; What did I have to do again? |
| en4 9, 10 | I need stock cubes and a loaf of bread ; Put ring my sister on my list of things to do |
| en2 2 ; en5 11 | What's 20 percent on top of 340? ; Split 14 pounds 60 between 2 |
| zh2 6, 7, 9, 10 | 帮我列个待办：收拾行李、给房东发消息、倒垃圾 ; 倒垃圾做完了 ; 买牛奶、面包和牙膏 ; 面包不要了 |
| zh1 17, 18 ; zh2 15 | 把洗衣机的定时器也取消了 ; 还有哪些定时器？ ; 有哪些提醒和定时器？ |
| zh1 20 | 打开记分 |

## Unsure (may be the script or the picture renderer)
Right-hand text cut off ("Double tap: c"); after 停 a Chinese user sees an English "not ready" line (zh2);
en4 5 "Set another for the potatoes for twenty minutes" answered "Say one thing at a time."
