# Round 2, tester c: Mandarin at home, English at work (a piano tuner in Singapore, Wed 23 Dec, from 13:14)

New computer. Head 4ec19dc9 (REPO=scratchpad/head2). Stand-in speech-to-text and stand-in model
("MODEL: ..." below means no rule took the sentence; what a real model would answer was not seen).
Nobody tried real glasses.

## A lot

1. A time corrected with 算了 is ignored; the old time is set at once, without asking.
   - 「五点提醒我买菜，算了，六点吧」: expected 18:00; saw a reminder for 17:00, words 「买菜，算了」.
   - 「四点提醒我接朵朵，算了，还是四点半吧」: expected 16:30; saw 16:00.
   - 「明天早上八点提醒我给Chen太太打电话，算了，九点吧」: expected 09:00; the card offers 08:00
     (it asks first). Same for 「明天下午三点提醒我接朵朵，算了，四点」 (offers 15:00).
   - 「哦不对」「不对不对」「不是，是」「改成」 worked.
2. 说错了 does the same: 「三点提醒我喝咖啡，说错了，四点」 set 15:00, not 16:00.
3. English corrections set the first time, or claim the wrong thing:
   - "remind me at five to call Mrs Pereira, actually never mind, six o'clock": set 17:00
     ("Not done: six o'clock."), expected 18:00.
   - "remind me at four to call mum, or actually make it five": set 16:00, expected 17:00.
   - "remind me at five to call the Lims, no, six": set 18:00 (right) but the screen says "Not done: six."

## Somewhat

4. "from now" is not understood in English. "half an hour from now remind me to drink water" and
   "twenty minutes from now remind me to text Mrs Chen": MODEL, nothing set. "remind me twenty minutes
   from now to text Mrs Chen": "When? Say, for example: remind me at three...". "in half an hour ..." works.
5. 「周五下午两点提醒我去调琴，算了，三点吧」 (also 「明天下午三点提醒我接朵朵，说错了，四点」), some of the
   times: a card headed 「计时：要设置这个提醒吗？」 with the old time, 「没有打开计时：屏幕上一次只能显示
   一样。请再说一次。」, page 2 with another offer. Nobody can tell what a tap will set.
6. 「酱油划掉吧」, 「啊酱油不用了，家里还有一瓶」, 「把葱删掉」: MODEL, the list unchanged.
   (「把葱从清单上删掉」「从清单里去掉酱油」「清单上划掉豆腐」 work.)
7. 「把计时全部取消」, 「把接朵朵那个提醒改到五点半」: MODEL, nothing changed.
   (「取消所有计时器」「取消接朵朵的提醒」 work.)

## Little

8. "how long have I got left on the bass strings", 「bass strings 那个还剩多少时间」, 「还有多久去接朵朵」:
   MODEL, though those timers were running. ("how long left on the bass timer" works.)
9. "take the soy sauce off my shopping list": "There is no soy sauce on this list", which holds 酱油.
