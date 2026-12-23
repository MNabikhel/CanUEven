<p align="right"><a href="README.zh-CN.md">简体中文</a></p>
<h1 align="center">CanUEven</h1>
<h3 align="center">Ask your glasses anything.</h3>
<p align="center">Answers on your <b>Even Realities G2</b> glasses, by default from an AI on <b>your own computer</b>.</p>
<p align="center"><a href="https://github.com/MNabikhel/CanUEven/archive/HEAD.zip"><b>Download (ZIP)</b></a> &nbsp;·&nbsp; <a href="#start">How to start</a> &nbsp;·&nbsp; <a href="docs/guide.md">Guide</a></p><br>
<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner-dark.png"><img src="docs/readme/banner-light.png" alt="CanUEven answering on the glasses. A simulated picture" width="100%"></picture></p>
<p align="center"><sub>Nobody has tried it on real glasses yet. The pictures are simulated, with made-up data. <a href="#what-was-tested-and-what-was-not">What was tested</a></sub></p>
<!-- moving picture -->
<br>
## Tap. Speak. Tap.

<table>
<tr><td width="50%" align="center" valign="top"><img src="docs/readme/say-1.png" alt="A question and its answer on the glasses" width="100%"><br>"Explain inflation in simple words."</td><td width="50%" align="center" valign="top"><img src="docs/readme/say-2.png" alt="An answer drawn as a picture" width="100%"><br>"How does rain form?"</td></tr>
<tr><td width="50%" align="center" valign="top"><img src="docs/readme/say-3.png" alt="A running timer" width="100%"><br>"Set a timer for ten minutes."</td><td width="50%" align="center" valign="top"><img src="docs/readme/say-4.png" alt="The Time Plan app with three jobs" width="100%"><br>"Open Time Plan."</td></tr>
<tr><td width="50%" align="center" valign="top"><img src="docs/readme/say-5.png" alt="Free times from a made-up calendar" width="100%"><br>"When can we meet?"</td><td width="50%" align="center" valign="top"><img src="docs/readme/say-6.png" alt="A Spanish sentence shown in English" width="100%"><br>"Interpret Spanish."</td></tr>
</table>

Ask in English or Mandarin. Before captions or interpreting, ask the people first. **"What can you do?"** tells the rest, and so does [everything the glasses can do](docs/glasses.md). The AI can be wrong: do not rely on it for medicine, contracts or an emergency.

<br>
## Apps that draw

<p align="center"><img src="docs/readme/apps.png" alt="Apps drawn on the glasses" width="100%"></p>

<p align="center">Say what you want and get your own <a href="docs/apps.md">app</a>: best with Claude or ChatGPT, as small local models often fail at this.</p>

<br>
<h3 align="center">One assistant for everything</h3>
<p align="center"><img src="docs/readme/assist.png" alt="Several requests done at once" width="480"></p>
<p align="center">"Put milk on my list and give me ten minutes for the pasta." A swipe up takes it back. Sending, deleting, spending and changes in a connected service wait for your tap.</p><br>
<h3 align="center">Connect your calendar and to-do list</h3>
<p align="center"><img src="docs/readme/connect.png" alt="Connecting a calendar and a to-do list" width="480"></p>
<p align="center">Then ask "What is on my calendar today?" <a href="docs/connect.md">How to connect</a>. No real account has been tried yet.</p><br>
<h3 align="center">Ask the chat on the computer</h3>
<p align="center"><img src="docs/readme/chat.png" alt="The chat on the computer screen" width="480"></p>
<p align="center">Stuck? Type your question at the foot of the screen, and it helps you find the way.</p><br>
## Start

You need G2 glasses, a phone with the Even app, a computer, and about 1.5 GB free plus room for an AI model. **Work computer? [Read this first](docs/guide.md#on-a-company-computer).**

<details open>
<summary><b>Windows</b></summary>

1. [Download](https://github.com/MNabikhel/CanUEven/archive/HEAD.zip), then **Extract All** into your own user folder (not Documents or Desktop, which are often copied to the internet).
2. Double-click `windows-start.bat`. If Windows says it protected your PC: **More info**, **Run anyway**. No such button? See the [guide](docs/guide.md#step-2-start-canueven).
3. Your web browser opens. Choose who answers and connect the phone.
</details><details>
<summary><b>Mac</b> (Apple silicon, macOS 14 or newer)</summary>

1. [Download](https://github.com/MNabikhel/CanUEven/archive/HEAD.zip) and unpack into your own user folder (not Documents or Desktop).
2. Double-click `mac-start.command`. If the Mac refuses: **Done**, then **System Settings**, **Privacy & Security**, **Open Anyway**.
3. Your web browser opens. Choose who answers and connect the phone.
</details><details>
<summary><b>Linux</b></summary>

1. [Download](https://github.com/MNabikhel/CanUEven/archive/HEAD.zip) and unpack into your own user folder.
2. Right-click `linux-start.sh`, **Run as a Program** (or type `bash linux-start.sh`).
3. Your web browser opens. Choose who answers and connect the phone.
</details>

The first start takes a few minutes. Leave the small start window open. CanUEven uses Node.js 20.17 or newer, or fetches its own copy. If asked, let **Node.js** accept connections on your private network.

**Who answers?** Install [LM Studio](https://lmstudio.ai) (free, with its own terms), open it once, and press the button for the model offered. Or use ChatGPT or Claude with your own API key, charged per question ([OpenAI key](https://platform.openai.com/api-keys), [Claude key](https://platform.claude.com/settings/keys)). A chat subscription is not a key.

**Connect the phone,** on the same Wi-Fi:
1. Once: sign in at [hub.evenrealities.com](https://hub.evenrealities.com) with your Even app account, then close the app fully and open it again.
2. In the Even app: **Even Hub**, **Scan QR**, scan the code on the computer, and allow the microphone.
3. The glasses show `Local AI ready.` Tap, ask, tap again. A double tap goes back.

Each day: double-click the start file and scan the code. Keep the computer awake, and the phone unlocked with the Even app open.

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/computer-dark.png"><img src="docs/readme/computer-light.png" alt="The computer screen, with three steps and the code the phone scans, blurred here" width="640"></picture></p>

### From anywhere
The same Wi-Fi is not encrypted, so use a network you trust. For any internet connection, put [Tailscale](https://tailscale.com) on the computer and the phone, switch it on, and pick **From anywhere, with the VPN on**. Do not use a public tunnel service: it puts CanUEven on the open internet. On work devices, ask IT first. [Steps](docs/guide.md#from-anywhere).

## Private by default

- **By default:** your voice becomes text on your computer and an AI there answers. CanUEven does not log or save questions and answers. LM Studio keeps its own logs on your computer.
- **What leaves:** with ChatGPT or Claude, your questions go to that company. A service you connect, or Work IQ (your work mail and calendar), is asked over the internet once you set it up.
- **What we cannot promise:** the Even app carries sound and text, and Even does not say what it sends on. Ask IT before company information goes through the glasses. [The full picture](docs/security.md).

## What was tested, and what was not

Automated checks with stand-ins run on Linux, Windows and macOS. The glasses were tried in Even's simulator on Linux. **Nobody has tried:** real G2 glasses or the Even app on a real phone, CanUEven by hand on a Mac or Windows PC, LM Studio's own window, a real VPN, a paid cloud key, a real calendar or other account, a real Microsoft sign-in, or a deliberate attack on the box that apps run in. No native reader has read the Chinese words. [The details](docs/tested.md).

## Updating CanUEven

**Settings**, **Updates**, **Look for an update**, **Download version**, then close CanUEven and start it again. Your things stay. [More](docs/guide.md#updating-canueven).

## Help and more

[Something does not work](docs/guide.md#if-something-doesnt-work) · [How do I ...?](docs/guide.md#how-do-i-) · [Full guide](docs/guide.md) · [Glasses](docs/glasses.md) · [Apps](docs/apps.md) · [Connectors](docs/connect.md) · [Privacy and security](docs/security.md) · [Work IQ](docs/work-iq.md) · [Other people's work](docs/licences.md) · [What changed](CHANGELOG.md)

<details>
<summary>Your files, and how to remove CanUEven</summary>

To remove CanUEven, disconnect your services, press **Remove it** in **Settings** if you made a shortcut, and delete the folder. These are your own things in it. [Details](docs/guide.md#where-everything-is-kept).

| In the CanUEven folder | What it is |
| --- | --- |
| `bridge/.env` | Your settings and any keys |
| `bridge/.bridge-token` | The secret in the phone's code |
| `bridge/apps/` | Your apps, and what apps have kept |
| `bridge/kept/remembered.json` | What you asked it to remember |
| `bridge/kept/papers/` | The text of papers you added |
| `bridge/kept/talks/` | Your talks |
| `bridge/kept/cards/` | Flash cards |
| `bridge/kept/my-words.txt` | Names it should hear correctly |
| `bridge/kept/connectors.json` | What you connected, with its sign-in |

</details>

[![Checks](https://github.com/MNabikhel/CanUEven/actions/workflows/checks.yml/badge.svg)](https://github.com/MNabikhel/CanUEven/actions/workflows/checks.yml)
