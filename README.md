# CanUEven

**Ask your glasses anything.** CanUEven gives **Even Realities G2** glasses an AI that runs on
**your own computer**. Tap, speak, tap again, and the answer is in front of your eyes, in English or
Mandarin.

> **Nobody has tried it on real glasses yet.** It was tested with Even's own simulator. More under
> [What was tested](#what-was-tested-and-what-was-not).

## What you can say

| Say | What happens |
| --- | --- |
| "How does rain form?" | The answer grows as a small picture you can swipe through |
| "Set a timer for ten minutes" | A timer on the glasses |
| "Make me an app that counts my push-ups" | The AI writes the app, and it draws its own screens |
| "I just watered the plants", later "When did I last water the plants?" | The app Last Time notes it, with no model |
| "Start captions", "Interpret Spanish" | What people say, as text, or a talk in two languages. Ask them first |
| "What is on my calendar today?", "When can we meet?" | After you [connect your calendar](docs/connect.md) |
| "Brief me on Priya" | The next date, to-dos, notes and papers with that name, word for word, without the AI |

On the computer you can type any of these in the line at the foot of the screen, also when something
does not work.

Ask **"What can you do?"** for the rest, or read [everything the glasses can do](docs/glasses.md).
The AI can be wrong, a small model more often. Do not rely on it for medicine, contracts or an emergency.

![Six of the apps on the glasses: Time Plan, My Week, Work Time, Speaking Time, Next Meeting and Focus Tree. Simulated pictures with made-up names](docs/glasses-apps.png)

19 apps come with it ([all of them in pictures](docs/apps.md)). You can also connect your calendar,
to-dos, notes and home ([how](docs/connect.md)); nothing there is changed without your tap.

![The screen on the computer: what is running, and the code the phone scans](docs/app-home.png)

## Start

You need a Mac (Apple silicon, macOS 14 or newer), a Windows PC or a Linux PC, G2 glasses, a phone with
the Even app, and about 1.5 GB of free space plus room for a model. **On a work computer, read
[this first](docs/guide.md#on-a-company-computer).**

**1. Download** [CanUEven (ZIP, 4 MB)](https://github.com/MNabikhel/CanUEven/archive/HEAD.zip) and
unpack it into your own user folder. Documents and Desktop are often copied to the internet, and your
keys would go along.

**2. Double-click the start file.** The first start downloads what it needs and takes a few minutes.
Your web browser then opens CanUEven. Leave the small start window open. (It uses the computer's
Node.js 20.17 or newer, or fetches its own copy into the folder.)

| Computer | File | If the computer refuses |
| --- | --- | --- |
| Windows | `windows-start.bat` (unpack with **Extract All** first) | "Windows protected your PC": **More info**, **Run anyway** |
| Mac | `mac-start.command` | **Done**, then **System Settings**, **Privacy & Security**, **Open Anyway** |
| Linux | `linux-start.sh`: right-click, **Run as a Program**, or `bash linux-start.sh` | |

If the computer asks whether **Node.js** may accept connections, allow it on your private network:
that is how the phone reaches CanUEven. More about each system:
[first start](docs/guide.md#step-2-start-canueven).

**3. Choose who answers.** The screen shows both ways:

- **On your computer:** install [LM Studio](https://lmstudio.ai), open it once, and press the button
  for the model CanUEven offers.
- **Or ChatGPT or Claude,** with an API key of your own. A chat subscription is not a key.

**4. Connect the phone.** Same Wi-Fi as the computer.

1. Once: sign in at [hub.evenrealities.com](https://hub.evenrealities.com) with the account your Even app
   uses, then close the Even app fully and open it again.
2. In the Even app: **Even Hub**, **Scan QR**, and scan the code on CanUEven's screen. Allow the
   microphone.

The glasses show `Local AI ready.` Tap the touchpad, ask, and tap again. A double tap goes back.
Every day after that: double-click the start file and scan the code. The computer must not go to sleep.

### From anywhere

On the same Wi-Fi there is nothing to set up, but the connection there is not encrypted, so use a
network you trust. To use CanUEven with the phone on any internet connection, put both on a private
network:

1. Install [Tailscale](https://tailscale.com) on the computer and on the phone, sign in to the same
   account on both, and switch it on.
2. Start CanUEven. Home now also offers **From anywhere, with the VPN on**. Pick it and scan its code.

A company VPN that the phone can join works the same way. To use an `https://` address of your own
instead, see [the full guide](docs/guide.md#from-anywhere). Do not use a public tunnel service (ngrok,
Cloudflare Tunnel, Tailscale Funnel): it puts CanUEven on the open internet. On a company computer or
phone, ask IT before installing a VPN.

## What it costs

- **CanUEven** and **LM Studio** are free downloads. LM Studio has its own terms; read them, above all at work.
- **ChatGPT or Claude** are optional. The company charges your account for every question. Keys:
  [platform.openai.com/api-keys](https://platform.openai.com/api-keys) or
  [platform.claude.com/settings/keys](https://platform.claude.com/settings/keys).
- **Glasses and phone** are yours. Tailscale is free for personal use.

## What stays private

[The full description](docs/security.md).

- **By default the model is on your computer,** and your voice is turned into text there. A cloud model,
  a connected service and Work IQ are off until you set them up.
- **With ChatGPT or Claude, your questions go to that company** over the internet.
- **Questions and answers are not logged or saved.** What you ask CanUEven or an app to keep, your
  papers, your apps and your keys are files in its folder, not encrypted. Some apps note what you say
  without being opened, such as "I just watered the plants"; swipe up takes it back.
- **The phone needs the secret in the code** on your screen. Whoever has it can ask your computer
  questions.
- **LM Studio keeps its own logs,** with your questions, on your computer.
- **The Even app carries sound and text** between glasses and computer. Even does not say what it sends
  to Even Realities. Have IT look at that before company information goes through the glasses.
- **Work IQ** (your work mail and calendar in Microsoft 365) needs your company's go-ahead:
  [how it works](docs/work-iq.md).

## Updating CanUEven

**Settings**, **Updates**, then close CanUEven and start it again. Your things stay.
[More](docs/guide.md#updating-canueven).

## If something doesn't work

The screen on the computer says what is missing, mostly with a button. The most common cases:

| What you see | What to do |
| --- | --- |
| The phone can't open the page | Same Wi-Fi? Firewall allowed? Office and guest Wi-Fi often block this: try a home network or the phone's hotspot |
| "This code is old" | Scan the code on the computer again |
| The model is not ready | Open LM Studio, or press **Start LM Studio's server** |
| Answers are slow | Choose a smaller model; leave **Thinking** off |

[Everything else](docs/guide.md#if-something-doesnt-work), and
[a ten-minute check without glasses](docs/guide.md#check-it-before-the-glasses-ten-minutes).

## Where everything is kept

<details>
<summary>Your own things, and how to remove CanUEven</summary>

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

</details>

## What was tested, and what was not

Automated checks with stand-ins run on Linux, Windows and macOS. The glasses were tried in Even's
simulator on Linux. **Nobody has tried:** real G2 glasses or the Even app on a real phone, a paid cloud
key, a real calendar or other account, a real Microsoft sign-in, or a deliberate attack on the box that
apps run in. No native reader has read the Chinese words. The details are in
[docs/tested.md](docs/tested.md).

## More

[Full guide](docs/guide.md) · [How do I ...?](docs/guide.md#how-do-i-) · [Glasses](docs/glasses.md) · [Apps](docs/apps.md) ·
[Connectors](docs/connect.md) · [Privacy and security](docs/security.md) ·
[What was tested](docs/tested.md) · [Other people's work](docs/licences.md) ·
[What changed](CHANGELOG.md) ·
[Video tutorial, 4½ minutes](https://raw.githubusercontent.com/MNabikhel/CanUEven/f2bafcb3be7868a8f3f1aea507d980cdfc68318d/CanUEven-Walkthrough.mp4)
(made with an earlier version)
