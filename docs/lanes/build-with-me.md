# Build it with me: make and shape an app by talking to the glasses

The owner's wish (2026-12-23): "i was hoping for the ability to just ask the ai on the glasses to make the app instead and iterate making the app alongside the ai agent in the glasses."

## Decided by the owner on 2026-12-23 (goes before the design below)

- **One tap at the start covers all changes the person asks for in THAT app, until it is closed.** A spoken "yes" counts like the tap.
- The first card says so before anything leaves: `Send to OpenAI and build?` / the words / `What you say about this app goes there too, until you close it.` / `Tap or say yes   Double tap: just answer`.
- So with a cloud builder the session holds the consent: {app, company, key}. It ends when the person closes the app or says "that's it", after 10 quiet minutes, on "forget everything", a new conversation, another company or key, Work IQ switched on, the app switched off, or CanUEven closing. Rebuilding the app is not closing it. After the end, the first change asks again with the same card.
- Under the consent go: the change said now, the app's code, and the last sentences said ABOUT THIS APP in this session (piece 7 is therefore in, without a card of its own). Never: asides, answers, what the app has saved, other apps, lists, reminders, notes, anything said before the consent or under Work IQ.
- Still asked first, each time: what sounds private (notForBuilder), and a sentence that only might be about the app. A plain aside never goes to the builder.
- While a change is made, the screen names the company (as today).
- docs/security.md and docs/apps.md say all this truthfully, in the same commit as the code that does it.

## Design

CHECKED THE THREE BIGGEST GAPS (CanUEven code, nothing changed there)

1. One aside ends the shaping: CONFIRMED by running it. Server and glasses code were real, the models were stand-ins. Build an app, open it, say "make the numbers bigger" (builds), then "what could we add?", double tap back to the open app, and say the same words: nothing is built. Cause: maker.passed() sets `under` (bridge/builder/maker.mjs), and only the runner's open or close clears it. The page does send about.kind='app', but builder.finds() does not use it for this.
2. Nobody to talk with about the app: CONFIRMED by reading. DEFAULT_SYSTEM (settings.mjs:109) says "You can only answer" and never mentions apps. The builder's only non-app replies are QUESTION and CANNOT (prompt.mjs), and a change sends the code plus one sentence (firstMessage).
3. "Say it again" / "say it more simply" lose the wish: CONFIRMED by reading. tap() in glasses/builder.js returns PASS for a failed build (the plain microphone), and nothing marks the next sentence as a wish.

DESIGN: "BUILD IT WITH ME" (reuses the building, ready, offer and undo screens)

Start: any wish as today, plus openers such as "let's make an app together", which get the existing "What should the app do?" screen. A session starts when an app is built or changed from the glasses.

While it lasts:
- A sentence the rules already know as a change goes as today. A local builder builds it. A cloud builder shows the offer first.
- A sentence that only might be about the app (it says it, this, one, add, could we, bigger, instead, or asks about the screen) gets one card: "For your app Push-Ups?" / the words / "Tap: yes   Double tap: just answer". With a cloud builder the card reads "Send to OpenAI for Push-Ups?". Nothing is sent before the tap.
- A plain aside ("what is the capital of France") is answered as today, and the session survives it.
- "I don't like it" or "not like that" offers "Put it back as it was?". Nothing is undone without a tap.

Talking with the maker: the card's tap may return words instead of a new version (at most 3 lines, "SAY"), for "what could we add?" or "why is it blank?".

One idea: it appears only on the ready screen, or for a few seconds over an instant app. It never takes the display by itself and is never repeated. After two ideas are ignored, no more are shown in that session. It is one line: "Idea: add a goal". Swipe down takes it (cloud: the offer card first). Instant apps get fixed ideas that are tested to work. Built apps get a NEXT line in the same model reply, so there is no extra request.

Remembered between turns (in memory only): which app, when last touched, the last 6 sentences said about it, and the ideas already shown. A local builder is told those sentences. A cloud builder gets only the current sentence and code, as today. It ends after 10 quiet minutes, on a new conversation, on "forget everything", or when the app is switched off.

Going back: "undo that" (repeat it for further back) and "redo that", both already there.

Waiting: the existing ring or sketch with the clock. "How long will it take?" answers with the step and time so far, with no promise. A change said meanwhile is kept as "Then: ...". "Stop" said over an answer says the app is still being built and how to stop it.

Ending: "that's it", "done" or 好了 gives "Kept. Say “open Push-Ups” any time." A double tap out of the app also ends it.

Size: 5 code pieces and 1 proof and docs piece, plus 1 optional piece for the owner to decide. Team A takes pieces 1, 2 and 4. Team B takes 3, 5 and 6. Their files do not overlap.

Shared contract to agree first:
- maker.begin(..., {earlier: string[]})
- done and news carry {idea, say}
- tool.do 'offer' gains {name} (the app's name)
- tool.do 'said' is {id, name, say, idea, lang}
- route POST builder-idea {id} returns {tool: offer} or {id}
- builder/next.mjs exports nextIdea(recipe, lang, shown) and returns a string or ''

Not done: no real glasses, simulator or real model. Whether a small local model writes good SAY and NEXT lines is untested. My scripts are in /tmp/claude-0/s/956866900517/scratchpad/buildwith/design/ (gaps.mjs reproduces gap 1; it borrows the harness at /tmp/claude-0/s/956866900517/scratchpad/buildwith/shaping/h.mjs).

## The story, to be filmed only on the glasses

- Setup for the 60 second film: builder on this computer, simulator or glasses only. The first app and two changes need no model and are real time. The one model build takes minutes in real life, so the film must cut it and say on a caption how long it really took. Screens marked NEW do not exist yet.
- 0-6 s. Hold and say: "Let's make an app together." Screen (opener is NEW, screen exists): About your app: / What should the app do? / Tap: answer   Double tap: never mind
- 6-14 s. Tap and say: "Count my push-ups, goal twenty." The app appears at once. Screen: Push-Ups / 0 of 20 today / 20 to go / Tap: 1 more   Up: 10 more. NEW line over it for a few seconds: Try saying: goal 30
- 14-20 s. Tap twice. Screen: Push-Ups / 2 of 20 today / 18 to go / Tap: 1 more   Up: 10 more
- 20-26 s. Hold and say: "Goal thirty." Changed at once: Push-Ups / 2 of 30 today / 28 to go / Tap: 1 more   Up: 10 more
- 26-32 s. Hold and say: "Can you show how many days in a row?" Screen (NEW title on the existing offer screen): For your app Push-Ups? / Can you show how many days in a row? / Tap: yes   Double tap: just answer
- 32-38 s. Tap. Screen (exists): Changing your app / Can you show how many days in a row? / The model is writing it  0:05 / Tap: stop   Double tap: hide. Then the caption with the real waiting time, and a cut.
- 38-44 s. The ready picture shows the app's own first screen (push-ups and a row of days). Over it, NEW: Idea: cheer at the goal. Bottom line: Tap: open   Down: try the idea
- 44-50 s. Say, without tapping: "What else could it do?" Screen (NEW card): For your app Push-Ups? / What else could it do? / Tap: yes   Double tap: just answer. Tap. After a short cut, NEW: It could show your best day, or count sit-ups too. / Idea: show my best day / Down: try it   Double tap: close
- 50-55 s. Say: "Undo that." Screen (exists): "Push-Ups" is as it was before the last change. Say "redo that" to put the change back. / Tap: open. Say "Redo that": "Push-Ups" has the change again. / Tap: open
- 55-60 s. Say: "That's it." Screen (NEW): Kept. / Say “open Push-Ups” any time.

## Pieces

### 1. The app stays the subject (session, one card, ending)

New builder/together.mjs holds the session {id, last 6 sentences, ideas shown, ignored count, 10 minute end}. In builder.finds(), when the session is fresh and about is that app, builder, meant or nothing, that app is current and open (fixes gap 1 without touching maker.passed). Unrecognised but app-like sentences give offered() with the app's name; plain asides, sentences another feature takes and notForBuilder() ones pass on. 'I don't like it' offers undo through the existing 'meant' card. 'That's it', 'done' and 好了 end it. A wish said right after a failed build is taken as the new wish (cloud: offer first). 'How long' and a bare 'stop' during a build answer truthfully. Adds route builder-idea and passes `earlier` to maker.begin. Instant apps get nextIdea() in the existing `said` overlay. appOff is checked again when a card is tapped, because builder-start does not check it today.

Files: bridge/features/builder.mjs, bridge/builder/together.mjs (new), bridge/test/together.test.mjs (new)

Proof: A test with the real server and stand-ins. Build, change, ask an aside, double tap back, say the same change: it builds (fails today). Replay the testers' 44 shaping sentences: each one builds, undoes, or shows the card, and the count of silent chat answers is printed (today only 11 of 44 reach the app). 20 ordinary asides show no card. With a cloud builder, the stand-in receives 0 requests until the tap, and the card names the company and holds the exact words. A switched-off app is not changed, also through a card made before it was switched off. Existing builder.test.mjs passes unchanged.

### 2. The builder can answer and suggest one thing

prompt.mjs: for an existing app the model may reply 'SAY: ...' (no change), and any app reply may add one 'NEXT: ...' line. firstMessage lists earlier sentences and ideas already offered, only when the provider is not a cloud one. maker.mjs: a SAY reply saves no version and does not close the app; done and news carry say and idea. An idea that needs the internet, is over 40 characters or was shown before is dropped.

Files: bridge/builder/prompt.mjs, bridge/builder/maker.mjs, bridge/test/together-maker.test.mjs (new)

Proof: A SAY reply leaves app.js and the version count unchanged and news returns the words. A NEXT line comes back once and not a second time. Junk, long or internet ideas are dropped. The request captured by the cloud stand-in holds no earlier sentence; the local one does. A reply with neither line behaves as today. The existing instruction-size checks still pass.

### 3. Screens for the talk

glasses/builder.js: the offer title uses the app's name ('For your app X?', 'Send to C for X?', keys 'Tap: yes   Double tap: just answer'); an idea line and swipe down on the ready screen (calls builder-idea); the new 'said' screen; a failed screen still reports about so the next sentence is known to follow it. All three scripts (en, zh, zh-Hant).

Files: bridge/glasses/builder.js, bridge/test/together-screens.test.mjs (new)

Proof: makeTools tests with made-up news: each new screen fits LINES and LINE_WIDTH in three scripts and has at most 6 non-empty lines. Swipe down calls builder-idea once; a double tap on the card sends the sentence on to the AI; a long wish for a company is still paged before the tap counts. One look at the new screens in Even's simulator.

### 4. Ideas for instant apps

A small table of one or two next ideas per recipe kind, worded as a sentence to say ('Try saying: goal 30'), never one the app already has or one already shown.

Files: bridge/builder/next.mjs (new), bridge/test/together-next.test.mjs (new)

Proof: For every recipe kind and language, each idea fed to changedRecipe() returns a real change (not null, not 'same') and the changed app opens in the trial run. So every suggestion on screen is one that works without a model.

### 5. Openers and an AI that knows apps exist

wish.mjs: 'let's make an app (together)', 'help me make an app', 'I want to make an app', 'can we make something for my plants' and Chinese forms become the unclear wish (the existing question screen). 'I want something for my plants' becomes an offer. settings.mjs DEFAULT_SYSTEM gets one sentence telling the model to suggest saying 'make me an app that ...', while still never claiming it did anything.

Files: bridge/builder/wish.mjs, bridge/settings.mjs, bridge/test/together-wish.test.mjs (new)

Proof: A table test: every opener the testers used gives unclear or offer; 'how do I make an app', 'let's make dinner' and the existing negative lists still give nothing. With a cloud builder, an opener sends nothing to the builder. The system prompt stays within the existing tests.

### 6. The 60 second film as a test, and the words about it

One end-to-end test that plays the story sentence by sentence and checks each screen. docs/apps.md gets a 'Build it with me' part. README 'What was tested, and what was not' says stand-ins only until tried further. Starts once the contract is agreed and finishes after pieces 1 to 5.

Files: bridge/test/together-day.test.mjs (new), docs/apps.md, README.md

Proof: The story test is green with a local stand-in, and a second run with a cloud stand-in shows a named offer before every send. Then the same story by hand in Even's simulator, with screenshots.

### 7. Optional: a cloud builder also hears the earlier sentences

Without this, a cloud builder cannot resolve 'add the second one' or 'those two'. It would mean sending earlier sentences along, each shown on the card before the tap. Build only after the owner says yes; the person who did piece 2 does it, after piece 2.

Files: bridge/builder/prompt.mjs and bridge/builder/maker.mjs (after piece 2, not beside it), bridge/glasses/builder.js (after piece 3)

Proof: The bytes captured by the cloud stand-in contain only sentences that were on the card that was tapped, and never ones from a Work IQ time, private ones or answers.

## Risks

- Features that run before the builder in FEATURES (surely, several, wholly and others) can still take a shaping sentence, such as 'put the name on top' or 'no, the other one', which opens the app list. Piece 1 should count these in the 44-sentence replay. Fixing them means touching features/index.mjs or those files, which no piece owns now.
- The card can become a nuisance if the 'might be about the app' test is loose. Keep it narrow and measure it on ordinary asides.
- A small local model may write poor or impossible NEXT and SAY lines. Ideas from a model are only labelled 'Idea', never stated as something it can certainly do. This needs a try with a real model.
- A SAY answer is a model's claim about the app ('why is it blank?') and may be wrong. It should read as the builder's opinion, and it must never say something was changed.
- A real local build takes minutes, longer without a graphics chip, so live turn-by-turn feels slow except for instant apps. A film that hides the wait would mislead.
- Session memory holds what was said. It must stay out of the log and off disk, show up under 'what do you know about me?' through held(), and go with 'forget everything'. Piece 1's test should check all of these, or docs/security.md is broken.
- Widening what counts as 'about the open app' lets a local builder change the app from a recognised sentence said after an aside. Undo covers it, but it is a change in behaviour.

## Who, and by when (UTC)

| Lane | Pieces | Ready |
| --- | --- | --- |
| lane-firstday | 1, with the consent and the spoken yes on the server side | 18:45 |
| lane-promises | 2, 4 and 7; the consent's text in docs/security.md | 18:30 |
| lane-flagship | 3 and 5; the card reports `about: {kind:'builder', offer: ticket}` while it is up, so that a spoken yes finds it | 18:30 |
| lane-everybody | 6: the story as a test, written against the contract now; the 44 shaping sentences and 20 asides as a replay | 18:45 |
| lane-joined | joins the four on top of candidate 9 | 19:15 |

Base: 874769c2. Contract as in the design; a change to it is told to the other three at once. Red first, small commits, stand-ins only. A model-written idea is shown as "Idea", by default on, and never as a promise. Sentences other features take ("put the name on top", "no, the other one") while an app of the session is open: lane-firstday, smallest guard in features/index.mjs.
