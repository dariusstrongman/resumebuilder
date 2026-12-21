"""Write the original-vs-tailored sample markup into index.html (idempotent; fills the marker pairs).

    py scripts/render_originals.py && py scripts/build_sample_originals_html.py && py scripts/sample_facts_check.py

Markers in index.html:
  <!--orig-hero-->...<!--/orig-hero-->            Emily's original resume, whole page, in the hero
  <!--hero-tailored-->...<!--/hero-tailored-->    Emily's tailored page, copied from <template id="doc-registered-nurse-med-surg-ec">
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
orig = {o["id"]: o for o in DATA["samples"]}
hero_o = orig[HERO]

tp = re.search(r'<template id="doc-%s"[^>]*>(.*?)</template>' % HERO, doc, re.S)
if not tp:
    sys.exit("index.html: tailored hero template missing")
tailored = tp.group(1).replace('class="doc "', 'class="doc doc--full"', 1)
doc = fill(doc, "hero-tailored", tailored)

facts = next(s for s in FACTS["samples"] if s["id"] == hero_o["facts_id"])
text = plain(hero_o)
had = [t for t in facts["matched"] if re.search(r"(?<![a-z])%s(?![a-z])" % re.escape(t.lower()), text)]
lis = "".join(f'<li data-orig="{1 if t in had else 0}">{t}</li>' for t in facts["matched"])
n = len(facts["matched"])
terms = (f'<ul class="terms">{lis}</ul><p class="chip__found" data-badge="{len(had)}/{n}"><span class="hpost__n hpost__n--after">All {n} terms matched</span>'
         f'<span class="hpost__n hpost__n--before">Her original had {len(had)} of {n}</span></p>')
doc = fill(doc, "orig-terms", terms)
doc = fill(doc, "orig-hero", html_for(hero_o, facts["matched"]))

tpls = "".join(f'<template id="orig-{o["id"]}" data-title="{o["name"]}, original">{html_for(o)}</template>' for o in DATA["samples"])
doc = fill(doc, "orig-templates", tpls)
open(IDX, "w", encoding="utf-8", newline="").write(doc)
print(f"index.html: hero original + tailored page, terms ({len(had)} of {n} on the original), {len(DATA['samples'])} original templates")
