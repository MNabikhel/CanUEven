# Round 11, start: what is still broken on the repair base (claude/lane-joined e8d823af)

Six scripted rechecks (round11/1-6.md) of every line of open-tonight.md and round10.md, and rounds 6 to 9.
One run each, stand-ins only. Nothing was found worse (no older version was run beside it). No glasses,
real model or real speech.

## Repaired, the worst ones
Reminders and the to-do list stay after Work IQ is switched off or ChatGPT chosen. Swipe up no longer
brings back the work answer. Nearly all the Chinese lines, and most of the rest (see each file).

## Still broken
"sent" = told to the chat that owns it. Repairs they report since are on their branches, not checked here.

### Wrong deed or wrong words kept
| what the person does, and what happens | sent | reported since |
|---|---|---|
| two named timers, "stop": "Back as it was.", one gone, unnamed | talk | |
| "that is not what I said", "undo that": nothing undone | talk | |
| "scratch that", then "undo": nothing undone | talk | |
| "cancel that" after a reminder: reminder stays (typed, notes on: says "OK.") | talk, chat | wording is deliberate (talk) |
| "delete the reminder about calling the client": only a model answer | talk | |
| typed "take the eggs off" twice, "undo": not taken back | talk | |
| "note that the word … is overused…": "Not kept: notes are switched off" | talk | |
| 交电费做完了 ticks nothing; 还要买点西红柿 saves 点西红柿 | chinese | |
| 把雨伞加到旅行清单 makes 行李清单, then 看看旅行清单 shows the shopping list | chinese | |

### Privacy and cloud (ChatGPT apps switch)
| what | sent | reported since |
|---|---|---|
| app times go out as raw numbers with no date for today | assistant | being repaired |
| asking about an empty app: only "Nothing was sent…" | assistant | being repaired |
| "why is that?" after an app answer goes without it, unsaid on screen | assistant | by design; wording to main |

### Dead ends on the computer page
| what | sent | reported since |
|---|---|---|
| out of credit: asking again in the bottom line or Try it sends nothing | chat | repaired (lane-chat) |
| Time Plan's example line typed goes to ChatGPT | chat | repaired (lane-chat) |
| no AI: "cancel my reminder to call mum", "I bought the milk" not done | chat | repaired (30e4461c) |
| no AI, "add one glass of water": "Say it again" | chat | repaired (lane-chat) |
| after a general question, "what reminders do I have?": "You have no reminders." | chat | not on 289a87d7 |
| no AI, no list: points to a Try it box that is not there | chat | repaired (lane-chat) |
| typed "clear my list" shows it unchanged; "put the eggs back" with no list makes "eggs back" | talk | |
| 清空购物清单 then 看看待办清单 typed: "None on this page…" in English | chinese | |

### Everyday sentence ignored
| what | sent | reported since |
|---|---|---|
| "add bread" from home adds nothing | talk | |
| "put the eggs back on the list": nothing, no words | talk | |
| "sure" at "Bring back List?" goes to the model | talk | |
| "add one push-up" gets only a model answer | firstday | repaired, new counter apps only |

## Known and left
"clear the shopping list" from home has no "Delete?" ("undo" brings it back, "oh no, I need that back"
does not). "Undo." after a question removes nothing. "we need milk, eggs and butter" with no list goes to
the model. A Chinese reminder for tomorrow is refused while notes are off. Reloading the phone page loses
the list; "forget everything" cannot be undone; no drafts to the computer while Work IQ is on.

Not tried: see the end of each round11 file.
