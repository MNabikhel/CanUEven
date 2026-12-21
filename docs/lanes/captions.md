# Captions and listening along

## For the README

**Captions: say it again, as text.** Say "start captions". The glasses first ask you to check
with the people around you. Tap, and what they say appears on the display, phrase by phrase,
about two seconds after it was said. Numbers, times and dates stay on the top line, so you can
still read "room 214" when the talk has moved on.

- Tap: "what did I miss?" in up to three lines, written by your model. Tap again to go back.
- Swipe up to read back, swipe down to return.
- Double tap: stop.

**Listen along.** Say "listen along". The display stays almost empty and the glasses hold only
the last minute. When somebody turns to you and you were elsewhere, tap: the last 30 seconds
appear as text (swipe up for the half minute before). Tap once more to see what you were asked.

Good to know:

- The top line says "MIC ON" for as long as the microphone is on. It goes off when you double
  tap, ask a question, leave the app, or lose the connection, after 5 minutes in which nobody
  speaks, and after 30 minutes in any case. A tap starts it again.
- Nothing is saved. Captions are held in the app on your phone for ten minutes at most, and are
  gone when you close them.
- It does not know who is speaking. Several people talking at once, or somebody far away, comes
  out with many mistakes. Do not rely on it where a mistake would matter.
- "Thank you" said by itself is often left out: the speech model also hears it in silence.
- The computer works hard while people talk. On a laptop, plug it in.
- With a cloud model, captions still work, but "what did I miss?" shows the last words instead of
  a summary: what other people say is never sent to a cloud service.

In Mandarin: "开始字幕" and "旁听".

## For the security notes

- **Captions and listening along start only with a tap**, each time, on a screen that asks the
  wearer to check with the others first. A sentence heard wrongly cannot switch the microphone on.
- **The microphone is on exactly while the top line says so.** It goes off on a double tap, a
  question, leaving the app, a timer that takes the display, no sound from the glasses for
  6 seconds, no answer from the computer (three tries), 5 minutes without speech, and after
  30 minutes in any case.
- **Captions** send the parts in which somebody speaks to the computer, which turns them into
  text and keeps neither. The page on the phone holds the text of the last 10 minutes, until
  it is closed or 5 minutes after the microphone went off.
- **Listening along** sends nothing until a tap. The phone holds the last 60 seconds of sound in
  memory and overwrites it all the time.
- **What others say never goes to an internet service.** With a cloud model, or a model server
  outside the home network, no text is sent to it. With a speech service on the internet (possible
  only with `ALLOW_REMOTE=1`), captions do not start. This is checked again at every step.
- Nothing is written to disk or to the log by CanUEven, also with `LOG_TEXT=1`. Two exceptions
  come from elsewhere: a tap on "what did I miss?" (and "what was I asked?", when no plain question
  was found) gives the text to LM Studio, **which writes requests to its own log files**; and with
  `STT_CMD`, each phrase is a temporary file for as long as the command reads it, as for questions.
- With Work IQ on, captions follow its rule: nothing over a connection that is not encrypted.

## Decisions

- A tap starts it, not the sentence alone: it is about other people.
- A question that was asked plainly is shown in its own words, at once, without the model. A 1.5B
  model said "They ask for nothing" above "Maria, could you bring the 25 copies to room 214?".
- A line of the summary with a number that nobody said is thrown away.
- A phrase ends at a pause of 0.9 s, or at 10 s at the latest, and is shown early while it is
  being said, with "..." at its end, then corrected.
- The language is told once for each phrase, and again at its end if it is not the one before.
