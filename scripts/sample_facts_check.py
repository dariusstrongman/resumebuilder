"""Whole-class check for the sample resumes shown on atshack.com ("Never makes anything up").

It reads the full samples from the private folder (scripts/private_samples.py); the site itself holds pictures only. It fails when:
  1. the 'after' line has a content word or number that is not in the 'before' line and not listed under 'rephrase';
  2. a sample PDF does not carry the after line word for word, or its Word file says other words;
  3. a posting term is not in the posting, or "matched" is not exactly the terms on the PDF by the one rule
     (scripts/sample_terms.py), or any "N of M posting terms" on any page is not that sample's true count;
  4. a sample picture is not a picture of its current PDF, or its alt text names another person;
  5. any page still shows a retired phrase or person, or anything is not what scripts/refresh_samples.py would write;
  6. a tailored page has a number or a name-like word (tool, cert, acronym, place) its original lacks;
  7. a full sample can be opened or downloaded from the site (scripts/samples_are_pictures.py);
  8. one name is two people, or a resume shows a placeholder number;  9. the hero floats up and down again.

    py scripts/sample_facts_check.py   (exit 1 on any failure; without the private folder only 7 runs, and it says so)
"""
import html
import json
import re
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from private_samples import HERE, PRIV  # noqa: E402
from sample_terms import on_page  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
if not HERE:
    print("sample_facts_check: the private samples folder is not on this machine; only the pictures-only rule was checked")
    sys.exit(subprocess.run([sys.executable, str(ROOT / "scripts" / "samples_are_pictures.py")]).returncode)
FACTS = json.loads((PRIV / "sample_facts.json").read_text(encoding="utf-8"))
SRC = PRIV / FACTS["engine"]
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


SITE = "".join(f.read_text(encoding="utf-8", errors="replace") for f in ROOT.rglob("*.html") if "shots" not in f.parts)


def not_a_picture(pdf, *pics):
    """The site's pictures that are missing or not a (smaller) picture of this PDF."""
    import pypdfium2 as pdfium
    from PIL import Image, ImageChops
    d = pdfium.PdfDocument(str(pdf))
    page = d[0]
    img = page.render(scale=300 / 72).to_pil().convert("RGB")
    out = []
    for p in pics:
        used = p.relative_to(ROOT).as_posix() in SITE
        if p.exists() != used:
            out.append(p.name + (" (missing)" if used else " (no page shows it, so it must go)"))
        if not (p.exists() and used):
            continue
        q = Image.open(p).convert("RGB")
        same = (img.resize(q.size, Image.LANCZOS), page.render(scale=q.size[0] / page.get_width()).to_pil().convert("RGB").resize(q.size))
        if min(sum(ImageChops.difference(t, q).convert("L").histogram()[70:]) for t in same) > 0.003 * q.size[0] * q.size[1]:
            out.append(p.name)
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
        pdf = SRC / f"{s['pdfs'][-1]}.pdf"
        txt = pdf_text(pdf)
        if norm(after) not in txt:
            fails.append(f"{sid}: samples/{f}.pdf does not carry the after line word for word")
        if on_page(s["terms"], txt) != s["matched"]:
            fails.append(f"{sid}: matched {s['matched']} but samples/{f}.pdf has {on_page(s['terms'], txt)}")
        for bad in not_a_picture(pdf, ROOT / "samples" / f"{f}.webp", ROOT / "samples" / f"{f}-thumb.webp"):
            fails.append(f"{sid}: samples/{bad} is not a picture of the current {pdf.name}")

# 6. whole page: every number and every name-like word (capitalized mid-sentence, acronym, tool, cert) on a tailored
#    page must already be in the person's original resume (sample_originals.json). The original may say it
#    differently; the tailored page may not add it. 'may_rephrase' lists the original's own words for a tailored word.
ORIG = json.loads((PRIV / "sample_originals.json").read_text(encoding="utf-8"))
COMMON = set("""professional summary licenses certifications experience education core competencies present the a an and
in on of for with to by at from as is are was were it its this that their our
jan feb mar apr may jun jul aug sep sept oct nov dec""".split())


def orig_text(o):
    if o.get("raw"):
        return (PRIV / o["raw"]).read_text(encoding="utf-8")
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
    pdf = SRC / f"{o['id']}.pdf"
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
for script, what in (("refresh_samples.py", "sample pictures, texts or the hero"),):
    run = subprocess.run([sys.executable, str(ROOT / "scripts" / script), "--check"], cwd=ROOT, capture_output=True, text=True)
    if run.returncode:
        fails.append(f"{what} are stale, run scripts/{script}: {(run.stdout + run.stderr).strip()[-600:]}")

# every tailored page and every count, read back from the site pages themselves
by_pdf = {f: s for s in FACTS["samples"] for f in s["pdfs"]}
squash = lambda t: re.sub(r"[\s\u2022]+", "", norm(t))
seen_pics = seen_count = 0
IN, ROLE = (json.loads((SRC / f).read_text(encoding="utf-8")) for f in ("in.json", "role.json"))
NAMES = {e["id"]: e["name"] for e in IN + ROLE}
NAMES.update({f: NAMES[s["pdfs"][-1]] for s in FACTS["samples"] for f in s["pdfs"]})
for p in pages:
    if p.startswith(("builder/", "builder-app/", "extension/")) or not p.endswith(".html"):
        continue
    raw = (ROOT / p).read_text(encoding="utf-8", errors="replace")
    for m in re.finditer(r'<img[^>]*src="/?samples/((?:role/)?[a-z-]+?)(?:-thumb|-read)?\.webp[^>]*alt="([^"]+)"', raw):
        if m.group(1) in NAMES and NAMES[m.group(1)] not in html.unescape(m.group(2)):
            fails.append(f"{p}: the picture of {NAMES[m.group(1)]} is described as '{m.group(2)[:60]}'")
        seen_pics += 1
    live = re.sub(r"<template.*?</template>", "", raw, flags=re.S)
    for m in re.finditer(r"<figure.*?</figure>", live, re.S):
        for c in re.finditer(r"(\d+) of (\d+) posting terms", m.group(0)):
            f = next((k for k in by_pdf if re.search(r"samples/%s(?:-thumb)?\.webp" % k, m.group(0))), "junior-data-analyst")
            seen_count += 1
            if (int(c.group(1)), int(c.group(2))) != (len(by_pdf[f]["matched"]), len(by_pdf[f]["terms"])):
                fails.append(f"{p}: '{c.group(0)}' for {f}, true count {len(by_pdf[f]['matched'])} of {len(by_pdf[f]['terms'])}")
import docx  # noqa: E402
for e in IN + ROLE:
    pdf = SRC / f"{e['id']}.pdf"
    word = squash(" ".join(x.text for x in docx.Document(str(pdf.with_suffix(".docx"))).paragraphs).replace("\u2060", "").replace("\u00ad", ""))
    if squash(pdf_text(pdf)).replace("-", "") != word.replace("-", ""):
        fails.append(f"{pdf.name}: the Word file does not say the same words")
for e in ROLE:
    for bad in not_a_picture(SRC / f"{e['id']}.pdf", ROOT / "samples" / f"{e['id']}.webp", ROOT / "samples" / f"{e['id']}-thumb.webp", ROOT / "samples" / f"{e['id']}-read.webp"):
        fails.append(f"samples/role/{bad} is not a picture of its PDF")
for side, pdf, words_of in (("before", PRIV / "hero/before.pdf", PRIV / "original/junior-data-analyst.pdf"), ("after", PRIV / "hero/after.pdf", SRC / "junior-data-analyst.pdf")):
    if squash(pdf_text(pdf)).replace("-", "") != squash(pdf_text(words_of)).replace("-", ""):
        fails.append(f"the home hero's {side} page says other words than the {words_of.name} sample")
    for bad in not_a_picture(pdf, ROOT / "samples/hero" / f"{side}.webp", ROOT / "samples/hero" / f"{side}-sm.webp"):
        fails.append(f"samples/hero/{bad} is not a picture of {pdf.name}")
if not seen_pics or not seen_count:
    fails.append(f"found {seen_pics} sample pictures and {seen_count} term counts on the site, the check is not reading the pages")

# the hero's yellow marks lie on posting terms (placed in % of the paper box, or of the whole page inside .hy-pg)
box = re.search(r"\.hp-paper\{[^}]*width:calc\((\d+)\*[^}]*height:calc\((\d+)\*", idx)
scale = 1 if 'class="hy-pg"' in idx else int(box[2]) / int(box[1]) / (11 / 8.5)
import pypdfium2 as pdfium  # noqa: E402
d = pdfium.PdfDocument(str(PRIV / "hero/after.pdf"))
tp, (pw, ph) = d[0].get_textpage(), d[0].get_size()
hits = re.findall(r'class="hy-m" style="left:([\d.]+)%;top:([\d.]+)%;width:([\d.]+)%;height:([\d.]+)%', idx)
terms = next(s["matched"] for s in FACTS["samples"] if s["id"] == "junior-data-analyst")
for left, top, wide, high in (map(float, h) for h in hits):
    y = (top + high / 2) / 100 * scale * ph
    under = tp.get_text_bounded(left / 100 * pw, ph - y - 1, (left + wide) / 100 * pw, ph - y + 1).strip()
    if not any(t.lower() in under.lower() for t in terms) or len(under) > 24:
        fails.append(f"index.html: a yellow mark on the hero lies on '{under}', not on a posting term")
if len(hits) < 5:
    fails.append(f"index.html: {len(hits)} yellow marks on the hero")

# 6b. home, before and after lines: the person wrote the old line, ATSHack wrote the new one
rows = re.findall(r'<div class="lrow" [^>]*data-sample=.*?(?=<div class="lrow|</section>)', idx, re.S)
if not rows:
    fails.append("index.html: no before and after rows found, the check is not reading the page")
for r in rows:
    f = re.search(r'data-sample="([^"]+)"', r).group(1)
    first = next(NAMES[s["id"]] for s in FACTS["samples"] if s["role"] == html.unescape(f)).split()[0]
    said = re.findall(r'<span class="k"[^>]*>([^<]*) wrote</span>\s*<span class="(was|now)">', r)
    if sorted(said, key=lambda x: x[1], reverse=True) != [(first, "was"), ("ATSHack", "now")]:
        fails.append(f"index.html: the {f} row says {said}; expected {first} wrote the old line and ATSHack the new one")

# 7. pictures only
run = subprocess.run([sys.executable, str(ROOT / "scripts" / "samples_are_pictures.py")], capture_output=True, text=True, encoding="utf-8")
if run.returncode:
    fails += [x[5:] for x in run.stdout.splitlines() if x.startswith("FAIL ")]

# 7b. no sample picture is cut off by its frame (all pages: py scripts/sample_frame_check.py)
run = subprocess.run([sys.executable, str(ROOT / "scripts" / "sample_frame_check.py"), "index.html", "library/index.html", "resume-examples/index.html", "how-it-works.html",
                      "trades-resume.html"], capture_output=True, text=True, encoding="utf-8")
if run.returncode:
    fails += [x[5:] for x in run.stdout.splitlines() if x.startswith("FAIL ")] or ["sample_frame_check.py did not run: " + run.stderr.strip()[-200:]]

# 8. one name is one person, and no resume shows a placeholder number (PMP #000000, Local 000)
people = {}
for e in IN + ROLE:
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
print(f"sample_facts_check: {len(FACTS['samples'])} samples, {seen_pics} pictures, {seen_count} term counts, {len(fails)} failures")
sys.exit(1 if fails else 0)
