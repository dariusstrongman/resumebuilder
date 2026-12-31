#!/usr/bin/env python
"""Stamp the true "Updated" date on guide, comparison, example and skill pages (12-29).

  py scripts/page_updated.py --write [--skip a.html,b.html]   add or refresh the line under the lead
  py scripts/page_updated.py --check [--skip ...]             exit 1 if a line is missing or wrong

The date is the page's own date in scripts/page_dates.json, which moves only when the words on the page change
(gen_sitemaps.content_date), so the visible date, the schema date and the sitemap date are always the same one.
Blog posts keep their own byline; its "Updated" date and the dateModified in the post's own markup are set to the same date (12-31).
"""
import argparse
from datetime import date
import re
import sys

from gen_sitemaps import ROOT, read_dates
from seo_schema import WEB_PAGES

SKIP = WEB_PAGES | {"builder/index.html", "index.html", "pricing.html", "how-it-works.html", "resume-examples/index.html", "skills/index.html"}
LINE = re.compile(r'<p class="page-updated">.*?</p>', re.S)
LEAD = re.compile(r'<p class="lead">.*?</p>', re.S)
BLOG = re.compile(r'(class="article-byline">Updated )([A-Z][a-z]+ \d{1,2}, \d{4})')
MARKUP = re.compile(r'("dateModified":\s*")(\d{4}-\d{2}-\d{2})')


def pages(dates):
    return [name for name in dates if not name.startswith(("blog/", "sample-")) and name not in SKIP]


def words(day):
    return f"{day:%B} {day.day}, {day.year}"


def line(day):
    shown = words(day)
    return (f'<p class="page-updated">By <a href="/about.html">ATSHack</a> · Updated <time itemprop="dateModified" '
            f'datetime="{day.isoformat()}">{shown}</time><span class="pu-dot"> · </span><a href="/about.html#ck-h">How we check</a></p>')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--write", action="store_true")
    mode.add_argument("--check", action="store_true")
    parser.add_argument("--skip", default="")
    args = parser.parse_args()
    dates, skip, bad, wrote = read_dates(), set(filter(None, args.skip.split(","))), [], 0
    for name in pages(dates):
        if name in skip:
            continue
        path = ROOT / name
        source = path.read_bytes().decode("utf-8")
        if 'class="article-byline"' in source:  # blog layout outside /blog/: it has its own hand-set line, checked below
            continue
        want = line(date.fromisoformat(dates[name]))
        lead = LEAD.search(source, max(source.find("<main"), 0))
        if not lead:
            bad.append(f"{name}: no <p class=\"lead\"> to put the date under")
            continue
        clean = LINE.sub("", source)
        lead = LEAD.search(clean, max(clean.find("<main"), 0))
        fixed = clean[:lead.end()] + want + clean[lead.end():]
        if fixed != source:
            if args.write:
                path.write_bytes(fixed.encode("utf-8"))
                wrote += 1
            else:
                bad.append(f"{name}: the Updated line is missing or is not {dates[name]}")
    for name in dates:
        path = ROOT / name
        source = path.read_bytes().decode("utf-8")
        if name in skip or not BLOG.search(source):
            continue
        day = date.fromisoformat(dates[name])
        fixed = BLOG.sub(lambda m: m[1] + words(day), source)
        fixed = MARKUP.sub(lambda m: m[1] + day.isoformat(), fixed)
        if fixed != source:
            if args.write:
                path.write_bytes(fixed.encode("utf-8"))
                wrote += 1
            else:
                bad.append(f"{name}: the byline or markup date is not {dates[name]}")
    print("\n".join(bad) or f"PAGE DATES: OK ({wrote} written)" if args.write else "\n".join(bad) or "PAGE DATES: OK")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
