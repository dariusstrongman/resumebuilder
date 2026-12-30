"""Step 5. Put the public copy together.

  python 5_package.py OUT DATA_DIR      writes the data folder and OUT/table.html, the table rows used on resume-format-test.html
"""
import csv, json, shutil, sys, tarfile, zipfile
from pathlib import Path

from people import LAYOUTS

PDF = ("word-pdf", "browser-pdf")
ORDER = ["one-column", "two-columns", "table", "text-boxes", "header-footer", "dates-right", "icons", "icon-links", "skill-bars", "headings"]
KIND = {"docx": "Word file", "word-pdf": "PDF saved from the Word file", "browser-pdf": "PDF printed from a browser", "scan": "Picture-only PDF"}


def pct(a, b):
    v = 100 * a / b
    return "0%" if a == 0 else "&lt;0.1%" if v < 0.1 else f"{v:.1f}%" if 99 <= v < 100 else f"{v:.0f}%"


def main(out, data):
    out, data = Path(out), Path(data)
    data.mkdir(parents=True, exist_ok=True)
    for n in ("people.json", "versions.json"): shutil.copy(out / n, data / n)
    shutil.copy(out / "scores.csv", data / "scores.csv"); shutil.copy(out / "parser.csv", data / "openresume.csv")
    s = json.loads((out / "summary.json").read_text())
    text = {(r["layout"], r["kind"], r["reader"]): r for r in s["text"]}
    parser = {(r["layout"], r["kind"]): r for r in s["parser"]}
    cols = ["words", "lost", "jobs", "whole", "dated", "n", "email", "phone", "web", "name", "sections", "heads", "sects"]
    names = ["words_on_resumes", "words_lost", "jobs", "jobs_in_one_piece", "jobs_with_right_dates", "readings", "email_found", "phone_found", "website_found",
             "full_name_with_accents", "sections", "headings_found", "headings_followed_by_own_text"]
    with open(data / "results-by-format.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh, lineterminator="\n"); w.writerow(["format", "file", "reader"] + names)
        for L in ORDER + ["scan"]:
            for k in KIND:
                for (a, b, c), r in sorted(text.items(), key=lambda x: (x[0][2] != "all", x[0][2].lower())):
                    if (a, b) == (L, k): w.writerow([LAYOUTS.get(L, "Picture-only scan"), KIND[k], "all readers" if c == "all" else c] + [r[x] for x in cols])
    # every file, and every raw output, one archive each; one person's files on their own for a quick look
    with tarfile.open(data / "all-resume-files.tar.xz", "w:xz", preset=9) as t:
        for d in ("docx", "word-pdf", "browser-pdf", "scan"):
            for f in sorted((out / d).iterdir()): t.add(f, f"{d}/{f.name}")
    with zipfile.ZipFile(data / "sample-one-person.zip", "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for d in ("docx", "word-pdf", "browser-pdf", "scan"):
            for f in sorted((out / d).glob("p01-*")): z.write(f, f"{d}/{f.name}")
    with zipfile.ZipFile(data / "raw-results.zip", "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for d in sorted((out / "raw").iterdir()):
            z.writestr(d.name + ".json", json.dumps({f"{f.parent.name}/{f.stem}": f.read_text(encoding="utf-8") for f in sorted(d.glob("*/*"))}, ensure_ascii=False, indent=0))

    def row(label, p, w, o):
        two = lambda a, b: pct(p[a], p[b]) + (f" / {pct(w[a], w[b])}" if w else "")
        cells = [("Words lost", two("lost", "words")), ("Jobs in one piece", two("whole", "jobs")), ("Jobs with right dates", two("dated", "jobs")), ("Sections found", two("sects", "sections")), ("Parser: jobs right", o)]
        return f'<tr><th scope="row">{label}</th>' + "".join(f'<td data-label="{a}">{b}</td>' for a, b in cells) + "</tr>"
    add = lambda L: {c: sum(text[L, k, "all"][c] for k in PDF) for c in cols}
    rows = [row(LAYOUTS[L], add(L), text[L, "docx", "all"], f'{parser[L, "every"]["job_and_dates"]} of {parser[L, "every"]["jobs"]}') for L in ORDER]
    ocr = text["scan", "scan", "Tesseract"]
    rest = {c: text["scan", "scan", "all"][c] - ocr[c] for c in cols}
    rows += [row("Picture scan, seven PDF readers", rest, None, f'{parser["scan", "scan"]["job_and_dates"]} of {parser["scan", "scan"]["jobs"]}'), row("Picture scan, Tesseract", ocr, None, "not run")]
    (out / "table.html").write_text("\n".join(rows))
    print("\n".join(rows))
    for f in sorted(data.iterdir()): print(f.name, f.stat().st_size)


if __name__ == "__main__":
    main(*sys.argv[1:])
