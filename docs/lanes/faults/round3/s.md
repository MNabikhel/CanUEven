# Tester s: last round of the day, computer chat only

Typed in the chat on the computer's page ("What do you need?"), stand-in model, made-up data, 06:02 to 06:09
(London) on a Wednesday, tree `head3`. "MODEL:" below means the line went to the model; what a real model
would say to it was not tried. Home By not tested.

One limit: the rig's phone page is on the same computer and Home never counted it as a connected phone. When
it was open, lists and reminders typed in the chat did not turn up on it. That is not proof about a real phone.

## A lot

1. **Lists, timers and reminders from the chat are not there afterwards.**
   - Said: "set a timer 10 min for meds" (twice), "set a timer 5 min for tea", "remind me tonight at 11 to check
     bed 4", reload, second tab, "show my reminders", "show my timers".
   - Expected: they are listed, or the chat says at the start that nothing can hold them without the glasses.
   - Saw: "Timer 10:00, meds", "23:00, Check bed 4", then "No timer is running." (also "Not done: show my
     reminders."). Nothing at all about the 11 pm reminder.
   - Lists: "add milk and eggs to shopping list" answers "- milk - eggs (Opens on the glasses.)"; then "add tape"
     answers "- tape" only, and "whats on my shopping list" answers only "(Opens on the glasses.)" or "I could not
     work that out". With no glasses connected, nothing opens anywhere. With the rig's phone page open, its "show
     my shopping list" said "There is no list yet."
   - The README says the chat line works without the glasses.

2. **The chat never shows what is on a list or which reminders there are, and takes "what was not done" to the model.**
   - Said: "whats not done", "what was not done?", "whats on the shopping list", "whats left to do tonight",
     "what timers", "how long left on meds", "how much time left on tea".
   - Expected: the real list or time, or "I don't have that" / "did you mean your list?".
   - Saw: "MODEL: ..." each time. The request held the earlier chat lines but no list, timer or reminder, so a
     real model could only guess. "show my reminders" answers just "(Opens on the glasses.)";
     "what reminders do i have" answers "Not done: ... No timer is running."

3. **A reminder to "order" something is cut in two and reported both done and not done.**
   - Said: "remind me tonight at 11 to order gloves" (twice).
   - Expected: one reminder at 23:00, "order gloves".
   - Saw: "23:00 / Order gloves / (Opens on the glasses.) / Not done: remind me tonight at 11 to." and, the second
     time, also "Reminder at 11:00 PM: order gloves". "... to check bed 4" answers cleanly.

4. **A note typed in the chat is dropped.**
   - Said: "add to notes bed 4 dressing not done" (notes off, or on).
   - Saw: "Here it is. Set it on this screen." My things opens at Notes with only the switch; the words are
     nowhere to be seen. "remember that bed 4 dressing not done" shows "Keep this?" but "Only a tap on the glasses
     keeps it. On this computer, use My things.", so it has to be typed again.

## Somewhat

- "8am" right after "Set this reminder? Thursday 24 December, 9:00" goes to the model; the card stays at 9:00.
  "remind me tomorrow to check bed 4" has 9:00 filled in without saying that no time was given. It does ask first.
- "yes" under that card: "Nothing is waiting for a yes." (the card says only a tap on the glasses sets it).
- "also order gloves" after an add to the to-do list, "not eggs, bread", "no eggs, bread instead", "take eggs off
  the shopping list", "add bread", "actually make it 10", "cancel the gloves one", "cancel it.. no keep it, make
  it 15", "set an alarm 7am tmrw": all to the model, no question or offer.
- "undo" / "take that back" after a list add: "Not taken back. Say what to take off the list.", but saying "take
  eggs off the shopping list" goes to the model.
- The same 10-minute "meds" timer typed twice is answered "Timer 10:00, meds" twice with no question.
- "stop the meds timer" answers "(Opens on the glasses.)", not that it stopped.
- "remind me tmrw 8 to order gloves" answers "When?" although a day and an hour were given.
- "remind me at 11pm" at 06:00 is refused as "too far ahead"; adding "tonight" works, and the answer says so.

## Little

- "add bandage rm4 to todo, and order gloves" goes to the model; "to my to do list" gets "No to-do list is
  connected yet. Go to Connectors and add one." The words are not kept for later.

## Worked

- With notes off, a reminder for tomorrow says "Not set", why, and where to switch notes on.
- "add gloves to shopping list, remind me tonight at 10 to lock the drug cupboard" listed both, and "take that
  back" answered "Taken back." (whether anything had been kept could not be seen).
