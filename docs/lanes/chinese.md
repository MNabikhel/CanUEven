# Lane: Chinese

State on 2026-12-23, 08:12 UTC (`40dc7b3c`; full `npm test` 4173 checks, 4168 pass, 0 fail). Checked with typed
sentences, a stand-in model and stand-in speech-to-text, pictures from a browser, and on `3c227526` one first
day in each script in Even's simulator. No real speech, no real glasses, and no native reader.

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
| after "a question or a remark starts nothing" (`c4996e29`) | 180 of 335 | 213 of 215 |

Do not tune rules on these lines: they are there to measure.

The two questions still taken for orders ask for a translation. The counts were not repeated after `c4996e29`.

## Left

- About four of ten unseen orders still go to the model. A model filling a checked form
  (lane-understands) is the way on, not more rules.
- On a timer or list screen a tap pauses or ticks instead of listening, and the screen does not say how to talk.
- "明天" in a cancel sentence does not pick the day; "明天有什么提醒" lists all reminders.
- "打開幾點下班了嗎" opens the app. "關掉記事功能" and "不要提醒我了" do nothing by voice.
- 示例, 幻燈片 and 日曆, as the included apps draw them, are not yet Taiwan words.
- Some server errors, and some sentences built from changing parts, are still in English or in
  mainland words. The start windows and start files are English.
- Traditional is converted with a table of Taiwan words. Hong Kong wording has not been looked at.

## Not tried

Real G2 glasses, a real phone, speech recognition of any of these sentences, a real local model, Even's
simulator after `3c227526`, press-and-hold to talk, a Mac or Windows PC.

## Needs a native reader

"向上进位", "按电脑听到的词拼写", the microphone line in `features/touch.mjs`, the "clouds" line of Look Up,
and all hand-written Traditional.

## Words for README.md and docs/security.md

README.md, under what was tested: "The Chinese was checked with typed sentences and stand-ins. Nobody has
spoken it to the app, and no native speaker has read the screens."

docs/security.md: nothing to change. No new data is kept or sent.
