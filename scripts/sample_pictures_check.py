"""Browser check of the sample pictures and the live demo, at 390 and 1440 wide:

    py scripts/sample_pictures_check.py [--base http://127.0.0.1:8891] [page ...]

Fails when a sample picture does not load, carries no
"Sample resume" label in a hero, or does anything when pressed; when a page scrolls sideways or a script breaks; when a yellow mark on the
hero sits beside its word; and when typing in "Try it free on a sample" moves a single line of the resume. No --base: serves the repo.
"""
import argparse
import functools
import http.server
import subprocess
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
LINES = """() => [...document.querySelectorAll('.demo__resume .doc p,.demo__resume .doc li,.demo__resume .doc h5')].map(e=>{const r=e.getBoundingClientRect(),b=document.querySelector('.demo__resume');
 const t=b.getBoundingClientRect();return [Math.round((r.top-t.top+b.scrollTop)*10),Math.round(r.height*10)]}).flat().join()"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base")
    ap.add_argument("pages", nargs="*")
    a = ap.parse_args()
    pages = a.pages or subprocess.run(["git", "grep", "-l", "-E", 'class="(pimg|thumb|card)|hp-paper', "--", "*.html"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split()
    pages = [f for f in pages if not f.startswith(("builder", "email-templates/", "shots/"))]
    if not a.base:
        srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        a.base = f"http://127.0.0.1:{srv.server_port}"
    fails, seen = [], 0
    with sync_playwright() as p:
        b = p.chromium.launch()
        for w, h in ((390, 844), (1440, 900)):
            ctx = b.new_context(viewport={"width": w, "height": h}, reduced_motion="reduce")
            ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith((a.base, "data:")) else r.abort())
            pg = ctx.new_page()
            errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)[:120]))
            pg.on("response", lambda r: errs.append(f"{r.status} {r.url}") if r.status >= 400 else None)
            for f in pages:
                pg.goto(f"{a.base}/{f}", wait_until="load")
                pg.evaluate("document.querySelectorAll('img[loading=lazy]').forEach(i=>i.loading='eager')")
                pg.wait_for_function("[...document.querySelectorAll('main img[src*=\"samples/\"]')].every(i=>i.complete)", timeout=15000)
                for x in pg.evaluate("""() => [...document.querySelectorAll('main img[src*="samples/"]')].map(i=>({src:i.getAttribute('src'),ok:i.naturalWidth>0,
                  link:!!i.closest('a[href*="samples/"],button'),fig:!!i.closest('figure.pimg')&&!i.closest('a'),tag:/^Sample resume/.test((i.closest('figure.pimg')?.querySelector('figcaption')?.textContent||'').trim())}))"""):
                    seen += 1
                    if not x["ok"]:
                        fails.append(f"{f} {w}: {x['src']} does not load")
                    if x["link"]:
                        fails.append(f"{f} {w}: {x['src']} can be opened")
                    if x["fig"] and not x["tag"]:
                        fails.append(f"{f} {w}: {x['src']} has no Sample resume label")
                pg.evaluate("document.querySelectorAll('main figure.pimg img,main .card__page img,main .thumb__pic img,.hp-paper img').forEach(i=>i.closest('a')||i.click())")
                pg.wait_for_timeout(150)
                if len(ctx.pages) > 1 or pg.url.split("#")[0] != f"{a.base}/{f}" or pg.locator("dialog[open]").count():
                    fails.append(f"{f} {w}: pressing a sample opens something")
                    pg.goto(f"{a.base}/{f}")
                if pg.evaluate("document.documentElement.scrollWidth-innerWidth") > 0:
                    fails.append(f"{f} {w}: scrolls sideways")
                if f == "index.html":
                    off = pg.evaluate("""() => {const b=document.querySelector('.hp-a img').getBoundingClientRect();return [...document.querySelectorAll('.hy-m')].filter(m=>{const r=m.getBoundingClientRect();
                      return Math.abs((r.top-b.top)/b.height*100-parseFloat(m.style.top))>.4||Math.abs((r.left-b.left)/b.width*100-parseFloat(m.style.left))>.4}).length}""")
                    if off or not pg.locator(".hy-m").count():
                        fails.append(f"{f} {w}: {off} yellow marks on the hero are off their word")
                    box = pg.locator("[data-demo-posting]")
                    box.fill("")
                    plain, total = pg.evaluate(LINES), pg.evaluate("document.documentElement.scrollHeight")
                    for text in ("Own weekly scheduling", " and cash reconciliation", ", loss prevention, POS register, Microsoft Excel, Spanish and ServSafe"):
                        box.press_sequentially(text, delay=5)
                        if pg.evaluate(LINES) != plain:
                            fails.append(f"{f} {w}: the demo resume moves while typing '{text}'")
                    n = pg.locator(".demo__resume mark").count()
                    if n < 6:
                        fails.append(f"{f} {w}: only {n} live highlights")
                    font = pg.evaluate("getComputedStyle(document.querySelector('.demo__resume .doc__n')).fontFamily")
                    if not font.startswith("Arial"):
                        fails.append(f"{f} {w}: the demo resume is not in the engine's typeface")
                if errs:
                    fails.append(f"{f} {w}: {errs[:2]}")
                    errs.clear()
            ctx.close()
        b.close()
    print("\n".join("FAIL " + x for x in fails[:60]))
    print(f"sample_pictures_check: {len(pages)} pages, {seen} pictures, {len(fails)} failures")
    raise SystemExit(1 if fails or not seen else 0)


if __name__ == "__main__":
    main()
