<p align="right"><a href="README.zh-CN.md">简体中文</a></p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/hero-dark.png">
  <img src="docs/readme/hero-light.png" alt="CanUEven: a spoken question and its answer as it looks on the glasses. Simulated picture" width="100%">
</picture>

<h1 align="center">Answers from your own computer</h1>

<p align="center">CanUEven lets you ask your <b>Even Realities G2</b> glasses a question,<br>and by default the AI that answers runs on your own computer.</p>

<p align="center"><a href="https://github.com/MNabikhel/CanUEven/archive/HEAD.zip"><b>Download (ZIP, 4 MB)</b></a> &nbsp;·&nbsp; <a href="#start">How to start</a> &nbsp;·&nbsp; <a href="#what-stays-private">What stays private</a></p>

<p align="center"><a href="https://github.com/MNabikhel/CanUEven/actions/workflows/checks.yml"><img src="https://github.com/MNabikhel/CanUEven/actions/workflows/checks.yml/badge.svg" alt="Status of the automated checks on GitHub"></a></p>

> [!IMPORTANT]
> **Nobody has tried it on real glasses yet.** It was tried with Even's own simulator.
> [What is not tried](#what-was-tested-and-what-was-not).
<!-- moving picture -->

## What you can say
Tap, speak, tap again. The answer appears in front of your eyes, in English or Mandarin. These
pictures are simulated, with made-up names.

<table>
  <tr><td width="50%" align="center"><img src="docs/readme/say-1.png" alt="A question and its answer on the glasses" width="100%"><br><b>Ask a question</b></td>
    <td width="50%" align="center"><img src="docs/readme/say-2.png" alt="A picture answer to: How does rain form?" width="100%"><br><b>"How does rain form?"</b></td></tr>
  <tr><td align="center"><img src="docs/readme/say-3.png" alt="A timer running on the glasses" width="100%"><br><b>"Set a timer for ten minutes"</b></td>
    <td align="center"><img src="docs/readme/say-4.png" alt="One of the included apps on the glasses" width="100%"><br><b>Apps, built in or made for you</b></td></tr>
  <tr><td align="center"><img src="docs/readme/say-5.png" alt="Calendar entries or free times on the glasses" width="100%"><br><b>"When can we meet?"</b><br><sub>After you <a href="docs/connect.md">connect your calendar</a></sub></td>
    <td align="center"><img src="docs/readme/say-6.png" alt="Captions or the interpreter on the glasses" width="100%"><br><b>"Start captions"</b><br><sub>Ask the people around you first</sub></td></tr>
</table>

The AI can be wrong, a small model more often. Do not rely on it for medicine, contracts or an
emergency. More: [all the apps](docs/apps.md), [the full guide](docs/guide.md).

## Start
You need G2 glasses, a phone with the Even app, about 1.5 GB of free space plus room for a model, and
a computer. **On a work computer, read [this first](docs/guide.md#on-a-company-computer).**

<details open>
<summary><b>Windows</b></summary>

1. **Download** the [ZIP](https://github.com/MNabikhel/CanUEven/archive/HEAD.zip), then **Extract All** into your own user folder.
2. **Double-click** `windows-start.bat`. If you see "Windows protected your PC": **More info**, **Run anyway**.
3. **Choose who answers** on the screen that opens, and **scan the code** with the Even app.

</details><details><summary><b>Mac</b> (Apple silicon, macOS 14 or newer)</summary>

1. **Download** the [ZIP](https://github.com/MNabikhel/CanUEven/archive/HEAD.zip) and unpack it into your own user folder.
2. **Double-click** `mac-start.command`. If refused: **Done**, then **System Settings**, **Privacy & Security**, **Open Anyway**.
3. **Choose who answers** on the screen that opens, and **scan the code** with the Even app.

</details><details><summary><b>Linux</b></summary>

1. **Download** the [ZIP](https://github.com/MNabikhel/CanUEven/archive/HEAD.zip) and unpack it into your home folder.
2. **Right-click** `linux-start.sh`, **Run as a Program** (or run `bash linux-start.sh`).
3. **Choose who answers** on the screen that opens, and **scan the code** with the Even app.

</details>

Avoid Documents and Desktop: they are often copied to the internet, and your keys would go along.
The first start takes a few minutes. Leave the small start window open. It uses Node.js 20.17 or newer,
or fetches its own copy. If asked whether **Node.js** may accept connections, allow it on your private
network.

![The screen on the computer: what is running, and the code the phone scans](docs/app-home.png)

**Who answers:** a model on your computer (install [LM Studio](https://lmstudio.ai), open it once, press
the button for the model offered; both downloads are free, and LM Studio has its own terms), or ChatGPT
or Claude, which charge for every question. They need your own API key, not a chat subscription:
[platform.openai.com/api-keys](https://platform.openai.com/api-keys) or
[platform.claude.com/settings/keys](https://platform.claude.com/settings/keys).

**The phone:** same Wi-Fi as the computer. Once, sign in at
[hub.evenrealities.com](https://hub.evenrealities.com) with your Even app's account, then close the app
fully and open it again. Then **Even Hub**, **Scan QR**, and allow the microphone. The glasses show
`Local AI ready.` The computer must not go to sleep. [If something doesn't work](docs/guide.md#if-something-doesnt-work).

### From anywhere
On the same Wi-Fi the connection is not encrypted, so use a network you trust. For any internet
connection, put the computer and the phone on a private network: install
[Tailscale](https://tailscale.com) on both, sign in to the same account, start CanUEven, and scan the
code for **From anywhere, with the VPN on**. A company VPN the phone can join works too. Do not use a
public tunnel service (ngrok, Cloudflare Tunnel, Tailscale Funnel): it puts CanUEven on the open
internet. On a company computer or phone, ask IT first. [Full guide](docs/guide.md#from-anywhere).

## What stays private
- **By default:** your voice becomes text on your computer, a model there answers, and CanUEven does not log or save questions and answers (LM Studio keeps its own logs).
- **What leaves:** with ChatGPT or Claude, your questions go to that company. A service you connected may be sent words of your question.
- **What we cannot promise:** the Even app carries sound and text to and from the glasses, and Even does not say what it sends to Even Realities.

[Privacy and security, in full](docs/security.md). Ask IT before company information goes through the glasses.

## What was tested, and what was not
Automated checks with stand-ins run on Linux, Windows and macOS. The glasses were tried in Even's
simulator on Linux. **Nobody has tried:** real G2 glasses or the Even app on a real phone, a paid cloud
key, a real calendar or other account, a real Microsoft sign-in, or a deliberate attack on the box that
apps run in. No native reader has read the Chinese words. [The details](docs/tested.md).

## Updating CanUEven
**Settings**, **Updates**, then close CanUEven and start it again. Your things stay.
[More](docs/guide.md#updating-canueven).

## Where everything is kept

<details>
<summary>Your own things, and how to remove CanUEven</summary>

To remove it, disconnect your services, press **Remove it** in **Settings** if you made a shortcut, and
delete the folder. Your own things are these files, not encrypted. [Details](docs/guide.md#where-everything-is-kept).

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

---

[Guide](docs/guide.md) · [Apps](docs/apps.md) · [Privacy and security](docs/security.md) · [What was tested](docs/tested.md) · [Glasses](docs/glasses.md) · [Connectors](docs/connect.md) · [Other people's work](docs/licences.md) · [What changed](CHANGELOG.md)
