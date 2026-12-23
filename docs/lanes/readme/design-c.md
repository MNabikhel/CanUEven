<p align="center"><b>English</b> · <a href="README.zh-CN.md">简体中文</a></p>

<h1 align="center">Ask your glasses anything.</h1>

<p align="center">CanUEven answers on your <b>Even Realities G2</b> glasses, with an AI on <b>your own computer</b>.</p>

<p align="center">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="docs/readme/hero-dark.png">
<img src="docs/readme/hero-light.png" alt="A spoken question and its answer as they look on the G2 glasses (simulated picture)" width="100%">
</picture>
</p>

<p align="center">
<a href="https://github.com/MNabikhel/CanUEven/archive/HEAD.zip"><b>Download (ZIP, 4 MB)</b></a> · <a href="#start-in-three-steps">Start</a> · <a href="docs/guide.md">Full guide</a><br>
<a href="https://github.com/MNabikhel/CanUEven/actions/workflows/checks.yml"><img src="https://github.com/MNabikhel/CanUEven/actions/workflows/checks.yml/badge.svg" alt="Result of the automated checks on GitHub"></a>
</p>

> [!IMPORTANT]
> **Nobody has tried it on real glasses yet.** It was tried in Even's own simulator. [What was tested](#what-was-tested-and-what-was-not).

## Start in three steps

You need G2 glasses, a phone with the Even app, one of these computers, and about 1.5 GB of free space plus room for a model.
**On a work computer, [read this first](docs/guide.md#on-a-company-computer).**

<table>
<tr><th width="33%">Windows</th><th width="33%">Mac<br><sub>Apple silicon, macOS 14+</sub></th><th width="33%">Linux</th></tr>
<tr valign="top"><td><b>1. Unpack</b> the download with <b>Extract All</b>.</td><td><b>1. Unpack</b> the download (double-click it).</td><td><b>1. Unpack</b> the download with <b>Extract</b>.</td></tr>
<tr valign="top"><td><b>2. Double-click</b> <code>windows-start.bat</code></td><td><b>2. Double-click</b> <code>mac-start.command</code></td><td><b>2. Right-click</b> <code>linux-start.sh</code>, <b>Run as a Program</b></td></tr>
<tr valign="top"><td><b>3. Warned?</b> <b>More info</b>, then <b>Run anyway</b>.</td><td><b>3. Refused?</b> <b>Done</b>, then <b>System Settings</b>, <b>Privacy &amp; Security</b>, <b>Open Anyway</b>.</td><td><b>3. No such choice?</b> Type <code>bash linux-start.sh</code></td></tr>
</table>

Unpack into your own user folder, not Documents or Desktop, which are often copied to the internet. The first start takes a few minutes. Your web browser then opens CanUEven; leave the small start window open. It uses Node.js 20.17 or newer, or fetches its own copy. If asked about **Node.js** accepting connections, allow it on your private network.

**Then, on every computer:**

1. **Choose who answers.** Install [LM Studio](https://lmstudio.ai), open it once, and press the button for the model CanUEven offers. Or use ChatGPT or Claude with an API key of your own ([OpenAI keys](https://platform.openai.com/api-keys), [Claude keys](https://platform.claude.com/settings/keys)); that company charges for each question.
2. **Connect the phone,** on the same Wi-Fi. Once: sign in at [hub.evenrealities.com](https://hub.evenrealities.com) with your Even account, then close the Even app fully and reopen it. In the app: **Even Hub**, **Scan QR**, scan the code on the computer, and allow the microphone.

The glasses show `Local AI ready.` Tap, ask, tap again. Next time: start the file and scan the code.

![The screen on the computer: what is running, and the code the phone scans](docs/app-home.png)

<!-- moving picture -->

## In a meeting

"When can we meet?" and "What is on my calendar today?" work after you [connect your calendar](docs/connect.md). "Start captions" shows what people say; ask them first.

<p><img src="docs/readme/say-5.png" alt="Glasses screen: times from the calendar and free times" width="49%"> <img src="docs/readme/say-6.png" alt="Glasses screen: what is being said, shown as text" width="49%"></p>

## In the kitchen

"Set a timer for ten minutes." "How do I make pancakes, step by step?" Or just wonder aloud: "How does rain form?"

<p><img src="docs/readme/say-3.png" alt="Glasses screen: a timer counting down" width="49%"> <img src="docs/readme/say-2.png" alt="Glasses screen: the answer to How does rain form, drawn as a small picture" width="49%"></p>

## On the way

Ask a question, or say "open Time Plan" to split your next two hours into blocks. [Apps](docs/apps.md) come with it, and you can ask the AI to make you one. Away from home, set up the next part first.

<p><img src="docs/readme/say-1.png" alt="Glasses screen: a question and its answer" width="49%"> <img src="docs/readme/say-4.png" alt="Glasses screen: an app showing a plan for the next hours" width="49%"></p>

The AI can be wrong. Do not rely on it for medicine, contracts or an emergency. More to say: [everything the glasses can do](docs/glasses.md).

### From anywhere

On the same Wi-Fi the connection is not encrypted, so use a network you trust. For any internet connection, install [Tailscale](https://tailscale.com) on the computer and the phone, sign in to the same account, switch it on, start CanUEven, and pick **From anywhere, with the VPN on** on Home. The computer must stay awake. Do not use a public tunnel; on company equipment ask IT first. [More](docs/guide.md#from-anywhere).

## Private by default

- The model runs on your computer and your voice becomes text there. With ChatGPT or Claude, your questions go to that company.
- CanUEven does not log or save questions and answers. LM Studio keeps its own logs, and what you ask to keep is saved unencrypted.
- The Even app carries sound and text between glasses and computer; Even does not say what it sends to Even Realities. [Privacy and security](docs/security.md)

## Updating CanUEven

**Settings**, **Updates**, then close and start it again. Your things stay. [More](docs/guide.md#updating-canueven). Trouble? [Help](docs/guide.md#if-something-doesnt-work).

## Where everything is kept

<details>
<summary>Your own things, and how to remove CanUEven</summary>

Disconnect your services, press **Remove it** in **Settings** if you made a shortcut, and delete the folder. [Details](docs/guide.md#where-everything-is-kept).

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

## What was tested, and what was not

Automated checks with stand-ins run on Linux, Windows and macOS; the glasses were tried in Even's simulator on Linux. **Nobody has tried** real G2 glasses, the Even app on a real phone, a paid cloud key, a real calendar or other account, a real Microsoft sign-in, or a deliberate attack on the box apps run in. No native reader has read the Chinese words. [Details](docs/tested.md) · [Other people's work](docs/licences.md) · [What changed](CHANGELOG.md)
