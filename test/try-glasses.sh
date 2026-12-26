#!/usr/bin/env bash
# Tries things on Even's simulated glasses, step by step, and saves a picture of the display
# whenever a step asks for one. Steps are read from standard input, one on each line:
#
#   test/try-glasses.sh <<'STEPS'
#   say Set a timer for one minute.
#   shot timer
#   up
#   tap
#   shot paused
#   STEPS
#
#   say <words>     tap, speak the words (computer voice, or VOICE=zh say ...), tap, wait for the answer
#   play <file>     the same with a recording
#   sound <file>    only play a recording into the microphone, with no taps, and wait until it is over
#   picture <file>  chooses this picture on the phone page (see picture-proxy.mjs)
#   paste <text>    takes this along, as a paste on Home does (\n and \t count), and says how long the glasses took to show it
#   tap  double  up  down  menu      one touch (menu is the glasses' own menu)
#   hold <words>    press and hold, speak the words, let go, wait for the answer
#   press  release  the two halves of a hold, on their own
#   shot <name>     saves the display as $OUT/<name>.png, on black
#   until <text>    waits (up to 60 s) until the page has drawn this text
#   wait <seconds>
#
# Pictures and logs go to OUT (default test/out/try). LM Studio is used if its server is on port
# 1234, otherwise a stand-in that echoes the question. Needs what run-simulator-test.sh needs.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(dirname "$HERE")"
SIM="$ROOT/bridge/node_modules/@evenrealities/sim-linux-x64/bin/evenhub-simulator"
OUT="${OUT:-$HERE/out/try}"; mkdir -p "$OUT"
WORK="$(mktemp -d)"
cat > "$WORK/steps"
PORT=8799; SIM_PORT=9899; KEY="simulator-test-key-0123456789abcd"
API="http://127.0.0.1:$SIM_PORT/api"
PIDS=()
cleanup() { for p in "${PIDS[@]}"; do kill "$p" 2>/dev/null || true; done; [ -n "${PA_MODULE:-}" ] && pactl unload-module "$PA_MODULE" 2>/dev/null || true; rm -rf "$WORK"; }
trap cleanup EXIT
wait_for() { for _ in $(seq 1 "${2:-60}"); do if eval "$1" >/dev/null 2>&1; then return 0; fi; sleep 0.5; done; echo "FAIL: timed out waiting for: $1"; exit 1; }
tap() { curl -s -X POST "$API/input" -H 'Content-Type: application/json' -d "{\"action\":\"$1\"}" >/dev/null; }
console() { curl -s "$API/console" | python3 -c "import json,sys; [print(e['message']) for e in json.load(sys.stdin)['entries'] if '[app]' in e['message']]"; }
# does the app's log contain this? (grep options and pattern as arguments)
logged() { console > "$WORK/console.txt" 2>/dev/null || true; grep -q "$@" "$WORK/console.txt"; }

# 1. model server: LM Studio if it is running, otherwise the stand-in
if curl -sf -m 3 http://127.0.0.1:1234/v1/models >/dev/null; then echo "Model server: LM Studio on :1234"
else echo "Model server: stand-in (LM Studio is not running)"; python3 "$HERE/standin_lmstudio.py" 1234 > "$OUT/standin.log" 2>&1 & PIDS+=($!); wait_for "curl -sf http://127.0.0.1:1234/v1/models"; fi

# 2. bridge, with built-in speech-to-text (a bridge from a run just before may still be letting go of the port)
wait_for "! curl -s -m 1 -o /dev/null http://127.0.0.1:$PORT/" 40
mkdir -p "$WORK/data" "$ROOT/bridge/models"; ln -s "$ROOT/bridge/models" "$WORK/data/models"      # its own files, so that yours stay as they are; the speech model is shared
(cd "$ROOT/bridge" && DATA_DIR="$WORK/data" SETTINGS_FILE="$WORK/none.env" PORT=$PORT BRIDGE_TOKEN=$KEY LOG_TEXT=1 exec node server.mjs) > "$OUT/bridge.log" 2>&1 & PIDS+=($!)
wait_for "grep -q 'Privacy:' '$OUT/bridge.log'" 240
grep -E "Model server|Speech-to-text" "$OUT/bridge.log"

# 3. virtual display and virtual microphone
if [ -z "${DISPLAY:-}" ]; then export DISPLAY=:97; Xvfb :97 -screen 0 1280x900x24 >/dev/null 2>&1 & PIDS+=($!); sleep 1; fi
pulseaudio --start --exit-idle-time=-1 >/dev/null 2>&1 || true
PA_MODULE="$(pactl load-module module-pipe-source source_name=g2testmic file="$WORK/mic.fifo" format=s16le rate=16000 channels=1)"
pactl set-default-source g2testmic
wait_for "[ -p '$WORK/mic.fifo' ]" 10
python3 "$HERE/feeder.py" "$WORK/mic.fifo" "$WORK/queue.pcm" > "$OUT/feeder.log" 2>&1 & PIDS+=($!)

# 4. simulator, loading the app the way the phone would
PAGE_PORT=$PORT
if grep -q '^picture ' "$WORK/steps"; then PAGE_PORT=8798; node "$HERE/picture-proxy.mjs" $PAGE_PORT $PORT & PIDS+=($!); wait_for "curl -s http://127.0.0.1:$PAGE_PORT/picture" 20; fi
"$SIM" "http://127.0.0.1:$PAGE_PORT/k/$KEY/" --aid alsa:pulse --no-glow --automation-port $SIM_PORT > "$OUT/sim.log" 2>&1 & PIDS+=($!)
wait_for "curl -sf $API/ping"
wait_for "logged 'ready'" 60
if logged 'not ready'; then echo "FAIL: the app reports:"; console; exit 1; fi

count() { logged . ; grep -c -- "$1" "$WORK/console.txt" || true; }
speak() {   # a recording: tap, play it, tap, wait for the answer (or hold and let go: speak <file> long_press long_press_release)
  local answered listening seconds
  answered=$(count '\[app\] answered\|\[app\] error'); listening=$(count '\[app\] listening'); tap "${2:-click}"
  for _ in $(seq 60); do [ "$(count '\[app\] listening')" -gt "$listening" ] && break; sleep .25; done
  sound "$1"; tap "${3:-click}"
  for _ in $(seq 360); do [ "$(count '\[app\] answered\|\[app\] error')" -gt "$answered" ] && break; sleep .5; done
}
sound() {
  ffmpeg -loglevel error -y -i "$1" -ar 16000 -ac 1 -f s16le "$WORK/queue.tmp"
  local seconds; seconds=$(python3 -c "import os; print(os.path.getsize('$WORK/queue.tmp')/32000 + 1)")
  mv "$WORK/queue.tmp" "$WORK/queue.pcm"; wait_for "[ ! -e '$WORK/queue.pcm' ]" 20; sleep "$seconds"
}
# from the paste until the display changes, and until it has stopped changing (a picture arrives in four parts)
paste() {
  TEXT="$1" python3 - "http://127.0.0.1:$PORT/k/$KEY/pc/along-add" "$API/screenshot/glasses" <<'PY'
import json, os, sys, time, urllib.request
look = lambda: urllib.request.urlopen(sys.argv[2]).read()
was, text = look(), os.environ['TEXT'].replace('\\n', '\n').replace('\\t', '\t')
start = time.time()
urllib.request.urlopen(urllib.request.Request(sys.argv[1], json.dumps({'text': text, 'lang': os.environ.get('LANGUAGE_NOW', 'en'), 'sure': True}).encode(), {'Content-Type': 'application/json'})).read()
first = last = None; now = was
while time.time() - start < 15 and not (last and time.time() - last > 1):
    got = look()
    if got != now: now, last = got, time.time(); first = first or last
print('pasted: on the glasses after %.2f s, complete after %.2f s' % (first - start, last - start) if first else 'pasted: nothing changed on the glasses in 15 s')
PY
}
while read -r what more <&3; do
  case "$what" in
    ''|'#'*) ;;
    say) espeak-ng -v "${VOICE:-en-us}" -s 150 -w "$WORK/say.wav" "$more"; speak "$WORK/say.wav" ;;
    hold) espeak-ng -v "${VOICE:-en-us}" -s 150 -w "$WORK/say.wav" "$more"; speak "$WORK/say.wav" long_press long_press_release ;;
    press) tap long_press; sleep .5 ;;
    release) tap long_press_release; sleep .5 ;;
    play) speak "$more" ;;
    sound) sound "$more" ;;
    picture) curl -sf -T "$more" "http://127.0.0.1:$PAGE_PORT/picture" ;;
    paste) paste "$more" ;;
    tap) tap click; sleep .5 ;;
    double) tap double_click; sleep .8 ;;
    up|down) tap "$what"; sleep .5 ;;
    menu) tap context_menu; sleep .8 ;;
    wait) sleep "$more" ;;
    until) wait_for "logged -F -- '${more//\'/\'\\\'\'}'" 120 ;;
    shot) sleep .5; curl -s "$API/screenshot/glasses" -o "$WORK/shot.png"
      ffmpeg -loglevel error -y -f lavfi -i color=black:s=576x288 -i "$WORK/shot.png" -filter_complex overlay -frames:v 1 "$OUT/$more.png" </dev/null; echo "picture: $OUT/$more.png" ;;
    *) echo "FAIL: unknown step: $what"; exit 1 ;;
  esac
  echo "done: $what $more"
done 3< "$WORK/steps"
echo "--- what the page wrote"; console > "$OUT/page.log" || true; cut -c1-300 "$OUT/page.log"
