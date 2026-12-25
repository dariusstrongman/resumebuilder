"""Make the Home hero's sample person from an existing sample (12-25: Megan Foster, junior data analyst).

  py scripts/hero_sample.py      renders samples/<ID>.pdf/.docx/.png/.webp/-thumb.webp and samples/original/<ID>.*,
                                 adds the original to sample_originals.json, then writes the hero in index.html
Same facts as the base sample; only the name, email and phone style differ. Needs the sample source and renderer in SRC.
"""
import copy, html, json, re, subprocess, sys
from pathlib import Path
from PIL import Image
import pypdfium2 as pdfium

ROOT = Path(__file__).resolve().parent.parent
SRC = Path.home() / "Desktop/reports/builder-repair-1202/atshack/samples"
BASE, ID, NAME, OLD_NAME = "junior-data-analyst", "junior-data-analyst-mf", "Megan Foster", "Minh Tran"
MAIL, OLD_MAIL, PHONE, OLD_PHONE = "megan.foster@example.com", "minh.tran@example.com", "512-555-0163", "(512) 555-0163"
sys.path.insert(0, str(SRC)); sys.path.insert(0, str(ROOT / "scripts"))
import render_samples as R  # noqa: E402


def swap(t):
    return t.replace(OLD_NAME, NAME).replace(OLD_MAIL, MAIL).replace(OLD_PHONE, PHONE)


d = json.loads((SRC / "samples.json").read_text(encoding="utf-8"))
s = json.loads(swap(json.dumps(next(x for x in (d if isinstance(d, list) else d["samples"]) if x["id"] == BASE))))
S = ROOT / "samples"
R.render_pdf(s, S / f"{ID}.pdf"); R.render_docx(s, S / f"{ID}.docx")
R.raster(S / f"{ID}.pdf", S / f"{ID}.png", S / f"{ID}-thumb.png")
im = Image.open(S / f"{ID}.png").convert("RGB")
im.save(S / f"{ID}.webp", "WEBP", lossless=True, quality=100, method=6)
# the thumbnail is the one the sample renderer writes (sample_facts_check compares it with the PDF)
(S / f"{ID}-thumb.png").unlink(missing_ok=True)

p = ROOT / "scripts/sample_originals.json"; o = json.loads(p.read_text(encoding="utf-8"))
if not any(x["id"] == ID for x in o["samples"]):
    b = next(x for x in o["samples"] if x["id"] == BASE)
    n = json.loads(swap(json.dumps(b))); n.update(id=ID, facts_id=BASE, tailored_pdf=ID)
    o["samples"][o["samples"].index(b)] = n
    p.write_text(json.dumps(o, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

pdf = pdfium.PdfDocument(str(S / f"{ID}.pdf")); assert len(pdf) == 1; pg = pdf[0]; tp = pg.get_textpage(); W, H = pg.get_size()


def boxes(text, whole=True):
    sr = tp.search(text, match_case=False, match_whole_word=whole); hit = sr.get_next()
    while hit:
        cs = [tp.get_charbox(k) for k in range(hit[0], hit[0] + hit[1])]; cs = [c for c in cs if c[2] > c[0]]
        yield min(c[0] for c in cs), min(c[1] for c in cs), max(c[2] for c in cs), max(c[3] for c in cs)
        hit = sr.get_next()


marks = ""
for i, t in enumerate(s["matched"]):
    hit = next(b for b in boxes(t) if (H - b[3]) / H > .125 and b[3] - b[1] < 14)  # past the title line, on one line
    x0, y0, x1, y1 = hit; mid = (H - (y0 + y1) / 2) / H * 100
    marks += f'<span class="pg__m" style="left:{x0/W*100-.2:.2f}%;top:{mid-1.03:.2f}%;width:{(x1-x0)/W*100+.4:.2f}%;height:2.05%;--mi:{i}" title="{html.escape(t)}"></span>'
first = list(boxes("Built 4 Tableau", False))[-1]  # the summary says "built 4 Tableau" too: the job bullet is the last one
top = (H - first[3]) / H * 100 - .3
marks += (f'<span class="pg__line" style="left:9.2%;top:{top:.2f}%;width:82.0%;height:3.65%" aria-hidden="true"><span class="pg__original">'
          f'{html.escape(s["before_snippet"])}</span></span>')
r, po = s["resume"], s["posting"]
q = ROOT / "index.html"; doc = q.read_bytes().decode("utf-8")
a = doc.index('<div class="doc doc--hero doc--page"'); z = doc.index("</div></div><p class=\"sheet__more\">", a)
doc = doc[:a] + (f'<div class="doc doc--hero doc--page" data-proof="doc" data-real="sample" data-real-src="/samples/{ID}.pdf" aria-label="Resume: {NAME}, tailored to a {po["title"]} posting">'
    f'<img src="/samples/{ID}.webp" srcset="/samples/{ID}-thumb.webp 639w, /samples/{ID}.webp 1275w" sizes="(max-width:640px) 90vw, 560px" width="1275" height="1650" fetchpriority="high" decoding="async" '
    f'alt="The whole one-page resume of {NAME}, {html.escape(r["headline"])}, with the {len(s["matched"])} posting terms marked">{marks}') + doc[z:]
a = doc.index('<p class="sheet__more"><button'); z = doc.index("</p>", a)
doc = doc[:a] + re.sub(r'data-enlarge="[^"]*"', f'data-enlarge="{ID}"', doc[a:z]) + doc[z:]
a = doc.index('<div class="chip chip--post">'); z = doc.index('<p class="chip__found">', a)
doc = doc[:a] + (f'<div class="chip chip--post"><p class="chip__k">The job posting</p><h3>{po["title"]}</h3><p>{po["company"]}, {po["city_state"]}</p><ul class="terms">'
    + "".join(f"<li>{html.escape(t)}</li>" for t in s["matched"]) + "</ul>") + doc[z:]
a = doc.index('<p class="lens__k" id="lens-k">'); z = doc.index("</p>", a)
doc = doc[:a] + f'<p class="lens__k" id="lens-k">One line of {NAME.split()[0]}’s, before and after' + doc[z:]
a = doc.index('<div class="lens__v lens__v--before">'); z = doc.index("</div></div></div>", a)
after = html.escape(s["after_snippet"]).replace("Tableau dashboards", "<mark>Tableau dashboards</mark>", 1)
doc = doc[:a] + (f'<div class="lens__v lens__v--before"><span class="lens__who">{NAME.split()[0]} wrote</span><p>{html.escape(s["before_snippet"])}</p></div>\n'
    f'<span class="lens__arrow" aria-hidden="true">↓</span>\n<div class="lens__v lens__v--after"><span class="lens__who">ATSHack wrote, on the page</span><p>{after}</p>') + doc[z:]
# the gallery on Home shows the same person, not a second copy under another name
doc = re.sub(re.escape(BASE) + r"(?!-mf)", ID, doc); doc = swap(doc)
q.write_bytes(doc.encode("utf-8"))
print("hero:", NAME, "|", po["title"], "|", len(s["matched"]), "terms")
