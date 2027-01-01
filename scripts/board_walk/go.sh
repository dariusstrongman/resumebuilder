# go.sh modes...   uploads the site, one sandbox per mode and width
S="$(cd "$(dirname "$0")" && pwd -W)"; W=C:/Users/dariu/Desktop/code-worktrees/resumebuilder/board-look-0101
rm -rf "$S/up"; mkdir -p "$S/up/tests"; cp -r $W/assets $W/scripts $W/server $W/*.js $W/account*.html $W/favicon.svg "$S/up/"; cp -r $W/tests/papers "$S/up/tests/"; rm -rf "$S/up/assets/data" "$S/up/assets/v2"; cp "$S/walk.py" "$S/up/walk.py"
py - "$S" "$@" <<'P'
import sys,json
S=sys.argv[1]; json.dump([{"name":f"{m}-{w}","up":S+"/up","cmd":f"python3 walk.py {m} {w}","get":["out"],"out":f"{S}/res/{m}-{w}","timeout":400} for m in sys.argv[2:] for w in (1440,390)],open(S+"/jobs.json","w"))
P
rm -rf "$S/res"; py C:/Users/dariu/Desktop/code-worktrees/_tools/e2b_run.py --batch "$S/jobs.json" > "$S/run.log" 2>&1; find "$S/res" -name "*.txt" | while read f; do echo "== $f" | sed "s#$S##"; cut -c1-420 "$f"; done; tail -4 "$S/run.log" | cut -c1-300
