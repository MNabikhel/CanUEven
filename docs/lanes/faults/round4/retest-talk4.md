# Retest of the round 4 talk repairs (39b6ab61)

Rig with stand-in model and speech, made-up data, Chromium, app clock about 07:00, spoken by hold. No glasses,
simulator or real model. "Model" means no rule took the words; what a real model would answer was not tried.

| Repaired? | Check | What happened |
|---|---|---|
| **no** | A new list no longer replaces the shopping list | "put milk and eggs on the shopping list", "make a to do list: ring the dentist, post the parcel": the screen shows only the new items, and "show my shopping list" says "No shopping list. This is another". Same for "start a packing list with ..." and "new list: socks, charger" |
| **no** | ... and the old list can still be got back after looking at it | After "show my shopping list", both "undo" and "put it back" say "Nothing was changed just now." Said at once (no look in between), they do bring milk and eggs back |
| **no** | "can you make a to do list: a, b, c" keeps every line | Made with the first item only ("Not done: post the parcel, water the plants."), over the shopping list. Without "can you" all lines are kept |
| **no** | "forget it" with a timer running | Still "Bath: stopped." / "Pasta: stopped." ("put it back" then restores it). After "When?" it says "OK." and keeps the timer; "forget that" keeps it |
| **no** | Answer to "How long?" | "twenty" after "set a timer" now starts one. "20" after "set a timer for the eggs" and "make it twenty" go to the model. (In this rig "set a timer" itself goes to the stand-in) |
| **no** | Answer to "When?" | "at 9" and "at seven" set it. "in 20" and "in 20 minutes" only ask "When?" again. "tomorrow morning at eight" and "明天早上八点" go to the model |
| **no** | "how long left on meds" typed in the computer chat | Model |
| yes | "put it back" after stopping a timer, stop all, cancel a today's reminder (English, Mandarin) | All restored: "stop the pasta timer", "cancel the pasta", "stop all the timers", "cancel the reminder to call mum", "停止面条计时器" + "放回去" |
| yes | A following "undo" still works | Said after the restore it says "Nothing was changed" and the restored thing stays. After a new timer or list item, "undo" takes back only that new one |
| yes | "put it back" never removes an older list | Tried after a plant note, look-up, question, timer, stopped timer, stopped reminder, "forget it", a stop with nothing running: the milk stayed every time |
| yes | "start another one, five minutes, for tea" / "... for five minutes for tea" | New Tea timer beside Washing |
| yes | Mandarin cancel all, "just the bath" (three wordings) | Nothing stopped, asks which one. The bath timer is not stopped either |
| yes | Delete or clear the list, other sentences, "undo that" / "take that back" / "put it back" | Asks "Bring back List?"; a tap brings milk and eggs back |
| yes | "cancel the bins" / "forget the bins" | Reminder stopped; "undo", "take that back" bring it back. "no forget the bins" still goes to the model (nothing left to stop in that run) |

Also seen: a question or a list look-up between the stop and "put it back" still refuses, with "Nothing was changed
just now." (nothing is lost by it beyond what was already stopped). "add call mum to my to do list" after the "can
you" list showed a drawn screen, and call mum was not on the list afterwards.

Not tried: "no forget the bins" with the reminder still set, Traditional Chinese, the simulator, real glasses.
