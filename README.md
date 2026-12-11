# Local AI on Even G2 glasses

Ask a question through Even Realities G2 glasses and get the answer from a model
running on your own PC in LM Studio. Nothing is sent to an internet AI service.

```
G2 glasses  <-Bluetooth->  Even app on the phone  <-Wi-Fi->  bridge on the PC  ->  LM Studio (same PC)
 mic, display              runs the app page               speech-to-text         the model
```

Tap the glasses touchpad, ask, tap again. The answer appears on the display.
Double tap to exit.

- [What works today](#what-works-today)
- [Part 1: set up the PC](#part-1-set-up-the-pc) (no glasses needed)
- [Part 2: on the phone with the glasses](#part-2-on-the-phone-with-the-glasses)
- [If something doesn't work](#if-something-doesnt-work)
- [Privacy and security](#privacy-and-security)
- [What comes next](#what-comes-next)

## What works today

Tested on Dec 11, 2026, on Linux, with the real LM Studio server (llmster 0.1.5) and
a real model (google/gemma-3-1b), the Even Hub simulator 0.9.5 and SDK 0.0.16:

- A spoken question played into the simulated glasses microphone was turned into text,
  answered by the model in LM Studio, and drawn on the simulated glasses display.
- Typed questions, follow-up questions, long answers, a page reload, a microphone that
  fails to start, and 30 seconds of silence all behave sensibly.
- While answering, the bridge connected only to LM Studio on the same machine
  (checked by tracing its network connections).

Not tested yet, because it needs hardware nobody here has:

- Real G2 glasses and the real Even app on a phone.
- A Windows or Mac PC (the code is the same; the firewall steps below are the usual ones).

## Part 1: set up the PC

You need a PC that can run LM Studio. Do this once.

1. **LM Studio.** Install it from lmstudio.ai. Download a chat model of 3B to 8B
   (for example Gemma 3 4B or Llama 3.2 3B) and load it. In the **Developer** tab,
   start the server. Leave **Serve on Local Network** switched **off**: the bridge
   talks to LM Studio on the same PC, so LM Studio never needs to be reachable from
   the network.
2. **Node.js.** Install the LTS version (20.17 or newer) from nodejs.org.
3. **This project.** Download it (or `git clone` it), then in a terminal:
   ```
   cd bridge
   npm install
   npm start
   ```
   The first start downloads a speech model (about 80 MB) once. You should then see:
   ```
   Model server:   http://127.0.0.1:1234/v1: OK, will use "..." (loaded in LM Studio)
   Speech-to-text: built-in (Xenova/whisper-base.en): OK
   ```
   If either line says NOT READY, it also says why. Leave this window open: the
   bridge runs for as long as it is open.
4. **Try it without glasses.** Two ways, both on the PC:
   - Open http://localhost:8787 in a browser, type a question, press **Ask**.
     This proves the PC side: bridge and LM Studio.
   - In a second terminal run `npm run sim` (in the `bridge` folder). This opens Even's
     simulator: the phone page on the left, the glasses display on the right. Press
     **Click**, ask a question out loud (it uses the PC's microphone), press **Click**
     again. Your question and the answer appear on the simulated glasses.

   ![The simulator showing the phone page and the glasses display](docs/simulator.png)

## Part 2: on the phone with the glasses

This needs the person who owns the glasses, their phone, and the PC from part 1.

1. **Developer mode, once.** On any browser, sign in at hub.evenrealities.com with the
   same account the Even app on the phone uses. Then force-quit the Even app and open
   it again. A **Scan QR** button now appears at the top right of the **Even Hub** tab.
2. **Same network.** Put the phone on the same Wi-Fi as the PC. The PC's firewall must
   let the phone reach the bridge on port 8787:
   - Windows: the first `npm start` shows a firewall prompt. Allow it for **Private**
     networks, and make sure the Wi-Fi is set to Private in Windows network settings.
   - Mac: allow incoming connections for Node if asked.
   - Office and guest Wi-Fi often block devices from reaching each other. If the phone
     can't connect, use a home network or the phone's hotspot.
3. **Check the link** (optional, saves time). On the PC run `npm run url`, and open
   that address in the phone's ordinary browser. If the page loads and shows
   `OK Model`, the phone can reach the PC.
4. **Load the app.** On the PC run `npm run qr`. In the Even app: **Even Hub** tab,
   **Scan QR**, point the phone at the code. The glasses show `Local AI ready. Tap to talk.`
5. **Use it.** Tap the touchpad on the glasses, ask, tap again. Swipe to scroll a long
   answer. Double tap to exit.

A limit of loading by QR code: it is Even's developer mode, and the app stops when
the phone locks or the Even app goes to the background. Scan the code again to
restart it. See [What comes next](#what-comes-next) for everyday use.

## If something doesn't work

| What you see | What to do |
| --- | --- |
| `Model server: NOT READY. Can't reach the model server` | Start the server in LM Studio's Developer tab. |
| `LM Studio has no chat model` | Download a chat model in LM Studio and load it. |
| `The model server asks for an API token` | LM Studio has "Require Authentication" on. Put the token in `LLM_API_KEY` in `bridge/.env`. |
| `Speech-to-text: NOT READY` | Run `npm install` again in `bridge`. The first start needs internet once, for the speech model. |
| The phone's browser can't open the address | Firewall or Wi-Fi isolation: see part 2, step 2. Try `npm run qr -- --ip <address>` if the PC has several network addresses. |
| Glasses: `The bridge key is wrong or old` | Run `npm run qr` again and scan the new code. |
| Glasses: `The microphone didn't start` | Allow the microphone for the Even app in the phone's settings. |
| Glasses: `I didn't hear anything` | Speak after `Listening...` appears, then tap. The microphone stops by itself after 30 seconds. |
| The answer is cut off or says the model used up its answer while thinking | Use a model that doesn't "think" before answering, or raise `MAX_TOKENS` in `bridge/.env`. |
| Answers are slow | Use a smaller model, or load it in LM Studio before asking (the first question after loading is the slowest). |

To see what the bridge hears and answers while troubleshooting, set `LOG_TEXT=1` in
`bridge/.env`. It is off by default so questions don't end up in a log.

## Privacy and security

Short version; the full description is in [docs/security.md](docs/security.md).

- **Stays local.** The bridge only talks to LM Studio and speech-to-text on the same
  PC or private network, and refuses to start if pointed at an internet address.
  After the one-time speech model download it makes no internet connections.
- **Needs a key.** Every request must carry the bridge key, a long random value that is
  part of the address in the QR code. Other devices on the Wi-Fi get "not found".
  To change the key, delete `bridge/.bridge-token` and restart.
- **Keeps nothing.** Questions, answers and audio are held in memory only. They are not
  logged and not written to disk. The conversation is forgotten after 10 idle minutes.
- **Not encrypted on the Wi-Fi yet.** Phone and PC talk over plain HTTP. Use a network
  you trust. This must change before any company data is involved.
- **Outside this project's control:** the Even app on the phone carries the audio and
  the text between glasses and PC. Even's documentation does not say what the app
  itself sends to Even Realities. Have IT review that before company data flows
  through the glasses.

## What comes next

1. **Try it on real glasses** (part 2). This is the main untested step.
2. **Everyday use.** Loading by QR code stops when the phone locks. The lasting route is
   to package the app and install it on the owner's phone as a beta tester
   (`evenhub pack`, then invite their email). A packaged app needs the bridge on a
   stable, encrypted (HTTPS) address, which needs a decision with IT: a private VPN
   such as Tailscale, or a company certificate.
3. **Microsoft Work IQ.** Research notes are in [docs/work-iq.md](docs/work-iq.md). Before
   connecting company data, complete the checklist in [docs/security.md](docs/security.md).

## Settings

All optional. Copy `bridge/.env.example` to `bridge/.env` and edit. The most useful:

| Setting | Default | Meaning |
| --- | --- | --- |
| `LLM_MODEL` | the chat model loaded in LM Studio | Which model to ask |
| `SYSTEM` | short plain answers | The instruction given to the model |
| `MAX_TOKENS` | 512 | Longest answer |
| `STT_MODEL` | `Xenova/whisper-base.en` | Speech model. English only by default; `Xenova/whisper-small` handles other languages |
| `STT_URL`, `STT_CMD` | not set | Use your own Whisper server or command instead of the built-in one |
| `PORT` | 8787 | The bridge's port |
| `LOG_TEXT` | 0 | Print questions and answers, for troubleshooting |

## Files

- `bridge/server.mjs`: the bridge. `bridge/lib.mjs`: its helpers. `bridge/app.html`: the app shown on the phone and glasses.
- `bridge/tools.mjs`: `npm run qr`, `npm run sim`, `npm run url`.
- `bridge/test/`: automated tests, run with `npm test` in `bridge`.
- `test/run-simulator-test.sh`: the full spoken-question test in the simulator (Linux).
- `docs/security.md`, `docs/work-iq.md`.
