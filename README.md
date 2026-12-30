<p align="right"><a href="README.zh-CN.md">简体中文</a></p>

<h1 align="center">CanUEven</h1>
<h3 align="center">See what is next, and ask out loud, on your Even Realities G2 glasses.</h3>
<p align="center">A free program for your own computer. An AI on that computer answers you, through the free program LM Studio.<br>Or you choose a service such as ChatGPT or Claude.</p>

<p align="center"><img src="docs/readme/front-day.png" width="520" alt="The glasses in the morning: 9:12 AM, next at 10:30 call the plumber, in 1 hour 18 minutes, and the day's four reminders on one line"></p>

<p align="center"><b>This is a beta. So far one person has tried it on real glasses, and we do not know yet what worked.</b> The pictures come from the program itself, with made-up data. <a href="#what-was-tested-and-what-was-not">What was tested</a></p>

- **Your day at a glance.** Say "Remind me today at 5 PM to buy flowers". The glasses then show what is next and how long you have.
- **Take it along.** Copy a door code or a short list on your computer and press **Ctrl+V** on Home (**Cmd+V** on a Mac). It is on your glasses, until midnight at the latest. Home offers this once an AI is chosen and your glasses are connected. [More](docs/glasses.md#take-it-along)
- **Ask in your own words.** "Set a ten minute timer for the pasta and add milk to my list." Or get an app of your own: "Make me an app that counts my push-ups."

**Top privacy means LM Studio. With ChatGPT, Claude or any other service on the internet, assume that nothing you say is private.**

<p align="center"><a href="#start"><b>Try it without glasses</b></a> · <a href="https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip">Download (ZIP)</a> · <a href="docs/guide.md">Full guide</a></p>

## What it can do

<p align="center">
<img src="docs/readme/assistant.webp" width="410" alt="Say it once: set a ten minute timer for the pasta, add milk to my list, and remind me at five to call Priya. The glasses show all three done.">
<img src="docs/readme/front-along.png" width="410" alt="A card taken along: Room B2.14, door code 0917#, the code in large figures">
</p>

- **Tap, speak, tap,** in English or Mandarin. It often mishears words, more so in a noisy room; **Hears better** in Settings helps ([measured](docs/tested.md#on-the-glasses)). [Everything you can say](docs/glasses.md)
- **You keep the last word.** "Undo" takes back a timer or a list. Sending, spending, deleting apps or notes, and any change in a connected service wait for your tap.
- **Questions of any kind** need an AI. It can be wrong. Do not rely on it for medicine, contracts or an emergency.
- **28 apps are included.** **Home By**, for example, says when you can really go home. [All the apps](docs/apps.md)
- **Your own apps.** A simple counter is made at once. For most other wishes an AI writes the app, and a small one on your computer often fails (3 of 8 simple wishes came out right in our test). ChatGPT and Claude have not been tried for it.

<p align="center"><a href="docs/apps.md"><picture><source media="(max-width: 600px)" srcset="docs/readme/apps-tall.png"><img src="docs/readme/apps.png" width="830" alt="Sample screens of eight included apps: Next Meeting, Time Plan, Speaking Time, Day Board, Friend Sky, Focus Tree, Look Up and Spin It"></picture></a></p>

## Start

> [!IMPORTANT]
> **On a computer from work, ask IT before you download or paste anything.** The guide has [one list of what IT would have to allow](docs/guide.md#on-a-company-computer). If something is refused or blocked there, stop and ask IT. Do not use the one line to get past a refused file, or the other way round.

Already have CanUEven? Do not download it again: open **Settings**, **Updates** in it.

### 1. Get it running

You need about 1.5 GB of free space. Paste the line for your computer and press Enter. It downloads CanUEven from GitHub into your user folder and starts it. If CanUEven is still open, close it first.

You have the ZIP already, or the line does not work on your own computer? Open **By hand** below.

<details open>
<summary><b>Windows</b> (10 or 11)</summary>

Press the Windows key, type **Terminal** (on Windows 10: **PowerShell**), press Enter, and paste:

```
cmd /c "cd /d %USERPROFILE% && curl -fL https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip -o CanUEven.zip && tar -xf CanUEven.zip && CanUEven-main\windows-start.bat"
```
</details>
<details open>
<summary><b>Mac</b> (Apple silicon, macOS 14 or newer)</summary>

Press Command and Space, type **Terminal**, press Return, and paste:

```
cd ~ && curl -fL https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip -o CanUEven.zip && unzip -oq CanUEven.zip && bash CanUEven-main/mac-start.command
```
</details>
<details>
<summary><b>Linux</b>: click to open</summary>

Open a terminal and paste. The line needs `curl` and `unzip`; if one is missing, start by hand.

```
cd ~ && curl -fL https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip -o CanUEven.zip && unzip -oq CanUEven.zip && bash CanUEven-main/linux-start.sh
```
</details>
<details>
<summary><b>By hand</b>, with the ZIP: click to open</summary>

1. [Download the ZIP](https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip) and unpack it into your own user folder, not Documents or Desktop: those are often copied to the internet. On Windows, right-click it and choose **Extract All**.
2. Open the new folder (and the folder inside it, if there is one). Double-click `windows-start.bat`, or `mac-start.command` on a Mac. On Linux, right-click `linux-start.sh` and choose **Run as a Program** (or type `bash linux-start.sh`).
3. Your own computer may refuse at first. If a computer from work refuses, stop there and ask IT.
   - Windows: **More info**, **Run anyway**. No such button? In the [guide](docs/guide.md#step-2-start-canueven), open **First start on Windows**.
   - Mac: **Done**, then **System Settings**, **Privacy & Security**, **Open Anyway**.
</details>

The first start takes a few minutes. Leave the start window open: closing it stops CanUEven. It uses Node.js 20.17 or newer, or fetches its own copy. Your computer may ask whether **Node.js** (on a Mac, **node**) may accept connections. The phone needs that: on your own computer, allow it for private networks. On one from work, ask IT first.

**Your web browser opens on Home. Press one of the three sentences.** They need no glasses, no account and no AI. Nothing opens, or the window shows an error? [What to do](docs/guide.md#if-something-doesnt-work)

<p align="center"><img src="docs/readme/front-home.png" width="720" alt="Home on the computer, headed Try it now: the glasses' display shows a push-up counter at 12, with buttons for the touches and three sentences to press"></p>

### 2. Choose who answers

On Home, press **Ask it anything: choose an AI**. If you are not sure, take LM Studio.

- **LM Studio: free and the most private.** Install it from [lmstudio.ai](https://lmstudio.ai) (it has its own terms), open it once, then press the button on Home for the model it offers. That is a download of 4 to 8 GB, once. If LM Studio has several models, the one loaded there answers. To pick one for good, press **Always use one model** on Home. Take a chat model, not one made only for reading text in pictures.
- **ChatGPT or Claude: not private.** You need an API key and pay per question ([OpenAI key](https://platform.openai.com/api-keys), [Claude key](https://platform.claude.com/settings/keys)). A chat subscription is not a key.
- **GitHub Copilot: not private.** You need a paid plan and a [Copilot key](https://github.com/settings/personal-access-tokens/new?name=CanUEven&expires_in=30&user_copilot_requests=read). With a plan of your own, GitHub may train its AI with what you send, unless you switch that off there. Nobody has tried it with a real key yet. [Read this first](docs/guide.md#use-github-copilot-instead-cloud)

### 3. Connect your glasses

You need G2 glasses and a phone with the Even app, on the same Wi-Fi as the computer.

1. Once: sign in at [hub.evenrealities.com](https://hub.evenrealities.com) with your Even app account. Then close the Even app fully and open it again.
2. No code on Home yet? Press **I have the glasses: connect them** or **Show the code for the phone** there, whichever you see.
3. In the Even app: **Even Hub**, **Scan QR**, and scan the code on Home. The code hides after the scan; that is normal. Allow the microphone. On an iPhone, also allow the app to find devices on your local network.
4. The glasses show **Tap and ask**. Tap, ask, tap again. A double tap goes back.

It does not connect? [The usual reasons](docs/guide.md#if-something-doesnt-work).

**Each day:** double-click the start file in the CanUEven folder and scan the code. If you pasted the line, that folder is `CanUEven-main` in your user folder. After your first question on the glasses, Home offers a shortcut. Keep the computer awake, and the phone unlocked with the Even app open. If the phone locks, scan the code again. No code on Home? Press **Show the code for the phone**.

### From anywhere

To use the glasses away from your Wi-Fi, put [Tailscale](https://tailscale.com) on the computer and the phone, switch it on, and pick **From anywhere, with the VPN on** under the code ([steps](docs/guide.md#from-anywhere)). On work devices, ask IT first. Do not use a public tunnel service: it puts CanUEven on the open internet.

On the same Wi-Fi, people who only listen cannot read what you say. Somebody who tampers with the network can, so use one you trust ([more](docs/security.md#the-same-wi-fi)).

## Private by default

- **What stays:** your voice becomes text on your computer, and with LM Studio an AI there answers. CanUEven does not log or save questions and answers. LM Studio keeps its own logs on your computer.
- **What leaves:** with ChatGPT or Claude, your questions go to that company; with GitHub Copilot, to GitHub and the company that made the model. A service you connect, or Work IQ (your work mail and calendar), is asked over the internet.
- **What your apps have saved** stays, unless you switch that on and then tap **Send**, each time. Even then your notes, papers and talks, and CanUEven's own timers, reminders and lists, never go along (what an app has saved itself can contain such words). An app that asks the AI itself sends its own question in any case, and that can contain what it saved. [The exact rules](docs/security.md#the-apps-switch-an-app-after-a-tap)
- **What we cannot promise:** the Even app carries sound and text, and Even does not say what it sends on. Ask IT before company information goes through the glasses. [The full picture](docs/security.md)

## What was tested, and what was not

**On real glasses:** one person with G2 glasses has tried CanUEven, and was confused. A vision model (one that can see pictures) was in use in LM Studio, so that CanUEven seemed broken, and the QR code disappeared. We do not know which model it was, nor what worked: the display, the taps, the microphone or the answers. Since version 0.7.4, Home says which model answers when LM Studio has several, and how to get the code back. Nobody has tried that on real glasses yet.

**As far as we know, nobody has tried:**

- CanUEven on a Mac, from the start to a spoken answer
- a paid key for ChatGPT or Claude, or a real key for GitHub Copilot
- a real calendar or other account, or a real Microsoft sign-in
- a real VPN, which **From anywhere** needs
- a real company network with a proxy or certificates of its own
- the one line for Windows under **Start**, on somebody's own computer
- breaking out, on purpose, of the closed box that apps run in

No native reader has read the Chinese words.

**What was tried:** one person used version 0.7.0 on a Windows computer with the real LM Studio, on December 29, 2026. Questions were answered. A day later, version 0.7.3 was installed there from **Settings**, **Updates**. That was ordinary use, not a test of every part. Automated checks cover much of the rest, mostly on Linux and with stand-ins for the AI, the phone and the glasses. GitHub is set up to run them on Windows and Mac machines too; the badge at the foot of this page shows the result. Parts of the glasses' screens were tried in Even's simulator.

**What to expect:** plain orders like the ones on this page do not need an AI. When you word them freely, a small AI model often gets them wrong or does nothing. [The details](docs/tested.md) · [Known faults](docs/known-faults.md)

## Updating CanUEven

**Settings**, **Updates**, **Look for an update**, **Download version**. Then close CanUEven (its start window too, not only the page in the browser) and start it again. Your things stay. [More](docs/guide.md#updating-canueven)

Coming from 0.6.0 or earlier? Every phone has to scan the code again before you leave the house, and timers and lists on the phone end with that. [What to do first](docs/guide.md#new-after-an-update-from-060-or-earlier)

## Help and more

[Something does not work](docs/guide.md#if-something-doesnt-work) · [How do I ...?](docs/guide.md#how-do-i-) · [Full guide](docs/guide.md) · [Glasses](docs/glasses.md) · [Apps](docs/apps.md) · [Connectors](docs/connect.md) · [Privacy and security](docs/security.md) · [Work IQ](docs/work-iq.md) · [Other people's work](docs/licences.md) · [What changed](CHANGELOG.md)

<details>
<summary>Your files, and how to remove CanUEven</summary>

To remove CanUEven, disconnect your services, press **Remove it** in **Settings** if you made a shortcut, and delete the folder. These are your own things in it. [Details](docs/guide.md#where-everything-is-kept).

| In the CanUEven folder | What it is |
| --- | --- |
| `bridge/.env` | Your settings and any keys |
| `bridge/.bridge-token` | The secret key of this copy |
| `bridge/.bridge-seal` | The secrets in the phone's code |
| `bridge/apps/` | Your apps, and what apps have kept |
| `bridge/kept/remembered.json` | What you asked it to remember |
| `bridge/kept/reminders.json` | Reminders for another day |
| `bridge/kept/papers/` | The text of papers you added |
| `bridge/kept/talks/` | Your talks |
| `bridge/kept/cards/` | Flash cards |
| `bridge/kept/my-words.txt` | Names it should hear correctly |
| `bridge/kept/assistant.json` | What you switched off for the assistant |
| `bridge/kept/connectors.json` | What you connected, with its sign-in |
| `bridge/kept/forgot-at` | The time you last said "forget everything", nothing else |

</details>

[![Checks](https://github.com/MNabikhel/CanUEven/actions/workflows/checks.yml/badge.svg)](https://github.com/MNabikhel/CanUEven/actions/workflows/checks.yml)
