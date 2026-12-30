"""gap_report_check.py (12-29): the files show at once, the gap report follows in its own box and nothing moves. Server and Stripe are mocked.

  py scripts/gap_report_check.py [--shots DIR]     paid $1, 10-pack code, Pro, Clean up; refresh; slow, failing and wiped reports; 390 and 1440
"""
import argparse, functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ap = argparse.ArgumentParser(); ap.add_argument("--shots", default=""); A = ap.parse_args(); A.shots and os.makedirs(A.shots, exist_ok=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=".")); threading.Thread(target=server.serve_forever, daemon=True).start()
B, bad = f"http://127.0.0.1:{server.server_port}", 0
TEXT = "Pat Example\nShift Supervisor\nDenver, CO | pat@example.com\n\nEXPERIENCE\n" + "Shift Supervisor, Larkspur Supply Co.\n- Runs scheduling for two crews.\n" * 12
FILES = {"resume_text": TEXT, "resume_pdf_base64": "JVBERi0xLjQK", "resume_docx_base64": "UEsDBA==", "email": "pat@example.com"}
REPORT = {"score": 81, "summary": "Strong match on scheduling and vendor work, and the posting asks for budgeting, which the resume does not name <b>anywhere</b> yet.",
          "skills_matched": ["Scheduling", "Salesforce", "Vendor management"], "skills_missing": ["Budgeting", "Inventory forecasting", "Kronos", "Transportation management systems"], "recommendations": ["Name budgeting in the Larkspur job if you did it."]}
JOB = "Operations manager for a regional depot. Plan shifts, lead two crews, track costs, work with vendors and keep records clean."
CS = "cs_test_abcdefghij12345"


def ok(name, got, want=True):
    global bad; bad += got != want; print("ok  " if got == want else "FAIL", name, "" if got == want else f"got {got!r} want {want!r}")


def run(browser, w):
    def page(gap, order=None):
        ctx = browser.new_context(viewport={"width": w, "height": 900}, accept_downloads=True); g = ctx.new_page(); g.gaps, g.sent, g.errs = [], [], []; g.on("pageerror", lambda e: g.errs.append(str(e)[:160])); g.on("dialog", lambda d: d.accept())
        hold = {"open": True}; g.hold = hold
        def route(r):
            url = r.request.url
            if url.startswith(B) or "cdn" in url or "unpkg" in url: return r.continue_()
            if "n8n." not in url: return r.abort()
            b = json.loads(r.request.post_data or "{}"); send = lambda o: r.fulfill(content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps(o))
            if b.get("gap_report"):
                g.gaps.append(b); step = gap[min(len(g.gaps), len(gap)) - 1]
                if step == "hold": g.held = r; return
                return r.abort() if step == "drop" else send(step)
            g.sent.append(b)
            if b.get("user_id") and not b.get("access_token"): g.errs.append("a signed-in order without the sign-in proof")
            if b.get("mode") == "fulfill": return send(dict(FILES, status="complete"))
            if b.get("mode") == "tailor": return send(dict(order or FILES))
            return send({"ok": True, "valid": True, "uses_remaining": 9})
        ctx.route("**/*", route); return g
    release = lambda g, o: g.held.fulfill(content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps(o))
    state = lambda g: g.evaluate("()=>{const e=document.querySelector('.gap:not([hidden])');return e?e.dataset.state:''}")
    below = lambda g: g.evaluate("()=>{const e=document.querySelector('.gap:not([hidden])'),r=e.getBoundingClientRect();const n=[...document.querySelectorAll('.success-preview-label,.resume-preview,.tp-foot,.tp-downloads:not([hidden])')].map(x=>Math.round(x.getBoundingClientRect().top-r.top));return [Math.round(r.height),...n]}")
    shot = lambda g, n: A.shots and (g.wait_for_timeout(150), g.locator(".gap:not([hidden])").first.scroll_into_view_if_needed(), g.screenshot(path=f"{A.shots}/{w}_{n}.png"))
    good = {"gap_report": REPORT}

    g = page(["hold"]); g.goto(f"{B}/success.html?session_id={CS}"); g.wait_for_selector("#downloadBtns a[download]"); g.wait_for_timeout(500)
    ok(f"{w} paid: files are there while the report is still being made", (g.locator("#downloadBtns a[download]").count(), state(g)), (2, "checking")); shot(g, "checking")
    with g.expect_download() as d: g.click("#downloadBtns a[download]")
    ok(f"{w} paid: a file downloads during the check", d.value.suggested_filename, "Pat-Example-Resume.pdf")
    ok(f"{w} paid: asks with the Stripe session only", {k: v for k, v in g.gaps[0].items()}, {"mode": "grade", "gap_report": True, "session_id": CS})
    a = below(g); release(g, good); g.wait_for_timeout(500); ok(f"{w} paid: report shown, nothing moved", (state(g), below(g) == a), ("ready", True)); shot(g, "ready")
    ok(f"{w} text is text, never HTML", g.locator(".gap b").count(), 1); g.click(".gap__button"); g.wait_for_timeout(150)
    ok(f"{w} details open", (g.locator(".gap__chip").count(), g.inner_text(".gap__button")), (7, "Hide details")); shot(g, "details")
    n = len(g.gaps); g.reload(); g.wait_for_selector(".gap[data-state=ready]"); ok(f"{w} paid: refresh shows it at once, not asked again", len(g.gaps), n); ok(f"{w} no script errors", g.errs, [])

    g = page(["drop", {"error": "gap_report_failed"}, good]); g.goto(f"{B}/success.html?session_id={CS}"); g.wait_for_selector(".gap[data-state=checking]"); a = below(g); g.wait_for_selector(".gap[data-state=failed]", timeout=9000)
    ok(f"{w} failure is said plainly after one own retry, nothing moved", (len(g.gaps), "could not finish" in g.inner_text(".gap__line"), g.inner_text(".gap__button"), below(g) == a), (2, True, "Try again", True)); shot(g, "failed")
    g.click(".gap__button"); g.wait_for_selector(".gap[data-state=ready]"); ok(f"{w} Try again works, nothing moved", below(g) == a)
    g = page([{"pending": True}, good]); g.goto(f"{B}/success.html?session_id={CS}"); g.wait_for_selector(".gap[data-state=ready]", timeout=9000); ok(f"{w} waits when the order is still finishing", len(g.gaps), 2)
    for name, answer, words in (("Clean up order opened from the email", {"none": True}, "no gap report"), ("wiped after 7 days", {"expired": True}, "no longer stored"), ("too many tries", {"error": "gap_report_failed", "stop": True}, "contact@atshack.com")):
        g = page([answer]); g.goto(f"{B}/success.html?session_id={CS}"); g.wait_for_selector(".gap[data-state=failed]"); ok(f"{w} {name}", (words in g.inner_text(".gap__line"), g.locator(".gap__button").is_visible()), (True, False))

    for who in ("10-pack code", "Pro"):
        for path in ("/tailor/", "/tailor.html"):
            g = page(["hold"]); g.goto(B + path); g.wait_for_timeout(700)
            if path == "/tailor/": g.click("[data-cv-swap]"); g.fill("#go-cv", TEXT); g.click("[data-save-text]"); g.fill("#go-job", JOB)
            else: g.click('[data-tab="paste"]'); g.fill("#resumeText", TEXT); g.fill("#jobText", JOB)
            g.fill("#userEmail", "pat@example.com")
            if who == "Pro": g.evaluate("()=>{proStatus.isPro=true;planState='known';window.RESUMEGO_USER_ID='00000000-0000-4000-8000-000000000000';window.__sb={auth:{getSession:async()=>({data:{session:{access_token:'proof',expires_at:4e9}}}),refreshSession:async()=>({data:{session:{access_token:'proof',expires_at:4e9}}})},from(){const q=new Proxy({},{get:(_,k)=>k==='then'?undefined:()=>q});return q}};}")
            else: g.click("#promoToggle"); g.fill("#promoCode", "PACK-TEST-0001"); g.wait_for_timeout(900)
            g.locator("[data-pay]:visible").first.click(); g.wait_for_selector(".tailor-progress[data-done]", timeout=30000); g.wait_for_timeout(300)
            order = [b for b in g.sent if b.get("mode") == "tailor"][0]; tag = f"{w} {who} on {path}"
            ok(tag + ": files first, then the check", (g.locator("a.tp-download").count(), state(g)), (2, "checking"))
            ok(tag + ": asks with the order's own ticket and posting", (g.gaps[0].get("result_ticket"), g.gaps[0].get("job_posting"), "resume" in g.gaps[0]), (order["result_ticket"], JOB, False))
            ok(tag + ": the kept answer is not thrown away first", any(b.get("discard") for b in g.sent), False)
            a = below(g); release(g, good); g.wait_for_timeout(400); ok(tag + ": report shown, nothing moved", (state(g), below(g) == a), ("ready", True)); path == "/tailor/" and who == "Pro" and shot(g, "dialog")
            n = len(g.gaps)
            if path == "/tailor/": g.reload(); g.click(".tp-last__open"); g.wait_for_selector(".tailor-progress .gap[data-state=ready]", timeout=9000)
            else: g.click(".tp-close"); g.wait_for_url("**/success.html?promo=1"); g.wait_for_selector(".gap[data-state=ready]"); g.reload(); g.wait_for_selector(".gap[data-state=ready]")
            ok(tag + ": still there after a refresh, not asked again", len(g.gaps), n); ok(tag + ": no script errors", g.errs, [])
    g = page([good]); g.goto(B + "/tailor/"); g.wait_for_timeout(700); g.click("[data-cv-swap]"); g.fill("#go-cv", TEXT); g.click("[data-save-text]"); g.click("[data-choice=cleanup]"); g.fill("#userEmail", "pat@example.com"); g.click("#promoToggle"); g.fill("#promoCode", "PACK-TEST-0001"); g.wait_for_timeout(900)
    g.locator("[data-pay]:visible").first.click(); g.wait_for_selector(".tailor-progress[data-done]", timeout=30000); g.wait_for_timeout(500); ok(f"{w} Clean up: no box, nothing asked", (state(g), len(g.gaps)), ("", 0))


with sync_playwright() as pw:
    b = pw.chromium.launch()
    for width in (390, 1440): run(b, width)
    b.close()
print("BAD", bad); sys.exit(bool(bad))
