# Round 2, second tester: every "a lot" repeated

Own runs and scripts (scratchpad/second/), the rig with stand-in model and speech, and for g a stand-in
OpenAI. head = 4ec19dc9 (scratchpad/head2), old = 0c02a36a (scratchpad/wt-test). No real glasses, model,
speech-to-text or OpenAI. Homeby was tested at its own commit, 115f84ba (scratchpad/re-flag2).

## All "a lot"

| Finding | Repeated | Also at 0c02a36a |
|---|---|---|
| a1 take-back after an order that changed nothing removes an older timer ("add gloves to the morning list", "take the squid off ...") | yes | yes, old |
| a2 correction inside a new timer: only one timer left where two were expected | yes | yes, old |
| a3 at 9:47 PM "at three", "quarter past two", "half three" set for the afternoon | yes | yes, old |
| b1 "tomorrow at half ..." set for 9:00 | yes (with e1) | yes, old |
| b2 "half three tomorrow" / "tomorrow at half three" after the task: "too far ahead" | yes | yes, old |
| b3 "stop all the timers, no, leave the soap" (and both other wordings) stops all | yes | NO: new. Old answers "Back as it was." and one of the two timers stays |
| b4 "take that back" after a failed order loses the timers | yes | yes, old |
| c1 算了 ignored, first time set | yes | yes, old |
| c2 说错了 ignored | yes | yes, old |
| c3 "actually never mind" / "or actually make it" set the first time; "no, six" says "Not done: six." | yes | yes, old |
| d1 "leave it" (five wordings; also on a running reminder) stops it | yes | yes, old |
| d2 correction to a reminder's time kept as words, old time set | yes | yes, old |
| d3 "stop all the timers" also removes reminders | yes | yes, old |
| d3 cont. after "put them back" (to the model), "undo that" says "There is nothing to take back." | yes | NO: new. Old brings both back |
| e1 "half six / half 8 / half three in the afternoon" on another day set for 9:00 | yes | yes, old |
| e2 same-day reminder typed in the computer chat lost on reload | yes | yes, old |
| g1 nine private-note wordings go to OpenAI with ChatGPT chosen | yes, all nine | yes, old |
| homeby 1 "I might leave at six" sets the leaving time and adds a task, no question (115f84ba) | yes | yes, old (there the guessed 30 min task is added too, and six is read as 6 PM) |
| homeby 2 held 六点下班 goes to the model, leaving time unset (115f84ba) | yes, three wordings | yes, old (one wording run there) |
| f1 a reminder set today "does not exist" for "delete the reminder to ..." / "cancel the reminder about ..." | yes, both | yes, old |
| h1 tomorrow/Monday with a time that is no clock time ("after lunch", "before I leave", "twenty past") offered at 9:00 | yes, five wordings | yes, old |

Notes:

- d1: the "Forget this?" card case was not reproduced (my note was never kept: notes were off in that run).
- a2: one timer was left on screen; its name was not read.
- e1: one form did not give 9:00: "at half eleven on Friday to ring Pat" gave "That is too far ahead".
- e2: the screen's timers are gone and "what reminders have I got" says "No timer is running". No reply says the
  page must stay open. One sign: behind "Earlier" the old lines read "Not done: remind me at seven to give mum
  her drops.", which is itself untrue.
- g1: each sentence left the app for api.openai.com. "remember Aidan failed the drug test" asked "Keep this?" and
  sent nothing. Old put "Nothing was done. This is only an answer." above four of them; head adds that only when
  the answer claims the deed (nothing.mjs), and the stand-in's answer claims nothing.

## The repair in scratchpad/re-talk (d8d9c2a0; f1 and h1 at 56613828)

Times were worked by hand (Wed 23 Dec, about 05:31 London) and typed through ask-text; c's eight were spoken.

**"Half ..." : holds.** 28 of 28 as expected: half/quarter past/to, with and without morning, evening, am, pm, at
night, tonight, today, tomorrow, a weekday, time before and after the task, and 明天(晚上/早上)六点半, 三点一刻,
差一刻六点. "at nineteen hundred" sets nothing and asks "at what time?".

**Corrected times: c's eight all right now, but the neighbours are not all right.**

- Right: no, ten / . No, ten. / no ten / I mean four / never mind, make it Friday / actually no, 9:30 / no, make
  it half past nine / no, twenty (minutes) / 不对 / 算了(吧) / 说错了，是 / 哦不
- WRONG, the old time is offered with the correction kept as words (a tap sets it), same as head:
  "tomorrow at eight to call Jo, no wait, half nine" (8:00), "..., no, half nine" (8:00),
  "on Friday at six to call Jo, no, in the morning" (18:00)
- Safe but not understood (nothing set, asks to say it again): actually nine; sorry, ten o'clock; scratch that,
  eleven; actually make it seven; or rather ten; 明天九点…，算了，周五吧
- 十分钟后提醒我关火，算了，二十分钟 goes to the model, nothing set (same as head)

**Ordinary sentences with actually / no / 算了** (24 tried): no time was changed by the repair. These are wrong,
each the same on head:

- "remind me at nine to answer yes or no by ten" sets 10:00, words "answer yes or" (worst: wrong time)
- "remind me at nine to say yes or no by Friday": nothing set, "could not tell which time"
- 明天九点提醒我跟小李说三点的会算了 keeps "跟小李说三点的会算": "call it off" becomes "it counts". The same
  cut in 告诉他钱算了 ("告诉他钱算")
- "actually, remind me at nine to call Jo" keeps "call Jo about actually"; "no, remind me at nine to call Jo"
  sets nothing and goes to the model

**f1 and h1 at 56613828:** h1's five all say "Not set: at what time?". f1's two wordings both stop the turkey
reminder. The "half ..." and corrected-time runs above were at d8d9c2a0 and were not run again.
