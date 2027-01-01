"""account_delete.py: delete one ATSHack member in all three places. For us only. It prints counts, never an email, a name or an id.

    py account_delete.py                    asks for the account id (or reads it from stdin) and SHOWS what it would delete. Changes nothing
    py account_delete.py --yes              does it, and ends with a check that every place is empty
      --give-up-credits     go on although a 10-pack of theirs still has credits (the credits are gone, the code stops working)
      --with-subscription   go on although a subscription is still running. Only when Stripe will not charge again: cancel it there first
      --real                needed for every account that is not a throwaway test member (@example.com). It then also asks for the address the request came
                            from. Answer that mailbox first and wait for a reply: signing up proves no address here, and an id alone could be a stranger's.
                            Only an address proven like this finds the orders, packs and leads that hang on the email

Order, and why it can be started again after any failure:
  1 lock      the sign-in stops working, so nobody writes while we delete, and everything that speaks against it is asked again. The account is still there
  2 apply     answers, applications, resumes and pictures on the apply server
  3 jobs      the job search, its scores and today's numbers on the job server
  4 files     saved resumes, order files, picture
  5 rows      what hangs on the email and not on the sign-in: orders, packs, leads. Only when 4 is empty: order files are found through their order
  6 sign-in   last, and only when 4 and 5 are empty: it takes resumes, letters, jobs, the subscription and the profile with it
  7 again     both servers remember a sign-in for up to a minute: wait, delete there once more, then count every place
Every step may run twice. Start it again with the same id until it ends with EMPTY. With the sign-in already gone it still does 2, 3, 4 and 7.

What stays: the payment record (Stripe's number, status, date, email), about 12 months, as privacy.html says. The subscription row goes with the sign-in,
so that record is only at Stripe. The list that stops a second application to the same job goes too: tell the person. Not reached from here: the developer API's own account, Stripe, emails that were sent, run logs (about 3 days) and
Supabase's own backups. When the application mailbox (mailbox.mjs) goes live, its database has to be added to apply_person.js, which stops until then.
A button for people themselves would need: the same steps as a job on our server that starts itself again, and a fresh sign-in plus an email link before it starts.
It would also need rules for a running subscription (cancel it in Stripe first) and for credits. That is Darius's decision; nothing of it is built.
Exit: 0 empty (or shown), 1 something failed or is left, 2 refused, nothing was changed.
"""
import json, os, re, subprocess, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
TOOLS = Path(os.environ.get("ATSHACK_TOOLS") or HERE.parents[3] / "_tools")   # our keys and the server's address live there, never in this public repo
UUID = re.compile(r"[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}")
WAIT = 65
# every table of ours, and every column of an order. A new one stops the tool until somebody has decided whether there is a person in it
KNOWN = set("""applications atshack_order_pages atshack_report_limits builder_unlocks career_outlooks grader_leads profiles resumego_packs resumego_sessions resumes own_resumes did_this star_sessions
    subscriptions usage_log star_questions atshack_kept_files atshack_rate_hits atshack_paid_orders
    atshack_alerts atshack_left_notes atshack_order_counts atshack_path_counts n8n_timings autopilot_key""".split())     # the last line: counts and notes without a person
ORDER = set("""id stripe_session_id user_email resume_text job_posting include_cover_letter resume_result cover_letter_result status user_id created_at recovery_sent_at renderer
    email_failed_at paid_at first_touch credit_pack_id page_pref job_id""".split())
TEST = "@example.com"
ENDED = "('canceled','incomplete_expired')"


class Stop(Exception):
    """Refused: nothing was changed."""


class Failed(Exception):
    """A step did not work. The words never hold what a server said: that can have an email in it."""


def lit(text):
    return "'" + str(text).replace("'", "''") + "'"


class Places:
    """The real three places. The test puts its own in front of the parts it wants to break."""
    def __init__(self):
        sys.path[:0] = [str(TOOLS), str(TOOLS / "n8n_v2")]      # the tools name the AWS sign-in themselves
        import functools, atshack_mg, fulfil_check, oracle_feed
        atshack_mg.sm = functools.lru_cache(None)(atshack_mg.sm)     # each key is fetched once
        self.q, self.req, self.supa, self.host, self.key = atshack_mg.q, fulfil_check.req, fulfil_check.SUPA, oracle_feed.HOST, oracle_feed.KEY
        key = fulfil_check.sb_key(); self.head = {"apikey": key, "Authorization": "Bearer " + key}

    def sql(self, text):
        for wait in (10, 20, 30, 30, 0):      # "too many questions a minute": it did nothing, so asking again is safe
            try: r = self.q(text)
            except Exception: raise Failed("Supabase did not answer") from None
            if not (isinstance(r, dict) and r.get("err") == 429): break
            time.sleep(wait)
        if not isinstance(r, list): raise Failed("Supabase refused a question (%s)" % (r.get("err") if isinstance(r, dict) else "?"))
        return r

    def admin(self, method, path, body=None):
        try: code, text = self.req(method, self.supa + path, self.head, body)
        except Exception: raise Failed("Supabase did not answer") from None
        if code not in (200, 204, 404): raise Failed("Supabase said %s" % code)
        return code, text

    def ssh(self, command, data):
        try:
            p = subprocess.run(["ssh", "-o", "BatchMode=yes", "-o", "ConnectTimeout=15", "-i", self.key, self.host, command],
                               input=data.encode(), capture_output=True, timeout=120, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        except Exception: raise Failed("no answer") from None
        if p.returncode: raise Failed("it said no (%d)" % p.returncode)
        try: return json.loads(p.stdout.decode().strip().splitlines()[-1])
        except Exception: raise Failed("an answer nobody can read") from None

    # the job server: every table with a user_id, found by itself. One transaction
    def jobs(self, uid, delete):
        loop = """do $do$ declare t record; n bigint; all_n jsonb := '{}'; begin
          for t in select c.table_name from information_schema.columns c join information_schema.tables b using (table_schema, table_name)
                   where c.table_schema = 'public' and c.column_name = 'user_id' and c.data_type = 'uuid' and b.table_type = 'BASE TABLE' loop
            %s execute format('select count(*) from public.%%I where user_id = $1', t.table_name) into n using %s::uuid; all_n := all_n || jsonb_build_object(t.table_name, n);
          end loop; if all_n = '{}' then raise 'no tables'; end if; perform set_config('gone.n', all_n::text, false); end $do$;
          select current_setting('gone.n');""" % ("execute format('delete from public.%%I where user_id = $1', t.table_name) using %s::uuid;" % lit(uid) if delete else "", lit(uid))
        return self.ssh("sudo /opt/job-feed/ctl.sh sql feed -At", "begin;\n%s\ncommit;\n" % loop)

    # the apply server, with "now": what is going on there this minute. Its own "delete me", so an open application is stopped too, then a count from its own database
    def apply(self, uid, delete):
        script = (HERE / "apply_person.js").read_text(encoding="utf-8").replace('"@PERSON@"', json.dumps(uid)).replace('"@DELETE@"', json.dumps(bool(delete)))
        return self.ssh("sudo docker exec -i apply-dash node --no-warnings -", script)

    def api_accounts(self, mail):
        code = "import sqlite3,sys,json;d=sqlite3.connect('file:/srv/atshack-api/data/atshack_api.db?mode=ro',uri=True);print(json.dumps({'n':d.execute('select count(*) from keys where lower(email)=?',(sys.stdin.read().strip(),)).fetchone()[0]}))"
        return self.ssh('sudo python3 -c "%s"' % code, mail)["n"]

    def stripe(self, path):      # reads only
        import urllib.request, atshack_mg
        try:
            raw = atshack_mg.sm("selfoperate/atshack/stripe-live-secret")
            if raw.startswith("{"): raw = next(v for v in json.loads(raw).values() if isinstance(v, str) and v.startswith(("sk_", "rk_")))
            return json.load(urllib.request.urlopen(urllib.request.Request("https://api.stripe.com/v1/" + path, headers={"Authorization": "Bearer " + raw}), timeout=30))
        except Exception: raise Failed("Stripe did not answer") from None

    def open_checkouts(self, uid, mail):
        """Checkouts of the last day that this person could still pay: orders, packs and Pro."""
        n, after = 0, ""
        for _ in range(50):
            page = self.stripe("checkout/sessions?limit=100&status=open&created[gte]=%d%s" % (time.time() - 25 * 3600, after))
            n += sum(uid in json.dumps(s).lower() or bool(mail) and mail in json.dumps(s).lower() for s in page["data"])
            if not page["has_more"]: return n
            after = "&starting_after=" + page["data"][-1]["id"]
        raise Failed("Stripe has more open checkouts than this tool reads")

    def stripe_says(self, sub):
        """'over' or 'ends' (no more charges) or 'runs'."""
        s = self.stripe("subscriptions/" + sub)
        return "over" if s["status"] in ("canceled", "incomplete_expired") else "ends" if s.get("cancel_at_period_end") or s.get("cancel_at") else "runs"


class Delete:
    def __init__(self, places, uid, say=print, asked=""):      # asked: the address the request came from
        self.p, self.uid, self.say, self.user, self.asked = places, uid, say, None, asked.strip().lower()

    # ---- who, and what is there
    def look(self):
        p, uid = self.p, self.uid
        new = {r["t"] for r in p.sql("select table_name t from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'")} - KNOWN
        new |= {"resumego_sessions." + r["c"] for r in p.sql("select column_name c from information_schema.columns where table_schema = 'public' and table_name = 'resumego_sessions'") if r["c"] not in ORDER}
        if new: raise Stop("the database has something this tool does not know: %s. Decide what happens to it first" % ", ".join(sorted(new)))
        got = p.sql("select email, coalesce(banned_until > now(), false) locked from auth.users where id = %s" % lit(uid))
        self.user = got[0] if got else None
        mail = (self.user or {}).get("email") or ""
        self.test = mail.lower().endswith(TEST)
        # Supabase confirms every new sign-up by itself, so the account's address proves nothing. Until it is proven, only what hangs on the sign-in is theirs
        self.proven = bool(mail) and (self.test or self.asked == mail.lower()); self.mail = lit(mail.lower()) if self.proven else "null::text"
        own = "(user_id = %s or (user_id is null and lower(user_email) = %s))" % (lit(uid), self.mail)
        self.orders, self.packs = "(select * from resumego_sessions where %s) o" % own, "resumego_packs where %s" % own
        # money moved: the record stays, without the resume, the posting and the result
        self.paid = "coalesce(o.stripe_session_id ~ '^(cs_|REFUND)' and (coalesce(o.status, '') in ('complete', 'failed') or o.paid_at is not null or exists (select 1 from atshack_paid_orders a where a.stripe_session_id = o.stripe_session_id)), false)"
        return self

    def counts(self):
        uid, mail = lit(self.uid), self.mail
        own = [r["t"] for r in self.p.sql("select table_name t from information_schema.tables where table_schema = 'public' and table_name in ('own_resumes', 'did_this')")]      # migrations/own_resumes.sql and did_this.sql may not be live yet
        cascade = ["resumes", "applications", "subscriptions", "profiles", "usage_log", "star_sessions", "career_outlooks"] + own
        parts = {"sign-in": "select count(*) from auth.users where id = %s" % uid, **{t: "select count(*) from %s where %s = %s" % (t, "id" if t == "profiles" else "user_id", uid) for t in cascade}}
        parts["career_outlooks"] = "select count(*) from career_outlooks where user_id = %s or (user_id is null and lower(email) = %s)" % (uid, mail)
        parts["orders to delete"] = "select count(*) from %s where not %s" % (self.orders, self.paid)
        parts["paid orders to empty"] = """select count(*) from %s where %s and (o.user_id is not null or coalesce(o.resume_text, o.job_posting, o.resume_result, o.cover_letter_result) is not null or o.first_touch is not null or o.job_id is not null)""" % (self.orders, self.paid)
        parts["order pages"] = "select count(*) from atshack_order_pages where order_id in (select o.id from %s)" % self.orders
        parts["leads"] = "select (select count(*) from grader_leads where lower(email) = %s) + (select count(*) from atshack_report_limits where lower(email) = %s)" % (mail, mail)
        parts["limits"] = "select count(*) from atshack_rate_hits where key = %s or lower(key) = %s" % (uid, mail)
        parts["credits"] = "select coalesce(sum(uses_remaining), 0) from %s" % self.packs
        parts["free packs"] = "select count(*) from %s and coalesce(stripe_session_id, '') !~ '^cs_'" % self.packs
        parts["files"] = "select count(*) from (%s) f" % self.files_sql()
        row = self.p.sql("select " + ", ".join('(%s)::int as "%s"' % (v, k) for k, v in parts.items()))[0]
        return {k: int(row[k]) for k in parts}

    def files_sql(self):
        return ("select bucket_id b, name n from storage.objects where (bucket_id = 'saved-resumes' and split_part(name, '/', 1) = {u}) or (bucket_id = 'avatars' and (split_part(name, '/', 1) = {u} or split_part(name, '.', 1) = {u}))"
                " or (bucket_id = 'order-files' and split_part(name, '/', 1) in (select o.id::text from {o}))").format(u=lit(self.uid), o=self.orders)

    def refuse(self, flags, applies=None):
        """Everything that speaks against it, all at once. Asked again right before the first change."""
        p, uid, no = self.p, lit(self.uid), []
        now = (applies or {}).get("now", {})
        if now.get("sending"): no.append("an application of theirs is being sent right now. Try again in a few minutes")
        if now.get("page"): no.append("a company's page is open for them, maybe after their own press on Submit. Ask them to finish or close it first")
        if now.get("others"): no.append("the apply server is working on somebody's application. Try again when it is quiet")
        if not now.get("both") and any(n for k, n in (applies or {}).items() if k.startswith("beside ")): no.append("the apply server has rows of theirs in its second queue, which its own delete does not reach yet. Have them cleared there first")
        if not self.user: return no
        if not self.test and "--real" not in flags: no.append("this is a real account. Add --real when the person asked for it")
        elif not self.proven: no.append("the request did not come from this account's address. Is it the right id?")
        subs = p.sql("select stripe_subscription_id s from subscriptions where user_id = %s and (status not in %s or stripe_subscription_id is not null)" % (uid, ENDED))
        running = p.sql("select count(*) n from subscriptions where user_id = %s and status not in %s" % (uid, ENDED))[0]["n"]
        stripe = [p.stripe_says(s["s"]) for s in subs if s["s"]]
        if "runs" in stripe: no.append("the subscription is still running and Stripe would go on charging. Cancel it in Stripe first; no flag skips this")
        elif (int(running) or "ends" in stripe) and "--with-subscription" not in flags: no.append("a subscription is still running. Add --with-subscription when they give up the rest of it")
        left = p.sql("select coalesce(sum(uses_remaining), 0) n from %s" % self.packs)[0]["n"]
        if int(left) and "--give-up-credits" not in flags: no.append("a pack still has %s credits. Add --give-up-credits when they give them up" % left)
        if p.open_checkouts(self.uid, self.user["email"].lower()): no.append("a checkout is open at Stripe and can still be paid. Expire it there, or try again tomorrow")
        busy = p.sql("""select count(*) n from %s where (o.stripe_session_id like 'cs\\_%%' and o.status is distinct from 'complete' and o.created_at > now() - interval '25 hours')
            or (o.status is distinct from 'complete' and o.status is distinct from 'failed' and o.paid_at is not null) or (o.stripe_session_id !~ '^cs_' and o.created_at > now() - interval '15 minutes')
            or exists (select 1 from atshack_paid_orders a where a.stripe_session_id = o.stripe_session_id and a.delivered_at is null)""" % self.orders)[0]["n"]
        if int(busy): no.append("an order is open, or being made (%s). A checkout can be paid for 24 hours: try again tomorrow" % busy)
        return no

    # ---- the steps
    def lock(self, flags):
        if not self.user: return
        mine = not self.user["locked"]      # a lock from an earlier run stays: part of the account may be gone already
        try:
            self.p.admin("PUT", "/auth/v1/admin/users/" + self.uid, {"ban_duration": "876000h"})
            self.p.sql("delete from auth.sessions where user_id = %s returning 1 as n" % lit(self.uid))
            no = self.refuse(flags, self.p.apply(self.uid, False))     # something may have started since the first look
        except Failed as e: raise Failed("%s. %s" % (e, self.unlock() if mine else "The sign-in is still locked from an earlier run")) from None
        if no: raise Stop("%s. %s" % (". ".join(no), self.unlock() if mine else "The sign-in is still locked from an earlier run"))

    def unlock(self):
        try: self.p.admin("PUT", "/auth/v1/admin/users/" + self.uid, {"ban_duration": "none"}); return "The sign-in works again"
        except Failed: return "THE SIGN-IN IS STILL LOCKED: start the same command again soon"

    def files(self):
        for _ in range(50):
            some = self.p.sql(self.files_sql() + " limit 100")
            if not some: return
            for bucket in {f["b"] for f in some}: self.p.admin("DELETE", "/storage/v1/object/" + bucket, {"prefixes": [f["n"] for f in some if f["b"] == bucket]})
        raise Failed("files are still there")

    def rows(self):
        if not self.user: return
        if self.counts()["files"]: raise Failed("not touched, because files are still there and only the orders lead to them")
        uid, mail, ids = lit(self.uid), self.mail, "(select o.id from %s)" % self.orders
        self.p.sql("begin; delete from atshack_order_pages where order_id in {ids}; delete from resumego_sessions r using {orders} where r.id = o.id and not {paid};"
                   " update resumego_sessions r set resume_text = null, job_posting = null, resume_result = null, cover_letter_result = null, first_touch = null, job_id = null, user_id = null, user_email = coalesce(r.user_email, nullif({mail}, '')) from {orders} where r.id = o.id and {paid};"
                   " update {packs_set}; delete from {packs} and coalesce(stripe_session_id, '') !~ '^cs_';"
                   " delete from grader_leads where lower(email) = {mail}; delete from atshack_report_limits where lower(email) = {mail}; delete from atshack_rate_hits where key = {uid} or lower(key) = {mail};"
                   " delete from career_outlooks where user_id = {uid} or (user_id is null and lower(email) = {mail}); commit; select 1 as n".format(
                       ids=ids, orders=self.orders, paid=self.paid, packs=self.packs, packs_set=self.packs.replace("resumego_packs where", "resumego_packs set uses_remaining = 0 where"), mail=mail, uid=uid))

    def sign_in(self):
        if not self.user: return
        left = {k: v for k, v in self.counts().items() if v and k in ("files", "orders to delete", "paid orders to empty", "order pages", "leads", "credits", "free packs")}
        if left: raise Failed("not deleted, because this is still there: %s" % words(left))   # the email is the only way to find these again
        self.p.admin("DELETE", "/auth/v1/admin/users/" + self.uid)

    def run(self, flags):
        say, p, uid = self.say, self.p, self.uid
        self.look()
        here, jobs, applies = self.counts(), p.jobs(uid, False), p.apply(uid, False)
        now = {"now": applies.pop("now", {})}
        if not self.user and not sum(here.values()) and not sum(jobs.values()) and not sum(applies.values()):
            say("Nothing here has this id: no sign-in, no files, nothing on either server. A typo, or already deleted."); return 0 if "--yes" in flags else 2
        say("Would delete:" if "--yes" not in flags else "Deletes:")
        for name, n in (("sign-in, database and files", here), ("job server", jobs), ("apply server", applies)): say("  %s: %s" % (name, words(n)))
        if self.user:
            say("  stays: %s payment records with the email, about 12 months" % p.sql("select (select count(*) from %s where %s) + (select count(*) from %s and stripe_session_id ~ '^cs_') n" % (self.orders, self.paid, self.packs))[0]["n"])
            if not self.proven:
                mine, self.mail = self.mail, lit(self.user["email"].lower())
                n = p.sql("select (select count(*) from resumego_sessions where user_id is null and lower(user_email) = {m}) + (select count(*) from resumego_packs where user_id is null and lower(user_email) = {m}) + (select count(*) from grader_leads where lower(email) = {m}) n".format(m=self.mail))[0]["n"]; self.mail = mine
                say("  left alone: %s orders, packs and leads under the same email. The address is not proven" % n)
            elif p.api_accounts(self.user["email"].lower()): say("  NOT REACHED: this email also has a developer API account. It has to be closed there")
        no = self.refuse(flags, {**applies, **now})
        for each in no: say("REFUSED: " + each)
        if no: return 2
        if "--yes" not in flags: say("Nothing was changed. Add --yes to do it."); return 0
        bad = 0
        try: self.lock(flags); say("done    lock the sign-in")
        except Failed as e: say("FAILED  lock the sign-in: %s. Nothing is deleted. Start the same command again." % e); return 1
        for name, step in (("apply server", lambda: p.apply(uid, True)), ("job server", lambda: p.jobs(uid, True)), ("files", self.files), ("orders, packs, leads", self.rows)):
            try: step(); say("done    " + name)
            except Failed as e: bad += 1; say("FAILED  %s: %s" % (name, e))
        if bad: say("The sign-in is locked but not deleted, so nothing is lost. Start the same command again."); return 1
        try: self.sign_in(); say("done    sign-in")
        except Failed as e: say("FAILED  sign-in: %s. Start the same command again." % e); return 1
        say("waiting %d seconds: the servers forget the sign-in" % WAIT); time.sleep(WAIT)
        for name, step in (("apply server", lambda: p.apply(uid, True)), ("job server", lambda: p.jobs(uid, True)), ("files", self.files)):
            try: step()
            except Failed as e: say("FAILED  %s, second time: %s" % (name, e)); bad += 1
        for name, count in (("sign-in, database and files", self.counts), ("job server", lambda: p.jobs(uid, False)), ("apply server", lambda: p.apply(uid, False))):
            try: left = {k: v for k, v in count().items() if v and k != "now"}
            except Failed as e: left = {"no answer": 1}
            bad += bool(left); say("%s  %s%s" % ("LEFT " if left else "empty", name, ": " + words(left) if left else ""))
        say("EMPTY: all three places. An open tab could still add a profile picture for up to an hour; the same command later clears that too" if not bad else "NOT DONE. Start the same command again."); return 1 if bad else 0


def words(n):
    return ", ".join("%s %s" % (k, v) for k, v in n.items() if v) or "nothing"


def main(argv):
    if set(argv) - {"--yes", "--give-up-credits", "--with-subscription", "--real"}: print(__doc__); return 2     # an id in the command would stay in the shell's history
    import getpass
    uid = (getpass.getpass("account id (not shown): ") if sys.stdin.isatty() else sys.stdin.readline()).strip().lower()
    if not UUID.fullmatch(uid): print("REFUSED: that is not an account id"); return 2
    asked = ""
    if "--real" in argv: asked = getpass.getpass("the address the request came from (not shown): ") if sys.stdin.isatty() else sys.stdin.readline()
    try: return Delete(Places(), uid, asked=asked).run(argv)
    except Stop as e: print("REFUSED: %s" % e); return 2
    except Failed as e: print("FAILED: %s. Start the same command again." % e); return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
