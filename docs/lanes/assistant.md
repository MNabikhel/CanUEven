# The assistant: where it stands (claude/lane-assistant)

The contract is `bridge/assistant/api.md`.

## What a person can now do

- Say several things at once: "Put milk on my list and give me ten minutes for the pasta." One card shows each
  part, with a tick beside what was done, and a swipe up takes it back.
- Say the owner's three: "Move my report to this afternoon and give me 25 minutes for it now." / "What did I
  promise Priya, and when do I see her next?" / "Open my push-up app and add ten."
- Tell an app something without opening it ("Add an email to my plan", "Who talked the most?").
- Ask "What do I have about Lisbon?" and get notes, apps and connected services together.
- A change in a connected service is shown first ("Do this?") and needs its own tap.
- When the AI cannot be used to choose, the glasses say that nothing was done. A question gets its ordinary answer.
- When a part that sends, spends or deletes is left out, the card says "Not done: order a pizza".

## Added on the night of 22 December

- A switch under "What the assistant may use" now holds for everything said or typed, direct orders too. A
  switched-off thing answers: `<name> is switched off for the assistant. You can switch it on in Settings on the
  computer, under "What the assistant may use".` Opening it by hand works, and a running timer can be stopped.
- An order that no feature took gets a line of its own above the model's answer: "Nothing was done. This is only
  an answer." (or "Nothing was set. Try: remind me at nine to call Sam."). It is a word list in
  `assistant/nothing.mjs`; orders worded otherwise pass.
- A second order nobody can do ("... and email Bob", "然后订外卖") is said as not done.
- Joined in: lane-joined 663f92f and lane-talk 61392d5.

## Changed since the handover

- An app that a model wrote and whose name is one everyday word (Water, Today, 茶) is no longer named by
  "... in water" or "今天上午开会". The person says "my Water app", "tell Water to ..." or "in Water, ...", and in
  Chinese "水应用里…". **"Add ten to Water" no longer reaches that app.** "Push-ups" and longer names work as before.
- "Cancel all of them" and "都停下" no longer stop every timer.
- "Give me a minute" and "给我一分钟" start no timer.
- In an app a model wrote, a count kept by itself that goes back to nothing waits for a tap.
- Lane-talk's drawing of several orders: only its tick is taken. No picture per row, no cursor, no taking back
  of one row alone (swipe up takes back all, as before).

## Tried

- The whole `npm test` on Linux on the joined code: 2972 checks, 2957 pass, 3 skipped, 2 failed; both from one
  word of the new "Nothing was done" list, repaired in d664de5 and their files run again. Two checks in the
  connector and ClickUp files fail shortly before and after midnight UTC, by the time of day.
- 65 orders and questions in English and Chinese through the real bridge (`test/assistant-orders.test.mjs`),
  with a stand-in model that answers well; by hand also with a clumsy and a lying one.
- A review by a helper that built none of it (Sonnet). Its findings are the list above and the known faults.
- The watched check for Work IQ was made to fail once by breaking the code. Its made-up word comes from the
  stand-in model, not from the Work IQ stand-in.
- Even's simulator with the real bridge (speech and model were stand-ins): the card, and a swipe up, "Taken back."
  `test/run-simulator-test.sh` itself expects a double tap to close the app; on a card it closes the card.
- Measured against the development branch without this lane: a typed question still makes one request to the
  model, with the same times. The page answers about 20 ms later after a start. The spoken question was not measured.

**Not tried:** a real model, real services, real speech, real glasses, a phone, Windows, Mac, GitHub's runs.

## Known faults

- When one part of a sentence is understood by nobody (and sends, spends and deletes nothing that the card can
  name), the whole sentence goes to the model as a question. A poor model can then claim that it was done. So it
  was before the assistant too.
- Some questions that mean a switched-off thing without naming it ("what does my lease say") go to the model
  as ordinary questions. Lines already on an open app's screen and reminders already set stay.
- "Add milk to my tea" names an app called Tea, because of "my" (the board's "whole word" allows it).
- "Send Priya a message ..." is left to lane-desk, which keeps a draft. Nothing here sends by a person's name, so
  lane-desk's `ctx.sends` hook is not built.
- "Look for a job everywhere" answers that nothing about a job was found.
- A corrected sentence takes back the timers of the card before, not its list lines or changes in apps.
- `connect.js` outside a card counts its 600 ms from arrival, not from when the question is shown.
- With Work IQ on, "what do I have about X" is answered from own notes and apps, marked "(not from Work IQ)".
- "Plan a trip to Rome" starts Time Plan's box, which refuses it (about 150 ms).

## Left

- "Plan the next two hours around my meetings": unbuilt until the owner decides. The calendar would be settled
  from the words alone and the app would get busy times only. Time Plan would then count as having looked at
  the calendar, so with "only over an encrypted connection" the plan is hidden on plain Wi-Fi.
- The screens joined on 22 December (Next Meeting, Meeting Pilot, Day Board in the new look) have not been
  looked at.

## Touched outside `bridge/assistant/`

`features/assistant.mjs`, `glasses/did.js`, `glassapps/runner.mjs` (the count, a few lines), `about.json` of the
apps that now hear sentences (two Next Meeting lines that nothing could reach are gone), `test/hears-all.test.mjs`
(sentences and made-up data for those apps), `test/first-screen.test.mjs` (the card's words), `package.json`.

## Words for README.md

> **Ask once.** Say what you want in your own words, also several things in one sentence: "Put milk on my list
> and give me ten minutes for the pasta." The glasses show what was done, and a swipe up takes it back.
> Sending, deleting, spending and any change in a connected service wait for your tap.

In "What was tested, and what was not": the assistant was checked with stand-ins for the model and the services
and in Even's simulator; no real model, service, speech or glasses.

## Words for docs/security.md

For the main chat, together with the code. **Points 1, 2, 3 and 5 go further than before: a model may read
more, or one question looks in more places. They need the owner's yes.** The owner's "connected to everything"
(board.md) covers looking in several places and notes for a model on this computer.

1. Row "Notes, flash cards, talks, your own words": "No model gets the files." becomes "No cloud service gets
   them. When you ask what you have about something, a model reads the notes that fit, but only if it runs on
   this computer." **Further than before:** until now no model read a note.
2. "No model gets the notes, cards, talks and own words that you kept. CanUEven's own code finds them. Papers
   are different in one point: ..." becomes "**No model gets the cards, talks and own words that you kept.**
   CanUEven's own code finds your notes and papers. What fits your question is given to a model only when it runs
   on this same computer. Otherwise it is only shown to you." **Further than before:** notes.
3. After "what your connected services answer, but only after a tick under Connectors" add: "what your apps hold,
   and their names, when you ask about them, but only after a tick of its own under What the assistant may use.
   An app that looked at a service needs both ticks. An app that heard Work IQ, or was made with it on, is never
   included." **Further than before:** a cloud service can get app content, after that tick.
4. "For other questions, the model that answers your questions picks what to look up ..." becomes "For a question
   to one service, the model picks what to look up, from your words alone. When you ask what you have about
   something, CanUEven searches each service for your own words, and no model picks. Then the model reads what was
   found. If that is a cloud service, nothing that was found goes to it until you tick that under Connectors;
   without the tick, CanUEven shows you what it found where it can." (The rest stays.)
5. After "Looking something up needs your question." add: "One question can look in several services, your notes,
   papers and apps. Under What the assistant may use you switch off what it should leave alone: that is then not
   looked in and not changed for a question, also not through an app that works with it." **Further than before:**
   one question was one look-up.
6. "Adding, changing, sending or deleting needs a tap for each single time" becomes "Adding, changing, sending or
   deleting in a service needs a tap for each single time", and after that sentence: "Two changes in one sentence
   are two questions." Note: your own lists, timers and apps are changed without a tap and can be taken back for
   ten minutes; taking something away waits for a tap.
7. "It is treated as material, not as an order: one question is one look-up, and nothing is called after it."
   becomes "It is treated as material, not as an order: what is looked up, and where, is settled from your words
   before anything is read. Each service is asked once, and nothing is called because of what was found."
8. "What is kept", a new row: "`kept/assistant.json` | What you switched off under What the assistant may use,
   and the cloud service you ticked there | You change a switch or the tick | What the assistant may use: switch
   it on again".
9. "What the apps for work keep", Next Meeting: add "The start times of up to 40 coming meetings, with a number
   for each name and no titles. A line you said for your next meeting, until that meeting is there". Meeting
   Pilot is not in that table: add "Meeting Pilot | Points you said beforehand | For a meeting begun within 12
   hours".
10. "What the assistant may use": "A switch that is off holds for everything you say or type, not only for the
   assistant: nothing there is read, written down, changed or started, and apps that are allowed cannot reach it
   for you. You can still open it by hand, and stop a timer that is running." **Tighter than before.**
11. "Someone who has the bridge key": add "and take back, for ten minutes, what the assistant did". **Further than
   before:** two new addresses for the phone (`did-undo`, `did-seen`).
