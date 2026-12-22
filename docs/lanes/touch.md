# Lane "touch": the first hour and every day

## For the README

**The first question.** The first time the glasses open CanUEven, the display says how to ask a
question: tap, say "Why is the sky blue?", tap again. This is shown until one question has been
answered, and then not again. To show someone else, say "show me the first steps".

**Hold to talk.** Besides tapping, you can hold the touchpad while you speak and let go to send.
A hold straight after a tap does not listen: a tap and then a hold opens Even's own menu.

**What can you do?** Ask that (or "help"), and the glasses list things to say
that fit this computer's settings. Swipe to choose one, tap to try it, double tap to close. The
list comes from CanUEven itself, not from the model, so it is there at once, also while the model
is not ready. In Mandarin: 你能做什么.

**Tips.** Under some of the first answers there is one tip. Each is shown twice at most, and not
at all once you have used what it is about.

**What do you know about me?** (or "what do you hold?", "are you recording?") The glasses say how
many questions are in memory and when they are forgotten, where questions go, and what is saved.

**Forget everything.** The conversation, a running timer and the list are gone at once, and the
display says what went and what stays (apps you had built, things you asked to keep, LM Studio's own
log files). "New conversation" forgets only the conversation.

**Which model is this?** and **How do I close this app?** are answered at once too.

**Taking the glasses off** while they listen stops the recording. Nothing of it is sent. While they are
off, the first touch only says so; touch once more to talk anyway.

**First steps on Home.** Home on the computer shows how far the phone got: this computer is ready,
the phone opened CanUEven, the glasses show it, the first question was answered. The step that is
stuck says what to do, for example when the code was scanned with the phone's camera instead of the
Even app, when an old code was scanned, or when the microphone is not allowed.

In the table of touches, add: *Hold the touchpad* | Listens for as long as you hold it; letting go sends.

## For the security notes

- "Help", "what do you hold?" and "forget everything" are answered by CanUEven's own code. The words
  are not sent to the model and are not added to the conversation.
- "Forget everything" empties the conversation on the computer and the timer, list and quiz on the
  phone's page. It deletes no files: what was kept on request and built apps are named, with the
  place to delete them. It cannot reach LM Studio's log files or what a cloud service already got,
  and says so.
- The phone remembers which first steps and tips were shown (in the Even app's storage for this page,
  and in the page's own). It holds yes/no and small numbers, never anything that was said.
- The page tells the computer how far it got: whether it has the glasses, and whether the last spoken
  question was answered, not heard, or failed, under a random name for that page. Only fixed words are
  accepted; it is held in memory and
  shown only on the computer's own screen.
- A question that waits its turn while "forget everything" is said still gets its answer, but is not
  remembered.
- "Forget everything" does not clear what "Try it" on the computer's own screen still shows, nor what
  LOG_TEXT has already written in CanUEven's window. It says so about LOG_TEXT.
- The computer notes the time when another device comes with a key that is not the bridge's, to say "an
  old code" on Home. The key it came with is not kept or logged.
- A recording is stopped and thrown away when the glasses report that they were taken off, put in the
  case or lost, or when Even's menu comes up over it. This depends on the glasses telling the phone; without it, the 30 second limit holds.

## What was decided

- "What can you do?" is what the glasses recommend, not "help": Whisper base wrote one short "Help" as
  "Hell", "Hell" and "L" for three computer voices, and "hold" as "fold". "Hell" alone counts as "help"
  when it was spoken.
- "Forget everything" asks for no confirmation: someone who says it wants it gone now, and the words
  must be the whole sentence. Files are never deleted by voice. In the help list a tap on it only
  explains it: it is the last one in the list, and one tap too many must not wipe anything.
- "Forget everything I said" is taken as "everything" (the timer and the list too), "forget what we talked about"
  as a new conversation. "Forget what I just said" is left to the lane "kept".
- Holding to talk stays, beside Even's menu gesture (a tap, then a hold): a hold within 1.5 seconds after a
  tap never starts the microphone, and drops a recording that the tap began: in the simulator the page
  is told nothing when the menu covers "Listening...".
- A hold let go within 0.4 seconds of "Listening..." is not sent; the display says it was too short.
- A list that was closed is mentioned on the first screen ("show my list"), as a running timer is.
- The timer still counts in steps of five seconds before its last minute (each change is a message to the
  glasses). A first-time wearer took it for frozen. Left as it was.
- "Not worn" can be wrong or late, so it never locks anyone out: the second touch listens.
- "What should I say?" and "Is this private?" are about CanUEven only before the first question.
- No tips while Work IQ is on: there the last line of an answer must say where it came from.
- Tips only with glasses, only under spoken questions, and only where they fit without scrolling.
- "How does this work?" is a call for help before the first question, and about the subject after it.
- If the phone cannot remember that the guide was shown, it is not shown at all.
- With two pages open (a phone and a browser), Home shows the one that got furthest.
- The steps on Home are about this run of CanUEven, so they start again after a restart.

## For the other lanes

- A feature can have `says: [{ en, zh, command, about }]` (or a function of ctx): what "What can you do?"
  lists for it, three at most. `command: true` is a whole sentence that works as it stands; a check asks
  every one of them. The others are explained instead of asked. `about: { en, zh }` is one line, optional.
- A feature that keeps something can have `held(ctx)`, answering `{ en, zh }`: one line on what and where
  to delete it. "What do you hold?" and "forget everything" say it.
- `FEATURES` has touch first. ctx has new parts: `forget()`, `apps()`, `model()`, `features`, `here`.
- An answer to a refused question now carries `refused: true`.
- `ready(ctx)` answering false leaves a feature's sentences out of help (keeping switched off, a cloud
  service for pictures). `claims(text, ctx)` answering true takes a sentence back from touch: "What do you
  remember?" shows what was kept while that is on.
- A tool on the glasses can have `keeps()` and `forget()`, for "what do you hold?" and "forget everything".
- Showing answers belongs to "answers": the tip is added in one place in `toggle()` in `app.html`,
  `first.answered(text, { heard, zh })`; with pages it belongs on the last page or the dim bottom line.
- `first.ready()` and `first.listening()` are the first screen and the listening screen.
- `test/try-glasses.sh` has new steps: `hold <words>`, `press`, `release`.

## Merged with other lanes

The development branch at 546c755 (look, kept, photo) is merged in. For it: `holds()` of a tool is now
`keeps()`, because "photo" uses `holds()` for something else; `kept.mjs` and `photo.mjs` got `held` and
`ready`; "forget everything" also drops the picture on the phone; `glasses/sayings.js` got a line for help.
There are still two lists of sentences, `says` (help on the glasses) and `sayings.js` (the pages).

## What was tried, and what was not

- Checks: `bridge/test/touch.test.mjs`, and more in `bridge/test/app.test.mjs`.
- Even's simulator with a computer voice and a stand-in for the model: the guide, holding, help and
  trying an example from it, what is held, forgetting, the first steps again, a hold straight after a tap.
  The simulator keeps what the page stored between runs: set XDG_DATA_HOME to an empty folder to see the
  first start.
- Two helpers who did not write it: one looked for faults in the code and with made-up messages, one used
  it as a first-time wearer. What they found is fixed, except what is named in this file.
- Chromium: Home with every step stuck and done, wide and narrow; the phone's page with buttons.
- Whisper base with three English computer voices, ten sentences each.
- Not tried: real glasses. So nobody has seen whether a hold arrives as the SDK says, whether a tap comes
  with letting go (it is ignored for 0.4 s), how soon taking them off is reported, and whether the Even app
  keeps the page's storage between scans. The simulator cannot report "taken off": that was tried with a
  stand-in for the Even app only.
- Not tried: spoken Mandarin. The computer voice at hand is not understood by Whisper. Typed Mandarin was.
