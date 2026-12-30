"""Browser check of the one sample pop-up (assets/sample-reader.js), on every page that opens a sample, at 390 and 1440 wide:

    py scripts/sample_reader_check.py [--base http://127.0.0.1:8891] [--shots DIR] [page ...]

Fails when a button opens nothing, the pop-up shows another person than the picture beside the button, the PDF or Word link does
not answer or is another person's file, Original / Tailored is missing on a tailored sample or does not switch, the text is wider
than the pop-up, a "|" starts or ends a line, the pop-up is not in the engine's typeface, or anything on the page keeps moving
(the hero picture and its button must be still). With no --base it serves the repo itself.
"""
import argparse
import functools
import http.server
import re
import subprocess
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
STATE = """() => {const d=document.querySelector('dialog.rdr');if(!d||!d.open)return null;const v=d.querySelector('.rdr__v').dataset.v;
 const s=d.querySelector('.rdr__v [data-of='+v+']'),doc=s.firstElementChild;const line=n=>{const r=document.createRange();r.selectNodeContents(n);return r.getClientRects()};
 const seps=[...s.querySelectorAll('i.sep')].filter(e=>{const b=e.getBoundingClientRect();if(!b.height)return false;let p=e.previousSibling,q=e.nextSibling;
  const a=p&&line(p),c=q&&line(q);return (a&&a.length&&a[a.length-1].top+a[a.length-1].height/2<b.top)||(c&&c.length&&c[0].top>b.top+b.height/2)}).length;
 return {v,name:s.dataset.name,role:s.dataset.role,title:d.querySelector('#rdr-t').textContent,seg:!d.querySelector('.rdr__seg').hidden,
  pdf:d.querySelector('[data-pdf]').href,docx:d.querySelector('[data-docx]').href,text:doc.innerText.slice(0,120),font:getComputedStyle(doc).fontFamily,
  wide:d.scrollWidth-d.clientWidth,bar:d.querySelector('.rdr__bar').scrollWidth-d.querySelector('.rdr__bar').clientWidth,seps}}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base")
    ap.add_argument("--shots")
    ap.add_argument("pages", nargs="*")
    a = ap.parse_args()
    pages = a.pages or subprocess.run(["git", "grep", "-l", "data-enlarge=", "--", "*.html"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split()
    if not a.base:
        srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        a.base = f"http://127.0.0.1:{srv.server_port}"
    fails, opened, links = [], 0, {}
    with sync_playwright() as p:
        b = p.chromium.launch()
        for w, h in ((390, 844), (1440, 900)):
            ctx = b.new_context(viewport={"width": w, "height": h})
            ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(a.base) or r.request.url.startswith("data:") else r.abort())
            pg = ctx.new_page()
            for f in pages:
                pg.goto(f"{a.base}/{f}", wait_until="load")
                vis = pg.locator(".phead__vis .pimg__more:visible")
                if vis.count():
                    pg.wait_for_timeout(900)
                    at = {round(vis.first.bounding_box()["y"], 1) for _ in range(6) if pg.wait_for_timeout(200) is None}
                    if len(at) > 1:
                        fails.append(f"{f} {w}: the hero button keeps moving, {sorted(at)}")
                off = pg.evaluate('''() => {const im=document.querySelector('.hp-a img');if(!im)return [];const b=im.getBoundingClientRect();
                  return [...document.querySelectorAll('.hy-m')].map(m=>{const r=m.getBoundingClientRect();return Math.max(Math.abs((r.top-b.top)/b.height*100-parseFloat(m.style.top)),
                   Math.abs((r.left-b.left)/b.width*100-parseFloat(m.style.left)))}).filter(d=>d>.4)}''')
                if off:
                    fails.append(f"{f} {w}: {len(off)} yellow marks on the hero resume are off their word")
                look = pg.evaluate("[...document.querySelectorAll('main .doc .doc__n')].filter(e=>e.offsetParent).map(e=>getComputedStyle(e).fontFamily).filter(x=>!x.startsWith('Arial'))")
                if look:
                    fails.append(f"{f} {w}: a resume on the page is in the old look ({look[0][:30]})")
                done = set()
                for i in range(pg.locator("[data-enlarge]").count()):
                    btn = pg.locator("[data-enlarge]").nth(i)
                    sid = btn.get_attribute("data-enlarge")
                    if sid in done or not btn.is_visible():
                        continue
                    done.add(sid)
                    at = f"{f} {w} {sid}"
                    btn.scroll_into_view_if_needed()
                    btn.click()
                    try:
                        pg.wait_for_function("document.querySelector('dialog.rdr[open] .rdr__v>*')", timeout=5000)
                    except Exception:
                        fails.append(f"{at}: nothing opened")
                        continue
                    opened += 1
                    if pg.evaluate(STATE)["v"] == "before":  # the home hero opens the side it is showing
                        pg.click('dialog.rdr [data-to="after"]')
                    s = pg.evaluate(STATE)
                    alt = btn.evaluate("b=>{const f=b.closest('figure');const i=f&&f.querySelector('img');return i?i.alt:''}")
                    if a.shots:
                        pg.screenshot(path=str(Path(a.shots) / f"{w}-{f.replace('/', '_')}-{sid.replace('/', '_')}.png"))
                    if alt and s["name"] not in alt:
                        fails.append(f"{at}: the picture is '{alt}', the pop-up is {s['name']}")
                    views = [s]
                    if s["role"]:
                        if not s["seg"]:
                            fails.append(f"{at}: no Original / Tailored switch")
                        else:
                            pg.click('dialog.rdr [data-to="before"]')
                            views.append(pg.evaluate(STATE))
                            if views[1]["v"] != "before" or views[1]["text"] == s["text"] or "/original/" not in views[1]["pdf"]:
                                fails.append(f"{at}: Original does not switch the page and its files")
                    for v in views:
                        if v["name"].split(",")[0].lower() not in v["text"].lower():
                            fails.append(f"{at}: the {v['v']} page does not show {v['name']}")
                        if v["wide"] > 1 or v["bar"] > 1:
                            fails.append(f"{at}: the {v['v']} page is wider than the pop-up")
                        if v["seps"]:
                            fails.append(f"{at}: {v['seps']} separators start or end a line ({v['v']})")
                        if v["v"] == "after" and not v["font"].startswith("Arial"):
                            fails.append(f"{at}: typeface {v['font'][:30]}, the engine draws Arial")
                        for u in (v["pdf"], v["docx"]):
                            links.setdefault(u, None)
                            if not re.search(re.escape(sid) + r"\.(pdf|docx)\?v=\w+$", u):
                                fails.append(f"{at}: link goes to {u}")
                    pg.click("dialog.rdr .rdr__x")
            for u in links:
                if links[u] is None:
                    links[u] = ctx.request.get(u).status
            ctx.close()
        b.close()
    fails += [f"{u}: answered {s}" for u, s in links.items() if s != 200]
    print("\n".join("FAIL " + x for x in fails))
    print(f"sample_reader_check: {len(pages)} pages, {opened} pop-ups opened, {len(links)} file links, {len(fails)} failures")
    raise SystemExit(1 if fails or not opened else 0)


if __name__ == "__main__":
    main()
