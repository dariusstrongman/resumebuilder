"""Words class check for the ATSHack static site (12-24, class fix for the consistency hunt W-02..W-06).

  py scripts/atshack_words_check.py             check the repo, exit 1 on any failure
  py scripts/atshack_words_check.py --list      also print every hit with file and context
  py scripts/atshack_words_check.py --selftest  plant every failure in a temp site, expect every rule to fire

Rules (each hit names file and what):
  em-dash     an em dash (or &mdash;) in visible text, a title, a meta content, alt/aria/placeholder text or JSON-LD.
              Code, comments, CSS and script bodies are not looked at. En dashes in date ranges are allowed.
  typo        a short missing-apostrophe typo from TYPOS in the same text (dont, didnt, "its a" for "it's a" ...), or an old name or price (keyword extractor, a paid letter with a pack).
  og-image    og:image or twitter:image that is not an absolute https URL.
  og-url      og:url present and different from the canonical link.
  rival-price a rival's dollar price (e.g. "$49.95/month", "$29 every 30 days") with no "as of <Mon YYYY>" / "checked <date>" /
              "recorded <Mon YYYY>" in the same text, unless the page carries a "checked <Month D, YYYY>" source note.
  too-long    a title over 62 or a description over 160 characters on a page Google may show (12-25).
  policy-date a policy page date ("Last updated <date>") that another page repeats with a different date, or any page
              other than terms, privacy and extension-privacy that states its own policy date.
"""
import argparse
import html
import os
import re
import sys
import tempfile
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKIP_DIRS = {"builder-app", "node_modules", "shots", ".git", "migrations", "blog-thumbs", "samples", "email-templates"}
SKIP_PREFIX = ("builder/assets", "builder/fonts", "builder/licenses", "builder/samples")
EM = "\u2014"
TYPOS = re.compile(
    r"\b(dont|didnt|doesnt|isnt|arent|wasnt|werent|hasnt|havent|wouldnt|couldnt|shouldnt|youre|youve|theyre|"
    r"(?:someone|everyone|anyone|somebody|everybody|person) ?elses|thats|persons inbox|its (?:a(?! to)|the|about|not|your|to make|less|forced)"
    r"|(?<!Check: )free keyword extractor|the keyword extractor|cover letter \+\$0\.50 on any|verified by recruiter)\b", re.I)
DATE_RE = re.compile(r"(?:Privacy Policy|Terms)[^<>.]{0,40}?last updated:?\s+([A-Z][a-z]+ \d{1,2}, \d{4})", re.I)
OWN_DATE_RE = re.compile(r"Last updated:?\s+([A-Z][a-z]+ \d{1,2}, \d{4})")
ASOF = re.compile(r"\b(?:as of|checked|recorded(?: them)?,? in|recorded)\s+(?:[A-Z][a-z]{2,8}\.? \d{1,2},? )?(?:[A-Z][a-z]{2,8}\.? )?20\d\d", re.I)
PAGE_NOTE = re.compile(r"\bchecked [A-Z][a-z]+ \d{1,2}, 20\d\d")
PRICE = re.compile(r"\$(?:[1-9]\d?|1\d\d)(?:\.\d\d)?\s*(?:/\s?(?:mo|month)\b|every \d+ (?:days|weeks|months)|per month|a month|trial|lifetime)", re.I)
OWN_PRICES = ("$15", "$99", "$8.25")
POLICY_PAGES = {"terms.html", "privacy.html", "extension-privacy.html"}


class Segs(HTMLParser):
    """Collects every reader-facing string: text, title, meta content, text attributes, JSON-LD."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.segs = []          # (kind, text)
        self.metas = []         # attribute dicts
        self.canon = None
        self._skip = 0
        self._ld = False
        self._title = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ("script", "style"):
            if tag == "script" and a.get("type") == "application/ld+json":
                self._ld = True
            else:
                self._skip += 1
        if tag == "title":
            self._title = True
        if tag == "meta":
            self.metas.append(a)
            key = a.get("name") or a.get("property") or ""
            if key in ("description", "og:title", "og:description", "twitter:title", "twitter:description"):
                self.segs.append(("meta " + key, a.get("content") or ""))
        if tag == "link" and a.get("rel") == "canonical":
            self.canon = a.get("href")
        for k in ("alt", "aria-label", "placeholder", "title", "value"):
            if a.get(k) and tag != "meta":
                self.segs.append((tag + "[" + k + "]", a[k]))

    def handle_endtag(self, tag):
        if tag == "script":
            if self._ld:
                self._ld = False
            elif self._skip:
                self._skip -= 1
        elif tag == "style" and self._skip:
            self._skip -= 1
        if tag == "title":
            self._title = False

    def handle_data(self, data):
        if self._ld:
            self.segs.append(("json-ld", data))
        elif self._title:
            self.segs.append(("title", data))
        elif not self._skip and data.strip():
            self.segs.append(("text", data))


def pages(root):
    for dirpath, dirs, files in os.walk(root):
        rel = os.path.relpath(dirpath, root).replace("\\", "/")
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        if rel != "." and any(rel == p or rel.startswith(p + "/") for p in SKIP_PREFIX):
            continue
        for f in files:
            if f.endswith(".html"):
                yield (Path(rel) / f if rel != "." else Path(f)).as_posix(), Path(dirpath) / f


def check(root):
    hits = []
    dates = {}      # page -> own date
    stated = []     # (page, policy date)
    for rel, path in pages(root):
        src = path.read_text(encoding="utf-8", errors="replace")
        p = Segs()
        p.feed(src)
        for kind, text in p.segs:
            t = html.unescape(text)
            i = t.find(EM)
            if i >= 0:
                hits.append((rel, "em-dash", kind + ": ..." + re.sub(r"\s+", " ", t[max(0, i - 30):i + 30]) + "..."))
            m = TYPOS.search(t)
            if m:
                hits.append((rel, "typo", kind + ": '" + m.group(0) + "' in ..." + re.sub(r"\s+", " ", t[max(0, m.start() - 25):m.end() + 25]) + "..."))
        for a in p.metas:
            key = a.get("property") or a.get("name") or ""
            if key in ("og:image", "twitter:image") and not (a.get("content") or "").startswith("https://"):
                hits.append((rel, "og-image", key + " = " + str(a.get("content"))))
            if key == "og:url" and p.canon and a.get("content") != p.canon:
                hits.append((rel, "og-url", "og:url " + str(a.get("content")) + " != canonical " + str(p.canon)))
        if not re.search(r'<meta name="robots"[^>]*noindex', src):  # 12-25: Google cuts longer ones off in the results
            title = re.search(r"<title>(.*?)</title>", src, re.S)
            desc = re.search(r'<meta name="description" content="(.*?)"', src, re.S)
            for name, m, cap in (("title", title, 62), ("description", desc, 160)):
                if m and len(html.unescape(m.group(1))) > cap:
                    hits.append((rel, "too-long", "%s is %d characters, at most %d" % (name, len(html.unescape(m.group(1))), cap)))
        page_text = " ".join(html.unescape(t) for k, t in p.segs if k == "text")
        if not PAGE_NOTE.search(page_text):
            for kind, text in p.segs:
                if kind.startswith("meta") or kind in ("title",) or kind.endswith("]"):
                    parts = [html.unescape(text)]
                elif kind == "json-ld":
                    parts = re.split(r'(?<=[.!?])\s+|"text":|"description":', html.unescape(text))
                else:
                    parts = [html.unescape(text)]
                for part in parts:
                    for m in PRICE.finditer(part):
                        if m.group(0).startswith(OWN_PRICES):
                            continue
                        if not ASOF.search(part):
                            hits.append((rel, "rival-price", kind + ": ..." + re.sub(r"\s+", " ", part[max(0, m.start() - 30):m.end() + 30]) + "..."))
        visible = " ".join(html.unescape(t) for k, t in p.segs if k in ("text", "json-ld"))
        if rel in POLICY_PAGES:
            m = OWN_DATE_RE.search(visible)
            if m:
                dates[rel] = m.group(1)
        else:
            for m in DATE_RE.finditer(visible):
                stated.append((rel, m.group(1)))
    for rel, d in stated:
        hits.append((rel, "policy-date", "states its own policy date '" + d + "'; only the policy pages carry a date"))
    return hits


def selftest():
    good = ('<!doctype html><html><head><title>Fine title | ATSHack</title><link rel="canonical" href="https://www.atshack.com/a.html">'
            '<meta name="description" content="Plain words."><meta property="og:image" content="https://www.atshack.com/og.png">'
            '<meta property="og:url" content="https://www.atshack.com/a.html"></head><body><h1>Fine</h1>'
            '<p>We don\u2019t add dashes. Date range Jan 2020 \u2013 Mar 2023.</p><script>var x = "\u2014 code is ignored";</script>'
            '</body></html>')
    plants = {
        "em-dash (h1 char)": good.replace("<h1>Fine</h1>", "<h1>Fine \u2014 really</h1>"),
        "em-dash (meta entity)": good.replace("Plain words.", "Plain &mdash; words."),
        "typo": good.replace("<h1>Fine</h1>", "<h1>If you dont see it</h1>"),
        "og-image": good.replace("https://www.atshack.com/og.png", "/assets/brand/og.png"),
        "og-url": good.replace('og:url" content="https://www.atshack.com/a.html', 'og:url" content="https://www.atshack.com/b.html'),
        "policy-date": good.replace("<h1>Fine</h1>", "<h1>Fine</h1><p>Privacy Policy last updated April 29, 2026.</p>"),
        "rival-price": good.replace("<h1>Fine</h1>", "<h1>Fine</h1><p>Jobscan Premium is $49.95/month.</p>"),
    }
    plants_extra = {
        "em-dash (json-ld)": good.replace("</head>", '<script type="application/ld+json">{"description":"a \u2014 b"}</script></head>'),
        "rival-price (json-ld)": good.replace("</head>", '<script type="application/ld+json">{"text":"Teal+ costs $29 every 30 days."}</script></head>'),
        "em-dash (title)": good.replace("Fine title", "Fine \u2014 title"),
        "too-long (title)": good.replace("Fine title", "Fine title " * 7),
        "too-long (description)": good.replace("Plain words.", "Plain words. " * 14),
        "typo (someone elses)": good.replace("<h1>Fine</h1>", "<p>onto someone elses resume</p>"),
    }
    bad = 0
    with tempfile.TemporaryDirectory() as td:
        td = Path(td)
        (td / "clean.html").write_text(good, encoding="utf-8")
        h = check(td)
        if h:
            print("SELFTEST FAIL: clean control flagged", h)
            bad += 1
        else:
            print("ok   clean control passes")
        for rule, doc in list(plants.items()) + list(plants_extra.items()):
            (td / "clean.html").unlink(missing_ok=True)
            (td / "x.html").write_text(doc, encoding="utf-8")
            h = check(td)
            want = rule.split(" ")[0]
            if any(r == want for _, r, _ in h):
                print("ok   planted", rule, "-> fires")
            else:
                print("SELFTEST FAIL: planted", rule, "did not fire:", h)
                bad += 1
    print("SELFTEST", "FAILED" if bad else "PASSED")
    return 1 if bad else 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--selftest", action="store_true")
    ap.add_argument("--root", default=str(ROOT))
    a = ap.parse_args()
    if a.selftest:
        return selftest()
    hits = check(Path(a.root))
    by = {}
    for rel, rule, what in hits:
        by.setdefault(rule, []).append((rel, what))
    for rule, rows in sorted(by.items()):
        print("%-11s %d hits in %d files" % (rule, len(rows), len({r for r, _ in rows})))
        if a.list or len(rows) <= 6:
            for rel, what in rows:
                print("    " + rel + "  " + what)
    print("WORDS CHECK:", "FAIL (%d)" % len(hits) if hits else "OK")
    return 1 if hits else 0


if __name__ == "__main__":
    sys.exit(main())
