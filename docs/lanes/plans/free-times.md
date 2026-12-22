# When can we meet?

HOUSE RULES. Read CLAUDE.md and the headers of bridge/features/index.mjs, bridge/glasses/index.js and bridge/features/connect.mjs first. Words in English, simplified and traditional Chinese (traditional: the same words in its own characters). Every drawn screen also has a words version. No new setting. Say in README, 'What was tested', that no real calendar account was tried.

MOMENT. Somebody in the corridor says 'Shall we find an hour this week?' You read out three times while still looking at them.

SAY. 'Find an hour this week', 'When am I free tomorrow?', 'When do I have 30 minutes on Friday?', 'When can we meet next week?', '这周哪里能空出一小时？', '我明天什么时候有空？'. Tried: all of these match nothing today. 'Am I free at 3?' belongs to the coming calendar work: leave it alone. 'Free' in 'is the museum free on Friday' is not ours: the sentence has to say I, we, me, my, 我 or 我们, or begin with find + a length of time.

WORKING IT OUT (new pure file bridge/features/connect-slots.mjs: events in, gaps out; no model)
- Request: { do: 'slots', when, minutes, part } from calendarRequest in connect.mjs. Length: what was said, else 60 minutes; 15 minutes to 4 hours. Days: daysOf(); nothing said: today and the next six days. At most 14 days.
- Read all connected calendars through eventsFrom() with most: 100, one call for each week, so nothing is left out unseen. If a call still says more, say 'Not all of your calendar could be read' and offer nothing for that week.
- Hours: 9 to 18, Monday to Friday. 'Morning' 8 to 12, 'afternoon' 12 to 18, 'evening' 18 to 22, a day of the weekend or 'weekend' 10 to 18 on that day. Work in the time zone the phone says (ctx.zone), else the computer's; a day may have 23 or 25 hours.
- Merge what overlaps. An event without length blocks nothing. Keep 10 minutes free on both sides of a meeting if a gap still fits; if none does, without that. Nothing that begins less than 15 minutes from now. Starts on the full or half hour; only when a gap has none, on the quarter.
- Choose: the first three from different days if possible, then more in order of time. The same calendar and question always give the same answer.
- An all-day entry does not block; its day carries its name: 'all day: Trade fair' / '全天：展会'.

SCREEN (glasses/connect.js, a part of its own there). Dim top line: 'An hour, between 9 and 6' / '一小时，9点到18点之间'. Three rows of 60 px from y 34: at the left large and bold 'Thu 2:00 PM' / '周四 14:00' (the phone's 12 or 24 hours; 'Today', 'Tomorrow' / '今天', '明天'), at the right a bar of 210 x 16 px of that day's hours: busy parts brightness 5, this gap 15, the outline 3. The chosen row bright, the others 9. Under the chosen row, small, if there is one, the all-day name. Bottom: 'Swipe: more   Tap: talk' / '滑动：更多   轻点：说话'; 1 to 3 of n as small dots at the right edge. Swipe down at the third goes to the next three; at the end it stays, and the bottom line leaves out 'Swipe'. A tap answers PASS, so the page's microphone asks. Double tap closes.

GOING ON for five minutes, while no other question came between: 'not on Friday', 'only mornings', 'half an hour is enough', 'and next week?', '不要周五', '只要上午', '半小时就够', '那下周呢？'. Keep the last request, not the events: read again. The new rule joins the earlier ones; 'any time' / '什么时候都行' clears the parts of the day.

NO GAP. Large 'No free hour this week' / '这周没有空出的一小时', under it 'Longest gap: 40 minutes, Wed 11:20 AM' / '最长的空档：40分钟，周三 11:20'. Nothing at all in the calendar: 'Nothing in your calendar this week. Any time works.' / '这周日历上没有安排，什么时候都行。'

ODD CASES. One of several calendars silent: the times, and above the bottom line 'Work did not answer, so check first.' / '“工作”没有回应，请先核对。' All silent, or not connected, or only encrypted on plain Wi-Fi: the existing sentences. A calendar copy older than an hour: 'As of 9:10 AM' / '截至 9:10'. The made-up calendar: 'Sample' / '示例'. Somebody says 'book it' / '帮我约上': the existing sentence that CanUEven only looks. Work IQ on: not ours, as with all calendar questions; Work IQ answers.
Reply for the phone: 'Thursday 2:00 PM\nThursday 4:30 PM\nFriday 10:00 AM', with day and date.

PRIVACY. Looked up only when asked, by code; no model sees it; nothing is saved or put into the conversation. The titles of meetings are not sent to the phone at all: only times, bars and the names of all-day entries. connect is quiet already: nothing in the log. docs/connect.md gets a line.

CHECKS (new test/slots.test.mjs). Overlapping, back to back, over midnight, zero length, an event of three days, both nights of summer time, a phone eight hours away from the computer, a full week, 250 events, now in the middle of a meeting, Saturday evening with 'this week'. 70 sentences in English and both Chinese scripts, a third near misses. All existing calendar sentences give what they gave. One silent calendar; plain Wi-Fi. Paint the longest words; simulator with the made-up calendar.

Files: bridge/features/connect-slots.mjs (new), bridge/features/connect.mjs (calendarRequest, wanted, run), bridge/glasses/connect.js, bridge/glasses/sayings.js, docs/connect.md, docs/glasses.md, README.md, bridge/test/slots.test.mjs (new), bridge/test/connect.test.mjs
