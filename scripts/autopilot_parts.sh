#!/bin/sh
# the parts of one Autopilot test side by side:  sh scripts/autopilot_parts.sh page|look 1440 [chromium|webkit] ["part|part"]
cd "$(dirname "$0")/.." || exit 1; T=scripts/test-autopilot-$1.mjs; L=$(mktemp -d); B=${3:-chromium}
grep -o "await part('[^']*'" $T | sed "s/await part('//;s/'\$//" | { [ -n "$4" ] && grep -xE "$4" || cat; } | xargs -P "${JOBS:-6}" -I{} sh -c 'timeout 110 node '$T' --width '$2' --browser '$B' --only "{}" > "'$L'/{}.txt" 2>&1 || echo "== {}" >> "'$L'/bad"'
good=0; for f in "$L"/*.txt; do n=$(sed -n 's/^all \([0-9]*\) good$/\1/p' "$f"); if [ -n "$n" ]; then good=$((good+n)); else echo "== $(basename "$f" .txt)"; tail -8 "$f" | cut -c1-500; fi; done; echo "$1 $2 $B: $good good"; rm -r "$L"
