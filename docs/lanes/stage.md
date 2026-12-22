# Lane "stage": speaking without notes

## For the README

**Speak without notes.** In CanUEven on the computer, open **My things**, then **Talks**. Write
your points, one on each line, or paste a whole script, and say how many minutes you have.
On the glasses, say "Open my talk". Swipe to choose, and tap to start.

- **Points** tick themselves off when you have said them, in any order and in your own words. The
  time you have left is on the top line. A tap ticks a point by hand; a second tap right after it
  takes that tick back. If you may say a point quite differently, add those words after a `|` sign:
  `Costs | budget, price`.
- **A script** moves along with your voice. If you say something that is not in it, it waits for you.
  A swipe or a tap moves it by hand. Notes to yourself in `[square brackets]` are shown but not expected.
- **Rehearse** gives you a report at the end: how long it took, how many words a minute, and what
  was not heard.
- A double tap pauses the talk and cannot lose it. From there you go on, end with a report, or leave
  it for now: a swipe on the first screen, or "Continue my talk", brings it back. The clock runs on
  in a pause, because your audience waits too; only in a rehearsal does it stop.
- It also works without the microphone: you tap and swipe yourself.

Good to know: the words arrive about one and a half seconds after each phrase, so a point is ticked
two to four seconds after you said it. The display says "Mic on" while the glasses listen. The
microphone goes off when you pause, after five minutes of silence, and after two hours. Keep the
phone unlocked with the Even app open: when the phone locks, the talk stops listening. A noisy room or
other people talking makes it less exact, and Mandarin is followed less exactly than English.

**Send to glasses.** On **My things**, paste any text and press **Send to glasses**. It opens there
within a second or two as pages that you turn with a swipe. It is not saved. If you are in a talk, it
waits for up to ten minutes and opens after it.

## For the security notes

**This needs the owner's yes before it is merged.** docs/security.md promises that recordings stop after
30 seconds. A talk listens for longer (up to two hours), in pieces of a few seconds, so that sentence
is only true for questions once this is in. Nothing is recorded to a file, but the promise changes.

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
  see the names of the talks and open one, and cannot change or delete them. No model reads a talk.
- **Text sent to the glasses is not saved.** It waits in memory for the phone, and is forgotten when
  the glasses show it, after ten minutes, or when CanUEven closes. The phone page forgets it when closed.
- Talks and sent text travel to the phone as answers do: not encrypted on the same Wi-Fi, and only over
  an encrypted connection while Work IQ is on.
- The page on the phone now keeps one request open to the computer ("is there something for me?").

## What was decided

- No model is used. Comparing words by code gives the same result each time, needs no waiting, and
  keeps the talk private with every setting.
- A double tap in a talk pauses instead of leaving: losing one's notes in front of people is the worst
  thing this could do. This needed `STAY` in `glasses/index.js`: what a tool's `close()` answers to stay.
- Even's menu or another app pauses the talk too (`rest()`), and it is drawn again when the app is
  back. The microphone does not come back by itself: that is the wearer's tap.
- One double tap too many on the pause screen does nothing; leaving is a choice there. Going back is a
  swipe on the first screen (`back()` in `glasses/index.js`), because saying a sentence is no way back
  in front of people. **For whoever merges:** a lane that also uses swipes on the first screen meets this.
- A sent text never covers a talk, a pause or a report, and a talk that waits is still there after it.
- `says` in the feature (short examples of what to say) is new, and noted in `features/index.mjs`.
- Lines in this tool are measured in the display's own dots (`pixelsOf` in `glasses/text.js`, from the
  simulator), which fits about a quarter more words on a line than counting letters.
- Bright and dim text (what was said, what comes) is left out: it changes how the page draws for all.
- The hints say "Open my talk", not "Start my talk": Whisper base got "open" right each time it was
  tried with a computer voice, and "start" wrong twice out of three. Both are understood.
- Chinese is compared by sound as well, because Whisper often writes another character of the same
  sound. `soundOf` in `glasses/stage-follow.js` does this with the browser's own sorting, in 3 KB.
- A timer that ends while a tool listens waits until the microphone is off (`free` in `app.html`).

Shared files changed: `app.html` (a time limit for `get`; no tool takes the display before the start-up
text, or over a microphone; Even's menu calls `tools.rest()`; a long press does not end a talk),
`glasses/index.js` (`back()`, `leave(true)`), `glasses/text.js` (`STAY`, `pixelsOf`), `glasses/sayings.js`,
`features/touch.mjs` (one sentence), and the three `index` files.

## Merged with other lanes

The development branch at 6b24963 (look, kept, photo, touch, interpreter, sure, the apps) is merged in. For it:

- "What do you hold?" said that the microphone is on only while the display says "Listening". It now adds
  "or, in a talk, Mic on". It also names the talks on disk, a paused talk and a text on its way.
  "Forget everything" lets go of a paused talk; talks on disk stay, and it says where to delete them.
- A long press does nothing while a talk listens: a resting finger would have ended the talk with a question.
- `rest()`, `wake()`, `voice()`, `ctx.hear` and sending sound as it is are the interpreter's; this lane's own
  versions of them are gone, and `server.mjs` is unchanged.
- Even's menu opening now also makes the interpreter `rest()`: the page gets the same event for it.
- Taking the glasses off pauses a talk (`tools.rest()` there too), so the display does not go on saying "Mic on".
- `glasses/sayings.js` has a line for talks, and `STAY` and `PASS` both live in `glasses/text.js`.

## What was tried

- **Real voices, English:** 5 min 53 s of a person reading aloud (LibriSpeech, a public test set), cut and
  turned into text exactly as in the app, with Whisper base. Followed against the text, the place was
  off by less than one word in the middle case, 3 words in nine of ten, and 8 at worst. Of 14 points
  written about it, 13 were ticked; of 46 that had nothing to do with it, none. (The points were
  written while the recording was known, so this is kinder than a real talk.)
- **Real voices, Mandarin:** 64 s from several people (AISHELL). Off by 1.5 characters in the middle case
  and 11 at worst; 7 of 27 pieces were not understood well enough to use.
- **Speed:** 1.2 s for each piece of about 2.4 s, on four shared cores, which is about half of that
  computer's power for as long as the talk listens.
- **Even's simulator:** points with a computer voice, and a script with a real voice, from opening to
  report, Even's menu in between; leaving a talk and coming back; a text sent meanwhile. With the
  computer voice not every point was ticked: "Welcome everyone" came back as "Well come" (fixed since,
  and in the checks, but not heard again there), and "budget" was missed once.
- **Chromium:** My things (write, change, send, delete, also at phone width), and the phone page
  without glasses. No errors on either page.
- **Checks:** `test/stage.test.mjs`, and two in `test/app.test.mjs` for the microphone in the page.

- **Two reviews** by helpers who did not write it, one for faults and one as a wearer in the simulator.
  What they found is fixed: among others a sent text that threw away a paused talk, a report that a
  tap closed, a double tap too many that lost the talk, the microphone going on behind Even's menu,
  a text drawn over by the start-up text, ordinary questions taken for a request, and a slow report
  for a long Chinese script. Nobody else has read those fixes.

## What was not tried

- Real glasses, a real phone, a room with people, a microphone at the distance of the glasses, accents.
- A talk of more than a minute on the simulator, and what listening for an hour does to the battery.
- A slower computer. Pieces get longer there instead of queueing, so ticks come later.
- "Open my talk" in Mandarin with a real voice; the computer voice for Mandarin is not understood at all.
