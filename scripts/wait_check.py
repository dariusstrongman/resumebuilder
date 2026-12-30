"""wait_check.py (12-29): the wait never stands still, the finished page is the file itself, and a failure is calm and covers nothing. Mocked.

  py scripts/wait_check.py wait [--seconds 20] [--width 390]      a slow order: a picture every 250 ms, none the same for more than half a second
  py scripts/wait_check.py pages                                  result dialog, success page, saved resumes and letter against the PDF, 390 and 1440
  py scripts/wait_check.py fails [--shots DIR]                    every failure on every form: words, place, focus, one order per press
Invented people only (tests/papers).
"""
import argparse, base64, functools, http.server, io, json, os, sys, threading, time
from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); P = os.path.join(ROOT, "tests", "papers")
b64 = lambda n: base64.b64encode(open(os.path.join(P, n), "rb").read()).decode(); text = lambda n: open(os.path.join(P, n), encoding="utf-8").read()
JOB = "Operations manager for a regional depot. Plan shifts, lead two crews, track costs, work with vendors and keep records clean."
ONE = {"resume_text": text("one-page.txt"), "resume_pdf_base64": b64("one-page.pdf"), "resume_docx_base64": "UEsDBA=="}
TWO = {"resume_text": text("two-pages.txt"), "resume_pdf_base64": b64("two-pages.pdf"), "resume_docx_base64": "UEsDBA=="}
LETTER = {"cover_letter_text": "Dear Hiring Team,\nI would like to help.", "cover_pdf_base64": b64("letter.pdf"), "cover_docx_base64": "UEsDBA=="}
GAP = {"gap_report": {"score": 81, "summary": "Strong on scheduling.", "skills_matched": ["Scheduling"], "skills_missing": ["Budgeting"], "recommendations": []}}
SB = "window.__sb={auth:{getSession:async()=>({data:{session:{access_token:'proof',expires_at:4e9}}}),refreshSession:async()=>({data:{}})},from(){const q=new Proxy({},{get:(_,k)=>k==='then'?undefined:()=>q});return q}};"
bad = 0


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT)); threading.Thread(target=server.serve_forever, daemon=True).start(); B = f"http://127.0.0.1:{server.server_port}"


def ok(name, good, note=""):
    global bad; bad += not good; print("ok  " if good else "FAIL", name, "" if good else str(note)[:400], flush=True)


def tab(br, w, answer, motion=None, dpr=1):
    """answer(body, n) -> dict to send, 'hold', 'drop' or ('status', 502)"""
    ctx = br.new_context(viewport={"width": w, "height": 900 if w > 600 else 844}, device_scale_factor=dpr, reduced_motion=motion or "no-preference"); g = ctx.new_page(); g.sent, g.errs, g.held = [], [], []
    g.on("pageerror", lambda e: g.errs.append(str(e)[:200])); g.on("dialog", lambda d: d.accept())
    def route(r):
        u = r.request.url
        if u.startswith(B) or "cdn" in u or "unpkg" in u: return r.continue_()
        if "n8n." not in u: return r.abort()
        b = json.loads(r.request.post_data or "{}"); send = lambda o, s=200: r.fulfill(status=s, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps(o))
        if b.get("gap_report"): return send(GAP)
        if b.get("mode") in ("tailor", "tailor_result", "fulfill", "grade", "get_resume"):
            g.sent.append(b); a = answer(b, len([x for x in g.sent if x.get("mode") == b["mode"]]))
            if a == "hold": g.held.append(lambda o: send(o)); return
            if a == "drop": return r.abort()
            if isinstance(a, tuple): return r.fulfill(status=a[1], content_type="text/html", headers={"Access-Control-Allow-Origin": "*"}, body="<h1>x</h1>")
            return send(a)
        return send({"ok": True, "valid": True, "uses_remaining": 9})
    ctx.route("**/*", route); return g


def fill(g, path, who="code", resume=None, cleanup=False, cover=False):
    g.goto(B + path); g.wait_for_timeout(800); resume = resume or ONE["resume_text"]
    if path == "/tailor/": g.click("[data-cv-swap]"); g.fill("#go-cv", resume); g.click("[data-save-text]"); g.click("[data-choice=cleanup]") if cleanup else g.fill("#go-job", JOB)
    else: g.click('[data-tab="paste"]'); g.fill("#resumeText", resume); cleanup or g.fill("#jobText", JOB)
    g.fill("#userEmail", "pat@example.com")
    if cover: g.check("#coverLetter", force=True)
    if who == "Pro": g.evaluate("()=>{proStatus.isPro=true;planState='known';window.RESUMEGO_USER_ID='00000000-0000-4000-8000-000000000000';%s}" % SB)
    if who == "code": g.click("#promoToggle"); g.fill("#promoCode", "PACK-TEST-0001"); g.wait_for_timeout(900)
def press(g): g.locator("[data-pay]:visible").first.click()


def moving(br, w, seconds, motion=None, where="order"):
    g = tab(br, w, lambda b, n: "hold" if b["mode"] != "tailor_result" else dict(TWO) if g.over else {"pending": True}, motion); g.over = False
    if where == "order": fill(g, "/tailor/"); press(g); g.wait_for_selector(".tailor-progress .paper--wait"); area = ".tailor-progress"
    elif where == "paid": g.goto(B + "/pricing.html"); g.evaluate("t=>sessionStorage.setItem('atshack:workspace:cs_test_abcdefghij12345',JSON.stringify({resume:t,job:'x',email:'p@example.com',at:Date.now()}))", ONE["resume_text"]); g.goto(B + "/success.html?session_id=cs_test_abcdefghij12345"); g.wait_for_selector(".paper--wait"); area = "#waitPaper"
    else: g.goto(B + "/resume-grader.html"); g.wait_for_timeout(900); g.click('#graderInput [data-tab="paste"]'); g.fill("#graderResumeText", ONE["resume_text"]); g.click("#graderBtn"); g.wait_for_selector(".paper--wait"); area = "#graderLoading"
    g.wait_for_timeout(400); box = g.locator(area).first.bounding_box(); clip = {"x": max(0, box["x"]), "y": max(0, box["y"]), "width": min(w, box["width"]), "height": min(700, box["height"], (900 if w > 600 else 844) - max(0, box["y"]))}
    t0, last, still, worst, lines, n, slowest = time.time(), None, time.time(), 0, [], 0, 0
    while time.time() - t0 < seconds:
        # the page is kept busy a third of the time: the movement must not depend on it
        if n % 3 == 0: g.evaluate("()=>{const e=performance.now()+120;while(performance.now()<e);}")
        at = time.time(); pic = Image.open(io.BytesIO(g.screenshot(clip=clip))).convert("L").resize((160, 160)); now = time.time(); n += 1
        if last is not None and sum(ImageStat.Stat(ImageChops.difference(pic, last)).sum) > 60: worst = max(worst, at - still); still = at
        elif last is None: still = at
        last = pic; line = g.evaluate("()=>(document.querySelector('.tp-status,#waitLine,.grader-loading-hint')||{}).textContent||''")
        if not lines or lines[-1] != line: lines.append(line)
        slowest = max(slowest, now - at); time.sleep(max(0, .25 - (time.time() - at)))
    worst = max(worst, time.time() - still - .25)
    ok(f"{w} {where} {motion or 'normal'}: {seconds} s, {n} pictures, nothing stands still over half a second (longest {worst:.2f} s, one picture takes up to {slowest:.2f} s)", worst <= .5 + slowest, worst); print("     lines:", lines)
    ok(f"{w} {where}: no numbered steps, no percent", not g.evaluate("()=>{const e=document.querySelector('.tailor-progress,#loading,#graderLoading').cloneNode(true);e.querySelectorAll('.paper').forEach(x=>x.remove());return /\\d ?%|step \\d/i.test(e.textContent)||!!e.querySelector('ol,.tp-steps,.success-steps')}"))
    if seconds >= 50: ok(f"{w} {where}: says it takes longer after 45 s", any("longer" in x for x in lines), lines)
    ok(f"{w} {where}: no script errors", not g.errs, g.errs); return g


def same(g, sel, pdf, name):
    """each drawn page against the PDF drawn by another program"""
    import fitz
    g.wait_for_selector(sel + "[data-paper=pages]", timeout=30000); doc = fitz.open(os.path.join(P, pdf)); n = g.locator(sel + " canvas").count(); ok(f"{name}: {doc.page_count} page(s)", n == doc.page_count, n)
    for i in range(min(n, doc.page_count)):
        data, css = g.evaluate("([s,i])=>{const c=document.querySelectorAll(s+' canvas')[i];const r=c.getBoundingClientRect();return [c.toDataURL('image/png'),[r.width,r.height,c.width]]}", [sel, i]); a = Image.open(io.BytesIO(base64.b64decode(data.split(",")[1]))).convert("L")
        page = doc[i]; pix = page.get_pixmap(matrix=fitz.Matrix(a.width / page.rect.width, a.width / page.rect.width)); b = Image.frombytes("RGB", (pix.width, pix.height), pix.samples).convert("L").resize(a.size)
        small = lambda x: x.resize((170, 220), Image.BOX); d = ImageStat.Stat(ImageChops.difference(small(a), small(b))).mean[0]; ink = 255 - ImageStat.Stat(small(b)).mean[0]
        ok(f"{name}: page {i + 1} is the PDF's page (differs {d:.2f} of 255, ink {ink:.1f})", d < 4 and ink > 2 and d < ink / 2, d); ok(f"{name}: page {i + 1} has paper proportions and is sharp", abs(css[0] / css[1] - page.rect.width / page.rect.height) < .01 and css[2] >= 2 * css[0] - 2, css)


def pages(br):
    for w in (390, 1440):
        for kind, res, pdf in (("one page", ONE, "one-page.pdf"), ("two pages", TWO, "two-pages.pdf")):
            g = tab(br, w, lambda b, n: dict(res, **LETTER) if b["mode"] != "tailor_result" else {"pending": True}); fill(g, "/tailor/", cover=True); press(g); g.wait_for_selector(".tailor-progress[data-done]", timeout=40000)
            same(g, ".tp-paper", pdf, f"{w} dialog {kind}"); same(g, ".tp-letter__paper", "letter.pdf", f"{w} dialog letter")
            ok(f"{w} dialog {kind}: the old drawing is gone", g.locator(".tp-line,.resume-preview,.tp-steps").count() == 0); ok(f"{w} dialog: the words are there for a screen reader", len(g.inner_text(".tp-paper .paper__text")) > 200); ok(f"{w} dialog: no script errors", not g.errs, g.errs)
            g.reload(); g.wait_for_timeout(1500); ok(f"{w} nothing opens by itself on a refresh, a small note waits", (g.locator(".tailor-progress").count(), g.locator(".tp-last").count()) == (0, 1))
        g = tab(br, w, lambda b, n: dict(TWO, **LETTER, status="complete", email="pat@example.com")); g.goto(B + "/success.html?session_id=cs_test_abcdefghij12345"); same(g, "#resultPaper", "two-pages.pdf", f"{w} success page"); g.click(".success-cover summary"); same(g, "#letterPaper", "letter.pdf", f"{w} success letter"); ok(f"{w} success: no script errors", not g.errs, g.errs)
        g = tab(br, w, lambda b, n: dict(ONE, resume_pdf_base64="JVBERi0xLjQK", status="complete")); g.goto(B + "/success.html?session_id=cs_test_abcdefghij12345"); g.wait_for_selector("#resultPaper[data-paper=none]", timeout=30000); ok(f"{w} a page that can't be drawn gives an Open PDF button", g.locator("#resultPaper .paper__open").is_visible() and g.locator(".resume-preview").count() == 0)
        # the sheet of the wait becomes the finished page in the same place
        g = tab(br, w, lambda b, n: "hold"); g.goto(B + "/success.html?session_id=cs_test_abcdefghij12345"); g.wait_for_selector(".paper--wait"); g.wait_for_timeout(500); at = "s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.left,r.top+scrollY,r.width].map(Math.round)}"; a = g.evaluate(at, "#waitPaper .paper__page"); w0 = g.evaluate("()=>[...document.querySelectorAll('#loading>*')].map(e=>[e.id||e.className,Math.round(e.getBoundingClientRect().top+scrollY),Math.round(e.getBoundingClientRect().height)])"); g.held[0](dict(ONE, status="complete", email="pat@example.com")); g.wait_for_selector("#resultPaper[data-paper=pages]"); g.wait_for_timeout(300); b = g.evaluate(at, "#resultPaper .paper__page"); parts = g.evaluate("()=>[...document.querySelectorAll('#success>*:not([hidden])')].filter(e=>e.getClientRects().length).slice(0,6).map(e=>[e.id||e.className,Math.round(e.getBoundingClientRect().top+scrollY),Math.round(e.getBoundingClientRect().height)])"); ok(f"{w} success: the finished page stands where the waiting sheet stood", all(abs(x - y) <= 2 for x, y in zip(a, b)), (a, b, parts, w0))


FAILS = [("server down", ("status", 502), "Our side is having trouble."), ("sign-in expired", {"error": "Please sign in again to use your account."}, "Your sign-in has expired."), ("code used up", {"error": "This pack code has no uses remaining. Buy another pack to continue."}, "This code has no uses left."),
         ("not verified", {"error": "The resume could not be verified. Your credit was not used."}, "That didn’t go through."), ("busy", {"error": "We are busy right now. Please try again in a minute."}, "Our side is having trouble."), ("unknown words", {"error": "TypeError: x of undefined at n8n"}, "That didn’t go through."), ("posting", {"error": "That looks like a job posting, not a resume."}, "That looks like a job posting.")]
PLACE = "()=>{const f=[...document.querySelectorAll('[data-fail]:not([hidden])')].filter(e=>!e.closest('dialog')&&e.getClientRects().length)[0];if(!f)return null;const r=f.getBoundingClientRect();const hit=[...document.querySelectorAll('.go__len select,[data-pay],.promo-row button,.go__cover,#userEmail,[name=page_pref]+.mode-card,#graderBtn')].filter(e=>e.getClientRects().length&&!f.contains(e)).filter(e=>{const q=e.getBoundingClientRect();return getComputedStyle(e.closest('[data-pay-bar]')||e).position!=='fixed'&&q.left<r.right-1&&q.right>r.left+1&&q.top<r.bottom-1&&q.bottom>r.top+1}).map(e=>e.id||e.className);const c=getComputedStyle(f);return {title:(f.querySelector('.fail__title')||{}).textContent,words:f.innerText,hit,role:f.getAttribute('role'),border:c.borderTopWidth,focus:document.activeElement===f}}"


def fails(br, shots):
    if shots: os.makedirs(shots, exist_ok=True)
    pos = "()=>['.go__cover','#go-pages','[data-main-action]','.promo-row','.foot','#coverLetterWrap','#submitBtn'].map(s=>document.querySelector(s)).filter(Boolean).map(e=>Math.round(e.getBoundingClientRect().top+scrollY))"
    for w in (390, 1440):
        for path in ("/tailor/", "/tailor.html"):
            for name, answer, title in FAILS:
                g = tab(br, w, lambda b, n: answer if b["mode"] == "tailor" else {"pending": True}); fill(g, path); before = g.evaluate(pos); press(g); g.wait_for_selector(".tp-fail:not([hidden])", timeout=20000); t = f"{w} {path} {name}"
                ok(t + ": the dialog says it plainly, resume still there", (g.inner_text(".tp-fail .fail__title"), g.locator(".tp-paper .paper__page").count()) == (title, 1), g.inner_text(".tp-fail"))
                ok(t + ": nothing technical, no claim about money that isn't known", not any(x in g.inner_text(".tp-fail") for x in ("n8n", "undefined", "502")) and ("No credit was used" in g.inner_text(".tp-fail")) == (name in ("sign-in expired", "not verified")), g.inner_text(".tp-fail"))
                shots and name in ("server down", "sign-in expired") and g.screenshot(path=f"{shots}/{w}_{path.strip('/').replace('.', '_')}_{name.replace(' ', '-')}_dialog.png"); g.click(".tp-close"); g.wait_for_timeout(300); m = g.evaluate(PLACE)
                ok(t + ": on the form it covers nothing and has no red box", m and not m["hit"] and m["border"] == "0px" and m["role"] == "alert", m)
                if w > 600: ok(t + ": the page did not move", g.evaluate(pos) == before, (before, g.evaluate(pos)))
                shots and (g.evaluate("()=>document.querySelector('[data-fail-host]').scrollIntoView({block:'center'})"), g.screenshot(path=f"{shots}/{w}_{path.strip('/').replace('.', '_')}_{name.replace(' ', '-')}.png"))
                ok(t + ": one order was sent", len([b for b in g.sent if b["mode"] == "tailor"]) == 1); ok(t + ": no script errors", not g.errs, g.errs)
        # the line drops: the page asks for the answer and shows it; no second order
        g = tab(br, w, lambda b, n: "drop" if b["mode"] == "tailor" else (dict(ONE) if n >= 2 else {"pending": True})); fill(g, "/tailor/", "Pro"); press(g); g.wait_for_timeout(1200); ok(f"{w} dropped line: says it is checking and not to order again", "checking" in g.inner_text(".tp-status") and "don’t order again" in g.inner_text(".tp-status"), g.inner_text(".tp-status")); g.wait_for_selector(".tailor-progress[data-done]", timeout=40000); ok(f"{w} dropped line: the finished resume is shown, one order", len([b for b in g.sent if b["mode"] == "tailor"]) == 1)
        # a card order whose line drops: nothing ran, nothing was charged. Told within a few seconds and the button works again
        for path in ("/tailor/", "/tailor.html"):
            for name, who, cover in (("$1 guest", "card", False), ("$1 signed in", "Pro", False), ("$1.50 guest", "card", True)):
                g = tab(br, w, lambda b, n: "drop" if b["mode"] == "tailor" else {"pending": True}); fill(g, path, who, cover=cover); g.evaluate("()=>{proStatus.isPro=false}"); press(g); t0 = time.time(); g.wait_for_function(PLACE, timeout=15000); m = g.evaluate(PLACE); took = time.time() - t0; words = g.locator("[data-fail]:not([hidden]):visible").first.inner_text(); g.wait_for_timeout(300)
                ok(f"{w} {path} {name}, line drops: told in {took:.1f} s that nothing was charged, button back, one order", took < 6 and "You weren’t charged" in words and "arrive" not in words and g.locator("[data-pay]:visible").first.is_enabled() and len([b for b in g.sent if b["mode"] == "tailor"]) == 1 and not g.errs, (took, words, g.errs))
        # never confirmed, then Check again finds it; the same order pressed again asks first
        g = tab(br, w, lambda b, n: "drop" if b["mode"] == "tailor" else (dict(ONE) if g.found else {"pending": True})); g.found = False; fill(g, "/tailor/", "Pro"); g.clock.install(); press(g); g.wait_for_selector(".tailor-progress"); [g.clock.run_for(7000) or time.sleep(.05) for _ in range(34)]; g.wait_for_selector(".tp-fail:not([hidden])", timeout=20000)
        ok(f"{w} never confirmed: says don't order again, offers a check", "don’t order again" in g.inner_text(".tp-fail") and g.locator(".tp-fail .fail__btn").first.inner_text() == "Check again", g.inner_text(".tp-fail")); shots and g.screenshot(path=f"{shots}/{w}_unknown_dialog.png"); g.found = True; g.locator(".tp-fail .fail__btn").first.click(); g.clock.run_for(3000); g.wait_for_selector(".tailor-progress[data-done]", timeout=20000); ok(f"{w} Check again shows the resume, still one order", len([b for b in g.sent if b["mode"] == "tailor"]) == 1)
        # offline, and the plain mistakes on the page
        g = tab(br, w, lambda b, n: ONE); fill(g, "/tailor/", "Pro"); g.context.set_offline(True); press(g); g.wait_for_timeout(700); m = g.evaluate(PLACE); ok(f"{w} offline: said, nothing sent", m and m["title"] == "You’re offline." and not g.sent, m)
        for steps, title in ((lambda g: press(g), "Add your resume first."), (lambda g: (g.click("[data-cv-swap]"), g.fill("#go-cv", ONE["resume_text"]), g.click("[data-save-text]"), press(g)), "Add the job posting.")):
            g = tab(br, w, lambda b, n: ONE); g.goto(B + "/tailor/"); g.wait_for_timeout(800); p0 = g.evaluate(pos); steps(g); g.wait_for_timeout(400); m = g.evaluate(PLACE); ok(f"{w} /tailor/ {title}: calm, covers nothing, moves nothing", m and m["title"] == title and not m["hit"] and (w < 600 or g.evaluate(pos) == p0), m); shots and g.screenshot(path=f"{shots}/{w}_{title.split()[-1].strip('.')}.png")
        for name, answer, title in (("limit", {"error": "You have used your 5 free grades for today. Sign in for 10 a day of your own, or get your tailored resume for $1.", "rate_limited": True}, "That’s today’s 5 free grades."), ("network limit", {"error": "This network has used today's free grades. Sign in for your own."}, "This network used today’s free grades."), ("posting", {"not_resume": "job_posting"}, "That looks like a job posting."), ("down", ("status", 502), None)):
            g = tab(br, w, lambda b, n: answer); g.goto(B + "/resume-grader.html"); g.wait_for_timeout(900); g.click('#graderInput [data-tab="paste"]'); g.fill("#graderResumeText", ONE["resume_text"]); g.click("#graderBtn"); g.wait_for_selector("#graderError:not([hidden])", timeout=15000); m = g.evaluate(PLACE); ok(f"{w} grader {name}", m and (title is None or m["title"] == title) and not m["hit"] and m["border"] == "0px", m); shots and (g.locator("#graderError").scroll_into_view_if_needed(), g.screenshot(path=f"{shots}/{w}_grader_{name.replace(' ', '-')}.png")); ok(f"{w} grader {name}: no script errors", not g.errs, g.errs)


ap = argparse.ArgumentParser(); ap.add_argument("what", choices=["wait", "pages", "fails"]); ap.add_argument("--seconds", type=int, default=20); ap.add_argument("--width", type=int, action="append"); ap.add_argument("--shots", default=""); A = ap.parse_args()
with sync_playwright() as pw:
    br = pw.chromium.launch()
    if A.what == "wait":
        for w in A.width or (390, 1440):
            g = moving(br, w, A.seconds); A.shots and (os.makedirs(A.shots, exist_ok=True), g.screenshot(path=f"{A.shots}/{w}_wait.png")); setattr(g, "over", True); A.seconds < 70 and g.held[0](dict(TWO)); g.wait_for_selector(".tailor-progress[data-done]", timeout=30000); A.shots and g.screenshot(path=f"{A.shots}/{w}_done.png")
            for where in ("paid", "grader"): h = moving(br, w, min(A.seconds, 12), where=where); A.shots and h.screenshot(path=f"{A.shots}/{w}_{where}.png")
            moving(br, w, 6, "reduce")
    elif A.what == "pages": pages(br)
    else: fails(br, A.shots)
    br.close()
print("BAD", bad); sys.exit(bool(bad))
