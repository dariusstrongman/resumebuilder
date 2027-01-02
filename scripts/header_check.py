"""header_check.py (12-29): the menu bar sits at the same place on every page, signed in or out, on Pro, scrolled, on a dark or light bar.

  py scripts/header_check.py [--base URL] [--pages a,b] [--widths 1440,1024,768,390,360] [--print] [--workers 6]     exit 1 when anything is more than 1 px off
Measured: logo, every menu link, the Sign in / Account button, the Tailor button, the phone menu button; their type, and the Tailor button's words
and colours. The settled bar and the bar in the first painted frame are both compared, so "Sign in" turning into "Account" moves nothing.
"""
import argparse, concurrent.futures as cf, collections, json, sys
import refresh_frames as F

MEASURE = """()=>{const o={},v=e=>e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';const put=(k,e)=>{if(!v(e))return;const r=e.getBoundingClientRect(),c=getComputedStyle(e);
o[k]=[r.left,r.top,r.width,r.height].map(x=>Math.round(x*10)/10);if(k!=='logo'&&k!=='menu')o[k+' type']=[c.fontFamily.split(',')[0].replace(/"/g,''),c.fontSize,c.fontWeight,c.borderRadius,c.borderTopWidth].join(' ')};
const h=document.querySelector('.nav2');if(!h)return null;put('logo',[...h.querySelectorAll('.logo img')][0]);h.querySelectorAll('.nav2__links>li').forEach((li,i)=>put('link '+(i+1),li.firstElementChild));
put('account',document.getElementById('navAuthLink'));const t=h.querySelector('.nav2__cta');put('tailor',t);if(v(t)){o['tailor words']=t.innerText.trim();o['tailor colours']=getComputedStyle(t).backgroundColor+' '+getComputedStyle(t).color}put('menu',h.querySelector('.nav__menu>summary'));
const b=h.getBoundingClientRect();o.bar=[Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)];o.wide=document.documentElement.scrollWidth>innerWidth;return o}"""


def job(a):
    base, items = a; out = []
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        br = p.chromium.launch()
        for path, state, width in items:
            ctx = br.new_context(viewport={"width": width, "height": 900})
            try:
                user = state != "out"
                def route(r):
                    u = r.request.url
                    if "supabase.co" in u or "n8n." in u:
                        d = F.answer(u, "pro" if state == "pro" else "in" if user else "out")
                        return r.fulfill(status=200 if d is not None else 401, content_type="application/json", headers={"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*, authorization, apikey, x-client-info, x-supabase-api-version, accept-profile, prefer"}, body=json.dumps(d or {}) if d != [] else "[]")
                    return r.abort() if "googletagmanager" in u else r.continue_()
                ctx.route("**/*", route)
                if user: ctx.add_init_script("if(location.pathname!=='/robots.txt'||1)localStorage.setItem(%s,%s)" % (json.dumps(F.KEY), json.dumps(json.dumps({"access_token": "a.b.c", "token_type": "bearer", "expires_in": 864000, "expires_at": 4000000000, "refresh_token": "r", "user": F.USER}))))
                ctx.add_init_script("new PerformanceObserver(l=>{if(!window.__first)window.__first=(%s)()}).observe({type:'paint',buffered:true})" % MEASURE)
                g = ctx.new_page(); g.goto(base + path, timeout=45000); g.wait_for_timeout(1300); m = g.evaluate(MEASURE); first = g.evaluate("window.__first||null")
                g.evaluate("scrollTo(0,600)"); g.wait_for_timeout(500); s = g.evaluate(MEASURE) if g.evaluate("scrollY") > 30 else None
                out.append((path, state, width, m, first, s))
            except Exception as e: out.append((path, state, width, {"error": str(e).splitlines()[0][:120]}, None, None))
            ctx.close()
        br.close()
    return out


def off(a, b):
    """what differs between two bars, more than 1 px or in type, words and colours"""
    d = {}
    for k in sorted(set(a or {}) | set(b or {})):
        x, y = (a or {}).get(k), (b or {}).get(k)
        if k in ("bar", "wide"): continue
        if isinstance(x, list) and isinstance(y, list):
            if any(abs(i - j) > 1 for i, j in zip(x, y)): d[k] = (y, x)
        elif x != y: d[k] = (y, x)
    return d


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--base", default=""); ap.add_argument("--pages", default=""); ap.add_argument("--widths", default="1440,1024,768,390,360"); ap.add_argument("--states", default="out,in,pro"); ap.add_argument("--print", action="store_true", dest="show"); ap.add_argument("--workers", type=int, default=6); a = ap.parse_args()
    paths = [x for x in a.pages.split(",") if x] or F.pages(); items = [(p, s, int(w)) for p in paths for w in a.widths.split(",") for s in a.states.split(",")]; base = a.base.rstrip("/") or F.serve()
    rows = []
    with cf.ProcessPoolExecutor(a.workers) as pool:
        for part in pool.map(job, [(base, items[i::a.workers]) for i in range(a.workers) if items[i::a.workers]]): rows += part
    rows.sort(key=lambda r: (r[2], r[1], r[0])); bad = 0
    for width in sorted({r[2] for r in rows}, reverse=True):
        group = [r for r in rows if r[2] == width]
        # two pages are different on purpose: the editor has its own tool bar, the page after paying shows no menu links
        group = [r for r in group if r[0] != "/dashboard/edit/"]
        for name, at in (("settled", 3), ("scrolled", 5)):
            ok = [r for r in group if r[at] and "logo" in r[at]]
            if not ok: continue
            want = collections.Counter(json.dumps(r[at], sort_keys=True) for r in ok if r[1] == "out").most_common(1); want = json.loads(want[0][0]) if want else ok[0][at]
            if a.show: print(width, name, {k: v[0] if isinstance(v, list) else v for k, v in want.items() if "type" not in k})
            for r in group:
                if r[at] is None:
                    if at == 3: bad += 1; print("NO BAR", *r[:3])
                    continue
                d = {k: v for k, v in off(want, r[at]).items() if not (r[0] == '/success.html' and k.startswith('link '))}
                if r[1] == 'pro' and 'tailor words' in d and r[at]['tailor words'] == want['tailor words'].replace(' \u00b7 $1', ''): d.pop('tailor words')   # 01-01: no price for who has Pro or a 10-pack, as soon as the bar knows. Their very first page in a new browser learns it after the first frame; nothing moves
                if d: bad += 1; print("OFF", width, name, r[0], r[1], str({k: v for k, v in list(d.items())[:4]})[:420])
                elif at == 3 and r[4] and {k: v for k, v in off(r[3], r[4]).items() if not (k == 'tailor words' and r[1] == 'pro' and r[4][k].replace(' \u00b7 $1', '') == r[3][k])}: bad += 1; print("MOVES AFTER THE FIRST FRAME", width, r[0], r[1], str(off(r[3], r[4]))[:300])
                gone = [k for k in ("logo", "tailor", "menu", "account") if isinstance(r[at].get(k), list) and (r[at][k][0] < 0 or r[at][k][0] + r[at][k][2] > width)]   # signed in on a phone, "Account" pushed the menu button off the page (12-29)
                if gone or (width <= 1100 and "menu" not in r[at] and r[0] != "/success.html"): bad += 1; print("OUT OF REACH", width, name, r[0], r[1], gone or "no menu button")
                if r[at].get("wide"): bad += 1; print("SIDE SCROLL", width, r[0], r[1])
    print(f"header_check: {len(rows)} bars, {bad} problems"); return 1 if bad else 0


if __name__ == "__main__": sys.exit(main())
