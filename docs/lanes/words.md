# lane-words: report (2026-12-22)

## What is done
- `README.md` is short: what it is, what to say, pictures, start on Windows, Mac and Linux, cost, privacy,
  troubleshooting. The long parts are in the new `docs/guide.md`.
- `docs/security.md` was checked sentence by sentence (three helpers), and each finding was then attacked
  by a second helper. Sentences that needed truer words are changed: see the table below.
- `docs/glasses.md`, `docs/apps.md`, `docs/tested.md` are brought up to the joined version.
- Joined up to lane-joined with lane-calendar, the new look, lane-repair-answers and lane-chat on the page.

## For the owner: yes or no, one line each

Each goes further, or says less, than before. Old and new words are in the tables below.

1. THE OWNER DECIDES BEFORE A RELEASE. "If the service changed anything meanwhile, nothing is sent." becomes "Before it is sent, what is being changed is read once more: if its name, day or state is no longer what CanUEven read before, nothing is sent. Where a service gives no number to find the thing by, as Home Assistant does, or when nothing has shown it in the last 15 minutes, this cannot be checked." (lane-promises; the page changes when lane-promises-2 fc7c8f7 is joined)
2. A model on this computer reads your notes that fit "what do I have about ...".
3. (Withdrawn: what apps keep goes to no cloud service through a question, an order or the chat, and there is no tick for it. An app's own question to the AI can still carry what it keeps, as before.)
4. An LM Studio on another computer of yours can get what apps keep, without a tick.
5. "What do I have about ..." sends the words looked for to every connected service that can be searched.
6. One question may look in several services, notes, papers and apps.
7. Your own lists, timers and apps change without a tap.
8. A plain question may look something up when a service you connected holds the answer.
9. An app you allowed may look in its service whenever it is open.
10. Some apps note what you say without being opened.
11. Titles of the last look-up are held in memory for five minutes.
12. A line on the first screen with no time stays until the app takes it away.
13. A Claude sign-in already on this computer counts as a key.
14. Names under My things are told to the speech model.
15. Other reading tools of Work IQ are offered if you name them by hand.
16. The shortcut and an update can also be asked for by typing, not only with their buttons.
17. A phone page that opens with an old key is shown a short "This code is old" page, not "not found".
18. A calendar or to-do list read out as it is does not always name its service.

## Changed promises and statements in docs/security.md, for the owner to look at
"(nothing)" means the sentence is new.

| Where | Old words | New words |
| --- | --- | --- |
| two-minute table: work question | / **A question about your work** / Like any other question. Nothing is looked up. / | / **A question about your work** / Like any other question. Nothing is looked up, unless a service you connected holds the answer: then words of the question go to it. / |
| two-minute table: papers | / **A paper you added** / Its text stays on this computer. A model reads parts of it only when it runs on this computer too. / | / **A paper you added** / Its text is kept on this computer. When you ask about it, the sentences that answer go to your phone and glasses. A model reads parts of it only when it runs on this computer too. / |
| two-minute table: notes | Nothing. No model gets the files. / | Nothing. No AI that answers gets the files. The names under **Names** on My things are told to the speech model on this computer. / |
| who can reach it: exceptions | every request gets "not found", also one from the computer itself, with one exception: a browser | every request gets "not found", also one from the computer itself, with two exceptions. A request that uses a name CanUEven was not told about gets a short answer that names CanUEven. And a browser |
| what the phone can delete | are served only to the computer itself. A phone that has the key still gets "not found". | are served only to the computer itself. A phone that has the key still gets "not found". The phone has a few actions of its own, among them deleting a kept note it was shown, or an app on the glasses, after a tap. |
| cloud key or existing sign-in | and a key that the service accepts. | and a key that the service accepts. (For Claude, a sign-in this computer already has, from `ant auth login` or `ANTHROPIC_AUTH_TOKEN`, counts as the key.) |
| kept things and models | - **No model gets the notes, cards, talks and own words that you kept.** CanUEven's own code finds them. | - **No model that answers gets the notes, cards and talks that you kept.** CanUEven's own code finds them. Your list under **Names** is given to the speech model on this computer, so that it hears those names. |
| microphone table | / A question, an answer in a practice talk or in the interpreter, or speaking to an app / A tap, or holding the touchpad / 30 seconds / | / A question, or an answer in a practice talk, in the interpreter or in a decision / A tap, or holding the touchpad / 30 seconds / / Speaking to an app / A tap / 30 seconds / |
| Work IQ tools | - It only reads. The model is offered only the tool that asks. | - It only reads. The model is offered only the tool that asks, unless you name other reading tools by hand (`WORK_IQ_TOOLS`). |
| which questions need a model | **To a model:** calendars and plain questions about a to-do list need no model. For other questions, | **To a model:** calendars need no model, nor does asking what is on your Todoist list or adding a simple line to it. With TickTick or Any.do a model picks the look-up for that too. For other questions, |
| what is held after a look-up | (nothing) | The titles and numbers of what was found last are held in memory for five minutes, or until your next question about something else, so that "the second one" means something. |
| after whose yes: looking | - Looking something up needs your question. | - Looking something up needs your question, or an app that you allowed to look: it can look whenever it is open. |
| one question is one look-up; free times and brief | It is treated as material, not as an order: one question is one look-up, and nothing is called after it. | It is treated as material, not as an order: nothing that is found starts another look-up or change. - One question can use more than one look-up. An order that names a thing, such as "in Linear, move the offer to Friday", first finds that thing by its title: CanUEven's own code compares the titles, no model does. Then you see the title and the change, and only your tap sends it. - **Free times and "Brief me".** For free times the phone gets the times and when you are busy, not what your meetings are called; only the name of a whole-day entry is shown. A brief looks in your calendar, to-do list, notes and papers at once, only after you ask. No AI is asked. A connected service is not told who or what you asked about. Nothing is changed or written to disk; it is held in memory for ten minutes at most. While Work IQ is on, only your notes and papers are searched. |
| apps that hear while closed | (nothing) | - **Some apps that come with CanUEven also hear without being opened.** When what you say or type fits what one listens for ("I just watered the plants"), that app gets the sentence, before any model. It can keep something, set a reminder or leave a line on the first screen. Swipe up on its picture to take it back; a sentence that would take something away waits for a tap. Apps you had built do not. |
| first-screen lines | They are held in memory only, and go at their time or with "forget everything". | They are held in memory only. A line with a time goes then; one without stays until the app takes it away, CanUEven closes, or you say "forget everything". |
| computer pages and files | The browser refuses it every connection, file, pop-up and look at the screen around it. | The browser refuses it every connection, pop-up and look at the screen around it. It gets no file unless you pick one in a box it opens, and it cannot send it anywhere. |
| before company data | Without Work IQ or a connected work account, the bridge only passes along what the wearer says and what a general model answers. | Without Work IQ or a connected work account or calendar, CanUEven fetches nothing from your company. Company words get in only if you put them in: by saying or typing them, in a photo or in a paper. |
| Work IQ read-only | 3. **Read-only.** Only the tool that asks is offered to the model. | 3. **Read-only.** Only the tool that asks is offered to the model, unless the settings file names others by hand (`WORK_IQ_TOOLS`). |
| which answers name a service | An answer from a connected service names that service instead. | An answer that a model words from a connected service names that service instead; a calendar or to-do list read out as it stands names none. || the chat on the computer (new paragraph) | (nothing) | "The chat on the computer. The line at the foot of CanUEven's screens works on this computer only ... What came from Work IQ goes only to the model on this computer." (whole text under "Who can reach it"; lane-chat's proposed words said "not saved" and "names no data", which was not true) |
| shortcut | made only when its button is pressed on this computer's own screen; removed by the button Remove it | made only when you ask for it on this computer, with its button or by typing it; removed by the button, or by typing that |
| updates | looks only when its owner presses the button in Settings | looks only when its owner asks, with the button in Settings or by typing it on this computer |

The chat can remove the away-from-Wi-Fi address without a press or a way back (`chat/actions.mjs`, `away.off`).
Two checks fail late in the evening by the clock (`builder.test.mjs` "drawn screens: the four examples...",
`connectors.test.mjs` "nothing is connected until..."): the made-up calendar has nothing left today. With the clock
at midday both files pass. A run at 00:01 UTC: 2,770 passed, 1 failed ("a day with ClickUp", "what am I tracking right now?":
the made-up entry is a few minutes in the future just after midnight); that file passed 388 of 388 at 00:09.

Decided by the main chat (23:54 UTC): "other websites" and "after the tap" keep the old, stronger words and lane-promises
repairs the code (its points 9 and 10), so both rows are gone from the table. "Questions and answers never leave /
stay on this computer" is now "Answered on this computer." / “在这台电脑上回答。” in Settings and on the privacy box.

## The eight untrue sentences are repaired in the code (lane-promises-2 733d836, joined at 4cb22f8)
Checked in the joined code by reading; docs/security.md now also says: others' speech never goes to your speech
program; the box says "Heard by a program you set up"; started programs get no keys, tokens, secrets or passwords;
a cloud builder gets how many choices a field has, not their names.
Not repaired, said by lane-promises: a program that only wraps Work IQ under an unrelated name is not recognised.

## Waits for its team (not in the joined version, so not in any words)
- lane-assistant: several services in one question, "What the assistant may use", several orders in a sentence.
- lane-talk, lane-desk ("put that on my computer"), lane-instant-apps, lane-stepbystep, lane-overheard,
  lane-memory, lane-gallery, lane-chinese, lane-instant, lane-hunt, lane-steady: nothing of theirs is described.

## Not tried
The README's Windows and Mac dialog words, on a real Mac or PC. `docs/guide.md`'s settings table against the
screens in a browser: it was written from the code of the page. The pictures are the new look's own.
Nobody has tried real glasses, a real Microsoft sign-in or a real cloud key.

## The front page (December 23, about 01:00 UTC)

- README.md is new, and README.zh-CN.md beside it. Four designs (readme/design-a.md to d.md), three judges
  (a glasses wearer, a strict designer, a buyer checking claims). A won, with D's privacy lines and the
  judges' corrections. Pictures: readme/four-designs.jpg, readme/winner-light.jpg, readme/winner-dark.jpg.
- The pictures in docs/readme/ come from the real app in Even's simulator, with a stand-in model, a stand-in
  speech-to-text and the sample calendar. No real model answered and nobody has tried real glasses.
- The old walkthrough video link is gone (it showed an earlier version). `<!-- moving picture -->` marks the
  place for the new one.
- Looked at as GitHub's own HTML renders it, in GitHub's styles, 390 and 1280 wide, light and dark. Not seen
  on github.com itself. On a phone the text inside the first picture is small.
- The download link gives the default branch, so it matches this page only once this version is released.
- Waits: lane-chinese's reading of README.zh-CN.md; pictures again when assistant, apps and memory are joined.

## Promises changed by the assistant

Checked against the code of 994ff401, and the switches also by trying them against a stand-in model.
"Goes further" means a model may read more, or one question looks in more places: it needs the owner's yes.

| old | new |
| --- | --- |
| **Goes further.** "No model that answers gets the notes, cards and talks that you kept." and "No AI that answers gets the files." | "No model ... gets the cards and talks." Notes that fit "what do I have about ..." are read by a model, only one on this computer. No cloud service gets them. |
| (Withdrawn: the cloud list still ends at connected services.) | Nothing apps keep reaches a cloud service through a question, an order or the chat. What an app itself asks the AI goes as before. |
| **Goes further.** (nothing about app content on another computer) | An LM Studio on another computer of yours can get what apps keep, without a tick (not what an app marked for Work IQ keeps). Not in the lane's words. |
| **Goes further.** "Nothing is looked up, unless a service you connected holds the answer." | "What do I have about ..." sends the words looked for to every connected service that can be searched. |
| **Goes further.** One question was one look-up. | One question can look in several services, notes, papers and apps. |
| "If that is a cloud service, nothing goes to it until you tick that" | "nothing that was found goes to it, and it picks no look-up in a service, until you tick". Narrower words: the sentence itself and the menu (which can name a to-do service) do go. |
| "Adding, changing, sending or deleting needs a tap" | "... in a service needs a tap". Own lists, timers and apps change without one. Narrower words. |
| "what you ask it to keep or change is saved, as from the glasses" (chat) | Adds: an order or look-up typed there is carried out as from the glasses, with the same ticks (for connected services). |
| "nothing that is found starts another look-up or change" | Stronger: also what and where is settled from your words before anything is read. The lane's "Each service is asked once" was left out: a thing named without its number is looked up first. |
| (nothing) | New row `kept/assistant.json`; Next Meeting's start times and waiting line; a row for Meeting Pilot (also the started meeting's times, not only the points). |

Faults in code (the page says what happens now; lines in it can go once they are repaired):

1. "What the assistant may use" does not hold for one order said on its own on the glasses or phone. Tried with
   notes, papers, timers, lists and an app switched off: the note and the paper's sentence were shown, the timer
   and list were made, the app opened. The proposed words "that is then not looked in and not changed" were
   not true. `features/kept.mjs`, `papers.mjs`, `basics.mjs`, `glassapps.mjs` never ask `mayUse`.
2. An app that is switched off still listens and writes (`features/hears.mjs`; tried with Last Time:
   "I watered the roses" was noted). `chatOff` in `server.mjs` does not cover it on the computer either.
3. By reading, not tried: an app opened by hand still uses a switched-off service (`glassapps/runner.mjs`,
   `useConnector`).
4. With checklists off, "add eggs to my list and set a timer for five minutes" got the model's ordinary answer
   (nothing done, and no word that lists are off).

## The front page, second round (December 23, about 01:15 UTC)

- The main chat asked for a better look. Three new layouts (readme/design-e.md to g.md), the same three
  judges. F won. Pictures: readme/round-two-designs.jpg, and readme/winner-light.jpg and winner-dark.jpg
  (now the second version).
- The name and a banner lead; six sentences as pictures that carry their words (two across, one per line on
  a phone); eight apps; three more things; Windows, Mac and Linux fold out. No QR code in any picture.
- The pictures show sample screens and Even's simulator with stand-ins. "Best with Claude or ChatGPT" was
  left out: neither has been tried.
- On a phone the touch lines inside the glasses screens are still small.
- Last redraw when everything is joined.

## Docs for the eight picture apps (December 23)

- apps.md, security.md, guide.md and tested.md now count 27 apps. glasses.md counts none and is unchanged.
- apps.md: "Eighteen of the 19 never ask the AI" is now "26 of the 27", with a pointer to the one way kept
  things still reach a model. "Six of the included apps also do what you say while they are closed" was
  already out of date: it is 22.
- security.md has a new part, "What the eight picture apps keep". The gallery lane's sentence "It is not sent
  to the model or to any service" was not used: "what do I have about ..." reads what apps keep and can give it
  to the model, and a sentence no app takes goes to the model as a question. No older promise was reworded.
- docs/glasses-apps-all.png still shows 19 apps: no script that draws it was found. The page says so.

## What apps keep and a cloud service: tried (December 23)

`words-apps-cloud-check.mjs` (copy it into `bridge/test/` and run it with `node --test`; it needs a name
for this computer without a dot, "vm" here) was run on commit 99a29465 with stand-ins, five of five
passing. No real model, cloud service or second computer.

Faults and limits it showed:

1. An app of one's own that asks the AI can send what it keeps to a cloud service. Only apps that used or
   looked at a service, or are marked for Work IQ, are held back.
2. "What do I have about Lisbon?" was answered by "Brief me", which does not look in apps. "... about the
   Lisbon trip?" and "find everything about Lisbon" did.
3. By reading, not tried: comments in `assistant/apps.mjs` and `assistant/run.mjs` still speak of a tick
   for apps.

## Apps that an AI wrote, and what you say (December 23)

Read in `assistant/apps.mjs`, `assistant/index.mjs`, `glassapps/hears.mjs`; run with stand-ins
(`test/assistant.test.mjs`, 27 of 27). No real model and no glasses. The same table in `docs/apps.md`
listed 12 of the 22 apps that listen while closed; it lists all 22 now.

| old | new |
| --- | --- |
| "Apps that an AI wrote do not take part, and neither does a copy you made with **Make it my own**." | They never get a sentence just because it fits. They can get one when you name the app in it or while it is open. A change can be taken back; taking something away waits for a tap. If you named the app and no sentence of its own fits, an AI on your own computer or network may pick one and fill it in. |

For the team on `docs/security.md`: "Apps you had built do not" is about hearing without being named or open.

## docs/security.md: four more exact sentences (with lane-promises; (2) to (4) are on their branch)

| Old words | New words |
| --- | --- |
| Apps you had built do not. | An app you had built does so only if CanUEven made it at once from one of its own designs. One whose code an AI wrote gets a sentence only when you name it in that sentence or have it open. A cloud AI is never shown what apps listen for. |
| The model is offered only the tool that asks. | The model is offered only the tool that asks, unless you set `WORK_IQ_TOOLS` yourself. |
| Every address starts with `/k/<bridge key>/`. | Every address starts with `/k/<bridge key>/`, except app pages and the return from a sign-in to a service, which carry a throwaway code of their own. |
| one question is one look-up, and nothing is called after it. | one question is one look-up (ticking a to-do reads the list once more), and nothing the answer says is called. |

## Joined version: the front page, Home By and taking back (December 23)

Merge of lane-joined at 941d1a52. No promise was made weaker. In docs/security.md the three clashes kept this
side's words; these differ from what lane-joined had.

| old (lane-joined) | new |
| --- | --- |
| "unless you set `WORK_IQ_TOOLS` yourself" | "unless you name other reading tools by hand (`WORK_IQ_TOOLS`)" |
| "one question is one look-up (ticking a to-do reads the list once more), and nothing the answer says is called" | Goes further on the number (one question can use several look-ups, needs the owner's yes, already listed above): "what is looked up, and where, is settled from your words ... nothing that is found starts another look-up or change". "Ticking a to-do reads the list once more" is kept. |
| (nothing about the eight picture apps) | "eight of them have a table of their own" |
| Home By keeps "the tasks you said" | Says more: also today's appointments you said, with their times. |

## lane-promises: who reads a note (round 1)

| Where | Old | New |
| --- | --- | --- |
| two-minute table: notes | When you ask what you have about something, a model reads the notes that fit, but only if it runs on this computer. | When a question needs a note, a model on this very computer may read it: never a cloud service, never a model on another computer. Cards, talks and your own words go to no model that answers. |
| kept things and models | - **No model that answers gets the cards and talks that you kept.** CanUEven's own code finds your notes and papers. When you ask what you have about something, the notes that fit are given to a model, but only when it runs on this same computer. Otherwise they are only shown to you. Your list under **Names** is given to the speech model on this computer, so that it hears those names. Papers are different in one point: a passage that answers your question is given to a model, but only when that model runs on this same computer. | - **Cards, talks and your own words go to no model that answers.** CanUEven's own code finds them. Your list under **Names** is given to the speech model on this computer, so that it hears those names. - **A note may be read by the model on this very computer when a question needs it**, for example "Find everything about the Berlin trip". A cloud service never gets it, and neither does a model on another computer: the notes are then only shown to you. LM Studio may write what it is asked into its own log files, a note included. Papers are alike: a passage that answers your question is given to a model only when that model runs on this same computer. |
| docs/glasses.md, Remember that | No model sees what is kept. | When a question needs a note, the model on this very computer may read it; no cloud service and no other computer does. |
