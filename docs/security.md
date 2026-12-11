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

## Before any company data is involved

Today the bridge only passes along what the wearer says and what a general model
answers. Connecting it to company data, such as Microsoft 365 through Work IQ, changes
the stakes. Have these in place first:

1. **IT approval of the Even app and glasses** for company information, or use of
   Even's enterprise offering if it has one that fits. This is the one part of the
   path this project cannot inspect.
2. **Encryption on every hop.** Use the "from anywhere" route with an `https://`
   address on a private network (Tailscale or the company VPN), or a company
   certificate. No plain Wi-Fi mode, and no public tunnel services.
3. **A local model only.** Keep the cloud option off on any computer that can reach company
   data, unless the company has an agreement with that provider that covers it.
4. **LM Studio locked down.** "Serve on Local Network" off, and "Require
   Authentication" on, with the token in `LLM_API_KEY`.
5. **One person, one bridge.** Work IQ acts with the permissions of the person who
   signed in. A shared computer signed in as one person would let everyone who reaches that
   bridge ask about that person's mail, files and meetings. Until the bridge has its
   own sign-in for each person, run a separate bridge per person, each with its own
   bridge key and its own Microsoft sign-in.
6. **Read-only to start with.** Give Work IQ only the permissions to answer questions,
   not to act (send mail, change files).
7. **Logging stays off** (`LOG_TEXT` not set), and the computer has disk encryption and a
   screen lock.
8. **A way to shut it off.** Deleting `bridge/.bridge-token` and starting again
   invalidates every code handed out so far.

## A shared, hosted computer (the later goal)

One machine runs LM Studio, the bridge and the Work IQ connection, and phones reach it
over the internet. What that needs beyond the list above:

- **A fixed, encrypted address** that only approved devices can reach: a company VPN
  or Tailscale name with `https://`, entered under **Away from this Wi-Fi** in Settings.
  Not an address open to the
  whole internet.
- **A sign-in for each person** in front of the bridge, tied to their own Microsoft
  account, so that each person only ever sees their own data (point 5 above). The
  bridge does not have this yet; it must be built and reviewed before a shared machine
  holds anyone's company data.
- **The app installed on each phone** rather than loaded by QR code (Even's packaged
  app route), so it survives the phone locking.
- **An owner.** Someone who keeps the machine patched, watches who has access, and
  can revoke it.

## Reporting a problem

If you find a way around any of the guarantees above, stop using CanUEven with
anything sensitive and tell the person who set it up.
