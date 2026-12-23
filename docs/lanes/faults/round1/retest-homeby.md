# Retest: Home By "a lot" findings, repair 27e193fa

Stand-in model and speech, made-up data, Chromium stand-in for the glasses. No real glasses, simulator or
speech recognition. "Held" = hold and speak; "tap" = Home By's own tap and speak. Times worked out by hand.

## Still there

| Finding | Said | Seen |
|---|---|---|
| t1, t4, hunt 4: leaving time goes elsewhere | held, closed: "I leave at quarter past five", "I'm leaving at quarter past five", "I leave at five", "I'm leaving at seven today" | Door Run takes it; Home By's leaving time stays unset. "I'll leave at six today", "I'm off at seven today", "I'll be leaving at six", "heading home at six today", "I finish at twenty past five": model |
| t4: "... quote, I leave at five" in one sentence | held: "I need 20 minutes for the dishwasher quote, I leave at five"; "email 20, I leave at five" | Leaving time not kept. First: task not kept either. Second: Door Run "Leaving at 5:00 PM", "Not done: email 20" |
| t4: "and I finish at five" becomes a task | held, Home By open, leave already 6:00: "I need half an hour for the price check and I finish at five" | task "Price check and I finish at five", leave stays 6:00 (expected 5:00) |
| t7: two timers | held, Home By open: "budget 45 minutes, email 20" | "2 timers" Budget and Email; nothing in Home By |
| t6: finished task not heard | held, Home By open: "I finished the invoices" | model answer, nothing ticked |
| t1: "take that back" | held, after "leave at four" | model answer, 4:00 stays |
| Chinese: midnight | tap, at 14:00: "写报告45分钟，半夜十二点走" / "夜里12点下班" / "我晚上12点才走" | noon: "12:00 PM is already past"; 夜里 also becomes a 30 min task |
| Chinese: noon | tap, at 11:00: "中午十二点下班", "写报告45分钟，中午十二点下班" (held) / "中午12点走" | leave 12:00, but an invented appointment 12:00-12:30, so "Home by 12:30" |
| Chinese: held, work and time in one sentence | held, Home By open, no calendar: "写报告45分钟，晚上十二点下班", "...差一刻六点下班", "...六点前下班" | "没听明白", nothing changed (by tap these are heard) |

## Half

| Finding | Gone | Left |
|---|---|---|
| hunt 3: timer or reminder said inside | held: a real timer / reminder is set. Tap: "set a timer for twenty minutes", "remind me at four to call the bank", "set an alarm for four" add no task | by tap those three only say "Nothing added" (no timer or reminder). "timer twenty minutes", "wake me in twenty minutes", "twenty minute countdown", "time me for twenty minutes" are still 20 min tasks; "give me a reminder at four to call the bank" is an appointment |
| t5-7: shift ends / finish / go | tap: all three, plus "my shift finishes at seven", "I clock off at half five", "I have to head off at 2" | "I have to be out by 2": appointment "Be out" 2:00, leave stays 6:00. "I'm on till seven": leave 7:00 plus a 30 min task "I'm". Held, these other wordings go to the model |
| t6 other wordings | tap: "I finished the invoices", "the invoices are done" | tap "I've done the invoices": new 30 min task of that name (3:45, expected 2:30 with it ticked) |
| t4: hours in one sentence | held: "I need four hours for the audit" (and two) | "the audit is going to take four hours": model |
| t1: two hours for reports | held: "I need two hours for reports" | "I've got two hours of reports to do", "reports will take me two hours": model, nothing added |
| Chinese: quarter to six | "差一刻六点下班", "五点三刻下班" = 5:45 | "差十五分钟六点下班": 6:00 plus a task "差"; "还差一刻到六点的时候下班": 6:00 |
| Chinese: overtime | tap: "我要加班到九点", "今天干到八点", "加班到晚上九点" | "九点才能下班，要加班": 9:00 plus 30 min task "加班"; "我今天得忙到九点": appointment |
| Chinese: before six | tap: "六点以前要走", "我六点之前得走", "六点前下班" | "最晚六点走": 6:00 plus a task "最晚" |
| Chinese: in half an hour | tap: "再过半小时下班", "一小时后下班" | "半个小时以后我就走": 30 min task; "还有半小时下班": nothing added; held "再过一个小时下班", closed: model |

## Gone

| Finding | Checked with |
|---|---|
| "leave at six / four / seven" held with Home By open | as written; "we're leaving at seven" is taken by Door Run |
| two tasks in one sentence (20 and 45) | held, open and closed. "then forty five for ..." works by tap; held it added nothing |
| "I leave at five/six today" asking "Which one?" | "six today", "five fifteen today" go to Home By |
| "lab report and I finish at nine" | tap: 30 min task, leave 9:00 |
| t5-1 yesterday's leaving time | tap "I leave at five today", next day 06:00: asked again |
| t5-2 past midnight | 2:30 AM, matches hand count |
| t5-4 failing calendar | "Home by, as of 9:00 AM" |
| hunt 1 free time | TRANSPARENT event not counted |
| Chinese: "晚上十二点下班" (tap), "俩小时/俩钟头", "六点下班" with nothing to do | 12:00 AM; 120 min; "You leave at 6:00 PM" (closed, "六点下班" goes to the model) |

## New wrong time from the repair

- "I finish at twelve tonight" (tap, 21:00) keeps leave **12:00 noon**; expected midnight. "I finish at" was
  added as a leaving phrase by this repair; "twelve tonight" is not read as midnight ("I leave at twelve
  tonight" parses the same way; "I leave at midnight" is right).

Not compared with 941d1a52 for the other leftovers, so they may be older faults. Not tried: typed input,
traditional characters, a real clock passing midnight with the screen open.
