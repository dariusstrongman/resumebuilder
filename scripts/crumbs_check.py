"""Breadcrumbs sit on one line: every link, slash and page name in .crumbs shares one middle (within 1 px), at 390, 768 and 1440.

    py scripts/crumbs_check.py [page ...]      exit 1 when a page has a crooked or wrapped breadcrumb
"""
import functools
import http.server
import subprocess
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
MID = """() => {const o=[];document.querySelectorAll('.crumbs').forEach(c=>{if(!c.getClientRects().length)return;const w=document.createTreeWalker(c,NodeFilter.SHOW_TEXT);
 while(w.nextNode()){if(!w.currentNode.data.trim())continue;const r=document.createRange();r.selectNodeContents(w.currentNode);const b=r.getBoundingClientRect();
  o.push([w.currentNode.data.trim(),Math.round((b.top+b.height/2)*10)/10])}});return o}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


pages = sys.argv[1:] or [f for f in subprocess.run(["git", "grep", "-l", 'class="crumbs"', "--", "*.html"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split()
                         if not f.startswith(("shots/", "builder-app/"))]
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
base, bad, seen = f"http://127.0.0.1:{srv.server_port}/", [], 0
with sync_playwright() as p:
    b = p.chromium.launch()
    for w in (390, 768, 1440):
        c = b.new_context(viewport={"width": w, "height": 844})
        c.route("**/*", lambda r: r.continue_() if r.request.url.startswith((base, "data:")) else r.abort())
        g = c.new_page()
        for f in pages:
            g.goto(base + f, wait_until="load")
            t = g.evaluate(MID)
            seen += bool(t)
            if t and max(y for _, y in t) - min(y for _, y in t) > 1:
                bad.append(f"{f} {w}: {t}")
    b.close()
print("\n".join("FAIL " + x[:200] for x in bad[:20]))
print(f"crumbs_check: {len(pages)} pages, {seen} breadcrumbs measured, {len(bad)} crooked")
sys.exit(1 if bad or not seen else 0)
