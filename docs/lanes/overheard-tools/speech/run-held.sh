#!/bin/bash
# the held set on the third core while whisper is still busy with the tune set
cd "$(dirname "$0")/.."; export HF_HOME=$PWD/models/hf HF_HUB_OFFLINE=1; F=/home/user/CanUEven/bridge/test/fixtures
cp $F/overheard-held.json out/held.set.json
taskset -c 2 venv/bin/python scripts/say.py out/held.set.json wav/held 2>&1 | tail -1
taskset -c 2 node scripts/hear.mjs sensevoice 18912 out/held.set.json wav/held out/held.s.json || { echo FAILED; exit 1; }
taskset -c 1,2 node scripts/hear.mjs whisper-base 18913 out/held.set.json wav/held out/held.w.json || { echo FAILED; exit 1; }
node scripts/score.mjs out/held.set.json out/held.w.json out/held.s.json $F/overheard-held-heard.json
cmp $F/overheard-held.json out/held.set.json && echo same set
