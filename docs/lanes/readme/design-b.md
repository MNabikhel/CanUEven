<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/hero-dark.png">
    <img src="docs/readme/hero-light.png" alt="CanUEven: a spoken question, and the answer as it looks on the glasses (simulated)" width="100%">
  </picture>
</p>

<h1 align="center">CanUEven</h1>

<p align="center"><b>Ask your Even Realities G2 glasses anything, and an AI on your own computer answers.</b></p>

<p align="center">
  <a href="https://github.com/MNabikhel/CanUEven/archive/HEAD.zip"><b>Download (ZIP, 4 MB)</b></a> ·
  <a href="#start-in-three-steps">How to start</a> ·
  <a href="docs/guide.md">Guide</a> ·
  <a href="README.zh-CN.md">中文</a>
</p>

<p align="center">
  <a href="https://github.com/MNabikhel/CanUEven/actions/workflows/checks.yml"><img src="https://github.com/MNabikhel/CanUEven/actions/workflows/checks.yml/badge.svg" alt="Status of the automated checks on GitHub"></a>
</p>

> [!NOTE]
> **Nobody has tried it on real glasses yet.** It was tried in Even's own simulator. See [what was tested](#what-was-tested-and-what-was-not).

## You say, you see

Tap the touchpad, speak, and tap again. English or Mandarin. These screens are simulated.

<table>
  <tr>
    <td width="33%" align="center" valign="top"><img src="docs/readme/say-1.png" alt="Glasses screen: a question and its written answer" width="100%"><br><b>"Why is the sky blue?"</b><br>A written answer</td>
    <td width="33%" align="center" valign="top"><img src="docs/readme/say-2.png" alt="Glasses screen: a small picture that explains how rain forms" width="100%"><br><b>"How does rain form?"</b><br>A picture you swipe through</td>
    <td width="33%" align="center" valign="top"><img src="docs/readme/say-3.png" alt="Glasses screen: a ten-minute timer" width="100%"><br><b>"Set a timer for ten minutes"</b><br>A timer</td>
  </tr>
  <tr>
    <td width="33%" align="center" valign="top"><img src="docs/readme/say-4.png" alt="Glasses screen: the app Time Plan, with blocks of time" width="100%"><br><b>"Open Time Plan"</b><br>One of the apps</td>
    <td width="33%" align="center" valign="top"><img src="docs/readme/say-5.png" alt="Glasses screen: free times from a calendar" width="100%"><br><b>"When can we meet?"</b><br>Needs <a href="docs/connect.md">your calendar</a></td>
    <td width="33%" align="center" valign="top"><img src="docs/readme/say-6.png" alt="Glasses screen: spoken words shown as text" width="100%"><br><b>"Start captions"</b><br>Ask the people speaking first</td>
  </tr>
</table>

<!-- moving picture -->

Also try **"Make me an app that counts my push-ups"** or **"What can you do?"** 19 apps come with it ([see them all](docs/apps.md)), and there is [more the glasses can do](docs/glasses.md). The AI can be wrong. Do not rely on it for medicine, contracts or an emergency.

## Start in three steps

You need G2 glasses, a phone with the Even app, and a computer with about 1.5 GB free plus room for a model. **On a work computer, read [this first](docs/guide.md#on-a-company-computer).**

| Windows | Mac (Apple silicon, macOS 14 or newer) | Linux |
| --- | --- | --- |
| **1. Download** the ZIP, then **Extract All** into your user folder | **1. Download** the ZIP and unpack it into your user folder | **1. Download** the ZIP and unpack it into your user folder |
| **2. Double-click** `windows-start.bat` | **2. Double-click** `mac-start.command` | **2. Right-click** `linux-start.sh`, **Run as a Program** |
| **3. Choose who answers,** then scan the code with your phone | **3. Choose who answers,** then scan the code with your phone | **3. Choose who answers,** then scan the code with your phone |
| Refused? **More info**, **Run anyway** | Refused? **Done**, then **System Settings**, **Privacy & Security**, **Open Anyway** | Or run `bash linux-start.sh` |

Do not unpack into Documents or Desktop: they are often copied to the internet, and your keys would go along. The first start takes a few minutes and opens CanUEven in your web browser (it uses Node.js 20.17 or newer, or fetches its own copy). Leave the small start window open. If asked whether **Node.js** may accept connections, allow it on your private network. [More about the first start](docs/guide.md#step-2-start-canueven).

![The CanUEven screen on the computer, with the code the phone scans](docs/app-home.png)

**Who answers:** a free model on your computer (install [LM Studio](https://lmstudio.ai), open it once, press the button CanUEven offers), or ChatGPT or Claude with your own key from [platform.openai.com/api-keys](https://platform.openai.com/api-keys) or [platform.claude.com/settings/keys](https://platform.claude.com/settings/keys). A chat subscription is not a key, and the company charges your account for every question.

**The phone,** on the same Wi-Fi: once, sign in at [hub.evenrealities.com](https://hub.evenrealities.com) with your Even app account, then close the Even app fully and reopen it. In it, choose **Even Hub**, **Scan QR**, scan the code and allow the microphone. The glasses show `Local AI ready.` After that, each day: double-click the start file and scan. The computer must stay awake.

### From anywhere

The connection on the same Wi-Fi is not encrypted, so use a network you trust. To use CanUEven from any internet connection, install [Tailscale](https://tailscale.com) on the computer and the phone, sign in to the same account on both and switch it on. Start CanUEven, pick **From anywhere, with the VPN on** and scan its code. On a company computer or phone, ask IT before installing a VPN. Do not use a public tunnel service (ngrok, Cloudflare Tunnel, Tailscale Funnel): it puts CanUEven on the open internet. [Other ways](docs/guide.md#from-anywhere).

## Private by default

- **The AI runs on your computer** unless you choose ChatGPT or Claude; then your questions go to that company.
- **CanUEven does not log or save questions and answers.** LM Studio keeps its own logs on your computer, and some apps note what you say.
- **The Even app carries sound and text** to your computer, and Even does not say what it sends to Even Realities. Ask IT before company information goes through.

[Everything about privacy and security](docs/security.md), including files kept on your computer and [Work IQ](docs/work-iq.md).

## If something doesn't work

The computer screen says what is missing. If the phone cannot open the page, check the Wi-Fi and the firewall; office and guest Wi-Fi often block it. See [every fix](docs/guide.md#if-something-doesnt-work) and [a ten-minute check without glasses](docs/guide.md#check-it-before-the-glasses-ten-minutes).

## Updating CanUEven

**Settings**, **Updates**, then close CanUEven and start it again. Your things stay. [More](docs/guide.md#updating-canueven).

## Where everything is kept

<details>
<summary>Your own things, and how to remove CanUEven</summary>

To remove it, disconnect your services, press **Remove it** in **Settings** if you made a shortcut, and delete the folder. [Details](docs/guide.md#where-everything-is-kept).

| In the CanUEven folder | What it is |
| --- | --- |
| `bridge/.env` | Your settings and any keys |
| `bridge/.bridge-token` | The secret in the phone's code. Whoever has it can ask your computer questions |
| `bridge/apps/` | Your apps, and what apps have kept |
| `bridge/kept/remembered.json` | What you asked it to remember |
| `bridge/kept/papers/` | The text of papers you added |
| `bridge/kept/talks/` | Your talks |
| `bridge/kept/cards/` | Flash cards |
| `bridge/kept/my-words.txt` | Names it should hear correctly |
| `bridge/kept/connectors.json` | What you connected, with its sign-in |

</details>

## What was tested, and what was not

Automated checks with stand-ins run on Linux, Windows and macOS. The glasses screens were tried in Even's simulator on Linux. **Not tried by anyone:** real G2 glasses, the Even app on a real phone, a paid cloud key, a real calendar or other account, a real Microsoft sign-in, or a deliberate attack on the box that apps run in. No native reader has read the Chinese words. [Details](docs/tested.md).

---

[Full guide](docs/guide.md) · [Apps](docs/apps.md) · [Connectors](docs/connect.md) · [Privacy and security](docs/security.md) · [What was tested](docs/tested.md) · [Other people's work](docs/licences.md) · [What changed](CHANGELOG.md)
