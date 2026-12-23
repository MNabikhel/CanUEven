# Round 3: every "a lot" run again (second agent)

head3 against the old version (wt-test). Stand-in model and speech, made-up data, Chromium. No real model, phone or
glasses. p, q, t were repeated on the glasses page with hold-to-talk (t was typed on the phone page by the tester).
"Old" = the old version does it too.

| fault | reproduced | shortest steps | new or old | real user, or the rig? |
|---|---|---|---|---|
| q1 correction inside "cancel all" ignored, every timer goes (English, Mandarin) | yes | two timers; "cancel all the timers, no wait, just the bath one" | NEW: old says "Back as it was" and keeps timers | real; rule, no model involved |
| p3 "delete the list", a take-back that missed, then "undo that" = "nothing to take back" | yes | list; "delete the list"; "no wait put it back" (goes to model); "undo that" | NEW: old brings the list back | real. "undo that" said at once does bring it back on head3 |
| s3 "remind me at 11pm to order gloves" also says "Not done: remind me at 11pm to." (also "to email Sam") | yes, glasses and computer | that one sentence | NEW: old sets it cleanly | real. "call", "text", "check", "book" are fine |
| p3 "delete the list" empties the list with no question | yes | list; "delete the list" | old | real; screen does not say what went; "undo that" at once works |
| p1 half-said "stop the" removes one of two timers, "Back as it was." | yes | two timers; "stop the" | old | real if speech is cut short |
| p2 "forget it" after "When?" stops the running timer | yes | timer; "remind me to"; "forget it" | old | real |
| p "twenty" after "How long?", "at seven" after "When?" go to the model | yes | "set a timer"; "twenty" | old | real |
| p "cancel the bins" goes to the model, reminder stays | yes | "remind me at nine to do the bins"; "cancel the bins" | old (old adds "Nothing was done") | real |
| q2 "cancel all ..., just the ten minute one" starts another timer | yes | two timers; that sentence | old (head3 adds "Not done:") | real |
| q3 answer to "When?" loses the reminder | yes | "remind me to sign the school form"; "明天早上八点" | old | real |
| q4 tap-speak-tap on a timer screen pauses it, words dropped | yes | timer; tap to talk again | old | real, but by design: footer says "Tap: pause"; hold talks. README says only "Tap. Speak. Tap." |
| t1 "whats my timers" = "I could not work that out" | yes | timer; "whats my timers" | old | real; the words with a real model may differ, "what's my timers" goes to a model that is told no timers |
| t2 "at 9" after "When?" sets nothing | yes | "remind me to take meds"; "at 9" | old | real |
| t3 "delete the last one": "There is no last one" | yes | list of 3; that sentence | old | real |
| s1 computer chat: timers, reminders, lists gone after reload or new tab, unsaid | yes | chat: "remind me tonight at 11 to check bed 4"; reload; "show my reminders" | old for timers (old refused an 11 pm one at 6 am) | real, see below |
| s2 computer chat: "whats on the shopping list", "how long left on meds" go to the model | yes | list or timer; those words | old | partly, see below |
| s4 computer chat: "add to notes ..." drops the words | yes, notes OFF | that sentence | old loses it too (went to the model); head3 says "Here it is. Set it on this screen." | real; with notes on NOT repeated (could not switch it on in the rig) |

## Computer chat: what is rig and what is real (s1, s2)

- Before a reload they ARE there: the chat opens Try it and the display there shows timers, reminders and the list.
  "show my timers" lists them. The chat line still says "(Opens on the glasses.)", which is wrong on this screen.
- They live in that page only, so after a reload they are gone, and they never reach the phone or glasses. The rig's
  phone page saying "There is no list yet" is how it is built, not a rig fault. README.md says only "The chat line
  on the computer works without the glasses"; it does not say they stay on that page. A typed reminder even reads
  "Works while CanUEven is open on the phone.", which is untrue for it. A real user would meet this.
- "what is on my shopping list", "show my shopping list", "what reminders do i have" work; "whats on my shopping
  list" does not. "add tape" (no "to the list") goes to the model in the chat, but adds on the glasses with the list
  open. The "MODEL:" lines and "I could not work that out" are the stand-in's; a real model is sent the earlier
  chat lines (timer seen in the request, the list was not), so it cannot reliably answer. "whats on the shopping
  list" goes to the model on the glasses too.
