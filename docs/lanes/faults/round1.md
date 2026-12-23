# Round 1

## Home By

Found by three testers who had not seen the app (made-up data, stand-ins). The head tried was 941d1a52.

- Repaired: after the computer's clock is set back the calendar was not read for an hour.
- Repaired: a clock set back was added to a running task.
- Repaired: open over midnight, the new day's meetings were missing for five minutes.
- Repaired: "I leave at four today" still counted the next day.
- Repaired: a task said while the app was closed left the old time on the first screen.
- Open, for whoever owns the spoken lines: "I leave at ..." is also Door Run's, so it asks "Which one?".
- Open, for whoever owns permissions: the question shows the internal name "todos" ("can be sent on to todos"), and keeps the names "My calendar" and "Sample" in Chinese.
- Open, computer page: pressing 中文 leaves a shown permission question in English; after connecting a calendar from Home By the page offers "Open Next Meeting", not Home By.
- Open, small: "open Home By" after it was put away goes to the model.
- Open, small: past the leaving time, the leaving mark runs through the "now" arrow and loses its label.

# Round 1: one list, who repairs

Head 941d1a52 on claude/lane-joined, stand-in model and speech. Steps: `round1/t<n>.md` here, and each chat's
own file on its branch. "Twice" = a second agent saw it too. Updated by lane-people.

| how much | fault | from | twice | who repairs | state 04:22 |
|---|---|---|---|---|---|
| a lot | reminder turned into a timer by "no wait, ten" and lost; "no wait" pauses it | t2, t8 | yes | lane-talk | sent |
| a lot | "never mind" inside a list order becomes an item | t2, t8 | yes | lane-talk | sent |
| a lot | "add … bin bags …" takes bin bags off and drops an item | t7, t8 | yes | lane-talk | sent |
| a lot | a corrected reminder keeps the dropped one too ("No that's gone"); "Monday" lost from a reminder | t4, t6, t8 | yes | lane-talk | sent |
| a lot | "make that forty five" (portions) or "make it 20" (after a sum) changes the running timer | firstday, hunt | yes | lane-talk | sent |
| a lot | "cancel them all" stops one; "take it back" after a rung timer deletes another; "stop the steak timer" stops tea (repaired in de238d6, never joined) | steady | yes | lane-talk | sent |
| a lot | a plain Chinese statement starts a countdown; 我有哪些提醒 goes to the model; tonight's reminder refused in the night; "remind me before my next meeting" sets nothing | hunt | yes | lane-talk | to send |
| a lot | "take that back"/"undo": removes a list line after an answer; keeps Home By's added time; loses a new list; "OK." after a touch and nothing back | steady, firstday, hunt | yes | lane-assistant | repairing, commit ~04:50 |
| a lot | a promise or nothing at all where nothing was done ("six minutes, start six minutes", "note that …", appointments told) | t4, firstday, t8 | yes | lane-assistant | repairing |
| a lot | two orders in one sentence: tomorrow's reminder lost; 两点和四点 loses both after undo; 不对是六点 then 撤回 leaves no reminder | hunt, chinese | yes | lane-assistant | to send |
| a lot | Home By: second task lost, hours start a timer, "leave at …" missed or to Door Run, yesterday's leaving time, past midnight, invoices, "and I finish at five", shift ends at seven, free time counted, timer said inside it becomes a task, calendar failing shown as current, "budget 45, email 20" | t1,t4,t5,t7,t8, hunt | yes | flagship (budget 45: lane-talk) | most repaired at c64ec7bb, not retested |
| a lot | Home By in Chinese: midnight, noon, 差一刻, 加班到九点, 俩小时, 以前要走, 半小时后下班; 開始翻譯 in simplified | chinese | yes | flagship | repaired at c64ec7bb (Chinese set), not retested |
| a lot | old windows: "Undo the last change", "Delete all cards/papers", saving a note overwrite what was not seen; a lost reply makes saying it again count twice | goes-wrong | yes | goes-wrong | to send |
| a lot | a change asked with Work IQ on can go to the cloud builder on "Try again"; an ordinary question starts an app build | promises | yes | promises | to send |
| a lot | computer chat answers a question with "glasses" or "code" with the pairing help | t3 | no | lane-chat | sent |
| somewhat | "when can I go home" needs a tap; "… before eight", "at 1530", time in a second sentence not set; no way to see a build offer after details; phone page keeps and says nothing about history; captions and screen reader (everybody, 2) | several | yes | flagship, lane-talk, everybody | partly sent |
| somewhat | screens: empty lowest line on walls, long answer footer, two crosses, bare confirmations, silent stopwatch restart | screens | yes | screens | sent |

Little and the rest: each chat's own file under `docs/lanes/faults/round1/`. Simpler: no "a lot". Commits tested:
941d1a52 (most), 0c02a36a (lane-everybody, t3's chat, t8's repeats). Stand-in model and speech throughout; the
simulator for t7 only; nothing on real glasses.
