"""The Home hero's two pages (12-28): one made-up person's messy resume, and what ATSHack's live engine returned for it.

  py scripts/hero_before_after.py     samples/hero/before.txt + after.pdf -> before.webp, after.webp (+ -sm), after_marks.json

after.pdf / after.docx came from POST /v1/tailor on 12-28 with before.txt and job.txt, untouched. To refresh after an engine
change: run the same call, replace the two files, run this again. before.txt must carry every fact on the after page.
"""
import json, re
from pathlib import Path
from PIL import Image
import pypdfium2 as pdfium
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate

H = Path(__file__).resolve().parent.parent / "samples/hero"; F = Path(r"C:\Windows\Fonts")
for n, f in (("T", "times.ttf"), ("TB", "timesbd.ttf"), ("TI", "timesi.ttf"), ("C", "calibri.ttf"), ("CB", "calibrib.ttf")):
    pdfmetrics.registerFont(TTFont(n, str(F / f)))
S = lambda font, size, lead, **k: ParagraphStyle("x", fontName=font, fontSize=size, leading=lead, **k)
body = S("T", 11.6, 13.6, alignment=4, spaceAfter=7)
src = (H / "before.txt").read_text(encoding="utf-8").strip().split("\n")
out, heads = [], {"Objective": S("TB", 14, 17, spaceBefore=5), "Education": S("CB", 13, 16, spaceBefore=7),
                  "Work Experience": S("TB", 15, 19, spaceBefore=8, alignment=1), "Skills": S("CB", 13, 16, spaceBefore=6)}
for i, l in enumerate(x for x in src if x.strip()):
    l = l.replace("&", "&amp;")
    if i == 0: out.append(Paragraph(f"<u>{l}</u>", S("TB", 19, 23, alignment=1)))
    elif i == 1: out.append(Paragraph(l, S("T", 15, 18, alignment=1)))
    elif i == 2: out.append(Paragraph(l, S("C", 11, 14, alignment=1, spaceAfter=6)))
    elif l in heads: out.append(Paragraph(f"<u>{l}</u>" if l != "Skills" else l + ":", heads[l]))
    elif re.search(r"20\d\d\)?$", l) and len(l) < 140 and not l.startswith("Cert"): out.append(Paragraph(l, S("TI" if "Tutor" in l else "TB", 11.6, 14, spaceBefore=4)))
    else: out.append(Paragraph(l, body))
SimpleDocTemplate(str(H / "before.pdf"), pagesize=letter, leftMargin=50, rightMargin=62, topMargin=34, bottomMargin=30, title="before").build(out)
for n in ("before", "after"):
    d = pdfium.PdfDocument(str(H / f"{n}.pdf")); assert len(d) == 1, (n, len(d))
    im = d[0].render(scale=150 / 72).to_pil().convert("RGB")
    im.save(H / f"{n}.webp", "WEBP", lossless=True, quality=100, method=6)
    im.resize((760, round(im.height * 760 / im.width)), Image.LANCZOS).save(H / f"{n}-sm.webp", "WEBP", quality=84, method=6)
    print(n, im.size, (H / f"{n}.webp").stat().st_size // 1024, "KB", (H / f"{n}-sm.webp").stat().st_size // 1024, "KB")
tp = d[0].get_textpage(); W, HH = d[0].get_size(); marks = []
for t in ("SQL", "Snowflake", "Tableau", "dashboards", "Python (pandas)", "A/B test"):
    sr = tp.search(t); best = None
    while (hit := sr.get_next()):
        c = [tp.get_charbox(k) for k in range(hit[0], hit[0] + hit[1])]; c = [x for x in c if x[2] > x[0]]
        x0, y0, x1, y1 = min(x[0] for x in c), min(x[1] for x in c), max(x[2] for x in c), max(x[3] for x in c)
        if (HH - y1) / HH > .265: best = (x0, y0, x1, y1); break
    x0, y0, x1, y1 = best; mid = (HH - (y0 + y1) / 2) / HH * 100
    marks.append([round(x0 / W * 100 - .3, 2), round(mid - .85, 2), round((x1 - x0) / W * 100 + .6, 2), 1.7])
(H / "after_marks.json").write_text(json.dumps(marks))
print(len(marks), "marks")
