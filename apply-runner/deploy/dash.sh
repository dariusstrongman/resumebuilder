#!/bin/sh
# "Apply" on the dashboard, on the server, from /opt/apply-dash. Its own folder, key, queue and container; the rest of the server is not touched.
#   dash.sh install          image, key, units. Starts closed: everything goes to the fake company in the same container
#   dash.sh real <link>      the lock is off for this one Greenhouse job, for everybody with the mark. real any: for every Greenhouse job
#   dash.sh fake             the lock is back on: everything goes to the fake company. Both only after the review and the main session's go
#   dash.sh status | log | halt | go | stop | effort
#   dash.sh slots 1..4       how many applications at once, from this moment on. 2 to begin with
#   dash.sh wipe             everything about every person is gone: queue, files, answers, key
#   dash.sh remove           all of it is gone, the units too
# The public address is not here: deploy/apply.caddy, main session only
cd "$(dirname "$0")/../.." || exit 1
DATA=/srv/apply-dash; ETC=/etc/apply-dash; RUN=/run/apply-runner
free=$(df -BM --output=avail / | tail -1 | tr -dc 0-9)
container() {   # $1: yes or no
  docker rm -f apply-dash >/dev/null 2>&1
  [ "$1" = yes ] && rm -f "$DATA/practice.db" "$DATA/practice.db-wal" "$DATA/practice.db-shm"   # what was tried in practice does not stay
  docker run -d --name apply-dash --restart=no --network=none --read-only --tmpfs /tmp:rw,size=300m,mode=1777 --tmpfs /app/extension-build:rw,size=60m,mode=1777 --cgroup-parent=apply.slice --memory=900m --memory-swap=900m --cpus=1 --pids-limit=200 \
    --cap-drop=ALL --security-opt=no-new-privileges --user "$(id -u):$(id -g)" --label=apply-dash --log-opt max-size=5m --log-opt max-file=2 -e HOME=/tmp \
    -v $RUN/launch:/launch:ro -v $RUN/company:/company -v $DATA:/data -v $ETC/run:/secret:ro -v /opt/apply-dash/run:/door -v /opt/apply-dash/stop:/stop:ro \
    -e RUNNER_REAL="$1" -e RUNNER_LAUNCHER=/launch/launch.sock -e RUNNER_COMPANIES=/company -e RUNNER_DB="/data/$([ "$1" = yes ] && echo queue || echo practice).db" -e RUNNER_KEY_FILE=/secret/key -e RUNNER_SECRET=/secret/secret -e RUNNER_SOCKET=/door/http.sock -e RUNNER_STOP=/stop/STOP \
    apply-dash sh -c 'python3 extension/build.py --apply >/dev/null && exec node --no-warnings apply-runner/src/dash-main.mjs' >/dev/null
}
mode() {   # $1: yes or no, $2: the one job, any or none. The door is closed first, so that no press falls between the two settings
  sudo systemctl stop apply-door
  sudo sh -c "sed -i -e 's/^APPLY_REAL=.*/APPLY_REAL=$1/' -e '/^APPLY_ONLY=/d' $ETC/door.env; echo 'APPLY_ONLY=$2' >> $ETC/door.env"
  sudo grep -qxF "APPLY_REAL=$1" $ETC/door.env && sudo grep -qxF "APPLY_ONLY=$2" $ETC/door.env || { echo "The setting was not written. The door stays closed"; exit 1; }
  container "$1"; sudo systemctl start apply-door
  for i in 1 2 3 4 5 6 7 8 9 10; do sleep 2; curl -s -m 3 --unix-socket /run/apply-door/http.sock http://door/apply/health | grep -q '"ok":true' && break; done; sh "$0" status
}
case "$1" in
  install)
    [ "$free" -gt 9000 ] || { echo "Only $free MB free. Nothing was changed"; exit 1; }
    systemctl is-active -q apply-launcher || { echo "The launcher is not running: server.sh install first"; exit 1; }
    nice -n 19 docker build -q -f apply-runner/deploy/Dockerfile --target runner -t apply-dash . || exit 1
    sudo install -d -m 755 $ETC; sudo install -d -m 700 -o "$(id -u)" -g "$(id -g)" $ETC/run $DATA; mkdir -p stop run && chmod 700 run
    for each in key secret; do sudo test -s $ETC/run/$each || sudo sh -c "umask 077; head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' > $ETC/run/$each; chown $(id -u):$(id -g) $ETC/run/$each"; done
    sudo sh -c "umask 077; cp $ETC/run/secret $ETC/secret"
    pick() { sed -n "s/^window\.$1 = '\([^']*\)';.*/\1/p" auth-config.js; }
    sudo test -s $ETC/door.env || printf 'LISTEN=/run/apply-door/http.sock\nRUNNER_SOCKET=/opt/apply-dash/run/http.sock\nGATES=%s\nAPPLY_REAL=no\nAPPLY_MINUTES=20\nSUPABASE_URL=%s\nSUPABASE_KEY=%s\n' $RUN/company "$(pick SUPABASE_URL)" "$(pick SUPABASE_PUBLISHABLE_KEY)" | sudo tee $ETC/door.env >/dev/null
    sudo cp apply-runner/deploy/apply-door.service /etc/systemd/system/ && sudo systemctl daemon-reload && mode no none ;;
  fake) mode no none ;;
  real)
    [ "$(printf '%s' "$2" | wc -l)" -eq 0 ] && printf '%s' "$2" | grep -qxE 'any|https://(job-boards|boards)\.greenhouse\.io/[A-Za-z0-9_-]{1,80}/jobs/[0-9]{4,20}' || { echo "Which job? dash.sh real https://job-boards.greenhouse.io/<board>/jobs/<number>. Nothing was changed"; exit 1; }
    mode yes "$2" ;;
  status) sudo grep -hE '^APPLY_(REAL|ONLY)=' $ETC/door.env; systemctl is-active apply-door; docker ps --filter name=apply-dash --format '{{.Names}} {{.Status}}'; curl -s -m 5 --unix-socket /run/apply-door/http.sock http://door/apply/health; echo ;;
  log) journalctl -u apply-door -n 60 --no-pager -o cat; docker logs --tail 60 apply-dash 2>&1 ;;
  effort) docker exec apply-dash sh -c 'node --no-warnings apply-runner/src/effort.mjs "$RUNNER_DB"' ;;
  halt) touch stop/STOP; echo "Halted: no job is taken, nothing is sent" ;;
  slots) printf '%s' "$2" | grep -qx '[1-4]' || { echo "slots 1 to 4"; exit 1; }; echo "$2" > stop/slots; echo "$2 at once from now on" ;;
  go) rm -f stop/STOP; echo "Going again" ;;
  stop) sudo systemctl stop apply-door; docker rm -f apply-dash ;;
  wipe) sh "$0" stop; sudo find $DATA -mindepth 1 -delete; sudo rm -f $ETC/run/key; echo "Every person's data is gone. dash.sh install starts empty" ;;
  remove) sh "$0" wipe; sudo rm -rf /etc/systemd/system/apply-door.service $ETC $DATA; sudo systemctl daemon-reload; docker rmi apply-dash; echo "Delete /opt/apply-dash yourself" ;;
  *) sed -n 2,10p "$0"; exit 1 ;;
esac
