# Round 5, second look at the worst findings

head5 against base-faccf (faccf9fa). Stand-ins, rig, Linux. Done. Every finding repeated gave the same behaviour on both trees, so none is new since faccf9fa.
Reproduced: 1.1 (in part), 2.1-2.3, 3.1-3.3, 4.1-4.3, 5.1-5.3, 6.1, 6.2. Not tried: real model, speech, glasses, phone.

## 6.1 Bottom box answer becomes a strip one letter wide: REPRODUCED, OLD

Computer page, no AI, window 900x700, Home: type `what did I ask you to remember?`, Enter.
The answer box is 0 px wide and 3872 px tall (field at y=3594, Close at y=-324). At 1200x850 71 px wide, Close
above the window. Same numbers on base-faccf. A real user would meet it: any answer with two help buttons.

## 6.2 "forget everything" says `Also gone: the app "Time Plan"`: REPRODUCED, OLD

Try it, press "Open Time Plan", type `forget everything` in "Type a question". Apps still lists Time Plan and it
opens again. Same on base-faccf. A real user would meet it, after opening a built-in app.

## 2.1 "Fish is up, kill the fish timer" removes another timer: REPRODUCED, OLD

Hold and say `set a lamb timer for 30 minutes`, `Fish is up, kill the fish timer`: "Lamb: stopped."
Gratin, then Rice, then the sentence: "Back as it was.", Rice gone. Without "Fish is up," it says there is no
fish timer. Same on base-faccf. Real user: yes, needs only a remark before the command.

## 2.2 "make that two instead" cuts a timer to 2 minutes: REPRODUCED, OLD

`set a gratin timer for 15 minutes`, `add five minutes` (19:55), `make that two instead`: 1:50, no question.
`take that back`: 19:45. With Gratin and Fish: `add five minutes` asks which; `make that two instead` picks Fish
itself (1:50). Same numbers on base-faccf. Real user: plausible.

## 2.3 A change of mind loses the way back: REPRODUCED, OLD

`set a beans timer for 10 minutes`, `cancel the beans`, `no, keep them, I still need the beans` (goes to the model),
`take that back`: nothing restored. Same with parsley on the shopping list. base-faccf loses it too (it says
"Nothing was changed just now", head5 "There is nothing to take back"). Real user: yes.

## 4.2 Everyday Chinese cancelling not understood: REPRODUCED, OLD

Set 泡面 and 煮蛋 timers; `把泡面的取消掉`, `把煮蛋的取消掉`, `取消五分钟的那个` each go to the model, nothing stops
(the app shows 什么都没有做 above the stand-in's claim). `取消泡面计时器` works. Same on base-faccf. Real user: yes.

## 4.3 `我的待办有什么` says there is no to-do list: REPRODUCED, OLD (picture checked)

`购物清单加牛奶、鸡蛋`, `待办事项加一个给车加油` (lands on the same 清单, 0/3), `我的待办有什么`: only "轻点：在电脑上打开".
Same on base-faccf. Real user: yes, with no task connector.

## 5.1 "get my old shopping list back" shows the new list: REPRODUCED, OLD

Hold and say: `make a shopping list milk eggs and bread`, `make a shopping list apples`, double tap,
`make a packing list socks`, double tap, `get my old shopping list back`: apples, no word; `undo`: nothing.
Same on base-faccf. Real user: yes, and would think the old list is lost.

## 1.1 "Now on your computer" with nothing opening: PARTLY, headline OLD

`when is my next meeting` (no calendar), tap: "Now on your computer" and nothing is opened on the computer. head5 adds
"On the computer: Connectors, then Your calendar, Connect."; base-faccf said "Open CanUEven there. The button is
waiting." So the person is told what to do in both; the headline alone misleads. Real user: yes, but less than "a lot".

## 4.1 `刚才那个不要了` does not take back the reminder: REPRODUCED (reminder for tomorrow), OLD

Notes on: `明天下午两点半提醒我开会`, tap, `把明天开会的提醒取消掉` (model), `刚才那个不要了`: "好的。轻点说话。" and kept/reminders.json
still holds 开会. Same on base-faccf. Real user: yes. (The second case is further down.)

## 5.2 "go back to my first list" leaves the packing list: REPRODUCED, OLD

Hold: `make a shopping list milk eggs and bread`, `make a packing list passport and charger`, `go back to my first list`
(also `get the first list back`, `bring back the other list`): packing list, no word. `get the shopping list back`
works. Same on base-faccf. Real user: possible; wrong screen, nothing lost.

4.1 second case (today, 吃药), run again with hold: `提醒我晚上七点吃药`, `刚才那个不要了` goes to the model, "好的，已经取消了。" is
shown bare, `我有哪些提醒` still has 吃药. REPRODUCED, OLD.

## 5.3 "No not that" lets the model claim a change: REPRODUCED with the stand-in, OLD

Model made to say "Done, I removed milk from your list.": `no not that` shows it bare; `take of milk` shows "Nothing was
done." then the claim. List unchanged. Same on base-faccf. Real user: only if their model claims it; not tried with one.

## 3.1 Phone says "local AI" while questions go to OpenAI: REPRODUCED, OLD

Phone page open on LM Studio, save ChatGPT, ask on the glasses: OpenAI stand-in gets it, title stays
"CanUEven (local AI)", no cloud line, also after the answer. Same on base-faccf. Real user: yes, up to about a minute.
(The reverse direction was not re-checked.)

## 3.2 The Work IQ answer stays on screen after the switch to ChatGPT: REPRODUCED, OLD

Work IQ on (program stand-in), ask in the bottom line "What did Dana ask for in her mail?", save ChatGPT, open
Settings: the whole "(from Work IQ)" answer is still in the box. No "Earlier" button showed in this run; the answer
itself was still there. Same on base-faccf. The switch was saved through the app's settings route, not by pressing
the buttons. Real user: yes.

## 3.3 Words typed while Work IQ was on go to OpenAI: REPRODUCED, OLD

Type `remind me what Dana Whitfield wants by Friday`, do not send, save ChatGPT, press Enter: the words stay in the
line and reach the OpenAI stand-in (3 requests, 2 holding the words). Same on base-faccf. Real user: only one who
leaves words unsent across a switch.

## Note on 1.md's other two (not marked "a lot")

With no AI, "Why is the sky blue?" gets the "Four steps..." text on both trees (seen while doing 6.1).
