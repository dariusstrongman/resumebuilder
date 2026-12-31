"""Refresh ATSHack's JSON-LD using the sitemap and the current HTML.

Run without flags to preview changes. Use --write to apply them and --check
to validate the JSON-LD already on disk. Use --selftest for isolated fixtures.
"""

import argparse
from collections import Counter
from dataclasses import dataclass, field
from datetime import datetime
from decimal import Decimal, InvalidOperation
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from stat import S_IMODE
import sys
from tempfile import NamedTemporaryFile, TemporaryDirectory
from urllib.parse import parse_qs, unquote, urljoin, urlsplit, urlunsplit
import xml.etree.ElementTree as ET


SITE = "https://www.atshack.com"
HOME = SITE + "/"
CONTEXT = "https://schema.org"
MANAGED = "atshack-1"
SITEMAPS = ("sitemap-pages.xml", "sitemap-blog.xml", "sitemap-roles.xml", "sitemap-skills.xml")
TOOLS = {
    "ats-resume-checker-no-sign-up.html", "ghost-job-detector.html",
    "keyword-extractor.html", "resume-bullet-analyzer.html", "resume-grader.html",
}
WEB_PAGES = (TOOLS - {"ats-resume-checker-no-sign-up.html"}) | {
    "404.html", "api.html", "api/index.html", "contact.html", "extension-privacy.html",
    "library/index.html", "compare/index.html", "privacy.html", "tailor.html", "tailor/index.html",
    "terms.html", "tools/index.html", "blog/index.html", "help.html", "about.html",
    "glossary.html", "pro.html",
}
# The builder writes its own facts when it is built (builder-app/src/landing-copy.ts): checked here, never written here.
OWN_MARKUP = {"builder/index.html"}
HEADINGS = {"h1", "h2", "h3", "h4", "h5", "h6"}
VOID = set("area base br col embed hr img input link meta param source track wbr".split())
BLOCKS = HEADINGS | set(
    "address article aside blockquote br dd div dl dt figcaption figure footer form "
    "header hr li main nav ol p pre section summary table td th tr ul".split()
)
INVISIBLE = {"head", "script", "style", "template", "noscript", "svg"}
CHROME = {"header", "nav", "footer"}
HIDDEN_STYLE = re.compile(r"(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden)\b", re.I)
AMOUNT = r"(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?(?!\d|[.,]\d)"
DOLLARS = rf"\$\s*({AMOUNT})"
MONTHLY = r"(?:/\s*(?:mo|month)\b|(?:per |a |each )month\b|(?:billed )?monthly\b)"
YEARLY = r"(?:/\s*(?:yr|year)\b|(?:per |a |each )year\b|(?:billed )?(?:annually|annual|yearly)\b)"
MONTH = r"(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?"
DATE_TEXT = rf"(?:\d{{4}}-\d{{2}}-\d{{2}}|{MONTH}\s+\d{{1,2}}(?:st|nd|rd|th)?(?:,\s*|\s+)\d{{4}})"
DATE_LABEL = re.compile(
    rf"\b(?P<label>(?:last\s+)?updated|(?:first\s+)?published|(?:last\s+)?modified)"
    rf"[\s:·–—-]*(?:on\s+)?(?P<date>{DATE_TEXT})\b", re.I
)


def clean(text):
    return " ".join(text.split())


def read(path):
    # Preserve line endings so an edit only changes the managed script.
    with path.open(encoding="utf-8", newline="") as source:
        return source.read()


def write(path, text):
    with path.open("w", encoding="utf-8", newline="") as target:
        target.write(text)


def replace_page(path, original, modified):
    with NamedTemporaryFile(dir=path.parent, encoding="utf-8", newline="", mode="w",
                            delete=False) as target:
        temporary = Path(target.name)
        try:
            target.write(modified)
            target.close()
            temporary.chmod(S_IMODE(path.stat().st_mode))
            if read(path) != original:
                raise ValueError("page changed while processing it; retry with the current file")
            temporary.replace(path)
        finally:
            temporary.unlink(missing_ok=True)


@dataclass
class Element:
    tag: str
    attrs: dict = field(default_factory=dict)
    children: list = field(default_factory=list)
    start: int = 0
    end: int = 0

    def has_class(self, name):
        return name in self.attrs.get("class", "").split()

    def hidden(self):
        return (
            self.tag in INVISIBLE
            or "hidden" in self.attrs
            or self.attrs.get("aria-hidden", "").lower() == "true"
            or HIDDEN_STYLE.search(self.attrs.get("style", ""))
        )

    def walk(self, *, visible=False, skip=()):
        for child in self.children:
            if not isinstance(child, Element) or child.tag in skip or (visible and child.hidden()):
                continue
            yield child
            yield from child.walk(visible=visible, skip=skip)

    def text(self, *, omit=(), visible=True):
        def parts(element):
            for child in element.children:
                if isinstance(child, str):
                    yield child
                elif child.tag not in omit and not (visible and child.hidden()):
                    if child.tag in BLOCKS:
                        yield " "
                    yield from parts(child)
                    if child.tag in BLOCKS:
                        yield " "

        return clean("".join(parts(self)))


class Document(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.root = Element("")
        self.stack = [self.root]
        self.lines = [0] + [match.end() for match in re.finditer("\n", source)]
        self.head_end = None
        self.source = source
        self.feed(source)
        self.close()

    def position(self):
        line, column = self.getpos()
        return self.lines[line - 1] + column

    def handle_starttag(self, tag, attrs):
        # HTML permits omitted closing tags for adjacent list items and paragraphs.
        if (tag == "li" and self.stack[-1].tag == "li") or (
            tag in BLOCKS and self.stack[-1].tag == "p"
        ):
            self.stack.pop()
        position = self.position()
        element = Element(tag, {key: value or "" for key, value in attrs}, start=position)
        self.stack[-1].children.append(element)
        if tag not in VOID:
            self.stack.append(element)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.stack.pop()

    def handle_endtag(self, tag):
        position = self.position()
        if tag == "head" and self.head_end is None:
            self.head_end = position
        for index in range(len(self.stack) - 1, 0, -1):
            if self.stack[index].tag == tag:
                self.stack[index].end = self.source.index(">", position) + 1
                del self.stack[index:]
                break

    def handle_data(self, data):
        self.stack[-1].children.append(data)


def site_url(value, base=HOME):
    url = urlsplit(urljoin(base, value))
    if url.scheme in {"http", "https"} and url.netloc.lower() in {"atshack.com", "www.atshack.com"}:
        return urlunsplit(("https", "www.atshack.com", url.path or "/", url.query, url.fragment))
    return None


def route_file(root, url):
    path = unquote(urlsplit(url).path)
    relative = Path(path.lstrip("/"))
    if ".." in relative.parts or "\\" in path:
        raise ValueError(f"invalid sitemap path {path!r}")
    if path.endswith("/"):
        candidates = [relative / "index.html"]
    elif relative.suffix:
        candidates = [relative]
    else:
        candidates = [relative.with_suffix(".html"), relative / "index.html"]
    for candidate in candidates:
        absolute = root / candidate
        if absolute.is_file() and absolute.resolve().is_relative_to(root):
            return candidate
    raise ValueError(f"no HTML file for {path}")


def reject_constant(value):
    raise ValueError(f"{value} is not valid JSON")


def json_value(source):
    value = json.loads(source, parse_constant=reject_constant)
    if not isinstance(value, (dict, list)):
        raise ValueError("JSON-LD must be an object or an array")
    return value


def as_list(value):
    if isinstance(value, list):
        return value
    return [] if value is None else [value]


def entities(value):
    """Yield document-level nodes. Embedded offers, questions and steps may repeat."""
    for item in as_list(value):
        if isinstance(item, dict):
            if "@type" in item:
                yield item
            yield from entities(item.get("@graph"))


def schema_types(node):
    for value in as_list(node.get("@type")):
        if isinstance(value, str):
            yield re.sub(r"^(?:https?://schema\.org/|schema:)", "", value)


def dictionaries(value):
    for item in as_list(value):
        if isinstance(item, dict):
            yield item
            for member in item.values():
                yield from dictionaries(member)


def parse_date(value):
    value = clean(value).replace(".", "")
    value = re.sub(r"(\d)(?:st|nd|rd|th)\b", r"\1", value, flags=re.I)
    value = re.sub(r"\bSept\b", "Sep", value, flags=re.I)
    for pattern in ("%Y-%m-%d", "%B %d, %Y", "%b %d, %Y", "%B %d %Y", "%b %d %Y"):
        try:
            return datetime.strptime(value, pattern).date().isoformat()
        except ValueError:
            continue
    return None


class Page:
    def __init__(self, relative, route, source):
        self.relative = relative.as_posix()
        self.route = route
        self.source = source
        self.document = Document(source)
        self.elements = list(self.document.root.walk(skip={"template"}))
        self.head = next((node for node in self.elements if node.tag == "head"), Element("head"))
        self.body = next((node for node in self.elements if node.tag == "body"), self.document.root)
        self.main = next((node for node in self.body.walk(visible=True) if node.tag == "main"), self.body)
        self.content_skip = CHROME if self.main is self.body else {"nav", "footer"}
        self.content = list(self.main.walk(visible=True, skip=self.content_skip))
        self.title = next((node.text() for node in self.head.walk() if node.tag == "title"), "")
        self.h1 = next((node.text() for node in self.body.walk(visible=True) if node.tag == "h1"), "")
        canonical = next((
            node.attrs.get("href", "") for node in self.head.walk()
            if node.tag == "link" and "canonical" in node.attrs.get("rel", "").lower().split()
        ), "")
        self.url = site_url(canonical, route) if canonical else route
        self.description = self.meta("name", "description")
        self.redirect = any(
            node.tag == "meta" and node.attrs.get("http-equiv", "").lower() == "refresh"
            for node in self.head.walk()
        )
        self.scripts = [
            node for node in self.elements if node.tag == "script"
            and node.attrs.get("type", "").strip().lower() == "application/ld+json"
        ]

    def meta(self, attribute, key):
        return next((
            clean(node.attrs.get("content", "")) for node in self.head.walk()
            if node.tag == "meta" and node.attrs.get(attribute, "").lower() == key
        ), "")

    @property
    def label(self):
        return re.sub(r"\s*[|·–—-]\s*ATSHack(?: Blog)?\s*$", "", self.title).strip() or self.h1

    def faq(self, *, legacy=False):
        pairs = []
        for node in self.content:
            if node.tag == "details":
                summary = next((
                    child for child in node.children
                    if isinstance(child, Element) and child.tag == "summary" and not child.hidden()
                ), None)
                if summary is not None:
                    question = summary.text()
                    if question.endswith("?") or node.has_class("faq-item") or "data-q" in node.attrs:
                        pairs.append((question, node.text(omit={"summary"})))
            if legacy and node.has_class("faq-item"):
                parts = {kind: next((child.text() for child in node.walk(visible=True)
                                    if child.has_class(kind)), "") for kind in ("faq-q", "faq-a")}
                pairs.append((parts["faq-q"], parts["faq-a"]))
        return list(dict.fromkeys((q, a) for q, a in pairs if q and a))

    def dates(self):
        result = {}
        for node in self.content:
            if node.tag not in {"p", "time", "span", "div", "small"}:
                continue
            if any(child.tag in BLOCKS for child in node.walk(visible=True)):
                continue
            text = node.text()
            for match in DATE_LABEL.finditer(text):
                value = parse_date(match["date"])
                key = "datePublished" if "published" in match["label"].lower() else "dateModified"
                if value:
                    result.setdefault(key, value)
            if node.tag == "time" or node.has_class("blog-date"):
                match = re.match(DATE_TEXT + r"\b", text, re.I)
                value = parse_date(match[0]) if match else None
                if value:
                    key = "dateModified" if "datemodified" in node.attrs.get("itemprop", "").lower() else "datePublished"
                    result.setdefault(key, value)
        return result

    def money(self):
        return dollar_values(self.main.text(omit=self.content_skip))

    def says_free(self):
        text = self.main.text(omit=self.content_skip)
        # A trial, a price teaser, or a CTA for another tool is not a free offer.
        text = re.sub(r"\b(?:not\s+free|free\s+(?:trial|preview|sample|tools|fix|refund)\b)", "", text, flags=re.I)
        return bool(re.search(
            r"\b(?:free\s+(?:tool|ATS\s+(?:check|score)|score|resume grader)|"
            r"(?:is|are|absolutely|completely|always)\s+free|at no (?:cost|charge))\b|"
            r"\bfree\s*[.!]|\bfree\b.{0,70}\bno (?:account|sign[ -]?up)|"
            r"\b(?:costs?|price)\s*:?\s*\$\s*0(?:\.00)?(?!\d|[.,]\d)", text, re.I
        ) or any(node.text().lower() == "free" for node in self.content if node.tag in {"span", "b", "strong"}))


def dollar_values(text):
    return {Decimal(match.replace(",", "")) for match in re.findall(DOLLARS, text)}


def offer(name, amount, duration=None):
    price = format(Decimal(str(amount).replace(",", "")).normalize(), "f")
    result = {"@type": "Offer", "name": name, "price": price, "priceCurrency": "USD"}
    if duration:
        result["priceSpecification"] = {
            "@type": "UnitPriceSpecification", "price": price,
            "priceCurrency": "USD", "billingDuration": duration,
        }
    return result


def pricing_offers(page):
    if page is None:
        return []
    # The primary cards take precedence over comparison copy and effective monthly rates.
    one = pack = monthly = annual = None
    for card in (node for node in page.content if node.has_class("pcard")):
        heading = next((node.text() for node in card.walk(visible=True) if node.tag in HEADINGS), "")
        price = next((node.text() for node in card.walk(visible=True) if node.has_class("pcard__p")), "")
        match = re.search(DOLLARS, price)
        if match and heading == "One resume":
            one = match[1]
        if match and re.search(r"\b10[- ]pack\b", heading, re.I):
            pack = match[1]
        if match and heading == "Pro" and re.search(MONTHLY, price, re.I):
            monthly = match[1]

    lines = [node.text() for node in page.content if node.tag in HEADINGS | {"p", "li", "td", "th"}]
    lines.append(page.main.text(omit=page.content_skip))
    for text in lines:
        if one is None:
            match = re.search(
                rf"{DOLLARS}\s*(?:/\s*|per\s+|for\s+(?:one\s+)?)(?:tailored\s+)?resumes?"
                rf"|\bone (?:tailored )?resume\s*[:·–—-]?\s*{DOLLARS}", text, re.I
            )
            if match:
                one = match[1] or match[2]
        if pack is None:
            match = re.search(
                rf"\b10[- ]pack(?: code)?\s*[:(·–—-]?\s*{DOLLARS}"
                rf"|{DOLLARS}\s+(?:for (?:10|ten)|10[- ]pack)\b", text, re.I
            )
            if match:
                pack = match[1] or match[2]
        if re.search(r"\bPro\b", text, re.I):
            for cadence, current in ((MONTHLY, monthly), (YEARLY, annual)):
                if current is not None:
                    continue
                match = re.search(rf"{DOLLARS}\s*{cadence}", text, re.I)
                if not match:
                    label = "monthly" if cadence == MONTHLY else "(?:annual|yearly)"
                    match = re.search(rf"\bPro\s+{label}\s*[:(·–—-]?\s*{DOLLARS}", text, re.I)
                if match and cadence == MONTHLY:
                    monthly = match[1]
                if match and cadence == YEARLY:
                    annual = match[1]

    return [
        offer(name, amount, duration)
        for name, amount, duration in (
            ("One resume", one, None), ("10-pack code", pack, None),
            ("Pro monthly", monthly, "P1M"), ("Pro annual", annual, "P1Y"),
        )
        if amount is not None
    ]


def how_to(page):
    for section in page.content:
        if section.tag != "section":
            continue
        heading = next((node.text() for node in section.walk(visible=True) if node.tag in HEADINGS), "")
        if not heading or not (
            section.attrs.get("id") in {"how", "how-it-works"} or "how it works" in heading.lower()
        ):
            continue
        for node in section.walk(visible=True):
            if node.tag != "ol":
                continue
            steps = []
            for item in node.children:
                if not isinstance(item, Element) or item.tag != "li" or item.hidden():
                    continue
                name = next((child.text() for child in item.walk(visible=True) if child.tag in HEADINGS), "")
                text = next((
                    child.text() for child in item.walk(visible=True, skip={"figure"})
                    if child.tag == "p" and not child.has_class("step__n") and child.text()
                ), "")
                if not name:
                    name = item.text(omit={"figure"})
                if name:
                    steps.append({"@type": "HowToStep", "position": len(steps) + 1,
                                  "name": name, "text": text or name})
            if len(steps) > 1:
                return {"@type": "HowTo", "name": heading, "url": page.url, "step": steps}
    return None


def logo_url(root, home):
    if (root / "favicon.svg").is_file():
        return HOME + "favicon.svg"
    if home:
        candidate = site_url(home.meta("property", "og:image"), home.route)
        if candidate and (root / urlsplit(candidate).path.lstrip("/")).is_file():
            return candidate
    return None


def organization(logo):
    node = {"@type": "Organization", "@id": HOME + "#organization", "name": "ATSHack", "url": HOME,
            # both are on contact.html and about.html: the public support address and "Dallas, Texas"
            "contactPoint": {"@type": "ContactPoint", "contactType": "customer support", "email": "contact@atshack.com"},
            "address": {"@type": "PostalAddress", "addressLocality": "Dallas", "addressRegion": "TX", "addressCountry": "US"}}
    if logo:
        node["logo"] = logo
    return node


def profile_links(page):
    profiles = []
    for region in page.body.walk(visible=True):
        if region.tag not in {"header", "footer"}:
            continue
        for link in region.walk(visible=True):
            href = link.attrs.get("href", "")
            url = urlsplit(href)
            if url.scheme != "https" or url.query or url.fragment:
                continue
            host = url.netloc.lower().removeprefix("www.")
            path = url.path.rstrip("/").lower()
            if (host == "linkedin.com" and path == "/company/atshack") or (
                host in {"x.com", "twitter.com", "github.com", "instagram.com", "facebook.com",
                         "youtube.com", "tiktok.com"} and path in {"/atshack", "/@atshack"}
            ):
                profiles.append(href)
    return list(dict.fromkeys(profiles))


def historical_home_schema(root):
    reference = root / "_ref" / "index.html.jsonld.txt"
    if not reference.is_file():
        return
    source = read(reference).strip()
    decoder = json.JSONDecoder(parse_constant=reject_constant)
    while source:
        try:
            value, end = decoder.raw_decode(source)
        except ValueError:
            break
        yield from entities(value)
        source = source[end:].lstrip()


def search_action(root, old_nodes):
    for node in old_nodes:
        if "WebSite" not in schema_types(node):
            continue
        for action in as_list(node.get("potentialAction")):
            if not isinstance(action, dict) or "SearchAction" not in schema_types(action):
                continue
            target = action.get("target")
            if isinstance(target, dict):
                target = target.get("urlTemplate")
            if not isinstance(target, str) or not site_url(target):
                continue
            params = parse_qs(urlsplit(target).query)
            query = next((key for key, values in params.items() if "{search_term_string}" in values), None)
            if not query:
                continue
            try:
                relative = route_file(root, site_url(target))
                page = Page(relative, site_url(target), read(root / relative))
            except ValueError:
                continue
            if page.redirect:
                continue
            # A static page must consume the parameter. Merely serving a 200 is insufficient.
            getter = re.compile(rf"\.get\(\s*['\"]{re.escape(query)}['\"]\s*\)")
            for script in (entry for entry in page.elements if entry.tag == "script"):
                code = "".join(part for part in script.children if isinstance(part, str))
                src = script.attrs.get("src")
                if src and site_url(src, page.route):
                    path = root / urlsplit(site_url(src, page.route)).path.lstrip("/")
                    if path.is_file() and path.resolve().is_relative_to(root):
                        code = read(path)
                if ("URLSearchParams" in code or "searchParams" in code) and getter.search(code):
                    return {"@type": "SearchAction", "target": site_url(target),
                            "query-input": "required name=search_term_string"}
    return None


def breadcrumb(page, root):
    entries = []
    for nav in page.body.walk(visible=True):
        if nav.tag != "nav" or not nav.has_class("crumbs"):
            continue
        for listing in (node for node in nav.walk(visible=True) if node.tag == "ol"):
            for li in listing.children:
                if not isinstance(li, Element) or li.tag != "li" or li.hidden():
                    continue
                link = next((node for node in li.walk(visible=True) if node.tag == "a"), None)
                href = link.attrs.get("href") if link is not None else None
                item = site_url(href, page.route) if href else page.route
                name = li.text()
                if item and name:
                    entries.append((name, item))
        if entries:
            break
    if not entries or entries[0][1] != HOME:
        entries.insert(0, ("Home", HOME))
    if len(entries) == 1:
        path = urlsplit(page.route).path.strip("/").split("/")
        for index, part in enumerate(path[:-1], 1):
            url = HOME + "/".join(path[:index]) + "/"
            try:
                relative = route_file(root, url)
            except ValueError:
                continue
            parent = Page(relative, url, read(root / relative))
            entries.append((parent.label or part.replace("-", " ").title(), url))
        name = page.label or Path(path[-1]).stem.replace("-", " ").title()
        entries.append((name, page.route))
    return {"@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": index, "name": name, "item": url}
        for index, (name, url) in enumerate(entries, 1)
    ]}


def named_page(page, kind, name=None):
    node = {"@type": kind, "url": page.url}
    if name:
        node["name"] = name
    if page.description:
        node["description"] = page.description
    return node


def webpage(page):
    node = named_page(page, "WebPage", page.label)
    node["isPartOf"] = {"@type": "WebSite", "@id": HOME + "#website", "url": HOME}
    return node


def faq_schema(page):
    return {
        "@type": "FAQPage", "url": page.url, "mainEntity": [
            {"@type": "Question", "name": question,
             "acceptedAnswer": {"@type": "Answer", "text": answer}}
            for question, answer in page.faq()
        ],
    }


def page_schema(page, root, logo, offers, unmanaged):
    provided = {kind for node in unmanaged for kind in schema_types(node)}
    nodes = []
    if page.relative == "index.html":
        org = organization(logo)
        profiles = profile_links(page)
        if profiles:
            org["sameAs"] = profiles
        website = {"@type": "WebSite", "@id": HOME + "#website", "name": "ATSHack", "url": page.url}
        action = search_action(root, [*unmanaged, *historical_home_schema(root)])
        if action:
            website["potentialAction"] = action
        app = named_page(page, "SoftwareApplication", "ATSHack")
        app.update(applicationCategory="BusinessApplication", operatingSystem="Web")
        if offers:
            app["offers"] = offers
        nodes.extend((org, website, app))
        steps = how_to(page)
        if steps:
            nodes.append(steps)
    else:
        nodes.append(breadcrumb(page, root))
        if page.relative == "pricing.html":
            product = named_page(page, "Product", "ATSHack")
            image = page.meta("property", "og:image")  # Google drops a Product with no image
            if image:
                product["image"] = image
            if offers:
                product["offers"] = offers
            nodes.append(product)
        elif page.relative in WEB_PAGES:
            nodes.append(webpage(page))
        else:
            article = named_page(page, "Article")
            if page.h1 or page.label:
                article["headline"] = page.h1 or page.label
            article.update(mainEntityOfPage=page.url, publisher=organization(logo),
                           author={"@type": "Organization", "@id": HOME + "#organization", "name": "ATSHack",
                                   "url": HOME + "about.html"})
            dates = page.dates()
            if "dateModified" in dates:
                article["dateModified"] = dates["dateModified"]
            elif not page.relative.startswith("blog/") and "datePublished" in dates:
                article["dateModified"] = dates["datePublished"]
            if page.relative.startswith("blog/") and "datePublished" in dates:
                article["datePublished"] = dates["datePublished"]
            nodes.append(article)

    if page.faq():
        nodes.append(faq_schema(page))
    if page.relative in TOOLS and not {"SoftwareApplication", "WebApplication"} & provided:
        app = named_page(page, "WebApplication", page.h1 or page.label)
        app.update(applicationCategory="BusinessApplication", operatingSystem="Web")
        if page.says_free():
            app["offers"] = offer("Free", 0)
        nodes.append(app)

    nodes = [node for node in nodes if node["@type"] not in provided]
    # Existing blog Articles and breadcrumbs can coexist with a single page node.
    if not nodes:
        nodes.append({"@id": page.url} if "WebPage" in provided else webpage(page))
    return nodes


def script_data(script):
    return json_value("".join(part for part in script.children if isinstance(part, str)))


def refresh(page, root, logo, offers):
    if page.document.head_end is None or not page.url:
        raise ValueError("missing </head> or invalid canonical URL")
    unmanaged = []
    managed = []
    for script in page.scripts:
        if script.attrs.get("data-seo") == MANAGED:
            if not script.end:
                raise ValueError("unclosed managed JSON-LD script")
            managed.append((script.start, script.end))
        else:
            try:
                unmanaged.extend(entities(script_data(script)))
            except ValueError as error:
                raise ValueError(f"invalid unmanaged JSON-LD ({error})") from error
    nodes = page_schema(page, root, logo, offers, unmanaged)
    value = json.dumps({"@context": CONTEXT, "@graph": nodes}, ensure_ascii=False,
                       allow_nan=False, separators=(",", ":")).replace("<", "\\u003c")
    block = f'<script type="application/ld+json" data-seo="{MANAGED}">{value}</script>'
    edits = [(start, end, "") for start, end in managed]
    edits.append((page.document.head_end, page.document.head_end, block))
    source = page.source
    for start, end, replacement in sorted(edits, reverse=True):
        source = source[:start] + replacement + source[end:]
    return source


class TextFragment(HTMLParser):
    def __init__(self, value):
        super().__init__(convert_charrefs=True)
        self.parts = []
        self.feed(value)
        self.close()

    def handle_data(self, data):
        self.parts.append(data)

    def handle_starttag(self, tag, attrs):
        if tag in BLOCKS:
            self.parts.append(" ")

    def handle_endtag(self, tag):
        if tag in BLOCKS:
            self.parts.append(" ")


def legacy_punctuation(value):
    # The legacy analyzer uses single quotation marks around examples.
    value = value.translate(str.maketrans({"’": "'", "‘": "'", "“": '"', "”": '"'}))
    return re.sub(r"(?<!\w)'([^']+)'(?!\w)", r'"\1"', value)


def faq_errors(page, node, managed):
    visible = page.faq(legacy=not managed)
    normalize = clean if managed else legacy_punctuation
    pairs = {(normalize(question), normalize(answer)) for question, answer in visible}
    questions = as_list(node.get("mainEntity"))
    if not questions:
        yield "FAQPage has no questions"
    for question in questions:
        name = question.get("name") if isinstance(question, dict) else None
        accepted = question.get("acceptedAnswer") if isinstance(question, dict) else None
        answer = accepted.get("text") if isinstance(accepted, dict) else None
        if not isinstance(name, str) or not isinstance(answer, str):
            yield "FAQPage has a missing question or answer"
            continue
        if not managed:
            name = "".join(TextFragment(name).parts)
            answer = "".join(TextFragment(answer).parts)
        if (normalize(clean(name)), normalize(clean(answer))) not in pairs:
            yield f"FAQ question or answer is not visible: {name!r}"


def amount(value):
    try:
        result = Decimal(str(value))
    except InvalidOperation:
        return None
    return result if result.is_finite() and result >= 0 else None


def check_page(page, offers):
    if not page.scripts:
        yield "missing JSON-LD block"
        return
    counts = Counter()
    visible_prices = page.money()
    free = page.says_free()
    managed_count = 0
    valid_json = False
    for script in page.scripts:
        managed = script.attrs.get("data-seo") == MANAGED
        managed_count += managed
        try:
            block = script_data(script)
        except ValueError as error:
            yield f"invalid JSON-LD ({error})"
            continue
        valid_json = True
        for node in entities(block):
            counts.update(schema_types(node))
        for node in dictionaries(block):
            kinds = set(schema_types(node))
            if "FAQPage" in kinds:
                yield from faq_errors(page, node, managed)
            if "Offer" not in kinds and not ("UnitPriceSpecification" in kinds and "price" in node):
                continue
            value = amount(node.get("price"))
            # Home advertises the same plans and switches to its annual price on
            # demand. The published pricing page is the source for its paid offers.
            on_pricing = page.relative == "index.html" and managed and any(
                value == amount(plan["price"]) for plan in offers
            )
            is_visible = free if value == 0 else value in visible_prices or on_pricing
            if value is None or not is_visible:
                yield f"offer price is not visible: {node.get('price')!r}"
    if valid_json and not counts:
        yield "JSON-LD has no typed entities"
    if managed_count > 1:
        yield "more than one managed JSON-LD block"
    for kind, count in sorted(counts.items()):
        if count > 1:
            yield f"duplicate @type {kind}"


def load_pages(root):
    pages = {}
    errors = []
    for sitemap in SITEMAPS:
        try:
            xml = ET.parse(root / sitemap)
        except (OSError, ET.ParseError) as error:
            errors.append(f"{sitemap}: {error}")
            continue
        for location in xml.findall(".//{*}url/{*}loc"):
            location = (location.text or "").strip()
            try:
                route = site_url(location)
                if not route or not urlsplit(location).netloc:
                    raise ValueError("expected an ATSHack URL")
                relative = route_file(root, route)
                if relative.as_posix() not in pages:
                    pages[relative.as_posix()] = Page(relative, route, read(root / relative))
            except (OSError, ValueError) as error:
                errors.append(f"{sitemap}: {location}: {error}")
    # The 404 and a live ghost job detector are explicitly named outside the sitemaps.
    for name in ("404.html", "ghost-job-detector.html"):
        if name not in pages and (root / name).is_file():
            try:
                relative = route_file(root, HOME + name)
                page = Page(relative, HOME + name, read(root / relative))
                if not page.redirect:
                    pages[name] = page
            except (OSError, ValueError) as error:
                errors.append(f"{name}: {error}")
    return pages, errors


def run(root, *, apply=False, check=False, output=print):
    root = root.resolve()
    pages, errors = load_pages(root)
    if not pages and not errors:
        errors.append("no pages found in the sitemaps")
    offers = pricing_offers(pages.get("pricing.html"))
    logo = logo_url(root, pages.get("index.html"))
    changed = 0
    for name, page in sorted(pages.items()):
        if apply or not check:
            try:
                refreshed = page.source if name in OWN_MARKUP else refresh(page, root, logo, offers)
                if refreshed == page.source:
                    output(f"{name}: unchanged")
                else:
                    if apply:
                        replace_page(root / name, page.source, refreshed)
                    changed += 1
                    output(f"{name}: {'updated' if apply else 'would update'}")
                    if check:
                        page = Page(Path(name), page.route, refreshed)
            except (OSError, ValueError) as error:
                errors.append(f"{name}: {error}")
        if check:
            errors.extend(f"{name}: {error}" for error in check_page(page, offers))
    for error in errors:
        output(error)
    if check:
        output(f"CHECK {'FAILED' if errors else 'OK'}: {len(pages)} pages, {len(errors)} errors")
    elif errors:
        output(f"{len(errors)} errors")
    else:
        output(f"{len(pages)} pages, {changed} {'updated' if apply else 'would update'}")
    return int(bool(errors))


def selftest():
    with TemporaryDirectory(prefix="atshack-seo-") as directory:
        root = Path(directory)
        (root / "favicon.svg").write_text("<svg/>", encoding="utf-8")
        (root / "_ref").mkdir()
        old_site = {"@type": "WebSite", "potentialAction": {
            "@type": "SearchAction", "target": HOME + "blog.html?q={search_term_string}"
        }}
        write(root / "_ref/index.html.jsonld.txt", json.dumps(old_site))
        write(root / "blog.html",
              '<head><meta http-equiv="refresh" content="0;url=/blog/"></head>')
        legacy_article = '<script type="application/ld+json">{"@type":"Article","headline":"Original"}</script>'
        legacy_crumb = '<script type="application/ld+json">{"@type":"BreadcrumbList"}</script>'
        fixtures = {
            "": ("Home", '<header><a href="https://x.com/atshack">ATSHack on X</a></header>'
                 '<details><summary>How much?</summary><p>It is <b>$1</b> per resume.</p></details>'
                 '<details hidden><summary>Hidden?</summary>Secret.</details>'
                 '<section id="how"><h2>How it works</h2><ol>'
                 '<li><h3>Upload</h3><p>Add your resume.</p></li><li><h3>Pay</h3><p>Pay $1.</p></li>'
                 '</ol></section>', ""),
            "pricing.html": ("Pricing", '<h1>Pricing</h1><p>One tailored resume is $1 per resume.</p>'
                             '<p>A 10-pack code is available: $5 for ten.</p>'
                             '<p>Pro is $15/month or $99/year.</p><details><summary>Does it renew?</summary>'
                             '<p>Pro does. Packs do not.</p></details>', ""),
            "vs-fixture.html": ("ATSHack vs Fixture", '<h1>Comparison</h1><nav class="crumbs"><ol>'
                                '<li><a href="/">Home</a></li><li>Comparison</li></ol></nav>'
                                '<nav><details><summary>Menu?</summary>Navigation.</details></nav>'
                                '<details><summary>How does it work?</summary><p>Use the <em>tool</em>.'
                                '</p><p>Save &amp; send your file.</p></details>'
                                '<p>Updated May 3, 2026.</p>', ""),
            "blog/": ("Blog", "<h1>Blog</h1>", ""),
            "blog/fixture.html": ("Blog post", '<p class="blog-date">April 2026</p>'
                                  '<p>Updated <time datetime="2026-05-03">May 3, 2026</time></p>',
                                  legacy_article + legacy_crumb),
            "blog/new.html": ("New post", '<time datetime="2026-04-15">April 15, 2026</time>'
                              '<p>Updated May 3, 2026.</p>', ""),
            "keyword-extractor.html": ("Extractor", "<h1>Keyword extractor</h1><p>Free tool.</p>", ""),
            "resume-grader.html": ("Grader", "<h1>Resume grader</h1><p>Free preview, then $2.</p>", ""),
            "api": ("API", "<h1>API</h1><p>Documentation.</p>", ""),
            "skills/sql.html": ("SQL", '<p>Use SQL.</p><p hidden>Updated May 3, 2026.</p>', ""),
        }

        def filename(route):
            if route in {"", "blog/"}:
                return route + "index.html"
            return "api/index.html" if route == "api" else route

        original = {}
        for route, (title, body, scripts) in fixtures.items():
            file = root / filename(route)
            file.parent.mkdir(parents=True, exist_ok=True)
            source = (
                f'<!doctype html>\r\n<html><head><title>{title} | ATSHack</title>'
                f'<meta name="description" content="{title} description">'
                f'<link rel="canonical" href="{HOME}{route}">{scripts}</head>'
                f'<body>{body}</body></html>\r\n'
            )
            original[route] = source
            write(file, source)

        for name, routes in zip(SITEMAPS, (
            [route for route in fixtures if not route.startswith(("blog/", "skills/"))],
            ["blog/", "blog/fixture.html", "blog/new.html"], [], ["skills/sql.html"],
        )):
            locations = "".join(f"<url><loc>{HOME}{route}</loc></url>" for route in routes)
            write(root / name, f'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{locations}</urlset>')

        messages = []
        assert run(root, check=True, output=messages.append) == 1
        assert "index.html: missing JSON-LD block" in messages
        assert run(root, output=messages.append) == 0
        assert "index.html: would update" in messages
        assert all(read(root / filename(route)) == source for route, source in original.items())
        assert run(root, apply=True, check=True, output=messages.append) == 0, messages
        first = {}
        nodes = {}
        for route, source in original.items():
            file = root / filename(route)
            first[route] = read(file)
            page = Page(Path(filename(route)), HOME + route, first[route])
            managed, = [block for block in page.scripts if block.attrs.get("data-seo") == MANAGED]
            assert managed.end == page.document.head_end
            assert first[route][:managed.start] + first[route][managed.end:] == source
            nodes[route] = {node["@type"]: node for node in entities(script_data(managed))}
            assert all(value not in ("", []) for node in dictionaries(script_data(managed)) for value in node.values())

        home = nodes[""]
        assert set(home) == {"Organization", "WebSite", "SoftwareApplication", "FAQPage", "HowTo"}
        assert home["Organization"]["logo"] == HOME + "favicon.svg"
        assert home["Organization"]["sameAs"] == ["https://x.com/atshack"]
        assert "potentialAction" not in home["WebSite"]
        assert len(home["HowTo"]["step"]) == 2
        assert len(home["FAQPage"]["mainEntity"]) == 1
        plans = home["SoftwareApplication"]["offers"]
        assert plans == nodes["pricing.html"]["Product"]["offers"]
        assert [plan["price"] for plan in plans] == ["1", "5", "15", "99"]
        assert [plan["priceSpecification"]["billingDuration"] for plan in plans[2:]] == ["P1M", "P1Y"]
        comparison = nodes["vs-fixture.html"]
        question, = comparison["FAQPage"]["mainEntity"]
        assert question["acceptedAnswer"]["text"] == "Use the tool. Save & send your file."
        assert comparison["Article"]["dateModified"] == "2026-05-03"
        assert comparison["BreadcrumbList"]["itemListElement"][1]["name"] == "Comparison"
        assert set(nodes["blog/fixture.html"]) == {"WebPage"}
        new_post = nodes["blog/new.html"]["Article"]
        assert (new_post["datePublished"], new_post["dateModified"]) == ("2026-04-15", "2026-05-03")
        assert nodes["api"]["WebPage"]["url"] == HOME + "api"
        assert nodes["api"]["WebPage"]["isPartOf"]["@type"] == "WebSite"
        assert "FAQPage" not in nodes["api"]
        assert "dateModified" not in nodes["skills/sql.html"]["Article"]
        assert nodes["keyword-extractor.html"]["WebApplication"]["offers"]["price"] == "0"
        assert "offers" not in nodes["resume-grader.html"]["WebApplication"]
        assert run(root, apply=True, check=True, output=messages.append) == 0, messages
        assert all(read(root / filename(route)) == source for route, source in first.items())

        # A bogus or stale managed block must be replaceable in place.
        write(root / "pricing.html", first["pricing.html"].replace('"price":"99"', '"price":"123"'))
        write(root / "vs-fixture.html", first["vs-fixture.html"].replace(
            "Use the tool. Save & send your file.", "An answer made up for this test."
        ))
        write(root / "blog/fixture.html", first["blog/fixture.html"].replace(legacy_article, legacy_article * 2))
        write(root / "skills/sql.html", first["skills/sql.html"].replace('"@graph":[', '"@graph":NaN, "bad":['))
        messages.clear()
        assert run(root, check=True, output=messages.append) == 1
        for error in ("offer price is not visible", "FAQ question or answer is not visible",
                      "duplicate @type Article", "invalid JSON-LD"):
            assert any(error in message for message in messages), messages
        write(root / "blog/fixture.html", first["blog/fixture.html"])
        assert run(root, apply=True, check=True, output=messages.append) == 0, messages
        assert all(read(root / filename(route)) == source for route, source in first.items())

        write(root / "blog.html", """<head></head><body><script>
const q = new URLSearchParams(location.search).get('q'); showResults(q);
</script></body>""")
        assert run(root, apply=True, check=True, output=messages.append) == 0, messages
        assert '"@type":"SearchAction"' in read(root / "index.html")
    print("SELFTEST OK")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parent.parent,
                        help="site directory (defaults to this script's repository)")
    parser.add_argument("--write", action="store_true", help="write the managed JSON-LD block")
    parser.add_argument("--check", action="store_true", help="validate JSON-LD and exit 1 on errors")
    parser.add_argument("--selftest", action="store_true", help="run isolated fixture tests")
    args = parser.parse_args()
    if args.selftest:
        selftest()
        return 0
    return run(args.root, apply=args.write, check=args.check)


if __name__ == "__main__":
    sys.exit(main())
