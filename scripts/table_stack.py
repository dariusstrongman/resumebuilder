"""Phones: a table of three or more columns with long cells turns into one card per row (class stack-table, styles in assets/ats-site.css).

    py scripts/table_stack.py [--write]    without --write: exit 1 if such a table is not marked, or a label does not match its heading

Each cell carries data-label = its column's heading, which prints above it on a phone. Short-cell tables stay tables; one that is wider than
the screen says "Swipe sideways" (scripts/table_hint.py). Run this one first.
"""
import html
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LONG = 45  # letters in the longest cell after the first column
KEEP = {"hottest-jobs.html"}  # has its own cards
CELL = re.compile(r"<(t[hd])\b([^>]*)>(.*?)</\1>", re.S)


def words(x):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", x))).strip()


def fix(m):
    attrs, body = m.group(1), m.group(2)
    if "<thead" not in body or re.search(r"(col|row)span", body):
        return m.group(0)
    head, rest = body.split("</thead>", 1)
    heads = [words(c[2]) for c in CELL.findall(head)]
    rows = re.findall(r"<tr\b.*?</tr>", rest, re.S)
    longest = max((len(words(c[2])) for r in rows for c in CELL.findall(r)[1:]), default=0)
    if len(heads) < 3 or longest <= LONG and "t-wide" not in attrs and "stack-table" not in attrs:
        return m.group(0)
    if any(len(CELL.findall(r)) != len(heads) for r in rows):
        return m.group(0)

    long_first = max(len(words(CELL.findall(r)[0][2])) for r in rows) > 60   # "Before" lines: the first cell needs its heading too

    def row(r):
        i = [-1]

        def cell(c):
            i[0] += 1
            a = re.sub(r'\s*data-label="[^"]*"', "", c.group(2))
            if i[0] or long_first:
                a += f' data-label="{html.escape(heads[i[0]])}"'
            return f"<{c.group(1)}{a}>{c.group(3)}</{c.group(1)}>"
        return CELL.sub(cell, r.group(0))

    cls = re.search(r'class="([^"]*)"', attrs)
    names = [c for c in (cls.group(1).split() if cls else []) if c not in ("t-wide", "stack-table")] + ["stack-table"]
    attrs = (attrs.replace(cls.group(0), "") if cls else attrs).rstrip()
    return f'<table class="{" ".join(names)}"{re.sub(r"  +", " ", attrs)}>' + head + "</thead>" + re.sub(r"<tr\b.*?</tr>", row, rest, flags=re.S) + "</table>"


def main():
    write, bad, n = "--write" in sys.argv, [], 0
    for f in subprocess.run(["git", "grep", "-l", "<table", "--", "*.html"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split():
        if f in KEEP or f.startswith(("builder", "email-templates/", "shots/", "dashboard/", "extension/", "tailor", "success", "order", "account")) and f != "tailor-resume-to-job-description.html":
            continue
        raw = (ROOT / f).read_bytes().decode("utf-8")
        new = re.sub(r"<table\b([^>]*)>(.*?)</table>", fix, raw, flags=re.S)
        n += new.count("stack-table")
        if new != raw:
            bad.append(f)
            if write:
                (ROOT / f).write_bytes(new.encode("utf-8"))
    print(f"table_stack: {n} tables as cards on phones, {len(bad)} pages {'rewritten' if write else 'wrong'}" + ("" if write else ": " + ", ".join(bad[:8])))
    sys.exit(bool(bad) and not write)


main()
