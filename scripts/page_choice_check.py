"""page_choice_check.py (12-29): the 1-page / 2-page pick must reach the order on every path. Needs Playwright; nothing real is ordered.

  py scripts/page_choice_check.py [--width 390] [--width 1440]     exit 1 when a path loses the pick
Serves this folder on a free port. The order server, sign-in functions and Stripe are answered here, so no request leaves for them.
"""
import argparse, functools, http.server, json, os, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CASES = {c["id"]: c for c in json.load(open(os.path.join(ROOT, "tests", "page-advice-cases.json"), encoding="utf-8"))["resumes"]}
LONG, SHORT = CASES["long-en"]["text"], CASES["short-en"]["text"]
JOB = "Operations manager for a regional depot. Plan shifts, lead two crews, track costs, work with vendors and keep records clean."
MAIL = "pat.example@example.com"


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


class Path:
    """One fresh browser profile with the order server mocked."""
    def __init__(self, browser, base, width):
        self.base, self.sent, self.errors, self.answer = base, [], [], "pay"
        self.ctx = browser.new_context(viewport={"width": width, "height": 900})
        self.ctx.route("**/*", self.route); self.page = self.tab()

    def tab(self):
        page = self.ctx.new_page(); page.on("pageerror", lambda e: self.errors.append(str(e)[:160])); page.on("dialog", lambda d: d.accept())
        return page

    def route(self, route):
        url, req = route.request.url, route.request
        if url.startswith(self.base) or "cdn" in url or "unpkg" in url: return route.continue_()
        if "checkout.stripe.com" in url: return route.fulfill(content_type="text/html", body="<title>pay</title>Stripe stand-in")
        if "n8n." in url or "functions/v1" in url:
            try: body = json.loads(req.post_data or "{}")
            except ValueError: body = {}
            if body.get("mode") == "tailor":
                self.sent.append(body)
                if body.get("user_id") and not body.get("access_token"): self.errors.append("a signed-in order without the sign-in proof: the server refuses it")
                out = {"payment_url": "https://checkout.stripe.com/c/pay/cs_test_abc123"} if self.answer == "pay" else {"error": "Test stop"}
                return route.fulfill(content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps(out))
            return route.fulfill(content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body='{"ok":true,"valid":true,"uses_remaining":9}')
        return route.abort()

    def open(self, path, page=None):
        page = page or self.page; page.goto(self.base + path); page.wait_for_timeout(900); return page

    def pick(self, page=None):
        page = page or self.page
        return page.evaluate("()=>{const r=document.querySelector('[name=page_pref]:checked');return r?r.value:document.querySelector('#go-pages').value}")

    def say(self, page=None): return (page or self.page).inner_text("[data-advice-text]")

    def paste(self, text, page=None):
        page = page or self.page
        if page.query_selector("#go-cv"):
            if page.locator("#go-cv").is_hidden(): page.click("[data-cv-swap]:visible, [data-edit-text]:visible")
            page.fill("#go-cv", text); page.wait_for_timeout(500); page.click("[data-save-text]")
        else:
            page.click('[data-tab="paste"]'); page.fill("#resumeText", text); page.wait_for_timeout(500)

    def length(self, value, page=None):
        page = page or self.page
        if page.query_selector("#go-pages"): page.select_option("#go-pages", value)
        else: page.click(f'.mode-option:has([name="page_pref"][value="{value}"])')

    def fill(self, cleanup=False, cover=False, code="", page=None):
        page = page or self.page
        if cleanup: page.click('label:has([name="resumeMode"][value="cleanup"])')
        else: page.fill("#go-job, #jobText", JOB)
        if cover: page.check("#coverLetter", force=True)
        if code:
            page.click("#promoToggle"); page.fill("#promoCode", code); page.wait_for_timeout(900)
        page.fill("#userEmail", MAIL)

    def order(self, page=None):
        page = page or self.page; n = len(self.sent); page.locator("[data-pay]:visible").first.click()
        for _ in range(60):
            page.wait_for_timeout(150)
            if len(self.sent) > n: return self.sent[-1]
        return {}


def run(browser, base, width):
    out = []
    def test(name, got, want): out.append((name, got == want, got, want))
    def new(): return Path(browser, base, width)

    p = new(); p.open("/tailor.html")
    test("form: no resume = no message, 1 page", (p.say(), p.pick()), ("", "1"))
    p.paste(LONG); test("form: long resume says 2, keeps 1 selected", (p.say().startswith("2 pages recommended"), p.pick()), (True, "1"))
    p.fill(); test("form: untouched order asks for 1", p.order().get("page_pref"), "1")

    p = new(); p.open("/tailor.html"); p.paste(LONG); p.page.click("[data-advice-take]")
    test("form: one tap takes the recommendation", (p.pick(), p.page.locator("[data-advice-take]").is_hidden()), ("2", True))
    p.page.reload(); p.page.wait_for_timeout(900); test("form: refresh keeps it, message is back", (p.pick(), p.say()[:7]), ("2", "2 pages"))
    p.fill(); test("form: order carries 2", p.order().get("page_pref"), "2")
    p.page.wait_for_url("**/checkout.stripe.com/**"); p.open("/tailor/"); test("Stripe cancel lands on /tailor/ with 2", p.pick(), "2")
    # Stripe's back link opens /tailor/: everything typed on /tailor.html must be there and order again unchanged
    READ = "()=>[document.querySelector('[data-resume-paper]').textContent,document.querySelector('#go-job').value,document.querySelector('#userEmail').value,document.querySelector('[name=resumeMode]:checked').value,document.querySelector('#coverLetter').checked,document.querySelector('#go-pages').value]"
    flat = lambda t: "".join(c for c in t.lower() if c.isalnum())
    shows = lambda page, text: flat(text)[-400:] in flat(page) and flat(text)[:60] in flat(page)
    KEYS = ("resume", "job_posting", "user_email", "include_cover_letter", "page_pref", "amount")
    for cleanup, cover, pages in ((False, True, "2"), (True, True, "2"), (True, False, "1"), (False, False, "2")):
        p = new(); p.open("/tailor/"); p.paste(SHORT); p.length("1"); p.open("/tailor.html"); p.paste(LONG); p.length(pages); p.fill(cleanup, cover); first = p.order(); p.page.wait_for_url("**/checkout.stripe.com/**")
        p.open("/tailor/"); got = p.page.evaluate(READ); tag = f"{'Clean up' if cleanup else 'Tailor'}, letter {cover}, {pages} page"
        test(f"Stripe cancel keeps all: {tag}", (shows(got[0], LONG) and first["resume"].strip() == LONG.strip(), *got[1:]), (True, "" if cleanup else JOB, MAIL, "cleanup" if cleanup else "tailor", cover, pages))
        again = p.order(); test(f"  and the second order is the same: {tag}", {k: again.get(k) for k in KEYS}, {k: first.get(k) for k in KEYS})
        p.page.wait_for_url("**/checkout.stripe.com/**"); p.open("/tailor/"); p.paste(SHORT); p.open("/tailor.html"); p.open("/tailor/")
        test(f"  a newer edit on /tailor/ is not overwritten: {tag}", shows(p.page.evaluate(READ)[0], SHORT), True)
    p = new(); p.open("/tailor/"); p.paste(LONG); p.open("/tailor.html"); p.open("/tailor/"); test("an empty /tailor.html never wipes /tailor/", shows(p.page.evaluate(READ)[0], LONG), True)
    p = new(); p.open("/tailor.html"); p.paste(LONG); p.length("2"); p.open("/pricing.html"); p.page.go_back(); p.page.wait_for_timeout(900)
    test("form: back button keeps it", p.pick(), "2")
    p.paste(SHORT); test("a new resume changes the message, never the pick", (p.say()[:18], p.pick()), ("1 page recommended", "2"))
    p.open("/login.html?next=/tailor.html"); p.open("/tailor.html"); test("form: sign-in trip in the same tab", p.pick(), "2")
    t = p.open("/tailor.html?promo=PACK-TEST-0001", p.tab()); test("10-pack email link in a new tab", p.pick(t), "2")
    t = p.open("/tailor/?mode=cleanup", p.tab()); test("cart email link in a new tab, same browser", p.pick(t), "2")
    p = new(); p.open("/tailor/?mode=cleanup&pages=2"); test("link with &pages=2 on another device", p.pick(), "2")
    p = new(); p.open("/tailor/"); test("fresh visitor on /tailor/ = 1", p.pick(), "1")

    for cleanup in (False, True):
        for cover in (False, True):
            tag = f"{'Clean up' if cleanup else 'Tailor'}{' + letter' if cover else ''}"
            want = {"page_pref": "2", "include_cover_letter": cover, "clean": cleanup}
            for path in ("/tailor.html", "/tailor/"):
                p = new(); p.open(path); p.paste(LONG); p.length("2"); p.fill(cleanup, cover); b = p.order()
                test(f"{path} {tag}: order", {"page_pref": b.get("page_pref"), "include_cover_letter": b.get("include_cover_letter"), "clean": not b.get("job_posting")}, want)
    for path in ("/tailor.html", "/tailor/"):
        p = new(); p.answer = "stop"; p.open(path); p.paste(LONG); p.length("2"); p.fill(code="PACK-TEST-0001"); b = p.order()
        test(f"{path} 10-pack code: order", (b.get("page_pref"), b.get("promo_code")), ("2", "PACK-TEST-0001"))
        p = new(); p.answer = "stop"; p.open(path); p.paste(LONG); p.length("2"); p.fill()
        p.page.evaluate("()=>{proStatus.isPro=true;planState='known';window.RESUMEGO_USER_ID='00000000-0000-4000-8000-000000000000';window.__sb={auth:{getSession:async()=>({data:{session:{access_token:'proof',expires_at:4e9}}}),refreshSession:async()=>({data:{session:{access_token:'proof',expires_at:4e9}}})},from(){const q=new Proxy({},{get:(_,k)=>k==='then'?undefined:()=>q});return q}};}"); b = p.order()
        test(f"{path} Pro member: order, with the sign-in proof", (b.get("page_pref"), bool(b.get("user_id")), b.get("access_token"), p.errors), ("2", True, "proof", []))

    # two tabs: the order asks for what its own tab shows, whatever was picked in the other
    p = new(); p.open("/tailor/"); p.paste(LONG); p.fill(); q = p.open("/tailor/", p.tab()); p.length("2", q); q.close(); test("1 page here, 2 picked in another tab: order", (p.pick(), p.order().get("page_pref")), ("1", "1"))
    p = new(); p.open("/tailor/"); p.paste(LONG); p.fill(); q = p.open("/tailor/", p.tab()); p.length("2", q); p.page.reload(); p.page.wait_for_timeout(900); test("and after a refresh here", p.pick(), "1")
    # a script that did not load, or that an old browser cannot read, must not stop an order
    for path in ("/tailor.html", "/tailor/"):
        p = new(); p.ctx.route("**/assets/page-advice.js*", lambda r: r.abort()); p.open(path); p.paste(LONG); p.length("2"); p.fill(); test(f"{path} without page-advice.js: order", (p.order().get("page_pref"), p.errors), ("2", []))

    p = new(); p.open("/tailor/"); p.paste(LONG); p.length("2"); p.fill(); p.page.fill("#userEmail", MAIL); p.order(); p.page.wait_for_url("**/checkout.stripe.com/**")
    p.open("/tailor.html"); test("checkout page after /tailor/ shows 2", p.pick(), "2"); p.length("1"); test("changed to 1 at checkout: order", p.order().get("page_pref"), "1")
    p.page.wait_for_url("**/checkout.stripe.com/**"); p.open("/tailor/"); test("then Stripe cancel shows 1, not the older 2", p.pick(), "1")
    p.length("2"); p.page.reload(); p.page.wait_for_timeout(900); test("/tailor/: refresh keeps it", p.pick(), "2")
    for first in (None, "2"):
        p = new(); p.open("/tailor.html")
        if first: p.length(first)
        p.page.evaluate("(t)=>ATSHandoff.putTailor({source:'grader',mode:'tailor',resumeText:t,at:Date.now()})", LONG); p.page.reload(); p.page.wait_for_timeout(1100)
        test(f"from the grader ({'2 picked before' if first else 'nothing picked'})", (p.pick(), p.say()[:7]), (first or "1", "2 pages"))
        out.append(("no script errors", not p.errors, p.errors, []))
    # the grader's own button: never replaces a different draft without asking, and brings its own choice of tailor or clean up
    GRADED = LONG.replace("\n", " \n", 1) + "\nGraded copy"
    def graded(p, mode):
        p.open("/resume-grader.html"); p.page.evaluate("([t,m])=>{window._graderResumeText=t;upsellFromGrader(m)}", [GRADED, mode]); p.page.wait_for_url("**/tailor/"); p.page.wait_for_timeout(1300)
        return p.page.locator(".handoff-choice[open]")
    now = "()=>{const seen=document.querySelector('main').innerText+[...document.querySelectorAll('main textarea')].map(t=>t.value);return [seen.includes('Graded copy'),document.querySelector('[name=resumeMode]:checked').value]}"
    p = new(); test("grader button, no draft: loads without asking", (graded(p, "").count(), p.page.evaluate(now)), (0, [True, "tailor"]))
    p = new(); test("grader button for a clean up: Clean up is picked", (graded(p, "cleanup").count(), p.page.evaluate(now)), (0, [True, "cleanup"]))
    p = new(); p.open("/tailor/"); p.paste(LONG); p.fill(); p.page.wait_for_timeout(600); box = graded(p, "cleanup")
    test("grader button over a different draft: asks first", (box.count(), "graded" in box.inner_text(), p.page.evaluate(now)), (1, True, [False, "tailor"]))
    box.get_by_text("Keep what").click(); p.page.wait_for_timeout(500); test("   keep leaves the draft alone", p.page.evaluate(now), [False, "tailor"])
    box = graded(p, ""); box.get_by_text("Use the graded resume").click(); p.page.wait_for_timeout(700); test("   use brings the graded one", (p.page.evaluate(now), p.errors), ([True, "tailor"], []))
    return out


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--width", type=int, action="append"); a = ap.parse_args()
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start(); bad = 0
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width in a.width or [390, 1440]:
            for name, ok, got, want in run(browser, f"http://127.0.0.1:{server.server_port}", width):
                bad += not ok; print(width, "ok  " if ok else "FAIL", name, "" if ok else f"got {got} want {want}")
        browser.close()
    raise SystemExit(1 if bad else 0)


if __name__ == "__main__": main()
