#!/bin/sh
# On the server, from /opt/apply-runner. Nothing starts by itself after a reboot, no port is opened, and no container has a network.
#   sh apply-runner/deploy/server.sh install | test | in <command...> | halt | go | apply-sends on|off | disk | stop | remove
#   halt: the stop button for everything. No job is taken, nothing is sent, mail senders are asked to come later. Nothing is lost. "go" lifts it
cd "$(dirname "$0")/../.." || exit 1
LIMITS="--network=none --cgroup-parent=apply.slice --memory=2g --memory-swap=2g --cpus=2 --pids-limit=600 --cap-drop=ALL --security-opt=no-new-privileges --label=apply-runner --tmpfs=/small:rw,size=60m,mode=1777"
SOCKETS="-v /run/apply-runner/launch:/launch:ro -v /run/apply-runner/company:/company -v /opt/apply-runner/stop:/stop:ro -e RUNNER_STOP=/stop/STOP -e RUNNER_APPLY=/stop/apply-sends.json -e MAIL_STOP=/stop/STOP -e RUNNER_LAUNCHER=/launch/launch.sock -e RUNNER_COMPANIES=/company"
case "$1" in
  install)
    mkdir -p /opt/apply-runner/stop   # not under /run: a halt has to survive a reboot
    nice -n 19 docker build -q -f apply-runner/deploy/Dockerfile --target browser -t apply-browser . && nice -n 19 docker build -q -f apply-runner/deploy/Dockerfile --target runner -t apply-runner . || exit 1
    sudo cp apply-runner/deploy/apply.slice apply-runner/deploy/apply-launcher.service /etc/systemd/system/ && sudo systemctl daemon-reload && sudo systemctl restart apply-launcher && sleep 2 && systemctl is-active apply-launcher ;;
  in) shift; exec docker run --rm $LIMITS $SOCKETS apply-runner "$@" ;;
  test) exec docker run --rm $LIMITS $SOCKETS apply-runner sh apply-runner/deploy/tests.sh ;;
  halt) mkdir -p /opt/apply-runner/stop && touch /opt/apply-runner/stop/STOP && echo "Halted. Nothing is sent until: server.sh go" ;;
  go) rm -f /opt/apply-runner/stop/STOP && echo "Going again" ;;
  apply-sends) mkdir -p /opt/apply-runner/stop; case "$2" in on) echo '{ "on": true }' ;; *) echo '{ "on": false }' ;; esac > /opt/apply-runner/stop/apply-sends.json; cat /opt/apply-runner/stop/apply-sends.json ;;   # on: a press on Apply sends that one application. Main session only
  disk) docker images --format '{{.Repository}} {{.Size}}' | grep '^apply-'; docker system df | grep -i "build cache"; du -sh /opt/apply-runner; echo "All of it together has to stay under 8 GB" ;;
  stop) sudo systemctl stop apply-launcher; docker ps -aq --filter label=apply-runner --filter label=apply-box | xargs -r docker rm -f; docker ps -aq --filter label=apply-runner | xargs -r docker rm -f; docker ps -aq --filter label=apply-box | xargs -r docker rm -f ;;
  remove) sh "$0" stop; sudo rm -f /etc/systemd/system/apply.slice /etc/systemd/system/apply-launcher.service; sudo systemctl daemon-reload; docker rmi -f apply-runner apply-browser; docker builder prune -f --filter until=1h >/dev/null; echo "Delete /opt/apply-runner yourself" ;;
  *) sed -n 2,4p "$0"; exit 1 ;;
esac
