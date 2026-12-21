"""Write the original-vs-tailored sample markup into index.html (idempotent; fills the marker pairs).

    py scripts/render_originals.py && py scripts/build_sample_originals_html.py && py scripts/sample_facts_check.py

Markers in index.html:
  <!--orig-hero-->...<!--/orig-hero-->            Emily's original page (PNG of its PDF) + marks of the terms it had
  <!--hero-tailored-->...<!--/hero-tailored-->    Emily's tailored page (PNG of its PDF) + marks of the 8 terms
  --check: exit 1 if index.html differs from what this script would write
  <!--orig-terms-->...<!--/orig-terms-->          the posting terms; each says if her ORIGINAL already had it (data-orig)
  <!--orig-templates-->...<!--/orig-templates-->  <template id="orig-<id>"> for the sample dialog's Original switch
"""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from render_originals import DATA, html_for  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
IDX = ROOT / "index.html"
FACTS = json.loads((ROOT / "scripts" / "sample_facts.json").read_text(encoding="utf-8"))
HERO = "registered-nurse-med-surg-ec"


def fill(doc, name, inner):
    pat = re.compile(r"<!--%s-->.*?<!--/%s-->" % (name, name), re.S)
    if not pat.search(doc):
        sys.exit(f"index.html: marker <!--{name}--> missing")
    return pat.sub(lambda m: f"<!--{name}-->{inner}<!--/{name}-->", doc, count=1)


def plain(o):
    parts = [o["objective"]] + [x for s in o["sections"] for j in s.get("jobs", []) for x in [j["t"], j["e"]] + j["b"]]
    parts += [x for s in o["sections"] for x in s.get("lines", [])]
    return " ".join(parts).lower()


doc = open(IDX, encoding="utf-8", newline="").read()


def glue_seps(t):
    """Every '|' separator becomes <i class="sep">|&nbsp;</i> glued to the item after it, so a wrap can only fall
    BEFORE a separator (never leave one at a line end); the page script hides one that starts a line."""
    t = re.sub(r">([^<]*)<", lambda m: ">" + re.sub(r"\s+\|\s+", ' <i class="sep">|\u00a0</i>', m.group(1)) + "<", t)
    return re.sub(r"\s*<i>\|</i>\s*", ' <i class="sep">|\u00a0</i>', t)


doc = re.sub(r'(<template id="doc-[^"]+"[^>]*>)(.*?)(</template>)', lambda m: m.group(1) + glue_seps(m.group(2)) + m.group(3), doc, flags=re.S)
orig = {o["id"]: o for o in DATA["samples"]}
hero_o = orig[HERO]

if not re.search(r'<template id="doc-%s"' % HERO, doc):
    sys.exit("index.html: tailored hero template missing")


def page_marks(pdf, terms):
    """Boxes (in % of the page) of every whole-word hit of each term, read from the PDF's own word positions."""
    import pypdfium2 as pdfium
    d = pdfium.PdfDocument(str(pdf)); pg = d[0]; tp = pg.get_textpage(); W, H = pg.get_size(); out = []
    for t in terms:
        sr = tp.search(t, match_case=False, match_whole_word=True); hit = sr.get_next()
        while hit:
            lines = []
            for k in range(hit[0], hit[0] + hit[1]):
                x0, y0, x1, y1 = tp.get_charbox(k)
                if x1 <= x0:
                    continue
                if not lines or x0 < lines[-1][2] - 2:
                    lines.append([x0, y0, x1, y1])
                l = lines[-1]; l[0], l[1], l[2], l[3] = min(l[0], x0), min(l[1], y0), max(l[2], x1), max(l[3], y1)
            out += [(t, x0 / W * 100, (H - y1) / H * 100 - .25, (x1 - x0) / W * 100, (y1 - y0) / H * 100 + .5) for x0, y0, x1, y1 in lines]
            hit = sr.get_next()
    d.close()
    return out


def shot(v, png, pdf, terms, alt, eager):
    from PIL import Image
    w, h = Image.open(ROOT / png).size
    m = "".join(f'<span class="pg__m" title="{t}" style="left:{x:.2f}%;top:{y:.2f}%;width:{ww:.2f}%;height:{hh:.2f}%"></span>'
                for t, x, y, ww, hh in page_marks(ROOT / pdf, terms))
    load = 'fetchpriority="high"' if eager else 'loading="lazy"'
    return (f'<button type="button" class="hshot" data-enlarge="{HERO}" data-dlg-v="{v}" aria-haspopup="dialog" aria-label="{alt}. Open it full size">'
            f'<img src="/{png}?v=1221" width="{w}" height="{h}" {load} decoding="async" alt="{alt}">{m}</button>')


facts0 = next(s for s in FACTS["samples"] if s["id"] == "registered-nurse-med-surg")
doc = fill(doc, "hero-tailored", shot("after", f"samples/{HERO}.png", f"samples/{HERO}.pdf", facts0["matched"],
                                      "Emily Carter's tailored resume, the whole page, with the 8 posting terms marked", True))

facts = next(s for s in FACTS["samples"] if s["id"] == hero_o["facts_id"])
text = plain(hero_o)
had = [t for t in facts["matched"] if re.search(r"(?<![a-z])%s(?![a-z])" % re.escape(t.lower()), text)]
lis = "".join(f'<li data-orig="{1 if t in had else 0}">{t}</li>' for t in facts["matched"])
n = len(facts["matched"])
terms = (f'<ul class="terms">{lis}</ul><p class="chip__found" data-badge="{len(had)}/{n}"><span class="hpost__n hpost__n--after">All {n} terms matched</span>'
         f'<span class="hpost__n hpost__n--before">Her original had {len(had)} of {n}</span></p>')
doc = fill(doc, "orig-terms", terms)
doc = fill(doc, "orig-count", f'<span class="hbar__n hbar__n--before">{len(had)} of {n} terms</span><span class="hbar__n hbar__n--after">{n} of {n} terms</span>')
doc = fill(doc, "orig-hero", shot("before", f"samples/original/{HERO}.png", f"samples/original/{HERO}.pdf", had,
                                  f"Emily Carter's original resume, the whole page, with the {len(had)} posting terms it already had marked", False))
doc = fill(doc, "orig-diff", "")

tpls = "".join(f'<template id="orig-{o["id"]}" data-title="{o["name"]}, original">{html_for(o)}</template>' for o in DATA["samples"])
doc = fill(doc, "orig-templates", tpls)
if "--check" in sys.argv:
    cur = open(IDX, encoding="utf-8", newline="").read()
    if cur != doc:
        print("index.html is stale: run py scripts/build_sample_originals_html.py"); sys.exit(1)
    print("index.html: sample markup up to date"); sys.exit(0)
open(IDX, "w", encoding="utf-8", newline="").write(doc)
print(f"index.html: hero original + tailored page, terms ({len(had)} of {n} on the original), {len(DATA['samples'])} original templates")
