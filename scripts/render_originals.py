"""Render the sample people's ORIGINAL resumes (scripts/sample_originals.json), the plain files they started from.

    py scripts/render_originals.py      -> <private folder>/original/<id>.pdf, .docx, .png (150 dpi), -thumb.webp
                                           and prints nothing else; the HTML copies come from html_for(o) (used by
                                           scripts/refresh_samples.py to write samples/reader/<id>.txt)

Deliberately ordinary: Times New Roman 11 pt, left-aligned name, an objective, duty-style bullets, one skills line.
Needs reportlab, python-docx, pypdfium2, Pillow (Windows fonts).
"""
import html
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from private_samples import PRIV  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
OUT = PRIV / "original"
DATA = json.loads((PRIV / "sample_originals.json").read_text(encoding="utf-8"))


def raw_blocks(o):
    """A sample whose original is a pasted, messy file ("raw": the .txt that was sent): [(kind, text)] in page order."""
    heads = {"Objective": "hs", "Education": "hc", "Work Experience": "hw", "Skills": "hc plain"}
    out = []
    for i, t in enumerate(x.strip() for x in (PRIV / o["raw"]).read_text(encoding="utf-8").splitlines() if x.strip()):
        if i < 3:
            kind = ("title", "name", "contact")[i]
        elif t in heads:
            kind = heads[t]
        elif re.search(r"20\d\d\)?$", t) and len(t) < 140 and not t.startswith("Cert"):
            kind = "job i" if "Tutor" in t else "job"
        else:
            kind = "p"
        out.append((kind, t + ":" if "plain" in kind else t))
    return out


def render_raw_pdf(o, path):
    from reportlab.lib.pagesizes import letter
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.platypus import Paragraph, SimpleDocTemplate
    for n, f in (("T", "times.ttf"), ("TB", "timesbd.ttf"), ("TI", "timesi.ttf"), ("C", "calibri.ttf"), ("CB", "calibrib.ttf")):
        pdfmetrics.registerFont(TTFont(n, str(Path(r"C:\Windows\Fonts") / f)))
    S = lambda font, size, lead, **k: ParagraphStyle("x", fontName=font, fontSize=size, leading=lead, **k)
    look = {"title": S("TB", 19, 23, alignment=1), "name": S("T", 15, 18, alignment=1), "contact": S("C", 11, 14, alignment=1, spaceAfter=6),
            "hs": S("TB", 14, 17, spaceBefore=5), "hc": S("CB", 13, 16, spaceBefore=7), "hw": S("TB", 15, 19, spaceBefore=8, alignment=1),
            "hc plain": S("CB", 13, 16, spaceBefore=6), "job": S("TB", 11.6, 14, spaceBefore=4), "job i": S("TI", 11.6, 14, spaceBefore=4),
            "p": S("T", 11.6, 13.6, alignment=4, spaceAfter=7)}
    flow = [Paragraph(f"<u>{html.escape(t)}</u>" if k in ("title", "hs", "hc", "hw") else html.escape(t), look[k]) for k, t in raw_blocks(o)]
    SimpleDocTemplate(str(path), pagesize=letter, leftMargin=50, rightMargin=62, topMargin=34, bottomMargin=30,
                      title=o["name"] + " resume", invariant=1).build(flow)


def render_raw_docx(o, path):
    from docx import Document
    from docx.enum.text import WD_ALIGN_PARAGRAPH as A
    from docx.shared import Pt
    d = Document()
    for s in d.sections:
        s.left_margin, s.right_margin, s.top_margin, s.bottom_margin = Pt(50), Pt(62), Pt(34), Pt(30)
    size = {"title": 19, "name": 15, "contact": 11, "hs": 14, "hc": 13, "hc plain": 13, "hw": 15}
    for k, t in raw_blocks(o):
        p = d.add_paragraph()
        r = p.add_run(t)
        r.font.size = Pt(size.get(k, 11.6))
        r.font.name = "Calibri" if k in ("contact", "hc", "hc plain") else "Times New Roman"
        r.bold, r.italic, r.underline = k not in ("name", "contact", "p", "job i"), k == "job i", k in ("title", "hs", "hc", "hw")
        p.alignment = A.CENTER if k in ("title", "name", "contact", "hw") else A.JUSTIFY if k == "p" else A.LEFT
        p.paragraph_format.space_before = Pt(5 if k[0] in "hj" else 0)
        p.paragraph_format.space_after = Pt(6 if k in ("p", "contact") else 0)
        p.paragraph_format.line_spacing = 1.0
    d.save(str(path))


def render_pdf(o, path):
    if o.get("raw"):
        return render_raw_pdf(o, path)
    from reportlab.lib.pagesizes import letter
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.pdfgen import canvas
    F = Path(r"C:\Windows\Fonts")
    pdfmetrics.registerFont(TTFont("Tm", str(F / "times.ttf")))
    pdfmetrics.registerFont(TTFont("TmB", str(F / "timesbd.ttf")))
    W, H = letter
    M = 0.75 * 72
    size, lead = 11, 13.4
    c = canvas.Canvas(str(path), pagesize=letter)
    c.setTitle(o["name"] + " resume")
    y = [H - M - 4]

    def wrap(text, font, width):
        out, cur = [], ""
        for w in text.split():
            t = (cur + " " + w).strip()
            if pdfmetrics.stringWidth(t, font, size) <= width:
                cur = t
            else:
                out.append(cur); cur = w
        if cur:
            out.append(cur)
        return out

    def line(t, font="Tm", x=M, right=False, sz=size):
        c.setFont(font, sz)
        (c.drawRightString if right else c.drawString)(W - M if right else x, y[0], t)

    line(o["name"], "TmB", sz=16); y[0] -= 16
    line(o["contact"].replace("  ·  ", " | ")); y[0] -= lead + 6

    def head(t):
        y[0] -= 4
        line(t.upper(), "TmB"); y[0] -= 3
        c.setLineWidth(0.7); c.line(M, y[0], W - M, y[0]); y[0] -= lead

    head("Objective")
    for ln in wrap(o["objective"], "Tm", W - 2 * M):
        line(ln); y[0] -= lead
    for sec in o["sections"]:
        y[0] -= 4
        head(sec["h"])
        for k, j in enumerate(sec.get("jobs", [])):
            if k:
                y[0] -= 4
            line(j["t"], "TmB"); line(j["d"], "Tm", right=True); y[0] -= lead
            line(j["e"]); y[0] -= lead
            for b in j["b"]:
                for i, ln in enumerate(wrap(b, "Tm", W - 2 * M - 14)):
                    if i == 0:
                        line("-", "Tm", x=M + 2)
                    line(ln, x=M + 14); y[0] -= lead
        for ln0 in sec.get("lines", []):
            for ln in wrap(ln0, "Tm", W - 2 * M):
                line(ln); y[0] -= lead
    if y[0] < M - 6:
        print(f"WARN {o['id']}: overflows the page by {M - y[0]:.0f} pt", file=sys.stderr)
    c.showPage(); c.save()


def render_docx(o, path):
    if o.get("raw"):
        return render_raw_docx(o, path)
    from docx import Document
    from docx.shared import Pt, Inches
    d = Document()
    for s in d.sections:
        s.left_margin = s.right_margin = s.top_margin = s.bottom_margin = Inches(0.75)
    st = d.styles["Normal"]; st.font.name = "Times New Roman"; st.font.size = Pt(11)

    def para(t, bold=False, size=11):
        p = d.add_paragraph(); r = p.add_run(t); r.bold = bold; r.font.size = Pt(size)
        p.paragraph_format.space_after = Pt(2)
        return p
    para(o["name"], True, 16); para(o["contact"].replace("  ·  ", " | "))
    para("OBJECTIVE", True); para(o["objective"])
    for sec in o["sections"]:
        para(sec["h"].upper(), True)
        for j in sec.get("jobs", []):
            para(f'{j["t"]}\t{j["d"]}', True); para(j["e"])
            for b in j["b"]:
                p = para("- " + b); p.paragraph_format.left_indent = Inches(0.2)
        for ln in sec.get("lines", []):
            para(ln)
    d.save(str(path))


def raster(pdf, png, thumb):
    import pypdfium2 as pdfium
    doc = pdfium.PdfDocument(str(pdf))
    img = doc[0].render(scale=150 / 72).to_pil().convert("RGB")
    img.save(png, optimize=True)
    t = img.copy(); t.thumbnail((640, 828)); t.save(thumb, quality=88)
    doc.close()


SEP = ' <i class="sep">|\u00a0</i>'  # glued to the next item: a separator can never end a line


def html_for(o, terms=()):
    """HTML copy of an original. `terms` (the posting terms) are marked where the original already has them."""
    import re as _re
    e = html.escape
    pat = _re.compile("|".join(r"(?<![A-Za-z])%s(?![A-Za-z])" % _re.escape(e(t)) for t in sorted(terms, key=len, reverse=True)), _re.I) if terms else None

    def m(t):
        t = e(t)
        return pat.sub(lambda x: f"<mark>{x.group(0)}</mark>", t) if pat else t
    if o.get("raw"):
        rows = "".join(f'<p class="{" ".join("r-" + x for x in k.split()) if k != "job i" else "r-job r-job--i"}">{m(t)}</p>' for k, t in raw_blocks(o))
        return f'<div class="odoc odoc--raw" aria-label="Original resume: {e(o["name"])}, as pasted in">{rows}</div>'
    out = [f'<div class="odoc" aria-label="Original resume: {e(o["name"])}, as pasted in">',
           f'<p class="odoc__n">{e(o["name"])}</p><p class="odoc__c">{SEP.join(e(x) for x in o["contact"].split("  ·  "))}</p>',
           f'<h6>Objective</h6><p>{m(o["objective"])}</p>']
    for sec in o["sections"]:
        out.append(f'<h6>{e(sec["h"])}</h6>')
        for j in sec.get("jobs", []):
            out.append(f'<p class="odoc__r"><b>{m(j["t"])}</b><span>{e(j["d"])}</span></p><p class="odoc__w">{m(j["e"])}</p><ul>'
                       + "".join(f"<li>{m(b)}</li>" for b in j["b"]) + "</ul>")
        for ln in sec.get("lines", []):
            out.append(f"<p>{m(ln)}</p>")
    out.append("</div>")
    return "".join(out)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for o in DATA["samples"]:
        i = o["id"]
        render_pdf(o, OUT / f"{i}.pdf"); render_docx(o, OUT / f"{i}.docx")
        raster(OUT / f"{i}.pdf", OUT / f"{i}.png", OUT / f"{i}-thumb.webp")
    print("rendered", len(DATA["samples"]), "originals to", OUT)
