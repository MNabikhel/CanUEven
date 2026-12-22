# Lane "steps": steps, timers, focus, breathing

## For the README

**Walk me through it.** Say "walk me through changing a tyre" or "how do I make pancakes, step by
step". The steps come one at a time, with "2 of 6" above them.

- Swipe down for the next step, up for the one before.
- Tap to ask about the step you are on ("what can I use instead of milk?"). The answer knows which
  step you mean. Another tap goes back to the step.
- When a step has a time in it, the glasses offer a timer on the way to the next step.
- The first step shows as soon as it is written. The rest arrive while you read.
- Double tap to do something else. A swipe down on the first screen, or "back to the steps", brings
  them back where you were. "Start over" goes to the first step.
- A timer you started for a step goes on while you read the next ones, and is named after its step.

The steps come from the model, and a small model gets some of them wrong. Do not rely on them where a
mistake could hurt someone. In an emergency, call for help first.

**Timers.** "Set a timer for five minutes", "start a ten minute pasta timer", "set a timer for five
minutes for eggs and ten minutes for pasta". Up to eight run at once. "How long is left on the pasta
timer?", "add two minutes to the egg timer", "pause the pasta timer", "stop all timers". One timer shows
in large digits; several are a list. When one is up it takes the display and blinks: the glasses have no
speaker. While you are talking or waiting for an answer it holds back, and shows right after. The phone has to stay unlocked with the page open.

**Focus.** "Start a focus session": 25 minutes of work, 5 of rest, again and again. "Start a 50 minute
focus session with 10 minute breaks" also works. The rest starts by itself, the next round when you tap.

**Breathing.** "Start a breathing exercise": a hill rises while you breathe in and sinks while you
breathe out, for about two minutes. "Box breathing" and "4 7 8 breathing" work too.

In Mandarin: 一步一步教我换轮胎, 五分钟煮面计时器, 停止煮面的计时器, 开始专注, 做一个呼吸练习.

## For the security notes

- Steps, timers, a focus session and a breathing exercise live in the memory of the page on the phone.
  They are gone when the page closes. Nothing is written to disk.
- While the model is still writing, the computer holds the steps in memory until the page has fetched
  them, for five minutes at most. If the page stops fetching for a
  minute, the model is told to stop. Once fetched whole, they are gone 30 seconds later.
- A question asked while a step is on the display carries the title, the steps, and the last question and
  answer about them to the computer, in a header (`X-Tools`) of the same request. That goes to the model
  chosen in Settings, so to the cloud service if one is chosen. It is not logged and does not become part
  of the conversation.
- While Work IQ is on, steps and answers about them are the model's own words and are marked so. A
  question that sounds like work (a meeting, mail, the calendar) is answered the ordinary way.
  That is a guess from words (meeting, budget, client) and names in the sentence, not a guarantee: a work
  question worded in another way, asked while a step is open, gets the model's own answer, marked as such.
- "Forget everything" also clears the steps, every timer and a focus session. "New conversation" leaves them.
- The model's words are shown as plain text; nothing it writes is run.

## Decisions

- A tap always asks. The timer offer is a stop of its own between two steps, so that a step with a time
  can still be asked about.
- Of "8 to 10 minutes" the timer takes 8: better to look too early.
- Leaving a paused timer with a double tap removes it, as before. In the list a double tap removes nothing.
- Looked at from the steps, a timer is different: a tap goes back to the steps and a swipe down pauses, so
  that a hurried tap cannot stop what is cooking. There a double tap never removes it.
- Steps that were cut off (the model rambled, or the connection went) say so. "That was the last step" shows
  only when it was.
- With a step on the display, "start over" and "the first step" mean the steps. Without one they are still a
  new conversation and the tour of the lane "touch" (`claims` of `aboutStep`).
- With a picture held and a step on the display, a question is about the step.
- Common mishearings are taken for what was meant when they are the whole sentence: "back to the stamps",
  "bugs breathing" (box), "start at one minute focus session" (a one).
- The first screen names an end time ("Pasta: up at 14:35"), not what is left: it is not redrawn.
- After a question that something else answered (a timer, a plain answer), a tap goes back to the step.
- "Help me breathe" and "I can't breathe" do not start the exercise: they can be an emergency.
- Emergencies (CPR, choking and so on) start with "call for help first".
- Digits and the hill are made of the font's block characters, not images: an ordinary text update.
- `features/said.mjs` holds the reading of numbers and times, for other features to use.

## Changes in shared files

- `server.mjs`: `ctx.tools` and `ctx.about`, read from `X-Tools`.
- `app.html`: that header; the first screen is drawn afresh after a timer rang over it, so that it does not
  mention a timer that is over; `mirror()`.
- `panel.js`: `mirror()`. It is in `glasses/blocks.js` and gives the black box a typewriter font while a
  picture made of blocks is on. In the font of the page the large digits cannot be read.
- `glasses/index.js`: `about`, `comesBack`, `empty`, `swipes`, `words`, and for the tools `other` and
  `waiting`. A tool covered twice comes back twice.
- `features/index.mjs`: `steps` stands before `basics`, `aboutStep` after everything except what says
  `last: true`.
- `glasses/sayings.js`: two groups of examples.
- `test/look.test.mjs`, `test/touch.test.mjs`: the first screen says when a timer is up, not what is left, and
  the second line of the help is another one.
- For other lanes: `glasses/blocks.js` draws digits and bars from the font's own characters ("drawn" may
  want it), `features/said.mjs` reads numbers and lengths of time.

## What was tried, with what, and what was not

**Checks** (`bridge/test/steps.test.mjs`, 33, and one in `app.test.mjs`): sentences that must and must not
match in English and Chinese, replies of small models, every screen measured in three languages, and the
real bridge with a stand-in for the model. The faults two reviewers found, and what the merge with the
other lanes brought up, each have one.

**Even's simulator**, with a real 1.5B model (Qwen2.5) and real Whisper, spoken by a computer voice:

- steps with the first one shown early, back and forth, a question about a step and back, the offer of a
  timer, "start over", leaving and coming back with a swipe;
- two timers by name, one ringing over a step and giving the step back;
- a focus session of one minute through its rest and into round 2;
- a breathing exercise of one minute from the first breath to "Well done", with a pause.

**Chromium**: the large digits, the list of timers and the hill on the phone page, and the digits on "Try it".

**Not tried:**

- Real glasses. So nobody has seen how the block characters look there, nor whether two pictures a
  second for the hill arrive smoothly over Bluetooth.
- LM Studio itself, a Mac, Windows, a real phone. Whether each phone's typewriter font has the block
  characters is not known; without them the digits on the phone look uneven. The glasses do not depend on it.
- Box breathing and 4 7 8 in the simulator: the computer voice's "box" was heard as "bugs" and "pop". They are
  in the checks. Stopping a timer by voice was misheard there too.
- Mandarin speech: the computer voice was not understood, so the Mandarin screens were seen with a stand-in
  for the hearing.
- An answer about a step that is longer than one page, in the simulator.

**Known limits:**

- A small model's steps are often partly wrong. With the 1.5B one, the tyre, the tie and the router were. The
  boiled egg came out well, but it is close to the example in the prompt.
- A question asked while the model still writes the steps waits until it is done.
- A timer that is up while the microphone is on gives no sign until the display is free.
- On "Try it" on the computer all steps come at once and a tap does not ask about a step: type "back to the steps".
