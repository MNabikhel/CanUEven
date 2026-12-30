<p align="right"><a href="README.zh-CN.md">简体中文</a></p>

<h1 align="center">CanUEven</h1>
<h3 align="center">See what is next, and ask out loud, on your Even Realities G2 glasses.</h3>
<p align="center">CanUEven is a program for your own computer. An AI there answers you (with LM Studio, a free program), or a service such as ChatGPT or Claude if you choose one.</p>

<p align="center"><img src="docs/readme/front-day.png" width="520" alt="The glasses in the morning: 9:12 AM, next at 10:30 call the plumber, in 1 hour 18 minutes, and the day's four reminders on one line"></p>

<p align="center"><b>This is a beta. Nobody has used it on real glasses yet.</b> The pictures come from the program itself, with made-up data. <a href="#what-was-tested-and-what-was-not">What was tested</a></p>

- **Your day at a glance.** Say "Remind me today at 5 PM to buy flowers". The glasses then show what is next and how long you have.
- **Take it along.** Copy a door code or a short list on your computer and press **Ctrl+V** on Home (**Cmd+V** on a Mac). It is on the glasses, until midnight at the latest. Home offers this once an AI is chosen and your glasses are connected.
- **Ask in your own words.** "Set a ten minute timer for the pasta and add milk to my list." Or get an app of your own: "Make me an app that counts my push-ups."

**Top privacy means LM Studio. With ChatGPT, Claude or any other service on the internet, assume that nothing you say is private.**

<p align="center"><a href="https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip"><b>Download (ZIP)</b></a> · <a href="#start">How to start</a> · <a href="docs/guide.md">Guide</a></p>

## Try it without glasses

1. [Download](https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip) and unpack it into your own user folder. On a computer from work, ask IT first.
2. Double-click `windows-start.bat`, or `mac-start.command` on a Mac. The first start takes a few minutes. If it is refused, see [Start](#start), also for Linux.
3. Your web browser opens on Home. Press one of the three sentences or type your own. You need no glasses, no account and no AI for these.

<p align="center"><img src="docs/readme/front-home.png" width="720" alt="Home on the computer, headed Try it now: the glasses' display shows a push-up counter at 12, with buttons for the touches and three sentences to press"></p>

## What it can do

<p align="center">
<img src="docs/readme/assistant.webp" width="410" alt="Say it once: set a ten minute timer for the pasta, add milk to my list, and remind me at five to call Priya. The glasses show all three done.">
<img src="docs/readme/front-along.png" width="410" alt="A card taken along: Room B2.14, door code 0917#, the code in large figures">
</p>

- **Tap, speak, tap,** in English or Mandarin. "What can you do?" tells you the rest, and so does [this page](docs/glasses.md).
- **You keep the last word.** "Undo" takes back a timer or a list. Sending, spending, deleting apps or notes, and any change in a connected service wait for your tap.
- **Questions of any kind** need an AI: one on your own computer, or a service such as ChatGPT or Claude. It can be wrong: do not rely on it for medicine, contracts or an emergency.
- **28 apps are included.** **Home By** says when you can really go home. [All the apps](docs/apps.md)
- **Your own apps:** a counter like the one above is made at once. For most other wishes an AI writes the app, and a small model on your computer often fails at this (3 of 8 simple wishes came out right in our test); ChatGPT and Claude have not been tried for it.

<p align="center"><a href="docs/apps.md"><picture><source media="(max-width: 600px)" srcset="docs/readme/apps-tall.png"><img src="docs/readme/apps.png" width="830" alt="Sample screens of eight included apps: Next Meeting, Time Plan, Speaking Time, Day Board, Friend Sky, Focus Tree, Look Up and Spin It"></picture></a></p>

## Start

You need G2 glasses, a phone with the Even app, a computer, and about 1.5 GB free plus room for an AI model. **Work computer? [Read this first](docs/guide.md#on-a-company-computer).**

Already have CanUEven? Do not download it again: open **Settings**, **Updates** in it to get the newest version.

<details open>
<summary><b>Windows</b></summary>

1. [Download](https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip), then **Extract All** into your own user folder (not Documents or Desktop, which are often copied to the internet).
2. Double-click `windows-start.bat`. If Windows says it protected your PC: **More info**, **Run anyway**. On a computer from work: stop here and ask IT first. No such button? See the [guide](docs/guide.md#step-2-start-canueven).
3. Your web browser opens. Choose who answers and connect the phone.

Or with one line: open **Terminal** (or PowerShell) from the Start menu, paste it and press **Enter**. It downloads CanUEven into your user folder and starts it. If CanUEven is still open, close it first. On a computer from work, ask IT before you paste it.

```
cmd /c "cd /d %USERPROFILE% && curl -fL https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip -o CanUEven.zip && tar -xf CanUEven.zip && CanUEven-main\windows-start.bat"
```
Next time, open the folder `CanUEven-main` in your user folder and double-click `windows-start.bat`.
</details>
<details open>
<summary><b>Mac</b> (Apple silicon, macOS 14 or newer)</summary>

1. [Download](https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip) and unpack into your own user folder (not Documents or Desktop).
2. Double-click `mac-start.command`. If the Mac refuses: **Done**, then **System Settings**, **Privacy & Security**, **Open Anyway**. On a computer from work: stop here and ask IT first.
3. Your web browser opens. Choose who answers and connect the phone.

Or with one line: open **Terminal**, paste it and press **Return**. It downloads CanUEven into your user folder and starts it. If CanUEven is still open, close it first. On a computer from work, ask IT before you paste it.

```
cd ~ && curl -fL https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip -o CanUEven.zip && unzip -oq CanUEven.zip && bash CanUEven-main/mac-start.command
```
Next time, open the folder `CanUEven-main` in your user folder and double-click `mac-start.command`.
</details>
<details>
<summary><b>Linux</b>: click to open</summary>

1. [Download](https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip) and unpack into your own user folder.
2. Right-click `linux-start.sh`, **Run as a Program** (or type `bash linux-start.sh`).
3. Your web browser opens. Choose who answers and connect the phone.

Or with one line: open **Terminal**, paste it and press **Return**. It downloads CanUEven into your user folder and starts it. If CanUEven is still open, close it first.

```
cd ~ && curl -fL https://github.com/MNabikhel/CanUEven/archive/refs/heads/main.zip -o CanUEven.zip && unzip -oq CanUEven.zip && bash CanUEven-main/linux-start.sh
```
Next time, open the folder `CanUEven-main` in your user folder and right-click `linux-start.sh`, **Run as a Program**.
</details>

The first start takes a few minutes. Leave the small start window open. CanUEven uses Node.js 20.17 or newer, or fetches its own copy. If asked, let **Node.js** accept connections on your private network. On a computer from work: stop here and ask IT first.

**Who answers?** Install [LM Studio](https://lmstudio.ai) (free, with its own terms), open it once, and press the button for the model offered. Or use ChatGPT or Claude with your own API key, charged per question ([OpenAI key](https://platform.openai.com/api-keys), [Claude key](https://platform.claude.com/settings/keys)). A chat subscription is not a key. With a paid GitHub Copilot plan you can use that instead ([Copilot key](https://github.com/settings/personal-access-tokens/new?name=CanUEven&expires_in=30&user_copilot_requests=read), [how](docs/guide.md#use-github-copilot-instead-cloud)); nobody has tried it with a real key yet.

**Connect the phone,** on the same Wi-Fi:
1. Once: sign in at [hub.evenrealities.com](https://hub.evenrealities.com) with your Even app account, then close the app fully and open it again.
2. In the Even app: **Even Hub**, **Scan QR**, scan the code on the computer, and allow the microphone.
3. The glasses show **Tap and ask**. Tap, ask, tap again. A double tap goes back.

Each day: double-click the start file and scan the code. Keep the computer awake, and the phone unlocked with the Even app open.

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/computer-dark.png">
  <img src="docs/readme/computer-light.png" alt="The Apps screen on the computer, with three apps shown as they look on the glasses" width="830">
</picture></p>

### From anywhere
On the same Wi-Fi, people who only listen cannot read what you say; somebody who tampers with the network still can. So use a network you trust ([more](docs/security.md#the-same-wi-fi)). For any internet connection, put [Tailscale](https://tailscale.com) on the computer and the phone, switch it on, and pick **From anywhere, with the VPN on**. Do not use a public tunnel service: it puts CanUEven on the open internet. On work devices, ask IT first. [Steps](docs/guide.md#from-anywhere).

## Private by default

- **By default:** your voice becomes text on your computer and an AI there answers. CanUEven does not log or save questions and answers. LM Studio keeps its own logs on your computer. The speech part would send Microsoft reports on its own use; CanUEven switches them off, on Windows too.
- **What leaves:** with ChatGPT or Claude, your questions go to that company. With GitHub Copilot they go to GitHub and to the company that made the model you chose. What your apps have saved stays: that switch is off at the start. If you switch it on, a question that names an app still sends nothing until you tap **Send**, each time, for that one app (an app with nothing saved is the exception: your sentence is then handled like any other, and nothing from the app goes with it); your notes, papers and talks, and CanUEven's own timers, reminders and lists, never go along (what an app has saved itself can contain such words). Whoever can change CanUEven's files on your computer could switch it on by hand. An app that asks the AI itself sends its own question in any case, and what it has saved can be part of that question. A service you connect, or Work IQ (your work mail and calendar), is asked over the internet once you set it up.
- **With a proxy:** updates, the speech model and a cloud service go through the computer's proxy; nothing else does, unless `NODE_USE_ENV_PROXY` is set on the computer (then Node.js sends everything through it except what `NO_PROXY` names). The first start's downloads follow rules of their own. Tried only with a stand-in, never on a company network. [More](docs/guide.md#on-a-company-computer).
- **What we cannot promise:** the Even app carries sound and text, and Even does not say what it sends on. Ask IT before company information goes through the glasses. [The full picture](docs/security.md).

## What was tested, and what was not

**Making an app by talking to the glasses** was checked with a stand-in for the AI that builds, on Even's
simulator and with made-up sentences. Nobody has tried it on real glasses, or with a real ChatGPT, Claude or GitHub Copilot key. What is said while an app is still being made was checked with stand-ins only, not in the simulator.

**The same Wi-Fi, hidden from listeners** was checked on Linux with a program that wrote down everything between a
browser and CanUEven: no question, answer, sound or key could be read in it. Nobody has tried it on a real phone or in the real Even app, and nobody outside this project has reviewed it. It does not stop somebody who tampers with the network.

**The glasses' display on the computer's screen** is painted at the same places and with the same words as the pictures sent to the glasses; a check compares them. It was tried in Chromium on Linux. Nobody has compared it with real glasses, or tried it in Safari, on Windows or on a Mac.

**One person has used version 0.7.0 on a Windows computer with the real LM Studio,** on December 29, 2026. Questions were answered; LM Studio's own window did not open. That was ordinary use, not a test of every part. With a test version of 0.7.1 the window opened on that computer. Everything else that is new in 0.7.1 was checked with stand-ins only, and the window also with the real LM Studio on Linux.

Automated checks with stand-ins were run on Linux. GitHub is set up to run them on its Linux, Windows and Mac machines too; look at the badge at the foot of this page for the result. Parts of the glasses screens were tried in Even's simulator on Linux, not all of the newest version together. **Nobody has tried:** real G2 glasses or the Even app on a real phone, CanUEven by hand on a Mac, LM Studio's own window together with CanUEven on a Mac, a real VPN, a paid cloud key, a real calendar or other account, a real Microsoft sign-in, or a deliberate attack on the box that apps run in. No native reader has read the Chinese words. With one small real model (Qwen3 4B), an earlier version did what was asked in about one of three freely worded instructions, some with several wishes at once, and got about one in four wrong. Now it offers more of them as a line to tap: of 60 new single orders for timers, reminders and lists, 43 were done or offered rightly, one was done wrongly and five got only a wrong line to tap. An AI helper judged that, no person, and LM Studio itself was not used. Plain orders like the ones on this page do not need the model. [The details](docs/tested.md) · [Known faults](docs/known-faults.md).

## Updating CanUEven

**Settings**, **Updates**, **Look for an update**, **Download version**, then close CanUEven (its start window too, not only the page) and start it again. Your things stay. Coming from 0.6.0 or earlier, scan the code on Home again with every phone, before you leave the house; timers and lists on the phone end with that ([what to do first](docs/guide.md#new-after-an-update-from-060-or-earlier)). [More](docs/guide.md#updating-canueven).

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
