#!/usr/bin/env bash
# "Jobs for you" on the Oracle server. Runs as root, installed to /opt/job-feed/ctl.sh by `install` or `go`; edit it in the repo.
#   go                                                         everything below in one command, from a checkout: look, install, load, check, open
#   go --closed                                                the same without the last step: loaded and checked, no address, switch off, no daily run
#   timer on | off                                             the daily run (setup leaves it as it is; `go` turns it on just before opening)
#   setup | status | check [people] | refresh [--accept] | back | on | off      the list itself; nothing here is reachable from outside
#   open | shut                                                the public address, api.atshack.com/job-feed (main session only)
#   undo                                                       everything out: address, services, list, people's saved searches, files
# It never touches atshack-api, the watcher, rex-queue or the docker daemon's settings.
set -euo pipefail
HERE=/opt/job-feed; ETC=/etc/job-feed; SRV=/srv/job-feed; DISK=/var/lib/job-feed.img; DISK_GB=${DISK_GB:-20}; KEEP_GB=${KEEP_GB:-8}; DB=job-feed-db; DB_UID=10030
IMAGE=${IMAGE:-postgres:17-bookworm}; NODE_IMAGE=${NODE_IMAGE:-node:22-bookworm-slim}
LIVE=${LIVE:-/etc/caddy/Caddyfile}; KEPT=${KEPT:-/opt/atshack-api/Caddyfile}; SNIP=${SNIP:-/etc/caddy/job-feed.caddy}; RELOAD=${RELOAD:-systemctl reload caddy}; PROBE=${PROBE:-https://api.atshack.com}
UNITS="job-feed.service job-feed-db.service job-feed-refresh.service job-feed-refresh.timer"
die() { echo "ERROR $*" >&2; exit 1; }
sql() { docker exec -i $DB sh -c 'PGOPTIONS="-c client_min_messages=warning" PGPASSWORD=$(cat /run/admin.pass) exec psql -X -q -v ON_ERROR_STOP=1 -U postgres -d "$0" "$@"' "$@"; }
secret() { [ -s "$ETC/$1.pass" ] || (umask 077; head -c 32 /dev/urandom | base64 | tr -d '/+=\n' > "$ETC/$1.pass"); }

# from a checkout of the repo (as root): only the files this needs, the packages by their lock file, and the two public values every visitor of the site gets anyway
install_() {
  local from; from=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd); [ "$from" != $HERE/app ] || die "run install from a checkout of the repo"
  room; local new=$HERE/app.new f; rm -rf $new; install -d $new
  for f in server/job-feed scripts/job_feed supabase/functions/_shared/job-feed supabase/seed/us_places.csv assets/posting-match.js migrations/job_feed.sql; do install -d "$new/$(dirname $f)"; cp -r "$from/$f" "$new/$(dirname $f)/"; done
  if [ ! -d $new/server/job-feed/node_modules ]; then docker run --rm --cpus 1 --memory 1g -v $new/server/job-feed:/w -w /w "$NODE_IMAGE" npm ci --omit=dev --ignore-scripts --no-audit --no-fund; fi
  chown -R root:root $new; chmod -R u=rwX,go=rX $new; rm -rf $HERE/app.old; [ ! -d $HERE/app ] || mv $HERE/app $HERE/app.old; mv $new $HERE/app; rm -rf $HERE/app.old
  install -m 755 $HERE/app/server/job-feed/ctl.sh $HERE/ctl.sh; install -d -m 700 $ETC
  [ -s $ETC/service.env ] || ( umask 077; pick() { sed -n "s/^window\.$1 = '\([^']*\)';.*/\1/p" "$from/auth-config.js"; }
    printf 'LISTEN=/run/job-feed/http.sock\nPGHOST=%s/socket\nSUPABASE_URL=%s\nSUPABASE_KEY=%s\n' $SRV "$(pick SUPABASE_URL)" "$(pick SUPABASE_PUBLISHABLE_KEY)" > $ETC/service.env )
  grep -q '^SUPABASE_URL=https://' $ETC/service.env && grep -q '^SUPABASE_KEY=.' $ETC/service.env || die "$ETC/service.env has no Supabase address or public key"
}
# is there room for all of it? Asked before anything is fetched. Once the list's own disk is there, only the server's reserve counts
room() {
  local free need=$KEEP_GB; free=$(df --output=avail -BG / | tail -1 | tr -dc 0-9)
  if [ -e $DISK ]; then need=$((KEEP_GB + DISK_GB - $(du -BG $DISK | cut -dG -f1))); else need=$((DISK_GB + 2 + KEEP_GB)); fi      # the file may hold less than its full size: the rest is taken by setup
  [ "$free" -ge $need ] || die "NOT ENOUGH ROOM: $free GB free, $need needed. Nothing was changed"
}

setup() {
  room
  local u; for u in job-feed job-feed-load; do id $u >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin $u; done
  id job-feed-db >/dev/null 2>&1 || useradd --uid $DB_UID --user-group --no-create-home --shell /usr/sbin/nologin job-feed-db
  install -d -m 700 $ETC; secret app; secret load; secret admin
  # its own 20 GB disk in one file: the list can fill that, never the server
  if [ ! -e $DISK ]; then
    fallocate -l ${DISK_GB}G $DISK.part; chmod 600 $DISK.part; mkfs.ext4 -q -m 0 -E nodiscard -L job-feed $DISK.part; mv $DISK.part $DISK
  fi
  fallocate -l ${DISK_GB}G $DISK || die "NOT ENOUGH ROOM: the list's disk cannot be kept free in full"      # mkfs and fstrim can give the reserved room back: taken again, every time
  cat > /etc/systemd/system/srv-job\\x2dfeed.mount <<M
[Unit]
Description=Jobs for you: its own disk
[Mount]
What=$DISK
Where=$SRV
Type=ext4
Options=loop,noatime,nosuid,nodev
[Install]
WantedBy=multi-user.target
M
  install -d $SRV; systemctl daemon-reload; systemctl enable -q --now 'srv-job\x2dfeed.mount'; mountpoint -q $SRV || die "the disk is not there"
  install -d -m 755 $SRV; install -d -m 700 -o $DB_UID -g $DB_UID $SRV/pg; install -d -m 755 -o $DB_UID -g $DB_UID $SRV/socket
  install -d -m 755 -o job-feed-load -g job-feed-load $SRV/state; install -d -m 700 -o job-feed-load -g job-feed-load $SRV/work
  install -m 400 -o $DB_UID $ETC/admin.pass $SRV/admin.pass
  if [ ! -x $HERE/node/bin/node ]; then
    local c; c=$(docker create "$NODE_IMAGE"); install -d $HERE/node/bin; docker cp -q "$c:/usr/local/bin/node" $HERE/node/bin/node; docker rm "$c" >/dev/null; chown -R root:root $HERE/node; chmod 755 $HERE/node/bin/node
  fi
  [ -x $HERE/venv/bin/python ] || python3 -m venv $HERE/venv
  $HERE/venv/bin/python -c 'import duckdb, pytz' 2>/dev/null || $HERE/venv/bin/pip install -q --disable-pip-version-check 'duckdb==1.4.*' pytz
  [ -s $ETC/service.env ] || die "no $ETC/service.env"
  database
  sql feed -c 'select 1' >/dev/null; { cat <<S
do \$\$ begin
  if not exists (select 1 from pg_roles where rolname = 'feed_load') then create role feed_load login connection limit 4; end if;
  if not exists (select 1 from pg_roles where rolname = 'feed_app') then create role feed_app login connection limit 28; end if;
end \$\$;
alter role feed_load password '$(cat $ETC/load.pass)'; alter role feed_app password '$(cat $ETC/app.pass)';
alter role feed_app set statement_timeout = '8s'; alter role feed_app set idle_in_transaction_session_timeout = '10s'; alter role feed_app set temp_file_limit = '256MB';
revoke all on database feed from public; grant connect on database feed to feed_app, feed_load; grant create on schema public to feed_load; grant usage on schema public to feed_load;
S
  } | sql feed
  [ "$(sql feed -At -c "select to_regclass('public.job_feed_jobs_next') is not null")" = f ] || echo "note: a half made list is there; the next refresh clears it"
  local s; s=$(mktemp); $HERE/node/bin/node $HERE/app/server/job-feed/schema.mjs > "$s"; { echo 'set role feed_load;'; sed 's/^revoke all on schema public from public; grant usage on schema public to feed_app;$/reset role; revoke all on schema public from public; grant usage on schema public to feed_app; set role feed_load;/' "$s"; } | sql feed; rm -f "$s"
  if [ "$(sql feed -At -c 'select count(*) from job_feed_places')" -lt 60000 ]; then { echo "begin; truncate job_feed_places; copy job_feed_places (name, state, lat, lon, size) from stdin with (format csv, header true);"; sed -e '$a\' $HERE/app/supabase/seed/us_places.csv; printf '\\.\ncommit; analyze job_feed_places;\n'; } | sql feed; fi
  systemctl enable -q job-feed.service; systemctl restart job-feed.service
  for _ in $(seq 30); do health >/dev/null 2>&1 && break; sleep 1; done; health
}
database() {
  docker image inspect "$IMAGE" >/dev/null 2>&1 || docker pull -q "$IMAGE" >/dev/null
  # made again when a setting below or the image has changed; the list itself is on its own disk and stays
  local conf; conf=$(declare -f database | md5sum | cut -c1-12)-$(docker image inspect -f '{{.Id}}' "$IMAGE" | cut -c8-19)
  if [ "$(docker container inspect -f '{{index .Config.Labels "conf"}}' $DB 2>/dev/null)" != "$conf" ]; then
    systemctl stop job-feed-db.service 2>/dev/null || true; docker rm -f $DB >/dev/null 2>&1 || true
    docker create --name $DB --label conf="$conf" --network none --restart no --user $DB_UID:$DB_UID --read-only --tmpfs /tmp:rw,nosuid,nodev,noexec,size=64m --shm-size 1g \
      --cap-drop ALL --security-opt no-new-privileges --pids-limit 200 --cpus 1.5 --cpu-shares 256 --memory 5g --memory-swap 5g --stop-timeout 60 \
      --log-driver json-file --log-opt max-size=5m --log-opt max-file=2 \
      -e POSTGRES_PASSWORD_FILE=/run/admin.pass -e POSTGRES_DB=feed -e 'POSTGRES_INITDB_ARGS=--auth-local=scram-sha-256 --auth-host=reject --data-checksums' -e PGDATA=/var/lib/postgresql/data/db \
      -v $SRV/pg:/var/lib/postgresql/data -v $SRV/socket:/var/run/postgresql -v $SRV/admin.pass:/run/admin.pass:ro "$IMAGE" \
      -c listen_addresses= -c max_connections=40 -c shared_buffers=1536MB -c effective_cache_size=4GB -c work_mem=24MB -c random_page_cost=1.1 -c jit=off \
      -c wal_level=minimal -c max_wal_senders=0 -c max_wal_size=2GB -c checkpoint_completion_target=0.9 -c backend_flush_after=1MB -c max_parallel_workers_per_gather=0 -c max_parallel_maintenance_workers=1 -c temp_file_limit=4GB \
      -c log_min_messages=fatal -c log_min_error_statement=panic -c log_statement=none -c log_parameter_max_length_on_error=0 >/dev/null
  fi
  install -m 644 $HERE/app/server/job-feed/units/* /etc/systemd/system/; systemctl daemon-reload; systemctl enable -q --now job-feed-db.service
  for _ in $(seq 90); do sql feed -c 'select 1' >/dev/null 2>&1 && return; sleep 1; done; die "the database did not start"
}
health() { curl -fsS -m 10 --unix-socket /run/job-feed/http.sock http://job-feed/job-feed/health; }
on() { sql feed -c 'update job_feed_settings set enabled = true'; echo "the switch is ON (only people who can reach the address see it)"; }
off() { sql feed -c 'update job_feed_settings set enabled = false'; echo "the switch is off, nothing was deleted"; }
refresh() {  # waits for the end and shows it
  local ok=0 u=job-feed-refresh.service; case "$(systemctl is-active $u)" in activating|active) [ "$(systemctl show -p SubState --value $u)" = auto-restart ] || die "a refresh is running";; esac
  systemctl stop $u 2>/dev/null || true; systemctl reset-failed $u 2>/dev/null || true
  echo "${1:-run}" | install -m 644 -o job-feed-load -g job-feed-load /dev/stdin $SRV/state/now
  mind /run/job-feed-mind-refresh.txt & local m=$!
  systemctl start $u || ok=1; kill $m 2>/dev/null || true; cat $SRV/state/refresh.json; echo; return $ok
}
# After a hard stop of Postgres in the middle of a load, the unfinished table's files (up to 3 GB) stay on the disk and no table knows them. Postgres never
# cleans these. Taken away here: numbered files of this database that no table has, older than 10 minutes, and only while no load is running.
sweep() {
  local f n=0; [ "$(sql feed -At -c "select count(*) from pg_stat_activity where usename = 'feed_load' and pid <> pg_backend_pid()")" = 0 ] || { echo "a load is running: nothing swept"; return 0; }
  sql feed -c checkpoint
  while read -r f; do [[ "$f" =~ ^base/[0-9]+/[0-9]+(_fsm|_vm|_init)?(\.[0-9]+)?$ ]] || continue; docker exec $DB rm -f "/var/lib/postgresql/data/db/$f"; n=$((n + 1)); done < <(sql feed -At <<S
with here as (select oid, 'base/' || oid as dir from pg_database where datname = current_database()),
files as (select dir || '/' || f as path, substring(f from '^[0-9]+')::oid as node, (pg_stat_file(dir || '/' || f, true)).modification as t from here, pg_ls_dir(dir) f where f ~ '^[0-9]+(_fsm|_vm|_init)?(\.[0-9]+)?$')
select path from files where t < now() - interval '${SWEEP_MIN:-10} minutes' and node >= 16384 and not exists (select 1 from pg_class c where pg_relation_filenode(c.oid) = files.node)
S
)
  echo "swept $n left-over files"
}
timer() {  # turning it on also starts one run at once, which ends at once when the list is under 12 hours old
  case "${1:-}" in
    on) health | grep -q 'list up to date' || die "no good list yet"; systemctl enable -q --now job-feed-refresh.timer; systemctl list-timers job-feed-refresh.timer --no-pager --no-legend;;
    off) systemctl disable -q --now job-feed-refresh.timer; echo "the daily run is off";;
    *) die "timer on | timer off";;
  esac
}
# The API goes first: its page is asked every 15 seconds while we load and check. Three times in a row slow or wrong, and our work is stopped, nothing else
mind() {
  local bad=0 r; : > "$1"
  while :; do
    r=$(curl -s -m 10 -o /dev/null -w '%{http_code} %{time_total}' "$PROBE/docs" || true); echo "$(date +%s) $r" >> "$1"
    if awk -v m="${MIND_S:-1.0}" '{ exit !($1 == 200 && $2 < m) }' <<< "$r"; then bad=0; else bad=$((bad + 1)); fi
    if [ $bad -ge 3 ]; then echo "$(date +%s) STOPPED" >> "$1"; echo "ALARM: the API is slow or away ($r): our load is stopped" >&2; systemctl stop job-feed-refresh.service job-feed-check.service 2>/dev/null || true; return; fi
    sleep 15
  done
}
back() { systemd-run -q --wait --pipe -p User=job-feed-load -p LoadCredential=load:$ETC/load.pass -E PGHOST=$SRV/socket $HERE/node/bin/node $HERE/app/server/job-feed/load.mjs --back; }
check() {  # the door and the speed with invented people, on 127.0.0.1 only. The switch is on for its minute, then as it was
  local was bad=0; was=$(sql feed -At -c 'select enabled from job_feed_settings'); on >/dev/null
  systemd-run -q --wait --pipe --collect --unit job-feed-check -p User=job-feed -p Group=job-feed -p LoadCredential=app:$ETC/app.pass -p CPUWeight=25 -p CPUQuota=${CHECK_CPU:-150%} -p MemoryMax=1500M -p Nice=5 -E PGHOST=$SRV/socket $HERE/node/bin/node $HERE/app/server/job-feed/live_check.mjs "${1:-100}" || bad=1
  [ "$was" = t ] || off >/dev/null; return $bad
}
status() {
  local u; for u in $UNITS; do printf '%-28s %s\n' $u "$(systemctl is-active $u || true)"; done
  health || true; sql feed -At -F ' ' -c "select 'jobs', count(*) from job_feed_jobs" -c "select 'switch', case when enabled then 'ON' else 'off' end, 'loaded', loaded_at from job_feed_settings" -c "select 'size', pg_size_pretty(pg_database_size('feed'))"
  df -h --output=used,size $SRV | tail -1; if [ -e $SNIP ] && grep -q 'import .*job-feed' $LIVE; then echo "public address: OPEN"; else echo "public address: shut"; fi
}
reload_checked() {  # reload_checked BACKUP_LIVE BACKUP_KEPT : the new file is in place; when it is not valid or the API stops answering, everything goes back
  if caddy validate --adapter caddyfile --config $LIVE >/dev/null 2>&1 && $RELOAD; then
    for _ in $(seq 10); do [ "$(api)" = 401 ] && return 0; sleep 1; done
  fi
  install -m 644 "$1" $LIVE; install -m 644 "$2" $KEPT; $RELOAD || true; return 1
}
open() {
  health | grep -q 'list up to date' || die "the list is not ready: $(health | tail -1)"
  local a b f; a=$(mktemp); b=$(mktemp); cp $LIVE "$a"; cp $KEPT "$b"; install -m 644 $HERE/app/server/job-feed/job-feed.caddy $SNIP
  for f in $LIVE $KEPT; do grep -q '^	import .*job-feed\*' $f || { [ "$(grep -c '^api\.atshack\.com {$' $f)" = 1 ] || die "$f does not look as expected"; sed -i 's#^api\.atshack\.com {$#&\n\timport '"$(dirname $SNIP)"'/job-feed*.caddy#' $f; }; done
  reload_checked "$a" "$b" || { rm -f $SNIP; die "the API did not answer after the change: everything is as before"; }
  rm -f "$a" "$b"; curl -fsS -m 10 "$PROBE/job-feed/health" || { shut; die "the address did not answer: shut again"; }
}
shut() {
  local a b f; a=$(mktemp); b=$(mktemp); cp $LIVE "$a"; cp $KEPT "$b"; for f in $LIVE $KEPT; do sed -i '/^\timport .*job-feed\*\.caddy$/d' $f; done
  if cmp -s "$a" $LIVE; then echo "public address: was shut already"; else reload_checked "$a" "$b" || die "the API did not answer after the change: the file is as before"; echo "public address: shut"; fi; rm -f $SNIP "$a" "$b"
}
# GO LIVE, one command, from a checkout of the repo:  sudo bash server/job-feed/ctl.sh go
# Looks first, then installs, loads the list, checks rights and speed, and only when all of that is good opens the address. Stops at the first thing that is not
# good: until the last step nothing is reachable from outside. It can be started again at any time and goes on where it was.
go() {
  local closed=0; case "${1:-}" in --closed) closed=1;; "") ;; *) die "go or go --closed";; esac
  [ "$(id -u)" = 0 ] || die "run it as root"; local c; for c in docker caddy python3 curl systemctl mkfs.ext4 flock; do command -v $c >/dev/null || die "$c is missing"; done
  python3 -c 'import venv, ensurepip' 2>/dev/null || die "python3-venv is missing"; docker info >/dev/null 2>&1 || die "docker does not answer"
  echo "1/6 looking"; room; [ "$(awk '/MemAvailable/ { print int($2 / 1048576) }' /proc/meminfo)" -ge 12 ] || die "less than 12 GB of memory free"
  local f; for f in $LIVE $KEPT; do [ "$(grep -c '^api\.atshack\.com {$' $f)" = 1 ] || die "$f does not look as expected"; done
  caddy validate --adapter caddyfile --config $LIVE >/dev/null 2>&1 || die "the Caddyfile is not valid already now"; [ "$(api)" = 401 ] || die "the API does not answer as usual (401 without a key)"
  echo "2/6 installing"; [ "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" = $HERE ] || install_
  exec 9>/run/job-feed-go.lock; flock -n 9 || die "it is running already"
  local m=$HERE/app/server/job-feed/measure.mjs n=$HERE/node/bin/node; echo "3/6 the database and the service"; setup
  EVERY=5 $n $m ask "$PROBE/v1/usage" 60 /run/job-feed-before.csv / $SRV; EVERY=5 $n $m ask "$PROBE/v1/usage" 14400 /run/job-feed-while.csv / $SRV 9>&- & local asker=$!; mind /run/job-feed-mind.txt 9>&- & local minder=$!; trap "kill $asker $minder 2>/dev/null" EXIT
  if health | grep -q 'list up to date'; then echo "4/6 the list is there already"; else echo "4/6 the first load, about half an hour or more"; refresh || die "the load did not work, see above. Nothing is open"; fi
  echo "5/6 rights and speed"; check 100 || die "a check failed, see above. Nothing is open"
  kill $asker $minder 2>/dev/null || true; trap - EXIT; ! grep -q STOPPED /run/job-feed-mind.txt || die "the API was slow or away while we worked. Nothing is open"
  echo "the API before (in ms; 401 is its usual answer without a key):"; $n $m sum /run/job-feed-before.csv; echo "the API while loading and checking:"; $n $m sum /run/job-feed-while.csv
  if [ $closed = 1 ]; then echo "6/6 not opened, as asked: no address, no daily run, switch $(sql feed -At -c "select case when enabled then 'ON' else 'off' end from job_feed_settings")"; return; fi
  echo "6/6 opening"; timer on; on; open; echo "LIVE. The way back: $HERE/ctl.sh undo   (only the address: shut)"
}
api() { curl -s -m 5 -o /dev/null -w '%{http_code}' "$PROBE/v1/usage" || true; }
undo() {
  shut; systemctl disable -q --now job-feed-refresh.timer job-feed-refresh.service job-feed.service job-feed-db.service 2>/dev/null || true
  docker rm -f $DB >/dev/null 2>&1 || true; systemctl disable -q --now 'srv-job\x2dfeed.mount' 2>/dev/null || true; mountpoint -q $SRV && die "the disk is still in use"
  local u; for u in $UNITS 'srv-job\x2dfeed.mount'; do rm -f "/etc/systemd/system/$u"; done; systemctl daemon-reload; systemctl reset-failed 'job-feed*' 2>/dev/null || true
  rm -rf $DISK $ETC $SRV; for u in job-feed job-feed-load job-feed-db; do userdel $u 2>/dev/null || true; done; docker image rm "$IMAGE" >/dev/null 2>&1 || true
  rm -rf $HERE; echo "gone: address, services, list, saved searches, files"
}
cmd=${1:-}; [ $# -gt 0 ] && shift
case "$cmd" in install) install_;; go|setup|status|refresh|sweep|back|on|off|open|shut|undo|health|sql|check|timer) "$cmd" "$@";; *) die "go (everything), go --closed, timer, undo (everything out), setup, status, refresh, back, on, off, open, shut, undo";; esac
