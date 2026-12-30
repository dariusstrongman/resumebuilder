"""No table on the site breaks a word in the middle ("counterbalanc / e"): 360, 390, 768 and 1440 px wide, every page with a table.

    py scripts/word_break_check.py [page ...]      exit 1 on a finding

A word may turn the line after a hyphen or a slash, and a web or mail address may turn anywhere.
"""
import functools
import http.server
import subprocess
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
FIND = r"""() => {const out=[];for(const c of document.querySelectorAll('main table th,main table td')){if(!c.getClientRects().length)continue;
 const w=document.createTreeWalker(c,NodeFilter.SHOW_TEXT);while(w.nextNode()){const n=w.currentNode;for(const m of n.data.matchAll(/[\p{L}\p{N}'’]{2,}/gu)){
  const r=document.createRange();r.setStart(n,m.index);r.setEnd(n,m.index+m[0].length);const t=[...r.getClientRects()].filter(x=>x.width>.5);
  if(t.length>1&&Math.abs(t[0].top-t[t.length-1].top)>4){const word=(n.data.slice(0,m.index).match(/\S*$/)[0]+n.data.slice(m.index).match(/^\S*/)[0]);if(!/[@]|\w\.\w/.test(word))out.push(m[0])}}}}return [...new Set(out)]}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


pages = sys.argv[1:] or [f for f in subprocess.run(["git", "grep", "-l", "<table", "--", "*.html"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split()
                         if not f.startswith(("shots/", "builder", "email-templates/", "extension/"))]
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
base, bad, cells = f"http://127.0.0.1:{srv.server_port}/", [], 0
with sync_playwright() as p:
    b = p.chromium.launch()
    for w in (360, 390, 768, 1440):
        c = b.new_context(viewport={"width": w, "height": 900})
        c.route("**/*", lambda r: r.continue_() if r.request.url.startswith((base, "data:")) else r.abort())
        g = c.new_page()
        for f in pages:
            g.goto(base + f, wait_until="load")
            cells += g.locator("main table td").count()
            if hit := g.evaluate(FIND):
                bad.append(f"{f} {w}: {', '.join(hit[:8])}")
    b.close()
print("\n".join("FAIL " + x for x in bad[:60]))
print(f"word_break_check: {len(pages)} pages x 4 widths, {cells} cells, {len(bad)} with a broken word")
sys.exit(1 if bad or not cells else 0)
