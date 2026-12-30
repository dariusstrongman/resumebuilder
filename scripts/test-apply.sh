#!/bin/sh
# Every test of "Jobs for you" and applying: both browsers, both widths, four at a time. Logs in .job-feed/logs. Needs what scripts/apply-preview.sh fetches.
cd "$(dirname "$0")/.." || exit 1
mkdir -p .job-feed/logs; bad=0
for f in ${1:-test-apply-page test-job-feed-page}; do
  i=0; pids=""
  for b in chromium webkit; do for w in 1440 390; do i=$((i+1)); node scripts/$f.mjs --browser $b --width $w --lane $i > .job-feed/logs/$f-$b-$w.log 2>&1 & pids="$pids $!"; done; done
  for p in $pids; do wait $p || bad=1; done
  for b in chromium webkit; do for w in 1440 390; do echo "== $f $b $w"; tail -n 30 .job-feed/logs/$f-$b-$w.log; done; done
done
exit $bad
