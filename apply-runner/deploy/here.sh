#!/bin/sh
# The containers on any Linux machine with Docker, without systemd and without the server: for tests. Same launcher, same limits, a folder of its own.
#   sh apply-runner/deploy/here.sh up | in <command...> | kill-launcher | down        needs root and the two images (see server.sh install)
cd "$(dirname "$0")/../.." || exit 1
RUN=${APPLY_RUN:-/tmp/apply-run}; export APPLY_RUN="$RUN"
launcher() { setsid sh -c 'while [ -e "$APPLY_RUN/up" ]; do python3 apply-runner/deploy/launcher.py >>"$APPLY_RUN/launcher.log" 2>&1; sleep 2; done' >/dev/null 2>&1 & }   # "Restart=always" of the real service
case "$1" in
  up)
    mkdir -p "$RUN/launch" "$RUN/company" && chmod 755 "$RUN/launch" && chmod 1777 "$RUN/company" && touch "$RUN/up"
    # the limits of apply.slice, where there is no systemd (cgroup v1, as root)
    limit() { at=/sys/fs/cgroup/$1$(sed -n "s/^[0-9]*:$1:\\(.*\\)/\\1/p" /proc/self/cgroup | sed 's#/$##')/apply.slice; [ -d "/sys/fs/cgroup/$1" ] && mkdir -p "$at" && echo "$3" > "$at/$2"; }
    limit cpu cpu.cfs_quota_us 200000; limit memory memory.limit_in_bytes 8589934592; limit pids pids.max 2500
    launcher; sleep 2; tail -1 "$RUN/launcher.log" ;;
  in) shift; exec docker run --rm --network=none --cgroup-parent=apply.slice --memory=2g --memory-swap=2g --cpus=2 --pids-limit=600 --cap-drop=ALL --security-opt=no-new-privileges --label=apply-runner --tmpfs=/small:rw,size=60m,mode=1777 \
        -v "$RUN/launch:/launch:ro" -v "$RUN/company:/company" -e RUNNER_LAUNCHER=/launch/launch.sock -e RUNNER_COMPANIES=/company apply-runner "$@" ;;
  kill-launcher) pkill -KILL -f 'apply-runner/deploy/launcher.py$' ;;
  down) rm -f "$RUN/up"; pkill -TERM -f 'apply-runner/deploy/launcher.py$'; sleep 1; docker ps -aq --filter label=apply-runner | xargs -r docker rm -f >/dev/null; docker ps -aq --filter label=apply-box | xargs -r docker rm -f >/dev/null ;;
  *) sed -n 2,3p "$0"; exit 1 ;;
esac
