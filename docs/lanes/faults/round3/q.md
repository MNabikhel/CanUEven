# Tester q: putting two children to bed, Mandarin and English

Glasses, new computer (notes off), clock 7:30 PM, rig on head3, stand-in model and speech, made-up data.
Home By not tested. Real glasses, real speech-to-text and a real model not tried: every sentence
reached the app spelled exactly as written here.

## A lot

1. **A correction inside "cancel all" is ignored and every timer goes.** Teeth-brushing and bath timers running.
   - Said: "cancel all the timers, no wait, just the bath one". Saw: "All timers stopped."
   - Said: "stop all the timers... no, not the teeth one". Saw: "All timers stopped."
   - Said: "取消所有计时器，不对，只取消刷牙的". Saw: "所有计时都已停止。"
   - Expected: stop only the one meant, or ask. "take that back" did bring them back, but the screen did not offer it.
2. **A cancel order starts another timer and says "Not done".** Teeth-brushing and a 10 minute timer running.
   - Said: "cancel all the timers, no wait, just the ten minute one".
   - Saw: "Not done: just the ten minute one. / Timer 10:00, running". The list then had TWO 10 minute timers
     (seen twice). Expected: the one cancelled, or a question.
3. **After the app asks "When?", the answer loses the reminder.**
   - "提醒我 in twenty minutes check on the baby" -> "When?" (the time was in the sentence). Then "twenty minutes"
     -> a bare "20 min timer"; "check on the baby" gone, nothing said about it.
   - "remind me to sign the school form" -> "When?". Then "明天早上八点" -> sent to the model as a question.
   - Also "remind me in twenty minutes to 看看宝宝" -> "When?". "提醒我二十分钟以后 check on the baby" works.
4. **Tap, speak, tap on the timer screen pauses the timer and drops the words.** Right after "set a timer for
   five minutes for teeth brushing" the Timer screen stays. Said, each with tap-speak-tap, five more sentences
   (a second timer, a shopping item, talk to a child, a cancel). None was heard; the teeth timer went paused,
   running, paused, running. Nothing said the words were dropped. The footer does say "Tap: pause" (and, when
   paused, "Double tap: remove"), but the README teaches "Tap. Speak. Tap."

## Somewhat

5. "给洗澡定一个十分钟的计时器" makes "10分钟计时" (the bath name is lost). Later "洗澡的计时器还有多久" ->
   "没有"洗澡 计时"" (there is no bath timer), though one was just set for the bath. "洗澡计时器十分钟" keeps the name.
6. "add 尿布 and wipes to my shopping list" makes one item, "尿布 and wipes", not two.
7. "都不要了" (said about toys, meant for a child) stopped all six timers once, with no question and no offer to
   take it back on screen. With no timers it goes to the model. Expected: ask first.
8. "给宝宝喂奶 in ten minutes 提醒我" makes a reminder named "宝宝喂奶 in".

## Known, seen in passing

"不要提醒我了" after an order that did nothing removed the 8 PM medicine reminder, saying only "已撤回" without
naming it (the known "taking back after an order that did nothing").

## Worked

Talk to the children ("sweetie put your pajamas on", "stop it", "好了停", "再加一本书就睡觉") only went to the
model. "再给你两分钟" asked which timer. "取消刷牙的计时器" with an English-named timer showed the list instead of
guessing. Notes and other-day reminders said plainly that they were not kept.
