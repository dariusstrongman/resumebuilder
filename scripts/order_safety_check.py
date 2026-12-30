"""order_safety_check.py (12-29): what a customer may never meet around an order. Everything is mocked, invented people only.

  py scripts/order_safety_check.py [--root DIR] [--engines chromium,webkit] [--widths 390,1440] [--only refresh,extras,...]
refresh   a refresh in the middle of something never brings back a dead button, "Loading" or an old error
extras    paper.js, file-names.js, gap-report.js or fail.js missing: the paid order is asked for, the files are there, code orders go out
offline   offline after the order left: never "Nothing was sent", and Check again is there
files     the download buttons do not wait for the picture of the page
latecard  a card order whose line drops after 45 s is told at once that nothing was charged
plan      a signed-in person's order waits for the plan answer; an unreadable plan never leads to "You weren't charged"
again     refresh while a code order runs, press again: the page waits for that one, a second is not sent
person    the last result is not shown after a sign-out or to another account
"""
import argparse, base64, functools, http.server, json, os, sys, threading, time
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); P = os.path.join(HERE, "tests", "papers")
ap = argparse.ArgumentParser(); ap.add_argument("--root", default=HERE); ap.add_argument("--engines", default="chromium,webkit"); ap.add_argument("--widths", default="390,1440"); ap.add_argument("--only", default=""); A = ap.parse_args()
b64 = lambda n: base64.b64encode(open(os.path.join(P, n), "rb").read()).decode(); text = lambda n: open(os.path.join(P, n), encoding="utf-8").read()
JOB = "Operations manager for a regional depot. Plan shifts, lead two crews, track costs, work with vendors and keep records clean."
DONE = {"resume_text": text("one-page.txt"), "resume_pdf_base64": b64("one-page.pdf"), "resume_docx_base64": "UEsDBA=="}
KEY = "sb-jjiizicwjldusuteffnb-auth-token"; UID = "00000000-0000-4000-8000-00000000000%d"; WAIT = 1500
CORS = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*, authorization, apikey, content-type, x-client-info, x-supabase-api-version, accept-profile, prefer", "Access-Control-Allow-Methods": "*", "Access-Control-Expose-Headers": "*"}
bad = 0


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=os.path.abspath(A.root))); threading.Thread(target=server.serve_forever, daemon=True).start(); B = f"http://127.0.0.1:{server.server_port}"


def ok(name, good, note=""):
    global bad; bad += not good; print("ok  " if good else "FAIL", TAG, name, "" if good else str(note).replace("\n", " ")[:300], flush=True)


def user(n=1): return {"id": UID % n, "aud": "authenticated", "role": "authenticated", "email": f"pat{n}@example.com", "app_metadata": {}, "user_metadata": {}, "created_at": "2026-01-01T00:00:00Z"}
def session(n=1): return {"access_token": "a.b.c", "token_type": "bearer", "expires_in": 864000, "expires_at": int(time.time()) + 864000, "refresh_token": "r", "user": user(n)}


class Tab:
    """one browser tab. .answer(body, n) -> dict, 'hold' or 'drop'; .missing = files that do not load; .plan = 'pro' | 'none' | 'fail' | 'slow'"""
    def __init__(s, br, w, who=0, plan="none"):
        s.ctx = br.new_context(viewport={"width": w, "height": 900 if w > 600 else 844}); s.g = s.ctx.new_page(); s.sent, s.errs, s.missing, s.hang, s.plan, s.who, s.dead = [], [], (), (), plan, who, False; s.answer = lambda b, n: dict(DONE); s.rows = "ok"
        s.g.on("pageerror", lambda e: s.errs.append(str(e)[:150])); s.g.on("dialog", lambda d: d.accept()); s.ctx.route("**/*", s.route)
        if who: s.g.goto(B + "/robots.txt"); s.sign(who)
    def sign(s, n): s.who = n; s.g.evaluate("([k,v])=>localStorage.setItem(k,v)", [KEY, json.dumps(session(n))])
    def route(s, r):
        u = r.request.url; send = lambda o, c=200: r.fulfill(status=c, content_type="application/json", headers=CORS, body=json.dumps(o))
        if any(x in u for x in s.missing): return r.abort()
        if any(x in u for x in s.hang): return
        if s.dead and u.startswith("https:"): return r.abort()
        if r.request.method == "OPTIONS": return send({})
        if "supabase.co" in u:
            if "/auth/v1/user" in u: return send(user(s.who)) if s.who else send({"message": "no"}, 401)
            if "/rest/v1/subscriptions" in u:
                if s.plan == "fail": return send({"message": "down"}, 500)
                if s.plan == "slow": s.slow = r; return
                return send([{"plan": "pro_monthly", "status": "active", "current_period_start": "2026-12-20T00:00:00Z", "current_period_end": "2027-06-01T00:00:00Z"}] if s.plan == "pro" else [])
            if "/rest/v1/resumes" in u and "tailored_resume_text" in u and "id=eq." in u: return r.abort() if s.rows == "fail" else send([{"id": "x1", "title": "Depot manager", "target_role": None, "target_company": None, "tailored_resume_text": DONE["resume_text"], "page_pref": "1"}])
            return send([] if "/rest/v1/" in u else {})
        if "n8n." in u:
            b = json.loads(r.request.post_data or "{}")
            if "export" in u: return
            if b.get("mode") in ("customer_portal", "create_pack", "buy_pack", "billing_history") or "pack" in str(b.get("mode")) and "validate" not in str(b.get("mode")): s.sent.append(b); return
            if b.get("mode") in ("tailor", "tailor_result", "fulfill"):
                s.sent.append(b); a = s.answer(b, len([x for x in s.sent if x.get("mode") == b["mode"]]))
                return r.abort() if a == "drop" else None if a == "hold" else send(a)
            return send({"ok": True, "valid": True, "uses_remaining": 9})
        if u.startswith(B) or "cdn" in u or "unpkg" in u or u.startswith("data:"): return r.continue_()
        return r.abort()
    def orders(s): return len([b for b in s.sent if b.get("mode") == "tailor" and "result_ticket" in b or b.get("mode") == "tailor"])
    def go(s, path): s.g.goto(B + path); s.g.wait_for_timeout(WAIT)
    def fill(s, path, code=False, cover=False, go=True):
        g = s.g
        if go: s.go(path)
        if path == "/tailor/":
            if g.locator("[data-cv-swap]").is_visible(): g.click("[data-cv-swap]"); g.fill("#go-cv", DONE["resume_text"]); g.click("[data-save-text]")
            g.fill("#go-job", JOB)
        else: g.click('[data-tab="paste"]'); g.fill("#resumeText", DONE["resume_text"]); g.fill("#jobText", JOB)
        g.fill("#userEmail", "pat@example.com")
        if cover: g.check("#coverLetter", force=True)
        if code:
            if not g.locator("#promoCode").is_visible(): g.click("#promoToggle")
            g.fill("#promoCode", "PACK-TEST-0001"); g.wait_for_timeout(900)
    def press(s): s.g.locator("[data-pay]:visible").first.click()
    def says(s): return " ".join(x.inner_text() for x in s.g.locator(".fail:visible, .tp-status:visible, [data-tailor-error]:visible, #tailorError:visible").all())
    def wait(s, js, ms=8000):
        try: s.g.wait_for_function(js, timeout=ms); return True
        except Exception: return False
    def run_clock(s, seconds):
        for _ in range(int(seconds / 5)): s.g.clock.run_for(5000); time.sleep(.04)


OFF = "()=>[...document.querySelectorAll('button:disabled')].filter(e=>e.getClientRects().length&&!/undo|redo/i.test(e.id)).map(e=>(e.id||e.className)+': '+e.innerText.trim()).concat([...document.querySelectorAll('button')].filter(e=>e.getClientRects().length&&/^(Loading|Redirecting|Preparing|Saving)/.test(e.innerText.trim())).map(e=>e.innerText.trim()))"


def refresh(br, w):
    for name, plan, where, sel in (("Buy a 10-pack", "none", "#settings", "#settingsBuyPackBtn"), ("Manage subscription", "pro", "#plan", "button:visible:has-text('Manage subscription')"), ("View billing history", "pro", "#settings", "button:visible:has-text('billing history')")):
        t = Tab(br, w, 1, plan); t.go("/account.html" + where); b = t.g.locator(sel).first
        if not b.count(): ok(f"{name}: button found", False); continue
        b.click(); t.g.wait_for_timeout(250); mid = t.g.evaluate(OFF); t.g.reload(); t.g.wait_for_timeout(WAIT); ok(f"refresh while {name} works: every button is alive", mid and not t.g.evaluate(OFF), (mid, t.g.evaluate(OFF))); t.ctx.close()
    t = Tab(br, w, 1); t.go("/dashboard/edit/?id=x1"); t.g.evaluate("document.getElementById('btnPdf').click()"); t.g.wait_for_timeout(250); t.g.reload(); t.g.wait_for_timeout(WAIT); ok("editor: refresh while the PDF is made, downloads are alive", t.g.evaluate("['btnPdf','btnWord'].every(i=>!document.getElementById(i).disabled&&!/Preparing/.test(document.getElementById(i).innerText))"), t.g.evaluate("document.getElementById('btnPdf').outerHTML")); t.ctx.close()
    t = Tab(br, w, 1); t.rows = "fail"; t.go("/dashboard/edit/?id=x1"); t.wait("()=>/could not open/.test(document.body.innerText)", 15000); a = t.g.inner_text("body"); t.rows = "ok"; t.g.reload(); t.g.wait_for_timeout(WAIT); z = t.g.inner_text("body"); ok("editor: an old error is gone when the resume opens", "could not open" in a and "could not open" not in z and t.g.locator("#edPaper").is_visible(), z[:200]); t.ctx.close()
    t = Tab(br, w); t.answer = lambda b, n: "hold"; t.fill("/tailor/"); t.g.evaluate("proStatus.isPro=false"); t.g.locator("[data-main-action]").click(); t.g.wait_for_timeout(100); t.go("/tailor/"); t.g.reload(); t.g.wait_for_timeout(WAIT); ok("/tailor/: the order button is alive after leaving and a refresh", t.g.locator("[data-main-action]").is_enabled()); t.ctx.close()
    t = Tab(br, w); t.fill("/tailor/"); t.g.reload(); t.g.wait_for_timeout(300); ok("/tailor/: a page at rest is still kept (no flash)", t.g.evaluate("!!(window.ATSFirstFrame&&ATSFirstFrame.painted)")); t.ctx.close()


def extras(br, w):
    for gone in (("paper.js",), ("file-names.js",), ("gap-report.js",), ("fail.js",), ("paper.js", "file-names.js", "gap-report.js", "fail.js")):
        t = Tab(br, w); t.missing = gone; t.g.goto(B + "/success.html?session_id=cs_test_abcdefghij12345"); good = t.wait("()=>document.querySelectorAll('#downloadBtns a[download]').length>=2"); ok(f"paid page without {'+'.join(gone)}: resume asked for, downloads shown", good and len(t.sent) == 1, (len(t.sent), t.errs)); t.ctx.close()
        for path in ("/tailor/", "/tailor.html"):
            t = Tab(br, w); t.missing = gone; t.fill(path, code=True); t.press(); good = t.wait("()=>document.querySelectorAll('.tp-downloads a[download]').length>=2"); ok(f"{path} code order without {'+'.join(gone)}: sent once, downloads shown", good and t.orders() == 1, (t.orders(), t.says(), t.errs)); t.ctx.close()


def offline(br, w):
    t = Tab(br, w); t.answer = lambda b, n: "drop"; t.fill("/tailor/", code=True); t.g.clock.install(); t.press(); t.g.clock.run_for(300); time.sleep(.2); t.g.evaluate("Object.defineProperty(navigator,'onLine',{get:()=>false,configurable:true})"); t.run_clock(260); t.wait("()=>document.querySelector('.tp-fail:not([hidden])')")
    ok("offline until the page gives up: says it could not confirm, offers Check again", "Nothing was sent" not in t.says() and "confirm" in t.says() and t.g.locator(".tp-fail .fail__btn", has_text="Check again").count() == 1 and t.orders() == 1, (t.says(), t.orders())); t.ctx.close()
    t = Tab(br, w); t.fill("/tailor/", code=True); t.g.evaluate("Object.defineProperty(navigator,'onLine',{get:()=>false,configurable:true})"); t.press(); t.g.wait_for_timeout(600); ok("offline before the order: nothing was sent, and it says so", "Nothing was sent" in t.says() and t.orders() == 0, t.says()); t.ctx.close()


def files(br, w):
    t = Tab(br, w); t.hang = ("cdnjs",); t.fill("/tailor/", code=True); t0 = time.time(); t.press(); good = t.wait("()=>[...document.querySelectorAll('.tp-downloads a[download]')].filter(e=>e.getClientRects().length).length>=2", 25000); took = time.time() - t0; ok("downloads show while the page picture hangs", good and took < 3, f"{took:.1f} s"); t.ctx.close()


def latecard(br, w):
    for name, who, cover, path in (("$1 signed in", 1, False, "/tailor.html"), ("$1.50 guest", 0, True, "/tailor.html"), ("$1.50 guest", 0, True, "/tailor/")):
        t = Tab(br, w, who); t.fill(path, cover=cover); t.ctx.unroute("**/*"); hold = []
        def catch(r):
            if "n8n." in r.request.url and '"mode":"tailor"' in (r.request.post_data or ""): hold.append(r)
            else: t.route(r)
        t.ctx.route("**/*", catch)
        t.g.clock.install(); t.press()
        for _ in range(60):
            t.g.clock.run_for(500); time.sleep(.05)
            if hold: break
        t.run_clock(45); hold and hold[0].abort(); time.sleep(.3); t.g.clock.run_for(3000); time.sleep(.2); t.g.clock.run_for(1000)
        ok(f"{path} {name}, line drops after 45 s: nothing was charged, button back", len(hold) == 1 and "You weren’t charged" in t.says() and t.g.locator("[data-pay]:visible").first.is_enabled(), (len(hold), t.says())); t.ctx.close()


def plan(br, w):
    for path in ("/tailor/", "/tailor.html"):
        t = Tab(br, w, 1, "slow"); t.fill(path); t.press(); t.g.wait_for_timeout(1200); early = t.orders(); there = t.g.url; t.plan = "pro"; t.slow.fulfill(status=200, content_type="application/json", headers=CORS, body=json.dumps([{"plan": "pro_monthly", "status": "active", "current_period_start": "2026-12-20T00:00:00Z", "current_period_end": "2027-06-01T00:00:00Z"}])); good = t.wait("()=>document.querySelectorAll('.tp-downloads a[download]').length>=2")
        ok(f"{path} Pro, plan answer comes late: the order waits for it, runs as Pro on this page", early == 0 and there.endswith(path) and good and t.orders() == 1, (early, there, t.orders(), t.says())); t.ctx.close()
    t = Tab(br, w, 1, "fail"); t.answer = lambda b, n: "drop" if b["mode"] == "tailor" else ({"pending": True} if n < 2 else dict(DONE)); t.fill("/tailor.html"); t.press(); t.g.wait_for_timeout(2500); mid = t.says(); good = t.wait("()=>document.body.innerText.includes('Download')&&(document.querySelector('.tp-downloads a[download]')||(e=>e&&e.getClientRects().length&&e.innerText.length>300)(document.querySelector('#resultArea')))", 30000)
    ok("plan cannot be read and the line drops: never 'You weren't charged', the finished resume is found", "charged" not in mid and good and t.orders() == 1, (mid, t.says(), t.orders())); t.ctx.close()


def again(br, w):
    for path in ("/tailor/", "/tailor.html"):
        t = Tab(br, w); t.ready = False; t.answer = lambda b, n: "hold" if b["mode"] == "tailor" else dict(DONE) if t.ready else {"pending": True}; t.fill(path, code=True); t.press(); t.g.wait_for_timeout(700); t.g.reload(); t.g.wait_for_timeout(WAIT)
        if path != "/tailor/" or not t.g.input_value("#go-job"): t.fill(path, code=True, go=False)
        elif not t.g.evaluate("getPromoCode()"): t.fill(path, code=True, go=False)
        t.press(); t.g.wait_for_timeout(3000); mid = t.orders(); t.ready = True; good = t.wait("()=>document.querySelectorAll('.tp-downloads a[download]').length>=2", 15000); ok(f"{path} refresh, press again while it runs: one order, its result shown", mid == 1 and t.orders() == 1 and good, (mid, t.orders(), t.says())); t.ctx.close()


def person(br, w):
    note = "()=>document.querySelectorAll('.tp-last').length"
    t = Tab(br, w, 1, "pro"); t.fill("/tailor/"); t.press(); t.wait("()=>document.querySelector('.tailor-progress[data-done]')"); t.go("/tailor/"); mine = t.g.evaluate(note)
    t.sign(2); t.go("/tailor/"); other = t.g.evaluate(note); t.sign(1); t.g.reload(); t.g.wait_for_timeout(800); ok("the last result: there for its owner, never for another account", (mine, other) == (1, 0), (mine, other)); t.ctx.close()
    t = Tab(br, w, 1, "pro"); t.fill("/tailor/"); t.press(); t.wait("()=>document.querySelector('.tailor-progress[data-done]')"); t.go("/tailor/"); t.g.evaluate("k=>localStorage.removeItem(k)", KEY); t.who = 0; t.go("/tailor/"); gone = t.g.evaluate(note); ok("the last result: gone after the sign-in ended", gone == 0, gone); t.ctx.close()
    t = Tab(br, w, 1, "pro"); t.fill("/tailor/"); t.press(); t.wait("()=>document.querySelector('.tailor-progress[data-done]')"); t.go("/tailor/"); t.g.evaluate("()=>{const b=[...document.querySelectorAll('button,a')].find(e=>/^Sign out$/i.test(e.textContent.trim()));b.click()}"); t.g.wait_for_timeout(1500); left = t.g.evaluate("Object.keys(sessionStorage).filter(k=>/tailor|workspace|Promo|keep/i.test(k)&&/resume|Pat|OSEI|Danielle|MARIA/i.test(sessionStorage[k]))"); t.go("/tailor/"); ok("Sign out clears the resumes this tab held", left == [] and "Your last resume" not in t.g.inner_text("body"), left); t.ctx.close()


def tabs(br, w):
    t = Tab(br, w); t.answer = lambda b, n: "hold"; g2 = t.ctx.new_page(); g1 = t.g
    for g, who in ((g1, "Ann"), (g2, "Ben")):
        g.goto(B + "/tailor/"); g.wait_for_timeout(900); g.click("[data-cv-swap]"); g.fill("#go-cv", DONE["resume_text"] + "\nOWNER " + who); g.click("[data-save-text]"); g.fill("#go-job", JOB); g.fill("#userEmail", who.lower() + "@example.com")
    for g in (g1, g2): g.evaluate("document.querySelector('[data-main-action]').click()")
    for _ in range(40):
        if t.orders() >= 2: break
        g1.wait_for_timeout(250)
    seen = sorted((b["user_email"], "OWNER Ann" in b["resume"], "OWNER Ben" in b["resume"]) for b in t.sent if b.get("mode") == "tailor"); ok("two tabs order at once: each sends its own resume and email", seen == [("ann@example.com", True, False), ("ben@example.com", False, True)], seen); t.ctx.close()


def words(br, w):
    t = Tab(br, w, 1, "slow"); t.fill("/tailor/"); t.press(); t.g.wait_for_timeout(1300); said = t.g.locator("[data-main-action]").inner_text(); ok("slow plan answer: the button says it checks the plan", "Checking your plan" in said, said); t.ctx.close()
    t = Tab(br, w); t.fill("/tailor/", code=True); t.press(); t.wait("()=>document.querySelector('.tailor-progress[data-done]')"); t.g.wait_for_timeout(900); ok("finished code order: names the spam folder", "spam folder" in t.says(), t.says()); t.ctx.close()


CASES = dict(tabs=tabs, words=words, refresh=refresh, extras=extras, offline=offline, files=files, latecard=latecard, plan=plan, again=again, person=person)
with sync_playwright() as pw:
    for engine in A.engines.split(","):
        br = getattr(pw, engine).launch()
        for w in map(int, A.widths.split(",")):
            for name, case in CASES.items():
                if A.only and name not in A.only.split(","): continue
                TAG = f"{engine} {w}"
                try: case(br, w)
                except Exception as e: ok(f"{name}: ran to the end", False, e)
        br.close()
print("BAD", bad); sys.exit(bool(bad))
