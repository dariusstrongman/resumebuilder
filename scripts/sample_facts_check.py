"""Whole-class check for the sample resumes shown on atshack.com ("Never makes anything up").

For every sample in scripts/sample_facts.json it fails when:
  1. the 'after' line has a content word or number that is not in the 'before' line and not listed
     under 'rephrase' (an invented duty, number, tool or detail);
  2. a sample PDF does not carry the after line word for word (page and file disagree);
  3. a matched posting term is missing from the posting or from the PDF, or the hero's
     "N of N posting terms matched" disagrees with the term count;
  4. a sample PNG or thumbnail is not a raster of its current PDF (stale picture);
  5. any tracked page still shows a retired (invented) phrase, or the hero's Original / Tailored pages
     differ from sample_originals.json and the sample's own tailored page.
  6. a tailored page has a number or a name-like word (tool, cert, acronym, place) its original lacks.

    py scripts/sample_facts_check.py [facts.json]   (exit 1 on any failure)
"""
import html
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FACTS = json.loads(Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "scripts" / "sample_facts.json").read_text(encoding="utf-8"))
STOP = set("""a an the and or of for in on at to from with by as its it is are was were be been this that these those
their them they all each every our we his her he she i my per over into about than then so
through across within""".split())
fails = []


def norm(t):
    t = html.unescape(t).replace("\u2019", "'").replace("\u2013", "-").replace("\u2014", "-")
    return re.sub(r"\s+", " ", t).strip().lower()


def nums(t):
    t = re.sub(r"(\d)[,](\d{3})", r"\1\2", t.lower())
    t = re.sub(r"\$?(\d+(?:\.\d+)?)k\b", lambda m: str(int(float(m.group(1)) * 1000)), t)
    return re.findall(r"\d+(?:\.\d+)?", t)


def words(t):
    t = re.sub(r"(\d)[,](\d{3})", r"\1\2", norm(t))
    return [w for w in re.findall(r"[a-z]+|\d+(?:\.\d+)?", t) if w not in STOP]


def stem(w):
    for suf in ("ings", "ing", "ies", "es", "s", "ed"):
        if w.endswith(suf) and len(w) - len(suf) >= 3:
            w = w[: -len(suf)]
            break
    return w[:-1] if w.endswith("e") and len(w) > 3 else w


def pdf_text(p):
    import pypdfium2 as pdfium
    d = pdfium.PdfDocument(str(p))
    t = "".join(d[i].get_textpage().get_text_range() for i in range(len(d)))
    d.close()
    return norm(t.replace("\r", " ").replace("\n", " "))


def png_matches_pdf(pdf, png, thumb):
    import pypdfium2 as pdfium
    from PIL import Image, ImageChops
    d = pdfium.PdfDocument(str(pdf))
    img = d[0].render(scale=150 / 72).to_pil().convert("RGB")
    d.close()
    out = []
    if png.exists():
        diff = ImageChops.difference(img, Image.open(png).convert("RGB")) if Image.open(png).size == img.size else None
        if diff is None or (diff.getbbox() and max(diff.convert("L").getextrema()) > 40):
            out.append(png.name)
    if thumb.exists():
        t = img.copy(); t.thumbnail((640, 828))
        th = Image.open(thumb).convert("RGB")
        if th.size != t.size or sum(ImageChops.difference(t, th).convert("L").histogram()[60:]) > 0.002 * t.size[0] * t.size[1]:
            out.append(thumb.name)
    return out


for s in FACTS["samples"]:
    sid, before, after = s["id"], s["before"], s["after"]
    bw = {stem(w) for w in words(before)}
    ok_words = {stem(w) for k in s.get("rephrase", {}) for w in words(k)}
    new = [w for w in words(after) if stem(w) not in bw and stem(w) not in ok_words and not w.isdigit()]
    if new:
        fails.append(f"{sid}: after adds words not in the before or its rephrase list: {sorted(set(new))}")
    bn = set(nums(before)) | {n for k in s.get("rephrase", {}) for n in nums(k)}
    extra = [n for n in nums(after) if n not in bn]
    if extra:
        fails.append(f"{sid}: after adds numbers not in the before: {extra}")
    post = s["posting"].lower()
    for t in s["matched"]:
        if t.lower() not in post:
            fails.append(f"{sid}: matched term '{t}' is not in the posting")
    for f in s["pdfs"]:
        pdf = ROOT / "samples" / f"{f}.pdf"
        txt = pdf_text(pdf)
        if norm(after) not in txt:
            fails.append(f"{sid}: samples/{f}.pdf does not carry the after line word for word")
        for t in s["matched"]:
            if t.lower() not in txt:
                fails.append(f"{sid}: matched term '{t}' is not on samples/{f}.pdf")
        for bad in png_matches_pdf(pdf, ROOT / "samples" / f"{f}.png", ROOT / "samples" / f"{f}-thumb.webp"):
            fails.append(f"{sid}: samples/{bad} is not a picture of the current samples/{f}.pdf (re-render it)")

# 6. whole page: every number and every name-like word (capitalized mid-sentence, acronym, tool, cert) on a tailored
#    page must already be in the person's original resume (scripts/sample_originals.json). The original may say it
#    differently; the tailored page may not add it. 'may_rephrase' lists the original's own words for a tailored word.
ORIG = json.loads((ROOT / "scripts" / "sample_originals.json").read_text(encoding="utf-8"))
COMMON = set("""professional summary licenses certifications experience education core competencies present the a an and
in on of for with to by at from as is are was were it its this that their our
jan feb mar apr may jun jul aug sep sept oct nov dec""".split())


def orig_text(o):
    parts = [o["name"], o["contact"], o["objective"]]
    for sec in o["sections"]:
        parts.append(sec["h"])
        for j in sec.get("jobs", []):
            parts += [j["t"], j["e"], j["d"]] + j["b"]
        parts += sec.get("lines", [])
    return " ".join(parts)


def name_words(text):
    out = []
    for sent in re.split(r"(?<=[.;:|!?])\s+|\n", text):
        toks = re.findall(r"[A-Za-z][A-Za-z0-9'/&.-]*[A-Za-z0-9]|[A-Z]", sent)
        for i, t in enumerate(toks):
            t = re.sub(r"'s$", "", t)
            if len(t) > 5 and t.isupper():  # headings and the upper-case headline line
                continue
            if (i > 0 and t[0].isupper()) or (len(t) > 1 and t.isupper()) or re.search(r"\d", t):
                for part in re.split(r"[-/]", t):
                    if part and part.lower() not in COMMON and len(part) > 1:
                        out.append(part)
    return out


orig_by_facts = {}
for o in ORIG["samples"]:
    orig_by_facts.setdefault(o["facts_id"], []).append(o)
    ot = norm(orig_text(o))
    fs = next((s for s in FACTS["samples"] if s["id"] == o["facts_id"]), None)
    if fs and norm(fs["before"]) not in ot:
        fails.append(f"{o['id']}: the original resume does not contain its 'before' line word for word")
    pdf = ROOT / "samples" / f"{o['tailored_pdf']}.pdf"
    raw = pdf_text(pdf)
    on = set(nums(ot))
    miss_n = sorted({n for n in nums(raw) if n not in on})
    if miss_n:
        fails.append(f"{o['id']}: tailored page has numbers that are not in the original: {miss_n}")
    import pypdfium2 as pdfium
    d = pdfium.PdfDocument(str(pdf)); rawc = d[0].get_textpage().get_text_range(); d.close()
    ow = {stem(w) for w in words(ot)} | {stem(w) for k in o.get("may_rephrase", {}) for w in words(k)}
    flat = ot.replace(".", "")
    miss_w = sorted({w for w in name_words(rawc) if stem(w.lower()) not in ow and not w.isdigit()
                     and w.lower().replace(".", "") not in flat})
    if miss_w:
        fails.append(f"{o['id']}: tailored page names things that are not in the original: {miss_w}")
    for ext in (".pdf", ".docx", ".png", "-thumb.webp"):
        if not (ROOT / "samples" / "original" / f"{o['id']}{ext}").exists():
            fails.append(f"{o['id']}: samples/original/{o['id']}{ext} is missing")
for s in FACTS["samples"]:
    if s["id"] not in orig_by_facts:
        fails.append(f"{s['id']}: no original resume in scripts/sample_originals.json")

pages = subprocess.run(["git", "ls-files", "*.html", "*.txt", "*.js"], cwd=ROOT, capture_output=True, text=True).stdout.split()
for p in pages:
    if p.startswith(("builder/", "builder-app/", "extension/")):
        continue
    raw = (ROOT / p).read_text(encoding="utf-8", errors="replace")
    plain = norm(re.sub(r"<[^>]+>", "", raw))
    for r in FACTS["retired"]:
        if norm(r) in plain:
            fails.append(f"{p}: still shows the retired invented phrase '{r}'")

idx = (ROOT / "index.html").read_text(encoding="utf-8")
hero = next(s for s in FACTS["samples"] if s["id"] == "registered-nurse-med-surg")
sys.path.insert(0, str(ROOT / "scripts"))
from render_originals import html_for  # noqa: E402
hero_o = next(o for o in ORIG["samples"] if o["id"] == "registered-nurse-med-surg-ec")
blk = lambda name: (re.search(r"<!--%s-->(.*?)<!--/%s-->" % (name, name), idx, re.S) or [None, None])[1]
ho, ht = blk("orig-hero"), blk("hero-tailored")
tpl = re.search(r'<template id="doc-registered-nurse-med-surg-ec"[^>]*>(.*?)</template>', idx, re.S)
if ho is None or ht is None:
    fails.append("index.html: hero original / tailored page markers missing")
else:
    if ho != html_for(hero_o, hero["matched"]):
        fails.append("index.html: hero original page differs from sample_originals.json (run build_sample_originals_html.py)")
    if not tpl or ht != tpl.group(1).replace('class="doc "', 'class="doc doc--full"', 1):
        fails.append("index.html: hero tailored page differs from the sample's own page (run build_sample_originals_html.py)")
    if norm(hero["after"]) not in norm(re.sub(r"<[^>]+>", "", ht)):
        fails.append("index.html: hero tailored page lacks the after line")
for m in re.finditer(r"(\d+) of (\d+) posting terms", idx):
    if m.group(1) != m.group(2) or int(m.group(2)) != len(hero["matched"]):
        fails.append(f"index.html: '{m.group(0)}' but the hero sample has {len(hero['matched'])} matched terms")

for f in fails:
    print("FAIL", f)
print(f"sample_facts_check: {len(FACTS['samples'])} samples, {len(fails)} failures")
sys.exit(1 if fails else 0)
