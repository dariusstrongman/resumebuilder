#!/bin/sh
# Every test, four parts side by side, and the one that waits a real minute:   sh apply-server/tests/all.sh
cd "$(dirname "$0")" || exit 1
out=$(mktemp -d); pids=
for part in 1 2 3 4; do PART=$part/4 node run.mjs >"$out/$part" 2>&1 & pids="$pids $!"; done
SLOW=1 node run.mjs 'real minute' >"$out/5" 2>&1 & pids="$pids $!"
bad=0; for pid in $pids; do wait "$pid" || bad=1; done
cat "$out"/*; rm -r "$out"
[ $bad = 0 ] && echo "ALL GREEN" || echo "SOMETHING FAILED"; exit $bad
