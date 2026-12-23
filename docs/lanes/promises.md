# What CanUEven promises, and what holds it

Written 2026-12-22 by lane-promises. Every check named here was found by reading it. No check
was run for this list.

**proven** means `docs/lanes/promises-work/*results*` shows a break that this check caught. When a
row names several checks, the note says which part was broken. **not proven** means no saved result
shows that. It does not mean the check is weak. There are no saved results for `promises-services`
`promises-apps` and `promises-start` (all three have changes under way that are not committed), and
none for most of the microphone, pictures and apps.

"Where": **S** = `docs/security.md`, **R** = `README.md`, or the screen's file in `bridge/`.
Checks are in `bridge/test/`; `.test.mjs` is left off, and a long test name is cut with "...".
Faults "F1" to "F11" are those in `docs/lanes/faults/privacy.md` on the development branch.
"BROKEN" means the promise does not hold today.

## The table

| Promise (where) | Check that fails if it breaks | Proven | Note |
| --- | --- | --- | --- |
| **Who can reach it** | | | |
| "No access without the key" (S) | server: "another device gets nothing without the bridge key"; "this PC gets nothing without the key either" | proven | |
| Key is "32 random characters, made at the first start and kept" (S) | server: "the bridge key is made on first start, readable only by this user, and kept" | proven | A shortened key was caught. Randomness itself is not measured |
| "A second start ... does not send the key to whatever program holds its address" (S) | server: "a damaged key file gives a new key; a second start gives the address..." | not proven | The check covers the key file. It was not seen to put a stranger's program on the port |
| "No look-alike addresses" (S) | server: "a look-alike domain name is refused (DNS rebinding)"; lib: "hostAllowed blocks look-alike domain names" | proven | |
| "No other website may call it" (S) | promises-reach: "another website is not listened to, even with the key" (todo) | not proven | BROKEN, F10. The answer cannot be read, but the question is taken |
| Computer's screens "served only to the computer itself"; "Settings only on the computer itself" (S, R) | promises-reach: "a phone with the key, also one that says it is this computer..."; server: "the app's own screen, the QR code and the settings..." | proven | |
| "A request sent by another web page or another program's page is refused" (S) | promises-reach: "a change that another web page asks for on this computer is refused..."; settings: "a change must come from the app screen itself, as JSON" | proven | |
| Someone with the key can do what the phone can, not "open the computer's screens or read keys" (S) | promises-reach: "the phone's addresses are the ones that are written down"; "nothing the phone can fetch holds an API key or the bridge key" | proven | Proven for a screen moved to the phone. The key-in-answer part has no result |
| Screen "loads scripts and pictures only from CanUEven itself" (S) | promises-reach: "the computer's screen takes scripts and pictures from CanUEven only..." | proven | |
| Own window: "no access to files or programs", no other website, "no camera, microphone or location" (S) | window: "the window gives pages no access to this computer, keeps to the bridge..." | not proven | Stand-in for Electron |
| **What leaves the computer, and to whom** | | | |
| "Nothing you ask leaves it" with LM Studio (panel.html, R intro) | server: "while it answers, the bridge connects to nothing outside this computer"; promises: "questions, answers and sound are in no file and not in the window, and go to nobody but the model" | not proven | |
| "refuses to start if the model or speech address is on the internet" (S) | server: "refuses to start when the model server is on the internet" | proven | |
| Cloud only after choice, tick and a key that works (S, R) | settings: "a cloud service is only switched on with a clear yes..."; cloud: "a key pasted on Home: refused without the tick..." | proven | |
| On Home the box names the company, and "any change of the key takes the tick away" (S) | screens: "a key on Home: whose it is, a yes for that company only, one request, and nothing left behind" | proven | |
| "A cloud address that isn't encrypted is refused" (S) | cloud: "the cloud is never used by accident: it needs PROVIDER and a key, over an encrypted address" | proven | |
| A server that passes a question or recording on "is refused, and nothing is sent there" (S) | providers: "a model server that tries to pass a request on..."; settings: "a model server that sends...", "a speech server that sends the recording on..."; cloud: "Anthropic: an address that passes the question on..." | proven | |
| What the cloud gets: question, last few, instruction, date only for "today"/"now" (S) | promises-leaves: "the date and time go along only with a question about them; of a long talk only the last few questions" | proven | |
| Never to a cloud: papers, pictures, what you kept, own words, earlier talk, sound (S, R, panel/papers.js, panel.js) | promises-leaves: "from LM Studio to a cloud service and through a new start: what stays, stays"; papers: "nothing found is said, with a cloud model too..."; photo: "bridge: with a cloud service chosen no picture is held or sent" | proven | |
| Cloud key "saved only in bridge/.env", owner-only, last four shown, never to phone or log (S, panel.html) | settings: "a cloud service is only switched on..."; promises-leaves: "from LM Studio to a cloud service..." | proven | |
| "The programs CanUEven starts ... are started without it" (S) | settings: "the programs CanUEven starts get its environment without its keys..."; server: "speech: the speech command is started without CanUEven's keys..." | proven | workiq-program has the same check for Microsoft's program |
| "The field on Home is emptied when the key is saved and when you leave" (S) | screens: "a key on Home..." | proven | |
| "asks the service about once a minute"; sends key and model name, "not a question" (S) | promises-leaves: "from LM Studio to a cloud service..." (empty body) | not proven | "Once a minute" has no check |
| "A switch starts afresh" (S) | promises-leaves, as above; workiq: "Settings: Work IQ is switched on only after..."; builder: "from Work IQ to a cloud service..." | proven | |
| A question waiting its turn does not go to a service chosen meanwhile (follows from "A switch starts afresh") | promises-leaves: "a question that was asked of LM Studio, and waits..." (todo); settings: "what waited while the service was changed goes to the model of now, not to the cloud" | not proven | BROKEN from LM Studio to cloud, F1. The settings check covers cloud to LM Studio only |
| Interpreter: cloud gets nothing before a yes, asked again each time (S, glasses/interpreter.js) | interpreter: "with a cloud service nothing is sent before the wearer has said yes..."; "...asked first, each time, and a no leaves"; "a speech server or a model on the internet counts..." | not proven | "The phone tells the other person": no check found |
| "What others say never goes to a cloud model or to a speech service on the internet" (S) | captions: "what others say never goes to a service on the internet: not the sound, not the text" | not proven | |
| A picture: "place and time that a camera writes into a picture are not sent" (S) | photo, screens: no check found by name | not proven | A break was written (p-exif) with no result |
| "Only an LM Studio on another computer in your own network" gets pictures (S) | photo: "bridge: with a cloud service chosen no picture is held or sent" | not proven | |
| Papers: a model reads them "only ... on this same computer" (S, panel/papers.js) | papers: "only a model on this very computer reads from a paper"; "a paper never becomes part of the conversation..." | proven | First check only |
| Apps: "cannot reach the internet" (glasses) (S, panel.html) | glassapps: "nothing of the computer is inside the box" | not proven | |
| Apps on the computer: every connection refused, WebRTC removed, throwaway address (S) | apps: "an app is shown through a throwaway address..."; "the screen's frame keeps an app in its box"; "an app cannot use WebRTC, or hide a frame..." | not proven | |
| The builder gets the wish, code and tool names, not questions, kept things, answers or keys (S, R) | builder: "the model gets the rules, the wish and the names of tools..."; "after a real mistake the model hears where, never the message"; promises-apps: "an app hears, asks, finds and keeps..." | not proven | |
| Building in the cloud only with key and tick, never with Work IQ on (S) | builder: "a cloud service builds only after a key and a yes, and never while Work IQ is on" | not proven | |
| Updates: GitHub only "when you press a button", "sends nothing else" (R, S, panel.html) | update: "the bridge checks and downloads only when its own screen asks"; "downloading: every file is compared..."; promises-start: "looking for and fetching an update asks only GitHub, sends nothing..." | not proven | |
| "CanUEven makes no internet connections by itself" after the downloads (R) | promises-start: "a whole start and its use: no connection leaves this computer..."; server: "while it answers, the bridge connects to nothing outside..." | not proven | The whole start runs without its own window, with a stand-in speech library |
| A first start downloads from nodejs.org, the npm registry and huggingface.co; parts pinned; no model fetched unasked (S, R) | promises-start: "a first start with no speech model asks huggingface.co for it..."; "the app parts are pinned..."; "the start files download from nodejs.org only..."; "a first start by the start file..."; "LM Studio without a model: the start downloads none"; "the download holds no model" | not proven | |
| Its own window asks no other server (follows from the same) | promises-start: "the window asks nobody for a spelling dictionary" (todo) | not proven | BROKEN on Windows and Linux: a request to redirector.gvt1.com |
| No reports from the speech library to its maker (follows from the same) | promises: "the speech library is told to send no reports..." (todo) | not proven | BROKEN in this branch (F5); repaired on the development branch |
| The window program is fetched only when chosen (S) | window: "nobody chose: the web browser..."; "a new copy starts in the web browser..." | not proven | |
| **What is saved** | | | |
| Questions and answers "are not written to disk or to the log" (S, R) | server: "questions and replies are not written to the log"; promises-kept: "a day of use: what is kept, and where" | proven | LOG_TEXT=1 changes this; F1b |
| "No sound is saved" (S) | promises-kept: "a day of use..."; server: "speech: a command that cannot even be started..., and the recording is removed" | proven | |
| Speech program: temp file, "a minute at most, and is then deleted" (S) | server: "speech: a recording left behind by a stopped bridge is removed..."; "speech: when the bridge is stopped while the command is still listening..." | not proven | Deletion proven by the row above. "A minute at most" has no result (st-timeout) |
| Phone does not write questions or answers to its console | app: "glasses: questions and answers are not written to the console on the phone..." | not proven | |
| Captions, talk, pictures, practice: neither logged nor on disk (S, glasses/captions.js "CanUEven saves nothing") | captions: "the bridge: ... neither is in the log or on disk"; stage: "the sound of a talk becomes words...; neither is logged or kept"; photo: "bridge: nothing of a picture... is in the log or on disk"; server: "practice on the glasses..." | not proven | |
| "Nothing apps show, hear or ask is in the log" (S) | promises-apps: "an app hears, asks, finds and keeps..." | not proven | |
| App descriptions are not logged | apps: "descriptions are not written to the log" | not proven | |
| The files in the table of what is kept, "written when", owner-only (S, R) | promises-kept: "a day of use: what is kept, and where" | proven | `.bridge-token` and rows with no backtick name are covered less. Mac and Linux only for rights |
| "Git and the updater leave these files alone" (S) | promises-kept: "Git and the updater leave every file in the table alone"; update: "...a file of the owner never is" | not proven | |
| "Where to delete it": each thing is gone from the disk (S) | promises-kept: "a day of use" (step "each thing is gone...") | not proven | F2, F3 (full disk leaves a copy), F4 (damaged app data set aside and not named): all todo |
| "Remove this key" deletes a cloud key from this computer (R, S) | settings: "\"Remove this key\" takes the saved key off this computer, but not while it is in use" | not proven | |
| Kept only after your tap; off until switched on (S, panel/kept.js) | kept: "kept only after the tap..."; "a double tap keeps nothing..."; "keep: the exact words, a tap keeps them..." | not proven | |
| Flash cards kept only when you choose (S) | practice: "the computer: cards are kept only when that is chosen..." | not proven | |
| "No AI model is shown what is kept" (panel/kept.js, S) | kept: "kept only after the tap... never sent to the model or the log"; promises-kept: "a day of use" (step "no model got the notes...") | not proven | Owner has decided notes may be read by a local model: this text must change then |
| Apps keep at most "64 KB" (S) | no check found | not proven | |
| What each work app keeps and for how long (S table) | promises-apps: "what the apps for work keep is what the table says..."; showcase-plan: "nothing of the calendar is kept..." | not proven | |
| The page on the phone "holds nothing you said" (R) | no check found | not proven | |
| "The only file outside the project folder is the shortcut" (S, R) | promises-start: "a whole start and its use..."; "the window keeps its data, crash notes and logs inside the folder..."; "the window's program is downloaded into the project folder..." | not proven | F5 breaks it with "Hears better" |
| The shortcut: only on the button; on Windows no switch that loosens the rules (S) | shortcut: "only the page on this computer can press the button..."; promises-start: "the shortcut holds the place of the start file..."; "Windows: PowerShell gets no switch..." | not proven | Stand-ins |
| **What is forgotten, and when** | | | |
| Conversation "forgotten after 10 idle minutes" (S, R) | lib: "forgetAfterMs reads FORGET_AFTER_MIN..."; photo: "bridge: interpreting for someone does not keep the earlier conversation..." | proven | promises-kept itself passed when idle forgetting was removed |
| ... "when you say new conversation" (S) | server: "reset forgets the conversation"; touch: "\"forget everything\" forgets at once...; a new conversation leaves the tools alone" | proven | |
| `FORGET_AFTER_MIN` and `LOG_TEXT=1` do what the text says (S) | promises-kept: "FORGET_AFTER_MIN sets the time, LOG_TEXT=1 prints..." | proven | |
| "What do you know about me?" names what is in memory and on disk (S) | promises-kept: "...names each kind..."; touch: "...keeps every fact in every setting..." | proven | F4 is the gap |
| "Forget everything" clears conversation, picture, timers, lists, steps, app lines, a glasses build; "deletes no files" (S, R) | touch: "\"forget everything\" forgets at once..."; builder: "forgetting stops a build under way..."; photo: "bridge: what was forgotten while it waited..." | proven | Touch check only |
| "What waits for your tap ... ten minutes at most" (S) | no single check | not proven | |
| Called-off recording forgotten "after about 20 seconds at the latest" (S, R) | hearing: "a recording is forgotten when the phone goes quiet..."; "page: a recording that is called off is forgotten on the computer too" | proven | Only the page's forget call (q-tell). The 20 seconds has no check: the test sets its own time |
| Captions: last ten minutes (S) | captions: "what was said more than ten minutes ago is forgotten..." | not proven | |
| Listening along: "only the last 60 seconds"; sends nothing until a tap (S) | captions: "listening along sends nothing until a tap..." | not proven | |
| Picture goes when done, with the conversation or on close (S) | photo: "bridge: Reset forgets the picture..."; "a picture does not outlive the idle time..." | not proven | |
| Interpreter: last turn gone after ten minutes | interpreter: "...the last turn is forgotten after ten minutes" | not proven | |
| Sent text "It is not saved" (panel/stage.js) | stage: "text sent to the glasses waits for them... and is forgotten when it is shown" | not proven | Unfetched text is dropped after ten minutes |
| Calendar "held in memory for up to a day" (S) | no check found | not proven | |
| Disconnect forgets key or sign-in (S) | promises-services: "disconnected, the address and the key are in no file" | not proven | Telling the service: connectors-web "signing in..." |
| Disconnect deletes "What apps had kept after looking at it" (S) | glassapps: "what an app kept goes when its source is disconnected..."; promises-apps: "Disconnect also takes what an app kept whose yes was taken back before" (todo) | not proven | BROKEN after the yes was taken back, F9 |
| **Who can press what, and what needs a tap** | | | |
| Nothing connected "until you do it", only on the computer (S) | connectors: "nothing is connected until the owner connects it..."; promises-services: "only the computer can connect something..." | not proven | |
| "Looking something up needs your question" (S) | promises-services: same test | not proven | |
| Every change needs "a tap for each single time", showing exactly what is sent (S, panel/connect.js) | connectors: "a tool that changes something is used only after a yes..."; connect: "to-dos: read by code; adding one waits for a tap..."; "\"Do this?\" on the glasses..."; glassapps: "changing: every time a yes..." | not proven | |
| "If the service changed anything meanwhile, nothing is sent" (S) | promises-services: "if the service changed something between \"Do this?\" and the tap..." (todo) | not proven | BROKEN, F7 |
| What a service adds later "stays off" (S) | connectors-web: "a service that changes its tools afterwards gains nothing" | not proven | |
| "Only read, never changed" (calendar) (panel/connect.js, S) | connect: "the calendar is answered by code, with no model..." | not proven | A calendar address has no change call; no check named for it |
| Keys "never sent to the phone, shown again, logged, or given to an app or a model" (S) | promises-services: "the key and the address are in one file..."; "a key that a service repeats in the description of a tool..." (todo); connectors-web: "a key, a sign-in or a command that is repeated in an answer is not shown" | not proven | BROKEN in tool descriptions, F8 |
| `connectors.json` for this user only (S table) | connectors: "the file is for this user only..." | not proven | |
| A program is started only after a tick (S) | connectors-web: "a program on this computer: only after a yes, without our keys..." | not proven | |
| A cloud model sees service answers only after the tick, for that one service (S, panel/connect.js) | connectors: "a cloud model is shown what was found only after a yes..."; promises-services: "a cloud service gets nothing of it before the tick..." | not proven | |
| "one question is one look-up, and nothing is called after it" (S) | connect: "a service: the model chooses before it sees anything, and what is found starts nothing" | not proven | Owner has decided to change this |
| "Show it only over an encrypted connection" (S, R, panel) | promises-services: "\"only over an encrypted connection\": ..."; glassapps: "...holds for what an app kept"; kept: "only over an encrypted connection, when that is ticked" | not proven | |
| An app's yes is asked by CanUEven, only a tap on the last page counts, holds until taken back (S) | glassapps: "reading: one yes for the connector..."; "a yes needs the question to have been on the display..."; "a question that needs a yes leaves nothing out"; "on the phone: a yes counts only from when..." | not proven | |
| An app cannot open files, see keys, the conversation, other apps (S) | glassapps: "nothing of the computer is inside the box"; "apps are kept... never reach outside their folder"; promises-apps: main test | not proven | |
| An app asks a cloud model only after the tick (S) | glassapps: "asking the model: not a cloud service..."; "an app that names a connector asks no cloud model..." | not proven | |
| Apps on the computer are built and opened only there (S) | apps: "apps can be seen, built and opened only from this computer..." | not proven | |
| **The microphone** | | | |
| On "only after your touch"; a question stops after 30 seconds (S, R) | app: "...the microphone goes off and the question is sent by itself when the time is up" | proven | |
| No more than 30 seconds of sound is taken (S) | app: "...stays on 30 seconds at most..."; server: "a recording longer than 30 seconds is refused by the bridge too..."; promises-reach: "more than 30 seconds of sound is refused wherever..." | not proven | |
| A double tap, another app or leaving switches it off (S) | app: "a double tap while the microphone is starting leaves it off"; "leaving the app stops the recording..."; "opening the menu over a recording switches the microphone off" | proven | For a question. Captions in the background (app: "tools: when the app goes to the background...") not proven |
| "The display says so for as long as it is on" (S) | taps: "when they do not show \"Listening...\", the microphone goes off, nothing is sent..." | proven | For a question only |
| Talk: two hours or five minutes of silence (S) | stage: "the microphone goes off by itself after a long silence..." | not proven | No check seen for the two hours |
| Captions and listening along: 30 minutes, or five without speech (S) | captions: "the microphone goes off by itself, and the display says so and why" | not proven | |
| Captions start with a screen about asking the others (S) | captions: "captions start with a word about asking the others..." | not proven | |
| An app hears only after a tap it got (S) | glassapps: "the microphone: only after a tap the app got..."; "the glasses' own menu opens while an app listens: the microphone is off..." | not proven | |
| "Recording stopped. Nothing was sent." (app.html) | app: the time-limit and leaving checks above | proven | |
| **Work IQ** | | | |
| Off unless switched on, with a tick; never with cloud, a distant LM Studio or internet speech (S, R) | workiq: "Work IQ is off unless...", "it never goes together with a cloud AI service...", "switching it on takes a tick...", "Work IQ and a speech server on the internet: refused..." | not proven | |
| Only reads; only the "ask" tool; licence never accepted for you (S) | workiq: "the tools that change things ... cannot be offered"; workiq-program: "only the question is passed on...", "licence terms are never accepted for the person..." | not proven | |
| "at most two look-ups" (S, R) | workiq-program: "one question makes at most ... look-ups" | not proven | |
| Answers "only over an encrypted connection" (S, R, panel.html) | workiq: "with Work IQ on: answered on this computer and over the encrypted address..."; lib: "with Work IQ on, only the encrypted ways are offered..."; promises-services: "a device on plain Wi-Fi gets no answer at any address..." | not proven | |
| "Questions and answers are never printed, even with LOG_TEXT=1" (S, R) | promises-services: "Work IQ: what is asked and found is printed nowhere..."; todo "a question that was under way when it was switched off is not printed either" | not proven | BROKEN if switched off before the answer is done, F6 |
| "LM Studio is also told not to store the conversation" (S) | workiq: "a question with Work IQ asks LM Studio for that one server and tool, and n..." | not proven | |
| Answers not kept by CanUEven (R, S) | kept: "while Work IQ is on an answer is not kept..."; photo: "...what was read in a picture stays out of the conversation" | not proven | |
| "No app and no connected service reaches Work IQ" (S) | workiq: "apps the AI builds never use Work IQ"; promises-services: "a service that is named gets words from that sentence, and nothing Work IQ found" | not proven | |
| Apps made with it on never go to a cloud service (S) | builder: "Work IQ, the whole program: apps and pages made while it was on never reach..." and the other "Work IQ" checks | not proven | |
| Every answer marked "(from Work IQ)" or "(not from Work IQ)" (S) | workiq-program: "the bridge, with the program: a work question is marked..." | not proven | |
| CanUEven's keys not given to Microsoft's program; it stops when CanUEven quits (S) | workiq-program: "CanUEven's own keys are not handed to the program"; "quitting the bridge stops the program..." | not proven | |
| **Limits** | | | |
| "Most uploads over 2 MB are refused" (S) | promises-reach: "more than 2 MB is refused at every address..." | not proven | |
| "A question whose phone has gone away is cancelled at the model" (S) | server: "practice on the glasses..." (practice); glassapps: "the phone goes away: the model stops" (apps) | not proven | No check named for an ordinary question |

## Promises with no check

None found by name or by reading; a search with other words might turn one up.

1. A picture's place and time are not sent along (S). The nearest thing is a break written in
   `mic-breaks-2.json` (p-exif) with no result.
2. A called-off recording is gone "after about 20 seconds". The check uses its own time, so a
   change to 200 seconds would likely pass (l-idle, no result).
3. A speech program's temporary file lasts "a minute at most".
4. A talk's microphone stops after two hours.
5. "What waits for your tap ... ten minutes at most", as one promise for every kind of waiting.
6. The calendar is held in memory "for up to a day".
7. An app keeps at most 64 KB. "Up to 12 more" first-screen lines was not looked for in detail.
8. The page on the phone "holds nothing you said" in the browser's own storage.
9. The interpreter's "The phone tells the other person".
10. The cloud status check is "about once a minute".
11. CanUEven makes no internet connection of its own with its own window open: the checks run
    either a start without it or a stand-in for Electron, not what Electron itself fetches.
12. F11: a sentence you say cannot take something away in an app without a tap. The text does not
    say this in so many words; `features/hears.mjs` is the gap.
13. What is said about LM Studio's and Microsoft's own files and programs. CanUEven cannot check
    those.

## Texts that promise more or less than the program does

The main chat owns `README.md` and `docs/security.md`. These are proposals. For BROKEN rows the
better way is to repair the program; the words are for a release that goes out before the repair.

| Where | It says | What happens | Proposed words |
| --- | --- | --- | --- |
| R, "Where everything is kept", row `bridge/.env` | "Settings can replace a key, not remove it..." | Less than the program does, and wrong: Settings removes a ChatGPT or Claude key (settings check above; R says so itself further up) | "A ChatGPT or Claude key: **Settings**, **Remove this key** (not while that service is chosen). Anything else: close CanUEven and delete its line in the file, or delete the whole file to start afresh" |
| S, "No look-alike addresses" | "No other website may call it." | F10 | "Another website cannot read anything from CanUEven. One that has your bridge key could still send it questions." |
| S, "After whose yes" | "If the service changed anything meanwhile, nothing is sent." | F7 | "What you saw on the screen is what gets sent. CanUEven does not ask the service again, just before sending, whether it has changed what it does with it." |
| S, "Where keys are kept" | "never sent to the phone, shown again, logged, or given to an app or a model." | F8 | add: "One exception: if a service writes your key into the description of what it can do, that description is shown as it is. Connect only services you trust." |
| S, "Disconnect" | "What apps had kept after looking at it is deleted too." | F9 | add: "If you had already stopped an app from using it, delete what that app kept yourself: Apps, **Delete what it kept**." |
| S, "Work IQ stays inside its rules" and "Enforced by the app" item 4 | "never printed, even with LOG_TEXT=1"; "No logging by CanUEven, whatever LOG_TEXT says." | F6 | add: "If you switch Work IQ off while a question is still being answered, and LOG_TEXT is on, that one can be printed." |
| S, "What is written outside the project folder"; R, "Everything CanUEven downloads or saves stays inside..." | everything stays inside | F5, until the repair is merged | No new words if the repair goes out with the release. Otherwise: "With **Hears better** on, a part it uses also writes a small file in your user folder and may send its maker a report about your computer, not about what you say." |
| R, "Privacy and security" | "After the one-time downloads, CanUEven makes no internet connections by itself" | S says damaged parts and the speech model are downloaded again at a later start; a chosen cloud service is asked about once a minute; its own window fetches a spelling dictionary (promises-start, todo) | "After the first downloads, CanUEven goes to the internet only for what you set up (a cloud service, a connected service, Work IQ), when you press a button that says so, and to fetch a damaged part again." Repair the window's dictionary request first, or name it |
| R, "Keeps only what you ask it to" | "held in memory and not logged" | True unless `LOG_TEXT=1`, or a speech program makes a temporary file | "Questions, answers and sound are held in memory, not saved and not logged, unless you change that by hand in the settings file." |
| S, under the table of files | "No model gets the notes, cards, talks and own words that you kept." | Your own words are given to the built-in speech model so that it hears them (hearing: "Whisper is told My words before an English question") | "No AI model that answers questions gets the notes, cards, talks or own words you kept. The speech model on this computer is told your own words, so that it can hear them." The same for the "In two minutes" row "No model gets the files" |
| `features/connect.mjs`, "What do you know about me?" | "What they answer is not saved." | S says an app you allowed can keep what it saw | "CanUEven does not save what they answer. An app you allowed to look can keep what it saw." (needs the Chinese line too) |
| `features/photo.mjs`, Help | "It stays with your own computer." | With `LLM_URL` set to another computer in your network, the picture goes there | "It goes only to your own model, never to a cloud service." |
| `glasses/decide.js`, first question | "Your words stay on your computer." | True with the standard speech model. With a speech server of your own (`STT_URL`) the sound goes to it | Show the line only when speech stays on this computer. No new words needed |
| R, "Forget everything" bullet | names conversation, timers, lists, steps and a build | Says less than S: it also clears the picture and apps' reminders and first-screen lines | "**\"Forget everything\"** clears the conversation, the picture, timers, lists and steps, apps' reminders, and stops an app for the glasses that is being built." |
| S, limits of an app | "keep up to 64 KB" | No check holds it | No change of words; add a check |

Coming with what the owner decided (board, 2026-12-22), so not wrong today:

- "one question is one look-up" (S) must change when one question may look in several places. Words:
  "What one question looks in is settled before anything is read. What is found can never add a step."
- "No model gets the notes..." (S, `panel/kept.js`) must change when a local model may read notes.
- "Put that on my computer" needs a sentence: "The text waits in memory only, until you copy it or
  close CanUEven. It is not saved to a file and is never sent."
- "What the assistant may use" switches need one: "Something that is switched off is not looked in,
  not named to a model and not changed."

## After the two sentences from the main chat (December 23)

**A page of another website (plain reads).** A read that the browser marks as coming from another site is now
refused, also with the key. Over plain Wi-Fi `http` another site can still show the phone page in a frame.
**Can such a frame get a person to tap something that deletes or sends (click-jacking)?** Not in a way that gives
anybody more than they have: the phone page exists only at an address with the key in it, so the other site has to
know the key already, and whoever has the key can ask the computer directly, the yes included. The computer's own
screens refuse every frame. So nothing was added: `frame-ancestors` could shut out the Even app's view, which
nobody here can try.

**"If the service changed anything meanwhile, nothing is sent."** True only in part. After the tap the read that
showed the thing is asked once more; if its title, day or state differ, nothing is sent, and the glasses, an app
and the chat on the computer show how it is now and ask again. Not compared: other fields; a service whose answers
give no number for a thing (Home Assistant); a change that names no number (stopping a timer); a thing that no read
has shown in the last 15 minutes. Proposed words, for the owner to decide before a release: "Before it is sent,
what is being changed is read once more: if its name, day or state is no longer what CanUEven read before, nothing
is sent. Where a service gives no number to find the thing by, as Home Assistant does, or when nothing has shown it
in the last 15 minutes, this cannot be checked." Tried with stand-ins only.
