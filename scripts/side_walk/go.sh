# go.sh SCRATCH modes...   uploads the site, one cloud sandbox per mode and width
S="$1"; shift; H="$(cd "$(dirname "$0")" && pwd -W)"; W="$(cd "$H/../.." && pwd -W)"
rm -rf "$S/up" "$S/res"; mkdir -p "$S/up/tests" "$S/up/supabase/functions"; cd "$W"; cp -r assets scripts server extension *.js account*.html favicon.svg "$S/up/"; cp -r supabase/functions/_shared "$S/up/supabase/functions/"; cp -r tests/papers "$S/up/tests/"; rm -rf "$S/up/assets/data" "$S/up/assets/v2"
py - "$S" "$@" <<'P'
import sys,json
S=sys.argv[1]; json.dump([{"name":f"{m}-{w}","up":S+"/up","cmd":f"python3 scripts/side_walk/walk.py {m} {w}","get":["out"],"out":f"{S}/res/{m}-{w}","timeout":500} for m in sys.argv[2:] for w in (1440,390)],open(S+"/jobs.json","w"))
P
py C:/Users/dariu/Desktop/code-worktrees/_tools/e2b_run.py --batch "$S/jobs.json" > "$S/run.log" 2>&1; find "$S/res" -name "*.txt" | while read f; do echo "== $(basename "$f")"; cut -c1-330 "$f"; done; tail -3 "$S/run.log" | cut -c1-300
