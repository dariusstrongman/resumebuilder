#!/usr/bin/env python
"""geo_check.py: can AI answers and AI agents read, trust and quote the site? (12-29)

  py scripts/geo_check.py                 check the repo, exit 1 with one line per failure
  py scripts/geo_check.py --pending F,F   pages another open branch owns: report theirs as notes, not failures
  py scripts/geo_check.py --live          also ask the live API file and the live site (network)
  py scripts/geo_check.py --selftest      plant each failure in a copy of a page, expect every rule to fire

Rules
  robots      an AI crawler in BOTS is blocked from the public pages, or the sitemap line is gone
  llms        llms.txt misses a sitemap page, cuts a description short, or misses a fact in LLMS_FACTS
  dates       a sitemap date is newer than the last real change of the page's words, or Article dateModified differs from the date shown
  answer      a KEY_PAGES page has no direct answer (20 to 90 words) under its H1, or no question heading, or no table / steps
  claim       a sentence in BANNED: something we know is untrue or cannot source
  number      a survey-style number on a page that never links the survey, study or report
  schema      an Article without author or publisher, or any review / rating in schema
  label       a text box or picker in <main> without a label an agent or screen reader can read
  api         the API page lost its OpenAPI link, address or copyable example
"""
import argparse
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
import sys
import urllib.request
from urllib.robotparser import RobotFileParser

from gen_llms import VisibleText
from gen_sitemaps import FLAT_MAP, ORIGIN, ROOT, page_file, read_dates, read_map

BOTS = ("GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "PerplexityBot",
        "Perplexity-User", "Google-Extended", "Googlebot", "Bingbot", "Applebot-Extended", "CCBot", "meta-externalagent")
KEY_PAGES = ("ats.html", "workday-ats.html", "greenhouse-ats.html", "lever-ats.html", "icims-ats.html", "taleo-ats.html",
             "best-jobscan-alternatives.html", "tailor-resume-to-job-description.html", "ats-resume-checker-no-sign-up.html",
             "resume-grader.html", "blog/how-ats-systems-work.html", "blog/ai-skills-on-resume.html", "vs-jobscan.html")
LLMS_FACTS = ("One resume: $1", "$0.50 more", "$5 for 10 resumes", "$15/month or $99/year", "10-day money-back",
              "No refund for a change of mind once", "7 days", "https://api.atshack.com/v1/openapi.json", "not a match score")
BANNED = (
    (r"match score against any posting", "the free grader never sees a posting"),
    (r"paste your resume and the job posting\. get your ats match score", "the free grader never sees a posting"),
    (r"(6-7|6 to 7|six to seven) seconds", "the source says 7.4 seconds (Ladders, 2018)"),
    (r"3x more applicants", "no source"),
    (r"75% of resumes are (rejected|filtered)(?! by an ats before)", "folklore number"),
    (r"88% of employers (admit|say their ats)", "the survey asked what employers believed; say so and link it"),
    (r"filtered out automatically|below the threshold the recruiter set", "a person or a set question decides"),
    (r"guarantee(d|s)? (you )?(an? )?interview", "nobody can promise an interview"),
    (r"most recruiters prefer|recruiters strongly prefer", "no source"),
)
NUMBER = re.compile(r"\d+(\.\d+)?% of (employers|recruiters|hiring managers|companies|resumes|job seekers|applicants)"
                    r"|\d+(\.\d+)? seconds on (average|the initial)|survey of [\d,]+", re.I)


class Scan(HTMLParser):
    """Blocks of <main> with the outside links in each, headings, tables, steps and form fields."""
    TAGS = {"p", "li", "td", "th", "h1", "h2", "h3", "summary"}

    def __init__(self, source):
        super().__init__()
        self.main = 0
        self.open, self.blocks, self.fields, self.labelled, self.labels_open = [], [], [], set(), 0
        self.count = {"table": 0, "ol": 0}
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "main":
            self.main = 1
        if not self.main:
            return
        if tag in self.count:
            self.count[tag] += 1
        if tag in self.TAGS:
            block = {"tag": tag, "text": "", "links": 0}
            self.blocks.append(block)
            self.open.append((tag, block))
        if tag == "a" and attrs.get("href", "").startswith("http") and "atshack.com" not in attrs["href"]:
            for _, block in self.open:
                block["links"] += 1
        if tag == "label":
            self.labels_open += 1
            self.labelled.add(attrs.get("for"))
        if tag in {"textarea", "select"} or (tag == "input" and attrs.get("type", "text") not in {"hidden", "submit", "button"}):
            named = attrs.get("aria-label") or attrs.get("aria-labelledby") or attrs.get("title") or self.labels_open
            if not named and "hidden" not in attrs:
                self.fields.append(attrs.get("id") or attrs.get("name") or tag)

    def handle_endtag(self, tag):
        if tag == "main":
            self.main = 0
        if tag == "label" and self.labels_open:
            self.labels_open -= 1
        for index in range(len(self.open) - 1, -1, -1):
            if self.open[index][0] == tag:
                del self.open[index:]
                break

    def handle_data(self, data):
        for _, block in self.open:
            block["text"] += data


def nodes(value):
    if isinstance(value, dict):
        yield value
        value = list(value.values())
    if isinstance(value, list):
        for item in value:
            yield from nodes(item)


def page_problems(name, source):
    bad, scan = [], Scan(source)
    text = VisibleText(source).plain_text()
    top = source[:max(source.find("<main"), 0)]
    head = "\n".join(re.findall(r"<title>(.*?)</title>", top, re.S) + re.findall(r'<meta[^>]*content="([^"]*)"', top))
    for pattern, why in BANNED:
        hit = re.search(pattern, head + "\n" + text, re.I)
        if hit:
            bad.append(("claim", f"{hit[0]!r}: {why}"))
    sourced = any(b["links"] and re.search("source|survey|study|report", b["text"], re.I) for b in scan.blocks)
    linked = {hit[0].split()[0] for block in scan.blocks if block["links"] for hit in NUMBER.finditer(block["text"])}
    for block in scan.blocks:
        for hit in NUMBER.finditer(block["text"]):
            if not block["links"] and hit[0].split()[0] not in linked and not sourced:
                bad.append(("number", f"{hit[0]!r} has no source link on the page"))
    if name in KEY_PAGES:
        after = scan.blocks[next((i for i, b in enumerate(scan.blocks) if b["tag"] == "h1"), 0) + 1:]
        first = next((b["text"].split() for b in after if b["tag"] == "p" and len(b["text"].split()) > 12), [])
        if not 20 <= len(first) <= 90:
            bad.append(("answer", f"the first paragraph under the H1 has {len(first)} words"))
        if not any(b["tag"] in {"h2", "summary"} and b["text"].strip().endswith("?") for b in scan.blocks):
            bad.append(("answer", "no question heading"))
        if not scan.count["table"] and not scan.count["ol"]:
            bad.append(("answer", "no table or steps"))
    for raw in re.findall(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', source, re.S):
        for node in nodes(json.loads(raw)):
            kind = node.get("@type")
            if kind in ("Review", "AggregateRating") or "aggregateRating" in node or "review" in node:
                bad.append(("schema", "review or rating in schema"))
            if kind in ("Article", "BlogPosting"):
                for key in ("author", "publisher"):
                    if key not in node:
                        bad.append(("schema", f"Article has no {key}"))
                shown = re.search(r'class="page-updated">.*?datetime="([\d-]+)"', source)
                if shown and node.get("dateModified") != shown[1]:
                    bad.append(("dates", f"schema says {node.get('dateModified')}, the page shows {shown[1]}"))
    bad += [("label", f"#{field} has no label") for field in scan.fields if field not in scan.labelled]
    if name == "api.html":
        for need in ("https://api.atshack.com/v1/openapi.json", "curl -X POST https://api.atshack.com/v1/grade", "/v1/balance"):
            if need not in source:
                bad.append(("api", f"missing {need}"))
    return bad


def robots_problems(text):
    robots = RobotFileParser()
    robots.parse(text.splitlines())
    bad = [("robots", f"{bot} may not read {path}") for bot in BOTS for path in ("/", "/ats.html", "/llms.txt", "/api")
           if not robots.can_fetch(bot, ORIGIN + path)]
    if "Sitemap: " + ORIGIN not in text:
        bad.append(("robots", "no Sitemap line"))
    return bad


def llms_problems(text, urls):
    bad = [("llms", f"{url} is not listed") for url in urls if f"]({url})" not in text]
    bad += [("llms", f"cut short: {line[:70]}") for line in text.splitlines() if line.startswith("- [") and line.endswith("…")]
    return bad + [("llms", f"missing fact {fact!r}") for fact in LLMS_FACTS if fact not in text]


def live_problems():
    def get(url, agent="Mozilla/5.0"):
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": agent}), timeout=30) as reply:
            return reply.read().decode("utf-8", "replace")
    bad = []
    contract = json.loads(get("https://api.atshack.com/v1/openapi.json"))
    for path in ("/v1/tailor", "/v1/grade", "/v1/cover-letter", "/v1/jobs/{id}", "/v1/balance"):
        if path not in contract["paths"]:
            bad.append(("live", f"the OpenAPI file has no {path}"))
    for bot in ("GPTBot", "ClaudeBot", "PerplexityBot"):
        if "<h1" not in get(ORIGIN + "/ats.html", f"Mozilla/5.0 (compatible; {bot}/1.0)"):
            bad.append(("live", f"{bot} does not get the page text"))
    return bad


def selftest():
    base = (ROOT / "ats.html").read_text(encoding="utf-8")
    api = (ROOT / "api.html").read_text(encoding="utf-8")
    end = base.rindex("</article>") if "</article>" in base else base.rindex("</main>")
    add = lambda html: base[:end] + html + base[end:]
    plain = '<main><h1>T</h1><p>Short.</p></main>'
    cases = {
        "claim": page_problems("x.html", add("<p>A 0 to 100 match score against any posting.</p>")),
        "number": page_problems("x.html", "<main><h1>T</h1><p>91% of recruiters said so.</p></main>"),
        "answer": page_problems("ats.html", plain),
        "schema": page_problems("x.html", '<script type="application/ld+json">{"@type":"Article"}</script>' + plain),
        "dates": page_problems("x.html", re.sub(r'("dateModified":")[^"]*', r"\g<1>2020-01-01", base)),
        "label": page_problems("x.html", add('<textarea id="zz"></textarea>')),
        "api": page_problems("api.html", api.replace("openapi.json", "gone")),
        "robots": robots_problems("User-agent: GPTBot\nDisallow: /\n"),
        "llms": llms_problems("- [A](x): cut…", ["u"]),
    }
    missed = [rule for rule, found in cases.items() if rule not in {kind for kind, _ in found}]
    print("SELFTEST " + (f"FAILED, did not fire: {missed}" if missed else f"OK: {len(cases)} rules fire"))
    return 1 if missed else 0


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--pending", default="")
    parser.add_argument("--live", action="store_true")
    parser.add_argument("--selftest", action="store_true")
    args = parser.parse_args()
    if args.selftest:
        return selftest()
    pending, dates, urls = set(filter(None, args.pending.split(","))), read_dates(), read_map(FLAT_MAP)
    bad = [("robots.txt", *p) for p in robots_problems((ROOT / "robots.txt").read_text(encoding="utf-8"))]
    bad += [("llms.txt", *p) for p in llms_problems((ROOT / "llms.txt").read_text(encoding="utf-8"), urls)]
    for name in dates:
        bad += [(name, *p) for p in page_problems(name, (ROOT / name).read_text(encoding="utf-8"))]
    for script in ("gen_sitemaps.py", "gen_llms.py", "seo_schema.py"):
        run = subprocess.run([sys.executable, str(ROOT / "scripts" / script), "--check"], capture_output=True, text=True)
        if run.returncode:
            bad.append((script, "stale", (run.stdout + run.stderr).strip()[-200:]))
    skip = ["--skip", ",".join(pending)] if pending else []
    run = subprocess.run([sys.executable, str(ROOT / "scripts/page_updated.py"), "--check", *skip], capture_output=True, text=True, encoding="utf-8")
    if run.returncode:
        bad += [("page_updated.py", "dates", line) for line in run.stdout.strip().splitlines()]
    if args.live:
        bad += [("live", *p) for p in live_problems()]
    fails = 0
    for where, rule, what in bad:
        note = where in pending
        fails += not note
        print(f"{'note' if note else 'FAIL'} {where} [{rule}] {what}".encode("ascii", "replace").decode())
    print(f"GEO CHECK: {'FAILED' if fails else 'OK'} ({len(dates)} pages, {fails} failures, {len(bad) - fails} notes)")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
