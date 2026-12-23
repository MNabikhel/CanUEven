# Lane: Chinese

State on 2026-12-23. Checked with typed sentences, a stand-in model and stand-in speech-to-text, and
pictures from a browser. No real speech, no real glasses, and no native reader.

## What a person can do now

- Say orders the way people in China, Taiwan and Singapore say them: timers and reminders, clock times
  ("下午三点一刻", "两点半", "后天"), lists, to-dos, calendar questions and opening apps. English words in
  between are understood.
- Take the last order back with "撤回", "撤销刚才的", "take that back" or "undo". "算了" and "never mind"
  close a question or an offer that is not confirmed yet and change nothing already done.
- Read the glasses screens in Simplified or Traditional Chinese: times as 上午 and 下午, Taiwan words and
  「」 in Traditional.

## Numbers

Sentences no rule was tuned on (`bridge/test/measure/chinese-unseen.jsonl`, 335 orders and 215 ordinary
questions, made up):

| | orders understood | questions kept as questions |
|---|---|---|
| before this work | 44 of 335 | 213 of 215 (two were not counted as kept) |
| lane-chinese with the joined work of 02:19 | 185 of 335 | 210 of 215 |

Do not tune rules on these lines: they are there to measure.

Of the five questions taken for orders, two ask for a translation. Three are wrong: "怎样做checklist才不会漏东西"
and "清单上的东西每次买超过budget，怎样control" make a list, "上字幕的軟體哪套比較好用" starts captions.

## Left

- About four of ten unseen orders still go to the model. A model filling a checked form
  (lane-understands) is the way on, not more rules.
- "老板就给我十分钟准备" (a remark) starts a ten-minute timer.
- Round 1 faults in `faults/round1/chinese.md` that belong to others: two times in one sentence, a
  corrected reminder taken back, "我有哪些提醒", Home By, the list of languages in Traditional.
- Some server errors, and some sentences built from changing parts, are still in English or in
  mainland words. The start windows and start files are English.
- Traditional is converted with a table of Taiwan words. Hong Kong wording has not been looked at.

## Not tried

Real G2 glasses, a real phone, speech recognition of any of these sentences, a real local model, Even's
simulator after the last joins, a Mac or Windows PC.

## Needs a native reader

"向上进位", "按电脑听到的词拼写", the microphone line in `features/touch.mjs`, the "clouds" line of Look Up,
and all hand-written Traditional.

## Words for README.md and docs/security.md

README.md, under what was tested: "The Chinese was checked with typed sentences and stand-ins. Nobody has
spoken it to the app, and no native speaker has read the screens."

docs/security.md: nothing to change. No new data is kept or sent.
