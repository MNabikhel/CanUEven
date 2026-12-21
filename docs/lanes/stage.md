# Lane "stage": speaking without notes

## For the README

**Speak without notes.** In CanUEven on the computer, open **My things**, then **Talks**. Write
your points, one on each line, or paste a whole script, and say how many minutes you have.
On the glasses, say "Open my talk". Swipe to choose, and tap to start.

- **Points** tick themselves off when you have said them, in any order and in your own words. The
  time you have left is on the top line. A tap ticks a point by hand, or takes a tick back. If you
  use quite different words for a point, add them behind a line: `Costs | budget, price`.
- **A script** moves along with your voice. If you say something that is not in it, it waits for you.
  A swipe moves it by hand. Notes to yourself in `[square brackets]` are shown but not expected.
- **Rehearse** gives you a report at the end: how long it took, how many words a minute, and what
  was not heard.
- A double tap pauses the talk; it does not lose your place. Say "Go on with my talk" to come back
  after doing something else.
- It also works without the microphone: you tap and swipe yourself.

Good to know: the words arrive about one and a half seconds after each phrase, so a point is ticked
two to four seconds after you said it. The display says "Mic on" while the glasses listen. The
microphone goes off when you pause, after five minutes of silence, and after two hours. Keep the
phone unlocked with the Even app open: when the phone locks, the talk stops listening. A noisy room or
other people talking makes it less exact, and Mandarin is followed less exactly than English.

**Send to glasses.** On **My things**, paste any text and press **Send to glasses**. It opens there
within a second or two as pages that you turn with a swipe. It is not saved.

## For the security notes

- **A talk listens for longer than one question, and only when the wearer starts it.** Opening a talk
  does not switch the microphone on; the tap on "Start, with the microphone" or "Rehearse" does. The
  display says "Mic on" for as long as it is on. A double tap, another screen, another app in front,
  Even's menu, five minutes of silence, or two hours switch it off. Going on takes another tap.
- **What it hears is turned into words by the same speech-to-text as questions**, so on this computer
  (or on the speech server the owner set up). The words go back to the page on the phone, are compared
  with the talk there, and are forgotten. They are not logged or written down, do not become part of
  the conversation, and no model gets them, also not when a cloud service is chosen. Everyone near
  the wearer can be heard, so the people in the room should know.
- **Talks are plain text files** in `bridge/kept/talks/`, readable only by the owner's account (Mac and
  Linux). They can be seen, changed and deleted on My things, on this computer only. The phone can
  open a talk but cannot list, change or delete the files. No model reads a talk.
- **Text sent to the glasses is not saved.** It waits in memory for the phone, at most ten minutes, and
  is forgotten when the glasses show it, or when CanUEven closes.
- Talks and sent text travel to the phone as answers do: not encrypted on the same Wi-Fi, and only over
  an encrypted connection while Work IQ is on.
- The page on the phone now keeps one request open to the computer ("is there something for me?").

## What was decided

- No model is used. Comparing words by code gives the same result each time, needs no waiting, and
  keeps the talk private with every setting.
- A double tap in a talk pauses instead of leaving: losing one's notes in front of people is the worst
  thing this could do. This needed `STAY` in `glasses/index.js`: what a tool's `close()` answers to stay.
- A menu or another app pauses the talk too (`hushed()`), and it is drawn again when the app is back.
- The hints say "Open my talk", not "Start my talk": Whisper base got "open" right each time it was
  tried with a computer voice, and "start" wrong twice out of three. Both are understood.
- Chinese is compared by sound as well, because Whisper often writes another character of the same
  sound. `soundOf` in `glasses/stage-follow.js` does this with the browser's own sorting, in 3 KB.
- A timer that ends while a tool listens waits until the microphone is off (`free` in `app.html`).

Shared files changed: `app.html` (`post` sends sound as it is; `hear` cleans up after a start that
failed; the background calls `tools.hush()`, and coming back `tools.again()`), `glasses/index.js`,
`glasses/text.js` (`STAY`), `server.mjs` (`ctx.hear(pcm, languages)`), and the three `index` files.

## What was tried

- **Real voices, English:** 5 min 53 s of a person reading aloud (LibriSpeech, a public test set), cut and
  turned into text exactly as in the app, with Whisper base. Followed against the text, the place was
  off by less than one word in the middle case, 3 words in nine of ten, and 8 at worst. Of 14 points
  written about it, 13 were ticked; of 46 that had nothing to do with it, none.
- **Real voices, Mandarin:** 64 s from several people (AISHELL). Off by 1.5 characters in the middle case
  and 11 at worst; 7 of 27 pieces were not understood well enough to use.
- **Speed:** 1.2 s for each piece of about 2.4 s, on four shared cores, which is about half of that
  computer's power for as long as the talk listens.
- **Even's simulator:** points with a computer voice, and a script with a real voice, from opening to
  report, Even's menu in between.
- **Chromium:** My things (write, change, send, delete), and the phone page without glasses.
- **Checks:** `test/stage.test.mjs`, and two in `test/app.test.mjs` for the microphone in the page.

## What was not tried

- Real glasses, a real phone, a room with people, a microphone at the distance of the glasses, accents.
- A talk of more than a minute on the simulator, and what listening for an hour does to the battery.
- A slower computer. Pieces get longer there instead of queueing, so ticks come later.
- "Open my talk" in Mandarin with a real voice; the computer voice for Mandarin is not understood at all.
