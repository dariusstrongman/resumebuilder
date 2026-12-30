"""Phones: every table wider than its box at 390 px carries class t-wide, which prints "Swipe sideways to see the whole table".

    py scripts/table_hint.py [--write] [page ...]    without --write: exit 1 if a wide table has no hint or a fitting one has it

Serves the repo itself and measures each table in a 390 px browser. Needs Playwright.
"""
import functools
import http.server
import re
import subprocess
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
TAG = re.compile(r"<table\b[^>]*>")


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def main():
    write = "--write" in sys.argv
    pages = [a for a in sys.argv[1:] if not a.startswith("--")] or [
        f for f in subprocess.run(["git", "grep", "-l", "<table", "--", "*.html"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split()
        if not f.startswith(("builder", "email-templates/", "shots/", "dashboard/", "extension/"))]
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    bad = 0
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
        ctx.route("**/*", lambda r: r.continue_() if "127.0.0.1" in r.request.url else r.abort())
        pg = ctx.new_page()
        for f in pages:
            pg.goto(f"http://127.0.0.1:{srv.server_port}/{f}", wait_until="load")
            wide = pg.evaluate("[...document.querySelectorAll('.prose table')].map(t=>{t.classList.remove('t-wide');return t.scrollWidth>t.clientWidth+2})")
            src = (ROOT / f).read_text(encoding="utf-8")
            main_at = src.index("<main") if "<main" in src else 0
            head, body = src[:main_at], src[main_at:]
            tags = TAG.findall(body)
            if not wide:
                continue
            if len(tags) != len(wide):
                print(f"{f}: {len(tags)} tables in the file, {len(wide)} on the page; mark by hand")
                bad += 1
                continue
            it = iter(wide)

            def mark(m):
                t = re.sub(r' class="t-wide"', "", m.group(0))
                return t[:-1] + ' class="t-wide">' if next(it) else t
            new = TAG.sub(mark, body)
            if new != body:
                print(f"{f}: {sum(wide)} of {len(wide)} tables are wider than a phone" + ("" if write else " and the hints are wrong; run with --write"))
                if write:
                    (ROOT / f).write_text(head + new, encoding="utf-8", newline="\n")
                else:
                    bad += 1
        b.close()
    srv.shutdown()
    print(f"table_hint: {len(pages)} pages, {bad} wrong")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
