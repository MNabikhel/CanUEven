# Home By, round 2: a night-shift worker

Commit tested: 115f84ba (stand-in model and speech, clock at 5 January 2027, 10:30 PM, Europe/London).
The person: a night-shift worker whose shift crosses midnight, speaking English and some Mandarin.
"Tap" below means Home By's own microphone ("Tap: say your own day"). "Hold" means hold, speak, let go.
No real glasses, model or speech-to-text.

## A lot

### 1. A "might" or "maybe" sets the leaving time and invents a task (115f84ba)
- Said (tap, after "not today" on the sample day): "I might leave at six". Also "maybe I will leave at six" and "我可能六点下班".
- Expected: "Leave at 6:00 AM? Tap: yes / Swipe: no, it is a task", or nothing changed.
- Saw: "You leave at 6:00 AM" without a question. A 30 minute task (guessed length) was added, named
  "I might", "Maybe" or "我可能". The home time moved to 11:00 PM.
- Repeated in a fresh app: yes ("I might leave at six" twice, the other two once each in their own fresh app).

### 2. Holding and saying 六点下班 over Home By does not set the leaving time (115f84ba)
- Said (hold, Home By open with a task, asking "When do you want to leave?"): "六点下班". Also "我六点下班" and "七点下班".
- Expected: leaving at 6:00 AM (7:00 AM), as "leave at six" does from the same screen.
- Saw: the sentence went to the chat model, which was asked to answer in Chinese. The leaving time stayed unset.
  Nothing said that nothing was changed (what a real model would answer was not tried).
- By tap on the "say your own day" screen, "六点下班" does work.
- Repeated in fresh apps: yes.

## Somewhat

### 3. English changes held over an open Home By go to the chat model (115f84ba)
- Said (hold, Home By open): "add obs round one hour", "add handover notes twenty minutes", "obs round, one hour",
  "make the handover notes forty five minutes", "the trolley is done", "done with the trolley",
  "I finish at seven in the morning", "I might leave at six", "don't leave at six", "my commute is forty minutes".
- Expected: the change, a question, or "nothing was added" ("I finish at seven" and "I might leave" should ask).
- Saw: only the chat model's answer; Home By unchanged and saying nothing. The stand-in only echoes, so whether a
  real model would claim "added" was not tried. The Chinese "交接记录四十分钟" did get "没听明白 ... 什么都没有改".
  "leave at six" and "leave at seven" held from the same screen work.
- The screen then offers only "Tap: change" (opens one item), so holding is the obvious way to say more.

### 4. A time tomorrow morning cannot be added on a night shift (115f84ba)
- Said (tap): "the handover is at seven tomorrow morning, fifteen minutes" at 10:30 PM (8 and a half hours ahead).
- Expected: added at 7:00 AM, or a question.
- Saw: "A set time is only kept for today. Nothing added." Without "tomorrow morning": "7:00 AM is already past
  today. Nothing added. When is it?", and the natural answer to that leads to the line above.

## Little

### 5. A held "leave at seven" first shows the question without its answers (115f84ba)
- Saw: "Leave at 7:00 AM tomorrow?" with "Tap to see your home time", "Tap: open  Up: undo". It reads as if it
  were already set. After the tap: "Tap: yes  Swipe: other time", and nothing was set until the yes.

### 6. "my manager leaves at six" (tap) is taken as a time of my own (115f84ba)
- Saw: "6:00 PM is already past today. Nothing added. When is it?" Nothing changed, but the sentence was
  about someone else.

## Worked
"leave at seven" (asked, said back with AM and "tomorrow", set on yes, "7 h 40 min before 7:00" is right),
"leave at six, no, half six" (6:30 AM), "leave at six" (6:00 AM), "leave at midnight" (12:00 AM),
"我老板六点下班" (did not change Home By).
