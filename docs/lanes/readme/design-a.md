<p align="right"><a href="README.zh-CN.md">简体中文</a></p>
<h1 align="center">Ask your glasses anything.</h1>

<p align="center">CanUEven answers on your <b>Even Realities G2</b> glasses, from an AI on <b>your own computer</b>.</p>

<p align="center"><a href="https://github.com/MNabikhel/CanUEven/archive/HEAD.zip"><b>Download (ZIP, 4 MB)</b></a>
&nbsp;·&nbsp; <a href="#start">How to start</a>
&nbsp;·&nbsp; <a href="docs/guide.md">Guide</a></p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/hero-dark.png">
  <img src="docs/readme/hero-light.png" alt="A spoken question, and its answer as it appears on the glasses screen. Simulated picture" width="100%">
</picture>

<p align="center"><sub>Pictures are simulated. <b>Nobody has tried it on real glasses yet.</b> <a href="#what-was-tested-and-what-was-not">What was tested</a></sub></p>

<!-- moving picture -->

<h2 align="center">Tap. Speak. Tap.</h2>

<table>
<tr><td width="50%" align="center"><img src="docs/readme/say-1.png" alt="Glasses screen with a question and its answer" width="100%"><br>Ask a question</td>
<td width="50%" align="center"><img src="docs/readme/say-2.png" alt="Glasses screen with a picture that answers How does rain form" width="100%"><br>"How does rain form?"</td></tr>
<tr><td width="50%" align="center"><img src="docs/readme/say-3.png" alt="Glasses screen with a running timer" width="100%"><br>"Set a timer for ten minutes"</td>
<td width="50%" align="center"><img src="docs/readme/say-4.png" alt="Glasses screen with an app, such as Time Plan" width="100%"><br><a href="docs/apps.md">Open an app</a></td></tr>
<tr><td width="50%" align="center"><img src="docs/readme/say-5.png" alt="Glasses screen with free times from a calendar, made-up data" width="100%"><br>"When can we meet?" <sub>after you <a href="docs/connect.md">connect your calendar</a></sub></td>
<td width="50%" align="center"><img src="docs/readme/say-6.png" alt="Glasses screen with what people say shown as text or translated" width="100%"><br>"Start captions" <sub>ask the people first</sub></td></tr>
</table>

<p align="center">In English or Mandarin. <a href="docs/glasses.md">Everything you can say</a> · <a href="docs/apps.md">All the apps</a><br>
<sub>The AI can be wrong. Do not rely on it for medicine, contracts or an emergency.</sub></p>

## Start
You need G2 glasses, a phone with the Even app, a computer, and about 1.5 GB free plus room for an AI
model. **Work computer? [Read this first](docs/guide.md#on-a-company-computer).**

<details open>
<summary><b>Windows</b></summary>

1. [Download](https://github.com/MNabikhel/CanUEven/archive/HEAD.zip), then **Extract All** into your own user folder (not Documents or Desktop).
2. Double-click `windows-start.bat`. If Windows says it protected your PC: **More info**, **Run anyway**.
3. In your web browser, choose who answers, then connect the phone (below).
</details>

<details>
<summary><b>Mac</b> (Apple silicon, macOS 14 or newer)</summary>

1. [Download](https://github.com/MNabikhel/CanUEven/archive/HEAD.zip) and unpack into your own user folder (not Documents or Desktop).
2. Double-click `mac-start.command`. If the Mac refuses: **Done**, **System Settings**, **Privacy & Security**, **Open Anyway**.
3. In your web browser, choose who answers, then connect the phone (below).
</details>

<details>
<summary><b>Linux</b></summary>

1. [Download](https://github.com/MNabikhel/CanUEven/archive/HEAD.zip) and unpack into your own user folder (not Documents or Desktop).
2. Right-click `linux-start.sh`, **Run as a Program** (or type `bash linux-start.sh`).
3. In your web browser, choose who answers, then connect the phone (below).
</details>

The first start takes a few minutes. Leave the small start window open. It uses Node.js 20.17 or newer,
or fetches its own copy. If asked, let **Node.js** accept connections on your private network.

**Who answers?** Install [LM Studio](https://lmstudio.ai) (free, with its own terms), open it once, and
press the button for the model offered. Or use ChatGPT or Claude with your own API key, charged per
question ([OpenAI key](https://platform.openai.com/api-keys), [Claude key](https://platform.claude.com/settings/keys)).

**Connect the phone,** on the same Wi-Fi. Once: sign in at [hub.evenrealities.com](https://hub.evenrealities.com)
with your Even app account, then close the app fully and reopen it. Then in the Even app: **Even Hub**,
**Scan QR**, and allow the microphone. The glasses show `Local AI ready.`

![The computer screen, with what is running and the code the phone scans](docs/app-home.png)

### From anywhere
The same Wi-Fi is not encrypted, so use a network you trust. For any internet connection, install
[Tailscale](https://tailscale.com) on the computer and the phone, sign in to the same account, switch it
on, and pick **From anywhere, with the VPN on** on CanUEven's screen. Do not use a public tunnel service:
it puts CanUEven on the open internet. On work devices, ask IT first. [More](docs/guide.md#from-anywhere).

## Private by default
- **Your voice becomes text on your computer.** Questions stay there, unless you choose ChatGPT or Claude or a service you connect.
- **CanUEven does not log or save questions and answers.** LM Studio keeps its own logs on your computer.
- **The Even app carries sound and text,** and Even does not say what it sends on. [The full picture](docs/security.md).

**Help:** [Something does not work](docs/guide.md#if-something-doesnt-work) · [How do I ...?](docs/guide.md#how-do-i-) ·
[Full guide](docs/guide.md) · [Connectors](docs/connect.md) · [Privacy and security](docs/security.md)

## What was tested, and what was not
Automated checks with stand-ins run on Linux, Windows and macOS. The glasses were tried in Even's
simulator on Linux. **Nobody has tried** real G2 glasses, the Even app on a real phone, a paid cloud key,
a real calendar or other account, a real Microsoft sign-in, or a deliberate attack on the box that apps
run in. No native reader has read the Chinese words. [The details](docs/tested.md).

<details>
<summary>Updating, your files, and more</summary>

### Updating CanUEven
**Settings**, **Updates**, then close CanUEven and start it again. Your things stay. [More](docs/guide.md#updating-canueven).

### Where everything is kept
To remove CanUEven, disconnect your services, press **Remove it** in **Settings** if you made a shortcut,
and delete the folder. These are your own things in it. [Details](docs/guide.md#where-everything-is-kept).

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

[Work IQ](docs/work-iq.md) · [Other people's work](docs/licences.md) · [What changed](CHANGELOG.md)

[![Checks](https://github.com/MNabikhel/CanUEven/actions/workflows/checks.yml/badge.svg)](https://github.com/MNabikhel/CanUEven/actions/workflows/checks.yml)

</details>
