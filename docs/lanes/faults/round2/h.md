# Round 2, tester h: plans the day around leaving on time (week-old computer)

Commit 4ec19dc9. Stand-ins for the model and the speech; a made-up calendar file served on this computer and
connected on the Connectors screen. No real glasses. Home By not tested. Clock: Wed 23 Dec 2026, about 05:30.

## Faults

### 1. A day with a time that is not a clock time becomes 9:00 AM (a lot: wrong time, one tap sets it)

Each was offered as "Set this reminder?", with the unread words left in the reminder's text.

| Said | Expected | Seen |
| --- | --- | --- |
| remind me tomorrow after lunch to email the invoice | asks what time | Thu 24, 9:00 AM, "After lunch to email the invoice" |
| remind me tomorrow before I leave to print the ticket | asks | Thu 24, 9:00 AM, "Before I leave to print the ticket" |
| remind me tomorrow before the train to print the ticket (calendar: train 8:00 to 9:00) | asks | 9:00 AM, after the train |
| remind me tomorrow at the end of the day to lock up | asks | 9:00 AM |
| remind me tomorrow at twenty past to ring Mo | asks which hour | 9:00 AM |
| remind me on Monday after lunch to pay the garage | asks | Mon 28, 9:00 AM |

Probably the same root as the known "at half six".

### 2. Door Run, open and showing its example, does not hear "I'm leaving at ..." (somewhat)

"open door run", then tap and say "I'm leaving at quarter to nine", "I'm leaving at 8:45", "I am leaving at 8:45" or
"I'm going at quarter to nine". Seen each time: "I heard no time. Tap to try again." Expected: leave 8:45.
"we leave at quarter to nine", "we're leaving at quarter to nine" and "I have to leave at 8:45" work there.

### 3. Cancelling a saved reminder "for tomorrow" answers about timers (somewhat)

With "Send the parcel, Thursday 24 December" kept:
- "cancel the parcel reminder for tomorrow", "delete tomorrow's parcel reminder", with no timer running:
  "No timer is running. Say 'set a timer for five minutes'." Sounds as if there is no such reminder.
- With timers running: "There is no 'tomorrow timer'", and the running timers are listed. "cancel tomorrow's reminders" too.
"cancel the parcel reminder" works.

### 4. Smaller

- "don't let me forget to set off for choir at quarter to five": offered as a note ("Keep this?"), not a reminder.
  Only after the tap: "I cannot remind you of it by myself." (somewhat)
- "set a reminder for half past three on the 28th to pay the garage": "That is too far ahead for a reminder here: it
  is lost when CanUEven closes." Not so: "remind me on the 28th at half past three ..." sets it. "set a reminder for
  the 28th at half past three ..." answers "When?". (somewhat)
- "move the parcel reminder to half past two", "change the parcel reminder to two in the afternoon", "cancel my
  reminder on Monday", "give me a nudge at ten to nine to get going": all go to the model, which could say anything.
  Seen only with the stand-in. (little)
- "cancel the lay out kit reminder", for "Lay out Ife's kit": 'There is no "lay out kit timer"'. (little)

## Right

Calendar answers for today, tomorrow morning and "free at quarter to two"; "half an hour before the Harlow grand"
asked when; "tonight at nine", "20 to 9", "quarter to twelve", "Monday at quarter to eight", "Wednesday" (30th);
a take-back inside one sentence set nothing; a one-minute reminder rang over Door Run, and one tap stopped it;
Door Run's counts of minutes to spare; last week's reminders were there.
