"""Step 1. Lay every invented resume out in every format.

  python 1_make_files.py OUT        writes OUT/docx, OUT/word-pdf, OUT/browser-pdf and OUT/scan

Word files are built with python-docx. The "PDF from the Word file" is that same file saved as PDF by LibreOffice.
The browser PDF is a web page with the same words, printed by Chromium. The scan is the one-column PDF turned into a
slightly tilted, slightly noisy 200 dpi picture.
"""
import html, io, random, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from pathlib import Path

import pypdfium2
from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.text import WD_BREAK, WD_TAB_ALIGNMENT
from docx.opc.constants import RELATIONSHIP_TYPE as RT
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor
from PIL import Image, ImageDraw, ImageFilter

from people import LAYOUTS, PEOPLE, dates, headings

NAVY = RGBColor(0x0B, 0x1F, 0x3A)
LEVEL = {"Beginner": 1, "Intermediate": 2, "Certified": 3, "Advanced": 3, "Fluent": 4, "Expert": 4, "Native": 4}
CONTACT = ("city", "phone", "email", "web")


def link_of(p, k):
    return {"city": "https://maps.example/?q=" + p["city"].replace(" ", "+"), "phone": "tel:" + p["phone"].replace(" ", ""),
            "email": "mailto:" + p["email"], "web": "https://" + p["web"]}[k]


# ---------- small pictures, drawn here so there is no icon license to follow ----------
def png(im):
    b = io.BytesIO()
    im.save(b, "PNG", optimize=True)
    b.seek(0)
    return b


def icon(k):
    im = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    d, c = ImageDraw.Draw(im), (11, 31, 58, 255)
    if k == "city":
        d.ellipse((14, 4, 50, 40), outline=c, width=7); d.polygon([(18, 34), (46, 34), (32, 60)], fill=c)
    elif k == "phone":
        d.rounded_rectangle((17, 4, 47, 60), 7, outline=c, width=6); d.line((28, 51, 36, 51), fill=c, width=5)
    elif k == "email":
        d.rectangle((5, 14, 59, 50), outline=c, width=6); d.line((6, 16, 32, 36, 58, 16), fill=c, width=6)
    else:
        d.ellipse((5, 5, 59, 59), outline=c, width=6); d.line((32, 6, 32, 58), fill=c, width=5); d.line((6, 32, 58, 32), fill=c, width=5)
    return png(im)


def bar(level):
    im = Image.new("RGB", (240, 20), (221, 227, 236))
    ImageDraw.Draw(im).rectangle((0, 0, 60 * LEVEL[level] - 1, 19), fill=(11, 31, 58))
    return png(im)


# ---------- Word ----------
def style(run, size=None, bold=None, color=None):
    if size: run.font.size = Pt(size)
    if bold is not None: run.bold = bold
    if color is not None: run.font.color.rgb = color
    return run


def para(box, text="", size=None, bold=None, color=None, after=2, before=0, style_name=None):
    p = box.add_paragraph(style=style_name) if style_name else box.add_paragraph()
    p.paragraph_format.space_after, p.paragraph_format.space_before = Pt(after), Pt(before)
    if text: style(p.add_run(text), size, bold, color)
    return p


def hyper(p, url, child):
    h = OxmlElement("w:hyperlink")
    h.set(qn("r:id"), p.part.relate_to(url, RT.HYPERLINK, is_external=True))
    p._p.append(h); h.append(child)


class Word:
    def __init__(self, person, layout):
        self.p, self.layout, self.h = person, layout, headings(layout)
        d = self.d = Document()
        st = d.styles["Normal"]
        st.font.name, st.font.size = person["font"], Pt(10.5)
        st.element.rPr.rFonts.set(qn("w:eastAsia"), person["font"]); st.element.rPr.rFonts.set(qn("w:cs"), person["font"])
        s = d.sections[0]
        s.page_width, s.page_height = Inches(8.5), Inches(11)
        s.left_margin = s.right_margin = Inches(0.8); s.top_margin = s.bottom_margin = Inches(0.7)
        d.core_properties.author, d.core_properties.title = "Invented person", "Resume format test"

    def head(self, box, key):
        para(box, self.h[key], 11.5, True, NAVY, after=3, before=8)

    def contact(self, box, one_line=True):
        icons = self.layout in ("icons", "icon-links")
        p = para(box, after=4)
        for i, k in enumerate(CONTACT):
            if i and one_line: p.add_run("   " if icons else " | ")
            elif i: p = para(box, after=2)
            if icons:
                r = p.add_run(); r.add_picture(icon(k), height=Pt(10))
                if self.layout == "icon-links":
                    hyper(p, link_of(self.p, k), r._r); continue
                p.add_run(" ")
            p.add_run(self.p[k])

    def top(self, box, contact=True):
        para(box, self.p["name"], 20, True, NAVY, after=0); para(box, self.p["head"], 12, after=2)
        if contact: self.contact(box)

    def summary(self, box): self.head(box, "summary"); para(box, self.p["summary"])

    def job(self, box, j, stacked, with_date=True):
        width = Inches(6.9)
        p = para(box, j[0], bold=True, after=0, before=4)
        if with_date and stacked: para(box, dates(self.p, j), after=0)
        elif with_date:
            p.paragraph_format.tab_stops.add_tab_stop(width, WD_TAB_ALIGNMENT.RIGHT); p.add_run("\t" + dates(self.p, j))
        para(box, f"{j[1]}, {j[2]}", after=1)
        for b in j[5]: para(box, b, after=1, style_name=self.d.styles["List Bullet"])

    def jobs(self, box):
        self.head(box, "jobs")
        for j in self.p["jobs"]: self.job(box, j, self.layout != "dates-right")

    def edu(self, box, stacked=False):
        self.head(box, "edu")
        for e in self.p["edu"]:
            if stacked: [para(box, x, after=0) for x in e]
            else: para(box, ", ".join(e))

    def lic(self, box):
        self.head(box, "lic")
        for x in self.p["lic"]: para(box, x, after=1)

    def skills(self, box, stacked=False):
        self.head(box, "skills")
        if self.layout == "skill-bars":
            for n, lv in self.p["skills"]:
                p = para(box, n + "\t", after=1)
                p.paragraph_format.tab_stops.add_tab_stop(Inches(2.2)); p.add_run().add_picture(bar(lv), width=Inches(1.6))
        elif stacked: [para(box, f"{n} ({lv})", after=1) for n, lv in self.p["skills"]]
        else: para(box, ", ".join(f"{n} ({lv})" for n, lv in self.p["skills"]))

    def build(self):
        d, L = self.d, self.layout
        if L == "two-columns": self.two()
        elif L == "table": self.table()
        elif L == "text-boxes": self.boxes()
        elif L == "header-footer":
            s = d.sections[0]; hd, ft = s.header, s.footer
            for x in (hd, ft): x.is_linked_to_previous = False
            q = hd.paragraphs[0]; style(q.add_run(self.p["name"]), 20, True, NAVY)
            para(hd, self.p["head"], 12); para(hd, f'{self.p["phone"]} | {self.p["email"]}')
            ft.paragraphs[0].add_run(f'{self.p["city"]} | {self.p["web"]}')
            self.rest()
        else: self.top(d); self.rest()
        return d

    def rest(self):
        d = self.d
        self.summary(d); self.jobs(d); self.edu(d); self.lic(d); self.skills(d)

    def two(self):
        d = self.d
        self.top(d, contact=False)
        s = d.add_section(WD_SECTION.CONTINUOUS)
        c = s._sectPr.find(qn("w:cols"))
        if c is None: c = OxmlElement("w:cols"); s._sectPr.append(c)
        for k, v in (("w:num", "2"), ("w:equalWidth", "0"), ("w:space", "360")): c.set(qn(k), v)
        for w, sp in (("3000", "360"), ("6576", None)):
            e = OxmlElement("w:col"); e.set(qn("w:w"), w)
            if sp: e.set(qn("w:space"), sp)
            c.append(e)
        self.contact(d, one_line=False); self.edu(d, True); self.lic(d); self.skills(d, True)
        d.paragraphs[-1].add_run().add_break(WD_BREAK.COLUMN)
        self.summary(d); self.jobs(d)

    def table(self):
        d = self.d
        self.top(d, contact=False)
        t = d.add_table(rows=0, cols=2); t.autofit = False
        W = (Inches(1.9), Inches(5.0))

        def row(left, right, merge=False):
            cells = t.add_row().cells
            for c, w in zip(cells, W): c.width = w
            for c, f in zip(cells, (left, right)):
                first = c.paragraphs[0]
                if f: f(c); first._p.getparent().remove(first._p)
        for a, b in (("city", "phone"), ("email", "web")): row(lambda c: para(c, self.p[a]), lambda c: para(c, self.p[b]))
        row(lambda c: self.head(c, "summary"), lambda c: para(c, self.p["summary"], before=8))
        row(lambda c: self.head(c, "jobs"), None)
        for j in self.p["jobs"]: row(lambda c: para(c, dates(self.p, j), before=4), lambda c: self.job(c, j, True, False))
        row(lambda c: self.head(c, "edu"), lambda c: [para(c, ", ".join(e), before=8) for e in self.p["edu"]])
        row(lambda c: self.head(c, "lic"), lambda c: [para(c, x, before=0 if i else 8, after=1) for i, x in enumerate(self.p["lic"])])
        row(lambda c: self.head(c, "skills"), lambda c: para(c, ", ".join(f"{n} ({lv})" for n, lv in self.p["skills"]), before=8))

    def boxes(self):
        d = self.d
        first = para(d, self.p["name"], 20, True, NAVY, after=0)
        para(d, self.p["head"], 12)
        self.summary(d); self.jobs(d); self.edu(d, True)

        def fill(fn):
            tmp = Document(); tmp.styles["Normal"].font.name = self.p["font"]
            fn(tmp)
            return "".join(x._p.xml.split("?>")[-1] for x in tmp.paragraphs)
        side = [(lambda b: self.contact(b, False), 0.0, 1.05), (lambda b: (self.lic(b), self.skills(b, True)), 1.3, 3.9)]
        for n, (fn, top, height) in enumerate(side):
            first._p.append(parse_xml(textbox(n + 1, fill(fn), top, height)))


def textbox(n, inner, top, height, width=2.2, left=4.7):
    """A Word text box the way Word itself saves one: the modern shape plus the old VML copy for old programs."""
    e = lambda x: int(x * 914400)
    ns = ('xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" '
          'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" '
          'xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape" xmlns:v="urn:schemas-microsoft-com:vml"')
    return f'''<w:r {ns}><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing><wp:anchor distT="0" distB="0" distL="114300" distR="0" simplePos="0" relativeHeight="{n}" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="0">
<wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="margin"><wp:posOffset>{e(left)}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="margin"><wp:posOffset>{e(top)}</wp:posOffset></wp:positionV>
<wp:extent cx="{e(width)}" cy="{e(height)}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapSquare wrapText="bothSides"/><wp:docPr id="{n}" name="Text Box {n}"/><wp:cNvGraphicFramePr/>
<a:graphic><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"><wps:wsp><wps:cNvSpPr txBox="1"/><wps:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="{e(width)}" cy="{e(height)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="EEF2F8"/></a:solidFill></wps:spPr>
<wps:txbx><w:txbxContent>{inner}</w:txbxContent></wps:txbx><wps:bodyPr lIns="91440" tIns="45720" rIns="91440" bIns="45720"/></wps:wsp></a:graphicData></a:graphic></wp:anchor></w:drawing></mc:Choice>
<mc:Fallback><w:pict><v:shape id="tb{n}" style="position:absolute;margin-left:{left*72:.0f}pt;margin-top:{top*72:.0f}pt;width:{width*72:.0f}pt;height:{height*72:.0f}pt" fillcolor="#EEF2F8"><v:textbox><w:txbxContent>{inner}</w:txbxContent></v:textbox></v:shape></w:pict></mc:Fallback></mc:AlternateContent></w:r>'''


# ---------- browser ----------
X = html.escape
SVG = {"city": '<circle cx="8" cy="6" r="4"/><path d="M5 9l3 6 3-6"/>', "phone": '<rect x="4" y="1" width="8" height="14" rx="2"/><path d="M7 12h2"/>',
       "email": '<rect x="1" y="3" width="14" height="10"/><path d="M1 4l7 5 7-5"/>', "web": '<circle cx="8" cy="8" r="7"/><path d="M8 1v14M1 8h14"/>'}


def page(p, L):
    h = headings(L)
    ic = lambda k: f'<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="#0B1F3A" stroke-width="1.6">{SVG[k]}</svg>'
    H = lambda k: f"<h2>{X(h[k])}</h2>"
    if L == "icons": con = '<p class="c">' + "".join(f"<span>{ic(k)} {X(p[k])}</span>" for k in CONTACT) + "</p>"
    elif L == "icon-links": con = '<p class="c">' + "".join(f'<a href="{X(link_of(p, k))}">{ic(k)}</a>' for k in CONTACT) + "</p>"
    else: con = "<p>" + " | ".join(X(p[k]) for k in CONTACT) + "</p>"
    stack = "".join(f"<p>{X(p[k])}</p>" for k in CONTACT)
    top = f'<h1>{X(p["name"])}</h1><p class="hd">{X(p["head"])}</p>'
    ul = lambda j: "<ul>" + "".join(f"<li>{X(b)}</li>" for b in j[5]) + "</ul>"
    summ = H("summary") + f'<p>{X(p["summary"])}</p>'
    jobs = H("jobs") + "".join(f'<div class="j"><div class="r"><b>{X(j[0])}</b><span>{X(dates(p, j))}</span></div><p>{X(j[1])}, {X(j[2])}</p>{ul(j)}</div>' for j in p["jobs"])
    edu = H("edu") + "".join(f"<p>{X(', '.join(e))}</p>" for e in p["edu"])
    lic = H("lic") + "".join(f"<p>{X(x)}</p>" for x in p["lic"])
    if L == "skill-bars": sk = H("skills") + "".join(f'<div class="s"><span>{X(n)}</span><i><u style="width:{25*LEVEL[v]}%"></u></i></div>' for n, v in p["skills"])
    else: sk = H("skills") + "<p>" + X(", ".join(f"{n} ({v})" for n, v in p["skills"])) + "</p>"
    sks = H("skills") + "".join(f"<p>{X(n)} ({X(v)})</p>" for n, v in p["skills"])
    if L == "two-columns": body = f'{top}<div class="g"><div>{stack}{edu}{lic}{sks}</div><div>{summ}{jobs}</div></div>'
    elif L == "text-boxes": body = f'<div class="m">{top}{summ}{jobs}{edu}</div><div class="b" style="top:0">{stack}</div><div class="b" style="top:1.35in">{lic}{sks}</div>'
    elif L == "table":
        tr = lambda a, b: f"<tr><td>{a}</td><td>{b}</td></tr>"
        body = top + "<table>" + tr(X(p["city"]), X(p["phone"])) + tr(X(p["email"]), X(p["web"])) + tr(H("summary"), X(p["summary"])) + tr(H("jobs"), "")
        body += "".join(tr(X(dates(p, j)), f"<b>{X(j[0])}</b><p>{X(j[1])}, {X(j[2])}</p>{ul(j)}") for j in p["jobs"])
        body += tr(H("edu"), "<br>".join(X(", ".join(e)) for e in p["edu"])) + tr(H("lic"), "<br>".join(map(X, p["lic"]))) + tr(H("skills"), X(", ".join(f"{n} ({v})" for n, v in p["skills"]))) + "</table>"
    elif L == "header-footer": body = summ + jobs + edu + lic + sk
    else: body = top + con + summ + jobs + edu + lic + sk
    css = f'''*{{box-sizing:border-box}}body{{margin:0;position:relative;font:10.5pt/1.3 "{p["font"]}";color:#111}}h1{{font-size:20pt;line-height:1.15;margin:0;color:#0B1F3A}}h2{{font-size:11.5pt;margin:9pt 0 3pt;color:#0B1F3A}}p{{margin:0 0 2pt}}.hd{{font-size:12pt}}
ul{{margin:1pt 0 2pt;padding-left:16pt}}.j{{margin-top:4pt}}.r span{{display:block}}.right .r{{display:flex;justify-content:space-between;gap:14pt}}.right .r span{{flex:none}}.c>*{{margin-right:12pt}}.c svg{{vertical-align:-2px}}
.g{{display:grid;grid-template-columns:2.1in 1fr;gap:.25in}}.m{{margin-right:2.4in}}.b{{position:absolute;right:0;width:2.2in;background:#EEF2F8;padding:6pt 7pt}}
table{{border-collapse:collapse;width:100%}}td{{vertical-align:top;padding:3pt 6pt 3pt 0}}td:first-child{{width:1.9in}}td h2{{margin:0;font-size:10.5pt;line-height:1.3}}.s{{display:flex;align-items:center;margin-bottom:2pt}}.s span{{width:2.2in}}.s i{{width:1.6in;height:8pt;background:#DDE3EC}}.s u{{display:block;height:8pt;background:#0B1F3A}}'''
    return f'<!doctype html><html lang="en"><meta charset="utf-8"><title>Resume format test</title><style>{css}</style><body class="{"right" if L == "dates-right" else ""}">{body}</body></html>'


def print_all(items):
    """One browser prints a list of (person, layout, path)."""
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        import os
        exe = os.environ.get("CHROMIUM")
        b = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
        pg = b.new_page()
        for p, L, out in items:
            pg.set_content(page(p, L), wait_until="load")
            o = dict(path=str(out), format="Letter", print_background=True, margin=dict(top="0.7in", bottom="0.7in", left="0.8in", right="0.8in"))
            if L == "header-footer":
                f = f'font:10.5pt \'{p["font"]}\';margin:0 0.8in;width:100%'
                o.update(display_header_footer=True, margin=dict(top="1.35in", bottom="0.8in", left="0.8in", right="0.8in"),
                         header_template=f'<div style="{f}"><b style="font-size:20pt">{X(p["name"])}</b><br>{X(p["head"])}<br>{X(p["phone"])} | {X(p["email"])}</div>',
                         footer_template=f'<div style="{f}">{X(p["city"])} | {X(p["web"])}</div>')
            pg.pdf(**o)
        v = b.version
        b.close()
    return v


def to_pdf(chunk, out):
    with tempfile.TemporaryDirectory() as prof:
        subprocess.run(["soffice", f"-env:UserInstallation=file://{prof}", "--headless", "--convert-to", "pdf", "--outdir", str(out)] + [str(c) for c in chunk], check=True, capture_output=True)


def scan(src, dst, seed):
    rnd = random.Random(seed)
    pages = []
    for pg in pypdfium2.PdfDocument(str(src)):
        im = pg.render(scale=200 / 72).to_pil().convert("L")
        im = im.rotate(rnd.uniform(-0.7, 0.7), resample=Image.BICUBIC, fillcolor=255).filter(ImageFilter.GaussianBlur(0.6))
        noise = Image.frombytes("L", im.size, rnd.randbytes(im.size[0] * im.size[1]))
        pages.append(Image.blend(im, noise, 0.05).point(lambda v: min(255, int(v * 1.02))))
    pages[0].save(dst, "PDF", resolution=200, save_all=True, append_images=pages[1:], quality=45)


def main(out):
    out = Path(out)
    for d in ("docx", "word-pdf", "browser-pdf", "scan"): (out / d).mkdir(parents=True, exist_ok=True)
    todo = [(p, L) for p in PEOPLE for L in LAYOUTS]
    for p, L in todo: Word(p, L).build().save(out / "docx" / f"{p['id']}-{L}.docx")
    files = sorted((out / "docx").glob("*.docx"))
    prints = [(p, L, out / "browser-pdf" / f"{p['id']}-{L}.pdf") for p, L in todo]
    with ThreadPoolExecutor(5) as ex:
        w = [ex.submit(to_pdf, files[i::3], out / "word-pdf") for i in range(3)]
        b = [ex.submit(print_all, prints[i::2]) for i in range(2)]
        [x.result() for x in w]; print("Chromium", b[0].result(), b[1].result())
    ids = [p["id"] for p in PEOPLE]
    with ProcessPoolExecutor(4) as ex:  # PDFium must not share one process between threads
        list(ex.map(scan, [out / "word-pdf" / f"{i}-one-column.pdf" for i in ids], [out / "scan" / f"{i}-scan.pdf" for i in ids], ids))
    for d in ("docx", "word-pdf", "browser-pdf", "scan"):
        fs = list((out / d).iterdir()); print(d, len(fs), sum(f.stat().st_size for f in fs) // 1024, "KB")


if __name__ == "__main__":
    main(sys.argv[1])
