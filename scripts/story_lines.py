"""The real lines in the pictures on How it works (one line changing) and on the home page (what software reads from Priya's page):

    py scripts/story_lines.py            write them into both pages
    py scripts/story_lines.py --check    write nothing; exit 1 if a page would change

How it works: the job's words come from Marisol's posting, "You wrote" from her old resume, "We wrote" from her finished one.
Home: name, job title, employer, dates and the skill are read from the text of Priya's finished PDF, the way software reads it.
Nothing is typed by hand: a line that is no longer in those files stops the script. Needs the private sample files;
refresh_samples.py runs it too. How big the words are on the screen: story_size_check.py.
"""
import json
import re
import sys

import refresh_samples as rs

LINE_ID, ASK, ASK_WORDS = "assistant-store-manager", "build the weekly schedule within payroll budget", ("weekly schedule", "payroll")
READ_ID, SKILL, BULLET = "instructional-coordinator", "classroom observations", 2
TICK = '<i aria-hidden="true"></i>'


def marked(text, words):
    out = rs.esc(text)
    for w in words:
        if rs.esc(w) not in out:
            sys.exit(f"{w!r} is not in {text!r}")
        out = out.replace(rs.esc(w), f"<mark>{rs.esc(w)}</mark>", 1)
    return out


def line(entry, fact, resume):
    if ASK not in " ".join(entry["job"].split()):
        sys.exit("How it works: the posting no longer asks for that")
    if fact["before"] not in " ".join(entry["resume"].split()) or fact["after"] not in resume.bullets:
        sys.exit("How it works: the old or the new line is not in Marisol's files")
    return (f'<div class="ln__i ln__ask"><p class="k">The job asks for</p><p>{marked(ASK, ASK_WORDS)}</p></div>'
            f'<div class="ln__i"><p class="k">You wrote</p><p>{rs.esc(fact["before"])}</p></div>'
            f'<div class="ln__new"><p class="k">We wrote</p><p class="ln__big">{marked(fact["after"], ASK_WORDS)}</p>')


def read(entry, src):
    """Name, title, employer, dates and one bullet out of the PDF's own text, line by line."""
    import pypdfium2 as pdfium
    doc = pdfium.PdfDocument(str(src / f"{READ_ID}.pdf"))
    rows = [rs.clean(x) for x in doc[0].get_textpage().get_text_range().splitlines() if x.strip()]
    doc.close()
    at = rows.index("PROFESSIONAL EXPERIENCE")
    job = re.fullmatch(r"(.+?) ([A-Z][a-z]{2} \d{4} - (?:Present|[A-Z][a-z]{2} \d{4}))", rows[at + 1])
    employer = rows[at + 2].split(" | ")[0]
    bullet = rs.Resume(src, entry).bullets[BULLET - 1]
    if bullet not in " ".join(rows) or SKILL not in entry["terms"]:
        sys.exit("home: the bullet is not in the PDF text, or the skill is not in the posting")
    before, after = bullet.split(SKILL)
    words = before.split()
    cut = " ".join(words[:-2])  # the marked words start a short middle line, and the last tag's line starts at them
    comma, after = (after[0], after[1:]) if after[0] in ",;." else ("", after)

    def row(cls, text, tag):
        return f'<div class="an__r"><span{cls and f" class={cls}"}>{rs.esc(text)}</span>{TICK}<b>{tag}</b></div>'
    return (row("an__n", rows[0], "Name") + row("an__j", job[1], "Job title") + row("", employer, "Employer") + row("", job[2], "Dates")
            + f'<div class="an__l"><b>Skill in the posting</b><span>{rs.esc(cut)}</span> <div class="an__r"><span>{" ".join(words[-2:])} '
              f'<mark>{SKILL}</mark>{comma}</span>{TICK}<b aria-hidden="true">Skill in the posting</b></div> <span>{rs.esc(after.strip())}</span></div>')


def run(check=False):
    facts = json.loads(rs.FACTS_FILE.read_text(encoding="utf-8"))
    src = rs.PRIV / facts["engine"]
    entries = {e["id"]: e for e in json.loads((src / "in.json").read_text(encoding="utf-8"))}
    fact = next(s for s in facts["samples"] if s["id"] == LINE_ID)
    new = {"how-it-works.html": line(entries[LINE_ID], fact, rs.Resume(src, entries[LINE_ID])), "index.html": read(entries[READ_ID], src)}
    stale = []
    for page, lines in new.items():
        path = rs.ROOT / page
        raw = path.read_bytes().decode("utf-8")
        doc, n = re.subn(r"(<!--story_lines-->).*?(<!--/story_lines-->)", lambda m: m[1] + lines + m[2], raw, flags=re.S)
        if n != 1:
            sys.exit(f"{page}: {n} places for the lines, expected 1")
        if doc != raw:
            stale.append(page)
            if not check:
                path.write_bytes(doc.encode("utf-8"))
    print("story_lines:", ("would change " if check else "wrote ") + ", ".join(stale) if stale else "up to date")
    return stale


if __name__ == "__main__":
    sys.exit(1 if run("--check" in sys.argv) and "--check" in sys.argv else 0)
