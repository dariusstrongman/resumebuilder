"""jump_check.py (01-01): every link that jumps to a place on a page lands with that place's first words in view, never under the menu bar.

  py scripts/jump_check.py [--pages a.html,b.html] [--widths 1920,1440,390] [--workers 6]     exit 1 on a finding

Targets are read from every "#..." link on the site, so a new link is covered by itself. Each one is opened twice: as an address
(page.html#place) and as a press on the page. The rule itself is one line: html{scroll-padding-top} in the style sheets that bring the menu bar.
Nothing leaves this computer: only the site's own files are served.
"""
import argparse, concurrent.futures as cf, functools, http.server, re, sys, threading
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

ROOT = Path(__file__).resolve().parent.parent
SKIP = ("shots/", "reports/", "builder", "samples/", "extension/", "email-templates/", "tests/", "scripts/", "assets/", "server/", "supabase/", "dashboard/", "account.html")
NOT_PLACES = {"grader", "main"}  # the two old home addresses that send on, and the "skip to content" link

MEASURE = """id=>{const t=document.getElementById(id);if(!t)return null;const w=document.createTreeWalker(t,NodeFilter.SHOW_TEXT);let n,r=null,s='';
while(n=w.nextNode()){if(!n.data.trim()||n.parentElement.closest('script,style,.sr-only,.vh'))continue;const g=document.createRange();g.selectNodeContents(n);const q=g.getClientRects()[0];if(q&&q.width>2&&q.height>4&&getComputedStyle(n.parentElement).visibility!=='hidden'){r=q;s=n.data.trim().slice(0,40);break}}
if(!r)return{none:1};const bar=document.querySelector('.nav2,header');let b=0;if(bar&&/sticky|fixed/.test(getComputedStyle(bar).position))b=bar.getBoundingClientRect().bottom;
const end=scrollY+innerHeight>=document.documentElement.scrollHeight-2;return{top:Math.round(r.top),bar:Math.round(b),words:s,end,high:innerHeight}}"""
SETTLE = "()=>new Promise(d=>{let l=-1,k=0;const f=()=>{k=scrollY===l?k+1:0;l=scrollY;k>8?d():requestAnimationFrame(f)};f()})"


def targets(only):
    files = {p.relative_to(ROOT).as_posix(): p.read_text("utf-8", "ignore") for p in ROOT.rglob("*.html") if not p.relative_to(ROOT).as_posix().startswith(SKIP) and "node_modules" not in p.parts}
    out = {}
    for name, text in files.items():
        for href in re.findall(r'<a\b[^>]*?\bhref="([^"]*#[^"]+)"', text):
            u = urlsplit(urljoin("https://www.atshack.com/" + name, href))
            page = u.path.lstrip("/"); page = page + "index.html" if page == "" or page.endswith("/") else page
            place = unquote(u.fragment)
            if u.netloc == "www.atshack.com" and page in files and place not in NOT_PLACES and re.search(r'\bid="%s"' % re.escape(place), files[page]) and (not only or page in only):
                out.setdefault(page, set()).add(place)
    return out


def job(a):
    base, page, places, widths = a; out = []; done = 0
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        br = p.chromium.launch()
        for width in widths:
            ctx = br.new_context(viewport={"width": width, "height": 844 if width < 600 else 900}, reduced_motion="reduce")
            ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith((base, "data:", "blob:")) else r.abort())
            tab = ctx.new_page()
            def look(place, how):
                tab.evaluate(SETTLE); m = tab.evaluate(MEASURE, place)
                if not m or m.get("none"): return
                if m["top"] < m["bar"] + 4: out.append(f"{width} {page}#{place} ({how}): \"{m['words']}\" is {m['bar'] - m['top']} px under the menu bar")
                elif m["top"] > m["high"] * .6 and not m["end"]: out.append(f"{width} {page}#{place} ({how}): lands {m['top']} px down")
            for place in sorted(places):
                tab.goto("about:blank"); tab.goto(f"{base}/{page}#{place}", wait_until="load"); tab.wait_for_timeout(250); look(place, "address"); done += 1
                tab.evaluate("()=>{history.replaceState(0,'',location.pathname);scrollTo({top:0,behavior:'instant'})}")
                tab.evaluate("p=>{location.hash=p}", place); tab.wait_for_timeout(60); look(place, "press"); done += 1
            ctx.close()
        br.close()
    return out, done


def main():
    a = argparse.ArgumentParser(); a.add_argument("--pages", default=""); a.add_argument("--widths", default="1440,390"); a.add_argument("--workers", type=int, default=6); a = a.parse_args()
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
        def copyfile(self, x, y):
            try: super().copyfile(x, y)
            except OSError: pass
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT))); threading.Thread(target=s.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{s.server_port}"; todo = targets(set(filter(None, a.pages.split(",")))); bad = []; n = 0
    with cf.ProcessPoolExecutor(a.workers) as ex:
        for out, done in ex.map(job, [(base, p, v, [int(w) for w in a.widths.split(",")]) for p, v in sorted(todo.items())]):
            bad += out; n += done
    for b in bad: print("FAIL", b)
    print(f"{'FAIL' if bad else 'PASS'}: {n} jumps to {sum(map(len, todo.values()))} places on {len(todo)} pages, {len(bad)} land wrong"); return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
