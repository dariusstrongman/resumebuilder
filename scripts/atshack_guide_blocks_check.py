#!/usr/bin/env python
"""atshack_guide_blocks_check.py - class check for the small static "demo" blocks on the ATSHack guide,
comparison, sample, skills and resume-example pages (guide-blocks-1224).

Why: the 12-11 move to the v3 design stripped the class names, so eyebrow labels, claim rows, factor lists,
free-tool asides, filter chips and mini resume sheets rendered as loose plain paragraphs (and one list was
squeezed to 28 px). This fails when a page inside <article class="prose"> holds:
  1. LABEL     a bare <p>Short label</p> directly before an <h2> (needs class="kicker")
  2. YESNO     a <i>yes</i> / <i>no</i> line outside a p.gb-yn
  3. ASIDE     an <aside> without class gb-aside
  4. SQUEEZE   an <ol> whose <li> starts with a <span> that holds more than a number (the old
               ".prose ol>li:has(>span:first-child)" 28 px column), unless the ol is gb-factors / gb-rows;
               with --browser the first span is also measured: under 120 px wide with more than 12 characters fails
  5. SECTION   a <section id=...> with no gb class (gb, gb-qs, gb-faq: a demo block with no styling)
  6. LOOSE     a bare <span> sitting directly in the article or in a section (dead filter words / loose chips)
  7. DEADMARK  an empty <i></i> or <small></small> (a marker whose script is gone)
  8. NAV       a <nav> inside the article with no gb class (a row of jump links running together)

  py scripts/atshack_guide_blocks_check.py [--repo DIR] [--browser] [--json]
  py scripts/atshack_guide_blocks_check.py --selftest      (plants every failure, expects every rule to fire)
Exit 0 = clean, 1 = failures listed (page, rule, snippet).
"""
import argparse, glob, json, os, re, sys, tempfile
from html.parser import HTMLParser

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
SKIP_PAGES = {"privacy.html", "terms.html", "extension-privacy.html", "about.html", "404.html"}


class Node:
    __slots__ = ("tag", "attrs", "kids", "parent", "text")

    def __init__(self, tag, attrs, parent):
        self.tag, self.attrs, self.kids, self.parent, self.text = tag, dict(attrs), [], parent, []

    def cls(self):
        return (self.attrs.get("class") or "").split()

    def alltext(self):
        out = list(self.text)
        for k in self.kids:
            out.append(k.alltext())
        return "".join(out)

    def snippet(self):
        t = re.sub(r"\s+", " ", self.alltext()).strip()
        return "<%s> %s" % (self.tag, t[:70])


class Tree(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("#root", [], None)
        self.cur = self.root

    def handle_starttag(self, tag, attrs):
        n = Node(tag, attrs, self.cur)
        self.cur.kids.append(n)
        if tag not in VOID:
            self.cur = n

    def handle_endtag(self, tag):
        n = self.cur
        while n is not None and n.tag != tag:
            n = n.parent
        if n is not None and n.parent is not None:
            self.cur = n.parent

    def handle_data(self, data):
        self.cur.text.append(data)


def walk(n):
    yield n
    for k in n.kids:
        yield from walk(k)


def is_redirect(src):
    return len(src) < 3000 and "http-equiv=\"refresh\"" in src or "<title>Moved" in src[:2000]


def check_html(src, rel, browser_squeezed=()):
    t = Tree()
    t.feed(src)
    arts = [n for n in walk(t.root) if n.tag == "article" and "prose" in n.cls()]
    fails = []
    for art in arts:
        for n in walk(art):
            sib = n.parent.kids if n.parent else []
            i = next((j for j, x in enumerate(sib) if x is n), -1)
            nxt = next((x for x in sib[i + 1:]), None) if i >= 0 else None
            if n.tag == "p" and not n.cls() and nxt is not None and nxt.tag == "h2":
                tx = re.sub(r"\s+", " ", n.alltext()).strip()
                if 0 < len(tx) <= 70 and not re.search(r"[.!?:;]$", tx) and not n.kids:
                    fails.append((rel, "LABEL", n.snippet()))
            if n.tag == "i" and re.fullmatch(r"\s*(yes|no)\s*", n.alltext(), re.I):
                p = n.parent
                if not (p is not None and "gb-yn" in p.cls()):
                    fails.append((rel, "YESNO", p.snippet() if p else n.snippet()))
            if n.tag == "aside" and "gb-aside" not in n.cls():
                fails.append((rel, "ASIDE", n.snippet()))
            if n.tag == "ol" and not ({"gb-factors", "gb-rows"} & set(n.cls())):
                for li in n.kids:
                    if li.tag == "li" and li.kids and li.kids[0].tag == "span" and not "".join(li.text).strip():
                        tx = re.sub(r"\s+", "", li.kids[0].alltext())
                        if len(tx) > 3:
                            fails.append((rel, "SQUEEZE", li.snippet()))
                            break
            if n.tag == "section" and n.attrs.get("id") and not any(c.startswith("gb") for c in n.cls()):
                fails.append((rel, "SECTION", "section#%s has no class gb" % n.attrs.get("id")))
            if n.tag == "span" and not n.cls() and n.parent is not None and (n.parent is art or n.parent.tag == "section"):
                fails.append((rel, "LOOSE", n.snippet()))
            if n.tag == "nav" and not any(c.startswith("gb") for c in n.cls()):
                fails.append((rel, "NAV", n.snippet()))
            if n.tag in ("i", "small") and not n.alltext().strip() and not n.kids and "aria-hidden" not in n.attrs:
                fails.append((rel, "DEADMARK", "<%s></%s> in %s" % (n.tag, n.tag, n.parent.tag if n.parent else "?")))
    for s in browser_squeezed:
        fails.append((rel, "SQUEEZE", s))
    return fails


def page_list(repo):
    files = sorted(glob.glob(os.path.join(repo, "*.html")) + glob.glob(os.path.join(repo, "resume-examples", "*.html"))
                   + glob.glob(os.path.join(repo, "skills", "*.html")) + glob.glob(os.path.join(repo, "compare", "*.html")))
    return [f for f in files if os.path.basename(f) not in SKIP_PAGES]


BROWSER_JS = """() => [...document.querySelectorAll('article.prose ol')].filter(o => !o.classList.contains('gb-factors') && !o.classList.contains('gb-rows'))
  .flatMap(o => [...o.querySelectorAll(':scope>li>span:first-child')].filter(s => s.textContent.trim().length > 12 && s.getBoundingClientRect().width < 120)
  .map(s => s.textContent.trim().slice(0, 60)))"""


def browser_squeezed(repo, files, width):
    from playwright.sync_api import sync_playwright
    import functools, http.server, socketserver, threading

    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    srv = socketserver.TCPServer(("127.0.0.1", 0), functools.partial(Q, directory=repo))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    port = srv.server_address[1]
    out = {}
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        pg = b.new_page(viewport={"width": width, "height": 900})
        for f in files:
            rel = os.path.relpath(f, repo).replace("\\", "/")
            pg.goto("http://127.0.0.1:%d/%s" % (port, rel))
            out[rel] = pg.evaluate(BROWSER_JS)
        b.close()
    srv.shutdown()
    return out


def run(repo, browser=False):
    fails = []
    files = page_list(repo)
    bs = {}
    if browser:
        live = [f for f in files if not is_redirect(open(f, encoding="utf-8").read())]
        for w in (390, 1440):
            for k, v in browser_squeezed(repo, live, w).items():
                bs.setdefault(k, set()).update(v)
    for f in files:
        src = open(f, encoding="utf-8").read()
        if is_redirect(src):
            continue
        rel = os.path.relpath(f, repo).replace("\\", "/")
        fails += check_html(src, rel, sorted(bs.get(rel, [])))
    return fails, len(files)


SELFTEST = {
    "label.html": '<article class="prose"><p>On one resume</p><h2 id="a">Title</h2></article>',
    "yesno.html": '<article class="prose"><div><p><i>no</i> Search finds nothing</p></div></article>',
    "aside.html": '<article class="prose"><aside><p>Free tool</p><b>x</b></aside></article>',
    "squeeze.html": '<article class="prose"><ol><li><span><b><i>1</i> Keyword matching</b> <span>The system takes the skills</span></span></li></ol></article>',
    "section.html": '<article class="prose"><section id="demo"><h2>t</h2></section></article>',
    "loose.html": '<article class="prose"><span>All</span> <span>Leadership</span><section class="gb" id="x"><span>Pick</span></section></article>',
    "dead.html": '<article class="prose"><ul><li><span>Leadership <small></small></span></li></ul></article>',
    "nav.html": '<article class="prose"><nav><a href="#t1"><b>3 days</b> <small>A short nudge</small></a></nav></article>',
}
SELFTEST_CLEAN = ('<article class="prose"><p class="kicker">On one resume</p><h2 id="a">Title</h2>'
                  '<section id="s" class="gb gb--s"><p class="kicker">Label</p><h2>t</h2><div class="gb-card"><p class="gb-yn gb-yn--no"><i>no</i> text</p></div></section>'
                  '<aside class="gb-aside"><p class="kicker">Free tool</p></aside><nav class="gb-jump"><a href="#t1">x</a></nav>'
                  '<ol class="gb-factors"><li><span class="gb-f"><b>1 Keyword matching</b> <span>The system takes the skills</span></span></li></ol>'
                  '<p>A normal sentence that is long and ends with a period, before a heading.</p><h2>Next</h2></article>')


def selftest():
    expect = {"label.html": "LABEL", "yesno.html": "YESNO", "aside.html": "ASIDE", "squeeze.html": "SQUEEZE",
              "section.html": "SECTION", "loose.html": "LOOSE", "dead.html": "DEADMARK", "nav.html": "NAV"}
    ok = True
    for name, src in SELFTEST.items():
        got = {r for _, r, _ in check_html(src, name)}
        hit = expect[name] in got
        print("planted %-13s -> %-9s %s" % (name, expect[name], "caught" if hit else "MISSED (got %s)" % sorted(got)))
        ok &= hit
    clean = check_html(SELFTEST_CLEAN, "clean.html")
    print("clean sample -> %s" % ("no failures" if not clean else "FALSE ALARM %s" % clean))
    ok &= not clean
    print("SELFTEST " + ("PASS" if ok else "FAIL"))
    return 0 if ok else 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default=os.getcwd())
    ap.add_argument("--browser", action="store_true", help="also measure the first span of every list item at 390 and 1440")
    ap.add_argument("--selftest", action="store_true")
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args()
    if a.selftest:
        sys.exit(selftest())
    fails, n = run(a.repo, a.browser)
    if a.json:
        print(json.dumps(fails, indent=1))
    else:
        for rel, rule, snip in fails:
            print("%-9s %-48s %s" % (rule, rel, snip))
    print("%d page(s) checked, %d failure(s)" % (n, len(fails)))
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
