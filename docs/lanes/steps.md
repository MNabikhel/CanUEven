# Lane "steps": steps, timers, focus, breathing

## For the README

**Walk me through it.** Say "walk me through changing a tyre" or "how do I make pancakes, step by
step". The steps come one at a time, with "2 of 6" above them.

- Swipe down for the next step, up for the one before.
- Tap to ask about the step you are on ("what can I use instead of milk?"). The answer knows which
  step you mean. Another tap goes back to the step.
- When a step has a time in it, the glasses offer a timer on the way to the next step.
- The first step shows as soon as it is written. The rest arrive while you read.
- Double tap to do something else. "Back to the steps" brings them back.

The steps come from the model, and a small model gets some of them wrong. Do not rely on them where a
mistake could hurt someone. In an emergency, call for help first.

**Timers.** "Set a timer for five minutes", "start a ten minute pasta timer", "set a timer for five
minutes for eggs and ten minutes for pasta". Up to eight run at once. "How long is left on the pasta
timer?", "add two minutes to the egg timer", "pause the pasta timer", "stop all timers". One timer shows
in large digits; several are a list. When one is up it takes the display and blinks: the glasses have no
speaker. The phone has to stay unlocked with the page open.

**Focus.** "Start a focus session": 25 minutes of work, 5 of rest, again and again. "Start a 50 minute
focus session with 10 minute breaks" also works. The rest starts by itself, the next round when you tap.

**Breathing.** "Start a breathing exercise": a hill rises while you breathe in and sinks while you
breathe out, for about two minutes. "Box breathing" and "4 7 8 breathing" work too.

In Mandarin: 一步一步教我换轮胎, 五分钟煮面计时器, 停止煮面的计时器, 开始专注, 做一个呼吸练习.

## For the security notes

- Steps, timers, a focus session and a breathing exercise live in the memory of the page on the phone.
  They are gone when the page closes. Nothing is written to disk.
- While the model is still writing, the computer holds the steps in memory until the page has fetched
  them, for five minutes at most. If the page stops fetching for 20 seconds, the model is told to stop.
- A question asked while a step is on the display carries the title, the steps, and the last question and
  answer about them to the computer, in a header (`X-Tools`) of the same request. That goes to the model
  chosen in Settings, so to the cloud service if one is chosen. It is not logged and does not become part
  of the conversation.
- While Work IQ is on, steps and answers about them are the model's own words and are marked so. A
  question that sounds like work (a meeting, mail, the calendar) is answered the ordinary way.
- The model's words are shown as plain text; nothing it writes is run.

## Decisions

- A tap always asks. The timer offer is a stop of its own between two steps, so that a step with a time
  can still be asked about.
- Of "8 to 10 minutes" the timer takes 8: better to look too early.
- Leaving a paused timer with a double tap removes it, as before. In the list a double tap removes nothing.
- The first screen names an end time ("Pasta: up at 14:35"), not what is left: it is not redrawn.
- After a question that something else answered (a timer, a plain answer), a tap goes back to the step.
- "Help me breathe" and "I can't breathe" do not start the exercise: they can be an emergency.
- Emergencies (CPR, choking and so on) start with "call for help first".
- Digits and the hill are made of the font's block characters, not images: an ordinary text update.
- `features/said.mjs` holds the reading of numbers and times, for other features to use.

## Changes in shared files

- `server.mjs`: `ctx.tools` and `ctx.about`, read from `X-Tools`.
- `app.html`: that header, and the mirror on the phone draws blocks with plain spaces.
- `glasses/index.js`: `about`, `comesBack`, `words`, `other`, and a tool covered twice comes back twice.
- `features/index.mjs`: `aboutStep` has to stay the last feature.
