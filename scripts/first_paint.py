"""first_paint.py: no blank flash on refresh. Every page with the site menu holds its first paint until its first section is parsed.

  py scripts/first_paint.py --write    add or repair the line
  py scripts/first_paint.py --check    exit 1 if a page lacks it or points at an id that is not there exactly once
  py scripts/first_paint.py --frames [--base URL] [--pages a,b]   records a real refresh of every page, signed out, signed in, Pro and with a
                                       saved draft, and exits 1 when any frame is not the settled page (scripts/refresh_frames.py)

--check alone missed what people saw (12-29): it only reads the HTML, so it could not see a draft filling in, a price turning into "Free with
Pro", an email appearing or a menu bar changing colour a moment after the first frame. --frames looks at the pictures.

Why: the browser may paint the empty page (near white) before the dark first section arrives; that is the flash.
<link rel="expect" blocking="render"> keeps the old picture up until the section is in. Browsers without it ignore it.
"""
import re, subprocess, sys

SKIP = ("account.html", "builder-app/", "assets/", "extension/", "email-templates/")
LINK = re.compile(r'<link rel="expect" href="#([^"]+)" blocking="render">')


def plan(t):
    """(page text with the line, None) or (None, why not)."""
    if 'href="#root" blocking="render"' in t:
        return t, None  # the builder: its whole first screen is prerendered inside #root
    if "nav2__in" not in t or "<main" not in t:
        return None, "no menu or main"
    if len(re.findall(r'\bid="painted"', t)) == 1:      # a page whose first screen is settled by a script right before this mark (12-29)
        t = LINK.sub("", t)
        head = re.search(r"<head\b[^>]*>", t)
        return t[:head.end()] + '<link rel="expect" href="#painted" blocking="render">' + t[head.end():], None
    m = re.search(r"<main\b[^>]*>", t)
    first = re.compile(r"\s*(?:<!--.*?-->\s*)*<(section|div|header|article|nav)\b([^>]*)>", re.S).match(t, m.end())
    if not first:
        return None, "no first block in main"
    got = re.search(r'\bid="([^"]+)"', first.group(2))
    name = got.group(1) if got else "first"
    if not got:
        at = first.start(1) + len(first.group(1))
        t = t[:at] + ' id="first"' + t[at:]
    t = LINK.sub("", t)
    head = re.search(r"<head\b[^>]*>", t)
    return t[:head.end()] + f'<link rel="expect" href="#{name}" blocking="render">' + t[head.end():], None


def frames():
    import refresh_frames as F
    rest = [a for a in sys.argv[1:] if a != "--frames"]
    sys.argv = [sys.argv[0], *rest] + ([] if "--pages" in rest else ["--all"]) + ([] if "--states" in rest else ["--states", "out,in,pro,indraft"])
    return F.main()


def main():
    if "--frames" in sys.argv: return frames()
    bad = done = 0
    for f in subprocess.run(["git", "ls-files", "*.html"], capture_output=True, text=True).stdout.split():
        if f.startswith(SKIP):
            continue
        t = open(f, "rb").read().decode("utf-8")
        if "nav2__in" not in t:
            continue
        if "--write" in sys.argv:
            new, why = plan(t)
            if new is None:
                print("skip", f, why)
            elif new != t:
                open(f, "wb").write(new.encode("utf-8"))
            done += new is not None
            continue
        m = LINK.search(t)
        ok = m and len(re.findall(r'\bid="%s"' % re.escape(m.group(1)), t)) == 1
        done += bool(ok)
        if not ok:
            bad += 1
            print("NO FIRST PAINT HOLD", f)
    print(f"first_paint: {done} pages ok, {bad} bad")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
