"""test_live.py: account_delete.py against the real three places, with two throwaway members made here (@example.com, no email goes out). One is deleted, with a
break in the middle and another at the end; the other has the same things and must keep every one of them. Then it goes too, and nothing is left.
    py test_live.py               leaves the apply server alone (that part: node test_apply.mjs). --with-apply takes it in, only in practice mode
"""
import json, secrets, sys, uuid
# a plan row with a Stripe id is dated before 12-12: the live Pro mail job leaves those out, or it asks Stripe and Darius gets an alarm (12-30)
import account_delete as A
bad, said = [], []
NO_APPLY = "--with-apply" not in sys.argv     # the apply server may be in real mode: ask its owner first. Without the flag no member gets the apply mark and nothing goes there


class Places(A.Places):
    practice = 0
    broken, says, jobs_calls, files_broken, checkouts, on_lock = None, "over", 0, False, 0, None
    def admin(self, method, path, body=None):
        if self.files_broken and "/storage/" in path: raise A.Failed("broken on purpose")
        r = super().admin(method, path, body)
        if self.on_lock and body == {"ban_duration": "876000h"}: self.on_lock()
        return r
    def open_checkouts(self, uid, mail): return self.checkouts
    def jobs(self, uid, delete):
        if delete:
            self.jobs_calls += 1
            if self.broken == self.jobs_calls: raise A.Failed("broken on purpose")
        return super().jobs(uid, delete)
    sending = 0
    def apply(self, uid, delete): return {"beside jobs": self.practice, "now": {"sending": self.sending}} if NO_APPLY else super().apply(uid, delete)
    def stripe_says(self, sub):
        if self.says == "silent": raise A.Failed("Stripe did not answer")
        return self.says


def check(name, good, seen=""):
    print("ok  " if good else "FAIL", name, "" if good else str(seen)[:400], flush=True); good or bad.append(name)


def run(p, uid, *flags, asked=""):
    said.clear()
    try: code = A.Delete(p, uid, lambda t: said.append(str(t)), asked).run(list(flags))
    except A.Stop as e: code = 2; said.append("REFUSED: %s" % e)
    return code, "\n".join(said)


def member(p):
    mail, pw = "gone.%s@example.com" % secrets.token_hex(6), "Chk-%s-xY9!" % secrets.token_hex(6)
    uid = json.loads(p.req("POST", p.supa + "/auth/v1/admin/users", p.head, {"email": mail, "password": pw, "email_confirm": True, "app_metadata": {"job_feed": True, **({} if NO_APPLY else {"apply": True})}})[1])["id"]
    return {"id": uid, "mail": mail, "pw": pw, "orders": [str(uuid.uuid4()) for _ in range(4)], "code": "TEST" + secrets.token_hex(4).upper(), "tag": secrets.token_hex(8)}


def token(p, m):
    return json.loads(p.req("POST", p.supa + "/auth/v1/token?grant_type=password", p.head, {"email": m["mail"], "password": m["pw"]})[1]).get("access_token")


def fill(p, m):
    u, e, o, L = A.lit(m["id"]), A.lit(m["mail"].upper()), m["orders"], A.lit
    p.sql("""begin; insert into resumes (user_id, title, tailored_resume_text) values ({u}, 'Test', 'Invented person');
      insert into applications (user_id, company, role, status) values ({u}, 'Northgate Home', 'Store Manager', 'applied');
      insert into subscriptions (user_id, plan, status) values ({u}, 'pro_monthly', 'active');
      insert into resumego_sessions (id, stripe_session_id, user_email, resume_text, resume_result, status, user_id, created_at, recovery_sent_at) values
        ('{a}', 'cs_test_gone{t}', {e}, 'Invented', 'Invented', 'complete', {u}, now() - interval '10 days', now()), ('{b}', 'cs_test_open{t}', {e}, 'Invented', null, 'pending', null, now() - interval '10 days', now()),
        ('{c}', 'PROMO:GONE{t}', {e}, null, 'Invented', 'complete', {u}, now() - interval '10 days', now()),
        ('{d}', 'cs_test_null{t}', {e}, 'Invented', null, null, null, now() - interval '10 days', now());
      insert into atshack_order_pages (order_id, token_hash, number, kind, resume_text, letter_status, files, started_at, expires_at) values ('{a}', '{h}', 'TEST', 'tailor', 'Invented', 'none', '{{}}', now(), now() + interval '1 day');
      insert into resumego_packs (code, uses_remaining, uses_total, user_email, stripe_session_id, user_id) values ('{code}', 7, 10, {e}, 'cs_test_pack{t}', {u});
      insert into grader_leads (email, score, unsubscribed, drip_count) values ({e}, 50, true, 99); commit; select 1 as n""".format(u=u, e=e, a=o[0], b=o[1], c=o[2], d=o[3], t=m["tag"], h=m["tag"] * 4, code=m["code"]))
    for bucket, name in (("saved-resumes", "%s/%s/resume.pdf" % (m["id"], o[0])), ("order-files", o[0] + "/resume.pdf")):
        import urllib.request
        urllib.request.urlopen(urllib.request.Request(p.supa + "/storage/v1/object/%s/%s" % (bucket, name), data=b"%PDF-1.4 test", method="POST", headers={**p.head, "Content-Type": "application/pdf"}), timeout=30)
    p.ssh("sudo /opt/job-feed/ctl.sh sql feed -At", "begin; insert into job_feed_prefs (user_id, title) values ({u}, 'store manager'); insert into job_feed_seen_people values ({u}); commit; select 1;".format(u=u))
    if not NO_APPLY:
        t = token(p, m); code, text = p.req("PUT", "https://api.atshack.com/apply/answers", {"Authorization": "Bearer " + t, "Origin": "https://www.atshack.com"}, {"answers": [{"ask": "When can you start?", "answer": "In two weeks"}]})
        print("     answers on the apply server:", code)


def everything(p, uid):
    d = A.Delete(p, uid, lambda t: None).look(); x = p.apply(uid, False); x.pop("now"); return {"db": d.counts(), "jobs": p.jobs(uid, False), "apply": x}


def main():
    p = Places(); a = b = None
    try:
        a, b = member(p), member(p); fill(p, a); fill(p, b); before = everything(p, b["id"]); start = everything(p, a["id"])
        print("     ", start)
        check("the test member has something in every place", all(start["db"][k] for k in ("sign-in", "resumes", "applications", "subscriptions", "orders to delete", "paid orders to empty", "order pages", "leads", "credits", "files"))
              and sum(start["jobs"].values()) == 2 and (NO_APPLY or sum(start["apply"].values()) >= 1), start)
        open_door = token(p, a); check("the sign-in works", open_door)

        code, text = run(p, a["id"]); check("shown first; refused for the subscription and the credits, both at once", code == 2 and "subscription is still running" in text and "7 credits" in text, text)
        check("no personal data in the words", a["mail"] not in text and a["id"] not in text and "example" not in text, text)
        code, text = run(p, a["id"], "--yes", "--give-up-credits"); check("--yes with a running subscription: refused", code == 2 and "subscription" in text, text)
        code, text = run(p, a["id"], "--yes", "--with-subscription"); check("--yes with credits: refused", code == 2 and "credits" in text, text)
        A.TEST = "@nobody.invalid"; f = ("--with-subscription", "--give-up-credits", "--yes")
        code, text = run(p, a["id"], *f); check("a real account needs --real; its email counts for nothing yet", code == 2 and "real account" in text and "left alone: 3 orders" in text, text)
        code, text = run(p, a["id"], *f, "--real", asked=b["mail"]); check("asked from another address: refused", code == 2 and "right id" in text, text)
        d = A.Delete(p, a["id"], lambda t: None, " " + a["mail"].upper() + " ").look(); check("asked from its own address: nothing against it", d.proven and d.refuse(["--real", *f]) == [], d.refuse(["--real", *f])); A.TEST = "@example.com"
        p.sql("insert into career_outlooks (user_id, email, intake, outlook, plan, plan_status, status_token, checkin_cadence, checkins_sent) values (%s, %s, '{}', '{}', '{}', '{}', '%s', 'none', 0) returning 1 n" % (A.lit(b["id"]), A.lit(a["mail"]), b["tag"])); before = everything(p, b["id"])
        p.checkouts = 1; code, text = run(p, a["id"], *f); check("an open checkout at Stripe: refused", code == 2 and "open at Stripe" in text, text); p.checkouts = 0
        p.on_lock = lambda: setattr(p, "sending", 1); code, text = run(p, a["id"], *f); check("an application starts while it locks: refused, and the sign-in works again", code == 2 and "works again" in text and everything(p, a["id"]) | {"apply": 0} == start | {"apply": 0} and token(p, a), text); p.on_lock, p.sending = None, 0
        p.sql("update subscriptions set stripe_subscription_id = 'sub_test%s', created_at = '2026-12-01' where user_id = %s returning 1 n" % (a["tag"], A.lit(a["id"]))); p.says = "runs"
        code, text = run(p, a["id"], "--yes", "--with-subscription", "--give-up-credits"); check("Stripe would go on charging: no flag helps", code == 2 and "go on charging" in text, text); p.says = "ends"
        p.practice = 1; code, text = run(p, a["id"], *f); check("rows in the second queue its delete cannot reach: refused before anything goes", code == 2 and "second queue" in text, text); p.practice = 0
        def lost(): raise A.Failed("Supabase did not answer")
        p.on_lock = lost; code, text = run(p, a["id"], *f); check("the lock itself is set but its answer gets lost: the sign-in works again", code == 1 and "works again" in text and token(p, a), text)
        p.on_lock = lambda: setattr(p, "says", "silent"); code, text = run(p, a["id"], *f); check("Stripe is silent after the lock: it says so, and the sign-in works again", code == 1 and "works again" in text and token(p, a), text); p.on_lock, p.says = None, "ends"
        p.sql("update resumego_sessions set created_at = now() where id = '%s' returning 1 n" % a["orders"][1])
        code, text = run(p, a["id"], "--yes", "--with-subscription", "--give-up-credits"); check("an open checkout: refused", code == 2 and "order is open" in text, text)
        p.sql("update resumego_sessions set created_at = now() - interval '10 days' where id = '%s' returning 1 n" % a["orders"][1])
        check("after all refusals everything is still there", everything(p, a["id"]) == start, everything(p, a["id"]))
        p.sending = 1; code, text = run(p, a["id"], "--yes", "--with-subscription", "--give-up-credits"); check("an application on its way out: refused", code == 2 and "being sent right now" in text, text); p.sending = 0
        code, text = run(p, a["id"], "--with-subscription", "--give-up-credits"); check("without --yes: shown, nothing changed", code == 0 and "Nothing was changed" in text and everything(p, a["id"]) == start, text)

        go = ("--yes", "--with-subscription", "--give-up-credits"); p.jobs_calls, p.broken = 0, None; p.files_broken = True
        code, text = run(p, a["id"], *go); left = everything(p, a["id"])["db"]; check("files break: the orders that lead to them stay", code == 1 and "FAILED  files" in text and left["files"] == 2 and left["orders to delete"] == 3 and left["paid orders to empty"] == 1, (text, left)); p.files_broken = False; p.jobs_calls, p.broken = 0, 1
        code, text = run(p, a["id"], *go); left = everything(p, a["id"]); check("job server breaks: it says so, and the sign-in is kept", code == 1 and "FAILED  job server" in text and left["db"]["sign-in"] == 1 and sum(left["jobs"].values()) >= 0, text)
        check("but nobody can sign in, and an old sign-in is worth nothing", not token(p, a) and p.req("GET", p.supa + "/auth/v1/user", {**p.head, "Authorization": "Bearer " + open_door})[0] in (401, 403))
        p.jobs_calls, p.broken = 0, 2
        code, text = run(p, a["id"], *go); check("again; now it breaks after the sign-in is gone", code == 1 and "done    sign-in" in text and "NOT DONE" in text, text)
        p.broken = None; p.ssh("sudo /opt/job-feed/ctl.sh sql feed -At", "insert into job_feed_seen_people values (%s) on conflict do nothing; select 1;" % A.lit(a["id"]))
        code, text = run(p, a["id"], *go); check("third time, without a sign-in: EMPTY", code == 0 and "EMPTY" in text, text); print("\n".join("     | " + l for l in said))
        code, text = run(p, a["id"], *go); check("once more: nothing here, no harm", code == 0 and "Nothing here" in text, text)

        kept = p.sql("select status, user_email is not null mail, user_id, resume_text, resume_result from resumego_sessions where id in (%s)" % ",".join(A.lit(o) for o in a["orders"]))
        check("the payment record stays, empty", kept == [{"status": "complete", "mail": True, "user_id": None, "resume_text": None, "resume_result": None}], kept)
        check("the code is worth nothing", p.sql("select uses_remaining n from resumego_packs where code = %s" % A.lit(a["code"])) == [{"n": 0}])
        check("the other member lost nothing", everything(p, b["id"]) == before, everything(p, b["id"]))
        code, text = run(p, b["id"], *go); check("the other one in one go", code == 0 and "EMPTY" in text, text)
    finally:
        for m in (a, b):
            if not m: continue
            ids = ",".join(A.lit(o) for o in m["orders"]); d = A.Delete(p, m["id"], lambda t: None).look(); d.files()
            p.sql("begin; delete from atshack_order_pages where order_id in (%s); delete from resumego_sessions where id in (%s); delete from resumego_packs where code = %s; delete from grader_leads where lower(email) = %s; delete from career_outlooks where lower(email) = %s; commit; select 1 n" % (ids, ids, A.lit(m["code"]), A.lit(m["mail"]), A.lit(m["mail"])))
            p.admin("DELETE", "/auth/v1/admin/users/" + m["id"]); p.broken = None; A.Places.jobs(p, m["id"], True); p.apply(m["id"], True)
            left = everything(p, m["id"]); check("nothing of the test is left", not any(sum(x.values()) for x in left.values()), left)
    print("RESULT", "FAIL " + "; ".join(bad) if bad else "ALL PASS"); return bool(bad)


if __name__ == "__main__":
    sys.exit(main())
