#!/bin/bash
# test-keep.sh (12-31): the way back, tried on a folder of its own with stand-ins for the database, the service and the server.   bash server/job-feed/test-keep.sh      exit 1 on any failure
cd "$(dirname "$0")"; bad=0; n=0; D=$(mktemp -d); trap 'rm -rf "$D"' EXIT; export HERE=$D/h SYSTEMCTL=$D/service WAIT=0
is() { n=$((n + 1)); [ "$2" = "$3" ] || { bad=$((bad + 1)); echo "FAIL $1: '$2', not '$3'"; }; }
fresh() { rm -rf "$HERE"; mkdir -p "$HERE/app"; echo old > "$HERE/app/v"; : > "$D/log"; printf '#!/bin/bash\necho "service $1 $(cat %q/app/v)" >> %q\n' "$HERE" "$D/log" > "$SYSTEMCTL"; chmod +x "$SYSTEMCTL"; db 0; }
db() { printf '#!/bin/bash\necho "sql $(cat %q/app/v)" >> %q; cat > %q; exit %s\n' "$HERE" "$D/log" "$D/sql" "$1" > "$HERE/ctl.sh"; chmod +x "$HERE/ctl.sh"; }
k() { bash keep.sh "$@" > "$D/said" 2>&1; echo $?; }; v() { cat "$HERE/app/v" 2>/dev/null; }; new() { rm -rf "$HERE/app"; mkdir "$HERE/app"; echo "$1" > "$HERE/app/v"; }
fresh; is "keep" "$(k keep filters)" 0; new new; is "undo" "$(k undo filters)" 0; is "the old one is back" "$(v)" old; is "program first, then the database, then the start" "$(tr '\n' ';' < "$D/log")" "sql old;service restart old;service is-active old;"; is "asks for the column" "$(grep -c "column_name = 'filters'" "$D/sql")" 1
is "undo twice" "$(k undo filters)" 0; is "changes nothing" "$(v)" old; is "redo" "$(k redo filters)" 0; is "the new one" "$(v)" new; is "and undo again" "$(k undo filters)" 0; is "old" "$(v)" old
fresh; k keep filters > /dev/null; new new; db 3; is "the database fails: undo says so" "$(k undo filters)" 1; is "but the old one runs" "$(v) $(grep -c 'service restart old' "$D/log")" "old 1"; db 0; is "again, now it answers" "$(k undo filters)" 0; is "still old" "$(v)" old
# the database hangs: the undo goes on without it
fresh; k keep filters > /dev/null; new new; printf '#!/bin/bash\nexec sleep 60\n' > "$HERE/ctl.sh"; t=$SECONDS; is "the database hangs: undo says so" "$(DB_WAIT=1 k undo filters)" 1; is "the old one was started" "$(v) $(grep -c 'service restart old' "$D/log")" "old 1"; is "in time" "$((SECONDS - t < 15))" 1; is "and the warning is there" "$(grep -c 'no deploy from a checkout' "$D/said")" 1
db 0; is "undo cut off before the start: once more" "$(k undo filters) $(grep -c 'service restart old' "$D/log")" "0 2"
# the install is tried again after an undo
is "keep after an undo" "$(k keep filters)" 0; is "the undone try is aside" "$(cat "$HERE"/undo-filters.new.*/v)" new; new newer; is "undo of the second try" "$(k undo filters)" 0; is "old again" "$(v)" old; is "keep a third time" "$(k keep filters)" 0
# the install stopped without an undo (the line was cut)
fresh; k keep filters > /dev/null; new new; is "keep again, nothing undone" "$(k keep filters)" 0; is "the first copy stays the way back" "$(cat "$HERE/undo-filters/v")" old; k undo filters > /dev/null; is "old" "$(v)" old
fresh; k keep filters > /dev/null; rm -rf "$HERE/app"; is "no program there at all: undo" "$(k undo filters)" 0; is "old" "$(v)" old; fresh; mkdir "$HERE/undo-filters.part"; is "half a copy is made anew" "$(k keep filters)" 0; is "whole" "$(cat "$HERE/undo-filters/v")" old
fresh; is "undo without a copy" "$(k undo filters)" 1; is "a bad name" "$(k undo ../x)" 1; is "untouched" "$(v)" old
# install-filters.sh with stand-ins
mkdir -p "$D/bin"; printf '#!/bin/bash\necho x >> %q; n=$(wc -l < %q); a=$(sed -n ${n}p %q); echo ${a:-200}\n' "$D/asked" "$D/asked" "$D/web" > "$D/bin/curl"; printf '#!/bin/bash\neval "$(echo "$1" | sed "s#sudo ##g; s#/opt/job-feed#$HERE#g")"\n' > "$D/ssh"; printf '#!/bin/bash\nrm -rf "$HERE/app"; mkdir "$HERE/app"; echo new > "$HERE/app/v"; exit ${DEPLOY_ENDS:-0}\n' > "$D/deploy"; chmod +x "$D/bin/curl" "$D/ssh" "$D/deploy"
go() { : > "$D/asked"; printf '%s\n' $1 > "$D/web"; PATH=$D/bin:$PATH DEPLOY_ENDS=$2 FEED_SSH="$D/ssh" FEED_DEPLOY="$D/deploy" FEED_IDLE="echo 'real: yes | open: $3'" FEED_API=https://x bash install-filters.sh > "$D/said" 2>&1; echo $?; }
fresh; is "install" "$(go '' 0 0) $(v)" "0 new"; fresh; is "an application runs" "$(go '' 0 1) $(v)" "1 old"; fresh; is "the API is away before" "$(go '500 500 500' 0 0) $(v)" "1 old"; fresh; is "the database step fails" "$(go '' 3 0) $(v)" "1 old"; is "try again" "$(go '' 0 0) $(v)" "0 new"
fresh; is "the API is away after" "$(go '200 500 500 500' 0 0) $(v)" "1 old"; fresh; is "the job service is away after" "$(go '200 200 500 500 500' 0 0) $(v)" "1 old"; fresh; is "one slow answer is no reason" "$(go '200 500 200 500 200' 0 0) $(v)" "0 new"; db 3; is "and undo while the database is away" "$(k undo filters) $(v)" "1 old"
# the installer is stopped while it installs; the connection is gone for a moment, or stays gone
cp "$D/deploy" "$D/deploy1"; printf '#!/bin/bash\n"%s"; touch %q; sleep 3\n' "$D/deploy1" "$D/on" > "$D/deploy"
for sig in TERM HUP INT; do fresh; rm -f "$D/on"; : > "$D/asked"; : > "$D/web"; set -m; PATH=$D/bin:$PATH FEED_SSH="$D/ssh" FEED_DEPLOY="$D/deploy" FEED_IDLE="echo '| open: 0'" FEED_API=https://x bash install-filters.sh > "$D/said" 2>&1 & p=$!; set +m; for i in $(seq 100); do [ -e "$D/on" ] && break; sleep .1; done; kill -$sig $p; wait $p; is "stopped by $sig" "$? $(v) $(grep -c 'stopped: going back' "$D/said")" "1 old 1"; done
cp "$D/deploy1" "$D/deploy"; cp "$D/ssh" "$D/ssh1"; printf '#!/bin/bash\ncase "$1" in *undo*) echo x >> %q; [ $(wc -l < %q) -gt $AWAY ] || exit 255;; esac; exec "%s" "$1"\n' "$D/tries" "$D/tries" "$D/ssh1" > "$D/ssh"; export AWAY
fresh; : > "$D/tries"; AWAY=2; is "the line is back at the third try" "$(go '' 3 0) $(v)" "1 old"; fresh; : > "$D/tries"; AWAY=9; is "the line stays down: it says what to run" "$(go '' 3 0) $(v) $(grep -c 'run  sudo bash' "$D/said")" "1 new 1"; is "and that repairs it" "$(k undo filters) $(v)" "0 old"
[ $bad = 0 ] && echo "ALL $n PASS" || echo "$bad of $n FAILED"; exit $bad
