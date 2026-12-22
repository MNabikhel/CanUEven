# What CanUEven promises, and what holds it

State of commit ac4a1b1. On Linux the full `npm test` had 2487 passes, 0 failures and 23 skipped. The checks of
the memory (`promises-memory`) are skipped, as this version has no memory, and it has no rows here.

**proven**: the check was seen to fail when the promise was broken (a saved result in `docs/lanes/promises-work/`,
a check that failed on a fault before its repair, or, for `promises-mic`, each check seen to fail). **not proven**
means nothing shows that; it does not mean the check is weak. A note says which part is proven where it is not all.

"Where": **S** = `docs/security.md`, **R** = `README.md`, or the screen's file in `bridge/`. Checks are in
`bridge/test/`; `.test.mjs` is left off, and a long test name is cut with "...".

## The table

| Promise (where) | Check that fails if it breaks | Proven | Note |
| --- | --- | --- | --- |
| **Who can reach it** | | | |
| "No access without the key" (S) | server: "another device gets nothing without the bridge key"; "this PC gets nothing without the key either" | proven |  |
| Key is "32 random characters, made at the first start and kept" (S) | server: "the bridge key is made on first start, readable only by this user, and kept" | proven | A shortened key was caught. Randomness itself is not measured |
| "A second start ... does not send the key to whatever program holds its address" (S) | server: "a damaged key file gives a new key; a second start gives the address..." | not proven | The check covers the key file. It was not seen to put a stranger's program on the port |
| "No look-alike addresses" (S) | server: "a look-alike domain name is refused (DNS rebinding)"; lib: "hostAllowed blocks look-alike domain names" | proven |  |
| "No other website may call it" (S) | promises-reach: "another website is not listened to, even with the key" | proven |  |
| Computer's screens "served only to the computer itself"; "Settings only on the computer itself" (S, R) | promises-reach: "a phone with the key, also one that says it is this computer..."; server: "the app's own screen, the QR code and the settings..." | proven |  |
| "A request sent by another web page or another program's page is refused" (S) | promises-reach: "a change that another web page asks for on this computer is refused..."; settings: "a change must come from the app screen itself, as JSON" | proven |  |
| Someone with the key can do what the phone can, not "open the computer's screens or read keys" (S) | promises-reach: "the phone's addresses are the ones that are written down"; "nothing the phone can fetch holds an API key or the bridge key" | proven |  |
| Screen "loads scripts and pictures only from CanUEven itself" (S) | promises-reach: "the computer's screen takes scripts and pictures from CanUEven only..." | proven |  |
| Own window: "no access to files or programs", no other website, "no camera, microphone or location" (S) | window: "the window gives pages no access to this computer, keeps to the bridge..." | not proven | Stand-in for Electron |
| **What leaves the computer, and to whom** | | | |
| "Nothing you ask leaves it" with LM Studio (panel.html, R intro) | server: "while it answers, the bridge connects to nothing outside this computer"; promises: "questions, answers and sound are in no file and not in the window, and go to nobody but the model"; promises-start: "a whole start and its use..."; promises-kept: "a day of use..." | proven | A connection to an outside name at a start or in a day of use was caught |
| "refuses to start if the model or speech address is on the internet" (S) | server: "refuses to start when the model server is on the internet" | proven |  |
| Cloud only after choice, tick and a key that works (S, R) | settings: "a cloud service is only switched on with a clear yes..."; cloud: "a key pasted on Home: refused without the tick..." | proven |  |
| On Home the box names the company, and "any change of the key takes the tick away" (S) | screens: "a key on Home: whose it is, a yes for that company only, one request, and nothing left behind" | proven |  |
| "A cloud address that isn't encrypted is refused" (S) | cloud: "the cloud is never used by accident: it needs PROVIDER and a key, over an encrypted address" | proven |  |
| A server that passes a question or recording on "is refused, and nothing is sent there" (S) | providers: "a model server that tries to pass a request on..."; settings: "a model server that sends...", "a speech server that sends the recording on..."; cloud: "Anthropic: an address that passes the question on..." | proven |  |
| What the cloud gets: question, last few, instruction, date only for "today"/"now" (S) | promises-leaves: "the date and time go along only with a question about them; of a long talk only the last few questions" | proven |  |
| Never to a cloud: papers, pictures, what you kept, own words, earlier talk, sound (S, R, panel/papers.js, panel.js) | promises-leaves: "from LM Studio to a cloud service and through a new start: what stays, stays"; papers: "nothing found is said, with a cloud model too..."; photo: "bridge: with a cloud service chosen no picture is held or sent" | proven |  |
| Cloud key "saved only in bridge/.env", owner-only, last four shown, never to phone or log (S, panel.html) | settings: "a cloud service is only switched on..."; promises-leaves: "from LM Studio to a cloud service..." | proven |  |
| "The programs CanUEven starts ... are started without it" (S) | settings: "the programs CanUEven starts get its environment without its keys..."; server: "speech: the speech command is started without CanUEven's keys..." | proven | workiq-program has the same check for Microsoft's program |
| "The field on Home is emptied when the key is saved and when you leave" (S) | screens: "a key on Home..." | proven |  |
| "asks the service about once a minute"; sends key and model name, "not a question" (S) | promises-leaves: "the date and time go along only..." (six looks, one request); "from LM Studio to a cloud service..." (empty body) | proven | Sooner again after a failed look (30 s): no check |
| "A switch starts afresh" (S) | promises-leaves, as above; workiq: "Settings: Work IQ is switched on only after..."; builder: "from Work IQ to a cloud service..." | proven |  |
| A question waiting its turn does not go to a service chosen meanwhile (follows from "A switch starts afresh") | promises-leaves: "a question that was asked of LM Studio, and waits, does not go..."; "what waits its turn goes to LM Studio once that was chosen..."; settings: "what waited while the service was changed..." | proven |  |
| Interpreter: cloud gets nothing before a yes, asked again each time (S, glasses/interpreter.js) | interpreter: "with a cloud service nothing is sent before the wearer has said yes..."; "...asked first, each time, and a no leaves"; promises-mic: "the interpreter asks again each time it is started..." | not proven | Asking each time is proven. "Nothing before a yes" has no saved result. "The phone tells the other person": no check |
| "What others say never goes to a cloud model or to a speech service on the internet" (S) | captions: "what others say never goes to a service on the internet: not the sound, not the text" | not proven |  |
| A picture: "place and time that a camera writes into a picture are not sent" (S) | promises-mic: "what a camera writes into a picture is not sent along..." | proven | Stand-in for the browser's drawing |
| "Only an LM Studio on another computer in your own network" gets pictures (S) | promises-mic: "no picture is taken for a model on the internet, also where one was allowed by hand"; photo: "bridge: with a cloud service chosen no picture is held or sent" | proven |  |
| Papers: a model reads them "only ... on this same computer" (S, panel/papers.js) | papers: "only a model on this very computer reads from a paper"; "a paper never becomes part of the conversation..." | proven | First check only |
| Apps: "cannot reach the internet" (glasses) (S, panel.html) | glassapps: "nothing of the computer is inside the box" | not proven |  |
| Apps on the computer: every connection refused, WebRTC removed, throwaway address (S) | apps: "an app is shown through a throwaway address..."; "the screen's frame keeps an app in its box"; "an app cannot use WebRTC, or hide a frame..." | not proven | Frame rules proven (apps.test). The WebRTC part has no saved result |
| The builder gets the wish, code and tool names, not questions, kept things, answers or keys (S, R) | builder: "the model gets the rules, the wish and the names of tools..."; "after a real mistake the model hears where, never the message"; promises-apps: "an app hears, asks, finds and keeps..." | proven |  |
| Building in the cloud only with key and tick, never with Work IQ on (S) | builder: "a cloud service builds only after a key and a yes, and never while Work IQ is on" | not proven |  |
| Updates: GitHub only "when you press a button", "sends nothing else" (R, S, panel.html) | update: "the bridge checks and downloads only when its own screen asks"; "downloading: every file is compared..."; promises-start: "looking for and fetching an update asks only GitHub, sends nothing..." | proven |  |
| "CanUEven makes no internet connections by itself" after the downloads (R) | promises-start: "a whole start and its use: no connection leaves this computer..."; server: "while it answers, the bridge connects to nothing outside..." | proven | The whole start runs without its own window, with a stand-in speech library |
| A first start downloads from nodejs.org, the npm registry and huggingface.co; parts pinned; no model fetched unasked (S, R) | promises-start: "a first start with no speech model asks huggingface.co for it..."; "the app parts are pinned..."; "the start files download from nodejs.org only..."; "a first start by the start file..."; "LM Studio without a model: the start downloads none"; "the download holds no model" | proven |  |
| Its own window asks no other server (follows from the same) | promises-start: "the window asks nobody for a spelling dictionary" | proven | Skipped on a Mac, which has its own |
| No reports from the speech library to its maker (follows from the same) | promises: "the speech library is told to send no reports to its maker before it is loaded (Mac and Linux)" | proven | Mac and Linux. On Windows there is no switch; S says what is reported |
| The window program is fetched only when chosen (S) | window: "nobody chose: the web browser..."; "a new copy starts in the web browser..." | proven |  |
| **What is saved** | | | |
| Questions and answers "are not written to disk or to the log" (S, R) | server: "questions and replies are not written to the log"; promises-kept: "a day of use: what is kept, and where" | proven | LOG_TEXT=1 changes this |
| "No sound is saved" (S) | promises-kept: "a day of use..."; server: "speech: a command that cannot even be started..., and the recording is removed" | proven |  |
| A spoken question and a picture are written to no file (S) | promises-mic: "a spoken question turned into text here, and a picture, are written to no file" | proven | |
| Speech program: temp file, "a minute at most, and is then deleted" (S) | promises-mic: "a speech program of your own has a minute at most..."; promises-kept: "a speech program that does not come to an end is stopped..."; server: "speech: a recording left behind..." | proven | See the proposed words |
| Phone does not write questions or answers to its console | app: "glasses: questions and answers are not written to the console on the phone..." | not proven |  |
| Captions, talk, pictures, practice: neither logged nor on disk (S, glasses/captions.js "CanUEven saves nothing") | captions: "the bridge: ... neither is in the log or on disk"; stage: "the sound of a talk becomes words...; neither is logged or kept"; photo: "bridge: nothing of a picture... is in the log or on disk"; server: "practice on the glasses..." | not proven |  |
| "Nothing apps show, hear or ask is in the log" (S) | promises-apps: "an app hears, asks, finds and keeps..." | proven |  |
| App descriptions are not logged | apps: "descriptions are not written to the log" | not proven |  |
| The files in the table of what is kept, "written when", owner-only (S, R) | promises-kept: "a day of use: what is kept, and where" | proven | Mac and Linux only for rights |
| "Git and the updater leave these files alone" (S) | promises-kept: "Git and the updater leave every file in the table alone"; update: "...a file of the owner never is" | proven |  |
| "Where to delete it": each thing is gone from the disk (S) | promises-kept: "a day of use" (step "each thing is gone..."); "the two settings made by hand, and what a full disk or a damaged file leaves behind" | proven |  |
| "Remove this key" deletes a cloud key from this computer (R, S) | settings: "\"Remove this key\" takes the saved key off this computer, but not while it is in use" | not proven |  |
| Kept only after your tap; off until switched on (S, panel/kept.js) | kept: "kept only after the tap..."; "a double tap keeps nothing..."; "keep: the exact words, a tap keeps them..." | proven |  |
| Flash cards kept only when you choose (S) | practice: "the computer: cards are kept only when that is chosen..." | proven |  |
| "No AI model is shown what is kept" (panel/kept.js, S) | kept: "kept only after the tap... never sent to the model or the log"; promises-kept: "a day of use" (step "no model got the notes...") | proven | Must change when a local model may read notes |
| Apps keep at most "64 KB" (S) | no check found | not proven |  |
| What each work app keeps and for how long (S table) | promises-apps: "what the apps for work keep is what the table says..."; showcase-plan: "nothing of the calendar is kept..." | proven |  |
| The page on the phone "holds nothing you said" (R) | no check found | not proven |  |
| "The only file outside the project folder is the shortcut" (S, R) | promises-start: "a whole start and its use..."; "the window keeps its data, crash notes and logs inside the folder..."; "the window's program is downloaded into the project folder..." | proven |  |
| The shortcut: only on the button; on Windows no switch that loosens the rules (S) | shortcut: "only the page on this computer can press the button..."; promises-start: "the shortcut holds the place of the start file..."; "Windows: PowerShell gets no switch..." | proven | Stand-ins |
| **What is forgotten, and when** | | | |
| Conversation "forgotten after 10 idle minutes" (S, R) | lib: "forgetAfterMs reads FORGET_AFTER_MIN..."; photo: "bridge: interpreting for someone does not keep the earlier conversation..." | proven | promises-kept itself passed when idle forgetting was removed |
| ... "when you say new conversation" (S) | server: "reset forgets the conversation"; touch: "\"forget everything\" forgets at once...; a new conversation leaves the tools alone" | proven |  |
| `FORGET_AFTER_MIN` and `LOG_TEXT=1` do what the text says (S) | promises-kept: "FORGET_AFTER_MIN sets the time, LOG_TEXT=1 prints..." | proven |  |
| "What do you know about me?" names what is in memory and on disk (S) | promises-kept: "...names each kind..."; touch: "...keeps every fact in every setting..." | proven |  |
| "Forget everything" clears conversation, picture, timers, lists, steps, app lines, a glasses build; "deletes no files" (S, R) | touch: "\"forget everything\" forgets at once..."; builder: "forgetting stops a build under way..."; photo: "bridge: what was forgotten while it waited..." | proven | Touch check only |
| "What waits for your tap ... ten minutes at most" (S) | promises-kept: "what waits for a tap, and steps that are still being written, are gone after ten minutes at most" | proven |  |
| Called-off recording forgotten "after about 20 seconds at the latest" (S, R) | promises-kept: "sound of a recording that was called off is forgotten after about 20 seconds..."; promises-mic: "a recording that the phone says no more about..."; hearing: "page: a recording that is called off..." | proven |  |
| Captions: last ten minutes (S) | captions: "what was said more than ten minutes ago is forgotten..." | not proven |  |
| Listening along: "only the last 60 seconds"; sends nothing until a tap (S) | captions: "listening along sends nothing until a tap..." | not proven |  |
| Picture goes when done, with the conversation or on close (S) | photo: "bridge: Reset forgets the picture..."; "a picture does not outlive the idle time..." | not proven |  |
| Choosing another model forgets the picture (S) | promises-mic: "choosing another model forgets the picture" | proven | |
| Interpreter: last turn gone after ten minutes | interpreter: "...the last turn is forgotten after ten minutes" | not proven |  |
| Sent text "It is not saved" (panel/stage.js) | promises-kept: "what waits for a tap..."; stage: "text sent to the glasses waits for them..." | proven | "Not saved" and dropped after ten minutes |
| Calendar "held in memory for up to a day" (S) | no check found | not proven |  |
| Disconnect forgets key or sign-in (S) | promises-services: "disconnected, the address and the key are in no file" | proven | Telling the service has no saved result |
| Disconnect deletes "What apps had kept after looking at it" (S) | promises-apps: "Disconnect also takes what an app kept whose yes was taken back before"; glassapps: "what an app kept goes when its source is disconnected..." | proven |  |
| **Who can press what, and what needs a tap** | | | |
| Nothing connected "until you do it", only on the computer (S) | connectors: "nothing is connected until the owner connects it..."; promises-services: "only the computer can connect something..." | proven |  |
| "Looking something up needs your question" (S) | promises-services: same test | proven |  |
| Every change needs "a tap for each single time", showing exactly what is sent (S, panel/connect.js) | connectors: "a tool that changes something is used only after a yes..."; connect: "to-dos: read by code; adding one waits for a tap..."; "\"Do this?\" on the glasses..."; glassapps: "changing: every time a yes..." | proven |  |
| "If the service changed anything meanwhile, nothing is sent" (S) | promises-services: "if the service changed something between \"Do this?\" and the tap, nothing is sent" | proven |  |
| What a service adds later "stays off" (S) | connectors-web: "a service that changes its tools afterwards gains nothing" | not proven |  |
| "Only read, never changed" (calendar) (panel/connect.js, S) | connect: "the calendar is answered by code, with no model..." | not proven | A calendar address has no change call; no check named for it |
| Keys "never sent to the phone, shown again, logged, or given to an app or a model" (S) | promises-services: "the key and the address are in one file..."; "a key that a service repeats in the description of a tool..."; connectors-web: "a key, a sign-in or a command that is repeated in an answer is not shown" | proven |  |
| `connectors.json` for this user only (S table) | connectors: "the file is for this user only..." | not proven |  |
| A program is started only after a tick (S) | connectors-web: "a program on this computer: only after a yes, without our keys..." | not proven |  |
| A cloud model sees service answers only after the tick, for that one service (S, panel/connect.js) | connectors: "a cloud model is shown what was found only after a yes..."; promises-services: "a cloud service gets nothing of it before the tick..." | proven |  |
| "one question is one look-up, and nothing is called after it" (S) | connect: "a service: the model chooses before it sees anything, and what is found starts nothing" | proven | "Nothing is called after it" was caught (words in a note call nothing). Must change if one question may look in several places |
| "Show it only over an encrypted connection" (S, R, panel) | promises-services: "\"only over an encrypted connection\": ..."; glassapps: "...holds for what an app kept"; kept: "only over an encrypted connection, when that is ticked" | proven |  |
| An app's yes is asked by CanUEven, only a tap on the last page counts, holds until taken back (S) | glassapps: "reading: one yes for the connector..."; "a yes needs the question to have been on the display..."; "a question that needs a yes leaves nothing out"; "on the phone: a yes counts only from when..." | not proven | Looking only after a yes, and a yes taken back, are proven (promises-apps). "Only a tap on the last page" is not |
| An app cannot open files, see keys, the conversation, other apps (S) | glassapps: "nothing of the computer is inside the box"; "apps are kept... never reach outside their folder"; promises-apps: main test | not proven |  |
| An app asks a cloud model only after the tick (S) | glassapps: "asking the model: not a cloud service..."; "an app that names a connector asks no cloud model..." | not proven |  |
| Apps on the computer are built and opened only there (S) | apps: "apps can be seen, built and opened only from this computer..." | not proven |  |
| **The microphone** | | | |
| On "only after your touch"; a question stops after 30 seconds (S, R) | app: "...the microphone goes off and the question is sent by itself when the time is up" | proven |  |
| No more than 30 seconds of sound is taken (S) | app: "...stays on 30 seconds at most..."; server: "a recording longer than 30 seconds is refused by the bridge too..."; promises-reach: "more than 30 seconds of sound is refused wherever..." | proven |  |
| A double tap, another app or leaving switches it off (S) | app: "a double tap while the microphone is starting..."; "leaving the app stops..."; "opening the menu over a recording..."; promises-mic: "a page that is closed or put away by the phone switches the microphone off..." | proven | Captions when another app comes to the front: no saved result |
| "The display says so for as long as it is on" (S) | taps: "when they do not show \"Listening...\", the microphone goes off, nothing is sent..." | proven | For a question only |
| Talk: two hours or five minutes of silence (S) | promises-mic: "a talk switches the microphone off after two hours..."; stage: "the microphone goes off by itself after a long silence..." | not proven | Two hours proven. Five minutes of silence not |
| The words of a talk go to no model (S) | promises-mic: "the words of a talk are compared and forgotten: no model gets them" | proven | |
| Captions and listening along: 30 minutes, or five without speech (S) | promises-mic: "captions switch the microphone off after five minutes without speech"; captions: "the microphone goes off by itself..." | not proven | Five minutes proven. 30 minutes not |
| Captions start with a screen about asking the others (S) | captions: "captions start with a word about asking the others..." | not proven |  |
| An app hears only after a tap it got (S) | glassapps: "the microphone: only after a tap the app got..."; promises-mic: "an app on the glasses listens for 30 seconds at most" | not proven | 30 seconds proven. "Only after a tap" not |
| "Recording stopped. Nothing was sent." (app.html) | app: the time-limit and leaving checks above | proven |  |
| **Work IQ** | | | |
| Off unless switched on, with a tick; never with cloud, a distant LM Studio or internet speech (S, R) | workiq: "Work IQ is off unless...", "it never goes together with a cloud AI service...", "switching it on takes a tick...", "Work IQ and a speech server on the internet: refused..." | not proven | Switching it on was caught. "Never with cloud, a distant LM Studio or internet speech" has no saved result |
| Only reads; only the "ask" tool; licence never accepted for you (S) | workiq: "the tools that change things ... cannot be offered"; workiq-program: "only the question is passed on...", "licence terms are never accepted for the person..." | not proven | Only the question, only the "ask" tool: proven. The licence terms: not |
| "at most two look-ups" (S, R) | workiq-program: "one question makes at most ... look-ups" | not proven |  |
| Answers "only over an encrypted connection" (S, R, panel.html) | workiq: "with Work IQ on: answered on this computer and over the encrypted address..."; lib: "with Work IQ on, only the encrypted ways are offered..."; promises-services: "a device on plain Wi-Fi gets no answer at any address..." | proven |  |
| "Questions and answers are never printed, even with LOG_TEXT=1" (S, R) | promises-services: "Work IQ: what is asked and found is printed nowhere..." with "a question that was under way when it was switched off is not printed either" | proven |  |
| "LM Studio is also told not to store the conversation" (S) | workiq: "a question with Work IQ asks LM Studio for that one server and tool, and n..." | not proven |  |
| Answers not kept by CanUEven (R, S) | kept: "while Work IQ is on an answer is not kept..."; photo: "...what was read in a picture stays out of the conversation" | proven |  |
| "No app and no connected service reaches Work IQ" (S) | workiq: "apps the AI builds never use Work IQ"; promises-services: "a service that is named gets words from that sentence, and nothing Work IQ found" | not proven |  |
| Apps made with it on never go to a cloud service (S) | builder: "Work IQ, the whole program: apps and pages made while it was on never reach..." and the other "Work IQ" checks | not proven |  |
| Every answer marked "(from Work IQ)" or "(not from Work IQ)" (S) | promises-services: "the program gets the question and nothing else..."; workiq-program: "the bridge, with the program: a work question is marked..." | proven |  |
| CanUEven's keys not given to Microsoft's program; it stops when CanUEven quits (S) | workiq-program: "CanUEven's own keys are not handed to the program"; "quitting the bridge stops the program..." | not proven |  |
| **Limits** | | | |
| "Most uploads over 2 MB are refused" (S) | promises-reach: "more than 2 MB is refused at every address..." | proven |  |
| "A question whose phone has gone away is cancelled at the model" (S) | promises-reach: "a question whose phone has gone away is cancelled at the model, however it was asked" | proven |  |

## Not proven, or with no check

No check found:

- The calendar is held in memory "for up to a day".
- An app keeps at most 64 KB.
- The page on the phone "holds nothing you said".
- The interpreter's "The phone tells the other person".
- With its own window open, CanUEven makes no internet connection of its own: what Electron itself fetches is not
  watched. The one known request (a spelling dictionary) has a check.
- What is said about LM Studio's and Microsoft's own files and programs. CanUEven cannot check those.

Checked, but the main parts not proven: captions never go to a cloud service; captions' 10 minutes, listening
along's 60 seconds and the interpreter's ten minutes; apps in the box cannot reach the internet, files or other
apps; apps made with Work IQ on never reach a cloud service; Work IQ's two look-ups and licence terms. The table
has the rest.

## Proposed words

For the owner of `README.md` and `docs/security.md`. Each was still true at this commit.

| Where | It says | What happens | Proposed words |
| --- | --- | --- | --- |
| R, "Where everything is kept", row `bridge/.env` | "Settings can replace a key, not remove it..." | Settings removes a ChatGPT or Claude key | "A ChatGPT or Claude key: **Settings**, **Remove this key** (not while that service is chosen). Anything else: close CanUEven and delete its line in the file, or delete the whole file to start afresh" |
| R, "Privacy and security" | "After the one-time downloads, CanUEven makes no internet connections by itself" | Damaged parts and the speech model are downloaded again at a later start | "After the first downloads, CanUEven goes to the internet only for what you set up or ask for, and to fetch a damaged part again." |
| R, "Keeps only what you ask it to" | "held in memory and not logged" | Not so with `LOG_TEXT=1`; a speech program gets a temporary file | "Questions, answers and sound are held in memory, not saved and not logged, unless you change that by hand in the settings file." |
| R, "Forget everything" | conversation, timers, lists, steps and a build | It also clears the picture and apps' reminders and first-screen lines | "**\"Forget everything\"** clears the conversation, the picture, timers, lists and steps, apps' reminders, and stops an app for the glasses that is being built." |
| R, "On a company computer" | "No other program is fetched or started unless you ask for it in the app." | A start also asks LM Studio to start its server, and opens the browser | add: "A start also asks LM Studio, if it is there and its server is off, to start the server, and opens your web browser." |
| S, "No model gets the notes...", and "No model gets the files" in "In two minutes" | no model gets your own words | The speech model on this computer is told them | "No AI model that answers questions gets the notes, cards, talks or own words you kept. The speech model on this computer is told your own words, so that it can hear them." |
| S, "With a speech program of your own" | "a minute at most, and is then deleted" | CanUEven asks the program to stop after a minute; the file goes when it has ended | "CanUEven asks it to stop after a minute; the file is deleted when it has ended." |
| S, "With a cloud service" | "about once a minute" | After a failed look it asks again sooner | "about once a minute, more often while the service cannot be reached" |
| S, "The interpreter" and "With a cloud service" | "only after your yes on the glasses" | A sentence asked for in a question ("how do you say ... in Spanish?") is translated at once | add: "A sentence you ask for in a question goes to the service that does the translating without a further yes." |
| S, "Pictures" | "The place and time that a camera writes into a picture are not sent along." | The phone page does this, not the computer | "The phone page draws the picture again before sending it, which leaves out the place and time a camera writes into it. The computer does not do this itself." |
| S, "What the apps for work keep", Next Meeting | "Until you say \"delete it\"" | "delete it" removes only the newest line | "Until you delete them (\"delete it\" removes the newest line of a meeting), or 60 newer names have come" |
| `features/connect.mjs`, "What do you know about me?" | "What they answer is not saved." | An app you allowed can keep what it saw | "CanUEven does not save what they answer. An app you allowed to look can keep what it saw." (the Chinese line too) |
| `features/photo.mjs`, Help | "It stays with your own computer." | With `LLM_URL` on another computer of yours, the picture goes there | "It goes only to your own model, never to a cloud service." |
| `glasses/decide.js`, first question | "Your words stay on your computer." | With a speech server of your own (`STT_URL`) the sound goes to it | Show the line only when speech stays on this computer |
