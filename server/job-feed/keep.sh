#!/bin/bash
# keep.sh (12-30): the way back for one release, on the server, as root. NAME is the release, for example "filters".
#   keep.sh keep NAME    before an install: the running program is copied
#   keep.sh undo NAME    that copy runs again        keep.sh redo NAME    the new one again
# Only the program is changed. The list and the functions in the database stay: the older program runs on them, checked before each release.
# "filters": the saved filters are taken out on undo, or the older page would leave jobs out without saying so. What people had set there is gone then; title, place and pay stay.
set -e; H=${HERE:-/opt/job-feed}; what=$1; name=$2; [[ "$name" =~ ^[a-z]+$ ]] || { echo "keep.sh keep|undo|redo NAME"; exit 1; }; O=$H/undo-$name; N=$O.new
[ "$(id -u)" = 0 ] || [ -n "$HERE" ] || { echo "run with sudo"; exit 1; }
again() { ${SYSTEMCTL:-systemctl} restart job-feed.service; sleep ${WAIT:-2}; ${SYSTEMCTL:-systemctl} is-active job-feed.service; }
case "$what" in
  keep) [ ! -e "$O" ] && [ ! -e "$N" ] || { echo "there is a copy already: $O"; exit 1; }; [ -d "$H/app" ] || { echo "no program here"; exit 1; }; rm -rf "$O.part"; cp -a "$H/app" "$O.part"; mv "$O.part" "$O"; echo "kept";;      # half a copy is never taken for a whole one
  undo) [ -d "$O" ] || { echo "nothing kept, or already undone"; exit 1; }; [ ! -e "$N" ] || { echo "already undone"; exit 1; }
    [ "$name" != filters ] || echo "update job_feed_prefs set filters = null where filters is not null;" | "$H/ctl.sh" sql feed
    mv "$H/app" "$N"; mv "$O" "$H/app"; again;;
  redo) [ -d "$N" ] || { echo "nothing to redo"; exit 1; }; mv "$H/app" "$O"; mv "$N" "$H/app"; again;;
  *) echo "keep.sh keep|undo|redo NAME"; exit 1;;
esac
