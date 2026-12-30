#!/bin/sh
# On the server, from /opt/apply-runner. Nothing starts by itself after a reboot, no port is opened, and no container has a network.
#   sh apply-runner/deploy/server.sh install | test | in <command...> | stop | remove
cd "$(dirname "$0")/../.." || exit 1
LIMITS="--network=none --cgroup-parent=apply.slice --memory=2g --memory-swap=2g --cpus=2 --pids-limit=600 --cap-drop=ALL --security-opt=no-new-privileges --label=apply-runner"
SOCKETS="-v /run/apply-runner/launch:/launch:ro -v /run/apply-runner/company:/company -e RUNNER_LAUNCHER=/launch/launch.sock -e RUNNER_COMPANIES=/company"
case "$1" in
  install)
    nice -n 19 docker build -q -f apply-runner/deploy/Dockerfile --target browser -t apply-browser . && nice -n 19 docker build -q -f apply-runner/deploy/Dockerfile --target runner -t apply-runner . || exit 1
    sudo cp apply-runner/deploy/apply.slice apply-runner/deploy/apply-launcher.service /etc/systemd/system/ && sudo systemctl daemon-reload && sudo systemctl restart apply-launcher && sleep 2 && systemctl is-active apply-launcher ;;
  in) shift; exec docker run --rm $LIMITS $SOCKETS apply-runner "$@" ;;
  test) exec docker run --rm $LIMITS $SOCKETS apply-runner sh apply-runner/deploy/tests.sh ;;
  stop) sudo systemctl stop apply-launcher; docker ps -aq --filter label=apply-runner --filter label=apply-box | xargs -r docker rm -f; docker ps -aq --filter label=apply-runner | xargs -r docker rm -f; docker ps -aq --filter label=apply-box | xargs -r docker rm -f ;;
  remove) sh "$0" stop; sudo rm -f /etc/systemd/system/apply.slice /etc/systemd/system/apply-launcher.service; sudo systemctl daemon-reload; docker rmi -f apply-runner apply-browser; docker builder prune -f --filter until=1h >/dev/null; echo "Delete /opt/apply-runner yourself" ;;
  *) sed -n 2,3p "$0"; exit 1 ;;
esac
