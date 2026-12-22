#!/bin/bash
# up.sh <what...> : starts parts: model bridge proxy pulse sim
cd "$(dirname "$0")"; W=$PWD; R=/home/user/CanUEven; K=wearer-made-up-key-0123456789abcdef
export XDG_RUNTIME_DIR=$W/run PULSE_RUNTIME_PATH=$W/run/pulse HOME=$W/home; mkdir -p run/pulse home data logs; chmod 700 run
bg() { local n=$1; shift; setsid "$@" > logs/$n.log 2>&1 < /dev/null & echo $! > run/$n.pid; }
for x in "$@"; do case $x in
 model) bg model python3 $R/test/standin_lmstudio.py 9904;;
 bridge) mkdir -p data/models; [ -d data/models/Xenova ] || cp -r ../speech/models/whisper-base/models/. data/models/; [ -d data/models/sensevoice-small ] || cp -r ../speech/models/sensevoice/models/. data/models/
   n=bridge$(ls logs | grep -c bridge); ( cd $R/bridge; exec env -i PATH="$PATH" HOME=$HOME DATA_DIR=$W/data SETTINGS_FILE=$W/data/none.env BRIDGE_TOKEN=$K PORT=9901 HOST=127.0.0.1 LLM_URL=http://127.0.0.1:9904/v1 START_LM_STUDIO=0 OPEN_BROWSER=0 APP_WINDOW=0 OWN_WINDOW=0 NODE_USE_ENV_PROXY=1 HTTPS_PROXY="$HTTPS_PROXY" NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt NO_PROXY=127.0.0.1,localhost $EXTRA setsid taskset -c 3 node server.mjs ) > logs/$n.log 2>&1 < /dev/null & echo $! > run/bridge.pid;;
 proxy) bg proxy node proxy.mjs 9902 9901 $W/logs/requests.txt;;
 pulse) pulseaudio --start --exit-idle-time=-1 --log-target=file:$W/logs/pulse.log; sleep 1; pulseaudio --check && cat run/pulse/pid > run/pulse.pid; rm -f run/mic.fifo; pactl load-module module-pipe-source source_name=wmic file=$W/run/mic.fifo format=s16le rate=16000 channels=1; pactl set-default-source wmic; bg feeder python3 $R/test/feeder.py $W/run/mic.fifo $W/run/queue.pcm;;
 xvfb) bg xvfb Xvfb :57 -screen 0 1280x900x24;;
 sim) export DISPLAY=:57; bg sim $R/bridge/node_modules/@evenrealities/sim-linux-x64/bin/evenhub-simulator http://127.0.0.1:9902/k/$K/ --aid alsa:pulse --no-glow --automation-port 9903;;
esac; done
