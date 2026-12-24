"""Keep the share tags of every page that has an og:title complete and absolute (12-24, hunt W-06).

  py scripts/social_heads.py            list the pages that would change
  py scripts/social_heads.py --write    apply (idempotent, edits only the og:image tag in place)
  py scripts/social_heads.py --check    exit 1 if any such page is incomplete

For a page with <meta property="og:title"> and a canonical link the head must carry
  og:url = canonical, og:site_name = ATSHack, og:image = absolute https URL, twitter:image = the same URL.
A relative og:image ("/assets/brand/og.png") is made absolute; a page with no og:image gets the default card.
SKIP lists pages owned by another change set. Bytes are kept as they are (CRLF files stay CRLF).
"""
import argparse
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import atshack_words_check as W  # noqa: E402

SITE = "https://www.atshack.com"
DEFAULT_IMG = SITE + "/assets/brand/og.png"
SKIP = {"tailor/index.html", "success.html"}
OG_IMG = re.compile(r'<meta\s+property="og:image"\s+content="([^"]*)"\s*/?>')
CANON = re.compile(r'<link\s+rel="canonical"\s+href="([^"]+)"')


def has(src, attr, key):
    return re.search(r'<meta\s+%s="%s"' % (attr, re.escape(key)), src) is not None


def plan(src):
    """Return the new source, or the same source when the page is already complete or out of scope."""
    if not has(src, "property", "og:title"):
        return src
    c = CANON.search(src)
    if not c:
        return src
    canon = c.group(1)
    m = OG_IMG.search(src)
    img = DEFAULT_IMG
    if m:
        img = m.group(1)
        if img.startswith("/"):
            img = SITE + img
    extra = ""
    if not has(src, "property", "og:url"):
        extra += '<meta property="og:url" content="%s">' % canon
    if not has(src, "property", "og:site_name"):
        extra += '<meta property="og:site_name" content="ATSHack">'
    tail = "" if has(src, "name", "twitter:image") else '<meta name="twitter:image" content="%s">' % img
    new_img = '<meta property="og:image" content="%s">' % img
    if m:
        return src[:m.start()] + extra + new_img + tail + src[m.end():]
    anchor = re.search(r'<meta\s+property="og:title"[^>]*>', src)
    return src[:anchor.end()] + extra + new_img + tail + src[anchor.end():]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--write", action="store_true")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    todo = []
    for rel, path in W.pages(W.ROOT):
        if rel in SKIP:
            continue
        src = path.read_bytes().decode("utf-8")
        new = plan(src)
        if new != src:
            todo.append(rel)
            if a.write:
                path.write_bytes(new.encode("utf-8"))
    print(("%d pages " % len(todo)) + ("updated" if a.write else "need changes"))
    for r in todo[:200] if not a.write else []:
        print("  " + r)
    return 1 if (a.check and todo) else 0


if __name__ == "__main__":
    sys.exit(main())
