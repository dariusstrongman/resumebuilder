"""first_visit_check.py (01-01): a first visit looks like the second one. Before the real fonts are in, headings break into the same lines.

  py scripts/first_visit_check.py [--pages a.html,b.html] [--widths 1920,1440,390] [--shots DIR]     exit 1 on a finding

Each page is drawn twice: with the site's fonts, and with them held back (only the stand-ins "Newsreader Fit" and "Figtree Fit"). Then the fonts
are let in late, and the jump that makes is measured. Run it on Windows or a Mac for Georgia and Arial, and on Linux with
"Noto Serif", "Noto Serif Bold", "Roboto" and "Roboto Bold" installed for what an Android phone shows. A main heading or lead that breaks
differently always fails; of the smaller headings one in a hundred may (a line that is full to the last letter).
"""
import argparse, functools, http.server, os, re, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
os.environ["PW_TEST_SCREENSHOT_NO_FONTS_READY"] = "1"  # the held-back pictures must not wait for the fonts
PAGES = "index.html,tailor/index.html,resume-grader.html,pricing.html,how-it-works.html,about.html,resume-examples/index.html,blog/how-ats-systems-work.html,vs-jobscan.html,login.html"
LINES = """()=>[...document.querySelectorAll('main h1,main h2,main h3,main .lead,.nav2__links>li>*,main .btn')].filter(e=>e.getClientRects().length&&e.innerText.trim()).map(e=>{return[e.tagName+(e.className&&typeof e.className=='string'?'.'+e.className.split(' ')[0]:''),e.innerText.trim().slice(0,44),Math.round(e.getBoundingClientRect().height)]})"""
SHIFT = "new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__cls=(window.__cls||0)+e.value}).observe({type:'layout-shift',buffered:true})"


def main():
    a = argparse.ArgumentParser(); a.add_argument("--pages", default=PAGES); a.add_argument("--widths", default="1920,1440,390"); a.add_argument("--shots"); a = a.parse_args()
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
        def copyfile(self, x, y):
            try: super().copyfile(x, y)
            except OSError: pass
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT))); threading.Thread(target=s.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{s.server_port}"; bad = []; n = 0; worst = 0
    with sync_playwright() as p:
        br = p.chromium.launch()
        for page in a.pages.split(","):
            for width in map(int, a.widths.split(",")):
                seen = {}
                for mode in ("real", "held"):
                    ctx = br.new_context(viewport={"width": width, "height": 844 if width < 600 else 1000}, reduced_motion="reduce"); tab = ctx.new_page(); tab.add_init_script(SHIFT); waiting = []; held = [mode == "held"]
                    def route(r):
                        u = r.request.url
                        if not u.startswith((base, "data:", "blob:")): return r.abort()
                        if re.search(r"fonts/(newsreader|figtree)", u) and held[0]: return waiting.append(r)
                        r.continue_()
                    tab.route("**/*", route)
                    tab.goto(f"{base}/{page}", wait_until="commit")
                    if mode == "real": tab.wait_for_load_state("load"); tab.evaluate("document.fonts.ready.then(()=>1)")
                    tab.wait_for_timeout(900); seen[mode] = tab.evaluate(LINES)
                    if a.shots: Path(a.shots).mkdir(parents=True, exist_ok=True); tab.screenshot(path=f"{a.shots}/{page.replace('/', '_')}-{width}-{mode}.png")
                    if mode == "held":
                        before = tab.evaluate("window.__cls||0"); held[0] = False
                        for r in waiting: r.continue_()
                        tab.wait_for_timeout(900); jump = tab.evaluate("window.__cls||0") - before; worst = max(worst, jump)
                        now = tab.evaluate("document.fonts.check('600 40px Newsreader')&&[...document.fonts].some(f=>/^\\W?Newsreader\\W?$/.test(f.family)&&f.status=='loaded')")
                        if jump > .05: bad.append(f"{width} {page}: the page jumps {jump:.3f} when the fonts arrive")
                        if not now: bad.append(f"{width} {page}: the real font never came")
                    ctx.close()
                n += len(seen["real"])
                if len(seen["real"]) != len(seen["held"]): bad.append(f"{width} {page}: {len(seen['real'])} and {len(seen['held'])} texts"); continue
                for x, y in zip(seen["real"], seen["held"]):
                    if abs(x[2] - y[2]) > 6: bad.append(f"{width} {page} {x[0]} \"{x[1]}\": {y[2]} px high first, {x[2]} later")
        br.close()
    small = [b for b in bad if re.search(r" (H2|H3)", b)]
    if len(small) * 100 <= n:
        for b in small: print("near", b)
        bad = [b for b in bad if b not in small]
    for b in bad: print("FAIL", b)
    print(f"{'FAIL' if bad else 'PASS'}: {n} texts, {len(bad)} findings, biggest jump {worst:.3f}"); return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
