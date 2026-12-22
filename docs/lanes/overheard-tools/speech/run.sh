#!/bin/bash
# run.sh tune|held : speak, hear (whisper 2 cores, sensevoice 1), score and write the fixture
cd "$(dirname "$0")/.."; export HF_HOME=$PWD/models/hf HF_HUB_OFFLINE=1; F=/home/user/CanUEven/bridge/test/fixtures; n=$1
cp $F/overheard-$n.json out/$n.set.json
taskset -c 0-2 venv/bin/python scripts/say.py out/$n.set.json wav/$n 2>&1 | tail -1
taskset -c 0,1 node scripts/hear.mjs whisper-base 18911 out/$n.set.json wav/$n out/$n.w.json & a=$!
taskset -c 2 node scripts/hear.mjs sensevoice 18912 out/$n.set.json wav/$n out/$n.s.json & b=$!
wait $a && wait $b || { echo FAILED; exit 1; }
node scripts/score.mjs out/$n.set.json out/$n.w.json out/$n.s.json $F/overheard-$n-heard.json
cmp $F/overheard-$n.json out/$n.set.json && echo same set
