# AI on Even G2 glasses, from your own PC

Ask a question through Even Realities G2 glasses and get the answer from a model
running on your own PC in LM Studio. By default nothing is sent to an internet AI service.

```
G2 glasses  <-Bluetooth->  Even app on the phone  <-Wi-Fi or VPN->  bridge on the PC  ->  LM Studio (same PC)
 mic, display              runs the app page                     speech-to-text         the model
```

Tap the glasses touchpad, ask, tap again. The answer appears on the display.
Double tap to exit.

- [Start it (every time)](#start-it-every-time)
- [Set up the PC (once)](#set-up-the-pc-once)
- [Set up the phone (once)](#set-up-the-phone-once)
- [Try it without glasses](#try-it-without-glasses)
- [Two ways for the phone to reach the PC](#two-ways-for-the-phone-to-reach-the-pc)
- [Show the model's thinking](#show-the-models-thinking)
- [Use ChatGPT or Claude instead (cloud)](#use-chatgpt-or-claude-instead-cloud)
- [If something doesn't work](#if-something-doesnt-work)
- [Privacy and security](#privacy-and-security)
- [What was tested, and what was not](#what-was-tested-and-what-was-not)
- [What comes next](#what-comes-next)
- [Settings](#settings) and [Files](#files)

## Start it (every time)

1. **On the PC, double-click the start file** in this folder:
   `windows-start.bat` on Windows, `mac-start.command` on a Mac.
   A window opens. It starts LM Studio's server if it isn't running, loads a model
   if none is loaded, starts the bridge, and opens the **start page** in your browser.
2. **Check the start page.** It should say `OK Model` and `OK Speech-to-text`, and it
   shows a QR code. (You can type a question there to try the PC side straight away.)
3. **On the phone, scan the QR code**: Even app, **Even Hub** tab, **Scan QR** at the
   top right. The glasses show `Local AI ready. Tap to talk.`
4. **Use it.** Tap the touchpad on the glasses, ask, tap again. Swipe to scroll a long
   answer. Double tap to exit.

Leave the window on the PC open while you use the glasses. Close it to stop.

The QR code is Even's developer mode: the app stops when the phone locks or the Even
app goes to the background. Scan the code again to bring it back.

## Set up the PC (once)

Any PC that can run LM Studio, Windows or Mac.

1. **LM Studio.** Install it from lmstudio.ai and open it once. Download a chat model
   of about 3B to 8B (for example Gemma 3 4B or Llama 3.2 3B). Leave
   **Serve on Local Network** switched **off** in its server settings: the bridge talks
   to LM Studio on the same PC, so LM Studio never needs to be reachable from the network.
2. **Node.js.** Install the LTS version (20.17 or newer) from nodejs.org.
3. **This project.** On the project's GitHub page choose **Code**, **Download ZIP**, and
   unzip it somewhere you'll find it again. (Or `git clone` it.)
4. **Double-click the start file.** The first start downloads what the bridge needs
   (a few hundred MB, once) and a speech model (about 80 MB, once). After that it
   starts in a few seconds and works without internet.

**First start on Windows**

- Windows may show "Windows protected your PC" for `windows-start.bat`. Choose
  **More info**, then **Run anyway**.
- Windows Firewall asks whether Node.js may accept connections. Allow it for
  **Private** networks, and make sure your Wi-Fi is set to Private in Windows network
  settings. Without this the phone can't reach the PC.

**First start on a Mac**

- macOS may refuse to open `mac-start.command` because it was downloaded. Right-click
  the file and choose **Open**; if that isn't offered, open **System Settings**,
  **Privacy & Security**, and choose **Open Anyway** next to the file's name.
- If double-clicking opens the file in a text editor instead, open Terminal, type
  `bash ` (with the space), drag the file into the Terminal window, and press Return.
- If macOS asks whether Node may accept incoming connections, allow it.

On Linux, or if you prefer a terminal on any system: `cd bridge`, `npm install`, `npm start`.

If several models are downloaded and none is loaded, the start file loads the first
one LM Studio lists. To choose, load a model in LM Studio before starting, or name
one in the settings.

## Set up the phone (once)

This is for the person who owns the glasses.

1. **Developer mode.** In any browser, sign in at hub.evenrealities.com with the same
   account the Even app on the phone uses. Then close the Even app fully and open it
   again. A **Scan QR** button now appears at the top right of the **Even Hub** tab.
2. **Permissions.** When the Even app asks for the microphone, allow it. On an iPhone,
   also allow it to find devices on the local network when it asks.

## Try it without glasses

Both of these run on the PC, after the start file is running.

- **Type a question** on the start page and press **Ask**. The black box mirrors what
  the glasses would show. This proves the PC side: bridge, speech model and LM Studio.
- **Even's simulator**: double-click `windows-simulator.bat` or `mac-simulator.command`
  (or run `npm run sim` in the `bridge` folder). It shows the phone page on the left and
  the glasses display on the right. Press **Click**, ask a question out loud (it uses the
  PC's microphone), press **Click** again. Your question and the answer appear on the
  simulated glasses.

  ![The simulator: the phone page on the left, the glasses display on the right](docs/simulator.png)

## Two ways for the phone to reach the PC

The start page offers every way it finds, under **How the phone reaches this PC**, and
makes a QR code for the one you pick.

### Same Wi-Fi

The default, with nothing to set up: phone and PC on the same Wi-Fi.

- Office and guest Wi-Fi often stop devices from reaching each other. If the phone
  can't connect, use a home network or the phone's hotspot (connect the PC to it).
- The connection is not encrypted on that Wi-Fi. Use a network you trust.

### From anywhere

The phone can be on any internet connection, and the PC stays at home or in the office.
This needs a private network between the two. The steps below use Tailscale, which is
free for personal use; a company VPN that the phone can join works the same way.

1. Install Tailscale on the PC and on the phone, and sign in to the same Tailscale
   account on both. Switch it on.
2. Start the bridge. The start page now also offers
   **From anywhere, with the VPN on**. Pick it and scan its QR code. That's all:
   Tailscale encrypts everything between the phone and the PC.

For an `https://` address as well (needed later for an app that is installed on the
phone rather than loaded by QR code):

1. In Tailscale's admin console, on the DNS page, switch on **MagicDNS** and
   **HTTPS Certificates**. Note that this publishes the PC's Tailscale name (not its
   contents) in a public certificate list.
2. On the PC run `tailscale serve --bg 8787`. It prints an address such as
   `https://my-pc.tail1234.ts.net`, which only your own Tailscale devices can open.
3. Open the settings (`windows-settings.bat` or `mac-settings.command`) and enter that
   address at the last question. Start the bridge again: the start page now offers
   **From anywhere** first.

To stop sharing: `tailscale serve reset`.

Do not use a public tunnel service (ngrok, Cloudflare Tunnel, Tailscale Funnel and
the like) for this. Those put the bridge on the open internet, and most of them can
read the traffic. The bridge key would be the only protection.

On a company PC or phone, ask IT before installing a VPN.

## Show the model's thinking

Some models think before they answer. To watch that on the glasses, tick
**Show the model's thinking while it works, then only the answer** on the app page
(the start page on the PC, or the page in the Even app on the phone). While the model
works, the display shows its latest thinking under `Thinking...`. As soon as the answer
starts, the thinking is wiped and only the question and the answer remain.

The tick is remembered on that phone or browser. To switch it on for everyone by
default, answer **y** to the question in the settings.

## Use ChatGPT or Claude instead (cloud)

The bridge can ask OpenAI's models (ChatGPT) or Anthropic's Claude instead of LM Studio,
with your own API key.

> **This is a cloud option.** Every question asked on the glasses, and every answer, is
> sent to that company over the internet. Do not use it for company or confidential
> information unless your company has approved that. Speech is still turned into text
> on the PC, so no audio is sent.

1. Get an API key. This is separate from a ChatGPT or Claude subscription, and usage
   is billed to the account that owns the key.
   - OpenAI: platform.openai.com/api-keys
   - Anthropic: either sign in on the PC with Anthropic's command-line tool
     (`ant auth login`, no key needed), or create a key at
     platform.claude.com/keys/api-keys. On Windows the key is the simpler route.
     If you use Claude Code on the same PC and it warns that its own login is expiring,
     run `/login` there first; otherwise Claude Code can switch to the `ant` sign-in
     and bill that organization.
2. Double-click `windows-settings.bat` or `mac-settings.command`. Choose **2** (ChatGPT)
   or **3** (Claude), type `yes` at the warning, and paste the key. The key is not shown
   on screen. It is checked with the company straight away and saved in `bridge/.env`
   on this PC only.
3. Start the bridge again. The start window and the start page both say that a cloud
   model is in use, and the glasses show `Cloud AI ready.`

To go back, open the settings and choose **1**. Nothing uses the cloud unless the
settings say so: a saved key alone changes nothing.

Models: the usual ones are `gpt-6.3-astra` (OpenAI) and `claude-opus-5-5` (Anthropic);
the settings list cheaper ones. With Claude, **show thinking** displays Claude's own
summary of its thinking. OpenAI does not send its thinking, so there the answer simply
appears as it is written. If Claude declines a question for safety reasons, Anthropic
may answer it with another Claude model instead (their "fallback" feature is on).

## If something doesn't work

| What you see | What to do |
| --- | --- |
| `Node.js is not installed` | Install the LTS version from nodejs.org, then start again. |
| `Model: Can't reach the model server` | Open LM Studio. In its **Developer** tab, switch the server on. The start page notices by itself. |
| `LM Studio has no chat model` | Download a chat model in LM Studio. |
| `The model server asks for an API token` | LM Studio has "Require Authentication" on. Put the token in `LLM_API_KEY` in `bridge/.env`. |
| `Speech-to-text: Not ready` | The first start needs internet once, for the speech model. Start again with internet. |
| `did not accept the API key` | Open the settings and paste the key again. |
| `Port 8787 is already in use` | The bridge is already running in another window. Close that one, or use it. |
| The phone can't open the page | Firewall or Wi-Fi: see [First start on Windows](#set-up-the-pc-once) and [Same Wi-Fi](#same-wi-fi). To check, open the address from `npm run url` in the phone's ordinary browser. |
| The PC has several network addresses | Pick another one under **How the phone reaches this PC** on the start page. |
| No **Scan QR** button in the Even app | Do [Set up the phone](#set-up-the-phone-once), step 1. |
| Glasses: `The bridge key is wrong or old` | Scan the QR code on the start page again. |
| Glasses: `The microphone didn't start` | Allow the microphone for the Even app in the phone's settings. |
| Glasses: `I didn't hear anything` | Speak after `Listening...` appears, then tap. The microphone stops by itself after 30 seconds. |
| The answer says the model used up its answer length while thinking | Raise `MAX_TOKENS` in `bridge/.env`, or use a model that doesn't think before answering. |
| Answers are slow | Use a smaller model. The first question after a model loads is the slowest. |
| Speech in another language isn't understood | The built-in speech model is English only. Set `STT_MODEL=Xenova/whisper-small` in `bridge/.env`. |

To see what the bridge hears and answers while troubleshooting, set `LOG_TEXT=1` in
`bridge/.env`. It is off by default so questions don't end up in a log.

## Privacy and security

Short version; the full description is in [docs/security.md](docs/security.md).

- **Stays on the PC by default.** The bridge only talks to LM Studio and speech-to-text
  on the same PC or private network, and refuses to start if pointed at an internet
  address. After the one-time downloads it makes no internet connections. The cloud
  option is off unless you choose it in the settings, and it says so everywhere when on.
- **Needs a key.** Every request must carry the bridge key, a long random value that is
  part of the address in the QR code. Without it the bridge answers "not found", even to
  the PC itself. To change the key, delete `bridge/.bridge-token` and start again.
- **Keeps nothing.** Questions, answers and audio are held in memory only. They are not
  logged and not written to disk. The conversation is forgotten after 10 idle minutes.
- **Not encrypted on plain Wi-Fi.** In the same-Wi-Fi mode, phone and PC talk over plain
  HTTP. Use a network you trust, or the [From anywhere](#from-anywhere) route, which is
  encrypted.
- **Outside this project's control:** the Even app on the phone carries the audio and
  the text between glasses and PC. Even's documentation does not say what the app
  itself sends to Even Realities. Have IT review that before company data flows
  through the glasses.

## What was tested, and what was not

Tested on Dec 11, 2026, on Linux, with LM Studio's real server (llmster 0.1.5), two real
models (google/gemma-3-1b and qwen/qwen3-1.7b, a thinking model), Even's simulator
0.9.5 and SDK 0.0.16:

- A spoken question played into the simulated glasses microphone was turned into text,
  answered by the model in LM Studio, and drawn on the simulated glasses display. The
  same with **show thinking** on: thinking appeared, then only the answer remained.
- The start page in a real browser: status, typed questions, and a QR code that decodes
  to the phone's address.
- The start script started LM Studio's server and loaded a model by itself.
- An `https://` address for use away from the Wi-Fi, through a local stand-in for
  `tailscale serve`.
- 47 automated checks (`npm test` in `bridge`): access needs the key, nothing is
  logged, internet addresses are refused, the cloud option sends what it should and
  never reveals the API key, the settings tool saves and hides the key.

Checked only with stand-ins:

- **The Windows and Mac start files.** Their steps were run in a Windows command
  emulator and in bash with stand-ins for Node.js. They have not run on a real Windows
  PC or Mac.
- **OpenAI and Anthropic.** The requests were checked against local stand-ins that
  follow the companies' published formats. The real services need a real key.

Not tested, because it needs things that weren't available:

- Real G2 glasses and the real Even app on a phone.
- LM Studio's desktop app on Windows or Mac (the test used the same server without
  its window), and Even's simulator on Windows or Mac.
- A real Tailscale network.

## What comes next

1. **Try it on real glasses.** This is the main untested step.
2. **Everyday use.** Loading by QR code stops when the phone locks. The lasting route is
   to package the app and install it on the owner's phone as a beta tester
   (`evenhub pack`, then invite their email). A packaged app needs the bridge on a
   stable `https://` address: see [From anywhere](#from-anywhere).
3. **A shared, hosted PC and Microsoft Work IQ.** Notes are in
   [docs/work-iq.md](docs/work-iq.md), and the conditions to meet before any company
   data is involved are in [docs/security.md](docs/security.md).

## Settings

The common ones are asked by the settings tool (`windows-settings.bat`,
`mac-settings.command`, or `npm run setup` in `bridge`). All of them, with
explanations, are in `bridge/.env.example`; copy lines from it into `bridge/.env`.

| Setting | Default | Meaning |
| --- | --- | --- |
| `PROVIDER` | `lmstudio` | Where answers come from: `lmstudio`, `openai` or `anthropic` |
| `LLM_MODEL` | the model loaded in LM Studio | Which model to ask |
| `SHOW_THINKING` | 0 | 1 shows the model's thinking, then only the answer |
| `REMOTE_URL` | not set | An `https://` address for use away from the Wi-Fi |
| `SYSTEM` | short plain answers | The instruction given to the model |
| `MAX_TOKENS` | 512 with LM Studio | Longest answer |
| `STT_MODEL` | `Xenova/whisper-base.en` | Speech model. English only by default; `Xenova/whisper-small` handles other languages |
| `PORT` | 8787 | The bridge's port |
| `LOG_TEXT` | 0 | 1 prints questions and answers, for troubleshooting |

## Files

- `windows-start.bat`, `mac-start.command`: start everything.
  `windows-settings.bat`, `mac-settings.command`: change the settings.
  `windows-simulator.bat`, `mac-simulator.command`: try it without glasses.
- `bridge/start.mjs`: what the start files run. `bridge/server.mjs`: the bridge.
  `bridge/providers.mjs`: LM Studio, OpenAI and Anthropic. `bridge/lib.mjs`: helpers.
  `bridge/app.html`: the page shown on the PC, the phone and the glasses.
  `bridge/setup.mjs`: the settings tool.
- `bridge/tools.mjs`: `npm run qr`, `npm run url`, `npm run sim` (in `bridge`).
- `bridge/test/`: automated checks, run with `npm test` in `bridge`.
- `test/run-simulator-test.sh`: the full spoken-question test in the simulator (Linux).
- `docs/security.md`, `docs/work-iq.md`.
- `bridge/.env` (your settings and any API key) and `bridge/.bridge-token` (the bridge
  key) are created on your PC and are never part of the project. Don't share them.
