"""Generate the ATSHack LLM directory and readable guide excerpts.

Run gen_sitemaps.py --write first if the sitemap URLs or dates have changed.
"""

import argparse
from datetime import datetime, timezone
from decimal import Decimal
from html.parser import HTMLParser
import re
import sys
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

from gen_sitemaps import FLAT_MAP, ORIGIN, ROOT, PageHead, page_file, read_dates, read_map


GROUPS = ("Product", "Pricing", "Compare", "ATS guides", "Resume examples", "Skills", "Blog", "Legal")
ATS_GUIDES = {
    "/ats.html", "/ats-resume-checker-no-sign-up.html", "/behavioral-questions.html", "/cover-letter.html",
    "/follow-up-emails.html", "/glossary.html", "/library/", "/salary-playbook.html",
    "/tailor-resume-to-job-description.html",
}
RESUME_EXAMPLES = {
    "/federal-resume.html", "/healthcare-resume.html", "/military-to-civilian-resume.html",
    "/nursing-resume.html", "/sales-resume.html", "/sample-resume.html",
    "/sample-resume-customer-service.html", "/sample-resume-inventory.html",
    "/teacher-resume.html", "/trades-resume.html",
}
FULL_GROUPS = set(GROUPS) - {"Product", "Legal"}
FULL_PRODUCT = {
    "/api", "/contact.html", "/help.html", "/how-it-works.html", "/keyword-extractor.html",
    "/resume-bullet-analyzer.html", "/resume-grader.html", "/tools/",
}
STOP_TAGS = {"nav", "footer", "script", "style", "template", "noscript", "svg"}
VOID_TAGS = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
PREFIX = {f"h{level}": "#" * min(level + 1, 6) + " " for level in range(1, 7)}
PREFIX.update({"summary": "##### ", "p": "", "li": "- ", "tr": "- ", "dt": "", "dd": ""})
DOLLAR = r"\$\d+(?:,\d{3})*(?:\.\d+)?"
OUTPUT_LIMITS = {"llms.txt": 40_000, "llms-full.txt": 850_000}


def group_for(path):
    if path in {"/pricing.html", "/pro.html"}:
        return "Pricing"
    if path.startswith(("/compare/", "/vs-")) or path == "/best-jobscan-alternatives.html":
        return "Compare"
    if path in ATS_GUIDES or path.endswith("-ats.html"):
        return "ATS guides"
    if path.startswith("/resume-examples/") or path in RESUME_EXAMPLES:
        return "Resume examples"
    if path.startswith("/skills/"):
        return "Skills"
    if path.startswith("/blog/"):
        return "Blog"
    if path in {"/privacy.html", "/extension-privacy.html", "/terms.html"}:
        return "Legal"
    return "Product"


def normalize(text):
    return " ".join(text.split())


class VisibleText(HTMLParser):
    """Read the main content, including disclosure questions and answers."""

    def __init__(self, html):
        super().__init__()
        self.stack = []
        self.blocks = []
        self.block = None
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attributes):
        if not self.stack and tag != "main":
            return
        attrs = dict(attributes)
        parent_hidden = self.stack and self.stack[-1][1]
        hidden = (
            parent_hidden or tag in STOP_TAGS or "hidden" in attrs
            or attrs.get("aria-hidden") == "true"
            or re.search(r"(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden)\b",
                         attrs.get("style") or "", re.I)
        )
        if tag in VOID_TAGS:
            if tag == "br" and not hidden:
                self.handle_data(" ")
            return
        previous = self.block
        if not hidden and tag in PREFIX:
            if tag != "p" or not previous or previous[0] not in {"tr", "li"}:
                self.block = (tag, [])
                self.blocks.append(self.block)
            else:
                self.handle_data(" ")
        if not hidden and tag in {"td", "th"} and self.block and self.block[1]:
            self.handle_data(" | ")
        self.stack.append((tag, bool(hidden), previous))

    def handle_endtag(self, tag):
        for index in range(len(self.stack) - 1, -1, -1):
            opened, _, previous = self.stack[index]
            if opened == tag:
                del self.stack[index:]
                self.block = previous
                break

    def handle_data(self, data):
        if self.block is not None and self.stack and not self.stack[-1][1]:
            self.block[1].append(data)

    def text_blocks(self):
        for tag, parts in self.blocks:
            value = normalize("".join(parts))
            if value:
                yield tag, value

    def plain_text(self):
        return "\n".join(value for _, value in self.text_blocks())

    def chapter(self, url):
        blocks = list(self.text_blocks())
        for index, (tag, heading) in enumerate(blocks):
            if tag == "h1":
                del blocks[index]
                break
        else:
            raise ValueError(f"No visible main heading at {url}")
        body = "\n\n".join(PREFIX[tag] + value for tag, value in blocks)
        return f"## {heading}\n\nSource: <{url}>\n\n{body}"


def old_intro():
    contents = (ROOT / "llms.txt").read_bytes().decode("utf-8")
    boundary = re.search(r"^## (?:Core pages|For AI agents and developers|Product)\r?$", contents, flags=re.M)
    if not boundary:
        raise ValueError("Could not find the end of the hand-written intro in llms.txt")
    return contents[:boundary.start()]


def prices(text):
    return {Decimal(amount[1:].replace(",", "")) for amount in re.findall(DOLLAR, text)}


def check_prices(text, allowed, location):
    missing = prices(text) - allowed
    if missing:
        amounts = ", ".join(f"${amount}" for amount in sorted(missing))
        raise ValueError(f"{location} contains pricing absent from its source: {amounts}")


def facts(pricing):
    patterns = (
        rf"({DOLLAR})\s*per resume\b",
        rf"({DOLLAR})\s*for 10 resumes\b",
        rf"\bPro\s+·\s*({DOLLAR}) a month or ({DOLLAR}) a year\b",
    )
    matches = [re.search(pattern, pricing) for pattern in patterns]
    if not all(matches):
        raise ValueError("Could not find the single, 10-pack, and Pro prices in pricing.html")
    return (
        "## Facts\n\n"
        f"- Single tailored resume: {matches[0][1]} per resume.\n"
        f"- 10-pack code: {matches[1][1]} for 10 resumes.\n"
        f"- Pro: {matches[2][1]}/month or {matches[2][2]}/year.\n"
    )


def agent_section():
    """Facts an AI agent or a coding tool needs, checked against the visible API page."""
    api = VisibleText((ROOT / "api.html").read_text(encoding="utf-8")).plain_text()
    text = (
        "## For AI agents and developers\n\n"
        "- One resume, no code: send the person to https://www.atshack.com/tailor/ . They add a resume and a job posting "
        "and pay $1 through Stripe. No account is needed.\n"
        "- Free check, no code: https://www.atshack.com/resume-grader.html takes a PDF, a Word file or pasted text and returns "
        "a score out of 100. That grade does not look at a job posting.\n"
        "- Free comparison with one posting, no code: https://www.atshack.com/keyword-extractor.html (Resume-to-Job Check) shows "
        "which requirements the resume already shows and which are missing. It runs in the browser.\n"
        "- API base address: https://api.atshack.com . Send `Authorization: Bearer <key>`. The account owner creates the key at "
        "https://www.atshack.com/account.html?view=api .\n"
        "- OpenAPI 3.1 contract, readable without a key: https://api.atshack.com/v1/openapi.json\n"
        "- API guide: https://api.atshack.com/docs\n"
        "- API price: 20 free calls per key, then prepaid credits at $0.25 each. A tailor call uses 2 credits. A grade or a "
        "cover letter uses 1. Failed calls are free.\n\n"
        "Example, grade a resume:\n\n"
        "```\ncurl -X POST https://api.atshack.com/v1/grade \\\n"
        '  -H "Authorization: Bearer $ATSHACK_API_KEY" \\\n'
        '  -H "Content-Type: application/json" \\\n'
        '  -d \'{"resume_text": "Jordan Lee\\nSenior Accountant\\nFive years of month-end close and audit support."}\'\n```'
    )
    check_prices(text, prices(api), "llms.txt agent section")
    for fact in ("20 free calls", "https://api.atshack.com/v1/openapi.json", "/v1/grade"):
        if fact not in api:
            raise ValueError(f"api.html no longer shows {fact!r}, which llms.txt states")
    return text


def markdown_title(title):
    return title.replace("\\", "\\\\").replace("[", "\\[").replace("]", "\\]")


def output_bytes(intro, body):
    return (intro + (body + "\n").replace("\n", "\r\n")).encode("utf-8")


def description_excerpt(description, limit):
    encoded = description.encode("utf-8")
    if len(encoded) <= limit:
        return description
    prefix = encoded[:limit - len("…".encode("utf-8"))].decode("utf-8", errors="ignore")
    if not description[len(prefix)].isspace():
        prefix = prefix.rpartition(" ")[0]
    return prefix.rstrip() + "…"


def render_directory(intro, groups):
    def render(describe):
        return "\n\n".join(
            f"## {name}\n\n" + "\n".join(link + describe(description) for link, description in entries)
            for name, entries in groups.items()
        )

    # Spend the available bytes on page descriptions after reserving space
    # for the unchanged intro and every title and URL.
    fixed_size = len(output_bytes(intro, render(lambda description: "")))
    budget = OUTPUT_LIMITS["llms.txt"] - 1 - fixed_size
    lengths = [len(description.encode("utf-8")) for entries in groups.values() for _, description in entries]
    if budget >= sum(lengths):
        return render(lambda description: description)
    low, high = 3, max(lengths)
    if sum(min(length, low) for length in lengths) > budget:
        raise ValueError("The llms.txt intro, URLs, and titles exceed the directory's byte budget")
    while low < high:
        limit = (low + high + 1) // 2
        if sum(min(length, limit) for length in lengths) <= budget:
            low = limit
        else:
            high = limit - 1
    return render(lambda description: description_excerpt(description, low))


def build_outputs():
    urls = read_map(FLAT_MAP)
    newest = max(read_dates().values())
    intro = old_intro()
    pricing_html = (ROOT / "pricing.html").read_text(encoding="utf-8")
    pricing = VisibleText(pricing_html).plain_text()
    site_prices = prices(pricing)
    check_prices(intro, site_prices, "llms.txt intro")
    intro_urls = {url.rstrip(".,") for url in re.findall(r"https?://[^\s)>]+", intro)}
    if intro_urls - {ORIGIN} - urls.keys():
        raise ValueError("The preserved llms.txt intro links to a URL outside the sitemap")
    groups = {name: [] for name in GROUPS}
    chapters = []
    for url in urls:
        filename = page_file(url)
        path = urlsplit(url).path
        html = (ROOT / filename).read_text(encoding="utf-8")
        head = PageHead(html)
        title = normalize(head.title)
        description = normalize(head.metadata.get("description", [""])[0])
        if not title or not description:
            raise ValueError(f"Missing title or meta description in {filename}")
        group = group_for(path)
        visible = None
        if group in FULL_GROUPS or path in FULL_PRODUCT:
            visible = VisibleText(html)

        # Comparisons and the API have their own visible pricing. The consumer
        # plans in the intro, pricing, and help are checked against pricing.html.
        allowed = site_prices
        if group == "Compare" or path == "/api":
            allowed = site_prices | prices(visible.plain_text())
        check_prices(title + " " + description, allowed, filename)
        # 12-25: comparison descriptions now lead with the rival's price ("How much does Jobscan cost?"); the check above still
        # requires every price in a title or description to be visible on that page.
        if path in {"/contact.html", "/help.html", "/pro.html"}:
            # pro.html "When is Pro cheaper": totals worked out from the $1, $0.50 and $15 prices, never typed prices of their own
            worked_out = {Decimal(n) * Decimal("1.5") for n in (5, 10, 15, 30, 50)} | {Decimal(5 * -(-n // 10)) for n in (5, 10, 15, 30, 50)} if path == "/pro.html" else set()
            check_prices(visible.plain_text(), site_prices | worked_out, filename)

        groups[group].append((f"- [{markdown_title(title)}]({url}): ", description))
        if group in FULL_GROUPS or path in FULL_PRODUCT:
            chapters.append(visible.chapter(url))
    directory = agent_section() + "\n\n" + render_directory(intro + agent_section(), groups)
    full = f"Last updated: {newest}\n\n{facts(pricing)}\n" + "\n\n---\n\n".join(chapters)
    outputs = {"llms.txt": directory, "llms-full.txt": full}
    return {name: output_bytes(intro, body) for name, body in outputs.items()}, newest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--write", action="store_true")
    mode.add_argument("--check", action="store_true")
    args = parser.parse_args()
    try:
        outputs, newest = build_outputs()
        for name, expected in outputs.items():
            if len(expected) >= OUTPUT_LIMITS[name]:
                raise ValueError(f"{name} is {len(expected):,} bytes; limit is {OUTPUT_LIMITS[name]:,}")
        for name, expected in outputs.items():
            path = ROOT / name
            if args.write:
                path.write_bytes(expected)
            else:
                modified = datetime.fromtimestamp(path.stat().st_mtime, timezone.utc).date()
                if modified.isoformat() < newest:
                    raise ValueError(f"{name} is older than the newest sitemap page ({newest})")
                if path.read_bytes() != expected:
                    raise ValueError(f"{name} differs from the sitemap or current pages. Run --write.")
    except (OSError, ValueError, ET.ParseError) as exc:
        print(f"gen_llms.py: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
