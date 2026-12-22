# Lane "kept": remember that

## For the README

### Remember that

Tell the glasses something you want to find again:

- "Remember that I parked on level 3, row F."
- "Don't forget that the plumber comes on Friday at nine."
- "Make a note: the gate code is 4471."

The display shows exactly the words that will be kept. **Tap to keep them. Double tap, and
nothing is kept.** If a word was misheard, double tap and say it again. If you notice it too late,
swipe down on "Kept." to undo it.

Later, ask:

- "Where did I park?" or "Where is my passport?"
- "What do I know about Priya?"
- "What did I ask you to remember today?"

You see your own words again, with the day you said them, the newest first. Swipe for the
next one. The AI model has no part in this: it does not see what is kept, and cannot make
anything up about it.

- After an answer you like, say **"keep that"**. The answer is kept with your question.
- Say **"forget that"** right after something was kept or shown, or "forget what I said about
  Priya". The display shows what will go, and a tap removes it.
- A question that only might be about something you kept, such as "When is Priya's birthday?",
  shows it too, and offers "Tap: ask the AI". So does a question that found nothing.

It keeps, it does not remind: "remember to call the garage" is kept like anything else, and the
display says that it will not bring it up by itself.

It works in Mandarin as well: "记住我把车停在三楼", "我把车停在哪里了？", "忘掉这个".

**It is off until you switch it on.** On the computer, open **My things** and tick **Keep what I
ask it to keep**. There you can also search what is kept, change the words, write something
yourself, delete one thing, or delete everything. Switching it off deletes nothing: the glasses
just stop keeping and showing. If your phone uses ordinary Wi-Fi, you can also tick **Show it only
over an encrypted connection**.

What is kept is one plain file on your computer (`bridge/kept/remembered.json`), until you delete
it. Anyone who can use your account on the computer can read that file, so do not keep passwords
or card numbers.

## For the security notes

In "What CanUEven guarantees", next to "Nothing is kept" (which needs "except what you ask it to
keep, see below"):

- **Only what you ask for is kept, and only after a tap.** Off unless switched on under My things,
  which only the computer itself can open. "Remember that ..." shows the words on the glasses; they
  wait in memory for at most ten minutes and are written only when the wearer taps. The phone
  sends the number of the offer, never words, so what is written is what was offered. Kept things
  are in one file, `bridge/kept/remembered.json` (on a Mac or Linux readable only by your user
  account; Git and the updater leave it alone). A deleted thing is taken out of the file. This is an
  ordinary delete: a backup of the computer can still hold it.
- **What is kept is never sent to a model**, neither the one in LM Studio nor a cloud service.
  Finding is done by CanUEven's own code. Neither the words nor the questions about them become
  part of the conversation. Nothing of them is in the log, not even with `LOG_TEXT=1`.
- **While Work IQ is on, no answer can be kept**, also not one that was offered before it was
  switched on. The wearer's own words can be.
- **A damaged file is not written over.** CanUEven says so, and ordinary questions go on working.

In "What it cannot guarantee":

- Whoever holds the bridge key can ask what was kept, as they can ask any question, and can delete
  a thing it was shown. On plain Wi-Fi the kept words travel unencrypted, like every answer,
  unless "Show it only over an encrypted connection" is ticked. What is being kept travels as
  every question does, ticked or not.
- Kept things are not encrypted on the disk. That is the computer's disk encryption's job.

## What was decided

- Off means off: with it off, "where did I park?" is an ordinary question for the model, and only
  a clear "remember that ...", "don't forget ..." or "keep that" answers with how to switch it on.
  "Write down: five ideas for dinner" goes to the model as before. It does not go to the model, which would
  promise to remember and then forget after ten minutes.
- A question becomes one about something kept only when every telling word in it is in something kept.
  The ones that say so in as many words ("what do I know about ...", "where did I park") also
  say when there is nothing.
- "Forget everything" is left to the lane "touch". My things has the button for it.
- A tap within 0.6 seconds of "Keep this?" does not count: it was meant for the screen before. The
  same when a timer rang over it.
- Speaking on while the computer is still writing does not take a yes back.
  Only a double tap does, and it puts back what the new note replaced.
- An offer is dropped with a new conversation, "forget everything" and other settings. When only the
  idle time ran out (at once with FORGET_AFTER_MIN=0) it stays its ten minutes: it is still on the display.
- What someone wrote into the file by hand is left in it, also when CanUEven cannot read that part.
- The tick for an encrypted connection is off at first: on plain Wi-Fi everything else travels the
  same way, and the feature would seem broken to someone who has just switched it on.

## What was tried, and what was not

Tried, with everything below on Linux:

- The checks (`npm test`): all pass, 35 of them for this feature.
- Even's simulated glasses, with a computer voice and the built-in speech-to-text: keeping, not
  keeping, undoing, two parking places with a swipe between them, forgetting, "keep that", a question that
  found nothing, asking for everything, switched off, and the glasses' own menu over "Keep this?".
- The same glasses with speech-to-text replaced by fixed sentences: the Mandarin screens, and a
  timer that rings over "Keep this?".
- My things in Chromium, wide and as narrow as a phone: switching on and off, adding, searching,
  changing, deleting one and all, the tick for an encrypted connection, and HTML shown as plain words.
- Two helpers that had not written it reviewed the first version, one reading and probing the code,
  one as a wearer. What they found was fixed, except what is listed below. The fixes were checked by
  their author only.

Not tried:

- Real G2 glasses, a Mac, Windows, and a real model (a stand-in answered).
- Spoken Mandarin: the computer voice here is not understood by the speech-to-text.
- The encrypted connection itself: the checks only show that plain Wi-Fi is refused when it is ticked.
- Work IQ with a real sign-in: the checks use a stand-in.

Known, and left as it is:

- A misheard name or word in a question finds nothing, and the question then goes to the AI like any other
  unless it clearly asks for something kept.
- After a misheard "remember that ...", the whole sentence has to be said again.
- With the feature off, "where did I park?" goes to the AI and does not say that keeping is off.
- "Delete my dentist appointment" offers to forget a kept note about it. Nothing goes without a tap.
