cd /tmp/claude-0/s/284919839982/scratchpad/review; for f in a b c d e h; do echo "== $f"; node $f.mjs 2>&1 | grep -v "=> \[\]" ; done
