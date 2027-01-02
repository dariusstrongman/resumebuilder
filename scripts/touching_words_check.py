"""touching_words_check.py (01-01): two words that stand apart on the screen must stand apart in the text too. "10 resumes" and "No subscription" were
drawn with a gap but copied, and read aloud, as "10 resumesNo subscription".

  py scripts/touching_words_check.py [--pages /a.html,/b/] [--workers 8]      exit 1 when words touch
Looks at what a browser gives for a copy (innerText), at 1440 and 390, hidden states left out. The cure is a space between the two tags; it is never drawn beside blocks.
"""
import argparse, concurrent.futures as cf, functools, glob, http.server, os, re, sys, threading
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOOK = r"""()=>{const out=new Set(),w=document.createTreeWalker(document.body,4),flat=s=>s.replace(/\s+/g,' ');let p=null,n;const seen=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
const box=(t,last)=>{const r=document.createRange();r.selectNodeContents(t);const l=[...r.getClientRects()];return last?l.pop():l[0]};
while(n=w.nextNode()){const e=n.parentElement;if(e.closest('script,style,template,noscript,svg,textarea'))continue;if(!n.data)continue;const cut=p&&p.nextSibling&&p.nextSibling.nodeName==='WBR';
if(p&&!cut&&/[\w.,!?)%]$/.test(p.data)&&/^[A-Za-z0-9$(✓]/.test(n.data)&&seen(e)&&seen(p.parentElement)){let a=p.parentElement;while(!a.contains(n))a=a.parentElement;const x=box(p,1),y=box(n,0),both=flat(p.data).slice(-18)+flat(n.data).slice(0,18);
if(x&&y&&(Math.abs(x.top-y.top)>6||y.left-x.right>2.5)&&flat(a.innerText).toLowerCase().includes(both.toLowerCase()))out.add(flat(p.data).slice(-26)+'|'+flat(n.data).slice(0,26)+'   <'+a.tagName.toLowerCase()+' '+String(a.className).slice(0,24)+'>')}p=n}return [...out]}"""


def job(a):
    from playwright.sync_api import sync_playwright
    port, pages = a; out = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        for w in (1440, 390):
            c = b.new_context(viewport={"width": w, "height": 900}, reduced_motion="reduce"); c.route("**/*", lambda r: r.continue_() if "127.0.0.1" in r.request.url else r.abort()); t = c.new_page()
            for path in pages:
                try: t.goto(f"http://127.0.0.1:{port}{path}", wait_until="load", timeout=40000); t.wait_for_timeout(500); out += [(path, w, x) for x in t.evaluate(LOOK)]
                except Exception as e: out.append((path, w, "could not look: " + str(e).splitlines()[0][:90]))
        b.close()
    return out


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--pages", default=""); ap.add_argument("--workers", type=int, default=8); a = ap.parse_args(); pages = [x for x in a.pages.split(",") if x]
    if not pages:
        for f in glob.glob(ROOT + "/**/*.html", recursive=True):
            r = os.path.relpath(f, ROOT).replace("\\", "/")
            if not re.match(r"(docs|tests|node_modules|reports|builder-app|assets|email-templates|extension|dashboard|shots|server|supabase)/", r): pages.append("/" + re.sub(r"index\.html$", "", r))
    H = functools.partial(type("Q", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *z: None}), directory=ROOT); s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=s.serve_forever, daemon=True).start()
    with cf.ProcessPoolExecutor(a.workers) as ex: bad = sum(ex.map(job, [(s.server_address[1], pages[i::a.workers]) for i in range(a.workers) if pages[i::a.workers]]), [])
    seen = {}
    for path, w, x in bad: seen.setdefault(x, []).append(f"{path} {w}")
    for x, at in sorted(seen.items(), key=lambda k: -len(k[1])): print(f"{len(at):4}  {x}   {at[0]}")
    print(f"touching words: {'FAIL' if seen else 'PASS'}: {len(seen)} different, {len(bad)} places, {len(pages)} pages at 1440 and 390"); return 1 if seen else 0


if __name__ == "__main__": sys.exit(main())
