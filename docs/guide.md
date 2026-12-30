# The full guide

Everything that does not fit on the [front page](../README.md): setting up step by step, company
computers, the phone away from home, languages, cloud models, Work IQ, updates, the screens, how it
works, where things are kept and what to do when something does not work. First: [How do I ...?](#how-do-i-)

## How do I ...?

Short answers to what people looked for on their first day. Say the words in quotes, after a tap.

| How do I ... | Do this |
| --- | --- |
| talk, when a timer or a screen is in the way? | Hold the touchpad, speak and let go. On a timer a tap pauses it |
| time several things? | "Set a tea timer for four minutes", "How long left on the tea timer?", "Add five minutes to the tea timer", "Stop the tea timer" |
| be reminded? | "Remind me at three to call Sam", later "Cancel the Sam reminder". Reminders come while CanUEven runs and is open on the phone, and they cannot repeat |
| make a shopping list? | "Add milk to my shopping list" |
| keep a note? | "Remember that the gate code is in the blue folder", then tap. Switch this on first, under **My things** |
| see what people say as text? | "Start captions", then "Stop captions". Ask the others first |
| see how to spell something? | "How do you spell Siobhan?" |
| count things, or use a stopwatch? | "Start a stopwatch", or "Count one" and then tap for one more |
| take back what you just asked for? | "Take that back" or "Undo" (撤销), right after a timer, a list, a stopwatch or a count. "Never mind" (算了) only drops what still waits for your tap, such as "Keep this?" |
| open an app, and get out again? | "Open my habits". A double tap closes it; a spoken order inside an app may go to the app itself |
| change an answer? | "Shorter", "Tell me more", or "No, I said Australia" |
| know what CanUEven can do? | "What can you do?" |

**When an app is listening, you can type the answer instead.** Type it in the box on the phone and
press **Say it**. The microphone goes off as soon as you start typing. Begin within 30 seconds.

## Set it up, step by step

Steps 1 to 3 are on the computer and need no glasses, and so does the
[ten-minute check](#check-it-before-the-glasses-ten-minutes) after them. Steps 4 to 6
are for the person who owns the glasses.

**You need**

- A Mac with Apple silicon (M1 or newer) and macOS 14 or newer, a Windows PC, or a Linux PC,
  that can run LM Studio. LM Studio does not run on a Mac with an Intel chip. The speech part
  is made for macOS 14 or newer too; older versions were not tried.
- On a Mac with an Intel chip, CanUEven works only with ChatGPT or Claude and a key of your
  own, and only for typed questions. Spoken ones need a speech-to-text program of
  your own on the same computer (`STT_URL` or `STT_CMD` in `bridge/.env.example`).
- About 1.5 GB of free disk space for CanUEven, plus room for a model in LM Studio.
  "Hears better" in Settings needs about 250 MB more. Some updates need about 1 GB free
  while they are being installed.
- An internet connection for the first start. After that it works without one.
- For steps 4 to 6: G2 glasses, and a phone with the Even app.
- On a company computer: read [On a company computer](#on-a-company-computer) before Step 2.

### Step 1. Download CanUEven (once)

Already have CanUEven? Do not download it again, unless another part of this guide sent you here:
open **Settings**, **Updates** in it, as [Updating CanUEven](#updating-canueven) says.

**[Download CanUEven (ZIP, about 7 MB)](https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip)**, then
unpack it where you want to keep it, best your own user folder: the folder with your name, not Documents or
Desktop (those are often copied to the internet by OneDrive or iCloud, and your keys would go along):

- **Windows:** right-click the ZIP and choose **Extract All**. Starting the file from inside the
  ZIP does not work. To reach your own folder there: **Browse**, **This PC**, **Windows (C:)**, **Users**, your name.
- **Mac:** double-click the ZIP, if the browser has not unpacked it already. Then drag the new folder from
  **Downloads** into your own folder (in Finder: **Go**, **Home**).
- **Linux:** right-click the ZIP and choose **Extract**.

The download holds the app only, no model. Everything CanUEven downloads or saves later stays
inside that folder, except the shortcut if you ask for one. Keep the start file in it too: for the
desktop, Home has a button that makes a shortcut.

### Step 2. Start CanUEven

Open the CanUEven folder (and the folder inside it, if there is one) and double-click the start file:

| Computer | File |
| --- | --- |
| Mac | `mac-start.command` |
| Windows | `windows-start.bat` (Windows may show it as `windows-start`) |
| Linux | `linux-start.sh` (see **First start on Linux** below) |

A small window with text in it lists what it checks, then CanUEven opens in your web browser. A Mac may refuse
the file the first time, and Windows may warn: open **First start on ...** for your computer, below.
Leave the start window open while you use CanUEven: closing it stops the app. It also gives
the address to copy, should the browser not open.

**Each start checks what is already on the computer and downloads only what is missing.**
The first start takes a few minutes; later starts take a few seconds and download nothing.
If the window is closed or the internet goes before it is done, start the file again: it
fetches what is still missing, and nothing half-done is used.

| What it needs | How it checks | If it is missing |
| --- | --- | --- |
| Node.js, which runs the app | Looks for Node.js 20.17 or newer on the computer, then for a private copy in the project folder | Fetches a private copy into the project folder (35 to 50 MB) and checks it against Node.js's official checksum. Nothing is installed on the computer. |
| The app's parts | Looks for them in `bridge/node_modules` | Downloads them once |
| The speech model | Looks in `bridge/models` | Downloads it once (about 77 MB) |
| LM Studio's server | Asks it | Opens LM Studio, with its window, and starts it. If that fails, Home shows a **Start LM Studio's server** button and says what to do. |
| A model in LM Studio | Asks LM Studio | Uses the one that is in memory, or loads the first one that fits the computer's memory. If LM Studio has none, Home offers to download one. **Always use one model** on Home, or **Settings**, chooses one: then that one always answers and is loaded when it is needed, whatever else is loaded in LM Studio. It builds apps too, where that is done on this computer. |

![Home on the computer, headed Try it now: the glasses' display shows a push-up counter at 12, with buttons for the touches and three sentences to press](readme/front-home.png)

While no AI is chosen yet, Home says **Try it now**: the black picture is what the glasses
show, and the three sentences under it work without glasses and without an AI. Press
**Choose an AI** when you want to ask anything else. It offers two ways: LM Studio
([Step 3](#step-3-get-lm-studio-once)), or ChatGPT or Claude with a key of your own.

When Home says **Connect your glasses** and shows a code, the computer side is done. You can
try it straight away: type a question in the line at the foot of the screen and press **Send**. At the first
start Home may say **Getting the speech model** for a few minutes; typed questions
already work, and the start window says when the speech model is ready.

<details>
<summary><b>First start on a Mac</b></summary>

- macOS may refuse to open `mac-start.command` because it was downloaded. Press
  **Done** (or **OK**), then open **System Settings**, **Privacy & Security**, scroll
  down and choose **Open Anyway** next to `mac-start.command`. macOS asks once more: confirm it,
  and type your Mac password if it asks. If CanUEven does not start then, double-click the file
  again. The button is there for about an hour after the refused try; if it is gone,
  double-click the file first. On macOS 14 and earlier you can instead right-click the file and choose
  **Open**. On a work computer **Open Anyway** may be missing or switched off; then ask
  whoever looks after the computer, and do not try another way round it.
- If macOS asks whether **Terminal** may access files in your **Downloads** folder,
  choose **Allow**: the start file runs from that folder. If you chose **Don't Allow**,
  open **System Settings**, **Privacy & Security**, **Files and Folders**, and under
  **Terminal** switch on **Downloads Folder**. Or move the CanUEven folder somewhere
  else, such as your home folder, and start it from there.
- If double-clicking opens the file in a text editor (not if macOS refused it: see above), open Terminal,
  a window for typed commands (press Command and Space, type Terminal, press Return). Type `bash ` (with
  the space), drag the file into that window, and press Return.
- If macOS asks whether **node** (or, with the window of its own, perhaps **Electron**)
  may accept incoming connections: on a computer from work, stop here and ask IT first. On your
  own, allow it. That is the program that runs CanUEven; the
  phone can't reach the computer without this.

</details>

<details>
<summary><b>First start on Windows</b></summary>

- Windows may show "Windows protected your PC" for `windows-start.bat`. Choose
  **More info**, then **Run anyway**. On a work computer, do not: ask whoever looks after it.
- If Windows says **Smart App Control** blocked the file, there is no **Run anyway**. Windows 11
  does this on some PCs with every downloaded start file of this kind, and allows no exception
  for one program. On your own PC it is your choice whether to switch it off, in **Windows
  Security**, **App & browser control**, **Smart App Control settings**; that lowers the
  protection for everything you download. On a work computer, ask whoever looks after it.
- Windows Firewall asks whether **Node.js** may accept connections (with the window of
  its own, it may name **Electron** instead). On a computer from work: stop here and ask IT
  first. On your own, allow it for **Private** networks, and make
  sure your Wi-Fi is set to Private (**Settings**, **Network & internet**, **Wi-Fi**, your network). Pressed
  **Cancel**? Open **Windows Security**, **Firewall & network protection**, **Allow an app through firewall**,
  and tick Node.js for Private. On a work computer, press **Cancel** or leave these as they are, and ask IT.
  That is the program
  that runs CanUEven; the phone can't reach the PC without this. The screens on the PC
  itself work either way.

</details>

<details>
<summary><b>First start on Linux</b></summary>

- Right-click `linux-start.sh` and choose **Run as a Program** (the words differ from one Linux
  to another). Many open the file in a text editor when it is double-clicked.
- Or open Terminal, a window for typed commands (on Ubuntu press Ctrl+Alt+T). Type `bash ` (with the space),
  drag `linux-start.sh` into that window, and press Return.
- A firewall, if one is on, has to let port 8787 through (or the number Home shows under its code). On Ubuntu,
  type `sudo ufw status` in Terminal; your password does not show as you type. If it says **active**, type
  `sudo ufw allow 8787/tcp`. On a work computer, ask IT instead.

</details>

### Step 3. Get LM Studio (once)

Home leads you through this step: press **Choose an AI** there. Install LM Studio from [lmstudio.ai](https://lmstudio.ai) and
open it once. Already have it? Then this step is done. Nothing has to be set up inside LM Studio: CanUEven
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

To send the glasses pictures and ask about them, pick a model that can see (marked Vision in
LM Studio). The Gemma 4 models CanUEven offers can. The model you choose answers all your other
questions too, so do not take one that is made only for reading text in pictures.

Using an OpenAI or Anthropic key instead of a local model? Skip this step: open
**Settings**, choose the service and paste the key. See
[Use ChatGPT or Claude instead](#use-chatgpt-or-claude-instead-cloud) for what that sends over the internet.

### On a company computer

Company computers often block programs that are downloaded from the internet. CanUEven
does not try to get around a block. It says what was blocked and carries on with what
is allowed.

- **What the first start downloads:** Node.js if the computer has none, the app's
  parts from the npm registry, and the speech model. No other program is fetched or
  started unless you ask for it in the app.
- **For IT, in one request.** The first start needs all of these names. If only the first is
  allowed, the next one stops it:
  - `nodejs.org`, only if the computer has no Node.js
  - `registry.npmjs.org`, for the app's parts
  - `huggingface.co` and `*.hf.co` (every name under `hf.co`), for the speech model. The servers its
    files come from change: so far `us.aws.cdn.hf.co` and `us.gcp.cdn.hf.co` were seen. Nobody promises
    that they stay under `hf.co`.

  **Only if you want them:** `github.com` and `codeload.github.com` (the ZIP of CanUEven itself),
  `raw.githubusercontent.com` and `codeload.github.com` (updates in the app), `github.com` and
  `release-assets.githubusercontent.com` (the window of its own), `lmstudio.ai` and
  `installers.lmstudio.ai` (LM Studio, which then gets its models itself), `api.openai.com` or
  `api.anthropic.com` (ChatGPT or Claude with your own key), and `api.github.com` and the names under
  `githubcopilot.com`, such as `api.githubcopilot.com` (GitHub Copilot). The programs for Copilot and
  Work IQ come from `registry.npmjs.org` too. Work IQ also needs Microsoft's own addresses: your IT knows
  which ones your company uses.
- **Where the downloads come from**, for IT: the npm registry (the app's parts),
  huggingface.co (the speech model; it hands the large files on to other servers under `hf.co`, on December 29, 2026 to
  `us.aws.cdn.hf.co` and an hour later to `us.gcp.cdn.hf.co`, so `*.hf.co` has to be allowed as well) and nodejs.org (only if the computer has no
  Node.js). Only when you ask for them in the app: GitHub (the window of its own, and
  updates), LM Studio's own catalogue (a first model) and the npm registry again
  (Microsoft's Work IQ program, if you switch Work IQ on, and GitHub's program for Copilot, about 110 MB, if you
  choose GitHub Copilot), and huggingface.co again
  (**Hears better**, about 243 MB, handed on in the same way). The services you connect, or a cloud service you
  choose, are contacted too. These sites can hand a
  download on to their own download servers, so this list is a starting point for IT,
  not a complete firewall list. Hugging Face can change its server at any time: when the speech model does
  not arrive, Home and the start window name the one that was asked for.
- **If your network checks encrypted connections.** Many companies do, and sign them with a certificate of
  their own. Browsers know it from the computer; Node.js, the program that runs CanUEven, does not. For the
  speech model, and only for that, CanUEven also accepts what the computer's own list of certificates
  accepts (the keychain on a Mac, the certificate store on Windows). It reads that list, once per start and only when a
  certificate was not known, with a second run of Node.js that ends by itself. On a company's Mac that can take some minutes; CanUEven
  works on meanwhile, and the start window says so. That needs Node.js 22.15 or
  newer (of version 23: 23.10); the one the start file fetches is new enough. A certificate that is on neither
  list is refused, and CanUEven says so. It never goes on without the check. Tried with a made-up certificate on
  Linux, never on a Mac, on Windows or in a company network.
- **If your network uses a proxy.** Three things go through the proxy set on the computer:
  updates (GitHub), the speech model (huggingface.co) and a cloud service you choose. Nothing
  else does: not LM Studio, your home network, the phone, Work IQ or the services you connect.
  A speech server you set yourself (`STT_URL`) is asked directly, not through the proxy.
  One exception: if `NODE_USE_ENV_PROXY` is set on the computer, Node.js itself sends everything
  through the proxy except what `NO_PROXY` names.
  CanUEven uses `HTTPS_PROXY`, `HTTP_PROXY` or `ALL_PROXY` (and `NO_PROXY`); when none is set,
  the proxy typed by hand into Windows or macOS network settings, which it only reads. It does
  not run an automatic proxy script (PAC), does not speak SOCKS and never asks for a proxy
  password. If the proxy says no, it stops there: ask IT. The first start's downloads (Node.js
  and the parts) are made by other programs, curl and npm: they follow `HTTPS_PROXY` by their own
  rules, but not a proxy typed into Windows or macOS network settings. This was tried only with a stand-in proxy, never on a
  company network.
- **The window program (Electron) is not among them.** Earlier versions fetched it at
  the first start, and company computers often blocked it. From 0.5.0 it is fetched
  only if you switch it on: see [A window of its own](#a-window-of-its-own-optional).
- **Parts can still be blocked:** LM Studio itself, the speech model and Even's
  simulator. Home shows what is missing. Stop there and ask IT.
- **Whether you may run it there is for your company's rules to say.** A blocked
  download is usually recorded, and a private computer avoids the question.

### A window of its own (optional)

CanUEven opens in your web browser. It can open in a window of its own instead, with
the same screens. That window is drawn by a program called Electron (about 100 MB),
which is not part of CanUEven until you ask for it: a new copy downloads nothing of
it, starts nothing of it and says nothing about it.

To use the window, open **Settings**, choose **On** under **A window of its own**,
press **Save**, and start CanUEven again. That start fetches the program into the project folder
and opens the window. With the window you can close the start window; the app runs
until you close its own window.

If the computer does not allow the program, the start window says so in one line with
the reason, CanUEven opens in the browser as before, and the download is not tried
again at every start. The reason is kept in `bridge/window-not-available.txt` and shown
in Settings; choosing **On** and pressing **Save** again is how to ask for another try.

The window needs at least version 22.12 of Node.js, newer than the rest of CanUEven. If
the computer's own Node.js is older, the start window and Settings say so and to install
the current LTS version from nodejs.org, CanUEven opens in the browser, and the next
start tries again.

Updating from 0.4.0 or earlier, where the window opened by itself? From 0.5.0 it opens
only when it is **On**. The program is still in the folder, so choosing **On**
downloads nothing.

### Check it before the glasses (ten minutes)

These four checks need no glasses and no Even app. Do them in this order on the
computer that will be used; each one adds one part, so the first that fails tells you
where the problem is.

| Check | How | What it proves |
| --- | --- | --- |
| 1. The app | **Home** says **Connect your glasses** and shows a code. | The download, LM Studio's server, a model and the speech model are in place. |
| 2. The model | Type `What is the capital of France?` in the line at the foot of the screen, press **Send**. | The model answers, and how long it takes on this computer. (The AI writes this answer. A sum would not test it: CanUEven works those out itself.) |
| 3. The voice | On **Try it**, open **Try it by voice**, then press **Open the simulator**. Press **Click**, ask out loud, press **Click** again. | The microphone, speech-to-text and the glasses display work together. If Mandarin will be used, ask once in Mandarin. |
| 4. The phone | Put the phone on the same Wi-Fi. Scan the code on **Home** with the phone's **camera**, open the link, and type a question on the page. | The phone can reach the computer through the Wi-Fi and the firewall. **Home** then says the page is open in an ordinary browser, which is expected here. The card at the top of the page says how to go on to the glasses. |

If check 4 fails and the first three pass, the cause is the network, not the app: see
the first-start notes in [Step 2](#step-2-start-canueven) and [Same Wi-Fi](#same-wi-fi).
When all four pass, what is left for the glasses is steps 4 to 6.

### Step 4. Prepare the phone (once)

First put the phone on the same Wi-Fi as the computer. Then scan the code on CanUEven's **Home** screen with the phone's **camera**. The
page it opens shows that the phone reaches the computer, and a card at its top has a link for
the sign-in below and says what comes next. Close that page afterwards: its address holds the
key to your CanUEven.

1. In any web browser, sign in at [hub.evenrealities.com](https://hub.evenrealities.com)
   with the same account the Even app on the phone uses. This switches on Even's
   developer mode for that account.
2. Close the Even app fully and open it again. A **Scan QR** button now appears at the
   top right of the **Even Hub** tab.
3. On an iPhone, allow the Even app to find devices on the local network when it asks.

### Step 5. Connect the glasses

1. Put the phone on the same Wi-Fi as the computer.
   (Not possible? See [When the phone is not on the same Wi-Fi](#when-the-phone-is-not-on-the-same-wi-fi).)
2. In the Even app, open the **Even Hub** tab and tap **Scan QR**.
3. Scan the code on CanUEven's **Home** screen. The first time, the glasses show **Tap and ask**, with a
   question to try. If the Even app asks for the microphone, allow it.

Home says what is missing, if anything is: **It does not connect**, under the code, has the usual reasons.

### Step 6. Ask something

| On the glasses | What happens |
| --- | --- |
| Tap the touchpad (on the side of the glasses) | Starts listening |
| Tap again | Sends the question. The answer appears. |
| Or hold, speak, let go | The same with one touch |
| Swipe down | Turns the page of a long answer |
| Double tap | One step back: it cancels a recording or an answer, and closes a tool or an app. From the first screen it leaves CanUEven; the glasses ask first. In Even's simulator there is nothing to go back to, so the display says the app was closed, and one click opens it again. |

Then ask the glasses **"What can you do?"**, or go on with [everything the glasses can do](glasses.md).

### Every day after that

Open the start file again as in [Step 2](#step-2-start-canueven), wait for CanUEven's page, and scan the code with the Even app. If you started the
first time with the one line from the [front page](../README.md#start), the start file is in the folder
`CanUEven-main` in your own user folder; do not paste the line every day, because it downloads everything again. The QR code
hides after the scan. If you see none, press **Show the code for the phone** on Home, under the title. LM Studio does not have to be opened
first: CanUEven opens it, starts its server and loads the model. Leave the start window open
while the glasses are in use; closing it stops the answers.

**Without looking for the folder.** After your first question on the glasses, Home offers a button that puts
CanUEven on the desktop (Windows), in Applications in your home folder (Mac) or in the app menu
(Linux). It is made only when you press it, and the button **Remove it** in **Settings** takes it away.
If you move the CanUEven folder, start CanUEven from the folder once: Home then asks whether the
shortcut should point to the new place. On Windows you can also make one by hand: right-click
`windows-start.bat`, choose **Send to**, then **Desktop (create shortcut)** (on Windows 11 under **Show more options**).
If a company computer does not allow the shortcut, start CanUEven from its folder as before.

The computer must not go to sleep while you use the glasses: a sleeping computer does not
answer. On Windows, look in **Settings**, **System**, **Power** (on a laptop **Power & battery**)
for the time until sleep. On a Mac, look in **System Settings** under **Energy**, or on a MacBook under
**Battery**, **Options**, for the setting that prevents automatic sleeping. On Ubuntu: **Settings**, **Power**,
**Automatic Suspend**. On a company
computer, keep the setting your company chose.

The code uses Even's developer mode, so the app on the glasses stops when the phone
locks or the Even app goes to the background. Scan the code again to bring it back. A
question you were still speaking then is not answered. Nothing rings while the app is stopped. After the scan, timers,
today's reminders and lists come back if CanUEven kept running, and you are told what ran out meanwhile.

## When the phone is not on the same Wi-Fi

Home offers every way it finds for the phone to reach the computer, and makes a code
for the one you pick.

### Same Wi-Fi

The default, with nothing to set up.

- Office and guest Wi-Fi often stop devices from reaching each other. If the phone
  can't connect, use a home network, or the phone's hotspot with the computer joined to it.
- What you say is hidden from people who only listen on that Wi-Fi, not from somebody who tampers with it. Use a
  network you trust, or [From anywhere](#from-anywhere). [The difference](security.md#the-same-wi-fi).
- A computer can have more connections than its Wi-Fi: a work VPN, or those that Docker, WSL
  and virtual machines make. Home puts the Wi-Fi or cable first and calls the others
  **Another connection, probably not for the phone**. It goes by their names, so it can be
  wrong: every connection stays in the list for you to pick.
- Some work VPNs keep other devices out while they are on. If the phone can't connect then, ask IT.

### From anywhere

The phone can be on any internet connection while the computer stays at home or in the
office. This needs a private network between the two. The steps use Tailscale, which is
free for personal use; a company VPN that the phone can join may work too, many do not.
**On a company computer or phone, ask IT before any of this.**

1. Get Tailscale from tailscale.com on the computer and from the app store on the phone, sign in to the same Tailscale
   account on both, and switch it on.
2. Start CanUEven. Under the code, in **How the phone reaches this computer**, choose the line that starts
   **From anywhere, with the VPN on**, and scan its code. No such line: check that Tailscale is on. Tailscale encrypts everything between the phone and the computer.

<details>
<summary>An <code>https://</code> address as well (needed later for an app installed on the phone)</summary>

1. In Tailscale's admin console, on the DNS page, switch on **MagicDNS** and
   **HTTPS Certificates**. This publishes the computer's Tailscale name (not its
   contents) in a public certificate list.
2. On the computer, open Terminal (Mac, Linux) or PowerShell (Windows) and type `tailscale serve --bg 8787`. It prints an address such as
   `https://my-pc.tail1234.ts.net`, which only your own Tailscale devices can open.
3. In CanUEven, open **Settings**, paste the address under **Away from this Wi-Fi**, and
   save. Home now offers **From anywhere** first.

To stop sharing: `tailscale serve reset`.

</details>

Do not use a public tunnel service (ngrok, Cloudflare Tunnel, Tailscale Funnel and the
like). Those put the bridge on the open internet, and most can read the traffic.

## English and Mandarin

By default CanUEven listens for English or Mandarin and works out which one each
question is in. The answer comes back in the language of the question.

- Chinese is written in Simplified characters unless you choose Traditional in Settings,
  both what was heard and the model's answer.
- If only one language is ever spoken, choose it in Settings; recognition is a little
  more reliable.
- **Mandarin is often misheard with the standard speech model.** **Hears better** in Settings
  is a second one: press **Set it up for me** there, and CanUEven downloads it (about 243 MB, once). In our test with recordings of people, 5 of 100
  Mandarin characters came out wrong instead of 16. It also shows your words while you speak: for
  that, your voice goes to your computer as you speak, not only when you send. Its licence
  says "for reference and learning purposes only"; on 24 December 2026 its maker added that "commercial use is
  permitted". Read it before you use it for work.
- Add names that are misheard under **Names** on the screen **My things**.
- The glasses answer Mandarin in Chinese. Every screen on the computer and
  the page on the phone can be read in Chinese too. No native speaker has read the Chinese texts yet.
- The quality of Chinese answers depends on the model in LM Studio. Qwen models handle
  Chinese well.
- Speech is turned into text on the computer, also when a cloud model is in use. Only a speech
  server of your own, set by hand (`STT_URL`), changes that.

## Use ChatGPT or Claude instead (cloud)

CanUEven can ask OpenAI's models (ChatGPT) or Anthropic's Claude instead of LM Studio,
with your own API key. (To use one only for building apps, choose it on the screen **Apps**:
see [above](apps.md).)

> **This is a cloud option.** Every question asked on the glasses, and every answer, is
> sent to that company over the internet. Do not use it for company or confidential
> information unless your company has approved that. The sound is not sent to that company: speech
> is still turned into text on the computer.

1. Get an API key: [platform.openai.com/api-keys](https://platform.openai.com/api-keys)
   for OpenAI, or [platform.claude.com/settings/keys](https://platform.claude.com/settings/keys)
   for Anthropic. A key is separate from a ChatGPT or Claude subscription, and usage is
   billed to the account that owns it.
2. While nothing answers your questions yet, press **Choose an AI** on **Home** and paste the key under
   **Claude or ChatGPT**. CanUEven sees whose key it is. Press
   **Use Claude** or **Use ChatGPT**. A window then says what this means for your privacy. Press **Use Claude**
   or **Use ChatGPT** there to go on, or **Stay with LM Studio** to change nothing.
   The key is tried, then saved, and you can go on with step 4. (With Work IQ on, or to choose
   the model yourself, use Settings as in step 3.)
3. At any other time: in **Settings**, choose **ChatGPT (OpenAI)** or **Claude (Anthropic)** and paste
   the key. It is checked with the company straight away (or press **Check the key**),
   and the **Model** list then shows the models that key can use. Leave it on **The
   usual one** if you are unsure. Press **Save**. If this switches you to another
   service, the same window opens first: nothing changes until you press **Use ChatGPT** or **Use Claude** there.
4. The app now shows **Cloud model in use**, and the first screen of the glasses says **Cloud AI**. A practice
   talk, steps or a quiz from before get no more answers from the AI: start them again.

Checking a key only asks the company for its list of models. No question is sent, and
nothing is saved until you press **Save** (on Home: **Use Claude** or **Use ChatGPT**).

The key is saved only in `bridge/.env` on this computer. The app never shows it again
and never sends it to the phone. To go back, choose **LM Studio on this computer** in
Settings. A saved key alone changes nothing. **Remove this key**, beside it, deletes it from this
computer. The key itself still works until you delete it at the company.

Some things never go to a cloud service, whatever you choose: your papers, pictures you send,
what you asked CanUEven to keep, and what other people say in captions. Two things go only if you
allow them: what your connected services answer (on the screen Connectors), and what one app has
saved. For that, switch on **Let OpenAI see what is in your apps, when you tap Send** (Anthropic, for
Claude) in Settings under **What the assistant may use**; it is off until you press it. Then a question
that names an app, as in "my Water app", is not sent: CanUEven asks "Send what your Water app holds to
OpenAI?", and only your tap on **Send** (**Send it** in the computer's chat) sends it, once. (An app
with nothing saved has nothing to send: your sentence is then handled like any other.) The answer is shown and not kept. An app's own
question to the AI [does go](security.md#what-travels-where), switch or not.

## Use GitHub Copilot instead (cloud)

If you have a paid GitHub Copilot plan, or your company gives you one, CanUEven can ask Copilot. It is off until
you choose it. **Nobody has tried this with a real key yet.**

> **This is a cloud option.** Every question, and every answer, goes to GitHub and from there to the company that
> made the model: OpenAI, Anthropic, Google or xAI. It uses your Copilot allowance, or your company's, and beyond
> it GitHub may charge more. GitHub does not say clearly how long it keeps such questions. **At work, ask IT first.**

1. In **Settings**, choose **GitHub Copilot** and press **Get GitHub's program**. That is a program made by GitHub:
   about 110 MB to download, up to 300 MB on the disk. Nobody else gets it. It needs Node.js 20.19 or newer, or
   22.12 or newer; the screen says so if yours is older.
2. Press **Open GitHub's page for a new key** and sign in there. Name, 30 days and the permission should be filled in.
   Look before you go on: the owner is you, and the only permission is **Copilot Requests**. If it is not there, add
   it under the permissions for your account. Give no other. Then press **Generate token**.
3. Copy the key, which begins with `github_pat_`, and paste it in Settings. CanUEven takes no classic key
   (`ghp_...`), because that opens much more than Copilot. It cannot see whether a key has further permissions.
4. With a plan of your own (Free, Pro, Pro+ or Max), GitHub may use what you send and what comes back to train its AI. If you do not want that,
   open GitHub's [Copilot settings](https://github.com/settings/copilot/features) while you are signed in there, and set **Allow GitHub to use my data for AI model
   training** to **Disabled**. A company's plan is excluded, and does not show this setting.
5. Choose the model, press **Save**, and read the screen that comes first.

After 30 days the key ends and CanUEven says so. Make a new one the same way.

- **Models that are left out.** Some makers keep what is asked, also through GitHub. CanUEven does not offer those,
  nor models of makers it does not know, and says how many it left out. This was read on GitHub's
  [page about it](https://docs.github.com/en/copilot/reference/ai-models/model-hosting) on December 26, 2026. For OpenAI,
  Google and xAI that page speaks of the company, not of each model, so a new model of theirs is offered as well. Google
  may hold questions for up to 24 hours. A model you, or your company, have not switched on at GitHub is not offered either.
- **Where the models run.** Claude models may run at Amazon or Google as well as at Anthropic.
- **Going back to Copilot later** takes the model you had before. Press **Check the key** to see the list and choose another.
- **Copilot Free does not work here.** With it GitHub picks the model itself, and then nobody could say which company
  gets your words.
- **A company's own address** that ends in `ghe.com` does not work yet.
- **If your company does not allow it,** CanUEven shows GitHub's refusal and leaves it at that.
- **For building apps,** choose it on the screen **Apps**, under **The model that builds**. An app takes several requests.
- **To take it off:** choose something else in **Settings** and press **Save**. Then choose **GitHub Copilot** once more,
  without saving, and press **Remove this key**. The program goes with it. (If Copilot also builds your apps, choose
  another model for that first, under **Apps**.) To end the key itself, delete it at [github.com](https://github.com/settings/personal-access-tokens).

What never goes to a cloud service holds here too. The switch for what one app has saved is not offered with Copilot.

## Work IQ: questions about your own work

Work IQ is Microsoft's service that answers from a person's own work in Microsoft 365:
mail, calendar, meetings, files and chats. With it switched on, "When is my next
meeting?" asked on the glasses can be looked up there. It is **off** unless you switch
it on, and it needs your company's go-ahead first.

> **Built, but no real work question has been answered through it yet.** That needs a
> company's Microsoft 365 and a sign-in. It was tested against Microsoft's real Work IQ
> program up to the sign-in, and against stand-ins beyond that. The full steps are in
> [work-iq.md](work-iq.md).

There are two ways to reach it, chosen in Settings. In both, the model runs on your
computer and CanUEven never holds a Microsoft password or token.

**The quick way: Microsoft's Work IQ program.** This is the program Microsoft publishes
for GitHub Copilot and other AI apps. If Work IQ already answers you in GitHub Copilot,
your company has it switched on, and this will most likely work without anyone setting
anything up. The second line below tells you within a minute:

First get your company's yes: Microsoft bills your company for its use. If you have never typed a command, ask IT.

1. In Terminal (Mac) or Command Prompt (Windows), run these two lines. The first accepts Microsoft's
   licence terms for the program: read them first at https://github.com/microsoft/work-iq;
   accepting them is your decision, or your company's, and CanUEven never does it for
   you. The second signs you in the first time and prints an answer.

   ```
   npx -y @microsoft/workiq accept-eula
   npx -y @microsoft/workiq ask -q "When is my next meeting?"
   ```

   If it does
   not know `npx`, the computer has no Node.js of its own (the copy CanUEven fetched
   works only inside its start window): install the LTS version from nodejs.org. On a
   company computer that may be IT's to do.

2. In CanUEven's **Settings**, tick **Let questions use Work IQ**, confirm, leave
   **Microsoft's Work IQ program on this computer** chosen, and save. CanUEven starts
   the program and says what is missing if it cannot be used.
3. In the line at the foot of the screen, ask "When is my next meeting?". This check stays on the computer:
   no phone or glasses are needed.
4. For the glasses, set up the encrypted connection ([From anywhere](#from-anywhere))
   and scan the code on Home again.

![The Work IQ box in Settings, with what switching it on means](app-workiq.png)

**The other way: through LM Studio.** Work IQ is added to LM Studio's `mcp.json` and you
sign in to Microsoft there. It needs an app registration from IT, two switches in LM
Studio's Server Settings and an LM Studio API token:
[docs/work-iq.md](work-iq.md#the-other-way-through-lm-studio).

What CanUEven enforces while it is on:

- **Only with the model on your computer.** Never together with ChatGPT or Claude:
  choosing one switches Work IQ off. Also never together with a speech server on the internet
  (`STT_URL`): CanUEven then does not start, and says why.
- **Read-only.** The model gets one tool, for asking. The tools that send mail or change
  files cannot be offered. With Microsoft's program, only the question is passed on, at
  most two look-ups are made for one question, and the program's licence terms are never
  accepted for you.
- **Encrypted, or not at all.** A phone on plain Wi-Fi gets no answers, only a line
  saying why. Home, `npm run qr` and `npm run url` offer only the encrypted ways in, and
  Home says so when a phone came in over plain Wi-Fi.
- **No drafts.** While Work IQ is on, CanUEven writes no message drafts ("Write a reply to
  Priya") and puts no answer on your computer; your own words ("Put on my computer: ...") still go.
  Switch Work IQ off in **Settings** and both are back.
- **Marked.** While Work IQ is on, every answer ends with `(from Work IQ)` if it was
  looked up, or `(not from Work IQ)` if the model answered on its own. Only CanUEven
  writes that line.
- **Not kept by CanUEven**, and never printed in its output. Apps never use it, and an app
  made while it is on is never sent to a cloud service, also not later.

What it cannot control: LM Studio writes the requests it receives to its own log files
on the computer. In testing, both the questions and what the look-up returned were found
there in plain text. Answers still pass through the Even app on the phone. Microsoft's
program is Microsoft's software and keeps its own sign-in. And a model can misreport
what Work IQ returned: check anything that matters in Outlook or Teams.

## Updating CanUEven

From version 0.4.0 on, CanUEven is updated from its own Settings screen. The version
you have is shown under **Settings**, **Updates**.

1. Open **Settings** and scroll to **Updates**.
2. Press **Look for an update**. If there is one, press **Download version ...**.
   It takes about a minute.
3. Close CanUEven (its start window and its browser tab) and start it again the way you always do. The start window says
   `Update: version ... is installed`, and the app opens as usual. If it says
   `Update: a new version is waiting` instead, CanUEven was still running, or another
   program is using its port (the start window then says so): close it, CanUEven's start
   window too, and start CanUEven again.

If the count of files stands still for more than a minute, press **Home** and then **Settings**: the reason stands
there, and you can download again. After the update, close a browser tab that is still open from the old version.

[CHANGELOG.md](../CHANGELOG.md) lists what changed in each version.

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
- **Your things stay.** Settings, keys, your apps and what they kept,
  everything on **My things**, your connections, the speech model and the downloaded parts are
  not touched. (A new version can bring new parts; the next start then fetches them.) The phone's code
  can change: see [New after an update from 0.6.0 or earlier](#new-after-an-update-from-060-or-earlier). One switch
  goes off with every update: the one that lets a cloud service see what is in your apps.
- **Put back if it fails.** The files an update replaces are first kept in
  `bridge/.local/previous/`. If the update cannot be completed, they are put back,
  CanUEven starts as it was, and Settings says why. If the start window is closed
  while the update is put in place, the next start finishes it or puts everything back.
- **You can change your mind.** Until the next start, **Don't install it** throws the
  download away.
- **On a company network** GitHub may be blocked. Settings then says so, and nothing is
  changed. CanUEven does not look for a way around that. Use a network that allows it,
  or download the ZIP as in [Step 1](#step-1-download-canueven-once).

### New after an update from 0.6.0 or earlier

- Scan the code on Home again with every phone, before you leave the house. The old code may still seem to
  work, but until a phone has scanned the new one, people on the same Wi-Fi can read along as before. Once one
  phone has, codes from before stop working. If Home does not show the code, press **Show the code for the
  phone**. **Settings**, under **Phone**, says whether a phone is still connected with an old code.
- Timers, lists and reminders for today on a phone end with the new scan, so finish them first. Reminders for
  another day stay, if you had saved them under **My things**.
- If you had switched on **Let OpenAI see what is in your apps, when you tap Send** (Anthropic, for Claude), it
  is off now, as after every update. Switch it on again in **Settings** if you want it.

### New after an update from 0.5.0 or earlier

- Your settings, and the pages the AI built, are as they were. Pages are on the screen **Apps**, under
  **Games and apps for this computer**.
- Nothing new is switched on by itself: no connection, no keeping, no second speech model, no other
  model for building.
- The first start after the update downloads the part that holds the locked box for apps.
- If you use Work IQ together with a speech server on the internet (`STT_URL`), CanUEven does not
  start any more. Take one of the two out of `bridge/.env`: the start window says which lines.
- A page built with an older version while Work IQ was on cannot always be told apart from others. If
  that matters, delete it before you choose a cloud service for building.

### Going back to 0.6.0

1. If GitHub Copilot answers your questions or builds your apps, choose LM Studio, ChatGPT or Claude there and
   press **Save**: 0.6.0 does not know Copilot and would not start. Then close CanUEven.
2. Download [0.6.0 as a ZIP](https://github.com/MNabikhel/CanUEven/archive/80343aa91a94d8bfc8feced1956ce7405a34d0ce.zip)
   and unzip it next to your folder, not over it.
3. From your `bridge` folder, copy `.env`, `.bridge-token`, `apps`, `kept` and `models` into the new
   one (on a Mac the first two are hidden: press **Cmd + Shift + .** in Finder). Some may not be there.
4. Start the new copy. Keep the old folder.

Scan the code on Home again. On the same Wi-Fi, 0.5.0 and 0.6.0 hide nothing from people who listen.

Your settings, your apps and what you kept under **My things** come along. 0.6.0 has the faults that 0.7.0
repaired: see [CHANGELOG.md](../CHANGELOG.md).

**Back to 0.5.0** goes the same way, with
[0.5.0 as a ZIP](https://github.com/MNabikhel/CanUEven/archive/13904e8af590b6a61a2487fabb5f1e8f5260e0ad.zip).
Your settings and the pages the AI built come along. 0.5.0 does not show your
glasses apps, your connections or anything kept under **My things**, and no reminder of theirs
rings. Nothing of it is deleted: it shows again when you update.

0.5.0 has a hearing fault: after a cut-off download of the speech model it can say it is ready and
then write wrong words. If it does, delete `bridge/models` in that copy and start it again.

### Coming from a version before 0.4.0

Earlier versions have no **Updates** box, so the move to 0.4.0 is done by hand, once.

1. Close CanUEven.
2. Download the ZIP again, as in [Step 1](#step-1-download-canueven-once), and unzip it
   next to the old folder.
3. To keep what you had, copy these from the old `bridge` folder into the new `bridge`
   folder. Skip this to start fresh: the new copy works without them.

   | Copy | It keeps |
   | --- | --- |
   | `.env` | Your settings, and an API key or LM Studio token if you added one |
   | `.bridge-token` | The secret key of this copy |
   | `.bridge-seal` | The code the phone already scanned, if the file is there |
   | `apps` | The apps the AI built |
   | `kept` | What you asked it to keep, if the folder is there |
   | `models` | The speech model, so that it is not downloaded again |

   On a Mac the first two are hidden: press **Cmd + Shift + .** in Finder to see them.
4. Start the new copy with its start file. It downloads its parts once, like the first
   time. When it works, delete the old folder.

## The screens on the computer

A line at the foot of every screen takes anything you want: a question, a timer, a change of
settings, or what is wrong. It asks for your own press before anything that spends, deletes or
changes a connected service.

With an AI chosen, the chat answers first; if it is about a setting, a button stands under the
answer.

| Screen | What it is for |
| --- | --- |
| **Home** | One thing at a time: the glasses' display to try while no AI is chosen, what to set up, then the code for the phone, then a field to say which app you want. If something is missing it says what, with a button where one helps. |
| **Try it** | Answers a typed question and paints what the glasses would show, tools and apps too. While no AI is chosen, it offers only sentences that need none. **More to say** has example sentences to press. **Try it by voice** opens Even's simulator: virtual glasses in a window that listen through the computer's microphone. |
| **Apps** | Building new apps, all your apps with pictures, and the model that builds |
| **My things** | Text to send to the glasses, your papers, notes it should remember, talks, flash cards, and names it should hear correctly |
| **Connectors** | Your calendar, to-dos, notes and home |
| **Settings** | See below |

| Try it | Even's simulator |
| --- | --- |
| ![The Try it screen with a question and its answer](app-try.png) | ![The simulator: the phone page on the left, the glasses display with the app My Week on the right](simulator.png) |

*Both with a stand-in for the AI model, and a made-up calendar.*

The buttons **English** and **中文** in the menu choose the language. Chinese is Simplified or
Traditional, as your browser asks.

**Settings** changes things while the app runs. Only **A window of its own** waits for the
next start. Nothing is saved until you press **Save**; until then the menu says so, and
**Undo** takes it back.

![The Settings screen](app-settings.png)

| Setting | Choices |
| --- | --- |
| Where the answers come from | LM Studio on this computer, ChatGPT, Claude or GitHub Copilot; which model; and, when something is missing in LM Studio, what, with a button. **Choose the model that builds apps** opens that choice on **Apps** |
| **Open LM Studio's window** | On: when CanUEven starts LM Studio, its window opens too, and it stays open when CanUEven closes. Minimise the window rather than close it: closing it can end LM Studio, and with it the answers. Off: LM Studio runs hidden, and you may not be able to open it until it has ended. An LM Studio that is already running is left as it is |
| Hearing | Questions in English or Mandarin, one of them only; Simplified or Traditional characters; **Hears better** (a second speech model, about 243 MB, downloaded once, with its own licence); **Send by itself** after two seconds of quiet (needs **Hears better**, and can cut you off) |
| Updates | The version you have. **Look for an update** asks GitHub, only when you press it |
| Work IQ | Lets questions use your own work information in Microsoft 365. Off unless you switch it on |
| Thinking | Off: the model answers straight away. **Think first**: slower, can help with hard questions. **Think first, and show it** |
| Away from this Wi-Fi | An https:// address for reaching the computer from anywhere |
| A window of its own | The web browser, or CanUEven's own window: see [A window of its own](#a-window-of-its-own-optional) |
| Start it more easily | A shortcut on the desktop or in the app menu, and taking it away |

## How it works

The glasses have a microphone, a display and a touchpad, but no AI of their own. The
Even app on the phone links them to the outside world. CanUEven runs on your computer
and gives the Even app a page to open; through that page the glasses reach the model in
LM Studio.

```mermaid
flowchart LR
  G["G2 glasses<br/>microphone, display, touchpad"]
  P["Even app on the phone<br/>shows the CanUEven page"]
  subgraph PC["Your computer (Mac, Windows or Linux)"]
    B["Bridge<br/>checks the key, carries questions"]
    W["CanUEven screens<br/>Home, Apps, Connectors, Settings ..."]
    A["Your apps<br/>each in a locked box"]
    S["Speech-to-text<br/>on this computer"]
    L["LM Studio<br/>the AI model"]
  end
  C["OpenAI, Anthropic or GitHub<br/>only if you choose it in Settings"]
  M["Work IQ (Microsoft 365)<br/>only if you switch it on"]
  G <-- "Bluetooth" --> P
  P <-- "Wi-Fi or VPN,<br/>with a secret key" --> B
  B --> S
  B --> L
  B --> A
  B --- W
  B -. "only what you connect" .-> K["Your calendar, to-dos,<br/>notes and home"]
  B -. "optional,<br/>off by default" .-> C
  L -. "optional,<br/>off by default" .-> M
```

| Part | Runs on | What it does |
| --- | --- | --- |
| G2 glasses | The wearer | Record the question, show the answer. |
| Even app | The phone | Connects to the glasses over Bluetooth. Opens the CanUEven page when it scans the code, and passes sound and text between the glasses and the computer. |
| CanUEven screens | Your computer, in the web browser | What you see on the computer: see [The screens on the computer](#the-screens-on-the-computer). |
| Bridge | Your computer, inside CanUEven | A small web server (port 8787). It hands the page to the phone, checks the secret key on every request, and carries the question to the model and the answer back. Many questions, such as sums, timers and your calendar, it answers itself. |
| Your apps | Your computer, inside CanUEven | Small programs in a locked box. They draw on the glasses through the bridge. |
| Speech-to-text | Your computer, inside CanUEven | Turns the recording into text with a speech model. |
| LM Studio | The same computer | Runs the AI model. CanUEven talks to it at `127.0.0.1:1234`, so LM Studio never has to be reachable from the network. |
| Cloud model | The internet | Optional. Used only if you pick ChatGPT, Claude or GitHub Copilot in Settings, or for building on the screen Apps, and add your own API key. |
| Connected services | The internet, or your home | Optional. Your calendar, to-dos, notes and home, one by one, on the screen Connectors. |
| Work IQ | Microsoft 365 | Optional. Lets the model look up questions about your own work. Off unless you switch it on: see [Work IQ](#work-iq-questions-about-your-own-work). |

What happens when you ask the AI a question:

```mermaid
sequenceDiagram
  participant G as G2 glasses
  participant P as Even app on the phone
  participant B as CanUEven on the computer
  participant L as LM Studio on the computer
  G->>P: Tap, then your voice (Bluetooth)
  G->>P: Tap again to send
  P->>B: The recording (Wi-Fi or VPN, with the key)
  Note over B: Speech becomes text here.<br/>The sound goes no further.
  B->>L: The question as text
  L-->>B: The answer
  B-->>P: Question and answer as text
  P-->>G: Shown on the display
  Note over B: CanUEven does not save or log it.
```

## Where everything is kept

Everything CanUEven downloads or saves stays inside the project folder, except the shortcut if you
ask for one. To remove CanUEven completely, disconnect your services on the screen **Connectors** first
(that tells them to end the sign-in, where they allow it), press **Remove it** in **Settings** if you made
a shortcut, close CanUEven's start window, then delete that folder and empty the Trash or Recycle Bin. LM Studio and
its models stay; remove them separately. On Linux, a firewall rule you added: `sudo ufw delete allow 8787/tcp`.

**The shortcut**, only if you pressed its button. If the folder is gone already, delete it by hand:

| Computer | What it is |
| --- | --- |
| Windows | `CanUEven.lnk` on your desktop (Windows shows it as **CanUEven**) |
| Mac | `CanUEven.app` in `Applications` in your home folder, not the one all users share |
| Linux | `~/.local/share/applications/canueven.desktop` (or `applications/canueven.desktop` in the folder that `XDG_DATA_HOME` names) |

**Your own things.** Updates never touch them, and they are never part of the project on GitHub.
Don't share them.

| In the project folder | What it is | Where to delete it |
| --- | --- | --- |
| `bridge/.env` | Your settings, and the API keys or tokens you added | A cloud key: **Remove this key** in Settings. Anything else by hand: delete its line in the file, or the whole file to start afresh |
| `bridge/.bridge-token` | The secret key of this copy | Delete the file; the next start makes a new one, and every code a phone scanned stops working |
| `bridge/.bridge-seal` | The secrets in the code the phone scans | Do not delete this one alone: a code from before the update would work again. Delete `.bridge-token`; the next start makes both new |
| `bridge/apps/` | Apps and pages the AI built, with the words you asked for them in and up to ten earlier versions. Also [what each app has kept](security.md#what-the-apps-for-work-keep), the included ones too, what each may look at, and which included ones you put away | Apps |
| `bridge/kept/remembered.json` | What you asked it to remember | My things |
| `bridge/kept/reminders.json` | Reminders for another day, with their words. **Forget everything** deletes them | Say "cancel the ... reminder" |
| `bridge/kept/papers/` | The text of the papers you added, not the files themselves | My things |
| `bridge/kept/talks/` | Your talks | My things |
| `bridge/kept/cards/` | Flash cards you kept | My things |
| `bridge/kept/my-words.txt` | Names and words it should hear correctly | My things |
| `bridge/kept/connectors.json` | What you connected, with its address, key or sign-in | Connectors |
| `bridge/kept/assistant.json` | What you switched off under What the assistant may use | That screen: switch it back on |
| `bridge/kept/forgot-at` | When you last said "forget everything": the time, nothing else | By hand |

These are ordinary files and not encrypted. Whoever can use your account on the computer can read
them, so keep no passwords or card numbers there.

**What CanUEven downloads and needs itself**

| In the project folder | What it is |
| --- | --- |
| `bridge/node_modules/` | The app's parts, and the program that draws the window if you switched that on |
| `bridge/models/` | The speech model. With **Hears better** also `sensevoice-small/`; untick it in Settings before you delete that folder |
| `bridge/.local/` | The private copy of Node.js, if one was needed (`node/`). A downloaded update that waits for the next start (`update/`), the files the last update replaced (`previous/`), and small notes about both. A list of the app's parts with their sizes (`parts.json`), to notice damaged ones, and while they are repaired the new ones (`parts-...`). What you answered about the shortcut, and where it is (`shortcut.json`). npm's own copies of downloads, and Microsoft's Work IQ program if you chose it (`npm-cache/`). GitHub's program for Copilot if you chose it (`copilot/`). The window's own data. With a speech command of your own (`STT_CMD`), each recording for as long as the command reads it (`tmp/`) |
| `bridge/window-not-available.txt` | Only where the window of its own was switched on and the computer did not allow it: the reason, and what stops another try at every start |

**On the phone**, the page keeps a small note of the language, the letter size, and which first steps
and tips it has shown and, if the Even app drops a part of the code, the secret that lets this page in, until it
is closed. It holds nothing you said.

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
| Times or days are wrong after the computer changed its time zone, on a journey for example | Restart CanUEven: close its window and start it again. |
| Home: the model is not ready | Open LM Studio, or press **Start LM Studio's server** on Home. Home notices by itself when it is back. |
| LM Studio does not open: it is in the Task Manager, but no window comes | It may be running hidden, as CanUEven up to 0.7.0 started it. On Windows press **Ctrl+Shift+Esc**, choose LM Studio, press **End task**, then press **Start LM Studio's server** on CanUEven's Home screen: LM Studio opens with its window, and the answers come back. If it comes back hidden after every restart, switch off its start at login in LM Studio's own settings. If it has a button in the task bar and still shows nothing, its window can lie outside the screen: click that button, then press **Windows key + Up**. In CanUEven's **Settings**, leave **Open LM Studio's window** ticked. If LM Studio is installed in a place of your own choice, CanUEven does not find its program and still starts it hidden: write that place into the file `bridge/.env`, as `bridge/.env.example` shows at `LM_STUDIO_PROGRAM`, and start CanUEven again. |
| Home: `Scan the code again with your phone. Until then, people on your Wi-Fi can read along. Timers and lists that are on the phone now end with the scan.` | Your phone still uses a code from before an update. Press **Show the code for the phone** under that line and scan it. The line goes by itself. |
| Answers are empty, strange or only marks | The model that is loaded in LM Studio may be made for something else, reading text in pictures for example. On Home, press **Always use one model** (or **Change**) and choose another one. A chat model that can also see pictures is fine. |
| Home: `... did not load` | Most likely there was not enough memory. If another model is loaded in LM Studio, Home names it, and **Unload the other model** (or **models**) makes room: nothing is deleted. CanUEven never unloads a model for this by itself. Otherwise close some programs and press **Try again**, or choose a smaller model there. |
| Home: `LM Studio no longer has ...` | The chosen model was deleted in LM Studio. Choose another one in the list under it and press **Use this model**. |
| Home: LM Studio has no chat model | Press **Download ...** under it: LM Studio fetches a model that suits the computer, and CanUEven loads it. Or download any chat model in LM Studio's Discover tab. |
| Home or Settings: `LM Studio asks for an API token` | **Require Authentication** is switched on in LM Studio. On your own computer you can switch it off there (Developer tab, Server Settings). On a work computer leave it on. Either way you can create a token there (**Manage Tokens**) and paste it in Settings. Only a person can create a token, so CanUEven cannot do that part. |
| The download of a model stops with `LM Studio's catalogue has no ... any more` or `This LM Studio is too old ...` | Download any chat model in LM Studio's Discover tab; CanUEven uses it. Updating LM Studio brings the download button back. |
| Home: speech-to-text is not ready | The first start needs internet once, for the speech model. Home and the start window say why it could not be fetched and what to do. Where the network stopped it, Home also has **Copy the text for IT**: every name a first start needs, in one request. The start window has one more line, `For IT or a helper:`, with the name of the server and a code: copy that line when you ask somebody, and only that one: an address further up in the window holds the key to CanUEven. `ENOTFOUND` means the name of the server was not found, `ECONNRESET` or `ETIMEDOUT` that something on the way ended the connection or let it wait, a code with `CERT` in it that the certificate was not accepted, `HTTP 403` that it was refused, `NOTHING_YET` that nothing arrived for a minute and CanUEven still waits. If it names `us.aws.cdn.hf.co`, the network lets huggingface.co through but not the server that sends the file: IT has to allow that one too. Two names, such as `huggingface.co > another name`, mean that the download was sent on to a server CanUEven does not know, most likely a sign-in page or block page of your network (its name can be your company's): the first name is the one to allow. A code that begins with `PROXY` is about the proxy of the network: `PROXY_REFUSED, HTTP 403` it said no, `HTTP 407` it wants a sign-in, `HTTP 502`, `503` or `504` it could not get there; `PROXY_NO_ANSWER` it took the request and gave no answer, `PROXY_CONNECTED` it said yes and the connection broke all the same, `PROXY_UNREACHABLE` it could not be reached itself. CanUEven tries again in a few minutes (later less often, once an hour at the least) or when you ask a spoken question. If the network refused the download, CanUEven does not ask again by itself: once IT has allowed it, start CanUEven again. Typed questions work meanwhile. If a file of the standard speech model was damaged, CanUEven notices that and fetches the model again by itself. |
| The start window says files `are damaged or gone` | Nothing to do: CanUEven fetches its parts again, once, and then opens. It needs the internet and about 1 GB of free room for that. If it did not work, connect to the internet and start CanUEven again. |
| The start window says files `that were just repaired are damaged or gone again` | A security tool, or a program that synchronises the folder, may be changing them, so CanUEven does not fetch them at every start. On a company computer, ask IT. On your own computer, keep the folder out of the synchronised ones; then close CanUEven, delete the folder `bridge/node_modules` and start again. |
| The start window says `A program file of CanUEven is gone` | A security tool may have removed it, so CanUEven does not fetch it again by itself. On a company computer, ask IT. On your own computer, once you know why it went: close CanUEven, delete the folder `bridge/node_modules` and start again. |
| `CanUEven couldn't start` | It says why. Another copy running: close it, then press **Try again**. Another program using the address CanUEven needs: that can be a CanUEven started from another folder. Close it, or set `PORT` to another number in `bridge/.env`, then press **Try again**. |
| The start window says `CanUEven is already running` | It was still running from before, and nothing is wrong. Its screen comes back by itself; if it does not, copy the address shown below that line into a web browser on this computer. |
| The start window says `Another program on this computer is using port 8787` | Nothing to do on the computer: CanUEven took the next free number and keeps it. If a phone was connected before, scan the new code on Home. On a company computer, tell IT the new number. If CanUEven is still open in another window, close that one. |
| The start window says `Another program on this computer is using the address CanUEven needs` | CanUEven keeps to a number that was chosen before (the line `PORT` in `bridge/.env`), or that your own address (`REMOTE_URL`) leads to. The other program can be a CanUEven that you started from another folder. Close it and start CanUEven again. On a company computer, ask IT before the next step. Or change the line to another number, such as `PORT=8790`, start again, and scan the new code on Home with the phone. |
| The start window says `This computer does not let CanUEven use its address` | No program holds the number, but the computer keeps it for itself, as Windows can. Do what the line says: it names the file and the line to change. Start CanUEven again, and scan the new code on Home with the phone. On a company computer, tell IT the new number. |
| The start window says the file with the key `was damaged` or `is gone` | Damaged: CanUEven made a new key; scan the new code on Home with the phone. Gone, while CanUEven is running: close it (its start window too) and start it again for a new key. |
| The start window says `This file was started without the rest of CanUEven` | The ZIP was not unpacked, or the start file was moved or copied. Do [Step 1](#step-1-download-canueven-once) again, and start the file inside the unpacked folder. On Windows, a folder on a network drive has to be copied to the PC. |
| The start window says the download did not finish or was cut off, or that it could not find the internet | Check the internet connection and that about 1.5 GB of disk space is free, then start the file again. Nothing half-done is used. |
| The start window says that nodejs.org or registry.npmjs.org could not be reached, that the download was refused, or that a security check stands in between | On a company computer, ask IT whether the site it names is allowed, and ask for all the names in [On a company computer](#on-a-company-computer) at once: the next one would be the next to stop it. On your own network, try again later. |
| The start window says `The disk is full`, or that CanUEven may not save in this folder | Free about 1 GB, or move the CanUEven folder into your own user folder, and start it there. If it happened during an update, CanUEven goes on as it was: free about 1 GB, then download the new version again in Settings. |
| The start window says `Another program is holding a file` | Often a virus scanner that looks at the new files, or a CanUEven that still runs. Close CanUEven, wait a minute, then start again. |
| The start window says `another start is fetching them` | Nothing to do: the start file was opened twice, and this window waits for the other one. |
| Windows says `Smart App Control` blocked the start file | There is no **Run anyway** for it: see **First start on Windows** in [Step 2](#step-2-start-canueven). |
| A security prompt or a block that names **Electron** | That is the program for the window of its own. From 0.5.0 it is fetched and started only when **Settings**, **A window of its own** is **On**. Choose **Off**, press **Save** and start again. |
| The window of its own is switched on, but the app opens in the web browser | The program could not be fetched or started on this computer. Settings says why under **A window of its own**; choose **On** and press **Save** to try once more. The browser shows the same screens. |
| Settings, Updates: `GitHub is not answering this network right now` | The network does not let GitHub through, or too many people on it asked at once. Nothing was changed. Try later or on another network. |
| Settings, Updates: `... is not the file GitHub holds`, or another reason ending in `so it was not used` | The download did not match GitHub's own copy, so nothing was installed. Press **Look for an update** and download again. If it keeps happening on a company network, the network is changing the download: use another one. |
| The start window says `Update: the downloaded version was not installed` | Everything was put back and CanUEven started as it was. **Settings > Updates** says why; download it again there. |
| The simulator's display says `Closed with a double tap` | A double click is the double tap that closes an app on the glasses. Press **Click** once to open it again. |
| The phone can't open the page | Firewall or Wi-Fi: see the first-start notes in [Step 2](#step-2-start-canueven) and [Same Wi-Fi](#same-wi-fi). On Home, open **It does not connect**. On an iPhone: **Settings**, **Privacy & Security**, **Local Network**, allow Even. Home names the port under the code: on a company computer, that is the number IT needs. |
| The computer has several network addresses | The likeliest one comes first. If the phone can't connect, pick another one under the code on Home. |
| No **Scan QR** button in the Even app | Do [Step 4](#step-4-prepare-the-phone-once). |
| Glasses or phone: `This code is old. Scan the one on CanUEven's Home screen.` (a phone's camera shows `This code is old. Scan the new one on your computer.`) | Scan the code on Home again. |
| Phone: `Can't reach the computer...` | Start CanUEven on the computer and keep it awake. Put the phone on the same Wi-Fi. Scan the code again. |
| Glasses: `The microphone didn't start` | Allow the microphone for the Even app in the phone's settings, then tap to try again. It also shows when the microphone did not come on within 30 seconds. |
| Glasses: `I heard nothing` | Speak after `Listening` appears, then tap. The microphone stops by itself after 30 seconds. |
| Names or Mandarin are misheard | In Settings, under **Hears better**, press **Set it up for me**, and add names under **Names** on My things. |
| Glasses: `No answer. Is the computer asleep?` Phone: `The computer does not answer. It may be asleep: wake it up.` | Wake the computer up. An answer that still comes is shown. If the computer is awake, look whether CanUEven is still running there and whether the phone is on the same Wi-Fi. [Every day after that](#every-day-after-that) says how to keep the computer awake. |
| Glasses: `The computer took too long to answer` | It may still be loading the model, or the model is slow on this computer. Ask again in a moment. If it keeps happening, see **Answers are slow** below. |
| Glasses: an answer ends with `...` | It was longer than the model may write. Swipe down on the last page for more, or ask for a shorter answer. |
| The answer says the model used all its room for thinking | Do what it says: it names **Thinking** in Settings only when switching it off would help. Otherwise choose a model that doesn't think before answering, or raise `MAX_TOKENS` in `bridge/.env`. |
| An app is not opened by its name | Say "show my apps" and choose it there. |
| An app shows made-up meetings marked SAMPLE | Connect your calendar on the screen **Connectors**, then open the app again and tap yes. |
| "What is on my calendar today?" shows an old entry, or misses a new one | Some calendars renew their private address only now and then. Try again later. |
| An app "could not be built", or stops part-way | Use a larger model made for code, or a [cloud model for building](apps.md#which-ai-should-build-it), then press **Try again**. If Settings shows the model in memory with less room than 16,384 tokens, the computer could not give more; a smaller model leaves more room. |
| A page on the screen Apps doesn't react to the keyboard | Click inside it first, and again after Esc, which takes the keyboard out of it to **Close**. |
| A cloud key is refused | Paste it again in Settings. Check that the account has billing set up. |
| Settings: `The settings file could not be read, so nothing was changed` | Your computer user may not open `bridge/.env`, for example because another user owns it. Give your own user the right to read and change it, then save again. Nothing in it was lost. |
| The cloud model you want is not in the list | Choose **Another model: type its name** at the end of the list. |
| Saving Work IQ: `LM Studio did not let CanUEven use Work IQ` | In LM Studio's Server Settings, switch on **Require Authentication** and **Allow calling servers from mcp.json**, and use a token that may use them. |
| Saving Work IQ: `LM Studio asks for an API token` | Create a token in LM Studio (**Manage Tokens**) and paste it in Settings. |
| Saving Work IQ: `Work IQ's licence terms have not been accepted on this computer` | Read Microsoft's terms at https://github.com/microsoft/work-iq. Only if you, or your company, accept them: run `npx -y @microsoft/workiq accept-eula` in Terminal, then save again. |
| Saving Work IQ: `Could not start the Work IQ program` | It needs Node.js: install the LTS version from nodejs.org and start CanUEven again. The first start also needs the internet, to download the program. |
| A work question gets `Work IQ could not answer. It said: ...` | The words after "It said" are Microsoft's. For a sign-in problem, run `npx -y @microsoft/workiq auth login` in a terminal. |
| Glasses: `Work IQ is on, so this computer only answers over an encrypted connection` | Set up [From anywhere](#from-anywhere), then scan the code on Home again. |
| A work question ends with `(not from Work IQ)` | The model did not look it up, so the answer is a guess. Ask again in other words, or choose a model that handles tools well (Qwen3 did in testing). |
| Glasses: `The model tried to use Work IQ but wrote the request out as text` | Through LM Studio, that model does not handle tools well: choose another one in Settings, or use Microsoft's Work IQ program, where CanUEven reads such a request back. |
| Answers are slow | In Settings, leave **Thinking** off. Use a smaller model. If more than one model is loaded in LM Studio, unload there the one you do not need. The first question after a model loads is the slowest. |
| Mandarin is heard as English, or the other way round | Choose a single language in Settings. |

## What comes next

1. **Try it on real glasses, and write down what works.** One person has tried CanUEven with real G2 glasses, but whether the display,
   the taps, the microphone and the answers worked is not known. This is still the main open step.
2. **Everyday use.** Loading by code stops when the phone locks. The lasting route is to
   package the app and install it on the owner's phone as a beta tester (`evenhub pack`,
   then invite their email). That needs the bridge on a stable `https://` address: see
   [From anywhere](#from-anywhere).
3. **Real accounts.** The connectors and a paid model for building apps, tried by someone who has
   them. The same for Work IQ, by someone whose company has it.
4. **Somebody else tests the locked box**, before apps are passed from one person to another.
5. **A shared, hosted computer** for several people needs a sign-in for each person first. The
   conditions are in [docs/security.md](security.md).

## For developers

<details>
<summary>Commands, files and settings by hand</summary>

Run these in the `bridge` folder (Node.js 20.17 or newer).

| Command | What it does |
| --- | --- |
| `npm ci` | Downloads exactly the parts in `package-lock.json`, with those for the checks and for the window. The start files use `npm install --omit=dev` (in `app/fetch-parts.mjs`), which leaves those out. To add or change a part, use `npm install <part>`. |
| `npm start` | What the start files run: the app in the web browser, or in its own window if that is switched on |
| `npm run browser` | The same screens in the web browser, with the bridge in the terminal |
| `npm run bridge` | Only the bridge |
| `npm test` | The automated checks: it prints what failed and a last line with the count. `npm test -- orders` runs one file of them (`test/orders.test.mjs`), `npm test -- --near` only those that fit what you changed, which does not replace the full run |
| `npm run qr`, `npm run url`, `npm run sim` | The phone's code in the terminal, its address, Even's simulator |

`test/run-simulator-test.sh` runs the full spoken-question test in the simulator (Linux),
with a stand-in for LM Studio (`test/standin_lmstudio.py`) and one that plays recordings
into it (`test/feeder.py`). `test/try-glasses.sh` tries things there step by step and saves pictures.
`test/day-in-simulator.mjs` plays a made-up day on the first screen there, with the clock moved on and the
connection cut (a minute; add a folder and `zh` for Chinese).

| File | What it is |
| --- | --- |
| `mac-start.command`, `windows-start.bat`, `linux-start.sh` | The start files. The one for Linux runs the one for the Mac |
| `bridge/app/` | `launch.mjs` opens the app in the browser or, when the window is switched on, finds or fetches Electron; `window.mjs` holds those rules; `main.cjs` is the window, `splash.html` its starting screen, and `preload.cjs` passes that starting screen its lines (and nothing to the bridge's own screens); `fetch-parts.mjs` fetches the app's parts for the start files and for an update, and says what went wrong; `parts.mjs` looks for damaged parts at a start and fetches them again; `again.mjs` asks a CanUEven that is running already to show itself |
| `bridge/start.mjs` | Starts LM Studio's server and the bridge |
| `bridge/app/shortcut.mjs` | The shortcut on the desktop, in Applications or in the app menu: making it, finding it again, removing it |
| `bridge/app/print.mjs` | What the start window says, and the small helper that prints it, so that a window that stands still does not hold up the answers |
| `bridge/server.mjs` | The bridge |
| `bridge/panel.html`, `bridge/panel.js` | The app's screens |
| `bridge/app.html` | The page the Even app opens; it drives the glasses |
| `bridge/features/` | What CanUEven does besides answering, one file each: recognises "set a timer" and the like, and what the model is asked. `index.mjs` says how to add one |
| `bridge/glasses/` | The tools on the glasses, one file each: what is drawn, and what taps and swipes do. `index.js` says how to add one |
| `bridge/panel/` | The parts of **My things**, **Apps**, **Connectors**, **Try it** and the set-up steps on Home (`try-first.js` for what can be tried there without an AI, `lens-paint.js` for the display as the glasses paint it), and the Chinese words (`words.js`; `screens.js` for the menu, **Home** and **Try it**; `settings-words.js` for **Settings**, **Connectors** and **My things**) |
| `bridge/glassapps/` | Apps on the glasses: the locked box, what an app can do (`api.md`), the trial run, and the 28 included ones (`included/`) |
| `bridge/builder/` | Has a model write an app: the wish, the instructions, the check of what came back |
| `bridge/connectors/` | Calendars and other services (`api.md`) |
| `bridge/papers/` | Reads PDF and Word files and finds the sentence that answers |
| `bridge/speech.mjs`, `bridge/listening.mjs`, `bridge/answers.mjs` | The model behind **Hears better**, listening while you speak, and changing an answer |
| `bridge/apps.mjs` | Pages the AI builds for the computer: the instruction to the model, the saved pages, the locked frame's rules |
| `bridge/providers.mjs` | LM Studio, OpenAI and Anthropic |
| `bridge/copilot.mjs`, `bridge/copilot-part.mjs`, `bridge/copilot-models.mjs` | GitHub Copilot: asking it, fetching GitHub's program, and which models may be used. `bridge/app/copilot/` pins the program. `node test/real-copilot.mjs` fetches the real program and runs the checks with it |
| `bridge/workiq.mjs`, `bridge/mcp.mjs` | Work IQ: its rules, and starting Microsoft's Work IQ program and talking to it |
| `bridge/tools.mjs` | The terminal helpers behind `npm run qr`, `npm run url` and `npm run sim` |
| `bridge/settings.mjs`, `bridge/lmstudio.mjs`, `bridge/lib.mjs` | Settings, starting LM Studio and the model offered for it, helpers |
| `bridge/update.mjs` | Updates from inside the app: the check, the download and its comparison with GitHub, and putting a version in place at the next start |
| `CHANGELOG.md` | What changed in each version |
| `docs/` | The guides: `guide.md`, `glasses.md`, `apps.md`, `connect.md`, `security.md`, `work-iq.md`, `tested.md`, `known-faults.md`, `licences.md`, and the pictures |
| `bridge/test/` | The automated checks. `real-start.mjs` is not one of them: it uses the start file for real, downloads included, and is run with `node test/real-start.mjs`. `real-shortcut.mjs` does the same for the shortcut |
| `.github/workflows/checks.yml` | Has GitHub run the automated checks on its own Linux, Windows and macOS machines, and use the start file for real on each of them: for every pull request, a draft one too, and for every push to the default branch. Two or three machines share the check files out between them, so that it is quicker. The two Macs do so with a different Node.js each: a fault that needs a Mac and the other version is not seen. A pull request that is in conflict with the branch it asks to go into gets no run until that is settled. Those runs can only read the repository and are handed none of the owner's keys or secrets. Their results are on the repository's **Actions** page |

To publish a new version: raise `version` in `bridge/package.json` and
`bridge/package-lock.json`, add an entry to `CHANGELOG.md`, bring the first lines of `docs/known-faults.md` and
`docs/tested.md` up to that version, and push to the default branch. Copies with a lower number are offered it when their owner presses **Look for
an update**; GitHub takes about five minutes after a push before the check sees
it. `npm test` checks that the version in `package.json`, both places in
`package-lock.json` and the first heading of `CHANGELOG.md` (`## <version>`) agree. If
the parts in `package-lock.json` changed, also raise `DEPS` in both start files, then
put the new `DEPS` and the fingerprint that `npm test` prints in `PARTS` in
`bridge/test/start-files.test.mjs`; `npm test` fails until you do. An update never
writes to `bridge/.env*`, `bridge/.bridge-token`, `bridge/.bridge-seal`, `bridge/apps/`, `bridge/kept/`, `bridge/models/`,
`bridge/.local/`, `bridge/node_modules/` or `bridge/window-not-available.txt` (the list
is `isProtected` in `bridge/update.mjs`); a copy that is a Git checkout is left alone,
and is updated with `git pull`.

The Settings screen writes `bridge/.env`. Less common settings can be added to that
file by hand; all of them are explained in `bridge/.env.example`. A setting written
twice is read from its last line; saving it in Settings changes every copy (the first
takes the new value, the others are removed).

| Setting | Default | Meaning |
| --- | --- | --- |
| `PROVIDER` | `lmstudio` | `lmstudio`, `openai`, `anthropic` or `copilot` |
| `LLM_MODEL` | the model loaded in LM Studio | Which model to ask. Home and Settings write it. `LMSTUDIO_LAST_MODEL` keeps the one chosen in LM Studio while a cloud service is in use |
| `STT_LANGUAGE` | `en,zh` | Languages to listen for; `auto` for any language Whisper knows. Settings shows and keeps a value its list does not offer. |
| `BETTER_HEARING` | `0` | `1` is **Hears better** in Settings |
| `SEND_AFTER_PAUSE` | `0` | `1` sends the question when you stop speaking; only with `BETTER_HEARING=1` |
| `STT_CHINESE` | `simplified` | `simplified` or `traditional` |
| `STT_MODEL` | `Xenova/whisper-base` | The speech model; `Xenova/whisper-small` is more accurate and slower |
| `BUILD_PROVIDER`, `BUILD_MODEL` | not set | The model that builds apps, if it is not the one for questions. The screen Apps writes them. |
| `FORGET_AFTER_MIN` | `10` | Idle minutes until the conversation is forgotten |
| `THINK` | `0` | `1` lets a model that can think do so before it answers |
| `SHOW_THINKING` | `0` | `1` shows the model's thinking, then only the answer |
| `LLM_CONTEXT` | `16384` | The room, in tokens, a model in LM Studio is loaded with. `0` leaves it to LM Studio. |
| `START_LM_STUDIO` | `1` | `0`: CanUEven does not start LM Studio or its server by itself |
| `LM_STUDIO_WINDOW` | `1` | `0`: LM Studio is started without its window. Settings writes it. |
| `LM_STUDIO_PROGRAM` | the usual places | LM Studio's program, with its whole path, if it is installed somewhere else |
| `REMOTE_URL` | not set | An `https://` address for use away from the Wi-Fi |
| `SYSTEM` | short plain answers | The instruction given to the model. Your own replaces CanUEven's, and with it the reminder to answer Chinese questions in Chinese. |
| `MAX_TOKENS` | `1024` with LM Studio | Longest answer |
| `PORT` | `8787` | The bridge's port. If another program holds 8787, CanUEven writes the next free one here (up to 8807). |
| `OWN_WINDOW` | not set | `1` opens the app in a window of its own (Electron, fetched at the next start), `0` or not set in the web browser. Settings writes it. |
| `LOG_TEXT` | `0` | `1` prints questions and answers, for troubleshooting |

</details>
