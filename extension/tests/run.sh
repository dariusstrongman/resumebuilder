#!/bin/sh
# Every extension test, from a fresh clone, with fixed versions:   sh extension/tests/run.sh          (all)
#                                                                  sh extension/tests/run.sh auto     (Autopilot's crash and stop tests only; add case names to pick some)
# Linux with python3, node 20 or newer, sudo for Chromium's own system packages. Nothing is sent to any real site.
cd "$(dirname "$0")" || exit 1
export PLAYWRIGHT_BROWSERS_PATH="$PWD/node_modules/.browsers"
log() { echo; echo "== $1"; }
if [ ! -f node_modules/.ready ]; then
  log "installing"
  npm ci --no-audit --no-fund >install.log 2>&1 && npx playwright install chromium >>install.log 2>&1 && sudo env PATH="$PATH" PLAYWRIGHT_BROWSERS_PATH="$PLAYWRIGHT_BROWSERS_PATH" npx playwright install-deps chromium >>install.log 2>&1 &&
    sudo apt-get install -y xvfb xauth openssl python3-xlib >>install.log 2>&1 && touch node_modules/.ready || { tail -20 install.log; exit 1; }
fi
bad=0
run() { log "$*"; timeout -s KILL "${LIMIT:-1500}" "$@" || bad=1; }
export LIMIT
if [ "$1" = auto ]; then shift; else
  run node apply/score.cjs greenhouse
  run node apply/score.cjs lever
  run node apply/proof.test.cjs
  run node apply/breaker.test.cjs
  run xvfb-run -a -s "-screen 0 1280x900x24" node apply/flow.test.cjs
  run xvfb-run -a -s "-screen 0 1280x900x24" node apply/lineup.test.cjs
fi
run node apply/auto.test.cjs "$@"
[ $# = 0 ] && run node apply/breaker-worker.test.cjs
log "$([ $bad = 0 ] && echo 'ALL GREEN' || echo 'SOMETHING FAILED')"
exit $bad
