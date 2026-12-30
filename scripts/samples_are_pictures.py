"""Samples on the site are pictures (12-30: nobody can open, download or enlarge a full sample). One rule, every page:

    py scripts/samples_are_pictures.py --write     take every link, button and pop-up that opens a sample off every page
    py scripts/samples_are_pictures.py             exit 1 if a page still has one, or a full sample file is in the repo

Needs nothing but the repo, so a branch that started earlier runs --write after its merge. Role and field guides and the
sample-resume pages keep their sample as text on the page.
"""
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
W, H = 840, 1088  # a sample page is shown at most 420 px wide; the file is twice that
SAID = [
    ("Every sample below is a real exported file, the same single-column PDF the systems read. Pick a field or swipe.",
     "Every sample below is a picture of a real exported page, in the single column the systems read. Pick a field or swipe."),
    ("The top of Priya\u2019s exported page, at reading size.", "Sample resume: the top of Priya\u2019s page, at reading size."),
    ("Open a role guide for its keywords and where each one goes, a field page when your work has rules of its own, or a sample PDF to see a finished page. Every person shown is made up.",
     "Open a role guide for its keywords and where each one goes, or a field page when your work has rules of its own. The sample pictures show what a finished page looks like. Every person shown is made up."),
    ("<span>Open any PDF</span>", "<span>Real exported pages</span>"),
    (">The real files<", ">Real exported pages<"),
    ("Each is the actual exported PDF: the same single-column page the systems read. Click one to open it.",
     "Each picture is a real exported page: the same single column the systems read."),
    ("What is the difference between a sample PDF and a role guide?", "What is the difference between a sample resume and a role guide?"),
    ('<span class="gb-tt">Sample PDF</span>', '<span class="gb-tt">Sample resume</span>'),
    ("A whole exported resume for a made-up person, tailored to one made-up posting. Use it to see the finished page, the order of sections and the length.",
     "A picture of a finished page for a made-up person, tailored to one made-up posting. Use it to see the order of sections and the length."),
    ("Sample PDF or role guide", "Sample resume or role guide"),
    (">See a full sample<", ">See a sample, before and after<"),
    ("Real exported files", "Real exported pages"),
]
OPENS = re.compile(r'data-enlarge|data-rz-dlg|data-demo-source|sample-reader\.|samples/reader|samples/original|'
                   r'samples/[\w/-]+\.(?:pdf|docx|txt|json)|class="(?:zoom|pimg__more)"|View source sample|Read the (?:whole|full) (?:page|sheet)<|'
                   r'id="(?:doc|rz)-dlg"|<template id="(?:doc|orig)-|<a\b[^>]*href="[^"]*samples/')


def pages():
    ls = subprocess.run(["git", "ls-files", "*.html", "*.js"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split()
    return [f for f in ls if not f.startswith(("scripts/", "tests/", "shots/", "builder/assets/", "builder-app/", "email-templates/"))]


def clean(doc):
    doc = re.sub(r'<script src="/assets/sample-reader\.js[^>]*></script>\n?|<link rel="stylesheet" href="/assets/sample-reader\.css[^>]*>\n?', "", doc)
    doc = re.sub(r'<dialog class="dlg" id="(?:doc|rz)-dlg".*?</dialog>|<template id="(?:doc|orig)-[^"]*"[^>]*>.*?</template>', "", doc, flags=re.S)
    doc = re.sub(r"\(\(\)=>\{const d=document\.getElementById\('(?:doc|rz)-dlg'\).*?if\(back\)back\.focus\(\)\}\)\}\)\(\);?\n?", "", doc, flags=re.S)
    doc = re.sub(r"<script>\s*</script>", "", doc)
    # a page picture: a plain picture with its label
    doc = re.sub(r'<figcaption>\s*<button type="button" class="pimg__more"[^>]*>.*?</button>\s*</figcaption>', '<figcaption class="pimg__tag">Sample resume</figcaption>', doc, flags=re.S)
    doc = re.sub(r'<button type="button" class="zoom"[^>]*>.*?</button>', "", doc, flags=re.S)
    doc = re.sub(r'<a class="card__page"[^>]*>(.*?)</a>', r'<div class="card__page">\1</div>', doc, flags=re.S)
    doc = re.sub(r'(<figure class="thumb">\s*)<a [^>]*>(.*?)</a>', r'\1<div class="thumb__pic">\2</div>', doc, flags=re.S)
    doc = re.sub(r'<a href="/samples/[^"]*\.(?:pdf|docx)[^"]*"[^>]*>(?:Open|Download)</a>', "", doc)
    doc = re.sub(r' data-(?:sample|real)-src="[^"]*"', "", doc)
    # home: hero caption, step three, the reading-size crop, the live demo
    doc = re.sub(r'<p class="hp-cap">.*?</p>', '<p class="hp-cap">Sample resume</p>', doc, flags=re.S)
    doc = re.sub(r'<p class="step__files">(?:(?!</p>).)*samples/(?:(?!</p>).)*</p>', "", doc, flags=re.S)
    doc = re.sub(r'(<figure class="crop[^>]*>(?:(?!</figure>).)*?)\s*<button[^>]*>(?:(?!</figure>).)*?</button>', r"\1", doc, count=1, flags=re.S)
    doc = re.sub(r'<a href="/sample-resume\.html" data-demo-source>View source sample</a>', '<span class="demo__tag">Sample resume</span>', doc)
    # pictures: as large as they are shown, twice
    doc = re.sub(r'(<img[^>]*?src="/samples/)([\w/-]+)(\.(?:webp|png))((?:\?v=\w+)?)"([^>]*?)>', picture, doc)
    doc = doc.replace("closest('[data-enlarge],[data-dlg-to],[data-page-to]')", "closest('[data-page-to]')")
    for a, b in SAID:
        doc = doc.replace(a, b)
    return doc


def picture(m):
    pre, name, ext, v, rest = m.groups()
    if name.startswith("hero/") or name.endswith("-thumb") or 'width="1275"' not in rest:
        return m.group(0)
    rest = re.sub(r' (?:srcset|sizes|width|height)="[^"]*"', "", rest)
    small = "" if name.startswith("role/") else f' srcset="/samples/{name}-thumb.webp{v} 639w, /samples/{name}.webp{v} {W}w" sizes="(max-width:480px) 90vw, 420px"'
    return f'{pre}{name}.webp{v}"{small} width="{W}" height="{H}"{rest}>'


def main():
    write, bad = "--write" in sys.argv, []
    for f in pages():
        raw = (ROOT / f).read_bytes().decode("utf-8")
        if f.endswith(".html"):
            new = clean(raw)
            for keep in ("data-pay", "<form", "<input", "/tailor/"):  # this script takes off samples, never a way to buy
                if new.count(keep) != raw.count(keep):
                    sys.exit(f"{f}: cleaning it would remove {raw.count(keep) - new.count(keep)} x {keep}; a rule reaches too far, nothing written")
            if new != raw:
                if write:
                    (ROOT / f).write_bytes(new.encode("utf-8"))
                    raw = new
                else:
                    bad.append(f"{f}: a sample on it can still be opened, or its wording says so; run with --write")
        for m in OPENS.finditer(re.sub(r"<style.*?</style>", "", raw, flags=re.S)):
            bad.append(f"{f}: '{m.group(0)[:60]}' opens a full sample")
    # the look and the rule for the job pages: no whole resume as text there (their example is a picture)
    for f in sorted((ROOT / "resume-examples").glob("*.html")):
        t = f.read_text(encoding="utf-8")
        if "pimg--read" in t and re.search(r'class="(?:gb-sh-n|rz-name)"', t):
            bad.append(f"{f.name}: a whole sample resume is on the page as text")
    tracked = subprocess.run(["git", "ls-files", "--cached", "--others", "--exclude-standard", "samples", "scripts"], cwd=ROOT, capture_output=True, text=True).stdout.split()
    for f in tracked:
        if (ROOT / f).exists() and (f.startswith("samples/") and not f.endswith((".webp", ".png")) or f.endswith(("sample_facts.json", "sample_originals.json"))):
            bad.append(f"{f}: a full sample file in the repo is a full sample on the website")
    from PIL import Image
    for f in sorted((ROOT / "samples").rglob("*.webp")):
        w = Image.open(f).width
        n = f.relative_to(ROOT / "samples").as_posix()
        top = 1536 if n.startswith("hero/person") else 1275 if n.startswith("hero/") else 240 if n.startswith("role/") and n.endswith("-thumb.webp") else 1280 if n.endswith("-read.webp") else W
        if w > top:
            bad.append(f"samples/{n}: {w} px wide, shown at most {top // 2} px wide")
    print("\n".join("FAIL " + b for b in bad[:60]))
    print(f"samples_are_pictures: {len(bad)} failures")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
