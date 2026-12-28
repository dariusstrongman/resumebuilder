"""Put a new set of engine resumes on every page that shows a sample. One command:

    py scripts/refresh_samples.py samples/engine-1228           write everything, then run sample_facts_check.py
    py scripts/refresh_samples.py samples/engine-1228 --check   write nothing; exit 1 if any file would change

The folder holds what the engine returned, untouched: <id>.pdf, <id>.docx, and in.json (the resume and job text that
were sent, plus the posting terms). Nothing here edits a resume. From those files it writes:
  - samples/<id>.pdf, .docx (byte copies), .png (150 dpi), .webp (lossless), -thumb.webp; ALIAS ids get the same files
  - every <template id="doc-<id>"> on every page, from the Word file, and proves its text equals the PDF's text
  - names, headlines, alt texts, marks and "N of M posting terms" on every card (rule: scripts/sample_terms.py)
  - the after lines: the bullet on the new page that carries the same facts as the before line (sample_facts.json)
  - the reading-size crop and the inbox preview on the home page
  - ?v=<folder date> on every sample file link, and on the pop-ups' PDF and Word links
Then, if the check names words it does not know, a person reads the new line against the old one and lists them under
"rephrase" (or in sample_originals.json under "may_rephrase"), or the sample does not ship.
"""
import html
import json
import re

import subprocess
import sys
from io import BytesIO
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from sample_terms import on_page, term_re  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
SAMPLES = ROOT / "samples"
FACTS_FILE = ROOT / "scripts" / "sample_facts.json"
ALIAS = {"registered-nurse-med-surg-ec": ["registered-nurse-med-surg"]}  # one nurse, one resume, two file names
CROP_ID, CROP_BULLETS = "instructional-coordinator", 4
INBOX_ID = "junior-data-analyst"
SEP = '<i class="sep">|\u00a0</i>'
esc = lambda t: html.escape(t, quote=False)
attr = lambda t: html.escape(t, quote=True).replace("&#x27;", "'")


def clean(t):
    return re.sub(r"\s+", " ", t.replace("\u2060", "").replace("\u00a0", " ").replace("\ufffe", "-").replace("\u00ad", "")).strip()


def squash(t):
    """Text with no white space, bullets or line-break hyphens: equal means the same words in the same order."""
    return re.sub(r"[\s\u2022]+", "", clean(t))


def pdf_chars(pdf):
    """(page text with one character per PDF character, boxes in % of the page)."""
    import pypdfium2 as pdfium
    import pypdfium2.raw as raw
    d = pdfium.PdfDocument(str(pdf))
    if len(d) != 1:
        sys.exit(f"{pdf}: {len(d)} pages, the samples are one page each")
    pg = d[0]
    tp = pg.get_textpage()
    W, H = pg.get_size()
    n = raw.FPDFText_CountChars(tp.raw)
    text = "".join(chr(raw.FPDFText_GetUnicode(tp.raw, i) or 32) for i in range(n)).replace("\ufffe", "-").replace("\x02", "-")
    boxes = [tp.get_charbox(i) for i in range(n)]
    d.close()
    return text, boxes, W, H


def marks_for(pdf, terms):
    text, boxes, W, H = pdf_chars(pdf)
    out, taken = [], set()
    for t in sorted(terms, key=len, reverse=True):
        for m in term_re(t).finditer(text):
            if taken & set(range(*m.span())):
                continue
            taken |= set(range(*m.span()))
            lines = []
            for k in range(*m.span()):
                x0, y0, x1, y1 = boxes[k]
                if x1 <= x0 or text[k].isspace():
                    continue
                if not lines or x0 < lines[-1][2] - 2:
                    lines.append([x0, y0, x1, y1])
                ln = lines[-1]
                ln[:] = [min(ln[0], x0), min(ln[1], y0), max(ln[2], x1), max(ln[3], y1)]
            for x0, y0, x1, y1 in lines:
                out.append(f'<i style="left:{x0 / W * 100:.2f}%;top:{(H - y1) / H * 100 - .25:.2f}%;'
                           f'width:{(x1 - x0) / W * 100:.2f}%;height:{(y1 - y0) / H * 100 + .5:.2f}%"></i>')
    return "".join(out)


class Resume:
    def __init__(self, src, entry):
        import docx
        self.id, self.src = entry["id"], src
        self.name = entry["name"]
        self.posting_title = entry["job"].strip().splitlines()[0].strip()
        self.terms = entry["terms"]
        self.pdf = src / f"{self.id}.pdf"
        text = pdf_chars(self.pdf)[0]
        self.text = clean(text)
        self.matched = on_page(self.terms, self.text)
        self.rows = []  # (kind, ...) in page order
        paras = [p for p in docx.Document(str(src / f"{self.id}.docx")).paragraphs if clean(p.text)]
        self.head = [clean(p.text) for p in paras[:3]]
        for p in paras[3:]:
            t, style = p.text, p.style.name
            if style.startswith("Heading"):
                self.rows.append(("h", clean(t)))
            elif t.startswith("\u2022"):
                self.rows.append(("li", clean(t[1:])))
            elif style == "ATSHack Entry":
                left, _, date = t.partition("\t")
                bold = "".join(r.text for r in p.runs[:1]) if p.runs and p.runs[0].bold else ""
                self.rows.append(("entry", clean(left), clean(bold), clean(date)))
            elif "\t" in t:
                label, _, items = t.partition("\t")
                self.rows.append(("skill", clean(label), clean(items)))
            else:
                self.rows.append(("p", clean(t)))
        self.bullets = [r[1] for r in self.rows if r[0] == "li"]
        for glue in (True, False):
            got = squash(html.unescape(re.sub(r"<[^>]+>", " ", self.body(glue))))
            if got != squash(text):
                at = next((i for i, (a, b) in enumerate(zip(got, squash(text))) if a != b), min(len(got), len(squash(text))))
                sys.exit(f"{self.id}: page text differs from the PDF at ...{got[max(0, at - 40):at + 40]}... vs ...{squash(text)[max(0, at - 40):at + 40]}...")

    @property
    def headline(self):
        """The upper-case headline in title case, for alt text: each word as the page itself writes it (LETRS, FEMA)."""
        page = " ".join(r[k] for r in self.rows if r[0] != "h" for k in range(1, len(r)))

        def cased(w):
            hits = re.findall(r"(?<![\w-])" + re.escape(w) + r"(?![\w-])", page, re.I)
            w = max(hits, key=lambda h: sum(c.isupper() for c in h)) if hits else w.capitalize()
            return w if w in ("and", "of", "in", "the", "for") else w[0].upper() + w[1:]
        return " ".join(cased(w) for w in self.head[1].split(" "))

    def ink(self, t, glue):
        """Escaped text with the counted terms marked, number ranges kept whole and separators glued."""
        spans = []
        for term in sorted(self.matched, key=len, reverse=True):
            for m in term_re(term).finditer(t):
                if all(m.end() <= a or m.start() >= b for a, b, _ in spans):
                    spans.append((m.start(), m.end(), "mark"))
        for pat, kind in ((r" \| ", "sep"), (r"(?<![\w-])\d+-\d+(?![\w-])", "nb")):
            for m in re.finditer(pat, t):
                if all(m.end() <= a or m.start() >= b for a, b, _ in spans):
                    spans.append((m.start(), m.end(), kind))
        out, at = "", 0
        for a, b, kind in sorted(spans):
            out += esc(t[at:a])
            at = b
            if kind == "mark":
                out += f"<mark>{esc(t[a:b])}</mark>"
            elif kind == "nb":
                out += f'<span class="nb">{t[a:b]}</span>'
            else:
                out += " " + (SEP if glue else "|\u00a0")
        return out + esc(t[at:])

    def body(self, glue, stop_after_bullets=None):
        name, headline, contact = self.head
        o = (f'<div class="doc__top"><p class="doc__n">{esc(name)}</p><p class="doc__h">{self.top(headline, glue)}</p>'
             f'<p class="doc__c">{self.top(contact, glue)}</p></div>')
        in_list, n = False, 0
        for r in self.rows:
            if in_list and r[0] != "li":
                o, in_list = o + "</ul>", False
            if r[0] == "h":
                o += f"<h5>{esc(r[1])}</h5>"
            elif r[0] == "p":
                o += f"<p>{self.ink(r[1], glue)}</p>"
            elif r[0] == "skill":
                o += ('<p class="doc__k" style="display:grid;grid-template-columns:minmax(0,30%) minmax(0,1fr);column-gap:14px">'
                      f'<span style="color:var(--dm)">{self.ink(r[1], glue)}</span> <span>{self.ink(r[2], glue)}</span></p>')
            elif r[0] == "entry":
                _, left, bold, date = r
                if not bold:
                    o += f'<p class="doc__w" style="font-style:normal">{self.ink(left, glue)}</p>'
                else:
                    # the first separator stays outside the span: the pop-up hides a separator with nothing before it
                    rest = left[len(bold):].removeprefix(" | ")
                    rest = (" " + (SEP if glue else "|\u00a0") + '<span style="font-weight:400;font-size:inherit;white-space:normal;color:var(--dm)">'
                            + self.ink(rest, glue) + "</span>") if rest else ""
                    o += f'<p class="doc__r"><b>{self.ink(bold, glue)}{rest}</b>' + (f" <span>{esc(date)}</span>" if date else "") + "</p>"
            else:
                if not in_list:
                    o, in_list = o + "<ul>", True
                o += f"<li>{self.ink(r[1], glue)}</li>"
                n += 1
                if stop_after_bullets and n == stop_after_bullets:
                    break
        return o + ("</ul>" if in_list else "")

    @staticmethod
    def top(t, glue):
        return (" " + (SEP if glue else "<i>|</i> ")).join(esc(x) for x in t.split(" | "))

    def label(self):
        a = "an" if self.posting_title[0] in "AEIOU" else "a"
        return f"{self.name}, {self.headline}, tailored to {a} {self.posting_title} posting"

    def count(self):
        return f"{len(self.matched)} of {len(self.terms)}"


def pictures(pdf):
    import pypdfium2 as pdfium
    d = pdfium.PdfDocument(str(pdf))
    img = d[0].render(scale=150 / 72).to_pil().convert("RGB")
    d.close()
    out = {}
    for ext, opts in ((".png", dict(format="PNG", optimize=True)), (".webp", dict(format="WEBP", lossless=True, quality=100, method=6))):
        b = BytesIO()
        img.save(b, **opts)
        out[ext] = b.getvalue()
    th = img.copy()
    th.thumbnail((640, 828))
    b = BytesIO()
    th.save(b, format="WEBP", quality=85, method=6)
    out["-thumb.webp"] = b.getvalue()
    return out


def closest(before, bullets):
    """The new page's bullet that shares the most with the before line; a shared number weighs three words."""
    def bag(t):
        t = re.sub(r"(\d),(\d{3})", r"\1\2", t.lower())
        t = re.sub(r"(\d+)k\b", r"\g<1>000", t)
        return {w[:5] if w[0].isalpha() else w for w in re.findall(r"[a-z]{3,}|\d+(?:\.\d+)?", t)}
    b = bag(before)
    return max(bullets, key=lambda x: sum(3 if w[0].isdigit() else 1 for w in b & bag(x)) / (4 + len(bag(x))) ** .5)


def site_files():
    ls = subprocess.run(["git", "ls-files", "*.html", "*.js"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split()
    return [f for f in ls if not f.startswith(("builder/assets/", "scripts/", "samples/", "shots/"))]


def rewrite(page, doc, by_id, old_after, facts, ver):
    ids = "|".join(sorted(by_id, key=len, reverse=True))

    def template(m):
        r = by_id[m.group(1)]
        return (f'<template id="doc-{m.group(1)}" data-title="{attr(r.name)}, {attr(r.role)}"><div class="doc " data-proof="doc" data-real="sample" '
                f'data-real-src="/samples/{m.group(1)}.pdf" aria-label="Resume: {attr(r.label())}">{r.body(page == "index.html")}</div></template>')
    doc = re.sub(r'<template id="doc-(%s)"[^>]*>.*?</template>' % ids, template, doc, flags=re.S)

    def card(m):
        f = m.group(0)
        i = re.search(r'data-enlarge="(%s)"' % ids, f)
        if not i:
            return f
        r = by_id[i.group(1)]
        f = re.sub(r"\d+ of \d+ posting terms on the page", f"{r.count()} posting terms on the page", f)
        f = re.sub(r'data-sample-name="[^"]*"', f'data-sample-name="{attr(r.name)}"', f)
        f = re.sub(r'aria-label="Open the sample PDF for [^"]*"', f'aria-label="Open the sample PDF for {attr(r.name)}, {attr(r.role)}"', f)
        long = "card__marks" in f
        f = re.sub(r'alt="Resume page: [^"]*"', 'alt="Resume page: %s"' % attr(r.label() if long else f"{r.name}, {r.role}"), f)
        return re.sub(r'(<span class="card__marks"[^>]*>).*?(</span>)', lambda k: k.group(1) + r.marks + k.group(2), f, flags=re.S)
    doc = re.sub(r'<figure class="(?:card|thumb)".*?</figure>', card, doc, flags=re.S)
    doc = re.sub(r'(<img src="/samples/(%s)\.webp[^>]*alt=")One-page resume: [^"]*"' % ids,
                 lambda m: f'{m.group(1)}One-page resume: {attr(by_id[m.group(2)].name)}, {attr(by_id[m.group(2)].headline)}"', doc)

    def row(m):
        i = re.search(r"samples/(%s)\.pdf" % ids, m.group(0))
        if not i:
            return m.group(0)
        r = by_id[i.group(1)]
        after = facts[r.id]["after"]
        term = html.unescape(re.search(r"<mark>(.*?)</mark>", m.group(0)).group(1))
        term = next(t for t in [term] + r.matched if t in r.matched and term_re(t).search(after))
        k = term_re(term).search(after)
        now = f"{esc(after[:k.start()])}<mark>{esc(k.group(0))}</mark>{esc(after[k.end():])}"
        t = re.sub(r"<mark>.*?</mark>", lambda _: f"<mark>{esc(term)}</mark>", m.group(0), count=1)
        return re.sub(r'<span class="now">.*?</span>', lambda _: f'<span class="now">{now}</span>', t, flags=re.S)
    doc = re.sub(r'<div class="lrow" [^>]*data-sample=.*?(?=<div class="lrow)', row, doc, flags=re.S)
    for i, old in old_after.items():
        if page.endswith(".html"):
            doc = doc.replace(esc(old), esc(facts[i]["after"]))

    if page == "index.html":
        c, b = by_id[CROP_ID], by_id[INBOX_ID]
        doc, n = re.subn(r'(<div class="doc crop__doc"[^>]*>).*?(</div><figcaption>)',
                         lambda m: m.group(1) + re.sub("</?mark>", "", c.body(True, CROP_BULLETS)) + m.group(2), doc, flags=re.S)
        items = "".join(f"<li>{esc(t)}</li>" for t in b.matched)
        doc, k = re.subn(r'(<span class="step-preview__match">)[^<]*(</span>\s*<ul class="step-preview__terms">).*?(\s*</ul>)',
                         lambda m: f"{m.group(1)}{b.count()}{m.group(2)}{items}{m.group(3)}", doc, flags=re.S)
        doc, j = re.subn(r"with \d+ of \d+ posting terms matched in the sample", f"with {b.count()} posting terms matched in the sample", doc)
        doc, v = re.subn(r"const V='\?v=\w+'", f"const V='?v={ver}'", doc)
        if (n, k, j, v) != (1, 1, 1, 1):
            sys.exit(f"index.html: crop {n}, inbox {k}, inbox label {j}, pop-up version {v}; each must be found once")
    doc = re.sub(r"(href='/samples/'\+id\+'\.(?:pdf|docx))(?:\?v=\w+)?'", rf"\1?v={ver}'", doc)
    return re.sub(r"(samples/(?:%s)(?:-thumb)?\.(?:webp|png|pdf|docx))(?:\?v=\w+)?(?![\w-])" % ids, rf"\1?v={ver}", doc)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    check = "--check" in sys.argv
    facts_doc = json.loads(FACTS_FILE.read_text(encoding="utf-8"))
    src = (ROOT / (args[0] if args else facts_doc["engine"])).resolve()
    ver = src.name.rsplit("-", 1)[-1]
    stale = []

    def put(path, data):
        if path.exists() and path.read_bytes() == data:
            return
        stale.append(path.relative_to(ROOT).as_posix())
        if not check:
            path.write_bytes(data)

    facts = {i: s for s in facts_doc["samples"] for i in [s["id"]] + s["pdfs"]}
    by_id, old_after = {}, {}
    for entry in json.loads((src / "in.json").read_text(encoding="utf-8")):
        r = Resume(src, entry)
        s = facts[r.id]
        r.role = s["role"]
        r.marks = marks_for(r.pdf, r.matched)
        after = closest(s["before"], r.bullets)
        if after != s["after"]:
            old_after[r.id] = s["after"]
            facts_doc["retired"].append(s["after"])
        s.update(after=after, terms=r.terms, matched=r.matched)
        by_id.update({i: r for i in [r.id] + ALIAS.get(r.id, [])})
        print(f"{r.id}: {r.count()} terms; not on the page: {', '.join(t for t in r.terms if t not in r.matched) or 'none'}")
    if set(by_id) != {f for s in facts_doc["samples"] for f in s["pdfs"]}:
        sys.exit("in.json and sample_facts.json do not hold the same samples")
    facts_doc["engine"] = src.relative_to(ROOT).as_posix()
    put(FACTS_FILE, (json.dumps(facts_doc, indent=2, ensure_ascii=False) + "\n").encode())

    for i, r in by_id.items():
        for ext in (".pdf", ".docx"):
            put(SAMPLES / f"{i}{ext}", (src / f"{r.id}{ext}").read_bytes())
        if not check:  # the check compares pictures by their pixels, not their bytes
            for ext, data in pictures(r.pdf).items():
                put(SAMPLES / f"{i}{ext}", data)
    for f in site_files():
        raw = (ROOT / f).read_bytes()
        if b"samples/" not in raw and not any(esc(o).encode() in raw for o in old_after.values()):
            continue
        put(ROOT / f, rewrite(f, raw.decode("utf-8"), by_id, old_after, facts, ver).encode("utf-8"))
    if check:
        print("\n".join("STALE " + s for s in stale) or "samples: every page and file is current")
        sys.exit(1 if stale else 0)
    print(f"{len(stale)} files written", flush=True)
    sys.exit(subprocess.run([sys.executable, str(ROOT / "scripts" / "sample_facts_check.py")]).returncode)


if __name__ == "__main__":
    main()
