#!/bin/bash
# keep.sh (12-30): the way back for one release, on the server, as root. NAME is the release, for example "filters".
#   keep.sh keep NAME    before an install: the running program is copied. Safe to repeat: a copy that is there stays the way back, one from an undone try is put aside with its time
#   keep.sh undo NAME    that copy runs again        keep.sh redo NAME    the new one again
# Only the program is changed. The list and the functions in the database stay: the older program runs on them, checked before each release.
# "filters": the saved filters are taken out on undo, or the older page would leave jobs out without saying so. What people had set there is gone then; title, place and pay stay.
set -e; H=${HERE:-/opt/job-feed}; what=$1; name=$2; [[ "$name" =~ ^[a-z]+$ ]] || { echo "keep.sh keep|undo|redo NAME"; exit 1; }; O=$H/undo-$name; N=$O.new
[ "$(id -u)" = 0 ] || [ -n "$HERE" ] || { echo "run with sudo"; exit 1; }
aside() { [ ! -e "$1" ] || { local to; to="$1.$(date +%Y%m%d-%H%M%S)-$$"; mv "$1" "$to"; echo "put aside: $to"; }; }
again() { ${SYSTEMCTL:-systemctl} restart job-feed.service; sleep ${WAIT:-2}; ${SYSTEMCTL:-systemctl} is-active job-feed.service; }
# only where the install got as far as the column; when the database does not answer, or never ends, the older program must run all the same
clear_filters() { echo "set statement_timeout = '15s'; do \$\$ begin if exists (select from information_schema.columns where table_schema = 'public' and table_name = 'job_feed_prefs' and column_name = 'filters') then update job_feed_prefs set filters = null where filters is not null; end if; end \$\$;" | timeout -k 5 "${DB_WAIT:-20}" "$H/ctl.sh" sql feed || { echo "the saved filters could not be taken out: run this undo again when the database answers"; return 1; }; }
case "$what" in
  keep) rm -rf "$O.part"; if [ -d "$O" ]; then echo "kept before: that copy stays the way back"; exit 0; fi; [ -d "$H/app" ] || { echo "no program here"; exit 1; }
    aside "$N"; cp -a "$H/app" "$O.part"; mv "$O.part" "$O"; echo "kept";;      # half a copy is never taken for a whole one
  undo) if [ -d "$O" ]; then aside "$N"; [ ! -e "$H/app" ] || mv "$H/app" "$N"; mv "$O" "$H/app"      # first the program, whatever the database says
    elif [ -d "$N" ]; then echo "already undone: started once more, in case the last undo was cut off"; else echo "nothing kept"; exit 1; fi
    bad=0; [ "$name" != filters ] || clear_filters || bad=1; again
    [ "$name" != filters ] || echo "From now on: no deploy from a checkout without the search filters. Its database step fails and leaves that program without a start."; exit $bad;;
  redo) [ -d "$N" ] || { echo "nothing to redo"; exit 1; }; [ ! -e "$O" ] || { echo "there is a kept copy: nothing was undone"; exit 1; }; mv "$H/app" "$O"; mv "$N" "$H/app"; again;;
  *) echo "keep.sh keep|undo|redo NAME"; exit 1;;
esac
