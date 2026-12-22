# Privacy and security

What happens to a question asked on the glasses, what this project guarantees, what it
cannot guarantee, and what must be in place before any company data is involved.

## Where a question goes

| Step | What travels | From, to | Protection |
| --- | --- | --- | --- |
| 1 | Your voice, as audio | Glasses to the Even app on the phone, over Bluetooth | Even's own; outside this project |
| 2 | The audio | Phone to CanUEven on the computer | The bridge key. Encrypted only on the "from anywhere" route |
| 3 | The audio | Bridge to the speech model | Never leaves the computer |
| 4 | The question as text | Bridge to LM Studio | Never leaves the computer |
| 5 | The answer as text | Back to the phone, then to the glasses | As steps 2 and 1 |

With the cloud option (off unless chosen in Settings), step 4 changes: the
question's text, the last few questions and answers of the conversation, and the
instruction to answer briefly go to OpenAI or Anthropic over an encrypted connection,
using your API key. Audio still never leaves the computer. While CanUEven runs with a
cloud service chosen, it also asks that service, about once a minute while its screen or
the phone page is open, whether the chosen model is available. That check sends the API
key and the model's name, not a question or an answer.

With Work IQ (off unless switched on in Settings, and never together with the cloud
option), step 4 gains a side trip: when the model decides a question is about the
wearer's work, a look-up goes to Microsoft's Work IQ service, and the model writes its
answer from what comes back. The look-up is sent either by Microsoft's own Work IQ
program, which CanUEven starts on the computer, or by LM Studio; whichever sends it
holds the Microsoft sign-in. Step 5 then carries company information, so CanUEven sends
it to another device only over an encrypted connection. Details and setup:
[work-iq.md](work-iq.md).

## What CanUEven guarantees

Each of these is checked by an automated test (`npm test` in `bridge`).

- **No access without the key.** Every address the bridge serves starts with
  `/k/<bridge key>/`. The key is 32 random characters, made on first start and kept in
  `bridge/.bridge-token` on the computer. Without it every request gets "not found",
  including requests from the computer itself, so a tunnel or proxy on the computer
  cannot open a side door. When CanUEven is started a second time, it asks the copy
  already running through a short note in its own data folder, which holds no secret:
  whatever holds the port is sent nothing, so a program that is not CanUEven does not
  receive the key.
- **No look-alike addresses.** Requests that name the computer by anything other than
  its network address, `localhost`, or a name you allowed are refused. This stops a web
  page elsewhere from reaching the bridge through the phone's or computer's browser.
- **No other website can call it.** The bridge sends no cross-site permission headers.
- **Home and Settings only on the computer itself.** The app's screens, the code for the
  phone, the settings, and the buttons that start LM Studio's server or the simulator
  are served only to the computer CanUEven runs on. A phone or another computer that
  has the key still gets "not found" for them. Changes are accepted only from the
  app's own screen: a request sent by another web page is refused, including a page
  that another program serves on this computer.
- **The app's screen can't be turned against you.** It may load scripts and pictures
  only from the bridge itself, nothing from the internet. In the app's window, pages
  get no access to files or programs on the computer, the window can't be steered to
  another website (links open in the normal browser) or to a file on the computer other
  than its own start page, and requests for the camera, microphone or location are
  refused.
- **Nothing leaves the computer by accident.** With LM Studio, the bridge refuses to
  start if the model or speech address is on the internet. Switching to a cloud model
  needs three things in Settings: choosing it, ticking the box that says questions will
  leave the computer, and a key that the service accepts. It refuses any cloud address
  that isn't encrypted. A model server, a cloud service or a speech server that tries to
  pass a question or a recording on to another address is refused: nothing is sent
  there, the key included.
- **Nothing is kept unless you ask for it.** Questions, answers and sound live in memory
  only. They are not written to disk or to the log. The exceptions are the things you ask
  CanUEven to keep: see the next point, and apps you ask the AI to build (the app and its
  description are saved in `bridge/apps/` until you delete it). The log line for a question holds its length and
  timing, not its words; when a question fails, the line says only that, with a code.
  The conversation is forgotten after 10 idle minutes, even if no other question comes,
  and when the app closes.
- **What you ask it to keep stays on your computer.** "Remember that ..." (off until you
  switch it on under My things) writes only after a tap on the words it shows. Flash cards
  are written when you choose "Keep these cards", and talks and cards when you write them on
  My things. They are plain files in `bridge/kept/` (on a Mac or Linux readable only by your
  user account), and you can see and delete them on My things. Kept things and talks are
  never sent to a model, and none of it is in the log. While Work IQ is on, neither an answer
  nor cards made on the glasses can be kept.
- **Papers you add are read on your computer only.** Under My things you can add your own files
  for "Ask my papers". Their text is kept, not the file, until you delete it there; only the
  computer itself can add, list or delete papers. The glasses get the sentences that answer a
  question. A passage is given to a model only when that model runs on this same computer,
  never to a cloud service or a model on another computer.
- **API keys stay put.** A cloud API key is saved only in `bridge/.env` on the computer
  (on a Mac or Linux, readable only by your user account). The app never shows it
  again, only its last four characters. It is never sent to the phone and never written
  to the log. Microsoft's Work IQ program, the simulator, a speech command, LM Studio's
  `lms` and the web browser CanUEven opens are started without it. Git ignores the file.
- **Tools on the glasses run no code from the model.** The timer, the checklist and the
  quiz are CanUEven's own code. The model only writes the words of a list or a quiz, which
  are shown as plain text. A list or a timer lives in the memory of the page on the phone
  and is gone when the page closes.
- **Apps the AI builds are boxed in.** An app is code the model wrote, so it is treated
  as untrusted. It is shown only on the computer CanUEven runs on, inside a frame that
  may run scripts and nothing else. The browser enforces that it cannot open any
  connection (no web requests, no pictures or scripts from elsewhere, no pop-ups, no
  leaving for another website), cannot read files, cookies or saved data, and cannot see
  or touch the screen around it. Before any of the app's own code runs, a script that
  CanUEven adds also takes WebRTC (a way for pages to connect directly to other
  machines) away from it and removes any frame it adds; the app cannot switch that
  script off. Its address is a throwaway ticket, not the bridge key, so the key is never
  within its reach. Apps cannot be listed, built, opened or deleted from the phone or
  the network.
- **Work IQ stays inside its rules.** It is off unless switched on with a tick that
  says the company allows it. It cannot be on together with a cloud service, or with an
  LM Studio on another computer. The model is offered only the tool that asks; the Work
  IQ tools that create, change, delete or send cannot be offered, and neither can the
  one that accepts Microsoft's licence terms. A request for any tool that is not on the
  list is refused (with Microsoft's program) or stops the question (through LM Studio).
  With Microsoft's program, only the question is handed over, at most two look-ups are
  made for one question, and the program is started without CanUEven's own keys. While
  Work IQ is on, a device on plain Wi-Fi gets no answers, Home, `npm run qr` and
  `npm run url` offer only the encrypted ways in, questions and answers are never
  printed (even with `LOG_TEXT=1`), and apps the AI builds never use it. Through LM
  Studio, LM Studio is also told not to store the conversation. CanUEven holds no
  Microsoft password, token or ID at any point.
- **A talk listens longer than a question, and only after your tap.** With "Open my talk" the
  glasses follow what you say for as long as you speak, two hours at most. The display says
  "Mic on" all that time. A double tap, the glasses' own menu, another app, a locked phone or
  five minutes of silence switch it off, and only another tap switches it on again. The sound
  goes to your speech-to-text in pieces of a few seconds and is written nowhere. The words are
  compared with your talk on the phone and forgotten; no model gets them. It hears the people
  near you too: tell them.
- **Captions and listening along hear the people around you, and only after your tap.** Each
  starts with a tap on a screen that says to ask the others first. The top line says "MIC ON"
  while the microphone is on: 30 minutes at most, and five without speech. A double tap, leaving
  the app or taking the glasses off switches it off. Captions send the parts with speech to your
  speech-to-text; the phone holds the text of the last ten minutes. Listening along sends nothing
  until you tap; until then the phone holds only the last 60 seconds of sound, in memory.
  CanUEven writes none of it to disk or to its log, and what others say never goes to a cloud
  model or a speech service on the internet. After a tap on "what did I miss?" your own model
  gets the text, and LM Studio keeps requests in its own log files.
- **Limits.** The recording of a question stops after 30 seconds (the bridge refuses longer
  ones), uploads
  over 2 MB are refused, and a question whose phone has gone away is cancelled at the
  model.

Also checked, by tracing every network connection the bridge opened while it answered
typed and spoken questions with LM Studio: it connected only to LM Studio on the same
machine. (At start it also asks the operating system which of the computer's addresses
faces the network, to build the phone's address. That lookup sends nothing.) The checks
(`npm test`) repeat this for typed and spoken questions and the app's screens, with
stand-ins for LM Studio and speech.

## What it cannot guarantee

- **The same-Wi-Fi route is not encrypted.** Phone and computer talk over plain HTTP, which is
  what Even's QR code mode is built for. Someone on the same Wi-Fi who can capture
  traffic could read questions and answers, and could copy the bridge key. Use a
  network you trust, or the "from anywhere" route, where the private network (Tailscale
  or a VPN) encrypts everything.
- **The Even app.** Audio and text pass through Even's app on the phone. Even's
  developer documentation does not say what the app itself records or sends to Even
  Realities. This project cannot see or control that.
- **The glasses' screen.** People nearby cannot read the display, but a phone screen
  showing the app page can be read over a shoulder.
- **The computer.** Anyone who can use your account on the computer can read
  `bridge/.env` and `bridge/.bridge-token`, and can use LM Studio. Lock the computer,
  and use disk encryption.
- **Downloads.** The first start downloads the app's parts from the npm registry (the
  versions are pinned in `bridge/package-lock.json`), a speech model from
  huggingface.co, and, if the computer has no Node.js, a copy from nodejs.org that is
  checked against Node.js's official checksum before it is used. All of it is kept
  inside the project folder. Two more downloads happen only when their owner asks for
  them in the app: the program that draws a window of its own (Electron, from GitHub),
  and a first chat model, which LM Studio fetches from its own catalogue.
- **Updates.** CanUEven looks for a new version only when its owner presses the button
  in Settings, never by itself. It then asks GitHub (`raw.githubusercontent.com` and
  `codeload.github.com`) for this project's public files and sends nothing else. A
  download is used only if it names the exact version it is, that version has a higher
  number than the one installed, and every file in it is the same as GitHub's own copy
  of that version, fetched separately. No address in a reply is followed. This is the
  trust of downloading the ZIP from the project page by hand: it rests on GitHub and on
  the project's account there, and it is not a signature. A downloaded version is put
  in place at the next start, never over the settings, keys, built apps, models or
  downloaded parts, and the replaced files are put back if anything fails. Only the
  app's own screen on the computer itself can start a check or a download.
- **What you kept, if someone has the bridge key.** Whoever holds the key can ask for what you
  kept, open your talks and ask about your papers, as they can ask any question. On plain Wi-Fi these travel
  unencrypted, like every answer. The files are not encrypted on the disk: that is the job of
  the computer's own disk encryption, and a backup can still hold what you deleted.
- **What a built app does inside its box.** The box stops an app from reaching anything
  outside itself. It does not make the app correct: a model can write an app that
  miscalculates or misleads. Don't rely on a built app for anything that matters
  without checking it.
- **A cloud service, if you choose one.** What OpenAI or Anthropic do with questions is
  set by their terms for API customers, not by this project.
- **LM Studio's own records.** LM Studio is a separate program. It writes the requests
  it receives to log files on the computer (the `server-logs` folder inside its
  `.lmstudio` folder): during testing, questions were found there in plain text, and
  some answers. Nothing in them leaves the computer, but they are kept until someone
  deletes them, so "nothing is kept" above is true of CanUEven and not of LM Studio.
  With Work IQ on, what Work IQ returned is in those files too: in a test with made-up
  answers, both the questions and the look-up results were found there in plain text.
- **Microsoft's Work IQ program**, if that way is chosen. It is Microsoft's software,
  fetched from the npm registry by `npx` each time a newer version is out, so this
  project does not fix which version runs. It holds the Microsoft sign-in, talks to
  Microsoft's service, and keeps its own files in a `.work-iq-cli` folder in your user
  folder. What it stores and sends is covered by Microsoft's terms, not by this
  project. CanUEven hands it the question, reads back the answer, and stops it when
  CanUEven itself quits.
- **What a model makes of Work IQ.** A model can answer a work question without looking
  it up, or misreport what came back. While Work IQ is on, every answer ends with
  `(from Work IQ)` or `(not from Work IQ)`. The first says a look-up happened, not that
  the summary is right; the second says the answer is the model's own and, for a work
  question, a guess.

## Before any company data is involved

Without Work IQ, the bridge only passes along what the wearer says and what a general
model answers. Switching Work IQ on brings company data into the answers. The app
enforces some of the conditions for that itself; the rest have to be arranged.

Enforced by the app while Work IQ is on:

1. **Encryption between computer and phone.** Answers go out only through the
   `https://` address or a private VPN such as Tailscale. No plain Wi-Fi. A VPN is
   recognised by the name of its connection, not by its address, and the phone's own
   address must not be on one of the computer's ordinary networks.
2. **A local model only.** The cloud option and Work IQ cannot be on together.
3. **Read-only.** Only the tool that asks is offered to the model.
4. **No logging by CanUEven**, whatever `LOG_TEXT` says.

To arrange before switching it on:

1. **Your company's agreement** to Work IQ for this use. If Work IQ already answers you
   in another app, Microsoft's program will most likely work here without anyone
   setting anything up. That shows it is possible, not that it is allowed: here the
   answers pass through a local model, LM Studio's log files and the Even app. For the
   LM Studio way, IT also has to do the tenant setup in [work-iq.md](work-iq.md); ask
   for the permission to ask questions only (`WorkIQAgent.Ask`), not the permission to
   act (`WorkIQ.Act`), so that sending mail or changing files is impossible even if
   every other safeguard failed.
2. **IT approval of the Even app and glasses** for company information, or use of
   Even's enterprise offering if it has one that fits. This is the one part of the
   path this project cannot inspect.
3. **LM Studio locked down.** "Serve on Local Network" off. For the LM Studio way,
   "Require Authentication" on as well, with the token saved in CanUEven's Settings.
   Decide what to do about LM Studio's log files (see above).
4. **One person, one bridge.** Work IQ acts with the permissions of the person who
   signed in to Microsoft on that computer. A shared computer signed in as one person would let everyone
   who reaches that bridge ask about that person's mail, files and meetings. Until the
   bridge has its own sign-in for each person, run a separate bridge per person, each
   with its own bridge key and its own Microsoft sign-in.
5. **The computer itself**: disk encryption and a screen lock. No public tunnel
   services in front of the bridge.
6. **A way to shut it off.** Unticking Work IQ in Settings stops it at once. Deleting
   `bridge/.bridge-token` and starting again invalidates every code handed out so far.

## A shared, hosted computer (the later goal)

One machine runs LM Studio, the bridge and the Work IQ connection, and phones reach it
over the internet. What that needs beyond the lists above:

- **A fixed, encrypted address** that only approved devices can reach: a company VPN
  or Tailscale name with `https://`, entered under **Away from this Wi-Fi** in Settings.
  Not an address open to the
  whole internet.
- **A sign-in for each person** in front of the bridge, tied to their own Microsoft
  account, so that each person only ever sees their own data ("One person, one bridge" above). The
  bridge does not have this yet; it must be built and reviewed before a shared machine
  holds anyone's company data.
- **The app installed on each phone** rather than loaded by QR code (Even's packaged
  app route), so it survives the phone locking.
- **An owner.** Someone who keeps the machine patched, watches who has access, and
  can revoke it.

## Reporting a problem

If you find a way around any of the guarantees above, stop using CanUEven with
anything sensitive and tell the person who set it up.
