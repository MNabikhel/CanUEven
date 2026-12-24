#!/usr/bin/env bash
# Every check of "npm test", as two halves side by side. One run at a time on a computer.
#   .claude/skills/verify/halves.sh <log prefix>      writes <prefix>-a.log and <prefix>-b.log
# Ends with 0 only when both halves ran to their end with nothing failed or cancelled.
[ $# = 1 ] || { echo "usage: $0 <log prefix>"; exit 2; }
unset ORT_DISABLE_TELEMETRY                      # set by some cloud computers; it would hide a fault
case $1 in /*) log=$1 ;; *) log=$PWD/$1 ;; esac
cd "$(dirname "$0")/../../../bridge" || exit 2
# the test files come from bridge/package.json: app.test.mjs is one half, all the others are the second
rest=$(node -p "require('./package.json').scripts.test.split(' ').filter((w) => w.endsWith('.test.mjs') && !w.endsWith('/app.test.mjs')).join(' ')")
[ -n "$rest" ] || { echo "no test files found in bridge/package.json"; exit 2; }
run=(node --test --test-timeout=420000 --test-reporter=tap)
"${run[@]}" test/app.test.mjs > "$log-a.log" 2>&1 & a=$!
"${run[@]}" $rest > "$log-b.log" 2>&1 & b=$!
result=0
wait $a || result=1
wait $b || result=1
for f in "$log-a.log" "$log-b.log"; do
  echo "== $f"; grep -E "^# (tests|pass|fail|cancelled|skipped)|^ *not ok" "$f"
  grep -qx "# fail 0" "$f" && grep -qx "# cancelled 0" "$f" || result=1
done
exit $result
