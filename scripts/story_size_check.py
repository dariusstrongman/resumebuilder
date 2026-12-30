"""Every word in the pictures (home page steps, Priya's page, How it works) is big enough to read, as shown on the screen:

    py scripts/story_size_check.py [--root DIR]     15 px or more from 641 px wide, 14 px or more on phones; exit 1 when a word is smaller

Also fails when one of these pictures shows a whole resume page shrunk to a thumbnail, when its words run out of the picture, or when
one piece of it covers the words of another, or when the tags beside Priya's page are not in one column. Needs Playwright; run it in the cloud with e2b_run.py.
"""
import argparse
import functools
import http.server
import sys
import threading
from pathlib import Path

ap = argparse.ArgumentParser()
ap.add_argument("--root", default=str(Path(__file__).resolve().parent.parent))
ROOT = ap.parse_args().root
JS = r"""min=>{const bad=[],P=document.querySelectorAll('.ln,.look,.mail,.st,.an');let n=0;
for(const p of P){const b=p.getBoundingClientRect();if(!b.width)continue;
 for(const i of p.querySelectorAll('img[src*="/samples/"]'))bad.push('whole page as a thumbnail: '+i.getAttribute('src'));
 const w=document.createTreeWalker(p,4);while(w.nextNode()){const t=w.currentNode,e=t.parentElement;if(!t.data.trim())continue;
  const g=document.createRange();g.selectNodeContents(t);const r=[...g.getClientRects()].filter(x=>x.width>1);if(!r.length||getComputedStyle(e).visibility=='hidden')continue;n++;
  const k=e.offsetWidth?e.getBoundingClientRect().width/e.offsetWidth:1,s=parseFloat(getComputedStyle(e).fontSize)*k,q=t.data.trim().slice(0,40);
  if(s<min-.05)bad.push(s.toFixed(1)+' px: '+q);
  e.scrollIntoView({block:'center'});const o=[...g.getClientRects()].filter(x=>x.width>1)[0],top=document.elementFromPoint(o.left+o.width/2,o.top+o.height/2);if(top&&!top.contains(e)&&!e.contains(top)&&p.contains(top))bad.push('covered: '+q);scrollTo(0,0);
  if(r.some(x=>x.left<b.left-1||x.right>b.right+1||x.bottom>b.bottom+1))bad.push('runs out of the picture: '+q)}}
const L=new Set([...document.querySelectorAll('.an__r>b')].filter(x=>x.offsetWidth).map(x=>Math.round(x.getBoundingClientRect().left)));if(innerWidth>640&&L.size>1)bad.push('the tags are not in one column');
return{bad,n,pictures:P.length}}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def main():
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    fails = 0
    with sync_playwright() as p:
        b = p.chromium.launch()
        for w in (1920, 1440, 1366, 1250, 1024, 768, 390, 360):
            g = b.new_page(viewport={"width": w, "height": 900}, reduced_motion="reduce")
            for page in ("index.html", "how-it-works.html"):
                g.goto(f"http://127.0.0.1:{srv.server_port}/{page}")
                g.evaluate("document.fonts.ready")
                r = g.evaluate(JS, 15 if w > 640 else 14)
                if r["pictures"] < 4:
                    r["bad"].append(f"only {r['pictures']} pictures found")
                for x in r["bad"]:
                    print(f"FAIL {page} at {w}: {x}")
                fails += len(r["bad"])
            g.close()
        b.close()
    print(f"story_size_check: 2 pages x 8 widths, {fails} failures")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
