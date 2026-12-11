# G2 local LLM bridge

Lets Even Realities G2 glasses ask questions to a model running on your own PC in
LM Studio (or any other OpenAI-compatible server), and shows the answer on the
glasses display.

```
G2 mic --> Even app on phone (runs app.html) --> bridge on PC (:8787)
                                                   |- speech-to-text (Whisper)
                                                   '- LM Studio (:1234, /v1/chat/completions)
answer <-- glasses display <-----------------------'
```

Tap the touchpad to start listening, tap again to send.

## What was tested (Dec 11, 2026)

Headless on Linux with the Even Hub simulator 0.9.5 and SDK 0.0.16, no glasses: a spoken question played into the simulator's microphone reached the app as 16 kHz PCM, went to the bridge, was turned into text, sent to the model server via /v1/chat/completions, and the reply was drawn on the simulated glasses display. Typed questions through /ask-text also worked.

Not tested: real LM Studio and a real model (test/standin_lmstudio.py stood in; the bridge only uses /v1/models and /v1/chat/completions, so swapping in LM Studio is a URL change); real glasses; Whisper (the test used pocketsphinx as a stand-in).

Re-run the test: test/run-simulator-test.sh (Linux, see its header).

## Setup on a real PC

1. LM Studio: install, download and load a 3B to 8B instruct model, start the server in the Developer tab (default http://localhost:1234/v1). Check with `curl http://localhost:1234/v1/models`.
2. Speech-to-text: an OpenAI-compatible Whisper server (`STT_URL=http://localhost:<port>/v1`, bridge posts a WAV to /audio/transcriptions), or a command that takes a WAV path and prints text, e.g. whisper.cpp: `STT_CMD="whisper-cli -nt -np -m ggml-base.en.bin -f"`.
3. Bridge: `cd bridge && npm install && STT_URL=http://localhost:8000/v1 npm start` (Windows PowerShell: `$env:STT_URL="http://localhost:8000/v1"; npm start`). Optional: LLM_URL, LLM_MODEL, SYSTEM, PORT (default 8787). Check http://localhost:8787/health.
4. Phone and PC on the same Wi-Fi; allow inbound TCP 8787 in the PC firewall; find the PC's LAN IP (`ipconfig`). Managed work networks may block client-to-client traffic; a home network or phone hotspot avoids that.
5. Load the app on the glasses through dev mode in the Even app: `npx evenhub qr --url http://<PC-LAN-IP>:8787`, then scan the QR code.
6. Tap, ask, tap. The bridge console prints what it heard and what the model said.

## Optional: Microsoft Work IQ in LM Studio

Work IQ is Microsoft's remote MCP server for Microsoft 365 data (https://workiq.svc.cloud.microsoft/mcp, Entra ID sign-in). LM Studio can use remote OAuth MCP servers through its mcp.json. What a company's IT would need is in docs/work-iq.md. The bridge calls /v1/chat/completions, which does not use LM Studio's MCP tools as far as could be checked, so getting Work IQ answers onto the glasses would need the bridge to call Work IQ itself or use an LM Studio API that runs MCP tools.
