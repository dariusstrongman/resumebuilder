"""Put a new set of engine resumes on every page that shows a sample, as pictures. One command:

    py scripts/refresh_samples.py [engine-1229]           write everything, then run sample_facts_check.py
    py scripts/refresh_samples.py [engine-1229] --check   write nothing; exit 1 if any file would change

The full files (what the engine returned: <id>.pdf, <id>.docx, in.json, role.json; the originals; sample_facts.json) live in the private
folder outside this repo (scripts/private_samples.py), because everything in the repo is served on the website. Nothing here edits a
resume. From those files it writes:
  - samples/<id>.webp (840 px, twice its largest size on a page) and -thumb.webp; samples/role/ the same for the guides' examples
  - samples/hero/before and after (.webp, -sm.webp) and the yellow marks: the home hero is the HERO_ID sample. Only when both new
    pages fit the hero's paper box, which shows the top 89% of a page; else the pair on the site stays as it is and this says so
  - names, headlines, alt texts, marks and "N of M posting terms" on every card (rule: scripts/sample_terms.py)
  - the after lines on home: the bullet that carries the same facts as the before line (sample_facts.json)
  - the reading-size crop and the inbox preview on the home page
  - the example's own text on each role and field guide (<!--sample-text-->), which search engines read
  - ?v=<engine folder date> on every sample picture; samples_are_pictures.py takes off anything that opens a full sample
Then, if the check names words it does not know, a person reads the new line against the old one and lists them under
"rephrase" (or in sample_originals.json under "may_rephrase"), or the sample does not ship.
"""
import hashlib
import html
import json
import re

import subprocess
import sys
from io import BytesIO
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from private_samples import PRIV  # noqa: E402
from samples_are_pictures import H, W, clean as pictures_only  # noqa: E402
from sample_terms import on_page, term_re  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
SAMPLES = ROOT / "samples"
FACTS_FILE = PRIV / "sample_facts.json"
DRAWN = PRIV / "drawn.json"  # which PDF each picture was drawn from
PICTURES = "b"  # goes up when the pictures change but the engine files do not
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


def pictures(pdf, sizes):
    """{suffix: webp bytes}, one per (suffix, width)."""
    import pypdfium2 as pdfium
    from PIL import Image
    d = pdfium.PdfDocument(str(pdf))
    img = d[0].render(scale=300 / 72).to_pil().convert("RGB")
    d.close()
    out = {}
    for suffix, w in sizes:
        b = BytesIO()
        img.resize((w, round(img.height * w / img.width)), Image.LANCZOS).save(b, format="WEBP", quality=88, method=6)
        out[suffix] = b.getvalue()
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


def text_ends(pdf):
    """Where the last line of a one-page PDF ends, 0..1 of the page."""
    _, boxes, _, high = pdf_chars(pdf)
    return max((high - y0) / high for x0, y0, x1, y1 in boxes if x1 > x0 and y1 > y0)


def hero_shows():
    """How much of the page the home hero's paper box shows, 0..1, from its own style."""
    box = re.search(r"\.hp-paper\{[^}]*width:calc\((\d+)\*[^}]*height:calc\((\d+)\*", (ROOT / "index.html").read_text(encoding="utf-8"))
    return int(box[2]) / int(box[1]) / (11 / 8.5)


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
    ids = "|".join(sorted(by_id, key=len, reverse=True))
    if page.endswith(".html"):
        doc = role_page(page, pictures_only(doc), roles)

    def card(m):
        f = m.group(0)
        i = re.search(r'samples/(%s)(?:-thumb)?\.webp' % ids, f)
        if not i:
            return f
        r = by_id[i.group(1)]
        f = re.sub(r"\d+ of \d+ posting terms on the page", f"{r.count()} posting terms on the page", f)
        f = re.sub(r'data-sample-name="[^"]*"', f'data-sample-name="{attr(r.name)}"', f)
        long = "card__marks" in f
        f = re.sub(r'alt="Resume page: [^"]*"', 'alt="Resume page: %s"' % attr(r.label() if long else f"{r.name}, {r.role}"), f)
        return re.sub(r'(<span class="card__marks"[^>]*>).*?(</span>)', lambda k: k.group(1) + r.marks + k.group(2), f, flags=re.S)
    doc = re.sub(r'<figure class="(?:card|thumb)".*?</figure>', card, doc, flags=re.S)
    doc = re.sub(r'(<img src="/samples/(%s)\.webp[^>]*alt=")One-page resume: [^"]*"' % ids,
                 lambda m: f'{m.group(1)}One-page resume: {attr(by_id[m.group(2)].name)}, {attr(by_id[m.group(2)].headline)}"', doc)

    def row(m):
        r = next((x for x in by_id.values() if f'data-sample="{attr(x.role)}"' in m.group(0)), None)
        if not r:
            return m.group(0)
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
        h = 1
        if HERO_NEW[0]:
            doc, h = re.subn(r'(?:<span class="hy-pg">)?(?:<i class="hy-m"[^>]*></i>)+(?:</span>)?', lambda _: f'<span class="hy-pg">{by_id[HERO_ID].hero_marks}</span>', doc)
        if (n, k, j, v, h) != (1, 1, 1, 2, 1):
            sys.exit(f"index.html: crop {n}, inbox {k}, inbox label {j}, attachments {v}, hero marks {h}; expected 1 1 1 2 1")
    if HERO_NEW[0]:
        doc = re.sub(r"(samples/hero/[\w-]+\.webp)(?:\?v=\w+)?", rf"\1?v={ver}", doc)
    return re.sub(r"(samples/(?:%s)(?:-thumb)?\.webp)(?:\?v=\w+)?(?![\w-])" % ids, rf"\1?v={ver}", doc)


def sample_text(r):
    """The example's words as page text, for search engines and for people who cannot see the picture."""
    o = [f'<p class="gb-lab">{esc(r.name)} is made up. {esc(r.headline)}.</p>']
    open_list = False
    for row in r.rows:
        if open_list and row[0] != "li":
            o.append("</ul>")
            open_list = False
        if row[0] == "h":
            o.append(f'<p class="gb-sh-h">{esc(row[1].title().replace("And", "and"))}</p>')
        elif row[0] == "entry":
            left, _, org = row[1].partition(" | ")
            o.append(f'<div class="gb-sh-row"><b>{esc(left)}</b> <span>{esc(row[3])}</span></div>' + (f'<p class="gb-sh-co">{esc(org.replace(" | ", ", "))}</p>' if org else ""))
        elif row[0] == "li":
            if not open_list:
                o.append('<ul class="gb-sh-ul">')
                open_list = True
            o.append(f"<li>{esc(row[1])}</li>")
        elif row[0] == "skill":
            o.append(f'<p class="gb-sh-p">{f"<b>{esc(row[1])}</b> " if row[1] else ""}{esc(row[2])}</p>')
        else:
            o.append(f'<p class="gb-sh-p">{esc(row[1])}</p>')
    return (f'<!--sample-text--><h2 id="sample-text">{esc(r.name)}\u2019s {esc(r.guide)} resume, in words</h2><div class="box gb-sheet">' + "".join(o) + ("</ul>" if open_list else "")
            + "</div><!--/sample-text-->")


READ = 1280  # shown at most 640 px wide


def told(r):
    """The picture in one or two sentences: who, and the jobs. Not the whole resume."""
    jobs, at = [], ""
    for row in r.rows:
        at = row[1] if row[0] == "h" else at
        if row[0] == "entry" and at == "PROFESSIONAL EXPERIENCE":
            jobs.append(row[1].split(" | ")[0] + (f", {row[3]}" if row[3] else ""))
    return f"Sample resume of {r.name}, a made-up person: {r.headline}. Jobs: " + "; ".join(jobs) + "."


def role_page(page, doc, roles):
    """The example on a role or field guide (picture and words), and its small picture on the examples page."""
    for own, r in roles.items():
        if own != page:
            continue
        doc, n = re.subn(r'<figure class="pimg"><img src="/samples/%s\.webp.*?</figure>' % re.escape(r.id), lambda _: (
            f'<figure class="pimg"><img src="/samples/{r.id}.webp" width="{W}" height="{H}" fetchpriority="high" decoding="sync" '
            f'alt="One-page resume: {attr(r.name)}, {attr(r.headline)}"><figcaption class="pimg__tag">Sample resume</figcaption></figure>'), doc, flags=re.S)
        if r.picture_only:  # the job pages of 12-30: the example is a picture at reading size in the text, and nowhere as words
            doc, n = re.subn(r'<figure class="pimg pimg--read"><img src="/samples/%s-read\.webp.*?</figure>' % re.escape(r.id), lambda _: (
                f'<figure class="pimg pimg--read"><img src="/samples/{r.id}-read.webp" width="{READ}" height="{round(READ * 11 / 8.5)}" loading="lazy" decoding="async" '
                f'alt="{attr(told(r))}"><figcaption class="pimg__tag">Sample resume</figcaption></figure>'), doc, flags=re.S)
        if n != 1:
            sys.exit(f"{page}: {n} example pictures, expected 1")
        doc = re.sub(r"<!--sample-text-->.*?<!--/sample-text-->", "", doc, flags=re.S)
        if r.picture_only:
            continue
        at = doc.index("<details", doc.index("<article"))
        heads = [m.start() for m in re.finditer(r'(?:<p class="kicker">[^<]*</p>\s*)?<h2', doc) if doc.index("<article") < m.start() < at]
        doc = doc[:heads[-1]] + sample_text(r) + doc[heads[-1]:]
    return re.sub(r"(/samples/role/[\w-]+\.webp)(?:\?v=\w+)?", r"\1?v=" + VER[0], doc)


VER = [""]
HERO_NEW = [False]


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    check = "--check" in sys.argv
    facts_doc = json.loads(FACTS_FILE.read_text(encoding="utf-8"))
    src = (PRIV / (args[0] if args else facts_doc["engine"])).resolve()
    ver = VER[0] = src.name.rsplit("-", 1)[-1] + PICTURES
    stale = []

    def put(path, data):
        if path.exists() and path.read_bytes() == data:
            return False
        stale.append(path.name if path.is_relative_to(PRIV) else path.relative_to(ROOT).as_posix())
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
    facts_doc["engine"] = src.name
    put(FACTS_FILE, (json.dumps(facts_doc, indent=2, ensure_ascii=False) + "\n").encode())

    drawn = json.loads(DRAWN.read_text(encoding="utf-8")) if DRAWN.exists() else {}

    site = "".join((ROOT / f).read_text(encoding="utf-8", errors="replace") for f in site_files())

    def shown(name):
        return f"samples/{name}" in site

    def draw(name, pdf, sizes):  # pictures are slow: drawn again only for a new PDF or size
        key = hashlib.sha256(pdf.read_bytes()).hexdigest()[:16] + str(sizes)
        if drawn.get(name) == key and all((SAMPLES / f"{name}{x}").exists() for x, _ in sizes):
            return
        if check:
            stale.append(f"samples/{name}")
            return
        for ext, data in pictures(pdf, sizes).items():
            put(SAMPLES / f"{name}{ext}", data)
        drawn[name] = key

    for i, r in by_id.items():
        draw(i, r.pdf, [("-thumb.webp", 640)] + ([(".webp", W)] if shown(i + ".webp") else []))  # no file that no page shows
    roles = {}
    for entry in json.loads((src / "role.json").read_text(encoding="utf-8")):
        r = roles[entry["page"]] = Resume(src, {**entry, "job": entry["role"], "terms": []})
        r.picture_only = entry.get("words_on_page", False)
        r.guide = re.sub(r" \(.*\)$", "", entry["role"])
        draw(r.id, r.pdf, [(x, w) for x, w in ((".webp", W), ("-thumb.webp", 240), ("-read.webp", READ)) if shown(r.id + x)])
    hero = by_id[HERO_ID]
    hero.hero_marks = hero_marks(hero)
    pair, room = {"before": PRIV / "original" / f"{HERO_ID}.pdf", "after": hero.pdf}, hero_shows() - .01
    ends = {side: text_ends(pdf) for side, pdf in pair.items()}
    HERO_NEW[0] = all(e <= room for e in ends.values())
    if HERO_NEW[0]:
        for side, pdf in pair.items():
            draw(f"hero/{side}", pdf, [(".webp", 1166), ("-sm.webp", 760)])
            if not check:
                (PRIV / "hero" / f"{side}.pdf").write_bytes(pdf.read_bytes())  # what the hero shows; the checks read it
    else:
        print("hero pictures kept: " + ", ".join(f"the new {k} page ends at {e:.1%}" for k, e in ends.items() if e > room) + f", the hero shows {room:.1%}")
    for f in sorted(SAMPLES.rglob("*.webp")):  # a picture no page shows does not stay on the site
        if not shown(f.relative_to(SAMPLES).as_posix()):
            stale.append(f.relative_to(ROOT).as_posix() + " (unused)")
            if not check:
                f.unlink()
    if not check:
        DRAWN.write_text(json.dumps(drawn, indent=1), encoding="utf-8")
    for f in site_files():
        raw = (ROOT / f).read_bytes()
        if b"samples/" not in raw and not any(esc(o).encode() in raw for o in old_after.values()):
            continue
        new = rewrite(f, raw.decode("utf-8"), by_id, old_after, facts, ver, roles).encode("utf-8")
        if new.count(b"\n") < raw.count(b"\n") * .8:  # a page that loses its line breaks loses its scripts (// comments)
            sys.exit(f"{f}: would go from {raw.count(b'\n')} to {new.count(b'\n')} lines; stopped")
        put(ROOT / f, new)
    if check:
        print("\n".join("STALE " + s for s in stale) or "samples: every page and file is current")
        sys.exit(1 if stale else 0)
    print(f"{len(stale)} files written", flush=True)
    sys.exit(subprocess.run([sys.executable, str(ROOT / "scripts" / "sample_facts_check.py")]).returncode)


if __name__ == "__main__":
    main()
