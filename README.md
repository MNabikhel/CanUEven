<p align="right"><a href="README.zh-CN.md">简体中文</a></p>

**Top privacy means LM Studio. With ChatGPT, Claude or any other service on the internet, assume that nothing you say is private.**  
最高级别的隐私只有 LM Studio。使用 ChatGPT、Claude 或任何其他网络服务时，请当作你说的话没有任何隐私。  
最高等級的隱私只有 LM Studio。使用 ChatGPT、Claude 或任何其他網路服務時，請當作你說的話沒有任何隱私。
<h1 align="center">CanUEven</h1>
<h3 align="center">Ask your glasses anything.</h3>
<p align="center">Answers on your <b>Even Realities G2</b> glasses, by default from an AI on <b>your own computer</b>.</p>

<p align="center"><picture><source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/readme/banner-tall-dark.png"><source media="(max-width: 600px)" srcset="docs/readme/banner-tall-light.png"><source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner-dark.png"><img src="docs/readme/banner-light.png" width="830" alt="CanUEven: ask your glasses anything. For Even Realities G2. A glasses screen counts down to coffee with Priya."></picture></p>

<p align="center"><a href="https://github.com/MNabikhel/CanUEven/archive/HEAD.zip"><b>Download (ZIP)</b></a> · <a href="#start">How to start</a> · <a href="docs/guide.md">Guide</a></p>

<p align="center"><b>This is a beta. Nobody has tried it on real glasses yet.</b> The pictures are simulated, with made-up data. <a href="#what-was-tested-and-what-was-not">What was tested</a></p>

<p align="center"><img src="docs/readme/assistant.webp" width="600" alt="Say it once: set a ten minute timer for the pasta, add milk to my list, and remind me at five to call Priya. The glasses show all three done."></p>

## Tap. Speak. Tap.

<p align="center">
<img src="docs/readme/say-1.png" width="410" alt="How does rain form? A circle of four signs, with Evaporation explained">
<img src="docs/readme/say-2.png" width="410" alt="How do you write thank you in Chinese? Thank you in large characters, with how to say it">
<img src="docs/readme/say-3.png" width="410" alt="Set a timer for ten minutes: a timer with 9:55 left">
<img src="docs/readme/say-4.png" width="410" alt="Open Time Plan: a ring with 25 minutes for email, then the report">
<img src="docs/readme/say-5.png" width="410" alt="Open Next Meeting: 24 minutes until coffee with Priya, from a calendar">
<img src="docs/readme/say-6.png" width="410" alt="When can we meet? Three free hours, from a connected calendar">
</p>

Ask in English or Mandarin. **"What can you do?"** tells you the rest, and so does [this page](docs/glasses.md). Calendar answers need [your calendar connected](docs/connect.md). The AI can be wrong: do not rely on it for medicine, contracts or an emergency.

## Apps that draw

<p align="center"><a href="docs/apps.md"><picture><source media="(max-width: 600px)" srcset="docs/readme/apps-tall.png"><img src="docs/readme/apps.png" width="830" alt="Sample screens of eight included apps: Next Meeting, Time Plan, Speaking Time, Day Board, Friend Sky, Focus Tree, Look Up and Spin It"></picture></a></p>

**28 apps are included.** **Home By** says when you can really go home, with your day as a strip: the meetings, what is left to do, and your leaving time. Others show your week, who talks how long in a meeting, or the planets over your city.

<p align="center"><img src="docs/readme/home-by-day-en.png" width="830" alt="Home By on the glasses: when you will be done, when you leave and how much time is spare, in the morning, after ticking a task off, after a swipe, and when the day is too full"></p>

*Four moments of Home By with made-up tasks ([in Chinese](docs/readme/home-by-day-zh.png)): screens painted by the project's own drawing code, not taken on glasses or in a simulator.*

**Say what you want, get your own app.** Try "Make me an app that counts my push-ups". A small model on your computer often fails at this (3 of 8 simple wishes came out right in our test), and no Claude or ChatGPT has been tried. [All the apps](docs/apps.md)

## More than answers

<p align="center">
<img src="docs/readme/assist.png" width="270" alt="One assistant for everything: put milk on my list and give me ten minutes for the pasta">
<img src="docs/readme/connect.png" width="270" alt="Your calendar and to-do list: Day Board sorts sample to-dos into Now and Later">
<img src="docs/readme/chat.png" width="270" alt="Ask the chat on the computer: where do I add my calendar?">
</p>

Say several things at once; a swipe up then takes back changes to your lists, timers and apps. After one order, "take that back" or "undo" does that for a timer or a list; "never mind" only drops what still waits for your tap. Sending, spending, deleting apps or notes, and any change in a connected service wait for your tap. The chat line on the computer works without the glasses.

## Start

You need G2 glasses, a phone with the Even app, a computer, and about 1.5 GB free plus room for an AI model. **Work computer? [Read this first](docs/guide.md#on-a-company-computer).**

<details open>
<summary><b>Windows</b></summary>

1. [Download](https://github.com/MNabikhel/CanUEven/archive/HEAD.zip), then **Extract All** into your own user folder (not Documents or Desktop, which are often copied to the internet).
2. Double-click `windows-start.bat`. If Windows says it protected your PC: **More info**, **Run anyway**. On a computer from work: stop here and ask IT first. No such button? See the [guide](docs/guide.md#step-2-start-canueven).
3. Your web browser opens. Choose who answers and connect the phone.
</details>
<details>
<summary><b>Mac</b> (Apple silicon, macOS 14 or newer): click to open</summary>

1. [Download](https://github.com/MNabikhel/CanUEven/archive/HEAD.zip) and unpack into your own user folder (not Documents or Desktop).
2. Double-click `mac-start.command`. If the Mac refuses: **Done**, then **System Settings**, **Privacy & Security**, **Open Anyway**. On a computer from work: stop here and ask IT first.
3. Your web browser opens. Choose who answers and connect the phone.
</details>
<details>
<summary><b>Linux</b>: click to open</summary>

1. [Download](https://github.com/MNabikhel/CanUEven/archive/HEAD.zip) and unpack into your own user folder.
2. Right-click `linux-start.sh`, **Run as a Program** (or type `bash linux-start.sh`).
3. Your web browser opens. Choose who answers and connect the phone.
</details>

The first start takes a few minutes. Leave the small start window open. CanUEven uses Node.js 20.17 or newer, or fetches its own copy. If asked, let **Node.js** accept connections on your private network. On a computer from work: stop here and ask IT first.

**Want to look first?** Home shows the glasses' display and three sentences to press: a timer, a small app of your own, a list. They need no glasses and no AI.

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
- **What leaves:** with ChatGPT or Claude, your questions go to that company. With GitHub Copilot they go to GitHub and to the company that made the model you chose. What your apps have saved stays: that switch is off at the start. If you switch it on, a question that names an app still sends nothing until you tap **Send**, each time, for that one app (an app with nothing saved is the exception: your sentence is then handled like any other, and nothing from the app goes with it); your notes, papers and talks, and CanUEven's own timers, reminders and lists, never go along (what an app has saved itself can contain such words). Whoever can change CanUEven's files on your computer could switch it on by hand. An app that asks the AI itself sends its own question in any case. A service you connect, or Work IQ (your work mail and calendar), is asked over the internet once you set it up.
- **With a proxy:** updates, the speech model and a cloud service go through the computer's proxy; nothing else does, unless `NODE_USE_ENV_PROXY` is set on the computer (then Node.js sends everything through it except what `NO_PROXY` names). The first start's downloads (Node.js, the parts) are made by other programs: they follow `HTTPS_PROXY` by their own rules, but not a proxy typed into Windows or macOS network settings. Tried only with a stand-in, never on a company network. [More](docs/guide.md#on-a-company-computer).
- **What we cannot promise:** the Even app carries sound and text, and Even does not say what it sends on. Ask IT before company information goes through the glasses. [The full picture](docs/security.md).

## What was tested, and what was not

**Making an app by talking to the glasses** was checked with a stand-in for the AI that builds, on Even's
simulator and with made-up sentences. Nobody has tried it on real glasses, or with a real ChatGPT, Claude or GitHub Copilot key. What is said while an app is still being made was checked with stand-ins only, not in the simulator.

**The same Wi-Fi, hidden from listeners** was checked on Linux with a program that wrote down everything between a
browser and CanUEven: no question, answer, sound or key could be read in it. Nobody has tried it on a real phone or in the real Even app, and nobody outside this project has reviewed it. It does not stop somebody who tampers with the network.

**The glasses' display on the computer's screen** is painted at the same places and with the same words as the pictures sent to the glasses; a check compares them. It was tried in Chromium on Linux. Nobody has compared it with real glasses, or tried it in Safari, on Windows or on a Mac.

Automated checks with stand-ins were run on Linux. GitHub is set up to run them on its Linux, Windows and Mac machines too; look at the badge at the foot of this page for the result. Parts of the glasses screens were tried in Even's simulator on Linux, not all of the newest version together. **Nobody has tried:** real G2 glasses or the Even app on a real phone, CanUEven by hand on a Mac or Windows PC, LM Studio's own window, a real VPN, a paid cloud key, a real calendar or other account, a real Microsoft sign-in, or a deliberate attack on the box that apps run in. No native reader has read the Chinese words. With one small real model (Qwen3 4B), an earlier version did what was asked in about one of three freely worded instructions, some with several wishes at once, and got about one in four wrong. Now it offers more of them as a line to tap: of 60 new single orders for timers, reminders and lists, 43 to 46 were done or offered rightly, depending on who judged, one was done wrongly and two to five got only a wrong line to tap. That was not measured with LM Studio itself. Plain orders like the ones on this page do not need the model. [The details](docs/tested.md) · [Known faults](docs/known-faults.md).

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
