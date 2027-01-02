"""Generate the ATSHack sitemap set.

Run `py scripts/gen_sitemaps.py --write` to rebuild the XML. This also
refreshes page_dates.json in a full Git checkout. In a synthetic, shallow,
or history-free checkout, --write uses the checked-in date snapshot.

Run `py scripts/gen_sitemaps.py --refresh-dates` from a full checkout to
update just the snapshot, or combine it with --write to update both. Commit
the refreshed snapshot so history-free checkouts can regenerate the files.
"""

import argparse
from collections import Counter
from datetime import date
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET
from xml.sax.saxutils import escape


ROOT = Path(__file__).resolve().parent.parent
ORIGIN = "https://www.atshack.com"
DATE_FILE = ROOT / "scripts/page_dates.json"
SUBMAPS = (
    "sitemap-pages.xml",
    "sitemap-blog.xml",
    "sitemap-roles.xml",
    "sitemap-skills.xml",
)
FLAT_MAP = "sitemap.xml"
INDEX_MAP = "sitemap_index.xml"
NAMESPACE = "http://www.sitemaps.org/schemas/sitemap/0.9"


class PageHead(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.title = ""
        self.metadata = {}
        self.in_title = False
        self.feed(re.split(r"</head\s*>", html, maxsplit=1, flags=re.I)[0])
        self.close()

    def handle_starttag(self, tag, attributes):
        if tag == "title":
            self.in_title = True
        if tag == "meta":
            attrs = dict(attributes)
            name = (attrs.get("name") or "").lower()
            if name:
                self.metadata.setdefault(name, []).append(attrs.get("content") or "")

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False

    def handle_data(self, data):
        if self.in_title:
            self.title += data

    @property
    def noindex(self):
        return any(
            {"noindex", "none"}.intersection(re.split(r"[\s,]+", value.lower()))
            for name, values in self.metadata.items()
            if name == "robots" or name.endswith("bot")
            for value in values
        )


def page_file(url):
    parts = urlsplit(url)
    if f"{parts.scheme}://{parts.netloc}" != ORIGIN or parts.query or parts.fragment:
        raise ValueError(f"Unexpected sitemap URL {url}")
    if not parts.path.startswith("/") or ".." in parts.path.split("/"):
        raise ValueError(f"Invalid site path in {url}")
    path = parts.path[1:]
    if parts.path.endswith("/"):
        return path + "index.html"
    if path == "api":
        return "api.html"
    if not path.endswith(".html"):
        raise ValueError(f"Unexpected page URL {url}")
    return path


def page_url(filename):
    if filename == "api.html":
        return ORIGIN + "/api"
    if filename == "index.html" or filename.endswith("/index.html"):
        filename = filename[:-len("index.html")]
    return ORIGIN + "/" + filename


def read_dates():
    dates = json.loads(DATE_FILE.read_text(encoding="utf-8"))
    if not isinstance(dates, dict) or not dates:
        raise ValueError(f"{DATE_FILE.name} must contain a nonempty map of HTML files to dates")
    for filename, lastmod in dates.items():
        if page_file(page_url(filename)) != filename:
            raise ValueError(f"Invalid page file in {DATE_FILE.name}: {filename}")
        if not isinstance(lastmod, str) or date.fromisoformat(lastmod).isoformat() != lastmod:
            raise ValueError(f"Expected YYYY-MM-DD for {filename} in {DATE_FILE.name}")
    return dates


def git(*args):
    return subprocess.check_output(
        ("git", *args), cwd=ROOT, text=True, stderr=subprocess.DEVNULL
    ).strip()


CHANGED_WORDS = 20


def page_words(source):
    """Words a reader sees in <main>. The stamped date line is left out, so restamping it is not a change."""
    from gen_llms import VisibleText  # gen_llms imports this module
    source = re.sub(r'<p class="page-updated">.*?</p>', "", source, flags=re.S)
    source = re.sub(r"(</\w+>)(?=<\w)", r"\1 ", source)  # a space put between two tags is not a new word (01-01)
    return Counter(re.findall(r"[a-z0-9$%]+", VisibleText(source).plain_text().lower()))


def content_date(filename):
    """The day the page's own words last changed (12-29).

    A commit that only touches the menu, pictures, styles, schema or fewer than CHANGED_WORDS words is not an
    update, so it does not move the date search engines and readers see. Uncommitted edits count as today.
    """
    current = page_words((ROOT / filename).read_text(encoding="utf-8"))
    day = date.today().isoformat()
    for entry in git("log", "--format=%H %cs", "--", filename).splitlines():
        commit, committed = entry.split()
        try:
            source = subprocess.check_output(
                ("git", "show", f"{commit}:{filename}"), cwd=ROOT, stderr=subprocess.DEVNULL
            ).decode("utf-8", errors="replace")
        except subprocess.CalledProcessError:  # the page was deleted in this commit
            break
        before = page_words(source)
        if sum(((current - before) + (before - current)).values()) >= CHANGED_WORDS:
            break
        day = committed
    return day


def history_dates(dates):
    try:
        if git("rev-parse", "--is-shallow-repository") == "true" or not git(
            "rev-list", "--max-count=1", "--skip=1", "HEAD"
        ):
            return None
        updated = {filename: content_date(filename) for filename in dates}
    except (OSError, subprocess.CalledProcessError):
        return None
    return updated if all(updated.values()) else None


def read_map(name, root_tag="urlset", row_tag="url"):
    root = ET.parse(ROOT / name).getroot()
    if root.tag != f"{{{NAMESPACE}}}{root_tag}":
        raise ValueError(f"{name} must contain a {root_tag}")
    rows = {}
    for row in root:
        if row.tag != f"{{{NAMESPACE}}}{row_tag}":
            raise ValueError(f"Unexpected element in {name}: {row.tag}")
        fields = {}
        for field in row:
            key = field.tag.removeprefix(f"{{{NAMESPACE}}}")
            if key in fields or not field.text:
                raise ValueError(f"Invalid {key} field in {name}")
            fields[key] = field.text
        url = fields.pop("loc", None)
        if not url or url in rows:
            raise ValueError(f"Missing or duplicate loc in {name}: {url}")
        rows[url] = fields
    return rows


def submap(url):
    section = urlsplit(url).path.split("/")[1]
    return {
        "blog": "sitemap-blog.xml",
        "resume-examples": "sitemap-roles.xml",
        "skills": "sitemap-skills.xml",
    }.get(section, "sitemap-pages.xml")


def validate_pages(dates):
    for filename in dates:
        path = ROOT / filename
        if not path.is_file():
            raise ValueError(f"{page_url(filename)} maps to missing file {filename}")
        if PageHead(path.read_text(encoding="utf-8")).noindex:
            raise ValueError(f"{page_url(filename)} is marked noindex")
    robots = (ROOT / "robots.txt").read_text(encoding="utf-8")
    if not re.search(rf"^Sitemap:\s*{re.escape(ORIGIN + '/' + INDEX_MAP)}\s*$", robots, re.M | re.I):
        raise ValueError(f"robots.txt must point to {INDEX_MAP}")


def index_rows(submaps):
    return {
        f"{ORIGIN}/{name}": {"lastmod": max(fields["lastmod"] for fields in rows.values())}
        for name, rows in submaps.items()
    }


def write_map(name, rows, root_tag="urlset", row_tag="url"):
    lines = ['<?xml version="1.0" encoding="UTF-8"?>', f'<{root_tag} xmlns="{NAMESPACE}">']
    for url, fields in rows.items():
        loc = f"<loc>{escape(url)}</loc>"
        markup = "".join(f"<{key}>{escape(value)}</{key}>" for key, value in fields.items())
        lines.append(f"  <{row_tag}>{loc}{markup}</{row_tag}>")
    lines.extend((f"</{root_tag}>", ""))
    (ROOT / name).write_bytes("\r\n".join(lines).encode("utf-8"))


def write_sitemaps(dates):
    # Keep the existing order and optional fields, even if one XML file is missing.
    existing = {}
    for name in (FLAT_MAP, *SUBMAPS):
        if (ROOT / name).is_file():
            for url, fields in read_map(name).items():
                existing.setdefault(url, {}).update(
                    (key, fields[key]) for key in ("changefreq", "priority") if key in fields
                )
    expected = {page_url(filename): lastmod for filename, lastmod in dates.items()}
    priorities = {ORIGIN + "/": "1.0", ORIGIN + "/api": "0.7", ORIGIN + "/tailor/": "0.9"}
    submaps = {name: {} for name in SUBMAPS}
    flat = {}
    for url in dict.fromkeys((*existing, *expected)):
        if url in expected:
            fields = {"lastmod": expected[url]}
            fields.update(existing.get(url, {"priority": priorities.get(url, "0.8")}))
            flat[url] = submaps[submap(url)][url] = fields
    for name, rows in submaps.items():
        write_map(name, rows)
    write_map(FLAT_MAP, flat)
    write_map(INDEX_MAP, index_rows(submaps), "sitemapindex", "sitemap")


def check_sitemaps(dates):
    expected = {page_url(filename): lastmod for filename, lastmod in dates.items()}
    submaps = {name: read_map(name) for name in SUBMAPS}
    union = {}
    for name, rows in submaps.items():
        for url, fields in rows.items():
            filename = page_file(url)
            if not (ROOT / filename).is_file():
                raise ValueError(f"{url} in {name} maps to missing file {filename}")
            if url in union or submap(url) != name:
                raise ValueError(f"{url} is listed in the wrong sub-sitemap or listed twice")
            if url not in expected or fields.get("lastmod") != expected[url]:
                raise ValueError(f"{url} in {name} disagrees with {DATE_FILE.name}")
            union[url] = fields
    if expected.keys() - union.keys():
        missing = ", ".join(sorted(expected.keys() - union.keys()))
        raise ValueError(f"Pages missing from the sub-sitemaps: {missing}")
    if read_map(FLAT_MAP) != union:
        raise ValueError(f"{FLAT_MAP} differs from the union of the sub-sitemaps")
    if read_map(INDEX_MAP, "sitemapindex", "sitemap") != index_rows(submaps):
        raise ValueError(f"{INDEX_MAP} differs from the sub-sitemaps or their newest dates")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--write", action="store_true")
    mode.add_argument("--check", action="store_true")
    parser.add_argument("--refresh-dates", action="store_true")
    args = parser.parse_args()
    if not (args.write or args.check or args.refresh_dates) or (args.check and args.refresh_dates):
        parser.error("Use --write, --check, or --refresh-dates")
    try:
        dates = read_dates()
        validate_pages(dates)
        if args.check:
            check_sitemaps(dates)
            return 0
        refreshed = history_dates(dates)
        if refreshed is not None:
            dates = refreshed
            DATE_FILE.write_text(json.dumps(dates, indent=2, sort_keys=True) + "\n", encoding="utf-8")
        elif args.refresh_dates:
            raise ValueError("A full Git history is required to refresh page_dates.json")
        if args.write:
            write_sitemaps(dates)
    except (OSError, ValueError, ET.ParseError) as exc:
        print(f"gen_sitemaps.py: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
