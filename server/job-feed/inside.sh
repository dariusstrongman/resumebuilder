#!/bin/bash
# inside.sh (12-30): Autopilot's own door to the job list, a local socket that only one group may use. sudo inside.sh on | off | status
# on and off restart job-feed.service (2 seconds). Nothing here opens a port, and Caddy is not in the group.
set -e; G=jobfeed-inside; D=/srv/job-feed/inside; F=/etc/systemd/system/job-feed.service.d/inside.conf; [ "$(id -u)" = 0 ] || { echo "run with sudo"; exit 1; }
case "$1" in
  on) getent group $G >/dev/null || groupadd --system $G; [ ! -L $D ] || { echo "$D is a link"; exit 1; }
    install -d -o job-feed -g $G -m 2750 $D; install -d -m 755 "$(dirname $F)"
    printf '[Service]\nEnvironment=INSIDE=%s/search.sock\nReadWritePaths=%s\n' $D $D > $F; chmod 644 $F;;
  off) rm -f $F $D/search.sock;;
  status) [ -S $D/search.sock ] && ls -ln $D/search.sock || echo "off"; exit 0;;
  *) echo "inside.sh on | off | status"; exit 1;;
esac
systemctl daemon-reload; systemctl restart job-feed.service; sleep 2; systemctl is-active job-feed.service; bash "$0" status
