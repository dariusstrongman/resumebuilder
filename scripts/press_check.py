"""No button does nothing: every form and button outside Tailor, pressed with nothing or something wrong in it, and with a server that fails.

    py scripts/press_check.py [--base URL] [--only words] [--shots DIR]      exit 1 on a finding

At 1440x900 and 390x844 each press must end in words the person can see: inside the window, not under the header, a bar or the chat button,
in an element a screen reader announces (or that holds the cursor). A missing box is marked aria-invalid and holds the cursor, and its message
goes away once it is filled. A slow server shows "working" on the button, a failed one gives a line with a way to try again.
No request leaves this computer: every server answer is made up here.
"""
import argparse
import functools
import http.server
import json
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CORS = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"}
RESUME = "Jordan Avery\nAustin, TX | jordan@example.com\nExperience\nStore Supervisor, Corner Market, 2021 to now. Responsible for scheduling 12 people.\nSkills: Excel, POS"
BARE = "Jordan Avery\n\nEXPERIENCE\nStore Supervisor | Corner Market  Jan 2021 - Dec 2024\n- Scheduled crew rotations across four sites\n- Trained new staff\n\nSKILLS\nExcel, POS"
FULL = BARE.replace("Avery\n", "Avery\njordan@example.com | 312-555-0188 | Austin, TX\n")
JOB = "Store Supervisor. Requirements: 2+ years of retail experience, cash handling and loss prevention, Microsoft Excel required. Class A CDL preferred, bilingual Spanish nice to have."
GRADERS = ["index.html", "resume-grader.html", "ats-resume-checker-no-sign-up.html"]
CHECKS = ["keyword-extractor.html", "resume-grader.html", "ats-resume-checker-no-sign-up.html", "tailor-resume-to-job-description.html", "workday-ats.html"]
JWT = "e30.eyJleHAiOjQxMDI0NDQ4MDB9.x"
SIGNED = json.dumps({"access_token": JWT, "refresh_token": "r", "token_type": "bearer", "expires_in": 3600, "expires_at": 4102444800, "user": {"id": "u1", "email": "jordan@example.com", "aud": "authenticated"}})

# words that are on screen, readable and not covered: [text, announced]
SEEN = r"""() => {const out=[],vis=e=>{const s=getComputedStyle(e);return s.visibility!=='hidden'&&s.display!=='none'&&+s.opacity>.5};
 const sel='[role=alert],[role=status],[aria-live],.need,.email-feedback,.auth-msg,.fail,.err,.toast,dialog[open] h2,#rbaResults,.unsub-state.active,button[disabled],[aria-busy=true],[data-press-words],dialog[open] button[disabled],.is-pressed';
 for(const e of document.querySelectorAll(sel)){const t=(e.innerText||'').replace(/\s+/g,' ').trim();if(!t||!vis(e))continue;
  const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let ok=false;while(w.nextNode()){const n=w.currentNode;if(!n.data.trim())continue;const r=document.createRange();r.selectNodeContents(n);const b=r.getClientRects()[0];if(!b||b.width<2)continue;
   const x=b.left+Math.min(b.width/2,40),y=b.top+b.height/2;if(y<0||y>innerHeight||x<0||x>innerWidth||b.bottom>innerHeight+1||b.top<-1)break;const top=document.elementFromPoint(x,y);ok=!!top&&(e.contains(top)||top.contains(n));break}
  if(ok)out.push([t.slice(0,150),!!e.closest('[role=alert],[role=status],[aria-live],dialog')||e.contains(document.activeElement)||e.matches('button')])}
 return out}"""


def server(state):
    def handle(route):
        q = route.request
        u = q.url
        if u.startswith(state["base"]) or u.startswith(("data:", "blob:")) or "cdn.jsdelivr.net/npm/@supabase" in u:
            return route.continue_()
        if q.method == "OPTIONS":
            return route.fulfill(status=204, headers=CORS)
        ok = json.dumps({"ok": True, "success": True})
        if "webhook/health" in u:
            return route.fulfill(status=200, headers=CORS, content_type="application/json", body=ok)
        for part in ("resume-tailor", "grader-relay", "/auth/v1/", "grader-unsubscribe", "builder"):
            if part in u:
                state["asked"].append(u)
                if state["mode"] == "drop":
                    return route.abort()
                if state["mode"] == "hang":
                    return None
                if state["mode"] == "500":
                    return route.fulfill(status=500, headers=CORS, content_type="application/json", body='{"error":"Internal error"}')
                if state["mode"] == "refuse":
                    return route.fulfill(status=400, headers=CORS, content_type="application/json", body='{"code":400,"error_code":"invalid_credentials","msg":"Invalid login credentials"}')
                body = json.dumps({"score": 62, "grade": "D", "summary": "Clear.", "issues": [{"title": "No numbers", "description": "Add one."}]}) if part == "resume-tailor" else "{}" if part == "/auth/v1/" else ok
                return route.fulfill(status=200, headers=CORS, content_type="application/json", body=body)
        return route.abort()
    return handle


HEIC = {"name": "me.heic", "mimeType": "image/heic", "buffer": b"x" * 50}


def cases():
    """(name, page, server mode, before the press, press, needs a box, how to put it right, signed in)"""
    c = []
    add = lambda *a, **k: c.append((a + (None,) * 7)[:7] + (k.get("signed", False),))
    paste = lambda g: g.evaluate("switchGraderTab('paste')")
    for p in GRADERS:
        add("grader: nothing chosen", p, "ok", None, "#graderBtn", True)
        add("grader: paste box empty", p, "ok", paste, "#graderBtn", True, lambda g: g.fill("#graderResumeText", RESUME))
        add("grader: three words", p, "ok", lambda g: (paste(g), g.fill("#graderResumeText", "my resume text")), "#graderBtn", True, lambda g: g.fill("#graderResumeText", RESUME))
        add("grader: a picture as file", p, "ok", lambda g: (g.locator("#graderUploadZone").scroll_into_view_if_needed(), g.set_input_files("#graderFileInput", HEIC)), None)
        for m in ("500", "drop"):
            add(f"grader: server {m}", p, m, lambda g: (paste(g), g.fill("#graderResumeText", RESUME)), "#graderBtn")
        graded = lambda g: (paste(g), g.fill("#graderResumeText", RESUME), g.click("#graderBtn"), g.wait_for_selector("#graderEmailInput"))
        add("report by email: no address", p, "ok", graded, "#graderEmailBtn", True, lambda g: g.fill("#graderEmailInput", "jordan@example.com"))
        add("report by email: server 500", p, "ok", lambda g: (graded(g), g.state.update(mode="500"), g.fill("#graderEmailInput", "jordan@example.com")), "#graderEmailBtn")
        add("report by email: working", p, "ok", lambda g: (graded(g), g.state.update(mode="hang"), g.fill("#graderEmailInput", "jordan@example.com")), "#graderEmailBtn")
    for p in CHECKS:
        add("job check: nothing", p, "ok", None, "#jmRun", True, lambda g: g.fill("#jmJob", JOB))
        add("job check: resume, no posting", p, "ok", lambda g: g.fill("#jmCv", RESUME), "#jmRun", True, lambda g: g.fill("#jmJob", JOB))
        add("job check: two words of resume", p, "ok", lambda g: (g.fill("#jmJob", JOB), g.fill("#jmCv", "my resume")), "#jmRun", True, lambda g: g.fill("#jmCv", RESUME))
        add("job check: a picture as file", p, "ok", lambda g: (g.locator("#jmPick").scroll_into_view_if_needed(), g.set_input_files("[data-posting-match] input[type=file]", HEIC)), None)
    add("bullet analyzer: nothing", "resume-bullet-analyzer.html", "ok", None, "#rbaBtn", True, lambda g: g.fill("#rbaInput", "Led a team of 5"))
    L, up = "login.html", lambda g: g.click('.auth-tab[data-mode="signup"]')
    si, su = '#signinForm [type="submit"]', '#signupForm [type="submit"]'
    f = lambda form, **v: lambda g: [g.fill(f"#{form} [name={k}]", x) for k, x in v.items()]
    add("sign in: nothing", L, "ok", None, si, True, f("signinForm", email="jordan@example.com"))
    add("sign in: no password", L, "ok", f("signinForm", email="jordan@example.com"), si, True, f("signinForm", password="secret-pass"))
    add("sign in: wrong password", L, "refuse", f("signinForm", email="jordan@example.com", password="secret-pass"), si)
    for m in ("500", "drop", "hang"):
        add(f"sign in: server {m}", L, m, f("signinForm", email="jordan@example.com", password="secret-pass"), si)
    add("sign up: nothing", L, "ok", up, su, True, f("signupForm", name="Jordan"))
    add("sign up: no email", L, "ok", lambda g: (up(g), f("signupForm", name="Jordan")(g)), su, True, f("signupForm", email="jordan@example.com"))
    add("sign up: short password", L, "ok", lambda g: (up(g), f("signupForm", name="Jordan", email="jordan@example.com", password="abc")(g)), su, True, f("signupForm", password="secret-pass"))
    for m in ("500", "drop", "hang"):
        add(f"sign up: server {m}", L, m, lambda g: (up(g), f("signupForm", name="Jordan", email="jordan@example.com", password="secret-pass")(g)), su)
    add("forgot password: no email", L, "ok", None, "#forgotLink", True, f("signinForm", email="jordan@example.com"))
    for m in ("ok", "500", "drop", "hang"):
        add(f"forgot password: server {m}", L, m, f("signinForm", email="jordan@example.com"), "#forgotLink")
    R, rl = "reset-password.html", '#linkForm [type="submit"]'
    add("new reset link: no email", R, "ok", None, rl, True, f("linkForm", email="jordan@example.com"))
    for m in ("ok", "500", "drop", "hang"):
        add(f"new reset link: server {m}", R, m, f("linkForm", email="jordan@example.com"), rl)
    rs = '#resetForm [type="submit"]'
    add("new password: nothing", R, "ok", None, rs, True, f("resetForm", password="secret-pass"), signed=True)
    add("new password: not the same", R, "ok", f("resetForm", password="secret-pass", confirm="secret-pasz"), rs, True, f("resetForm", confirm="secret-pass"), signed=True)
    for m in ("500", "drop", "hang"):
        add(f"new password: server {m}", R, m, f("resetForm", password="secret-pass", confirm="secret-pass"), rs, signed=True)
    for p in ("index.html", "pricing.html"):
        for m in ("500", "drop", "hang"):
            add(f"buy a 10-pack: server {m}", p, m, None, "#buyPackBtn")
            add(f"go Pro, signed in: server {m}", p, m, None, "#goProBtn", signed=True)
        add("go Pro, signed out", p, "ok", None, "#goProBtn")
    for i in (0, 1):
        add(f"Pro page button {i + 1}, signed out", "pro.html", "ok", None, f"main a.btn[data-pay] >> nth={i}")
        add(f"Pro page button {i + 1}: server 500", "pro.html", "500", None, f"main a.btn[data-pay] >> nth={i}", signed=True)
    K = "contact.html"
    kf, kb = f("ct-form", name="Jordan", email="jordan@example.com"), '#ct-form [type="submit"]'
    add("contact: nothing", K, "ok", None, kb, True, f("ct-form", email="jordan@example.com"))
    add("contact: no message", K, "ok", kf, kb, True, f("ct-form", message="My order did not arrive."))
    add("contact: all filled in", K, "ok", lambda g: (kf(g), f("ct-form", message="My order did not arrive.")(g)), kb)
    add("contact: copy refused", K, "ok", lambda g: g.evaluate("Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject(new Error('no'))},configurable:true})"), "#ct-copy")
    for m in ("500", "drop"):
        add(f"unsubscribe: server {m}", "unsubscribe.html?t=" + "a" * 32, m, None, "[data-unsub-again]")
    def build(g, text):
        g.get_by_role("tab", name="Paste text").click()
        g.get_by_label("Your resume text").fill(text)
        g.get_by_role("button", name="Keep it on my device").click()
        g.wait_for_selector(".editor-layout", timeout=20000)
        g.wait_for_timeout(1200)
    B, down = "builder/#/import", ".workspace-download button:visible, .mobile-tab-bar > span button:visible"
    add("builder download: no email yet", B, "ok", lambda g: build(g, BARE), down, True, lambda g: g.fill("[data-basic=email]", "jordan@example.com"))
    for m in ("500", "drop", "hang"):
        add(f"builder download, Word for $1: server {m}", B, "ok", lambda g, m=m: (build(g, FULL), g.click(down), g.wait_for_selector(".payment-checkout:enabled"), g.wait_for_timeout(400), g.state.update(mode=m)), "dialog .payment-checkout", False)
    return c


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base")
    ap.add_argument("--only", default="")
    ap.add_argument("--shots")
    a = ap.parse_args()
    if not a.base:
        srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        a.base = f"http://127.0.0.1:{srv.server_port}/"
    bad, done = [], 0
    todo = [x for x in cases() if a.only.lower() in (x[0] + " " + x[1]).lower()]
    with sync_playwright() as p:
        b = p.chromium.launch()
        for w, h in ((1440, 900), (390, 844)):
            for name, page, mode, before, press, box, fix, signed in todo:
                state = {"base": a.base, "mode": mode if not name.startswith("report") else "ok", "asked": []}
                c = b.new_context(viewport={"width": w, "height": h})
                if signed:
                    c.add_init_script(f"localStorage.setItem('sb-jjiizicwjldusuteffnb-auth-token',{json.dumps(SIGNED)});localStorage.setItem('atshack:health:ts',String(Date.now()))")
                g = c.new_page()
                g.state, errs = state, []
                g.on("pageerror", lambda e: errs.append(str(e)[:100]))
                g.route("**/*", server(state))
                g.set_default_timeout(6000)
                shot = lambda: g.screenshot(path=str(Path(a.shots) / f"{w}-{page.split('?')[0].replace('/', '_')}-{name.replace(':', '').replace(' ', '_')}.png"))
                shoot = lambda: a.shots and shot()
                why = []
                try:
                    g.goto(a.base + page, wait_until="load", timeout=30000)  # many pages in a row: a slow start is not a finding
                    if w > 700 or page.startswith("contact"):  # the round chat button is another company's script: a stand-in of its size and place
                        g.evaluate("if(document.querySelector('script[src*=\"maya-chat\"]')){const d=document.createElement('div');d.id='chat-stand-in';d.style.cssText='position:fixed;right:20px;bottom:20px;width:60px;height:60px;z-index:99999;background:#f0f';document.body.append(d)}")
                    g.wait_for_timeout(250)
                    was = g.evaluate(SEEN)
                    if before:
                        before(g)
                    url = g.url
                    if press:
                        t = g.locator(press).first
                        mode = state["mode"]
                        t.scroll_into_view_if_needed()
                        g.wait_for_timeout(150)
                        was = [] if name.startswith("unsub") else g.evaluate(SEEN)  # there the same words come back after "One sec"
                        if t.evaluate('e=>e.disabled'):
                            why.append("the button is off and says nothing")
                        else:
                            t.click(force=True)  # aria-disabled buttons answer too
                    if "hang" in mode or "working" in name:
                        g.wait_for_timeout(700)
                    else:
                        g.wait_for_timeout(1300)
                    if g.url.split("#")[0] == url.split("#")[0]:
                        now = [x for x in g.evaluate(SEEN) if x not in was]
                        if not now:
                            why.append("nothing to see")
                        elif not any(said for _, said in now):
                            why.append("a screen reader is not told")
                        if mode in ("500", "drop") and now and not g.evaluate("[...document.querySelectorAll('button,a')].some(e=>/try again|again/i.test(e.innerText)&&e.offsetParent)||[...document.querySelectorAll('[role=alert],.auth-msg,.need,.toast')].some(e=>/try again|minute|connection/i.test(e.innerText))"):
                            why.append("no way to try again")
                        if box and not why:
                            on = g.evaluate("(()=>{const e=document.activeElement;const r=e.getBoundingClientRect();return [e.matches('input,textarea,select,button'),!!e.closest('[aria-invalid=true],.is-missing')||!!e.querySelector('.is-missing')||!!document.querySelector('.is-missing'),r.top>=-1&&r.top<innerHeight]})()")
                            if not on[0]:
                                why.append("the cursor is not in the empty box")
                            if not on[1]:
                                why.append("the empty box is not marked")
                            if not on[2]:
                                why.append("the empty box is off screen")
                            if fix:
                                shoot()
                                fix(g)
                                g.wait_for_timeout(250)
                                left = [x[0] for x in now if x[0] in [y[0] for y in g.evaluate(SEEN)]]
                                if left:
                                    why.append(f"the message stays after the box is filled: {left[0][:60]}")
                except Exception as e:
                    why.append("could not press: " + str(e).split("\n")[0][:110])
                if errs:
                    why.append("script error " + errs[0])
                done += 1
                if not (box and fix):
                    shoot()
                if why:
                    bad.append(f"{w} {page.split('?')[0]} | {name} | {'; '.join(why)}")
                c.close()
        b.close()
    print("\n".join("FAIL " + x for x in bad))
    print(f"press_check: {done} presses, {len(bad)} wrong")
    raise SystemExit(1 if bad or not done else 0)


if __name__ == "__main__":
    main()
