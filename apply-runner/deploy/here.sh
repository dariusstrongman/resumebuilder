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
    for c in cpu memory pids; do [ -d /sys/fs/cgroup/$c ] && mkdir -p /sys/fs/cgroup/$c/apply.slice; done
    [ -d /sys/fs/cgroup/cpu ] && echo 200000 > /sys/fs/cgroup/cpu/apply.slice/cpu.cfs_quota_us && echo 8589934592 > /sys/fs/cgroup/memory/apply.slice/memory.limit_in_bytes && echo 2500 > /sys/fs/cgroup/pids/apply.slice/pids.max
    launcher; sleep 2; tail -1 "$RUN/launcher.log" ;;
  in) shift; exec docker run --rm --network=none --cgroup-parent=apply.slice --memory=2g --memory-swap=2g --cpus=2 --pids-limit=600 --cap-drop=ALL --security-opt=no-new-privileges --label=apply-runner --tmpfs=/small:rw,size=60m,mode=1777 \
        -v "$RUN/launch:/launch:ro" -v "$RUN/company:/company" -e RUNNER_LAUNCHER=/launch/launch.sock -e RUNNER_COMPANIES=/company apply-runner "$@" ;;
  kill-launcher) pkill -KILL -f 'apply-runner/deploy/launcher.py$' ;;
  down) rm -f "$RUN/up"; pkill -TERM -f 'apply-runner/deploy/launcher.py$'; sleep 1; docker ps -aq --filter label=apply-runner | xargs -r docker rm -f >/dev/null; docker ps -aq --filter label=apply-box | xargs -r docker rm -f >/dev/null ;;
  *) sed -n 2,3p "$0"; exit 1 ;;
esac
