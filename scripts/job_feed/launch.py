"""launch.py (12-30): "Jobs for you" goes to Supabase in one press. NOT RUN YET. Only after Darius said yes to Supabase Pro ($25 a month) and switched the plan.

    py scripts/job_feed/launch.py                 shows the steps and checks what can be checked here; changes nothing
    py scripts/job_feed/launch.py --go            steps 1 to 6. The tab stays OFF for everybody
    py scripts/job_feed/launch.py --open          after the outside check: the database switch on. The page switch (window.ATS_JOB_FEED in account.html) is its own release
    py scripts/job_feed/launch.py --close         the database switch off again: the tab is gone on the next page load, nothing is deleted
    py scripts/job_feed/launch.py --undo          takes the tables and functions back out (migrations/job_feed_undo.sql). Nothing older is touched

Run by the main session, never by a helper: it uses the project's own Supabase token (_tools/atshack_mg.py reads it, nothing is printed).
Every step may be run again. It stops at the first problem and says which step.
"""
import csv, json, os, secrets, shutil, subprocess, sys, urllib.error, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(os.path.dirname(HERE)); TOOLS = os.environ.get("ATSHACK_TOOLS") or os.path.join(os.path.dirname(os.path.dirname(REPO)), "_tools")
REF, GITHUB, JOBS = "jjiizicwjldusuteffnb", "dariusstrongman/resumebuilder", os.path.join(REPO, ".job-feed", "jobs.ndjson")
URL = f"https://{REF}.supabase.co/functions/v1/"
MODE = next((a for a in sys.argv[1:] if a in ("--go", "--open", "--close", "--undo")), "")


def stop(step, why):
    sys.exit(f"STOP at {step}: {why}")


def read(p):
    return open(os.path.join(REPO, p), encoding="utf-8").read()


def sql(step, text):
    from atshack_mg import q
    r = q(text)
    if isinstance(r, dict) and r.get("err"):
        stop(step, r.get("body", "")[:300])
    return r


def token():
    from atshack_mg import sm
    t = sm("selfoperate/atshack/supabase-access-token")
    return next(iter(json.loads(t).values())) if t.startswith("{") else t


def api(method, path, body=None):
    r = urllib.request.Request("https://api.supabase.com/v1/" + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                               headers={"Authorization": "Bearer " + token(), "Content-Type": "application/json", "User-Agent": "job-feed-launch/1"})
    with urllib.request.urlopen(r, timeout=60) as a:
        t = a.read().decode()
        return json.loads(t) if t.strip() else {}


def quoted(v):
    return "'" + str(v).replace("'", "''") + "'"


def here():
    """What can be known without touching anything."""
    ok = True
    for name, good in (("the SQL and its undo are here", os.path.exists(os.path.join(REPO, "migrations/job_feed_undo.sql"))), ("today's job list is made (1_read.py, 2_trim.mjs)", os.path.exists(JOBS) and os.path.getsize(JOBS) > 10**8),
                       ("node, npx and gh are here", all(shutil.which(x) for x in ("node", "npx", "gh"))), ("the rules pass in a local Postgres (test-job-feed.mjs)", MODE == "--go" or subprocess.run(["node", "scripts/test-job-feed.mjs"], cwd=REPO, capture_output=True).returncode == 0)):
        print(("ok    " if good else "NO    ") + name); ok &= bool(good)
    return ok


def go():
    org = api("GET", "projects/" + REF)["organization_id"]; plan = api("GET", "organizations/" + org).get("plan")
    if plan in (None, "free"):
        stop("0 plan", f"the project is on '{plan}'. The list needs Supabase Pro, $25 a month")
    before = sql("0 before", "select pg_database_size(current_database())::bigint as b")[0]["b"]; print("0 plan", plan, "| database now", round(int(before) / 1048576), "MB")
    sql("1 tables", read("migrations/job_feed.sql")); print("1 tables and rules are in, switch off")
    if sql("2 towns", "select count(*)::int as n from public.job_feed_places")[0]["n"] < 60000:
        sql("2 towns", "truncate public.job_feed_places"); rows = list(csv.reader(read("supabase/seed/us_places.csv").splitlines()))[1:]
        for i in range(0, len(rows), 3000):
            sql("2 towns", "insert into public.job_feed_places values " + ",".join(f"({quoted(a)},{quoted(b)},{float(c)},{float(d)},{float(e)})" for a, b, c, d, e in rows[i:i + 3000]))
    print("2 towns are in")
    secret = secrets.token_urlsafe(36); api("POST", f"projects/{REF}/secrets", [{"name": "JOB_FEED_LOAD_SECRET", "value": secret}])
    subprocess.run(["node", "scripts/job_feed_engine.mjs"], cwd=REPO, check=True, stdout=subprocess.DEVNULL)
    env = {**os.environ, "SUPABASE_ACCESS_TOKEN": token()}
    for f in ("job-feed", "job-feed-load"):
        r = subprocess.run([shutil.which("npx"), "--yes", "supabase@2", "functions", "deploy", f, "--project-ref", REF, "--use-api"], cwd=REPO, env=env, capture_output=True, text=True)
        if r.returncode:
            stop("3 functions", r.stderr.replace(env["SUPABASE_ACCESS_TOKEN"], "***")[-400:])
    print("3 both functions are up")
    for n, v in (("JOB_FEED_LOAD_URL", URL + "job-feed-load"), ("JOB_FEED_LOAD_SECRET", secret)):
        if subprocess.run(["gh", "secret", "set", n, "-R", GITHUB], input=v, text=True, capture_output=True).returncode:
            stop("4 daily run", "the GitHub secret " + n + " was not set")
    print("4 the daily run has its key. It starts when the repository variable JOB_FEED is on and .github/workflows/job-feed.yml is on main")
    r = subprocess.run(["node", "scripts/job_feed/3_send.mjs"], cwd=REPO, env={**os.environ, "JOB_FEED_LOAD_URL": URL + "job-feed-load", "JOB_FEED_LOAD_SECRET": secret})
    if r.returncode:
        stop("5 first load", "see the line above. Run --go again: it goes on with what is missing")
    after = sql("6 after", "select pg_database_size(current_database())::bigint as b, (select count(*)::int from public.job_feed_jobs) as n, (select enabled from public.job_feed_settings) as on")[0]
    print("6 jobs in the list", after["n"], "| database now", round(int(after["b"]) / 1048576), "MB of 8192 included | switch", "ON" if after["on"] else "off")
    if int(after["b"]) > 7 * 2**30:
        print("ATTENTION: over 7 GB. Load fewer days (2_trim.mjs --days 21) before opening")
    print("NEXT: the outside check with the QA account, then --open")


def main():
    sys.path.insert(0, TOOLS)
    if MODE == "--open":
        sql("open", "update public.job_feed_settings set enabled = true"); return print("the database switch is on")
    if MODE == "--close":
        sql("close", "update public.job_feed_settings set enabled = false"); return print("the switch is off, nothing was deleted")
    if MODE == "--undo":
        sql("undo", read("migrations/job_feed_undo.sql")); return print("tables and functions of the list are gone; delete the two edge functions in the Supabase dashboard")
    good = here()
    if MODE != "--go":
        print(__doc__.split("\n\n")[1]); sys.exit(0 if good else 1)
    if not good:
        stop("0 here", "see the NO above")
    go()


if __name__ == "__main__":
    main()
