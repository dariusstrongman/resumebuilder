"""Browser check (Playwright, run from the repo root; any static server works):

    py scripts/sep_wrap_check.py [--base http://127.0.0.1:8793] [--shots DIR]

At 390x844, 1440x681 and 1440x900, on the hero (Original and Tailored) and on all 8 sample pop-ups (both versions) it fails when:
  - a visible "|" separator ends a line or starts a line (separators must sit between two items on one line);
  - the hero's height, or anything below it, moves when Original / Tailored is switched;
  - the two hero pages differ in height (a gap under one), or at desktop (1440x681 and 1440x900) the whole page or
    the hero does not fit the first screen.
With no --base it serves the repo itself on a free port. Exit 1 on any failure.
"""
import argparse
import functools
import http.server
import socketserver
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
IDS = ["registered-nurse-med-surg-ec", "assistant-store-manager", "junior-data-analyst", "journeyman-electrician",
       "instructional-coordinator", "staff-accountant", "customer-success-manager", "logistics-coordinator-veteran"]
SEPS = """root => {const out=[];root.querySelectorAll('i.sep').forEach(s=>{const b=s.getBoundingClientRect();
 if(!b.width||getComputedStyle(s).display==='none'||s.closest('[style*="visibility: hidden"]'))return;
 let v=s;while(v&&v!==document.body){if(getComputedStyle(v).visibility==='hidden')return;v=v.parentElement}
 const line=n=>{if(!n)return null;const r=document.createRange();r.selectNodeContents(n);return r.getClientRects()};
 let p=s.previousSibling;while(p&&p.nodeType===3&&!p.textContent.trim())p=p.previousSibling;
 let q=s.nextSibling;while(q&&q.nodeType===3&&!q.textContent.trim())q=q.nextSibling;
 const pr=line(p),qr=line(q);const pa=pr&&pr[pr.length-1],qa=qr&&qr[0];
 const txt=(s.closest('p,li')||s).textContent.slice(0,60);
 if(!pa||pa.top+pa.height/2<b.top)out.push('starts a line: '+txt);
 if(!qa||qa.top>b.top+b.height/2)out.push('ends a line: '+txt)});return out}"""
GEO = """() => {const h=document.querySelector('.hero').getBoundingClientRect();const n=document.querySelector('.hero').nextElementSibling.getBoundingClientRect();
 return [Math.round(h.height), Math.round(n.top - h.top)]}"""
FIT = """() => {const s=[...document.querySelectorAll('.hshot')].map(x=>x.getBoundingClientRect());const h=document.querySelector('.hero').getBoundingClientRect();
 return {heights:s.map(r=>Math.round(r.height)), pageBottom:Math.round(Math.min(Math.max(...s.map(r=>r.bottom)),document.querySelector('.hero .hpage').getBoundingClientRect().bottom)+scrollY), heroBottom:Math.round(h.bottom+scrollY), vh:innerHeight}}"""


BAL = """() => {
  const R = s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null };
  const copy = R('.hero .hero__copy'), card = R('.hero .hside'), main = R('.hero .hmain');
  const ctl = [...document.querySelectorAll('.hero a, .hero button')].filter(e => e.offsetParent && e.getBoundingClientRect().width * e.getBoundingClientRect().height < 20000)
    .map(e => { const r = e.getBoundingClientRect(); return [(e.textContent || '').trim().slice(0, 24), r.right, r.bottom] });
  return {copyBottom: copy.bottom, cardTop: card.top, cardBottom: card.bottom, mainBottom: main.bottom, vw: innerWidth, vh: innerHeight, ctl};
}"""
BUBBLE = 110  # the chat bubble corner: no hero control may reach into the last 110 x 110 px of the first screen


def serve():
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    h.log_message = lambda *a: None
    s = socketserver.TCPServer(("127.0.0.1", 0), h)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{s.server_address[1]}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base")
    ap.add_argument("--shots")
    a = ap.parse_args()
    base = a.base or serve()
    fails = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        for w, hgt in [(1440, 681), (1440, 737), (1440, 900), (390, 844)]:
            pg = b.new_page(viewport={"width": w, "height": hgt})
            pg.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
            pg.goto(base + "/index.html", wait_until="load"); pg.wait_for_timeout(900); pg.evaluate("scrollTo(0,0)")
            g = {}
            for v in ("after", "before", "after"):
                pg.locator(f'.seg [data-page-to="{v}"]').first.click(); pg.wait_for_timeout(350)
                g.setdefault(v, []).append(pg.evaluate(GEO))
                fails += [f"{w} hero {v}: {x}" for x in pg.evaluate(SEPS, pg.locator(".hero").element_handle())]
                f = pg.evaluate(FIT)
                if len(set(f["heights"])) != 1:
                    fails.append(f"{w}x{hgt} hero {v}: the two pages differ in height {f['heights']} (a gap under one)")
                bl = pg.evaluate(BAL)
                if w > 980:
                    gaps = {"left column ends above page": bl["mainBottom"] - bl["cardBottom"], "page ends above left column": bl["cardBottom"] - bl["mainBottom"], "copy to card": bl["cardTop"] - bl["copyBottom"]}
                    fails += [f"{w}x{hgt} hero {v}: empty block {k} {round(x)}px (max 120)" for k, x in gaps.items() if x > 120]
                fails += [f"{w}x{hgt} hero {v}: '{t}' sits under the chat bubble corner" for t, r, btm in bl["ctl"]
                          if r > bl["vw"] - BUBBLE and bl["vh"] - BUBBLE < btm <= bl["vh"] + 40]
                if w > 980 and (f["pageBottom"] > f["vh"] or f["heroBottom"] > f["vh"] + 1):
                    fails.append(f"{w}x{hgt} hero {v}: whole page / hero not in the first screen {f}")
                if v == "before":
                    if a.shots:
                        pg.evaluate("scrollTo(0,0)"); pg.screenshot(path=f"{a.shots}/hero-original-{w}x{hgt}.png")
                elif a.shots:
                    pg.evaluate("scrollTo(0,0)"); pg.screenshot(path=f"{a.shots}/hero-tailored-{w}x{hgt}.png")
            if len({tuple(x) for xs in g.values() for x in xs}) != 1:
                fails.append(f"{w} hero moves when switched: {g}")
            for sid in IDS:
                pg.evaluate("id=>document.querySelector('[data-enlarge=\"'+id+'\"]').click()", sid); pg.wait_for_timeout(450)
                for v in ("after", "before"):
                    seg = pg.locator(f'[data-dlg-to="{v}"]')
                    if seg.count() and seg.is_visible():
                        seg.click(); pg.wait_for_timeout(250)
                    fails += [f"{w} {sid} {v}: {x}" for x in pg.evaluate(SEPS, pg.locator("#doc-dlg").element_handle())]
                pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
            pg.close()
        b.close()
    for f in fails:
        print("FAIL", f)
    print(f"sep_wrap_check: 4 viewports, hero + {len(IDS)} samples, {len(fails)} failures")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
