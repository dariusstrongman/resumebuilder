"""refresh_frames.py (12-29): record every frame of a refresh and fail when any frame differs from the settled page.

  py scripts/refresh_frames.py [--base URL] [--pages /tailor/,/pricing.html | --all] [--states out,in,pro,draft,indraft,scrolled]
                               [--widths 1440,390] [--nets normal,slow] [--dark] [--shots DIR] [--workers 6]
Before a refresh the page already looks the way it will look after it, so every frame in between must look the same: anything else is a
flash (white, "Sign in" turning into "Account", a draft filling in, a menu bar changing colour, a font or picture arriving late, an entrance
animation, a jump). Without --base it serves this folder with the live site's cache times. Sign-in and the order server are answered here.
Needs Playwright. first_paint.py --frames runs it on every page.
"""
import argparse, base64, concurrent.futures as cf, functools, http.server, io, json, os, re, subprocess, sys, threading, time
from urllib.parse import urlsplit
from PIL import Image, ImageChops, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEY = "sb-jjiizicwjldusuteffnb-auth-token"
USER = {"id": "00000000-0000-4000-8000-000000000001", "aud": "authenticated", "role": "authenticated", "email": "pat@example.com", "app_metadata": {}, "user_metadata": {}, "created_at": "2026-01-01T00:00:00Z"}
RESUME = "Pat Example\nShift Supervisor\nDenver, CO | pat@example.com\n\nSUMMARY\nRuns daily scheduling for two crews.\n\nEXPERIENCE\n" + "Shift Supervisor, Larkspur Supply Co., Denver, CO          Mar 2021 - Present\n- Schedules two crews and keeps vendors on time.\n- Keeps safety records for the depot.\n" * 6
JOB = "Operations manager for a regional depot. Plan shifts, lead two crews, track costs, work with vendors and keep records clean."
STATES = ("out", "in", "pro", "draft", "indraft", "scrolled")
LIMIT = 0.00015        # share of the picture that may differ (about 150 pixels at 1440 x 900: a caret, a rounding edge)


class Site(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header("Cache-Control", "max-age=600"); super().end_headers()


def serve(root=ROOT):
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Site, directory=root)); s.daemon_threads = True
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{s.server_port}"


def pages():
    names = subprocess.run(["git", "ls-files", "*.html"], cwd=ROOT, capture_output=True, text=True).stdout.split() or [
        os.path.relpath(os.path.join(d, f), ROOT).replace("\\", "/") for d, _, fs in os.walk(ROOT) for f in fs if f.endswith(".html")]
    out = []
    for f in names:
        if f.startswith(("assets/", "extension/", "email-templates/", "builder-app/", "node_modules/", "shots/")): continue
        t = open(os.path.join(ROOT, f), encoding="utf-8").read()
        if 'http-equiv="refresh"' in t or "nav2__in" not in t and "ed-" not in t: continue     # a page that only sends you on
        out.append("/" + re.sub(r"(^|/)index\.html$", r"\1", f))
    return out


def answer(url, state):
    if "/auth/v1/user" in url: return USER if state in ("in", "pro", "indraft") else None
    if "/rest/v1/subscriptions" in url: return [{"plan": "pro_monthly", "status": "active", "current_period_end": "2027-06-01T00:00:00Z"}] if state == "pro" else []
    if "/rest/v1/" in url: return []
    if "/auth/v1/" in url: return {}
    return {"ok": True}


def record(pw_browser, base, path, state, width, net, dark=False):
    """-> list of (ms since the refresh, picture), the last one settled"""
    height = 900 if width > 600 else 844
    ctx = pw_browser.new_context(viewport={"width": width, "height": height}, color_scheme="dark" if dark else "light", is_mobile=width < 600, has_touch=width < 600)
    try:
        # endless loops (a floating picture, the logo strip) stand still for the comparison, and the caret does not blink; entrances still count
        ctx.add_init_script("(()=>{const f=()=>{try{document.getAnimations().forEach(a=>{const t=a.effect&&a.effect.getTiming();if(t&&t.iterations===Infinity&&a.playState!=='paused'){a.pause();a.currentTime=t.delay}})}catch(e){}requestAnimationFrame(f)};requestAnimationFrame(f);const s=()=>{if(!document.documentElement)return setTimeout(s);const e=document.createElement('style');e.textContent='*{caret-color:transparent!important}';document.documentElement.append(e)};s()})()")
        page = ctx.new_page(); cdp = ctx.new_cdp_session(page); frames = []
        def paused(e):
            data = answer(e["request"]["url"], state); origin = e["request"]["headers"].get("Origin", "*")
            head = [{"name": "Access-Control-Allow-Origin", "value": origin}, {"name": "Access-Control-Allow-Headers", "value": "*, authorization, apikey, content-type, x-client-info, x-supabase-api-version, accept-profile, prefer"},
                    {"name": "Access-Control-Allow-Methods", "value": "*"}, {"name": "Access-Control-Expose-Headers", "value": "*"}, {"name": "Content-Type", "value": "application/json"}]
            cdp.send("Fetch.fulfillRequest", {"requestId": e["requestId"], "responseCode": 200 if data is not None else 401, "responseHeaders": head, "body": base64.b64encode(json.dumps(data if data is not None else {"message": "no session"}).encode()).decode()})
        cdp.on("Fetch.requestPaused", paused)
        cdp.send("Fetch.enable", {"patterns": [{"urlPattern": "*supabase.co*"}, {"urlPattern": "*n8n.stromation.com*"}, {"urlPattern": "*googletagmanager.com*"}]})
        page.goto(base + "/robots.txt")
        if state in ("in", "pro", "indraft"):
            session = {"access_token": "a.b.c", "token_type": "bearer", "expires_in": 864000, "expires_at": int(time.time()) + 864000, "refresh_token": "r", "user": USER}
            page.evaluate("([k,v])=>localStorage.setItem(k,v)", [KEY, json.dumps(session)])
        page.goto(base + path); page.wait_for_timeout(1500)
        if state in ("draft", "indraft"):
            if page.query_selector("#go-cv"):
                page.click("[data-cv-swap]"); page.fill("#go-cv", RESUME); page.click("[data-save-text]"); page.fill("#go-job", JOB); page.fill("#userEmail", "pat@example.com")
                if state == "indraft": page.click("[data-choice=cleanup]"); page.click("#coverLetterWrap"); page.evaluate("()=>{const s=document.querySelector('#go-pages');s.value='2';s.dispatchEvent(new Event('change',{bubbles:true}))}")
            elif page.query_selector("#resumeText"):
                page.click('[data-tab="paste"]'); page.fill("#resumeText", RESUME); page.fill("#jobText", JOB); page.fill("#userEmail", "pat@example.com")
            page.wait_for_timeout(600); page.evaluate("()=>{document.activeElement&&document.activeElement.blur();scrollTo(0,0)}")
        page.mouse.move(2, height - 2)
        if state == "scrolled": page.evaluate("()=>scrollTo(0,520)"); page.wait_for_timeout(500)
        if state in ("in", "pro", "indraft", "scrolled"): page.reload(); page.wait_for_timeout(2200)         # what the page remembers is stored now
        page.wait_for_timeout(700); before = page.screenshot()
        for _ in range(6):                       # a page that plays something once (the home page's picture) is recorded after it has ended
            page.wait_for_timeout(900); now = page.screenshot(); same = now == before; before = now
            if same: break
        if net == "slow": cdp.send("Network.enable"); cdp.send("Network.emulateNetworkConditions", {"offline": False, "latency": 150, "downloadThroughput": 200_000, "uploadThroughput": 90_000})
        t0 = [None]
        def shot(e):
            frames.append((e["metadata"].get("timestamp", time.time()), base64.b64decode(e["data"]))); cdp.send("Page.screencastFrameAck", {"sessionId": e["sessionId"]})
        cdp.on("Page.screencastFrame", shot); cdp.send("Page.startScreencast", {"format": "png", "everyNthFrame": 1}); page.wait_for_timeout(250); n0 = len(frames); t0 = time.time()
        page.reload(wait_until="load", timeout=60000); page.wait_for_timeout(2600 if net == "normal" else 4200)
        cdp.send("Page.stopScreencast"); after = page.screenshot()
        pic = lambda b: Image.open(io.BytesIO(b)).convert("RGB")
        a, z = pic(before), pic(after); fit = lambda i: i if i.size == z.size else i.resize(z.size)
        return a, [(round((t - t0) * 1000), fit(pic(b))) for t, b in frames[max(0, n0 - 1):]], z
    finally:
        ctx.close()


def differ(a, b):
    mask = ImageChops.difference(a, b).convert("L").point(lambda v: 255 if v > 26 else 0)
    return mask.histogram()[255] / (a.width * a.height), mask.getbbox()


def judge(before, frames, after):
    """-> list of (ms, share, box, picture) of the frames that are not the settled page"""
    out, last = [], None
    share, box = differ(before, after)
    if share > LIMIT: out.append((-1, share, box, before))       # the page did not come back as it was
    for ms, pic in frames:
        share, box = differ(pic, after)
        if share <= LIMIT: last = None; continue
        if last is not None and differ(pic, last)[0] <= LIMIT: continue
        out.append((ms, share, box, pic)); last = pic
    return out


def sheet(bad, after, path):
    pics = [p for *_, p in bad][:7] + [after]; w = 700 if after.width > 600 else 300; h = round(after.height * w / after.width); cols = 2 if w == 700 else 4
    o = Image.new("RGB", (cols * (w + 10), -(-len(pics) // cols) * (h + 34)), "#ff00ff"); d = ImageDraw.Draw(o)
    for i, p in enumerate(pics):
        x, y = i % cols * (w + 10), i // cols * (h + 34); o.paste(p.resize((w, h)), (x, y + 24))
        d.text((x + 4, y + 6), "settled" if i == len(pics) - 1 else "before the refresh, not the same" if bad[i][0] < 0 else f"{bad[i][0]} ms, {bad[i][1]:.2%} differs, box {bad[i][2]}", fill="white")
    o.save(path)


def job(a):
    base, items, shots = a
    from playwright.sync_api import sync_playwright
    out = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for path, state, width, net, dark in items:
            name = f"{path} {state} {width} {net}{' dark' if dark else ''}"
            try:
                before, frames, after = record(browser, base, path, state, width, net, dark); bad = judge(before, frames, after)
            except Exception as e:
                out.append((name, [("error", str(e).splitlines()[0][:160], None)], 0)); continue
            if bad and shots: sheet(bad, after, os.path.join(shots, re.sub(r"\W+", "_", name).strip("_") + ".png"))
            out.append((name, [(ms, round(share, 5), box) for ms, share, box, _ in bad], len(frames)))
        browser.close()
    return out


def run(base, items, shots="", workers=6):
    if shots: os.makedirs(shots, exist_ok=True)
    groups = [g for g in (items[i::workers] for i in range(workers)) if g]; done = []
    with cf.ProcessPoolExecutor(len(groups)) as pool:
        for part in pool.map(job, [(base, g, shots) for g in groups]): done += part
    return sorted(done)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--base", default=""); ap.add_argument("--pages", default=""); ap.add_argument("--all", action="store_true"); ap.add_argument("--states", default="out,in")
    ap.add_argument("--widths", default="1440,390"); ap.add_argument("--nets", default="normal"); ap.add_argument("--dark", action="store_true"); ap.add_argument("--shots", default=""); ap.add_argument("--workers", type=int, default=6); a = ap.parse_args()
    paths = pages() if a.all else [x for x in a.pages.split(",") if x] or ["/tailor/"]
    items = [(p, s, int(w), n, a.dark) for p in paths for s in a.states.split(",") for w in a.widths.split(",") for n in a.nets.split(",")]
    base = a.base.rstrip("/") or serve(); results = run(base, items, a.shots, a.workers); bad = [r for r in results if r[1]]
    for name, frames, n in results: print(("FLASH " if frames else "ok    ") + name, f"({n} frames)", frames[:5] if frames else "")
    print(f"refresh_frames: {len(results) - len(bad)} ok, {len(bad)} flash")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
