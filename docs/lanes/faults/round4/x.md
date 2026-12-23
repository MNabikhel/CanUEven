# Round 4, "x": Work IQ for part of a day, then private life, then a cloud service

Version tried: the `head4` copy. Real app and phone page, simulated glasses. Stand-ins for the model,
the speech, Microsoft's program and OpenAI. Made-up words and keys. No licence accepted, no sign-in.

## Faults, worst first

### 1. The phone still says "local AI with Work IQ" while a question goes to OpenAI

Switch Work IQ off, Save, choose ChatGPT, tick, Save. Ask at once (4 seconds later):
"what did my manager say about the Orchard budget".

- The phone page showed the title "CanUEven (local AI with Work IQ)" and "Work IQ is on. Answers can
  hold company information from Microsoft 365", with "Cloud answer." above it.
- The question reached the stand-in OpenAI.
- The glasses showed no sign of where the question went.
- 70 seconds after the switch, without a question, the title and notice had changed to the cloud ones.
  The status line at the foot still read "Local AI with Work IQ ready. Tap to talk."

A person would believe the question stayed on the computer.

### 2. The last Work IQ answer is still there after Work IQ is off, also with ChatGPT chosen

Ask "when is my next meeting", switch Work IQ off, choose ChatGPT. On the glasses the first screen
offers "Up: last answer". A swipe up shows the meeting, the name and the room, ending "(from Work IQ)".
The phone page shows the same, until the next question.

- `docs/work-iq.md` says that after switching off "the conversation so far is forgotten".
- Nothing of it was sent to OpenAI.
- "forget everything" did remove it.

### 3. "There is no answer yet" about the answer just shown

After fault 2, say "tell me more" below that answer: "There is no answer yet. Tap to talk."
It does not say that the answer was forgotten because the settings changed.

### 4. "forget everything" words after the switch

It said "There were no questions to forget. What was already sent to OpenAI can't be deleted from
here." A Work IQ answer had just been on the screen, and no question had been sent to OpenAI (only the
key check, "Hi").

### 5. Smaller

- With Work IQ on, "what do I have about Orchard" asks Work IQ when there is no note. With a kept
  note it shows the note only, and does not say that work was not looked in.
- With ChatGPT, "repeat that" straight after the switch is sent to OpenAI as a question, and answered
  as if it were one.

## What held

- The stand-in OpenAI got no Work IQ answer, no earlier question and no kept note. Its history began
  with the first question asked after the switch.
- "what do I have about Orchard / my blood test" and "brief me on Dana" showed the notes and sent
  nothing.
- On disk, the made-up work and health words searched for were only in `kept/remembered.json` (the
  three notes I said yes to). None were in the app's output. The notes stay after Work IQ is off, and
  "what do you know about me" counts them.
- "Keep this?" asks before a note is kept. Settings says "Not saved yet", "To save, tick the box", and
  why Work IQ is not available with a cloud service.

## Not tried

The LM Studio way, plain Wi-Fi, connected services, Chinese, real glasses, a real model (so whether a
private question gets looked up at work was not tested), a finished app built with Work IQ on.

## How much was read

Beyond what was asked for (README.md, docs/security.md, the top comment of rig.mjs), I also saw part
of docs/guide.md (Work IQ), the first 150 lines of docs/work-iq.md, the names of the files under
bridge/test and docs/lanes, the top comments of four stand-ins, and the names of the helpers and
settings (printed by running them). No list, test or app code was read.
