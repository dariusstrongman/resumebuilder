#!/bin/bash
# install-filters.sh (12-30): puts the search filters live, from a laptop, in the order that lets us go back; whatever stops after the copy goes back by itself. Safe to run again.
#   FEED_SSH="ssh ... user@server" FEED_DEPLOY="python .../oracle_feed.py deploy --repo ." FEED_IDLE="command that says '| open: 0' when no application is running" FEED_API=https://... bash server/job-feed/install-filters.sh
# Run it in a window of its own, with no time limit on the command. Cut off without a word at the end (neither "live" nor "going back"): run the way back, it can be repeated, then install again.
# After an undo: no deploy from a checkout without this branch. Its database step fails and leaves that program on disk without a start.
# Way back: on the server, sudo bash /opt/job-feed/keep.sh undo filters
set -euo pipefail; : "${FEED_SSH:?}" "${FEED_DEPLOY:?}" "${FEED_IDLE:?}" "${FEED_API:?}"; cd "$(dirname "${BASH_SOURCE[0]}")/../.."
up() { local i; for i in 1 2 3; do [ "$(curl -s -o /dev/null -w '%{http_code}' -m 15 "$FEED_API/$1")" = 200 ] && return 0; sleep "${WAIT:-5}"; done; return 1; }
# waits until a setup that still runs on the server has ended, a minute at most, so that it does not finish on top of the undo; three tries when the connection is gone
back() { trap '' INT TERM HUP PIPE; local i r=0; echo "$1: going back" || true
  for i in 1 2 3; do r=0; $FEED_SSH 'i=0; while [ $i -lt 60 ] && pgrep -f "[c]tl.sh setup" >/dev/null 2>&1; do sleep 1; i=$((i+1)); done; sudo bash /opt/job-feed/keep.sh undo filters' || r=$?; [ $r = 255 ] || break; sleep "${WAIT:-5}"; done      # 255: ssh itself failed
  [ $r = 0 ] || echo "THE WAY BACK DID NOT FINISH: on the server, run  sudo bash /opt/job-feed/keep.sh undo filters" || true; exit 1; }
up docs || { echo "the API does not answer: nothing changed"; exit 1; }; eval "$FEED_IDLE" | grep -q '| open: 0' || { echo "an application is running, or that cannot be told: nothing changed"; exit 1; }
tr -d '\r' < server/job-feed/keep.sh | $FEED_SSH 'sudo tee /opt/job-feed/keep.sh.new >/dev/null && sudo chmod 755 /opt/job-feed/keep.sh.new && sudo mv /opt/job-feed/keep.sh.new /opt/job-feed/keep.sh && sudo bash /opt/job-feed/keep.sh keep filters' || { echo "no copy could be made: nothing changed"; exit 1; }
trap 'back "stopped"' INT TERM HUP      # the window closed, the command stopped. Killed outright or the laptop off: nothing here can run, so undo by hand
$FEED_DEPLOY || back "the install stopped"
up docs || back "the API does not answer"; up job-feed/health || back "the job service does not answer"
trap - INT TERM HUP; echo "live. Now check three searches without filters against their numbers from before, then one with filters: count and list must agree."
