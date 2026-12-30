#!/usr/bin/env bash
# "Jobs for you" on the Oracle server. Runs as root, installed to /opt/job-feed/ctl.sh by _tools/oracle_feed.py; edit it in the repo.
#   setup | status | check [people] | refresh [--accept] | back | on | off      the list itself; nothing here is reachable from outside
#   open | shut                                                the public address, api.atshack.com/job-feed (main session only)
#   undo                                                       everything out: address, services, list, people's saved searches, files
# It never touches atshack-api, the watcher, rex-queue or the docker daemon's settings.
set -euo pipefail
HERE=/opt/job-feed; ETC=/etc/job-feed; SRV=/srv/job-feed; DISK=/var/lib/job-feed.img; DISK_GB=20; DB=job-feed-db; DB_UID=10030
IMAGE=${IMAGE:-postgres:17-bookworm}; NODE_IMAGE=${NODE_IMAGE:-node:22-bookworm-slim}
LIVE=${LIVE:-/etc/caddy/Caddyfile}; KEPT=${KEPT:-/opt/atshack-api/Caddyfile}; SNIP=${SNIP:-/etc/caddy/job-feed.caddy}; RELOAD=${RELOAD:-systemctl reload caddy}; PROBE=${PROBE:-https://api.atshack.com}
UNITS="job-feed.service job-feed-db.service job-feed-refresh.service job-feed-refresh.timer"
die() { echo "ERROR $*" >&2; exit 1; }
sql() { docker exec -i $DB sh -c 'PGOPTIONS="-c client_min_messages=warning" PGPASSWORD=$(cat /run/admin.pass) exec psql -X -q -v ON_ERROR_STOP=1 -U postgres -d "$0" "$@"' "$@"; }
secret() { [ -s "$ETC/$1.pass" ] || (umask 077; head -c 32 /dev/urandom | base64 | tr -d '/+=\n' > "$ETC/$1.pass"); }

setup() {
  local u; for u in job-feed job-feed-load; do id $u >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin $u; done
  id job-feed-db >/dev/null 2>&1 || useradd --uid $DB_UID --user-group --no-create-home --shell /usr/sbin/nologin job-feed-db
  install -d -m 700 $ETC; secret app; secret load; secret admin
  # its own 20 GB disk in one file: the list can fill that, never the server
  if [ ! -e $DISK ]; then
    [ "$(df --output=avail -BG / | tail -1 | tr -dc 0-9)" -ge $((DISK_GB + 8)) ] || die "less than $((DISK_GB + 8)) GB free"
    fallocate -l ${DISK_GB}G $DISK.part; chmod 600 $DISK.part; mkfs.ext4 -q -m 0 -L job-feed $DISK.part; mv $DISK.part $DISK
  fi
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
  if [ "$(sql feed -At -c 'select count(*) from job_feed_places')" -lt 60000 ]; then { echo "begin; truncate job_feed_places; copy job_feed_places from stdin with (format csv, header true);"; sed -e '$a\' $HERE/app/supabase/seed/us_places.csv; printf '\\.\ncommit; analyze job_feed_places;\n'; } | sql feed; fi
  systemctl enable -q job-feed.service job-feed-refresh.timer; systemctl restart job-feed.service; systemctl start job-feed-refresh.timer
  for _ in $(seq 30); do health >/dev/null 2>&1 && break; sleep 1; done; health
}
database() {
  docker image inspect "$IMAGE" >/dev/null 2>&1 || docker pull -q "$IMAGE" >/dev/null
  if ! docker container inspect $DB >/dev/null 2>&1; then
    docker create --name $DB --network none --restart no --user $DB_UID:$DB_UID --read-only --tmpfs /tmp:rw,nosuid,nodev,noexec,size=64m --shm-size 1g \
      --cap-drop ALL --security-opt no-new-privileges --pids-limit 200 --cpus 1.5 --cpu-shares 256 --memory 5g --memory-swap 5g --stop-timeout 60 \
      --log-driver json-file --log-opt max-size=5m --log-opt max-file=2 \
      -e POSTGRES_PASSWORD_FILE=/run/admin.pass -e POSTGRES_DB=feed -e 'POSTGRES_INITDB_ARGS=--auth-local=scram-sha-256 --auth-host=reject --data-checksums' -e PGDATA=/var/lib/postgresql/data/db \
      -v $SRV/pg:/var/lib/postgresql/data -v $SRV/socket:/var/run/postgresql -v $SRV/admin.pass:/run/admin.pass:ro "$IMAGE" \
      -c listen_addresses= -c max_connections=40 -c shared_buffers=1536MB -c effective_cache_size=4GB -c work_mem=24MB -c random_page_cost=1.1 -c jit=off \
      -c wal_level=minimal -c max_wal_senders=0 -c max_wal_size=2GB -c checkpoint_completion_target=0.9 -c max_parallel_workers_per_gather=0 -c max_parallel_maintenance_workers=1 -c temp_file_limit=4GB \
      -c log_min_messages=fatal -c log_min_error_statement=panic -c log_statement=none -c log_parameter_max_length_on_error=0 >/dev/null
  fi
  install -m 644 $HERE/app/server/job-feed/units/* /etc/systemd/system/; systemctl daemon-reload; systemctl enable -q --now job-feed-db.service
  for _ in $(seq 90); do sql feed -c 'select 1' >/dev/null 2>&1 && return; sleep 1; done; die "the database did not start"
}
health() { curl -fsS -m 10 --unix-socket /run/job-feed/http.sock http://job-feed/job-feed/health; }
on() { sql feed -c 'update job_feed_settings set enabled = true'; echo "the switch is ON (only people who can reach the address see it)"; }
off() { sql feed -c 'update job_feed_settings set enabled = false'; echo "the switch is off, nothing was deleted"; }
refresh() {  # waits for the end and shows it
  if [ "${1:-}" = --accept ]; then
    [ "$(systemctl is-active job-feed-refresh.service)" != activating ] || die "a refresh is running"
    systemd-run -q --wait --pipe -p User=job-feed-load -p Group=job-feed-load -p MemoryMax=8G -p CPUQuota=200% -p CPUWeight=10 -p Nice=15 -p LoadCredential=load:$ETC/load.pass -E PATH=$HERE/venv/bin:/usr/bin:/bin -E HOME=$SRV/work -E FEED_HOME=$SRV -E PGHOST=$SRV/socket $HERE/node/bin/node $HERE/app/server/job-feed/refresh.mjs --accept
  else systemctl reset-failed job-feed-refresh.service 2>/dev/null || true; systemctl start job-feed-refresh.service; fi
  cat $SRV/state/refresh.json
}
back() { systemd-run -q --wait --pipe -p User=job-feed-load -p LoadCredential=load:$ETC/load.pass -E PGHOST=$SRV/socket $HERE/node/bin/node $HERE/app/server/job-feed/load.mjs --back; }
check() {  # the door and the speed with invented people, on 127.0.0.1 only. The switch is on for its minute, then as it was
  local was; was=$(sql feed -At -c 'select enabled from job_feed_settings'); on >/dev/null
  systemd-run -q --wait --pipe --collect -p User=job-feed -p Group=job-feed -p LoadCredential=app:$ETC/app.pass -p CPUWeight=25 -p CPUQuota=${CHECK_CPU:-150%} -p MemoryMax=1500M -p Nice=5 -E PGHOST=$SRV/socket $HERE/node/bin/node $HERE/app/server/job-feed/live_check.mjs "${1:-100}" || true
  [ "$was" = t ] || off
}
status() {
  local u; for u in $UNITS; do printf '%-28s %s\n' $u "$(systemctl is-active $u || true)"; done
  health || true; sql feed -At -F ' ' -c "select 'jobs', count(*) from job_feed_jobs" -c "select 'switch', case when enabled then 'ON' else 'off' end, 'loaded', loaded_at from job_feed_settings" -c "select 'size', pg_size_pretty(pg_database_size('feed'))"
  df -h --output=used,size $SRV | tail -1; if [ -e $SNIP ] && grep -q 'import .*job-feed' $LIVE; then echo "public address: OPEN"; else echo "public address: shut"; fi
}
reload_checked() {  # reload_checked BACKUP_LIVE BACKUP_KEPT : the new file is in place; when it is not valid or the API stops answering, everything goes back
  if caddy validate --adapter caddyfile --config $LIVE >/dev/null 2>&1 && $RELOAD; then
    for _ in $(seq 10); do [ "$(curl -s -m 5 -o /dev/null -w '%{http_code}' "$PROBE/v1/usage")" = 401 ] && return 0; sleep 1; done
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
undo() {
  shut; systemctl disable -q --now job-feed-refresh.timer job-feed-refresh.service job-feed.service job-feed-db.service 2>/dev/null || true
  docker rm -f $DB >/dev/null 2>&1 || true; systemctl disable -q --now 'srv-job\x2dfeed.mount' 2>/dev/null || true; mountpoint -q $SRV && die "the disk is still in use"
  local u; for u in $UNITS 'srv-job\x2dfeed.mount'; do rm -f "/etc/systemd/system/$u"; done; systemctl daemon-reload; systemctl reset-failed 'job-feed*' 2>/dev/null || true
  rm -rf $DISK $ETC $SRV; for u in job-feed job-feed-load job-feed-db; do userdel $u 2>/dev/null || true; done; docker image rm "$IMAGE" >/dev/null 2>&1 || true
  rm -rf $HERE; echo "gone: address, services, list, saved searches, files"
}
cmd=${1:-}; [ $# -gt 0 ] && shift
case "$cmd" in setup|status|refresh|back|on|off|open|shut|undo|health|sql|check) "$cmd" "$@";; *) die "setup, status, refresh, back, on, off, open, shut, undo";; esac
