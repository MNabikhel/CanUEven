# Round 6, second runs (head6 against head5 = aa7e8320)

Rig, stand-in speech and model, every sentence spoken with a hold, timer pictures looked at. No real
glasses, voice or model. "Old" = the same happens on head5.

## 4.md, Chinese

### 4.1 Asking to stop a timer sets one: REPRODUCED, old
- `定个二十分钟的计时器`, `把十分钟那个停掉` (or `帮我把十分钟那个停掉`): the 20:00 timer is now a new 10:00
  one, header only `计时`. `撤销`: `已恢复：20:00 计时`.
- With a 10-minute and a 5-minute egg timer (`定个鸡蛋计时器五分钟`), same words: the EGG timer is set to
  10 minutes (`撤销` gives back egg 4:50). Nothing stops; the egg would ring late.
- Control: `停掉十分钟的那个` goes to the model and leaves the timer alone.
- Real user: yes. `把…停掉` is an everyday Mandarin word order.

### 4.2 `定个五分钟的` replaces the 10-minute timer: REPRODUCED, old
- `定个十分钟的计时器`, `定个五分钟的`: one timer (5:00), header `计时`, nothing about the 10. `撤销` straight after
  gives `已恢复：10:00 计时`. After another order it is gone: `停掉十分钟的那个` says `没有这样的提醒或计时器`.
  `定个五分钟的计时器` keeps both.
- Real user: yes, likely (leaving out 计时器 the second time is natural).

### 4.3 别忘了/记得/记住 + minutes not set: REPRODUCED, old
- `别忘了二十分钟后叫我关火` (same with 记得, 记住…提醒我吃药): `没有记下：记事功能没有打开…`, no timer.
  `二十分钟后叫我关火` sets one. English "don't forget to tell me in twenty minutes to turn off the stove"
  does the same, so not only Chinese.
- Real user: yes (notes are off as shipped; the stove is not watched).

## 2.md, typed asks (computer chat line, /panel)
All three REPRODUCED, all old.
1. `write an apology message because I forgot to add Sam to the list`: no model call, list line
   `apology message because I forgot to add Sam`. Same when spoken on the glasses. Real user: yes, rarely worded so.
2. `why does my code say undefined is not a function`: no model call, "That is not on the screen just now."
   Real user: yes (anyone asking "why does ... say ...").
3. `cancel culture, what does that mean`: model asked, answer headed "Nothing was done." Seen only when the
   answer itself begins "Done well, ..."; with other answers no heading. Real user: unlikely.

## 1.md
1. List gone after restart: REPRODUCED only when the phone page is closed too (the rig's restart closes both),
   old. Restarting just the computer program with the page kept open: `milk` is still there (both trees).
   By design (`glasses/list.js`: "kept until the page closes"), nothing to do with the notes switch; timers
   go the same way. README and guide "Your things stay" do not name lists or timers; the glasses show no
   warning (the computer's chat line does: "Stays while this page is open"). Real user: yes, when the Even app
   or the page is closed. Severity: "a lot" is high for a documented-nowhere design choice.
2. "Forget everything" with no tap: REPRODUCED, old. `put milk on my list`, a timer, `forget everything`: gone,
   listed afterwards; `undo` goes to the model, list stays gone. By design: docs/glasses.md "are gone at once",
   docs/security.md says it clears them. Real user: only one who says those words; unlikely by accident.

## 3.md
- Bracketed translation thrown away: REPRODUCED, old. `translate good morning into Japanese`, model says
  `おはようございます (ohayou gozaimasu)`: "The model could not say that in Japanese." Same for Mandarin with
  pinyin. Without brackets it shows. Real user: yes if the model adds readings (small models often may; not
  tried with a real one).
- Action list: REPRODUCED, old (identical on head5). Long lines end "..." with no way to read the rest;
  14 lines from the model show as 0/13, nothing said about the 14th. Real user: the cut lines yes; 13+ lines rare.

## 5.md
1. "put it back" at `Delete List? 4 things.`: REPRODUCED, old. Takes off the last addition under
   `Back as it was: rice, leeks`. Worse: if the list was made by one order, "put it back" there removes the
   WHOLE list with no tap (`The list is gone again. Say "undo" to get it back.`). Real user: possible.
2. Spoken "yes" to `Bring back List?`: REPRODUCED, old, with something between: add four, `clear the list`,
   tap, any question, `put it back` (asks), `yes`: goes to the model, list still empty. NOT lost: `put it back`
   asks again and a tap restores all four. Straight after the tap, head6 restores at once on `no keep them`
   where head5 sent it to the model. A spoken `yes` at `Delete List?` also goes to the model. Real user: yes.
3. "scratch that" after adding: REPRODUCED, old. Item stays; with timers running "Nothing was changed. To
   stop the timer, say: stop the timer.", without them "Nothing was changed." Real user: yes.

## 6.md, computer only, model address dead
All three REPRODUCED, all old.
1. 中文: `设一个十分钟的计时器`, then `我有什么计时器` / `我有哪些计时器`: "还没有选 AI…". `计时器还有多久` is understood.
   Real user: yes.
2. `what should I do next` / `下一步做什么`: "No AI is chosen… Is it one of these?" (Connect etc.), no next step;
   `what now` gives the four steps. Real user: possible; harm small ("a lot" is high).
3. Try it, press `Remind me at three to call home`: "Works while CanUEven is open on the phone." Reload, ask
   `what are my reminders`: "None on this page…". Real user: only someone trying without a phone, who then
   relies on it.

Not repeated: 3.md's first (draft refused while Work IQ is on) and the findings below "a lot" or under
"Also".
