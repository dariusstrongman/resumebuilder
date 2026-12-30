"""Write the invented resumes and their true text, line by line, as people.json:  python people_json.py FILE"""
import json, sys
from people import LAYOUTS, PEOPLE, dates, headings, lines
json.dump(dict(layouts=LAYOUTS, people=[dict(p, jobs=[dict(title=j[0], employer=j[1], city=j[2], dates=dates(p, j), bullets=j[5]) for j in p["jobs"]],
          headings={k: headings(k) for k in ("one-column", "headings")}, text=[t for _, t in lines(p, "one-column")]) for p in PEOPLE]),
          open(sys.argv[1], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
