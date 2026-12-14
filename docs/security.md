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
using your API key. Audio still never leaves the computer.

With Work IQ (off unless switched on in Settings, and never together with the cloud
option), step 4 gains a side trip: when the model decides a question is about the
wearer's work, LM Studio sends a look-up to Microsoft's Work IQ service, using the
Microsoft sign-in that LM Studio holds, and the model writes its answer from what comes
back. Step 5 then carries company information, so CanUEven sends it to another device
only over an encrypted connection. Details and setup: [work-iq.md](work-iq.md).

## What CanUEven guarantees

Each of these is checked by an automated test (`npm test` in `bridge`).

- **No access without the key.** Every address the bridge serves starts with
  `/k/<bridge key>/`. The key is 32 random characters, made on first start and kept in
  `bridge/.bridge-token` on the computer. Without it every request gets "not found",
  including requests from the computer itself, so a tunnel or proxy on the computer
  cannot open a side door.
- **No look-alike addresses.** Requests that name the computer by anything other than
  its network address, `localhost`, or a name you allowed are refused. This stops a web
  page elsewhere from reaching the bridge through the phone's or computer's browser.
- **No other website can call it.** The bridge sends no cross-site permission headers.
- **Home and Settings only on the computer itself.** The app's screens, the code for the
  phone, the settings, and the buttons that start LM Studio's server or the simulator
  are served only to the computer CanUEven runs on. A phone or another computer that
  has the key still gets "not found" for them. Changes are accepted only from the
  app's own screen: a request sent by another web page is refused.
- **The app's screen can't be turned against you.** It may load scripts and pictures
  only from the bridge itself, nothing from the internet. In the app's window, pages
  get no access to files or programs on the computer, the window can't be steered to
  another website (links open in the normal browser), and requests for the camera,
  microphone or location are refused.
- **Nothing leaves the computer by accident.** With LM Studio, the bridge refuses to
  start if the model or speech address is on the internet. Switching to a cloud model
  needs three things in Settings: choosing it, ticking the box that says questions will
  leave the computer, and a key that the service accepts. It refuses any cloud address
  that isn't encrypted.
- **Nothing is kept.** Questions, answers and sound live in memory only. They are not
  written to disk or to the log. (An app you ask the AI to build is the exception: the
  app and its description are saved in `bridge/apps/` until you delete it.) The log line for a question holds its length and
  timing, not its words. The conversation is forgotten after 10 idle minutes, and when
  the app closes.
- **API keys stay put.** A cloud API key is saved only in `bridge/.env` on the computer
  (on a Mac or Linux, readable only by your user account). The app never shows it
  again, only its last four characters. It is never sent to the phone and never written
  to the log. Git ignores the file.
- **Apps the AI builds are boxed in.** An app is code the model wrote, so it is treated
  as untrusted. It is shown only on the computer CanUEven runs on, inside a frame that
  may run scripts and nothing else. The browser enforces that it cannot open any
  connection (no web requests, no pictures or scripts from elsewhere, no pop-ups, no
  leaving for another website), cannot read files, cookies or saved data, and cannot see
  or touch the screen around it. Its address is a throwaway ticket, not the bridge key,
  so the key is never within its reach. Apps cannot be listed, built, opened or deleted
  from the phone or the network.
- **Work IQ stays inside its rules.** It is off unless switched on with a tick that
  says the company allows it. It cannot be on together with a cloud service, or with an
  LM Studio on another computer. The model is offered only the tool that asks; the Work
  IQ tools that create, change, delete or send cannot be offered, and a question is
  stopped if LM Studio reports the use of any tool that is not on the list. While it is
  on, a device on plain Wi-Fi gets no answers, Home offers only the encrypted ways in,
  questions and answers are never printed (even with `LOG_TEXT=1`), LM Studio is told
  not to store the conversation, and apps the AI builds never use it. CanUEven holds no
  Microsoft password, token or ID at any point.
- **Limits.** Recordings stop after 30 seconds, uploads over 2 MB are refused, and a
  question whose phone has gone away is cancelled at the model.

Also checked, by tracing every network connection the bridge opened while it answered
typed and spoken questions with LM Studio: it connected only to LM Studio on the same
machine. (At start it also asks the operating system which of the computer's addresses
faces the network, to build the phone's address. That lookup sends nothing.)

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
  versions are pinned in `bridge/package-lock.json`), the program that draws the window
  (Electron) from GitHub, a speech model from huggingface.co, and, if the computer has
  no Node.js, a copy from nodejs.org that is checked against Node.js's official
  checksum before it is used. All of it is kept inside the project folder.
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
  With Work IQ on, what Work IQ returned may be in those files too.
- **What a model makes of Work IQ.** A model can answer a work question without looking
  it up, or misreport what came back. An answer that used Work IQ ends with
  `(from Work IQ)`; that line says a look-up happened, not that the summary is right.

## Before any company data is involved

Without Work IQ, the bridge only passes along what the wearer says and what a general
model answers. Switching Work IQ on brings company data into the answers. The app
enforces some of the conditions for that itself; the rest have to be arranged.

Enforced by the app while Work IQ is on:

1. **Encryption between computer and phone.** Answers go out only through the
   `https://` address or a private VPN such as Tailscale. No plain Wi-Fi.
2. **A local model only.** The cloud option and Work IQ cannot be on together.
3. **Read-only.** Only the tool that asks is offered to the model.
4. **No logging by CanUEven**, whatever `LOG_TEXT` says.

To arrange before switching it on:

1. **IT approval** of Work IQ for this use, and the tenant setup in
   [work-iq.md](work-iq.md). Ask for the permission to ask questions only
   (`WorkIQAgent.Ask`), not the permission to act (`WorkIQ.Act`), so that sending mail
   or changing files is impossible even if every other safeguard failed.
2. **IT approval of the Even app and glasses** for company information, or use of
   Even's enterprise offering if it has one that fits. This is the one part of the
   path this project cannot inspect.
3. **LM Studio locked down.** "Serve on Local Network" off and "Require Authentication"
   on, with the token saved in CanUEven's Settings. Decide what to do about LM Studio's
   log files (see above).
4. **One person, one bridge.** Work IQ acts with the permissions of the person who
   signed in to LM Studio. A shared computer signed in as one person would let everyone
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
