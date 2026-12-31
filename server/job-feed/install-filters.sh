#!/bin/bash
# install-filters.sh (12-30): puts the search filters live, from a laptop, in the order that lets us go back. NOT YET RUN on the live server.
#   FEED_SSH="ssh ... user@server" FEED_DEPLOY="python .../oracle_feed.py deploy --repo ." FEED_IDLE="command that says '| open: 0' when no application is running" FEED_API=https://... bash server/job-feed/install-filters.sh
# Way back: on the server, sudo bash /opt/job-feed/keep.sh undo filters
set -euo pipefail; : "${FEED_SSH:?}" "${FEED_DEPLOY:?}" "${FEED_IDLE:?}" "${FEED_API:?}"; cd "$(dirname "${BASH_SOURCE[0]}")/../.."
up() { [ "$(curl -s -o /dev/null -w '%{http_code}' -m 15 "$FEED_API/docs")" = 200 ] || { echo "the API does not answer: $1"; exit 1; }; }
up "nothing changed"; eval "$FEED_IDLE" | grep -q '| open: 0' || { echo "an application is running, or that cannot be told: nothing changed"; exit 1; }
$FEED_SSH 'sudo tee /opt/job-feed/keep.sh.new >/dev/null && sudo mv /opt/job-feed/keep.sh.new /opt/job-feed/keep.sh && sudo chmod 755 /opt/job-feed/keep.sh && sudo bash /opt/job-feed/keep.sh keep filters' < server/job-feed/keep.sh
if ! $FEED_DEPLOY; then echo "the install stopped: going back"; $FEED_SSH 'sudo bash /opt/job-feed/keep.sh undo filters'; exit 1; fi
up "look now"; [ "$(curl -s -o /dev/null -w '%{http_code}' -m 15 "$FEED_API/job-feed/health")" = 200 ] || { echo "the job service does not answer: going back"; $FEED_SSH 'sudo bash /opt/job-feed/keep.sh undo filters'; exit 1; }
echo "live. Now check one search without filters against its number from before, then one with."
