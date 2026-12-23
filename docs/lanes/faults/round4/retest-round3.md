# Round 3 "a lot" faults, run again on head4 (95be052a)

Rig with stand-in model and speech, made-up data, Chromium. No real model, phone or glasses. "Model" means no rule
took the words; what a real model would answer was not tried. "Delete the list asking first" was skipped.

| fault | repaired | what I saw |
|---|---|---|
| "cancel all the timers, no wait, just the bath one", Mandarin | **no** | "取消全部计时器，等一下，只要洗澡那个" and "把计时器都停掉，不，只停洗澡的": every timer stopped. Only "取消所有计时器，不对，只取消洗澡的" kept them |
| delete the list, another sentence, "undo that" | **no** | "Nothing was changed just now." and the list stays empty (after "no wait put it back", "what time is it", "thanks"; "take that back" after "actually never mind that" too). "put it back" after a spelling question did restore it |
| "cancel the bins" / "forget the bins" | **no** | "cancel the bins", "forget the bins", "no forget the bins" go to the model, reminder stays. "delete the bins reminder" removes it |
| answer to "How long?" | **no** | "twenty", "20", "make it twenty" go to the model, no timer |
| answer to "When?" (asked with "remind me the bins") | **no** | "at seven", "at 9", "in 20", "tomorrow morning at eight", "明天早上八点" go to the model, no reminder |
| "forget it" stops the running timer | **no** (half) | After "When?": "forget it" says OK, "forget that" changes nothing; timer stays. With only a timer running, "forget it" still says "Bath: stopped." |
| look-up typed in the computer chat | **no** (half) | "whats on (the/my) shopping list", "what's on ..." show the list. "how long left on meds" still goes to the model |
| "..., just the ten minute one" starts a new timer | **not retested** | every run was cut off by my time limit on a loaded machine |
| "delete the last one" on a list | **not confirmed** | "delete the last one" and "remove the last one" took the last item. A third wording was not run |
| "... just the bath one", English | yes | "no wait", "actually only", "sorry, I mean just": nothing changed, asks which one (timers kept). "cancel both timers no just the bath one" goes to the model, timers kept |
| "remind me at 11pm to order gloves" | yes | at 22:00: gloves, email Sam, list the meds set cleanly, no "Not done". At 06:45 the same are refused as too far ahead, also without "Not done" |
| half-said "stop the" | yes | "stop the", "delete the", "stop the um": "Nothing was changed. Say the whole sentence", both timers kept |
| phone page, typed "whats my timers" | yes | also "what's my timers", "whats my timer", "any timers?" show the timer ("wats my timers" goes to the model) |
| "add to notes ..." in the chat, notes off | yes | three wordings: shows the words and "Turn on and keep". The button was not pressed; notes on not tried |
