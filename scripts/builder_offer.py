"""The builder's price, said the same way on every page. The switch is FREE_PDF in builder-app/src/offer.ts.

  py scripts/builder_offer.py --write    rewrite every sentence to match the switch (works both ways)
  py scripts/builder_offer.py --check    exit 1 if any page still says the other thing
  py scripts/builder_offer.py --list     every page and sentence that names the builder's price

After --write: rebuild the builder (cd builder-app && npm run bundle:site) and run scripts/gen_llms.py.
A new sentence about the builder's price goes in PAIRS, or --check refuses it.
"""
import html, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# (while the PDF is free, while every download is $1)
PAIRS = [
    ("PDF free in the ATSHack look", "Free to build, $1 to download"),  # the menu's small line (every page)
    ("A finished resume. The PDF is free in the ATSHack look; Word or another look is $1.",
     "A finished resume. Free to build, $1 to download."),
    ("Six are free from start to finish; the Resume Builder gives you a free PDF in the ATSHack look, and Word or another look for $1.",
     "Six are free from start to finish; the Resume Builder is free to use and $1 to download."),
    ("The Resume Builder is free to use, and the PDF is free in the ATSHack look. The Word file or another look costs $1.",
     "The Resume Builder is free to use, and downloading the finished resume costs $1."),
    ("Free Resume Builder, ATS-Friendly PDF | ATSHack", "ATS-Friendly Resume Builder, $1 to Download | ATSHack"),
    ("Build an ATS-friendly resume and download the PDF free in the ATSHack look. No account, no watermark. Word and three more looks cost $1 per resume.",
     "Build an ATS-friendly resume in one of four one-column looks. No account needed. Free to build, $1 for the PDF and Word file, no subscription."),
]
# The longest first, so the menu's short line never cuts a longer sentence in two.
PAIRS.sort(key=lambda p: -len(p[1]))
OTHER_TOOLS = re.compile(r"kickresume|jobscan|rezi\b|zety|enhancv|teal|novoresume|resume\.io|flowcv|canva|livecareer|upplai|free plan", re.I)


def is_on():
    src = open(os.path.join(ROOT, "builder-app", "src", "offer.ts"), encoding="utf-8").read()
    return re.search(r"FREE_PDF[^=]*=\s*\{\s*on:\s*(true|false)", src).group(1) == "true"


def pages():
    names = subprocess.run(["git", "-C", ROOT, "ls-files", "--cached", "--others", "--exclude-standard"], capture_output=True, text=True, encoding="utf-8").stdout.split("\n")
    for n in names:
        if n in ("llms.txt", "llms-full.txt", "builder-app/index.html") or (
                n.endswith(".html") and not n.startswith(("builder-app/", "shots/"))):
            if os.path.isfile(os.path.join(ROOT, n)):
                yield n


def read(n):
    return open(os.path.join(ROOT, n), encoding="utf-8", newline="").read()


def stale(text, on):
    """Sentences that say the opposite of the switch, and builder prices this file does not know."""
    old = [p[1] if on else p[0] for p in PAIRS]
    found = [s for s in old if s in text]
    if on:
        plain = html.unescape(re.sub(r"<[^>]+>", " | ", text))
        for s in re.split(r"(?<=[.!?])\s+|\s*\|\s*|\n|\"", plain):
            s = " ".join(s.split())
            if len(s) < 600 and re.search(r"resume builder|the builder|our builder", s, re.I) and re.search(r"\$1\b[^.]{0,30}download|download[^.]{0,60}costs? \$1|free to build", s, re.I) and not OTHER_TOOLS.search(s):
                found.append(s)
    return sorted(set(found))


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "--check"
    on, bad, changed = is_on(), 0, 0
    for n in pages():
        text = read(n)
        if mode == "--write":
            new = text
            for free, paid in PAIRS:
                new = new.replace(paid, free) if on else new.replace(free, paid)
            if new != text:
                open(os.path.join(ROOT, n), "w", encoding="utf-8", newline="").write(new)
                changed += 1
            text = new
        if mode == "--list":
            for s in (p[0] if on else p[1] for p in PAIRS):
                if s in text:
                    print(n, "|", s)
            continue
        for s in stale(text, on):
            bad += 1
            print("STALE %s | %s" % (n, s[:200]))
    if mode != "--list":
        print("free PDF is %s: %d files rewritten, %d stale sentences" % ("ON" if on else "OFF", changed, bad))
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
