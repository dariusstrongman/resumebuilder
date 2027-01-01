#!/bin/bash
# who.sh (12-31): who the job server answers. sudo who.sh everyone | chosen | status
#   everyone   every signed-in member     chosen   only accounts with the mark job_feed (also what it is without this file)
# One small file beside the service, so an update does not change it. Restarts job-feed.service (2 seconds); nothing is deleted either way.
# Order: this first, then ATS_JOB_FEED_FOR = 'everyone' in auth-config.js. Back: the page first, then this.
set -e; F=/etc/systemd/system/job-feed.service.d/who.conf; [ "$(id -u)" = 0 ] || { echo "run with sudo"; exit 1; }
case "$1" in
  everyone) install -d -m 755 "$(dirname $F)"; printf '[Service]\nEnvironment=JOB_FEED_FOR=everyone\n' > $F; chmod 644 $F;;
  chosen) rm -f $F;;
  status) if [ -s $F ]; then echo everyone; else echo chosen; fi; exit 0;;
  *) echo "who.sh everyone | chosen | status"; exit 1;;
esac
systemctl daemon-reload; systemctl restart job-feed.service; sleep 2; systemctl is-active job-feed.service; bash "$0" status
