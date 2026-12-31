#!/bin/bash
# install-filters.sh (12-30): puts the search filters live, from a laptop, in the order that lets us go back; whatever stops after the copy goes back by itself. Safe to run again.
#   FEED_SSH="ssh ... user@server" FEED_DEPLOY="python .../oracle_feed.py deploy --repo ." FEED_IDLE="command that says '| open: 0' when no application is running" FEED_API=https://... bash server/job-feed/install-filters.sh
# Way back: on the server, sudo bash /opt/job-feed/keep.sh undo filters
set -euo pipefail; : "${FEED_SSH:?}" "${FEED_DEPLOY:?}" "${FEED_IDLE:?}" "${FEED_API:?}"; cd "$(dirname "${BASH_SOURCE[0]}")/../.."
up() { local i; for i in 1 2 3; do [ "$(curl -s -o /dev/null -w '%{http_code}' -m 15 "$FEED_API/$1")" = 200 ] && return 0; sleep "${WAIT:-5}"; done; return 1; }
back() { echo "$1: going back"; $FEED_SSH 'sudo bash /opt/job-feed/keep.sh undo filters' || echo "THE WAY BACK SAID SOMETHING IS WRONG: look at the server now"; exit 1; }
up docs || { echo "the API does not answer: nothing changed"; exit 1; }; eval "$FEED_IDLE" | grep -q '| open: 0' || { echo "an application is running, or that cannot be told: nothing changed"; exit 1; }
tr -d '\r' < server/job-feed/keep.sh | $FEED_SSH 'sudo tee /opt/job-feed/keep.sh.new >/dev/null && sudo chmod 755 /opt/job-feed/keep.sh.new && sudo mv /opt/job-feed/keep.sh.new /opt/job-feed/keep.sh && sudo bash /opt/job-feed/keep.sh keep filters' || { echo "no copy could be made: nothing changed"; exit 1; }
$FEED_DEPLOY || back "the install stopped"
up docs || back "the API does not answer"; up job-feed/health || back "the job service does not answer"
echo "live. Now check three searches without filters against their numbers from before, then one with filters: count and list must agree."
