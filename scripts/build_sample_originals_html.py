"""Write the 8 sample people's ORIGINAL resumes into index.html (idempotent), for the pop-up's Original switch.

    py scripts/render_originals.py && py scripts/build_sample_originals_html.py && py scripts/sample_facts_check.py

Marker in index.html: <!--orig-templates-->...<!--/orig-templates-->, one <template id="orig-<id>"> per sample.
  --check: exit 1 if index.html differs from what this script would write
The tailored pages come from scripts/refresh_samples.py; the hero has its own script, scripts/hero_before_after.py.
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from render_originals import DATA, html_for  # noqa: E402

IDX = Path(__file__).resolve().parent.parent / "index.html"
cur = IDX.read_bytes().decode("utf-8")
tpls = "".join(f'<template id="orig-{o["id"]}" data-title="{o["name"]}, original">{html_for(o)}</template>' for o in DATA["samples"])
doc, n = re.subn(r"(<!--orig-templates-->).*?(<!--/orig-templates-->)", lambda m: m.group(1) + tpls + m.group(2), cur, flags=re.S)
if n != 1:
    sys.exit(f"index.html: {n} orig-templates marker pairs, expected 1")
if "--check" in sys.argv:
    if cur != doc:
        print("index.html is stale: run py scripts/build_sample_originals_html.py")
    sys.exit(cur != doc)
IDX.write_bytes(doc.encode("utf-8"))
print(f"index.html: {len(DATA['samples'])} original templates")
