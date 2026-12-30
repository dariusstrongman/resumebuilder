"""The resume pictures that tell "resume and posting in, finished resume out" (home page steps, How it works):

    py scripts/story_pictures.py            draw samples/old/<id>.webp (the resume a sample person started from) and place the yellow marks
    py scripts/story_pictures.py --check    write nothing; exit 1 if a page or a picture would change

A page asks for marks with <span class="pg__in" data-page="ID" data-side="old|new" data-terms="a|b"><img ...></span>. Every word
gets one mark: its first place in the jobs on the new page, its first place anywhere on the old one. A word that is not on the page gets none.
Also puts the marks on Priya's page (home). Needs the private sample files; refresh_samples.py runs it too.
"""
import json
import re
import sys

import refresh_samples as rs

W = 480
MARK = re.compile(r"left:([\d.]+)%;top:([\d.]+)%;width:([\d.]+)%;height:([\d.]+)%")
SPOT = re.compile(r'(<span class="pg__in" data-page="([\w-]+)" data-side="(old|new)" data-terms="([^"]*)">\s*<img[^>]*>)(?:<i class="pg__m"[^>]*></i>)*')
PAGES = ("index.html", "how-it-works.html")


def marks(pdf, terms, below):
    out = []
    for t in terms:
        spots = sorted((float(b), float(a), a, b, w, h) for a, b, w, h in MARK.findall(rs.marks_for(pdf, [t])) if float(b) > below)
        if spots:
            _, _, a, b, w, h = spots[0]
            out.append((float(b), float(a), f'<i class="pg__m" style="left:{a}%;top:{b}%;width:{w}%;height:{h}%"></i>'))
    return "".join(x[2] for x in sorted(out))


def run(check=False):
    src = rs.PRIV / json.loads(rs.FACTS_FILE.read_text(encoding="utf-8"))["engine"]
    entries = {e["id"]: e for e in json.loads((src / "in.json").read_text(encoding="utf-8"))}
    stale = []

    def put(path, data):
        if not path.exists() or path.read_bytes() != data:
            stale.append(path.relative_to(rs.ROOT).as_posix())
            if not check:
                path.parent.mkdir(exist_ok=True)
                path.write_bytes(data)

    for page in PAGES:
        path = rs.ROOT / page
        doc = path.read_bytes().decode("utf-8")

        def spot(m):
            pid, old = m[2], m[3] == "old"
            pdf = rs.PRIV / "original" / f"{pid}.pdf" if old else src / f"{pid}.pdf"
            if old:
                put(rs.SAMPLES / "old" / f"{pid}.webp", rs.pictures(pdf, [("", W)])[""])
            return m[1] + marks(pdf, m[4].split("|"), 0 if old else 26.5)
        doc = SPOT.sub(spot, doc)
        if page == "index.html":
            c = rs.Resume(src, entries[rs.CROP_ID])
            doc, n = rs.CROP.subn(lambda m: m[1] + c.body(True, rs.CROP_BULLETS) + m[2], doc)
            if n != 1:
                sys.exit(f"index.html: {n} reading-size pages, expected 1")
        put(path, doc.encode("utf-8"))
    print("story_pictures:", ("would change " if check else "wrote ") + ", ".join(stale) if stale else "up to date")
    return stale


if __name__ == "__main__":
    sys.exit(1 if run("--check" in sys.argv) and "--check" in sys.argv else 0)
