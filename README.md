# CanUEven

Ask a question through **Even Realities G2** glasses and get the answer from an AI model
running on **your own computer** in LM Studio. Nothing goes to an internet AI service
unless you switch that on yourself.

[![Download the CanUEven video tutorial, 4 minutes 31 seconds](docs/walkthrough.svg)][walkthrough]

**[Download the walkthrough (MP4, 17 MB)][walkthrough]** · [English captions (SRT)][captions]

See how to pair your phone, ask a question and build a tip calculator. The video
shows the development version with simulated glasses, voice input and AI replies.

[walkthrough]: https://raw.githubusercontent.com/MNabikhel/CanUEven/f2bafcb3be7868a8f3f1aea507d980cdfc68318d/CanUEven-Walkthrough.mp4
[captions]: https://raw.githubusercontent.com/MNabikhel/CanUEven/f2bafcb3be7868a8f3f1aea507d980cdfc68318d/CanUEven-Walkthrough.srt

Tap the touchpad on the glasses, ask in English or Mandarin, tap again. The answer
appears on the display.

You need a Mac or Windows PC that can run LM Studio, Even Realities G2 glasses, and a
phone with the Even app. **Not yet tried on real glasses:** it was tested with Even's
simulator on Linux; see [What was tested, and what was not](#what-was-tested-and-what-was-not).
The Even app on the phone carries the questions and answers, and what it sends to Even
Realities is not documented: see [Privacy and security](#privacy-and-security).

![The CanUEven app on the computer: what is running, and the code the phone scans](docs/app-home.png)

## Contents

- [How it works](#how-it-works)
- [Set it up, step by step](#set-it-up-step-by-step)
- [The app's screens](#the-apps-screens)
- [Tools on the glasses](#tools-on-the-glasses)
- [Apps the AI builds](#apps-the-ai-builds)
- [When the phone is not on the same Wi-Fi](#when-the-phone-is-not-on-the-same-wi-fi)
- [English and Mandarin](#english-and-mandarin)
- [Use ChatGPT or Claude instead (cloud)](#use-chatgpt-or-claude-instead-cloud)
- [Work IQ: questions about your own work](#work-iq-questions-about-your-own-work)
- [Updating CanUEven](#updating-canueven)
- [Where everything is kept](#where-everything-is-kept)
- [If something doesn't work](#if-something-doesnt-work)
- [Privacy and security](#privacy-and-security)
- [What was tested, and what was not](#what-was-tested-and-what-was-not)
- [What comes next](#what-comes-next)
- [For developers](#for-developers)

## How it works

The glasses have a microphone, a display and a touchpad, but no AI of their own. The
Even app on the phone links them to the outside world. CanUEven runs on your computer
and gives the Even app a page to open; through that page the glasses reach the model in
LM Studio.

```mermaid
flowchart LR
  G["G2 glasses<br/>microphone, display, touchpad"]
  P["Even app on the phone<br/>shows the CanUEven page"]
  subgraph PC["Your computer (Mac or Windows)"]
    B["Bridge<br/>checks the key, keeps nothing"]
    W["CanUEven screens<br/>Home, Try it, Apps, Settings"]
    S["Speech-to-text<br/>Whisper, on this computer"]
    L["LM Studio<br/>the AI model"]
  end
  C["OpenAI or Anthropic<br/>only if you choose it in Settings"]
  M["Work IQ (Microsoft 365)<br/>only if you switch it on"]
  G <-- "Bluetooth" --> P
  P <-- "Wi-Fi or VPN,<br/>with a secret key" --> B
  B --> S
  B --> L
  B --- W
  B -. "optional,<br/>off by default" .-> C
  L -. "optional,<br/>off by default" .-> M
```

| Part | Runs on | What it does |
| --- | --- | --- |
| G2 glasses | The wearer | Record the question, show the answer. |
| Even app | The phone | Connects to the glasses over Bluetooth. Opens the CanUEven page when it scans the code, and passes sound and text between the glasses and the computer. |
| CanUEven screens | Your computer, in the web browser | The app you see. **Home** shows what is running and the code for the phone, **Try it** asks a question without glasses, **Apps** holds the small apps the AI builds for you, **Settings** changes the model, language and connection. |
| Bridge | Your computer, inside CanUEven | A small web server (port 8787). It hands the page to the phone, checks the secret key on every request, and carries the question to the model and the answer back. It stores nothing. |
| Speech-to-text | Your computer, inside CanUEven | Turns the recording into text with a Whisper model. English and Mandarin. |
| LM Studio | The same computer | Runs the AI model. CanUEven talks to it at `127.0.0.1:1234`, so LM Studio never has to be reachable from the network. |
| Cloud model | The internet | Optional. Used only if you pick ChatGPT or Claude in Settings and add your own API key. |
| Work IQ | Microsoft 365 | Optional. Lets the model look up questions about your own work. Off unless you switch it on: see [Work IQ](#work-iq-questions-about-your-own-work). |

What happens when you ask a question:

```mermaid
sequenceDiagram
  participant G as G2 glasses
  participant P as Even app on the phone
  participant B as CanUEven on the computer
  participant L as LM Studio on the computer
  G->>P: Tap, then your voice (Bluetooth)
  G->>P: Tap again to send
  P->>B: The recording (Wi-Fi or VPN, with the key)
  Note over B: Speech becomes text here.<br/>The sound never leaves the computer.
  B->>L: The question as text
  L-->>B: The answer
  B-->>P: Question and answer as text
  P-->>G: Shown on the display
  Note over B: CanUEven saves and logs nothing.
```

## Set it up, step by step

Steps 1 to 3 are on the computer and need no glasses, and so does the
[ten-minute check](#check-it-before-the-glasses-ten-minutes) after them. Steps 4 to 6
are for the person who owns the glasses.

**You need**

- A Mac or a Windows PC that can run LM Studio.
- For spoken questions: a Mac with Apple silicon, or a Windows PC. On a Mac with an
  Intel chip typed questions work, but spoken ones need a speech-to-text program of
  your own on the same computer (`STT_URL` or `STT_CMD` in `bridge/.env.example`).
- About 1.5 GB of free disk space for CanUEven, plus room for a model in LM Studio.
- An internet connection for the first start. After that it works without one.
- For steps 4 to 6: G2 glasses, and a phone with the Even app.
- On a company computer: read [On a company computer](#on-a-company-computer) before Step 3.

### Step 1. Install LM Studio (once)

Install LM Studio from [lmstudio.ai](https://lmstudio.ai) and open it once. Already
have it? Then this step is done. Nothing has to be set up inside LM Studio: CanUEven
looks after it.

| In LM Studio | Who does it |
| --- | --- |
| Starting its server | CanUEven, at every start |
| An API token | Not needed, and there is nothing to fill in. LM Studio asks for one only when **Require Authentication** was switched on in it; Settings then says so and shows where the token goes. |
| A chat model | If LM Studio has one, it is used. If it has none, Home offers one that suits the computer's memory: press the button and LM Studio downloads it from its own catalogue (4 to 8 GB). |
| Loading the model | CanUEven, with room for 16,384 tokens (pieces of words; enough for long answers and for the apps the AI builds). If LM Studio puts the model away while the glasses are connected, CanUEven brings it back. |
| The model's thinking | Left out where the model allows it, so answers come several times sooner. **Settings** switches it on. |

**Any chat model in LM Studio works.** CanUEven contains no model. The one it offers
when LM Studio is empty is Gemma 4, in the size that fits the computer; you can just as
well download another in LM Studio's Discover tab and choose it in CanUEven's Settings.
For Mandarin, pick one that handles Chinese well, such as Qwen.

In LM Studio's server settings, leave **Serve on Local Network** switched **off**.
CanUEven talks to LM Studio on the same computer, so nothing else needs to reach it.

Using an OpenAI or Anthropic key instead of a local model? Skip this step. After
Step 3, open **Settings**, choose the service and paste the key. See
[Use ChatGPT or Claude instead](#use-chatgpt-or-claude-instead-cloud) for what that sends over the internet.

### Step 2. Download CanUEven (once)

On [this project's GitHub page](https://github.com/MNabikhel/CanUEven) choose the green
**Code** button, then **Download ZIP**, and unzip it where you want to keep it, for
example in Downloads. The download is about 1.7 MB: it holds the app only, no model.
Everything CanUEven downloads or saves later stays inside that folder.

### Step 3. Start CanUEven

Double-click the start file in the project folder:

| Computer | File |
| --- | --- |
| Mac | `mac-start.command` |
| Windows | `windows-start.bat` |

A small start window lists what it checks, then CanUEven opens in your web browser.
Leave the start window open while you use CanUEven: closing it stops the app.

**Each start checks what is already on the computer and downloads only what is missing.**
The first start takes a few minutes; later starts take a few seconds and download nothing.

| What it needs | How it checks | If it is missing |
| --- | --- | --- |
| Node.js, which runs the app | Looks for Node.js 20.17 or newer on the computer, then for a private copy in the project folder | Fetches a private copy into the project folder (35 to 50 MB) and checks it against Node.js's official checksum. Nothing is installed on the computer. |
| The app's parts | Looks for them in `bridge/node_modules` | Downloads them once |
| The speech model | Looks in `bridge/models` | Downloads it once (about 77 MB) |
| LM Studio's server | Asks it | Starts it. If that fails, Home shows a **Start LM Studio's server** button and says what to do. |
| A model in LM Studio | Asks LM Studio | Uses the one that is in memory, or loads the first one that fits the computer's memory. If LM Studio has none, Home offers to download one. Choose another in **Settings**. |

When the Home screen says **Ready for the glasses**, the computer side is done. You can
try it straight away: open **Try it**, type a question, press **Ask**. At the first
start Home may say **Getting the speech model** for a few minutes; typed questions
already work, and the start window says when the speech model is ready.

<details>
<summary><b>First start on a Mac</b></summary>

- macOS may refuse to open `mac-start.command` because it was downloaded. Press
  **Done** (or **OK**), then open **System Settings**, **Privacy & Security**, scroll
  down and choose **Open Anyway** next to `mac-start.command`, then double-click the
  file again. On macOS 14 and earlier you can instead right-click the file and choose
  **Open**. On a work computer **Open Anyway** may be missing or switched off; then ask
  whoever looks after the computer, and do not try another way round it.
- If macOS asks whether **Terminal** may access files in your **Downloads** folder,
  choose **Allow**: the start file runs from that folder. If you chose **Don't Allow**,
  open **System Settings**, **Privacy & Security**, **Files and Folders**, and under
  **Terminal** switch on **Downloads Folder**. Or move the CanUEven folder somewhere
  else, such as your home folder, and start it from there.
- If double-clicking opens the file in a text editor, open Terminal, type `bash ` (with
  the space), drag the file into the Terminal window, and press Return.
- If macOS asks whether **node** (or, with the window of its own, perhaps **Electron**)
  may accept incoming connections, allow it. That is the program that runs CanUEven; the
  phone can't reach the computer without this.

</details>

<details>
<summary><b>First start on Windows</b></summary>

- Windows may show "Windows protected your PC" for `windows-start.bat`. Choose
  **More info**, then **Run anyway**.
- Windows Firewall asks whether **Node.js** may accept connections (with the window of
  its own, it may name **Electron** instead). Allow it for **Private** networks, and make
  sure your Wi-Fi is set to Private in Windows network settings. That is the program
  that runs CanUEven; the phone can't reach the PC without this. The screens on the PC
  itself work either way.

</details>

### On a company computer

Company computers often block programs that are downloaded from the internet. CanUEven
does not try to get around a block. It says what was blocked and carries on with what
is allowed.

- **What the first start downloads:** Node.js if the computer has none, the app's
  parts from the npm registry, and the speech model. No other program is fetched or
  started unless you ask for it in the app.
- **Where the downloads come from**, for IT: the npm registry (the app's parts),
  huggingface.co (the speech model) and nodejs.org (only if the computer has no
  Node.js). Only when you ask for them in the app: GitHub (the window of its own, and
  updates), LM Studio's own catalogue (a first model) and the npm registry again
  (Microsoft's Work IQ program, if you switch Work IQ on). These sites can hand a
  download on to their own download servers, so this list is a starting point for IT,
  not a complete firewall list.
- **The window program (Electron) is not among them.** Earlier versions fetched it at
  the first start, and company computers often blocked it. From 0.5.0 it is fetched
  only if you switch it on: see [A window of its own](#a-window-of-its-own-optional).
- **Parts can still be blocked:** LM Studio itself, the speech model and Even's
  simulator. Home shows what is missing.
- **Whether you may run it there is for your company's rules to say.** A blocked
  download is usually recorded, and a private computer avoids the question.

### A window of its own (optional)

CanUEven opens in your web browser. It can open in a window of its own instead, with
the same screens. That window is drawn by a program called Electron (about 100 MB),
which is not part of CanUEven until you ask for it: a new copy downloads nothing of
it, starts nothing of it and says nothing about it.

To use the window, open **Settings**, tick the box under **Where CanUEven opens**,
save, and start CanUEven again. That start fetches the program into the project folder
and opens the window. With the window you can close the start window; the app runs
until you close its own window.

If the computer does not allow the program, the start window says so in one line with
the reason, CanUEven opens in the browser as before, and the download is not tried
again at every start. The reason is kept in `bridge/window-not-available.txt` and shown
in Settings; ticking the box and saving again is how to ask for another try.

The window needs at least version 22.12 of Node.js, newer than the rest of CanUEven. If
the computer's own Node.js is older, the start window and Settings say so and to install
the current LTS version from nodejs.org, CanUEven opens in the browser, and the next
start tries again.

Updating from 0.4.0 or earlier, where the window opened by itself? From 0.5.0 it opens
only when the box is ticked. The program is still in the folder, so ticking the box
downloads nothing.

### Check it before the glasses (ten minutes)

These four checks need no glasses and no Even app. Do them in this order on the
computer that will be used; each one adds one part, so the first that fails tells you
where the problem is.

| Check | How | What it proves |
| --- | --- | --- |
| 1. The app | **Home** says **Ready for the glasses**, with a tick at Model and at Speech-to-text. | The download, LM Studio's server, a model and the speech model are in place. |
| 2. The model | Open **Try it**, type `What is the capital of France?`, press **Ask**. | The model answers, and how long it takes on this computer. |
| 3. The voice | On **Try it**, press **Open the simulator**. Press **Click**, ask out loud, press **Click** again. | The microphone, speech-to-text and the glasses display work together. If Mandarin will be used, ask once in Mandarin. |
| 4. The phone | Put the phone on the same Wi-Fi. Scan the code on **Home** with the phone's **camera**, open the link, and type a question on the page. | The phone can reach the computer through the Wi-Fi and the firewall. **Home** shows the phone as connected. |

If check 4 fails and the first three pass, the cause is the network, not the app: see
the first-start notes in [Step 3](#step-3-start-canueven) and [Same Wi-Fi](#same-wi-fi).
When all four pass, what is left for the glasses is steps 4 to 6.

### Step 4. Prepare the phone (once)

1. In any web browser, sign in at [hub.evenrealities.com](https://hub.evenrealities.com)
   with the same account the Even app on the phone uses. This switches on Even's
   developer mode for that account.
2. Close the Even app fully and open it again. A **Scan QR** button now appears at the
   top right of the **Even Hub** tab.
3. When the Even app asks for the microphone, allow it. On an iPhone, also allow it to
   find devices on the local network.

### Step 5. Connect the glasses

1. Put the phone on the same Wi-Fi as the computer.
   (Not possible? See [When the phone is not on the same Wi-Fi](#when-the-phone-is-not-on-the-same-wi-fi).)
2. In the Even app, open the **Even Hub** tab and tap **Scan QR**.
3. Scan the code on CanUEven's **Home** screen. The glasses show
   `Local AI ready. Tap to talk.`, and Home shows the phone as connected.

### Step 6. Ask something

| On the glasses | What happens |
| --- | --- |
| Tap the touchpad | Starts listening |
| Tap again | Sends the question. The answer appears. |
| Swipe | Scrolls a long answer |
| Double tap | Leaves the app. The glasses ask first. A recording under way is stopped and not sent. In Even's simulator there is nothing to go back to, so the display says the app was closed, and one click opens it again. |

### Every day after that

Double-click the start file and scan the code. LM Studio does not have to be opened
first: CanUEven starts its server and loads the model. Leave the start window open
while the glasses are in use; closing it stops the answers.

The code uses Even's developer mode, so the app on the glasses stops when the phone
locks or the Even app goes to the background. Scan the code again to bring it back. A
question you were still speaking then is stopped and not sent.

## The app's screens

**Home** shows whether the model, speech-to-text and the phone are ready, and the code
for the phone. If something is missing it says what, with a button where one helps.

**Try it** answers a typed question and shows what the glasses would show. It can also
open Even's simulator: virtual glasses in a window that listen through the computer's
microphone, for trying speech without the real glasses.

| Try it | Even's simulator |
| --- | --- |
| ![The Try it screen with a question and its answer](docs/app-try.png) | ![The simulator: the phone page on the left, the glasses display on the right](docs/simulator.png) |

**Apps** is where the AI builds small apps and games for you: see
[Apps the AI builds](#apps-the-ai-builds).

**Settings** changes things while the app runs. Only **Where CanUEven opens** waits for
the next start.

![The Settings screen](docs/app-settings.png)

| Setting | Choices |
| --- | --- |
| Where the answers come from | LM Studio on this computer (private), ChatGPT, or Claude |
| Model | Any chat model downloaded in LM Studio. Choosing one loads it. |
| What CanUEven looks after in LM Studio | Three lines that say how things stand: the server, the API token and the model in memory, each with a button when something can be done. The field for an API token appears only when LM Studio asks for one (**Require Authentication** is on in it, which Work IQ through LM Studio needs). |
| Work IQ | Lets questions use your own work information in Microsoft 365, through Microsoft's Work IQ program or through LM Studio. Off unless you switch it on. |
| The questions are spoken in | English or Mandarin, English only, Mandarin only |
| Write Chinese in | Simplified or Traditional characters, for what was heard and for the answer. Shown when Mandarin may be heard. |
| Let the model think before it answers | Off: a model that can think answers straight away, several times sooner, unless the model cannot switch its thinking off. On: it reasons first, which can help with hard questions. |
| Show the model's thinking | Shows a thinking model's reasoning on the glasses while it works, then wipes it and leaves only the answer |
| Away from this Wi-Fi | An encrypted address for reaching the computer from anywhere |
| Where CanUEven opens | The web browser, or a window of its own: see [A window of its own](#a-window-of-its-own-optional) |
| Updates | Shows the version you have, and looks for a newer one when you press the button: see [Updating CanUEven](#updating-canueven) |

## Tools on the glasses

Some things are better as a tool than as an answer. Ask for one like any question, and it
opens on the display:

| Tool | Say, for example | On the glasses |
| --- | --- | --- |
| Timer | "Set a timer for five minutes", "Remind me in 20 minutes to check the oven", "五分钟计时" | Tap to pause or go on. Swipe up for one more minute. |
| Checklist | "Make a packing list for a weekend at the beach", "Shopping list: milk, eggs and bread", "做一个去海边的行李清单" | Swipe to move, tap to tick. "Add butter to my list" adds a line, "Show my list" brings it back. |
| Quiz | "Quiz me on the solar system", "考考我太阳系的知识" | Swipe to choose, tap to answer. The score comes at the end. |

- **A double tap closes the tool.** The next tap asks a question again. A timer runs on
  meanwhile, and the first screen shows how much is left ("How much time is left on the
  timer?" and "Stop the timer" work too). When the time is up, the display says so. The
  glasses have no speaker, so there is no sound.
- **On the phone** the same tool has the buttons **Up**, **Tap**, **Down** and **Close**.
- **The AI only writes the words** of a list or a quiz, and it can be wrong. A timer, or a
  list whose lines you say yourself, does not need the AI at all.
- **Nothing is kept.** A list or timer is gone when the app on the glasses closes, which
  also happens when the phone locks: do not rely on the timer for anything that matters.

## Apps the AI builds

Describe a small app or game in plain words and the model writes it: "a ping pong game
for two players", "a tip calculator", "a timer for 25-minute work sessions".

![The Apps screen with a ping pong game the model wrote](docs/app-apps.png)

*A ping pong game written by Qwen2.5 Coder 7B in LM Studio, from "a ping pong game for two
players". It plays, but it forgets the score after each point: expect small flaws like
this from a model of that size.*

| To | Do this |
| --- | --- |
| Build one on the computer | Open **Apps**, type what you want, press **Build it**. It opens by itself when it is done. |
| Build one from the glasses | Say it: "create a ping pong game", or in Mandarin "做一个乒乓球游戏". Start with *create*, *make* or *build*, and name an *app*, *game* or *tool*. The glasses confirm, and the app turns up under **Apps** on the computer. Most sentences that only mention one, such as "make a list of good games", get an answer instead. |
| Change one | Open it and type what should be different, for example "make the ball faster". One change at a time: ask for the next one when it is done. |
| Undo a change | **Undo the last change**, under the app, brings back the version from before the most recent change. |
| Fix one | Before an app is shown, CanUEven reads its code for slips such as a missing bracket, something loaded from the internet or a button that does nothing (it does not run it) and has the model correct them once. If an app still fails when it is opened, the screen says so and offers **Ask the AI to fix it**, which sends the error back to the model. |
| Remove one | **Delete**, in the list, then **Delete** again to say yes (**Keep it** leaves the app as it is). An app that could not be built goes at once with **Remove**. |

What to expect:

- **It runs on the computer.** An app is one page that opens inside CanUEven's Apps screen.
  It does not run on the glasses themselves; for a timer, a checklist or a quiz there,
  see [Tools on the glasses](#tools-on-the-glasses).
- **The model matters a lot.** Writing a working game is much harder than answering a
  question. Use a model made for writing code, about 7B or larger (for example Qwen2.5
  Coder 7B), or a cloud model. Models of 1B to 2B usually produce something broken.
- **The model gets room by itself.** CanUEven loads the model with room for 16,384
  tokens; with LM Studio's usual 4,096, bigger apps and changes get cut off part-way.
  A model that is in memory with less is loaded again with that room before the first
  app is built. `LLM_CONTEXT` in `bridge/.env` changes the number.
- **It takes a minute or two** on a recent Mac or a PC with a graphics chip. On a
  computer without one it can take ten minutes or more. The Apps screen shows how far
  the model is, whether a build waits its turn behind another one, and after a minute how
  long it has taken. You can keep using the glasses meanwhile.

What an app can and cannot do:

- An app runs in a locked box. It **cannot use the internet or the network at all**, and
  it cannot see your files, your settings, the bridge key, or the rest of the CanUEven
  window. It only knows what you type or click inside it.
- Apps, and the descriptions they were built from, are saved in `bridge/apps/` until you
  delete them. This is the one place CanUEven keeps something you asked for.
- With a cloud model, the description goes to that company like any question, and so
  does the app's code when you ask for a change.

## When the phone is not on the same Wi-Fi

Home offers every way it finds for the phone to reach the computer, and makes a code
for the one you pick.

### Same Wi-Fi

The default, with nothing to set up.

- Office and guest Wi-Fi often stop devices from reaching each other. If the phone
  can't connect, use a home network, or the phone's hotspot with the computer joined to it.
- The connection is not encrypted on that Wi-Fi. Use a network you trust.

### From anywhere

The phone can be on any internet connection while the computer stays at home or in the
office. This needs a private network between the two. The steps use Tailscale, which is
free for personal use; a company VPN that the phone can join works the same way.

1. Install Tailscale on the computer and on the phone, sign in to the same Tailscale
   account on both, and switch it on.
2. Start CanUEven. Home now also offers **From anywhere, with the VPN on**. Pick it and
   scan its code. Tailscale encrypts everything between the phone and the computer.

<details>
<summary>An <code>https://</code> address as well (needed later for an app installed on the phone)</summary>

1. In Tailscale's admin console, on the DNS page, switch on **MagicDNS** and
   **HTTPS Certificates**. This publishes the computer's Tailscale name (not its
   contents) in a public certificate list.
2. On the computer run `tailscale serve --bg 8787`. It prints an address such as
   `https://my-pc.tail1234.ts.net`, which only your own Tailscale devices can open.
3. In CanUEven, open **Settings**, paste the address under **Away from this Wi-Fi**, and
   save. Home now offers **From anywhere** first.

To stop sharing: `tailscale serve reset`.

</details>

Do not use a public tunnel service (ngrok, Cloudflare Tunnel, Tailscale Funnel and the
like). Those put the bridge on the open internet, and most can read the traffic.

On a company computer or phone, ask IT before installing a VPN.

## English and Mandarin

By default CanUEven listens for English or Mandarin and works out which one each
question is in. The answer comes back in the language of the question.

- Chinese is written in Simplified characters unless you choose Traditional in Settings,
  both what was heard and the model's answer.
- If only one language is ever spoken, choose it in Settings; recognition is a little
  more reliable.
- The quality of Chinese answers depends on the model in LM Studio. Qwen models handle
  Chinese well.
- Speech is always turned into text on the computer, also when a cloud model is in use.

## Use ChatGPT or Claude instead (cloud)

CanUEven can ask OpenAI's models (ChatGPT) or Anthropic's Claude instead of LM Studio,
with your own API key.

> **This is a cloud option.** Every question asked on the glasses, and every answer, is
> sent to that company over the internet. Do not use it for company or confidential
> information unless your company has approved that. Sound is never sent: speech is
> still turned into text on the computer.

1. Get an API key: [platform.openai.com/api-keys](https://platform.openai.com/api-keys)
   for OpenAI, or [platform.claude.com/keys/api-keys](https://platform.claude.com/keys/api-keys)
   for Anthropic. A key is separate from a ChatGPT or Claude subscription, and usage is
   billed to the account that owns it.
2. In **Settings**, choose **ChatGPT (OpenAI)** or **Claude (Anthropic)** and paste
   the key. It is checked with the company straight away (or press **Check the key**),
   and the **Model** list then shows the models that key can use. Leave it on **The
   usual one** if you are unsure.
3. Tick the box that confirms you understand questions will leave the computer, and
   save.
4. The app now shows **Cloud model in use**, and the glasses show `Cloud AI ready.`

Checking a key only asks the company for its list of models. No question is sent, and
nothing is saved until you press **Save settings**.

The key is saved only in `bridge/.env` on this computer. The app never shows it again
and never sends it to the phone. To go back, choose **LM Studio on this computer** in
Settings. A saved key alone changes nothing.

## Work IQ: questions about your own work

Work IQ is Microsoft's service that answers from a person's own work in Microsoft 365:
mail, calendar, meetings, files and chats. With it switched on, "When is my next
meeting?" asked on the glasses can be looked up there. It is **off** unless you switch
it on, and it needs your company's go-ahead first.

> **Built, but no real work question has been answered through it yet.** That needs a
> company's Microsoft 365 and a sign-in. It was tested against Microsoft's real Work IQ
> program up to the sign-in, and against stand-ins beyond that. The full steps are in
> [docs/work-iq.md](docs/work-iq.md).

There are two ways to reach it, chosen in Settings. In both, the model runs on your
computer and CanUEven never holds a Microsoft password or token.

**The quick way: Microsoft's Work IQ program.** This is the program Microsoft publishes
for GitHub Copilot and other AI apps. If Work IQ already answers you in GitHub Copilot,
your company has it switched on, and this will most likely work without anyone setting
anything up. The second line below tells you within a minute:

1. In a terminal on the computer, run these two lines. The first accepts Microsoft's
   licence terms for the program: read them first at https://github.com/microsoft/work-iq;
   accepting them is your decision, or your company's, and CanUEven never does it for
   you. The second signs you in the first time and prints an answer.

   ```
   npx -y @microsoft/workiq accept-eula
   npx -y @microsoft/workiq ask -q "When is my next meeting?"
   ```

   A terminal is the Terminal app on a Mac, and Command Prompt on Windows. If it does
   not know `npx`, the computer has no Node.js of its own (the copy CanUEven fetched
   works only inside its start window): install the LTS version from nodejs.org. On a
   company computer that may be IT's to do.

2. In CanUEven's **Settings**, tick **Let questions use Work IQ**, confirm, leave
   **Microsoft's Work IQ program on this computer** chosen, and save. CanUEven starts
   the program and says what is missing if it cannot be used.
3. Open **Try it** and ask "When is my next meeting?". This check stays on the computer:
   no phone or glasses are needed.
4. For the glasses, set up the encrypted connection ([From anywhere](#from-anywhere))
   and scan the code on Home again.

![The Work IQ box in Settings, with what switching it on means](docs/app-workiq.png)

**The other way: through LM Studio.** Work IQ is added to LM Studio's `mcp.json` and you
sign in to Microsoft there. It needs an app registration from IT, two switches in LM
Studio's Server Settings and an LM Studio API token:
[docs/work-iq.md](docs/work-iq.md#the-other-way-through-lm-studio).

What CanUEven enforces while it is on:

- **Only with the model on your computer.** Never together with ChatGPT or Claude:
  choosing one switches Work IQ off.
- **Read-only.** The model gets one tool, for asking. The tools that send mail or change
  files cannot be offered. With Microsoft's program, only the question is passed on, at
  most two look-ups are made for one question, and the program's licence terms are never
  accepted for you.
- **Encrypted, or not at all.** A phone on plain Wi-Fi gets no answers, only a line
  saying why. Home, `npm run qr` and `npm run url` offer only the encrypted ways in, and
  Home says so when a phone came in over plain Wi-Fi.
- **Marked.** While Work IQ is on, every answer ends with `(from Work IQ)` if it was
  looked up, or `(not from Work IQ)` if the model answered on its own. Only CanUEven
  writes that line.
- **Not kept by CanUEven**, and never printed in its output. Apps the AI builds never
  use it.

What it cannot control: LM Studio writes the requests it receives to its own log files
on the computer. In testing, both the questions and what the look-up returned were found
there in plain text. Answers still pass through the Even app on the phone. Microsoft's
program is Microsoft's software and keeps its own sign-in. And a model can misreport
what Work IQ returned: check anything that matters in Outlook or Teams.

## Updating CanUEven

From version 0.4.0 on, CanUEven is updated from its own Settings screen. The version
you have is shown at the bottom left of the app.

1. Open **Settings** and scroll to **Updates**.
2. Press **Check for a new version**. If there is one, press **Download version ...**.
   It takes about a minute.
3. Close CanUEven and start it again the way you always do. The start window says
   `Update: version ... is installed`, and the app opens as usual. If it says
   `Update: a new version is waiting` instead, CanUEven was still running, or another
   program is using its port (the start window then says so): close it, CanUEven's start
   window too, and start CanUEven again.

[CHANGELOG.md](CHANGELOG.md) lists what changed in each version.

How an update is handled:

- **Only when you ask.** CanUEven never looks for a new version by itself. Pressing the
  button asks GitHub, where this project is kept, for the project's public files.
  Nothing about you, your settings or your questions is sent.
- **Checked before it is used.** The download names the exact version it is, and every
  file in it is compared with GitHub's own copy of that version. If anything differs,
  nothing is installed. That shows the download is complete and is what the project
  holds on GitHub: the same trust as downloading the ZIP from the project page yourself.
- **Never older.** Only a version with a higher number is offered or installed, also
  when a newer ZIP was unzipped over the folder after the download.
- **Your things stay.** Settings, keys, the phone's code, the apps the AI built, the
  speech model and the downloaded parts are not touched.
- **Put back if it fails.** The files an update replaces are first kept in
  `bridge/.local/previous/`. If the update cannot be completed, they are put back,
  CanUEven starts as it was, and Settings says why. If the start window is closed
  while the update is put in place, the next start finishes it or puts everything back.
- **You can change your mind.** Until the next start, **Don't install it** throws the
  download away.
- **On a company network** GitHub may be blocked. Settings then says so, and nothing is
  changed. CanUEven does not look for a way around that. Use a network that allows it,
  or download the ZIP as in [Step 2](#step-2-download-canueven-once).

### Coming from a version before 0.4.0

Earlier versions have no **Updates** box, so the move to 0.4.0 is done by hand, once.

1. Close CanUEven.
2. Download the ZIP again, as in [Step 2](#step-2-download-canueven-once), and unzip it
   next to the old folder.
3. To keep what you had, copy these from the old `bridge` folder into the new `bridge`
   folder. Skip this to start fresh: the new copy works without them.

   | Copy | It keeps |
   | --- | --- |
   | `.env` | Your settings, and an API key or LM Studio token if you added one |
   | `.bridge-token` | The code the phone already scanned |
   | `apps` | The apps the AI built |
   | `models` | The speech model, so that it is not downloaded again |

   On a Mac the first two are hidden: press **Cmd + Shift + .** in Finder to see them.
4. Start the new copy with its start file. It downloads its parts once, like the first
   time. When it works, delete the old folder.

## Where everything is kept

Everything CanUEven downloads or saves stays inside the project folder. To remove
CanUEven completely, delete that folder.

| In the project folder | What it is |
| --- | --- |
| `bridge/node_modules/` | The app's parts, and the program that draws the window if you switched that on |
| `bridge/models/` | The speech model |
| `bridge/apps/` | The apps the AI built for you |
| `bridge/.local/` | The private copy of Node.js (if one was needed), the window's own data, and temporary files. Also a downloaded update that waits for the next start (`update/`), the files the last update replaced (`previous/`), and Microsoft's Work IQ program if you chose it (`npm-cache/`; downloaded again after an update that brings new parts) |
| `bridge/.env` | Your settings, and a cloud API key or LM Studio API token if you added one |
| `bridge/.bridge-token` | The secret key that is part of the code the phone scans |
| `bridge/window-not-available.txt` | Only where the window of its own was switched on and the computer did not allow it: the reason, and what stops another try at every start |

`bridge/.env` and `bridge/.bridge-token` are yours. They are never part of the project
on GitHub. Don't share them.

Outside the folder, and not under CanUEven's control:

- **LM Studio** and its models. It is a separate program with its own folders. It also
  keeps its own log files there (in `server-logs`), and those hold the questions it was
  sent, in plain text. They stay on the computer. CanUEven cannot switch that off; look
  at the logging options in LM Studio's server settings if it matters to you.
- **Microsoft's Work IQ program**, if you chose it, keeps its sign-in and its own files
  in a `.work-iq-cli` folder in your user folder. To sign out, run
  `npx -y @microsoft/workiq auth logout` in a terminal.
- **Even's simulator**, if you open it from Try it, keeps a few small settings files of
  its own in your user account.
- **The system's temporary folder.** With the window of its own switched on, the program
  that draws it puts short-lived scratch files there, as most apps do.
- **Small system caches.** On Linux the window's drawing engine left a graphics cache
  and an empty certificate store in the user account (about 1.5 MB together). They hold
  no questions, answers, settings or keys. macOS and Windows may keep similar small
  files for any app with a window; that has not been checked on a real Mac or PC.

## If something doesn't work

| What you see | What to do |
| --- | --- |
| Home: the model is not ready | Open LM Studio, or press **Start LM Studio's server** on Home. Home notices by itself when it is back. |
| Home: LM Studio has no chat model | Press **Download ...** under it: LM Studio fetches a model that suits the computer, and CanUEven loads it. Or download any chat model in LM Studio's Discover tab. |
| Home or Settings: `LM Studio asks for an API token` | **Require Authentication** is switched on in LM Studio. Switch it off there (Developer tab, Server Settings), or create a token there (**Manage Tokens**) and paste it in Settings. Only a person can create a token, so CanUEven cannot do that part. |
| The download of a model stops with `LM Studio's catalogue has no ... any more` or `This LM Studio is too old ...` | Download any chat model in LM Studio's Discover tab; CanUEven uses it. Updating LM Studio brings the download button back. |
| Home: speech-to-text is not ready | The first start needs internet once, for the speech model. Home says why it could not be fetched. Connect to the internet, and CanUEven tries again in a few minutes or when you ask a spoken question. Typed questions on **Try it** work meanwhile. |
| `CanUEven couldn't start` | It says why. Another copy running: close it, then press **Try again**. Another program using the address CanUEven needs: close that program, or set `PORT` to another number in `bridge/.env`, then press **Try again**. |
| The start window says `CanUEven is already running` | It was still running from before, and nothing is wrong. Its screen comes back by itself; if it does not, copy the address shown below that line into a web browser on this computer. |
| The start window says `Another program on this computer is using the address CanUEven needs` | Close that program and start CanUEven again. Or add the line `PORT=8788` to `bridge/.env`, start again, and scan the new code on Home with the phone. |
| The start window says the download did not finish | Check the internet connection and double-click the start file again. It carries on with what is missing. |
| A security prompt or a block that names **Electron** | That is the program for the window of its own. From 0.5.0 it is fetched and started only when the box in **Settings**, **Where CanUEven opens** is ticked. Untick it, save and start again. |
| The window of its own is switched on, but the app opens in the web browser | The program could not be fetched or started on this computer. Settings says why under **Where CanUEven opens**; tick the box and save to try once more. The browser shows the same screens. |
| Settings, Updates: `GitHub is not answering this network right now` | The network does not let GitHub through, or too many people on it asked at once. Nothing was changed. Try later or on another network. |
| Settings, Updates: `... is not the file GitHub holds`, or another reason ending in `so it was not used` | The download did not match GitHub's own copy, so nothing was installed. Press **Check for a new version** and download again. If it keeps happening on a company network, the network is changing the download: use another one. |
| The start window says `Update: the downloaded version was not installed` | Everything was put back and CanUEven started as it was. **Settings > Updates** says why; download it again there. |
| The simulator's display says `Closed with a double tap` | A double click is the double tap that closes an app on the glasses. Press **Click** once to open it again. |
| The phone can't open the page | Firewall or Wi-Fi: see the first-start notes in [Step 3](#step-3-start-canueven) and [Same Wi-Fi](#same-wi-fi). Home names the port CanUEven listens on, under the code: on a company computer, that is the number IT needs. |
| The computer has several network addresses | Pick another one under the code on Home. |
| No **Scan QR** button in the Even app | Do [Step 4](#step-4-prepare-the-phone-once). |
| Glasses: `The bridge key is wrong or old` | Scan the code on Home again. |
| Glasses: `The microphone didn't start` | Allow the microphone for the Even app in the phone's settings, then tap to try again. It also shows when the microphone did not come on within 30 seconds. |
| Glasses: `I didn't hear anything` | Speak after `Listening...` appears, then tap. The microphone stops by itself after 30 seconds. |
| Glasses: `The computer took too long to answer` | It may still be loading the model, or the model is slow on this computer. Ask again in a moment. If it keeps happening, see **Answers are slow** below. |
| Glasses: an answer ends with `...` | It was longer than the model may write, or than the glasses can show; the Even app on the phone shows all that the model wrote. Ask for a shorter answer. |
| The answer says the model used all its room for thinking | Do what it says: it names a box in Settings only when unticking it would help. Otherwise choose a model that doesn't think before answering, or raise `MAX_TOKENS` in `bridge/.env`. |
| An app "could not be built", or stops part-way | Use a larger model made for code, then press **Try again**. If Settings shows the model in memory with less room than 16,384 tokens, the computer could not give more; a smaller model leaves more room. |
| An app opens but doesn't react to the keyboard | Click inside the app first, and again after Esc, which takes the keyboard out of the app to **Close**. |
| A cloud key is refused | Paste it again in Settings. Check that the account has billing set up. |
| Settings: `The settings file could not be read, so nothing was changed` | Your computer user may not open `bridge/.env`, for example because another user owns it. Give your own user the right to read and change it, then save again. Nothing in it was lost. |
| The cloud model you want is not in the list | Choose **Another model: type its name** at the end of the list. |
| Saving Work IQ: `LM Studio did not let CanUEven use Work IQ` | In LM Studio's Server Settings, switch on **Require Authentication** and **Allow calling servers from mcp.json**, and use a token that may use them. |
| Saving Work IQ: `LM Studio asks for an API token` | Create a token in LM Studio (**Manage Tokens**) and paste it in Settings. |
| Saving Work IQ: `Work IQ's licence terms have not been accepted on this computer` | In a terminal, run `npx -y @microsoft/workiq accept-eula`, then save again. |
| Saving Work IQ: `Could not start the Work IQ program` | It needs Node.js: install the LTS version from nodejs.org and start CanUEven again. The first start also needs the internet, to download the program. |
| A work question gets `Work IQ could not answer. It said: ...` | The words after "It said" are Microsoft's. For a sign-in problem, run `npx -y @microsoft/workiq auth login` in a terminal. |
| Glasses: `Work IQ is on, so this computer only answers over an encrypted connection` | Set up [From anywhere](#from-anywhere), then scan the code on Home again. |
| A work question ends with `(not from Work IQ)` | The model did not look it up, so the answer is a guess. Ask again in other words, or choose a model that handles tools well (Qwen3 did in testing). |
| Glasses: `The model tried to use Work IQ but wrote the request out as text` | Through LM Studio, that model does not handle tools well: choose another one in Settings, or use Microsoft's Work IQ program, where CanUEven reads such a request back. |
| Answers are slow | In Settings, leave **Let the model think before it answers** off. Use a smaller model. The first question after a model loads is the slowest. |
| Mandarin is heard as English, or the other way round | Choose a single language in Settings. |

## Privacy and security

The short version. The full description is in [docs/security.md](docs/security.md).

- **Stays on the computer by default.** CanUEven only talks to LM Studio and
  speech-to-text on the same computer, and refuses to start if pointed at an internet
  address. After the one-time downloads it makes no internet connections by itself.
  The cloud option is off until you choose it, confirm it and add a key, and the app
  says so while it is on. Looking for a new version contacts GitHub, and only when
  you press that button in Settings: see [Updating CanUEven](#updating-canueven).
- **Needs a key.** Every request must carry the bridge key, a long random value that is
  part of the code the phone scans. Without it the bridge answers "not found". To make a
  new key, delete `bridge/.bridge-token` and start again.
- **Settings only from the computer itself.** The Home and Settings screens, and the
  code, are served only to the computer CanUEven runs on, never to the phone or the network.
- **Keeps nothing.** Questions, answers and sound are held in memory only. CanUEven does
  not log them and does not write them to disk. The conversation is forgotten after 10
  idle minutes. The one exception is an app you asked the AI to build: it is saved, with
  its description, until you delete it.
- **LM Studio keeps its own logs.** LM Studio is a separate program. It writes the
  questions it is sent to log files on the computer. They do not leave the computer, but
  they are kept: see [Where everything is kept](#where-everything-is-kept).
- **Work IQ is off unless you switch it on**, and then it is read-only, works only with
  the model on your computer, and answers reach the phone only over an encrypted
  connection: see [Work IQ](#work-iq-questions-about-your-own-work).
- **Built apps are boxed in.** An app the AI wrote cannot reach the network, your files,
  the settings or the bridge key.
- **Not encrypted on plain Wi-Fi.** On the same Wi-Fi, phone and computer talk over
  plain HTTP. Use a network you trust, or the [From anywhere](#from-anywhere) route,
  which is encrypted.
- **Outside this project's control:** the Even app carries the sound and the text
  between glasses and computer. Even's documentation does not say what the app itself
  sends to Even Realities. Have IT review that before company data flows through the
  glasses.

## What was tested, and what was not

Tested on Dec 11, 14, 15 and 17, 2026, on Linux, with LM Studio's real server, four real models
(google/gemma-3-1b, qwen/qwen3-1.7b, qwen2.5-coder-7b-instruct and, for 0.5.0,
google/gemma-4-e2b), Even's simulator 0.9.5 and SDK 0.0.16:

- **Spoken questions, end to end.** Recordings in English and in Mandarin, played into
  the simulated glasses' microphone, were turned into text, answered by the model in
  LM Studio, and drawn on the simulated glasses, Chinese characters included. Seven
  recordings (three English, four Mandarin) were all heard in the right language.
  What counts as room noise changed on Dec 18 and was checked on written text only.
- **The app window.** Started for real: Home, a typed question, changing the model,
  language and script, the cloud warning and key check, opening the simulator, the
  "couldn't start" screen and its **Try again**. The screens changed on Dec 18 and
  have since been seen only in Chromium or the checks, not in the app's own window.
- **A fresh copy** in a folder named `Downloads/CanUEven main`, on a machine with no
  Node.js: the start file fetched its private copy, the parts and the window, and the
  app opened. A second start downloaded nothing. Nothing was written outside the folder
  apart from the exceptions listed above.
- **The download from GitHub.** The ZIP that **Code**, **Download ZIP** gives was
  unzipped and started with its start file. It fetched its parts, opened the window,
  started LM Studio's server by itself and answered typed and spoken questions in
  English and Mandarin. From another address on the network, the page for the glasses
  worked and the settings, apps and code were refused. Stopping LM Studio's server and
  bringing it back with the button on Home worked. This pass found and fixed three
  faults: a question asked the moment the model was switched failed, an entry made
  quickly in Settings could be overwritten, and Home kept saying the phone was
  connected after it had gone. Since Dec 18 the app opens before LM Studio's server is
  on; that was checked only with a stand-in for LM Studio's `lms` command.
- **A second pass on the download, on Dec 15.** The ZIP from GitHub was unzipped into a
  folder with a space in its name and started with its start file again. Fifteen checks
  of the screens passed with real models: Home, the model list and saving in Settings,
  an English question and a follow-up, a Mandarin question, thinking shown and then
  wiped, thinking switched off. Six questions were spoken to the simulated glasses with
  natural-sounding recordings, in English and in Mandarin, and all six were heard,
  answered and drawn. Two of them were work questions with Work IQ on, answered through
  the stand-in program and marked `(from Work IQ)` and `（来自 Work IQ）`. With Work IQ
  on and the app behind a stand-in for Tailscale's encrypted address, ten checks passed:
  the QR code led to the encrypted address, the phone page loaded there and answered a
  work question, and the plain Wi-Fi address got only the message that the connection
  is not encrypted. A phone-sized browser on the same Wi-Fi address passed six checks.
  This pass found and fixed two faults. Gemma 3 1B answered a Mandarin question in
  English when the questions before it were in English; CanUEven now asks for Chinese
  with each Chinese question. And Qwen2.5 Coder 7B built a tip calculator with a typing
  slip in its code, which was shown as ready and then reported its error; CanUEven now
  reads an app's code before showing it (without running it) and has the model correct
  a slip once. Checked with the same model: given a small app with a missing bracket,
  it returned a working one in two minutes. If the correction does not work out, the
  app is shown as before, with its error and the fix button.
- **A computer that blocks the app's window, on Dec 17.** The first report from a real
  company PC was that the window program (Electron) was blocked there. With a stand-in
  for such a network, the download was refused, replaced by a page saying "blocked",
  or accepted and never sent. Each time the start window gave one plain reason,
  CanUEven opened in the browser, and the next start fetched nothing. With the block
  gone and the note deleted, the window was fetched and opened as before. From 0.5.0
  the window is fetched only when it is switched on in Settings. What happens when
  Node.js is too old for the window, or a virus scanner still holds its download folder,
  changed on Dec 18 and was checked only with stand-ins.
- **The double click in the simulator, on Dec 17.** In Even's simulator a double click
  left the display blank and deaf to further clicks. The app now puts a screen back
  there that says it was closed, and a click opened it again. What a double tap does to
  a recording changed on Dec 18, and that was not tried in the simulator.
- **Updating from inside the app, on Dec 17.** A copy downloaded on Dec 15 was moved to
  0.4.0 by hand as the guide says, started with its start file, and then updated twice
  from its Settings screen. GitHub was a stand-in on the same computer that served a
  scratch copy of the project the way GitHub does. The check found 0.5.0, the download
  fetched it and compared its 54 files, and the next start installed it, fetched the
  changed parts with npm and opened as 0.5.0. The update to 0.6.0 also removed a file
  that version no longer has. Settings, the phone's key, a built app, the speech model
  and a note of the owner's were byte for byte the same afterwards. In the first attempt
  npm could not reach its registry, which was not planned: the files were put back, the
  app started as 0.4.0, Settings said why, and the next start downloaded nothing.
  **Don't install it**, a network that refuses GitHub and one that cannot reach it each
  gave their message and changed nothing. Before any button was pressed, the stand-in
  had received no request. The changes to updating of Dec 18 have not been through this
  test, nor against the real GitHub.
- **Updating, against the real GitHub.** An older scratch copy asked the real project
  page, downloaded the version published there (50 files, each compared with GitHub's
  own copy) and installed it. The result was identical to that version, file for file,
  with the Mac start file still runnable and the Windows one with its Windows line ends.
  After 0.4.0 was published, the same was done with it: found, downloaded, compared and
  installed. The check saw the new version about five minutes after the push.
- **From 0.4.0 to 0.5.0, against the real GitHub.** A 0.4.0 copy that held the window
  program found 0.5.0 from its Settings screen, downloaded it, and installed it at the
  next start without fetching any parts. It then ran for the browser, said nothing
  about a window and left the program in the folder alone; Settings showed the box
  unticked. Its files were the same as the project's. The same short question took 39
  seconds before the update and under 2 after it, because 0.5.0 leaves out the model's
  thinking.
- **Apps.** In the real app window, with a stand-in for the model: build, play (the ball
  moves, the keys move a paddle), change, the error message with its fix button, delete.
  Undo was checked in the same screen opened in a browser. A test app that tried 13 ways
  out of its box (the bridge, the internet, the rest of the window, saved data, pop-ups)
  was stopped every time. Saying "create a ping pong game" to the simulated glasses
  started a build, and the glasses showed the confirmation. Since Dec 18 Delete asks
  first and an app takes one change at a time; that was seen only in Chromium.
- **Apps with real models in LM Studio.** Qwen2.5 Coder 7B built a two-player ping pong
  game twice. Both play (ball, paddles and keys work) and both have a flaw: the first
  did not fill the window, which led to a better instruction for the model, and the
  second forgets the score after each point. Asked to fix the score, the model added the
  controls text it was asked for but broke the score display, which is why there is an
  Undo. Each build took 10 to 14 minutes on this computer, which has no graphics chip.
  Gemma 3 1B returned a page that was not a game. Cloud models were not tried.
- **LM Studio looked after by CanUEven (0.5.0), with the real LM Studio.** No token was
  saved and none was asked for. A model that had been loaded with room for 8,192 tokens
  was shown that way in Settings and loaded again with 16,384 at the press of the
  button, in seven seconds, as one copy in memory. Asking for an app did the same by
  itself before the model was asked; Gemma 4 E2B then wrote a tap counter in four and
  a half minutes. It counts taps, and its Reset button leaves 1 in place of 0: a small
  flaw of the kind to expect from a model that size. Loading through LM Studio's own chat route gave
  the room asked for and had LM Studio put the model away after an hour without use.
  With thinking left out, Gemma 4 E2B answered a short question in about 8 seconds in
  place of 54, and Qwen3 1.7B in 9 in place of 36, with the same answers; on a model
  that cannot think the setting changed nothing. LM Studio's download route fetched a
  6 GB model with the progress CanUEven shows. Not staged with the real LM Studio: the
  download button on a computer with no chat model at all, because this one had models.
  On Dec 18 the way thinking is left out changed for models that cannot switch it off;
  that was not tried with the real LM Studio.
- **A start with no window program (0.5.0).** In a fresh copy, in a folder with a space
  in its name, the start file fetched the parts without the window's (npm was watched:
  61 requests, none for Electron), said nothing about a window, and the app ran for
  the browser. With the box in Settings ticked, the next start fetched the window's
  parts and the program and opened the window, and the app answered from inside it.
  The start after that downloaded nothing. With the box unticked again, the program
  stayed in the folder and was not started.
- **442 automated checks** (`npm test` in `bridge`, as of Dec 21): access needs the key,
  settings and apps are reachable only from the computer itself, nothing is logged,
  internet addresses are refused, with LM Studio the bridge connects to nothing outside
  the computer while it answers, the cloud option never reveals the API key, a built
  app is served locked down and never with the bridge key, and the Work IQ rules hold
  on both routes. Others are about updates: only a higher version is offered, a
  download is refused for each of 17 reasons (a file that differs from GitHub's, a file
  that would replace the settings, a link, a blocked network, and so on), settings,
  keys, apps and models are never touched, and a failed update is put back. Others are
  about LM Studio and the window: a token is used only when LM Studio asks for one and
  is never shown, the model on offer follows the computer's memory, the room and the
  thinking are set as described above, and the window program is neither fetched nor
  started unless it was chosen, also where an earlier version left it in the folder.
  Since Dec 18 the checks also run the page for the glasses with the real Even SDK and
  a stand-in for the Even app, the built-in speech-to-text with a stand-in for its
  library, and the Mac start file's steps under bash with stand-ins for its downloads.
  They check that the window's safety settings stay in place, that both start files ask
  for the same Node.js and parts, that every file of the project is one the updater
  accepts, and that the file which has GitHub run these checks can only read the
  repository, is handed none of the owner's keys and tries the Node.js the start files
  fetch. Since Dec 18 GitHub runs them on Linux, on Windows and on a Mac of its own:
  see **The checks on GitHub's machines** below.
- **The start files and an update, on GitHub's Windows machine and Mac (Dec 21).** A
  program (`bridge/test/real-start.mjs`) did what a new owner does, in a folder with a
  space and brackets in its name. The first start found no Node.js, fetched it and the
  app's parts from the real addresses, and the app's screen answered: after about a
  minute on Windows and 11 seconds on the Mac (one with an Apple chip). The real speech
  part and its model loaded. A second start downloaded nothing. An update was then
  downloaded from Settings while the app ran, and the next start installed it, although
  that replaces the start file itself; the settings, the phone's key and a note of the
  owner's were byte for byte the same.
  The start after that was an ordinary one on the new version. The update came from a
  stand-in for GitHub and was a scratch copy of this project with a higher number.
  Nobody double-clicked anything, no question was asked, and LM Studio was not there.
  GitHub now does this on both for every change that is proposed.
- **More questions to the simulated glasses (Dec 21).** On Linux, with the real
  speech-to-text and a very small real model (Qwen2.5 0.5B) at LM Studio's address:
  a computer voice with chatter and rumble mixed in, at two strengths, was heard word for
  word. A long answer filled the display and scrolled. Saying nothing gave
  `I didn't hear anything`, also when nobody tapped and the microphone stopped by itself
  after 30 seconds. A double tap left the app. Two Mandarin sentences, read out by real
  people, were recognised as Mandarin and answered in it, but several words in each were
  misheard. A robotic Mandarin voice was not understood.
- **Microsoft's real Work IQ program, up to the sign-in.** CanUEven started the real
  program (version 1.0.1), listed its tools and offered the model only the one that
  asks. The computer was not signed in to Microsoft and the licence terms had not been
  accepted, so the program refused; CanUEven passed that on with the line to run,
  saved nothing, and did not accept the terms itself.

Checked only with stand-ins:

- **The Windows start file** ran through ten situations in a Windows command emulator
  (first start, later start, no Node.js, a failed or tampered download, and so on), and
  on Dec 17 through being replaced while the app runs, which is what an update does to
  it. For 0.5.0 it ran through three more there: a new copy (the parts are asked for
  without the window's), a later start (nothing is asked for), and a copy that holds
  the window's parts from an earlier version (they are kept). Since Dec 21 the ordinary
  starts and an update also run on GitHub's Windows machine, as described above. What
  happens when a download fails has still run only in the emulator, and on Dec 18 the
  file was changed to stop at once when Node.js is still too old after a failed fetch;
  that change was only read and checked as text, not run. It has not run on a person's
  own Windows PC, or on one with an ARM chip.
- **An update on a person's own computer.** On GitHub's Windows machine and Mac it works
  (see above). Replacing files while a virus scanner looks at them, which Windows
  computers do, is tried again a few times; that has not run on a real Windows PC.
- **The Mac start file, when a download fails.** That has run only with stand-ins. The
  ordinary starts and an update ran for real on GitHub's Mac, as described above. Nobody
  has double-clicked the file on a Mac, which is when macOS asks for permission, and its
  part for Intel Macs has not run on one.
- **LM Studio that asks for a token.** Only a person can switch **Require
  Authentication** on in LM Studio's own window, which this test computer does not
  have. What CanUEven says when a token is needed, refused or accepted was checked
  against a stand-in that answers the way LM Studio's documentation describes.
- **OpenAI and Anthropic.** Requests, and since Dec 17 the list of models a key can
  use (17 checks of the Settings screen in a browser), were checked against local stand-ins that follow
  the companies' published formats, not against the real services. Since Dec 18 the
  OpenAI list leaves out models that cannot answer here; only that filter was checked.
  With no LM Studio on the computer at all, the app still started, said what was
  missing, and answered questions once OpenAI was chosen in Settings (again with a
  stand-in).

- **Work IQ beyond the sign-in.** A stand-in that repeats the real program's start-up
  answer, tool list and licence refusal returned made-up work information. Through a
  real bridge and a real LM Studio, Qwen3 1.7B looked up two English work questions and
  a Mandarin one, answered from what came back (the Mandarin one in Mandarin), and left
  "What is the capital of France?" alone: four out of four. Qwen2.5 Coder 7B looked up
  the first work question correctly, then answered "Do I have any unread mail?" from
  imagination without a look-up, which is why every answer now says whether it was
  looked up. The LM Studio way was checked against a stand-in that answers the way LM
  Studio's documentation describes; a real LM Studio that had not been set up for it
  refused the switch at once, naming the two settings to turn on, and nothing was
  saved. The Work IQ changes of Dec 18 were not tried with a real LM Studio.
- **What changed on Dec 18, 2026.** Many small fixes. On the glasses and the phone page:
  the microphone no longer turns on by itself and always goes off 30 seconds after it is
  asked for, a slow answer is no longer called a Wi-Fi problem, a long answer keeps its
  Work IQ line, an answer cut off by the length limit ends in "...", formulas keep their
  meaning (6/(2+1), 2 x 3) while the formula rules leave a Windows file path (`C:\...` or
  `\\server\...`) as it was written up to its first space, answers come in the Chinese
  characters chosen in Settings, the Enter that picks Chinese characters no longer sends
  the question, a typed question waits while the microphone is starting or on, the
  glasses say what to do when no answer comes and when LM Studio is still starting, and
  a screen reader reads the answer out. Speech: plain words when the speech model, a speech
  server or a speech command fails, recordings over 30 seconds are refused, room noise
  is less often taken for a question, and a recording no longer stays on the disk when
  CanUEven is closed while it is being turned into text. The app's screens: the app
  opens while LM Studio is still starting, Home says plainly when LM Studio cannot be
  started, when the chosen model is gone from it and when CanUEven has stopped, and
  names the port a firewall may block; Settings keeps a speech language chosen in the
  settings file and the first line of one saved by Notepad; the screens are easier to
  see, fit narrow windows and tell a screen reader what happened. LM Studio and the
  cloud: a stalled or blocked service gives up in time and says what to do, a model that
  will not load is not retried every half minute, and a server that tries to pass a
  question or a recording on to another address is refused. Apps the AI builds: no way
  out through WebRTC, code kept as the model wrote it, Esc always reaches the Close
  button, Delete asks first, a failed change says so beside the app, and a question that
  only mentions a game or an app gets an answer, not a build. Work IQ and the
  encrypted-only rule: "(from Work IQ)" only when Work IQ was really asked, switching it
  off also stops a question under way, and a phone on plain Wi-Fi, or a device posing as
  one on the VPN, gets no company text. Privacy: the conversation and Work IQ's last
  error are forgotten after the idle time and after Reset, a failed question is kept out
  of the start window and the Even app's console, and only the app's own screen can
  change settings. Updating and starting: an older download is never installed, a failed
  or cut-off update leaves the copy whole and says why, a second start opens the running
  copy and leaves a waiting update alone, and the Windows start file stops at once when
  Node.js is still too old after a failed fetch. Four more came later that day, while
  the checks were set up on GitHub's machines and the changes were reviewed (see **Found
  and mended that day** below): on Windows, where the app used to say that it had
  stopped, a Work IQ program that is not on the computer is now said to be missing, as
  on a Mac; a question asked while the Work IQ program is still starting waits for that
  start; a start that failed no longer makes the next one fail; and a Work IQ program
  that was stopped after a failed start can no longer be mistaken for the one started
  after it.
- **How the changes of Dec 18 were checked.** At first on Linux only, with the automated
  checks, which use stand-ins for LM Studio, OpenAI, Anthropic, GitHub, Microsoft's Work
  IQ program, the speech part, the Even app and the window program. The whole set, then
  432 checks, ran with Node.js 22 and with Node.js 20.17.0, the oldest the app accepts,
  and passed with both. For most changes the new check was shown to fail on the code
  from before. Home, Try it, Apps, Settings, the "couldn't start" screen and a built app
  were also driven in a headless Chromium browser, the page for the glasses ran with the
  real Even SDK 0.0.16, and the Mac start file's steps ran under bash. At the end, the
  app's screen and the phone page were opened once more in that browser against a
  stand-in for LM Studio: a typed question was answered on both, an app was built and
  opened, and the log and the data folder held no question and no answer. The screens
  were measured there at window sizes from 320x480 to 1440x900: none can be scrolled
  past its end into an empty page, and a reload of Home, Apps or Settings no longer
  hides the menu. Try it still moves down to its question box when it opens, and in a
  narrow, short window that puts the menu and the heading above the top edge. The
  tidying of answers was compared on generated text: in 300,000 sentences that mix
  formulas (also ones with a letter, a colon and a backslash in them, such as
  `f:\mathbb{R}`) and prices in dollars with Windows paths that have no space in them
  (folders named like formula signs or starting with a bracket, and shares such as
  `C$`), no path was changed.
- **What that does not show, for Dec 18.** No real model answered a question. No LM
  Studio, real OpenAI or Anthropic service, Microsoft sign-in, glasses, phone, Even app,
  Even's simulator, Mac or Windows PC was used, and the Windows start file was not run
  at all, not even in the Windows command emulator. (Later that day the automated
  checks, and only those, ran on Windows and on a Mac at GitHub: see the next three
  points.) No screen reader, phone keyboard, Chinese input method or browser other than
  Chromium was used either. What matters only on Windows or a Mac (a Work IQ program in
  a folder with a space in its name, which a stand-in has since tried at GitHub, file
  names that differ only in capitals, whether the firewall asks about Node.js when an
  update is installed) was judged from the code, and so was where the start files keep
  Microsoft's Work IQ program (`bridge/.local/npm-cache`). A known limit: a Windows path
  in an answer is looked after only from its drive letter or `\\server` up to its first
  space, and only against the formula rules. After a folder such as `Program Files`, or
  in a path that starts with neither, a folder named like a formula sign (`pi`, `ge`,
  `times`) or starting with a bracket is still shown changed, and so may a path written
  between the two marks of a formula or between two dollar signs. Markdown marks such as
  `~~` are taken out of a path like anywhere else. And one letter, a colon and a
  backslash look like a drive: a formula written right after them (`x:\(a+b\)`) keeps
  its marks, and inside a formula (`\(a:\frac{1}{2}\)`) the marks are taken out but
  the fraction stays as the model wrote it, and so do other formula signs such as
  `\times` up to the next space (in Chinese written without spaces, the rest of the
  line), while the marks around later formulas there may still be taken out. With
  dollar signs for marks, the dollar signs stay too unless the letter and the colon come
  right after the first one: `$g\circ f:\mathbb{R}\to\mathbb{R}$` is left as it was
  written. Two prices on one line can lose their dollar signs when a formula stands
  between them: `$5, so \(3\times5\) is ($15)` is shown as `5, so 3 x 5 is (15)`, and in
  Chinese `每个$5，所以\(3\times5\)是$15。` loses both as well. A link is shown as
  its words only where its address reads like an address: one to a folder with no file
  ending (`docs/readme`), to a name with a colon that is no usual kind of address
  (`nas:8080`) or to one bare word is left as it was written, because a sum such as
  `[2+3](a/b)` looks the same. The checks show that CanUEven does what was meant with
  the stand-ins; whether the real programs, glasses and computers answer the way the
  stand-ins do is still open.
- **The checks on GitHub's machines (Dec 18).** Until that day the automated checks had
  run on Linux only. Since then GitHub runs them on machines of its own when changes are
  proposed for the project (a "pull request"). On Dec 18 the machines were Linux (Ubuntu 26.04) with Node.js
  20.17.0, 22.24.0 and 26.15.1, and Windows Server 2025 and a Mac with Apple silicon
  (macOS 26), each with Node.js 22.24.0, which the start files fetch, and with 26.15.1,
  the current LTS version that day. GitHub moves on to newer systems and to the newest
  LTS version by itself, so later runs may name others. At the end of that day, on Linux
  and on the Mac all 437 checks ran and passed, the Mac start file's steps among them.
  On Windows 418 ran and passed. The other 19 are left out there, and the report of a
  run gives the reason for each: fifteen have a stand-in that is a small script only
  Linux and a Mac can run (for LM Studio's `lms` command, for the program that opens the
  browser, for npm and for the window program), two stop the app in a way that Windows
  does not let it notice, one is the run of the Mac start file, and one puts a stand-in
  in the place of Windows' own Command Prompt, which Windows has for real. GitHub does
  not always have a Mac free: more than once that day it gave up after waiting 15
  minutes for one, and such a run shows as failed although no check failed. It then has
  to be run again, and twice that day the second try found no Mac either.
- **Found and mended that day.** The first run on Windows found two faults, both mended.
  One was in the app: for a Work IQ program that is not on the computer, it said
  "stopped (code 1)" and a sentence from Windows itself, where a Mac says that the
  program was not found and needs Node.js. The other was a check that allowed too little
  time on a slow machine. Since then a check on Windows also starts a stand-in for the
  Work IQ program, kept in a folder with a space in its name, through the real Command
  Prompt, the way the real program is started there, and gets its answers. Trying
  Node.js 26 beforehand had shown five checks of the settings file failing. What the app
  does was not affected; the settings now come back in the same form with every Node.js.
  Reading the changes again turned up two older faults in the app as well, which no run
  had shown. When the Work IQ program failed to start, a question asked right after
  could fail too, because the app took the end of the first program for the end of the
  second. And a question asked while the program was still starting was sent to it at
  once, before the program had answered its start. Now it waits for the start, and if
  the start fails it is told why at once. A review of these changes then found a third
  older fault, close to the first: when a start failed, the app stopped that program,
  but for half a second it could still be taken for the next one. Its last error words
  showed up in the next one's error message, an error it sent could make the next start
  fail, and when it asked the app something, the answer went to the next program. Now
  the app ignores what a stopped program still sends, and an error message holds only
  the words of the program it is about. Checks with stand-ins cover these three older
  faults, on all three systems. One more run then failed on one Linux machine, again
  because of a check: it gave the glasses page a time limit of 600 ms and expected the
  limit to last no less than that, to the fraction of a millisecond. The page may end
  it up to three milliseconds early. The check now allows for that.
- **Found and mended on Dec 19.** An older fault in Settings, found while the changes
  above were reviewed. When a save was still being checked (by a cloud service, by LM
  Studio or by the Work IQ program) and the settings were saved again from another
  window, the first save could finish last and put its older choices back into use.
  Settings and the settings file then showed the newer ones. Work IQ could stay in use
  after it was switched off there, until the next save or the next start. Now the save
  that comes in last is the one that counts. An earlier one that is not finished saves
  nothing and says so, and the later one does not wait for it. Three checks with
  stand-ins cover this, which makes 440 checks.
- **What those runs do not show.** They use the same stand-ins as on Linux, so no LM
  Studio, model, glasses, phone, Microsoft sign-in or window program took part, and
  nothing was double-clicked. The Windows start file was not run, and the Mac one only
  with stand-ins for its downloads. GitHub's machines are fresh ones in a data centre,
  not a company laptop: no security tool, firewall question or locked-down account stood
  in the way. And what 17 of the 19 left-out checks cover has still not run on Windows:
  starting LM Studio through `lms`, opening the browser, the start with and without the
  window program, and stopping a speech command and the Work IQ program when CanUEven is
  closed.
- **Tried as a whole on Dec 21, on Linux.** The app was started as a person starts it
  and used in a real browser: Home and its code, questions, the language and Work IQ in
  Settings, two Settings windows at once, building and using an app, a narrow screen.
  The other settings were not all tried there, and no cloud service was. It also
  ran in its own window, was stopped and started again, and asked GitHub for a new
  version. A recording of a person speaking went through the glasses simulator, the
  built-in speech-to-text and a small real model (Qwen2.5 0.5B), and the answer appeared
  on the simulated glasses. The model ran in another program that answers at LM Studio's
  addresses, not in LM Studio, and Work IQ was made up. This showed one small fault:
  with a phone connected over plain Wi-Fi, Home went on saying "The phone is connected"
  for up to half a minute after Work IQ was switched on, although that phone got no
  answers any more. Home now says so within a few seconds, and one more check covers it.
- **Settings that keep up (Dec 21).** When two Settings windows save at once, the one
  whose change was not saved used to ask for a reload. It now waits for the other save
  and shows the settings as they are by itself. And what you change after pressing Save,
  while a slow save is still being checked, now stays on the page, which says that it is
  not saved yet; before, it was wiped. Both were tried in a real browser with two
  windows, and one more check covers them: 442.

Not tested, because it needs things that weren't available:

- Real G2 glasses and the real Even app on a phone.
- A Microsoft sign-in and a real work question answered by the real Work IQ: that
  takes an account in a company that has Work IQ. Microsoft's program was run on Linux,
  not on a real Mac or Windows PC. LM Studio's permission for connected servers can
  only be switched on in its desktop app, so that side was not tried either.
- LM Studio's desktop app on a Mac or Windows (the test used the same server without
  its window).
- A real Tailscale network.

## What comes next

1. **Try it on real glasses.** This is the main untested step.
2. **Everyday use.** Loading by code stops when the phone locks. The lasting route is to
   package the app and install it on the owner's phone as a beta tester (`evenhub pack`,
   then invite their email). That needs the bridge on a stable `https://` address: see
   [From anywhere](#from-anywhere).
3. **More tools on the glasses.** A timer, a checklist and a quiz are there
   ([Tools on the glasses](#tools-on-the-glasses)); they were tried in the simulator only.
4. **Work IQ against a real Microsoft 365.** The switch is built; the first real work
   question still has to be asked by someone whose company has Work IQ. The quick way
   takes two lines in a terminal and a tick in Settings:
   [Work IQ](#work-iq-questions-about-your-own-work).
5. **A shared, hosted computer.** One machine that runs LM Studio, CanUEven and Work IQ
   for several people needs a sign-in for each person first. The conditions are in
   [docs/security.md](docs/security.md).

## For developers

<details>
<summary>Commands, files and settings by hand</summary>

Run these in the `bridge` folder (Node.js 20.17 or newer).

| Command | What it does |
| --- | --- |
| `npm ci` | Downloads exactly the parts in `package-lock.json`, with those for the checks and for the window. The start files use `npm install --omit=dev`, which leaves those out. To add or change a part, use `npm install <part>`. |
| `npm start` | What the start files run: the app in the web browser, or in its own window if that is switched on |
| `npm run browser` | The same screens in the web browser, with the bridge in the terminal |
| `npm run bridge` | Only the bridge |
| `npm test` | The automated checks |
| `npm run qr`, `npm run url`, `npm run sim` | The phone's code in the terminal, its address, Even's simulator |

`test/run-simulator-test.sh` runs the full spoken-question test in the simulator (Linux),
with a stand-in for LM Studio (`test/standin_lmstudio.py`) and one that plays recordings
into it (`test/feeder.py`).

| File | What it is |
| --- | --- |
| `mac-start.command`, `windows-start.bat` | The start files |
| `bridge/app/` | `launch.mjs` opens the app in the browser or, when the window is switched on, finds or fetches Electron; `window.mjs` holds those rules; `main.cjs` is the window, `splash.html` its starting screen, and `preload.cjs` passes that starting screen its lines (and nothing to the bridge's own screens) |
| `bridge/start.mjs` | Starts LM Studio's server and the bridge |
| `bridge/server.mjs` | The bridge |
| `bridge/panel.html`, `bridge/panel.js` | The app's screens (Home, Try it, Apps, Settings) |
| `bridge/app.html` | The page the Even app opens; it drives the glasses |
| `bridge/features/` | What CanUEven does besides answering, one file each: recognises "set a timer" and the like, and what the model is asked for a list or a quiz. `index.mjs` says how to add one |
| `bridge/glasses/` | The tools on the glasses, one file each: what is drawn, and what taps and swipes do. `index.js` says how to add one |
| `bridge/panel/` | The parts of the screen **My things** on the computer, one file each. It is not in the menu while there are none |
| `bridge/apps.mjs` | Apps the AI builds: the instruction to the model, the saved apps, the locked frame's rules |
| `bridge/providers.mjs` | LM Studio, OpenAI and Anthropic |
| `bridge/workiq.mjs`, `bridge/mcp.mjs` | Work IQ: its rules, and starting Microsoft's Work IQ program and talking to it |
| `bridge/tools.mjs` | The terminal helpers behind `npm run qr`, `npm run url` and `npm run sim` |
| `bridge/settings.mjs`, `bridge/lmstudio.mjs`, `bridge/lib.mjs` | Settings, starting LM Studio and the model offered for it, helpers |
| `bridge/update.mjs` | Updates from inside the app: the check, the download and its comparison with GitHub, and putting a version in place at the next start |
| `CHANGELOG.md` | What changed in each version |
| `docs/` | `security.md`, `work-iq.md` and the pictures of the screens |
| `bridge/test/` | The automated checks. `real-start.mjs` is not one of them: it uses the start file for real, downloads included, and is run with `node test/real-start.mjs` |
| `.github/workflows/checks.yml` | Has GitHub run the automated checks on its own Linux, Windows and macOS machines, and use the start file for real on Windows and a Mac: for every pull request, a draft one too, and for every push to the default branch. A pull request that is in conflict with the branch it asks to go into gets no run until that is settled. Those runs can only read the repository and are handed none of the owner's keys or secrets. Their results are on the repository's **Actions** page |

To publish a new version: raise `version` in `bridge/package.json` and
`bridge/package-lock.json`, add an entry to `CHANGELOG.md`, and push to the default
branch. Copies with a lower number are offered it when their owner presses **Check for
a new version**; GitHub takes about five minutes after a push before the check sees
it. `npm test` checks that the version in `package.json`, both places in
`package-lock.json` and the first heading of `CHANGELOG.md` (`## <version>`) agree. If
the parts in `package-lock.json` changed, also raise `DEPS` in both start files, then
put the new `DEPS` and the fingerprint that `npm test` prints in `PARTS` in
`bridge/test/start-files.test.mjs`; `npm test` fails until you do. An update never
writes to `bridge/.env*`, `bridge/.bridge-token`, `bridge/apps/`, `bridge/models/`,
`bridge/.local/`, `bridge/node_modules/` or `bridge/window-not-available.txt` (the list
is `isProtected` in `bridge/update.mjs`); a copy that is a Git checkout is left alone,
and is updated with `git pull`.

The Settings screen writes `bridge/.env`. Less common settings can be added to that
file by hand; all of them are explained in `bridge/.env.example`. A setting written
twice is read from its last line; saving it in Settings changes every copy (the first
takes the new value, the others are removed).

| Setting | Default | Meaning |
| --- | --- | --- |
| `PROVIDER` | `lmstudio` | `lmstudio`, `openai` or `anthropic` |
| `LLM_MODEL` | the model loaded in LM Studio | Which model to ask |
| `STT_LANGUAGE` | `en,zh` | Languages to listen for; `auto` for any language Whisper knows. Settings shows and keeps a value its list does not offer. |
| `STT_CHINESE` | `simplified` | `simplified` or `traditional` |
| `STT_MODEL` | `Xenova/whisper-base` | The speech model; `Xenova/whisper-small` is more accurate and slower |
| `THINK` | `0` | `1` lets a model that can think do so before it answers |
| `SHOW_THINKING` | `0` | `1` shows the model's thinking, then only the answer |
| `LLM_CONTEXT` | `16384` | The room, in tokens, a model in LM Studio is loaded with. `0` leaves it to LM Studio. |
| `REMOTE_URL` | not set | An `https://` address for use away from the Wi-Fi |
| `SYSTEM` | short plain answers | The instruction given to the model. Your own replaces CanUEven's, and with it the reminder to answer Chinese questions in Chinese. |
| `MAX_TOKENS` | `1024` with LM Studio | Longest answer |
| `PORT` | `8787` | The bridge's port |
| `OWN_WINDOW` | not set | `1` opens the app in a window of its own (Electron, fetched at the next start), `0` or not set in the web browser. Settings writes it. |
| `LOG_TEXT` | `0` | `1` prints questions and answers, for troubleshooting |

</details>
