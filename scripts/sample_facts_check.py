"""Whole-class check for the sample resumes shown on atshack.com ("Never makes anything up").

For every sample in scripts/sample_facts.json it fails when:
  1. the 'after' line has a content word or number that is not in the 'before' line and not listed
     under 'rephrase' (an invented duty, number, tool or detail);
  2. a sample PDF does not carry the after line word for word (page and file disagree);
  3. a posting term is not in the posting, or "matched" is not exactly the terms on the PDF by the one rule
     (scripts/sample_terms.py), or any "N of M posting terms" on any page is not that sample's true count;
  4. a sample PNG or thumbnail is not a raster of its current PDF (stale picture);
  5. any tracked page still shows a retired phrase or person, a pop-up (samples/reader/) says other words than its PDF or
     Word file, original or tailored, a page has its own pop-up copy, a picture is not the resume its button opens, a sample file is not the engine's own file, or
     anything else is not what scripts/refresh_samples.py would write (old name, headline, mark or ?v= number).
  6. a tailored page has a number or a name-like word (tool, cert, acronym, place) its original lacks.

    py scripts/sample_facts_check.py [facts.json]   (exit 1 on any failure)
"""
import html
import json
import re
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from sample_terms import on_page  # noqa: E402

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
    return norm(t.replace("\ufffe", "-").replace("\r", " ").replace("\n", " "))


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
    for t in s["terms"]:
        if t.lower() not in post:
            fails.append(f"{sid}: posting term '{t}' is not in the posting")
    for f in s["pdfs"]:
        pdf = ROOT / "samples" / f"{f}.pdf"
        txt = pdf_text(pdf)
        if norm(after) not in txt:
            fails.append(f"{sid}: samples/{f}.pdf does not carry the after line word for word")
        if on_page(s["terms"], txt) != s["matched"]:
            fails.append(f"{sid}: matched {s['matched']} but samples/{f}.pdf has {on_page(s['terms'], txt)}")
        for ext in (".pdf", ".docx"):
            engine = ROOT / FACTS["engine"] / f"{s['pdfs'][-1]}{ext}"
            if engine.read_bytes() != (ROOT / "samples" / f"{f}{ext}").read_bytes():
                fails.append(f"{sid}: samples/{f}{ext} is not the engine's own file {engine.name}")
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
    if o.get("raw"):
        return (ROOT / o["raw"]).read_text(encoding="utf-8")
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
for script, what in (("refresh_samples.py", "samples, their pop-ups or the hero"),):
    run = subprocess.run([sys.executable, str(ROOT / "scripts" / script), "--check"], cwd=ROOT, capture_output=True, text=True)
    if run.returncode:
        fails.append(f"{what} are stale, run scripts/{script}: {(run.stdout + run.stderr).strip()[-600:]}")

# every tailored page and every count, read back from the site pages themselves
by_pdf = {f: s for s in FACTS["samples"] for f in s["pdfs"]}
squash = lambda t: re.sub(r"[\s\u2022]+", "", norm(t))
seen_tpl = seen_count = 0
for p in pages:
    if p.startswith(("builder/", "builder-app/", "extension/")) or not p.endswith(".html"):
        continue
    raw = (ROOT / p).read_text(encoding="utf-8", errors="replace")
    # one pop-up and one person per sample: no page carries its own copy, every opener has its reader file, and the
    # picture beside a "Read the whole page" button is the resume that button opens
    if re.search(r'id="(?:doc|orig)-(?!dlg)[^"]+"[^>]*>\s*<div class="o?doc|id="(?:doc|rz)-dlg"', raw):
        fails.append(f"{p}: has its own copy of a sample pop-up; run scripts/refresh_samples.py")
    openers = set(re.findall(r'data-enlarge="([^"]+)"', raw))
    if openers and "/assets/sample-reader.js" not in raw:
        fails.append(f"{p}: opens a sample but does not load assets/sample-reader.js")
    for i in openers - set(by_pdf) - set(e['id'] for e in json.loads((ROOT / FACTS['engine'] / 'role.json').read_text(encoding='utf-8'))):
        fails.append(f"{p}: opens '{i}', which is not a sample")
    for m in re.finditer(r"<figure.*?</figure>", raw, re.S):
        shown, opens = set(re.findall(r"samples/((?:role/)?[a-z-]+?)(?:-thumb)?\.(?:webp|png|pdf)", m.group(0))), set(re.findall(r'data-enlarge="([^"]+)"', m.group(0)))
        if opens and shown and shown != opens:
            fails.append(f"{p}: the picture is {sorted(shown)} but the button opens {sorted(opens)}")
    live = re.sub(r"<template.*?</template>", "", raw, flags=re.S)
    for m in re.finditer(r"<figure.*?</figure>", live, re.S):
        for c in re.finditer(r"(\d+) of (\d+) posting terms", m.group(0)):
            f = next((k for k in by_pdf if re.search(r'data-enlarge="%s"' % k, m.group(0))), "junior-data-analyst")
            seen_count += 1
            if (int(c.group(1)), int(c.group(2))) != (len(by_pdf[f]["matched"]), len(by_pdf[f]["terms"])):
                fails.append(f"{p}: '{c.group(0)}' for {f}, true count {len(by_pdf[f]['matched'])} of {len(by_pdf[f]['terms'])}")
ROLES = [e["id"] for e in json.loads((ROOT / FACTS["engine"] / "role.json").read_text(encoding="utf-8"))]
for f in [*by_pdf, *ROLES]:
    parts = dict(re.findall(r'<div data-of="(before|after)"[^>]*>(.*?)</div>(?=<div data-of|\s*$)', (ROOT / "samples/reader" / f"{f}.txt").read_text(encoding="utf-8"), re.S))
    seen_tpl += 1
    for v, pdf in (("after", ROOT / "samples" / f"{f}.pdf"), ("before", ROOT / "samples/original" / f"{f}.pdf")):
        if v == "before" and f in ROLES:
            continue
        want, got = squash(pdf_text(pdf)), squash(re.sub(r"<[^>]*>", " ", parts.get(v, "")))
        if want.replace("-", "") != got.replace("-", ""):
            fails.append(f"samples/reader/{f}.txt: the {v} page is not the text of {pdf.relative_to(ROOT).as_posix()}")
        import docx
        word = squash(" ".join(x.text for x in docx.Document(str(pdf.with_suffix(".docx"))).paragraphs).replace("\u2060", "").replace("\u00ad", ""))
        if want.replace("-", "") != word.replace("-", ""):
            fails.append(f"{pdf.relative_to(ROOT).as_posix()}: the Word file does not say the same words")
    if f in ROLES:
        for bad in png_matches_pdf(ROOT / "samples" / f"{f}.pdf", ROOT / "samples" / f"{f}.webp", ROOT / "samples" / f"{f}-thumb.webp"):
            fails.append(f"samples/role/{bad} is not a picture of its PDF")
        continue
    for ext in (".png", "-thumb.webp"):
        if not (ROOT / "samples/original" / f"{f}{ext}").exists():
            fails.append(f"samples/original/{f}{ext} is missing")
for f in sorted((ROOT / "samples/original").glob("*.pdf")):
    for bad in png_matches_pdf(f, f.with_suffix(".png"), f.with_name(f.stem + "-thumb.webp")):
        fails.append(f"samples/original/{bad} is not a picture of {f.name}")
if not seen_tpl or not seen_count:
    fails.append(f"found {seen_tpl} tailored pages and {seen_count} term counts on the site, the check is not reading the pages")

# 6b. home, before and after lines: the person wrote the old line, ATSHack wrote the new one
rows = re.findall(r'<div class="lrow" [^>]*data-sample=.*?(?=<div class="lrow|</section>)', idx, re.S)
if not rows:
    fails.append("index.html: no before and after rows found, the check is not reading the page")
for r in rows:
    f = re.search(r"samples/([a-z-]+)\.pdf", r).group(1)
    tpl = (ROOT / "samples/reader" / f"{f}.txt").read_text(encoding="utf-8")
    first = re.search(r'data-name="([^" ,]+)', tpl).group(1)
    said = re.findall(r'<span class="k"[^>]*>([^<]*) wrote</span>\s*<span class="(was|now)">', r)
    if sorted(said, key=lambda x: x[1], reverse=True) != [(first, "was"), ("ATSHack", "now")]:
        fails.append(f"index.html: the {f} row says {said}; expected {first} wrote the old line and ATSHack the new one")

# 7. separators: every "|" inside a pop-up must be <i class="sep">|&nbsp;</i>, glued to the item after it, so no separator
#    can end a wrapped line (scripts/sample_reader_check.py proves it in a browser).
for f in sorted((ROOT / "samples/reader").glob("*.txt")):
    bare = re.sub(r'<i class="sep">\|\u00a0</i>', "", f.read_text(encoding="utf-8"))
    if "|" in re.sub(r"<[^>]*>", "", bare):
        fails.append(f"samples/reader/{f.name}: a '|' separator is not glued (use <i class=\"sep\">|&nbsp;</i>)")

# 8. one name is one person, and no resume shows a placeholder number (PMP #000000, Local 000)
people = {}
for e in json.loads((ROOT / FACTS["engine"] / "in.json").read_text(encoding="utf-8")) + json.loads((ROOT / FACTS["engine"] / "role.json").read_text(encoding="utf-8")):
    people.setdefault(e["name"], []).append(e["id"])
for n, ids in people.items():
    if len(ids) > 1:
        fails.append(f"{n} is the name of {len(ids)} different sample people: {ids}")
for p in pages:
    if p.endswith((".html", ".txt")) and not p.startswith(("builder", "extension/", "email-templates/")):
        t = re.sub(r"<style.*?</style>|<[^>]+>", " ", (ROOT / p).read_text(encoding="utf-8", errors="replace"), flags=re.S)
        for m in re.finditer(r"#0{4,}(?![0-9A-Fa-f])|Local 000", t):
            fails.append(f"{p}: placeholder number '{t[max(0, m.start() - 20):m.end()].strip()}'")

# 9. nothing on a public page moves by itself: the hero sample and its button must be still enough to click (12-29)
for p in subprocess.run(["git", "ls-files", "*.html", "*.css"], cwd=ROOT, capture_output=True, text=True).stdout.split():
    if p.startswith(("builder/", "builder-app/", "extension/", "shots/", "email-templates/")):
        continue
    css = (ROOT / p).read_text(encoding="utf-8", errors="replace")
    if "tFloat" in css:
        fails.append(f"{p}: brings back the tFloat animation, which floats the hero sample up and down forever")

for f in fails:
    print("FAIL", f)
print(f"sample_facts_check: {len(FACTS['samples'])} samples, {seen_tpl} pop-ups, {seen_count} term counts, {len(fails)} failures")
sys.exit(1 if fails else 0)
