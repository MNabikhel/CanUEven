# Round 11, extra evenings: what readers found, played on two versions

23 Dec 2026. Old = 5320acff, new = c68d8e50. Evenings `round11/script/extra1.json` and `extra2.json`, rig on
Linux with stand-ins for the model, speech, Work IQ and OpenAI, made-up data. No real model, glasses,
Even app or account. The Work IQ and apps switches were set through the app's settings address, not clicked.
Full screens: scratchpad `r11out/extra-c8b/` (extra1) and `r11out/extra-c8/` (extra2).

## (a) Empty a list, then "undo": same before Work IQ off; better for a kept list

- Work IQ still on, both versions: "Delete List? 2 things.", tap, "List / Nothing is on the list.", then
  "undo" gives "Back as it was: milk, eggs". Taking off the last item, then "undo": "Back as it was: eggs".
- Kept list after Work IQ off. Old lost it ("There is no list yet."); "clear my shopping list" gave
  "I did not do that. Did you mean: > show my list", "undo" "There is nothing to take back." New keeps it:
  "clear" shows "List / Nothing is on the list." (no question, one item) and "undo" right after gives
  "Back as it was: eggs". Better.
- New only, small: after that clear, "take eggs off" the now empty list ("There is no eggs on this list."),
  then "undo" says "That cannot be taken back." and the cleared eggs do not come back.

## (b) Kept timer and reminder, "how long is left until Christmas?": same

- Both, spoken and typed, before and after Work IQ off: "in 354 days (50 weeks 4 days) / Christmas Day:
  Saturday, 25 December 2027 / (worked out)". The footer after Work IQ off is "Tap: talk" (old), "Tap: back"
  (new).
- New only, small: a double tap on that answer goes to the shopping list ("List 0/1 ... eggs"), old goes home.

## Reminders and lists kept across Work IQ off: better

| said | old | new |
|---|---|---|
| "How long is left?" | "No timer is running." | "2 timers" with Pasta, Move the car |
| "What are my reminders?" | "You have no reminders." | the same two-timer screen |
| "What's on my shopping list?" | "There is no list yet." | "List 0/1 ... eggs" |

## (c) ChatGPT out of credit, help questions: mostly same, recovery better

- Spoken "What can you do?": both show "What you can say 1/7".
- Spoken "How do I add credit?": both send it to OpenAI, which refuses, and show "The OpenAI account is out
  of credit. Add credit at OpenAI, or choose LM Studio in Settings. / Tap to try again."
- Typed "what can you do?": both answer "Here I help set things up, find faults and change settings. On the
  glasses you can ask questions, set timers, take notes and use apps."
- Typed "how do I add credit?": old does not send it, goes to the Settings screen and says "... After adding
  credit, ask a question under Try it, so that CanUEven tries again." with "Help with setting up" lines. New
  sends it, stays on Home, shows the shorter message and "Ask again". Different; the help lines are gone.
- Credit back, typed "why is grass green?": old still says out of credit and sends nothing; new answers
  ("CHATGPT: why is grass green?"). Better. Spoken works in both.

## (d) Apps switch on, "how do I prepare for my next meeting, step by step": same

- Both, spoken and typed: "The model did not come up with steps. Say it another way." The question goes to
  ChatGPT twice, with nothing from an app. That wording comes from the stand-in, which only echoes and so
  gives no steps; real step answers were not tested.
- Both again after "for my next meeting note that bring the blue folder" (glasses picture: "Noted for your
  next meeting / "bring the blue folder" / It waits in Next Meeting."): same screen, the note is not sent.

## Seen on head12 (e456ef2b) and gone in c68d8e50

The first run used head12: after Work IQ off the spoken Christmas question showed the timers instead of the
answer, and the step-by-step question was answered "(Nothing from your Next Meeting app was sent: it has
nothing saved.)". Neither shows on c68d8e50.

## Not tried

Chinese; a question held for "Send" (no app question here reached it); "forget everything"; a reload of the
phone page.
