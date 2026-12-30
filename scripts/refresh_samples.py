"""Put a new set of engine resumes on every page that shows a sample. One command:

    py scripts/refresh_samples.py samples/engine-1228           write everything, then run sample_facts_check.py
    py scripts/refresh_samples.py samples/engine-1228 --check   write nothing; exit 1 if any file would change

The folder holds what the engine returned, untouched: <id>.pdf, <id>.docx, and in.json (the resume and job text that
were sent, plus the posting terms). Nothing here edits a resume. From those files it writes:
  - samples/<id>.pdf, .docx (byte copies), .png (150 dpi), .webp (lossless), -thumb.webp; ALIAS ids get the same files
  - samples/reader/<id>.txt, both pages of the pop-up (Original from sample_originals.json, Tailored from the Word file),
    and proves the tailored text equals the PDF's text; every page opens them with assets/sample-reader.js
  - samples/hero/: the home hero is the HERO_ID sample, the same person and files, its pictures and its marks
  - the 17 example resumes of the role and field guides (role.json, made-up people, ids role/<name>): the same files, pop-up
    and links as the samples, without an Original page, because nothing was tailored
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
from render_originals import DATA as ORIGINALS, html_for  # noqa: E402
from sample_terms import on_page, term_re  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
SAMPLES = ROOT / "samples"
FACTS_FILE = ROOT / "scripts" / "sample_facts.json"
ALIAS = {"registered-nurse-med-surg-ec": ["registered-nurse-med-surg"]}  # one nurse, one resume, two file names
CROP_ID, CROP_BULLETS = "instructional-coordinator", 4
INBOX_ID = HERO_ID = "junior-data-analyst"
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
            elif next((r[1] for r in reversed(self.rows) if r[0] == "h"), "").startswith("SKILLS"):
                self.rows.append(("skill", "", clean(t)))  # a second licence: no label, under the first one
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
                old = re.match(r"((?:Earlier|Additional) experience:)( )([^,]+)", r[1])  # the engine prints the label and the first title bold
                o += (f"<p><b>{old[1]}</b> <b>{esc(old[3])}</b>{self.ink(r[1][old.end():], glue)}</p>" if old else f"<p>{self.ink(r[1], glue)}</p>")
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

    def plain(self):
        """The pop-up: the page as the PDF prints it, without the yellow term marks."""
        return re.sub("</?mark>", "", self.body(True))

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


def hero_pictures(pdf):
    import pypdfium2 as pdfium
    from PIL import Image
    d = pdfium.PdfDocument(str(pdf))
    img = d[0].render(scale=150 / 72).to_pil().convert("RGB")
    d.close()
    out = {}
    for ext, im, opts in ((".webp", img, dict(lossless=True, quality=100, method=6)),
                          ("-sm.webp", img.resize((760, round(img.height * 760 / img.width)), Image.LANCZOS), dict(quality=84, method=6))):
        b = BytesIO()
        im.save(b, format="WEBP", **opts)
        out[ext] = b.getvalue()
    return out


def hero_marks(r, below=26.5):
    """One mark per counted term, its first place in the jobs (under the summary), so the hero is not a wall of yellow."""
    out = []
    for t in r.matched:
        for left, top, width, height in re.findall(r"left:([\d.]+)%;top:([\d.]+)%;width:([\d.]+)%;height:([\d.]+)%", marks_for(r.pdf, [t])):
            if float(top) > below:
                out.append((float(top), float(left), f'<i class="hy-m" style="left:{left}%;top:{top}%;width:{width}%;height:{height}%"></i>'))
                break
    return "".join(x[2] for x in sorted(out))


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


def rewrite(page, doc, by_id, old_after, facts, ver, roles):
    doc = role_page(doc, roles)
    ids = "|".join(sorted(by_id, key=len, reverse=True))
    # one pop-up for the whole site: a page carries no copy of a resume and no pop-up of its own
    if "data-enlarge=" in doc and page.endswith(".html"):
        doc = re.sub(r'<dialog class="dlg" id="doc-dlg".*?</dialog>', "", doc, flags=re.S)
        doc = re.sub(r'<template id="(?:doc|orig)-[^"]*"[^>]*>.*?</template>', "", doc, flags=re.S).replace("<!--orig-templates--><!--/orig-templates-->", "")
        doc = re.sub(r"\(\(\)=>\{const d=document\.getElementById\('doc-dlg'\).*?if\(back\)back\.focus\(\)\}\)\}\)\(\);?\n?", "", doc, flags=re.S)
        doc = re.sub(r"<script>\s*</script>", "", doc)
        tag = f'<script src="/assets/sample-reader.js?v={ver}" defer></script>'
        doc, n = re.subn(r'<script src="/assets/sample-reader\.js[^>]*></script>', tag, doc)
        if not n:
            doc = doc.replace("</head>", tag + "\n</head>", 1)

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
        first = r.name.split()[0]
        t = re.sub(r'(<span class="k"[^>]*>)[^<]*(\u2019s posting</span>)', lambda k: k.group(1) + first + k.group(2), t)
        t = re.sub(r'(<span class="k"[^>]*>)[^<]*( wrote</span>\s*<span class="(was|now)">)',  # the person wrote the old line, we wrote the new one
                   lambda k: k.group(1) + (first if k.group(3) == "was" else "ATSHack") + k.group(2), t)
        t = re.sub(r'<span class="was">.*?</span>', lambda _: f'<span class="was">{esc(facts[r.id]["before"])}</span>', t, flags=re.S)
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
        first = re.sub(r"[^A-Za-z]+", "-", b.name.split(",")[0]).strip("-")
        doc, v = re.subn(r"(<span class=\"step-preview__attachment\">)[^<]*(\.(?:pdf|docx)</span>)", rf"\g<1>{first}-Resume\2", doc)
        doc = re.sub(r"(Your tailored resume is ready\. )[^\u2019]*(\u2019s PDF)", rf"\g<1>{b.name}\2", doc)
        # the marks are placed in % of the whole page, so they sit in a box of the page's shape: the hero shows only its top
        doc, h = re.subn(r'(?:<span class="hy-pg">)?(?:<i class="hy-m"[^>]*></i>)+(?:</span>)?', lambda _: f'<span class="hy-pg">{by_id[HERO_ID].hero_marks}</span>', doc)
        doc = re.sub(r'<figure class="crop">', '<figure class="crop rdr">', doc)
        doc = re.sub(r"(/assets/sample-reader\.css)(?:\?v=\w+)?", rf"\1?v={ver}", doc)
        if (n, k, j, v, h) != (1, 1, 1, 2, 1):
            sys.exit(f"index.html: crop {n}, inbox {k}, inbox label {j}, attachments {v}, hero marks {h}; expected 1 1 1 2 1")
    doc = re.sub(r"(samples/hero/[\w-]+\.(?:webp|pdf|docx))(?:\?v=\w+)?", rf"\1?v={ver}", doc)
    return re.sub(r"(samples/(?:%s)(?:-thumb)?\.(?:webp|png|pdf|docx))(?:\?v=\w+)?(?![\w-])" % ids, rf"\1?v={ver}", doc)


def role_page(doc, roles):
    """The example on a role or field guide, and its small picture on the examples page, from the same files."""
    def fig(r):
        return (f'<figure class="pimg"><img src="/samples/{r.id}.webp" srcset="/samples/{r.id}-thumb.webp 639w, /samples/{r.id}.webp 1275w" '
                f'sizes="(max-width:640px) 90vw, 420px" width="1275" height="1650" fetchpriority="high" decoding="sync" alt="One-page resume: {attr(r.name)}, '
                f'{attr(r.headline)}"><figcaption><button type="button" class="pimg__more" data-enlarge="{r.id}" aria-haspopup="dialog">Read the whole page '
                f'<span aria-hidden="true">\u2192</span></button></figcaption></figure>')
    for page, r in roles.items():
        doc = doc.replace(f"/samples/role/{Path(page).stem if '/' not in page else 'resume-examples-' + Path(page).stem}-thumb.webp", f"/samples/{r.id}-thumb.webp")
        doc = re.sub(r'<figure class="pimg vrz-img">(?:(?!</figure>).)*?/samples/role/%s\.png.*?</figure>\s*<dialog class="dlg" id="rz-dlg".*?</dialog>'
                     % re.escape(Path(page).stem if "/" not in page else "resume-examples-" + Path(page).stem), lambda _: fig(r), doc, flags=re.S)
        doc = re.sub(r'<figure class="pimg"><img src="/samples/%s\.webp.*?</figure>' % re.escape(r.id), lambda _: fig(r), doc, flags=re.S)
    doc = re.sub(r"\(\(\)=>\{const d=document\.getElementById\('rz-dlg'\).*?if\(back\)back\.focus\(\)\}\)\}\)\(\);?", "", doc, flags=re.S)
    return re.sub(r"(/samples/role/[\w-]+\.(?:webp|png|pdf|docx))(?:\?v=\w+)?", r"\1?v=" + VER[0], doc)


VER = [""]


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    check = "--check" in sys.argv
    facts_doc = json.loads(FACTS_FILE.read_text(encoding="utf-8"))
    src = (ROOT / (args[0] if args else facts_doc["engine"])).resolve()
    ver = VER[0] = src.name.rsplit("-", 1)[-1]
    stale = []

    def put(path, data):
        if path.exists() and path.read_bytes() == data:
            return False
        stale.append(path.relative_to(ROOT).as_posix())
        if not check:
            path.parent.mkdir(exist_ok=True, parents=True)
            path.write_bytes(data)
        return True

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
        fresh = put(SAMPLES / f"{i}.pdf", r.pdf.read_bytes())
        put(SAMPLES / f"{i}.docx", (src / f"{r.id}.docx").read_bytes())
        if not check and (fresh or not (SAMPLES / f"{i}-thumb.webp").exists()):  # pictures are slow; redrawn only for a new PDF. the check compares pictures by their pixels, not their bytes
            for ext, data in pictures(r.pdf).items():
                put(SAMPLES / f"{i}{ext}", data)
    roles = {}
    for entry in json.loads((src / "role.json").read_text(encoding="utf-8")):
        r = roles[entry["page"]] = Resume(src, {**entry, "job": entry["role"], "terms": []})
        fresh = put(SAMPLES / f"{r.id}.pdf", r.pdf.read_bytes())
        put(SAMPLES / f"{r.id}.docx", (src / f"{r.id}.docx").read_bytes())
        if not check and (fresh or not (SAMPLES / f"{r.id}-thumb.webp").exists()):
            for ext, data in pictures(r.pdf).items():
                if ext != ".png":
                    put(SAMPLES / f"{r.id}{ext}", data)
        put(SAMPLES / "reader" / f"{r.id}.txt", (
            f'<div data-of="after" data-name="{attr(r.name)}" data-role=""><div class="doc" data-real-src="/samples/{r.id}.pdf" '
            f'aria-label="Resume: {attr(r.name)}, {attr(r.headline)}">{r.plain()}</div></div>\n').encode())
    originals = {o["id"]: o for o in ORIGINALS["samples"]}
    for i, r in by_id.items():
        o = originals[r.id]
        put(SAMPLES / "reader" / f"{i}.txt", (
            f'<div data-of="before" data-name="{attr(r.name)}" data-role="{attr(r.role)}">{html_for(o)}</div>'
            f'<div data-of="after" data-name="{attr(r.name)}" data-role="{attr(r.role)}"><div class="doc" data-real-src="/samples/{i}.pdf" '
            f'aria-label="Resume: {attr(r.label())}">{r.plain()}</div></div>\n').encode())
        for ext in (".pdf", ".docx", ".png", "-thumb.webp"):
            if i != r.id:
                put(SAMPLES / "original" / f"{i}{ext}", (SAMPLES / "original" / f"{r.id}{ext}").read_bytes())
    hero = by_id[HERO_ID]
    hero.hero_marks = hero_marks(hero)
    for side, pdf in (("before", SAMPLES / "original" / f"{HERO_ID}.pdf"), ("after", hero.pdf)):
        if put(SAMPLES / "hero" / f"{side}.pdf", pdf.read_bytes()) and not check:
            for ext, data in hero_pictures(pdf).items():
                put(SAMPLES / "hero" / f"{side}{ext}", data)
    put(SAMPLES / "hero" / "after.docx", (src / f"{HERO_ID}.docx").read_bytes())
    for f in site_files():
        raw = (ROOT / f).read_bytes()
        if b"samples/" not in raw and not any(esc(o).encode() in raw for o in old_after.values()):
            continue
        put(ROOT / f, rewrite(f, raw.decode("utf-8"), by_id, old_after, facts, ver, roles).encode("utf-8"))
    if check:
        print("\n".join("STALE " + s for s in stale) or "samples: every page and file is current")
        sys.exit(1 if stale else 0)
    print(f"{len(stale)} files written", flush=True)
    sys.exit(subprocess.run([sys.executable, str(ROOT / "scripts" / "sample_facts_check.py")]).returncode)


if __name__ == "__main__":
    main()
