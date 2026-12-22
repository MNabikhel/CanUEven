# lane-words: report (2026-12-22)

## What is done
- `README.md` is short: what it is, what to say, pictures, start on Windows, Mac and Linux, cost, privacy,
  troubleshooting. The long parts are in the new `docs/guide.md`.
- `docs/security.md` was checked sentence by sentence (three helpers), and each finding was then attacked
  by a second helper. Sentences that needed truer words are changed: see the table below.
- `docs/glasses.md`, `docs/apps.md`, `docs/tested.md` are brought up to the joined version.
- Joined up to lane-joined with lane-calendar, the new look and lane-repair-answers.

## Changed promises and statements in docs/security.md, for the owner to look at
"(nothing)" means the sentence is new.

| Where | Old words | New words |
| --- | --- | --- |
| two-minute table: work question | / **A question about your work** / Like any other question. Nothing is looked up. / | / **A question about your work** / Like any other question. Nothing is looked up, unless a service you connected holds the answer: then words of the question go to it. / |
| two-minute table: papers | / **A paper you added** / Its text stays on this computer. A model reads parts of it only when it runs on this computer too. / | / **A paper you added** / Its text is kept on this computer. When you ask about it, the sentences that answer go to your phone and glasses. A model reads parts of it only when it runs on this computer too. / |
| two-minute table: notes | Nothing. No model gets the files. / | Nothing. No AI that answers gets the files. The names under **Names** on My things are told to the speech model on this computer. / |
| who can reach it: exceptions | every request gets "not found", also one from the computer itself, with one exception: a browser | every request gets "not found", also one from the computer itself, with two exceptions. A request that uses a name CanUEven was not told about gets a short answer that names CanUEven. And a browser |
| other websites | No other website may call it. A page of another website is refused, also with the key. | No other website may use it. A question or a change sent by a page of another website is refused, also with the key, and such a page can read none of the answers. |
| what the phone can delete | are served only to the computer itself. A phone that has the key still gets "not found". | are served only to the computer itself. A phone that has the key still gets "not found". The phone has a few actions of its own, among them deleting a kept note it was shown, or an app on the glasses, after a tap. |
| cloud key or existing sign-in | and a key that the service accepts. | and a key that the service accepts. (For Claude, a sign-in this computer already has, from `ant auth login` or `ANTHROPIC_AUTH_TOKEN`, counts as the key.) |
| kept things and models | - **No model gets the notes, cards, talks and own words that you kept.** CanUEven's own code finds them. | - **No model that answers gets the notes, cards and talks that you kept.** CanUEven's own code finds them. Your list under **Names** is given to the speech model on this computer, so that it hears those names. |
| microphone table | / A question, an answer in a practice talk or in the interpreter, or speaking to an app / A tap, or holding the touchpad / 30 seconds / | / A question, or an answer in a practice talk, in the interpreter or in a decision / A tap, or holding the touchpad / 30 seconds / / Speaking to an app / A tap / 30 seconds / |
| Work IQ tools | - It only reads. The model is offered only the tool that asks. | - It only reads. The model is offered only the tool that asks, unless you name others by hand (`WORK_IQ_TOOLS`). |
| which questions need a model | **To a model:** calendars and plain questions about a to-do list need no model. For other questions, | **To a model:** calendars need no model, nor does asking what is on your Todoist list or adding a simple line to it. With TickTick or Any.do a model picks the look-up for that too. For other questions, |
| what is held after a look-up | (nothing) | The titles and numbers of what was found last are held in memory for five minutes, or until your next question about something else, so that "the second one" means something. |
| after whose yes: looking | - Looking something up needs your question. | - Looking something up needs your question, or an app that you allowed to look: it can look whenever it is open. |
| after the tap | If the service changed anything meanwhile, nothing is sent. | If you disconnected the service or switched this off meanwhile, or the service changed what that function takes, nothing is sent. The thing itself is not read again, so it can have been renamed or changed there since you saw it. |
| one question is one look-up; free times and brief | It is treated as material, not as an order: one question is one look-up, and nothing is called after it. | It is treated as material, not as an order: nothing that is found starts another look-up or change. - One question can use more than one look-up. An order that names a thing, such as "in Linear, move the offer to Friday", first finds that thing by its title: CanUEven's own code compares the titles, no model does. Then you see the title and the change, and only your tap sends it. - **Free times and "Brief me".** For free times the phone gets the times and when you are busy, not what your meetings are called; only the name of a whole-day entry is shown. A brief looks in your calendar, to-do list, notes and papers at once, only after you ask. No AI is asked. A connected service is not told who or what you asked about. Nothing is changed or written to disk; it is held in memory for ten minutes at most. While Work IQ is on, only your notes and papers are searched. |
| apps that hear while closed | (nothing) | - **Some apps that come with CanUEven also hear without being opened.** When what you say or type fits what one listens for ("I just watered the plants"), that app gets the sentence, before any model. It can keep something, set a reminder or leave a line on the first screen. Swipe up on its picture to take it back; a sentence that would take something away waits for a tap. Apps you had built do not. |
| first-screen lines | They are held in memory only, and go at their time or with "forget everything". | They are held in memory only. A line with a time goes then; one without stays until the app takes it away, CanUEven closes, or you say "forget everything". |
| computer pages and files | The browser refuses it every connection, file, pop-up and look at the screen around it. | The browser refuses it every connection, pop-up and look at the screen around it. It gets no file unless you pick one in a box it opens, and it cannot send it anywhere. |
| before company data | Without Work IQ or a connected work account, the bridge only passes along what the wearer says and what a general model answers. | Without Work IQ or a connected work account or calendar, CanUEven fetches nothing from your company. Company words get in only if you put them in: by saying or typing them, in a photo or in a paper. |
| Work IQ read-only | 3. **Read-only.** Only the tool that asks is offered to the model. | 3. **Read-only.** Only the tool that asks is offered to the model, unless the settings file names others by hand (`WORK_IQ_TOOLS`). |
| which answers name a service | An answer from a connected service names that service instead. | An answer that a model words from a connected service names that service instead; a calendar or to-do list read out as it stands names none. |
## Untrue sentences left as they are, because the code is to be repaired (sent to lane-promises and the main chat)
1. A speech program's temporary file lasts "a minute at most": not if the program ignores being asked to stop (`server.mjs`, `execFile`).
2. Programs that CanUEven starts get no key: `ANTHROPIC_AUTH_TOKEN` is passed on (`settings.mjs`, `KEPT_BACK`).
3. The box at the side can say "Private" with a speech program of your own (`glasses/privacy.js`).
4. "What others say never goes to a speech service on the internet": not held for `STT_CMD` (`features/captions.mjs`). Main chat: captions then use the built-in hearing.
5. What waits for a tap lasts ten minutes at most: an app's own "change this?" question has no limit (`glassapps/runner.mjs`, `put()`).
6. Write tools cannot be offered to Work IQ: `WORK_IQ_TOOLS` written by hand accepts `send_mail` (`workiq.mjs`).
7. What a cloud builder gets "does not include your data": it gets a service's field choices, which can be project names (`builder/prompt.mjs`).
8. A lead, not verified: Work IQ is kept from connectors by name only (`connectors/index.mjs`).
If one of these is not repaired, its sentence has to change before a release.

## Waits for its team (not in the joined version, so not in any words)
- The chat on the computer: its screen is not on the page. No paragraph for it until it is; then take the
  checked wording in this list: "The line on CanUEven's own screens works on this computer only: not from the
  phone, not from another web page. Its lines are not saved and are forgotten like your questions; what you
  ask it to keep or change is saved, as from the glasses. It can change settings and tell you what is wrong. A
  key, a tick, signing in, deleting apps or notes, paying to build an app and anything that changes a connected
  service wait for your own press. A key it recognises is not sent or kept. To work out what you mean, a cloud
  service or a model on another computer gets your sentence, the list of things the chat can do and passages
  of the written help. An ordinary question goes to it like any other, with the conversation so far, the
  phone's too. What came from Work IQ goes only to the model on this computer." (Also: "remove the away
  address" needs no press today.)
- lane-assistant: several services in one question, "What the assistant may use", several orders in a sentence.
- lane-talk, lane-desk ("put that on my computer"), lane-instant-apps, lane-stepbystep, lane-overheard,
  lane-memory, lane-gallery, lane-chinese, lane-instant, lane-hunt, lane-steady: nothing of theirs is described.

## Not tried
The README's Windows and Mac dialog words, on a real Mac or PC. `docs/guide.md`'s settings table against the
screens in a browser: it was written from the code of the page. The pictures are the new look's own.
Nobody has tried real glasses, a real Microsoft sign-in or a real cloud key.
